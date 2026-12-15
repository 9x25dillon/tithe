import Phaser from 'phaser';
import type { RealmEnemyId } from './realmEnemies';

/**
 * The defaulters and the rest of what the story fights. Each is a small state machine driven through a narrow
 * context (where the player is, how to spawn hazards and minions, the arena
 * bounds) so RealmScene only owns the plumbing.
 *
 *   Serpent Baron  slither -> coil -> lunge -> spent (open to hits, +50%);
 *                  spits a venom fan from half health; calls two hunters at half
 *   Duelists       stalk -> windup -> lunge -> recover (open to hits, +50%). Some parry from the front
 *                  until they've struck, some shake the floor as they land. Thane and Harrow can't be
 *                  beaten: their fights end by script, at a health floor or after you've survived long enough.
 *   The Almoner    hover (out of reach, bolts land) -> dive -> spent on the floor (open, +50%); calls the Flock at 2/3 and 1/3
 *   Mire Assessor  crawl -> rear -> slam (acid waves along the floor) -> stuck (open, +50%);
 *                  his front is armoured unless stuck; sheds spawn at 2/3 and 1/3 health
 */
export type BossId = 'tithetaker' | 'gibbet' | 'carrion' | 'bellmaw' | 'baron' | 'count' | 'dunmore' | 'champion' | 'emeric' | 'thane' | 'harrow' | 'corven' | 'vasht' | 'thane_true' | 'varrick' | 'forfeit' | 'almoner' | 'sett' | 'assayer' | 'weighed' | 'chancellor' | 'guest' | 'brannoc_quay' | 'seaarm' | 'seaarm2' | 'seahead' | 'kesh' | 'keshgrown' | 'brannoc_last' | 'chancellor_fall' | 'thane_man';

export interface BossDef {
  id: BossId;
  name: string;
  texture: string;
  hp: number;
  contactDamage: number;
  /** the fight ends, by script, at this fraction of its health */
  floor?: number;
  /** the fight ends, by script, once you've lasted this long */
  surviveMs?: number;
  /** the first fight she has: she can't go down in it, and that's where the rage comes from */
  unlosable?: boolean;
  /** how much it takes to break its stance; by default a fifth of its health */
  poise?: number;
  /** a crawler's children, when it sheds them, and what's said as it does */
  brood?: RealmEnemyId;
  broodLine?: string;
  /** what it says, or does, when it gets up at half health with worse in mind */
  roar?: string;
}

/** how a duelist fights */
export interface DuelistDef {
  walk: number;
  reach: number;
  windupMs: number;
  lungeSpeed: number;
  lungeMs: number;
  recoverMs: number;
  /** turns aside blows from the front unless it's just struck */
  parries: boolean;
  /** its landing sends a shock along the floor both ways */
  shock: boolean;
  /** how many in a row before it stops to recover */
  flurry: number;
  /** at half health and again at a quarter it calls these to it */
  pack?: RealmEnemyId;
}

