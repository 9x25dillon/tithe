import { T } from '../realm/tiles';
import type { World } from '../realm/worldGen';
import type { RealmEnemyId } from '../realm/realmEnemies';
import { chapterById, type ChapterId, type EventDef, type SegmentDef } from './chapters';
import type { PropSpec } from '../realm/RealmEnvironment';

/**
 * Builds a story level from its row in chapters.ts: a left-to-right run of
 * layout pieces on a floor cursor. Ysra jumps ~5 tiles up and ~7 across, so
 * every step here stays inside that (story/reach.ts checks it). Level tiles
 * can't be mined: the geometry is authored, and digging could break the route.
 */
export interface LevelSpawn { id: RealmEnemyId; tx: number; ty: number; aware?: boolean }

export interface LevelEvent extends Omit<EventDef, 'wave' | 'at'> {
  tx: number;
  wave?: LevelSpawn[];
  /** the column a `hold` wave bars */
  holdX?: number;
  /** the two columns a horde bars */
  hordeBars?: [number, number];
  /** where an npc stands */
  npcAt?: { tx: number; ty: number };
}

export interface LevelWorld extends World {
  chapter: ChapterId;
  entrance: { tx: number; ty: number };
  /** the way out, top-left tile (2x3) */
  exit: { tx: number; ty: number };
  /** arena columns [x0, x1), floor row, and the wall that falls with the boss */
  arena?: { x0: number; x1: number; floorY: number; wall: { tx: number; y0: number; y1: number } };
  /** rooms behind the action, painted before the tiles */
  backdrops: { x: number; y: number; w: number; h: number; color: number }[];
  /** the dais barrier that opens after its scene */
  barrier?: { tx: number; y0: number; y1: number };
  events: LevelEvent[];
  /** casks and hung loads */
  props: PropSpec[];
  /** painted scenery */
  scenery: { key: string; tx: number; ty: number }[];
  /** where each old stone stands, by id */
  omens: { id: string; tx: number; ty: number }[];
}

const INTRO_W = 10;
const EXIT_W = 12;

function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0) / 4294967296;
}

