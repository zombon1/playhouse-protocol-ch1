import * as THREE from 'three';

export interface LimbRig {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  paw: THREE.Group;
}

export interface LegRig {
  hip: THREE.Group;
  knee: THREE.Group;
}

export interface PatchesRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  lowerJaw: THREE.Group;
  leftMandible: THREE.Group;
  rightMandible: THREE.Group;
  leftArm: LimbRig;
  rightArm: LimbRig;
  leftLeg: LegRig;
  rightLeg: LegRig;
  tail: THREE.Group;
  powerKeyMesh: THREE.Group;
  eyeMats: THREE.MeshStandardMaterial[];
}

export function createPatchworkFurTexture(): THREE.Texture {
  if (typeof document === 'undefined') return new THREE.Texture();
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.Texture();

  const patches = ['#7a4528', '#3c4f6b', '#9e7d3b', '#3a373b', '#8d7f6e', '#5d342b'];
  const tile = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = patches[(x * 3 + y * 5) % patches.length];
      ctx.fillRect(x * tile, y * tile, tile, tile);

      // Subtle fur grain strokes
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 18; i++) {
        const fx = x * tile + ((i * 19 + y * 7) % tile);
        const fy = y * tile + ((i * 13 + x * 11) % (tile - 8));
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + 2, fy + 7);
        ctx.stroke();
      }
    }
  }

  // Dark cross-stitch seams along patch borders
  ctx.strokeStyle = '#151215';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    const pos = i * tile;
    for (let s = 4; s < 252; s += 12) {
      ctx.beginPath();
      ctx.moveTo(pos - 4, s - 3);
      ctx.lineTo(pos + 4, s + 3);
      ctx.moveTo(pos + 4, s - 3);
      ctx.lineTo(pos - 4, s + 3);
      ctx.moveTo(s - 3, pos - 4);
      ctx.lineTo(s + 3, pos + 4);
      ctx.moveTo(s - 3, pos + 4);
      ctx.lineTo(s + 3, pos - 4);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

function makePart(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0]
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildTeethRow(
  parent: THREE.Group,
  toothMat: THREE.Material,
  y: number,
  pointDown: boolean,
  xOffset = 0,
  halfSide = false
): void {
  const dir = pointDown ? Math.PI : 0;
  const xs = halfSide ? [xOffset] : [-0.14, -0.07, 0.07, 0.14];
  for (const x of xs) {
    for (const z of [0.22, 0.34, 0.45]) {
      parent.add(makePart(new THREE.ConeGeometry(0.022, 0.08, 5), toothMat, [x, y, z], [dir, 0, 0]));
    }
  }
}

function buildArm(furMat: THREE.Material, stitchMat: THREE.Material, side: -1 | 1): LimbRig {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.62, 1.05, 0.05);
  shoulder.add(makePart(new THREE.BoxGeometry(0.26, 0.85, 0.26), furMat, [0, -0.38, 0]));
  shoulder.add(makePart(new THREE.BoxGeometry(0.28, 0.08, 0.28), stitchMat, [0, -0.4, 0]));

  const elbow = new THREE.Group();
  elbow.position.set(0, -0.82, 0);
  elbow.add(makePart(new THREE.BoxGeometry(0.22, 0.9, 0.22), furMat, [0, -0.42, 0]));
  shoulder.add(elbow);

  const paw = new THREE.Group();
  paw.position.set(0, -0.9, 0);
  paw.add(makePart(new THREE.BoxGeometry(0.28, 0.24, 0.32), furMat, [0, -0.08, 0.05]));
  for (let i = -1; i <= 1; i++) {
    paw.add(makePart(new THREE.ConeGeometry(0.032, 0.16, 5), stitchMat, [i * 0.08, -0.18, 0.18], [0.5, 0, 0]));
  }
  elbow.add(paw);

  return { shoulder, elbow, paw };
}

function buildLeg(furMat: THREE.Material, stitchMat: THREE.Material, side: -1 | 1): LegRig {
  const hip = new THREE.Group();
  hip.position.set(side * 0.34, 0, 0);
  hip.add(makePart(new THREE.BoxGeometry(0.32, 0.84, 0.34), furMat, [0, -0.4, 0]));

  const knee = new THREE.Group();
  knee.position.set(0, -0.84, 0);
  knee.add(makePart(new THREE.BoxGeometry(0.25, 0.72, 0.25), furMat, [0, -0.36, 0]));
  knee.add(makePart(new THREE.BoxGeometry(0.33, 0.18, 0.46), stitchMat, [0, -0.81, 0.09]));
  hip.add(knee);

  return { hip, knee };
}

