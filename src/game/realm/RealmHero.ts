import { comboBonus, computeHeroStats, COMBO_DECAY_MS, CRIT_MULT, DEATH_XP_LOSS, GUARD_QUIET_MS, GUARD_RECHARGE_MS, levelForXp, scarTier, SCARS, type HeroStats } from './hero';

/** hero state that must survive a level trip (the scene restarts on travel) */
export interface HeroSave {
  xp: number;
  unbanked: number;
  revivesUsed: number;
}

export interface HeroHost {
  float: (text: string, color: string) => void;
  notify: (title: string, sub: string) => void;
  /** max HP or anything derived from stats changed */
  statsChanged: () => void;
}

/** Ysra's live combat state: stats from level, combo, guard pips, revives, unbanked XP. */
export class RealmHero {
  xp: number;
  stats!: HeroStats;
  level = 1;
  combo = 0;
  guard = 0;
  revivesLeft = 0;
  unbanked = 0;
  private comboTimer = 0;
  private guardTimer = 0;
  private quiet = 0;
  private host: HeroHost;

  constructor(host: HeroHost, save?: HeroSave) {
    this.host = host;
    this.xp = save?.xp ?? 0;
    this.recompute();
    this.guard = this.stats.guardPips;
    this.unbanked = save?.unbanked ?? 0;
    this.revivesLeft = Math.max(0, this.stats.revives - (save?.revivesUsed ?? 0));
  }

  get scarName(): string { return SCARS[scarTier(this.level)]; }
  get comboMult(): number { return 1 + comboBonus(this.combo); }

  private recompute(): void {
    this.level = levelForXp(this.xp).level;
    this.stats = computeHeroStats(this.level);
    this.guard = Math.min(this.guard, this.stats.guardPips);
  }

  xpProgress(): { level: number; into: number; need: number } {
    return levelForXp(this.xp);
  }

  tick(dt: number): void {
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    this.quiet += dt;
    if (this.guard < this.stats.guardPips && this.quiet > GUARD_QUIET_MS) {
      this.guardTimer += dt;
      if (this.guardTimer >= GUARD_RECHARGE_MS) {
        this.guardTimer = 0;
        this.guard++;
      }
    } else if (this.guard >= this.stats.guardPips) this.guardTimer = 0;
  }

  /** final damage for one blow: level multiplier, combo, maybe a crit */
  strike(base: number): { damage: number; crit: boolean } {
    const crit = Math.random() < this.stats.critChance;
    const damage = Math.round(base * this.stats.damageMult * this.comboMult * (crit ? CRIT_MULT : 1));
    return { damage, crit };
  }

  hitLanded(): void {
    this.combo++;
    this.comboTimer = COMBO_DECAY_MS;
  }

  /** a guard pip eats the whole hit; returns true if it did */
  absorb(): boolean {
    this.quiet = 0;
    if (this.guard <= 0) return false;
    this.guard--;
    this.guardTimer = 0;
    this.combo = 0;
    this.host.float('GUARD', '#93c5fd');
    return true;
  }

  hurt(): void {
    this.quiet = 0;
    this.combo = 0;
  }

  /** raw XP (a kill pays its combo multiplier too); banked only by resting or clearing a level */
  gainXp(amount: number, withCombo = false): number {
    const n = Math.max(0, Math.round(amount * (withCombo ? this.comboMult : 1)));
    this.unbanked += n;
    return n;
  }

  tryRevive(): boolean {
    if (this.revivesLeft <= 0) return false;
    this.revivesLeft--;
    this.combo = 0;
    return true;
  }

  /** a real death: the combo and half the unbanked XP are gone */
  onDeath(): number {
    const lost = Math.floor(this.unbanked * DEATH_XP_LOSS);
    this.unbanked -= lost;
    this.combo = 0;
    return lost;
  }

  /** sleeping: every revive and guard pip comes back */
  restore(): void {
    this.revivesLeft = this.stats.revives;
    this.guard = this.stats.guardPips;
  }

  bank(): void {
    if (this.unbanked <= 0) return;
    const amount = this.unbanked;
    const before = this.level;
    this.unbanked = 0;
    this.xp += amount;
    this.recompute();
    this.host.statsChanged();
    if (this.level > before) {
      const gained = this.level - before;
      const tier = scarTier(this.level) > scarTier(before) ? ` · ${this.scarName}` : '';
      this.host.notify(`LEVEL ${this.level}`, `+${gained * 3} max HP · +${(gained * 1.5).toFixed(1)}% damage${tier}`);
    } else this.host.float(`+${amount} XP banked`, '#c4b5fd');
  }

  save(): HeroSave {
    return { xp: this.xp, unbanked: this.unbanked, revivesUsed: Math.max(0, this.stats.revives - this.revivesLeft) };
  }
}
