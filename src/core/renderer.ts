import * as THREE from 'three';

export interface GameRenderer {
  scene: THREE.Scene;
  jumpscareScene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  setFov: (fov: number) => void;
  setMotionBlur: (enabled: boolean) => void;
  setJumpscareOverlay: (active: boolean) => void;
  render: (angularSpeed?: number) => void;
  dispose: () => void;
}

export function createGameRenderer(canvas: HTMLCanvasElement): GameRenderer {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c0e14);
  scene.fog = new THREE.FogExp2(0x0c0e14, 0.045);

  const jumpscareScene = new THREE.Scene();
  const jumpscareAmbient = new THREE.AmbientLight(0xdbe6ff, 0.45);
  jumpscareScene.add(jumpscareAmbient);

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
  let jumpscareOverlayActive = false;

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

  const setJumpscareOverlay = (active: boolean): void => {
    jumpscareOverlayActive = active;
  };

  const render = (angularSpeed = 0): void => {
    if (motionBlurEnabled && angularSpeed > 0.015) {
      const blurPx = Math.min(2.5, angularSpeed * 18);
      canvas.style.filter = `blur(${blurPx.toFixed(2)}px)`;
    } else if (canvas.style.filter) {
      canvas.style.filter = '';
    }
    renderer.autoClear = true;
    renderer.render(scene, camera);
    if (jumpscareOverlayActive) {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(jumpscareScene, camera);
      renderer.autoClear = true;
    }
  };

  const dispose = (): void => {
    window.removeEventListener('resize', onResize);
    canvas.style.filter = '';
    renderer.dispose();
  };

  return {
    scene,
    jumpscareScene,
    camera,
    renderer,
    setFov,
    setMotionBlur,
    setJumpscareOverlay,
    render,
    dispose,
  };
}
