import * as THREE from 'three';
import {
  BLAST_DOOR_1_ID,
  BLAST_DOOR_2_ID,
  BlastDoorState,
  DEFAULT_CHASE_CONFIG,
  NEAR_MISS_1_ID,
  NEAR_MISS_2_ID,
  NearMissSide,
} from '../monster/chaseDirector';
import { createFeralPupRig, createPatchesRig, PatchesRig } from '../monster/patchesModel';
import { AABB } from '../types/game';
import { createRoomSign } from './propsEarly';
import { createHazardStripeTexture, createIndustrialMetalTexture } from './textures';

export const ZONE6_VENT_CENTER_X = 12.0;
export const ZONE6_START_Z = DEFAULT_CHASE_CONFIG.startZ;

const VENT_HALF_WIDTH = 1.6; // x: 10.4..13.6
const VENT_LEFT_X = ZONE6_VENT_CENTER_X - VENT_HALF_WIDTH;
const VENT_RIGHT_X = ZONE6_VENT_CENTER_X + VENT_HALF_WIDTH;

export interface FinaleZoneMaterials {
  floorMat: THREE.Material;
  wallMat: THREE.Material;
  ceilingMat: THREE.Material;
  metalMat: THREE.Material;
}

export interface Zone6VentChaseParts {
  chasePatchesRig: PatchesRig;
  jumpscareLight: THREE.PointLight;
  interactables: THREE.Object3D[];
  setBlastDoorVisual: (id: string, state: BlastDoorState, dentAmount: number, impacting: boolean) => void;
  setNearMissVisual: (id: string, active: boolean, progress: number) => void;
  setExitBulkheadSealed: (sealed: boolean, time?: number) => void;
  setEmergencyLightsPulse: (time: number, chaseActive: boolean) => void;
  resetVisuals: () => void;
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

interface BlastDoorProp {
  blade: THREE.Group;
  dentPlate: THREE.Mesh;
  sparks: THREE.Group;
  sparkLight: THREE.PointLight;
  handleLedMat: THREE.MeshStandardMaterial;
  collider: AABB;
  doorZ: number;
}

function buildBlastDoor(
  group: THREE.Group,
  colliders: AABB[],
  interactables: THREE.Object3D[],
  id: string,
  doorZ: number,
  metalMat: THREE.Material,
  hazardMat: THREE.Material
): BlastDoorProp {
  const cx = ZONE6_VENT_CENTER_X;
  addBox(group, colliders, [0.2, 2.7, 0.36], [VENT_LEFT_X + 0.1, 1.35, doorZ], metalMat, false);
  addBox(group, colliders, [0.2, 2.7, 0.36], [VENT_RIGHT_X - 0.1, 1.35, doorZ], metalMat, false);
  const header = addBox(group, colliders, [3.2, 0.24, 0.42], [cx, 2.58, doorZ], hazardMat, false);
  header.name = id;

  const blade = new THREE.Group();
  blade.position.set(cx, 3.95, doorZ);
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.86, 2.64, 0.22), metalMat);
  panel.name = id;
  const bottomStripe = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.26, 0.24), hazardMat);
  bottomStripe.position.y = -1.16;
  const dentPlate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 0.14), metalMat);
  dentPlate.position.set(0, -0.05, -0.1);
  dentPlate.visible = false;
  blade.add(panel, bottomStripe, dentPlate);
  group.add(blade);

  const sparks = new THREE.Group();
  sparks.position.set(cx, 1.35, doorZ - 0.18);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.22), sparkMat);
    const angle = (i / 6) * Math.PI * 2;
    s.position.set(Math.cos(angle) * 0.5, Math.sin(angle) * 0.45, 0);
    s.rotation.z = angle;
    sparks.add(s);
  }
  sparks.visible = false;
  group.add(sparks);

  const sparkLight = new THREE.PointLight(0xff7b29, 0, 7, 1.8);
  sparkLight.position.set(cx, 1.4, doorZ - 0.5);
  group.add(sparkLight);

  // Forward GrabPack pull-release handle mounted flush on East wall + ceiling-mounted overhead pull bar
  const handleLedMat = new THREE.MeshStandardMaterial({
    color: 0xf1c40f, emissive: 0xf1c40f, emissiveIntensity: 0.9, roughness: 0.3,
  });
  const handleZ = doorZ - 2.1;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.54), metalMat);
  box.name = id;
  box.position.set(VENT_RIGHT_X - 0.08, 1.55, handleZ);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.44), handleLedMat);
  bar.name = id;
  bar.position.set(VENT_RIGHT_X - 0.18, 1.55, handleZ);
  // Ceiling hanger brackets + steel backing rail so the glowing overhead pull-bar never floats
  const barZ = doorZ - 1.35;
  addBox(group, colliders, [0.12, 0.34, 0.14], [cx - 0.72, 2.55, barZ], metalMat, false);
  addBox(group, colliders, [0.12, 0.34, 0.14], [cx + 0.72, 2.55, barZ], metalMat, false);
  addBox(group, colliders, [1.68, 0.08, 0.2], [cx, 2.43, barZ], metalMat, false);
  const overBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 0.14), handleLedMat);
  overBar.name = id;
  overBar.position.set(cx, 2.32, barZ);
  group.add(box, bar, overBar);
  interactables.push(box, bar, overBar);

  const collider: AABB = {
    minX: VENT_LEFT_X + 0.1,
    maxX: VENT_RIGHT_X - 0.1,
    minY: 2.8,
    maxY: 5.45,
    minZ: doorZ - 0.16,
    maxZ: doorZ + 0.16,
  };
  colliders.push(collider);
  return { blade, dentPlate, sparks, sparkLight, handleLedMat, collider, doorZ };
}

