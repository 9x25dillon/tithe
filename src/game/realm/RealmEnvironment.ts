import { WIDTH } from '../config';
import Phaser from 'phaser';
import { T, isSolid } from './tiles';
import {
  BLAST_DAMAGE, BLAST_RADIUS_PX, BREAKS_ON_BLOW, CONJURED_FIRE, BREAKS_ON_HEAVY, BURNS_IN_LEVELS, BURNS_OVERWORLD, FIRE_DPS_PLAYER, FIRE_TICK_MS, GUST_FORCE,
  LOAD_DAMAGE, MAX_FIRE_CELLS, OIL_SPILL_TILES, RAIN_BURN_SCALE, ROLL_DAMAGE, ROTTEN_GIVES_MS, type BurnRule, type Element, type Weather,
} from './elements';
import type { ItemId } from './items';

const TILE = 16;
const FRONT_SPEED = 135;
const FLAME_STEP_PX = 22;
const GALE_MS = 1400;
const RAISED_MS = 6000;
const RAISED_H = 4;
const FLOOD_H = 7;
const FLOOD_DAMAGE = 12;

/** the small things hidden in crates */
const CRATE_LOOT: { item: ItemId; n: number }[] = [
  { item: 'bolt', n: 3 }, { item: 'wood', n: 2 }, { item: 'herb', n: 1 }, { item: 'gel', n: 1 }, { item: 'copper', n: 1 }, { item: 'torch', n: 2 },
];

export interface PropSpec {
  kind: 'cask' | 'load';
  tx: number;
  ty: number;
  /** load: the rope tiles that hold it */
  rope?: { tx: number; y0: number; y1: number };
  /** load: its width in tiles */
  w?: number;
}

/** what can be hurt, as far as the world is concerned */
export interface Victim {
  sprite: Phaser.Physics.Arcade.Sprite;
  burn: number;
}

export interface EnvHost {
  level: boolean;
  tile: (tx: number, ty: number) => number;
  setTile: (tx: number, ty: number, id: number) => void;
  world: () => { w: number; h: number };
  layer: () => Phaser.Tilemaps.TilemapLayer;
  player: () => Phaser.Physics.Arcade.Sprite;
  enemies: () => Victim[];
  hurtVictim: (v: Victim, damage: number, dir: number) => void;
  bossHit: (damage: number, x: number, y: number) => void;
  hurtPlayer: (damage: number, fromX: number) => void;
  burnPlayer: (damage: number) => void;
  grant: (item: ItemId, n: number, at: { x: number; y: number }) => void;
  protects: (tx: number, ty: number) => boolean;
  shake: (ms: number, intensity: number) => void;
  burst: (x: number, y: number, color: number, n: number, speed?: number) => void;
  float: (x: number, y: number, text: string, color: string) => void;
}

interface FireCell { index: number; tx: number; ty: number; ms: number; rule: BurnRule; flame: Phaser.GameObjects.Image }

interface Prop {
  kind: 'cask' | 'load';
  sprite: Phaser.Physics.Arcade.Sprite;
  spec: PropSpec;
  /** a cask has been struck and is on the move */
  rolling: boolean;
  falling: boolean;
  hit: Set<unknown>;
  collider?: Phaser.Physics.Arcade.Collider;
}

/**
 * The living world of a level or the road: burning cells, casks and hung loads,
 * weather, gusts, the fire front. Owns its visuals; the scene just feeds it blows.
 */
export class RealmEnvironment {
  private scene: Phaser.Scene;
  private host: EnvHost;
  private burns: Record<number, BurnRule>;
  readonly fires = new Map<number, FireCell>();
  private fireTimer = 0;
  private props: Prop[] = [];
  private rotting = new Map<number, number>();
  private specs: PropSpec[] = [];
  weather: Weather;
  private drops: Phaser.GameObjects.Rectangle[] = [];
  /** -1, 0 or 1: which way the air is moving right now */
  wind = 0;
  private windy: boolean;
  private gustTimer = 3000;
  private galeMs = 0;
  private raised = new Map<number, { tile: number; ms: number }>();
  private front?: { x: number; speed: number; flames: Phaser.GameObjects.Image[]; flood: boolean; col: number; drowned: { tx: number; ty: number }[] };
  /** broken and burned this visit, for tests and records */
  readonly tally = { broken: 0, burned: 0, blasts: 0, loads: 0 };