export const DUELISTS: Partial<Record<BossId, DuelistDef>> = {
  tithetaker: { walk: 85, reach: 200, windupMs: 560, lungeSpeed: 520, lungeMs: 340, recoverMs: 1250, parries: false, shock: true, flurry: 2 },
  carrion: { walk: 95, reach: 220, windupMs: 520, lungeSpeed: 560, lungeMs: 360, recoverMs: 1100, parries: true, shock: false, flurry: 3, pack: 'crawler' },
  dunmore: { walk: 75, reach: 150, windupMs: 620, lungeSpeed: 340, lungeMs: 340, recoverMs: 1500, parries: false, shock: false, flurry: 1 },
  champion: { walk: 80, reach: 180, windupMs: 560, lungeSpeed: 420, lungeMs: 380, recoverMs: 1300, parries: false, shock: true, flurry: 1 },
  emeric: { walk: 130, reach: 170, windupMs: 380, lungeSpeed: 500, lungeMs: 260, recoverMs: 1150, parries: true, shock: false, flurry: 2 },
  thane: { walk: 145, reach: 210, windupMs: 300, lungeSpeed: 560, lungeMs: 290, recoverMs: 800, parries: true, shock: false, flurry: 3 },
  corven: { walk: 110, reach: 180, windupMs: 420, lungeSpeed: 470, lungeMs: 300, recoverMs: 1050, parries: true, shock: false, flurry: 2 },
  vasht: { walk: 70, reach: 210, windupMs: 680, lungeSpeed: 460, lungeMs: 460, recoverMs: 1500, parries: false, shock: true, flurry: 2 },
  thane_true: { walk: 155, reach: 230, windupMs: 320, lungeSpeed: 600, lungeMs: 300, recoverMs: 1000, parries: true, shock: false, flurry: 3 },
  sett: { walk: 165, reach: 230, windupMs: 300, lungeSpeed: 640, lungeMs: 300, recoverMs: 900, parries: true, shock: false, flurry: 3 },
  assayer: { walk: 60, reach: 170, windupMs: 700, lungeSpeed: 420, lungeMs: 320, recoverMs: 1500, parries: false, shock: false, flurry: 1, pack: 'penitent' },
  chancellor: { walk: 120, reach: 320, windupMs: 300, lungeSpeed: 720, lungeMs: 320, recoverMs: 600, parries: true, shock: false, flurry: 3 },
  varrick: { walk: 135, reach: 240, windupMs: 460, lungeSpeed: 620, lungeMs: 340, recoverMs: 1300, parries: false, shock: true, flurry: 2, pack: 'hound' },
  forfeit: { walk: 110, reach: 300, windupMs: 460, lungeSpeed: 640, lungeMs: 420, recoverMs: 650, parries: false, shock: true, flurry: 2 },
  kesh: { walk: 110, reach: 200, windupMs: 440, lungeSpeed: 540, lungeMs: 320, recoverMs: 1100, parries: true, shock: false, flurry: 2 },
  brannoc_last: { walk: 105, reach: 280, windupMs: 500, lungeSpeed: 620, lungeMs: 400, recoverMs: 1200, parries: false, shock: true, flurry: 2 },
  chancellor_fall: { walk: 125, reach: 280, windupMs: 400, lungeSpeed: 640, lungeMs: 300, recoverMs: 1200, parries: true, shock: true, flurry: 2 },
  thane_man: { walk: 100, reach: 190, windupMs: 520, lungeSpeed: 460, lungeMs: 300, recoverMs: 1300, parries: false, shock: false, flurry: 1 },
  guest: { walk: 95, reach: 190, windupMs: 480, lungeSpeed: 500, lungeMs: 320, recoverMs: 1300, parries: false, shock: false, flurry: 2 },
  brannoc_quay: { walk: 105, reach: 280, windupMs: 500, lungeSpeed: 600, lungeMs: 400, recoverMs: 1100, parries: false, shock: true, flurry: 2 },
  harrow: { walk: 100, reach: 300, windupMs: 500, lungeSpeed: 620, lungeMs: 420, recoverMs: 700, parries: false, shock: true, flurry: 2 },
};

