import * as THREE from 'three';
import { describe, it, expect } from 'vitest';
import { InputState } from '../src/core/input';
import { PlayerController } from '../src/core/player';
import { GrabPack, ScannerController } from '../src/mechanics/grabpack';
import { VhsPlayerController, ZONE1_VHS_TAPES } from '../src/mechanics/vhsPlayer';
import { FLAG_ZONE_MAP, GameStateStore } from '../src/state/store';
import { buildLobbyRoom, SecurityShutterDoor } from '../src/world/worldBuilder';
import {
  FINAL_VHS_TAPE,
  ZONE7_DISPLAY_CASE_ID,
  ZONE7_VCR_ID,
  ZONE7_VHS_TAPE_ID,
  Zone7EndingController,
} from '../src/world/zonesFinale';

function createForwardInput(): InputState {
  return {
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
}

function completeLobbyScan(scanner: ScannerController, grabPack: GrabPack): void {
  const anchor = { x: 0, y: 1.5, z: -2 };
  const target = { x: 1.65, y: 1.5, z: -5.76 };
  grabPack.fire(anchor, { x: 0, y: 0, z: -1 }, {
    point: target,
    distance: 4.1,
    targetId: scanner.targetId,
  });
  grabPack.update(1, anchor);
  expect(grabPack.state).toBe('ATTACHED');

  for (let i = 0; i < 50; i++) {
    scanner.update(0.1, grabPack, 'blue');
  }
  expect(scanner.state).toBe('COMPLETED');
}

describe('SecurityShutterDoor & Zone 2 Transition (Slice 6)', () => {
  it('blocks player passage while CLOSED', () => {
    const world = buildLobbyRoom(new THREE.Scene());
    const player = new PlayerController({ x: 0, y: 1.7, z: -4.5 });
    const input = createForwardInput();

    expect(world.shutterDoor.state).toBe('CLOSED');
    expect(world.shutterDoor.isBlocking()).toBe(true);

    for (let i = 0; i < 90; i++) {
      player.update(1 / 60, input, world.colliders);
    }

    // Stopped before the shutter door at z = -6
    expect(player.position.z).toBeGreaterThan(-6);
    expect(player.currentZone).toBe('zone1_lobby');
  });

  it('continues blocking passage while OPENING after scanner completes', () => {
    const world = buildLobbyRoom(new THREE.Scene());
    const grabPack = new GrabPack();
    const scanner = new ScannerController(
      { targetId: world.scanner.targetId, requiredHand: 'blue', durationSeconds: 5 },
      (event) => {
        if (event === 'complete') world.shutterDoor.open();
      }
    );

    completeLobbyScan(scanner, grabPack);
    expect(world.shutterDoor.state).toBe('OPENING');

    // Partially raise the shutter door (halfway through openDuration)
    world.shutterDoor.update(world.shutterDoor.openDuration * 0.5);
    expect(world.shutterDoor.state).toBe('OPENING');
    expect(world.shutterDoor.openProgress).toBeGreaterThan(0);
    expect(world.shutterDoor.openProgress).toBeLessThan(1);
    expect(world.shutterDoor.isBlocking()).toBe(true);

    const player = new PlayerController({ x: 0, y: 1.7, z: -4.5 });
    const input = createForwardInput();
    for (let i = 0; i < 90; i++) {
      player.update(1 / 60, input, world.colliders);
    }

    expect(player.position.z).toBeGreaterThan(-6);
  });

  it('removes collision blocking once OPEN and allows walking into Zone 2', () => {
    const world = buildLobbyRoom(new THREE.Scene());
    const grabPack = new GrabPack();
    const scanner = new ScannerController(
      { targetId: world.scanner.targetId, requiredHand: 'blue', durationSeconds: 5 },
      (event) => {
        if (event === 'complete') world.shutterDoor.open();
      }
    );

    completeLobbyScan(scanner, grabPack);
    world.shutterDoor.update(world.shutterDoor.openDuration + 0.1);

    expect(world.shutterDoor.state).toBe('OPEN');
    expect(world.shutterDoor.openProgress).toBe(1);
    expect(world.shutterDoor.isBlocking()).toBe(false);

    const player = new PlayerController({ x: 0, y: 1.7, z: -4.5 });
    const input = createForwardInput();

    // Walk north through the doorway (z = -6), corridor (-6..-12), into Zone 2 (z < -12)
    for (let i = 0; i < 180; i++) {
      player.update(1 / 60, input, world.colliders);
      player.updateZone(world.zoneTriggers);
    }

    expect(player.position.z).toBeLessThan(-12);
    expect(player.currentZone).toBe('zone2_rotunda');
  });

  it('emits opening and opened lifecycle events on SecurityShutterDoor', () => {
    const events: string[] = [];
    const door = new SecurityShutterDoor(
      { minX: -1.1, maxX: 1.1, minY: 0, maxY: 2.8, minZ: -6.1, maxZ: -5.9 },
      { openDuration: 2.0, onEvent: (e) => events.push(e) }
    );

    expect(door.open()).toBe(true);
    expect(door.open()).toBe(false);
    expect(events).toEqual(['opening']);

    door.update(1.0);
    expect(door.state).toBe('OPENING');
    expect(door.collider.minY).toBe(0);

    door.update(1.0);
    expect(door.state).toBe('OPEN');
    expect(door.collider.minY).toBeGreaterThanOrEqual(2.8);
    expect(events).toEqual(['opening', 'opened']);
  });

  it('has zero coplanar overlapping wall/floor/ceiling boxes that cause Z-fighting (doors closed and open)', () => {
    const world = buildLobbyRoom(new THREE.Scene());
    const checkNoCoplanar = (): string[] => {
      world.group.updateMatrixWorld(true);
      const boxes: Array<{ min: THREE.Vector3; max: THREE.Vector3 }> = [];
      for (const child of world.group.children) {
        if (child instanceof THREE.Mesh && child.geometry instanceof THREE.BoxGeometry && child.visible) {
          const box = new THREE.Box3().setFromObject(child);
          boxes.push({ min: box.min, max: box.max });
        }
      }

      const eps = 0.005;
      const issues: string[] = [];
      const fmt = (v: THREE.Vector3): string => `(${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)})`;

      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const ox = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
          const oy = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y);
          const oz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);

          const sameMinX = Math.abs(a.min.x - b.min.x) < eps;
          const sameMaxX = Math.abs(a.max.x - b.max.x) < eps;
          const sameMinY = Math.abs(a.min.y - b.min.y) < eps;
          const sameMaxY = Math.abs(a.max.y - b.max.y) < eps;
          const sameMinZ = Math.abs(a.min.z - b.min.z) < eps;
          const sameMaxZ = Math.abs(a.max.z - b.max.z) < eps;

          const coplanarX = (sameMinX || sameMaxX) && oy > 0.02 && oz > 0.02 && ox > eps;
          const coplanarY = (sameMinY || sameMaxY) && ox > 0.02 && oz > 0.02 && oy > eps;
          const coplanarZ = (sameMinZ || sameMaxZ) && ox > 0.02 && oy > 0.02 && oz > eps;

          if (coplanarX || coplanarY || coplanarZ) {
            const axes = [coplanarX ? 'X' : '', coplanarY ? 'Y' : '', coplanarZ ? 'Z' : ''].filter(Boolean).join('');
            issues.push(`COPLANAR[${axes}] A=${fmt(a.min)}..${fmt(a.max)} B=${fmt(b.min)}..${fmt(b.max)}`);
          }
        }
      }
      return issues;
    };

    expect(checkNoCoplanar()).toEqual([]);

    // Also open every shutter door to verify retracted doors never Z-fight with doorway lintels
    for (const door of [
      world.shutterDoor,
      world.zone1.securityDoor,
      world.zone2.rotundaGate,
      world.zone3.powerDoor,
      world.zone4.hatchDoor,
      world.zone5.exitGate,
      world.zone5.ventEscapeDoor,
    ]) {
      door.open();
      door.update(door.openDuration + 0.1);
    }
    expect(checkNoCoplanar()).toEqual([]);
  });
});