  constructor(scene: Phaser.Scene, host: EnvHost, opts: { weather?: Weather; windy?: boolean; props?: PropSpec[] }) {
    this.scene = scene;
    this.host = host;
    this.burns = host.level ? BURNS_IN_LEVELS : BURNS_OVERWORLD;
    this.weather = opts.weather ?? 'none';
    this.windy = !!opts.windy;
    this.specs = opts.props ?? [];
    for (const spec of this.specs) this.addProp(spec);
    if (this.weather !== 'none') this.buildWeather();
  }

  // ---------------- the verbs ----------------

  /** The one door a spell will use in Part III. Today only fire, water and wind reach it. */
  apply(element: Element, tx: number, ty: number): void {
    if (element === 'fire') { if (!this.ignite(tx, ty)) this.conjure(tx, ty); }
    else if (element === 'water') {
      const c = this.fires.get(this.index(tx, ty));
      if (c) this.extinguish(c);
      if (this.host.tile(tx, ty) === T.LAVA) this.host.setTile(tx, ty, T.CASTLE); // pitch goes hard, and you can walk on it
    } else if (element === 'earth') this.raise(tx, ty);
    else if (element === 'wind') this.wind = tx === 0 ? 0 : Math.sign(tx);
  }

  private index(tx: number, ty: number): number { return ty * this.host.world().w + tx; }

  ignite(tx: number, ty: number): boolean {
    const id = this.host.tile(tx, ty);
    const rule = this.burns[id];
    const index = this.index(tx, ty);
    if (!rule || this.fires.has(index) || this.fires.size >= 70 || this.host.protects(tx, ty)) return false;
    const flame = this.scene.add.image((tx + 0.5) * TILE, (ty + 1) * TILE, 'fx_fire').setOrigin(0.5, 1).setDepth(11).setAlpha(0.95);
    this.fires.set(index, { index, tx, ty, ms: rule.ms, rule, flame });
    return true;
  }

  /** a flame on nothing at all: it lights what it touches, then it's gone */
  private conjure(tx: number, ty: number): void {
    const index = this.index(tx, ty);
    if (this.host.tile(tx, ty) !== T.AIR || this.fires.has(index) || this.fires.size >= MAX_FIRE_CELLS || this.host.protects(tx, ty)) return;
    const flame = this.scene.add.image((tx + 0.5) * TILE, (ty + 1) * TILE, 'fx_fire').setOrigin(0.5, 1).setDepth(11).setAlpha(0.95);
    this.fires.set(index, { index, tx, ty, ms: CONJURED_FIRE.ms, rule: CONJURED_FIRE, flame });
  }

  /** stone stands up out of the floor here, for a while: a wall, a step, or something to stop a flood. Never on the road: it would be saved. */
  private raise(tx: number, ty: number): void {
    if (!this.host.level) return;
    const floor = this.floorBelow(tx, ty) + 1;
    for (let i = 1; i <= RAISED_H; i++) {
      const y = floor - i;
      if (this.host.tile(tx, y) !== T.AIR && this.host.tile(tx, y) !== T.WATER) break;
      this.raised.set(this.index(tx, y), { tile: this.host.tile(tx, y), ms: RAISED_MS });
      this.host.setTile(tx, y, T.RAISED);
    }
    for (const v of this.host.enemies()) {
      if (Math.abs(v.sprite.x - (tx + 0.5) * TILE) < TILE * 1.5 && Math.abs(v.sprite.y - floor * TILE) < TILE * 4) (v.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, -420);
    }
  }

