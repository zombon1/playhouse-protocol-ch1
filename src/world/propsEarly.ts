import * as THREE from 'three';
import { KeypadColor, SECURITY_KEYPAD_CODE } from '../mechanics/puzzles';
import {
  createIndustrialMetalTexture,
  createRoomSignTexture,
  createVhsLabelTexture,
  createWoodDeskTexture,
} from './textures';
import { createPlushieMesh } from './propsMid';

const TRAIN_HEX: Record<KeypadColor, number> = {
  green: 0x2ecc71,
  pink: 0xff69b4,
  yellow: 0xf1c40f,
  red: 0xe74c3c,
};

/**
 * Framed wall-mounted overhead room sign (e.g. GIFT SHOP, SECURITY, ROTUNDA).
 */
export function createRoomSign(
  title: string,
  accentHex: string,
  pos: [number, number, number],
  rotY = 0
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(...pos);
  g.rotation.y = rotY;

  const frameMat = new THREE.MeshStandardMaterial({
    map: createIndustrialMetalTexture(),
    roughness: 0.48,
    metalness: 0.65,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: createRoomSignTexture(title, accentHex),
    roughness: 0.4,
    metalness: 0.2,
  });

  const backing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.54, 0.08), [
    frameMat,
    frameMat,
    frameMat,
    frameMat,
    faceMat,
    frameMat,
  ]);
  g.add(backing);
  return g;
}

/**
 * Detailed Reception / Security desk with overhang counter, paneled wood facade,
 * recessed toe-kick, and optional brass plaque + desk accessories.
 */
export function createDetailedDesk(
  width: number,
  height: number,
  depth: number,
  plaqueText?: string
): THREE.Group {
  const g = new THREE.Group();
  const sideMat = new THREE.MeshStandardMaterial({ map: createWoodDeskTexture(), roughness: 0.65 });
  const frontMat = new THREE.MeshStandardMaterial({
    map: createWoodDeskTexture(plaqueText),
    roughness: 0.6,
  });
  const topMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.5, metalness: 0.08 });
  const kickMat = new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 0.8 });

  // Recessed dark toe-kick plinth
  const kick = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.14, depth - 0.14), kickMat);
  kick.position.y = 0.07;
  g.add(kick);

  // Main paneled desk body
  const bodyH = height - 0.24;
  const body = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, bodyH, depth - 0.08), [
    sideMat,
    sideMat,
    sideMat,
    sideMat,
    frontMat,
    sideMat,
  ]);
  body.position.y = 0.14 + bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Overhanging desktop slab
  const counter = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.1, depth + 0.08), topMat);
  counter.position.y = height - 0.05;
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  if (plaqueText === 'RECEPTION') {
    // Brass call bell & guestbook clipboard on the reception counter
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9b14a, metalness: 0.8, roughness: 0.25 });
    const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.025, 12), kickMat);
    bellBase.position.set(0.15, height + 0.012, 0.28);
    const bellDome = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), brassMat);
    bellDome.position.set(0.15, height + 0.024, 0.28);
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d0, roughness: 0.85 });
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.24), paperMat);
    book.position.set(-0.32, height + 0.01, 0.2);
    book.rotation.y = 0.15;
    g.add(bellBase, bellDome, book);
  }

  return g;
}

/**
 * Multi-tier Gift Shop toy display shelf stocked with boxed toys and mini plushies.
 */
