import { MonsterState } from '../types/game';

export type ChasePhase = 'IDLE' | 'ACTIVE' | 'JUMPSCARE' | 'ESCAPED';
export type BlastDoorState = 'OPEN' | 'WINDOW_OPEN' | 'SLAMMED' | 'MISSED';
export type NearMissSide = 'left' | 'right';

export const BLAST_DOOR_1_ID = 'blast-door-1';
export const BLAST_DOOR_2_ID = 'blast-door-2';
export const NEAR_MISS_1_ID = 'vent-near-miss-1';
export const NEAR_MISS_2_ID = 'vent-near-miss-2';
export const CATWALK_CRATE_LEFT_ID = 'catwalk-crate-left';
export const CATWALK_CRATE_RIGHT_ID = 'catwalk-crate-right';

const VENT_DOOR_X = 9.0;
const VENT_BEND_Z = -48.1;
const VENT_CENTER_X = 12.0;
const VENT_BEND_X_LEN = VENT_CENTER_X - VENT_DOOR_X; // 3.0m
const VENT_BEND_Z_LEN = 4.9; // -48.1 -> -53.0
const VENT_ENTRY_PATH_LEN = VENT_BEND_X_LEN + VENT_BEND_Z_LEN; // 7.9m

export interface MonsterWorldPose {
  x: number;
  z: number;
  yaw: number;
}

export interface BlastDoorConfig {
  id: string;
  progress: number;
  windowDuration: number;
  monsterDelay: number;
  fatalOnMiss?: boolean;
}

export interface NearMissConfig {
  id: string;
  progress: number;
  triggerLead?: number;
  side: NearMissSide;
  duration: number;
}

export interface ChaseConfig {
  startZ: number;
  endProgress: number;
  jammedGateProgress: number;
  initialMonsterOffset: number;
  catchDistance: number;
  baseMonsterSpeed: number;
  rubberBandFarGap: number;
  rubberBandNearGap: number;
  jumpscareDuration: number;
  blastDoors: BlastDoorConfig[];
  nearMisses: NearMissConfig[];
}

export interface BlastDoorRuntime {
  id: string;
  state: BlastDoorState;
  windowRemaining: number;
  impactRemaining: number;
  impactStarted: boolean;
  stoppedMonster: boolean;
  dentAmount: number;
}

export interface NearMissRuntime {
  id: string;
  side: NearMissSide;
  triggered: boolean;
  active: boolean;
  elapsed: number;
  progress: number;
}

export type ChaseEvent =
  | { type: 'chase_started' }
  | { type: 'near_miss'; id: string; side: NearMissSide }
  | { type: 'blast_door_window'; id: string }
  | { type: 'blast_door_slammed'; id: string; blockedMonster: boolean }
  | { type: 'door_impact'; id: string }
  | { type: 'blast_door_missed'; id: string }
  | { type: 'jumpscare'; reason: 'caught' | 'missed_door'; doorId?: string }
  | { type: 'respawn' }
  | { type: 'escaped' };

export type ChaseEventListener = (event: ChaseEvent) => void;

export const DEFAULT_CHASE_CONFIG: ChaseConfig = {
  startZ: -53.0,
  endProgress: 72.0,
  jammedGateProgress: 40.0,
  initialMonsterOffset: -10.0,
  catchDistance: 1.3,
  baseMonsterSpeed: 6.3,
  rubberBandFarGap: 13.0,
  rubberBandNearGap: 4.5,
  jumpscareDuration: 1.65,
  blastDoors: [
    { id: BLAST_DOOR_1_ID, progress: 26.0, windowDuration: 3.2, monsterDelay: 3.2, fatalOnMiss: true },
    { id: BLAST_DOOR_2_ID, progress: 61.0, windowDuration: 3.0, monsterDelay: 3.2, fatalOnMiss: false },
  ],
  nearMisses: [
    { id: NEAR_MISS_1_ID, progress: 14.0, triggerLead: 4.5, side: 'left', duration: 1.25 },
    { id: NEAR_MISS_2_ID, progress: 51.0, triggerLead: 4.5, side: 'right', duration: 1.25 },
  ],
};

export class ChaseDirector {
  public readonly config: ChaseConfig;
  public phase: ChasePhase = 'IDLE';
  public monsterState: MonsterState = 'VANISHED';
  public playerProgress = 0;
  public monsterProgress: number;
  public jumpscareProgress = 0;
  public cameraShakeIntensity = 0;
  public activeImpactDoorId: string | null = null;

