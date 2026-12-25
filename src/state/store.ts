import { SaveData, Vec3, ZoneId } from '../types/game';

export const SAVE_STORAGE_KEY = 'playhouse_save_v1';
export const SAVE_SCHEMA_VERSION = 1;

export interface ZoneCheckpoint {
  position: Vec3;
  yaw: number;
  label: string;
}

export const ZONE_CHECKPOINTS: Readonly<Record<ZoneId, ZoneCheckpoint>> = {
  zone1_lobby: { position: { x: 0, y: 1.7, z: 3.5 }, yaw: 0, label: 'ZONE 1: LOBBY' },
  zone2_rotunda: { position: { x: 0, y: 1.7, z: -14.0 }, yaw: 0, label: 'ZONE 2: ROTUNDA' },
  zone3_power: { position: { x: 0, y: 1.7, z: -14.0 }, yaw: 0, label: 'ZONE 3: POWER ROOM' },
  zone4_crane: { position: { x: 0, y: 1.7, z: -29.5 }, yaw: 0, label: 'ZONE 4: CRANE HUB' },
  zone5_assembly: { position: { x: 0, y: 1.7, z: -45.5 }, yaw: 0, label: 'ZONE 5: ASSEMBLY' },
  zone6_vent_chase: { position: { x: 0, y: 1.7, z: -59.5 }, yaw: 0, label: 'ZONE 6: VENTS' },
  zone7_ending: { position: { x: 12.0, y: 1.7, z: -141.0 }, yaw: 0, label: 'ZONE 7: PARLOR' },
};

export const ZONE_ORDER: readonly ZoneId[] = [
  'zone1_lobby',
  'zone2_rotunda',
  'zone3_power',
  'zone4_crane',
  'zone5_assembly',
  'zone6_vent_chase',
  'zone7_ending',
];

const VALID_ZONES = new Set<ZoneId>(ZONE_ORDER);

export const FLAG_ZONE_MAP: Readonly<Record<string, ZoneId>> = {
  securityDoorOpen: 'zone1_lobby',
  grabPackEquipped: 'zone1_lobby',
  lobbyShutterOpen: 'zone1_lobby',
  rotundaBlackout: 'zone2_rotunda',
  powerKeyCollected: 'zone2_rotunda',
  powerDoorOpen: 'zone2_rotunda',
  zone3VentScareDone: 'zone3_power',
  powerRestored: 'zone3_power',
  craneFuse1: 'zone4_crane',
  craneFuse2: 'zone4_crane',
  craneFuse3: 'zone4_crane',
  craneFuse4: 'zone4_crane',
  craneFusesInserted: 'zone4_crane',
  zone4PowerRestored: 'zone4_crane',
  craneLowered: 'zone4_crane',
  redHandCollected: 'zone4_crane',
  zone4HatchOpen: 'zone4_crane',
  zone4StalkDone: 'zone4_crane',
  zone5PowerRestored: 'zone5_assembly',
  assemblyMolded: 'zone5_assembly',
  assemblyPainted: 'zone5_assembly',
  assemblyCompleted: 'zone5_assembly',
  assemblyToyPlaced: 'zone5_assembly',
  zone6ChaseEscaped: 'zone6_vent_chase',
  catwalkCrateDropped: 'zone6_vent_chase',
  finalTapePlayed: 'zone7_ending',
  displayCaseOpened: 'zone7_ending',
  chapter1Completed: 'zone7_ending',
};

export type GameStateListener = (state: SaveData, autoSaved: boolean) => void;

export function createDefaultSaveData(now = Date.now()): SaveData {
  return {
    version: SAVE_SCHEMA_VERSION,
    currentZone: 'zone1_lobby',
    hasLeftHand: true,
    hasRightHand: false,
    collectedTapes: [],
    flags: {},
    updatedAt: now,
  };
}

function cloneSaveData(data: SaveData): SaveData {
  return {
    version: data.version,
    currentZone: data.currentZone,
    hasLeftHand: data.hasLeftHand,
    hasRightHand: data.hasRightHand,
    collectedTapes: [...data.collectedTapes],
    flags: { ...data.flags },
    updatedAt: data.updatedAt,
  };
}

function sanitizeSaveData(raw: Record<string, unknown>): SaveData {
  const defaults = createDefaultSaveData();
  const zone =
    typeof raw.currentZone === 'string' && VALID_ZONES.has(raw.currentZone as ZoneId)
      ? (raw.currentZone as ZoneId)
      : defaults.currentZone;

  const collectedTapes = Array.isArray(raw.collectedTapes)
    ? Array.from(new Set(raw.collectedTapes.filter((t): t is string => typeof t === 'string')))
    : [];

  const flags: Record<string, boolean> = {};
  if (typeof raw.flags === 'object' && raw.flags !== null && !Array.isArray(raw.flags)) {
    for (const [k, v] of Object.entries(raw.flags as Record<string, unknown>)) {
      if (typeof v === 'boolean') flags[k] = v;
    }
  }

  return {
    version: SAVE_SCHEMA_VERSION,
    currentZone: zone,
    hasLeftHand: typeof raw.hasLeftHand === 'boolean' ? raw.hasLeftHand : defaults.hasLeftHand,
    hasRightHand: typeof raw.hasRightHand === 'boolean' ? raw.hasRightHand : defaults.hasRightHand,
    collectedTapes,
    flags,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : defaults.updatedAt,
  };
}

