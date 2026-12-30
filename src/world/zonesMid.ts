import * as THREE from 'three';
import { ScannerState } from '../mechanics/grabpack';
import { CRANE_FUSE_IDS, MakeAFriendState } from '../mechanics/puzzles';
import { WireCircuitConfig } from '../mechanics/wireCircuit';
import { createPatchesRig } from '../monster/patchesModel';
import { AABB } from '../types/game';
import {
  createFuseBoxPanel,
  createFuseCartridge,
  createPlushieMesh,
  createRedHandPickupCase,
  createWallElectricalBox,
} from './propsMid';
import { createRoomSign } from './propsEarly';
import {
  createCrateWoodTexture,
  createHazardStripeTexture,
  createIndustrialMetalTexture,
  createMachinePanelTexture,
} from './textures';

export const CRANE_LIVE_SOCKET_ID = 'crane-live-socket';
export const CRANE_BREAKER_RECEPTOR_ID = 'crane-breaker-receptor';
export const CRANE_POLE_1_ID = 'crane-pole-1';
export const CRANE_POLE_2_ID = 'crane-pole-2';
export const CRANE_FUSE_PANEL_ID = 'crane-fuse-panel';
export const RED_HAND_PICKUP_ID = 'red-hand-pickup';
export const DUAL_SCANNER_LEFT_ID = 'hatch-scanner-blue';
export const DUAL_SCANNER_RIGHT_ID = 'hatch-scanner-red';

export const ASSEMBLY_LIVE_SOCKET_ID = 'assembly-live-socket';
export const ASSEMBLY_BREAKER_RECEPTOR_ID = 'assembly-breaker-receptor';
export const ASSEMBLY_POLE_1_ID = 'assembly-pole-1';
export const ASSEMBLY_POLE_2_ID = 'assembly-pole-2';
export const ASSEMBLY_POLE_3_ID = 'assembly-pole-3';
export const ASSEMBLY_LEVER_MOLDING_ID = 'lever-molding';
export const ASSEMBLY_LEVER_PAINTING_ID = 'lever-painting';
export const ASSEMBLY_LEVER_ASSEMBLING_ID = 'lever-assembling';
export const TOY_PICKUP_ID = 'assembled-toy-pickup';
export const TOY_EXIT_PEDESTAL_ID = 'toy-exit-pedestal';
export const ZONE5_EXIT_BUTTON_ID = 'zone5-exit-gate-button';

export const ZONE4_CIRCUIT_CONFIG: WireCircuitConfig = {
  socketId: CRANE_LIVE_SOCKET_ID,
  socketPosition: { x: -7.68, y: 1.85, z: -33.2 },
  receptorId: CRANE_BREAKER_RECEPTOR_ID,
  receptorPosition: { x: 7.68, y: 1.85, z: -38.5 },
  poles: [
    { id: CRANE_POLE_1_ID, position: { x: -2.6, y: 1.5, z: -34.0 }, radius: 0.85 },
    { id: CRANE_POLE_2_ID, position: { x: 3.0, y: 1.5, z: -37.5 }, radius: 0.85 },
  ],
  maxTetherLength: 28,
};

export const ZONE5_CIRCUIT_CONFIG: WireCircuitConfig = {
  socketId: ASSEMBLY_LIVE_SOCKET_ID,
  socketPosition: { x: -8.68, y: 1.85, z: -47.5 },
  receptorId: ASSEMBLY_BREAKER_RECEPTOR_ID,
  receptorPosition: { x: 8.68, y: 1.85, z: -58.5 },
  poles: [
    { id: ASSEMBLY_POLE_1_ID, position: { x: -4.0, y: 1.5, z: -51.0 }, radius: 0.9 },
    { id: ASSEMBLY_POLE_2_ID, position: { x: 2.2, y: 1.5, z: -49.5 }, radius: 0.9 },
    { id: ASSEMBLY_POLE_3_ID, position: { x: 5.2, y: 1.5, z: -55.0 }, radius: 0.9 },
  ],
  maxTetherLength: 34,
};

export interface MidZoneMaterials {
  floorMat: THREE.Material;
  wallMat: THREE.Material;
  ceilingMat: THREE.Material;
  metalMat: THREE.Material;
}

export interface Zone4CraneHubParts {
  fuseIds: readonly string[];
  circuitConfig: WireCircuitConfig;
  interactables: THREE.Object3D[];
  hatchDoorMesh: THREE.Mesh;
  hatchDoorCollider: AABB;
  setFuseCollected: (fuseId: string, collected: boolean) => void;
  setFusesInserted: (insertedIds: ReadonlySet<string>) => void;
  setPoleEnergized: (poleId: string, energized: boolean) => void;
  setPowerRestored: (restored: boolean) => void;
  setCraneLowerProgress: (progress: number) => void;
  setRedHandCollected: (collected: boolean) => void;
  setStalkProgress: (progress: number, done: boolean) => void;
  setDualScannerVisual: (state: ScannerState, progress: number) => void;
}

