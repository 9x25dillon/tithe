import Phaser from 'phaser';
import type { Victim } from './RealmEnvironment';

const TILE = 16;
const FOLLOW_GAP = 46;
/** past this, a follower is hurried along to you rather than left stuck on the terrain */
const LEASH_PX = 340;
const SIGHT_PX = 320;
const REACH_PX = 40;
const ATTACK_MS = 850;
const ATTACK_DAMAGE = 9;
const CAST_RANGE_PX = 300;
const CAST_MS = 1300;
const CAST_DAMAGE = 24;
const CAST_FLIGHT_MS = 180;
const HEAL_RANGE_PX = 260;
const HEAL_MS = 5000;
const HEAL_AMOUNT = 14;
const HEAL_BELOW = 0.8;
/** a witch knocked flat gets up again: only a follower's death ends a run */
const DOWN_MS = 6000;

export interface Ally {
  sprite: Phaser.Physics.Arcade.Sprite;
  hp: number;
  maxHp: number;
  /** follow: stays by you and can't fight back · fight: goes for the nearest enemy · cast: stays by you and throws direct harm · heal: stays by you and binds your wounds */
  mode: 'follow' | 'fight' | 'cast' | 'heal';
  /** cast: ms until she's back on her feet */
  downMs?: number;
  timer: number;
  /** so a flat line of men doesn't move as one */
  pace: number;
  collider: Phaser.Physics.Arcade.Collider;
}

export interface AllyHost {
  player: () => Phaser.Physics.Arcade.Sprite;
  layer: () => Phaser.Tilemaps.TilemapLayer;
  tile: (tx: number, ty: number) => number;
  enemies: () => Victim[];
  hurtEnemy: (v: Victim, damage: number, dir: number) => void;
  /** a follower has gone down: the story can't go on without them */
  lost: () => void;
  fallen: (sprite: Phaser.GameObjects.Image, dir: number) => void;
  /** her share of her health, and a way to give some back */
  hpShare: () => number;
  heal: (amount: number, x: number, y: number) => void;
  gravity: number;
  worldH: number;
}

/** The people at Ysra's side: an escort to keep alive, or a company to fight among. */
export class RealmAllies {
  list: Ally[] = [];
  private scene: Phaser.Scene;
  private host: AllyHost;

  constructor(scene: Phaser.Scene, host: AllyHost) {
    this.scene = scene;
    this.host = host;
  }

  add(texture: string, x: number, y: number, mode: Ally['mode'], hp: number): Ally {
    const sprite = this.scene.physics.add.sprite(x, y, texture).setOrigin(0.5, 1).setDepth(8);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setGravityY(this.host.gravity).setCollideWorldBounds(true);
    const ally: Ally = { sprite, hp, maxHp: hp, mode, timer: Math.random() * ATTACK_MS, pace: 0.88 + Math.random() * 0.24, collider: this.scene.physics.add.collider(sprite, this.host.layer()) };
    this.list.push(ally);
    return ally;
  }

  /** the nearest of them to a point, within reach */
  nearest(x: number, y: number, within: number): Ally | undefined {
    let best: Ally | undefined;
    let d = within;
    for (const a of this.list) {
      const n = Math.hypot(a.sprite.x - x, a.sprite.y - y);
      if (n < d) { d = n; best = a; }
    }
    return best;
  }

