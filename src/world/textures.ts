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

export function createCrateWoodTexture(): THREE.Texture {
  const ctx = createCanvas2D(256, 256);
  if (!ctx) return new THREE.Texture();

  const { canvas } = ctx;
  const plankColors = ['#6b4c30', '#5e4128', '#735335', '#583d25', '#68492e'];
  const plankH = 256 / plankColors.length;

  plankColors.forEach((color, idx) => {
    const y = idx * plankH;
    ctx.fillStyle = color;
    ctx.fillRect(0, y, 256, plankH);

    // Wood grain lines
    ctx.strokeStyle = 'rgba(26, 15, 7, 0.25)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g < 6; g++) {
      const gy = y + 6 + g * 8;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + ((idx + g) % 2 ? 3 : -3), 170, gy - 2, 256, gy);
      ctx.stroke();
    }

    // Dark gap between planks
    ctx.fillStyle = '#24170d';
    ctx.fillRect(0, y, 256, 3);

    // Rusty nail heads near plank ends
    ctx.fillStyle = '#2b2420';
    for (const nx of [18, 238]) {
      ctx.beginPath();
      ctx.arc(nx, y + plankH * 0.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Faded hazard stencil band across the center plank
  ctx.fillStyle = 'rgba(209, 154, 42, 0.72)';
  ctx.fillRect(28, 108, 200, 38);
  ctx.fillStyle = 'rgba(25, 20, 16, 0.85)';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PLAYTIME PARTS', 128, 134);

  // Grime vignette around edges
  ctx.strokeStyle = 'rgba(18, 12, 8, 0.45)';
  ctx.lineWidth = 14;
  ctx.strokeRect(0, 0, 256, 256);

  return new THREE.CanvasTexture(canvas);
}

export function createIndustrialMetalTexture(): THREE.Texture {
  const ctx = createCanvas2D(256, 256);
  if (!ctx) return new THREE.Texture();

  ctx.fillStyle = '#333b48';
  ctx.fillRect(0, 0, 256, 256);

  // Brushed horizontal metal grain
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 256, 2);
  }

  // Panel seams
  ctx.strokeStyle = '#1b2028';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  // Corner rivets
  ctx.fillStyle = '#505b6d';
  for (const rx of [16, 240]) {
    for (const ry of [16, 114, 142, 240]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(ctx.canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createHazardStripeTexture(): THREE.Texture {
  const ctx = createCanvas2D(256, 64);
  if (!ctx) return new THREE.Texture();

  ctx.fillStyle = '#d4a11e';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#181b20';
  for (let x = -64; x < 320; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 18, 0);
    ctx.lineTo(x + 50, 64);
    ctx.lineTo(x + 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 0, 256, 8);
  ctx.fillRect(0, 56, 256, 8);

  const tex = new THREE.CanvasTexture(ctx.canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

export function createElectricalPanelTexture(label: string, accent: string): THREE.Texture {
  const ctx = createCanvas2D(256, 256);
  if (!ctx) return new THREE.Texture();

  ctx.fillStyle = '#262d38';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#12161d';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);

  // Top header band
  ctx.fillStyle = accent;
  ctx.fillRect(16, 18, 224, 34);
  ctx.fillStyle = '#0f131a';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 42);

  // Cooling louver vents
  ctx.fillStyle = '#141820';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(28, 176 + i * 11, 200, 5);
  }

  // Bolts
  ctx.fillStyle = '#626f82';
  for (const bx of [22, 234]) {
    for (const by of [234, 68]) {
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return new THREE.CanvasTexture(ctx.canvas);
}

export function createPlushFabricTexture(): THREE.Texture {
  const ctx = createCanvas2D(128, 128);
  if (!ctx) return new THREE.Texture();

  ctx.fillStyle = '#d16b92';
  ctx.fillRect(0, 0, 128, 128);

  // Soft woven plush fibers
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = (x + y) % 8 === 0 ? 'rgba(255,220,235,0.14)' : 'rgba(90,25,52,0.12)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Subtle cross-stitch seam down the middle
  ctx.strokeStyle = '#5a233b';
  ctx.lineWidth = 2;
  for (let y = 6; y < 124; y += 14) {
    ctx.beginPath();
    ctx.moveTo(60, y);
    ctx.lineTo(68, y + 6);
    ctx.moveTo(68, y);
    ctx.lineTo(60, y + 6);
    ctx.stroke();
  }
  return new THREE.CanvasTexture(ctx.canvas);
}

export function createMachinePanelTexture(): THREE.Texture {
  const ctx = createCanvas2D(256, 256);
  if (!ctx) return new THREE.Texture();

  ctx.fillStyle = '#253d5c';
  ctx.fillRect(0, 0, 256, 256);

  // Playful faded toy-factory yellow/red trim stripe
  ctx.fillStyle = '#c9403c';
  ctx.fillRect(0, 28, 256, 14);
  ctx.fillStyle = '#d9ab32';
  ctx.fillRect(0, 42, 256, 10);

  // Riveted plate grid & grime
  ctx.strokeStyle = 'rgba(10,16,26,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 64, 240, 180);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(16, 72, 224, 34);
  ctx.fillStyle = '#e6eef8';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MAKE-A-FRIEND', 128, 95);

  return new THREE.CanvasTexture(ctx.canvas);
}

export function createWoodDeskTexture(plaqueText?: string): THREE.Texture {
  const ctx = createCanvas2D(256, 256);
  if (!ctx) return new THREE.Texture();

  ctx.fillStyle = '#4e3322';
  ctx.fillRect(0, 0, 256, 256);

  // Fine wood grain striations
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,215,175,0.05)' : 'rgba(18,10,5,0.14)';
    ctx.fillRect(0, y, 256, 2);
  }

  // Recessed wooden cabinet panels
  ctx.strokeStyle = '#2b1a10';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 24, 228, 208);
  ctx.strokeStyle = '#6b4730';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 30, 216, 196);

  if (plaqueText) {
    ctx.fillStyle = '#b99342';
    ctx.fillRect(36, 98, 184, 54);
    ctx.strokeStyle = '#2b1e0c';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 98, 184, 54);
    ctx.fillStyle = '#18120a';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(plaqueText, 128, 134);
  }

  return new THREE.CanvasTexture(ctx.canvas);
}

export function createRoomSignTexture(title: string, accentHex: string): THREE.Texture {
  const ctx = createCanvas2D(512, 128);
  if (!ctx) return new THREE.Texture();

  ctx.fillStyle = '#1b212c';
  ctx.fillRect(0, 0, 512, 128);

  // Colored factory border & accent stripe
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = accentHex;
  ctx.fillRect(16, 16, 480, 14);

  // Mounting bolts
  ctx.fillStyle = '#7c889c';
  for (const bx of [28, 484]) {
    for (const by of [44, 104]) {
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#eef3fa';
  ctx.font = 'bold 48px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 86);

  return new THREE.CanvasTexture(ctx.canvas);
}

export function createVhsLabelTexture(title: string, accentHex: string): THREE.Texture {
  const ctx = createCanvas2D(256, 128);
  if (!ctx) return new THREE.Texture();

  ctx.fillStyle = '#e7e1d2';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 36);
  ctx.fillStyle = '#16181f';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 27);
  ctx.font = 'bold 18px monospace';
  ctx.fillText('PLAYTIME CO. VHS', 128, 82);
  ctx.strokeStyle = '#9e9788';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 102);
  ctx.lineTo(236, 102);
  ctx.stroke();

  return new THREE.CanvasTexture(ctx.canvas);
}