  private jumpscareElapsed = 0;
  private entryWaypoints: Array<{ x: number; z: number }> = [];
  private entryPathLength = 0;
  private readonly doors = new Map<string, BlastDoorRuntime>();
  private readonly nearMisses = new Map<string, NearMissRuntime>();
  private readonly onEvent?: ChaseEventListener;

  constructor(config: ChaseConfig = DEFAULT_CHASE_CONFIG, onEvent?: ChaseEventListener) {
    this.config = config;
    this.onEvent = onEvent;
    this.monsterProgress = config.initialMonsterOffset;
    this.initTrackers();
  }

  public start(entryFromPos?: { x: number; z: number }): boolean {
    if (this.phase === 'ACTIVE') return false;
    this.resetToCheckpoint();
    if (entryFromPos) {
      this.entryWaypoints = buildVentEntryWaypoints(entryFromPos);
      this.entryPathLength = computePolylineLength(this.entryWaypoints);
      this.monsterProgress = -(VENT_ENTRY_PATH_LEN + this.entryPathLength);
    } else {
      this.entryWaypoints = [{ x: VENT_DOOR_X, z: VENT_BEND_Z }];
      this.entryPathLength = 0;
    }
    this.phase = 'ACTIVE';
    this.monsterState = 'FERAL_CHASE';
    this.onEvent?.({ type: 'chase_started' });
    return true;
  }

  public slamBlastDoor(doorId: string): boolean {
    if (this.phase !== 'ACTIVE') return false;
    const rt = this.doors.get(doorId);
    const cfg = this.config.blastDoors.find((d) => d.id === doorId);
    if (!rt || !cfg || rt.state !== 'WINDOW_OPEN') return false;

    rt.state = 'SLAMMED';
    rt.windowRemaining = 0;

    // Only stop Patches if he hasn't already crossed through the blast door threshold.
    // Once his body is over the gate, closing it behind him never teleports or stops him.
    const monsterAlreadyPast = this.monsterProgress > cfg.progress - 0.35;
    if (monsterAlreadyPast) {
      rt.stoppedMonster = false;
      rt.impactRemaining = 0;
      this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 0.35);
      this.onEvent?.({ type: 'blast_door_slammed', id: doorId, blockedMonster: false });
      return true;
    }

