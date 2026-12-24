import * as THREE from 'three';
import {
  createElectricalPanelTexture,
  createHazardStripeTexture,
  createIndustrialMetalTexture,
  createPlushFabricTexture,
} from './textures';

/**
 * Multi-part cute/creepy stitched bear-cat plushie used both on the Make-A-Friend
 * machine / exit pedestal and held in-hand in first-person view.
 */
export function createPlushieMesh(interactiveName?: string): THREE.Group {
  const root = new THREE.Group();
  const fabricMat = new THREE.MeshStandardMaterial({
    map: createPlushFabricTexture(),
    roughness: 0.9,
    metalness: 0.02,
  });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xf4d8e2, roughness: 0.92 });
  const buttonMat = new THREE.MeshStandardMaterial({ color: 0x18151a, roughness: 0.35, metalness: 0.2 });
  const bowMat = new THREE.MeshStandardMaterial({ color: 0xd9383a, roughness: 0.55 });
  const stitchMat = new THREE.MeshStandardMaterial({ color: 0x3b1728, roughness: 0.8 });

  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number],
    rot: [number, number, number] = [0, 0, 0]
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    if (interactiveName) m.name = interactiveName;
    m.castShadow = true;
    root.add(m);
    return m;
  };

  // Rounded plush torso & stitched belly patch
  add(new THREE.SphereGeometry(0.145, 14, 12), fabricMat, [0, 0.17, 0]);
  add(new THREE.SphereGeometry(0.095, 12, 10), bellyMat, [0, 0.16, 0.085]);

  // Head & muzzle
  add(new THREE.SphereGeometry(0.135, 14, 12), fabricMat, [0, 0.37, 0.01]);
  add(new THREE.SphereGeometry(0.055, 10, 10), bellyMat, [0, 0.34, 0.115]);
  add(new THREE.SphereGeometry(0.022, 8, 8), buttonMat, [0, 0.355, 0.162]);

  // Rounded cat-bear ears with inner ear pads
  for (const side of [-1, 1] as const) {
    add(new THREE.ConeGeometry(0.052, 0.11, 8), fabricMat, [side * 0.09, 0.49, 0], [0, 0, -side * 0.25]);
    add(new THREE.ConeGeometry(0.028, 0.065, 6), bellyMat, [side * 0.088, 0.485, 0.022], [0, 0, -side * 0.25]);
  }

  // Mismatched button eyes + stitched smile
  add(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 10), buttonMat, [-0.048, 0.39, 0.128], [Math.PI / 2, 0, 0]);
  add(new THREE.CylinderGeometry(0.019, 0.019, 0.014, 10), buttonMat, [0.052, 0.395, 0.128], [Math.PI / 2, 0, 0]);
  add(new THREE.BoxGeometry(0.065, 0.01, 0.012), stitchMat, [0, 0.315, 0.155]);

  // Little red bow tie under chin
  add(new THREE.ConeGeometry(0.032, 0.06, 4), bowMat, [-0.035, 0.27, 0.115], [0, 0, -Math.PI / 2]);
  add(new THREE.ConeGeometry(0.032, 0.06, 4), bowMat, [0.035, 0.27, 0.115], [0, 0, Math.PI / 2]);
  add(new THREE.SphereGeometry(0.018, 8, 8), bowMat, [0, 0.27, 0.12]);

  // Stubby plush arms & sitting legs
  for (const side of [-1, 1] as const) {
    add(new THREE.CapsuleGeometry(0.038, 0.08, 6, 8), fabricMat, [side * 0.15, 0.19, 0.02], [0.2, 0, side * 0.55]);
    add(new THREE.CapsuleGeometry(0.044, 0.08, 6, 8), fabricMat, [side * 0.075, 0.055, 0.07], [Math.PI / 2 - 0.15, 0, side * 0.15]);
  }

  return root;
}

/**
 * Detailed ribbed fuse cartridge with brass caps and glowing filament core.
 */
export function createFuseCartridge(id: string, hexColor: number): THREE.Group {
  const g = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a148, metalness: 0.78, roughness: 0.3 });
  const coreMat = new THREE.MeshStandardMaterial({
    color: hexColor,
    emissive: hexColor,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x20252f, metalness: 0.65, roughness: 0.45 });

  const parts: [THREE.BufferGeometry, THREE.Material, [number, number, number]][] = [
    [new THREE.CylinderGeometry(0.075, 0.075, 0.26, 12), coreMat, [0, 0.19, 0]],
    [new THREE.CylinderGeometry(0.088, 0.088, 0.06, 12), brassMat, [0, 0.03, 0]],
    [new THREE.CylinderGeometry(0.088, 0.088, 0.06, 12), brassMat, [0, 0.35, 0]],
    [new THREE.TorusGeometry(0.082, 0.014, 8, 16), collarMat, [0, 0.13, 0]],
    [new THREE.TorusGeometry(0.082, 0.014, 8, 16), collarMat, [0, 0.25, 0]],
  ];
  for (const [geo, mat, pos] of parts) {
    const m = new THREE.Mesh(geo, mat);
    m.name = id;
    m.position.set(...pos);
    if (geo instanceof THREE.TorusGeometry) m.rotation.x = Math.PI / 2;
    g.add(m);
  }
  return g;
}

/**
 * Flush wall-mounted industrial electrical box (socket or breaker) with conduit pipes.
 */