export function createVictorianWallpaperTexture(): THREE.Texture {
  const ctx = createCanvas2D(256, 256);
  if (!ctx) return new THREE.Texture();

  // Warm dusty rose / cream Victorian wallpaper base
  ctx.fillStyle = '#3c262d';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical damask stripes
  ctx.fillStyle = '#472d36';
  for (let x = 0; x < 256; x += 32) {
    ctx.fillRect(x, 0, 14, 184);
  }

  // Stylized floral medallions in alternating rows
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const fx = col * 64 + (row % 2 === 0 ? 32 : 0);
      const fy = 28 + row * 56;
      ctx.fillStyle = '#7d4d59';
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 8, fy + Math.sin(a) * 8, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#c8a66a';
      ctx.beginPath();
      ctx.arc(fx, fy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Gold molding rail + dark mahogany wainscot paneling
  ctx.fillStyle = '#9f7f44';
  ctx.fillRect(0, 182, 256, 6);
  ctx.fillStyle = '#241612';
  ctx.fillRect(0, 188, 256, 68);
  ctx.strokeStyle = '#3b241c';
  ctx.lineWidth = 3;
  for (let x = 10; x < 256; x += 64) {
    ctx.strokeRect(x, 198, 44, 46);
  }

  const tex = new THREE.CanvasTexture(ctx.canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

export function createParlorCarpetTexture(): THREE.Texture {
  const ctx = createCanvas2D(256, 256);
  if (!ctx) return new THREE.Texture();

  // Deep burgundy woven Victorian parlor carpet
  ctx.fillStyle = '#3a1720';
  ctx.fillRect(0, 0, 256, 256);

  // Ornate gold & cream diamond filigree
  ctx.strokeStyle = 'rgba(196, 158, 92, 0.35)';
  ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 32, y + 6);
      ctx.lineTo(x + 58, y + 32);
      ctx.lineTo(x + 32, y + 58);
      ctx.lineTo(x + 6, y + 32);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = 'rgba(214, 178, 114, 0.24)';
      ctx.beginPath();
      ctx.arc(x + 32, y + 32, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle woven fabric grain
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,220,210,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, y, 256, 2);
  }

  const tex = new THREE.CanvasTexture(ctx.canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 5);
  return tex;
}