    rt.stoppedMonster = true;
    rt.impactRemaining = cfg.monsterDelay;
    this.monsterProgress = Math.min(this.monsterProgress, cfg.progress - 0.85);
    this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 0.55);
    this.onEvent?.({ type: 'blast_door_slammed', id: doorId, blockedMonster: true });
    return true;
  }

  public getMonsterCrouchFactor(): number {
    const dist = Math.abs(this.monsterProgress - this.config.jammedGateProgress);
    if (dist <= 1.1) return 1;
    if (dist >= 2.3) return 0;
    return 1 - (dist - 1.1) / 1.2;
  }

  public isAnyNearMissActive(): boolean {
    for (const rt of this.nearMisses.values()) {
      if (rt.active) return true;
    }
    return false;
  }

  public getBlastDoorState(id: string): BlastDoorRuntime | undefined {
    const rt = this.doors.get(id);
    return rt ? { ...rt } : undefined;
  }

  public getNearMissState(id: string): NearMissRuntime | undefined {
    const rt = this.nearMisses.get(id);
    return rt ? { ...rt } : undefined;
  }

  public getMonsterDistance(): number {
    return Math.max(0, this.playerProgress - this.monsterProgress);
  }

  public getMonsterZ(): number {
    return this.getMonsterWorldPose().z;
  }

  public getMonsterWorldPose(): MonsterWorldPose {
    // Segment 1: Finishing Zone 4/5 sprint cleanly around obstacles to Escape Vent doorway (9.0, -48.1)
    if (this.monsterProgress < -VENT_ENTRY_PATH_LEN && this.entryPathLength > 0.01) {
      const traveled = this.entryPathLength - (-VENT_ENTRY_PATH_LEN - this.monsterProgress);
      return samplePolyline(this.entryWaypoints, traveled);
    }

    // Segment 2: Rounding the Entry Bend Eastward (x: 9.0 -> 12.0 at z = -48.1)
    if (this.monsterProgress < -VENT_BEND_Z_LEN) {
      const t = Math.max(
        0,
        Math.min(1, (this.monsterProgress + VENT_ENTRY_PATH_LEN) / VENT_BEND_X_LEN)
      );
      return {
        x: VENT_DOOR_X + t * VENT_BEND_X_LEN,
        z: VENT_BEND_Z,
        yaw: Math.PI / 2,
      };
    }

    // Segment 3: Galloping straight North down the Conveyor Vent shaft (x = 12.0, z = startZ - progress)
    return {
      x: VENT_CENTER_X,
      z: this.config.startZ - this.monsterProgress,
      yaw: Math.PI,
    };
  }

  public getOpenWindowDoorId(): string | null {
    for (const cfg of this.config.blastDoors) {
      if (this.doors.get(cfg.id)?.state === 'WINDOW_OPEN') {
        return cfg.id;
      }
    }
    return null;
  }

  public update(dt: number, playerProgress: number): void {
    if (dt <= 0) return;

    if (this.phase === 'JUMPSCARE') {
      this.jumpscareElapsed += dt;
      this.jumpscareProgress = Math.min(1, this.jumpscareElapsed / this.config.jumpscareDuration);
      this.cameraShakeIntensity = 1.0;
      if (this.jumpscareElapsed >= this.config.jumpscareDuration) {
        this.resetToCheckpoint();
        this.onEvent?.({ type: 'respawn' });
      }
      return;
    }

    this.cameraShakeIntensity = Math.max(0, this.cameraShakeIntensity - dt * 1.8);
    if (this.phase !== 'ACTIVE') return;

    this.playerProgress = Math.max(-VENT_ENTRY_PATH_LEN, playerProgress);
    this.updateNearMisses(dt);
    if (this.updateBlastDoorWindows(dt)) return;
    this.updateMonsterPursuit(dt);

    const requiredDoorsSlammed = this.config.blastDoors.every(
      (d) => d.fatalOnMiss === false || this.doors.get(d.id)?.state === 'SLAMMED'
    );
    if (this.playerProgress >= this.config.endProgress && requiredDoorsSlammed) {
      this.phase = 'ESCAPED';
      this.monsterState = 'DOOR_IMPACT';
      this.monsterProgress = this.config.endProgress - 0.9;
      this.activeImpactDoorId = null;
      this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 0.75);
      this.onEvent?.({ type: 'escaped' });
      return;
    }

    if (this.playerProgress - this.monsterProgress <= this.config.catchDistance) {
      this.triggerJumpscare('caught');
    }
  }

  public resetToCheckpoint(): void {
    this.phase = 'IDLE';
    this.monsterState = 'VANISHED';
    this.playerProgress = 0;
    this.monsterProgress = this.config.initialMonsterOffset;
    this.jumpscareElapsed = 0;
    this.jumpscareProgress = 0;
    this.cameraShakeIntensity = 0;
    this.activeImpactDoorId = null;
    this.initTrackers();
  }

  public complete(): void {
    this.resetToCheckpoint();
    this.phase = 'ESCAPED';
    this.monsterState = 'VANISHED';
    for (const rt of this.doors.values()) {
      rt.state = 'SLAMMED';
      rt.impactRemaining = 0;
    }
    for (const nm of this.nearMisses.values()) {
      nm.triggered = true;
      nm.active = false;
      nm.progress = 1;
    }
  }

  private initTrackers(): void {
    this.doors.clear();
    for (const d of this.config.blastDoors) {
      this.doors.set(d.id, {
        id: d.id,
        state: 'OPEN',
        windowRemaining: 0,
        impactRemaining: 0,
        impactStarted: false,
        stoppedMonster: false,
        dentAmount: 0,
      });
    }
    this.nearMisses.clear();
    for (const nm of this.config.nearMisses) {
      this.nearMisses.set(nm.id, {
        id: nm.id,
        side: nm.side,
        triggered: false,
        active: false,
        elapsed: 0,
        progress: 0,
      });
    }
  }

  private updateNearMisses(dt: number): void {
    for (const cfg of this.config.nearMisses) {
      const rt = this.nearMisses.get(cfg.id);
      if (!rt) continue;
      const triggerAt = cfg.progress - (cfg.triggerLead ?? 0);
      if (!rt.triggered && this.playerProgress >= triggerAt) {
        rt.triggered = true;
        rt.active = true;
        rt.elapsed = 0;
        rt.progress = 0;
        this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 0.9);
        this.onEvent?.({ type: 'near_miss', id: cfg.id, side: cfg.side });
      }
      if (rt.active) {
        rt.elapsed += dt;
        rt.progress = Math.min(1, rt.elapsed / cfg.duration);
        if (rt.elapsed >= cfg.duration) {
          rt.active = false;
        }
      }
    }
  }

  private updateBlastDoorWindows(dt: number): boolean {
    for (const cfg of this.config.blastDoors) {
      const rt = this.doors.get(cfg.id);
      if (!rt) continue;
      if (rt.state === 'OPEN' && this.playerProgress >= cfg.progress) {
        rt.state = 'WINDOW_OPEN';
        rt.windowRemaining = cfg.windowDuration;
        this.onEvent?.({ type: 'blast_door_window', id: cfg.id });
      } else if (rt.state === 'WINDOW_OPEN') {
        rt.windowRemaining = Math.max(0, rt.windowRemaining - dt);
        if (rt.windowRemaining <= 0) {
          rt.state = 'MISSED';
          this.onEvent?.({ type: 'blast_door_missed', id: cfg.id });
          if (cfg.fatalOnMiss !== false) {
            this.triggerJumpscare('missed_door', cfg.id);
            return true;
          }
        }
      }
    }
    return false;
  }

  private updateMonsterPursuit(dt: number): void {
    const blocking = this.findBlockingDoor();
    if (blocking) {
      const { cfg, rt } = blocking;
      this.monsterProgress = cfg.progress - 0.85;
      this.monsterState = 'DOOR_IMPACT';
      this.activeImpactDoorId = cfg.id;
      if (!rt.impactStarted) {
        rt.impactStarted = true;
        this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 0.72);
        this.onEvent?.({ type: 'door_impact', id: cfg.id });
      }
      rt.impactRemaining = Math.max(0, rt.impactRemaining - dt);
      rt.dentAmount = Math.min(1, 1 - rt.impactRemaining / Math.max(0.01, cfg.monsterDelay));
      if (rt.impactRemaining <= 0) {
        this.monsterState = 'FERAL_CHASE';
        this.activeImpactDoorId = null;
      }
      return;
    }

    this.monsterState = 'FERAL_CHASE';
    this.activeImpactDoorId = null;

    const gap = this.playerProgress - this.monsterProgress;
    let speed = this.config.baseMonsterSpeed;
    if (gap > this.config.rubberBandFarGap) {
      speed = this.config.baseMonsterSpeed * 1.45;
    } else if (gap < this.config.rubberBandNearGap) {
      speed = this.config.baseMonsterSpeed * 0.92;
    }
    if (this.getMonsterCrouchFactor() > 0.5) {
      speed *= 0.84;
    }

    const nextProgress = this.monsterProgress + speed * dt;
    const hitDoor = this.config.blastDoors.find((cfg) => {
      const rt = this.doors.get(cfg.id);
      return (
        rt &&
        rt.state === 'SLAMMED' &&
        rt.stoppedMonster &&
        rt.impactRemaining > 0 &&
        this.monsterProgress < cfg.progress - 0.85 &&
        nextProgress >= cfg.progress - 0.85
      );
    });

    if (hitDoor) {
      const rt = this.doors.get(hitDoor.id)!;
      this.monsterProgress = hitDoor.progress - 0.85;
      this.monsterState = 'DOOR_IMPACT';
      this.activeImpactDoorId = hitDoor.id;
      if (!rt.impactStarted) {
        rt.impactStarted = true;
        this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 0.72);
        this.onEvent?.({ type: 'door_impact', id: hitDoor.id });
      }
      return;
    }

    this.monsterProgress = nextProgress;
    if (gap < 6.0) {
      this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, (1 - gap / 6.0) * 0.32);
    }
  }

  private findBlockingDoor(): { cfg: BlastDoorConfig; rt: BlastDoorRuntime } | null {
    for (const cfg of this.config.blastDoors) {
      const rt = this.doors.get(cfg.id);
      if (
        rt &&
        rt.state === 'SLAMMED' &&
        rt.stoppedMonster &&
        rt.impactRemaining > 0 &&
        this.monsterProgress >= cfg.progress - 0.86 &&
        this.monsterProgress <= cfg.progress - 0.35
      ) {
        return { cfg, rt };
      }
    }
    return null;
  }

  private triggerJumpscare(reason: 'caught' | 'missed_door', doorId?: string): void {
    this.phase = 'JUMPSCARE';
    this.monsterState = 'JUMPSCARE';
    this.jumpscareElapsed = 0;
    this.jumpscareProgress = 0;
    this.cameraShakeIntensity = 1.0;
    this.activeImpactDoorId = null;
    this.onEvent?.({ type: 'jumpscare', reason, doorId });
  }
}

