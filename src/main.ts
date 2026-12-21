import * as THREE from 'three';
import { AudioEngine } from './core/audio';
import { InputManager } from './core/input';
import { PlayerController } from './core/player';
import { createGameRenderer } from './core/renderer';
import {
  GrabPack,
  GrabPackRig,
  raycastGrabTarget,
  ScannerController,
} from './mechanics/grabpack';
import { SettingsStore } from './state/settings';
import { HudController } from './ui/hud';
import { MenuController } from './ui/menus';
import { buildLobbyRoom } from './world/worldBuilder';

const LEFT_ANCHOR_OFFSET = new THREE.Vector3(-0.34, -0.26, -0.55);

export function startApp(canvas: HTMLCanvasElement): () => void {
  const statusBadge = document.getElementById('status-badge');
  const settingsStore = new SettingsStore();
  let currentSettings = settingsStore.get();

  const gameRenderer = createGameRenderer(canvas);
  gameRenderer.setFov(currentSettings.fov);
  gameRenderer.setMotionBlur(currentSettings.motionBlur);

  const audio = new AudioEngine();
  audio.setMasterVolume(currentSettings.masterVolume);

  const unsubscribeSettings = settingsStore.subscribe((next) => {
    currentSettings = next;
    gameRenderer.setFov(next.fov);
    gameRenderer.setMotionBlur(next.motionBlur);
    audio.setMasterVolume(next.masterVolume);
  });

  const lobby = buildLobbyRoom(gameRenderer.scene, (event) => {
    if (event === 'opening') audio.playShutterOpen(lobby.shutterDoor.openDuration);
    if (event === 'opened') audio.playShutterLock();
  });
  const player = new PlayerController({ x: 0, y: 1.7, z: 3.5 });
  const hud = new HudController();
  const raycaster = new THREE.Raycaster();
  const grabPackRig = new GrabPackRig(gameRenderer.scene);

  const grabPack = new GrabPack({}, (event) => {
    switch (event) {
      case 'launch':
        audio.playGrabPackLaunch();
        break;
      case 'attach':
        audio.playGrabPackAttach();
        break;
      case 'retract':
        audio.playGrabPackRetract();
        break;
      case 'dock':
        audio.playGrabPackDock();
        break;
    }
  });

  const scanner = new ScannerController(
    { targetId: lobby.scanner.targetId, requiredHand: 'blue', durationSeconds: 5 },
    (event) => {
      if (event === 'complete') {
        audio.playScanComplete();
        lobby.shutterDoor.open();
      }
      if (event === 'reset') audio.playScanCancel();
    }
  );

  const anchorWorld = new THREE.Vector3();
  const aimDir = new THREE.Vector3();

  const computeAnchorWorld = (): { x: number; y: number; z: number } => {
    gameRenderer.camera.updateMatrixWorld();
    anchorWorld.copy(LEFT_ANCHOR_OFFSET).applyMatrix4(gameRenderer.camera.matrixWorld);
    return { x: anchorWorld.x, y: anchorWorld.y, z: anchorWorld.z };
  };

  const requestLock = (): void => {
    if (canvas.requestPointerLock) {
      canvas.requestPointerLock();
    }
  };

  const menu = new MenuController(settingsStore, {
    onPlay: () => {
      menu.setScreen('playing');
      requestLock();
    },
    onResume: () => {
      menu.setScreen('playing');
      requestLock();
    },
  });

  const input = new InputManager(canvas, (locked) => {
    if (locked) {
      menu.setScreen('playing');
    } else if (menu.getScreen() === 'playing') {
      menu.setScreen('paused');
      grabPack.retract();
    }

    if (statusBadge) {
      statusBadge.textContent = locked
        ? 'POINTER LOCKED // WASD: MOVE | LMB: BLUE HAND | ESC: PAUSE'
        : 'PAUSED // CLICK RESUME OR PRESS PLAY';
    }
  });

  const onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    if (!menu.isPlaying() || document.pointerLockElement !== canvas) return;

    const anchor = computeAnchorWorld();
    gameRenderer.camera.getWorldDirection(aimDir);
    const hit = raycastGrabTarget(
      raycaster,
      gameRenderer.camera,
      lobby.group.children,
      grabPack.maxReach
    );
    grabPack.fire(anchor, { x: aimDir.x, y: aimDir.y, z: aimDir.z }, hit);
  };

  const onMouseUp = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    grabPack.retract();
  };

  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  let lastTime = performance.now();
  let animationFrameId = 0;

  const tick = (now: number): void => {
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    const snapshot = input.consumeSnapshot();
    const prevYaw = player.yaw;
    const prevPitch = player.pitch;

    if (menu.isPlaying()) {
      lobby.shutterDoor.update(dt);
      player.update(
        dt,
        snapshot,
        lobby.colliders,
        currentSettings.mouseSensitivity,
        currentSettings.cameraShake
      );
      if (player.updateZone(lobby.zoneTriggers) && statusBadge) {
        const label = player.currentZone === 'zone2_rotunda' ? 'ZONE 2: ROTUNDA' : 'ZONE 1: LOBBY';
        statusBadge.textContent = `${label} // WASD: MOVE | LMB: BLUE HAND | ESC: PAUSE`;
      }
    }

    const angularSpeed = menu.isPlaying()
      ? Math.hypot(player.yaw - prevYaw, player.pitch - prevPitch)
      : 0;

    gameRenderer.camera.position.set(
      player.position.x + player.cameraOffset.x,
      player.position.y + player.cameraOffset.y,
      player.position.z + player.cameraOffset.z
    );
    gameRenderer.camera.rotation.y = player.yaw;
    gameRenderer.camera.rotation.x = player.pitch;

    const anchor = computeAnchorWorld();
    if (menu.isPlaying()) {
      grabPack.update(dt, anchor);
      scanner.update(dt, grabPack, 'blue');
    } else {
      audio.updateScanTone(false, 0);
    }
    grabPackRig.sync(grabPack, anchor, gameRenderer.camera);
    lobby.scanner.setVisualState(scanner.state, scanner.progress);
    audio.updateScanTone(menu.isPlaying() && scanner.state === 'SCANNING', scanner.progress);

    const inRange =
      menu.isPlaying() &&
      grabPack.state === 'IDLE' &&
      raycastGrabTarget(
        raycaster,
        gameRenderer.camera,
        lobby.group.children,
        grabPack.maxReach
      ) !== null;
    hud.update(grabPack.state, grabPack.cableLength, grabPack.maxReach, inRange);
    hud.updateScanProgress(
      scanner.state,
      scanner.progress,
      grabPack.state === 'ATTACHED' && grabPack.attachedTargetId === scanner.targetId
    );

    gameRenderer.render(angularSpeed);
    animationFrameId = requestAnimationFrame(tick);
  };

  animationFrameId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(animationFrameId);
    window.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    unsubscribeSettings();
    grabPackRig.dispose();
    hud.dispose();
    audio.dispose();
    menu.dispose();
    input.dispose();
    gameRenderer.dispose();
  };
}

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  startApp(canvas);
}

if (typeof window !== 'undefined') {
  bootstrap();
}
