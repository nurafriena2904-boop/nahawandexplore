import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export interface ProceduralTextureSet {
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  thatchAlbedo: THREE.CanvasTexture;
  thatchBump: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  asphaltAlbedo: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  furAlbedo: THREE.CanvasTexture;
  furBump: THREE.CanvasTexture;
  featherAlbedo: THREE.CanvasTexture;
  featherBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. High-Res 512px Timber Plank Texture (Rumah Kutai, Surau, Jetty, Sampan)
  const [woodCanvas, wCtx] = createCanvas(512);
  const [woodBumpCanvas, wbCtx] = createCanvas(512);
  wCtx.fillStyle = '#754726';
  wCtx.fillRect(0, 0, 512, 512);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 12; row++) {
    const y = Math.floor((row * 512) / 12);
    const h = Math.ceil(512 / 12);
    const rShift = Math.floor(pseudoRand(row + 1) * 18) - 9;
    wCtx.fillStyle = `rgb(${124 + rShift}, ${76 + Math.floor(rShift * 0.7)}, ${42 + Math.floor(rShift * 0.5)})`;
    wCtx.fillRect(0, y + 2, 512, h - 2);

    // Plank seam shadow + bump groove
    wCtx.fillStyle = '#3b200e';
    wCtx.fillRect(0, y, 512, 3);
    wbCtx.fillStyle = '#242424';
    wbCtx.fillRect(0, y, 512, 3);

    // Highlight bevel edge
    wCtx.fillStyle = 'rgba(215, 165, 110, 0.14)';
    wCtx.fillRect(0, y + 3, 512, 2);
    wbCtx.fillStyle = '#a8a8a8';
    wbCtx.fillRect(0, y + 3, 512, 2);

    // Organic wood grain & knots
    for (let g = 0; g < 18; g++) {
      const gy = y + 5 + pseudoRand(row * 31 + g) * (h - 9);
      const amp = (pseudoRand(row * 17 + g) - 0.5) * 6;
      wCtx.strokeStyle = g % 3 === 0 ? 'rgba(42, 20, 7, 0.34)' : 'rgba(176, 122, 74, 0.16)';
      wCtx.lineWidth = g % 4 === 0 ? 1.6 : 1;
      wCtx.beginPath();
      wCtx.moveTo(0, gy);
      wCtx.bezierCurveTo(170, gy + amp, 340, gy - amp, 512, gy);
      wCtx.stroke();

      wbCtx.strokeStyle = g % 2 === 0 ? '#686868' : '#969696';
      wbCtx.lineWidth = 1;
      wbCtx.beginPath();
      wbCtx.moveTo(0, gy);
      wbCtx.bezierCurveTo(170, gy + amp, 340, gy - amp, 512, gy);
      wbCtx.stroke();
    }

    if (row % 3 === 1) {
      const kx = 80 + pseudoRand(row * 13) * 350;
      const ky = y + h * 0.52;
      wCtx.fillStyle = 'rgba(44, 22, 10, 0.48)';
      wCtx.beginPath();
      wCtx.ellipse(kx, ky, 14, 5, 0, 0, Math.PI * 2);
      wCtx.fill();
    }
  }

  const woodAlbedo = new THREE.CanvasTexture(woodCanvas);
  woodAlbedo.colorSpace = THREE.SRGBColorSpace;
  woodAlbedo.wrapS = woodAlbedo.wrapT = THREE.RepeatWrapping;
  woodAlbedo.repeat.set(2, 2);
  woodAlbedo.anisotropy = maxAnisotropy;

  const woodBump = new THREE.CanvasTexture(woodBumpCanvas);
  woodBump.wrapS = woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.repeat.set(2, 2);
  woodBump.anisotropy = maxAnisotropy;

  // 2. High-Res 512px Attap / Nipah Thatch Texture
  const [thatchCanvas, tCtx] = createCanvas(512);
  const [thatchBumpCanvas, tbCtx] = createCanvas(512);
  tCtx.fillStyle = '#5c4930';
  tCtx.fillRect(0, 0, 512, 512);
  tbCtx.fillStyle = '#707070';
  tbCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 12) {
    const shade = (y / 12) % 2 === 0 ? '#6e583b' : '#534129';
    tCtx.fillStyle = shade;
    tCtx.fillRect(0, y, 512, 10);
    tCtx.fillStyle = 'rgba(24, 17, 9, 0.45)';
    tCtx.fillRect(0, y + 9, 512, 3);
    tbCtx.fillStyle = '#2b2b2b';
    tbCtx.fillRect(0, y + 9, 512, 3);

    for (let x = 0; x < 512; x += 6) {
      const n = pseudoRand(x * 0.37 + y * 0.91);
      tCtx.fillStyle =
        n > 0.62
          ? 'rgba(166, 138, 92, 0.28)'
          : n < 0.28
          ? 'rgba(34, 24, 12, 0.38)'
          : 'rgba(122, 98, 66, 0.2)';
      tCtx.fillRect(x, y, 3, 11);

      const bv = Math.floor(110 + n * 105);
      tbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      tbCtx.fillRect(x, y, 3, 9);
    }
  }

  const thatchAlbedo = new THREE.CanvasTexture(thatchCanvas);
  thatchAlbedo.colorSpace = THREE.SRGBColorSpace;
  thatchAlbedo.wrapS = thatchAlbedo.wrapT = THREE.RepeatWrapping;
  thatchAlbedo.repeat.set(3, 3);
  thatchAlbedo.anisotropy = maxAnisotropy;

  const thatchBump = new THREE.CanvasTexture(thatchBumpCanvas);
  thatchBump.wrapS = thatchBump.wrapT = THREE.RepeatWrapping;
  thatchBump.repeat.set(3, 3);
  thatchBump.anisotropy = maxAnisotropy;

  // 3. Weathered Stone Masonry (Perigi, Plinths, Steps)
  const [stoneCanvas, sCtx] = createCanvas(512);
  const [stoneBumpCanvas, sbCtx] = createCanvas(512);
  sCtx.fillStyle = '#5e625e';
  sCtx.fillRect(0, 0, 512, 512);
  sbCtx.fillStyle = '#303030';
  sbCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 10; row++) {
    const rowH = 512 / 10;
    const offset = (row % 2) * 44;
    for (let col = -1; col < 7; col++) {
      const sx = col * 88 + offset;
      const sy = row * rowH;
      const tone = 114 + Math.floor(pseudoRand(row * 19 + col * 37) * 38);
      const warm = Math.floor(pseudoRand(row * 7 + col * 11) * 10);
      sCtx.fillStyle = `rgb(${tone + warm}, ${tone + 2}, ${tone - 5})`;
      sCtx.fillRect(sx + 3, sy + 3, 82, rowH - 5);

      sbCtx.fillStyle = `rgb(${150 + warm * 4}, ${150 + warm * 4}, ${150 + warm * 4})`;
      sbCtx.fillRect(sx + 3, sy + 3, 82, rowH - 5);
    }
  }
  for (let i = 0; i < 1600; i++) {
    const px = pseudoRand(i * 3.1) * 512;
    const py = pseudoRand(i * 7.3) * 512;
    sCtx.fillStyle = i % 5 === 0 ? 'rgba(65, 92, 58, 0.14)' : 'rgba(25, 28, 25, 0.12)';
    sCtx.fillRect(px, py, 3, 3);
  }

  const stoneAlbedo = new THREE.CanvasTexture(stoneCanvas);
  stoneAlbedo.colorSpace = THREE.SRGBColorSpace;
  stoneAlbedo.wrapS = stoneAlbedo.wrapT = THREE.RepeatWrapping;
  stoneAlbedo.repeat.set(2, 2);
  stoneAlbedo.anisotropy = maxAnisotropy;

  const stoneBump = new THREE.CanvasTexture(stoneBumpCanvas);
  stoneBump.wrapS = stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.repeat.set(2, 2);
  stoneBump.anisotropy = maxAnisotropy;

  // 4. Grass, Sand & Soil Micro-Bump
  const [grassCanvas, gCtx] = createCanvas(512);
  gCtx.fillStyle = '#808080';
  gCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const gx = pseudoRand(i * 1.7) * 512;
    const gy = pseudoRand(i * 2.9) * 512;
    const v = 76 + Math.floor(pseudoRand(i * 5.3) * 108);
    gCtx.fillStyle = `rgb(${v},${v},${v})`;
    gCtx.fillRect(gx, gy, 2, 4);
  }
  const grassBump = new THREE.CanvasTexture(grassCanvas);
  grassBump.wrapS = grassBump.wrapT = THREE.RepeatWrapping;
  grassBump.repeat.set(36, 36);
  grassBump.anisotropy = maxAnisotropy;

  // 5. Realistic Road Asphalt Aggregate Texture
  const [asphaltCanvas, aCtx] = createCanvas(512);
  const [asphaltBumpCanvas, abCtx] = createCanvas(512);
  aCtx.fillStyle = '#2d3748';
  aCtx.fillRect(0, 0, 512, 512);
  abCtx.fillStyle = '#808080';
  abCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9500; i++) {
    const ax = pseudoRand(i * 4.1) * 512;
    const ay = pseudoRand(i * 6.7) * 512;
    const shade = 34 + Math.floor(pseudoRand(i * 2.3) * 34);
    aCtx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 14})`;
    aCtx.fillRect(ax, ay, 2, 2);

    const bv = 72 + Math.floor(pseudoRand(i * 8.9) * 115);
    abCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    abCtx.fillRect(ax, ay, 2, 2);
  }

  const asphaltAlbedo = new THREE.CanvasTexture(asphaltCanvas);
  asphaltAlbedo.colorSpace = THREE.SRGBColorSpace;
  asphaltAlbedo.wrapS = asphaltAlbedo.wrapT = THREE.RepeatWrapping;
  asphaltAlbedo.repeat.set(10, 2);
  asphaltAlbedo.anisotropy = maxAnisotropy;

  const asphaltBump = new THREE.CanvasTexture(asphaltBumpCanvas);
  asphaltBump.wrapS = asphaltBump.wrapT = THREE.RepeatWrapping;
  asphaltBump.repeat.set(10, 2);
  asphaltBump.anisotropy = maxAnisotropy;

  // 6. Natural Tree Bark Texture
  const [barkCanvas, bCtx] = createCanvas(256);
  const [barkBumpCanvas, bbCtx] = createCanvas(256);
  bCtx.fillStyle = '#5a3d27';
  bCtx.fillRect(0, 0, 256, 256);
  bbCtx.fillStyle = '#787878';
  bbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 240; i++) {
    const bx = pseudoRand(i * 3.3) * 256;
    const by = pseudoRand(i * 5.7) * 256;
    const bh = 18 + pseudoRand(i * 7.1) * 40;
    const dark = i % 2 === 0;
    bCtx.fillStyle = dark ? 'rgba(38, 22, 12, 0.45)' : 'rgba(130, 96, 65, 0.28)';
    bCtx.fillRect(bx, by, 3, bh);
    bbCtx.fillStyle = dark ? '#343434' : '#b4b4b4';
    bbCtx.fillRect(bx, by, 3, bh);
  }
  const barkAlbedo = new THREE.CanvasTexture(barkCanvas);
  barkAlbedo.colorSpace = THREE.SRGBColorSpace;
  barkAlbedo.wrapS = barkAlbedo.wrapT = THREE.RepeatWrapping;
  barkAlbedo.repeat.set(2, 4);
  barkAlbedo.anisotropy = maxAnisotropy;

  const barkBump = new THREE.CanvasTexture(barkBumpCanvas);
  barkBump.wrapS = barkBump.wrapT = THREE.RepeatWrapping;
  barkBump.repeat.set(2, 4);
  barkBump.anisotropy = maxAnisotropy;

  // 7. Architectural Stucco Plaster Micro-Bump
  const [plasterCanvas, pCtx] = createCanvas(256);
  pCtx.fillStyle = '#808080';
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const px = pseudoRand(i * 1.9) * 256;
    const py = pseudoRand(i * 4.3) * 256;
    const pv = 108 + Math.floor(pseudoRand(i * 6.1) * 44);
    pCtx.fillStyle = `rgb(${pv},${pv},${pv})`;
    pCtx.fillRect(px, py, 2, 2);
  }
  const plasterBump = new THREE.CanvasTexture(plasterCanvas);
  plasterBump.wrapS = plasterBump.wrapT = THREE.RepeatWrapping;
  plasterBump.repeat.set(3, 3);
  plasterBump.anisotropy = maxAnisotropy;

  // 8. Soft Organic Animal Fur (Neutral tintable albedo + directional hair bump)
  const [furCanvas, fCtx] = createCanvas(256);
  const [furBumpCanvas, fbCtx] = createCanvas(256);
  fCtx.fillStyle = '#ececec';
  fCtx.fillRect(0, 0, 256, 256);
  fbCtx.fillStyle = '#7c7c7c';
  fbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4200; i++) {
    const fx = pseudoRand(i * 2.13) * 256;
    const fy = pseudoRand(i * 5.71) * 256;
    const len = 5 + pseudoRand(i * 3.17) * 9;
    const tilt = (pseudoRand(i * 7.41) - 0.5) * 3.2;
    const shade = 200 + Math.floor(pseudoRand(i * 9.11) * 52);
    fCtx.strokeStyle = `rgba(${shade}, ${shade}, ${shade}, 0.55)`;
    fCtx.lineWidth = 1.25;
    fCtx.beginPath();
    fCtx.moveTo(fx, fy);
    fCtx.lineTo(fx + tilt, fy + len);
    fCtx.stroke();

    const bv = 64 + Math.floor(pseudoRand(i * 4.29) * 145);
    fbCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    fbCtx.lineWidth = 1.2;
    fbCtx.beginPath();
    fbCtx.moveTo(fx, fy);
    fbCtx.lineTo(fx + tilt, fy + len);
    fbCtx.stroke();
  }
  const furAlbedo = new THREE.CanvasTexture(furCanvas);
  furAlbedo.colorSpace = THREE.SRGBColorSpace;
  furAlbedo.wrapS = furAlbedo.wrapT = THREE.RepeatWrapping;
  furAlbedo.repeat.set(2, 2);
  furAlbedo.anisotropy = maxAnisotropy;

  const furBump = new THREE.CanvasTexture(furBumpCanvas);
  furBump.wrapS = furBump.wrapT = THREE.RepeatWrapping;
  furBump.repeat.set(2, 2);
  furBump.anisotropy = maxAnisotropy;

  // 9. Layered Bird / Chicken Feather Plume Texture
  const [featherCanvas, feCtx] = createCanvas(256);
  const [featherBumpCanvas, febCtx] = createCanvas(256);
  feCtx.fillStyle = '#f2f2f2';
  feCtx.fillRect(0, 0, 256, 256);
  febCtx.fillStyle = '#757575';
  febCtx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 16; row++) {
    const py = row * 16;
    const xOff = (row % 2) * 12;
    for (let col = -1; col < 12; col++) {
      const px = col * 24 + xOff;
      const v = 212 + Math.floor(pseudoRand(row * 17 + col * 23) * 38);
      feCtx.fillStyle = `rgb(${v},${v},${v})`;
      feCtx.beginPath();
      feCtx.ellipse(px + 12, py + 10, 11, 9, 0, 0, Math.PI * 2);
      feCtx.fill();

      feCtx.strokeStyle = 'rgba(130, 130, 130, 0.38)';
      feCtx.lineWidth = 1.1;
      feCtx.stroke();

      const bv = 135 + Math.floor(pseudoRand(row * 31 + col * 11) * 70);
      febCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      febCtx.beginPath();
      febCtx.ellipse(px + 12, py + 10, 10, 8, 0, 0, Math.PI * 2);
      febCtx.fill();
      febCtx.strokeStyle = '#3a3a3a';
      febCtx.lineWidth = 1.3;
      febCtx.stroke();
    }
  }
  const featherAlbedo = new THREE.CanvasTexture(featherCanvas);
  featherAlbedo.colorSpace = THREE.SRGBColorSpace;
  featherAlbedo.wrapS = featherAlbedo.wrapT = THREE.RepeatWrapping;
  featherAlbedo.repeat.set(2, 2);
  featherAlbedo.anisotropy = maxAnisotropy;

  const featherBump = new THREE.CanvasTexture(featherBumpCanvas);
  featherBump.wrapS = featherBump.wrapT = THREE.RepeatWrapping;
  featherBump.repeat.set(2, 2);
  featherBump.anisotropy = maxAnisotropy;

  // 10. Soft Radial Contact Shadow Disc
  const [shadowCanvas, cCtx] = createCanvas(128);
  const grad = cCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(10, 18, 12, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 18, 12, 0.34)');
  grad.addColorStop(1, 'rgba(10, 18, 12, 0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  return {
    woodAlbedo,
    woodBump,
    thatchAlbedo,
    thatchBump,
    stoneAlbedo,
    stoneBump,
    grassBump,
    asphaltAlbedo,
    asphaltBump,
    barkAlbedo,
    barkBump,
    plasterBump,
    furAlbedo,
    furBump,
    featherAlbedo,
    featherBump,
    contactShadow,
    dispose: () => {
      woodAlbedo.dispose();
      woodBump.dispose();
      thatchAlbedo.dispose();
      thatchBump.dispose();
      stoneAlbedo.dispose();
      stoneBump.dispose();
      grassBump.dispose();
      asphaltAlbedo.dispose();
      asphaltBump.dispose();
      barkAlbedo.dispose();
      barkBump.dispose();
      plasterBump.dispose();
      furAlbedo.dispose();
      furBump.dispose();
      featherAlbedo.dispose();
      featherBump.dispose();
      contactShadow.dispose();
    },
  };
}
