import * as THREE from 'three';
import { describe, it, expect, vi } from 'vitest';
import {
  ChaseDirector,
  ChaseEvent,
  DEFAULT_CHASE_CONFIG,
  Zone5AmbushController,
} from '../src/monster/chaseDirector';
import { PatchesAnimator } from '../src/monster/patchesAnimator';
import { createFeralPupRig, createPatchesRig } from '../src/monster/patchesModel';
import { PlayerController } from '../src/core/player';
import { GameStateStore } from '../src/state/store';
import { buildLobbyRoom } from '../src/world/worldBuilder';
import { ZONE6_VENT_CENTER_X } from '../src/world/zonesFinale';

describe('ChaseDirector (Slice 12: Zone 6 Vent Chase)', () => {
  it('starts in IDLE and transitions to ACTIVE with feral rubber-banded pursuit on start()', () => {
    const events: ChaseEvent[] = [];
    const director = new ChaseDirector(DEFAULT_CHASE_CONFIG, (e) => events.push(e));

    expect(director.phase).toBe('IDLE');
    expect(director.monsterState).toBe('VANISHED');

    expect(director.start()).toBe(true);
    expect(director.phase).toBe('ACTIVE');
    expect(director.monsterState).toBe('FERAL_CHASE');
    expect(director.monsterProgress).toBe(DEFAULT_CHASE_CONFIG.initialMonsterOffset);
    expect(events[0]?.type).toBe('chase_started');

    // Rubber-banding: Patches advances faster when far behind and slows slightly when close
    const startMonsterPos = director.monsterProgress;
    director.update(0.5, 10); // gap = 20m (> rubberBandFarGap)
    const farStep = director.monsterProgress - startMonsterPos;

    const closeDirector = new ChaseDirector({
      ...DEFAULT_CHASE_CONFIG,
      initialMonsterOffset: -3.0,
    });
    closeDirector.start();
    const closeStart = closeDirector.monsterProgress;
    closeDirector.update(0.5, 0.5); // gap = 3.5m (< rubberBandNearGap)
    const nearStep = closeDirector.monsterProgress - closeStart;

    expect(farStep).toBeGreaterThan(nearStep);
  });

  it('triggers both scripted near-miss scares at exact waypoint distances with camera shake', () => {
    const events: ChaseEvent[] = [];
    const director = new ChaseDirector(DEFAULT_CHASE_CONFIG, (e) => events.push(e));
    director.start();

    const [nm1, nm2] = DEFAULT_CHASE_CONFIG.nearMisses;

    // Just before first waypoint: not triggered
    director.update(0.1, nm1.progress - 0.1);
    expect(director.getNearMissState(nm1.id)?.triggered).toBe(false);

    // At exact first waypoint distance: triggers near-miss #1
    director.update(0.1, nm1.progress);
    expect(director.getNearMissState(nm1.id)?.triggered).toBe(true);
    expect(director.getNearMissState(nm1.id)?.active).toBe(true);
    expect(director.cameraShakeIntensity).toBeGreaterThan(0.5);
    expect(events).toContainEqual({ type: 'near_miss', id: nm1.id, side: nm1.side });

    // Slam Blast Door #1 so we can advance cleanly to near-miss #2
    const [door1] = DEFAULT_CHASE_CONFIG.blastDoors;
    director.update(0.1, door1.progress);
    expect(director.slamBlastDoor(door1.id)).toBe(true);

    // Just before second waypoint: not triggered
    director.update(0.1, nm2.progress - 0.1);
    expect(director.getNearMissState(nm2.id)?.triggered).toBe(false);

    // At exact second waypoint distance: triggers near-miss #2
    director.update(0.1, nm2.progress);
    expect(director.getNearMissState(nm2.id)?.triggered).toBe(true);
    expect(events).toContainEqual({ type: 'near_miss', id: nm2.id, side: nm2.side });

    // Completing animation duration deactivates the near-miss without re-triggering
    director.update(nm2.duration + 0.1, nm2.progress + 1);
    expect(director.getNearMissState(nm2.id)?.active).toBe(false);
    expect(events.filter((e) => e.type === 'near_miss')).toHaveLength(2);
  });

  it('enforces blast-door reaction windows: slamming holds Patches in DOOR_IMPACT and adds delay', () => {
    const events: ChaseEvent[] = [];
    const director = new ChaseDirector(DEFAULT_CHASE_CONFIG, (e) => events.push(e));
    director.start();

    const [door1] = DEFAULT_CHASE_CONFIG.blastDoors;

    // Cannot slam before reaching the blast door
    director.update(0.1, door1.progress - 2);
    expect(director.slamBlastDoor(door1.id)).toBe(false);
    expect(director.getBlastDoorState(door1.id)?.state).toBe('OPEN');

    // Crossing the blast door opens its reaction window
    director.update(0.1, door1.progress);
    expect(director.getBlastDoorState(door1.id)?.state).toBe('WINDOW_OPEN');
    expect(events).toContainEqual({ type: 'blast_door_window', id: door1.id });

    // Slamming within the window succeeds
    expect(director.slamBlastDoor(door1.id)).toBe(true);
    expect(director.getBlastDoorState(door1.id)?.state).toBe('SLAMMED');
    expect(events).toContainEqual({
      type: 'blast_door_slammed',
      id: door1.id,
      blockedMonster: true,
    });

    // Advance until Patches reaches the slammed door and verify DOOR_IMPACT hold + dent
    for (let i = 0; i < 40; i++) {
      director.update(0.1, door1.progress + 6);
      if (director.monsterState === 'DOOR_IMPACT') break;
    }

    expect(director.monsterState).toBe('DOOR_IMPACT');
    expect(director.activeImpactDoorId).toBe(door1.id);
    expect(events).toContainEqual({ type: 'door_impact', id: door1.id });

    const impactMonsterPos = director.monsterProgress;
    // During the delay window, Patches remains held at the door and dents it
    director.update(door1.monsterDelay * 0.5, door1.progress + 10);
    expect(director.monsterState).toBe('DOOR_IMPACT');
    expect(director.monsterProgress).toBeCloseTo(impactMonsterPos, 3);
    expect(director.getBlastDoorState(door1.id)?.dentAmount).toBeGreaterThan(0);

    // After the full delay elapses, Patches resumes FERAL_CHASE past the door
    director.update(door1.monsterDelay * 0.6, door1.progress + 12);
    director.update(0.2, door1.progress + 13);
    expect(director.monsterState).toBe('FERAL_CHASE');
    expect(director.monsterProgress).toBeGreaterThan(impactMonsterPos);
  });

  it('triggers capture/jumpscare if a blast-door reaction window expires without being slammed', () => {
    const events: ChaseEvent[] = [];
    const director = new ChaseDirector(DEFAULT_CHASE_CONFIG, (e) => events.push(e));
    director.start();

    const [door1] = DEFAULT_CHASE_CONFIG.blastDoors;

    // Cross Blast Door #1 to open its reaction window
    director.update(0.1, door1.progress);
    expect(director.getBlastDoorState(door1.id)?.state).toBe('WINDOW_OPEN');

    // Let reaction window expire without slamming
    director.update(door1.windowDuration + 0.05, door1.progress + 4);

    expect(director.getBlastDoorState(door1.id)?.state).toBe('MISSED');
    expect(director.phase).toBe('JUMPSCARE');
    expect(director.monsterState).toBe('JUMPSCARE');
    expect(events).toContainEqual({ type: 'blast_door_missed', id: door1.id });
    expect(events).toContainEqual({
      type: 'jumpscare',
      reason: 'missed_door',
      doorId: door1.id,
    });
  });

  it('triggers jumpscare if Patches catches a stationary player and resets cleanly to Zone 6 checkpoint', () => {
    const events: ChaseEvent[] = [];
    const director = new ChaseDirector(DEFAULT_CHASE_CONFIG, (e) => events.push(e));
    director.start();

    // Stand still at start until Patches catches up
    for (let i = 0; i < 40; i++) {
      director.update(0.1, 0);
      if (director.phase === 'JUMPSCARE') break;
    }

    expect(director.phase).toBe('JUMPSCARE');
    expect(director.monsterState).toBe('JUMPSCARE');
    expect(events).toContainEqual({ type: 'jumpscare', reason: 'caught' });

    // Advance partway through jumpscare
    director.update(DEFAULT_CHASE_CONFIG.jumpscareDuration * 0.5, 0);
    expect(director.phase).toBe('JUMPSCARE');
    expect(director.jumpscareProgress).toBeGreaterThan(0.4);
    expect(director.jumpscareProgress).toBeLessThan(1);

    // Finish jumpscare -> emits respawn and cleanly resets all state for Zone 6 checkpoint retry
    director.update(DEFAULT_CHASE_CONFIG.jumpscareDuration * 0.6, 0);
    expect(events).toContainEqual({ type: 'respawn' });
    expect(director.phase).toBe('IDLE');
    expect(director.playerProgress).toBe(0);
    expect(director.monsterProgress).toBe(DEFAULT_CHASE_CONFIG.initialMonsterOffset);
    expect(director.jumpscareProgress).toBe(0);
    for (const door of DEFAULT_CHASE_CONFIG.blastDoors) {
      expect(director.getBlastDoorState(door.id)?.state).toBe('OPEN');
      expect(director.getBlastDoorState(door.id)?.dentAmount).toBe(0);
    }
    for (const nm of DEFAULT_CHASE_CONFIG.nearMisses) {
      expect(director.getNearMissState(nm.id)?.triggered).toBe(false);
    }
  });

  it('reaches ESCAPED after slamming both blast doors and crossing endProgress', () => {
    const onEvent = vi.fn();
    const director = new ChaseDirector(DEFAULT_CHASE_CONFIG, onEvent);
    director.start();

    const [door1, door2] = DEFAULT_CHASE_CONFIG.blastDoors;

    director.update(0.1, door1.progress);
    expect(director.slamBlastDoor(door1.id)).toBe(true);

    director.update(0.1, door2.progress);
    expect(director.slamBlastDoor(door2.id)).toBe(true);

    director.update(0.1, DEFAULT_CHASE_CONFIG.endProgress);
    expect(director.phase).toBe('ESCAPED');
    // Patches stays alive ramming the sealed exit containment bulkhead instead of vanishing
    expect(director.monsterState).toBe('DOOR_IMPACT');
    expect(onEvent).toHaveBeenCalledWith({ type: 'escaped' });
  });

  it('allows escaping safely past Blast Door 2 without slamming it', () => {
    const events: ChaseEvent[] = [];
    const director = new ChaseDirector(DEFAULT_CHASE_CONFIG, (e) => events.push(e));
    director.start();

    const [door1, door2] = DEFAULT_CHASE_CONFIG.blastDoors;

    // Slam Door 1 normally
    director.update(0.1, door1.progress);
    expect(director.slamBlastDoor(door1.id)).toBe(true);

    // Cross Door 2 and let its window expire WITHOUT slamming it -> does NOT auto-kill
    director.update(0.1, door2.progress);
    director.update(door2.windowDuration + 0.1, door2.progress + 5);
    expect(director.getBlastDoorState(door2.id)?.state).toBe('MISSED');
    expect(director.phase).toBe('ACTIVE');

    // Player can still reach endProgress safely and seal the exit containment bulkhead
    director.update(0.1, DEFAULT_CHASE_CONFIG.endProgress);
    expect(director.phase).toBe('ESCAPED');
    expect(director.monsterState).toBe('DOOR_IMPACT');
    expect(events).toContainEqual({ type: 'escaped' });
  });

  it('animates PatchesRig in FERAL_CHASE, DOOR_IMPACT, and jaw-unhinging JUMPSCARE states', () => {
    const rig = createPatchesRig();
    const animator = new PatchesAnimator(rig);

    animator.update(0.25, 'FERAL_CHASE');
    expect(rig.root.visible).toBe(true);
    expect(rig.hips.rotation.x).toBeGreaterThan(0.4); // crouched quadrupedal sprint
    const chaseJaw = rig.lowerJaw.rotation.x;

    animator.update(0.25, 'DOOR_IMPACT');
    expect(rig.root.visible).toBe(true);
    expect(rig.leftArm.shoulder.rotation.x).toBeLessThan(-0.8);

    animator.update(0.25, 'JUMPSCARE');
    expect(rig.root.visible).toBe(true);
    // Split lupine jaw unhinges wide and mandibles splay apart
    expect(rig.lowerJaw.rotation.x).toBeGreaterThan(chaseJaw);
    expect(rig.lowerJaw.rotation.x).toBeGreaterThanOrEqual(0.85);
    expect(rig.leftMandible.rotation.y).toBeLessThan(-0.3);
    expect(rig.rightMandible.rotation.y).toBeGreaterThan(0.3);
    expect(rig.eyeMats[0].emissiveIntensity).toBeGreaterThanOrEqual(2.2);

    // Ensure scene attachment works cleanly
    const scene = new THREE.Scene();
    scene.add(rig.root);
    expect(scene.children).toContain(rig.root);
  });

  it('hands off continuously from Zone 5 ambush into Zone 6 vent bend with zero teleport or wall clipping', () => {
    const director = new ChaseDirector(DEFAULT_CHASE_CONFIG);
    const handoffPos = { x: 6.5, z: -49.0 };

    director.start(handoffPos);
    const startPose = director.getMonsterWorldPose();
    // Zero teleport: starts at the exact Zone 5 ambush position
    expect(startPose.x).toBeCloseTo(handoffPos.x, 3);
    expect(startPose.z).toBeCloseTo(handoffPos.z, 3);

    // Advance until Patches rounds the Entry Bend (x: 9..12 at z = -48.1) and turns North down x = 12
    const visitedBend = { x: false, northShaft: false };
    for (let i = 0; i < 60; i++) {
      director.update(0.05, 15);
      const pose = director.getMonsterWorldPose();
      if (pose.x > 9.2 && pose.x < 11.8) {
        expect(pose.z).toBeCloseTo(-48.1, 2);
        visitedBend.x = true;
      }
      if (pose.z < -53.5) {
        expect(pose.x).toBeCloseTo(ZONE6_VENT_CENTER_X, 2);
        visitedBend.northShaft = true;
        break;
      }
    }
    expect(visitedBend.x).toBe(true);
    expect(visitedBend.northShaft).toBe(true);
  });

  it('builds a distinct Feral Pup rig for side vent grates so real Patches never duplicates or disappears', () => {
    const pup = createFeralPupRig();
    expect(pup.root.name).toBe('patches-feral-pup');
    // Distinct acid-green / pale eye glow compared to Patches
    expect(pup.eyeMats[0].emissive.getHex()).not.toBe(0x6b1010);
  });

  it('blocks a standing player at the Zone 6 jammed gate but allows crouching underneath', () => {
    const world = buildLobbyRoom(new THREE.Scene());
    const jammedGateZ = DEFAULT_CHASE_CONFIG.startZ - DEFAULT_CHASE_CONFIG.jammedGateProgress;
    const standing = new PlayerController({
      x: ZONE6_VENT_CENTER_X,
      y: 1.7,
      z: jammedGateZ + 2.0,
    });
    const baseInput = {
      forward: true,
      backward: false,
      left: false,
      right: false,
      sprint: false,
      crouch: false,
      mouseDeltaX: 0,
      mouseDeltaY: 0,
      pointerLocked: true,
    };

    for (let i = 0; i < 90; i++) {
      standing.update(1 / 60, baseInput, world.colliders);
    }
    // Blocked before the jammed gate
    expect(standing.position.z).toBeGreaterThan(jammedGateZ);

    // Crouching lets the player slide cleanly underneath the jammed gate
    const crouchedInput = { ...baseInput, crouch: true };
    for (let i = 0; i < 160; i++) {
      standing.update(1 / 60, crouchedInput, world.colliders);
    }
    expect(standing.position.z).toBeLessThan(jammedGateZ - 0.8);
  });

  it('never teleports or stops Patches if a blast door is slammed after he already crossed it', () => {
    const events: ChaseEvent[] = [];
    const director = new ChaseDirector(
      {
        ...DEFAULT_CHASE_CONFIG,
        initialMonsterOffset: 24.0, // right behind door 1 (26.0)
      },
      (e) => events.push(e)
    );
    director.start();

    const [door1] = DEFAULT_CHASE_CONFIG.blastDoors;
    // Player crosses door 1 -> opens reaction window; advance so Patches crosses past door 1 (progress > 26.0)
    director.update(0.1, door1.progress + 5);
    director.update(0.5, door1.progress + 7);
    expect(director.monsterProgress).toBeGreaterThan(door1.progress);

    const progressBeforeSlam = director.monsterProgress;
    // Player slams door 1 backwards from ahead AFTER Patches is already over the gate
    expect(director.slamBlastDoor(door1.id)).toBe(true);

    // Patches must NOT teleport backward and must NOT be stopped/impacted by the gate
    expect(director.monsterProgress).toBe(progressBeforeSlam);
    expect(director.monsterState).toBe('FERAL_CHASE');
    expect(director.getBlastDoorState(door1.id)?.stoppedMonster).toBe(false);
    expect(director.getBlastDoorState(door1.id)?.impactRemaining).toBe(0);
    expect(events).toContainEqual({
      type: 'blast_door_slammed',
      id: door1.id,
      blockedMonster: false,
    });

    // Advancing continues feral pursuit without triggering DOOR_IMPACT
    director.update(0.2, door1.progress + 10);
    expect(director.monsterState).toBe('FERAL_CHASE');
    expect(director.monsterProgress).toBeGreaterThan(progressBeforeSlam);
  });

  it('drops Patches into a low-belly crawl under the jammed crouch-slide gate with zero ceiling/gate clipping', () => {
    const director = new ChaseDirector({
      ...DEFAULT_CHASE_CONFIG,
      initialMonsterOffset: DEFAULT_CHASE_CONFIG.jammedGateProgress,
    });
    director.start();

    expect(director.getMonsterCrouchFactor()).toBeCloseTo(1, 3);

    const rig = createPatchesRig();
    const animator = new PatchesAnimator(rig);
    animator.update(0.25, 'FERAL_CHASE', false, 0);
    const normalHipsY = rig.hips.position.y;

    animator.update(0.25, 'FERAL_CHASE', false, 1);
    // Belly crawl lowers hips dramatically below the 1.25m jammed gate clearance
    expect(rig.hips.position.y).toBeLessThan(0.55);
    expect(rig.hips.position.y).toBeLessThan(normalHipsY);
    expect(rig.hips.rotation.x).toBeGreaterThan(1.1);
  });

  it('runs Zone 5 gate-button ambush chase, catches player if approached, and transitions cleanly into Zone 6 vent', () => {
    const events: string[] = [];
    const ambush = new Zone5AmbushController((event) => events.push(event));

    // Locked until plush toy is placed on the scanner pedestal
    expect(ambush.state).toBe('LOCKED');
    expect(ambush.pressGateButton()).toBe(false);

    // Toy placed unlocks the gate button
    expect(ambush.unlockButton()).toBe(true);
    expect(ambush.state).toBe('READY');

    // Pressing button opens gate and launches Patches charging out of the dark tunnel
    expect(ambush.pressGateButton()).toBe(true);
    expect(ambush.state).toBe('ACTIVE');
    expect(events).toContain('ambush_started');

    const startZ = ambush.monsterPosition.z;
    // Standing right in front of the gate lets Patches rush out and catch/eat the player
    for (let i = 0; i < 40; i++) {
      ambush.update(0.1, { x: 0, z: -62.5 });
      if (ambush.state === 'JUMPSCARE') break;
    }
    expect(ambush.monsterPosition.z).toBeGreaterThan(startZ);
    expect(ambush.state).toBe('JUMPSCARE');
    expect(events).toContain('ambush_jumpscare');

    // Finishing jumpscare resets cleanly to READY so the player can retry pressing the button
    ambush.update(2.0, { x: 0, z: -62.5 });
    expect(ambush.state).toBe('READY');
    expect(events).toContain('ambush_respawn');

    // Re-trigger and sprint away to the escape vent -> ESCAPED_TO_VENT
    expect(ambush.pressGateButton()).toBe(true);
    expect(ambush.enterVent()).toBe(true);
    expect(ambush.state).toBe('ESCAPED_TO_VENT');
  });

  it('registers zone6ChaseEscaped in FLAG_ZONE_MAP and restores Zone 6 checkpoint cleanly', () => {
    const store = new GameStateStore();
    store.unlockHand('right');
    store.transitionZone('zone6_vent_chase');
    store.setFlag('zone6ChaseEscaped', true);

    const cpSave = store.loadCheckpoint('zone6_vent_chase');
    expect(cpSave.currentZone).toBe('zone6_vent_chase');
    expect(cpSave.hasRightHand).toBe(true);
    expect(cpSave.flags.zone6ChaseEscaped).toBeUndefined();
    // Checkpoint 6 starts in Zone 5 right in front of the unlocked Conveyor Gate button
    expect(store.getCheckpoint('zone6_vent_chase').position).toEqual({ x: 0, y: 1.7, z: -59.5 });
  });
});
