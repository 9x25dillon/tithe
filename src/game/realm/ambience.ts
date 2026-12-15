import Phaser from 'phaser';
import { HEIGHT, WIDTH } from '../config';

/**
 * The air itself: a few dozen motes drifting at three depths, so the screen is never quite still.
 * Dust hangs indoors and only shows where light falls (it sits under the darkness). Embers rise
 * where things burn, ash comes down outside, and spores hang in the fog.
 */
export type MoteKind = 'dust' | 'ember' | 'ash' | 'spore';

interface Mote {
  o: Phaser.GameObjects.Rectangle;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** how much the camera's movement carries it: under 1 is far, over 1 is close */
  par: number;
  phase: number;
  base: number;
}

const LOOK: Record<MoteKind, { color: number; n: number; vy: [number, number]; alpha: [number, number]; size: [number, number]; depthBelowDark: boolean }> = {
  dust: { color: 0xe7dcc0, n: 34, vy: [-4, 4], alpha: [0.25, 0.6], size: [1, 2], depthBelowDark: true },
  ember: { color: 0xf97316, n: 26, vy: [-38, -14], alpha: [0.45, 0.95], size: [1, 2.5], depthBelowDark: false },
  ash: { color: 0x9a948c, n: 30, vy: [8, 22], alpha: [0.25, 0.55], size: [1, 2.5], depthBelowDark: true },
  spore: { color: 0xd6dcc0, n: 30, vy: [-6, 3], alpha: [0.18, 0.45], size: [1, 2], depthBelowDark: false },
};

export class Ambience {
  private motes: Mote[] = [];
  private kind: MoteKind;
  private camX = NaN;
  private camY = NaN;

  constructor(scene: Phaser.Scene, kind: MoteKind) {
    this.kind = kind;
    const look = LOOK[kind];
    for (let i = 0; i < look.n; i++) {
      const par = [0.5, 0.85, 1.3][i % 3];
      const size = Phaser.Math.FloatBetween(look.size[0], look.size[1]) * (par > 1 ? 1.6 : par < 0.6 ? 0.8 : 1);
      const base = Phaser.Math.FloatBetween(look.alpha[0], look.alpha[1]) * (par > 1 ? 0.7 : 1);
      // close motes float over everything; the rest sit under the dark so only light shows them
      const depth = par > 1 || !look.depthBelowDark ? 51 : 12;
      const o = scene.add.rectangle(0, 0, size, size, look.color, base).setScrollFactor(0).setDepth(depth);
      if (kind === 'ember') o.setBlendMode(Phaser.BlendModes.ADD);
      this.motes.push({
        o, par, base, phase: Math.random() * Math.PI * 2,
        x: Math.random() * WIDTH, y: Math.random() * HEIGHT,
        vx: Phaser.Math.FloatBetween(-6, 6), vy: Phaser.Math.FloatBetween(look.vy[0], look.vy[1]),
      });
    }
  }

  update(dtMs: number, cam: Phaser.Cameras.Scene2D.Camera, wind = 0): void {
    const dx = Number.isNaN(this.camX) ? 0 : cam.scrollX - this.camX;
    const dy = Number.isNaN(this.camY) ? 0 : cam.scrollY - this.camY;
    this.camX = cam.scrollX;
    this.camY = cam.scrollY;
    // a jump cut (a respawn, a door) shouldn't smear every mote across the screen
    const cut = Math.abs(dx) > 200 || Math.abs(dy) > 200;
    const dt = Math.min(dtMs, 50) / 1000;
    const t = performance.now() / 1000;
    for (const m of this.motes) {
      m.x += (m.vx + wind * 40 + Math.sin(t * 0.7 + m.phase) * 6) * dt - (cut ? 0 : dx * m.par);
      m.y += m.vy * dt - (cut ? 0 : dy * m.par);
      if (m.x < -8) m.x += WIDTH + 16; else if (m.x > WIDTH + 8) m.x -= WIDTH + 16;
      if (m.y < -8) m.y += HEIGHT + 16; else if (m.y > HEIGHT + 8) m.y -= HEIGHT + 16;
      let alpha = m.base;
      if (this.kind === 'ember') alpha *= 0.6 + 0.4 * Math.sin(t * 9 + m.phase * 5);
      else alpha *= 0.75 + 0.25 * Math.sin(t * 1.3 + m.phase);
      m.o.setPosition(m.x, m.y).setAlpha(alpha);
    }
  }
}
