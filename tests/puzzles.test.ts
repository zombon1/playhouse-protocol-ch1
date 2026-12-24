import * as THREE from 'three';
import { describe, it, expect, vi } from 'vitest';
import {
  DualHandScannerController,
  GrabPack,
} from '../src/mechanics/grabpack';
import {
  ColorKeypadPuzzle,
  CRANE_FUSE_IDS,
  FuseBoxPuzzle,
  MakeAFriendPuzzle,
  SECURITY_KEYPAD_CODE,
} from '../src/mechanics/puzzles';
import {
  BLUE_VHS_TAPE,
  GREEN_VHS_TAPE,
  VhsPlayerController,
} from '../src/mechanics/vhsPlayer';
import { buildLobbyRoom } from '../src/world/worldBuilder';
import {
  ASSEMBLY_LEVER_ASSEMBLING_ID,
  ASSEMBLY_LEVER_MOLDING_ID,
  ASSEMBLY_LEVER_PAINTING_ID,
  CRANE_FUSE_PANEL_ID,
  DUAL_SCANNER_LEFT_ID,
  DUAL_SCANNER_RIGHT_ID,
  RED_HAND_PICKUP_ID,
  TOY_EXIT_PEDESTAL_ID,
  TOY_PICKUP_ID,
} from '../src/world/zonesMid';

describe('ColorKeypadPuzzle (Slice 8)', () => {
  it('uses the Gift Shop train sequence Green -> Pink -> Yellow -> Red by default', () => {
    expect(SECURITY_KEYPAD_CODE).toEqual(['green', 'pink', 'yellow', 'red']);
  });

  it('unlocks the security door on the exact 4-color sequence', () => {
    const events: string[] = [];
    const keypad = new ColorKeypadPuzzle(SECURITY_KEYPAD_CODE, {
      onEvent: (event) => events.push(event),
    });

    expect(keypad.state).toBe('LOCKED');
    expect(keypad.isUnlocked()).toBe(false);

    expect(keypad.press('green')).toBe('LOCKED');
    expect(keypad.press('pink')).toBe('LOCKED');
    expect(keypad.press('yellow')).toBe('LOCKED');
    expect(keypad.getEntered()).toEqual(['green', 'pink', 'yellow']);

    expect(keypad.press('red')).toBe('UNLOCKED');
    expect(keypad.isUnlocked()).toBe(true);
    expect(events).toEqual(['press', 'press', 'press', 'press', 'unlock']);

    // Further presses after unlock are ignored
    expect(keypad.press('green')).toBe('UNLOCKED');
  });

  it('rejects wrong 4-color sequences and resets cleanly after error delay or on next input', () => {
    const events: string[] = [];
    const keypad = new ColorKeypadPuzzle(SECURITY_KEYPAD_CODE, {
      errorResetDelay: 0.8,
      onEvent: (event) => events.push(event),
    });

    keypad.press('red');
    keypad.press('yellow');
    keypad.press('pink');
    expect(keypad.press('green')).toBe('ERROR');
    expect(keypad.isUnlocked()).toBe(false);
    expect(events).toContain('wrong');

    // Advances past error delay and resets back to LOCKED with empty buffer
    keypad.update(0.4);
    expect(keypad.state).toBe('ERROR');
    keypad.update(0.5);
    expect(keypad.state).toBe('LOCKED');
    expect(keypad.getEntered()).toEqual([]);

    // Can now enter the correct code and unlock
    for (const color of SECURITY_KEYPAD_CODE) {
      keypad.press(color);
    }
    expect(keypad.state).toBe('UNLOCKED');
    expect(keypad.isUnlocked()).toBe(true);
  });

  it('allows immediate retry while in ERROR state without waiting for timer', () => {
    const keypad = new ColorKeypadPuzzle(SECURITY_KEYPAD_CODE, { errorResetDelay: 2.0 });

    keypad.press('green');
    keypad.press('green');
    keypad.press('green');
    expect(keypad.press('green')).toBe('ERROR');

    // Pressing the first color of the real sequence clears ERROR and starts fresh
    expect(keypad.press('green')).toBe('LOCKED');
    expect(keypad.press('pink')).toBe('LOCKED');
    expect(keypad.press('yellow')).toBe('LOCKED');
    expect(keypad.press('red')).toBe('UNLOCKED');
  });
});