export type Zone5AmbushState = 'LOCKED' | 'READY' | 'ACTIVE' | 'JUMPSCARE' | 'ESCAPED_TO_VENT';
export type Zone5AmbushEvent = 'button_unlocked' | 'ambush_started' | 'ambush_jumpscare' | 'ambush_respawn' | 'escaped_to_vent';

const AMBUSH_SPAWN = { x: 0, z: -71.2 };
const AMBUSH_MACHINE_BOX = { minX: -3.6, maxX: 4.9, minZ: -58.0, maxZ: -54.0 };

function segmentIntersectsBox(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: { minX: number; maxX: number; minZ: number; maxZ: number }
): boolean {
  let tMin = 0;
  let tMax = 1;
  const dx = bx - ax;
  const dz = bz - az;
  for (const [p, d, min, max] of [
    [ax, dx, box.minX, box.maxX],
    [az, dz, box.minZ, box.maxZ],
  ] as const) {
    if (Math.abs(d) < 1e-6) {
      if (p < min || p > max) return false;
    } else {
      let t1 = (min - p) / d;
      let t2 = (max - p) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
  }
  return true;
}

function buildVentEntryWaypoints(start: { x: number; z: number }): Array<{ x: number; z: number }> {
  const door = { x: VENT_DOOR_X, z: VENT_BEND_Z };
  const pts: Array<{ x: number; z: number }> = [{ x: start.x, z: start.z }];
  if (start.z < -64.0) {
    pts.push({ x: 0, z: -63.0 }, { x: 5.8, z: -56.0 });
  } else if (start.z > -44.0) {
    pts.push({ x: 0, z: -44.0 }, { x: 5.8, z: -48.1 });
  } else if (segmentIntersectsBox(start.x, start.z, door.x, door.z, AMBUSH_MACHINE_BOX)) {
    pts.push({ x: 5.8, z: start.z < -56.0 ? -56.0 : -53.2 });
  }
  pts.push(door);
  return pts;
}

function computePolylineLength(pts: ReadonlyArray<{ x: number; z: number }>): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  }
  return total;
}

