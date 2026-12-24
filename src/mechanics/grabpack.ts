import * as THREE from 'three';
import { Vec3 } from '../types/game';

export type GrabPackState = 'IDLE' | 'EXTENDING' | 'ATTACHED' | 'RETRACTING';
export type GrabPackEvent = 'launch' | 'attach' | 'retract' | 'dock';
export type GrabPackHand = 'blue' | 'red';
export type ScannerState = 'IDLE' | 'SCANNING' | 'COMPLETED';
export type ScannerEvent = 'start' | 'reset' | 'complete';

export interface ScannerConfig {
  targetId: string;
  requiredHand: GrabPackHand;
  durationSeconds: number;
}

export interface DualHandScannerConfig {
  leftTargetId: string;
  rightTargetId: string;
  durationSeconds: number;
}

export interface GrabPackConfig {
  maxReach: number;
  extendSpeed: number;
  baseRetractSpeed: number;
  retractTensionFactor: number;
  maxRetractSpeed: number;
}

export interface GrabPackHit {
  point: Vec3;
  distance: number;
  normal?: Vec3;
  targetId?: string;
}

export const DEFAULT_GRABPACK_CONFIG: Readonly<GrabPackConfig> = Object.freeze({
  maxReach: 14,
  extendSpeed: 28,
  baseRetractSpeed: 22,
  retractTensionFactor: 1.5,
  maxRetractSpeed: 50,
});

const dist = (a: Vec3, b: Vec3): number => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  return len <= 1e-6 ? { x: 0, y: 0, z: -1 } : { x: v.x / len, y: v.y / len, z: v.z / len };
}

const lerpVec = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});

export class GrabPack {
  public readonly maxReach: number;
  public state: GrabPackState = 'IDLE';
  public handPosition: Vec3 = { x: 0, y: 0, z: 0 };
  public cableLength = 0;
  public attachedTargetId: string | null = null;
  public attachedNormal: Vec3 | null = null;
  public cableWaypoints: Vec3[] = [];
  public energized = false;

  private readonly config: GrabPackConfig;
  private readonly onEvent?: (event: GrabPackEvent) => void;
  private targetPosition: Vec3 = { x: 0, y: 0, z: 0 };
  private willAttach = false;
  private pendingTargetId: string | null = null;
  private pendingNormal: Vec3 | null = null;

  constructor(config: Partial<GrabPackConfig> = {}, onEvent?: (event: GrabPackEvent) => void) {
    this.config = { ...DEFAULT_GRABPACK_CONFIG, ...config };
    this.maxReach = this.config.maxReach;
    this.onEvent = onEvent;
  }

  public fire(anchor: Vec3, direction: Vec3, hit: GrabPackHit | null = null): boolean {
    if (this.state !== 'IDLE') return false;

    const dir = normalize(direction);
    this.handPosition = { ...anchor };
    this.cableLength = 0;
    this.attachedTargetId = null;
    this.attachedNormal = null;

    if (hit && hit.distance <= this.maxReach) {
      this.targetPosition = { ...hit.point };
      this.willAttach = true;
      this.pendingTargetId = hit.targetId ?? null;
      this.pendingNormal = hit.normal ? normalize(hit.normal) : null;
    } else {
      this.targetPosition = {
        x: anchor.x + dir.x * this.maxReach,
        y: anchor.y + dir.y * this.maxReach,
        z: anchor.z + dir.z * this.maxReach,
      };
      this.willAttach = false;
      this.pendingTargetId = null;
      this.pendingNormal = null;
    }

    this.state = 'EXTENDING';
    this.onEvent?.('launch');
    return true;
  }

  public setCableRoute(waypoints: Vec3[], energized: boolean): void {
    this.cableWaypoints = waypoints.map((p) => ({ x: p.x, y: p.y, z: p.z }));
    this.energized = energized;
  }

  public clearCableRoute(): void {
    this.cableWaypoints = [];
    this.energized = false;
  }

  public retract(): void {
    if (this.state !== 'ATTACHED' && this.state !== 'EXTENDING') return;
    this.attachedTargetId = null;
    this.attachedNormal = null;
    this.willAttach = false;
    this.clearCableRoute();
    this.state = 'RETRACTING';
    this.onEvent?.('retract');
  }