export interface Zone5AssemblyHallParts {
  circuitConfig: WireCircuitConfig;
  interactables: THREE.Object3D[];
  exitGateMesh: THREE.Mesh;
  exitGateCollider: AABB;
  ventEscapeDoorMesh: THREE.Mesh;
  ventEscapeDoorCollider: AABB;
  setPoleEnergized: (poleId: string, energized: boolean) => void;
  setPowerRestored: (restored: boolean) => void;
  setMachineState: (state: MakeAFriendState, carryingToy?: boolean) => void;
  setExitButtonState: (state: 'LOCKED' | 'READY' | 'PRESSED', time?: number) => void;
  setAmbushLights: (active: boolean, time?: number) => void;
}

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

function buildCircuitProps(
  group: THREE.Group,
  colliders: AABB[],
  config: WireCircuitConfig,
  metalMat: THREE.Material,
  interactables: THREE.Object3D[],
  socketLabel: string,
  breakerLabel: string
): {
  setPoleEnergized: (poleId: string, energized: boolean) => void;
  setPowerRestored: (restored: boolean) => void;
} {
  const socketBox = createWallElectricalBox(config.socketId, socketLabel, '#28c7fa', 0x38d6ff, 1);
  socketBox.group.position.set(config.socketPosition.x, config.socketPosition.y, config.socketPosition.z);
  group.add(socketBox.group);

  const breakerBox = createWallElectricalBox(config.receptorId, breakerLabel, '#e05252', 0x9e2121, -1);
  breakerBox.group.position.set(config.receptorPosition.x, config.receptorPosition.y, config.receptorPosition.z);
  group.add(breakerBox.group);
  interactables.push(breakerBox.hitMesh);

  const poleMats = new Map<string, THREE.MeshStandardMaterial>();
  for (const pole of config.poles) {
    const px = pole.position.x;
    const pz = pole.position.z;
    // Bolted steel base flange + cylindrical steel mast
    addBox(group, colliders, [0.44, 0.12, 0.44], [px, 0.06, pz], metalMat, false);
    addBox(group, colliders, [0.22, 2.38, 0.22], [px, 1.31, pz], metalMat, true);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 10), metalMat);
    cap.position.set(px, 2.55, pz);
    group.add(cap);

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x9a6b38, emissive: 0x1a2638, emissiveIntensity: 0.3, metalness: 0.8, roughness: 0.25,
    });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.36, 14), ringMat);
    ring.name = pole.id;
    ring.position.set(px, 1.5, pz);
    group.add(ring);
    poleMats.set(pole.id, ringMat);
  }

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
    config.socketPosition,
    ...config.poles.map((p) => p.position),
    config.receptorPosition,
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

  return {
    setPoleEnergized: (poleId, energized) => {
      const mat = poleMats.get(poleId);
      if (!mat) return;
      mat.color.setHex(energized ? 0x58d5ff : 0x9a6b38);
      mat.emissive.setHex(energized ? 0x22b8ff : 0x1a2638);
      mat.emissiveIntensity = energized ? 1.5 : 0.3;
    },
    setPowerRestored: (restored) => {
      completedWireGroup.visible = restored;
      breakerBox.statusMat.color.setHex(restored ? 0x3fb950 : 0x9e2121);
      breakerBox.statusMat.emissive.setHex(restored ? 0x3fb950 : 0x9e2121);
      breakerBox.statusMat.emissiveIntensity = restored ? 1.5 : 1.0;
    },
  };
}

function buildHandScannerProp(
  targetId: string,
  baseHex: number,
  pos: [number, number, number]
): { group: THREE.Group; printMat: THREE.MeshStandardMaterial; screenMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group();
  g.name = targetId;
  g.position.set(...pos);
  const housingMat = new THREE.MeshStandardMaterial({
    map: createIndustrialMetalTexture(), roughness: 0.45, metalness: 0.65,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x0b1522, emissive: baseHex, emissiveIntensity: 0.22, roughness: 0.25,
  });
  const printMat = new THREE.MeshStandardMaterial({
    color: baseHex, emissive: baseHex, emissiveIntensity: 0.95, roughness: 0.3,
  });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], rz = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.name = targetId;
    m.position.set(...p);
    m.rotation.z = rz;
    g.add(m);
  };
  add(new THREE.BoxGeometry(0.5, 0.66, 0.1), housingMat, [0, 0, 0]);
  add(new THREE.BoxGeometry(0.38, 0.46, 0.025), screenMat, [0, -0.04, 0.05]);
  add(new THREE.BoxGeometry(0.14, 0.14, 0.02), printMat, [0, -0.08, 0.068]);
  for (let i = 0; i < 4; i++) {
    add(new THREE.BoxGeometry(0.024, 0.1, 0.02), printMat, [-0.051 + i * 0.034, 0.035, 0.068]);
  }
  const isRed = baseHex === 0xe53935;
  add(new THREE.BoxGeometry(0.028, 0.075, 0.02), printMat, [isRed ? -0.088 : 0.088, -0.065, 0.068], isRed ? 0.55 : -0.55);
  return { group: g, printMat, screenMat };
}

