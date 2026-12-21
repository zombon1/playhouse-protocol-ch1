import * as THREE from 'three';
import { describe, it, expect } from 'vitest';
import { InputState } from '../src/core/input';
import { PlayerController } from '../src/core/player';
import { GrabPack, ScannerController } from '../src/mechanics/grabpack';
import { buildLobbyRoom, SecurityShutterDoor } from '../src/world/worldBuilder';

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
});