export const BOSSES: Record<BossId, BossDef> = {
  tithetaker: { id: 'tithetaker', name: 'The Tithe-Taker', texture: 'boss_tithetaker', hp: 900, contactDamage: 15, roar: 'It opens its chest. Something inside is counting.' },
  gibbet: { id: 'gibbet', name: 'The Gibbet Mother', texture: 'boss_gibbet', hp: 1300, contactDamage: 18, roar: 'All of them open their eyes at once.' },
  carrion: { id: 'carrion', name: 'The Carrion Knight', texture: 'boss_carrion', hp: 1400, contactDamage: 18, roar: 'The crows come out of him all together, and go back in.' },
  bellmaw: { id: 'bellmaw', name: 'The Bell-Maw', texture: 'boss_bellmaw', hp: 2200, contactDamage: 24, brood: 'crawler', broodLine: 'The bell tolls. Its congregation gets up.', roar: 'The bell rings by itself, and keeps ringing.' },
  baron: { roar: 'He sheds the last of the man like a skin.', id: 'baron', name: 'The Serpent Baron', texture: 'boss_baron', hp: 1100, contactDamage: 16, unlosable: true },
  count: { roar: 'The face splits, and a smaller face is underneath.', id: 'count', name: 'The Mire Assessor', texture: 'boss_count', hp: 1600, contactDamage: 22 },
  dunmore: { id: 'dunmore', name: 'Dunmore', texture: 'boss_dunmore', hp: 260, contactDamage: 10 },
  champion: { id: 'champion', name: 'Pennick\'s Champion', texture: 'boss_champion', hp: 620, contactDamage: 16 },
  emeric: { id: 'emeric', name: 'Emeric Sael', texture: 'boss_emeric', hp: 520, contactDamage: 13 },
  thane: { id: 'thane', name: 'Garrick Thane', texture: 'boss_thane', hp: 900, contactDamage: 15, floor: 0.45 },
  corven: { id: 'corven', name: 'Sir Corven', texture: 'boss_corven', hp: 760, contactDamage: 15 },
  vasht: { roar: 'He stops guarding. He has decided to die well.', id: 'vasht', name: 'General Vasht', texture: 'boss_vasht', hp: 1250, contactDamage: 18 },
  thane_true: { id: 'thane_true', name: 'Brannoc, the Duchy\'s Champion', texture: 'boss_champion', hp: 1250, contactDamage: 16 },
  varrick: { roar: 'It goes down on all fours, and stays there.', id: 'varrick', name: 'Varrick, the First Bailiff', texture: 'boss_varrick', hp: 1200, contactDamage: 18 },
  forfeit: { id: 'forfeit', name: 'The Forfeit', texture: 'boss_harrow', hp: 9000, contactDamage: 24, surviveMs: 22_000 },
  sett: { roar: 'He laughs, and the chain on his arm goes slack.', id: 'sett', name: 'Sett', texture: 'boss_sett', hp: 1300, contactDamage: 18 },
  assayer: { id: 'assayer', name: 'The Chief Assayer', texture: 'npc_assayer', hp: 700, contactDamage: 14 },
  weighed: { roar: 'Every hand opens.', id: 'weighed', name: 'What the Assayer Weighed', texture: 'boss_weighed', hp: 2000, contactDamage: 24 },
  chancellor: { id: 'chancellor', name: 'The Chancellor', texture: 'npc_chancellor', hp: 99999, contactDamage: 22, surviveMs: 30_000 },
  almoner: { roar: 'Her wings come apart into names.', id: 'almoner', name: 'The Almoner', texture: 'boss_almoner', hp: 1500, contactDamage: 21 },
  kesh: { id: 'kesh', name: 'Kesh Adur, Emperor of the Ashkar', texture: 'boss_kesh', hp: 1000, contactDamage: 18 },
  keshgrown: { roar: 'Every face it has starts talking at once.', id: 'keshgrown', name: 'What He Spent It On', texture: 'boss_keshgrown', hp: 1100, contactDamage: 24 },
  brannoc_last: { id: 'brannoc_last', name: 'Brannoc, Out of Debt', texture: 'boss_champion', hp: 1700, contactDamage: 22 },
  chancellor_fall: { id: 'chancellor_fall', name: 'The Chancellor', texture: 'npc_chancellor', hp: 1500, contactDamage: 20 },
  thane_man: { id: 'thane_man', name: 'Garrick Thane', texture: 'boss_thane', hp: 900, contactDamage: 14 },
  seaarm: { id: 'seaarm', name: 'Something in the Water', texture: 'boss_seaarm', hp: 600, contactDamage: 20 },
  seaarm2: { id: 'seaarm2', name: 'Another Part of It', texture: 'boss_seaarm', hp: 700, contactDamage: 22 },
  seahead: { roar: 'The sea goes quiet around it.', id: 'seahead', name: 'What the Sea Keeps', texture: 'boss_seahead', hp: 1500, contactDamage: 26 },
  guest: { id: 'guest', name: 'A Guest of the House', texture: 'boss_guest', hp: 900, contactDamage: 16 },
  brannoc_quay: { id: 'brannoc_quay', name: 'Brannoc, the Chancellor\'s Sword', texture: 'boss_champion', hp: 1500, contactDamage: 22 },
  harrow: { id: 'harrow', name: 'Lord Harrow, Forfeit', texture: 'boss_harrow', hp: 9000, contactDamage: 24, surviveMs: 36_000 },
};

export interface HazardSpec {
  x: number;
  y: number;
  texture: string;
  vx: number;
  vy: number;
  damage: number;
  lifespanMs: number;
  gravity?: number;
  /** vanish on hitting rock */
  solidStops?: boolean;
}

export interface BossCtx {
  player: Phaser.Physics.Arcade.Sprite;
  /** arena in world px */
  arena: { x0: number; x1: number; floorY: number };
  hazard(spec: HazardSpec): void;
  summon(id: RealmEnemyId, x: number, y: number): void;
  shake(ms: number, intensity: number): void;
  float(x: number, y: number, text: string, color: string): void;
  announce(title: string, sub: string): void;
  /** a flash of light: something is about to land */
  glint(x: number, y: number, color?: number): void;
  later(ms: number, fn: () => void): void;
}

export interface BossState {
  def: BossDef;
  sprite: Phaser.Physics.Arcade.Sprite;
  hp: number;
  phase: string;
  timer: number;
  /** per-boss scratch: summon thresholds passed, fire timers */
  data: Record<string, number>;
}

