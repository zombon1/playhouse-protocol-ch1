import { describe, it, expect, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SETTINGS_BOUNDS,
  SETTINGS_STORAGE_KEY,
  SettingsStore,
} from '../src/state/settings';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    get length(): number {
      return data.size;
    },
    clear(): void {
      data.clear();
    },
    getItem(key: string): string | null {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    key(index: number): string | null {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string): void {
      data.delete(key);
    },
    setItem(key: string, value: string): void {
      data.set(key, String(value));
    },
  };
}

describe('SettingsStore (Slice 3: Settings Store & Persistence)', () => {
  it('initializes with default settings when storage is empty', () => {
    const storage = createMemoryStorage();
    const store = new SettingsStore(storage);

    expect(store.get()).toEqual(DEFAULT_SETTINGS);
  });

  it('updates and persists all 5 settings to localStorage', () => {
    const storage = createMemoryStorage();
    const store = new SettingsStore(storage);

    const updated = store.update({
      mouseSensitivity: 1.75,
      fov: 95,
      masterVolume: 0.45,
      motionBlur: false,
      cameraShake: false,
    });

    expect(updated).toEqual({
      mouseSensitivity: 1.75,
      fov: 95,
      masterVolume: 0.45,
      motionBlur: false,
      cameraShake: false,
    });

    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string)).toEqual(updated);

    // Verify a fresh store hydrates the persisted settings (page reload)
    const reloadedStore = new SettingsStore(storage);
    expect(reloadedStore.get()).toEqual(updated);
  });

  it('clamps out-of-range numeric values on update', () => {
    const storage = createMemoryStorage();
    const store = new SettingsStore(storage);

    store.update({
      mouseSensitivity: 99,
      fov: 180,
      masterVolume: 5,
    });

    expect(store.get().mouseSensitivity).toBe(SETTINGS_BOUNDS.mouseSensitivity.max);
    expect(store.get().fov).toBe(SETTINGS_BOUNDS.fov.max);
    expect(store.get().masterVolume).toBe(SETTINGS_BOUNDS.masterVolume.max);

    store.update({
      mouseSensitivity: -2,
      fov: 10,
      masterVolume: -0.5,
    });

    expect(store.get().mouseSensitivity).toBe(SETTINGS_BOUNDS.mouseSensitivity.min);
    expect(store.get().fov).toBe(SETTINGS_BOUNDS.fov.min);
    expect(store.get().masterVolume).toBe(SETTINGS_BOUNDS.masterVolume.min);
  });

  it('clamps and sanitizes persisted values on hydration', () => {
    const storage = createMemoryStorage({
      [SETTINGS_STORAGE_KEY]: JSON.stringify({
        mouseSensitivity: 0.01,
        fov: 200,
        masterVolume: Number.NaN,
        motionBlur: 'invalid',
        cameraShake: false,
      }),
    });

    const store = new SettingsStore(storage);
    expect(store.get()).toEqual({
      mouseSensitivity: SETTINGS_BOUNDS.mouseSensitivity.min,
      fov: SETTINGS_BOUNDS.fov.max,
      masterVolume: DEFAULT_SETTINGS.masterVolume,
      motionBlur: DEFAULT_SETTINGS.motionBlur,
      cameraShake: false,
    });
  });

  it('falls back to defaults when storage contains corrupted JSON', () => {
    const storage = createMemoryStorage({
      [SETTINGS_STORAGE_KEY]: '{not valid json',
    });

    const store = new SettingsStore(storage);
    expect(store.get()).toEqual(DEFAULT_SETTINGS);
  });

  it('notifies subscribers on updates and supports unsubscribing', () => {
    const storage = createMemoryStorage();
    const store = new SettingsStore(storage);
    const listener = vi.fn();

    const unsubscribe = store.subscribe(listener);
    store.update({ fov: 90 });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ fov: 90 }));

    unsubscribe();
    store.update({ fov: 75 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('resets settings back to defaults and persists them', () => {
    const storage = createMemoryStorage();
    const store = new SettingsStore(storage);

    store.update({
      mouseSensitivity: 2.2,
      fov: 105,
      masterVolume: 0.2,
      motionBlur: false,
      cameraShake: false,
    });

    const resetState = store.reset();
    expect(resetState).toEqual(DEFAULT_SETTINGS);
    expect(JSON.parse(storage.getItem(SETTINGS_STORAGE_KEY) as string)).toEqual(
      DEFAULT_SETTINGS
    );
  });
});
