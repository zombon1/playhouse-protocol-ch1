import * as THREE from 'three';
import { KeypadColor, KeypadState, SECURITY_KEYPAD_CODE } from '../mechanics/puzzles';
import { WireCircuitConfig } from '../mechanics/wireCircuit';
import { createPatchesRig, createPatchworkFurTexture, PatchesRig } from '../monster/patchesModel';
import { AABB } from '../types/game';
import {
  createDetailedDesk,
  createDetailedHangingTrain,
  createDetailedVhsTape,
  createGiftShopDisplayShelf,
  createKeyholeLockPlate,
} from './propsEarly';
import { createHandPickupCase, createWallElectricalBox } from './propsMid';
import { createCrateWoodTexture, createHazardStripeTexture, createIndustrialMetalTexture } from './textures';

export const ROTUNDA_GATE_SCANNER_ID = 'rotunda-gate-scanner';
export const ROTUNDA_POWER_KEY_ID = 'rotunda-power-key';
export const POWER_ROOM_DOOR_LOCK_ID = 'power-room-door-lock';
export const POWER_LIVE_SOCKET_ID = 'power-live-socket';
export const POWER_BREAKER_RECEPTOR_ID = 'power-breaker-receptor';
export const POWER_POLE_1_ID = 'power-pole-1';
export const POWER_POLE_2_ID = 'power-pole-2';

export const ZONE3_CIRCUIT_CONFIG: WireCircuitConfig = {
  socketId: POWER_LIVE_SOCKET_ID,
  socketPosition: { x: 8.2, y: 1.5, z: -23.75 },
  receptorId: POWER_BREAKER_RECEPTOR_ID,
  receptorPosition: { x: 16.75, y: 1.5, z: -19.0 },
  poles: [
    { id: POWER_POLE_1_ID, position: { x: 11.5, y: 1.5, z: -21.2 }, radius: 0.75 },
    { id: POWER_POLE_2_ID, position: { x: 13.8, y: 1.5, z: -16.8 }, radius: 0.75 },
  ],
  maxTetherLength: 22,
};

export interface Zone3PowerRoomParts {
  circuitConfig: WireCircuitConfig;
  interactables: THREE.Object3D[];
  powerDoorMesh: THREE.Mesh;
  powerDoorCollider: AABB;
  setPoleEnergized: (poleId: string, energized: boolean) => void;
  setPowerRestored: (restored: boolean) => void;
  setScareProgress: (progress: number, done: boolean) => void;
}

export type GateScannerVisualState = 'IDLE' | 'BLACKOUT' | 'POWERED';

export interface Zone2RotundaParts {
  patchesRig: PatchesRig;
  gateScannerId: string;
  powerKeyId: string;
  rotundaGateMesh: THREE.Group;
  rotundaGateCollider: AABB;
  setBlackout: (active: boolean) => void;
  setGateScannerVisual: (state: GateScannerVisualState) => void;
}

export interface Zone1Materials {
  floorMat: THREE.Material;
  wallMat: THREE.Material;
  ceilingMat: THREE.Material;
  deskMat: THREE.Material;
  metalMat: THREE.Material;
}

export interface Zone1BuiltParts {
  trainColors: readonly KeypadColor[];
  interactables: THREE.Object3D[];
  securityDoorMesh: THREE.Mesh;
  securityDoorCollider: AABB;
  setTapeCollected: (color: 'green' | 'blue', collected: boolean) => void;
  setCrtPlaying: (color: 'green' | 'blue', playing: boolean) => void;
  setKeypadVisual: (state: KeypadState, enteredCount: number) => void;
  setGrabPackPickedUp: (pickedUp: boolean) => void;
}

const COLOR_HEX: Record<KeypadColor, number> = {
  green: 0x2ecc71,
  pink: 0xff69b4,
  yellow: 0xf1c40f,
  red: 0xe74c3c,
};