/** where each one starts, and where it goes back to after it's been knocked off its stance */
const FIRST: Record<BossId, string> = { tithetaker: 'stalk', gibbet: 'hover', carrion: 'stalk', bellmaw: 'crawl', kesh: 'stalk', keshgrown: 'crawl', brannoc_last: 'stalk', chancellor_fall: 'stalk', thane_man: 'stalk', seaarm: 'crawl', seaarm2: 'crawl', seahead: 'hover', guest: 'stalk', brannoc_quay: 'stalk', baron: 'slither', count: 'crawl', dunmore: 'stalk', champion: 'stalk', emeric: 'stalk', thane: 'stalk', harrow: 'stalk', corven: 'stalk', vasht: 'stalk', thane_true: 'stalk', varrick: 'stalk', forfeit: 'stalk', almoner: 'hover', sett: 'stalk', assayer: 'stalk', weighed: 'hover', chancellor: 'stalk' };
const FLYERS = new Set<BossId>(['almoner', 'weighed', 'seahead', 'gibbet']);

export function createBoss(def: BossDef, sprite: Phaser.Physics.Arcade.Sprite): BossState {
  return { def, sprite, hp: def.hp, phase: FIRST[def.id], timer: 2000, data: { summons: 0, fire: 1200 } };
}

// ---------------- stance, the second wind, and the glint ----------------
//
// Every boss that can really be beaten has a stance. Blows wear it down, and it comes back if you
// let up. Break it and the boss goes down on a knee: the next blow is a critical one, and gets it up.
// At half health it stops to roar, and gets up worse: faster, with moves it was saving.

/** staggered: down on one knee, and wide open */
export const STAGGER_MS = 2400;
/** a blow on a staggered boss */
export const CRIT_MULT = 2.6;
/** how long its stance takes to come back once you've stopped pressing, and how fast */
const POISE_REGEN_DELAY_MS = 1800;
const POISE_REGEN_PER_MS = 0.07;
const ROAR_MS = 1400;

/** scripted fights, the ones that end at a health floor or a clock, don't break or get second winds */
export const fightsBack = (b: BossState) => !b.def.floor && !b.def.surviveMs;
export const maxPoise = (b: BossState) => b.def.poise ?? Math.round(Math.max(160, b.def.hp * 0.2));
export const secondWind = (b: BossState) => b.data.second === 1;

function resume(b: BossState, timer = 700): void {
  b.phase = FIRST[b.def.id];
  b.timer = timer;
  b.sprite.clearTint();
}

function stagger(b: BossState): void {
  b.phase = 'staggered';
  b.timer = STAGGER_MS;
  b.data.poise = maxPoise(b);
  b.data.broke = 1;
  b.data.chain = 0;
  b.sprite.setTint(0x8a8a94);
  const bd = b.sprite.body as Phaser.Physics.Arcade.Body;
  bd.setVelocityX(0);
  if (FLYERS.has(b.def.id)) bd.setAllowGravity(true); // it falls out of the air
}

function startRoar(b: BossState, ctx: BossCtx): void {
  b.data.second = 1;
  b.phase = 'roar';
  b.timer = ROAR_MS;
  b.data.chain = 0;
  b.sprite.setTint(0xff3b3b);
  const bd = b.sprite.body as Phaser.Physics.Arcade.Body;
  bd.setVelocityX(0);
  ctx.shake(600, 0.014);
  ctx.glint(b.sprite.x, b.sprite.y - b.sprite.height * 0.5, 0xf87171);
  if (b.def.roar) ctx.float(b.sprite.x, b.sprite.y - b.sprite.height - 20, b.def.roar, '#fca5a5');
  // the roar itself pushes out along the floor: jump it or roll through it
  ctx.later(380, () => {
    for (const dir of [-1, 1]) ctx.hazard({ x: b.sprite.x + dir * 30, y: ctx.arena.floorY - 14, texture: 'fx_shock', vx: dir * 340, vy: 0, damage: 14, lifespanMs: 1600 });
  });
}

/** the ground opens under her, one beat after it's marked */
function erupt(ctx: BossCtx, x: number, delay: number): void {
  ctx.later(delay, () => {
    const at = Phaser.Math.Clamp(x, ctx.arena.x0 + 40, ctx.arena.x1 - 40);
    ctx.hazard({ x: at, y: ctx.arena.floorY - 5, texture: 'fx_mark', vx: 0, vy: 0, damage: 0, lifespanMs: 560 });
    ctx.later(560, () => ctx.hazard({ x: at, y: ctx.arena.floorY - 28, texture: 'fx_spike', vx: 0, vy: 0, damage: 16, lifespanMs: 420 }));
  });
}

export const enraged = (b: BossState) => b.hp <= b.def.hp / 2;

/** the phases where touching the boss doesn't hurt */
export const BOSS_HARMLESS = new Set(['spent', 'stuck', 'recover', 'stalk', 'windup', 'hover', 'staggered', 'roar', 'crouch', 'erupt']);

