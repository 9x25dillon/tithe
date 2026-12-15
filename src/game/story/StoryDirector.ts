import { T, isSolid } from '../realm/tiles';
import type { LevelEvent, LevelSpawn, LevelWorld } from './levelGen';
import type { EraId, Mood } from './chapters';
import type { RealmEnemyId } from '../realm/realmEnemies';
import type { Element } from '../realm/elements';

/** the level's runtime needs from the scene */
export interface DirectorHost {
  world: LevelWorld;
  playerTx: () => number;
  /** spawns one wave enemy; returns a handle that `alive` understands */
  spawn: (s: LevelSpawn) => unknown;
  alive: (handle: unknown) => boolean;
  scene: (id: string, done: () => void) => void;
  removeNpc: (texture: string) => void;
  checkpoint: (tx: number) => void;
  npc: (texture: string, tx: number, ty: number) => void;
  tile: (tx: number, ty: number) => number;
  setTile: (tx: number, ty: number, id: number) => void;
  rubble: () => void;
  mood: (m: Mood) => void;
  becomes: (era: EraId) => void;
  learn: (element: Element) => void;
  giveCoat: () => void;
  give: (items: NonNullable<LevelEvent['give']>) => void;
  closeSpell: (element: Element) => void;
  spare: (s: NonNullable<LevelEvent['spare']>, tx: number) => void;
  hush: () => void;
  blaze: (tx: number, n: number) => void;
  startFront: (tx: number, flood?: boolean) => void;
  endFront: () => void;
  resetFront: (tx: number) => void;
  addAllies: (a: NonNullable<LevelEvent['allies']>, tx: number) => void;
  dismissAllies: () => void;
  /** anyone in this level who has seen her */
  anyAlerted: () => boolean;
  bellRings: (ids: RealmEnemyId[]) => void;
  casks: () => { blasts: number; left: number };
}

/** how long someone has to live, having seen you, before the bell goes */
const BELL_MS = 3000;

interface Horde {
  def: NonNullable<LevelEvent['horde']>;
  bars: { tx: number; ty: number }[];
  barCols: [number, number];
  alive: unknown[];
  slain: number;
  timer: number;
}

interface Hold {
  tiles: { tx: number; ty: number }[];
  enemies: unknown[];
}

const RUBBLE_EVERY_MS = 620;

/**
 * Fires a level's events as the player crosses their columns, holds the way
 * shut behind `hold` waves, and re-arms what lies past the last checkpoint
 * when the player dies.
 */
export class StoryDirector {
  private fired = new Set<LevelEvent>();
  private holds: Hold[] = [];
  private lastCheckpoint = 0;
  private rubbleOn = false;
  private rubbleTimer = 0;
  host: DirectorHost;
  horde?: Horde;
  private bell?: { ids: RealmEnemyId[]; heard: number; rung: boolean };
  private goal?: { e: LevelEvent; run: () => void };

  constructor(host: DirectorHost) {
    this.host = host;
  }

  get holdsOpen(): number { return this.holds.length; }

  update(dt: number): void {
    const tx = this.host.playerTx();
    for (const e of this.host.world.events) {
      if (e.tx > tx) break;
      if (!this.fired.has(e)) {
        this.fired.add(e);
        this.fire(e);
        // one scene at a time: the rest wait for it to close
        if (e.scene) return;
      }
    }
    this.updateHorde(dt);
    this.updateBell(dt);
    if (this.goal) {
      const { blasts, left } = this.host.casks();
      // with nothing left to burn, what's burned will have to do
      if (blasts >= (this.goal.e.goal ?? 0) || left === 0) {
        const { e, run } = this.goal;
        this.goal = undefined;
        if (e.goalScene) this.host.scene(e.goalScene, run);
        else run();
      }
    }
    for (const hold of [...this.holds]) {
      if (hold.enemies.some((h) => this.host.alive(h))) continue;
      this.release(hold);
    }
    if (this.rubbleOn) {
      this.rubbleTimer -= dt;
      if (this.rubbleTimer <= 0) {
        this.rubbleTimer = RUBBLE_EVERY_MS;
        this.host.rubble();
      }
    }
  }

  private updateBell(dt: number): void {
    const b = this.bell;
    if (!b || b.rung) return;
    b.heard = this.host.anyAlerted() ? b.heard + dt : 0;
    if (b.heard >= BELL_MS) {
      b.rung = true;
      this.host.bellRings(b.ids);
    }
  }

