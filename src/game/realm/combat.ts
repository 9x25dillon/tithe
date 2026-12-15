/**
 * The Long Tally's rhythm, in one table so tuning happens here. Three swings
 * chain into each other: tap in time, or press early and the buffer holds it.
 * A dodge cancels any swing's recovery and keeps your place in the chain.
 */
export interface SwingDef {
  /** ms before the next swing can start */
  lock: number;
  damage: number;
  /** reach in px from the swing's centre */
  range: number;
  knock: number;
  lift: number;
  /** a step forward under the blow, ground only */
  lunge: number;
  /** blade arc, degrees */
  from: number;
  to: number;
  /** ms of hit stop when it lands */
  stop: number;
  /** breaks guards and can't be shrugged off */
  heavy: boolean;
}

export const SWINGS: SwingDef[] = [
  { lock: 270, damage: 1, range: 54, knock: 190, lift: -120, lunge: 170, from: -115, to: 75, stop: 40, heavy: false },
  { lock: 290, damage: 1.15, range: 58, knock: 230, lift: -150, lunge: 190, from: 95, to: -80, stop: 50, heavy: false },
  { lock: 470, damage: 1.7, range: 72, knock: 420, lift: -300, lunge: 260, from: -140, to: 110, stop: 90, heavy: true },
];

/** the chain drops if you wait this long after a swing's lock ends */
export const CHAIN_WINDOW_MS = 420;
/** a press this long before a swing can start still lands */
export const ATTACK_BUFFER_MS = 170;
export const LUNGE_MS = 110;
/** the charge doesn't slow you until you've clearly chosen it */
export const CHARGE_COMMIT_MS = 180;

/** dodging through a blow: a moment of slow time, and the next swing hits harder */
export const PERFECT_SLOW_MS = 420;
export const PERFECT_SLOW_SCALE = 3;
export const COUNTER_DAMAGE = 1.5;

/** how men fight: they close, warn, then strike. Only the strike hurts. */
export const WINDUP_MS = 420;
export const STRIKE_MS = 210;
export const RECOVER_MS = 520;
export const STRIKE_SPEED = 3.3;
export const STRIKE_RANGE_PX = 58;