function addBox(
  group: THREE.Group,
  colliders: AABB[],
  size: [number, number, number],
  pos: [number, number, number],
  mat: THREE.Material,
  collide = true
): THREE.Mesh {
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

function buildVcrCrt(
  name: string,
  accentHex: number,
  pos: [number, number, number],
  rotY = 0
): { group: THREE.Group; screenMat: THREE.MeshStandardMaterial; hitMesh: THREE.Mesh } {
  const vcrGroup = new THREE.Group();
  vcrGroup.position.set(...pos);
  vcrGroup.rotation.y = rotY;

  const casingMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.55, metalness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x0a1018,
    emissive: accentHex,
    emissiveIntensity: 0.08,
    roughness: 0.2,
  });

  const vcrDeck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.42), casingMat);
  vcrDeck.name = name;
  vcrDeck.position.set(0, 0.07, 0);
  vcrGroup.add(vcrDeck);

  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.04), accentMat);
  slot.name = name;
  slot.position.set(0, 0.07, 0.21);
  vcrGroup.add(slot);

  const tvBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.42), casingMat);
  tvBody.name = name;
  tvBody.position.set(0, 0.36, 0);
  vcrGroup.add(tvBody);

  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.02), screenMat);
  screen.name = name;
  screen.position.set(0, 0.37, 0.215);
  vcrGroup.add(screen);

  return { group: vcrGroup, screenMat, hitMesh: tvBody };
}

function buildSecurityKeypad(
  group: THREE.Group,
  interactables: THREE.Object3D[]
): (state: KeypadState, enteredCount: number) => void {
  const keypadGroup = new THREE.Group();
  keypadGroup.position.set(5.76, 1.45, 1.65);
  keypadGroup.rotation.y = -Math.PI / 2;

  const panelMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.6, roughness: 0.4 });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x2f81f7,
    emissive: 0x2f81f7,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.08), panelMat);
  keypadGroup.add(panel);

  const led = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.03), ledMat);
  led.position.set(0, 0.2, 0.045);
  keypadGroup.add(led);

  const buttonOrder: KeypadColor[] = ['green', 'pink', 'yellow', 'red'];
  const coords: [number, number][] = [
    [-0.1, 0.04],
    [0.1, 0.04],
    [-0.1, -0.14],
    [0.1, -0.14],
  ];

  buttonOrder.forEach((color, idx) => {
    const hex = COLOR_HEX[color];
    const btnMat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.05), btnMat);
    btn.name = `keypad-${color}`;
    btn.position.set(coords[idx][0], coords[idx][1], 0.055);
    keypadGroup.add(btn);
    interactables.push(btn);
  });

  group.add(keypadGroup);

  return (state: KeypadState, enteredCount: number): void => {
    if (state === 'UNLOCKED') {
      ledMat.color.setHex(0x3fb950);
      ledMat.emissive.setHex(0x3fb950);
      ledMat.emissiveIntensity = 1.4;
      return;
    }
    if (state === 'ERROR') {
      ledMat.color.setHex(0xf85149);
      ledMat.emissive.setHex(0xf85149);
      ledMat.emissiveIntensity = 1.5;
      return;
    }
    ledMat.color.setHex(0x2f81f7);
    ledMat.emissive.setHex(0x2f81f7);
    ledMat.emissiveIntensity = 0.5 + enteredCount * 0.25;
  };
}

