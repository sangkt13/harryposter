import * as THREE from 'three';

export interface ProceduralTextureSet {
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  stoneRough: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  runeCircleMap: THREE.CanvasTexture;
  stainedGlassMap: THREE.CanvasTexture;
  bannerRedMap: THREE.CanvasTexture;
  bannerGreenMap: THREE.CanvasTexture;
  shadowDiscMap: THREE.CanvasTexture;
  sparkGlowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Stone Flagstone Albedo + Bump + Roughness
  const [sc, sctx] = makeCanvas(512, 512);
  const [sb, sbctx] = makeCanvas(512, 512);
  const [sr, srctx] = makeCanvas(512, 512);

  sctx.fillStyle = '#1b202e';
  sctx.fillRect(0, 0, 512, 512);
  sbctx.fillStyle = '#1e1e1e';
  sbctx.fillRect(0, 0, 512, 512);
  srctx.fillStyle = '#e5e5e5';
  srctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const offset = (r % 2) * (512 / cols) * 0.5;
    for (let c = -1; c <= cols; c++) {
      const w = 512 / cols;
      const x = c * w + offset;
      const y = r * rowH;
      const n = hash2d(c + 10, r + 3);
      const base = Math.floor(38 + n * 22);
      const blue = Math.floor(base + 11 + n * 6);
      const warm = Math.floor(base + (n > 0.65 ? 8 : 0));

      sctx.fillStyle = `rgb(${warm}, ${base + 2}, ${blue})`;
      sctx.fillRect(x + 3, y + 3, w - 6, rowH - 6);

      // Subtle stone wear speckles
      for (let k = 0; k < 22; k++) {
        const px = x + 6 + hash2d(c * 31 + k, r * 17) * (w - 12);
        const py = y + 6 + hash2d(c * 13, r * 29 + k) * (rowH - 12);
        const rad = 2 + hash2d(k, r + c) * 7;
        sctx.fillStyle = k % 2 === 0 ? 'rgba(255,240,215,0.04)' : 'rgba(5,8,15,0.09)';
        sctx.beginPath();
        sctx.arc(px, py, rad, 0, Math.PI * 2);
        sctx.fill();
      }

      const bVal = Math.floor(155 + n * 65);
      sbctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      sbctx.fillRect(x + 4, y + 4, w - 8, rowH - 8);

      const rVal = Math.floor(135 + (1 - n) * 85);
      srctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      srctx.fillRect(x + 3, y + 3, w - 6, rowH - 6);
    }
  }

  const stoneMap = new THREE.CanvasTexture(sc);
  stoneMap.colorSpace = THREE.SRGBColorSpace;
  stoneMap.wrapS = stoneMap.wrapT = THREE.RepeatWrapping;
  stoneMap.repeat.set(5, 7);
  stoneMap.anisotropy = maxAnisotropy;

  const stoneBump = new THREE.CanvasTexture(sb);
  stoneBump.wrapS = stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.repeat.set(5, 7);
  stoneBump.anisotropy = maxAnisotropy;

  const stoneRough = new THREE.CanvasTexture(sr);
  stoneRough.wrapS = stoneRough.wrapT = THREE.RepeatWrapping;
  stoneRough.repeat.set(5, 7);
  stoneRough.anisotropy = maxAnisotropy;

  // 2. Dark Oak Wood Podium
  const [wc, wctx] = makeCanvas(512, 512);
  const [wb, wbctx] = makeCanvas(512, 512);
  wctx.fillStyle = '#3b261b';
  wctx.fillRect(0, 0, 512, 512);
  wbctx.fillStyle = '#404040';
  wbctx.fillRect(0, 0, 512, 512);

  const planks = 8;
  const pH = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const n = hash2d(i, 7);
    const rr = Math.floor(62 + n * 24);
    const gg = Math.floor(40 + n * 16);
    const bb = Math.floor(26 + n * 12);
    wctx.fillStyle = `rgb(${rr},${gg},${bb})`;
    wctx.fillRect(0, i * pH + 2, 512, pH - 4);
    wbctx.fillStyle = `rgb(${150 + Math.floor(n * 50)},${150 + Math.floor(n * 50)},${150 + Math.floor(n * 50)})`;
    wbctx.fillRect(0, i * pH + 2, 512, pH - 4);

    for (let g = 0; g < 14; g++) {
      wctx.strokeStyle = g % 2 === 0 ? 'rgba(20,10,5,0.22)' : 'rgba(130,88,52,0.12)';
      wctx.lineWidth = 1 + (g % 2);
      wctx.beginPath();
      const gy = i * pH + 5 + (g / 14) * (pH - 10);
      wctx.moveTo(0, gy);
      wctx.bezierCurveTo(160, gy + (hash2d(g, i) - 0.5) * 8, 340, gy + (hash2d(i, g) - 0.5) * 8, 512, gy);
      wctx.stroke();
    }
  }

  const woodMap = new THREE.CanvasTexture(wc);
  woodMap.colorSpace = THREE.SRGBColorSpace;
  woodMap.wrapS = woodMap.wrapT = THREE.RepeatWrapping;
  woodMap.repeat.set(3, 5);
  woodMap.anisotropy = maxAnisotropy;

  const woodBump = new THREE.CanvasTexture(wb);
  woodBump.wrapS = woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.repeat.set(3, 5);
  woodBump.anisotropy = maxAnisotropy;

  // 3. Etched Brass Dueling Rune Circle
  const [rc, rctx] = makeCanvas(512, 512);
  rctx.clearRect(0, 0, 512, 512);
  rctx.translate(256, 256);

  rctx.strokeStyle = 'rgba(232, 188, 98, 0.78)';
  rctx.lineWidth = 7;
  rctx.beginPath();
  rctx.arc(0, 0, 232, 0, Math.PI * 2);
  rctx.stroke();

  rctx.lineWidth = 3;
  rctx.strokeStyle = 'rgba(244, 211, 134, 0.62)';
  rctx.beginPath();
  rctx.arc(0, 0, 198, 0, Math.PI * 2);
  rctx.stroke();

  rctx.beginPath();
  rctx.arc(0, 0, 118, 0, Math.PI * 2);
  rctx.stroke();

  // Inner 8-pointed arcane star
  rctx.strokeStyle = 'rgba(224, 178, 92, 0.52)';
  rctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 3) / 8) * Math.PI * 2;
    rctx.beginPath();
    rctx.moveTo(Math.cos(a1) * 195, Math.sin(a1) * 195);
    rctx.lineTo(Math.cos(a2) * 195, Math.sin(a2) * 195);
    rctx.stroke();
  }

  // Stylized rune ticks around outer ring
  rctx.strokeStyle = 'rgba(255, 224, 146, 0.85)';
  rctx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    rctx.save();
    rctx.rotate(a);
    rctx.beginPath();
    rctx.moveTo(207, 0);
    rctx.lineTo(223, 0);
    if (i % 2 === 0) {
      rctx.moveTo(212, -5);
      rctx.lineTo(220, 5);
    } else {
      rctx.moveTo(216, -6);
      rctx.lineTo(216, 6);
    }
    rctx.stroke();
    rctx.restore();
  }

  const runeCircleMap = new THREE.CanvasTexture(rc);
  runeCircleMap.colorSpace = THREE.SRGBColorSpace;
  runeCircleMap.anisotropy = maxAnisotropy;

  // 4. Stained Glass Window
  const [gc, gctx] = makeCanvas(256, 512);
  const grad = gctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#1e3a6e');
  grad.addColorStop(0.35, '#2b5ea8');
  grad.addColorStop(0.7, '#1d3c73');
  grad.addColorStop(1, '#12203f');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 256, 512);

  // Diamond leaded panes
  gctx.strokeStyle = '#0d111a';
  gctx.lineWidth = 4;
  for (let y = -256; y < 768; y += 44) {
    gctx.beginPath();
    gctx.moveTo(0, y);
    gctx.lineTo(256, y + 256);
    gctx.stroke();
    gctx.beginPath();
    gctx.moveTo(256, y);
    gctx.lineTo(0, y + 256);
    gctx.stroke();
  }

  // Colored glass accents
  const glassAccents = [
    { x: 128, y: 120, r: 58, col: 'rgba(245, 190, 92, 0.55)' },
    { x: 128, y: 120, r: 32, col: 'rgba(218, 72, 64, 0.52)' },
    { x: 128, y: 270, r: 42, col: 'rgba(84, 178, 255, 0.45)' },
    { x: 128, y: 400, r: 36, col: 'rgba(56, 172, 130, 0.42)' },
  ];
  for (const ga of glassAccents) {
    gctx.fillStyle = ga.col;
    gctx.beginPath();
    gctx.arc(ga.x, ga.y, ga.r, 0, Math.PI * 2);
    gctx.fill();
    gctx.strokeStyle = '#0c0f18';
    gctx.lineWidth = 5;
    gctx.stroke();
  }

  // Vertical mullions
  gctx.fillStyle = '#121622';
  gctx.fillRect(120, 0, 16, 512);
  gctx.fillRect(0, 196, 256, 14);
  gctx.fillRect(0, 344, 256, 12);

  const stainedGlassMap = new THREE.CanvasTexture(gc);
  stainedGlassMap.colorSpace = THREE.SRGBColorSpace;
  stainedGlassMap.anisotropy = maxAnisotropy;

  // 5. House Banners (Crimson/Gold & Emerald/Silver)
  const makeBanner = (primary: string, stripe: string, emblem: string) => {
    const [bc, bctx] = makeCanvas(256, 512);
    bctx.fillStyle = primary;
    bctx.fillRect(0, 0, 256, 512);
    bctx.fillStyle = stripe;
    bctx.fillRect(18, 0, 20, 512);
    bctx.fillRect(218, 0, 20, 512);
    bctx.fillRect(0, 442, 256, 18);

    // Center diamond crest
    bctx.save();
    bctx.translate(128, 205);
    bctx.strokeStyle = emblem;
    bctx.lineWidth = 8;
    bctx.beginPath();
    bctx.moveTo(0, -82);
    bctx.lineTo(62, 0);
    bctx.lineTo(0, 82);
    bctx.lineTo(-62, 0);
    bctx.closePath();
    bctx.stroke();

    bctx.fillStyle = emblem;
    bctx.beginPath();
    bctx.moveTo(0, -44);
    bctx.lineTo(28, 0);
    bctx.lineTo(0, 44);
    bctx.lineTo(-28, 0);
    bctx.closePath();
    bctx.fill();
    bctx.restore();

    const tex = new THREE.CanvasTexture(bc);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const bannerRedMap = makeBanner('#6e181e', '#d6a447', '#f0cb75');
  const bannerGreenMap = makeBanner('#124938', '#bcc9d4', '#dfe8f0');

  // 6. Soft Contact Shadow Disc
  const [shc, shctx] = makeCanvas(128, 128);
  const sgrad = shctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sgrad.addColorStop(0, 'rgba(0,0,0,0.68)');
  sgrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  sgrad.addColorStop(1, 'rgba(0,0,0,0)');
  shctx.fillStyle = sgrad;
  shctx.fillRect(0, 0, 128, 128);
  const shadowDiscMap = new THREE.CanvasTexture(shc);

  // 7. Soft Radial Spark / Flame Halo Map
  const [spc, spctx] = makeCanvas(128, 128);
  const spgrad = spctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  spgrad.addColorStop(0, 'rgba(255,255,255,1)');
  spgrad.addColorStop(0.28, 'rgba(255,240,200,0.82)');
  spgrad.addColorStop(0.65, 'rgba(255,180,80,0.22)');
  spgrad.addColorStop(1, 'rgba(255,150,40,0)');
  spctx.fillStyle = spgrad;
  spctx.fillRect(0, 0, 128, 128);
  const sparkGlowMap = new THREE.CanvasTexture(spc);
  sparkGlowMap.colorSpace = THREE.SRGBColorSpace;

  return {
    stoneMap,
    stoneBump,
    stoneRough,
    woodMap,
    woodBump,
    runeCircleMap,
    stainedGlassMap,
    bannerRedMap,
    bannerGreenMap,
    shadowDiscMap,
    sparkGlowMap,
    dispose: () => {
      stoneMap.dispose();
      stoneBump.dispose();
      stoneRough.dispose();
      woodMap.dispose();
      woodBump.dispose();
      runeCircleMap.dispose();
      stainedGlassMap.dispose();
      bannerRedMap.dispose();
      bannerGreenMap.dispose();
      shadowDiscMap.dispose();
      sparkGlowMap.dispose();
    },
  };
}