interface NearMissProp {
  rig: PatchesRig;
  bars: THREE.Mesh[];
  sparks: THREE.Group;
  light: THREE.PointLight;
  side: NearMissSide;
  baseX: number;
  z: number;
}

function buildNearMissGrate(
  group: THREE.Group,
  id: string,
  z: number,
  side: NearMissSide,
  metalMat: THREE.Material
): NearMissProp {
  const isLeft = side === 'left';
  const wallX = isLeft ? VENT_LEFT_X : VENT_RIGHT_X;
  const dir = isLeft ? 1 : -1;
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.95 });
  const ductX = wallX - dir * 1.35;

  const ductFloor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 2.4), darkMat);
  ductFloor.position.set(ductX, 0.33, z);
  const ductTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 2.4), darkMat);
  ductTop.position.set(ductX, 2.37, z);
  const ductBack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.2, 2.4), darkMat);
  ductBack.position.set(wallX - dir * 2.5, 1.35, z);
  group.add(ductFloor, ductTop, ductBack);

  const bars: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.1), metalMat);
    bar.name = `${id}-bar-${i}`;
    bar.position.set(wallX - dir * 0.04, 0.65 + i * 0.45, z);
    group.add(bar);
    bars.push(bar);
  }

  // Distinct Feral Stitched Pup (scary mini-species) lunging out of side grate while real Patches keeps chasing
  const rig = createFeralPupRig();
  rig.root.scale.setScalar(0.46);
  rig.root.position.set(wallX - dir * 1.4, 0.52, z);
  rig.root.rotation.y = isLeft ? Math.PI / 2 : -Math.PI / 2;
  rig.hips.position.set(0, 0.72, 0);
  rig.hips.rotation.set(0.92, 0, 0);
  rig.torso.rotation.x = 0.48;
  rig.neck.rotation.x = -0.82;
  rig.head.rotation.set(-0.1, 0, 0);
  rig.leftLeg.hip.rotation.x = -1.05;
  rig.leftLeg.knee.rotation.x = 1.15;
  rig.rightLeg.hip.rotation.x = -1.05;
  rig.rightLeg.knee.rotation.x = 1.15;
  rig.powerKeyMesh.visible = false;
  rig.root.visible = false;
  group.add(rig.root);

  const sparks = new THREE.Group();
  sparks.position.set(wallX + dir * 0.15, 1.35, z);
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffc14d });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.05), sparkMat);
    s.position.set(dir * (0.1 + i * 0.08), (i - 2) * 0.18, ((i % 2) * 2 - 1) * 0.25);
    s.rotation.z = (i - 2) * 0.35;
    sparks.add(s);
  }
  sparks.visible = false;
  group.add(sparks);

  const light = new THREE.PointLight(0xff5a26, 0, 7, 1.8);
  light.position.set(wallX + dir * 0.6, 1.45, z);
  group.add(light);

  return { rig, bars, sparks, light, side, baseX: wallX, z };
}