  private updateRaised(dt: number): void {
    const { w } = this.host.world();
    for (const [index, r] of this.raised) {
      r.ms -= dt;
      if (r.ms > 0) continue;
      this.raised.delete(index);
      if (this.host.tile(index % w, Math.floor(index / w)) === T.RAISED) this.host.setTile(index % w, Math.floor(index / w), r.tile);
    }
  }

  /** a conjured gale: casks roll, and every flame leans its way for a while */
  gale(x: number, y: number, dir: number, range: number): void {
    this.wind = dir;
    this.galeMs = GALE_MS;
    for (const p of this.props) {
      const ahead = (p.sprite.x - x) * dir;
      if (p.kind === 'cask' && !p.rolling && ahead > 0 && ahead < range && Math.abs(p.sprite.y - y) < 50) this.roll(p, dir, 340);
    }
  }

  /** set light to whatever burns around a point */
  igniteAround(x: number, y: number, radius = 1): void {
    const cx = Math.floor(x / TILE);
    const cy = Math.floor(y / TILE);
    for (let dx = -radius; dx <= radius; dx++) for (let dy = -radius; dy <= radius; dy++) this.ignite(cx + dx, cy + dy);
  }

  private extinguish(c: FireCell): void {
    c.flame.destroy();
    this.fires.delete(c.index);
    this.host.burst(c.flame.x, c.flame.y - 8, 0x6b7280, 2, 30);
  }

  /** lit by anything that carries flame: a thrown blade through a brazier, say */
  isFlame(tx: number, ty: number): boolean {
    const id = this.host.tile(tx, ty);
    return id === T.BRAZIER || id === T.TORCH || id === T.LAVA || this.fires.has(this.index(tx, ty));
  }