function buildPowerKey(): THREE.Group {
  const keyGroup = new THREE.Group();
  keyGroup.name = 'rotunda-power-key';
  keyGroup.position.set(0, -0.22, 0.14);

  const cordMat = new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.9 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf4c430,
    emissive: 0xd99b18,
    emissiveIntensity: 0.75,
    metalness: 0.75,
    roughness: 0.25,
  });

  const parts: THREE.Mesh[] = [
    makePart(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6), cordMat, [0, -0.17, 0]),
    makePart(new THREE.TorusGeometry(0.09, 0.024, 8, 16), brassMat, [0, -0.4, 0]),
    makePart(new THREE.BoxGeometry(0.045, 0.28, 0.03), brassMat, [0, -0.58, 0]),
    makePart(new THREE.BoxGeometry(0.11, 0.04, 0.03), brassMat, [0.055, -0.66, 0]),
    makePart(new THREE.BoxGeometry(0.09, 0.04, 0.03), brassMat, [0.045, -0.59, 0]),
  ];
  for (const part of parts) {
    part.name = 'rotunda-power-key';
    keyGroup.add(part);
  }
  return keyGroup;
}

export function createPatchesRig(): PatchesRig {
  const root = new THREE.Group();
  root.name = 'patches-monster';

  const furMat = new THREE.MeshStandardMaterial({
    map: createPatchworkFurTexture(),
    roughness: 0.88,
    metalness: 0.05,
  });
  const stitchMat = new THREE.MeshStandardMaterial({ color: 0x1b171b, roughness: 0.7 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xebe3cc, roughness: 0.35 });
  const eyeMats = [
    new THREE.MeshStandardMaterial({ color: 0x141414, emissive: 0x6b1010, emissiveIntensity: 0.45, roughness: 0.2 }),
    new THREE.MeshStandardMaterial({ color: 0x141414, emissive: 0x7d4c0f, emissiveIntensity: 0.45, roughness: 0.2 }),
  ];

  const hips = new THREE.Group();
  hips.position.set(0, 1.75, 0);
  hips.add(makePart(new THREE.BoxGeometry(0.88, 0.42, 0.56), furMat, [0, 0.1, 0]));
  root.add(hips);

  const leftLeg = buildLeg(furMat, stitchMat, -1);
  const rightLeg = buildLeg(furMat, stitchMat, 1);
  hips.add(leftLeg.hip, rightLeg.hip);

  const tail = new THREE.Group();
  tail.position.set(0, 0.12, -0.32);
  tail.add(makePart(new THREE.CylinderGeometry(0.07, 0.11, 0.78, 7), furMat, [0, 0.16, -0.28], [-0.95, 0, 0]));
  hips.add(tail);

  const torso = new THREE.Group();
  torso.position.set(0, 0.26, 0);
  torso.add(makePart(new THREE.BoxGeometry(0.76, 0.52, 0.48), furMat, [0, 0.26, 0]));
  torso.add(makePart(new THREE.BoxGeometry(1.08, 0.78, 0.64), furMat, [0, 0.86, 0.04]));
  torso.add(makePart(new THREE.BoxGeometry(0.08, 1.12, 0.68), stitchMat, [0, 0.65, 0.04]));
  hips.add(torso);

  const leftArm = buildArm(furMat, stitchMat, -1);
  const rightArm = buildArm(furMat, stitchMat, 1);
  torso.add(leftArm.shoulder, rightArm.shoulder);

  const powerKeyMesh = buildPowerKey();
  rightArm.paw.add(powerKeyMesh);

  const neck = new THREE.Group();
  neck.position.set(0, 1.28, 0.06);
  neck.add(makePart(new THREE.CylinderGeometry(0.22, 0.28, 0.34, 8), furMat, [0, 0.14, 0]));
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.32, 0.06);
  head.add(makePart(new THREE.BoxGeometry(0.62, 0.52, 0.58), furMat, [0, 0.18, 0.05]));
  head.add(makePart(new THREE.BoxGeometry(0.42, 0.26, 0.52), furMat, [0, 0.11, 0.42]));
  head.add(makePart(new THREE.BoxGeometry(0.18, 0.12, 0.12), stitchMat, [0, 0.18, 0.69]));
  head.add(makePart(new THREE.ConeGeometry(0.14, 0.44, 5), furMat, [-0.26, 0.56, 0.0], [0.1, 0, 0.24]));
  head.add(makePart(new THREE.ConeGeometry(0.14, 0.44, 5), furMat, [0.26, 0.54, 0.0], [0.15, 0, -0.32]));
  head.add(makePart(new THREE.SphereGeometry(0.085, 10, 10), eyeMats[0], [-0.17, 0.27, 0.34]));
  head.add(makePart(new THREE.SphereGeometry(0.072, 10, 10), eyeMats[1], [0.17, 0.26, 0.34]));
  // Dark crimson inner maw & gums so unhinged jumpscare jaws look genuinely predatory
  const mawMat = new THREE.MeshStandardMaterial({
    color: 0x240407,
    emissive: 0x3b0509,
    emissiveIntensity: 0.65,
    roughness: 0.6,
  });
  head.add(makePart(new THREE.BoxGeometry(0.36, 0.22, 0.36), mawMat, [0, -0.02, 0.28]));
  buildTeethRow(head, toothMat, -0.04, true);
  neck.add(head);

  // Hinged split lupine lower jaw (left & right mandibles)
  const lowerJaw = new THREE.Group();
  lowerJaw.position.set(0, -0.02, 0.16);
  const leftMandible = new THREE.Group();
  leftMandible.add(makePart(new THREE.BoxGeometry(0.18, 0.14, 0.48), furMat, [-0.1, -0.06, 0.24]));
  buildTeethRow(leftMandible, toothMat, 0.04, false, -0.1, true);
  const rightMandible = new THREE.Group();
  rightMandible.add(makePart(new THREE.BoxGeometry(0.18, 0.14, 0.48), furMat, [0.1, -0.06, 0.24]));
  buildTeethRow(rightMandible, toothMat, 0.04, false, 0.1, true);
  lowerJaw.add(leftMandible, rightMandible);
  head.add(lowerJaw);

  return {
    root,
    hips,
    torso,
    neck,
    head,
    lowerJaw,
    leftMandible,
    rightMandible,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tail,
    powerKeyMesh,
    eyeMats,
  };
}

