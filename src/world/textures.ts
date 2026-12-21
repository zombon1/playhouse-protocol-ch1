import * as THREE from 'three';

function createCanvas2D(width: number, height: number): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

export function createTileFloorTexture(): THREE.Texture {
  const ctx = createCanvas2D(256, 256);
  if (!ctx) return new THREE.Texture();

  const { canvas } = ctx;
  ctx.fillStyle = '#1d222b';
  ctx.fillRect(0, 0, 256, 256);

  // Checkerboard industrial lobby tiles
  const tileSize = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const isAlt = (x + y) % 2 === 0;
      ctx.fillStyle = isAlt ? '#2a303c' : '#1b1f27';
      ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
      ctx.strokeStyle = '#12151b';
      ctx.lineWidth = 3;
      ctx.strokeRect(x * tileSize, y * tileSize, tileSize, tileSize);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  return texture;
}

export function createWallTexture(): THREE.Texture {
  const ctx = createCanvas2D(256, 256);
  if (!ctx) return new THREE.Texture();

  const { canvas } = ctx;
  ctx.fillStyle = '#2d333f';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical stripes + lower wainscot trim
  ctx.fillStyle = '#262b36';
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 14, 256);
  }

  // Cheerful faded factory stripe
  ctx.fillStyle = '#8a3b3b';
  ctx.fillRect(0, 170, 256, 10);
  ctx.fillStyle = '#c49a35';
  ctx.fillRect(0, 180, 256, 8);

  // Dark dado panel at bottom
  ctx.fillStyle = '#1c2028';
  ctx.fillRect(0, 188, 256, 68);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(4, 1);
  return texture;
}