  /** a swing or heavy blow landing on the world */
  strike(x: number, y: number, range: number, dir: number, heavy: boolean): void {
    const r = Math.ceil(range / TILE);
    const cx = Math.floor(x / TILE);
    const cy = Math.floor(y / TILE);
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      const tx = cx + dx;
      const ty = cy + dy;
      if (Math.hypot((tx + 0.5) * TILE - x, (ty + 0.5) * TILE - y) > range || Math.sign((tx + 0.5) * TILE - this.host.player().x) === -dir) continue;
      const id = this.host.tile(tx, ty);
      if (BREAKS_ON_BLOW.includes(id) || (heavy && BREAKS_ON_HEAVY.includes(id))) this.breakTile(tx, ty, id);
      else if (id === T.ROPE) this.cutRope(tx, ty);
      else if (id === T.BRAZIER) this.tipBrazier(tx, ty, dir);
    }
    for (const p of [...this.props]) {
      if (p.kind !== 'cask' || Math.hypot(p.sprite.x - x, p.sprite.y - 8 - y) > range + 10) continue;
      if (p.rolling) this.blast(p);
      else this.roll(p, dir || Math.sign(p.sprite.x - this.host.player().x) || 1, heavy ? 340 : 220);
    }
  }

  private breakTile(tx: number, ty: number, id: number): void {
    this.host.setTile(tx, ty, T.AIR);
    this.tally.broken++;
    const at = { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
    this.host.burst(at.x, at.y, id === T.ROTTEN ? 0x54452d : 0x8f6a3a, 6, 80);
    if (id === T.CRATE && Math.random() < 0.6) {
      const loot = CRATE_LOOT[Math.floor(Math.random() * CRATE_LOOT.length)];
      this.host.grant(loot.item, loot.n, at);
    }
  }

  private tipBrazier(tx: number, ty: number, dir: number): void {
    this.host.setTile(tx, ty, T.AIR);
    const floor = this.floorBelow(tx + dir, ty);
    this.host.burst((tx + 0.5) * TILE, (ty + 0.5) * TILE, 0xf97316, 8, 90);
    // coals spill: whatever burns on either side of where they land catches
    for (let i = -1; i <= 2; i++) { this.ignite(tx + dir * i, floor); this.ignite(tx + dir * i, floor - 1); this.ignite(tx + dir * i, floor + 1); }
  }

  private floorBelow(tx: number, ty: number): number {
    const { h } = this.host.world();
    for (let y = ty; y < h - 1; y++) if (isSolid(this.host.tile(tx, y + 1))) return y;
    return ty;
  }

  private cutRope(tx: number, ty: number): void {
    const prop = this.props.find((p) => p.kind === 'load' && p.spec.rope?.tx === tx && ty >= p.spec.rope.y0 && ty < p.spec.rope.y1);
    this.clearRope(prop, tx, ty);
    if (prop) this.drop(prop);
  }

  private clearRope(prop: Prop | undefined, tx: number, ty: number): void {
    if (prop?.spec.rope) { for (let y = prop.spec.rope.y0; y < prop.spec.rope.y1; y++) if (this.host.tile(tx, y) === T.ROPE) this.host.setTile(tx, y, T.AIR); }
    else this.host.setTile(tx, ty, T.AIR);
  }

  // ---------------- casks and loads ----------------

  private addProp(spec: PropSpec): void {
    const texture = spec.kind === 'cask' ? 'prop_cask' : 'prop_load';
    const sprite = this.scene.physics.add.sprite((spec.tx + (spec.w ?? 1) / 2) * TILE, (spec.ty + (spec.kind === 'cask' ? 1 : 0)) * TILE, texture).setOrigin(0.5, spec.kind === 'cask' ? 1 : 0).setDepth(7);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false).setImmovable(true);
    const prop: Prop = { kind: spec.kind, sprite, spec, rolling: false, falling: false, hit: new Set() };
    if (spec.kind === 'cask') {
      body.setAllowGravity(true).setGravityY(1200).setImmovable(false);
      prop.collider = this.scene.physics.add.collider(sprite, this.host.layer());
    }
    this.props.push(prop);
  }

  private roll(p: Prop, dir: number, speed: number): void {
    p.rolling = true;
    p.hit.clear();
    (p.sprite.body as Phaser.Physics.Arcade.Body).setVelocityX(dir * speed).setBounce(0);
  }

  /** a load falls where it hangs */
  private drop(p: Prop): void {
    if (p.falling) return;
    p.falling = true;
    this.tally.loads++;
    const body = p.sprite.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(false).setAllowGravity(true).setGravityY(1500);
    p.collider = this.scene.physics.add.collider(p.sprite, this.host.layer());
  }

  private removeProp(p: Prop): void {
    this.props = this.props.filter((q) => q !== p);
    p.collider?.destroy();
    p.sprite.destroy();
  }

  private spill(x: number, y: number): void {
    const cx = Math.floor(x / TILE);
    const floor = this.floorBelow(cx, Math.floor((y - 4) / TILE));
    for (let dx = -OIL_SPILL_TILES; dx <= OIL_SPILL_TILES; dx++) {
      const fy = this.floorBelow(cx + dx, floor - 1);
      if (Math.abs(fy - floor) <= 1 && this.host.tile(cx + dx, fy) === T.AIR) this.host.setTile(cx + dx, fy, T.OIL);
    }
  }

  /** a cask goes up: oil everywhere, and it's all on fire */
  /** the crossbow's heavy shot: it bursts on whatever it hits, and it doesn't hurt her */
  cannonBlast(x: number, y: number, damage: number): void {
    this.host.burst(x, y, 0xf97316, 14, 150);
    this.host.shake(180, 0.008);
    const ring = this.scene.add.ellipse(x, y, 30, 30, 0xfbbf24, 0.65).setDepth(12);
    this.scene.tweens.add({ targets: ring, scaleX: 4, scaleY: 4, alpha: 0, duration: 240, onComplete: () => ring.destroy() });
    for (const v of [...this.host.enemies()]) {
      if (Math.hypot(v.sprite.x - x, v.sprite.y - 16 - y) < BLAST_RADIUS_PX) this.host.hurtVictim(v, damage, v.sprite.x < x ? -1 : 1);
    }
    this.host.bossHit(damage, x, y);
    this.igniteAround(x, y, 1);
  }

  blast(p: Prop): void {
    const { x, y } = p.sprite;
    this.removeProp(p);
    this.tally.blasts++;
    this.spill(x, y);
    const cy = y - 8;
    this.host.burst(x, cy, 0xf97316, 14, 150);
    this.host.shake(180, 0.008);
    const ring = this.scene.add.ellipse(x, cy, 30, 30, 0xfbbf24, 0.65).setDepth(12);
    this.scene.tweens.add({ targets: ring, scaleX: 5, scaleY: 5, alpha: 0, duration: 260, onComplete: () => ring.destroy() });
    for (const v of [...this.host.enemies()]) {
      if (Math.hypot(v.sprite.x - x, v.sprite.y - 16 - cy) < BLAST_RADIUS_PX) { v.burn = Math.max(v.burn, 1800); this.host.hurtVictim(v, BLAST_DAMAGE, Math.sign(v.sprite.x - x) || 1); }
    }
    this.host.bossHit(BLAST_DAMAGE, x, cy);
    const pl = this.host.player();
    if (Math.hypot(pl.x - x, pl.y - 20 - cy) < BLAST_RADIUS_PX) this.host.hurtPlayer(Math.round(BLAST_DAMAGE / 2), x);
    this.igniteAround(x, cy, 2);
    const floor = this.floorBelow(Math.floor(x / TILE), Math.floor(cy / TILE));
    for (let dx = -OIL_SPILL_TILES; dx <= OIL_SPILL_TILES; dx++) this.ignite(Math.floor(x / TILE) + dx, floor);
    // other casks in reach go with it
    for (const q of [...this.props]) if (q.kind === 'cask' && Math.hypot(q.sprite.x - x, q.sprite.y - y) < BLAST_RADIUS_PX) this.scene.time.delayedCall(90, () => { if (this.props.includes(q)) this.blast(q); });
  }

  casksLeft(): number {
    return this.props.filter((p) => p.kind === 'cask').length;
  }

  /** a thrown blade or bolt arriving; flaming ones set things alight. True if it hit something that stops it. */
  boltAt(x: number, y: number, flaming: boolean): boolean {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (this.host.tile(tx, ty) === T.ROPE) this.cutRope(tx, ty);
    if (flaming) this.ignite(tx, ty);
    for (const p of [...this.props]) {
      if (p.kind === 'cask' && Math.abs(p.sprite.x - x) < 12 && Math.abs(p.sprite.y - 11 - y) < 20) {
        if (flaming) this.blast(p); else this.roll(p, Math.sign(p.sprite.x - this.host.player().x) || 1, 220);
        return true;
      }
    }
    return false;
  }

  /** a step on rotten boards starts them going */
  stepOn(tx: number, ty: number): void {
    if (this.host.tile(tx, ty) !== T.ROTTEN) return;
    const index = this.index(tx, ty);
    if (!this.rotting.has(index)) this.rotting.set(index, ROTTEN_GIVES_MS);
  }

  // ---------------- the fire front ----------------

  startFront(tx: number, flood = false, speed = FRONT_SPEED): void {
    this.endFront();
    const flames: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < 8; i++) flames.push(this.scene.add.image(tx * TILE, 0, 'fx_fire').setOrigin(0.5, 1).setDepth(12).setScale(2.4).setTint(flood ? 0x2f5f6f : 0xffffff));
    this.front = { x: tx * TILE, speed, flames, flood, col: tx, drowned: [] };
  }

  endFront(): void {
    for (const f of this.front?.flames ?? []) f.destroy();
    this.front = undefined;
  }

  get frontX(): number | undefined { return this.front?.x; }

  /** dying rewinds the fire: it stays behind wherever you start again */
  resetFront(tx: number): void {
    const f = this.front;
    if (!f) return;
    f.x = (tx - 16) * TILE;
    f.col = tx - 16;
    // the water goes back with it, or she'd come back to life drowning
    f.drowned = f.drowned.filter((d) => {
      if (d.tx <= f.col) return true;
      if (this.host.tile(d.tx, d.ty) === T.WATER) this.host.setTile(d.tx, d.ty, T.AIR);
      return false;
    });
  }

  // ---------------- every frame ----------------

  update(dt: number, inRain: (tx: number, ty: number) => boolean): void {
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      this.fireTimer = FIRE_TICK_MS;
      this.tickFires(inRain);
    }
    this.flicker();
    this.updateProps();
    this.updateRot(dt);
    this.updateWeather(dt);
    this.updateFront(dt);
    this.updateGusts(dt);
    this.updateRaised(dt);
  }

  private tickFires(inRain: (tx: number, ty: number) => boolean): void {
    for (const c of [...this.fires.values()]) {
      const rained = inRain(c.tx, c.ty);
      c.ms -= FIRE_TICK_MS * (rained ? RAIN_BURN_SCALE : 1);
      if (this.host.tile(c.tx, c.ty - 1) === T.WATER || this.host.tile(c.tx, c.ty + 1) === T.WATER) c.ms = 0;
      // fire climbs, and leans with the wind
      if (!rained && this.fires.size < MAX_FIRE_CELLS) {
        for (const [dx, dy, bias] of [[0, -1, 1.6], [-1, 0, this.wind < 0 ? 1.8 : this.wind > 0 ? 0.3 : 1], [1, 0, this.wind > 0 ? 1.8 : this.wind < 0 ? 0.3 : 1], [0, 1, 0.5]] as const) {
          const rule = this.burns[this.host.tile(c.tx + dx, c.ty + dy)];
          if (rule && Math.random() < rule.catches * bias * 0.35) this.ignite(c.tx + dx, c.ty + dy);
        }
      }
      if (c.ms <= 0) {
        const id = this.host.tile(c.tx, c.ty);
        if (this.burns[id]) { this.host.setTile(c.tx, c.ty, c.rule.into); this.tally.burned++; }
        this.dropRopeLoad(c.tx, c.ty, id);
        c.flame.destroy();
        this.fires.delete(c.index);
      }
    }
    // standing in it
    const pl = this.host.player();
    const ptx = Math.floor(pl.x / TILE);
    for (const y of [pl.y - 4, pl.y - 24]) if (this.fires.has(this.index(ptx, Math.floor(y / TILE)))) { this.host.burnPlayer((FIRE_DPS_PLAYER * FIRE_TICK_MS) / 1000 * 2); break; }
    for (const v of [...this.host.enemies()]) {
      const vtx = Math.floor(v.sprite.x / TILE);
      if (this.fires.has(this.index(vtx, Math.floor((v.sprite.y - 4) / TILE))) || this.fires.has(this.index(vtx, Math.floor((v.sprite.y - 20) / TILE)))) v.burn = Math.max(v.burn, 1500);
    }
  }

  /** a rope burning through drops what it holds, same as a blade would */
  private dropRopeLoad(tx: number, ty: number, id: number): void {
    if (id !== T.ROPE) return;
    const prop = this.props.find((p) => p.kind === 'load' && p.spec.rope?.tx === tx && ty >= p.spec.rope.y0 && ty < p.spec.rope.y1);
    if (prop) { this.clearRope(prop, tx, ty); this.drop(prop); }
  }

  private flicker(): void {
    const t = this.scene.time.now;
    for (const c of this.fires.values()) c.flame.setScale(1 + Math.sin(t / 70 + c.index) * 0.14, 1 + Math.sin(t / 55 + c.index * 2) * 0.22);
  }

  private updateProps(): void {
    const { h } = this.host.world();
    for (const p of [...this.props]) {
      const body = p.sprite.body as Phaser.Physics.Arcade.Body;
      if (p.sprite.y > h * TILE + 40) { this.removeProp(p); continue; }
      if (p.kind === 'cask') {
        if (this.isFlame(Math.floor(p.sprite.x / TILE), Math.floor((p.sprite.y - 6) / TILE))) { this.blast(p); continue; }
        if (!p.rolling) { body.setVelocityX(0); continue; }
        p.sprite.angle += body.velocity.x / 12;
        const dir = Math.sign(body.velocity.x);
        for (const v of [...this.host.enemies()]) {
          if (!p.hit.has(v) && Math.abs(v.sprite.x - p.sprite.x) < 22 && Math.abs(v.sprite.y - p.sprite.y) < 30) { p.hit.add(v); this.host.hurtVictim(v, ROLL_DAMAGE, dir || 1); }
        }
        if (body.blocked.left || body.blocked.right || Math.abs(body.velocity.x) < 20) this.blastOrStop(p);
      } else if (p.falling) {
        for (const v of [...this.host.enemies()]) {
          if (!p.hit.has(v) && Math.abs(v.sprite.x - p.sprite.x) < p.sprite.width / 2 + 8 && Math.abs(v.sprite.y - 20 - p.sprite.y - 12) < 34) { p.hit.add(v); this.host.hurtVictim(v, LOAD_DAMAGE, Math.sign(v.sprite.x - p.sprite.x) || 1); }
        }
        const pl = this.host.player();
        if (!p.hit.has(pl) && Math.abs(pl.x - p.sprite.x) < p.sprite.width / 2 + 2 && Math.abs(pl.y - 20 - p.sprite.y - 12) < 26 && body.velocity.y > 80) { p.hit.add(pl); this.host.hurtPlayer(Math.round(LOAD_DAMAGE / 2), p.sprite.x); }
        if (body.blocked.down) {
          this.host.shake(160, 0.007);
          this.host.burst(p.sprite.x, p.sprite.y + 18, 0x8b8378, 10, 120);
          this.host.bossHit(LOAD_DAMAGE, p.sprite.x, p.sprite.y);
          this.removeProp(p);
        }
      }
    }
  }

  /** a cask that hits something bursts and spills; one that just runs out stops where it is */
  private blastOrStop(p: Prop): void {
    const body = p.sprite.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.left || body.blocked.right) {
      const { x, y } = p.sprite;
      this.removeProp(p);
      this.spill(x, y);
      this.host.burst(x, y - 8, 0x2a2410, 8, 80);
    } else {
      p.rolling = false;
      body.setVelocityX(0);
    }
  }

  private updateRot(dt: number): void {
    for (const [index, ms] of this.rotting) {
      const left = ms - dt;
      if (left > 0) { this.rotting.set(index, left); continue; }
      this.rotting.delete(index);
      const { w } = this.host.world();
      const tx = index % w;
      const ty = Math.floor(index / w);
      if (this.host.tile(tx, ty) === T.ROTTEN) this.breakTile(tx, ty, T.ROTTEN);
    }
  }

  private updateGusts(dt: number): void {
    if (this.galeMs > 0) {
      this.galeMs -= dt;
      if (this.galeMs <= 0) this.wind = 0;
      return;
    }
    if (!this.windy) return;
    this.gustTimer -= dt;
    if (this.gustTimer > 0) return;
    if (this.wind === 0) { this.wind = Math.random() < 0.5 ? -1 : 1; this.gustTimer = 1500; }
    else { this.wind = 0; this.gustTimer = 2800 + Math.random() * 2600; }
  }

  /** what a gust does to anything in the air, in px/s² */
  gust(): number {
    return this.wind * GUST_FORCE;
  }

  private updateFront(dt: number): void {
    const f = this.front;
    if (!f) return;
    const pl = this.host.player();
    const ahead = Math.floor((f.x + TILE) / TILE);
    const row = Math.floor(pl.y / TILE);
    // only stone in the way holds back water; nothing holds back fire
    let held = false;
    if (f.flood) for (let y = row - FLOOD_H; y <= row + 2; y++) if (this.host.tile(ahead, y) === T.RAISED) held = true;
    if (!held) f.x += (f.speed * dt) / 1000;
    const cx = Math.floor(f.x / TILE);
    f.flames.forEach((flame, i) => {
      flame.setPosition(f.x - 8 + Math.sin(this.scene.time.now / 90 + i) * 6, pl.y + 60 - i * FLAME_STEP_PX * 2);
      flame.setScale(2.2 + Math.sin(this.scene.time.now / 60 + i * 2) * 0.4);
    });
    if (f.flood) {
      if (cx > f.col) {
        f.col = cx;
        const floor = this.floorBelow(cx, row - 8) + 1;
        for (let i = 1; i <= FLOOD_H; i++) if (this.host.tile(cx, floor - i) === T.AIR) { this.host.setTile(cx, floor - i, T.WATER); f.drowned.push({ tx: cx, ty: floor - i }); }
      }
      if (pl.x < f.x) this.host.hurtPlayer(FLOOD_DAMAGE, f.x);
      return;
    }
    for (let dy = -10; dy <= 6; dy++) this.ignite(cx, Math.floor(pl.y / TILE) + dy);
    if (pl.x < f.x) this.host.hurtPlayer(16, f.x);
    for (const v of [...this.host.enemies()]) if (v.sprite.x < f.x) v.burn = Math.max(v.burn, 1500);
  }

  // ---------------- weather ----------------

  /** the story changing the air */
  setWeather(weather: Weather): void {
    if (weather === this.weather) return;
    for (const d of this.drops) d.destroy();
    this.drops = [];
    this.weather = weather;
    if (weather !== 'none') this.buildWeather();
  }

  private buildWeather(): void {
    const n = this.weather === 'rain' ? 46 : 30;
    const color = this.weather === 'rain' ? 0x9db4c8 : this.weather === 'snow' ? 0xf1f5f9 : 0x57534e;
    for (let i = 0; i < n; i++) {
      const r = this.scene.add.rectangle(Math.random() * WIDTH, Math.random() * 540, this.weather === 'rain' ? 1 : 2, this.weather === 'rain' ? 12 : 2, color, this.weather === 'rain' ? 0.5 : 0.75)
        .setScrollFactor(0).setDepth(48);
      this.drops.push(r);
    }
  }

  private updateWeather(dt: number): void {
    if (!this.drops.length) return;
    const fall = this.weather === 'rain' ? 0.75 : this.weather === 'snow' ? 0.07 : 0.05;
    const drift = this.wind * (this.weather === 'rain' ? 0.25 : 0.2);
    this.drops.forEach((d, i) => {
      d.y += fall * dt;
      d.x += (drift + (this.weather === 'rain' ? 0 : Math.sin(this.scene.time.now / 700 + i) * 0.03)) * dt;
      if (d.y > 545) { d.y = -10; d.x = Math.random() * WIDTH; }
      if (d.x > 970) d.x = -5;
      if (d.x < -10) d.x = 965;
    });
  }

  /** the light from everything burning */
  lights(): { x: number; y: number; r: number }[] {
    const out: { x: number; y: number; r: number }[] = [];
    let n = 0;
    for (const c of this.fires.values()) if (n++ % 2 === 0) out.push({ x: c.flame.x, y: c.flame.y - 8, r: 70 });
    if (this.front) out.push({ x: this.front.x, y: this.host.player().y - 30, r: 260 });
    return out;
  }

  /** dying puts everything back the way it was, except what's gone for good */
  onRespawn(): void {
    for (const c of [...this.fires.values()]) { c.flame.destroy(); this.fires.delete(c.index); }
    this.rotting.clear();
  }
}
