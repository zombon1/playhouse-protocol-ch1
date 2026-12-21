import * as THREE from 'three';
import { AABB } from '../types/game';
import { createTileFloorTexture, createWallTexture } from './textures';

export interface WorldRoom {
  group: THREE.Group;
  colliders: AABB[];
}

function addBoxColliderAndMesh(
  group: THREE.Group,
  colliders: AABB[],
  size: [number, number, number],
  pos: [number, number, number],
  material: THREE.Material,
  collide = true
): THREE.Mesh {
  const [w, h, d] = size;
  const [x, y, z] = pos;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  if (collide) {
    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  }

  return mesh;
}

export function buildLobbyRoom(scene: THREE.Scene): WorldRoom {
  const group = new THREE.Group();
  const colliders: AABB[] = [];

  const floorMat = new THREE.MeshStandardMaterial({
    map: createTileFloorTexture(),
    roughness: 0.7,
    metalness: 0.1,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: createWallTexture(),
    roughness: 0.85,
    metalness: 0.05,
  });

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    roughness: 0.9,
  });

  const deskMat = new THREE.MeshStandardMaterial({
    color: 0x4e3629,
    roughness: 0.6,
    metalness: 0.1,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x3a4354,
    roughness: 0.4,
    metalness: 0.6,
  });

  // Floor (12m x 12m) & Ceiling at y = 4m
  addBoxColliderAndMesh(group, colliders, [12, 0.2, 12], [0, -0.1, 0], floorMat, false);
  addBoxColliderAndMesh(group, colliders, [12, 0.2, 12], [0, 4.1, 0], ceilingMat, false);

  // 4 Perimeter Walls (North z=-6, South z=6, West x=-6, East x=6)
  addBoxColliderAndMesh(group, colliders, [12.4, 4, 0.4], [0, 2, -6], wallMat, true);
  addBoxColliderAndMesh(group, colliders, [12.4, 4, 0.4], [0, 2, 6], wallMat, true);
  addBoxColliderAndMesh(group, colliders, [0.4, 4, 12.4], [-6, 2, 0], wallMat, true);
  addBoxColliderAndMesh(group, colliders, [0.4, 4, 12.4], [6, 2, 0], wallMat, true);

  // Reception Desk in center-north of the lobby
  addBoxColliderAndMesh(group, colliders, [3.6, 1.1, 1.2], [0, 0.55, -2.2], deskMat, true);

  // Locked Security Door frame on North Wall
  addBoxColliderAndMesh(group, colliders, [2.2, 2.8, 0.15], [0, 1.4, -5.75], metalMat, false);

  scene.add(group);
  return { group, colliders };
}
