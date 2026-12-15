import { WIDTH } from '../config';
import Phaser from 'phaser';

/**
 * The look of the game, in code: no image files. Every sprite goes through
 * `inkSprite`, which gives them one hand: heavy outline, shadow falling away
 * from an upper-left light, cross-hatching in the dark parts, drained colour
 * and grain. Backgrounds and overlays are painted once at boot.
 */
export function inkSprite(scene: Phaser.Scene, key: string, opts: { blood?: boolean } = {}): void {
  const tex = scene.textures.get(key);
  const canvas = tex.getSourceImage() as HTMLCanvasElement;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  const src = ctx.getImageData(0, 0, w, h);
  const out = ctx.createImageData(w, h);
  const a = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src.data[(y * w + x) * 4 + 3]);
  let seed = key.length * 7919 + w * 31;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const alpha = src.data[i + 3];
    if (alpha < 40) {
      // the outline
      if (a(x - 1, y) > 80 || a(x + 1, y) > 80 || a(x, y - 1) > 80 || a(x, y + 1) > 80) { out.data[i] = 5; out.data[i + 1] = 3; out.data[i + 2] = 6; out.data[i + 3] = 255; }
      continue;
    }
    let r = src.data[i];
    let g = src.data[i + 1];
    let b = src.data[i + 2];
    // drain the colour
    const grey = r * 0.3 + g * 0.59 + b * 0.11;
    r += (grey - r) * 0.28; g += (grey - g) * 0.28; b += (grey - b) * 0.28;
    // light from the upper left
    let light = 1.06 - 0.5 * ((x / w) * 0.35 + (y / h) * 0.65);
    if (a(x - 1, y) < 40 || a(x, y - 1) < 40) light += 0.2;
    if (a(x + 1, y) < 40 || a(x, y + 1) < 40) light -= 0.28;
    // hatching, thickening toward the shadow
    const dark = (x / w) * 0.4 + (y / h) * 0.6;
    if (dark > 0.45 && (x + y) % 4 === 0) light -= 0.2;
    if (dark > 0.72 && (x - y + 400) % 4 === 0) light -= 0.2;
    light += (rand() - 0.5) * 0.1;
    r *= light; g *= light; b *= light;
    // old blood, on those who've earned it
    if (opts.blood && y > h * 0.25 && rand() < 0.035) { r = 70 + rand() * 50; g = 6; b = 8; }
    out.data[i] = Math.max(0, Math.min(255, r));
    out.data[i + 1] = Math.max(0, Math.min(255, g));
    out.data[i + 2] = Math.max(0, Math.min(255, b));
    out.data[i + 3] = alpha;
  }
  ctx.putImageData(out, 0, 0);
  (tex as Phaser.Textures.CanvasTexture).refresh();
}

type Paint = (ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number) => void;

function bake(scene: Phaser.Scene, key: string, w: number, h: number, paint: Paint, seed = 11): void {
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex?.getContext();
  if (!tex || !ctx) return;
  let s = seed;
  paint(ctx, w, h, () => ((s = (s * 16807) % 2147483647) / 2147483647));
  tex.refresh();
}

/** a jagged ridge that meets itself at the edges, so it can scroll forever */
function ridge(w: number, x: number, seed: number, amp: number): number {
  const t = (x / w) * Math.PI * 2;
  return amp * (Math.sin(t * 2 + seed) * 0.5 + Math.sin(t * 5 + seed * 2) * 0.28 + Math.sin(t * 11 + seed * 3) * 0.14 + Math.sin(t * 23 + seed) * 0.08);
}

function deadTree(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, rand: () => number): void {
  const limb = (px: number, py: number, angle: number, len: number, width: number) => {
    if (len < 4) return;
    const nx = px + Math.cos(angle) * len;
    const ny = py + Math.sin(angle) * len;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke();
    limb(nx, ny, angle - 0.3 - rand() * 0.6, len * 0.68, width * 0.65);
    if (rand() < 0.8) limb(nx, ny, angle + 0.3 + rand() * 0.6, len * 0.62, width * 0.6);
  };
  limb(x, y, -Math.PI / 2 + (rand() - 0.5) * 0.2, h * 0.42, Math.max(2, h / 16));
}