export function createGiftShopDisplayShelf(): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b2c4c, roughness: 0.65 });
  const shelfMat = new THREE.MeshStandardMaterial({ map: createWoodDeskTexture(), roughness: 0.7 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xc99c38, roughness: 0.45, metalness: 0.35 });

  // Backboard + 2 end uprights
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 4.2), frameMat);
  back.position.set(-0.42, 1.1, 0);
  g.add(back);
  for (const ez of [-2.05, 0, 2.05]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.2, 0.1), frameMat);
    post.position.set(0, 1.1, ez);
    g.add(post);
  }
  // 4 shelf tiers
  const tierYs = [0.12, 0.78, 1.44, 2.12];
  for (const y of tierYs) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 4.16), shelfMat);
    board.position.set(0, y, 0);
    g.add(board);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 4.18), trimMat);
    edge.position.set(0.43, y, 0);
    g.add(edge);
  }

  // Stock shelves with colorful gift boxes & mini plushies
  const boxColors = [0x2ecc71, 0xff69b4, 0xf1c40f, 0xe74c3c, 0x3498db];
  for (let i = 0; i < 6; i++) {
    const z = -1.55 + i * 0.62;
    const mat = new THREE.MeshStandardMaterial({ color: boxColors[i % boxColors.length], roughness: 0.5 });
    const toyBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.28), mat);
    toyBox.position.set(0.05, 0.34, z);
    toyBox.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.12;
    g.add(toyBox);
  }
  for (const pz of [-1.25, 0.55, 1.4]) {
    const miniPlush = createPlushieMesh();
    miniPlush.scale.setScalar(0.72);
    miniPlush.position.set(0.05, 0.82, pz);
    miniPlush.rotation.y = Math.PI / 2;
    g.add(miniPlush);
  }
  for (let i = 0; i < 5; i++) {
    if (i === 2) continue; // Keep center upright divider clear
    const z = -1.4 + i * 0.7;
    const mat = new THREE.MeshStandardMaterial({ color: boxColors[(i + 2) % boxColors.length], roughness: 0.45 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.34), mat);
    box.position.set(0.04, 1.63, z);
    g.add(box);
  }

  return g;
}

/**
 * Multi-part detailed VHS Cassette with printed label, twin tape reels, and dust flap.
 */
export function createDetailedVhsTape(
  name: string,
  accentHex: number,
  accentCss: string,
  labelTitle: string
): THREE.Group {
  const g = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.55, metalness: 0.15 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });
  const labelMat = new THREE.MeshStandardMaterial({
    map: createVhsLabelTexture(labelTitle, accentCss),
    roughness: 0.4,
  });
  const reelMat = new THREE.MeshStandardMaterial({ color: 0xe6e6e6, roughness: 0.4 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.6 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number]): void => {
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    m.position.set(...pos);
    g.add(m);
  };

  add(new THREE.BoxGeometry(0.3, 0.045, 0.19), shellMat, [0, 0.0225, 0]);
  add(new THREE.BoxGeometry(0.304, 0.036, 0.025), accentMat, [0, 0.024, 0.09]);
  add(new THREE.BoxGeometry(0.16, 0.006, 0.09), labelMat, [0, 0.048, 0.032]);
  for (const rx of [-0.085, 0.085]) {
    add(new THREE.CylinderGeometry(0.032, 0.032, 0.01, 12), reelMat, [rx, 0.046, -0.025]);
    add(new THREE.CylinderGeometry(0.013, 0.013, 0.014, 8), hubMat, [rx, 0.047, -0.025]);
  }
  return g;
}

/**
 * Detailed vintage toy hanging train with locomotive boiler, cab, funnel, wheels,
 * couplers, and 4 colored passenger cars matching SECURITY_KEYPAD_CODE.
 */