export function updateBoss(b: BossState, ctx: BossCtx, dt: number): void {
  b.timer -= dt;
  const { player, arena } = ctx;
  const toward = player.x < b.sprite.x ? -1 : 1;
  const bd = b.sprite.body as Phaser.Physics.Arcade.Body;
  const clampX = (x: number) => Phaser.Math.Clamp(x, arena.x0 + 48, arena.x1 - 48);

  if (fightsBack(b)) {
    b.data.sinceHit = (b.data.sinceHit ?? 0) + dt;
    if (b.data.poise === undefined) b.data.poise = maxPoise(b);
    if (b.data.sinceHit > POISE_REGEN_DELAY_MS && b.phase !== 'staggered') b.data.poise = Math.min(maxPoise(b), b.data.poise + dt * POISE_REGEN_PER_MS);
  }
  // a duelist's pack answers at half and a quarter, roar or no roar
  const pack = DUELISTS[b.def.id]?.pack;
  if (pack && b.hp <= b.def.hp / (b.data.summons === 0 ? 2 : 4) && b.data.summons < 2) {
    b.data.summons += 1;
    ctx.float(b.sprite.x, b.sprite.y - 90, 'TO ME!', '#fde047');
    for (const dir of [-1, 1]) ctx.summon(pack, Phaser.Math.Clamp(b.sprite.x + dir * 200, ctx.arena.x0 + 48, ctx.arena.x1 - 48), ctx.arena.floorY);
  }
  if (b.phase === 'staggered' || b.phase === 'roar') {
    bd.setVelocityX(0);
    if (b.timer <= 0) resume(b, b.phase === 'roar' ? 300 : 900);
    return;
  }
  if (fightsBack(b) && !secondWind(b) && b.hp > 0 && b.hp <= b.def.hp / 2) { startRoar(b, ctx); return; }

  const duel = DUELISTS[b.def.id];
  if (duel) { updateDuelist(b, ctx, duel, toward); return; }

  if (b.def.id === 'baron') {
    if (b.phase === 'slither') {
      bd.setVelocityX(toward * (enraged(b) ? 120 : 85));
      b.sprite.setFlipX(toward < 0);
      if (enraged(b)) {
        b.data.fire -= dt;
        if (b.data.fire <= 0) {
          b.data.fire = 2200;
          const a = Math.atan2(player.y - 20 - (b.sprite.y - 40), player.x - b.sprite.x);
          for (const s of [-0.25, 0, 0.25]) {
            ctx.hazard({ x: b.sprite.x, y: b.sprite.y - 40, texture: 'fx_venom', vx: Math.cos(a + s) * 240, vy: Math.sin(a + s) * 240, damage: 10, lifespanMs: 2400, solidStops: true });
          }
        }
      }
      if (b.timer <= 0) { b.phase = 'coil'; b.timer = 650; bd.setVelocityX(0); b.sprite.setTint(0xfde047); }
    } else if (b.phase === 'coil') {
      if (b.timer <= 0) { b.phase = 'lunge'; b.timer = 520; b.data.dir = toward; b.sprite.clearTint(); b.sprite.setFlipX(toward < 0); }
    } else if (b.phase === 'lunge') {
      bd.setVelocityX(b.data.dir * (enraged(b) ? 540 : 460));
      if (b.timer <= 0 || bd.blocked.left || bd.blocked.right) { b.phase = 'spent'; b.timer = 1500; bd.setVelocityX(0); ctx.shake(120, 0.005); b.sprite.setTint(0x86efac); }
    } else if (b.phase === 'spent') {
      bd.setVelocityX(0);
      if (b.timer <= 0) { b.phase = 'slither'; b.timer = enraged(b) ? 1700 : 2400; b.sprite.clearTint(); }
    }
    if (enraged(b) && b.data.summons < 1) {
      b.data.summons = 1;
      ctx.float(b.sprite.x, b.sprite.y - 90, 'TO ME!', '#fde047');
      ctx.summon('hunter', clampX(b.sprite.x - 200), arena.floorY);
      ctx.summon('hunter', clampX(b.sprite.x + 200), arena.floorY);
    }
    return;
  }

  if (FLYERS.has(b.def.id)) { updateWren(b, ctx, bd); return; }

  // the Mire Count
  if (b.phase === 'crawl') {
    bd.setVelocityX(toward * (enraged(b) ? 70 : 50));
    b.sprite.setFlipX(toward < 0);
    b.data.fire -= dt;
    if (b.data.fire <= 0) {
      // acid lobbed in an arc that lands where you stood
      b.data.fire = enraged(b) ? 1500 : 2300;
      const flight = 1.1;
      const gravity = 700;
      const y = b.sprite.y - 90;
      for (const off of secondWind(b) ? [-70, 0, 70] : [0]) ctx.hazard({
        x: b.sprite.x, y, texture: 'fx_acid', vx: (player.x + off - b.sprite.x) / flight,
        vy: (arena.floorY - 8 - y - 0.5 * gravity * flight * flight) / flight, gravity, damage: 13, lifespanMs: 2400, solidStops: true,
      });
    }
    if (b.timer <= 0) { b.phase = 'rear'; b.timer = 800; bd.setVelocityX(0); b.sprite.setTint(0xfca5a5); }
  } else if (b.phase === 'rear') {
    b.sprite.setScale(1, 1 + (800 - Math.max(0, b.timer)) / 3000);
    if (b.timer <= 0) {
      b.phase = 'stuck';
      b.timer = enraged(b) ? 1500 : 1900;
      b.sprite.setScale(1, 1).setTint(0x86efac);
      ctx.shake(240, 0.012);
      for (const dir of [-1, 1]) for (let i = 0; i < (enraged(b) ? 2 : 1); i++) {
        ctx.hazard({ x: b.sprite.x + dir * (90 + i * 30), y: arena.floorY - 14, texture: 'fx_acid_wave', vx: dir * (190 + i * 60), vy: 0, damage: 15, lifespanMs: 2600 });
      }
      // in its second wind, the floor opens where she's standing too
      if (secondWind(b)) for (let i = 0; i < 3; i++) erupt(ctx, player.x + (i - 1) * 60, i * 260);
    }
  } else if (b.phase === 'stuck') {
    bd.setVelocityX(0);
    if (b.timer <= 0) { b.phase = 'crawl'; b.timer = enraged(b) ? 2400 : 3400; b.sprite.clearTint(); }
  }
  const threshold = b.data.summons === 0 ? (b.def.hp * 2) / 3 : b.data.summons === 1 ? b.def.hp / 3 : -1;
  if (b.hp <= threshold) {
    b.data.summons += 1;
    const sea = b.def.id !== 'count';
    const brood = b.def.brood ?? (sea ? 'drowned' : 'spawn');
    ctx.float(b.sprite.x, b.sprite.y - 110, b.def.broodLine ?? (sea ? 'It shakes the dead off itself.' : 'He sheds his children.'), '#fca5a5');
    ctx.summon(brood, clampX(b.sprite.x - 150), arena.floorY);
    ctx.summon(brood, clampX(b.sprite.x + 150), arena.floorY);
  }
}