  public getRetractSpeed(distance: number): number {
    const speed =
      this.config.baseRetractSpeed + Math.max(0, distance) * this.config.retractTensionFactor;
    return Math.min(this.config.maxRetractSpeed, speed);
  }

  public update(dt: number, anchor: Vec3): void {
    if (this.state === 'IDLE') {
      this.handPosition = { ...anchor };
      this.cableLength = 0;
      return;
    }

    if (this.state === 'EXTENDING') {
      const remaining = dist(this.handPosition, this.targetPosition);
      const step = this.config.extendSpeed * dt;
      if (remaining <= step || remaining <= 1e-4) {
        this.handPosition = { ...this.targetPosition };
        this.cableLength = dist(anchor, this.handPosition);
        if (this.willAttach && this.cableLength <= this.maxReach + 1e-4) {
          this.state = 'ATTACHED';
          this.attachedTargetId = this.pendingTargetId;
          this.attachedNormal = this.pendingNormal ? { ...this.pendingNormal } : null;
          this.onEvent?.('attach');
        } else {
          this.state = 'RETRACTING';
          this.onEvent?.('retract');
        }
        return;
      }

      this.handPosition = lerpVec(this.handPosition, this.targetPosition, step / remaining);
      this.cableLength = dist(anchor, this.handPosition);
      if (this.cableLength >= this.maxReach) {
        const dir = normalize({
          x: this.handPosition.x - anchor.x,
          y: this.handPosition.y - anchor.y,
          z: this.handPosition.z - anchor.z,
        });
        this.handPosition = {
          x: anchor.x + dir.x * this.maxReach,
          y: anchor.y + dir.y * this.maxReach,
          z: anchor.z + dir.z * this.maxReach,
        };
        this.cableLength = this.maxReach;
        this.state = 'RETRACTING';
        this.onEvent?.('retract');
      }
      return;
    }

    if (this.state === 'ATTACHED') {
      if (this.cableWaypoints.length >= 2) {
        let len = 0;
        for (let i = 1; i < this.cableWaypoints.length; i++) {
          len += dist(this.cableWaypoints[i - 1], this.cableWaypoints[i]);
        }
        this.cableLength = len;
        return;
      }
      this.cableLength = dist(anchor, this.handPosition);
      if (this.cableLength > this.maxReach) this.retract();
      return;
    }

    const toAnchor = dist(this.handPosition, anchor);
    const step = this.getRetractSpeed(toAnchor) * dt;
    if (toAnchor <= step || toAnchor <= 1e-4) {
      this.handPosition = { ...anchor };
      this.cableLength = 0;
      this.state = 'IDLE';
      this.onEvent?.('dock');
      return;
    }

    this.handPosition = lerpVec(this.handPosition, anchor, step / toAnchor);
    this.cableLength = dist(anchor, this.handPosition);
  }
}

const CENTER_NDC = new THREE.Vector2(0, 0);

export function raycastGrabTarget(
  raycaster: THREE.Raycaster,
  camera: THREE.Camera,
  targets: THREE.Object3D[],
  maxReach: number
): GrabPackHit | null {
  raycaster.setFromCamera(CENTER_NDC, camera);
  raycaster.near = 0.05;
  raycaster.far = maxReach;
  const first = raycaster.intersectObjects(targets, true)[0];
  if (!first) return null;

  let normal: Vec3 | undefined;
  if (first.face) {
    const n = first.face.normal.clone().transformDirection(first.object.matrixWorld).normalize();
    normal = { x: n.x, y: n.y, z: n.z };
  }
  return {
    point: { x: first.point.x, y: first.point.y, z: first.point.z },
    distance: first.distance,
    normal,
    targetId: first.object.name || first.object.uuid,
  };
}

