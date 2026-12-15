import { OX, WIDTH } from '../config';
import Phaser from 'phaser';
import type { PadButtons } from '../systems/gamepad';
import { CAST, SCENES, type CastId, type Line } from './script';

const FONT = 'Georgia, serif';
const W = 960;
/** the full screen, which can be wider than the 960 the box is laid out for */
const FULL = WIDTH;
const H = 540;
/** ignore advance presses this soon after a line appears, so a held attack can't skip it */
const LINE_GUARD_MS = 180;
const CHARS_PER_MS = 0.05;
/** who you see when they speak */
const PORTRAITS: Partial<Record<CastId, string>> = {
  kesh: 'boss_kesh', aune: 'npc_aune', mothqueen: 'npc_mothqueen', tull: 'npc_tull', verel: 'npc_verel', crownsman: 'realm_guard', tam: 'npc_tam', bailiff: 'npc_unspoken', reckoner: 'npc_unspoken', harrow: 'boss_ulmar', forfeit: 'boss_ulmar', mother: 'npc_hedra', lene: 'npc_lisbet', surveyor: 'npc_marshal', thug: 'realm_thug', baron: 'boss_baron', townsman: 'npc_osric', osric: 'npc_osric', lisbet: 'npc_lisbet', count: 'boss_count',
  unspoken: 'npc_unspoken', cinder: 'npc_cinder', auditor: 'npc_auditor', murrain: 'npc_murrain', crowned: 'npc_crowned',
  dunmore: 'npc_dunmore', sabet: 'npc_sabet', hask: 'realm_guard', emeric: 'npc_emeric', thane: 'npc_thane', ulmar: 'boss_champion', duke: 'npc_duke', boy: 'npc_boy', corven: 'boss_corven', vasht: 'boss_vasht', kestrel: 'npc_kestrel', oriel: 'npc_oriel', bram: 'npc_bram', nell: 'npc_nell', king: 'npc_king', marshal: 'npc_marshal', varrick: 'boss_houndlord', wren: 'boss_wren', hedra: 'npc_hedra', sett: 'boss_sett', ansa: 'npc_ansa', mab: 'npc_mab', ossian: 'npc_ossian', cultist: 'npc_cultist', prisoner: 'npc_prisoner', angel: 'boss_angel',
};

/**
 * Story scenes: a speech box at the bottom of the screen, or a title card on
 * black. A/J/K/Space/tap advances, and Menu/Esc skips the rest of the scene.
 * The world is paused by the host for as long as `open` is true.
 */
export class RealmDialogue {
  private scene: Phaser.Scene;
  private parts: Phaser.GameObjects.GameObject[] = [];
  private lines: Line[] = [];
  private index = 0;
  private shownAt = 0;
  private done?: () => void;
  private sceneNumber = 0;
  /** the line being written out, with its wrapping fixed up front so words never jump lines */
  private typing?: { text: Phaser.GameObjects.Text; full: string };
  private onClose: () => void;
  private ysraFace: () => string;
  /** every scene id played this session, for the regression suite */
  readonly played: string[] = [];

  constructor(scene: Phaser.Scene, onClose: () => void, ysraFace: () => string) {
    this.scene = scene;
    this.onClose = onClose;
    this.ysraFace = ysraFace;
  }

  get open(): boolean { return this.lines.length > 0; }

  play(id: string, done?: () => void): void {
    this.played.push(id);
    this.sceneNumber = this.played.length;
    this.lines = SCENES[id] ?? [];
    this.index = 0;
    this.done = done;
    if (this.lines.length === 0) { this.finish(); return; }
    this.render();
  }

  private clear(): void {
    for (const p of this.parts) p.destroy();
    this.parts = [];
  }

