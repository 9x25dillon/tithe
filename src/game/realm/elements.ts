import { T } from './tiles';

/**
 * How the world answers to the elements, as data. Nothing here is magic yet:
 * fire burns what burns, water drowns it, wind leans it. When Part III brings
 * sorcery in, a spell is one more caller of the same verbs on RealmEnvironment
 * (`apply`), so a conjured flame lights the same oil as a tipped brazier.
 */
export type Element = 'fire' | 'water' | 'wind' | 'earth';

export type Weather = 'rain' | 'snow' | 'ash' | 'none';

export interface BurnRule {
  /** ms a cell burns */
  ms: number;
  /** what's left */
  into: number;
  /** chance per tick of catching from a burning neighbour, 0-1 */
  catches: number;
}

/** in levels, the wood people built with burns too */
export const BURNS_IN_LEVELS: Record<number, BurnRule> = {
  [T.WOOD]: { ms: 3800, into: T.AIR, catches: 0.14 },
  [T.CRATE]: { ms: 2600, into: T.AIR, catches: 0.3 },
  [T.CANVAS]: { ms: 1300, into: T.AIR, catches: 0.6 },
  [T.BRUSH]: { ms: 900, into: T.AIR, catches: 0.7 },
  [T.PALISADE]: { ms: 4200, into: T.AIR, catches: 0.2 },
  [T.OIL]: { ms: 1500, into: T.AIR, catches: 0.95 },
  [T.ROPE]: { ms: 500, into: T.AIR, catches: 0.8 },
  [T.WEB]: { ms: 420, into: T.AIR, catches: 0.9 },
  [T.ROTTEN]: { ms: 2000, into: T.AIR, catches: 0.3 },
  [T.STAKE]: { ms: 5000, into: T.AIR, catches: 0.1 },
  [T.TRUNK]: { ms: 3400, into: T.AIR, catches: 0.2 },
  [T.LEAVES]: { ms: 1100, into: T.AIR, catches: 0.5 },
  [T.HERB]: { ms: 500, into: T.AIR, catches: 0.5 },
};

/** on the road, only what grew there: a fire must never eat someone's house */
export const BURNS_OVERWORLD: Record<number, BurnRule> = {
  [T.TRUNK]: BURNS_IN_LEVELS[T.TRUNK],
  [T.LEAVES]: BURNS_IN_LEVELS[T.LEAVES],
  [T.HERB]: BURNS_IN_LEVELS[T.HERB],
};

/** a blow of any weight breaks these; drops are rolled from LOOT */
export const BREAKS_ON_BLOW: number[] = [T.CRATE];
/** only a heavy blow breaks these */
export const BREAKS_ON_HEAVY: number[] = [T.PALISADE, T.ROTTEN];

/** everything that can be gone by the time you need it: routes must survive without these */
export const IMPERMANENT: number[] = [...new Set([
  ...Object.keys(BURNS_IN_LEVELS).map(Number), ...BREAKS_ON_BLOW, ...BREAKS_ON_HEAVY,
])].filter((id) => id !== T.TRUNK && id !== T.LEAVES && id !== T.HERB);

export const FIRE_TICK_MS = 130;
export const MAX_FIRE_CELLS = 70;
/** rain burns things out faster and stops the spread, if the sky can reach them */
export const RAIN_BURN_SCALE = 3;
export const FIRE_DPS_PLAYER = 7;
export const BURN_DPS_ENEMY = 16;
export const BURN_MS_ENEMY = 2600;
/** a cask going up */
export const BLAST_RADIUS_PX = 74;
export const BLAST_DAMAGE = 42;
export const LOAD_DAMAGE = 60;
export const ROLL_DAMAGE = 34;
export const OIL_SPILL_TILES = 3;
/** seconds of grip on spilled oil: acceleration is multiplied by this */
export const OIL_GRIP = 0.25;
export const MUD_SPEED = 0.6;
export const WEB_SPEED = 0.5;
/** a flame conjured on bare air: long enough to catch something */
export const CONJURED_FIRE: BurnRule = { ms: 650, into: T.AIR, catches: 0 };
export const ROTTEN_GIVES_MS = 420;

/** who sees whom */
export const SIGHT_PX = 230;
export const SIGHT_IN_BRUSH_PX = 80;
export const SNEAK_DAMAGE = 2;

export const GUST_FORCE = 620;
