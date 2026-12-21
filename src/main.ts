import { InputManager } from './core/input';
import { PlayerController } from './core/player';
import { createGameRenderer } from './core/renderer';
import { SettingsStore } from './state/settings';
import { MenuController } from './ui/menus';
import { buildLobbyRoom } from './world/worldBuilder';

export function startApp(canvas: HTMLCanvasElement): () => void {
  const statusBadge = document.getElementById('status-badge');
  const settingsStore = new SettingsStore();
  let currentSettings = settingsStore.get();

  const gameRenderer = createGameRenderer(canvas);
  gameRenderer.setFov(currentSettings.fov);
  gameRenderer.setMotionBlur(currentSettings.motionBlur);

  const unsubscribeSettings = settingsStore.subscribe((next) => {
    currentSettings = next;
    gameRenderer.setFov(next.fov);
    gameRenderer.setMotionBlur(next.motionBlur);
  });

  const lobby = buildLobbyRoom(gameRenderer.scene);
  const player = new PlayerController({ x: 0, y: 1.7, z: 3.5 });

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
    }

    if (statusBadge) {
      statusBadge.textContent = locked
        ? 'POINTER LOCKED // WASD: MOVE | MOUSE: LOOK | ESC: PAUSE'
        : 'PAUSED // CLICK RESUME OR PRESS PLAY';
    }
  });

  let lastTime = performance.now();
  let animationFrameId = 0;

  const tick = (now: number): void => {
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    const snapshot = input.consumeSnapshot();
    const prevYaw = player.yaw;
    const prevPitch = player.pitch;

    if (menu.isPlaying()) {
      player.update(
        dt,
        snapshot,
        lobby.colliders,
        currentSettings.mouseSensitivity,
        currentSettings.cameraShake
      );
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

    gameRenderer.render(angularSpeed);
    animationFrameId = requestAnimationFrame(tick);
  };

  animationFrameId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(animationFrameId);
    unsubscribeSettings();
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