export function generateLevel(id: ChapterId, seed = 1): LevelWorld {
  const def = chapterById(id);
  const w = INTRO_W + def.segments.reduce((n, s) => n + s.len, 0) + EXIT_W;
  const h = def.h;
  const tiles = new Uint8Array(w * h);
  const surface = new Int16Array(w);
  const rand = rng(seed * 7919 + id.length);
  const backdrops: LevelWorld['backdrops'] = [];
  const events: LevelEvent[] = [];
  let arena: LevelWorld['arena'];
  let barrier: LevelWorld['barrier'];
  const props: PropSpec[] = [];
  const scenery: LevelWorld['scenery'] = [];
  const omens: LevelWorld['omens'] = [];

  const set = (x: number, y: number, id: number) => { if (x >= 0 && x < w && y >= 0 && y < h) tiles[y * w + x] = id; };
  const rect = (x: number, y: number, rw: number, rh: number, id: number) => {
    for (let dx = 0; dx < rw; dx++) for (let dy = 0; dy < rh; dy++) set(x + dx, y + dy, id);
  };
  /** a floor column: `top` tile on the surface, `fill` to the bottom of the level */
  const floorAt = (x: number, y: number, top: number, fill: number) => {
    surface[x] = y;
    set(x, y, top);
    rect(x, y + 1, 1, h - y - 1, fill);
  };
  const flat = (x0: number, len: number, y: number, top: number, fill: number) => { for (let x = x0; x < x0 + len; x++) floorAt(x, y, top, fill); };
  const back = (x: number, y: number, rw: number, rh: number, color: number) => backdrops.push({ x, y, w: rw, h: rh, color });
  const torch = (x: number, y: number) => { if (tiles[y * w + x] === T.AIR) set(x, y, T.TORCH); };
  /** standing on the floor at row y */
  const cask = (x: number, y: number) => props.push({ kind: 'cask', tx: x, ty: y - 1 });
  const brazier = (x: number, y: number) => { if (tiles[(y - 1) * w + x] === T.AIR) set(x, y - 1, T.BRAZIER); };
  /** a three-wide load on a rope from `top`, its underside at row `under` */
  const hung = (x: number, top: number, under: number) => {
    const ty = under - 2;
    for (let y = top; y < ty; y++) set(x + 1, y, T.ROPE);
    props.push({ kind: 'load', tx: x, ty, w: 3, rope: { tx: x + 1, y0: top, y1: ty } });
  };

  // ---- pieces: each takes the entry column and floor row, returns the exit floor row ----

  const road = (x0: number, len: number, y0: number): number => {
    let y = y0;
    for (let x = x0; x < x0 + len; x++) {
      if ((x - x0) % 9 === 8) y = Math.max(y0 - 3, Math.min(y0 + 3, y + (rand() < 0.5 ? -1 : 1)));
      floorAt(x, y, T.GRASS, T.DIRT);
      if ((x - x0) % 17 === 11) {
        for (let i = 1; i <= 6; i++) set(x, y - i, T.TRUNK);
        for (let dx = -2; dx <= 2; dx++) for (let dy = -9; dy <= -6; dy++) if (Math.abs(dx) + Math.abs(dy + 8) < 4) set(x + dx, y + dy, T.LEAVES);
      }
    }
    return y;
  };

  /** the inn: open doors at both ends, an upper floor reached by steps at the near end, and a stair down at the far end */
  const inn = (x0: number, len: number, y: number): number => {
    flat(x0, len, y, T.WOOD, T.DIRT);
    const top = y - 15;
    back(x0, top, len, 15, 0x2b1c12);
    rect(x0, top, len, 1, T.WOOD);
    for (const wx of [x0, x0 + len - 1]) rect(wx, top, 1, 10, T.WOOD); // doorways: 5 tiles open at floor level
    const upper = y - 8;
    rect(x0 + 12, upper, len - 24, 1, T.WOOD);
    rect(x0 + 3, y - 2, 3, 2, T.WOOD); // steps
    rect(x0 + 7, y - 5, 3, 1, T.WOOD);
    rect(x0 + len - 10, y - 5, 3, 1, T.WOOD);
    rect(x0 + len - 6, y - 2, 3, 2, T.WOOD);
    for (let x = x0 + 8; x < x0 + len - 8; x += 11) { torch(x, y - 3); torch(x + 5, upper - 3); }
    for (let x = x0 + 20; x < x0 + len - 14; x += 14) rect(x, y - 1, 2, 1, T.WOOD); // tables
    cask(x0 + 15, y); cask(x0 + 34, y);
    brazier(x0 + 28, y);
    hung(x0 + 24, top + 1, upper - 1);
    return y;
  };

  /** cobbles, house fronts, crates, and an optional line of roofs above the street */
  const street = (x0: number, len: number, y: number): number => {
    flat(x0, len, y, T.COBBLE, T.STONE);
    for (let x = x0 + 3; x < x0 + len - 8; x += 18) {
      back(x, y - 11, 13, 11, 0x3a342f);
      rect(x, y - 12, 13, 1, T.ROOF);
      torch(x + 15, y - 3);
      if ((x - x0) % 36 === 21) cask(x + 6, y);
      rect(x - 2, y - 2, 2, 2, T.CRATE); // crates: the way up onto the roof
      rect(x - 1, y - 7, 2, 1, T.WOOD);
    }
    return y;
  };

  /** a run of solid buildings. Falling between them drops into a shallow alley you can jump out of. */
  const rooftops = (x0: number, len: number, y0: number, top: number, fill: number): number => {
    const ledge = (x: number, n: number, y: number) => flat(x, n, y, top, fill);
    // up onto the first roof by steps
    ledge(x0, 3, y0);
    ledge(x0 + 3, 3, y0 - 3);
    let x = x0 + 6;
    let y = y0 - 6;
    while (x < x0 + len - 14) {
      const n = Math.min(x0 + len - 8 - x, 8 + Math.floor(rand() * 7));
      ledge(x, n, y);
      x += n;
      const gap = 3 + Math.floor(rand() * 2); // 3-4 tiles
      const nextY = Math.max(y0 - 8, Math.min(y0 - 4, y + Math.floor(rand() * 5) - 2));
      flat(x, gap, nextY + 4, T.COBBLE, T.STONE); // never more than a jump below the next roof
      x += gap;
      y = nextY;
    }
    // steps back down to the street level
    const rest = x0 + len - x;
    const stepsAt = Math.max(0, rest - 6);
    ledge(x, stepsAt, y);
    for (let i = 0; i < x0 + len - (x + stepsAt); i++) ledge(x + stepsAt + i, 1, Math.min(y0, y + Math.ceil((i + 1) * (y0 - y) / 6)));
    return y0;
  };

  /** a shaft climbed by alternating platforms, 4 tiles apart */
  const tower = (x0: number, len: number, y: number, seg: SegmentDef): number => {
    const rise = seg.rise ?? 32;
    const top = y - rise;
    const floor = seg.bough ? T.BOUGH : T.CASTLE;
    const wall = seg.bough ? T.BOUGH : T.WARD;
    flat(x0, len, y, floor, wall);
    back(x0, top - 7, len, rise + 7, seg.bough ? 0x14100c : 0x201e29);
    rect(x0, top - 7, len, 1, wall);
    rect(x0, top - 6, 1, rise + 1 + 1, wall);
    rect(x0, y - 4, 1, 4, T.AIR); // doorway in
    rect(x0 + len - 1, top - 6, 1, rise + 6, wall);
    rect(x0 + len - 1, top - 5, 1, 5, T.AIR); // doorway out, at the top floor
    const garrison = seg.garrison ?? [];
    const spawns: LevelSpawn[] = [];
    let n = 0;
    for (let py = y - 4; py > top; py -= 4, n++) {
      const left = n % 2 === 0;
      const px = left ? x0 + 1 : x0 + len - 10;
      rect(px, py, 9, 1, floor);
      torch(left ? px + 2 : px + 6, py - 3);
      if (garrison[n]) spawns.push({ id: garrison[n], tx: px + 4, ty: py });
    }
    rect(x0 + 1, top, len - 2, 1, floor); // top floor
    // the top floor must be reachable from the last platform: leave a hole above it
    const last = n - 1;
    const holeAtRight = last % 2 !== 0;
    rect(holeAtRight ? x0 + len - 11 : x0 + 2, top, 8, 1, T.AIR);
    if (spawns.length) events.push({ tx: x0 + 1, wave: spawns });
    return top;
  };

  /** an open square: walls behind, stakes and a gallows you can stand on */
  const square = (x0: number, len: number, y: number): number => {
    flat(x0, len, y, T.COBBLE, T.STONE);
    back(x0, y - 16, len, 16, 0x2a2420);
    for (let x = x0 + 5; x < x0 + len - 4; x += 8) { rect(x, y - 4, 1, 4, T.STAKE); set(x, y - 5, T.TORCH); }
    const mid = x0 + Math.floor(len / 2);
    rect(mid - 3, y - 2, 2, 2, T.CRATE);
    cask(mid + 12, y);
    brazier(mid + 15, y);
    rect(mid + 1, y - 5, 8, 1, T.WOOD);
    return y;
  };

  /** the sewer: walkways, deep channels, and a siphon where the ceiling dips below the water */
  const sewer = (x0: number, len: number, y: number): number => {
    const ceil = y - 9;
    back(x0, ceil, len, h - ceil, 0x10181a);
    let x = x0;
    let siphon = false;
    while (x < x0 + len) {
      const walk = Math.min(x0 + len - x, 12 + Math.floor(rand() * 6));
      flat(x, walk, y, T.SEWER, T.SEWER);
      rect(x, 0, walk, ceil, T.SEWER);
      if (walk > 8) torch(x + 4, y - 4);
      x += walk;
      if (x + 16 > x0 + len) continue;
      const pool = 10 + Math.floor(rand() * 5);
      for (let px = x; px < x + pool; px++) {
        floorAt(px, y + 6, T.SEWER, T.SEWER);
        rect(px, y, 1, 6, T.WATER);
        rect(px, 0, 1, ceil, T.SEWER);
        // every other pool, the ceiling dips under the waterline: hold your breath
        if (siphon && px > x + 2 && px < x + pool - 3) rect(px, 0, 1, y + 2, T.SEWER);
      }
      siphon = !siphon;
      x += pool;
    }
    return y;
  };

  const castleHall = (x0: number, len: number, y: number, ceil = 13): number => {
    flat(x0, len, y, T.CASTLE, T.WARD);
    back(x0, y - ceil, len, ceil, 0x201e29);
    rect(x0, 0, len, y - ceil, T.WARD);
    for (let x = x0 + 4; x < x0 + len - 3; x += 9) torch(x, y - 5);
    return y;
  };

  const gallery = (x0: number, len: number, y: number): number => {
    castleHall(x0, len, y, 16);
    for (let x = x0 + 8; x < x0 + len - 8; x += 15) {
      rect(x, y - 3, 3, 3, T.CASTLE); // plinths to vault
      rect(x + 5, y - 7, 6, 1, T.CASTLE); // balconies
      hung(x + 11, y - 15, y - 6);
    }
    return y;
  };

  const dungeon = (x0: number, len: number, y: number): number => {
    castleHall(x0, len, y, 9);
    for (let x = x0 + 10; x < x0 + len - 12; x += 13) {
      // burning pitch: 3-4 wide, always jumpable under the low ceiling
      const n = 3 + Math.floor(rand() * 2);
      for (let i = 0; i < n; i++) { set(x + i, y, T.LAVA); set(x + i, y + 1, T.LAVA); }
      for (let i = 6; i < 11; i += 2) rect(x + i, y - 5, 1, 5, T.BARS);
      cask(x - 3, y);
    }
    return y;
  };

  /** steps down through living stone */
  const descent = (x0: number, len: number, y0: number, seg: SegmentDef): number => {
    const drop = seg.rise ?? 16;
    const steps = Math.max(1, Math.round(drop / 3));
    const run = Math.floor(len / steps);
    let y = y0;
    for (let x = x0, i = 0; x < x0 + len; x += run, i++) {
      const n = Math.min(run, x0 + len - x);
      flat(x, n, y, T.FLESH, T.FLESH);
      back(x, y - 14, n, 14, 0x1c060d);
      rect(x, 0, n, Math.max(0, y - 14), T.FLESH);
      if (i < steps - 1) y += 3;
    }
    return y;
  };

  const dais = (x0: number, len: number, y: number): number => {
    flat(x0, len, y, T.FLESH, T.FLESH);
    back(x0, y - 22, len, 22, 0x14040a);
    rect(x0, 0, len, y - 22, T.FLESH);
    rect(x0 + len - 1, y - 22, 1, 22, T.BARRICADE);
    barrier = { tx: x0 + len - 1, y0: y - 22, y1: y };
    flat(x0 + 24, 22, y - 3, T.FLESH, T.FLESH); // the raised floor they stand on
    return y;
  };

  /** tents, wagons, mud and everything that burns */
  const camp = (x0: number, len: number, y0: number): number => {
    for (let x = x0; x < x0 + len; x++) floorAt(x, y0, (x - x0) % 23 > 17 ? T.MUD : T.GRASS, T.DIRT);
    for (let x = x0 + 6; x < x0 + len - 10; x += 15) {
      // a tent: canvas you walk through, and which goes up at a touch
      for (let row = 0; row < 6; row++) { const half = row + 1; rect(x + 5 - half + 1, y0 - 6 + row, half * 2, 1, T.CANVAS); }
      rect(x + 11, y0 - 2, 2, 2, T.CRATE);
      cask(x + 8, y0);
      brazier(x + 13, y0);
    }
    return y0;
  };

  /** a stake wall: climb the ladder, or burn or break your way through */
  const palisade = (x0: number, len: number, y0: number): number => {
    flat(x0, len, y0, T.GRASS, T.DIRT);
    const wx = x0 + Math.floor(len / 2);
    rect(wx, y0 - 10, 2, 10, T.PALISADE);
    rect(wx - 1, y0 - 11, 1, 11, T.LADDER);
    // down the other side
    rect(wx + 2, y0 - 11, 1, 11, T.LADDER);
    cask(wx - 5, y0);
    brazier(wx - 8, y0);
    return y0;
  };

  /** trees close together, brush to hide in, mud in the low places */
  const forest = (x0: number, len: number, y0: number, webs = false): number => {
    let y = y0;
    for (let x = x0; x < x0 + len; x++) {
      if ((x - x0) % 11 === 10) y = Math.max(y0 - 3, Math.min(y0 + 3, y + (rand() < 0.5 ? -1 : 1)));
      floorAt(x, y, (x - x0) % 29 > 24 ? T.MUD : T.GRASS, T.DIRT);
      if ((x - x0) % 9 === 4) {
        const n = 6 + Math.floor(rand() * 4);
        for (let i = 1; i <= n; i++) set(x, y - i, T.TRUNK);
        for (let dx = -3; dx <= 3; dx++) for (let dy = -n - 3; dy <= -n + 1; dy++) if (Math.abs(dx) + Math.abs(dy + n + 1) < 5) set(x + dx, y + dy, T.LEAVES);
      } else if ((x - x0) % 7 < 3) set(x, y - 1, T.BRUSH);
      if ((x - x0) % 31 === 17) cask(x, y);
      if (webs && (x - x0) % 19 < 4) for (let i = 1; i <= 4; i++) if (tiles[(y - i) * w + x] === T.AIR) set(x, y - i, T.WEB);
    }
    return y;
  };

  /** inside the great trees: floors of living bough, and webs to wade or burn */
  const nest = (x0: number, len: number, y: number): number => {
    flat(x0, len, y, T.BOUGH, T.BOUGH);
    back(x0, y - 14, len, 14, 0x14100c);
    rect(x0, 0, len, y - 14, T.BOUGH);
    for (let x = x0 + 6; x < x0 + len - 4; x++) if ((x - x0) % 15 < 5) for (let i = 1; i <= 5; i++) set(x, y - i, T.WEB);
    for (let x = x0 + 13; x < x0 + len - 6; x += 22) { cask(x, y); brazier(x + 2, y); }
    return y;
  };

  /** a road packed with pilgrims: they don't care who you are, and you can get lost among them */
  const crowd = (x0: number, len: number, y: number): number => {
    flat(x0, len, y, T.MUD, T.DIRT);
    for (let x = x0 + 4; x < x0 + len - 3; x++) if ((x - x0) % 16 < 7) { set(x, y - 1, T.BRUSH); set(x, y - 2, T.BRUSH); }
    for (let x = x0 + 12; x < x0 + len - 8; x += 24) brazier(x, y);
    return y;
  };

  /** a bare hilltop, with room to be surrounded */
  const hill = (x0: number, len: number, y: number): number => {
    flat(x0, len, y, T.GRASS, T.DIRT);
    return y;
  };

  /** an open field up to a stone wall, ladders against it, and a wall-walk on top */
  const siege = (x0: number, len: number, y0: number, seg: SegmentDef): number => {
    const rise = seg.rise ?? 12;
    const field = 16;
    flat(x0, field, y0, T.MUD, T.DIRT);
    rect(x0 + 4, y0 - 2, 2, 2, T.CRATE);
    const wx = x0 + field;
    const topY = y0 - rise;
    flat(wx, len - field, topY, T.CASTLE, T.CASTLE);
    back(wx, topY - 6, len - field, 6, 0x302a26);
    rect(wx - 1, topY - 1, 1, rise + 1, T.LADDER);
    for (let x = wx + 5; x < x0 + len - 6; x += 12) { cask(x, topY); brazier(x + 3, topY); }
    for (let x = wx + 2; x < x0 + len - 3; x += 7) set(x, topY - 5, T.TORCH);
    return topY;
  };

  /** a pass between rock walls: nothing to do but hold it, and everything you can use is here */
  const pass = (x0: number, len: number, y0: number): number => {
    flat(x0, len, y0, T.MUD, T.DIRT);
    back(x0, y0 - 30, len, 30, 0x17110d);
    for (let x = x0; x < x0 + len; x++) if ((x - x0) % 9 < 3) set(x, y0 - 1, T.BRUSH);
    for (let x = x0 + 8; x < x0 + len - 8; x += 13) { cask(x, y0); brazier(x + 4, y0); }
    for (let x = x0 + 14; x < x0 + len - 12; x += 22) {
      for (let i = 1; i <= 16; i++) set(x, y0 - i, T.TRUNK); // dead trunks with loads of rock roped to them
      set(x - 1, y0 - 16, T.TRUNK); set(x + 1, y0 - 16, T.TRUNK); set(x + 2, y0 - 16, T.TRUNK);
      hung(x + 1, y0 - 15, y0 - 8);
    }
    return y0;
  };

  /** down in the rocks: wet ledges and fast brown water between them */
  const gorge = (x0: number, len: number, y0: number): number => {
    back(x0, y0 - 30, len, 30, 0x12150f);
    let x = x0;
    while (x < x0 + len) {
      const walk = Math.min(x0 + len - x, 13 + Math.floor(rand() * 8));
      flat(x, walk, y0, T.MUD, T.STONE);
      for (let i = 2; i < walk - 2; i += 7) set(x + i, y0 - 1, T.BRUSH);
      x += walk;
      if (x + 10 > x0 + len) continue;
      const pool = 5 + Math.floor(rand() * 3);
      for (let px = x; px < x + pool; px++) { floorAt(px, y0 + 6, T.STONE, T.STONE); rect(px, y0, 1, 6, T.WATER); }
      x += pool;
    }
    return y0;
  };

  /** hedges to hide in, gravel paths, and lamps that only show you to the guards */
  const garden = (x0: number, len: number, y0: number): number => {
    flat(x0, len, y0, T.COBBLE, T.STONE);
    back(x0, y0 - 18, len, 18, 0x0f1218);
    for (let x = x0 + 4; x < x0 + len - 4; x++) if ((x - x0) % 12 < 5) { set(x, y0 - 1, T.BRUSH); set(x, y0 - 2, T.BRUSH); }
    for (let x = x0 + 10; x < x0 + len - 4; x += 16) { set(x, y0 - 1, T.AIR); set(x, y0 - 2, T.AIR); brazier(x, y0); }
    return y0;
  };

  /** a ship's deck: masts to climb, yards to stand on, cargo on ropes. `open` keeps it clear for a fight */
  const deck = (x0: number, len: number, y0: number, seg: SegmentDef): number => {
    flat(x0, len, y0, T.DECK, T.DECK);
    for (let x = x0 + 12; x < x0 + len - 12; x += 26) {
      for (let dy = 1; dy <= 13; dy++) set(x, y0 - dy, T.LADDER);
      for (let dx = -4; dx <= 4; dx++) if (dx) set(x + dx, y0 - 13, T.DECK);
      set(x, y0 - 14, T.TORCH);
      if (seg.open) continue;
      cask(x - 6, y0);
      hung(x + 4, y0 - 12, y0 - 6);
      if (x + 13 < x0 + len - 6) { set(x + 13, y0 - 1, T.CRATE); set(x + 14, y0 - 1, T.CRATE); }
    }
    return y0;
  };

  /** hulks the tide has lifted, a jump apart, with the black water between them */
  const wreck = (x0: number, len: number, y0: number): number => {
    let x = x0;
    let stern = false;
    while (x < x0 + len) {
      const n = Math.min(x0 + len - x, 12 + Math.floor(rand() * 8));
      flat(x, n, y0, T.DECK, T.DECK);
      if (n >= 14) set(x + 5, y0 - 1, T.ROTTEN);
      // every other hulk has its stern still up, and you have to go over it
      if (stern && n >= 14) { rect(x + n - 5, y0 - 3, 4, 3, T.DECK); for (let i = x + n - 5; i < x + n - 1; i++) surface[i] = y0 - 3; }
      stern = !stern;
      x += n;
      if (x + 8 > x0 + len) continue;
      const gap = 3 + Math.floor(rand() * 2);
      for (let px = x; px < x + gap; px++) { floorAt(px, y0 + 8, T.STONE, T.STONE); rect(px, y0 + 2, 1, 6, T.WATER); }
      x += gap;
    }
    return y0;
  };

  /** the inside of something: ribs, and pools that burn */
  const gullet = (x0: number, len: number, y0: number): number => {
    flat(x0, len, y0, T.FLESH, T.FLESH);
    back(x0, y0 - 11, len, 11, 0x2a0a10);
    rect(x0, 0, len, y0 - 11, T.FLESH);
    for (let x = x0 + 6; x < x0 + len - 4; x += 9) rect(x, y0 - 11, 1, 5, T.BOUGH);
    for (let x = x0 + 14; x < x0 + len - 8; x += 19) { rect(x, y0, 3, 1, T.LAVA); }
    return y0;
  };

  /** barrels to the roof, and a door at the far end that only opens when they've gone up */
  const cellar = (x0: number, len: number, y: number): number => {
    castleHall(x0, len, y, 12);
    for (let x = x0 + 10; x < x0 + len - 8; x += 7) cask(x, y);
    for (let x = x0 + 14; x < x0 + len - 8; x += 21) brazier(x, y);
    rect(x0 + len - 1, y - 12, 1, 12, T.BARRICADE);
    barrier = { tx: x0 + len - 1, y0: y - 12, y1: y };
    return y;
  };

  /** the king's cellar: bars, a low roof, and always a little further down */
  const cells = (x0: number, len: number, y0: number): number => {
    let y = y0;
    for (let x = x0; x < x0 + len; x += 18) {
      const n = Math.min(18, x0 + len - x);
      flat(x, n, y, T.CASTLE, T.WARD);
      back(x, y - 8, n, 8, 0x120f14);
      rect(x, 0, n, y - 8, T.WARD);
      for (let i = 2; i < n - 1; i += 2) if ((i + 4) % 10 > 3) rect(x + i, y - 8, 1, 8, T.BARS);
      if (n > 8) torch(x + 8, y - 5);
      if (x + n < x0 + len) y += 2;
    }
    return y;
  };

  /** Bram's ore: rock close overhead, loads of it on old ropes, and lamp oil for the dark */
  const mine = (x0: number, len: number, y0: number): number => {
    let y = y0;
    let x = x0;
    while (x < x0 + len) {
      const n = Math.min(x0 + len - x, 16 + Math.floor(rand() * 7));
      flat(x, n, y, T.STONE, T.STONE);
      back(x, y - 10, n, 10, 0x15110d);
      for (let cx = x; cx < x + n; cx++) {
        rect(cx, 0, 1, y - 10, T.STONE);
        const vein = rand();
        if (vein < 0.2) set(cx, y - 11, vein < 0.08 ? T.IRON : T.COPPER);
      }
      torch(x + 3, y - 5);
      if (n >= 14) {
        hung(x + 7, y - 9, y - 4);
        brazier(x + n - 3, y);
        cask(x + n - 6, y);
      }
      x += n;
      if (x < x0 + len) y = Math.max(y0 - 4, Math.min(y0 + 4, y + (rand() < 0.5 ? -2 : 2)));
    }
    return y;
  };

  /** a working yard: a roof to walk under, a fire that's always lit, and stock against the walls */
  const smithy = (x0: number, len: number, y: number): number => {
    flat(x0, len, y, T.COBBLE, T.STONE);
    const n = Math.min(26, len - 10);
    back(x0 + 6, y - 12, n, 12, 0x2a1c14);
    rect(x0 + 6, y - 13, n, 1, T.WOOD);
    for (const wx of [x0 + 6, x0 + 5 + n]) rect(wx, y - 13, 1, 8, T.WOOD); // doorways: 5 tiles open at floor level
    brazier(x0 + 12, y);
    torch(x0 + 20, y - 5);
    rect(x0 + 2, y - 2, 2, 2, T.CRATE);
    cask(x0 + n + 8, y);
    return y;
  };

  /** the floor of the Black Noon: nowhere to stand that isn't someone */
  const slaughter = (x0: number, len: number, y: number): number => {
    flat(x0, len, y, T.FLESH, T.FLESH);
    back(x0, y - 30, len, 30, 0x1c060d);
    rect(x0, 0, len, y - 30, T.FLESH);
    for (let x = x0 + 7; x < x0 + len - 5; x += 11) rect(x, y - 7, 1, 7, T.STAKE); // ribs, or what's left of the banners
    return y;
  };

  const arenaPiece = (x0: number, len: number, y: number, seg: SegmentDef): number => {
    const tx = x0 + len - 1;
    if (seg.open) {
      flat(x0, len, y, seg.deck ? T.DECK : T.COBBLE, seg.deck ? T.DECK : T.STONE);
      // it stays a fair fight: something at each end to use against them
      cask(x0 + 8, y); cask(x0 + len - 9, y);
      rect(tx, y - 17, 1, 17, T.WARD);
      arena = { x0, x1: tx, floorY: y, wall: { tx, y0: y - 17, y1: y } };
      return y;
    }
    castleHall(x0, len, y, 17);
    rect(tx, y - 17, 1, 17, T.WARD);
    arena = { x0, x1: tx, floorY: y, wall: { tx, y0: y - 17, y1: y } };
    return y;
  };

  // ---- the run ----

  let y = def.startY;
  flat(0, INTRO_W, y, T.WARD, T.WARD);
  const entrance = { tx: 6, ty: y - 1 };
  rect(3, y - 3, 2, 3, T.PORTAL);

  let x = INTRO_W;
  for (const seg of def.segments) {
    const y0 = y;
    switch (seg.kind) {
      case 'road': y = road(x, seg.len, y); break;
      case 'inn': y = inn(x, seg.len, y); break;
      case 'street': y = street(x, seg.len, y); break;
      case 'rooftops': y = rooftops(x, seg.len, y, T.ROOF, T.PLASTER); break;
      case 'rampart': y = rooftops(x, seg.len, y, T.CASTLE, T.WARD); break;
      case 'tower': y = tower(x, seg.len, y, seg); break;
      case 'square': y = square(x, seg.len, y); break;
      case 'sewer': y = sewer(x, seg.len, y); break;
      case 'gallery': y = gallery(x, seg.len, y); break;
      case 'dungeon': y = dungeon(x, seg.len, y); break;
      case 'hall': y = castleHall(x, seg.len, y); break;
      case 'descent': y = descent(x, seg.len, y, seg); break;
      case 'dais': y = dais(x, seg.len, y); break;
      case 'arena': y = arenaPiece(x, seg.len, y, seg); break;
      case 'camp': y = camp(x, seg.len, y); break;
      case 'palisade': y = palisade(x, seg.len, y); break;
      case 'forest': y = forest(x, seg.len, y, seg.webs); break;
      case 'nest': y = nest(x, seg.len, y); break;
      case 'hill': y = hill(x, seg.len, y); break;
      case 'crowd': y = crowd(x, seg.len, y); break;
      case 'siege': y = siege(x, seg.len, y, seg); break;
      case 'pass': y = pass(x, seg.len, y); break;
      case 'gorge': y = gorge(x, seg.len, y); break;
      case 'garden': y = garden(x, seg.len, y); break;
      case 'cellar': y = cellar(x, seg.len, y); break;
      case 'cells': y = cells(x, seg.len, y); break;
      case 'mine': y = mine(x, seg.len, y); break;
      case 'smithy': y = smithy(x, seg.len, y); break;
      case 'slaughter': y = slaughter(x, seg.len, y); break;
      case 'deck': y = deck(x, seg.len, y, seg); break;
      case 'wreck': y = wreck(x, seg.len, y); break;
      case 'gullet': y = gullet(x, seg.len, y); break;
    }
    for (const sc of seg.scenery ?? []) {
      const sx = x + sc.at;
      scenery.push({ key: sc.key, tx: sx, ty: surface[sx] - (sc.rise ?? 0) });
    }
    for (const e of seg.events ?? []) {
      const tx = x + e.at;
      if (e.omen) {
        const ox = tx + 3;
        const oy = surface[ox] - (e.rise ?? 0);
        set(ox, oy - 1, T.OLDSTONE);
        set(ox, oy - 2, T.OLDSTONE);
        omens.push({ id: e.omen, tx: ox, ty: oy - 1 });
      }
      const ev: LevelEvent = { ...e, tx, wave: undefined };
      if (e.wave) {
        const ahead = tx + 16;
        ev.wave = e.wave.map((id, i) => {
          const sx = Math.min(x + seg.len - 2, ahead + i * 3);
          return { id, tx: sx, ty: surface[sx] };
        });
        if (e.hold) ev.holdX = Math.min(x + seg.len - 1, ahead + e.wave.length * 3 + 2);
      }
      if (e.horde) ev.hordeBars = [x + e.horde.barLeft, x + e.horde.barRight];
      if (e.npc) {
        const nx = tx + (e.npcOffset ?? 8);
        ev.npcAt = { tx: nx, ty: surface[nx] ?? y0 };
      }
      events.push(ev);
    }
    x += seg.len;
  }

  // the way out
  flat(x, EXIT_W, y, T.WARD, T.WARD);
  const exit = { tx: x + 5, ty: y - 3 };
  rect(exit.tx, exit.ty, 2, 3, T.EXIT);

  // the bounds: nothing leaves the level sideways
  for (const wx of [0, 1, w - 2, w - 1]) rect(wx, 0, 1, h, T.WARD);

  events.sort((a, b) => a.tx - b.tx);
  return {
    seed, w, h, tiles, surface, chapter: id, spawn: entrance, entrance, exit, arena, backdrops, barrier, events, props, scenery, omens,
  };
}