export class GrabPackRig {
  private readonly scene: THREE.Scene;
  private readonly handGroup = new THREE.Group();
  private readonly cableSegments: THREE.Mesh[] = [];
  private readonly cableMat: THREE.MeshStandardMaterial;
  private readonly energizedCableMat: THREE.MeshStandardMaterial;
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly vStart = new THREE.Vector3();
  private readonly vEnd = new THREE.Vector3();
  private readonly vDir = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene, hand: GrabPackHand = 'blue') {
    this.scene = scene;
    const isRed = hand === 'red';
    const handMat = new THREE.MeshStandardMaterial({
      color: isRed ? 0xe53935 : 0x2578e5,
      emissive: isRed ? 0x551212 : 0x0b2a55,
      roughness: 0.45,
    });
    const cuff = new THREE.MeshStandardMaterial({ color: 0x2a313d, roughness: 0.35, metalness: 0.7 });
    this.cableMat = new THREE.MeshStandardMaterial({
      color: 0x1a1f28,
      emissive: isRed ? 0x3f1010 : 0x0d223f,
      roughness: 0.5,
    });
    this.energizedCableMat = new THREE.MeshStandardMaterial({
      color: 0x58d5ff,
      emissive: 0x22b8ff,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    this.mats.push(handMat, cuff, this.cableMat, this.energizedCableMat);

    const part = (g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], rz = 0): void => {
      this.geos.push(g);
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(...p);
      mesh.rotation.z = rz;
      this.handGroup.add(mesh);
    };

    part(new THREE.BoxGeometry(0.14, 0.15, 0.045), handMat, [0, 0, 0]);
    part(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 10), cuff, [0, -0.1, 0.02]);
    for (let i = 0; i < 4; i++) part(new THREE.BoxGeometry(0.024, 0.09, 0.03), handMat, [-0.051 + i * 0.034, 0.11, 0]);
    part(new THREE.BoxGeometry(0.028, 0.075, 0.03), handMat, [isRed ? -0.085 : 0.085, 0.01, 0], isRed ? 0.55 : -0.55);

    const cableGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 8);
    this.geos.push(cableGeo);
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(cableGeo, this.cableMat);
      seg.visible = false;
      this.cableSegments.push(seg);
      this.scene.add(seg);
    }
    this.scene.add(this.handGroup);
  }

  public setVisible(visible: boolean): void {
    this.handGroup.visible = visible;
    if (!visible) {
      for (const seg of this.cableSegments) seg.visible = false;
    }
  }

  public sync(grabPack: GrabPack, anchor: Vec3, camera: THREE.Camera): void {
    if (!this.handGroup.visible) {
      for (const seg of this.cableSegments) seg.visible = false;
      return;
    }
    this.vStart.set(anchor.x, anchor.y, anchor.z);
    this.vEnd.set(grabPack.handPosition.x, grabPack.handPosition.y, grabPack.handPosition.z);
    this.handGroup.position.copy(this.vEnd);

    if (grabPack.state === 'IDLE') {
      this.handGroup.quaternion.copy(camera.quaternion);
      for (const seg of this.cableSegments) seg.visible = false;
      return;
    }

    if (grabPack.state === 'ATTACHED' && grabPack.attachedNormal) {
      this.vDir.set(grabPack.attachedNormal.x, grabPack.attachedNormal.y, grabPack.attachedNormal.z);
      this.handGroup.lookAt(this.vEnd.clone().add(this.vDir));
    } else {
      this.handGroup.quaternion.copy(camera.quaternion);
    }

    const points: Vec3[] =
      grabPack.cableWaypoints.length >= 2
        ? grabPack.cableWaypoints
        : [anchor, grabPack.handPosition];
    const activeMat = grabPack.energized ? this.energizedCableMat : this.cableMat;

    for (let i = 0; i < this.cableSegments.length; i++) {
      const seg = this.cableSegments[i];
      if (i >= points.length - 1) {
        seg.visible = false;
        continue;
      }
      const a = points[i];
      const b = points[i + 1];
      this.vStart.set(a.x, a.y, a.z);
      this.vEnd.set(b.x, b.y, b.z);
      const len = this.vStart.distanceTo(this.vEnd);
      seg.visible = len > 0.02;
      if (seg.visible) {
        seg.material = activeMat;
        seg.position.copy(this.vStart).lerp(this.vEnd, 0.5);
        seg.scale.set(1, len, 1);
        this.vDir.subVectors(this.vEnd, this.vStart).normalize();
        seg.quaternion.setFromUnitVectors(this.up, this.vDir);
      }
    }
  }

  public dispose(): void {
    this.scene.remove(this.handGroup, ...this.cableSegments);
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}

export class ScannerController {
  public readonly targetId: string;
  public readonly requiredHand: GrabPackHand;
  public readonly durationSeconds: number;
  public state: ScannerState = 'IDLE';
  public elapsed = 0;

