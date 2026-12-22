import * as THREE from 'three';
import { KeypadColor, KeypadState } from '../mechanics/puzzles';
import { ScannerState } from '../mechanics/grabpack';
import { AABB, ZoneId } from '../types/game';
import { createTileFloorTexture, createWallTexture } from './textures';
import { buildZone1Extensions, buildZone2Rotunda, Zone2RotundaParts } from './zonesEarly';

export const LOBBY_SCANNER_TARGET_ID = 'lobby-blue-scanner';
export type ShutterDoorState = 'CLOSED' | 'OPENING' | 'OPEN';
export type ShutterDoorEvent = 'opening' | 'opened';

export interface ShutterDoorOptions {
  openDuration?: number;
  openHeight?: number;
  mesh?: THREE.Object3D;
  onEvent?: (event: ShutterDoorEvent) => void;
}

export interface ZoneTrigger {
  zone: ZoneId;
  bounds: AABB;
}

export interface HandprintScannerProp {
  targetId: string;
  group: THREE.Group;
  setVisualState: (state: ScannerState, progress: number) => void;
}

export interface Zone1Extensions {
  trainColors: readonly KeypadColor[];
  interactables: THREE.Object3D[];
  securityDoor: SecurityShutterDoor;
  setTapeCollected: (color: 'green' | 'blue', collected: boolean) => void;
  setCrtPlaying: (color: 'green' | 'blue', playing: boolean) => void;
  setKeypadVisual: (state: KeypadState, enteredCount: number) => void;
  setGrabPackPickedUp: (pickedUp: boolean) => void;
}

export interface WorldRoom {
  group: THREE.Group;
  colliders: AABB[];
  scanner: HandprintScannerProp;
  shutterDoor: SecurityShutterDoor;
  zoneTriggers: ZoneTrigger[];
  zone1: Zone1Extensions;
  zone2: Zone2RotundaParts;
}

export class SecurityShutterDoor {
  public state: ShutterDoorState = 'CLOSED';
  public openProgress = 0;
  public readonly openDuration: number;
  public readonly collider: AABB;

  private readonly closedCollider: Readonly<AABB>;
  private readonly openHeight: number;
  private readonly mesh?: THREE.Object3D;
  private readonly closedY: number;
  private readonly onEvent?: (event: ShutterDoorEvent) => void;

  constructor(closedCollider: AABB, options: ShutterDoorOptions = {}) {
    this.closedCollider = { ...closedCollider };
    this.collider = { ...closedCollider };
    this.openDuration = options.openDuration ?? 2.0;
    this.openHeight = options.openHeight ?? closedCollider.maxY - closedCollider.minY;
    this.mesh = options.mesh;
    this.closedY = this.mesh ? this.mesh.position.y : (closedCollider.minY + closedCollider.maxY) / 2;
    this.onEvent = options.onEvent;
  }

  public isBlocking(): boolean {
    return this.state !== 'OPEN';
  }

  public open(): boolean {
    if (this.state !== 'CLOSED') return false;
    this.state = 'OPENING';
    this.onEvent?.('opening');
    return true;
  }

  public reset(): void {
    this.state = 'CLOSED';
    this.openProgress = 0;
    this.collider.minX = this.closedCollider.minX;
    this.collider.maxX = this.closedCollider.maxX;
    this.collider.minY = this.closedCollider.minY;
    this.collider.maxY = this.closedCollider.maxY;
    this.collider.minZ = this.closedCollider.minZ;
    this.collider.maxZ = this.closedCollider.maxZ;
    if (this.mesh) {
      this.mesh.position.y = this.closedY;
    }
  }

  public update(dt: number): void {
    if (this.state !== 'OPENING' || dt <= 0) return;

    this.openProgress = Math.min(1, this.openProgress + dt / this.openDuration);
    if (this.mesh) {
      this.mesh.position.y = this.closedY + this.openProgress * this.openHeight;
    }

    if (this.openProgress >= 1) {
      this.state = 'OPEN';
      this.collider.minY = this.closedCollider.maxY;
      this.collider.maxY = this.closedCollider.maxY + this.openHeight;
      this.onEvent?.('opened');
    }
  }
}

type BoxSpec = [
  size: [number, number, number],
  pos: [number, number, number],
  mat: THREE.Material,
  collide?: boolean,
];

function addBox(group: THREE.Group, colliders: AABB[], [size, pos, mat, collide = true]: BoxSpec): THREE.Mesh {
  const [w, h, d] = size;
  const [x, y, z] = pos;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  if (collide) {
    colliders.push({
      minX: x - w / 2, maxX: x + w / 2,
      minY: y - h / 2, maxY: y + h / 2,
      minZ: z - d / 2, maxZ: z + d / 2,
    });
  }
  return mesh;
}

