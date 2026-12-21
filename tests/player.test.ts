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
    sprint: false,
    crouch: false,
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

describe('PlayerController (Slice 2: Sprint & Crouch Movement Mechanics)', () => {
  const lowCeiling: AABB = {
    minX: -2,
    maxX: 2,
    minY: 1.2,
    maxY: 2.2,
    minZ: -3,
    maxZ: -1,
  };

  it('applies sprint speed multiplier when Shift is held', () => {
    const walker = new PlayerController({ x: 0, y: 1.7, z: 0 });
    const sprinter = new PlayerController({ x: 0, y: 1.7, z: 0 });

    const walkInput = createIdleInput();
    walkInput.forward = true;
    walker.update(0.5, walkInput, []);

    const sprintInput = createIdleInput();
    sprintInput.forward = true;
    sprintInput.sprint = true;
    sprinter.update(0.5, sprintInput, []);

    const walkDist = Math.abs(walker.position.z);
    const sprintDist = Math.abs(sprinter.position.z);

    expect(sprinter.isSprinting).toBe(true);
    expect(sprintDist).toBeGreaterThan(walkDist * 1.4);
  });

  it('applies crouch speed reduction and prevents sprinting while crouched', () => {
    const walker = new PlayerController({ x: 0, y: 1.7, z: 0 });
    const croucher = new PlayerController({ x: 0, y: 1.7, z: 0 });

    const walkInput = createIdleInput();
    walkInput.forward = true;
    walker.update(0.5, walkInput, []);

    const crouchInput = createIdleInput();
    crouchInput.forward = true;
    crouchInput.crouch = true;
    crouchInput.sprint = true;
    croucher.update(0.5, crouchInput, []);

    const walkDist = Math.abs(walker.position.z);
    const crouchDist = Math.abs(croucher.position.z);

    expect(croucher.isCrouching).toBe(true);
    expect(croucher.isSprinting).toBe(false);
    expect(crouchDist).toBeLessThan(walkDist * 0.7);
  });

  it('lowers camera eye height and collision height when crouched so player can duck under a low clearance', () => {
    const standingPlayer = new PlayerController({ x: 0, y: 1.7, z: 0 });
    const walkInput = createIdleInput();
    walkInput.forward = true;

    for (let i = 0; i < 60; i++) {
      standingPlayer.update(1 / 60, walkInput, [lowCeiling]);
    }
    // Blocked by low ceiling at z = -1 (plus radius 0.4 -> z >= -0.6)
    expect(standingPlayer.position.z).toBeGreaterThanOrEqual(-1 + standingPlayer.radius - 1e-4);

    const crouchedPlayer = new PlayerController({ x: 0, y: 1.7, z: 0 });
    const crouchInput = createIdleInput();
    crouchInput.crouch = true;

    // Allow eye height and capsule height to interpolate down
    for (let i = 0; i < 60; i++) {
      crouchedPlayer.update(1 / 60, crouchInput, [lowCeiling]);
    }

    expect(crouchedPlayer.position.y).toBeLessThan(1.1);
    expect(crouchedPlayer.height).toBeLessThan(1.1);

    // Now walk forward under the low ceiling
    crouchInput.forward = true;
    for (let i = 0; i < 60; i++) {
      crouchedPlayer.update(1 / 60, crouchInput, [lowCeiling]);
    }

    expect(crouchedPlayer.position.z).toBeLessThan(-1.5);
  });

  it('refuses to uncrouch underneath a low ceiling AABB and stands up once clear', () => {
    const player = new PlayerController({ x: 0, y: 1.7, z: -2 });
    const crouchInput = createIdleInput();
    crouchInput.crouch = true;

    // Crouch down first (in open space, then place under low ceiling)
    for (let i = 0; i < 60; i++) {
      player.update(1 / 60, crouchInput, []);
    }
    expect(player.isCrouching).toBe(true);
    expect(player.position.y).toBeLessThan(1.1);

    // Release crouch while directly underneath lowCeiling (z = -2 is inside [-3, -1])
    const releaseInput = createIdleInput();
    for (let i = 0; i < 60; i++) {
      player.update(1 / 60, releaseInput, [lowCeiling]);
    }

    expect(player.isCrouching).toBe(true);
    expect(player.position.y).toBeLessThan(1.1);

    // Move out from under the low ceiling (past z = -3) and release crouch
    const moveOutInput = createIdleInput();
    moveOutInput.forward = true;
    for (let i = 0; i < 90; i++) {
      player.update(1 / 60, moveOutInput, [lowCeiling]);
    }

    expect(player.position.z).toBeLessThan(-3 - player.radius);
    expect(player.isCrouching).toBe(false);
    expect(player.position.y).toBeCloseTo(1.7, 2);
  });
});
