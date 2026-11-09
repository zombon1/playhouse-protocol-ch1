import { describe, it, expect } from 'vitest';
import { SaveData, SettingsState } from '../src/types/game';

describe('Initial Environment & Game Types', () => {
  it('should initialize default SettingsState with expected boundaries', () => {
    const defaultSettings: SettingsState = {
      mouseSensitivity: 1.0,
      fov: 80,
      masterVolume: 0.8,
      motionBlur: true,
      cameraShake: true,
    };

    expect(defaultSettings.mouseSensitivity).toBeGreaterThan(0);
    expect(defaultSettings.fov).toBe(80);
    expect(defaultSettings.masterVolume).toBe(0.8);
    expect(defaultSettings.motionBlur).toBe(true);
    expect(defaultSettings.cameraShake).toBe(true);
  });

  it('should construct a valid initial SaveData payload', () => {
    const initialSave: SaveData = {
      version: 1,
      currentZone: 'zone1_lobby',
      hasLeftHand: false,
      hasRightHand: false,
      collectedTapes: [],
      flags: {},
      updatedAt: Date.now(),
    };

    expect(initialSave.currentZone).toBe('zone1_lobby');
    expect(initialSave.hasLeftHand).toBe(false);
    expect(initialSave.hasRightHand).toBe(false);
  });
});