  private readonly onEvent?: (event: ScannerEvent) => void;

  constructor(
    config: Partial<ScannerConfig> & { targetId: string },
    onEvent?: (event: ScannerEvent) => void
  ) {
    this.targetId = config.targetId;
    this.requiredHand = config.requiredHand ?? 'blue';
    this.durationSeconds = Math.max(0.01, config.durationSeconds ?? 5.0);
    this.onEvent = onEvent;
  }

  public get progress(): number {
    if (this.state === 'COMPLETED') return 1;
    return Math.min(1, Math.max(0, this.elapsed / this.durationSeconds));
  }

  public complete(): void {
    this.elapsed = this.durationSeconds;
    this.state = 'COMPLETED';
  }

  public reset(): void {
    this.elapsed = 0;
    this.state = 'IDLE';
  }

  public update(
    dt: number,
    grabPack: Pick<GrabPack, 'state' | 'attachedTargetId'>,
    hand: GrabPackHand = 'blue'
  ): ScannerState {
    if (this.state === 'COMPLETED') return 'COMPLETED';

    const attached =
      hand === this.requiredHand &&
      grabPack.state === 'ATTACHED' &&
      grabPack.attachedTargetId === this.targetId;

    if (attached) {
      if (this.state === 'IDLE') {
        this.state = 'SCANNING';
        this.onEvent?.('start');
      }
      this.elapsed = Math.min(this.durationSeconds, this.elapsed + Math.max(0, dt));
      if (this.elapsed >= this.durationSeconds - 1e-6) {
        this.elapsed = this.durationSeconds;
        this.state = 'COMPLETED';
        this.onEvent?.('complete');
      }
      return this.state;
    }

    if (this.state === 'SCANNING' || this.elapsed > 0) {
      this.elapsed = 0;
      this.state = 'IDLE';
      this.onEvent?.('reset');
    }
    return this.state;
  }
}

export class DualHandScannerController {
  public readonly leftTargetId: string;
  public readonly rightTargetId: string;
  public readonly durationSeconds: number;
  public state: ScannerState = 'IDLE';
  public elapsed = 0;

  private readonly onEvent?: (event: ScannerEvent) => void;

  constructor(
    config: Partial<DualHandScannerConfig> & { leftTargetId: string; rightTargetId: string },
    onEvent?: (event: ScannerEvent) => void
  ) {
    this.leftTargetId = config.leftTargetId;
    this.rightTargetId = config.rightTargetId;
    this.durationSeconds = Math.max(0.01, config.durationSeconds ?? 3.0);
    this.onEvent = onEvent;
  }

  public get progress(): number {
    if (this.state === 'COMPLETED') return 1;
    return Math.min(1, Math.max(0, this.elapsed / this.durationSeconds));
  }

  public complete(): void {
    this.elapsed = this.durationSeconds;
    this.state = 'COMPLETED';
  }

  public reset(): void {
    this.elapsed = 0;
    this.state = 'IDLE';
  }

  public update(
    dt: number,
    leftHand: Pick<GrabPack, 'state' | 'attachedTargetId'>,
    rightHand: Pick<GrabPack, 'state' | 'attachedTargetId'>,
    hasRightHand = true
  ): ScannerState {
    if (this.state === 'COMPLETED') return 'COMPLETED';

    const leftAttached =
      leftHand.state === 'ATTACHED' && leftHand.attachedTargetId === this.leftTargetId;
    const rightAttached =
      hasRightHand &&
      rightHand.state === 'ATTACHED' &&
      rightHand.attachedTargetId === this.rightTargetId;

    if (leftAttached && rightAttached) {
      if (this.state === 'IDLE') {
        this.state = 'SCANNING';
        this.onEvent?.('start');
      }
      this.elapsed = Math.min(this.durationSeconds, this.elapsed + Math.max(0, dt));
      if (this.elapsed >= this.durationSeconds - 1e-6) {
        this.elapsed = this.durationSeconds;
        this.state = 'COMPLETED';
        this.onEvent?.('complete');
      }
      return this.state;
    }

    if (this.state === 'SCANNING' || this.elapsed > 0) {
      this.elapsed = 0;
      this.state = 'IDLE';
      this.onEvent?.('reset');
    }
    return this.state;
  }
}