const ALMONER_HOVER_PX = 150;
const ALMONER_DIVE_SPEED = 640;

function updateWren(b: BossState, ctx: BossCtx, bd: Phaser.Physics.Arcade.Body): void {
  const { player, arena } = ctx;
  const floor = arena.floorY;
  const threshold = b.data.summons === 0 ? (b.def.hp * 2) / 3 : b.data.summons === 1 ? b.def.hp / 3 : -1;
  if (b.hp <= threshold) {
    b.data.summons += 1;
    if (b.def.id !== 'seahead') ctx.float(b.sprite.x, b.sprite.y - 90, b.def.id === 'weighed' ? 'COME AND BE WEIGHED.' : b.def.id === 'gibbet' ? 'Some of them drop off her, and crawl.' : 'Come, my dears.', '#c4b5fd');
    for (const dir of [-1, 1]) ctx.summon(b.def.id === 'seahead' ? 'drowned' : b.def.id === 'weighed' ? 'gnawer' : b.def.id === 'gibbet' ? 'crawler' : 'paleflock', Phaser.Math.Clamp(b.sprite.x + dir * 160, arena.x0 + 48, arena.x1 - 48), floor - 120);
  }
  if (b.phase === 'hover') {
    bd.setAllowGravity(false);
    const toX = player.x - b.sprite.x;
    const toY = floor - ALMONER_HOVER_PX - b.sprite.y;
    bd.setVelocity(Phaser.Math.Clamp(toX * 1.6, -210, 210), Phaser.Math.Clamp(toY * 3, -260, 260) + Math.sin(b.timer / 140) * 26);
    b.sprite.setFlipX(toX < 0);
    if (b.timer <= 0) {
      b.phase = 'windup';
      b.timer = 520;
      bd.setVelocity(0, 0);
      b.sprite.setTint(0xfde68a);
      ctx.glint(b.sprite.x, b.sprite.y - b.sprite.height * 0.5);
      // a wave of light along the floor: jump it, or put stone in its way
      if (b.def.id === 'weighed' || b.def.id === 'seahead') {
        const dir = player.x < b.sprite.x ? -1 : 1;
        ctx.hazard({ x: b.sprite.x + dir * 30, y: floor - 12, texture: b.def.id === 'seahead' ? 'fx_acid_wave' : 'fx_holy', vx: dir * 300, vy: 0, damage: 15, lifespanMs: 2400, solidStops: true });
      }
    }
  } else if (b.phase === 'windup') {
    bd.setVelocity(0, 0);
    if (b.timer <= 0) {
      const dx = player.x - b.sprite.x;
      const dy = Math.max(60, player.y - b.sprite.y);
      const d = Math.hypot(dx, dy);
      b.phase = 'lunge';
      b.timer = 900;
      b.sprite.clearTint();
      bd.setVelocity((dx / d) * ALMONER_DIVE_SPEED, (dy / d) * ALMONER_DIVE_SPEED);
    }
  } else if (b.phase === 'lunge') {
    if (bd.blocked.down || b.sprite.y >= floor || b.timer <= 0) {
      b.phase = 'spent';
      b.timer = enraged(b) ? 1000 : 1400;
      bd.setVelocity(0, 0);
      ctx.shake(140, 0.006);
      b.sprite.setTint(0x86efac);
      if (secondWind(b)) {
        // it comes down hard enough to throw the floor both ways, and the ground under her answers
        for (const dir of [-1, 1]) ctx.hazard({ x: b.sprite.x + dir * 40, y: floor - 14, texture: 'fx_shock', vx: dir * 280, vy: 0, damage: 13, lifespanMs: 1600 });
        erupt(ctx, ctx.player.x, 200);
      }
    }
  } else if (b.phase === 'spent') {
    bd.setVelocity(0, 0);
    if (b.timer <= 0) { b.phase = 'hover'; b.timer = secondWind(b) ? 800 : enraged(b) ? 1200 : 1900; b.sprite.clearTint(); }
  }
}

