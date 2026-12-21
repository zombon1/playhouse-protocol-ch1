import * as THREE from 'three';

export interface GameRenderer {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  setFov: (fov: number) => void;
  setMotionBlur: (enabled: boolean) => void;
  render: (angularSpeed?: number) => void;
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

  let motionBlurEnabled = true;

  const setFov = (fov: number): void => {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  };

  const setMotionBlur = (enabled: boolean): void => {
    motionBlurEnabled = enabled;
    canvas.dataset.motionBlur = enabled ? 'on' : 'off';
    if (!enabled) {
      canvas.style.filter = '';
    }
  };

  const render = (angularSpeed = 0): void => {
    if (motionBlurEnabled && angularSpeed > 0.015) {
      const blurPx = Math.min(2.5, angularSpeed * 18);
      canvas.style.filter = `blur(${blurPx.toFixed(2)}px)`;
    } else if (canvas.style.filter) {
      canvas.style.filter = '';
    }
    renderer.render(scene, camera);
  };

  const dispose = (): void => {
    window.removeEventListener('resize', onResize);
    canvas.style.filter = '';
    renderer.dispose();
  };

  return { scene, camera, renderer, setFov, setMotionBlur, render, dispose };
}
