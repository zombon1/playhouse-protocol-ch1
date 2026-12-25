import { describe, it, expect, vi } from 'vitest';
import {
  GameStateStore,
  SAVE_SCHEMA_VERSION,
  SAVE_STORAGE_KEY,
  ZONE_CHECKPOINTS,
} from '../src/state/store';
import {
  PatchesAnimator,
  RotundaMonsterController,
} from '../src/monster/patchesAnimator';
import { createPatchesRig } from '../src/monster/patchesModel';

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

    // Unreached zones cannot be loaded via loadCheckpoint by default
    const unreached = reloaded.loadCheckpoint('zone5_assembly');
    expect(unreached.currentZone).toBe('zone2_rotunda');

    // Dev/skip mode (allowUnreached = true) can jump straight to any checkpoint with required hands
    const skippedToZone6 = reloaded.loadCheckpoint('zone6_vent_chase', true);
    expect(skippedToZone6.currentZone).toBe('zone6_vent_chase');
    expect(skippedToZone6.hasRightHand).toBe(true);
  });

  it('strips flags for the target zone and all subsequent zones when loading an earlier checkpoint', () => {
    const storage = createMemoryStorage();
    const store = new GameStateStore(storage);

    store.setFlag('securityDoorOpen', true);
    store.setFlag('grabPackEquipped', true);
    store.setFlag('lobbyShutterOpen', true);
    store.transitionZone('zone2_rotunda');
    store.setFlag('rotundaBlackout', true);
    store.setFlag('powerKeyCollected', true);
    store.setFlag('powerDoorOpen', true);
    store.transitionZone('zone3_power');
    store.setFlag('zone3VentScareDone', true);
    store.setFlag('powerRestored', true);

    // Loading Zone 2 checkpoint keeps Zone 1 prerequisites, but resets Zone 2 & Zone 3 flags
    const zone2Save = store.loadCheckpoint('zone2_rotunda');
    expect(zone2Save.currentZone).toBe('zone2_rotunda');
    expect(zone2Save.flags).toEqual({
      securityDoorOpen: true,
      grabPackEquipped: true,
      lobbyShutterOpen: true,
    });

    // Loading Zone 3 checkpoint keeps Zone 1 & Zone 2 flags, but resets Zone 3 flags
    const zone3Save = store.loadCheckpoint('zone3_power');
    expect(zone3Save.currentZone).toBe('zone3_power');
    expect(zone3Save.flags).toEqual({
      securityDoorOpen: true,
      grabPackEquipped: true,
      lobbyShutterOpen: true,
      rotundaBlackout: true,
      powerKeyCollected: true,
      powerDoorOpen: true,
    });

    // Loading Zone 1 checkpoint resets all flags
    const zone1Save = store.loadCheckpoint('zone1_lobby');
    expect(zone1Save.currentZone).toBe('zone1_lobby');
    expect(zone1Save.flags).toEqual({});

    // Unlocking Red Hand in Zone 4 and reaching Zone 5: reloading Zone 4 must reset hasRightHand to false
    store.transitionZone('zone4_crane');
    store.setFlag('craneLowered', true);
    store.setFlag('redHandCollected', true);
    store.unlockHand('right');
    store.transitionZone('zone5_assembly');

    const zone4Reload = store.loadCheckpoint('zone4_crane');
    expect(zone4Reload.currentZone).toBe('zone4_crane');
    expect(zone4Reload.hasRightHand).toBe(false);
    expect(zone4Reload.flags.redHandCollected).toBeUndefined();

    const zone5Reload = store.loadCheckpoint('zone5_assembly');
    expect(zone5Reload.currentZone).toBe('zone5_assembly');
    expect(zone5Reload.hasRightHand).toBe(true);
    expect(zone5Reload.flags.redHandCollected).toBe(true);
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

describe('Patches Monster & Zone 2 Rotunda Blackout (Slice 9)', () => {
  it('starts in STATUE state with no blackout and key hidden', () => {
    const controller = new RotundaMonsterController();

    expect(controller.state).toBe('STATUE');
    expect(controller.blackoutActive).toBe(false);
    expect(controller.powerKeyCollected).toBe(false);
    expect(controller.powerRestored).toBe(false);
    expect(controller.collectPowerKey()).toBe(false);
  });

  it('triggers Zone 2 blackout when scanning the main gate and transitions STATUE -> KEY_DANGLING', () => {
    const onEvent = vi.fn();
    const controller = new RotundaMonsterController(onEvent);

    // Gate scan outside Zone 2 (or with wrong target) should not trigger blackout
    expect(controller.triggerGateBlackout('zone1_lobby')).toBe(false);
    expect(controller.state).toBe('STATUE');
    expect(controller.blackoutActive).toBe(false);

    // Gate scan in Zone 2 triggers blackout and raises Patches' paw with the Power Room key
    expect(controller.triggerGateBlackout('zone2_rotunda')).toBe(true);
    expect(controller.state).toBe('KEY_DANGLING');
    expect(controller.blackoutActive).toBe(true);
    expect(onEvent).toHaveBeenCalledWith('blackout');

    // Re-scanning the gate during blackout is a no-op
    expect(controller.triggerGateBlackout('zone2_rotunda')).toBe(false);

    // Player can yank the Power Room key from Patches' raised paw once
    expect(controller.collectPowerKey()).toBe(true);
    expect(controller.powerKeyCollected).toBe(true);
    expect(onEvent).toHaveBeenCalledWith('key_collected');
    expect(controller.collectPowerKey()).toBe(false);
  });

  it('transitions Patches to VANISHED and clears blackout once facility power is restored', () => {
    const onEvent = vi.fn();
    const controller = new RotundaMonsterController(onEvent);

    controller.triggerGateBlackout('zone2_rotunda');
    controller.collectPowerKey();

    expect(controller.restorePower()).toBe(true);
    expect(controller.powerRestored).toBe(true);
    expect(controller.blackoutActive).toBe(false);
    expect(controller.state).toBe('VANISHED');
    expect(onEvent).toHaveBeenCalledWith('power_restored');
    expect(onEvent).toHaveBeenCalledWith('vanished');

    // Restoring power again or re-scanning the gate cannot re-trigger blackout
    expect(controller.restorePower()).toBe(false);
    expect(controller.triggerGateBlackout('zone2_rotunda')).toBe(false);
    expect(controller.state).toBe('VANISHED');
  });

  it('persists and restores Zone 2 blackout, key, and vanished monster state via GameStateStore flags', () => {
    const storage = createMemoryStorage();
    const store = new GameStateStore(storage);
    store.transitionZone('zone2_rotunda');

    const controller = new RotundaMonsterController();
    controller.triggerGateBlackout('zone2_rotunda');
    store.setFlag('rotundaBlackout', true);
    controller.collectPowerKey();
    store.setFlag('powerKeyCollected', true);

    // Reload from store: should resume in KEY_DANGLING with blackout active and key collected
    const reloadedStore = new GameStateStore(storage);
    const restoredController = new RotundaMonsterController();
    restoredController.syncFromFlags(reloadedStore.get().flags);
    expect(restoredController.state).toBe('KEY_DANGLING');
    expect(restoredController.blackoutActive).toBe(true);
    expect(restoredController.powerKeyCollected).toBe(true);

    // Restore power and reload: Patches should be VANISHED and lights restored
    reloadedStore.setFlag('powerRestored', true);
    const afterPowerController = new RotundaMonsterController();
    afterPowerController.syncFromFlags(reloadedStore.get().flags);
    expect(afterPowerController.state).toBe('VANISHED');
    expect(afterPowerController.blackoutActive).toBe(false);
    expect(afterPowerController.powerRestored).toBe(true);
  });

  it('builds articulated Patches 3D rig and animates STATUE, KEY_DANGLING, and VANISHED poses', () => {
    const rig = createPatchesRig();
    const animator = new PatchesAnimator(rig);

    expect(rig.root.name).toBe('patches-monster');
    expect(rig.powerKeyMesh.name).toBe('rotunda-power-key');

    // STATUE: visible on pedestal, key hidden
    animator.update(0.5, 'STATUE', false);
    expect(rig.root.visible).toBe(true);
    expect(rig.powerKeyMesh.visible).toBe(false);
    const statueArmX = rig.rightArm.shoulder.rotation.x;

    // KEY_DANGLING: visible, right arm raised to dangle key, key visible until collected
    animator.update(0.5, 'KEY_DANGLING', false);
    expect(rig.root.visible).toBe(true);
    expect(rig.powerKeyMesh.visible).toBe(true);
    expect(rig.rightArm.shoulder.rotation.x).not.toBe(statueArmX);

    // Key hides once collected while still in KEY_DANGLING
    animator.update(0.25, 'KEY_DANGLING', true);
    expect(rig.powerKeyMesh.visible).toBe(false);

    // VANISHED: monster disappears from the Rotunda pedestal
    animator.update(0.25, 'VANISHED', true);
    expect(rig.root.visible).toBe(false);
    expect(rig.powerKeyMesh.visible).toBe(false);
  });
});