function createFeralPupFurTexture(): THREE.Texture {
  if (typeof document === 'undefined') return new THREE.Texture();
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.Texture();

  // Distinct creepy dark-indigo / pale-bone / bruised-violet patchwork for feral pups
  const patches = ['#2b2238', '#9ea69c', '#3b2436', '#1e2830', '#706878', '#26382f'];
  const tile = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = patches[(x * 5 + y * 3) % patches.length];
      ctx.fillRect(x * tile, y * tile, tile, tile);
    }
  }
  ctx.strokeStyle = '#0c090f';
  ctx.lineWidth = 2.5;
  for (let i = 1; i < 4; i++) {
    const pos = i * tile;
    for (let s = 4; s < 252; s += 11) {
      ctx.beginPath();
      ctx.moveTo(pos - 4, s - 3);
      ctx.lineTo(pos + 4, s + 3);
      ctx.moveTo(pos + 4, s - 3);
      ctx.lineTo(pos - 4, s + 3);
      ctx.moveTo(s - 3, pos - 4);
      ctx.lineTo(s + 3, pos + 4);
      ctx.moveTo(s - 3, pos + 4);
      ctx.lineTo(s + 3, pos - 4);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

export function createFeralPupRig(): PatchesRig {
  const rig = createPatchesRig();
  rig.root.name = 'patches-feral-pup';
  const pupFurMat = new THREE.MeshStandardMaterial({
    map: createFeralPupFurTexture(),
    roughness: 0.85,
    metalness: 0.08,
  });

  // Swap fur material on body/limbs/head while keeping stitches, teeth, maw & eyes distinct
  rig.root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
      if (obj.material.map) {
        obj.material = pupFurMat;
      }
    }
  });

  // Distinct glowing acid-green & pale-white feral pup eyes + slightly larger snapping head
  rig.eyeMats[0].emissive.setHex(0x44ff33);
  rig.eyeMats[0].emissiveIntensity = 1.6;
  rig.eyeMats[1].emissive.setHex(0xd8ffe0);
  rig.eyeMats[1].emissiveIntensity = 1.6;
  rig.head.scale.setScalar(1.22);
  rig.powerKeyMesh.visible = false;
  return rig;
}
