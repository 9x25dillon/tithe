import { LIQUIDS, T, isSolid } from '../realm/tiles';
import type { World } from '../realm/worldGen';

/**
 * A static route check used by the regression suite: can someone with Ysra's
 * jump walk from `from` to `to`? Conservative by design: it models a hop as
 * 4 tiles up over up to 3 across (5 across at 2 up or less), with
 * clearance for a 3-tile-tall body, so "reachable" here means comfortably so.
 * Barricades given in `open` count as open (a held wave's bar, the dais).
 */
const JUMP_UP = 4;
const JUMP_ACROSS = 5;
const BODY = 3;

export function reachable(world: World, from: { tx: number; ty: number }, open: (tx: number, ty: number) => boolean = () => false): Uint8Array {
  const { w, h, tiles } = world;
  const solidAt = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || (isSolid(tiles[y * w + x]) && !open(x, y));
  const clear = (x: number, y: number) => { for (let i = 0; i < BODY; i++) if (solidAt(x, y - i)) return false; return true; };
  const hurts = (x: number, y: number) => tiles[y * w + x] === T.LAVA;
  const wet = (x: number, y: number) => LIQUIDS.includes(tiles[y * w + x]) && tiles[y * w + x] === T.WATER;
  const seen = new Uint8Array(w * h);
  const queue: [number, number][] = [];
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h || seen[y * w + x] || !clear(x, y) || hurts(x, y)) return;
    seen[y * w + x] = 1;
    queue.push([x, y]);
  };
  /** falls straight down from (x, y) to where it lands */
  const land = (x: number, y: number) => {
    let fy = y;
    while (fy + 1 < h && !solidAt(x, fy + 1) && !wet(x, fy)) fy++;
    push(x, fy);
  };
  push(from.tx, from.ty);
  while (queue.length) {
    const [x, y] = queue.pop()!;
    if (tiles[y * w + x] === T.LADDER || (y > 0 && tiles[(y - 1) * w + x] === T.LADDER) || tiles[(y + 1) * w + x] === T.LADDER) {
      // on a ladder you go up and down freely, and step off at either side
      for (const [dx, dy] of [[0, -1], [0, 1], [1, 0], [-1, 0]]) if (!solidAt(x + dx, y + dy) && clear(x + dx, y + dy)) push(x + dx, y + dy);
    }
    const swimming = wet(x, y);
    if (swimming) {
      // swim anywhere the water and a body's clearance allow, and breach upward
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) push(x + dx, y + dy);
      for (let dy = 1; dy <= JUMP_UP; dy++) {
        if (!clear(x, y - dy)) break;
        for (const dx of [-3, -2, -1, 0, 1, 2, 3]) if (clear(x + dx, y - dy) && solidAt(x + dx, y - dy + 1)) push(x + dx, y - dy);
      }
      continue;
    }
    if (!solidAt(x, y + 1)) { land(x, y); continue; }
    for (const dir of [-1, 1]) {
      // walk, stepping off ledges
      if (clear(x + dir, y)) land(x + dir, y);
      // level or falling hops
      for (let dx = 1; dx <= JUMP_ACROSS; dx++) {
        if (!clear(x + dir * dx, y - 1) && !clear(x + dir * dx, y)) break;
        if (clear(x + dir * dx, y - 2)) land(x + dir * dx, y - 2);
      }
      // climbing hops: straight up to the top of the jump, then across
      for (let up = 1; up <= JUMP_UP; up++) {
        if (!clear(x, y - up)) break;
        // ~5.4 tiles across at the top of a 4-tile rise, more below it
        for (let dx = 0; dx <= (up <= 2 ? 5 : up === 3 ? 4 : 3); dx++) {
          let free = true;
          for (let i = 1; i <= dx; i++) if (!clear(x + dir * i, y - up)) { free = false; break; }
          if (!free) break;
          if (solidAt(x + dir * dx, y - up + 1)) push(x + dir * dx, y - up);
        }
      }
    }
  }
  return seen;
}

export function canReach(world: World, from: { tx: number; ty: number }, to: { tx: number; ty: number }, open?: (tx: number, ty: number) => boolean): boolean {
  const seen = reachable(world, from, open);
  for (let y = to.ty - 3; y <= to.ty + 3; y++) for (let x = to.tx - 1; x <= to.tx + 1; x++) {
    if (x >= 0 && y >= 0 && x < world.w && y < world.h && seen[y * world.w + x]) return true;
  }
  return false;
}
