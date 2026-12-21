import { InputManager } from './core/input';
import { PlayerController } from './core/player';
import { createGameRenderer } from './core/renderer';
import { buildLobbyRoom } from './world/worldBuilder';

export function startApp(canvas: HTMLCanvasElement): () => void {
  const statusBadge = document.getElementById('status-badge');
  const gameRenderer = createGameRenderer(canvas);
  const lobby = buildLobbyRoom(gameRenderer.scene);
  const player = new PlayerController({ x: 0, y: 1.7, z: 3.5 });

  const input = new InputManager(canvas, (locked) => {
    if (statusBadge) {
      statusBadge.textContent = locked
        ? 'POINTER LOCKED // WASD: MOVE | MOUSE: LOOK | ESC: RELEASE'
        : 'CLICK TO LOCK POINTER // WASD TO MOVE';
    }
  });

  let lastTime = performance.now();
  let animationFrameId = 0;

  const tick = (now: number): void => {
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;

    const snapshot = input.consumeSnapshot();
    player.update(dt, snapshot, lobby.colliders);

    gameRenderer.camera.position.set(
      player.position.x,
      player.position.y,
      player.position.z
    );
    gameRenderer.camera.rotation.y = player.yaw;
    gameRenderer.camera.rotation.x = player.pitch;

    gameRenderer.render();
    animationFrameId = requestAnimationFrame(tick);
  };

  animationFrameId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(animationFrameId);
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