export function buildZone1Extensions(
  group: THREE.Group,
  colliders: AABB[],
  mats: Zone1Materials
): Zone1BuiltParts {
  const interactables: THREE.Object3D[] = [];
  const hazardMat = new THREE.MeshStandardMaterial({ map: createHazardStripeTexture(), roughness: 0.5 });

  // Gift Shop shell (x: -14..-6.2, z: -4..4, y: 0..4) — trimmed cleanly off Lobby west wall
  addBox(group, colliders, [7.8, 0.2, 8], [-10.1, -0.1, 0], mats.floorMat, false);
  addBox(group, colliders, [7.8, 0.2, 8], [-10.1, 4.1, 0], mats.ceilingMat, false);
  addBox(group, colliders, [0.4, 4, 8.4], [-14, 2, 0], mats.wallMat);
  addBox(group, colliders, [7.6, 4, 0.4], [-10, 2, -4], mats.wallMat);
  addBox(group, colliders, [7.6, 4, 0.4], [-10, 2, 4], mats.wallMat);

  // Multi-tier Gift Shop toy display shelf stocked with boxes & mini plushies
  const displayShelf = createGiftShopDisplayShelf();
  displayShelf.position.set(-13.15, 0, 0);
  group.add(displayShelf);
  colliders.push({ minX: -13.65, maxX: -12.65, minY: 0, maxY: 2.2, minZ: -2.15, maxZ: 2.15 });

  // Detailed vintage hanging toy train (Green -> Pink -> Yellow -> Red)
  const train = createDetailedHangingTrain();
  train.position.set(-10.2, 3.05, 0);
  group.add(train);

  const giftLight = new THREE.PointLight(0xfff1d6, 2.0, 14, 1.3);
  giftLight.position.set(-10, 3.3, 0);
  group.add(giftLight);

  // Security Room shell (x: 6.2..13, z: -3.5..3.5, y: 0..4) — trimmed cleanly off Lobby east wall
  addBox(group, colliders, [6.8, 0.2, 7], [9.6, -0.1, 0], mats.floorMat, false);
  addBox(group, colliders, [6.8, 0.2, 7], [9.6, 4.1, 0], mats.ceilingMat, false);
  addBox(group, colliders, [0.4, 4, 7.4], [13, 2, 0], mats.wallMat);
  addBox(group, colliders, [6.6, 4, 0.4], [9.5, 2, -3.5], mats.wallMat);
  addBox(group, colliders, [6.6, 4, 0.4], [9.5, 2, 3.5], mats.wallMat);

  // Detailed Security Workstation Desk
  const securityDesk = createDetailedDesk(2.6, 1.0, 1.1, 'SECURITY');
  securityDesk.position.set(9.5, 0, -2.5);
  group.add(securityDesk);
  colliders.push({ minX: 8.2, maxX: 10.8, minY: 0, maxY: 1.0, minZ: -3.05, maxZ: -1.95 });

  // Riveted industrial GrabPack display pedestal with hazard base trim
  addBox(group, colliders, [1.24, 0.14, 1.24], [11.4, 0.07, 0.5], hazardMat, false);
  addBox(group, colliders, [1.14, 0.86, 1.14], [11.4, 0.57, 0.5], mats.metalMat);

  const securityLight = new THREE.PointLight(0x9ecaff, 1.8, 12, 1.4);
  securityLight.position.set(9.5, 3.3, 0);
  group.add(securityLight);

  // Security Door mesh (blocks x = 6 doorway until keypad unlocked)
  const securityDoorMesh = addBox(group, colliders, [0.2, 2.8, 2.2], [6, 1.4, 0], mats.metalMat, false);
  const securityDoorCollider: AABB = {
    minX: 5.9, maxX: 6.1,
    minY: 0, maxY: 2.8,
    minZ: -1.1, maxZ: 1.1,
  };

  // Reception Desk detailed Green VHS Tape & Green VCR/CRT
  const greenTape = createDetailedVhsTape('vhs-tape-green', 0x2ecc71, '#2ecc71', 'TAPE 01');
  greenTape.position.set(-1.05, 1.1, -2.05);
  group.add(greenTape);
  interactables.push(...greenTape.children);

  const greenVcr = buildVcrCrt('vcr-green', 0x2ecc71, [1.1, 1.1, -2.15], 0);
  group.add(greenVcr.group);
  interactables.push(greenVcr.hitMesh);

  // Security Room detailed Blue VHS Tape & Blue VCR/CRT
  const blueTape = createDetailedVhsTape('vhs-tape-blue', 0x2f81f7, '#2f81f7', 'TAPE 02');
  blueTape.position.set(8.7, 1.0, -2.35);
  group.add(blueTape);
  interactables.push(...blueTape.children);

  const blueVcr = buildVcrCrt('vcr-blue', 0x2f81f7, [10.1, 1.0, -2.45], 0);
  group.add(blueVcr.group);
  interactables.push(blueVcr.hitMesh);

  // Detailed articulated Blue Hand GrabPack pickup case matching the Red Hand case
  const grabPackPickup = createHandPickupCase('grabpack-pickup', 'blue');
  grabPackPickup.position.set(11.4, 1.06, 0.5);
  group.add(grabPackPickup);
  interactables.push(...grabPackPickup.children);

  const setKeypadVisual = buildSecurityKeypad(group, interactables);

  return {
    trainColors: SECURITY_KEYPAD_CODE,
    interactables,
    securityDoorMesh,
    securityDoorCollider,
    setTapeCollected: (color, collected) => {
      if (color === 'green') greenTape.visible = !collected;
      else blueTape.visible = !collected;
    },
    setCrtPlaying: (color, playing) => {
      const mat = color === 'green' ? greenVcr.screenMat : blueVcr.screenMat;
      mat.emissiveIntensity = playing ? 1.1 : 0.08;
    },
    setKeypadVisual,
    setGrabPackPickedUp: (pickedUp) => {
      grabPackPickup.visible = !pickedUp;
    },
  };
}