const GLINT_MS = 190;
/** past this far, a duelist closes the gap in one leap, not on foot */
const LEAP_PAST = 1.7;

function updateDuelist(b: BossState, ctx: BossCtx, d: DuelistDef, toward: number): void {
  const bd = b.sprite.body as Phaser.Physics.Arcade.Body;
  const dist = Math.abs(ctx.player.x - b.sprite.x);
  const near = dist < d.reach;
  const wind = secondWind(b);
  // the second wind: quicker to strike, longer strings, and it doesn't stop for breath as long
  const windupMs = d.windupMs * (wind ? 0.8 : 1);
  const flurry = d.flurry + (wind ? 1 : 0);
  const lungeSpeed = d.lungeSpeed * (wind ? 1.1 : 1);
  const land = () => {
    bd.setVelocityX(0);
    ctx.shake(200, 0.008);
    for (const dir of [-1, 1]) ctx.hazard({ x: b.sprite.x + dir * 40, y: ctx.arena.floorY - 14, texture: 'fx_shock', vx: dir * 260, vy: 0, damage: 12, lifespanMs: 1700 });
  };
  if (b.phase === 'stalk') {
    bd.setVelocityX(near ? toward * d.walk * 0.45 : toward * d.walk);
    b.sprite.setFlipX(toward < 0);
    if (b.timer > 0) return;
    const moves = (b.data.moves ?? 0);
    if (fightsBack(b) && dist > d.reach * LEAP_PAST && Math.random() < 0.6) {
      // too far: it crouches, and comes down on her
      b.phase = 'crouch'; b.timer = 420; bd.setVelocityX(0); b.sprite.setTint(0xfde68a); b.data.moves = moves + 1;
    } else if (fightsBack(b) && wind && moves % 3 === 2) {
      // it plants its weapon, and the ground opens under her, three times
      b.phase = 'erupt'; b.timer = 1300; bd.setVelocityX(0); b.sprite.setTint(0xb91c1c); b.data.moves = moves + 1;
      ctx.glint(b.sprite.x, b.sprite.y - b.sprite.height * 0.6, 0xf87171);
      for (let i = 0; i < 3; i++) erupt(ctx, ctx.player.x, 150 + i * 330);
    } else if (near) {
      // the delayed blow: it holds the windup far longer than it should, and strikes on the glint
      b.data.delayed = fightsBack(b) && Math.random() < (wind ? 0.45 : 0.3) ? 1 : 0;
      b.phase = 'windup'; b.timer = windupMs * (b.data.delayed ? 1.9 : 1); b.data.glinted = 0; b.data.moves = moves + 1;
      bd.setVelocityX(0); b.sprite.setTint(b.data.delayed ? 0x6b6b74 : 0xfde68a);
    }
  } else if (b.phase === 'crouch') {
    bd.setVelocityX(0);
    if (b.timer <= 0) {
      const dx = Phaser.Math.Clamp(ctx.player.x - b.sprite.x, -420, 420);
      b.phase = 'leap'; b.timer = 1400; b.data.airborne = 0;
      bd.setVelocity(dx / 0.72, -560);
      b.sprite.setFlipX(dx < 0).clearTint();
    }
  } else if (b.phase === 'leap') {
    if (!bd.blocked.down) b.data.airborne = 1;
    if ((b.data.airborne && bd.blocked.down) || b.timer <= 0) {
      land();
      b.phase = 'recover'; b.timer = d.recoverMs * 0.75; b.sprite.setTint(0x86efac);
    }
  } else if (b.phase === 'erupt') {
    bd.setVelocityX(0);
    if (b.timer <= 0) { b.phase = 'stalk'; b.timer = 400; b.sprite.clearTint(); }
  } else if (b.phase === 'windup') {
    bd.setVelocityX(0);
    if (!b.data.glinted && b.timer <= GLINT_MS) {
      // the glint: the moment to roll is now
      b.data.glinted = 1;
      b.sprite.setTint(0xffffff);
      ctx.glint(b.sprite.x + (b.sprite.flipX ? -14 : 14), b.sprite.y - b.sprite.height * 0.7);
    }
    if (b.timer <= 0) {
      b.phase = 'lunge';
      b.timer = d.lungeMs;
      b.data.dir = toward;
      b.sprite.setFlipX(toward < 0).clearTint();
    }
  } else if (b.phase === 'lunge') {
    bd.setVelocityX(b.data.dir * lungeSpeed);
    if (b.timer <= 0 || bd.blocked.left || bd.blocked.right) {
      bd.setVelocityX(0);
      if (d.shock) land();
      b.data.chain = (b.data.chain ?? 0) + 1;
      if (b.data.chain < flurry) { b.phase = 'windup'; b.timer = windupMs * 0.6; b.data.glinted = 0; b.data.delayed = 0; b.sprite.setTint(0xfde68a); }
      else { b.data.chain = 0; b.phase = 'recover'; b.timer = d.recoverMs * (wind ? 0.85 : 1); b.sprite.setTint(0x86efac); }
    }
  } else if (b.phase === 'recover') {
    bd.setVelocityX(0);
    if (b.timer <= 0) { b.phase = 'stalk'; b.timer = 600; b.sprite.clearTint(); }
  }
}

