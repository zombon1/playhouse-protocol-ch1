import { describe, it, expect, vi } from 'vitest';
import {
  GameStateStore,
  SAVE_SCHEMA_VERSION,
  SAVE_STORAGE_KEY,
  ZONE_CHECKPOINTS,
} from '../src/state/store';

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

describe('GameStateStore (Slice 7: Checkpoint Save & Auto-Save)', () => {
  it('initializes with default Zone 1 state and no saved checkpoint when storage is empty', () => {
    const storage = createMemoryStorage();
    const store = new GameStateStore(storage);

    expect(store.hasSave()).toBe(false);
    expect(store.get()).toMatchObject({
      version: SAVE_SCHEMA_VERSION,
      currentZone: 'zone1_lobby',
      hasLeftHand: true,
      hasRightHand: false,
      collectedTapes: [],
      flags: {},
    });
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBeNull();
  });

  it('triggers auto-save to localStorage on zone transition and ignores redundant transitions', () => {
    const storage = createMemoryStorage();
    const store = new GameStateStore(storage);
    const listener = vi.fn();
    store.subscribe(listener);

    // Crossing into the same zone should not trigger an auto-save
    expect(store.transitionZone('zone1_lobby')).toBe(false);
    expect(store.hasSave()).toBe(false);
    expect(listener).not.toHaveBeenCalled();

    // Crossing into Zone 2 triggers auto-save
    expect(store.transitionZone('zone2_rotunda')).toBe(true);
    expect(store.hasSave()).toBe(true);
    expect(store.get().currentZone).toBe('zone2_rotunda');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ currentZone: 'zone2_rotunda' }),
      true
    );

    const raw = storage.getItem(SAVE_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string)).toMatchObject({
      version: SAVE_SCHEMA_VERSION,
      currentZone: 'zone2_rotunda',
    });
  });

  it('serializes and deserializes checkpoint state, flags, hands, and tapes across reloads', () => {
    const storage = createMemoryStorage();
    const store = new GameStateStore(storage);

    store.setFlag('lobbyShutterOpen', true);
    store.unlockHand('right');
    store.collectTape('vhs_green_intro');
    store.transitionZone('zone2_rotunda');

    // Simulate browser refresh with a fresh store reading the same localStorage
    const reloaded = new GameStateStore(storage);
    expect(reloaded.hasSave()).toBe(true);

    const restored = reloaded.continueFromSave();
    expect(restored.currentZone).toBe('zone2_rotunda');
    expect(restored.hasLeftHand).toBe(true);
    expect(restored.hasRightHand).toBe(true);
    expect(restored.collectedTapes).toEqual(['vhs_green_intro']);
    expect(restored.flags).toEqual({ lobbyShutterOpen: true });

    const checkpoint = reloaded.getCheckpoint();
    expect(checkpoint).toEqual(ZONE_CHECKPOINTS.zone2_rotunda);
  });

  it('resets state and clears persisted checkpoint on newGame', () => {
    const storage = createMemoryStorage();
    const store = new GameStateStore(storage);

    store.setFlag('lobbyShutterOpen', true);
    store.transitionZone('zone2_rotunda');
    expect(store.hasSave()).toBe(true);

    const fresh = store.newGame();
    expect(fresh.currentZone).toBe('zone1_lobby');
    expect(fresh.flags).toEqual({});
    expect(fresh.collectedTapes).toEqual([]);
    expect(store.hasSave()).toBe(false);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBeNull();
  });

  it('falls back safely to default state when localStorage contains corrupted or invalid data', () => {
    const badJsonStorage = createMemoryStorage({
      [SAVE_STORAGE_KEY]: '{not valid json',
    });
    const storeA = new GameStateStore(badJsonStorage);
    expect(storeA.hasSave()).toBe(false);
    expect(storeA.get().currentZone).toBe('zone1_lobby');

    const badZoneStorage = createMemoryStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        version: 1,
        currentZone: 'nonexistent_zone',
        hasLeftHand: 'yes',
        hasRightHand: 1,
        collectedTapes: ['ok', 42, null],
        flags: { valid: true, invalid: 'nope' },
        updatedAt: 'nan',
      }),
    });
    const storeB = new GameStateStore(badZoneStorage);
    expect(storeB.hasSave()).toBe(true);
    expect(storeB.get()).toMatchObject({
      version: SAVE_SCHEMA_VERSION,
      currentZone: 'zone1_lobby',
      hasLeftHand: true,
      hasRightHand: false,
      collectedTapes: ['ok'],
      flags: { valid: true },
    });
  });

  it('preserves furthest checkpoint when backtracking and tracks all reached checkpoints', () => {
    const storage = createMemoryStorage();
    const store = new GameStateStore(storage);
    const listener = vi.fn();
    store.subscribe(listener);

    expect(store.transitionZone('zone2_rotunda')).toBe(true);
    expect(store.getReachedZones()).toEqual(['zone1_lobby', 'zone2_rotunda']);
    expect(listener).toHaveBeenCalledTimes(1);

    // Walking back to Zone 1 should not downgrade the checkpoint or re-trigger auto-save
    expect(store.transitionZone('zone1_lobby')).toBe(false);
    expect(store.get().currentZone).toBe('zone2_rotunda');
    expect(store.getReachedZones()).toEqual(['zone1_lobby', 'zone2_rotunda']);
    expect(listener).toHaveBeenCalledTimes(1);

    // Reloading after backtracking still continues at Zone 2 and offers both reached checkpoints
    const reloaded = new GameStateStore(storage);
    expect(reloaded.continueFromSave().currentZone).toBe('zone2_rotunda');
    expect(reloaded.getReachedZones()).toEqual(['zone1_lobby', 'zone2_rotunda']);

    // Player can explicitly load an earlier reached checkpoint without losing progress
    const loadedZone1 = reloaded.loadCheckpoint('zone1_lobby');
    expect(loadedZone1.currentZone).toBe('zone1_lobby');
    expect(reloaded.getReachedZones()).toEqual(['zone1_lobby', 'zone2_rotunda']);
    expect(reloaded.get().currentZone).toBe('zone2_rotunda');

    // Unreached zones cannot be loaded via loadCheckpoint
    const unreached = reloaded.loadCheckpoint('zone5_assembly');
    expect(unreached.currentZone).toBe('zone2_rotunda');
  });

  it('returns defensive copies so external mutations cannot corrupt store state', () => {
    const storage = createMemoryStorage();
    const store = new GameStateStore(storage);
    store.setFlag('doorOpen', true);
    store.collectTape('tape1');

    const snapshot = store.get();
    snapshot.flags.doorOpen = false;
    snapshot.collectedTapes.push('hacked');

    expect(store.getFlag('doorOpen')).toBe(true);
    expect(store.get().collectedTapes).toEqual(['tape1']);
  });
});