describe('VhsPlayerController (Slice 8)', () => {
  it('collects tapes once, rejects missing tapes, and plays matching VCR color', () => {
    const onEvent = vi.fn();
    const vhs = new VhsPlayerController([GREEN_VHS_TAPE, BLUE_VHS_TAPE], onEvent);

    expect(vhs.state).toBe('IDLE');
    expect(vhs.hasTape(GREEN_VHS_TAPE.id)).toBe(false);

    // Cannot play before collecting
    expect(vhs.insertIntoVcr('green')).toBe(false);
    expect(vhs.state).toBe('IDLE');
    expect(onEvent).toHaveBeenCalledWith('missing_tape', undefined);

    // Collect Green VHS tape once
    expect(vhs.collectTape(GREEN_VHS_TAPE.id)).toBe(true);
    expect(vhs.collectTape(GREEN_VHS_TAPE.id)).toBe(false);
    expect(vhs.hasTape(GREEN_VHS_TAPE.id)).toBe(true);

    // Wrong VCR color rejected when inserting by ID
    expect(vhs.insertTapeById(GREEN_VHS_TAPE.id, 'blue')).toBe(false);
    expect(vhs.state).toBe('IDLE');

    // Matching VCR color starts playback
    expect(vhs.insertIntoVcr('green')).toBe(true);
    expect(vhs.state).toBe('PLAYING');
    expect(vhs.activeTape?.id).toBe(GREEN_VHS_TAPE.id);
    expect(vhs.getCurrentSubtitle()).not.toBeNull();
  });

  it('advances playback progress, subtitles, and transitions to COMPLETED', () => {
    const events: string[] = [];
    const vhs = new VhsPlayerController(
      [GREEN_VHS_TAPE, BLUE_VHS_TAPE],
      (event) => events.push(event)
    );

    vhs.collectTape(BLUE_VHS_TAPE.id);
    expect(vhs.insertIntoVcr('blue')).toBe(true);
    expect(vhs.state).toBe('PLAYING');

    vhs.update(BLUE_VHS_TAPE.duration * 0.5);
    expect(vhs.state).toBe('PLAYING');
    expect(vhs.getProgress()).toBeCloseTo(0.5, 2);
    expect(typeof vhs.getCurrentSubtitle()).toBe('string');

    vhs.update(BLUE_VHS_TAPE.duration);
    expect(vhs.state).toBe('COMPLETED');
    expect(vhs.getProgress()).toBe(1);
    expect(vhs.getCurrentSubtitle()).toBeNull();
    expect(events).toEqual(['collect', 'start', 'complete']);
  });
});

