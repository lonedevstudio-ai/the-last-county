import * as THREE from 'three';

const cache = new Map();

/** Procedural canvas textures for brick, render, slate, tarmac, grass and wood. */
export function worldTexture(kind, quality = 1) {
  const size = quality < 0.7 ? 64 : quality < 1 ? 128 : 256;
  const key = `${kind}:${size}`;
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  paint(ctx, kind, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

export function texturedMaterial(kind, repeatX = 2, repeatY = 2, quality = 1) {
  const map = worldTexture(kind, quality).clone();
  map.repeat.set(repeatX, repeatY);
  map.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map, color: 0xffffff });
}

function paint(ctx, kind, size) {
  if (kind === 'brick') paintBrick(ctx, size);
  else if (kind === 'render') paintNoise(ctx, size, [168, 160, 146], 18);
  else if (kind === 'slate') paintSlate(ctx, size);
  else if (kind === 'tarmac') paintNoise(ctx, size, [52, 54, 50], 22);
  else if (kind === 'grass') paintGrass(ctx, size);
  else if (kind === 'wood') paintWood(ctx, size);
  else if (kind === 'stone') paintNoise(ctx, size, [110, 108, 98], 16);
  else paintNoise(ctx, size, [120, 116, 104], 14);
  weather(ctx, size);
}

function paintBrick(ctx, size) {
  ctx.fillStyle = '#6a3a30';
  ctx.fillRect(0, 0, size, size);
  const bh = Math.max(6, size / 10);
  const bw = Math.max(12, size / 5);
  for (let y = 0, row = 0; y < size; y += bh, row++) {
    const ox = row % 2 ? bw * 0.5 : 0;
    for (let x = -bw; x < size; x += bw) {
      const shade = 90 + ((x * 13 + y * 7) % 40);
      ctx.fillStyle = `rgb(${shade + 30},${shade - 20},${shade - 30})`;
      ctx.fillRect(x + ox + 1, y + 1, bw - 2, bh - 2);
    }
  }
}

function paintSlate(ctx, size) {
  ctx.fillStyle = '#3a4046';
  ctx.fillRect(0, 0, size, size);
  const h = Math.max(5, size / 12);
  for (let y = 0; y < size; y += h) {
    ctx.fillStyle = y % (h * 2) ? '#343a40' : '#424850';
    ctx.fillRect(0, y, size, h - 1);
  }
}

function paintGrass(ctx, size) {
  ctx.fillStyle = '#4a5640';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < size * 4; i++) {
    const x = (i * 17) % size;
    const y = (i * 29) % size;
    ctx.fillStyle = i % 3 ? '#3f4c38' : '#566448';
    ctx.fillRect(x, y, 2, 3);
  }
}

function paintWood(ctx, size) {
  ctx.fillStyle = '#5a4634';
  ctx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 3) {
    ctx.fillStyle = x % 9 ? '#53402f' : '#624c38';
    ctx.fillRect(x, 0, 2, size);
  }
}

function paintNoise(ctx, size, rgb, amp) {
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = ((i * 13) % 97) / 97;
    img.data[i] = rgb[0] + (n - 0.5) * amp;
    img.data[i + 1] = rgb[1] + (n - 0.5) * amp;
    img.data[i + 2] = rgb[2] + (n - 0.5) * amp;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function weather(ctx, size) {
  ctx.fillStyle = 'rgba(40, 38, 32, 0.12)';
  for (let i = 0; i < 18; i++) {
    ctx.fillRect((i * 37) % size, (i * 53) % size, 8, 3);
  }
}
