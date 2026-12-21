import { AABB, Vec3 } from '../types/game';
import { InputState } from './input';

const MAX_PITCH = (85 * Math.PI) / 180;
const BASE_MOUSE_SENSITIVITY = 0.0022;
const WALK_SPEED = 4.2;

export class PlayerController {
  public position: Vec3;
  public yaw = 0;
  public pitch = 0;
  public readonly radius = 0.4;
  public readonly height = 1.7;

  constructor(initialPosition: Vec3 = { x: 0, y: 1.7, z: 3.5 }) {
    this.position = { ...initialPosition };
  }

  public update(dt: number, input: InputState, colliders: AABB[], sensitivity = 1.0): void {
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

    const length = Math.hypot(moveX, moveZ);
    if (length > 0) {
      moveX = (moveX / length) * WALK_SPEED * dt;
      moveZ = (moveZ / length) * WALK_SPEED * dt;
    }

    // Apply horizontal movement and resolve collisions per-axis for smooth wall sliding
    this.position.x += moveX;
    this.resolveCollisions(colliders);

    this.position.z += moveZ;
    this.resolveCollisions(colliders);
  }

  private resolveCollisions(colliders: AABB[]): void {
    const playerMinY = this.position.y - this.height;
    const playerMaxY = this.position.y;

    for (const box of colliders) {
      // Skip boxes that do not overlap vertically with the player cylinder
      if (playerMaxY <= box.minY || playerMinY >= box.maxY) {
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
