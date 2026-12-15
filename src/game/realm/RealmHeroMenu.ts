import Phaser from 'phaser';
import type { PadButtons } from '../systems/gamepad';
import { RealmPanel, type PanelRow, type PanelView } from './RealmPanel';
import type { RealmHero } from './RealmHero';

interface HeroMenuHost {
  hero: () => RealmHero;
  pause: (open: boolean) => void;
  records: () => string[];
  /** the story so far, one row per level */
  journal: () => PanelRow[];
}

const TABS = ['YSRA', 'JOURNAL', 'RECORDS'];

/** I / L3 / HERO button: who she is, what has happened, what she has done. */
export class RealmHeroMenu {
  private panel: RealmPanel;
  private tab = 0;
  private host: HeroMenuHost;

  constructor(scene: Phaser.Scene, host: HeroMenuHost) {
    this.host = host;
    this.panel = new RealmPanel(scene, {
      view: () => this.view(),
      onClose: () => this.close(),
      onTab: (dir) => { this.tab = (this.tab + dir + TABS.length) % TABS.length; this.panel.show(); },
    });
  }

  get open(): boolean { return this.panel.open; }

  toggle(): void {
    if (this.open) { this.close(); return; }
    this.host.pause(true);
    this.panel.show();
  }

  close(): void {
    this.panel.close();
    this.host.pause(false);
  }

  updateInput(pressed: PadButtons, keys: Record<string, Phaser.Input.Keyboard.Key>): void {
    if (pressed.l3 || Phaser.Input.Keyboard.JustDown(keys.i)) { this.close(); return; }
    this.panel.updateInput(pressed, keys);
  }

  private view(): PanelView {
    const base = { tabs: TABS, tab: this.tab, feedback: '', accent: 0xb91c1c };
    if (this.tab === 1) return { ...base, title: 'JOURNAL', subtitle: 'The road so far.', rows: this.host.journal() };
    if (this.tab === 2) return { ...base, title: 'RECORDS', subtitle: 'What this road has cost.', rows: this.host.records().map((label) => ({ label, enabled: true })) };
    const hero = this.host.hero();
    const st = hero.stats;
    const { level, into, need } = hero.xpProgress();
    const rows: PanelRow[] = [
      { label: 'Ysra Vane · the Collector · the Long Tally and a wrist crossbow' },
      { label: `Level ${level}${level >= 20 ? ' (max)' : ` · ${into}/${need} XP`} · ${hero.scarName}` },
      { label: `Unbanked XP ${hero.unbanked} · rest in your bed or clear a level to bank it · dying loses half`, color: hero.unbanked ? '#fcd68c' : undefined },
      { label: `Max HP +${st.maxHpBonus} · damage ×${st.damageMult.toFixed(2)} · crit ${Math.round(st.critChance * 100)}%` },
      { label: `Guard pips ${hero.guard}/${st.guardPips} · revives ${hero.revivesLeft}/${st.revives}` },
    ];
    return { ...base, title: 'YSRA VANE', subtitle: 'Drawn for the river at twelve. Paid for by someone else.', rows };
  }
}