export function createWallElectricalBox(
  targetId: string,
  label: string,
  accentCss: string,
  statusHex: number,
  facingNormalX: 1 | -1
): { group: THREE.Group; statusMat: THREE.MeshStandardMaterial; hitMesh: THREE.Mesh } {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    map: createIndustrialMetalTexture(),
    metalness: 0.6,
    roughness: 0.42,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: createElectricalPanelTexture(label, accentCss),
    roughness: 0.45,
    metalness: 0.35,
  });
  const statusMat = new THREE.MeshStandardMaterial({
    color: statusHex,
    emissive: statusHex,
    emissiveIntensity: 1.2,
    roughness: 0.25,
  });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, metalness: 0.75, roughness: 0.38 });

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.88, 0.68), [
    facingNormalX === 1 ? faceMat : metalMat,
    facingNormalX === -1 ? faceMat : metalMat,
    metalMat,
    metalMat,
    metalMat,
    metalMat,
  ]);
  housing.name = targetId;
  g.add(housing);

  // Glowing socket/breaker core plate protruding slightly from the face
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.38), statusMat);
  core.name = targetId;
  core.position.set(facingNormalX * 0.14, 0.04, 0);
  g.add(core);

  // Twin conduit pipes anchoring box visually into the ceiling & floor
  for (const dz of [-0.18, 0.18]) {
    const upPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 3.6, 8), pipeMat);
    upPipe.position.set(-facingNormalX * 0.02, 2.2, dz);
    g.add(upPipe);
  }
  const downPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.2, 8), pipeMat);
  downPipe.position.set(-facingNormalX * 0.02, -1.5, 0);
  g.add(downPipe);

  return { group: g, statusMat, hitMesh: housing };
}

/**
 * Articulated GrabPack Hand pickup model (blue left or red right) resting inside
 * an open hazard-trimmed parts display case.
 */
export function createHandPickupCase(
  targetId: string,
  hand: 'blue' | 'red' = 'red'
): THREE.Group {
  const g = new THREE.Group();
  const isRed = hand === 'red';
  const caseMat = new THREE.MeshStandardMaterial({
    map: createHazardStripeTexture(),
    roughness: 0.5,
    metalness: 0.45,
  });
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.55, metalness: 0.5 });
  const handMat = new THREE.MeshStandardMaterial({
    color: isRed ? 0xe53935 : 0x2578e5,
    emissive: isRed ? 0x6b1414 : 0x123a7a,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x2a313d, metalness: 0.7, roughness: 0.35 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.52), caseMat);
  base.name = targetId;
  const inner = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.42), trayMat);
  inner.position.y = 0.05;
  inner.name = targetId;
  g.add(base, inner);

  const handGroup = new THREE.Group();
  handGroup.position.set(0, 0.14, 0);
  handGroup.rotation.x = -Math.PI / 2;
  const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material, p: [number, number, number], rz = 0): void => {
    const m = new THREE.Mesh(geo, mat);
    m.name = targetId;
    m.position.set(...p);
    m.rotation.z = rz;
    handGroup.add(m);
  };
  addPart(new THREE.BoxGeometry(0.2, 0.22, 0.06), handMat, [0, 0, 0]);
  addPart(new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10), cuffMat, [0, -0.14, 0.01]);
  for (let i = 0; i < 4; i++) {
    addPart(new THREE.BoxGeometry(0.036, 0.13, 0.045), handMat, [-0.072 + i * 0.048, 0.16, 0]);
  }
  addPart(
    new THREE.BoxGeometry(0.042, 0.11, 0.045),
    handMat,
    [isRed ? -0.125 : 0.125, 0.02, 0],
    isRed ? 0.55 : -0.55
  );
  g.add(handGroup);

  return g;
}

export function createRedHandPickupCase(targetId: string): THREE.Group {
  return createHandPickupCase(targetId, 'red');
}

/**
 * Flush wall-mounted 4-slot Fuse Box Panel showing which fuses have been inserted.
 */
export function createFuseBoxPanel(
  panelId: string,
  fuseIds: readonly string[],
  fuseHexColors: readonly number[]
): { group: THREE.Group; hitMesh: THREE.Mesh; setSlotsInserted: (insertedIds: ReadonlySet<string>) => void } {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: createElectricalPanelTexture('CRANE FUSES', '#d4a11e'),
    roughness: 0.45,
    metalness: 0.4,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.2), bodyMat);
  body.name = panelId;
  g.add(body);

  const slotMeshes = new Map<string, { mesh: THREE.Group; ledMat: THREE.MeshStandardMaterial }>();
  fuseIds.forEach((id, idx) => {
    const x = -0.3 + idx * 0.2;
    const recess = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.34, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x0e1118, roughness: 0.8 })
    );
    recess.name = panelId;
    recess.position.set(x, -0.04, 0.09);
    g.add(recess);

    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x611c1c,
      emissive: 0x992020,
      emissiveIntensity: 0.7,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), ledMat);
    led.name = panelId;
    led.position.set(x, 0.19, 0.11);
    g.add(led);

    const insertedFuse = createFuseCartridge(panelId, fuseHexColors[idx]);
    insertedFuse.scale.set(0.62, 0.7, 0.62);
    insertedFuse.position.set(x, -0.17, 0.11);
    insertedFuse.visible = false;
    g.add(insertedFuse);
    slotMeshes.set(id, { mesh: insertedFuse, ledMat });
  });

  return {
    group: g,
    hitMesh: body,
    setSlotsInserted: (insertedIds) => {
      for (const [id, entry] of slotMeshes) {
        const active = insertedIds.has(id);
        entry.mesh.visible = active;
        entry.ledMat.color.setHex(active ? 0x3fb950 : 0x611c1c);
        entry.ledMat.emissive.setHex(active ? 0x3fb950 : 0x992020);
        entry.ledMat.emissiveIntensity = active ? 1.4 : 0.7;
      }
    },
  };
}