export function buildZone2Rotunda(
  group: THREE.Group,
  colliders: AABB[],
  metalMat: THREE.Material,
  rotundaLight: THREE.PointLight
): Zone2RotundaParts {
  const patchesRig = createPatchesRig();
  patchesRig.root.position.set(0, 0.8, -19);
  group.add(patchesRig.root);

  // Main locked corridor gate on the north Rotunda wall (z = -25.68, flush against -25.80 wall)
  const gateFrameMat = new THREE.MeshStandardMaterial({ color: 0x20252e, metalness: 0.7, roughness: 0.4 });
  addBox(group, colliders, [2.8, 0.25, 0.24], [0, 2.95, -25.68], gateFrameMat, false);
  addBox(group, colliders, [0.22, 2.82, 0.24], [-1.3, 1.41, -25.68], gateFrameMat, false);
  addBox(group, colliders, [0.22, 2.82, 0.24], [1.3, 1.41, -25.68], gateFrameMat, false);
  const rotundaGateMesh = new THREE.Group();
  rotundaGateMesh.position.set(0, 0, -25.72);
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.8, 0.12), metalMat);
    bar.position.set(i * 0.45, 1.4, 0);
    rotundaGateMesh.add(bar);
  }
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 0.14), metalMat);
  crossBar.position.set(0, 1.4, 0);
  rotundaGateMesh.add(crossBar);
  group.add(rotundaGateMesh);
  const rotundaGateCollider: AABB = {
    minX: -1.3, maxX: 1.3, minY: 0, maxY: 2.8, minZ: -26.15, maxZ: -25.65,
  };

  // Blue Hand scanner next to the locked main gate (triggers facility blackout)
  const scannerGroup = new THREE.Group();
  scannerGroup.name = ROTUNDA_GATE_SCANNER_ID;
  scannerGroup.position.set(1.9, 1.5, -25.72);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.45, metalness: 0.65 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x0b1a2e,
    emissive: 0x0d366b,
    emissiveIntensity: 0.6,
    roughness: 0.25,
  });
  const printMat = new THREE.MeshStandardMaterial({
    color: 0x2f81f7,
    emissive: 0x2f81f7,
    emissiveIntensity: 0.95,
    roughness: 0.3,
  });
  const addScannerPart = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number]): void => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = ROTUNDA_GATE_SCANNER_ID;
    mesh.position.set(...pos);
    scannerGroup.add(mesh);
  };
  addScannerPart(new THREE.BoxGeometry(0.46, 0.62, 0.08), housingMat, [0, 0, 0]);
  addScannerPart(new THREE.BoxGeometry(0.36, 0.44, 0.02), screenMat, [0, -0.04, 0.045]);
  addScannerPart(new THREE.BoxGeometry(0.18, 0.22, 0.02), printMat, [0, -0.04, 0.058]);
  group.add(scannerGroup);

  // Emergency red blackout beacon & eerie highlight on Patches' raised paw/key
  const emergencyLight = new THREE.PointLight(0xd92626, 0, 18, 1.5);
  emergencyLight.position.set(0, 4.4, -24.2);
  group.add(emergencyLight);

  const keyRimLight = new THREE.PointLight(0xffb84d, 0, 7, 1.6);
  keyRimLight.position.set(0.85, 3.3, -17.4);
  group.add(keyRimLight);

  const setBlackout = (active: boolean): void => {
    rotundaLight.intensity = active ? 0.08 : 2.2;
    emergencyLight.intensity = active ? 1.45 : 0;
    keyRimLight.intensity = active ? 1.25 : 0;
  };

  const setGateScannerVisual = (state: GateScannerVisualState): void => {
    if (state === 'BLACKOUT') {
      printMat.color.setHex(0x5c1a1a);
      printMat.emissive.setHex(0x8f1d1d);
      printMat.emissiveIntensity = 0.25;
      screenMat.emissive.setHex(0x2a0808);
      screenMat.emissiveIntensity = 0.2;
      return;
    }
    if (state === 'POWERED') {
      printMat.color.setHex(0x3fb950);
      printMat.emissive.setHex(0x3fb950);
      printMat.emissiveIntensity = 1.4;
      screenMat.emissive.setHex(0x134e24);
      screenMat.emissiveIntensity = 0.9;
      return;
    }
    printMat.color.setHex(0x2f81f7);
    printMat.emissive.setHex(0x2f81f7);
    printMat.emissiveIntensity = 0.95;
    screenMat.emissive.setHex(0x0d366b);
    screenMat.emissiveIntensity = 0.6;
  };

  return {
    patchesRig,
    gateScannerId: ROTUNDA_GATE_SCANNER_ID,
    powerKeyId: ROTUNDA_POWER_KEY_ID,
    rotundaGateMesh,
    rotundaGateCollider,
    setBlackout,
    setGateScannerVisual,
  };
}