export function buildLobbyRoom(
  scene: THREE.Scene,
  onShutterEvent?: (event: ShutterDoorEvent) => void
): WorldRoom {
  const group = new THREE.Group();
  const colliders: AABB[] = [];

  const floorMat = new THREE.MeshStandardMaterial({ map: createTileFloorTexture(), roughness: 0.7, metalness: 0.1 });
  const wallMat = new THREE.MeshStandardMaterial({ map: createWallTexture(), roughness: 0.85, metalness: 0.05 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.9 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x4e3629, roughness: 0.6, metalness: 0.1 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3a4354, roughness: 0.4, metalness: 0.6 });
  const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x2b313d, roughness: 0.55, metalness: 0.25 });

  const staticBoxes: BoxSpec[] = [
    // Zone 1 Reception Lobby (12x12, y: 0..4)
    [[12, 0.2, 12], [0, -0.1, 0], floorMat, false],
    [[12, 0.2, 12], [0, 4.1, 0], ceilingMat, false],
    [[5.1, 4, 0.4], [-3.65, 2, -6], wallMat],
    [[5.1, 4, 0.4], [3.65, 2, -6], wallMat],
    [[2.2, 1.2, 0.4], [0, 3.4, -6], wallMat],
    [[12.4, 4, 0.4], [0, 2, 6], wallMat],
    // West wall with open archway into Gift Shop (z: -1.1..1.1, y: 0..2.8)
    [[0.4, 4, 5.1], [-6, 2, -3.65], wallMat],
    [[0.4, 4, 5.1], [-6, 2, 3.65], wallMat],
    [[0.4, 1.2, 2.2], [-6, 3.4, 0], wallMat],
    // East wall with Security Room doorway (z: -1.1..1.1, y: 0..2.8)
    [[0.4, 4, 5.1], [6, 2, -3.65], wallMat],
    [[0.4, 4, 5.1], [6, 2, 3.65], wallMat],
    [[0.4, 1.2, 2.2], [6, 3.4, 0], wallMat],
    [[3.6, 1.1, 1.2], [0, 0.55, -2.2], deskMat],
    // Corridor to Zone 2 (z: -6..-12, x: -1.6..1.6)
    [[3.2, 0.2, 6], [0, -0.1, -9], floorMat, false],
    [[3.2, 0.2, 6], [0, 3.3, -9], ceilingMat, false],
    [[0.4, 3.2, 6], [-1.8, 1.6, -9], wallMat],
    [[0.4, 3.2, 6], [1.8, 1.6, -9], wallMat],
    // Zone 2 Rotunda Entry Shell (14x14, z: -12..-26, y: 0..5)
    [[14, 0.2, 14], [0, -0.1, -19], floorMat, false],
    [[14, 0.2, 14], [0, 5.1, -19], ceilingMat, false],
    [[5.6, 5, 0.4], [-4.4, 2.5, -12], wallMat],
    [[5.6, 5, 0.4], [4.4, 2.5, -12], wallMat],
    [[3.2, 1.8, 0.4], [0, 4.1, -12], wallMat],
    [[14.4, 5, 0.4], [0, 2.5, -26], wallMat],
    [[0.4, 5, 14.4], [-7, 2.5, -19], wallMat],
    [[0.4, 5, 14.4], [7, 2.5, -19], wallMat],
    [[2.4, 0.8, 2.4], [0, 0.4, -19], pedestalMat],
  ];
  for (const spec of staticBoxes) addBox(group, colliders, spec);

  // Animated Security Shutter Door in North doorway (x: -1.1..1.1, y: 0..2.8, z: -6)
  const shutterMesh = addBox(group, colliders, [[2.2, 2.8, 0.2], [0, 1.4, -6], metalMat, false]);
  const shutterDoor = new SecurityShutterDoor(
    { minX: -1.1, maxX: 1.1, minY: 0, maxY: 2.8, minZ: -6.1, maxZ: -5.9 },
    { openDuration: 2.0, openHeight: 2.8, mesh: shutterMesh, onEvent: onShutterEvent }
  );
  colliders.push(shutterDoor.collider);

  const corridorLight = new THREE.PointLight(0xb8d4ff, 1.2, 10, 1.5);
  corridorLight.position.set(0, 2.8, -9);
  group.add(corridorLight);

  const rotundaLight = new THREE.PointLight(0xffe1b8, 2.2, 20, 1.3);
  rotundaLight.position.set(0, 4.2, -19);
  group.add(rotundaLight);

  const scanner = buildHandprintScanner(LOBBY_SCANNER_TARGET_ID, [1.65, 1.5, -5.76]);
  group.add(scanner.group);

  const zone1Parts = buildZone1Extensions(group, colliders, {
    floorMat,
    wallMat,
    ceilingMat,
    deskMat,
    metalMat,
  });
  const securityDoor = new SecurityShutterDoor(zone1Parts.securityDoorCollider, {
    openDuration: 1.5,
    openHeight: 2.8,
    mesh: zone1Parts.securityDoorMesh,
    onEvent: onShutterEvent,
  });
  colliders.push(securityDoor.collider);

  const zone2 = buildZone2Rotunda(group, colliders, metalMat, rotundaLight);

  const zoneTriggers: ZoneTrigger[] = [
    { zone: 'zone1_lobby', bounds: { minX: -14, maxX: 13, minY: 0, maxY: 4, minZ: -6, maxZ: 6 } },
    { zone: 'zone2_rotunda', bounds: { minX: -7, maxX: 7, minY: 0, maxY: 5, minZ: -26, maxZ: -12 } },
  ];

  scene.add(group);
  return {
    group,
    colliders,
    scanner,
    shutterDoor,
    zoneTriggers,
    zone1: {
      trainColors: zone1Parts.trainColors,
      interactables: zone1Parts.interactables,
      securityDoor,
      setTapeCollected: zone1Parts.setTapeCollected,
      setCrtPlaying: zone1Parts.setCrtPlaying,
      setKeypadVisual: zone1Parts.setKeypadVisual,
      setGrabPackPickedUp: zone1Parts.setGrabPackPickedUp,
    },
    zone2,
  };
}