function samplePolyline(
  pts: ReadonlyArray<{ x: number; z: number }>,
  distance: number
): MonsterWorldPose {
  if (pts.length < 2) {
    const p = pts[0] ?? { x: VENT_DOOR_X, z: VENT_BEND_Z };
    return { x: p.x, z: p.z, yaw: Math.PI / 2 };
  }
  let rem = Math.max(0, distance);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (segLen < 1e-5) continue;
    if (rem <= segLen || i === pts.length - 1) {
      const t = Math.min(1, rem / segLen);
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        yaw: Math.atan2(b.x - a.x, b.z - a.z),
      };
    }
    rem -= segLen;
  }
  const last = pts[pts.length - 1];
  return { x: last.x, z: last.z, yaw: Math.PI / 2 };
}

type AmbushRoom = 'tunnel' | 'zone5' | 'zone4' | 'zone2';
const ROOM_ORDER: readonly AmbushRoom[] = ['tunnel', 'zone5', 'zone4', 'zone2'];
const ROOM_DOOR_Z: readonly number[] = [-64.0, -44.0, -28.0];

function getAmbushRoom(z: number): AmbushRoom {
  if (z < -64.0) return 'tunnel';
  if (z <= -44.0) return 'zone5';
  if (z <= -28.0) return 'zone4';
  return 'zone2';
}

export class Zone5AmbushController {
  public state: Zone5AmbushState = 'LOCKED';
  public monsterPosition = { x: AMBUSH_SPAWN.x, z: AMBUSH_SPAWN.z };
  public monsterYaw = 0;
  public jumpscareProgress = 0;

  private elapsed = 0;
  private jumpscareElapsed = 0;
  private readonly jumpscareDuration: number;
  private readonly onEvent?: (event: Zone5AmbushEvent) => void;

  constructor(onEvent?: (event: Zone5AmbushEvent) => void, jumpscareDuration = 1.65) {
    this.onEvent = onEvent;
    this.jumpscareDuration = jumpscareDuration;
  }

  public unlockButton(): boolean {
    if (this.state !== 'LOCKED') return false;
    this.state = 'READY';
    this.onEvent?.('button_unlocked');
    return true;
  }

  public pressGateButton(): boolean {
    if (this.state !== 'READY') return false;
    this.state = 'ACTIVE';
    this.elapsed = 0;
    this.monsterPosition = { x: AMBUSH_SPAWN.x, z: AMBUSH_SPAWN.z };
    this.monsterYaw = 0;
    this.onEvent?.('ambush_started');
    return true;
  }