describe('Zone 1 Gift Shop & Security Room world integration (Slice 8)', () => {
  it('builds the Gift Shop train clue, 4 keypad buttons, Security Door, VHS tapes, VCRs, and GrabPack pickup', () => {
    const world = buildLobbyRoom(new THREE.Scene());

    expect(world.zone1.securityDoor.state).toBe('CLOSED');
    expect(world.zone1.securityDoor.isBlocking()).toBe(true);
    expect(world.zone1.trainColors).toEqual(['green', 'pink', 'yellow', 'red']);

    const ids = new Set(world.zone1.interactables.map((obj) => obj.name));
    expect(ids.has('vhs-tape-green')).toBe(true);
    expect(ids.has('vcr-green')).toBe(true);
    expect(ids.has('keypad-green')).toBe(true);
    expect(ids.has('keypad-pink')).toBe(true);
    expect(ids.has('keypad-yellow')).toBe(true);
    expect(ids.has('keypad-red')).toBe(true);
    expect(ids.has('vhs-tape-blue')).toBe(true);
    expect(ids.has('vcr-blue')).toBe(true);
    expect(ids.has('grabpack-pickup')).toBe(true);

    // Unlocking opens the Security Door and clears its collider
    world.zone1.securityDoor.open();
    world.zone1.securityDoor.update(world.zone1.securityDoor.openDuration + 0.1);
    expect(world.zone1.securityDoor.state).toBe('OPEN');
    expect(world.zone1.securityDoor.isBlocking()).toBe(false);

    // Resetting the door (e.g. loading Checkpoint 1 or New Game) closes and re-blocks it
    world.zone1.securityDoor.reset();
    expect(world.zone1.securityDoor.state).toBe('CLOSED');
    expect(world.zone1.securityDoor.isBlocking()).toBe(true);
    expect(world.zone1.securityDoor.openProgress).toBe(0);

    // Keypad unlock() marks it solved immediately on reload without emitting press events
    const keypad = new ColorKeypadPuzzle();
    keypad.unlock();
    expect(keypad.isUnlocked()).toBe(true);
    expect(keypad.state).toBe('UNLOCKED');
    keypad.reset(true);
    expect(keypad.isUnlocked()).toBe(false);
    expect(keypad.state).toBe('LOCKED');
  });
});

describe('FuseBoxPuzzle (Slice 11)', () => {
  it('collects 4 unique fuse modules, ignores duplicates/unknowns, and lowers crane once powered', () => {
    const events: string[] = [];
    const fuseBox = new FuseBoxPuzzle(CRANE_FUSE_IDS, (event) => events.push(event));

    expect(CRANE_FUSE_IDS).toHaveLength(4);
    expect(fuseBox.state).toBe('COLLECTING');
    expect(fuseBox.getCollectedCount()).toBe(0);
    expect(fuseBox.isAllCollected()).toBe(false);

    // Unknown fuse is rejected
    expect(fuseBox.collect('unknown-fuse')).toBe(false);
    expect(fuseBox.getCollectedCount()).toBe(0);

    // Collect first 3 fuses
    expect(fuseBox.collect(CRANE_FUSE_IDS[0])).toBe(true);
    expect(fuseBox.collect(CRANE_FUSE_IDS[0])).toBe(false); // duplicate ignored
    expect(fuseBox.collect(CRANE_FUSE_IDS[1])).toBe(true);
    expect(fuseBox.collect(CRANE_FUSE_IDS[2])).toBe(true);
    expect(fuseBox.state).toBe('COLLECTING');
    expect(fuseBox.lowerCrane(true)).toBe(false); // missing 4th fuse

    // Collect 4th fuse -> READY
    expect(fuseBox.collect(CRANE_FUSE_IDS[3])).toBe(true);
    expect(fuseBox.isAllCollected()).toBe(true);
    expect(fuseBox.state).toBe('READY');

    // Cannot lower crane before balcony power is restored
    expect(fuseBox.lowerCrane(false)).toBe(false);
    expect(fuseBox.state).toBe('READY');

    // Lower crane once balcony power is restored
    expect(fuseBox.lowerCrane(true)).toBe(true);
    expect(fuseBox.state).toBe('CRANE_LOWERED');
    expect(events).toEqual([
      'collect',
      'collect',
      'collect',
      'collect',
      'all_collected',
      'crane_lowered',
    ]);

    // Reset returns to COLLECTING
    fuseBox.reset();
    expect(fuseBox.state).toBe('COLLECTING');
    expect(fuseBox.getCollectedCount()).toBe(0);
    expect(fuseBox.getInsertedCount()).toBe(0);
  });

  it('requires fuses to be inserted into the wall Fuse Box Panel when requireInserted is true', () => {
    const fuseBox = new FuseBoxPuzzle(CRANE_FUSE_IDS);
    for (const id of CRANE_FUSE_IDS) fuseBox.collect(id);
    expect(fuseBox.state).toBe('READY');
    expect(fuseBox.areAllInserted()).toBe(false);

    // Cannot lower crane until fuses are physically inserted into the panel
    expect(fuseBox.lowerCrane(true, true)).toBe(false);
    expect(fuseBox.insertCollectedFuses()).toBe(4);
    expect(fuseBox.areAllInserted()).toBe(true);
    expect(fuseBox.lowerCrane(true, true)).toBe(true);
    expect(fuseBox.state).toBe('CRANE_LOWERED');
  });
});