export function buildZone4CraneHub(
  group: THREE.Group,
  colliders: AABB[],
  mats: MidZoneMaterials
): Zone4CraneHubParts {
  const interactables: THREE.Object3D[] = [];
  const industrialMat = new THREE.MeshStandardMaterial({
    map: createIndustrialMetalTexture(), roughness: 0.48, metalness: 0.65,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: createHazardStripeTexture(), roughness: 0.55, metalness: 0.3,
  });
  const crateMat = new THREE.MeshStandardMaterial({ map: createCrateWoodTexture(), roughness: 0.82 });
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.95 });
  const lintelMat = new THREE.MeshStandardMaterial({ color: 0x252b36, roughness: 0.8 });

  // Crane Hub shell (x: -8..8, z: -44..-28, y: 0..7) — trimmed walls with zero coplanar overlap
  addBox(group, colliders, [16, 0.2, 16], [0, -0.1, -36], mats.floorMat, false);
  addBox(group, colliders, [16, 0.2, 16], [0, 7.1, -36], mats.ceilingMat, false);
  addBox(group, colliders, [6.5, 7, 0.4], [-4.55, 3.5, -28], mats.wallMat);
  addBox(group, colliders, [6.5, 7, 0.4], [4.55, 3.5, -28], mats.wallMat);
  addBox(group, colliders, [2.6, 4.2, 0.38], [0, 4.9, -28], lintelMat);
  addBox(group, colliders, [0.4, 7, 16.4], [8, 3.5, -36], mats.wallMat);
  addBox(group, colliders, [6.4, 7, 0.4], [-4.6, 3.5, -44], mats.wallMat);
  addBox(group, colliders, [6.4, 7, 0.4], [4.6, 3.5, -44], mats.wallMat);
  addBox(group, colliders, [2.8, 4.2, 0.38], [0, 4.9, -44], lintelMat);

  // West wall split cleanly around tall upper catwalk maintenance doorway (z: -39.2..-36.8, y: 3.6..6.8)
  addBox(group, colliders, [0.4, 3.6, 16.4], [-8, 1.8, -36], mats.wallMat);
  addBox(group, colliders, [0.4, 3.4, 9.0], [-8, 5.3, -32.3], mats.wallMat);
  addBox(group, colliders, [0.4, 3.4, 5.0], [-8, 5.3, -41.7], mats.wallMat);
  addBox(group, colliders, [0.38, 0.22, 2.4], [-8, 6.91, -38.0], lintelMat);

  // Dark recessed maintenance alcove behind upper doorway + steel frame + top-anchored rolling shutter
  addBox(group, colliders, [4.0, 0.2, 3.0], [-10.2, 3.5, -38.0], darkRecessMat, false);
  addBox(group, colliders, [4.0, 0.2, 3.0], [-10.2, 6.95, -38.0], darkRecessMat, false);
  addBox(group, colliders, [0.2, 3.25, 3.4], [-12.3, 5.225, -38.0], darkRecessMat, false);
  addBox(group, colliders, [4.0, 3.25, 0.2], [-10.2, 5.225, -39.6], darkRecessMat, false);
  addBox(group, colliders, [4.0, 3.25, 0.2], [-10.2, 5.225, -36.4], darkRecessMat, false);
  addBox(group, colliders, [0.2, 3.12, 0.18], [-7.7, 5.16, -39.2], industrialMat, false);
  addBox(group, colliders, [0.2, 3.12, 0.18], [-7.7, 5.16, -36.8], industrialMat, false);
  addBox(group, colliders, [0.24, 0.24, 2.6], [-7.7, 6.84, -38.0], hazardMat, false);

  // Rolling shutter anchored at top header (y = 6.74), scaling downward 0.04 -> 1.0
  const stalkShutterPivot = new THREE.Group();
  stalkShutterPivot.position.set(-7.9, 6.74, -38.0);
  const stalkShutterBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.16, 2.34), industrialMat);
  stalkShutterBlade.position.set(0, -1.58, 0);
  stalkShutterPivot.add(stalkShutterBlade);
  stalkShutterPivot.scale.y = 0.04;
  group.add(stalkShutterPivot);

  // Upper west catwalk balcony with support pillars & safety railing
  addBox(group, colliders, [2.2, 0.22, 14.8], [-6.7, 3.5, -36.0], industrialMat, false);
  for (const cz of [-29.2, -35.0, -42.5]) {
    addBox(group, colliders, [0.24, 3.5, 0.24], [-5.7, 1.75, cz], industrialMat);
  }
  addBox(group, colliders, [0.08, 0.08, 14.8], [-5.62, 4.45, -36.0], hazardMat, false);
  for (let rz = -43; rz <= -29; rz += 2.3) {
    addBox(group, colliders, [0.07, 0.8, 0.07], [-5.62, 4.01, rz], industrialMat, false);
  }

  // Full articulated Patches crouched slightly so he fits cleanly inside the 3.2m framed doorway
  const stalkPatches = createPatchesRig();
  stalkPatches.root.scale.setScalar(0.72);
  stalkPatches.root.position.set(-7.65, 3.6, -38.0);
  stalkPatches.root.rotation.y = Math.PI / 2;
  stalkPatches.hips.position.y = 1.56;
  stalkPatches.leftLeg.hip.rotation.x = -0.22;
  stalkPatches.leftLeg.knee.rotation.x = 0.42;
  stalkPatches.rightLeg.hip.rotation.x = -0.22;
  stalkPatches.rightLeg.knee.rotation.x = 0.42;
  stalkPatches.powerKeyMesh.visible = false;
  group.add(stalkPatches.root);
  const alcoveLight = new THREE.PointLight(0xd93838, 1.2, 6, 1.8);
  alcoveLight.position.set(-8.8, 5.8, -38.0);
  group.add(alcoveLight);

  // 4 grounded fuse modules sitting solidly on physical crates & steel workbenches
  const fuseMeshes = new Map<string, THREE.Group>();
  const fuseColors = [0x2ecc71, 0xf1c40f, 0xe74c3c, 0x3498db];
  const fuseMounts: { pos: [number, number, number]; isCrate: boolean }[] = [
    { pos: [-5.6, 0, -30.5], isCrate: true },
    { pos: [5.6, 0, -30.5], isCrate: false },
    { pos: [-5.6, 0, -41.2], isCrate: true },
    { pos: [5.6, 0, -41.2], isCrate: false },
  ];
  CRANE_FUSE_IDS.forEach((id, idx) => {
    const { pos, isCrate } = fuseMounts[idx];
    const [fx, , fz] = pos;
    if (isCrate) {
      addBox(group, colliders, [0.92, 0.9, 0.92], [fx, 0.45, fz], crateMat);
    } else {
      addBox(group, colliders, [1.2, 0.1, 0.72], [fx, 0.85, fz], industrialMat);
      for (const lx of [-0.52, 0.52]) {
        for (const lz of [-0.28, 0.28]) {
          addBox(group, colliders, [0.09, 0.85, 0.09], [fx + lx, 0.425, fz + lz], industrialMat, false);
        }
      }
    }
    const cartridge = createFuseCartridge(id, fuseColors[idx]);
    cartridge.position.set(fx, 0.9, fz);
    group.add(cartridge);
    interactables.push(...cartridge.children);
    fuseMeshes.set(id, cartridge);
  });

  // Wall-mounted 4-slot Fuse Box Panel on north wall
  const fusePanel = createFuseBoxPanel(CRANE_FUSE_PANEL_ID, CRANE_FUSE_IDS, fuseColors);
  fusePanel.group.position.set(-3.7, 1.55, -43.7);
  group.add(fusePanel.group);
  interactables.push(fusePanel.hitMesh);

  // Flush wall-mounted wire circuit
  const circuit = buildCircuitProps(
    group, colliders, ZONE4_CIRCUIT_CONFIG, industrialMat, interactables, 'CRANE PWR', 'CRANE BRK'
  );

  // Overhead gantry beam, ceiling trolley, dynamic steel chains, landing pad & Red Hand case
  addBox(group, colliders, [15.8, 0.36, 0.55], [0, 6.72, -36.5], hazardMat, false);
  addBox(group, colliders, [1.8, 0.32, 1.2], [0, 6.42, -36.5], industrialMat, false);
  addBox(group, colliders, [2.3, 0.14, 2.3], [0, 0.07, -36.5], hazardMat, false);

  const chainGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 8);
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x4b5362, metalness: 0.85, roughness: 0.35 });
  const leftChain = new THREE.Mesh(chainGeo, chainMat);
  const rightChain = new THREE.Mesh(chainGeo, chainMat);
  group.add(leftChain, rightChain);

  const craneRig = new THREE.Group();
  craneRig.position.set(0, 4.4, -36.5);
  // Spreader bar raised cleanly above the Red Hand display case with side steel straps
  const spreader = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.36), hazardMat);
  spreader.position.y = 1.62;
  for (const sx of [-0.6, 0.6]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 0.1), chainMat);
    strap.position.set(sx, 1.05, 0);
    craneRig.add(strap);
  }
  const craneCrate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 1.15), crateMat);
  craneCrate.position.y = 0.45;
  const redHandCase = createRedHandPickupCase(RED_HAND_PICKUP_ID);
  redHandCase.position.set(0, 0.96, 0);
  craneRig.add(spreader, craneCrate, redHandCase);
  group.add(craneRig);
  interactables.push(...redHandCase.children);

  const updateChains = (rigBaseY: number): void => {
    const topY = 6.35;
    const bottomY = rigBaseY + 1.62;
    const len = Math.max(0.1, topY - bottomY);
    const midY = (topY + bottomY) * 0.5;
    leftChain.position.set(-0.56, midY, -36.5);
    leftChain.scale.set(1, len, 1);
    rightChain.position.set(0.56, midY, -36.5);
    rightChain.scale.set(1, len, 1);
  };
  updateChains(4.4);

  // Dual-hand scanner hatch at z = -44 + overhead room sign
  const hatchDoorMesh = addBox(group, colliders, [2.8, 2.8, 0.24], [0, 1.4, -44], industrialMat, false);
  const hatchDoorCollider: AABB = { minX: -1.4, maxX: 1.4, minY: 0, maxY: 2.8, minZ: -44.15, maxZ: -43.85 };
  const leftScan = buildHandScannerProp(DUAL_SCANNER_LEFT_ID, 0x2f81f7, [-2.05, 1.5, -43.76]);
  const rightScan = buildHandScannerProp(DUAL_SCANNER_RIGHT_ID, 0xe53935, [2.05, 1.5, -43.76]);
  group.add(leftScan.group, rightScan.group);
  group.add(createRoomSign('MAKE-A-FRIEND', '#3fb950', [0, 3.35, -43.75], 0));

  const hubLight = new THREE.PointLight(0xffdfb8, 2.1, 26, 1.3);
  hubLight.position.set(0, 6.1, -36);
  group.add(hubLight);

  return {
    fuseIds: CRANE_FUSE_IDS,
    circuitConfig: ZONE4_CIRCUIT_CONFIG,
    interactables,
    hatchDoorMesh,
    hatchDoorCollider,
    setFuseCollected: (fuseId, collected) => {
      const m = fuseMeshes.get(fuseId);
      if (m) m.visible = !collected;
    },
    setFusesInserted: fusePanel.setSlotsInserted,
    setPoleEnergized: circuit.setPoleEnergized,
    setPowerRestored: circuit.setPowerRestored,
    setCraneLowerProgress: (progress) => {
      const t = Math.max(0, Math.min(1, progress));
      const baseY = 4.4 - t * 4.24; // lands cleanly on pad at y = 0.16
      craneRig.position.y = baseY;
      updateChains(baseY);
    },
    setRedHandCollected: (collected) => {
      redHandCase.visible = !collected;
    },
    setStalkProgress: (progress, done) => {
      if (done) {
        stalkPatches.root.visible = false;
        stalkShutterPivot.scale.y = 1.0;
        alcoveLight.intensity = 0;
        return;
      }
      const p = Math.max(0, Math.min(1, progress));
      alcoveLight.intensity = 1.2;
      if (p < 0.5) {
        // Leaning out inside the framed doorway watching the player (shutter fully open above)
        const t = p / 0.5;
        stalkPatches.root.visible = true;
        stalkPatches.root.position.set(-7.65, 3.6, -38.0);
        stalkPatches.torso.rotation.x = 0.24;
        stalkPatches.head.rotation.y = -0.35 + Math.sin(t * Math.PI) * 0.18;
        stalkPatches.lowerJaw.rotation.x = 0.08 + Math.sin(t * Math.PI * 2) * 0.08;
        stalkPatches.leftArm.shoulder.rotation.set(-0.85, 0, 0.22);
        stalkShutterPivot.scale.y = 0.04;
      } else if (p < 0.8) {
        // Steps completely back inside the dark alcove before the shutter starts dropping
        const t = (p - 0.5) / 0.3;
        stalkPatches.root.visible = true;
        stalkPatches.root.position.set(-7.65 - t * 2.5, 3.6, -38.0);
        stalkPatches.torso.rotation.x = 0.24 * (1 - t);
        stalkPatches.leftArm.shoulder.rotation.set(-0.85 * (1 - t), 0, 0.22);
        stalkShutterPivot.scale.y = 0.04;
      } else {
        // Patches is safely behind the doorway plane; heavy steel shutter rolls down cleanly
        const t = (p - 0.8) / 0.2;
        stalkPatches.root.visible = t < 0.35;
        stalkPatches.root.position.set(-10.15, 3.6, -38.0);
        stalkShutterPivot.scale.y = 0.04 + t * t * 0.96;
      }
    },
    setDualScannerVisual: (state, progress) => {
      const hex = state === 'COMPLETED' ? 0x3fb950 : state === 'SCANNING' ? 0x56d364 : null;
      leftScan.printMat.color.setHex(hex ?? 0x2f81f7);
      leftScan.printMat.emissive.setHex(hex ?? 0x2f81f7);
      rightScan.printMat.color.setHex(hex ?? 0xe53935);
      rightScan.printMat.emissive.setHex(hex ?? 0xe53935);
      const intensity = state === 'COMPLETED' ? 1.5 : state === 'SCANNING' ? 1.0 + progress * 0.8 : 0.95;
      leftScan.printMat.emissiveIntensity = intensity;
      rightScan.printMat.emissiveIntensity = intensity;
      leftScan.screenMat.emissive.setHex(hex ?? 0x2f81f7);
      rightScan.screenMat.emissive.setHex(hex ?? 0xe53935);
    },
  };
}