function resolveDefaultStorage(): Storage | undefined {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return globalThis.localStorage;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export class GameStateStore {
  private state: SaveData;
  private persisted: boolean;
  private readonly storage: Storage | undefined;
  private readonly listeners = new Set<GameStateListener>();

  constructor(storage?: Storage) {
    this.storage = storage ?? resolveDefaultStorage();
    const loaded = this.loadFromStorage();
    this.state = loaded ?? createDefaultSaveData();
    this.persisted = loaded !== null;
  }

  public hasSave(): boolean {
    return this.persisted;
  }

  public get(): SaveData {
    return cloneSaveData(this.state);
  }

  public getReachedZones(): ZoneId[] {
    const maxIndex = ZONE_ORDER.indexOf(this.state.currentZone);
    return ZONE_ORDER.slice(0, Math.max(0, maxIndex) + 1);
  }

  public getCheckpoint(zone?: ZoneId): ZoneCheckpoint {
    const target = zone ?? this.state.currentZone;
    const cp = ZONE_CHECKPOINTS[target];
    return { position: { ...cp.position }, yaw: cp.yaw, label: cp.label };
  }

  public transitionZone(zone: ZoneId): boolean {
    if (!VALID_ZONES.has(zone)) return false;
    const nextIndex = ZONE_ORDER.indexOf(zone);
    const currentIndex = ZONE_ORDER.indexOf(this.state.currentZone);
    if (nextIndex <= currentIndex) {
      return false;
    }
    this.state = {
      ...cloneSaveData(this.state),
      currentZone: zone,
      updatedAt: Date.now(),
    };
    this.persist();
    this.notify(true);
    return true;
  }

  public setFlag(key: string, value: boolean): SaveData {
    this.state = {
      ...cloneSaveData(this.state),
      flags: { ...this.state.flags, [key]: value },
      updatedAt: Date.now(),
    };
    this.persist();
    this.notify(false);
    return this.get();
  }

  public getFlag(key: string): boolean {
    return Boolean(this.state.flags[key]);
  }

  public unlockHand(hand: 'left' | 'right'): SaveData {
    this.state = {
      ...cloneSaveData(this.state),
      hasLeftHand: hand === 'left' ? true : this.state.hasLeftHand,
      hasRightHand: hand === 'right' ? true : this.state.hasRightHand,
      updatedAt: Date.now(),
    };
    this.persist();
    this.notify(false);
    return this.get();
  }

  public collectTape(tapeId: string): boolean {
    if (this.state.collectedTapes.includes(tapeId)) return false;
    this.state = {
      ...cloneSaveData(this.state),
      collectedTapes: [...this.state.collectedTapes, tapeId],
      updatedAt: Date.now(),
    };
    this.persist();
    this.notify(false);
    return true;
  }

  public continueFromSave(): SaveData {
    const loaded = this.loadFromStorage();
    if (loaded) {
      this.state = loaded;
      this.persisted = true;
    }
    this.notify(false);
    return this.get();
  }

  public loadCheckpoint(zone: ZoneId, allowUnreached = false): SaveData {
    const loaded = this.loadFromStorage();
    if (loaded) {
      this.state = loaded;
      this.persisted = true;
    }
    const reached = this.getReachedZones();
    const targetZone =
      allowUnreached && VALID_ZONES.has(zone)
        ? zone
        : reached.includes(zone)
          ? zone
          : this.state.currentZone;
    const targetIndex = ZONE_ORDER.indexOf(targetZone);
    const snapshot = this.get();
    const filteredFlags: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(snapshot.flags)) {
      const ownerZone = FLAG_ZONE_MAP[key];
      if (ownerZone && ZONE_ORDER.indexOf(ownerZone) < targetIndex) {
        filteredFlags[key] = value;
      }
    }
    const zone4Index = ZONE_ORDER.indexOf('zone4_crane');
    return {
      ...snapshot,
      currentZone: targetZone,
      hasRightHand: targetIndex > zone4Index ? (allowUnreached ? true : snapshot.hasRightHand) : false,
      collectedTapes: targetIndex === 0 ? [] : snapshot.collectedTapes,
      flags: filteredFlags,
    };
  }

  public newGame(): SaveData {
    this.state = createDefaultSaveData();
    this.persisted = false;
    if (this.storage) {
      try {
        this.storage.removeItem(SAVE_STORAGE_KEY);
      } catch {
        // Ignore storage errors gracefully
      }
    }
    this.notify(false);
    return this.get();
  }

  public subscribe(listener: GameStateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private loadFromStorage(): SaveData | null {
    if (!this.storage) return null;
    try {
      const raw = this.storage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return null;
      }
      return sanitizeSaveData(parsed as Record<string, unknown>);
    } catch {
      return null;
    }
  }

  private persist(): void {
    this.persisted = true;
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota or privacy-mode errors gracefully
    }
  }

  private notify(autoSaved: boolean): void {
    const snapshot = this.get();
    for (const listener of this.listeners) {
      listener(snapshot, autoSaved);
    }
  }
}