describe('DualHandScannerController (Slice 11)', () => {
  const attachHand = (hand: GrabPack, targetId: string): void => {
    const anchor = { x: 0, y: 1.5, z: 0 };
    hand.fire(anchor, { x: 0, y: 0, z: -1 }, {
      point: { x: 0, y: 1.5, z: -2 },
      distance: 2,
      targetId,
    });
    hand.update(1, anchor);
    expect(hand.state).toBe('ATTACHED');
  };

  it('requires both left and right hands attached simultaneously and resets on early detach', () => {
    const events: string[] = [];
    const scanner = new DualHandScannerController(
      {
        leftTargetId: DUAL_SCANNER_LEFT_ID,
        rightTargetId: DUAL_SCANNER_RIGHT_ID,
        durationSeconds: 3.0,
      },
      (event) => events.push(event)
    );
    const leftHand = new GrabPack();
    const rightHand = new GrabPack();

    // Only left hand attached -> remains IDLE
    attachHand(leftHand, DUAL_SCANNER_LEFT_ID);
    expect(scanner.update(1.0, leftHand, rightHand, true)).toBe('IDLE');
    expect(scanner.progress).toBe(0);

    // Both attached but right hand not unlocked -> remains IDLE
    attachHand(rightHand, DUAL_SCANNER_RIGHT_ID);
    expect(scanner.update(1.0, leftHand, rightHand, false)).toBe('IDLE');
    expect(scanner.progress).toBe(0);

    // Both attached with right hand unlocked -> SCANNING
    expect(scanner.update(1.5, leftHand, rightHand, true)).toBe('SCANNING');
    expect(scanner.progress).toBeCloseTo(0.5, 4);

    // Detaching one hand early resets progress to 0
    rightHand.retract();
    expect(scanner.update(0.1, leftHand, rightHand, true)).toBe('IDLE');
    expect(scanner.progress).toBe(0);

    // Re-attach right hand and hold for full duration -> COMPLETED
    rightHand.update(2, { x: 0, y: 1.5, z: 0 });
    attachHand(rightHand, DUAL_SCANNER_RIGHT_ID);
    expect(scanner.update(1.5, leftHand, rightHand, true)).toBe('SCANNING');
    expect(scanner.update(1.5, leftHand, rightHand, true)).toBe('COMPLETED');
    expect(scanner.progress).toBe(1);
    expect(events).toEqual(['start', 'reset', 'start', 'complete']);
  });
});