export function buildZone5AssemblyHall(
  group: THREE.Group,
  colliders: AABB[],
  mats: MidZoneMaterials
): Zone5AssemblyHallParts {
  const interactables: THREE.Object3D[] = [];
  const industrialMat = new THREE.MeshStandardMaterial({
    map: createIndustrialMetalTexture(), roughness: 0.48, metalness: 0.65,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: createHazardStripeTexture(), roughness: 0.55, metalness: 0.3,
  });
  const machineMat = new THREE.MeshStandardMaterial({
    map: createMachinePanelTexture(), roughness: 0.45, metalness: 0.4,
  });
  const lintelMat = new THREE.MeshStandardMaterial({ color: 0x252b36, roughness: 0.8 });

  // Assembly Hall shell (x: -9..9, z: -64..-44, y: 0..7)
  addBox(group, colliders, [18, 0.2, 20], [0, -0.1, -54], mats.floorMat, false);
  addBox(group, colliders, [18, 0.2, 20], [0, 7.1, -54], mats.ceilingMat, false);
  addBox(group, colliders, [0.4, 7, 20.4], [-9, 3.5, -54], mats.wallMat);
  // South corner infill walls closing Zone 5 (x: ±9) flush against Zone 4 (x: ±8) at z = -44
  addBox(group, colliders, [0.6, 7, 0.4], [-8.5, 3.5, -44], mats.wallMat);
  addBox(group, colliders, [0.6, 7, 0.4], [8.5, 3.5, -44], mats.wallMat);
  // East wall split cleanly around South-East Emergency Escape Vent (z: -49.5..-46.7, y: 0..2.7)
  addBox(group, colliders, [0.4, 7, 14.7], [9, 3.5, -56.85], mats.wallMat);
  addBox(group, colliders, [0.4, 7, 2.9], [9, 3.5, -45.25], mats.wallMat);
  addBox(group, colliders, [0.38, 4.3, 2.8], [9, 4.85, -48.1], lintelMat);
  addBox(group, colliders, [7.4, 7, 0.4], [-5.1, 3.5, -64], mats.wallMat);
  addBox(group, colliders, [7.4, 7, 0.4], [5.1, 3.5, -64], mats.wallMat);
  addBox(group, colliders, [2.8, 4.2, 0.38], [0, 4.9, -64], lintelMat);
  addBox(group, colliders, [17.2, 0.22, 2.2], [0, 4.1, -52.5], industrialMat, false);

  // Flush wall-mounted 3-pole power circuit
  const circuit = buildCircuitProps(
    group, colliders, ZONE5_CIRCUIT_CONFIG, industrialMat, interactables, 'HALL PWR', 'MACH BRK'
  );

  // Multi-part textured Make-A-Friend Machine + conveyor + output tray
  addBox(group, colliders, [6.2, 2.6, 2.5], [0, 1.3, -56.2], machineMat);
  addBox(group, colliders, [6.3, 0.2, 2.6], [0, 2.7, -56.2], hazardMat, false);
  // 3 overhead station hoods (Molding, Painting, Assembling)
  const hoodColors = [0xc9403c, 0xd9ab32, 0x2ea043];
  [-1.9, 0, 1.9].forEach((hx, i) => {
    const hoodMat = new THREE.MeshStandardMaterial({ color: hoodColors[i], roughness: 0.5, metalness: 0.35 });
    addBox(group, colliders, [1.4, 0.75, 1.6], [hx, 3.15, -56.0], hoodMat, false);
  });
  // Steel output conveyor tray on east side of machine
  addBox(group, colliders, [1.3, 0.88, 1.2], [3.75, 0.44, -56.0], industrialMat);
  addBox(group, colliders, [1.22, 0.08, 1.12], [3.75, 0.9, -56.0], hazardMat, false);

  // 3 articulated lever pedestals with pivoting steel arms & colored knobs
  const leverSpecs: [string, number, number][] = [
    [ASSEMBLY_LEVER_MOLDING_ID, -1.9, 0xe74c3c],
    [ASSEMBLY_LEVER_PAINTING_ID, 0, 0xf1c40f],
    [ASSEMBLY_LEVER_ASSEMBLING_ID, 1.9, 0x2ecc71],
  ];
  const leverPivots = new Map<string, THREE.Group>();
  for (const [id, lx, hex] of leverSpecs) {
    addBox(group, colliders, [0.52, 1.05, 0.48], [lx, 0.525, -54.55], industrialMat);
    const pivot = new THREE.Group();
    pivot.position.set(lx, 1.05, -54.55);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.55, 8), industrialMat);
    arm.name = id;
    arm.position.y = 0.27;
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 10, 10),
      new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.5, roughness: 0.3 })
    );
    knob.name = id;
    knob.position.y = 0.56;
    pivot.add(arm, knob);
    pivot.rotation.x = -0.45;
    group.add(pivot);
    interactables.push(arm, knob);
    leverPivots.set(id, pivot);
  }

  // Detailed stitched bear-cat plushie (appears on output tray when ASSEMBLED, pedestal when TOY_PLACED)
  const plushie = createPlushieMesh(TOY_PICKUP_ID);
  plushie.position.set(3.75, 0.94, -56.0);
  plushie.visible = false;
  group.add(plushie);
  interactables.push(...plushie.children);

  // Detailed Toy Scanner Exit Pedestal
  const pedGroup = new THREE.Group();
  pedGroup.position.set(2.4, 0, -62.5);
  addBox(group, colliders, [0.96, 0.96, 0.96], [2.4, 0.48, -62.5], industrialMat);
  const pedRim = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 1.02), hazardMat);
  pedRim.name = TOY_EXIT_PEDESTAL_ID;
  pedRim.position.set(0, 0.96, 0);
  const pedPadMat = new THREE.MeshStandardMaterial({
    color: 0x1e3859, emissive: 0x2f81f7, emissiveIntensity: 0.65, roughness: 0.3,
  });
  const pedPad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 16), pedPadMat);
  pedPad.name = TOY_EXIT_PEDESTAL_ID;
  pedPad.position.set(0, 1.04, 0);
  pedGroup.add(pedRim, pedPad);
  group.add(pedGroup);
  interactables.push(pedRim, pedPad);

  // Conveyor Gate Release Button beside North Exit Gate (unlocked after placing plush toy)
  const btnHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.14), industrialMat);
  btnHousing.name = ZONE5_EXIT_BUTTON_ID;
  btnHousing.position.set(-2.25, 1.5, -63.73);
  const btnCapMat = new THREE.MeshStandardMaterial({
    color: 0x6b1e1e, emissive: 0x4d1010, emissiveIntensity: 0.4, roughness: 0.3,
  });
  const btnCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.1, 14), btnCapMat);
  btnCap.name = ZONE5_EXIT_BUTTON_ID;
  btnCap.rotation.x = Math.PI / 2;
  btnCap.position.set(-2.25, 1.5, -63.63);
  group.add(btnHousing, btnCap);
  interactables.push(btnHousing, btnCap);

  // South-East Emergency Escape Vent Hatch (opens opposite the North gate when ambush starts)
  const ventEscapeDoorMesh = addBox(group, colliders, [0.24, 2.7, 2.8], [9.0, 1.35, -48.1], industrialMat, false);
  const ventEscapeDoorCollider: AABB = {
    minX: 8.85, maxX: 9.15, minY: 0, maxY: 2.7, minZ: -49.5, maxZ: -46.7,
  };
  group.add(createRoomSign('ESCAPE VENT', '#3fb950', [8.74, 3.18, -48.1], -Math.PI / 2));
  const escapeVentLight = new THREE.PointLight(0x3fb950, 0, 14, 1.5);
  escapeVentLight.position.set(8.1, 2.5, -48.1);
  group.add(escapeVentLight);

  // North Exit Gate + enclosed pitch-black ambush tunnel (z: -64..-73.4)
  const exitGateMesh = addBox(group, colliders, [2.8, 2.8, 0.24], [0, 1.4, -64], industrialMat, false);
  const exitGateCollider: AABB = { minX: -1.4, maxX: 1.4, minY: 0, maxY: 2.8, minZ: -64.15, maxZ: -63.85 };
  group.add(createRoomSign('CONVEYOR EXIT', '#e74c3c', [0, 3.35, -63.75], 0));
  const tunnelWallMat = new THREE.MeshStandardMaterial({ color: 0x0d1016, roughness: 0.92 });
  addBox(group, colliders, [4.3, 0.2, 9.05], [0, -0.1, -68.725], mats.floorMat, false);
  addBox(group, colliders, [4.3, 0.2, 9.05], [0, 3.9, -68.725], tunnelWallMat, false);
  addBox(group, colliders, [0.3, 3.8, 9.05], [-2.3, 1.9, -68.725], tunnelWallMat);
  addBox(group, colliders, [0.3, 3.8, 9.05], [2.3, 1.9, -68.725], tunnelWallMat);
  addBox(group, colliders, [4.9, 3.8, 0.3], [0, 1.9, -73.4], tunnelWallMat);

  const tunnelLight = new THREE.PointLight(0xd93025, 0, 12, 1.6);
  tunnelLight.position.set(0, 2.9, -66.8);
  group.add(tunnelLight);

  const hallLight = new THREE.PointLight(0xd9e8ff, 2.1, 28, 1.3);
  hallLight.position.set(0, 6.1, -54);
  group.add(hallLight);

  return {
    circuitConfig: ZONE5_CIRCUIT_CONFIG,
    interactables,
    exitGateMesh,
    exitGateCollider,
    ventEscapeDoorMesh,
    ventEscapeDoorCollider,
    setPoleEnergized: circuit.setPoleEnergized,
    setPowerRestored: circuit.setPowerRestored,
    setMachineState: (state, carryingToy = false) => {
      const setLever = (id: string, pulled: boolean): void => {
        const p = leverPivots.get(id);
        if (p) p.rotation.x = pulled ? 0.55 : -0.45;
      };
      setLever(ASSEMBLY_LEVER_MOLDING_ID, state !== 'UNPOWERED' && state !== 'POWERED');
      setLever(ASSEMBLY_LEVER_PAINTING_ID, state === 'PAINTING' || state === 'ASSEMBLED' || state === 'TOY_PLACED');
      setLever(ASSEMBLY_LEVER_ASSEMBLING_ID, state === 'ASSEMBLED' || state === 'TOY_PLACED');

      const showOnTray = state === 'ASSEMBLED' && !carryingToy;
      const showOnPedestal = state === 'TOY_PLACED';
      plushie.visible = showOnTray || showOnPedestal;
      plushie.position.set(
        showOnPedestal ? 2.4 : 3.75,
        showOnPedestal ? 1.08 : 0.94,
        showOnPedestal ? -62.5 : -56.0
      );
      pedPadMat.emissive.setHex(showOnPedestal ? 0x3fb950 : carryingToy ? 0xf1c40f : 0x2f81f7);
      pedPadMat.emissiveIntensity = showOnPedestal ? 1.5 : carryingToy ? 1.1 : 0.65;
    },
    setExitButtonState: (state, time = 0) => {
      if (state === 'READY') {
        btnCapMat.color.setHex(0x3fb950);
        btnCapMat.emissive.setHex(0x3fb950);
        btnCapMat.emissiveIntensity = 1.2 + Math.abs(Math.sin(time * 4.5)) * 0.9;
        btnCap.position.z = -63.63;
      } else if (state === 'PRESSED') {
        btnCapMat.color.setHex(0xe74c3c);
        btnCapMat.emissive.setHex(0xe74c3c);
        btnCapMat.emissiveIntensity = 1.6;
        btnCap.position.z = -63.68;
      } else {
        btnCapMat.color.setHex(0x6b1e1e);
        btnCapMat.emissive.setHex(0x4d1010);
        btnCapMat.emissiveIntensity = 0.35;
        btnCap.position.z = -63.63;
      }
    },
    setAmbushLights: (active, time = 0) => {
      if (active) {
        const pulse = Math.abs(Math.sin(time * 7.5));
        tunnelLight.intensity = 1.8 + pulse * 1.4;
        escapeVentLight.intensity = 1.8 + pulse * 2.2;
        hallLight.color.setHex(0xffb4a8);
        hallLight.intensity = 1.2 + pulse * 0.6;
      } else {
        tunnelLight.intensity = 0;
        escapeVentLight.intensity = 0;
        hallLight.color.setHex(0xd9e8ff);
        hallLight.intensity = 2.1;
      }
    },
  };
}
