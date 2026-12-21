import { SettingsState } from '../types/game';

export const SETTINGS_STORAGE_KEY = 'playhouse_settings_v1';

export const SETTINGS_BOUNDS = {
  mouseSensitivity: { min: 0.2, max: 3.0 },
  fov: { min: 60, max: 110 },
  masterVolume: { min: 0.0, max: 1.0 },
} as const;

export const DEFAULT_SETTINGS: Readonly<SettingsState> = Object.freeze({
  mouseSensitivity: 1.0,
  fov: 80,
  masterVolume: 0.8,
  motionBlur: true,
  cameraShake: true,
});

export type SettingsListener = (settings: SettingsState) => void;

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

function sanitizeBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function sanitizeSettings(
  raw: Partial<Record<keyof SettingsState, unknown>>,
  base: SettingsState
): SettingsState {
  return {
    mouseSensitivity: clampNumber(
      raw.mouseSensitivity,
      SETTINGS_BOUNDS.mouseSensitivity.min,
      SETTINGS_BOUNDS.mouseSensitivity.max,
      base.mouseSensitivity
    ),
    fov: clampNumber(raw.fov, SETTINGS_BOUNDS.fov.min, SETTINGS_BOUNDS.fov.max, base.fov),
    masterVolume: clampNumber(
      raw.masterVolume,
      SETTINGS_BOUNDS.masterVolume.min,
      SETTINGS_BOUNDS.masterVolume.max,
      base.masterVolume
    ),
    motionBlur: sanitizeBoolean(raw.motionBlur, base.motionBlur),
    cameraShake: sanitizeBoolean(raw.cameraShake, base.cameraShake),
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

export class SettingsStore {
  private state: SettingsState;
  private readonly storage: Storage | undefined;
  private readonly listeners = new Set<SettingsListener>();

  constructor(storage?: Storage) {
    this.storage = storage ?? resolveDefaultStorage();
    this.state = this.load();
  }

  public get(): SettingsState {
    return { ...this.state };
  }

  public update(partial: Partial<SettingsState>): SettingsState {
    const next = sanitizeSettings(partial, this.state);
    this.state = next;
    this.persist();
    this.notify();
    return this.get();
  }

  public reset(): SettingsState {
    this.state = { ...DEFAULT_SETTINGS };
    this.persist();
    this.notify();
    return this.get();
  }

  public subscribe(listener: SettingsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private load(): SettingsState {
    if (!this.storage) {
      return { ...DEFAULT_SETTINGS };
    }
    try {
      const raw = this.storage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULT_SETTINGS };
      }
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null) {
        return { ...DEFAULT_SETTINGS };
      }
      return sanitizeSettings(
        parsed as Partial<Record<keyof SettingsState, unknown>>,
        { ...DEFAULT_SETTINGS }
      );
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota or privacy-mode errors gracefully
    }
  }

  private notify(): void {
    const snapshot = this.get();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
