import Phaser from 'phaser';

/** cheap enough for a phone: a capped handful of tweened rectangles at any moment */
const MAX_BITS = 40;
const MAX_STAINS = 60;
const MAX_CORPSES = 16;

export class RealmFx {
  private scene: Phaser.Scene;
  private live = 0;
  private stains: Phaser.GameObjects.Image[] = [];
  private corpses: Phaser.GameObjects.Image[] = [];
  /** crows on the scenery, until someone comes close */
  private crows: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** bits thrown out from a point, falling as they fade */
  burst(x: number, y: number, color: number, n: number, speed = 90, dir = 0): void {
    for (let i = 0; i < n && this.live < MAX_BITS; i++) {
      const size = 2 + Math.random() * 3;
      const bit = this.scene.add.rectangle(x, y, size, size, color).setDepth(13);
      const a = dir ? (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.6 : Math.random() * Math.PI * 2;
      const d = speed * (0.4 + Math.random() * 0.6);
      this.live++;
      this.scene.tweens.add({
        targets: bit, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6 + 14, alpha: 0, duration: 240 + Math.random() * 180,
        onComplete: () => { bit.destroy(); this.live--; },
      });
    }
  }

  /** blood on the ground stays where it fell, up to a limit */
  stain(x: number, y: number, gibs = false): void {
    const d = this.scene.add.image(x + (Math.random() - 0.5) * 16, y, gibs ? 'fx_gibs' : 'fx_blood').setOrigin(0.5, 1).setDepth(5).setFlipX(Math.random() < 0.5).setAlpha(0.9);
    this.stains.push(d);
    if (this.stains.length > MAX_STAINS) this.stains.shift()?.destroy();
  }

  /** the dead stay down, until there are too many of them to keep */
  corpse(sprite: Phaser.GameObjects.Image, dir: number, charred: boolean): void {
    sprite.setDepth(4).setTint(charred ? 0x1c1612 : 0x6f5f58);
    this.scene.tweens.add({ targets: sprite, angle: dir * 86, y: sprite.y + 2, duration: 300, ease: 'Bounce.easeOut' });
    this.corpses.push(sprite);
    if (this.corpses.length > MAX_CORPSES) {
      const old = this.corpses.shift();
      if (old) this.scene.tweens.add({ targets: old, alpha: 0, duration: 800, onComplete: () => old.destroy() });
    }
  }

  dust(x: number, y: number, n = 3): void {
    this.burst(x, y - 2, 0x8b8378, n, 40);
  }

  addCrow(x: number, y: number): void {
    this.crows.push(this.scene.add.image(x, y, 'scn_crow').setOrigin(0.5, 1).setDepth(6).setFlipX(Math.random() < 0.5));
  }

  updateCrows(px: number): void {
    for (const c of [...this.crows]) {
      if (Math.abs(c.x - px) > 110) continue;
      this.crows = this.crows.filter((q) => q !== c);
      c.setTexture('fx_crowfly');
      const dir = c.x < px ? -1 : 1;
      this.scene.tweens.add({ targets: c, x: c.x + dir * 300, y: c.y - 240, alpha: 0, scaleY: 0.7, duration: 1400, ease: 'Sine.easeIn', onComplete: () => c.destroy() });
    }
  }

  /** a fading copy of a sprite where it stands */
  ghost(from: Phaser.GameObjects.Image): void {
    const g = this.scene.add.image(from.x, from.y, from.texture.key).setOrigin(0.5, 1).setDepth(9)
      .setFlipX(from.flipX).setTint(0x7f1d1d).setAlpha(0.5).setScale(from.scaleX, from.scaleY).setAngle(from.angle);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 230, onComplete: () => g.destroy() });
  }

  /** the blade's arc, flung out from the wielder */
  slash(x: number, y: number, dir: number, up: boolean, scale: number): void {
    const s = this.scene.add.image(x + dir * 8, y, 'fx_slash').setOrigin(0, 0.5).setDepth(12).setFlipX(dir < 0).setFlipY(up).setAlpha(0.8).setScale(scale * 0.8);
    if (dir < 0) s.setOrigin(1, 0.5);
    this.scene.tweens.add({ targets: s, scaleX: scale * 1.15, scaleY: scale * 1.15, alpha: 0, duration: 170, ease: 'Quad.easeOut', onComplete: () => s.destroy() });
  }
}