function buildHandprintScanner(targetId: string, pos: [number, number, number]): HandprintScannerProp {
  const scannerGroup = new THREE.Group();
  scannerGroup.name = targetId;
  scannerGroup.position.set(...pos);

  const housingMat = new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.45, metalness: 0.65 });
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x0b1a2e, emissive: 0x0d366b, emissiveIntensity: 0.6, roughness: 0.25 });
  const printMat = new THREE.MeshStandardMaterial({ color: 0x2f81f7, emissive: 0x2f81f7, emissiveIntensity: 0.9, roughness: 0.3 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x2f81f7, emissive: 0x2f81f7, emissiveIntensity: 1.0, roughness: 0.2 });

  const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], rz = 0): void => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = targetId;
    mesh.position.set(...p);
    mesh.rotation.z = rz;
    scannerGroup.add(mesh);
  };

  addPart(new THREE.BoxGeometry(0.46, 0.62, 0.08), housingMat, [0, 0, 0]);
  addPart(new THREE.BoxGeometry(0.36, 0.44, 0.02), screenMat, [0, -0.04, 0.045]);
  addPart(new THREE.BoxGeometry(0.32, 0.045, 0.025), ledMat, [0, 0.23, 0.045]);
  addPart(new THREE.BoxGeometry(0.14, 0.14, 0.015), printMat, [0, -0.08, 0.058]);
  for (let i = 0; i < 4; i++) {
    addPart(new THREE.BoxGeometry(0.024, 0.1, 0.015), printMat, [-0.051 + i * 0.034, 0.035, 0.058]);
  }
  addPart(new THREE.BoxGeometry(0.028, 0.075, 0.015), printMat, [0.088, -0.065, 0.058], -0.55);

  const idleColor = new THREE.Color(0x2f81f7);
  const scanColor = new THREE.Color(0x56d364);
  const completeColor = new THREE.Color(0x3fb950);
  const tempColor = new THREE.Color();

  const setVisualState = (state: ScannerState, progress: number): void => {
    if (state === 'COMPLETED') {
      printMat.color.copy(completeColor);
      printMat.emissive.copy(completeColor);
      printMat.emissiveIntensity = 1.4;
      ledMat.color.copy(completeColor);
      ledMat.emissive.copy(completeColor);
      ledMat.emissiveIntensity = 1.6;
      screenMat.emissive.setHex(0x134e24);
      screenMat.emissiveIntensity = 0.9;
      return;
    }
    if (state === 'SCANNING') {
      tempColor.copy(idleColor).lerp(scanColor, progress);
      printMat.color.copy(tempColor);
      printMat.emissive.copy(tempColor);
      printMat.emissiveIntensity = 1.0 + progress * 0.8;
      ledMat.color.copy(tempColor);
      ledMat.emissive.copy(tempColor);
      ledMat.emissiveIntensity = 1.1 + progress * 0.8;
      screenMat.emissive.copy(tempColor);
      screenMat.emissiveIntensity = 0.35 + progress * 0.45;
      return;
    }
    printMat.color.copy(idleColor);
    printMat.emissive.copy(idleColor);
    printMat.emissiveIntensity = 0.9;
    ledMat.color.copy(idleColor);
    ledMat.emissive.copy(idleColor);
    ledMat.emissiveIntensity = 1.0;
    screenMat.emissive.setHex(0x0d366b);
    screenMat.emissiveIntensity = 0.6;
  };

  return { targetId, group: scannerGroup, setVisualState };
}