/** a gale catches them off balance: a guard comes down, and a flyer comes down with it. Things that are only to be survived don't care. */
export function galeBoss(b: BossState): boolean {
  if (b.def.surviveMs || b.def.floor) return false;
  if (b.def.id === 'almoner' || b.def.id === 'weighed' || b.def.id === 'seahead') {
    if (b.phase !== 'hover' && b.phase !== 'windup') return false;
    b.phase = 'lunge';
    b.timer = 900;
    b.sprite.clearTint();
    (b.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(0, 640);
    return true;
  }
  if (!DUELISTS[b.def.id] || (b.phase !== 'stalk' && b.phase !== 'windup')) return false;
  b.phase = 'recover';
  b.timer = 800;
  b.sprite.setTint(0x86efac);
  return true;
}

/** Apply a hit; returns the damage actually dealt. The Count turns aside blows to his front unless he's stuck.
 *  A staggered boss takes a critical blow and gets up from it; a roaring one shrugs everything off. */
export function hitBoss(b: BossState, damage: number, fromX: number): number {
  if (b.phase === 'roar') return 0;
  if (b.phase === 'staggered') {
    damage = Math.round(damage * CRIT_MULT);
    b.data.crit = 1;
    b.hp = Math.max(0, b.hp - damage);
    resume(b, 900);
    return damage;
  }
  const duel = DUELISTS[b.def.id];
  if (duel) {
    const facing = b.sprite.flipX ? -1 : 1;
    if (b.phase === 'recover') damage = Math.round(damage * 1.5);
    else if (duel.parries && b.phase !== 'lunge' && Math.sign(fromX - b.sprite.x) === facing) return 0;
  } else if (b.phase === 'spent' || b.phase === 'stuck') damage = Math.round(damage * 1.5);
  else if (b.def.id === 'count' || b.def.id === 'bellmaw') {
    const facing = b.sprite.flipX ? -1 : 1;
    if (Math.sign(fromX - b.sprite.x) === facing) damage = Math.round(damage * 0.4);
  }
  b.hp = Math.max(0, b.hp - damage);
  if (fightsBack(b) && b.hp > 0) {
    b.data.sinceHit = 0;
    // blows in its open moments hit its stance harder
    const open = b.phase === 'recover' || b.phase === 'spent' || b.phase === 'stuck';
    b.data.poise = (b.data.poise ?? maxPoise(b)) - damage * (open ? 1.4 : 1);
    if (b.data.poise <= 0) stagger(b);
  }
  return damage;
}
