import { AABB, Vec3, ZoneId } from '../types/game';
import { InputState } from './input';

const MAX_PITCH = (85 * Math.PI) / 180;
const BASE_MOUSE_SENSITIVITY = 0.0022;
const WALK_SPEED = 4.2;
const SPRINT_MULTIPLIER = 1.6;
const CROUCH_MULTIPLIER = 0.5;
const STANDING_HEIGHT = 1.7;
const CROUCH_HEIGHT = 0.95;
const CROUCH_INTERP_SPEED = 12;

export class PlayerController {
  public position: Vec3;
  public yaw = 0;
  public pitch = 0;
  public readonly radius = 0.4;
  public height = STANDING_HEIGHT;
  public isCrouching = false;
  public isSprinting = false;
  public currentZone: ZoneId = 'zone1_lobby';
  public cameraOffset: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly floorY: number;
  private bobTime = 0;

  constructor(initialPosition: Vec3 = { x: 0, y: STANDING_HEIGHT, z: 3.5 }) {
    this.position = { ...initialPosition };
    this.floorY = initialPosition.y - STANDING_HEIGHT;
  }

  public update(
    dt: number,
    input: InputState,
    colliders: AABB[],
    sensitivity = 1.0,
    cameraShakeEnabled = true
  ): void {
    if (input.pointerLocked) {
      const lookScale = BASE_MOUSE_SENSITIVITY * sensitivity;
      this.yaw -= input.mouseDeltaX * lookScale;
      this.pitch -= input.mouseDeltaY * lookScale;
      if (this.pitch > MAX_PITCH) this.pitch = MAX_PITCH;
      if (this.pitch < -MAX_PITCH) this.pitch = -MAX_PITCH;
    }

    // Forward direction on horizontal XZ plane (yaw = 0 faces -Z)
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    // Right direction on horizontal XZ plane (yaw = 0 faces +X)
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let moveX = 0;
    let moveZ = 0;

    if (input.forward) {
      moveX += forwardX;
      moveZ += forwardZ;
    }
    if (input.backward) {
      moveX -= forwardX;
      moveZ -= forwardZ;
    }
    if (input.right) {
      moveX += rightX;
      moveZ += rightZ;
    }
    if (input.left) {
      moveX -= rightX;
      moveZ -= rightZ;
    }

    if (input.crouch) {
      this.isCrouching = true;
    } else if (this.isCrouching && this.canStandUp(colliders)) {
      this.isCrouching = false;
    }

    this.isSprinting = input.sprint && !this.isCrouching;

    const targetHeight = this.isCrouching ? CROUCH_HEIGHT : STANDING_HEIGHT;
    const interpAlpha = Math.min(1, CROUCH_INTERP_SPEED * dt);
    this.height += (targetHeight - this.height) * interpAlpha;
    if (Math.abs(targetHeight - this.height) < 1e-4) {
      this.height = targetHeight;
    }
    this.position.y = this.floorY + this.height;

    const length = Math.hypot(moveX, moveZ);
    if (length > 0) {
      let speed = WALK_SPEED;
      if (this.isCrouching) {
        speed *= CROUCH_MULTIPLIER;
      } else if (this.isSprinting) {
        speed *= SPRINT_MULTIPLIER;
      }
      moveX = (moveX / length) * speed * dt;
      moveZ = (moveZ / length) * speed * dt;
    }

    // Apply horizontal movement and resolve collisions per-axis for smooth wall sliding
    this.position.x += moveX;
    this.resolveCollisions(colliders);

    this.position.z += moveZ;
    this.resolveCollisions(colliders);

    this.updateCameraBob(dt, length > 0, cameraShakeEnabled);
  }

  private updateCameraBob(dt: number, isMoving: boolean, enabled: boolean): void {
    if (!enabled) {
      this.cameraOffset.x = 0;
      this.cameraOffset.y = 0;
      this.cameraOffset.z = 0;
      return;
    }

    if (isMoving) {
      const freq = this.isSprinting ? 11.5 : this.isCrouching ? 5.5 : 8.0;
      const amp = this.isSprinting ? 0.055 : this.isCrouching ? 0.018 : 0.032;
      this.bobTime += dt * freq;
      this.cameraOffset.x = Math.cos(this.bobTime) * amp * 0.5;
      this.cameraOffset.y = Math.sin(this.bobTime * 2) * amp;
      this.cameraOffset.z = 0;
    } else {
      const decay = Math.min(1, dt * 10);
      this.cameraOffset.x += (0 - this.cameraOffset.x) * decay;
      this.cameraOffset.y += (0 - this.cameraOffset.y) * decay;
      this.cameraOffset.z = 0;
    }
  }

  private canStandUp(colliders: AABB[]): boolean {
    const standMinY = this.floorY + CROUCH_HEIGHT;
    const standMaxY = this.floorY + STANDING_HEIGHT;
    const clearanceRadius = this.radius - 1e-3;
    const clearanceRadiusSq = clearanceRadius * clearanceRadius;

    for (const box of colliders) {
      if (standMaxY <= box.minY || standMinY >= box.maxY) {
        continue;
      }

      const closestX = Math.max(box.minX, Math.min(this.position.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(this.position.z, box.maxZ));

      const dx = this.position.x - closestX;
      const dz = this.position.z - closestZ;
      if (dx * dx + dz * dz < clearanceRadiusSq) {
        return false;
      }
    }

    return true;
  }

  public updateZone(triggers: ReadonlyArray<{ zone: ZoneId; bounds: AABB }>): boolean {
    for (const trigger of triggers) {
      const { bounds } = trigger;
      if (
        this.position.x >= bounds.minX &&
        this.position.x <= bounds.maxX &&
        this.position.y >= bounds.minY &&
        this.position.y <= bounds.maxY &&
        this.position.z >= bounds.minZ &&
        this.position.z <= bounds.maxZ
      ) {
        if (this.currentZone !== trigger.zone) {
          this.currentZone = trigger.zone;
          return true;
        }
        return false;
      }
    }
    return false;
  }

  private resolveCollisions(colliders: AABB[]): void {
    const playerMinY = this.position.y - this.height;
    const playerMaxY = this.position.y;

    for (const box of colliders) {
      // Skip degenerate/disabled boxes or boxes that do not overlap vertically
      if (
        box.minX >= box.maxX ||
        box.minZ >= box.maxZ ||
        playerMaxY <= box.minY ||
        playerMinY >= box.maxY
      ) {
        continue;
      }

      // Closest point on the AABB in XZ to the player's center
      const closestX = Math.max(box.minX, Math.min(this.position.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(this.position.z, box.maxZ));

      const dx = this.position.x - closestX;
      const dz = this.position.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < this.radius * this.radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-6) {
          const overlap = this.radius - dist;
          this.position.x += (dx / dist) * overlap;
          this.position.z += (dz / dist) * overlap;
        } else {
          // Player center is inside the AABB: push out along shallowest axis
          const penLeft = Math.abs(this.position.x - box.minX);
          const penRight = Math.abs(box.maxX - this.position.x);
          const penBack = Math.abs(this.position.z - box.minZ);
          const penFront = Math.abs(box.maxZ - this.position.z);
          const minPen = Math.min(penLeft, penRight, penBack, penFront);

          if (minPen === penLeft) {
            this.position.x = box.minX - this.radius;
          } else if (minPen === penRight) {
            this.position.x = box.maxX + this.radius;
          } else if (minPen === penBack) {
            this.position.z = box.minZ - this.radius;
          } else {
            this.position.z = box.maxZ + this.radius;
          }
        }
      }
    }
  }
}
