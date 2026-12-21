import { describe, it, expect } from 'vitest';
import { PlayerController } from '../src/core/player';
import { InputState } from '../src/core/input';
import { AABB } from '../src/types/game';

function createIdleInput(): InputState {
  return {
    forward: false,
    backward: false,
    left: false,
    right: false,
    mouseDeltaX: 0,
    mouseDeltaY: 0,
    pointerLocked: true,
  };
}

describe('PlayerController (Slice 1: Mouse Look & WASD + AABB Wall Collision)', () => {
  const roomWalls: AABB[] = [
    // North wall at z = -6
    { minX: -6, maxX: 6, minY: 0, maxY: 4, minZ: -6.5, maxZ: -6 },
    // South wall at z = 6
    { minX: -6, maxX: 6, minY: 0, maxY: 4, minZ: 6, maxZ: 6.5 },
    // West wall at x = -6
    { minX: -6.5, maxX: -6, minY: 0, maxY: 4, minZ: -6, maxZ: 6 },
    // East wall at x = 6
    { minX: 6, maxX: 6.5, minY: 0, maxY: 4, minZ: -6, maxZ: 6 },
  ];

  it('updates yaw and pitch from mouse deltas when pointer is locked', () => {
    const player = new PlayerController({ x: 0, y: 1.7, z: 0 });
    const input = createIdleInput();
    input.mouseDeltaX = 120;
    input.mouseDeltaY = 60;

    player.update(1 / 60, input, []);

    expect(player.yaw).toBeLessThan(0);
    expect(player.pitch).toBeLessThan(0);
  });

  it('clamps vertical pitch within safe vertical bounds (-85 deg to +85 deg)', () => {
    const player = new PlayerController({ x: 0, y: 1.7, z: 0 });
    const input = createIdleInput();
    input.mouseDeltaY = -50000; // Look straight up massively
    player.update(1 / 60, input, []);

    const maxPitch = (85 * Math.PI) / 180;
    expect(player.pitch).toBeCloseTo(maxPitch, 4);

    input.mouseDeltaY = 100000; // Look straight down massively
    player.update(1 / 60, input, []);
    expect(player.pitch).toBeCloseTo(-maxPitch, 4);
  });

  it('moves forward, backward, left, and right along the horizontal plane with WASD', () => {
    const player = new PlayerController({ x: 0, y: 1.7, z: 0 });

    // Forward (facing -Z at yaw = 0)
    const forwardInput = createIdleInput();
    forwardInput.forward = true;
    player.update(0.5, forwardInput, []);
    expect(player.position.z).toBeLessThan(0);
    expect(player.position.x).toBeCloseTo(0, 5);

    // Strafe right (+X at yaw = 0)
    const rightInput = createIdleInput();
    rightInput.right = true;
    player.update(0.5, rightInput, []);
    expect(player.position.x).toBeGreaterThan(0);
  });

  it('resolves AABB wall collisions and prevents walking through room walls', () => {
    const player = new PlayerController({ x: 0, y: 1.7, z: -5.4 });
    const input = createIdleInput();
    input.forward = true;

    // Walk forward into the North wall (maxZ = -6, player radius = 0.4 -> stops at -5.6)
    for (let i = 0; i < 60; i++) {
      player.update(1 / 60, input, roomWalls);
    }

    expect(player.position.z).toBeGreaterThanOrEqual(-6 + player.radius - 1e-4);
  });
});