  private hud<T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T): T {
    o.setScrollFactor(0).setDepth(90);
    (o as unknown as { x: number }).x += OX; // laid out for 960, centred on wider screens
    this.parts.push(o);
    return o;
  }

  /** Shared widescreen framing. It turns ordinary story dialogue into a cutscene without hiding the world. */
  private frame(card = false): void {
    const top = this.hud(this.scene.add.rectangle(W / 2, 22, FULL, 44, 0x020102, card ? 1 : 0.94));
    const bottom = this.hud(this.scene.add.rectangle(W / 2, H - 18, FULL, 36, 0x020102, 1));
    const left = this.hud(this.scene.add.rectangle(10, H / 2, 20, H, 0x020102, 0.48));
    const right = this.hud(this.scene.add.rectangle(W - 10, H / 2, 20, H, 0x020102, 0.48));
    this.hud(this.scene.add.text(28, 12, `THE TITHE  ·  SCENE ${String(this.sceneNumber).padStart(2, '0')}`, {
      fontSize: '10px', fontFamily: FONT, color: '#8f8279', letterSpacing: 2,
    }));
    this.hud(this.scene.add.text(W - 28, 12, 'MENU / ESC  SKIP', {
      fontSize: '10px', fontFamily: FONT, color: '#6f6661', letterSpacing: 1,
    }).setOrigin(1, 0));
    if (this.index === 0) {
      for (const bar of [top, bottom, left, right]) bar.setAlpha(0);
      this.scene.tweens.add({ targets: [top, bottom, left, right], alpha: 1, duration: 260, ease: 'Sine.easeOut' });
    }
  }

  private render(): void {
    this.clear();
    this.typing = undefined;
    this.shownAt = this.scene.time.now;
    const line = this.lines[this.index];
    if (line.card) {
      const bg = this.hud(this.scene.add.image(W / 2, H / 2, 'card_art')).setInteractive().setAlpha(0.35).setScale(1.04);
      bg.on('pointerdown', () => this.advance());
      this.scene.tweens.add({ targets: bg, alpha: 1, scale: 1, duration: 900, ease: 'Sine.easeOut' });
      const title = this.hud(this.scene.add.text(W / 2, H / 2, line.text, {
        fontSize: '22px', fontFamily: FONT, color: '#e7e0d4', align: 'center', lineSpacing: 12, wordWrap: { width: 760 },
      }).setOrigin(0.5).setAlpha(0));
      this.scene.tweens.add({ targets: title, alpha: 1, y: H / 2 - 4, duration: 600, delay: 120, ease: 'Sine.easeOut' });
      this.frame(true);
    } else {
      // the whole screen advances, so a tap anywhere works and never reaches the world
      const shield = this.hud(this.scene.add.rectangle(W / 2, H / 2, FULL, H, 0x000000, 0.001)).setInteractive();
      shield.on('pointerdown', () => this.advance());
      this.frame();
      const cast = CAST[line.who];
      // A dim wash keeps the live world visible while separating it from the performance plane.
      this.hud(this.scene.add.rectangle(W / 2, H / 2, 900, H - 80, 0x070305, 0.16));
      const panel = this.hud(this.scene.add.rectangle(W / 2, H - 80, 900, 132, 0x050304, 0.96).setStrokeStyle(1, 0x6e1b1b));
      panel.setY(panel.y + 12).setAlpha(0);
      this.scene.tweens.add({ targets: panel, y: panel.y - 12, alpha: 1, duration: 190, ease: 'Sine.easeOut' });
      const face = line.who === 'ysra' ? this.ysraFace() : PORTRAITS[line.who];
      let textX = 56;
      if (face) {
        // the speaker, large, in a dark frame
        const halo = this.hud(this.scene.add.circle(92, H - 66, 48, 0x5c1414, 0.18));
        this.scene.tweens.add({ targets: halo, alpha: 0.34, duration: 850, yoyo: true, repeat: -1 });
        this.hud(this.scene.add.rectangle(92, H - 72, 96, 108, 0x120809).setStrokeStyle(1, 0x5c2020));
        const img = this.hud(this.scene.add.image(92, H - 18, face).setOrigin(0.5, 1));
        img.setScale(Math.min(96 / img.width, 100 / img.height));
        img.x -= 14; img.setAlpha(0);
        this.scene.tweens.add({ targets: img, x: img.x + 14, alpha: 1, duration: 240, ease: 'Sine.easeOut' });
        textX = 156;
      }
      if (cast.name) {
        this.hud(this.scene.add.rectangle(textX, H - 124, 3, 16, Phaser.Display.Color.HexStringToColor(cast.color).color));
        this.hud(this.scene.add.text(textX + 10, H - 128, cast.name.toUpperCase(), { fontSize: '14px', fontFamily: FONT, fontStyle: 'bold', color: cast.color, letterSpacing: 1 }));
      }
      const text = this.hud(this.scene.add.text(textX, cast.name ? H - 100 : H - 112, line.text, {
        fontSize: '17px', fontFamily: FONT, fontStyle: line.who === 'narrator' ? 'italic' : 'normal', color: line.who === 'narrator' ? '#c9c2b8' : '#f5f0e8', wordWrap: { width: 900 - textX + 8 }, lineSpacing: 4,
      }));
      const full = text.getWrappedText(line.text).join('\n');
      text.setWordWrapWidth(null).setText('');
      this.typing = { text, full };
    }
    const advance = this.hud(this.scene.add.text(W - 48, H - 30, '▼', { fontSize: '13px', color: '#a8a29e' }).setOrigin(1, 1));
    this.scene.tweens.add({ targets: advance, y: advance.y + 3, alpha: 0.5, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private advance(): void {
    if (this.scene.time.now - this.shownAt < LINE_GUARD_MS) return;
    // the first press finishes the line, the next moves on
    if (this.typing) { this.typing.text.setText(this.typing.full); this.typing = undefined; this.shownAt = this.scene.time.now; return; }
    this.index++;
    if (this.index >= this.lines.length) this.finish();
    else this.render();
  }

  private finish(): void {
    this.clear();
    this.typing = undefined;
    this.lines = [];
    const done = this.done;
    this.done = undefined;
    this.onClose();
    done?.();
  }

  updateInput(pressed: PadButtons, keys: Record<string, Phaser.Input.Keyboard.Key>): void {
    const J = Phaser.Input.Keyboard.JustDown;
    if (this.typing) {
      const n = Math.floor((this.scene.time.now - this.shownAt) * CHARS_PER_MS);
      this.typing.text.setText(this.typing.full.slice(0, n));
      if (n >= this.typing.full.length) this.typing = undefined;
    }
    if (pressed.menu || J(keys.esc)) { this.finish(); return; }
    if (pressed.a || pressed.x || J(keys.j) || J(keys.k) || J(keys.space)) this.advance();
  }
}
