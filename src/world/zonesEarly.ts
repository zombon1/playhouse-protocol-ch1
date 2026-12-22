import * as THREE from 'three';
import { KeypadColor, KeypadState, SECURITY_KEYPAD_CODE } from '../mechanics/puzzles';
import { createPatchesRig, PatchesRig } from '../monster/patchesModel';
import { AABB } from '../types/game';

export const ROTUNDA_GATE_SCANNER_ID = 'rotunda-gate-scanner';
export const ROTUNDA_POWER_KEY_ID = 'rotunda-power-key';

export type GateScannerVisualState = 'IDLE' | 'BLACKOUT' | 'POWERED';

export interface Zone2RotundaParts {
  patchesRig: PatchesRig;
  gateScannerId: string;
  powerKeyId: string;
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

function buildVhsTape(name: string, hex: number, pos: [number, number, number]): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.18), mat);
  mesh.name = name;
  mesh.position.set(...pos);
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

function buildHangingTrain(group: THREE.Group): void {
  const trainGroup = new THREE.Group();
  trainGroup.position.set(-10.2, 3.05, 0);

  const trackMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, metalness: 0.7, roughness: 0.35 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, metalness: 0.4, roughness: 0.5 });

  // Ceiling suspension rail
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 6.2), trackMat);
  rail.position.set(0, 0.65, 0);
  trainGroup.add(rail);

  // Locomotive engine at the front (-Z)
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.85), engineMat);
  engine.position.set(0, 0, -2.25);
  trainGroup.add(engine);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.32, 8), engineMat);
  chimney.position.set(0, 0.38, -2.45);
  trainGroup.add(chimney);

  // 4 colored cars in exact SECURITY_KEYPAD_CODE order: Green -> Pink -> Yellow -> Red
  SECURITY_KEYPAD_CODE.forEach((color, idx) => {
    const hex = COLOR_HEX[color];
    const carMat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const car = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.78), carMat);
    car.position.set(0, 0, -1.15 + idx * 1.05);
    trainGroup.add(car);
  });

  group.add(trainGroup);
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
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x3b2d47, roughness: 0.65 });

  // Gift Shop shell (x: -14..-6, z: -4..4, y: 0..4)
  addBox(group, colliders, [8, 0.2, 8], [-10, -0.1, 0], mats.floorMat, false);
  addBox(group, colliders, [8, 0.2, 8], [-10, 4.1, 0], mats.ceilingMat, false);
  addBox(group, colliders, [0.4, 4, 8.4], [-14, 2, 0], mats.wallMat);
  addBox(group, colliders, [8.4, 4, 0.4], [-10, 2, -4], mats.wallMat);
  addBox(group, colliders, [8.4, 4, 0.4], [-10, 2, 4], mats.wallMat);
  addBox(group, colliders, [1.0, 1.4, 4.2], [-13.1, 0.7, 0], shelfMat);
  buildHangingTrain(group);

  const giftLight = new THREE.PointLight(0xfff1d6, 2.0, 14, 1.3);
  giftLight.position.set(-10, 3.3, 0);
  group.add(giftLight);

  // Security Room shell (x: 6..13, z: -3.5..3.5, y: 0..4)
  addBox(group, colliders, [7, 0.2, 7], [9.5, -0.1, 0], mats.floorMat, false);
  addBox(group, colliders, [7, 0.2, 7], [9.5, 4.1, 0], mats.ceilingMat, false);
  addBox(group, colliders, [0.4, 4, 7.4], [13, 2, 0], mats.wallMat);
  addBox(group, colliders, [7.4, 4, 0.4], [9.5, 2, -3.5], mats.wallMat);
  addBox(group, colliders, [7.4, 4, 0.4], [9.5, 2, 3.5], mats.wallMat);
  addBox(group, colliders, [2.6, 1.0, 1.1], [9.5, 0.5, -2.5], mats.deskMat);
  addBox(group, colliders, [1.2, 1.0, 1.2], [11.4, 0.5, 0.5], mats.metalMat);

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

  // Reception Desk Green VHS Tape & Green VCR/CRT
  const greenTape = buildVhsTape('vhs-tape-green', 0x2ecc71, [-1.05, 1.14, -2.05]);
  group.add(greenTape);
  interactables.push(greenTape);

  const greenVcr = buildVcrCrt('vcr-green', 0x2ecc71, [1.1, 1.1, -2.15], 0);
  group.add(greenVcr.group);
  interactables.push(greenVcr.hitMesh);

  // Security Room Blue VHS Tape & Blue VCR/CRT
  const blueTape = buildVhsTape('vhs-tape-blue', 0x2f81f7, [8.7, 1.04, -2.35]);
  group.add(blueTape);
  interactables.push(blueTape);

  const blueVcr = buildVcrCrt('vcr-blue', 0x2f81f7, [10.1, 1.0, -2.45], 0);
  group.add(blueVcr.group);
  interactables.push(blueVcr.hitMesh);

  // Blue Hand GrabPack pickup on Security Room pedestal
  const grabPackMat = new THREE.MeshStandardMaterial({
    color: 0x2f81f7,
    emissive: 0x1c5bbf,
    emissiveIntensity: 0.7,
    roughness: 0.3,
    metalness: 0.35,
  });
  const grabPackPickup = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.36), grabPackMat);
  grabPackPickup.name = 'grabpack-pickup';
  grabPackPickup.position.set(11.4, 1.16, 0.5);
  group.add(grabPackPickup);
  interactables.push(grabPackPickup);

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

  // Main locked corridor gate on the north Rotunda wall (z = -25.75)
  const gateFrameMat = new THREE.MeshStandardMaterial({ color: 0x20252e, metalness: 0.7, roughness: 0.4 });
  addBox(group, colliders, [2.8, 0.25, 0.24], [0, 2.95, -25.72], gateFrameMat, false);
  addBox(group, colliders, [0.22, 3.0, 0.24], [-1.3, 1.5, -25.72], gateFrameMat, false);
  addBox(group, colliders, [0.22, 3.0, 0.24], [1.3, 1.5, -25.72], gateFrameMat, false);
  for (let i = -2; i <= 2; i++) {
    addBox(group, colliders, [0.09, 2.8, 0.12], [i * 0.45, 1.45, -25.72], metalMat, false);
  }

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
    setBlackout,
    setGateScannerVisual,
  };
}