export function buildZone3PowerRoom(
  group: THREE.Group,
  colliders: AABB[],
  mats: Pick<Zone1Materials, 'floorMat' | 'wallMat' | 'ceilingMat' | 'metalMat'>
): Zone3PowerRoomParts {
  const interactables: THREE.Object3D[] = [];

  const industrialMat = new THREE.MeshStandardMaterial({
    map: createIndustrialMetalTexture(),
    roughness: 0.45,
    metalness: 0.65,
  });

  // Power Room shell (x: 7.2..17, z: -24..-14, y: 0..4.5) — trimmed cleanly off Rotunda east wall
  addBox(group, colliders, [9.8, 0.2, 10], [12.1, -0.1, -19], mats.floorMat, false);
  addBox(group, colliders, [9.8, 0.2, 10], [12.1, 4.6, -19], mats.ceilingMat, false);
  addBox(group, colliders, [9.6, 4.5, 0.4], [12, 2.25, -24], mats.wallMat);
  addBox(group, colliders, [9.6, 4.5, 0.4], [12, 2.25, -14], mats.wallMat);
  addBox(group, colliders, [0.4, 4.5, 10.4], [17, 2.25, -19], mats.wallMat);

  // Locked Power Room door at x = 7, z = -19
  const powerDoorMesh = addBox(group, colliders, [0.2, 2.8, 2.2], [7, 1.4, -19], industrialMat, false);
  const powerDoorCollider: AABB = {
    minX: 6.9, maxX: 7.1, minY: 0, maxY: 2.8, minZ: -20.1, maxZ: -17.9,
  };

  // Detailed brass & steel keyhole lock escutcheon on Rotunda side of the Power Room door
  const doorLock = createKeyholeLockPlate(POWER_ROOM_DOOR_LOCK_ID);
  doorLock.position.set(6.76, 1.45, -17.55);
  group.add(doorLock);
  interactables.push(...doorLock.children);

  // Flush wall-mounted Live Power Socket matching Zones 4/5 (north wall facing +Z)
  const socketBox = createWallElectricalBox(POWER_LIVE_SOCKET_ID, 'LIVE PWR', '#28c7fa', 0x38d6ff, 1);
  socketBox.group.rotation.y = -Math.PI / 2;
  socketBox.group.position.set(
    ZONE3_CIRCUIT_CONFIG.socketPosition.x,
    ZONE3_CIRCUIT_CONFIG.socketPosition.y,
    -23.68
  );
  group.add(socketBox.group);

  // Two conductive metal poles with bolted bases, industrial steel masts & glowing copper/cyan rings
  const poleRingMats = new Map<string, THREE.MeshStandardMaterial>();
  for (const pole of ZONE3_CIRCUIT_CONFIG.poles) {
    addBox(group, colliders, [0.44, 0.12, 0.44], [pole.position.x, 0.06, pole.position.z], industrialMat, false);
    addBox(group, colliders, [0.22, 2.38, 0.22], [pole.position.x, 1.31, pole.position.z], industrialMat);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 10), industrialMat);
    cap.position.set(pole.position.x, 2.55, pole.position.z);
    group.add(cap);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x9a6b38,
      emissive: 0x1a2638,
      emissiveIntensity: 0.3,
      metalness: 0.8,
      roughness: 0.25,
    });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.36, 14), ringMat);
    ring.name = pole.id;
    ring.position.set(pole.position.x, 1.5, pole.position.z);
    group.add(ring);
    poleRingMats.set(pole.id, ringMat);
  }

  // Flush wall-mounted Power Breaker Receptor matching Zones 4/5 (east wall facing -X)
  const breakerBox = createWallElectricalBox(POWER_BREAKER_RECEPTOR_ID, 'MAIN BRK', '#e05252', 0x9e2121, -1);
  breakerBox.group.position.set(16.68, ZONE3_CIRCUIT_CONFIG.receptorPosition.y, ZONE3_CIRCUIT_CONFIG.receptorPosition.z);
  group.add(breakerBox.group);
  interactables.push(breakerBox.hitMesh);
  const breakerMat = breakerBox.statusMat;

  // Permanent energized wire segments shown once circuit completes
  const completedWireGroup = new THREE.Group();
  completedWireGroup.visible = false;
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0x58d5ff,
    emissive: 0x22b8ff,
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });
  const wirePts = [
    ZONE3_CIRCUIT_CONFIG.socketPosition,
    ...ZONE3_CIRCUIT_CONFIG.poles.map((p) => p.position),
    ZONE3_CIRCUIT_CONFIG.receptorPosition,
  ];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < wirePts.length - 1; i++) {
    const a = new THREE.Vector3(wirePts[i].x, wirePts[i].y, wirePts[i].z);
    const b = new THREE.Vector3(wirePts[i + 1].x, wirePts[i + 1].y, wirePts[i + 1].z);
    const len = a.distanceTo(b);
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 8), wireMat);
    seg.position.copy(a).lerp(b, 0.5);
    seg.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    completedWireGroup.add(seg);
  }
  group.add(completedWireGroup);

  // Ceiling vent with dark shaft, hinged hanging grate, articulated Patches arm & detailed crate
  const ventX = 9.6;
  const ventZ = -19.0;
  const ventDarkMat = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 1.0 });
  const ventRustMat = new THREE.MeshStandardMaterial({ color: 0x2c333f, roughness: 0.55, metalness: 0.72 });

  // Recessed dark shaft & outer metal collar
  addBox(group, colliders, [1.46, 0.3, 1.46], [ventX, 4.58, ventZ], ventDarkMat, false);
  addBox(group, colliders, [1.68, 0.12, 0.14], [ventX, 4.46, ventZ - 0.77], ventRustMat, false);
  addBox(group, colliders, [1.68, 0.12, 0.14], [ventX, 4.46, ventZ + 0.77], ventRustMat, false);
  addBox(group, colliders, [0.14, 0.12, 1.4], [ventX - 0.77, 4.46, ventZ], ventRustMat, false);
  addBox(group, colliders, [0.14, 0.12, 1.4], [ventX + 0.77, 4.46, ventZ], ventRustMat, false);

  // Hinged broken vent grate (swings when Patches yanks the crate)
  const gratePivot = new THREE.Group();
  gratePivot.position.set(ventX + 0.72, 4.44, ventZ);
  for (let i = -3; i <= 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.03, 0.055), ventRustMat);
    slat.position.set(-0.7, 0, i * 0.18);
    slat.rotation.x = 0.25;
    gratePivot.add(slat);
  }
  gratePivot.rotation.z = 0.32;
  group.add(gratePivot);

  const ventGlow = new THREE.PointLight(0xff4422, 0.55, 4.5, 1.8);
  ventGlow.position.set(ventX, 4.15, ventZ);
  group.add(ventGlow);

  // Articulated Patches stitched arm (patchwork fur + seams + elbow + 4 clawed fingers)
  const furMat = new THREE.MeshStandardMaterial({
    map: createPatchworkFurTexture(),
    roughness: 0.88,
    metalness: 0.05,
  });
  const stitchMat = new THREE.MeshStandardMaterial({ color: 0x181418, roughness: 0.7 });
  const clawMat = new THREE.MeshStandardMaterial({ color: 0x1b1716, roughness: 0.35, metalness: 0.25 });

  const scareArm = new THREE.Group();
  scareArm.position.set(ventX, 4.9, ventZ);
  scareArm.visible = false;

  const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 0.32), furMat);
  upperArm.position.set(0, -0.55, 0);
  const upperSeam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.35), stitchMat);
  upperSeam.position.set(0, -0.62, 0);
  scareArm.add(upperArm, upperSeam);

  const elbowGroup = new THREE.Group();
  elbowGroup.position.set(0, -1.12, 0);
  const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.12, 0.26), furMat);
  forearm.position.set(0, -0.54, 0);
  const wristSeam = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.07, 0.29), stitchMat);
  wristSeam.position.set(0, -1.04, 0);
  elbowGroup.add(forearm, wristSeam);
  scareArm.add(elbowGroup);

  const pawGroup = new THREE.Group();
  pawGroup.position.set(0, -1.12, 0);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.36), furMat);
  palm.position.set(0, -0.08, 0);
  pawGroup.add(palm);

  const fingerPivots: THREE.Group[] = [];
  const fingerAngles: [number, number, number][] = [
    [-0.14, 0.14, 0],
    [0.14, 0.14, 0],
    [-0.14, -0.14, Math.PI],
    [0.14, -0.14, Math.PI],
  ];
  for (const [fx, fz, rotY] of fingerAngles) {
    const pivot = new THREE.Group();
    pivot.position.set(fx, -0.16, fz);
    pivot.rotation.y = rotY;
    const digit = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.2, 0.075), furMat);
    digit.position.set(0, -0.1, 0);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 5), clawMat);
    claw.position.set(0, -0.26, 0.03);
    claw.rotation.x = Math.PI - 0.35;
    pivot.add(digit, claw);
    pawGroup.add(pivot);
    fingerPivots.push(pivot);
  }
  elbowGroup.add(pawGroup);
  group.add(scareArm);

  // Detailed wooden industrial debris crate (planks texture + 3D frame rails + diagonal braces + corner brackets)
  const crateTex = createCrateWoodTexture();
  const crateBodyMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.82 });
  const crateFrameMat = new THREE.MeshStandardMaterial({ color: 0x4d351f, roughness: 0.85 });
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x252a33, roughness: 0.45, metalness: 0.78 });

  const debrisCrate = new THREE.Group();
  debrisCrate.position.set(ventX, 0.38, ventZ);

  const crateCore = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), crateBodyMat);
  crateCore.castShadow = true;
  crateCore.receiveShadow = true;
  debrisCrate.add(crateCore);

  // 3D outer timber frame & diagonal braces on sides
  const railGeoX = new THREE.BoxGeometry(0.76, 0.07, 0.07);
  const railGeoY = new THREE.BoxGeometry(0.07, 0.76, 0.07);
  const railGeoZ = new THREE.BoxGeometry(0.07, 0.07, 0.76);
  for (const sy of [-0.33, 0.33]) {
    for (const sz of [-0.33, 0.33]) {
      const rx = new THREE.Mesh(railGeoX, crateFrameMat);
      rx.position.set(0, sy, sz);
      debrisCrate.add(rx);
    }
    for (const sx of [-0.33, 0.33]) {
      const rz = new THREE.Mesh(railGeoZ, crateFrameMat);
      rz.position.set(sx, sy, 0);
      debrisCrate.add(rz);
    }
  }
  for (const sx of [-0.33, 0.33]) {
    for (const sz of [-0.33, 0.33]) {
      const ry = new THREE.Mesh(railGeoY, crateFrameMat);
      ry.position.set(sx, 0, sz);
      debrisCrate.add(ry);
      for (const sy of [-0.33, 0.33]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), bracketMat);
        corner.position.set(sx, sy, sz);
        debrisCrate.add(corner);
      }
    }
  }
  const braceGeo = new THREE.BoxGeometry(0.04, 0.82, 0.07);
  for (const sx of [-0.35, 0.35]) {
    const brace = new THREE.Mesh(braceGeo, crateFrameMat);
    brace.position.set(sx, 0, 0);
    brace.rotation.x = Math.PI / 4;
    debrisCrate.add(brace);
  }
  group.add(debrisCrate);

  // Scattered loose splinter planks left behind on the floor under the vent
  const splinterA = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.035, 0.12), crateFrameMat);
  splinterA.position.set(ventX - 0.58, 0.02, ventZ + 0.34);
  splinterA.rotation.y = 0.42;
  const splinterB = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.1), crateFrameMat);
  splinterB.position.set(ventX + 0.48, 0.02, ventZ - 0.42);
  splinterB.rotation.y = -0.68;
  group.add(splinterA, splinterB);

  // Lighting: dim red emergency until power restored
  const emergencyLight = new THREE.PointLight(0xd92626, 1.35, 16, 1.5);
  emergencyLight.position.set(12, 3.8, -19);
  const restoredLight = new THREE.PointLight(0xfff2dc, 0, 22, 1.2);
  restoredLight.position.set(12, 4.0, -19);
  group.add(emergencyLight, restoredLight);

  const setFingerCurl = (curl: number): void => {
    for (const pivot of fingerPivots) {
      pivot.rotation.x = -curl;
    }
  };

  return {
    circuitConfig: ZONE3_CIRCUIT_CONFIG,
    interactables,
    powerDoorMesh,
    powerDoorCollider,
    setPoleEnergized: (poleId, energized) => {
      const mat = poleRingMats.get(poleId);
      if (!mat) return;
      mat.color.setHex(energized ? 0x58d5ff : 0x8f6234);
      mat.emissive.setHex(energized ? 0x22b8ff : 0x1a2638);
      mat.emissiveIntensity = energized ? 1.5 : 0.25;
    },
    setPowerRestored: (restored) => {
      emergencyLight.intensity = restored ? 0 : 1.35;
      restoredLight.intensity = restored ? 2.4 : 0;
      completedWireGroup.visible = restored;
      breakerMat.color.setHex(restored ? 0x3fb950 : 0x5c1a1a);
      breakerMat.emissive.setHex(restored ? 0x3fb950 : 0x9e2121);
      breakerMat.emissiveIntensity = restored ? 1.5 : 0.85;
    },
    setScareProgress: (progress, done) => {
      if (done) {
        scareArm.visible = false;
        debrisCrate.visible = false;
        gratePivot.rotation.z = 0.55;
        ventGlow.intensity = 0.2;
        return;
      }
      if (progress <= 0) {
        scareArm.visible = false;
        debrisCrate.visible = true;
        debrisCrate.position.set(ventX, 0.38, ventZ);
        debrisCrate.rotation.set(0, 0.18, 0);
        elbowGroup.rotation.set(0, 0, 0);
        setFingerCurl(0);
        gratePivot.rotation.z = 0.32;
        ventGlow.intensity = 0.55;
        return;
      }
      scareArm.visible = true;
      debrisCrate.visible = true;
      ventGlow.intensity = 1.15;

      if (progress < 0.32) {
        // Phase 1: Stitched arm shoots down from vent with claws spread wide
        const t = progress / 0.32;
        const easeOut = 1 - (1 - t) * (1 - t);
        scareArm.position.y = 5.2 - easeOut * 2.15;
        scareArm.rotation.y = Math.sin(t * Math.PI) * 0.18;
        elbowGroup.rotation.x = (1 - easeOut) * 0.45;
        setFingerCurl(-0.35 * easeOut);
        gratePivot.rotation.z = 0.32 + easeOut * 0.95;
        debrisCrate.position.set(ventX, 0.38, ventZ);
        debrisCrate.rotation.set(0, 0.18, 0);
      } else if (progress < 0.46) {
        // Phase 2: Claws snap shut around crate with violent shudder
        const t = (progress - 0.32) / 0.14;
        scareArm.position.y = 3.05;
        elbowGroup.rotation.x = 0.08 * t;
        setFingerCurl(-0.35 + t * 0.9);
        gratePivot.rotation.z = 1.27 + Math.sin(t * Math.PI * 3) * 0.08;
        debrisCrate.position.set(ventX + Math.sin(t * 28) * 0.04, 0.38 + t * 0.08, ventZ);
        debrisCrate.rotation.set(0.06 * t, 0.18 + Math.sin(t * 20) * 0.06, -0.05 * t);
      } else {
        // Phase 3: Sudden upward yank into the dark ceiling vent
        const t = (progress - 0.46) / 0.54;
        const easeIn = t * t;
        scareArm.position.y = 3.05 + easeIn * 2.95;
        elbowGroup.rotation.x = 0.08 + easeIn * 0.55;
        setFingerCurl(0.55);
        gratePivot.rotation.z = 1.27 - easeIn * 0.72 + Math.sin(t * Math.PI * 4) * 0.12;
        debrisCrate.position.set(ventX, 0.46 + easeIn * 4.15, ventZ);
        debrisCrate.rotation.set(easeIn * 1.4, 0.18 + easeIn * 2.1, -easeIn * 0.7);
      }
    },
  };
}