describe('Zone 7 Victorian Parlor, Final VHS Tape & Display Case Ending (Slice 14)', () => {
  it('registers Zone 7 flags in FLAG_ZONE_MAP and strips them when reloading Zone 7 checkpoint', () => {
    expect(FLAG_ZONE_MAP.finalTapePlayed).toBe('zone7_ending');
    expect(FLAG_ZONE_MAP.displayCaseOpened).toBe('zone7_ending');
    expect(FLAG_ZONE_MAP.chapter1Completed).toBe('zone7_ending');

    const store = new GameStateStore();
    store.newGame();
    expect(store.transitionZone('zone7_ending')).toBe(true);
    expect(store.get().currentZone).toBe('zone7_ending');
    expect(store.getCheckpoint('zone7_ending').label).toBe('ZONE 7: PARLOR');

    store.setFlag('catwalkCrateDropped', true);
    store.setFlag('finalTapePlayed', true);
    store.setFlag('displayCaseOpened', true);
    store.setFlag('chapter1Completed', true);

    const reloaded = store.loadCheckpoint('zone7_ending');
    expect(reloaded.currentZone).toBe('zone7_ending');
    expect(reloaded.flags.catwalkCrateDropped).toBe(true);
    expect(reloaded.flags.finalTapePlayed).toBeUndefined();
    expect(reloaded.flags.displayCaseOpened).toBeUndefined();
    expect(reloaded.flags.chapter1Completed).toBeUndefined();
  });

  it('builds Zone 7 Victorian parlor interactables (final VHS tape, VCR, and display case)', () => {
    const world = buildLobbyRoom(new THREE.Scene());
    const interactableNames = new Set(world.zone6.interactables.map((obj) => obj.name));

    expect(interactableNames.has(ZONE7_VHS_TAPE_ID)).toBe(true);
    expect(interactableNames.has(ZONE7_VCR_ID)).toBe(true);
    expect(interactableNames.has(ZONE7_DISPLAY_CASE_ID)).toBe(true);
  });

  it('triggers final VHS tape playback on the Zone 7 CRT only after collecting the tape', () => {
    const events: string[] = [];
    const vhs = new VhsPlayerController(
      [...ZONE1_VHS_TAPES, FINAL_VHS_TAPE],
      (event) => events.push(event)
    );

    // Cannot play final tape before collecting it
    expect(vhs.insertTapeById(FINAL_VHS_TAPE.id, FINAL_VHS_TAPE.color)).toBe(false);
    expect(vhs.state).toBe('IDLE');

    // Collect and play final tape
    expect(vhs.collectTape(FINAL_VHS_TAPE.id)).toBe(true);
    expect(vhs.insertTapeById(FINAL_VHS_TAPE.id, FINAL_VHS_TAPE.color)).toBe(true);
    expect(vhs.state).toBe('PLAYING');
    expect(vhs.activeTape?.id).toBe(FINAL_VHS_TAPE.id);
    expect(vhs.getCurrentSubtitle()).toBeTruthy();

    // Advance to completion
    vhs.update(FINAL_VHS_TAPE.duration);
    expect(vhs.state).toBe('COMPLETED');
    expect(events).toContain('start');
    expect(events).toContain('complete');
  });

  it('opens the illuminated display case and transitions to Chapter 1 completion', () => {
    const events: string[] = [];
    const ending = new Zone7EndingController({ openDuration: 2.0 }, (event) => events.push(event));

    expect(ending.displayCaseState).toBe('CLOSED');
    expect(ending.openProgress).toBe(0);
    expect(ending.chapter1Completed).toBe(false);

    expect(ending.openDisplayCase()).toBe(true);
    expect(ending.openDisplayCase()).toBe(false);
    expect(ending.displayCaseState).toBe('OPENING');
    expect(events).toEqual(['display_case_opened']);

    ending.update(1.0);
    expect(ending.displayCaseState).toBe('OPENING');
    expect(ending.openProgress).toBeCloseTo(0.5, 2);
    expect(ending.chapter1Completed).toBe(false);

    ending.update(1.2);
    expect(ending.displayCaseState).toBe('OPENED');
    expect(ending.openProgress).toBe(1);
    expect(ending.chapter1Completed).toBe(true);
    expect(events).toEqual(['display_case_opened', 'chapter_complete']);

    ending.reset();
    expect(ending.displayCaseState).toBe('CLOSED');
    expect(ending.openProgress).toBe(0);
    expect(ending.chapter1Completed).toBe(false);
  });
});
