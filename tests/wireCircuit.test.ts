import { describe, it, expect } from 'vitest';
import {
  CeilingVentScareController,
  CeilingVentScareEvent,
  pointToSegmentDistanceXZ,
  WireCircuitConfig,
  WireCircuitEvent,
  WireCircuitSolver,
} from '../src/mechanics/wireCircuit';
import { Vec3 } from '../src/types/game';

function vec(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

function createPowerRoomCircuitConfig(maxTetherLength = 22): WireCircuitConfig {
  return {
    socketId: 'power-live-socket',
    socketPosition: vec(8.2, 1.5, -23.75),
    receptorId: 'power-breaker-receptor',
    receptorPosition: vec(16.75, 1.5, -19.0),
    poles: [
      { id: 'power-pole-1', position: vec(11.5, 1.5, -21.2), radius: 0.65 },
      { id: 'power-pole-2', position: vec(13.8, 1.5, -16.8), radius: 0.65 },
    ],
    maxTetherLength,
  };
}

describe('WireCircuitSolver (Slice 10: Conductive Pole Wire-Routing Engine)', () => {
  it('starts in IDLE state with no live connection or wrapped poles', () => {
    const solver = new WireCircuitSolver(createPowerRoomCircuitConfig());

    expect(solver.state).toBe('IDLE');
    expect(solver.isLive()).toBe(false);
    expect(solver.getWrappedPoleIds()).toEqual([]);
    expect(solver.totalLength).toBe(0);
    expect(solver.getPathWaypoints()).toEqual([]);
  });

  it('tracks live socket connection and updates active path length from socket to anchor', () => {
    const events: WireCircuitEvent[] = [];
    const solver = new WireCircuitSolver(createPowerRoomCircuitConfig(), (e) => events.push(e));

    // Wrong socket ID is ignored
    expect(solver.connectSocket('wrong-socket')).toBe(false);
    expect(solver.state).toBe('IDLE');

    // Correct live socket connects
    expect(solver.connectSocket('power-live-socket')).toBe(true);
    expect(solver.state).toBe('LIVE');
    expect(solver.isLive()).toBe(true);

    solver.update(vec(8.2, 1.5, -19.75));
    expect(solver.totalLength).toBeCloseTo(4.0, 3);
    expect(solver.getPathWaypoints()).toHaveLength(2);
    expect(events).toEqual(['connected_socket']);

    // Manual disconnect returns to IDLE
    solver.disconnect();
    expect(solver.state).toBe('IDLE');
    expect(solver.totalLength).toBe(0);
    expect(events).toEqual(['connected_socket', 'disconnected']);
  });

  it('validates max tether length and snaps the circuit if player stretches beyond limit', () => {
    const events: WireCircuitEvent[] = [];
    const solver = new WireCircuitSolver(createPowerRoomCircuitConfig(10), (e) => events.push(e));

    solver.connectSocket('power-live-socket');
    // 5m away is within 10m limit
    solver.update(vec(8.2, 1.5, -18.75));
    expect(solver.state).toBe('LIVE');
    expect(solver.totalLength).toBeCloseTo(5.0, 3);

    // 12m away exceeds 10m maxTetherLength -> snaps back to IDLE
    solver.update(vec(8.2, 1.5, -11.75));
    expect(solver.state).toBe('IDLE');
    expect(solver.getWrappedPoleIds()).toEqual([]);
    expect(solver.totalLength).toBe(0);
    expect(events).toEqual(['connected_socket', 'tether_snapped']);
  });

  it('detects line-segment intersection around required conductive poles without duplicating wraps', () => {
    const events: WireCircuitEvent[] = [];
    const solver = new WireCircuitSolver(createPowerRoomCircuitConfig(), (e) => events.push(e));

    // Verify 2D XZ point-to-segment helper directly
    expect(pointToSegmentDistanceXZ(vec(0, 1.5, 0), vec(-2, 1.5, 0), vec(2, 1.5, 0))).toBeCloseTo(0, 5);
    expect(pointToSegmentDistanceXZ(vec(0, 1.5, 3), vec(-2, 1.5, 0), vec(2, 1.5, 0))).toBeCloseTo(3, 5);

    solver.connectSocket('power-live-socket');

    // Move to a point where the segment from socket (8.2, -23.75) to anchor passes through pole 1 (11.5, -21.2)
    solver.update(vec(14.8, 1.5, -18.65));
    expect(solver.getWrappedPoleIds()).toEqual(['power-pole-1']);

    // Staying near pole 1 must not double-wrap it
    solver.update(vec(14.5, 1.5, -18.5));
    expect(solver.getWrappedPoleIds()).toEqual(['power-pole-1']);

    // Now route past pole 2 (13.8, -16.8) so segment from pole 1 to anchor intersects pole 2
    solver.update(vec(15.2, 1.5, -14.1));
    expect(solver.getWrappedPoleIds()).toEqual(['power-pole-1', 'power-pole-2']);
    expect(events).toEqual(['connected_socket', 'pole_wrapped', 'pole_wrapped']);

    // Path should now contain: socket -> pole 1 -> pole 2 -> anchor
    expect(solver.getPathWaypoints()).toHaveLength(4);
  });

  it('does NOT fire breaker completion if not all required poles are wrapped', () => {
    const events: WireCircuitEvent[] = [];
    const solver = new WireCircuitSolver(createPowerRoomCircuitConfig(), (e) => events.push(e));

    solver.connectSocket('power-live-socket');

    // Attempt direct connection to receptor with 0 poles wrapped
    expect(solver.connectReceptor('power-breaker-receptor')).toBe(false);
    expect(solver.state).toBe('LIVE');

    // Wrap only pole 1, then try receptor again -> still rejected
    solver.update(vec(14.8, 1.5, -18.65));
    expect(solver.getWrappedPoleIds()).toEqual(['power-pole-1']);
    expect(solver.connectReceptor('power-breaker-receptor')).toBe(false);
    expect(solver.state).toBe('LIVE');
    expect(events).not.toContain('completed');
  });

  it('fires breaker completion only when all poles are wrapped and connected to receptor within max length', () => {
    const events: WireCircuitEvent[] = [];
    const solver = new WireCircuitSolver(createPowerRoomCircuitConfig(22), (e) => events.push(e));

    solver.connectSocket('power-live-socket');
    // Wrap pole 1
    solver.update(vec(14.8, 1.5, -18.65));
    // Wrap pole 2
    solver.update(vec(15.2, 1.5, -14.1));
    expect(solver.getWrappedPoleIds()).toEqual(['power-pole-1', 'power-pole-2']);

    // Wrong receptor ID is ignored
    expect(solver.connectReceptor('wrong-receptor')).toBe(false);
    expect(solver.state).toBe('LIVE');

    // Valid receptor completes the circuit
    expect(solver.connectReceptor('power-breaker-receptor')).toBe(true);
    expect(solver.state).toBe('COMPLETED');
    expect(solver.isCompleted()).toBe(true);
    expect(events).toEqual(['connected_socket', 'pole_wrapped', 'pole_wrapped', 'completed']);

    // Locked path is socket -> pole 1 -> pole 2 -> receptor
    const waypoints = solver.getPathWaypoints();
    expect(waypoints).toHaveLength(4);
    expect(waypoints[waypoints.length - 1]).toEqual(vec(16.75, 1.5, -19.0));

    // Disconnecting after completion keeps COMPLETED state
    solver.disconnect();
    expect(solver.state).toBe('COMPLETED');
  });

  it('rejects breaker completion if final routed length to receptor exceeds maxTetherLength', () => {
    const events: WireCircuitEvent[] = [];
    // Optimal length socket->pole1->pole2->receptor is ~12.81m; cap at 11m
    const solver = new WireCircuitSolver(createPowerRoomCircuitConfig(11), (e) => events.push(e));

    solver.connectSocket('power-live-socket');
    solver.update(vec(11.8, 1.5, -20.9)); // wraps pole 1 (~4.5m)
    solver.update(vec(13.9, 1.5, -16.6)); // wraps pole 2 (~9.3m <= 11m)
    expect(solver.getWrappedPoleIds()).toEqual(['power-pole-1', 'power-pole-2']);

    // Connecting to receptor at (16.75, 1.5, -19.0) pushes total to ~12.81m > 11m
    expect(solver.connectReceptor('power-breaker-receptor')).toBe(false);
    expect(solver.state).toBe('IDLE');
    expect(events).toContain('tether_snapped');
    expect(events).not.toContain('completed');
  });
});

describe('CeilingVentScareController (Slice 10: Scripted Power Room Ceiling-Vent Limb Scare)', () => {
  it('triggers once upon entering Zone 3 Power Room and advances to DONE', () => {
    const events: CeilingVentScareEvent[] = [];
    const scare = new CeilingVentScareController(1.5, (e) => events.push(e));

    expect(scare.state).toBe('IDLE');
    expect(scare.progress).toBe(0);

    expect(scare.trigger()).toBe(true);
    expect(scare.state).toBe('ACTIVE');
    // Second trigger is ignored
    expect(scare.trigger()).toBe(false);

    scare.update(0.75);
    expect(scare.state).toBe('ACTIVE');
    expect(scare.progress).toBeCloseTo(0.5, 5);

    scare.update(0.75);
    expect(scare.state).toBe('DONE');
    expect(scare.progress).toBe(1);
    expect(events).toEqual(['triggered', 'finished']);
  });
});
