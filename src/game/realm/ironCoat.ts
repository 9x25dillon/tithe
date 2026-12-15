/**
 * The Iron Coat: a dead knight's armour, and the one new power Part IV gives her. Pure rules only;
 * the scene does the drawing and asks this what she can do.
 *
 * On: she hits harder, moves faster, can't be staggered and can't be killed, and it eats her HP
 * the whole time. Under a quarter health it starts to break: she stops listening, swings wild and
 * can hit her friends, and she can't take it off. Hedra can call her back; if nobody does,
 * it lets go by itself and leaves her on her knees.
 */
export const COAT_DAMAGE = 1.6;
export const COAT_PACE = 1.15;
export const COAT_DRAIN_PER_S = 6;
export const COAT_BREAK_AT = 0.25;
export const COAT_BREAK_MS = 7000;
export const COAT_CALLBACK_MS = 1500;
export const COAT_COOLDOWN_MS = 14_000;
export const COAT_SPENT_MS = 1800;
export const COAT_SPENT_PACE = 0.4;
const WANDER_EVERY_MS = 900;
const WANDER_MS = 320;

export type CoatEvent = 'none' | 'called' | 'collapsed';

export class IronCoat {
  on = false;
  /** ms it has been breaking; 0 while she's still herself */
  breaking = 0;
  /** ms until it can go on again */
  cooldown = 0;
  /** ms left on her knees */
  spent = 0;
  /** ms left of her legs not being hers */
  wander = 0;
  private wanderIn = WANDER_EVERY_MS;

  get broken(): boolean { return this.on && this.breaking > 0; }

  /** true if it changed */
  toggle(): boolean {
    if (this.on) {
      if (this.broken) return false;
      this.takeOff(0);
      return true;
    }
    if (this.cooldown > 0 || this.spent > 0) return false;
    this.on = true;
    return true;
  }

  private takeOff(spent: number): void {
    this.on = false;
    this.breaking = 0;
    this.wander = 0;
    this.spent = spent;
    this.cooldown = COAT_COOLDOWN_MS;
  }

  /** one frame: the HP it ate, and whether it let go of her */
  tick(dt: number, hpShare: number, witchNear: boolean): { drain: number; event: CoatEvent } {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.spent = Math.max(0, this.spent - dt);
    if (!this.on) return { drain: 0, event: 'none' };
    if (hpShare < COAT_BREAK_AT) this.breaking += dt;
    if (this.breaking > 0) {
      this.wander = Math.max(0, this.wander - dt);
      this.wanderIn -= dt;
      if (this.wanderIn <= 0) { this.wanderIn = WANDER_EVERY_MS; this.wander = WANDER_MS; }
      if (witchNear && this.breaking >= COAT_CALLBACK_MS) { this.takeOff(0); return { drain: 0, event: 'called' }; }
      if (this.breaking >= COAT_BREAK_MS) { this.takeOff(COAT_SPENT_MS); return { drain: 0, event: 'collapsed' }; }
    }
    return { drain: (COAT_DRAIN_PER_S * dt) / 1000, event: 'none' };
  }

  reset(): void {
    this.on = false;
    this.breaking = 0;
    this.wander = 0;
    this.spent = 0;
    this.cooldown = 0;
  }
}