export function createDetailedHangingTrain(): THREE.Group {
  const trainGroup = new THREE.Group();
  const trackMat = new THREE.MeshStandardMaterial({ map: createIndustrialMetalTexture(), metalness: 0.7, roughness: 0.35 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x1c222d, metalness: 0.45, roughness: 0.45 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a838, metalness: 0.8, roughness: 0.28 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x8a2c2c, metalness: 0.5, roughness: 0.4 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xfff0b8, emissive: 0xd9b14a, emissiveIntensity: 0.4 });

  // Overhead suspension rail + 2 ceiling hanger rods
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 6.4), trackMat);
  rail.position.set(0, 0.72, 0);
  trainGroup.add(rail);
  for (const hz of [-2.4, 2.4]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.65, 8), trackMat);
    rod.position.set(0, 0.42, hz);
    trainGroup.add(rod);
  }

  const addWheelPair = (parent: THREE.Group, zPos: number, radius = 0.11): void => {
    for (const sx of [-0.28, 0.28]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.05, 12), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, -0.22, zPos);
      parent.add(wheel);
    }
  };

  // Detailed Locomotive at front (-Z)
  const loco = new THREE.Group();
  loco.position.set(0, 0, -2.25);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.96), engineMat);
  chassis.position.set(0, -0.14, 0);
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.62, 14), engineMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.08, -0.14);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.36), engineMat);
  cab.position.set(0, 0.16, 0.28);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.07, 0.44), brassMat);
  cabRoof.position.set(0, 0.42, 0.28);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.28, 10), brassMat);
  funnel.position.set(0, 0.36, -0.34);
  const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), winMat);
  headlight.rotation.x = Math.PI / 2;
  headlight.position.set(0, 0.12, -0.47);
  const cowcatcher = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.24, 4), brassMat);
  cowcatcher.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
  cowcatcher.position.set(0, -0.12, -0.56);
  loco.add(chassis, boiler, cab, cabRoof, funnel, headlight, cowcatcher);
  addWheelPair(loco, -0.26, 0.1);
  addWheelPair(loco, 0.22, 0.13);
  trainGroup.add(loco);

  // 4 detailed colored passenger cars in SECURITY_KEYPAD_CODE order
  SECURITY_KEYPAD_CODE.forEach((color, idx) => {
    const hex = TRAIN_HEX[color];
    const carGroup = new THREE.Group();
    carGroup.position.set(0, 0, -1.12 + idx * 1.06);

    const carMat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.38,
      roughness: 0.38,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.82), engineMat);
    base.position.y = -0.14;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 0.76), carMat);
    body.position.y = 0.08;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.82), brassMat);
    roof.position.y = 0.29;
    const roofCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.72), engineMat);
    roofCap.position.y = 0.35;
    const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.28), trackMat);
    coupler.position.set(0, -0.12, -0.52);

    // Side windows on both faces
    for (const sx of [-0.265, 0.265]) {
      for (const wz of [-0.18, 0.18]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.16, 0.2), winMat);
        win.position.set(sx, 0.11, wz);
        carGroup.add(win);
      }
    }

    carGroup.add(base, body, roof, roofCap, coupler);
    addWheelPair(carGroup, -0.24, 0.1);
    addWheelPair(carGroup, 0.24, 0.1);
    trainGroup.add(carGroup);
  });

  return trainGroup;
}

/**
 * Detailed brass & steel keyhole lock escutcheon for the Power Room door.
 */
export function createKeyholeLockPlate(targetId: string): THREE.Group {
  const g = new THREE.Group();
  const plateMat = new THREE.MeshStandardMaterial({
    map: createIndustrialMetalTexture(),
    metalness: 0.72,
    roughness: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a838,
    emissive: 0x6e4e10,
    emissiveIntensity: 0.4,
    metalness: 0.82,
    roughness: 0.25,
  });
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.9 });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xf1c40f,
    emissive: 0xf1c40f,
    emissiveIntensity: 1.1,
  });

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rotZ = 0
  ): void => {
    const m = new THREE.Mesh(geo, mat);
    m.name = targetId;
    m.position.set(...pos);
    m.rotation.z = rotZ;
    g.add(m);
  };

  // Mounted facing -X (into Rotunda)
  add(new THREE.BoxGeometry(0.08, 0.44, 0.32), plateMat, [0, 0, 0]);
  add(new THREE.CylinderGeometry(0.095, 0.105, 0.06, 16), brassMat, [-0.055, -0.02, 0], Math.PI / 2);
  add(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 10), slotMat, [-0.086, 0.015, 0], Math.PI / 2);
  add(new THREE.BoxGeometry(0.02, 0.075, 0.022), slotMat, [-0.086, -0.032, 0]);
  add(new THREE.SphereGeometry(0.022, 8, 8), ledMat, [-0.048, 0.15, 0]);
  return g;
}