  public enterVent(): boolean {
    if (this.state === 'ESCAPED_TO_VENT') return false;
    this.state = 'ESCAPED_TO_VENT';
    this.onEvent?.('escaped_to_vent');
    return true;
  }

  public update(dt: number, playerPos: { x: number; z: number }): void {
    if (dt <= 0) return;

    if (this.state === 'JUMPSCARE') {
      this.jumpscareElapsed += dt;
      this.jumpscareProgress = Math.min(1, this.jumpscareElapsed / this.jumpscareDuration);
      if (this.jumpscareElapsed >= this.jumpscareDuration) {
        this.jumpscareElapsed = 0;
        this.jumpscareProgress = 0;
        this.monsterPosition = { x: AMBUSH_SPAWN.x, z: AMBUSH_SPAWN.z };
        this.state = 'READY';
        this.onEvent?.('ambush_respawn');
      }
      return;
    }

    if (this.state !== 'ACTIVE') return;
    this.elapsed += dt;
    // Brief roar while the North gate lifts before bursting out into Zone 5
    if (this.elapsed < 0.55) return;

    let targetX = playerPos.x;
    let targetZ = playerPos.z;
    const mRoom = getAmbushRoom(this.monsterPosition.z);
    const pRoom = getAmbushRoom(playerPos.z);
    const mIdx = ROOM_ORDER.indexOf(mRoom);
    const pIdx = ROOM_ORDER.indexOf(pRoom);

    // Navigate cleanly through shared x = 0 doorways between Tunnel <-> Zone 5 <-> Zone 4 <-> Zone 2
    if (mIdx !== pIdx) {
      const goingSouth = pIdx > mIdx;
      const doorZ = ROOM_DOOR_Z[goingSouth ? mIdx : mIdx - 1];
      const approachZ = goingSouth ? doorZ - 1.2 : doorZ + 1.2;
      const crossZ = goingSouth ? doorZ + 1.2 : doorZ - 1.2;
      // Align horizontally with the doorway center before crossing so Patches never catches on wall jambs
      if (Math.abs(this.monsterPosition.x) > 0.85) {
        targetX = 0;
        targetZ = approachZ;
      } else {
        targetX = 0;
        targetZ = crossZ;
      }
    }

    // In Zone 5, steer symmetrically around the Make-A-Friend machine from any direction (N<->S or E<->W)
    if (
      mRoom === 'zone5' &&
      segmentIntersectsBox(
        this.monsterPosition.x,
        this.monsterPosition.z,
        targetX,
        targetZ,
        AMBUSH_MACHINE_BOX
      )
    ) {
      const westX = AMBUSH_MACHINE_BOX.minX - 0.85;
      const eastX = AMBUSH_MACHINE_BOX.maxX + 0.85;
      const westCost =
        Math.hypot(westX - this.monsterPosition.x, -56.0 - this.monsterPosition.z) +
        Math.hypot(targetX - westX, targetZ - -56.0);
      const eastCost =
        Math.hypot(eastX - this.monsterPosition.x, -56.0 - this.monsterPosition.z) +
        Math.hypot(targetX - eastX, targetZ - -56.0);
      const sideX = eastCost <= westCost ? eastX : westX;
      targetX = sideX;
      // Move around the nearer corner first if still directly north/south of the machine
      if (this.monsterPosition.z < AMBUSH_MACHINE_BOX.minZ) {
        targetZ = Math.abs(this.monsterPosition.x - sideX) > 0.7 ? AMBUSH_MACHINE_BOX.minZ - 0.45 : -56.0;
      } else if (this.monsterPosition.z > AMBUSH_MACHINE_BOX.maxZ) {
        targetZ = Math.abs(this.monsterPosition.x - sideX) > 0.7 ? AMBUSH_MACHINE_BOX.maxZ + 0.45 : -56.0;
      } else {
        targetZ = targetZ < -56.0 ? AMBUSH_MACHINE_BOX.minZ - 0.5 : AMBUSH_MACHINE_BOX.maxZ + 0.5;
      }
    }

    const dx = targetX - this.monsterPosition.x;
    const dz = targetZ - this.monsterPosition.z;
    const distToTarget = Math.hypot(dx, dz);
    const chaseSpeed = 5.15;
    if (distToTarget > 0.05) {
      const step = Math.min(distToTarget, chaseSpeed * dt);
      this.monsterPosition.x += (dx / distToTarget) * step;
      this.monsterPosition.z += (dz / distToTarget) * step;
      this.monsterYaw = Math.atan2(dx, dz);
    }

    // Room-aware wall clamping (allows passing freely through x = 0 doorways while blocking solid walls)
    const inDoorwayX = Math.abs(this.monsterPosition.x) <= 1.25;
    if (this.monsterPosition.z < -64.0) {
      this.monsterPosition.x = Math.max(-1.4, Math.min(1.4, this.monsterPosition.x));
      this.monsterPosition.z = Math.max(-72.2, this.monsterPosition.z);
    } else if (this.monsterPosition.z <= -44.0) {
      const inEscapeDoorway = this.monsterPosition.z >= -49.1 && this.monsterPosition.z <= -47.1;
      this.monsterPosition.x = Math.max(
        -8.1,
        Math.min(inEscapeDoorway ? 8.9 : 8.1, this.monsterPosition.x)
      );
      if (!inDoorwayX) {
        this.monsterPosition.z = Math.max(-63.4, Math.min(-44.6, this.monsterPosition.z));
      }
    } else if (this.monsterPosition.z <= -28.0) {
      this.monsterPosition.x = Math.max(-7.1, Math.min(7.1, this.monsterPosition.x));
      if (!inDoorwayX) {
        this.monsterPosition.z = Math.max(-43.4, Math.min(-28.6, this.monsterPosition.z));
      }
    } else {
      this.monsterPosition.x = Math.max(-6.1, Math.min(6.1, this.monsterPosition.x));
      this.monsterPosition.z = Math.min(-13.0, this.monsterPosition.z);
    }
    if (
      this.monsterPosition.x > AMBUSH_MACHINE_BOX.minX &&
      this.monsterPosition.x < AMBUSH_MACHINE_BOX.maxX &&
      this.monsterPosition.z > AMBUSH_MACHINE_BOX.minZ &&
      this.monsterPosition.z < AMBUSH_MACHINE_BOX.maxZ
    ) {
      const dl = Math.abs(this.monsterPosition.x - AMBUSH_MACHINE_BOX.minX);
      const dr = Math.abs(AMBUSH_MACHINE_BOX.maxX - this.monsterPosition.x);
      const dn = Math.abs(this.monsterPosition.z - AMBUSH_MACHINE_BOX.minZ);
      const ds = Math.abs(AMBUSH_MACHINE_BOX.maxZ - this.monsterPosition.z);
      const m = Math.min(dl, dr, dn, ds);
      if (m === dl) this.monsterPosition.x = AMBUSH_MACHINE_BOX.minX;
      else if (m === dr) this.monsterPosition.x = AMBUSH_MACHINE_BOX.maxX;
      else if (m === dn) this.monsterPosition.z = AMBUSH_MACHINE_BOX.minZ;
      else this.monsterPosition.z = AMBUSH_MACHINE_BOX.maxZ;
    }

    const distToPlayer = Math.hypot(
      playerPos.x - this.monsterPosition.x,
      playerPos.z - this.monsterPosition.z
    );
    if (distToPlayer <= 1.55) {
      this.state = 'JUMPSCARE';
      this.jumpscareElapsed = 0;
      this.jumpscareProgress = 0;
      this.onEvent?.('ambush_jumpscare');
    }
  }