  hurt(a: Ally, damage: number, fromX: number): void {
    a.hp -= damage;
    a.sprite.setTint(0xff5c5c);
    this.scene.time.delayedCall(90, () => { if (a.sprite.active && a.hp > 0) a.sprite.clearTint(); });
    (a.sprite.body as Phaser.Physics.Arcade.Body).setVelocityX((a.sprite.x < fromX ? -1 : 1) * 120);
    if (a.hp > 0) return;
    if (a.mode === 'cast' || a.mode === 'heal') {
      a.hp = 1;
      a.downMs = DOWN_MS;
      a.sprite.setAngle(a.sprite.x < fromX ? -80 : 80).setTint(0x77706a);
      return;
    }
    this.list = this.list.filter((q) => q !== a);
    a.collider.destroy();
    (a.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
    this.host.fallen(a.sprite, a.sprite.x < fromX ? -1 : 1);
    if (a.mode === 'follow') this.host.lost();
  }

  update(dt: number): void {
    const pl = this.host.player();
    for (const a of [...this.list]) {
      const body = a.sprite.body as Phaser.Physics.Arcade.Body;
      const grounded = body.blocked.down;
      const toPlayer = pl.x - a.sprite.x;
      a.timer -= dt;
      if (a.downMs !== undefined) {
        a.downMs -= dt;
        body.setVelocityX(0);
        if (a.downMs > 0) continue;
        a.downMs = undefined;
        a.hp = a.maxHp / 2;
        a.sprite.setAngle(0).clearTint();
      }
      // a follower never gets stuck, drowned or left behind
      if (a.mode !== 'fight' && (Math.abs(toPlayer) > LEASH_PX || a.sprite.y > this.host.worldH * TILE || isWet(this.host.tile(Math.floor(a.sprite.x / TILE), Math.floor((a.sprite.y - 8) / TILE))))) {
        body.reset(pl.x - Math.sign(toPlayer || 1) * 30, pl.y - 2);
        continue;
      }
      let target = 0;
      if (a.mode === 'fight') {
        let bestD = SIGHT_PX;
        let foe: Victim | undefined;
        for (const v of this.host.enemies()) {
          const d = Math.abs(v.sprite.x - a.sprite.x);
          if (d < bestD && Math.abs(v.sprite.y - a.sprite.y) < 90) { bestD = d; foe = v; }
        }
        if (foe) {
          const dir = foe.sprite.x < a.sprite.x ? -1 : 1;
          a.sprite.setFlipX(dir < 0);
          if (bestD > REACH_PX) target = dir;
          else if (a.timer <= 0) {
            a.timer = ATTACK_MS;
            this.host.hurtEnemy(foe, ATTACK_DAMAGE, dir);
          }
        } else if (Math.abs(toPlayer) > 90) target = Math.sign(toPlayer);
      } else {
        if (Math.abs(toPlayer) > FOLLOW_GAP) target = Math.sign(toPlayer);
        if (a.mode === 'cast' && a.timer <= 0) this.castAt(a);
        if (a.mode === 'heal' && a.timer <= 0 && Math.abs(toPlayer) < HEAL_RANGE_PX && this.host.hpShare() < HEAL_BELOW) {
          a.timer = HEAL_MS;
          this.host.heal(HEAL_AMOUNT, a.sprite.x, a.sprite.y);
        }
      }
      body.setVelocityX(target * 165 * a.pace);
      if (target) a.sprite.setFlipX(target < 0);
      if (grounded && (body.blocked.left || body.blocked.right) && target) body.setVelocityY(-500);
    }
  }

  /** a witch's bolt: it can't miss, so it's only a matter of who's in range */
  private castAt(a: Ally): void {
    let bestD = CAST_RANGE_PX;
    let foe: Victim | undefined;
    for (const v of this.host.enemies()) {
      const d = Math.hypot(v.sprite.x - a.sprite.x, v.sprite.y - a.sprite.y);
      if (d < bestD) { bestD = d; foe = v; }
    }
    if (!foe) return;
    a.timer = CAST_MS;
    a.sprite.setFlipX(foe.sprite.x < a.sprite.x);
    const bolt = this.scene.add.image(a.sprite.x, a.sprite.y - 30, 'fx_bolt').setDepth(12).setTint(0xa78bfa);
    this.scene.tweens.add({ targets: bolt, x: foe.sprite.x, y: foe.sprite.y - 16, duration: CAST_FLIGHT_MS, onComplete: () => bolt.destroy() });
    this.host.hurtEnemy(foe, CAST_DAMAGE, foe.sprite.x < a.sprite.x ? -1 : 1);
  }

  onRespawn(x: number, y: number): void {
    for (const a of this.list) {
      a.hp = a.maxHp;
      a.downMs = undefined;
      a.sprite.setAngle(0).clearTint();
      (a.sprite.body as Phaser.Physics.Arcade.Body).reset(x - 24 - Math.random() * 40, y - 2);
    }
  }

  clear(): void {
    for (const a of this.list) { a.collider.destroy(); a.sprite.destroy(); }
    this.list = [];
  }
}

const WATER_ID = 18;
function isWet(id: number): boolean { return id === WATER_ID; }
