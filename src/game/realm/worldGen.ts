import { T } from './tiles';
import { REGIONS, ROAD_GATES, chaptersIn, type ChapterId, type RegionId } from '../story/chapters';

/**
 * The overworld of Part I: one long road west to east. Pure and seeded: the same seed always
 * produces the same world, so a save only needs the seed plus the tiles
 * the player changed (see realmSave.ts), not the whole map.
 *
 * Layout, top to bottom: sky, a rolling grass surface with trees and
 * Nightbloom herbs, a dirt band, stone riddled with caverns and winding
 * tunnels, ore banded by depth (copper shallow, iron mid, soulstone
 * deep), and a bedrock floor. Story sites sit on flattened ground along
 * the road, and full-height palisades hold the road shut until the story opens them.
 */
export const TILE = 16;
export const WORLD_H = 200;

export interface World {
  seed: number;
  w: number;
  h: number;
  tiles: Uint8Array;
  /** y of the grass surface for each column, as generated (before edits) */
  surface: Int16Array;
  spawn: { tx: number; ty: number };
  /** overworld: each level's door (top-left tile, 2x3) */
  sites?: { chapter: ChapterId; tx: number; ty: number }[];
  /** overworld: the door between this region and the other one (top-left tile, 2x3) */
  crossing?: { tx: number; ty: number };
  /** overworld: the door at the far end, on a road that goes on (top-left tile, 2x3) */
  onward?: { tx: number; ty: number };
  /** overworld: the road's palisades, in ROAD_GATES order, with the floor row at each */
  gates?: { tx: number; floorY: number }[];
}

/** every new game walks the same road */
export const STORY_SEED = 1997;
export const regionSeed = (region: RegionId) => STORY_SEED + REGIONS[region].seedOffset;
const SPAWN_X = 24;
const SITE_W = 10;
const GATE_W = 2;
/** the floor row at every door and gate: the hills flatten out to this */
export const FLAT_Y = 60;

function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function noise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash(xi, yi, seed);
  const b = hash(xi + 1, yi, seed);
  const c = hash(xi, yi + 1, seed);
  const d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

/** fractal value noise in [0, 1) */
function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += noise2(x, y, seed + o * 101) * amp;
    norm += amp;
    x *= 2;
    y *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

export function tileIndex(w: number, tx: number, ty: number): number {
  return ty * w + tx;
}