describe('MakeAFriendPuzzle (Slice 11)', () => {
  it('enforces UNPOWERED -> POWERED -> MOLDING -> PAINTING -> ASSEMBLED -> TOY_PLACED', () => {
    const events: string[] = [];
    const machine = new MakeAFriendPuzzle((event) => events.push(event));

    expect(machine.state).toBe('UNPOWERED');
    expect(machine.pullLever('molding')).toBe('UNPOWERED');
    expect(machine.placeToy()).toBe(false);

    // Power on
    expect(machine.powerOn()).toBe(true);
    expect(machine.powerOn()).toBe(false); // already powered
    expect(machine.state).toBe('POWERED');

    // Out-of-order levers ignored
    expect(machine.pullLever('painting')).toBe('POWERED');
    expect(machine.pullLever('assembling')).toBe('POWERED');

    // Correct lever sequence
    expect(machine.pullLever('molding')).toBe('MOLDING');
    expect(machine.pullLever('assembling')).toBe('MOLDING'); // still out of order
    expect(machine.pullLever('painting')).toBe('PAINTING');
    expect(machine.placeToy()).toBe(false); // not assembled yet
    expect(machine.pullLever('assembling')).toBe('ASSEMBLED');

    // Place finished toy on exit pedestal
    expect(machine.placeToy()).toBe(true);
    expect(machine.state).toBe('TOY_PLACED');
    expect(machine.isToyPlaced()).toBe(true);
    expect(events).toEqual(['powered', 'molding', 'painting', 'assembled', 'toy_placed']);

    // Reset returns to UNPOWERED
    machine.reset();
    expect(machine.state).toBe('UNPOWERED');
    expect(machine.isToyPlaced()).toBe(false);
  });

  it('supports picking up the assembled plush toy into hand before placing on pedestal', () => {
    const machine = new MakeAFriendPuzzle();
    machine.powerOn();
    machine.pullLever('molding');
    machine.pullLever('painting');
    expect(machine.pickupToy()).toBe(false);
    machine.pullLever('assembling');

    // Requiring carried prevents teleporting toy onto pedestal before picking it up
    expect(machine.placeToy(true)).toBe(false);
    expect(machine.pickupToy()).toBe(true);
    expect(machine.carryingToy).toBe(true);
    expect(machine.placeToy(true)).toBe(true);
    expect(machine.carryingToy).toBe(false);
    expect(machine.state).toBe('TOY_PLACED');
  });
});

describe('Zone 4 Crane Hub & Zone 5 Assembly Hall world integration (Slice 11)', () => {
  it('builds Crane Hub fuses, Red Hand pickup, dual-hand hatch, catwalk circuit, 3 levers, and exit pedestal', () => {
    const world = buildLobbyRoom(new THREE.Scene());

    // Zone 4 Crane Hub
    expect(world.zone4.fuseIds).toEqual(CRANE_FUSE_IDS);
    expect(world.zone4.circuitConfig.poles).toHaveLength(2);
    expect(world.zone4.hatchDoor.state).toBe('CLOSED');
    expect(world.zone4.hatchDoor.isBlocking()).toBe(true);

    const z4Ids = new Set(world.zone4.interactables.map((obj) => obj.name));
    for (const fuseId of CRANE_FUSE_IDS) {
      expect(z4Ids.has(fuseId)).toBe(true);
    }
    expect(z4Ids.has(CRANE_FUSE_PANEL_ID)).toBe(true);
    expect(z4Ids.has(RED_HAND_PICKUP_ID)).toBe(true);

    // Opening dual-hand hatch clears its collider
    world.zone4.hatchDoor.open();
    world.zone4.hatchDoor.update(world.zone4.hatchDoor.openDuration + 0.1);
    expect(world.zone4.hatchDoor.state).toBe('OPEN');
    expect(world.zone4.hatchDoor.isBlocking()).toBe(false);

    // Zone 5 Make-A-Friend Assembly Hall
    expect(world.zone5.circuitConfig.poles).toHaveLength(3);
    expect(world.zone5.exitGate.state).toBe('CLOSED');
    expect(world.zone5.exitGate.isBlocking()).toBe(true);

    const z5Ids = new Set(world.zone5.interactables.map((obj) => obj.name));
    expect(z5Ids.has(ASSEMBLY_LEVER_MOLDING_ID)).toBe(true);
    expect(z5Ids.has(ASSEMBLY_LEVER_PAINTING_ID)).toBe(true);
    expect(z5Ids.has(ASSEMBLY_LEVER_ASSEMBLING_ID)).toBe(true);
    expect(z5Ids.has(TOY_PICKUP_ID)).toBe(true);
    expect(z5Ids.has(TOY_EXIT_PEDESTAL_ID)).toBe(true);

    // Zone triggers include zone4_crane and zone5_assembly
    const triggerZones = new Set(world.zoneTriggers.map((t) => t.zone));
    expect(triggerZones.has('zone4_crane')).toBe(true);
    expect(triggerZones.has('zone5_assembly')).toBe(true);
  });
});
