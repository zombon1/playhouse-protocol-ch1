import { Vec3 } from '../types/game';

export interface ConductivePole {
  id: string;
  position: Vec3;
  radius: number;
}

export interface WireCircuitConfig {
  socketId: string;
  socketPosition: Vec3;
  receptorId: string;
  receptorPosition: Vec3;
  poles: ConductivePole[];
  maxTetherLength: number;
}

export type WireCircuitState = 'IDLE' | 'LIVE' | 'COMPLETED';
export type WireCircuitEvent =
  | 'connected_socket'
  | 'pole_wrapped'
  | 'tether_snapped'
  | 'disconnected'
  | 'completed';

export type CeilingVentScareState = 'IDLE' | 'ACTIVE' | 'DONE';
export type CeilingVentScareEvent = 'triggered' | 'finished';

const dist3D = (a: Vec3, b: Vec3): number => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
const cloneVec = (v: Vec3): Vec3 => ({ x: v.x, y: v.y, z: v.z });

export function pointToSegmentDistanceXZ(p: Vec3, a: Vec3, b: Vec3): number {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const lenSq = abx * abx + abz * abz;
  if (lenSq <= 1e-8) {
    return Math.hypot(p.x - a.x, p.z - a.z);
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / lenSq));
  const cx = a.x + abx * t;
  const cz = a.z + abz * t;
  return Math.hypot(p.x - cx, p.z - cz);
}

export class WireCircuitSolver {
  public readonly config: WireCircuitConfig;
  public state: WireCircuitState = 'IDLE';
  public totalLength = 0;

  private readonly onEvent?: (event: WireCircuitEvent) => void;
  private wrappedPoles: ConductivePole[] = [];
  private currentAnchor: Vec3 | null = null;
  private prevAnchor: Vec3 | null = null;

  constructor(config: WireCircuitConfig, onEvent?: (event: WireCircuitEvent) => void) {
    this.config = {
      ...config,
      socketPosition: cloneVec(config.socketPosition),
      receptorPosition: cloneVec(config.receptorPosition),
      poles: config.poles.map((p) => ({ ...p, position: cloneVec(p.position) })),
    };
    this.onEvent = onEvent;
  }

  public isLive(): boolean {
    return this.state === 'LIVE';
  }

  public isCompleted(): boolean {
    return this.state === 'COMPLETED';
  }

  public getWrappedPoleIds(): string[] {
    return this.wrappedPoles.map((p) => p.id);
  }

  public isPoleWrapped(poleId: string): boolean {
    return this.wrappedPoles.some((p) => p.id === poleId);
  }

  public getPathWaypoints(): Vec3[] {
    if (this.state === 'IDLE') return [];
    const points: Vec3[] = [
      cloneVec(this.config.socketPosition),
      ...this.wrappedPoles.map((p) => cloneVec(p.position)),
    ];
    if (this.state === 'COMPLETED') {
      points.push(cloneVec(this.config.receptorPosition));
    } else if (this.currentAnchor) {
      points.push(cloneVec(this.currentAnchor));
    }
    return points;
  }

  public connectSocket(targetId: string): boolean {
    if (this.state === 'COMPLETED') return false;
    if (targetId !== this.config.socketId) return false;
    if (this.state === 'LIVE') return true;

    this.state = 'LIVE';
    this.wrappedPoles = [];
    this.currentAnchor = cloneVec(this.config.socketPosition);
    this.prevAnchor = null;
    this.totalLength = 0;
    this.onEvent?.('connected_socket');
    return true;
  }

  public update(anchor: Vec3): WireCircuitState {
    if (this.state !== 'LIVE') return this.state;

    const nextAnchor = cloneVec(anchor);
    this.detectPoleWraps(nextAnchor);
    this.currentAnchor = nextAnchor;
    this.prevAnchor = nextAnchor;

    const length = this.computePathLength(nextAnchor);
    if (length > this.config.maxTetherLength + 1e-6) {
      this.snapTether();
      return this.state;
    }

    this.totalLength = length;
    return this.state;
  }

