/**
 * Ysra Vane's progression. Pure rules only: the scene reads `HeroStats`.
 *
 * Balance (the whole table, so tuning happens here):
 *   level 1-20        +3 max HP and +1.5% damage per level (+57 HP, +28.5% at 20)
 *   scar tiers        one every 5 levels: guard pip, revive, 10% crit, guard pip
 *   combo             +5% damage per chained hit, cap 30%, resets when hit
 *   crits             ×1.75, only from the third scar
 *   guard pips        absorb a whole hit; one pip recharges every 20s out of combat
 *   revives           get back up where you fell at half HP; refilled by sleeping
 *   unbanked XP       XP counts once you rest at home or clear a level; dying loses half
 */
export const LEVEL_MAX = 20;
export const HP_PER_LEVEL = 3;
export const DAMAGE_PER_LEVEL = 0.015;
export const COMBO_STEP = 0.05;
export const COMBO_CAP = 0.3;
export const COMBO_DECAY_MS = 1800;
export const GUARD_RECHARGE_MS = 20_000;
export const GUARD_QUIET_MS = 3000;
export const CRIT_MULT = 1.75;
export const DEATH_XP_LOSS = 0.5;

export interface HeroStats {
  maxHpBonus: number;
  damageMult: number;
  /** 0-1 */
  critChance: number;
  guardPips: number;
  revives: number;
}

export const SCARS = [
  'Unscarred',
  'First Scar · a guard pip',
  'Second Scar · one revive per rest',
  'Third Scar · 10% critical hits',
  'Fourth Scar · a second guard pip',
] as const;

export function scarTier(level: number): number {
  return Math.min(SCARS.length - 1, Math.floor(level / 5));
}

export function computeHeroStats(level: number): HeroStats {
  const tier = scarTier(level);
  return {
    maxHpBonus: (level - 1) * HP_PER_LEVEL,
    damageMult: 1 + (level - 1) * DAMAGE_PER_LEVEL,
    critChance: tier >= 3 ? 0.1 : 0,
    guardPips: (tier >= 1 ? 1 : 0) + (tier >= 4 ? 1 : 0),
    revives: tier >= 2 ? 1 : 0,
  };
}

/** XP to go from `level` to `level + 1` */
export function xpToNext(level: number): number {
  return level >= LEVEL_MAX ? Infinity : Math.round(25 * Math.pow(level, 1.3));
}

export function levelForXp(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let left = Math.max(0, Math.floor(xp));
  while (level < LEVEL_MAX && left >= xpToNext(level)) {
    left -= xpToNext(level);
    level++;
  }
  return { level, into: left, need: xpToNext(level) };
}

export function comboBonus(stacks: number): number {
  return Math.min(COMBO_CAP, stacks * COMBO_STEP);
}

/** XP a kill is worth: tougher and harder-hitting creatures pay more */
export function killXp(hp: number, damage: number): number {
  return Math.ceil(hp / 3 + damage / 2);
}

export const ORE_XP: Record<string, number> = { copper: 1, iron: 2, soulstone: 4 };
export const BOSS_XP: Record<string, number> = { tithetaker: 450, gibbet: 700, carrion: 1100, bellmaw: 1600, baron: 300, count: 600, dunmore: 80, champion: 220, emeric: 200, thane: 150, harrow: 200, corven: 320, vasht: 500, thane_true: 700, varrick: 800, forfeit: 300, almoner: 900, sett: 1000, assayer: 300, weighed: 1400, chancellor: 400 };