export function buildZone6VentChase(
  group: THREE.Group,
  colliders: AABB[],
  mats: FinaleZoneMaterials
): Zone6VentChaseParts {
  const interactables: THREE.Object3D[] = [];
  const industrialMat = new THREE.MeshStandardMaterial({
    map: createIndustrialMetalTexture(), roughness: 0.48, metalness: 0.68,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: createHazardStripeTexture(), roughness: 0.52, metalness: 0.32,
  });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.85, metalness: 0.2 });
  const cx = ZONE6_VENT_CENTER_X;

  const nm1Z = ZONE6_START_Z - DEFAULT_CHASE_CONFIG.nearMisses[0].progress;
  const door1Z = ZONE6_START_Z - DEFAULT_CHASE_CONFIG.blastDoors[0].progress;
  const jammedGateZ = ZONE6_START_Z - DEFAULT_CHASE_CONFIG.jammedGateProgress;
  const nm2Z = ZONE6_START_Z - DEFAULT_CHASE_CONFIG.nearMisses[1].progress;
  const door2Z = ZONE6_START_Z - DEFAULT_CHASE_CONFIG.blastDoors[1].progress;
  const exitZ = ZONE6_START_Z - DEFAULT_CHASE_CONFIG.endProgress;

  // Entry bend from Zone 5 South-East Escape Vent (x: 9.2..13.6, z: -49.5..-46.7)
  addBox(group, colliders, [4.6, 0.2, 3.0], [11.4, -0.1, -48.1], mats.floorMat, false);
  addBox(group, colliders, [4.6, 0.2, 3.0], [11.4, 2.8, -48.1], mats.ceilingMat, false);
  addBox(group, colliders, [4.6, 2.8, 0.3], [11.4, 1.4, -46.55], industrialMat);
  addBox(group, colliders, [1.2, 2.8, 0.3], [9.8, 1.4, -49.65], industrialMat);

  // Main claustrophobic conveyor vent shaft (x: 10.4..13.6, y: 0..2.7, z: exitZ..-49.5)
  const shaftStartZ = -49.5;
  const shaftLen = shaftStartZ - exitZ;
  const shaftMidZ = (shaftStartZ + exitZ) * 0.5;
  addBox(group, colliders, [3.4, 0.2, shaftLen], [cx, -0.1, shaftMidZ], mats.floorMat, false);
  addBox(group, colliders, [3.4, 0.2, shaftLen], [cx, 2.8, shaftMidZ], mats.ceilingMat, false);
  addBox(group, colliders, [1.8, 0.04, shaftLen - 0.4], [cx, 0.02, shaftMidZ], beltMat, false);

  // West wall split cleanly around Near-Miss #1 grate (nm1Z ± 1.1)
  const wSeg1Len = shaftStartZ - (nm1Z + 1.1);
  const wSeg2Len = (nm1Z - 1.1) - exitZ;
  addBox(group, colliders, [0.3, 2.8, wSeg1Len], [VENT_LEFT_X - 0.15, 1.4, shaftStartZ - wSeg1Len * 0.5], industrialMat);
  addBox(group, colliders, [0.3, 2.8, wSeg2Len], [VENT_LEFT_X - 0.15, 1.4, exitZ + wSeg2Len * 0.5], industrialMat);
  addBox(group, colliders, [0.3, 0.4, 2.2], [VENT_LEFT_X - 0.15, 0.2, nm1Z], industrialMat, false);
  addBox(group, colliders, [0.3, 0.4, 2.2], [VENT_LEFT_X - 0.15, 2.5, nm1Z], industrialMat, false);
  colliders.push({ minX: VENT_LEFT_X - 0.3, maxX: VENT_LEFT_X, minY: 0, maxY: 2.7, minZ: nm1Z - 1.1, maxZ: nm1Z + 1.1 });

  // East wall continuously from bend (-46.7) to exitZ, split cleanly around Near-Miss #2 grate (nm2Z ± 1.1)
  const eastStartZ = -46.7;
  const eSeg1Len = eastStartZ - (nm2Z + 1.1);
  const eSeg2Len = (nm2Z - 1.1) - exitZ;
  addBox(group, colliders, [0.3, 2.8, eSeg1Len], [VENT_RIGHT_X + 0.15, 1.4, eastStartZ - eSeg1Len * 0.5], industrialMat);
  addBox(group, colliders, [0.3, 2.8, eSeg2Len], [VENT_RIGHT_X + 0.15, 1.4, exitZ + eSeg2Len * 0.5], industrialMat);
  addBox(group, colliders, [0.3, 0.4, 2.2], [VENT_RIGHT_X + 0.15, 0.2, nm2Z], industrialMat, false);
  addBox(group, colliders, [0.3, 0.4, 2.2], [VENT_RIGHT_X + 0.15, 2.5, nm2Z], industrialMat, false);
  colliders.push({ minX: VENT_RIGHT_X, maxX: VENT_RIGHT_X + 0.3, minY: 0, maxY: 2.7, minZ: nm2Z - 1.1, maxZ: nm2Z + 1.1 });

  // Structural vent ceiling ribs & emergency chase lights
  const emergencyLights: THREE.PointLight[] = [];
  for (let z = ZONE6_START_Z - 4; z >= exitZ + 4; z -= 8) {
    addBox(group, colliders, [3.16, 0.14, 0.22], [cx, 2.62, z], hazardMat, false);
    const light = new THREE.PointLight(Math.abs(Math.round(z)) % 16 === 0 ? 0xff4422 : 0xff9e3d, 1.4, 15, 1.5);
    light.position.set(cx, 2.42, z);
    group.add(light);
    emergencyLights.push(light);
  }

  // 2 interactive blast doors
  const blastDoors = new Map<string, BlastDoorProp>([
    [BLAST_DOOR_1_ID, buildBlastDoor(group, colliders, interactables, BLAST_DOOR_1_ID, door1Z, industrialMat, hazardMat)],
    [BLAST_DOOR_2_ID, buildBlastDoor(group, colliders, interactables, BLAST_DOOR_2_ID, door2Z, industrialMat, hazardMat)],
  ]);

  // 1 jammed crouch-slide gate (clearance y: 0..1.25; standing player blocked)
  addBox(group, colliders, [3.0, 1.45, 0.8], [cx, 1.975, jammedGateZ], industrialMat, true);
  addBox(group, colliders, [3.02, 0.16, 0.84], [cx, 1.32, jammedGateZ], hazardMat, false);
  group.add(createRoomSign('DUCK // LOW GATE', '#e74c3c', [cx, 2.15, jammedGateZ + 0.48], 0));

  // 2 scripted near-miss side vent grates with low crouched Patches lunges
  const nearMisses = new Map<string, NearMissProp>([
    [NEAR_MISS_1_ID, buildNearMissGrate(group, NEAR_MISS_1_ID, nm1Z, 'left', industrialMat)],
    [NEAR_MISS_2_ID, buildNearMissGrate(group, NEAR_MISS_2_ID, nm2Z, 'right', industrialMat)],
  ]);

  // Catwalk exit staging chamber (z: exitZ-6..exitZ, x: 9..15, y: 0..4.5)
  const chamberMidZ = exitZ - 3.0;
  addBox(group, colliders, [6.0, 0.2, 6.0], [cx, -0.1, chamberMidZ], mats.floorMat, false);
  addBox(group, colliders, [6.0, 0.2, 6.0], [cx, 4.6, chamberMidZ], mats.ceilingMat, false);
  addBox(group, colliders, [1.4, 4.5, 0.3], [cx - 2.3, 2.25, exitZ], mats.wallMat);
  addBox(group, colliders, [1.4, 4.5, 0.3], [cx + 2.3, 2.25, exitZ], mats.wallMat);
  addBox(group, colliders, [3.2, 1.8, 0.3], [cx, 3.6, exitZ], mats.wallMat, false);
  addBox(group, colliders, [0.3, 4.5, 6.2], [cx - 3.0, 2.25, chamberMidZ], mats.wallMat);
  addBox(group, colliders, [0.3, 4.5, 6.2], [cx + 3.0, 2.25, chamberMidZ], mats.wallMat);
  addBox(group, colliders, [6.2, 4.5, 0.3], [cx, 2.25, exitZ - 6.0], mats.wallMat);
  group.add(createRoomSign('CATWALK EXIT', '#3fb950', [cx, 3.3, exitZ - 5.7], 0));
  const exitLight = new THREE.PointLight(0x58d68d, 2.2, 16, 1.3);
  exitLight.position.set(cx, 3.8, chamberMidZ);
  group.add(exitLight);

  // Heavy Emergency Containment Bulkhead with reinforced upper viewing bars at vent exit (z = exitZ)
  const exitBulkhead = new THREE.Group();
  exitBulkhead.position.set(cx, 3.95, exitZ);
  const lowerPlate = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.25, 0.2), industrialMat);
  lowerPlate.position.y = -0.7;
  const lowerHazard = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.2, 0.22), hazardMat);
  lowerHazard.position.y = -1.22;
  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.22, 0.22), hazardMat);
  topFrame.position.y = 1.22;
  exitBulkhead.add(lowerPlate, lowerHazard, topFrame);
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.35, 8), industrialMat);
    bar.position.set(i * 0.56, 0.55, 0);
    exitBulkhead.add(bar);
  }
  group.add(exitBulkhead);

  const bulkheadSparks = new THREE.Group();
  bulkheadSparks.position.set(cx, 1.45, exitZ - 0.16);
  const bSparkMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.22), bSparkMat);
    const angle = (i / 6) * Math.PI * 2;
    s.position.set(Math.cos(angle) * 0.55, Math.sin(angle) * 0.45, 0);
    s.rotation.z = angle;
    bulkheadSparks.add(s);
  }
  bulkheadSparks.visible = false;
  group.add(bulkheadSparks);

  const bulkheadLight = new THREE.PointLight(0xff4422, 0, 9, 1.6);
  bulkheadLight.position.set(cx, 1.85, exitZ + 0.7);
  group.add(bulkheadLight);

  const exitBulkheadCollider: AABB = {
    minX: VENT_LEFT_X,
    maxX: VENT_RIGHT_X,
    minY: 2.8,
    maxY: 5.5,
    minZ: exitZ - 0.15,
    maxZ: exitZ + 0.15,
  };
  colliders.push(exitBulkheadCollider);

  // Single articulated Patches rig used for Zone 5 ambush, Zone 6 pursuit, and face-eating jumpscare
  const chasePatchesRig = createPatchesRig();
  chasePatchesRig.root.scale.setScalar(0.72);
  chasePatchesRig.root.rotation.y = Math.PI;
  chasePatchesRig.root.position.set(cx, 0, ZONE6_START_Z + 4);
  chasePatchesRig.root.visible = false;
  chasePatchesRig.powerKeyMesh.visible = false;
  group.add(chasePatchesRig.root);

  const jumpscareLight = new THREE.PointLight(0xff3838, 0, 5, 1.2);
  group.add(jumpscareLight);

  const setBlastDoorVisual = (id: string, state: BlastDoorState, dentAmount: number, impacting: boolean): void => {
    const d = blastDoors.get(id);
    if (!d) return;
    const slammed = state === 'SLAMMED';
    const shake = impacting ? Math.sin(performance.now() * 0.055) * 0.06 : 0;
    d.blade.position.set(cx + shake * 0.5, slammed ? 1.325 : 3.95, d.doorZ - dentAmount * 0.14 + shake);
    d.collider.minY = slammed ? 0 : 2.8;
    d.collider.maxY = slammed ? 2.7 : 5.45;
    d.dentPlate.visible = slammed && dentAmount > 0.05;
    d.dentPlate.scale.set(1 + dentAmount * 0.12, 1 + dentAmount * 0.1, 1 + dentAmount * 1.4);
    d.sparks.visible = impacting;
    d.sparkLight.intensity = impacting ? 2.8 : 0;

    const hex = state === 'SLAMMED' ? 0x3fb950 : state === 'WINDOW_OPEN' ? 0x38d6ff : state === 'MISSED' ? 0xe74c3c : 0xf1c40f;
    d.handleLedMat.color.setHex(hex);
    d.handleLedMat.emissive.setHex(hex);
    d.handleLedMat.emissiveIntensity = state === 'WINDOW_OPEN' ? 1.9 : 0.9;
  };

  const setNearMissVisual = (id: string, active: boolean, progress: number): void => {
    const nm = nearMisses.get(id);
    if (!nm) return;
    const dir = nm.side === 'left' ? 1 : -1;
    const lunge = active ? Math.sin(Math.min(1, progress) * Math.PI) : 0;
    nm.rig.root.visible = active;
    nm.rig.root.position.set(nm.baseX - dir * (1.25 - lunge * 1.45), 0.58, nm.z);
    nm.rig.lowerJaw.rotation.x = 0.4 + lunge * 0.72;
    nm.rig.leftMandible.rotation.y = -0.15 - lunge * 0.4;
    nm.rig.rightMandible.rotation.y = 0.15 + lunge * 0.4;
    nm.rig.rightArm.shoulder.rotation.set(-1.45 - lunge * 0.2, 0, dir * 0.18);
    nm.rig.rightArm.elbow.rotation.x = 0.15;
    nm.rig.leftArm.shoulder.rotation.set(-1.45 - lunge * 0.2, 0, -dir * 0.18);
    nm.rig.leftArm.elbow.rotation.x = 0.15;
    for (const m of nm.rig.eyeMats) m.emissiveIntensity = active ? 2.8 : 0.4;

    const bent = active || progress >= 1 ? 1 : 0;
    nm.bars.forEach((bar, i) => {
      bar.position.x = nm.baseX + dir * (bent ? 0.22 + (i % 2) * 0.08 : -0.04);
      bar.rotation.y = bent ? dir * (i % 2 === 0 ? 0.32 : -0.28) : 0;
    });
    nm.sparks.visible = active && progress < 0.65;
    nm.light.intensity = active ? 3.2 * (1 - progress) : 0;
  };

  const setExitBulkheadSealed = (sealed: boolean, time = 0): void => {
    const slamBeat = sealed ? Math.max(0, Math.sin(time * 2.8)) : 0;
    const isSlamming = sealed && slamBeat > 0.88;
    const shake = isSlamming ? Math.sin(time * 65) * 0.05 : 0;
    exitBulkhead.position.set(cx + shake * 0.5, sealed ? 1.35 : 3.95, exitZ + shake);
    exitBulkheadCollider.minY = sealed ? 0 : 2.8;
    exitBulkheadCollider.maxY = sealed ? 2.7 : 5.5;
    bulkheadSparks.visible = isSlamming;
    bulkheadLight.intensity = sealed ? 1.8 + slamBeat * 2.2 : 0;
  };

  const resetVisuals = (): void => {
    for (const id of blastDoors.keys()) setBlastDoorVisual(id, 'OPEN', 0, false);
    for (const id of nearMisses.keys()) setNearMissVisual(id, false, 0);
    setExitBulkheadSealed(false, 0);
    chasePatchesRig.root.visible = false;
    jumpscareLight.intensity = 0;
  };

  return {
    chasePatchesRig,
    jumpscareLight,
    interactables,
    setBlastDoorVisual,
    setNearMissVisual,
    setExitBulkheadSealed,
    setEmergencyLightsPulse: (time, chaseActive) => {
      emergencyLights.forEach((l, i) => {
        l.intensity = chaseActive ? 1.1 + Math.abs(Math.sin(time * 5.2 + i * 0.9)) * 1.3 : 1.0;
      });
    },
    resetVisuals,
  };
}
