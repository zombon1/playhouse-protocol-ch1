import * as THREE from 'three';

export interface GameRenderer {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  render: () => void;
  dispose: () => void;
}

export function createGameRenderer(canvas: HTMLCanvasElement): GameRenderer {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0e14);
  scene.fog = new THREE.FogExp2(0x0c0e14, 0.045);

  const camera = new THREE.PerspectiveCamera(
    80,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.rotation.order = 'YXZ';

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const ambientLight = new THREE.AmbientLight(0xdbe6ff, 0.45);
  scene.add(ambientLight);

  const ceilingLight = new THREE.PointLight(0xfff1d0, 18, 18, 1.5);
  ceilingLight.position.set(0, 3.6, 0);
  ceilingLight.castShadow = true;
  scene.add(ceilingLight);

  const accentLight = new THREE.PointLight(0x58a6ff, 8, 12, 1.6);
  accentLight.position.set(0, 2.8, -4.5);
  scene.add(accentLight);

  const onResize = (): void => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };

  window.addEventListener('resize', onResize);

  const render = (): void => {
    renderer.render(scene, camera);
  };

  const dispose = (): void => {
    window.removeEventListener('resize', onResize);
    renderer.dispose();
  };

  return { scene, camera, renderer, render, dispose };
}
