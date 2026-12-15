import type { ChapterId } from '../story/chapters';

/**
 * Ysra's rage. Pure rules only; the scene does the drawing and the hitting.
 *
 * The gauge fills as she hurts things and as she's hurt, and the fuller it is the less gets
 * through to her, never more than 15%. Full, it can be let go: far heavier blows, and nothing
 * she's hit with lands until it's over. Then it all lands at once.
 *
 * At first she pays more than she was hit for, because her guard comes down with it. Rage has its
 * own experience, and as that grows the price falls, until it's less than the blow.
 *
 * Parts I and II build its base, up to the Calling. Parts III and IV upgrade and evolve it, and
 * those also ask how often she's let it go. It's meant to be something the player wants more of.
 */
export const RAGE_MAX = 100;
export const RAGE_PER_HIT = 3.5;
export const RAGE_PER_KILL = 6;
export const RAGE_PER_HP_LOST = 1.1;
const FADE_AFTER_MS = 8000;
const FADE_PER_S = 2;

/** the first time, in the Baron's hall: far more than she's earned, so she knows what she's after */
export const FIRST_RAGE_MS = 8000;
export const FIRST_RAGE_DAMAGE = 2.4;

export const RAGE_XP_RELEASE = 10;
export const RAGE_XP_HIT = 1;
export const RAGE_XP_KILL = 6;
const RAGE_LEVEL_MAX = 16;
const RAGE_XP_STEP = 30;
const PRICE_AT_FIRST = 1.25;
const PRICE_PER_LEVEL = 0.03;

/** rage's own level, from what she's done while it was let go */
export function rageXpLevel(xp: number): number {
  let level = 1;
  let left = xp;
  while (level < RAGE_LEVEL_MAX && left >= RAGE_XP_STEP * level) {
    left -= RAGE_XP_STEP * level;
    level++;
  }
  return level;
}

/** what she pays, when it's over, for each point of harm. Above 1 costs her; below 1 pays her */
export const ragePrice = (level: number): number => PRICE_AT_FIRST - PRICE_PER_LEVEL * (level - 1);

export interface RageStage {
  /** this much of the story has to be behind her */
  after: ChapterId;
  /** ...and from Part III on, she has to have let it go this often */
  uses?: number;
  name: string;
  ms: number;
  damage: number;
  /** of a blow, at a full gauge. 15% is the most it ever gets */
  guard: number;
  /** a kill while it's let go gives back this much */
  killHeal?: number;
  /** letting it go knocks down everything around her */
  shock?: boolean;
  /** blows don't move her while it's let go */
  unstaggered?: boolean;
  /** a kill while it's let go makes it last this much longer */
  killFeedMs?: number;
  /** what it says the first time */
  line: string;
}

export const RAGE_STAGES: RageStage[] = [
  { after: 'keep', name: 'RAGE', ms: 4000, damage: 1.4, guard: 0.05, line: 'She knows now what is down there.' },
  { after: 'countingroom', name: 'RAGE', ms: 5000, damage: 1.5, guard: 0.08, line: 'It comes when she calls it. She does not recall deciding to call it.' },
  { after: 'snow', name: 'RAGE', ms: 5000, damage: 1.6, guard: 0.1, line: 'It was always there. It was there at the drawing.' },
  { after: 'calling', name: 'BLACK RAGE', ms: 6000, damage: 1.8, guard: 0.15, line: 'A hundred and four. It has a number now.' },
  // upgraded
  { after: 'survey', uses: 8, name: 'BLACK RAGE II', ms: 6000, damage: 1.9, guard: 0.15, killHeal: 6, line: 'It came easier that time.' },
  { after: 'assayguard', uses: 16, name: 'BLACK RAGE III', ms: 7000, damage: 2, guard: 0.15, killHeal: 6, shock: true, line: 'She has started to look forward to it.' },
  // enhanced
  { after: 'chancery', uses: 24, name: 'THE RED HOUR', ms: 8000, damage: 2.2, guard: 0.15, killHeal: 8, shock: true, unstaggered: true, line: 'She does not remember the last minute. Everyone in it is dead.' },
  { after: 'vellamar', uses: 32, name: 'THE RED HOUR II', ms: 8000, damage: 2.3, guard: 0.15, killHeal: 8, shock: true, unstaggered: true, killFeedMs: 500, line: 'Hedra has stopped asking her to come back.' },
  // evolved
  { after: 'seakeeps', uses: 40, name: 'THE ARREARS', ms: 10_000, damage: 2.6, guard: 0.15, killHeal: 10, shock: true, unstaggered: true, killFeedMs: 800, line: 'There is very little of her left that minds.' },
];

/** how far along it is: the last stage she's met all the way up to. -1 is none yet */
export function rageStage(cleared: ChapterId[], uses: number): number {
  let at = -1;
  for (let i = 0; i < RAGE_STAGES.length; i++) {
    const s = RAGE_STAGES[i];
    if (!cleared.includes(s.after) || uses < (s.uses ?? 0)) break;
    at = i;
  }
  return at;
}

export class Rage {
  meter = 0;
  /** ms left of it let go; 0 when it isn't */
  active = 0;
  /** what's waiting for her when it's over */
  debt = 0;
  private quiet = 0;
  private hits = 1;

  get full(): boolean { return this.meter >= RAGE_MAX; }

  add(amount: number): void {
    this.quiet = 0;
    if (this.active <= 0) this.meter = Math.min(RAGE_MAX, this.meter + amount);
  }

  /** how much of a blow gets through while it's still only building */
  takes(guard: number): number {
    return this.active > 0 ? 1 : 1 - guard * (this.meter / RAGE_MAX);
  }

  damage(): number {
    return this.active > 0 ? this.hits : 1;
  }

  /** true if it went */
  release(ms: number, damage: number): boolean {
    if (!this.full || this.active > 0) return false;
    this.active = ms;
    this.hits = damage;
    this.debt = 0;
    return true;
  }

  /** a stretch of it, by kills */
  feed(ms: number): void {
    if (this.active > 0) this.active += ms;
  }

  /** the blow lands later, at whatever rage charges by now */
  owe(harm: number, price: number): void {
    this.debt += harm * price;
  }

  /** the frame it runs out, what she owes for it; otherwise undefined */
  tick(dt: number): number | undefined {
    if (this.active > 0) {
      this.meter = Math.max(0, this.meter - (this.meter * dt) / Math.max(this.active, 1));
      this.active -= dt;
      if (this.active > 0) return undefined;
      this.active = 0;
      this.meter = 0;
      const owed = this.debt;
      this.debt = 0;
      return owed;
    }
    this.quiet += dt;
    if (this.quiet > FADE_AFTER_MS) this.meter = Math.max(0, this.meter - (FADE_PER_S * dt) / 1000);
    return undefined;
  }
}