export function generateWorld(seed: number, region: RegionId = 'road', w = REGIONS[region].w, h = WORLD_H): World {
  const chapters = chaptersIn(region);
  const roadGates = ROAD_GATES.filter((g) => g.region === region);
  const doorX = REGIONS[region].doorX;
  const onwardX = REGIONS[region].onward?.x;
  const tiles = new Uint8Array(w * h);
  const surface = new Int16Array(w);
  const set = (x: number, y: number, id: number) => {
    if (x >= 0 && x < w && y >= 0 && y < h) tiles[y * w + x] = id;
  };
  const get = (x: number, y: number) => (x >= 0 && x < w && y >= 0 && y < h ? tiles[y * w + x] : T.BEDROCK);

  // surface: broad hills plus small bumps, flattened around spawn, each site and each gate
  const flats: { x0: number; x1: number }[] = [
    { x0: SPAWN_X - 6, x1: SPAWN_X + 6 },
    { x0: doorX - 3, x1: doorX + 4 },
    ...(onwardX === undefined ? [] : [{ x0: onwardX - 3, x1: onwardX + 4 }]),
    ...chapters.map((c) => ({ x0: c.siteX - 3, x1: c.siteX + SITE_W })),
    ...roadGates.map((g) => ({ x0: g.x - 5, x1: g.x + GATE_W + 5 })),
  ];
  const inFlat = (x: number) => flats.some((f) => x >= f.x0 && x <= f.x1);
  for (let x = 0; x < w; x++) {
    const broad = fbm(x / 70, 0.5, seed, 3) * 30;
    const bumps = fbm(x / 14, 3.5, seed + 9, 2) * 6;
    let s = Math.round(48 + broad + bumps);
    const toFlat = Math.min(...flats.map((f) => (x < f.x0 ? f.x0 - x : x > f.x1 ? x - f.x1 : 0)));
    const flatten = Math.max(0, 1 - toFlat / 12);
    s = Math.round(s * (1 - flatten) + FLAT_Y * flatten);
    surface[x] = Math.max(34, Math.min(92, s));
  }

  for (let x = 0; x < w; x++) {
    const s = surface[x];
    const dirtDepth = 5 + Math.floor(fbm(x / 20, 7.7, seed + 3, 2) * 6);
    for (let y = s; y < h; y++) {
      if (y >= h - 3) set(x, y, T.BEDROCK);
      else if (y === s) set(x, y, T.GRASS);
      else if (y < s + dirtDepth) set(x, y, T.DIRT);
      else set(x, y, T.STONE);
    }
  }

  // caves: open caverns deep down, winding tunnels everywhere below the dirt
  for (let x = 0; x < w; x++) {
    const s = surface[x];
    for (let y = s + 4; y < h - 4; y++) {
      const depth = y - s;
      const cavern = fbm(x / 26, y / 16, seed + 21) > 0.63 - Math.min(0.06, depth / 1500);
      const tunnel = Math.abs(fbm(x / 38, y / 30, seed + 37, 3) - 0.5) < 0.026;
      const nearSpawn = inFlat(x) && depth < 14; // don't open a pit under spawn, a site or a gate
      if ((cavern && depth > 12) || (tunnel && !nearSpawn)) set(x, y, T.AIR);
    }
  }

  // ores, banded by depth (only replace stone)
  for (let x = 0; x < w; x++) {
    const s = surface[x];
    for (let y = s + 8; y < h - 3; y++) {
      if (get(x, y) !== T.STONE) continue;
      const depth = y - s;
      if (depth > 70 && fbm(x / 5, y / 5, seed + 71, 2) > 0.8) set(x, y, T.SOULSTONE);
      else if (depth > 32 && fbm(x / 5, y / 5, seed + 53, 2) > 0.77) set(x, y, T.IRON);
      else if (fbm(x / 5, y / 5, seed + 41, 2) > 0.75) set(x, y, T.COPPER);
    }
  }

  // trees and herbs on grass, never crowding spawn
  let x = 4;
  while (x < w - 4) {
    const s = surface[x];
    const r = hash(x, 1, seed + 91);
    const flat = Math.abs(surface[x - 1] - s) <= 1 && Math.abs(surface[x + 1] - s) <= 1;
    if (!inFlat(x - 3) && !inFlat(x + 3) && flat && get(x, s) === T.GRASS && get(x, s - 1) === T.AIR) {
      const height = 5 + Math.floor(r * 5);
      for (let i = 1; i <= height; i++) set(x, s - i, T.TRUNK);
      const top = s - height;
      for (let dy = -2; dy <= 1; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (Math.abs(dx) + Math.abs(dy) > 3 || (dx === 0 && dy >= 0)) continue;
          if (get(x + dx, top + dy) === T.AIR) set(x + dx, top + dy, T.LEAVES);
        }
      }
      x += 7 + Math.floor(hash(x, 2, seed) * 8);
    } else {
      if (r < 0.14 && get(x, s) === T.GRASS && get(x, s - 1) === T.AIR && !inFlat(x)) set(x, s - 1, T.HERB);
      x += 1;
    }
  }

  // each level's door, in a small facade on flat ground
  const sites: NonNullable<World['sites']> = [];
  for (const c of chapters) {
    const floorY = surface[c.siteX];
    for (let dx = -1; dx <= SITE_W; dx++) for (let y = floorY - 9; y < floorY; y++) set(c.siteX + dx, y, T.AIR);
    const facade = T[c.facade];
    for (let dx = 0; dx < SITE_W; dx++) {
      set(c.siteX + dx, floorY - 7, facade);
      set(c.siteX + dx, floorY, T.COBBLE);
    }
    for (const dx of [2, SITE_W - 3]) for (let y = floorY - 6; y < floorY - 3; y++) set(c.siteX + dx, y, facade); // hung beams: you walk under them
    const door = c.siteX + 4;
    for (let dx = 0; dx < 2; dx++) for (let dy = 1; dy <= 3; dy++) set(door + dx, floorY - dy, T.PORTAL);
    set(c.siteX + 3, floorY - 5, T.TORCH);
    set(c.siteX + 6, floorY - 5, T.TORCH);
    sites.push({ chapter: c.id, tx: door, ty: floorY - 3 });
  }

  // the palisades: top of the sky to bedrock, so the story can't be dug under or built over
  const gates: NonNullable<World['gates']> = [];
  for (const g of roadGates) {
    for (let dx = 0; dx < GATE_W; dx++) for (let y = 0; y < h - 3; y++) set(g.x + dx, y, T.BARRICADE);
    gates.push({ tx: g.x, floorY: surface[g.x] });
  }

  // the way between now and then
  const doorway = (at: number): { tx: number; ty: number } => {
    const floor = surface[at];
    for (let dx = -1; dx <= 2; dx++) for (let y = floor - 5; y < floor; y++) set(at + dx, y, T.AIR);
    for (let dx = 0; dx < 2; dx++) for (let dy = 1; dy <= 3; dy++) set(at + dx, floor - dy, T.PORTAL);
    for (const dx of [-1, 2]) set(at + dx, floor - 4, T.OLDSTONE);
    return { tx: at, ty: floor - 3 };
  };
  const crossing = doorway(doorX);
  const onward = onwardX === undefined ? undefined : doorway(onwardX);

  return { seed, w, h, tiles, surface, spawn: { tx: SPAWN_X, ty: surface[SPAWN_X] - 1 }, sites, gates, crossing, onward };
}