  public connectReceptor(targetId: string): boolean {
    if (this.state !== 'LIVE') return false;
    if (targetId !== this.config.receptorId) return false;
    if (this.wrappedPoles.length < this.config.poles.length) return false;

    const finalLength = this.computePathLength(this.config.receptorPosition);
    if (finalLength > this.config.maxTetherLength + 1e-6) {
      this.snapTether();
      return false;
    }

    this.state = 'COMPLETED';
    this.totalLength = finalLength;
    this.currentAnchor = cloneVec(this.config.receptorPosition);
    this.onEvent?.('completed');
    return true;
  }

  public disconnect(): void {
    if (this.state !== 'LIVE') return;
    this.state = 'IDLE';
    this.wrappedPoles = [];
    this.currentAnchor = null;
    this.prevAnchor = null;
    this.totalLength = 0;
    this.onEvent?.('disconnected');
  }

  public complete(): void {
    this.wrappedPoles = this.config.poles.map((p) => ({ ...p, position: cloneVec(p.position) }));
    this.currentAnchor = cloneVec(this.config.receptorPosition);
    this.prevAnchor = null;
    this.state = 'COMPLETED';
    this.totalLength = this.computePathLength(this.config.receptorPosition);
  }

  public reset(): void {
    this.state = 'IDLE';
    this.wrappedPoles = [];
    this.currentAnchor = null;
    this.prevAnchor = null;
    this.totalLength = 0;
  }

  private snapTether(): void {
    this.state = 'IDLE';
    this.wrappedPoles = [];
    this.currentAnchor = null;
    this.prevAnchor = null;
    this.totalLength = 0;
    this.onEvent?.('tether_snapped');
  }

  private detectPoleWraps(anchor: Vec3): void {
    let wrappedNew = true;
    while (wrappedNew) {
      wrappedNew = false;
      const lastNode =
        this.wrappedPoles.length > 0
          ? this.wrappedPoles[this.wrappedPoles.length - 1].position
          : this.config.socketPosition;

      const candidates = this.config.poles
        .filter((pole) => !this.isPoleWrapped(pole.id))
        .filter((pole) => {
          const hitActive = pointToSegmentDistanceXZ(pole.position, lastNode, anchor) <= pole.radius;
          const hitSweep =
            this.prevAnchor !== null &&
            pointToSegmentDistanceXZ(pole.position, this.prevAnchor, anchor) <= pole.radius;
          return hitActive || hitSweep;
        })
        .sort((a, b) => dist3D(lastNode, a.position) - dist3D(lastNode, b.position));

      if (candidates.length > 0) {
        this.wrappedPoles.push(candidates[0]);
        this.onEvent?.('pole_wrapped');
        wrappedNew = true;
      }
    }
  }

  private computePathLength(endPoint: Vec3): number {
    let length = 0;
    let prev = this.config.socketPosition;
    for (const pole of this.wrappedPoles) {
      length += dist3D(prev, pole.position);
      prev = pole.position;
    }
    length += dist3D(prev, endPoint);
    return length;
  }
}

export class CeilingVentScareController {
  public state: CeilingVentScareState = 'IDLE';
  public progress = 0;

  private readonly durationSeconds: number;
  private readonly onEvent?: (event: CeilingVentScareEvent) => void;

  constructor(durationSeconds = 1.6, onEvent?: (event: CeilingVentScareEvent) => void) {
    this.durationSeconds = Math.max(0.05, durationSeconds);
    this.onEvent = onEvent;
  }

  public trigger(): boolean {
    if (this.state !== 'IDLE') return false;
    this.state = 'ACTIVE';
    this.progress = 0;
    this.onEvent?.('triggered');
    return true;
  }

  public update(dt: number): CeilingVentScareState {
    if (this.state !== 'ACTIVE' || dt <= 0) return this.state;
    this.progress = Math.min(1, this.progress + dt / this.durationSeconds);
    if (this.progress >= 1) {
      this.progress = 1;
      this.state = 'DONE';
      this.onEvent?.('finished');
    }
    return this.state;
  }

  public complete(): void {
    this.state = 'DONE';
    this.progress = 1;
  }

  public reset(): void {
    this.state = 'IDLE';
    this.progress = 0;
  }
}
