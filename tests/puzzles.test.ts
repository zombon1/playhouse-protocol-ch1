import * as THREE from 'three';
import { describe, it, expect, vi } from 'vitest';
import {
  ColorKeypadPuzzle,
  SECURITY_KEYPAD_CODE,
} from '../src/mechanics/puzzles';
import {
  BLUE_VHS_TAPE,
  GREEN_VHS_TAPE,
  VhsPlayerController,
} from '../src/mechanics/vhsPlayer';
import { buildLobbyRoom } from '../src/world/worldBuilder';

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
