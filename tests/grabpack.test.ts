import { describe, it, expect } from 'vitest';
import {
  DEFAULT_GRABPACK_CONFIG,
  GrabPack,
  GrabPackEvent,
  GrabPackHit,
  ScannerController,
  ScannerEvent,
} from '../src/mechanics/grabpack';
import { Vec3 } from '../src/types/game';

function vec(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

describe('GrabPack (Slice 4: Single-Hand Launch & Retract Mechanic)', () => {
  it('starts in IDLE state at the anchor with zero cable length', () => {
    const grabPack = new GrabPack();

    expect(grabPack.state).toBe('IDLE');
    expect(grabPack.cableLength).toBe(0);
    expect(grabPack.attachedTargetId).toBeNull();
  });

  it('transitions IDLE -> EXTENDING -> ATTACHED -> RETRACTING -> IDLE on a valid surface hit', () => {
    const events: GrabPackEvent[] = [];
    const grabPack = new GrabPack(
      { maxReach: 12, extendSpeed: 20, baseRetractSpeed: 20, retractTensionFactor: 1.5 },
      (e) => events.push(e)
    );
    const anchor = vec(0, 1.5, 0);
    const direction = vec(0, 0, -1);
    const hit: GrabPackHit = {
      point: vec(0, 1.5, -6),
      distance: 6,
      normal: vec(0, 0, 1),
      targetId: 'north-wall',
    };

    const fired = grabPack.fire(anchor, direction, hit);
    expect(fired).toBe(true);
    expect(grabPack.state).toBe('EXTENDING');

    // Partially extended after 0.1s (2m out of 6m)
    grabPack.update(0.1, anchor);
    expect(grabPack.state).toBe('EXTENDING');
    expect(grabPack.handPosition.z).toBeCloseTo(-2, 3);
    expect(grabPack.cableLength).toBeCloseTo(2, 3);

    // Reaches target after another 0.25s (total 0.35s >= 0.3s needed)
    grabPack.update(0.25, anchor);
    expect(grabPack.state).toBe('ATTACHED');
    expect(grabPack.handPosition).toEqual(hit.point);
    expect(grabPack.attachedTargetId).toBe('north-wall');
    expect(grabPack.cableLength).toBeCloseTo(6, 3);

    // Release triggers retraction
    grabPack.retract();
    expect(grabPack.state).toBe('RETRACTING');
    expect(grabPack.attachedTargetId).toBeNull();

    // Advance until docked back at anchor
    for (let i = 0; i < 60; i++) {
      grabPack.update(1 / 60, anchor);
    }

    expect(grabPack.state).toBe('IDLE');
    expect(grabPack.cableLength).toBe(0);
    expect(grabPack.handPosition).toEqual(anchor);
    expect(events).toEqual(['launch', 'attach', 'retract', 'dock']);
  });

  it('enforces max cable reach limit when firing with no hit or beyond maxReach', () => {
    const grabPack = new GrabPack({
      maxReach: 10,
      extendSpeed: 25,
      baseRetractSpeed: 25,
    });
    const anchor = vec(0, 1.5, 0);
    const direction = vec(0, 0, -1);

    // Hit is beyond maxReach (15m > 10m), so it must not attach
    const farHit: GrabPackHit = {
      point: vec(0, 1.5, -15),
      distance: 15,
      normal: vec(0, 0, 1),
    };

    grabPack.fire(anchor, direction, farHit);
    expect(grabPack.state).toBe('EXTENDING');

    // Advance in small steps and confirm cable never exceeds maxReach
    let peakLength = 0;
    let sawRetracting = false;
    for (let i = 0; i < 60; i++) {
      grabPack.update(1 / 60, anchor);
      peakLength = Math.max(peakLength, grabPack.cableLength);
      if (grabPack.state === 'RETRACTING') {
        sawRetracting = true;
      }
      expect(grabPack.state).not.toBe('ATTACHED');
    }

    expect(peakLength).toBeLessThanOrEqual(10 + 1e-4);
    expect(peakLength).toBeGreaterThan(9.5);
    expect(sawRetracting).toBe(true);
    expect(grabPack.state).toBe('IDLE');
  });

  it('auto-detaches and retracts if player moves beyond maxReach while ATTACHED', () => {
    const grabPack = new GrabPack({ maxReach: 8, extendSpeed: 40 });
    const anchor = vec(0, 1.5, 0);
    const hit: GrabPackHit = {
      point: vec(0, 1.5, -6),
      distance: 6,
    };

    grabPack.fire(anchor, vec(0, 0, -1), hit);
    grabPack.update(0.25, anchor);
    expect(grabPack.state).toBe('ATTACHED');

    // Player backs up to z = +3 -> cable length would be 9m > 8m maxReach
    const backedUpAnchor = vec(0, 1.5, 3);
    grabPack.update(1 / 60, backedUpAnchor);

    expect(grabPack.state).toBe('RETRACTING');
    expect(grabPack.attachedTargetId).toBeNull();
  });

  it('calculates retraction speed scaling with cable distance and clamped to maxRetractSpeed', () => {
    const grabPack = new GrabPack({
      baseRetractSpeed: 20,
      retractTensionFactor: 2.0,
      maxRetractSpeed: 45,
    });

    expect(grabPack.getRetractSpeed(0)).toBeCloseTo(20, 5);
    expect(grabPack.getRetractSpeed(5)).toBeCloseTo(30, 5);
    expect(grabPack.getRetractSpeed(10)).toBeCloseTo(40, 5);
    // Clamped at maxRetractSpeed
    expect(grabPack.getRetractSpeed(25)).toBeCloseTo(45, 5);
    expect(grabPack.getRetractSpeed(-5)).toBeCloseTo(20, 5);
  });

  it('allows early retraction mid-flight and ignores duplicate fire calls while active', () => {
    const grabPack = new GrabPack({
      ...DEFAULT_GRABPACK_CONFIG,
      maxReach: 12,
      extendSpeed: 10,
    });
    const anchor = vec(0, 1.5, 0);
    const hit: GrabPackHit = { point: vec(0, 1.5, -10), distance: 10 };

    expect(grabPack.fire(anchor, vec(0, 0, -1), hit)).toBe(true);
    grabPack.update(0.2, anchor);
    expect(grabPack.state).toBe('EXTENDING');

    // Duplicate fire while busy should return false
    expect(grabPack.fire(anchor, vec(0, 0, -1), hit)).toBe(false);

    // Release mid-flight
    grabPack.retract();
    expect(grabPack.state).toBe('RETRACTING');

    for (let i = 0; i < 30; i++) {
      grabPack.update(1 / 60, anchor);
    }
    expect(grabPack.state).toBe('IDLE');
  });
});

describe('ScannerController (Slice 5: Handprint Scanner with 5-Second Hold Progress)', () => {
  const scannerHit: GrabPackHit = {
    point: vec(1.65, 1.5, -5.75),
    distance: 5,
    normal: vec(0, 0, 1),
    targetId: 'lobby-blue-scanner',
  };

  function attachToScanner(grabPack: GrabPack, anchor: Vec3): void {
    grabPack.fire(anchor, vec(0, 0, -1), scannerHit);
    grabPack.update(0.5, anchor);
    expect(grabPack.state).toBe('ATTACHED');
    expect(grabPack.attachedTargetId).toBe('lobby-blue-scanner');
  }

  it('starts in IDLE state with zero progress', () => {
    const scanner = new ScannerController({ targetId: 'lobby-blue-scanner' });

    expect(scanner.state).toBe('IDLE');
    expect(scanner.elapsed).toBe(0);
    expect(scanner.progress).toBe(0);
    expect(scanner.durationSeconds).toBe(5);
  });

  it('increments hold progress while the matching Blue Hand stays attached', () => {
    const events: ScannerEvent[] = [];
    const grabPack = new GrabPack({ extendSpeed: 40 });
    const scanner = new ScannerController(
      { targetId: 'lobby-blue-scanner', requiredHand: 'blue', durationSeconds: 5 },
      (e) => events.push(e)
    );
    const anchor = vec(1.65, 1.5, -0.75);

    attachToScanner(grabPack, anchor);

    scanner.update(1.5, grabPack, 'blue');
    expect(scanner.state).toBe('SCANNING');
    expect(scanner.elapsed).toBeCloseTo(1.5, 5);
    expect(scanner.progress).toBeCloseTo(0.3, 5);

    scanner.update(1.0, grabPack, 'blue');
    expect(scanner.state).toBe('SCANNING');
    expect(scanner.elapsed).toBeCloseTo(2.5, 5);
    expect(scanner.progress).toBeCloseTo(0.5, 5);
    expect(events).toEqual(['start']);
  });

  it('resets progress to 0 on early detachment', () => {
    const events: ScannerEvent[] = [];
    const grabPack = new GrabPack({ extendSpeed: 40 });
    const scanner = new ScannerController(
      { targetId: 'lobby-blue-scanner', requiredHand: 'blue', durationSeconds: 5 },
      (e) => events.push(e)
    );
    const anchor = vec(1.65, 1.5, -0.75);

    attachToScanner(grabPack, anchor);
    scanner.update(3.0, grabPack, 'blue');
    expect(scanner.state).toBe('SCANNING');
    expect(scanner.progress).toBeCloseTo(0.6, 5);

    // Player releases early
    grabPack.retract();
    scanner.update(1 / 60, grabPack, 'blue');

    expect(scanner.state).toBe('IDLE');
    expect(scanner.elapsed).toBe(0);
    expect(scanner.progress).toBe(0);
    expect(events).toEqual(['start', 'reset']);
  });

  it('transitions to COMPLETED at 5.0 seconds and stays COMPLETED after detachment', () => {
    const events: ScannerEvent[] = [];
    const grabPack = new GrabPack({ extendSpeed: 40 });
    const scanner = new ScannerController(
      { targetId: 'lobby-blue-scanner', requiredHand: 'blue', durationSeconds: 5 },
      (e) => events.push(e)
    );
    const anchor = vec(1.65, 1.5, -0.75);

    attachToScanner(grabPack, anchor);

    // Hold for 5.0 seconds in 60Hz frames
    for (let i = 0; i < 300; i++) {
      scanner.update(1 / 60, grabPack, 'blue');
    }

    expect(scanner.state).toBe('COMPLETED');
    expect(scanner.elapsed).toBeCloseTo(5.0, 5);
    expect(scanner.progress).toBe(1);
    expect(events).toEqual(['start', 'complete']);

    // Retracting after completion must keep COMPLETED state
    grabPack.retract();
    scanner.update(0.1, grabPack, 'blue');
    expect(scanner.state).toBe('COMPLETED');
    expect(scanner.progress).toBe(1);
    expect(events).toEqual(['start', 'complete']);
  });

  it('does not progress for non-matching hand or different targetId', () => {
    const grabPack = new GrabPack({ extendSpeed: 40 });
    const scanner = new ScannerController({
      targetId: 'lobby-blue-scanner',
      requiredHand: 'blue',
      durationSeconds: 5,
    });
    const anchor = vec(0, 1.5, 0);

    // Attached to a different target
    grabPack.fire(anchor, vec(0, 0, -1), {
      point: vec(0, 1.5, -5),
      distance: 5,
      targetId: 'north-wall',
    });
    grabPack.update(0.5, anchor);
    scanner.update(2.0, grabPack, 'blue');
    expect(scanner.state).toBe('IDLE');
    expect(scanner.progress).toBe(0);

    // Attached to the scanner target, but with the wrong hand
    grabPack.retract();
    for (let i = 0; i < 60; i++) grabPack.update(1 / 60, anchor);
    attachToScanner(grabPack, vec(1.65, 1.5, -0.75));
    scanner.update(2.0, grabPack, 'red');
    expect(scanner.state).toBe('IDLE');
    expect(scanner.progress).toBe(0);
  });
});
