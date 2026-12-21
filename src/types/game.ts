export type ZoneId =
  | 'zone1_lobby'
  | 'zone2_rotunda'
  | 'zone3_power'
  | 'zone4_crane'
  | 'zone5_assembly'
  | 'zone6_vent_chase'
  | 'zone7_ending';

export type MonsterState =
  | 'STATUE'
  | 'KEY_DANGLING'
  | 'VANISHED'
  | 'STALK_RETREAT'
  | 'FERAL_CHASE'
  | 'DOOR_IMPACT'
  | 'CATWALK_FALL'
  | 'JUMPSCARE';

export interface SettingsState {
  mouseSensitivity: number;
  fov: number;
  masterVolume: number;
  motionBlur: boolean;
  cameraShake: boolean;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface SaveData {
  version: number;
  currentZone: ZoneId;
  hasLeftHand: boolean;
  hasRightHand: boolean;
  collectedTapes: string[];
  flags: Record<string, boolean>;
  updatedAt: number;
}