  private updateHorde(dt: number): void {
    const h = this.horde;
    if (!h) return;
    const before = h.alive.length;
    h.alive = h.alive.filter((a) => this.host.alive(a));
    h.slain += before - h.alive.length;
    if (h.slain >= h.def.count) {
      for (const t of h.bars) this.host.setTile(t.tx, t.ty, T.AIR);
      this.horde = undefined;
      return;
    }
    h.timer -= dt;
    if (h.timer > 0 || h.alive.length >= h.def.cap || h.slain + h.alive.length >= h.def.count) return;
    h.timer = 420;
    const id = h.def.pool[Math.floor(Math.random() * h.def.pool.length)];
    const tx = Math.random() < 0.5 ? h.barCols[0] + 2 : h.barCols[1] - 2;
    h.alive.push(this.host.spawn({ id, tx, ty: this.host.world.surface[tx], aware: true }));
  }

  private startHorde(e: LevelEvent): void {
    const def = e.horde!;
    const barCols = e.hordeBars!;
    const bars: Horde['bars'] = [];
    for (const col of barCols) {
      const floor = this.host.world.surface[col];
      for (let ty = floor - 1; ty >= Math.max(0, floor - 30); ty--) if (!isSolid(this.host.tile(col, ty))) { this.host.setTile(col, ty, T.BARRICADE); bars.push({ tx: col, ty }); }
    }
    this.horde = { def, bars, barCols, alive: [], slain: 0, timer: 500 };
  }

  private release(hold: Hold): void {
    for (const t of hold.tiles) this.host.setTile(t.tx, t.ty, T.AIR);
    this.holds = this.holds.filter((h) => h !== hold);
  }

  private fire(e: LevelEvent): void {
    if (e.checkpoint) {
      this.lastCheckpoint = e.tx;
      this.host.checkpoint(e.tx);
    }
    if (e.npc && e.npcAt) this.host.npc(e.npc, e.npcAt.tx, e.npcAt.ty);
    const enemies = (e.wave ?? []).map((s) => this.host.spawn(s));
    if (e.holdX !== undefined && enemies.length) {
      const tiles: Hold['tiles'] = [];
      const floor = this.host.world.surface[e.holdX];
      for (let ty = floor - 1; ty >= floor - 14 && ty >= 0; ty--) {
        // furniture at floor level is built around; the first solid tile above the bar ends it
        if (isSolid(this.host.tile(e.holdX, ty))) { if (tiles.length) break; continue; }
        this.host.setTile(e.holdX, ty, T.BARRICADE);
        tiles.push({ tx: e.holdX, ty });
      }
      this.holds.push({ tiles, enemies });
    }
    if (e.rubble) this.rubbleOn = true;
    if (e.endFront) this.host.endFront();
    if (e.dismiss) this.host.dismissAllies();
    if (e.allies) this.host.addAllies(e.allies, e.tx);
    if (e.bell) this.bell = { ids: e.bell, heard: 0, rung: false };
    if (e.horde) this.startHorde(e);
    const afterScene = () => {
      const b = this.host.world.barrier;
      if (e.open && b) for (let ty = b.y0; ty < b.y1; ty++) this.host.setTile(b.tx, ty, T.AIR);
      if (e.vanish) this.host.removeNpc(e.vanish);
      if (e.mood) this.host.mood(e.mood);
      if (e.becomes) this.host.becomes(e.becomes);
      if (e.learn) this.host.learn(e.learn);
      if (e.coat) this.host.giveCoat();
      if (e.give) this.host.give(e.give);
      if (e.closes) this.host.closeSpell(e.closes);
      if (e.spare) this.host.spare(e.spare, e.tx);
      if (e.hush) this.host.hush();
      if (e.blaze) this.host.blaze(e.tx - e.blaze, e.blaze);
      if (e.front) this.host.startFront(e.tx - 18, e.flood);
    };
    if (e.goal) {
      this.goal = { e, run: afterScene };
      if (e.scene) this.host.scene(e.scene, () => {});
      return;
    }
    if (e.scene) this.host.scene(e.scene, afterScene);
    else afterScene();
  }

  /** dying: holds open, and everything past the last checkpoint happens again (scenes don't replay) */
  onRespawn(): void {
    for (const hold of [...this.holds]) this.release(hold);
    this.rubbleOn = false;
    this.host.resetFront(this.lastCheckpoint);
    // the dead stay counted, by the quarter-hundred: nobody should hold that pass twice over
    if (this.horde) {
      this.horde.slain = Math.floor(this.horde.slain / 25) * 25;
      this.horde.alive = [];
    }
    for (const e of this.host.world.events) {
      if (!this.fired.has(e)) continue;
      if (e.rubble && e.tx <= this.lastCheckpoint) this.rubbleOn = true;
      if (e.tx > this.lastCheckpoint && e.wave) this.fired.delete(e);
    }
  }
}
