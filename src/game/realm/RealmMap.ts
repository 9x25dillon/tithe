import Phaser from 'phaser';
import type { PadButtons } from '../systems/gamepad';

import { WIDTH as RW } from '../config';
const DEPTH = 92;
const FONT = 'Georgia, serif';
const INK = 0x8f1414;
/** each road goes out along one line and back along the next, so a thumb can tell its places apart */
const ROAD_ROWS = [84, 134];
const PAST_ROWS = [208, 258];
const WEST_ROWS = [332, 382];
const ROAD_LABELS = [52, 176, 300];
/** thumb-sized, and they must not overlap: a test holds the map to this */
const HIT_W = 64;
const HIT_H = 44;

export interface MapPlace {
  id: string;
  title: string;
  blurb: string;
  region: string;
  regionName: string;
  cleared: boolean;
  /** where the story wants you */
  next: boolean;
  /** the place you're nearest */
  here: boolean;
}

interface MapHost {
  places: () => MapPlace[];
  pause: (open: boolean) => void;
  travel: (id: string) => void;
}

/** M / View / MAP button: both roads as one long walk. Pick anywhere on them and go there. */
export class RealmMap {
  private scene: Phaser.Scene;
  private host: MapHost;
  private parts: Phaser.GameObjects.GameObject[] = [];
  private places: (MapPlace & { x: number; y: number })[] = [];
  private index = 0;
  private ring?: Phaser.GameObjects.Arc;
  private title?: Phaser.GameObjects.Text;
  private info?: Phaser.GameObjects.Text;
  open = false;

  constructor(scene: Phaser.Scene, host: MapHost) {
    this.scene = scene;
    this.host = host;
  }

  /** each road, out and back on two lines */
  private layout(list: MapPlace[]): (MapPlace & { x: number; y: number })[] {
    const line = (n: number, i: number) => 70 + (n > 1 ? (820 * i) / (n - 1) : 0);
    const wobble = (i: number) => Math.sin(i * 1.9) * 2;
    const lay = (places: MapPlace[], [top, bottom]: number[]) => {
      const bend = Math.ceil(places.length / 2);
      return places.map((p, i) => (i < bend
        ? { ...p, x: line(bend, i), y: top + wobble(i) }
        : { ...p, x: line(bend, places.length - 1 - i + (bend - (places.length - bend))), y: bottom + wobble(i) }));
    };
    return [...lay(list.filter((p) => p.region === 'road'), ROAD_ROWS), ...lay(list.filter((p) => p.region === 'past'), PAST_ROWS), ...lay(list.filter((p) => p.region === 'west'), WEST_ROWS)];
  }

  private add<T extends Phaser.GameObjects.GameObject>(o: T): T {
    (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0);
    (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(DEPTH);
    this.parts.push(o);
    return o;
  }

  private text(x: number, y: number, s: string, size: number, color: string): Phaser.GameObjects.Text {
    return this.add(this.scene.add.text(x, y, s, { fontSize: `${size}px`, fontFamily: FONT, color }));
  }

  toggle(): void {
    if (this.open) this.close();
    else this.show();
  }

  private show(): void {
    this.open = true;
    this.host.pause(true);
    this.places = this.layout(this.host.places());
    const s = this.scene;
    // takes every tap that isn't on the map itself, so nothing reaches the world beneath
    this.add(s.add.rectangle(0, 0, RW, 540, 0x050306, 0.97).setOrigin(0).setInteractive());
    this.text(RW / 2, 26, 'THE ROADS OF AVERNE', 22, '#e7e0d4').setOrigin(0.5, 0);
    this.text(RW - 44, 40, '✕', 26, '#a8a29e').setOrigin(0.5);
    this.add(s.add.zone(RW - 44, 40, 84, 72).setInteractive({ useHandCursor: true })).on('pointerdown', () => this.close());

    const g = this.add(s.add.graphics());
    (['road', 'past', 'west'] as const).forEach((region, row) => {
      const list = this.places.filter((p) => p.region === region);
      this.text(40, ROAD_LABELS[row], list[0]?.regionName ?? '', 13, '#a8a29e');
      g.lineStyle(3, 0x3a2a22, 1).beginPath();
      list.forEach((p, i) => { if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
      g.strokePath();
    });

    this.places.forEach((p, i) => {
      const color = p.next ? 0xf9d68c : p.cleared ? 0x78716c : INK;
      g.fillStyle(0x050306, 1).fillCircle(p.x, p.y, 9);
      g.lineStyle(2, color, 1).strokeCircle(p.x, p.y, 8);
      if (p.cleared || p.next) g.fillStyle(color, 1).fillCircle(p.x, p.y, 4);
      if (p.here) g.fillStyle(0xe7e0d4, 1).fillTriangle(p.x - 7, p.y - 24, p.x + 7, p.y - 24, p.x, p.y - 13);
      const hit = this.add(s.add.zone(p.x, p.y, HIT_W, HIT_H).setInteractive({ useHandCursor: true }));
      hit.on('pointerdown', () => { if (this.index === i) this.go(); else this.select(i); });
    });

    this.ring = this.add(s.add.circle(0, 0, 14).setStrokeStyle(2, 0xe7e0d4));
    this.title = this.text(40, 424, '', 20, '#e7e0d4');
    this.info = this.text(40, 454, '', 14, '#a8a29e').setWordWrapWidth(640);
    const button = this.add(s.add.rectangle(816, 462, 208, 58, 0x2a0d0d).setStrokeStyle(2, INK).setInteractive({ useHandCursor: true }));
    button.on('pointerdown', () => this.go());
    this.text(816, 462, 'TRAVEL', 18, '#e7e0d4').setOrigin(0.5);
    const start = this.places.findIndex((p) => p.next);
    this.select(Math.max(0, start >= 0 ? start : this.places.findIndex((p) => p.here)));
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    for (const o of this.parts) o.destroy();
    this.parts = [];
    this.host.pause(false);
  }

  private select(i: number): void {
    this.index = i;
    const p = this.places[i];
    this.ring?.setPosition(p.x, p.y);
    this.title?.setText(p.title);
    const state = p.here ? 'You are here.' : p.next ? 'The story is waiting here.' : p.cleared ? 'You have been through here.' : 'You have not walked this far.';
    this.info?.setText(`${p.blurb}.\n${p.regionName}. ${state}`);
  }

  private go(): void {
    const id = this.places[this.index].id;
    this.close();
    this.host.travel(id);
  }

  /** the nearest place on the next line up or down */
  private step(dir: -1 | 1): void {
    const p = this.places[this.index];
    let best = -1;
    let bestD = Infinity;
    this.places.forEach((q, i) => {
      if (Math.sign(q.y - p.y) !== dir || Math.abs(q.y - p.y) < 30) return;
      const d = Math.abs(q.y - p.y) * 2 + Math.abs(q.x - p.x);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0) this.select(best);
  }

  updateInput(pressed: PadButtons, k: Record<string, Phaser.Input.Keyboard.Key>): void {
    const J = Phaser.Input.Keyboard.JustDown;
    if (pressed.b || pressed.view || pressed.menu || J(k.m) || J(k.esc)) { this.close(); return; }
    if (pressed.a || J(k.space) || J(k.k) || J(k.j)) { this.go(); return; }
    const n = this.places.length;
    if (pressed.left || J(k.left) || J(k.a)) this.select((this.index - 1 + n) % n);
    if (pressed.right || J(k.right) || J(k.d)) this.select((this.index + 1) % n);
    if (pressed.up || J(k.up) || J(k.w)) this.step(-1);
    if (pressed.down || J(k.down) || J(k.s)) this.step(1);
  }
}