  public reset(ready = false): void {
    this.state = ready ? 'READY' : 'LOCKED';
    this.elapsed = 0;
    this.jumpscareElapsed = 0;
    this.jumpscareProgress = 0;
    this.monsterPosition = { x: AMBUSH_SPAWN.x, z: AMBUSH_SPAWN.z };
    this.monsterYaw = 0;
  }

  public complete(): void {
    this.state = 'ESCAPED_TO_VENT';
    this.jumpscareElapsed = 0;
    this.jumpscareProgress = 0;
  }
}

export type CatwalkPhase = 'IDLE' | 'WINDOW_ACTIVE' | 'FALLING' | 'CLEARED' | 'JUMPSCARE';

export interface CatwalkConfig {
  windowDuration: number;
  fallDuration: number;
  jumpscareDuration: number;
}

export type CatwalkEvent =
  | { type: 'window_started' }
  | { type: 'crate_pulled' }
  | { type: 'fall_complete' }
  | { type: 'jumpscare'; reason: 'missed_crate' }
  | { type: 'respawn' };

export type CatwalkEventListener = (event: CatwalkEvent) => void;

export const DEFAULT_CATWALK_CONFIG: CatwalkConfig = {
  windowDuration: 6.0,
  fallDuration: 2.6,
  jumpscareDuration: 1.65,
};