function gallows(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.fillRect(x, y - 54 * s, 4 * s, 54 * s);
  ctx.fillRect(x, y - 54 * s, 28 * s, 3 * s);
  ctx.fillRect(x + 22 * s, y - 52 * s, 1, 12 * s);
  ctx.beginPath(); ctx.ellipse(x + 22 * s, y - 34 * s, 3 * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
}

function impaled(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.fillRect(x, y - 44 * s, 2 * s, 44 * s);
  ctx.beginPath(); ctx.ellipse(x + s, y - 30 * s, 4 * s, 10 * s, 0.25, 0, Math.PI * 2); ctx.fill();
}

export function bakeArt(scene: Phaser.Scene): void {
  // ---- what's far away: broken hills, a keep on a crag ----
  bake(scene, 'bg_far', 1024, 300, (ctx, w, h, rand) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) ctx.lineTo(x, 170 + ridge(w, x, 1.3, 70));
    ctx.lineTo(w, h); ctx.fill();
    // a ruin on the high ground
    const kx = 640; const ky = 170 + ridge(w, kx, 1.3, 70);
    ctx.fillRect(kx - 26, ky - 54, 16, 60); ctx.fillRect(kx - 6, ky - 86, 20, 90); ctx.fillRect(kx + 18, ky - 40, 28, 46);
    for (let i = 0; i < 5; i++) ctx.clearRect(kx - 6 + i * 4 + (i % 2), ky - 88, 2, 5 + rand() * 6);
    ctx.clearRect(kx + 2, ky - 70, 3, 9); ctx.clearRect(kx - 20, ky - 40, 3, 7);
  }, 23);
  // ---- what's near: the dead wood, gibbets and stakes ----
  bake(scene, 'bg_near', 1024, 260, (ctx, w, h, rand) => {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) ctx.lineTo(x, 210 + ridge(w, x, 4.1, 24));
    ctx.lineTo(w, h); ctx.fill();
    for (let x = 30; x < w - 40; x += 70 + Math.floor(rand() * 60)) {
      const y = 214 + ridge(w, x, 4.1, 24);
      const roll = rand();
      if (roll < 0.62) deadTree(ctx, x, y, 90 + rand() * 90, rand);
      else if (roll < 0.8) gallows(ctx, x, y, 1.3);
      else for (let i = 0; i < 4; i++) impaled(ctx, x + i * 13, y + 2, 0.85 + rand() * 0.4);
    }
  }, 57);
  // ---- city roofs and a thin line of smoke ----
  bake(scene, 'bg_city', 1024, 260, (ctx, w, h, rand) => {
    ctx.fillStyle = '#ffffff';
    for (let x = -10; x < w; x += 26 + Math.floor(rand() * 34)) {
      const bw = 30 + rand() * 40;
      const top = 110 + rand() * 90;
      ctx.fillRect(x, top, bw, h - top);
      ctx.beginPath(); ctx.moveTo(x - 3, top); ctx.lineTo(x + bw / 2, top - 16 - rand() * 28); ctx.lineTo(x + bw + 3, top); ctx.fill();
      if (rand() < 0.2) { ctx.fillRect(x + bw / 2 - 5, top - 74, 10, 60); ctx.beginPath(); ctx.moveTo(x + bw / 2 - 8, top - 74); ctx.lineTo(x + bw / 2, top - 100); ctx.lineTo(x + bw / 2 + 8, top - 74); ctx.fill(); }
      if (rand() < 0.4) impaled(ctx, x + bw / 2, top, 0.9);
    }
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 60; i++) ctx.fillRect(rand() * w, 120 + rand() * 130, 2, 3);
    ctx.globalCompositeOperation = 'source-over';
  }, 91);
  // ---- no place at all: spires of something that used to be flesh ----
  bake(scene, 'bg_hell', 1024, 300, (ctx, w, h, rand) => {
    ctx.fillStyle = '#ffffff';
    for (let x = 0; x < w; x += 18 + rand() * 26) {
      const top = 30 + rand() * 180;
      ctx.beginPath(); ctx.moveTo(x - 16, h); ctx.quadraticCurveTo(x - 6, (h + top) / 2, x + (rand() - 0.5) * 12, top); ctx.quadraticCurveTo(x + 8, (h + top) / 2, x + 18, h); ctx.fill();
    }
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 90; i++) { ctx.beginPath(); ctx.ellipse(rand() * w, 60 + rand() * 220, 1 + rand() * 2, 3 + rand() * 5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }, 131);
  bake(scene, 'bg_sea', 1024, 300, (ctx, w, h, rand) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, 70 + Math.sin((x / w) * Math.PI * 6) * 24 + Math.sin((x / w) * Math.PI * 22) * 7);
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 70; i++) { ctx.beginPath(); ctx.ellipse(rand() * w, 90 + rand() * 200, 18 + rand() * 50, 1 + rand() * 2, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }, 137);
  // ---- the middle distance (Nov 19): a third layer between far and near, and the lights in it ----
  // Each silhouette has a matching `_lights` texture drawn from the same seeded layout, so the
  // windows and fires sit in the buildings when both scroll at the same rate. Lights are painted
  // white and tinted warm at runtime; they don't take the sky's shade.
  const pair = (key: string, w: number, h: number, seed: number, paint: (sil: CanvasRenderingContext2D, lit: CanvasRenderingContext2D, rand: () => number) => void) => {
    let s = seed;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const a = scene.textures.createCanvas(key, w, h), b = scene.textures.createCanvas(`${key}_lights`, w, h);
    const sil = a?.getContext(), lit = b?.getContext();
    if (!a || !b || !sil || !lit) return;
    sil.fillStyle = '#ffffff'; sil.strokeStyle = '#ffffff'; sil.lineCap = 'round';
    paint(sil, lit, rand);
    a.refresh(); b.refresh();
  };
  const glow = (lit: CanvasRenderingContext2D, x: number, y: number, r: number, core = 0.9) => {
    const g = lit.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${core})`); g.addColorStop(0.35, `rgba(255,255,255,${core * 0.35})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    lit.fillStyle = g; lit.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const hut = (sil: CanvasRenderingContext2D, x: number, y: number, bw: number, bh: number) => {
    sil.fillRect(x, y - bh, bw, bh + 4);
    sil.beginPath(); sil.moveTo(x - 3, y - bh); sil.lineTo(x + bw / 2, y - bh - bw * 0.55); sil.lineTo(x + bw + 3, y - bh); sil.fill();
  };
  // hills: a ridge with villages on it, some of them burning, and the wheels where they leave the dead
  pair('bg_mid', 1024, 280, 211, (sil, lit, rand) => {
    const w = 1024, h = 280, top = (x: number) => 150 + ridge(w, x, 2.7, 40);
    sil.beginPath(); sil.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) sil.lineTo(x, top(x));
    sil.lineTo(w, h); sil.fill();
    for (let vx = 60; vx < w - 80; vx += 180 + rand() * 120) {
      const burning = rand() < 0.5;
      for (let i = 0; i < 3 + Math.floor(rand() * 4); i++) {
        const x = vx + i * 17 + rand() * 6, y = top(x) + 2, bw = 10 + rand() * 8, bh = 7 + rand() * 7;
        hut(sil, x, y, bw, bh);
        if (rand() < 0.6) { lit.fillStyle = '#ffffff'; lit.fillRect(x + bw / 2 - 1, y - bh / 2 - 1, 2, 2); glow(lit, x + bw / 2, y - bh / 2, 6, 0.5); }
        if (burning && rand() < 0.6) glow(lit, x + bw / 2, y - bh - 4, 14 + rand() * 10, 0.8);
      }
      if (rand() < 0.6) { const x = vx - 20, y = top(x); sil.fillRect(x, y - 28, 6, 30); sil.fillRect(x - 3, y - 34, 12, 8); sil.fillRect(x + 5, y - 46, 2, 24); sil.fillRect(x - 6, y - 36, 18, 2); } // a mill, sails gone
    }
    for (let x = 30; x < w; x += 90 + rand() * 140) {
      const y = top(x) + 2; sil.fillRect(x, y - 30, 2, 32);
      sil.lineWidth = 2; sil.beginPath(); sil.arc(x + 1, y - 32, 7, 0, Math.PI * 2); sil.stroke(); // a breaking wheel
      sil.beginPath(); sil.ellipse(x + 1, y - 38, 3, 4, 0.4, 0, Math.PI * 2); sil.fill(); // and what's on it
    }
  });
  // the city: its wall and towers, a cathedral, windows still lit
  pair('bg_citymid', 1024, 280, 223, (sil, lit, rand) => {
    const w = 1024, h = 280, wallTop = 160;
    sil.fillRect(0, wallTop, w, h - wallTop);
    for (let x = 0; x < w; x += 10) sil.fillRect(x, wallTop - 6, 6, 6); // crenels
    for (let x = 40; x < w - 40; x += 110 + rand() * 90) {
      const tw = 22 + rand() * 14, th = 40 + rand() * 50;
      sil.fillRect(x, wallTop - th, tw, th);
      for (let c = 0; c < tw; c += 6) sil.fillRect(x + c, wallTop - th - 5, 4, 5);
      if (rand() < 0.5) { sil.beginPath(); sil.moveTo(x - 3, wallTop - th - 4); sil.lineTo(x + tw / 2, wallTop - th - 34); sil.lineTo(x + tw + 3, wallTop - th - 4); sil.fill(); }
      for (let i = 0; i < 2 + Math.floor(rand() * 3); i++) if (rand() < 0.7) {
        const wx = x + 4 + rand() * (tw - 8), wy = wallTop - th + 8 + rand() * (th - 14);
        lit.fillStyle = '#ffffff'; lit.fillRect(wx, wy, 2, 4); glow(lit, wx + 1, wy + 2, 7, 0.45);
      }
    }
    // the cathedral, too big for the city it's in
    const cx = 520; sil.fillRect(cx - 40, wallTop - 70, 80, 70); sil.fillRect(cx - 10, wallTop - 150, 20, 90);
    sil.beginPath(); sil.moveTo(cx - 14, wallTop - 150); sil.lineTo(cx, wallTop - 210); sil.lineTo(cx + 14, wallTop - 150); sil.fill();
    sil.beginPath(); sil.moveTo(cx - 44, wallTop - 70); sil.lineTo(cx, wallTop - 100); sil.lineTo(cx + 44, wallTop - 70); sil.fill();
    glow(lit, cx, wallTop - 50, 22, 0.55); lit.fillStyle = '#ffffff'; lit.beginPath(); lit.arc(cx, wallTop - 50, 7, 0, Math.PI * 2); lit.fill(); // the rose window
    // gates of fire along the wall foot
    for (let x = 80; x < w; x += 200 + rand() * 100) glow(lit, x, wallTop + 2, 12, 0.6);
  });
  // no place at all: eyes in the spires, and they open and close
  pair('bg_hellmid', 1024, 300, 227, (sil, lit, rand) => {
    const w = 1024, h = 300;
    for (let x = 0; x < w; x += 26 + rand() * 30) {
      const top = 90 + rand() * 140;
      sil.beginPath(); sil.moveTo(x - 20, h); sil.quadraticCurveTo(x - 4, (h + top) / 2, x + (rand() - 0.5) * 16, top); sil.quadraticCurveTo(x + 10, (h + top) / 2, x + 22, h); sil.fill();
      if (rand() < 0.45) { const ey = top + 30 + rand() * 50; lit.fillStyle = '#ffffff'; lit.fillRect(x - 3, ey, 2, 1); lit.fillRect(x + 2, ey, 2, 1); glow(lit, x, ey, 6, 0.4); }
    }
  });
  // haze that sits in the low ground between layers: white, tinted from the sky
  bake(scene, 'bg_haze', 8, 120, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  // ---- the black sun ----
  bake(scene, 'bg_sun', 300, 300, (ctx, w, h) => {
    const glow = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w / 2);
    glow.addColorStop(0, 'rgba(255,255,255,0.85)'); glow.addColorStop(0.42, 'rgba(255,255,255,0.5)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#040206'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 52, 0, Math.PI * 2); ctx.fill();
  });
  // ---- the edges of the screen close in ----
  bake(scene, 'vignette', 480, 270, (ctx, w, h) => {
    const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.38, w / 2, h / 2, w * 0.66);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.65, 'rgba(4,2,5,0.35)'); v.addColorStop(1, 'rgba(2,0,2,0.92)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  });
  bake(scene, 'hurtglow', 480, 270, (ctx, w, h) => {
    const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.62);
    v.addColorStop(0, 'rgba(120,0,0,0)'); v.addColorStop(1, 'rgba(120,0,6,0.95)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  });
  bake(scene, 'skyfade', 8, 270, (ctx, w, h) => {
    const v = ctx.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, 'rgba(0,0,0,0.72)'); v.addColorStop(0.55, 'rgba(0,0,0,0.12)'); v.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  });
  // ---- the back wall of a dug tunnel: rough, fractured rock, so open ground reads as a cave, not a void (Nov 19) ----
  // painted near white and tinted where it's used
  bake(scene, 'cave', 128, 128, (ctx, w, h, rand) => {
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(0, 0, w, h);
    // slabs of rock: a lit face up and left, a shadow under
    for (let i = 0; i < 26; i++) {
      const x = rand() * w, y = rand() * h, rw = 14 + rand() * 30, rh = 8 + rand() * 18, v = 130 + Math.floor(rand() * 90);
      for (const [dx, dy] of [[0, 0], [-w, 0], [0, -h], [-w, -h]] as const) {
        const X = x + dx, Y = y + dy;
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(X + 2, Y + 3, rw / 2, rh / 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.beginPath(); ctx.ellipse(X, Y, rw / 2, rh / 2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.ellipse(X - rw * 0.12, Y - rh * 0.18, rw * 0.3, rh * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    // cracks and grit
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      let x = rand() * w, y = rand() * h; ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) { x += (rand() - 0.5) * 14; y += (rand() - 0.2) * 10; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(0,0,0,${0.1 + rand() * 0.3})`; ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1); }
  }, 149);
  // ---- rooms: hatching over stone, tinted by the room ----
  // the walls behind a level: big worn ashlar, each block its own shade, with damp running down
  // (tinted per level, so it's painted near white)
  bake(scene, 'room', 128, 96, (ctx, w, h, rand) => {
    ctx.fillStyle = '#8a8a8a'; ctx.fillRect(0, 0, w, h);
    const course = 24;
    for (let y = 0; y < h; y += course) {
      const shift = (y / course) % 2 ? 0 : 20;
      for (let x = -40 + shift; x < w; x += 40) {
        const bw = 40, bh = course;
        const v = 150 + Math.floor(rand() * 70);
        ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
        // a soft bevel: lit top and left, shadowed bottom and right
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 1, y + 1, bw - 2, 2); ctx.fillRect(x + 1, y + 1, 2, bh - 2);
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x + 1, y + bh - 4, bw - 2, 3); ctx.fillRect(x + bw - 4, y + 1, 3, bh - 2);
        // pitting
        for (let i = 0; i < 14; i++) { ctx.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.22})`; ctx.fillRect(x + 2 + rand() * (bw - 5), y + 2 + rand() * (bh - 5), 1 + rand() * 2, 1 + rand() * 2); }
        // now and then a chipped corner or a crack
        if (rand() < 0.35) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x + (rand() < 0.5 ? 1 : bw - 6), y + 1, 5, 4); }
        if (rand() < 0.3) {
          ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1; ctx.beginPath();
          let cx = x + 6 + rand() * (bw - 12), cy = y + 2; ctx.moveTo(cx, cy);
          while (cy < y + bh - 3) { cx += (rand() - 0.5) * 6; cy += 2 + rand() * 4; ctx.lineTo(cx, cy); }
          ctx.stroke();
        }
      }
    }
    // the mortar, deep
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    for (let y = 0; y < h; y += course) {
      ctx.fillRect(0, y, w, 1);
      const shift = (y / course) % 2 ? 0 : 20;
      for (let x = shift; x < w; x += 40) ctx.fillRect(x, y, 1, course);
    }
    // damp and soot running down
    for (let i = 0; i < 7; i++) {
      const x = rand() * w, len = 20 + rand() * 60, top = rand() * h;
      const g = ctx.createLinearGradient(0, top, 0, top + len);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, `rgba(0,0,0,${0.12 + rand() * 0.18})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x, top, 2 + rand() * 5, len);
      if (top + len > h) { ctx.fillRect(x, top - h, 2, len); }
    }
  });
  // ---- blood ----
  bake(scene, 'fx_blood', 28, 10, (ctx, w, h, rand) => {
    ctx.fillStyle = '#4c0508';
    ctx.beginPath(); ctx.ellipse(w / 2, h - 3, 12, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 8; i++) ctx.fillRect(rand() * w, h - 4 - rand() * 3, 1 + rand() * 2, 1 + rand());
  });
  bake(scene, 'fx_gibs', 22, 8, (ctx, w, h, rand) => {
    for (let i = 0; i < 14; i++) { ctx.fillStyle = i % 3 ? '#3a0406' : '#6b0d10'; ctx.fillRect(rand() * w, h - 1 - rand() * 4, 1 + rand() * 3, 1 + rand() * 2); }
  });
  // ---- the title: the black sun over a field of gallows ----
  bake(scene, 'title_art', WIDTH, 540, (ctx, w, h, rand) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#030104'); sky.addColorStop(0.5, '#2a0508'); sky.addColorStop(0.72, '#5c0c0c'); sky.addColorStop(1, '#0a0204');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const cx = w / 2; const cy = 250;
    const corona = ctx.createRadialGradient(cx, cy, 70, cx, cy, 330);
    corona.addColorStop(0, 'rgba(240,70,30,0.95)'); corona.addColorStop(0.22, 'rgba(170,20,16,0.7)'); corona.addColorStop(1, 'rgba(60,0,0,0)');
    ctx.fillStyle = corona; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,120,60,0.2)'; ctx.lineWidth = 1;
    for (let i = 0; i < 90; i++) { const t = rand() * Math.PI * 2; const r0 = 92 + rand() * 40; const r1 = r0 + 40 + rand() * 170; ctx.beginPath(); ctx.moveTo(cx + Math.cos(t) * r0, cy + Math.sin(t) * r0); ctx.lineTo(cx + Math.cos(t) * r1, cy + Math.sin(t) * r1); ctx.stroke(); }
    ctx.fillStyle = '#030104'; ctx.beginPath(); ctx.arc(cx, cy, 88, 0, Math.PI * 2); ctx.fill();
    // the ground, and everything hanging on it
    ctx.fillStyle = '#050204'; ctx.strokeStyle = '#050204'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) ctx.lineTo(x, 455 + ridge(w, x, 2.2, 22));
    ctx.lineTo(w, h); ctx.fill();
    for (let x = 12; x < w; x += 44 + rand() * 50) {
      const y = 460 + ridge(w, x, 2.2, 22);
      const near = Math.abs(x - cx) < 130;
      const roll = rand();
      if (near) continue;
      if (roll < 0.34) deadTree(ctx, x, y, 90 + rand() * 120, rand);
      else if (roll < 0.66) gallows(ctx, x, y, 1.3 + rand());
      else impaled(ctx, x, y, 1.2 + rand());
    }
    // a slab of iron, driven into the ground under the sun (the Calling's gibbet)
    ctx.fillStyle = '#050204';
    ctx.beginPath(); ctx.moveTo(cx - 13, 470); ctx.lineTo(cx - 15, 270); ctx.lineTo(cx, 250); ctx.lineTo(cx + 15, 270); ctx.lineTo(cx + 13, 470); ctx.fill();
    ctx.fillRect(cx - 36, 262, 72, 10); ctx.fillRect(cx - 5, 226, 10, 40);
    for (let i = 0; i < 36; i++) { ctx.fillStyle = '#050204'; const bx = rand() * w; const by = 40 + rand() * 300; ctx.fillRect(bx - 3, by, 3, 1); ctx.fillRect(bx, by, 3, 1); ctx.fillRect(bx - 1, by + 1, 2, 1); }
  }, 201);
  // ---- title cards ----
  bake(scene, 'card_art', WIDTH, 540, (ctx, w, h) => {
    ctx.fillStyle = '#030104'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, 420);
    g.addColorStop(0, 'rgba(110,14,14,0.4)'); g.addColorStop(1, 'rgba(20,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#030104'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 170, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(160,30,20,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(w / 2, h / 2, 170, 0, Math.PI * 2); ctx.stroke();
  });
}