export class CatwalkFinaleController {
  public readonly config: CatwalkConfig;
  public phase: CatwalkPhase = 'IDLE';
  public monsterState: MonsterState = 'VANISHED';
  public windowRemaining = 0;
  public fallProgress = 0;
  public jumpscareProgress = 0;
  public zone7Unlocked = false;
  public cameraShakeIntensity = 0;

  private jumpscareElapsed = 0;
  private readonly onEvent?: CatwalkEventListener;

  constructor(config: CatwalkConfig = DEFAULT_CATWALK_CONFIG, onEvent?: CatwalkEventListener) {
    this.config = config;
    this.onEvent = onEvent;
  }

  public start(): boolean {
    if (this.phase !== 'IDLE') return false;
    this.phase = 'WINDOW_ACTIVE';
    this.monsterState = 'FERAL_CHASE';
    this.windowRemaining = this.config.windowDuration;
    this.fallProgress = 0;
    this.jumpscareElapsed = 0;
    this.jumpscareProgress = 0;
    this.zone7Unlocked = false;
    this.cameraShakeIntensity = 0.5;
    this.onEvent?.({ type: 'window_started' });
    return true;
  }

  public update(
    dt: number,
    leftTargetId: string | null,
    rightTargetId: string | null
  ): void {
    if (dt <= 0) return;

    if (this.phase === 'JUMPSCARE') {
      this.jumpscareElapsed += dt;
      this.jumpscareProgress = Math.min(1, this.jumpscareElapsed / this.config.jumpscareDuration);
      this.cameraShakeIntensity = 1.0;
      if (this.jumpscareElapsed >= this.config.jumpscareDuration) {
        this.reset();
        this.onEvent?.({ type: 'respawn' });
      }
      return;
    }

    if (this.phase === 'FALLING') {
      this.fallProgress = Math.min(1, this.fallProgress + dt / Math.max(0.01, this.config.fallDuration));
      this.cameraShakeIntensity = Math.max(0, this.cameraShakeIntensity - dt * 0.7);
      if (this.fallProgress >= 1) {
        this.phase = 'CLEARED';
        this.monsterState = 'VANISHED';
        this.zone7Unlocked = true;
        this.cameraShakeIntensity = 0;
        this.onEvent?.({ type: 'fall_complete' });
      }
      return;
    }

    this.cameraShakeIntensity = Math.max(0, this.cameraShakeIntensity - dt * 1.5);
    if (this.phase !== 'WINDOW_ACTIVE') return;

    const bothHandsOnCrate =
      (leftTargetId === CATWALK_CRATE_LEFT_ID && rightTargetId === CATWALK_CRATE_RIGHT_ID) ||
      (leftTargetId === CATWALK_CRATE_RIGHT_ID && rightTargetId === CATWALK_CRATE_LEFT_ID);

    if (bothHandsOnCrate) {
      this.phase = 'FALLING';
      this.monsterState = 'CATWALK_FALL';
      this.windowRemaining = 0;
      this.fallProgress = 0;
      this.zone7Unlocked = true;
      this.cameraShakeIntensity = 1.0;
      this.onEvent?.({ type: 'crate_pulled' });
      return;
    }

    this.windowRemaining = Math.max(0, this.windowRemaining - dt);
    if (this.windowRemaining <= 0) {
      this.phase = 'JUMPSCARE';
      this.monsterState = 'JUMPSCARE';
      this.jumpscareElapsed = 0;
      this.jumpscareProgress = 0;
      this.cameraShakeIntensity = 1.0;
      this.onEvent?.({ type: 'jumpscare', reason: 'missed_crate' });
    }
  }

  public reset(): void {
    this.phase = 'IDLE';
    this.monsterState = 'VANISHED';
    this.windowRemaining = 0;
    this.fallProgress = 0;
    this.jumpscareElapsed = 0;
    this.jumpscareProgress = 0;
    this.zone7Unlocked = false;
    this.cameraShakeIntensity = 0;
  }

  public complete(): void {
    this.phase = 'CLEARED';
    this.monsterState = 'VANISHED';
    this.windowRemaining = 0;
    this.fallProgress = 1;
    this.jumpscareElapsed = 0;
    this.jumpscareProgress = 0;
    this.zone7Unlocked = true;
    this.cameraShakeIntensity = 0;
  }
}
