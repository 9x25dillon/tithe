import Phaser from 'phaser';
import { drawBosses } from './bossArt';
import { TILE_INFO, T } from '../realm/tiles';
import { TILE } from '../realm/worldGen';
import { bakeArt, inkSprite } from './art';

/** those who've been at it a while */
const BLOODIED = /^(realm_(thug|soldier|hunter|guard|hound|houndknight|gnawer|paleflock|chainknight|penitent|cultist)|boss_|hero_|young_|stump_|wreck_|emeric_)/;

/**
 * No art assets - every texture is drawn procedurally with Graphics and
 * baked into the texture cache once at boot.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.makeTiles();
    this.makeSprites();
    this.makeLightBrush();
    bakeArt(this);
    this.scene.start('Title');
  }

  private makeTiles(): void {
    const ids = Object.keys(TILE_INFO).map(Number);
    const count = Math.max(...ids) + 1;
    const tiles = this.textures.createCanvas('realmTiles', count * TILE, TILE);
    const ctx = tiles?.getContext();
    if (!tiles || !ctx) return;
    const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const id of ids) {
      const [base, hi] = TILE_INFO[id].color;
      const ox = id * TILE;
      const px = (x: number, y: number, w: number, h: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(ox + x, y, w, h); };
      const speckle = (color: string, n: number, size = 2) => {
        for (let i = 0; i < n; i++) px(Math.floor(rand() * (TILE - size + 1)), Math.floor(rand() * (TILE - size + 1)), size, size, color);
      };
      /** ground: mottled, with grit that catches the light and pits that don't */
      const earth = () => {
        px(0, 0, TILE, TILE, hex(base));
        for (let i = 0; i < 16; i++) px(Math.floor(rand() * TILE), Math.floor(rand() * TILE), 2 + Math.floor(rand() * 4), 1 + Math.floor(rand() * 3), `rgba(0,0,0,${0.05 + rand() * 0.1})`);
        for (let i = 0; i < 3; i++) px(Math.floor(rand() * TILE), Math.floor(rand() * TILE), 2, 1, `${hex(hi)}66`);
      };
      /** masonry: worn courses, each stone its own shade, deep mortar */
      const bricks = (blood = 0) => {
        px(0, 0, TILE, TILE, hex(base));
        const stones: [number, number, number, number][] = [[0, 0, 5, 7], [6, 0, 10, 7], [0, 8, 11, 7], [12, 8, 4, 7]];
        for (const [x, y, w, h] of stones) {
          px(x, y, w, h, `rgba(255,255,255,${rand() * 0.05})`);
          px(x, y, w, 1, hex(hi));
          px(x, y + h - 1, w, 1, 'rgba(0,0,0,0.3)');
        }
        px(0, 7, TILE, 1, 'rgba(0,0,0,0.7)'); px(0, 15, TILE, 1, 'rgba(0,0,0,0.7)'); px(5, 0, 1, 7, 'rgba(0,0,0,0.7)'); px(11, 8, 1, 7, 'rgba(0,0,0,0.7)');
        for (let i = 0; i < 8; i++) px(Math.floor(rand() * TILE), Math.floor(rand() * TILE), 1, 1, 'rgba(0,0,0,0.35)');
        if (blood) { speckle('rgba(90,6,10,0.75)', blood, 1); px(9, 8, 1, 5, 'rgba(70,4,8,0.6)'); }
      };
      switch (id) {
        case T.TRUNK:
          px(4, 0, 8, TILE, hex(base));
          px(5, 0, 2, TILE, hex(hi));
          px(10, 0, 2, TILE, 'rgba(0,0,0,0.5)');
          for (let y = 1; y < TILE; y += 4) px(6 + (y % 3), y, 3, 1, 'rgba(0,0,0,0.45)');
          break;
        case T.LEAVES:
          // what's left of the leaves: a thin grey canopy you can see through
          for (let i = 0; i < 26; i++) px(Math.floor(rand() * 15), Math.floor(rand() * 15), 2, 1 + Math.floor(rand() * 2), rand() < 0.5 ? hex(base) : hex(hi));
          break;
        case T.TORCH:
          px(7, 6, 2, 10, '#3a2614');
          px(6, 2, 4, 5, hex(hi));
          px(7, 3, 2, 3, '#fff0b0');
          break;
        case T.HERB:
          px(7, 8, 2, 8, '#2c3a1c');
          px(5, 4, 6, 5, '#6b4f9c');
          px(7, 5, 2, 2, '#d8cfe8');
          break;
        case T.GRASS:
          earth();
          // dead grass: a matted crust with blades hanging over the lip
          px(0, 0, TILE, 3, hex(hi));
          px(0, 3, TILE, 1, 'rgba(0,0,0,0.6)');
          for (let x = 0; x < TILE; x += 2) px(x, 3, 1, 1 + Math.floor(rand() * 3), hex(hi));
          speckle('#6a6636', 5, 1);
          break;
        case T.DIRT:
          earth();
          break;
        case T.DECK:
          ctx.fillStyle = '#33241a'; ctx.fillRect(ox, 0, TILE, TILE);
          ctx.fillStyle = '#4a3522'; ctx.fillRect(ox, 1, TILE, 6); ctx.fillRect(ox, 9, TILE, 6);
          ctx.fillStyle = '#14100c'; ctx.fillRect(ox, 7, TILE, 2); ctx.fillRect(ox, 15, TILE, 1); ctx.fillRect(ox + 5, 1, 1, 6); ctx.fillRect(ox + 11, 9, 1, 6);
          break;
        case T.STONE:
        case T.BEDROCK:
          earth();
          ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(ox + 2, 2); ctx.lineTo(ox + 7, 6); ctx.lineTo(ox + 6, 11); ctx.lineTo(ox + 12, 15); ctx.stroke();
          break;
        case T.LAVA:
          px(0, 0, TILE, TILE, hex(base));
          px(0, 0, TILE, 3, hex(hi));
          speckle('#fde68a', 4, 2);
          speckle('rgba(0,0,0,0.5)', 5, 2);
          break;
        case T.WATER:
          px(0, 0, TILE, TILE, 'rgba(26, 48, 36, 0.72)');
          px(2, 4, 5, 1, 'rgba(120, 150, 110, 0.3)'); px(9, 10, 5, 1, 'rgba(120, 150, 110, 0.25)');
          speckle('rgba(90, 110, 40, 0.3)', 3, 1);
          break;
        case T.PORTAL:
          px(0, 0, TILE, TILE, hex(base));
          px(1, 1, 14, 14, hex(hi));
          px(3, 3, 10, 13, 'rgba(0,0,0,0.85)');
          break;
        case T.EXIT: {
          const grad = ctx.createLinearGradient(ox, 0, ox, TILE);
          grad.addColorStop(0, 'rgba(220, 190, 110, 0.85)');
          grad.addColorStop(1, 'rgba(120, 50, 10, 0.8)');
          ctx.fillStyle = grad; ctx.fillRect(ox, 0, TILE, TILE);
          speckle('rgba(255,240,200,0.8)', 3, 1);
          break;
        }
        case T.WARD:
          // bedrock of the world's edge: rough, dark, seamless, so a wall of it doesn't read as a grid
          px(0, 0, TILE, TILE, hex(base));
          for (let i = 0; i < 10; i++) px(Math.floor(rand() * TILE), Math.floor(rand() * TILE), 2 + Math.floor(rand() * 4), 1 + Math.floor(rand() * 3), `rgba(0,0,0,${0.15 + rand() * 0.2})`);
          for (let i = 0; i < 3; i++) px(Math.floor(rand() * TILE), Math.floor(rand() * TILE), 2, 1, `${hex(hi)}55`);
          break;
        case T.BARRICADE:
        case T.PALISADE:
          px(0, 0, TILE, TILE, '#0b0705');
          for (const x of [1, 6, 11]) { px(x, 0, 4, TILE, hex(base)); px(x, 0, 1, TILE, hex(hi)); px(x + 3, 0, 1, TILE, 'rgba(0,0,0,0.5)'); }
          px(0, 6, TILE, 2, '#16100a');
          break;
        case T.WOOD:
          px(0, 0, TILE, TILE, hex(base));
          px(0, 0, TILE, 1, hex(hi)); px(0, 8, TILE, 1, hex(hi));
          px(0, 7, TILE, 1, '#120b05'); px(0, 15, TILE, 1, '#120b05');
          px(5, 1, 1, 6, '#1c1208'); px(11, 9, 1, 6, '#1c1208');
          speckle('rgba(0,0,0,0.25)', 6, 1);
          break;
        case T.COBBLE:
          bricks(3);
          break;
        case T.CASTLE:
          bricks(1);
          break;
        case T.PLASTER:
          bricks(0);
          speckle('rgba(0,0,0,0.3)', 12, 2);
          break;
        case T.SEWER:
          bricks(0);
          speckle('#1a3024', 6, 2);
          px(3, 8, 1, 8, 'rgba(40, 70, 40, 0.55)');
          break;
        case T.ROOF:
          px(0, 0, TILE, TILE, hex(base));
          for (const [x, y] of [[0, 0], [8, 0], [4, 8], [12, 8], [-4, 8]]) { px(Math.max(0, x), y, 7, 3, hex(hi)); px(Math.max(0, x), y + 6, 7, 1, 'rgba(0,0,0,0.6)'); }
          break;
        case T.FLESH:
          px(0, 0, TILE, TILE, hex(base));
          speckle(hex(hi), 9, 3);
          speckle('#1a0509', 6, 2);
          px(3, 2, 1, 12, '#120306'); px(10, 0, 1, 10, '#120306');
          speckle('rgba(220,190,160,0.25)', 2, 1); // it may be teeth
          break;
        case T.STAKE:
          px(7, 0, 3, TILE, hex(hi));
          px(8, 0, 1, TILE, '#120b05');
          px(7, 4, 3, 4, 'rgba(90,6,10,0.7)');
          break;
        case T.BARS:
          for (const x of [2, 7, 12]) { px(x, 0, 2, TILE, hex(hi)); px(x + 1, 0, 1, TILE, 'rgba(0,0,0,0.5)'); }
          break;
        case T.CRATE:
          px(0, 0, TILE, TILE, hex(base));
          ctx.strokeStyle = hex(hi); ctx.strokeRect(ox + 1.5, 1.5, TILE - 3, TILE - 3);
          ctx.beginPath(); ctx.moveTo(ox + 2, 2); ctx.lineTo(ox + 14, 14); ctx.stroke();
          px(0, 15, TILE, 1, '#0d0805');
          break;
        case T.CANVAS:
          px(0, 0, TILE, TILE, 'rgba(58, 52, 41, 0.92)');
          px(0, 5, TILE, 1, hex(hi));
          speckle('rgba(0,0,0,0.35)', 6, 1);
          speckle('rgba(80,10,10,0.5)', 2, 1);
          break;
        case T.WEB:
          for (let i = 0; i < TILE; i += 3) { px(i, i, 1, 1, hex(hi)); px(TILE - 1 - i, i, 1, 1, hex(hi)); }
          px(7, 0, 1, TILE, `${hex(hi)}88`); px(0, 7, TILE, 1, `${hex(hi)}88`);
          break;
        case T.BRUSH:
          for (const x of [1, 4, 7, 10, 13]) px(x, 4 + (x % 3) * 2, 2, 12 - (x % 3) * 2, hex(hi));
          px(5, 8, 1, 8, '#1a2110'); px(11, 6, 1, 10, '#1a2110');
          break;
        case T.MUD:
          earth();
          px(0, 0, TILE, 2, hex(hi));
          px(3, 2, 4, 1, 'rgba(0,0,0,0.5)');
          break;
        case T.LADDER:
          px(3, 0, 2, TILE, hex(hi)); px(11, 0, 2, TILE, hex(hi)); px(3, 3, 10, 2, hex(hi)); px(3, 11, 10, 2, hex(hi));
          px(4, 0, 1, TILE, 'rgba(0,0,0,0.4)'); px(12, 0, 1, TILE, 'rgba(0,0,0,0.4)');
          break;
        case T.OIL:
          px(0, 13, TILE, 3, hex(hi));
          px(3, 13, 5, 1, 'rgba(170, 140, 60, 0.45)');
          break;
        case T.ROPE:
          px(7, 0, 2, TILE, hex(hi));
          for (let y = 0; y < TILE; y += 3) px(7, y, 2, 1, 'rgba(0,0,0,0.4)');
          break;
        case T.ROTTEN:
          px(0, 0, TILE, TILE, hex(base));
          px(0, 2, 6, 2, hex(hi)); px(9, 2, 7, 2, hex(hi));
          px(6, 0, 3, TILE, '#090603');
          break;
        case T.OLDSTONE:
          px(2, 0, 12, TILE, hex(base));
          px(2, 0, 1, TILE, '#3a4650');
          px(7, 3, 2, 6, hex(hi)); px(5, 11, 6, 1, hex(hi));
          speckle('rgba(0,0,0,0.5)', 5, 1);
          break;
        case T.BRAZIER:
          px(7, 8, 2, 8, '#17171a'); px(3, 6, 10, 3, '#17171a');
          px(4, 1, 8, 5, hex(hi));
          px(6, 2, 4, 3, '#fde047');
          break;
        case T.COPPER:
        case T.IRON:
        case T.SOULSTONE: {
          // a seam you can see from across a cave: fat nuggets with a lit face and a dark underside (Nov 19)
          earth();
          const lit = id === T.COPPER ? '#e8a066' : id === T.IRON ? '#e4e8ee' : '#ff5a78';
          for (const [x, y, w, h] of [[2, 3, 4, 3], [9, 1, 3, 3], [10, 8, 4, 4], [3, 10, 3, 3], [7, 6, 2, 2]] as const) {
            px(x, y + 1, w, h, 'rgba(0,0,0,0.6)');
            px(x, y, w, h, hex(hi));
            px(x, y, w - 1, 1, lit);
            px(x, y, 1, h - 1, lit);
          }
          break;
        }
        default:
          earth();
      }
    }
    tiles.refresh();
  }

  private makeSprites(): void {
    const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
      const g = this.add.graphics();
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
      if (!key.startsWith('fx_') && !key.startsWith('icon_')) inkSprite(this, key, { blood: BLOODIED.test(key) });
    };

    drawBosses(make);

    // ---- the cast ----
    // Ysra: ash-white braid and black cloak; Part I's Ysra carries the Long Tally and a collector's crossbow on her left forearm.
    // Each pose moves the legs and the cloak's hem, so running reads as running.
    interface Look { hair: number; cloak: number; tunic: number; slab: boolean; iron: boolean; mark: boolean; braid: boolean; stump?: boolean }
    const shade = (c: number, k: number) => {
      const r = (c >> 16) & 255, gg = (c >> 8) & 255, b = c & 255;
      const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1))));
      return (f(r) << 16) | (f(gg) << 8) | f(b);
    };
    const pose = (key: string, look: Look, legs: [number, number, number, number], hem: number, lift = 0) => make(key, 30, 46, (g) => {
      if (look.slab) {
        // the Long Tally: a collector's blade, long and narrow, its back cut with a notch for every debt paid
        g.fillStyle(0x3b3b42, 1); g.fillTriangle(3, 6 + lift, 6, 4 + lift, 27, 41); g.fillTriangle(3, 6 + lift, 25, 43, 27, 41);
        g.lineStyle(1, 0x9a9aa4, 1).lineBetween(6, 4 + lift, 27, 41);
        g.lineStyle(1, 0x18181c, 1).lineBetween(3, 7 + lift, 25, 43);
        // the notches: short dark cuts along the back edge, evenly spaced like a tally
        g.lineStyle(1, 0x111114, 1);
        for (let k = 0; k < 7; k++) { const t = 0.16 + k * 0.11; const x = 3 + 22 * t, y = 7 + lift + (36 - lift) * t; g.lineBetween(x, y, x + 2, y - 1); }
        g.fillStyle(0x4a2a1a, 1).fillRect(3, 3 + lift, 3, 4);
        g.fillStyle(0x8a7a5a, 1).fillRect(2, 6 + lift, 5, 1); // a plain iron guard
      } else { g.fillStyle(0x9ca3af, 1).fillRect(4, 26 + lift, 2, 14); g.fillStyle(0xd6d3d1, 1).fillRect(4, 26 + lift, 1, 14); g.fillStyle(0x3f2d1a, 1).fillRect(3, 22 + lift, 4, 4); } // a plain blade at the hip
      // boots, with a scuffed toe
      g.fillStyle(0x0c0a09, 1).fillRect(legs[0], 38 - legs[1], 4, 8).fillRect(legs[2], 38 - legs[3], 4, 8);
      g.fillStyle(0x2a241f, 1).fillRect(legs[0], 44 - legs[1], 5, 2).fillRect(legs[2], 44 - legs[3], 5, 2);
      // the cloak: a dark fold down the far side, a lit edge on the near
      g.fillStyle(look.cloak, 1).fillTriangle(5 - hem, 43, 15, 16 + lift, 25 - hem, 43);
      g.fillStyle(shade(look.cloak, 0.55), 1).fillTriangle(15, 18 + lift, 25 - hem, 43, 18 - hem, 43);
      g.lineStyle(1, shade(look.cloak, 1.35), 1).lineBetween(15, 17 + lift, 5 - hem, 43);
      g.fillStyle(look.cloak, 1);
      for (const t of [6, 11, 16, 21]) g.fillTriangle(t - hem, 42, t + 3 - hem, 42, t + 1 - hem, 46); // torn at the hem
      // tunic, belt and buckle
      g.fillStyle(look.tunic, 1).fillRect(10, 18 + lift, 10, 20 - lift);
      g.fillStyle(shade(look.tunic, 0.6), 1).fillRect(17, 18 + lift, 3, 20 - lift);
      // Harness, seams and a small cloak clasp give the torso a readable structure.
      g.lineStyle(1, 0x17110c, 0.9).lineBetween(11, 19 + lift, 19, 34).lineBetween(19, 19 + lift, 11, 34);
      g.lineStyle(1, shade(look.tunic, 1.35), 0.8).lineBetween(12, 20 + lift, 12, 28);
      g.fillStyle(0x17110c, 1).fillRect(10, 29, 10, 2);
      g.fillStyle(0x8a7a5a, 1).fillRect(14, 29, 2, 2);
      // a high collar and the shadow under the jaw
      g.fillStyle(shade(look.cloak, 0.8), 1).fillRect(9, 15 + lift, 12, 4);
      g.fillStyle(0x8a7a5a, 1).fillCircle(10, 17 + lift, 1.5);
      g.fillStyle(0xd9c4a8, 1).fillRoundedRect(10, 5 + lift, 10, 11, 3); // face
      g.fillStyle(0xb39a80, 1).fillRect(17, 6 + lift, 3, 9);
      g.fillStyle(0x6b5a48, 1).fillRect(11, 14 + lift, 8, 1);
      // hair: a crown, a fringe in strands, the braid
      g.fillStyle(look.hair, 1).fillRoundedRect(9, 2 + lift, 12, 6, 3);
      g.fillRect(10, 6 + lift, 2, 3).fillRect(13, 6 + lift, 1, 2);
      g.fillStyle(shade(look.hair, 0.7), 1).fillRect(18, 3 + lift, 3, 5);
      g.fillStyle(shade(look.hair, 1.18), 1).fillRect(11, 3 + lift, 6, 1);
      g.fillStyle(look.hair, 1);
      if (look.braid) {
        const bx = 19 - Math.min(hem, 3);
        for (let y = 6; y < 21; y += 3) {
          g.fillStyle(y % 6 ? shade(look.hair, 0.72) : look.hair, 1).fillEllipse(bx + ((y / 3) % 2), y + lift, 4, 4);
        }
        g.fillStyle(0x4a2a1a, 1).fillRect(bx, 20 + lift, 3, 1);
      }
      if (look.mark) g.fillStyle(0x7f1d1d, 1).fillRect(11, 15 + lift, 7, 2).fillStyle(0xb91c1c, 1).fillRect(13, 15 + lift, 2, 1); // the mark, bleeding through a wrap
      // eyes, hard under the brow
      g.fillStyle(0x3a2a20, 1).fillRect(12, 8 + lift, 3, 1).fillRect(16, 8 + lift, 3, 1);
      g.fillStyle(0x1c1917, 1).fillRect(13, 9 + lift, 2, 2).fillRect(17, 9 + lift, 2, 2);
      g.fillStyle(0x8a5e48, 1).fillRect(15, 10 + lift, 1, 3).fillRect(14, 13 + lift, 3, 1);
      if (look.iron) g.fillStyle(0x7f1d1d, 0.9).fillRect(11, 11 + lift, 3, 1); // old cheek scar
      if (look.iron) {
        // a leather bracer with a small collector's crossbow strapped along the forearm
        g.fillStyle(0x3a2a1c, 1).fillRoundedRect(18, 17 + lift, 7, 5, 2);
        g.fillStyle(0x5a4128, 1).fillRect(20, 20 + lift, 6, 4).fillRect(23, 22 + lift, 4, 7);
        g.fillStyle(0x7a5a38, 1).fillRect(23, 22 + lift, 1, 7);
        g.fillStyle(0xd9c4a8, 1).fillRect(24, 29 + lift, 3, 2); // her own hand, bare
        g.lineStyle(1, 0x6b7280, 1).lineBetween(21, 24 + lift, 29, 24 + lift); // the stock
        g.lineStyle(1, 0x9ca3af, 1).lineBetween(28, 21 + lift, 28, 27 + lift); // the prod
        g.lineStyle(1, 0xd6d3d1, 0.8).lineBetween(28, 21 + lift, 26, 24 + lift).lineBetween(28, 27 + lift, 26, 24 + lift); // the string
      } else if (look.stump) {
        // the arm the river broke: splinted with two sticks and slung across her chest
        g.lineStyle(2, 0x8a7a64, 1).lineBetween(13, 14 + lift, 22, 22 + lift); // the sling strap
        g.fillStyle(0x8a7a64, 1).fillRoundedRect(12, 20 + lift, 12, 4, 1); // the sling
        g.fillStyle(0xd9c4a8, 1).fillRect(11, 21 + lift, 2, 2); // her fingers, poking out
        g.fillStyle(0x5a4128, 1).fillRect(13, 19 + lift, 10, 1).fillRect(13, 24 + lift, 10, 1); // splint sticks
      }
      else g.fillStyle(0xd9c4a8, 1).fillRect(20, 20 + lift, 6, 3).fillRect(24, 22 + lift, 3, 7).fillStyle(0xb39a80, 1).fillRect(26, 22 + lift, 1, 7);
    });
    // Pell in flight: the tally-stick on two paper wings cut from a ledger page
    const tamPose = (g: Phaser.GameObjects.Graphics, lift: number) => {
      g.fillStyle(0xe7e0cc, 0.95).fillTriangle(11, 12, 1, 4 - lift, 3, 18 - lift).fillTriangle(15, 12, 25, 4 - lift, 23, 18 - lift);
      g.lineStyle(1, 0x3a2a1c, 0.7).lineBetween(3, 8 - lift, 9, 11).lineBetween(4, 13 - lift, 10, 13).lineBetween(23, 8 - lift, 17, 11).lineBetween(22, 13 - lift, 16, 13);
      g.fillStyle(0x7a5a38, 1).fillRect(11, 3, 4, 24);
      g.fillStyle(0x9a7a52, 1).fillRect(11, 3, 1, 24);
      g.fillStyle(0x3a2a1c, 1);
      for (const y of [7, 11, 15, 19, 23]) g.fillRect(14, y, 2, 1);
      g.fillStyle(0xfef3c7, 1).fillRect(12, 6, 2, 2);
      g.fillStyle(0x1c1917, 1).fillRect(13, 7, 1, 1);
      g.fillStyle(0xb91c1c, 0.9).fillRect(11, 2, 4, 1); // the Exchequer's red seal-wax
    };
    const heroSet = (prefix: string, look: Look) => {
      pose(`${prefix}_ysra`, look, [10, 0, 16, 0], 0);
      pose(`${prefix}_run0`, look, [6, 0, 20, 2], 4, 1);
      pose(`${prefix}_run1`, look, [10, 2, 15, 0], 5);
      pose(`${prefix}_run2`, look, [20, 0, 6, 2], 4, 1);
      pose(`${prefix}_run3`, look, [15, 2, 10, 0], 5);
      pose(`${prefix}_jump`, look, [8, 4, 18, 1], 2);
      pose(`${prefix}_fall`, look, [7, 1, 19, 3], -2);
      make(`${prefix}_roll`, 30, 46, (g) => {
        if (look.slab) g.fillStyle(0x3f3f46, 1).fillTriangle(3, 23, 5, 21, 28, 40);
        g.fillStyle(look.cloak, 1).fillEllipse(15, 34, 28, 22);
        g.fillStyle(look.hair, 1).fillEllipse(21, 29, 9, 7);
        if (look.iron) g.fillStyle(0x5a4128, 1).fillRect(7, 36, 7, 4);
      });
    };
    heroSet('hero', { hair: 0xe5e7eb, cloak: 0x17131c, tunic: 0x2a2530, slab: true, iron: true, mark: false, braid: true });
    heroSet('young', { hair: 0x8a7760, cloak: 0x3a2f24, tunic: 0x57472f, slab: false, iron: false, mark: false, braid: true });
    heroSet('boy', { hair: 0x2b1d12, cloak: 0x5c6b78, tunic: 0x7f8ea0, slab: false, iron: false, mark: false, braid: false });
    heroSet('child', { hair: 0x8a7760, cloak: 0x4b4436, tunic: 0x6b6250, slab: false, iron: false, mark: false, braid: false });
    heroSet('emeric', { hair: 0x2b1d12, cloak: 0x5c6b78, tunic: 0x7f8ea0, slab: false, iron: false, mark: false, braid: false });
    heroSet('thane', { hair: 0x1c1917, cloak: 0x6b6250, tunic: 0x3b3a36, slab: false, iron: false, mark: false, braid: false });
    heroSet('wreck', { hair: 0x8f8a80, cloak: 0x241f1a, tunic: 0x3a2f28, slab: false, iron: false, mark: false, braid: true });
    heroSet('stump', { hair: 0xa8a29e, cloak: 0x2a2520, tunic: 0x3a2f24, slab: false, iron: false, mark: false, braid: true, stump: true });
    // Pell: a river tally-stick, notched down one side, with one eye where the wood split
    make('npc_tam', 16, 16, (g) => {
      g.fillStyle(0x7a5a38, 1).fillRect(6, 1, 4, 14);
      g.fillStyle(0x9a7a52, 1).fillRect(6, 1, 1, 14);
      g.fillStyle(0x3a2a1c, 1);
      for (const y of [3, 6, 9, 12]) g.fillRect(9, y, 2, 1);
      g.fillStyle(0xfef3c7, 1).fillRect(7, 4, 2, 2);
      g.fillStyle(0x1c1917, 1).fillRect(8, 5, 1, 1);
      g.fillStyle(0xb91c1c, 0.9).fillRect(6, 0, 4, 1); // the Exchequer's red seal-wax
    });
    make('npc_osric', 24, 42, (g) => {
      g.fillStyle(0x334155, 1).fillTriangle(3, 42, 12, 12, 21, 42);
      g.fillStyle(0xe2c9a6, 1).fillCircle(12, 8, 6);
      g.fillStyle(0x94a3b8, 1).fillRect(6, 1, 12, 4);
      g.fillStyle(0x1c1917, 1).fillRect(9, 8, 2, 1).fillRect(14, 8, 2, 1);
      g.fillStyle(0xe2c9a6, 1).fillRect(18, 22, 4, 3); // a hand short of fingers
    });
    make('npc_lisbet', 18, 30, (g) => {
      g.fillStyle(0x7f6a8a, 1).fillTriangle(2, 30, 9, 10, 16, 30);
      g.fillStyle(0xecd4bb, 1).fillCircle(9, 6, 5);
      g.fillStyle(0x6b3a1e, 1).fillRect(3, 0, 12, 4).fillRect(3, 2, 2, 8).fillRect(13, 2, 2, 8);
      g.fillStyle(0x1c1917, 1).fillRect(7, 6, 1, 1).fillRect(10, 6, 1, 1);
    });
    // the Conclave of Five: tall, wrong, and standing very still
    make('npc_unspoken', 44, 86, (g) => {
      g.fillStyle(0x1e1b4b, 1).fillTriangle(2, 86, 22, 12, 42, 86);
      g.fillStyle(0xe0e7ff, 1).fillEllipse(22, 12, 18, 24);
      g.lineStyle(2, 0x312e81, 1).lineBetween(14, 12, 30, 12).lineBetween(22, 2, 22, 22);
    });
    make('npc_cinder', 44, 86, (g) => {
      g.fillStyle(0x431407, 1).fillTriangle(8, 86, 22, 22, 36, 86);
      g.fillStyle(0xfb923c, 0.9).fillTriangle(0, 40, 22, 22, 18, 60).fillTriangle(44, 40, 22, 22, 26, 60);
      g.fillStyle(0xfed7aa, 1).fillCircle(22, 14, 9);
      g.fillStyle(0xfacc15, 1).fillCircle(19, 13, 2).fillCircle(25, 13, 2);
    });
    make('npc_auditor', 28, 42, (g) => {
      g.fillStyle(0x3f3f46, 1).fillRoundedRect(4, 18, 20, 24, 4);
      g.fillStyle(0xfef9c3, 1).fillCircle(14, 10, 10);
      g.fillStyle(0x0c0a09, 1).fillCircle(10, 9, 3).fillCircle(18, 9, 3).fillRect(9, 15, 10, 1);
      g.fillStyle(0xd6d3d1, 1).fillRect(20, 22, 8, 12); // the ledger
    });
    make('npc_murrain', 56, 74, (g) => {
      g.fillStyle(0x3f6212, 1).fillRoundedRect(14, 30, 28, 44, 8);
      g.fillStyle(0x84cc16, 1).fillEllipse(28, 22, 54, 40);
      g.fillStyle(0x365314, 1).fillCircle(14, 18, 5).fillCircle(32, 12, 6).fillCircle(44, 24, 4);
      g.fillStyle(0xfef08a, 1).fillCircle(22, 44, 2).fillCircle(34, 44, 2);
    });
    // Garrick Thane, enthroned among them: a huge scarred man under an iron crown
    make('npc_crowned', 60, 100, (g) => {
      g.fillStyle(0x18181b, 1).fillTriangle(0, 100, 30, 24, 60, 100);
      g.fillStyle(0x27272a, 1).fillRect(14, 30, 32, 46);
      g.fillStyle(0xd4a27f, 1).fillCircle(30, 18, 12);
      g.fillStyle(0x7f1d1d, 1).fillRect(22, 16, 16, 2); // the old scar
      g.fillStyle(0x52525b, 1).fillRect(18, 2, 24, 6).fillTriangle(18, 4, 22, -6, 26, 4).fillTriangle(34, 4, 38, -6, 42, 4);
      g.fillStyle(0xfca5a5, 1).fillRect(25, 19, 3, 2).fillRect(33, 19, 3, 2);
    });

    // Part II's people. Thane is huge and scarred; Emeric is slight and exact.
    make('npc_dunmore', 28, 46, (g) => {
      g.fillStyle(0x4b3a22, 1).fillRect(6, 16, 16, 20);
      g.fillStyle(0x292524, 1).fillRect(7, 36, 6, 10).fillRect(15, 36, 6, 10);
      g.fillStyle(0xd9b48f, 1).fillRoundedRect(8, 3, 12, 13, 3);
      g.fillStyle(0x57534e, 1).fillRect(8, 11, 12, 5); // a beard
      g.fillStyle(0x1c1917, 1).fillRect(10, 7, 3, 2).fillRect(16, 7, 3, 2);
      g.fillStyle(0x9ca3af, 1).fillRect(23, 8, 3, 28);
    });
    make('npc_sabet', 24, 44, (g) => {
      g.fillStyle(0x7a5c3e, 1).fillTriangle(1, 44, 12, 12, 23, 44);
      g.fillStyle(0xd9b48f, 1).fillCircle(12, 8, 6);
      g.fillStyle(0x4b3a22, 1).fillRect(6, 1, 12, 5).fillRect(5, 3, 3, 10);
      g.fillStyle(0x1c1917, 1).fillRect(9, 8, 2, 1).fillRect(14, 8, 2, 1);
    });
    make('boss_dunmore', 28, 46, (g) => {
      g.fillStyle(0x4b3a22, 1).fillRect(6, 16, 16, 20);
      g.fillStyle(0x292524, 1).fillRect(7, 36, 6, 10).fillRect(15, 36, 6, 10);
      g.fillStyle(0xd9b48f, 1).fillRoundedRect(8, 3, 12, 13, 3);
      g.fillStyle(0x57534e, 1).fillRect(8, 11, 12, 5);
      g.fillStyle(0x1c1917, 1).fillRect(10, 7, 3, 2).fillRect(16, 7, 3, 2);
      g.fillStyle(0x9ca3af, 1).fillRect(23, 8, 3, 28);
    });
    const emeric = (g: Phaser.GameObjects.Graphics) => {
      // A narrow, almost clerical silhouette: blue mantle, silver fastenings and a needle-thin sword.
      g.fillStyle(0x5c6b78, 1).fillRect(10, 16, 10, 20);
      g.fillStyle(0x7f8ea0, 1).fillTriangle(4, 42, 15, 16, 26, 42);
      g.fillStyle(0x465463, 1).fillTriangle(15, 17, 26, 42, 19, 40);
      g.lineStyle(1, 0xaeb9c5, 0.9).lineBetween(7, 39, 15, 17);
      g.fillStyle(0x292524, 1).fillRect(10, 36, 4, 10).fillRect(16, 36, 4, 10);
      g.fillStyle(0xe6cdb0, 1).fillRoundedRect(10, 4, 10, 12, 3);
      g.fillStyle(0x2b1d12, 1).fillRoundedRect(9, 1, 12, 6, 3);
      g.fillStyle(0x6b4a2e, 1).fillRect(10, 2, 8, 1).fillRect(9, 5, 2, 5);
      g.fillStyle(0x1c1917, 1).fillRect(12, 9, 2, 1).fillRect(16, 9, 2, 1);
      g.fillStyle(0x8a5e48, 1).fillRect(14, 10, 1, 3);
      g.fillStyle(0xb08a2c, 1).fillCircle(15, 18, 2).fillRect(11, 23, 8, 1);
      g.fillStyle(0xd1d5db, 1).fillRect(24, 6, 2, 26).fillTriangle(23, 6, 27, 6, 25, 1);
      g.fillStyle(0x6b4a2e, 1).fillRect(21, 28, 7, 2);
    };
    make('npc_emeric', 30, 46, emeric);
    make('boss_emeric', 30, 46, emeric);
    const thane = (g: Phaser.GameObjects.Graphics) => {
      // Broad shoulders and an asymmetrical war-cloak make Thane imposing before he becomes Crowned.
      g.fillStyle(0x3b3a36, 1).fillRect(8, 20, 24, 28);
      g.fillStyle(0x6b6250, 1).fillTriangle(2, 58, 20, 18, 38, 58);
      g.fillStyle(0x484238, 1).fillTriangle(20, 18, 38, 58, 27, 54);
      g.fillStyle(0x7d7462, 1).fillRoundedRect(4, 18, 10, 7, 2).fillRoundedRect(28, 18, 9, 7, 2);
      g.lineStyle(1, 0xaaa18d, 0.8).lineBetween(8, 22, 31, 43);
      g.fillStyle(0x292524, 1).fillRect(10, 48, 8, 14).fillRect(22, 48, 8, 14);
      g.fillStyle(0xd4a27f, 1).fillRoundedRect(11, 4, 18, 17, 4);
      g.fillStyle(0x1c1917, 1).fillRect(10, 2, 20, 6);
      g.fillStyle(0x4a3328, 1).fillRect(11, 16, 18, 5); // close beard
      g.fillStyle(0x7f1d1d, 1).fillRect(14, 12, 12, 1); // the old scar
      g.fillStyle(0x1c1917, 1).fillRect(15, 10, 3, 2).fillRect(23, 10, 3, 2);
      g.fillStyle(0xfbbf24, 1).fillCircle(20, 25, 3); // the Seal, on its cord
      g.lineStyle(1, 0x3a2618, 1).lineBetween(14, 20, 20, 25).lineBetween(26, 20, 20, 25);
      g.fillStyle(0xd1d5db, 1).fillRect(34, 8, 3, 38).fillTriangle(31, 8, 40, 8, 36, 1);
      g.fillStyle(0x3f2d1a, 1).fillRect(30, 40, 11, 3);
    };
    make('npc_thane', 40, 62, thane);
    make('boss_thane', 40, 62, thane);

    make('npc_wreck', 30, 34, (g) => {
      g.fillStyle(0x241f1a, 1).fillEllipse(14, 25, 26, 16);
      g.fillStyle(0x3a2f28, 1).fillRect(7, 15, 14, 12);
      g.fillStyle(0xc9b39a, 1).fillRoundedRect(17, 6, 10, 11, 3);
      g.fillStyle(0x8f8a80, 1).fillRoundedRect(15, 2, 13, 6, 2).fillRect(15, 6, 3, 14);
      g.fillStyle(0x4c0508, 1).fillRect(22, 14, 4, 2); // nothing behind the teeth now
      g.fillStyle(0xc9b39a, 1).fillRect(24, 22, 5, 3).fillRect(2, 28, 6, 3);
    });
    make('npc_mab', 28, 42, (g) => {
      g.fillStyle(0x17110c, 1).fillRect(8, 34, 5, 8).fillRect(15, 34, 5, 8);
      g.fillStyle(0x5a4a3a, 1).fillRoundedRect(4, 14, 20, 22, 3);
      g.fillStyle(0x8f8676, 1).fillRect(8, 18, 12, 18);
      g.fillStyle(0xc9a582, 1).fillRoundedRect(8, 3, 12, 12, 3).fillRect(1, 18, 4, 11).fillRect(23, 18, 4, 11);
      g.fillStyle(0x8f8a80, 1).fillRoundedRect(7, 0, 14, 6, 2);
      g.fillStyle(0x1c1917, 1).fillRect(11, 8, 2, 2).fillRect(16, 8, 2, 2);
    });
    make('npc_ansa', 28, 50, (g) => {
      g.fillStyle(0xd6d3c4, 1).fillTriangle(2, 50, 14, 14, 26, 50);
      g.fillStyle(0x9ca3af, 1).fillRect(8, 14, 12, 20);
      g.lineStyle(2, 0x52525b, 1).lineBetween(8, 16, 20, 30);
      g.fillStyle(0xd9c4a8, 1).fillRoundedRect(8, 2, 12, 12, 3);
      g.fillStyle(0xb08a2c, 1).fillRoundedRect(7, 0, 14, 5, 2).fillRect(7, 3, 3, 14);
      g.fillStyle(0x1c1917, 1).fillRect(11, 7, 2, 2).fillRect(16, 7, 2, 2);
    });
    make('tam_ysra', 26, 30, (g) => tamPose(g, 0));
    make('tam_run0', 26, 30, (g) => tamPose(g, 2));
    make('tam_run1', 26, 30, (g) => tamPose(g, 4));
    make('tam_run2', 26, 30, (g) => tamPose(g, 2));
    make('tam_run3', 26, 30, (g) => tamPose(g, 0));
    make('tam_jump', 26, 30, (g) => tamPose(g, 5));
    make('tam_fall', 26, 30, (g) => tamPose(g, 1));
    make('tam_roll', 26, 30, (g) => tamPose(g, 3));
    make('npc_aune', 28, 44, (g) => {
      g.fillStyle(0x3a3a34, 1).fillTriangle(3, 44, 14, 8, 25, 44);
      g.fillStyle(0xc9b39a, 1).fillEllipse(14, 8, 12, 14);
      g.fillStyle(0xd6d3d1, 1).fillEllipse(14, 2, 14, 7).fillRect(7, 3, 3, 16);
      g.fillStyle(0x0c0a09, 1).fillRect(11, 7, 2, 2).fillRect(16, 7, 2, 2);
      g.lineStyle(2, 0x57472f, 1).lineBetween(25, 8, 25, 44);
    });
    make('npc_mothqueen', 70, 72, (g) => {
      g.fillStyle(0x4e5a4c, 1).fillEllipse(16, 30, 30, 50).fillEllipse(54, 30, 30, 50);
      g.fillStyle(0x7a8a74, 1).fillEllipse(18, 26, 14, 28).fillEllipse(52, 26, 14, 28);
      g.fillStyle(0x0c0a09, 1).fillCircle(16, 24, 4).fillCircle(54, 24, 4);
      g.fillStyle(0xd6d3c4, 1).fillEllipse(35, 44, 14, 44).fillCircle(35, 14, 7);
      g.fillStyle(0x0c0a09, 1).fillCircle(32, 13, 2).fillCircle(38, 13, 2);
      g.lineStyle(1, 0xd6d3c4, 1).lineBetween(33, 8, 26, 0).lineBetween(37, 8, 44, 0);
    });
    make('npc_page', 20, 24, (g) => {
      g.fillStyle(0xd8d0c4, 1).fillTriangle(2, 4, 18, 0, 18, 22).fillTriangle(2, 4, 18, 22, 3, 24);
      g.lineStyle(1, 0x57534e, 1).lineBetween(5, 8, 15, 6).lineBetween(5, 12, 15, 10).lineBetween(5, 16, 15, 14);
    });
    make('boss_kesh', 44, 72, (g) => {
      g.fillStyle(0x4a2a12, 1).fillTriangle(4, 72, 22, 16, 40, 72);
      g.fillStyle(0xb08a2c, 1).fillRect(10, 22, 24, 6).fillRect(19, 16, 6, 40);
      g.fillStyle(0xc9a582, 1).fillRoundedRect(14, 4, 16, 14, 3);
      g.fillStyle(0xb08a2c, 1).fillTriangle(12, 6, 16, 0, 20, 6).fillTriangle(20, 6, 24, 0, 28, 6);
      g.fillStyle(0x0c0a09, 1).fillRect(17, 9, 3, 2).fillRect(24, 9, 3, 2);
      g.fillStyle(0xa1a1aa, 1).fillRect(38, 16, 4, 42);
    });
    make('scn_whitebanner', 40, 120, (g) => {
      g.fillStyle(0x3f2d1a, 1).fillRect(18, 0, 4, 120);
      g.fillStyle(0xe7e5e4, 1).fillRect(6, 6, 28, 50).fillTriangle(6, 56, 20, 70, 34, 56);
      g.fillStyle(0xb08a2c, 1).fillCircle(20, 26, 6);
    });
    make('npc_tull', 30, 46, (g) => {
      g.fillStyle(0x2a2a30, 1).fillRect(7, 14, 16, 32);
      g.fillStyle(0xc9a582, 1).fillRoundedRect(9, 2, 12, 13, 3);
      g.fillStyle(0x3f2d1a, 1).fillRoundedRect(4, 0, 22, 5, 2);
      g.fillStyle(0x0c0a09, 1).fillRect(11, 7, 3, 2).fillRect(17, 7, 2, 2);
      g.lineStyle(1, 0x57472f, 1).lineBetween(10, 12, 20, 13);
    });
    make('scn_leviathan', 620, 300, (g) => {
      g.fillStyle(0x0d1216, 1).fillEllipse(310, 300, 620, 420);
      g.fillStyle(0x141c20, 1).fillEllipse(250, 240, 240, 150);
      g.fillStyle(0x4a4228, 1).fillEllipse(350, 170, 60, 34);
      g.fillStyle(0x050306, 1).fillEllipse(350, 170, 10, 30);
    });
    make('npc_verel', 28, 48, (g) => {
      g.fillStyle(0x2a1a2e, 1).fillRect(7, 14, 14, 34);
      g.fillStyle(0xe7e5e4, 1).fillRect(7, 15, 4, 8);
      g.fillStyle(0xb08a2c, 1).fillRect(13, 14, 2, 26);
      g.fillStyle(0xc9b39a, 1).fillRoundedRect(8, 1, 12, 13, 3);
      g.fillStyle(0xd6d3d1, 1).fillRect(8, 1, 12, 3);
      g.fillStyle(0x0c0a09, 1).fillRect(11, 6, 2, 2).fillRect(16, 6, 2, 2);
    });
    make('npc_ossian', 34, 58, (g) => {
      g.fillStyle(0x0c0a09, 1).fillTriangle(2, 58, 17, 12, 32, 58);
      g.fillStyle(0xe7e0d4, 1).fillRect(14, 16, 6, 40).fillRect(8, 24, 18, 5);
      g.fillStyle(0xc9b39a, 1).fillEllipse(17, 9, 15, 16);
      g.fillStyle(0x0c0a09, 1).fillRect(12, 8, 3, 2).fillRect(19, 8, 3, 2);
      g.lineStyle(1, 0x3f2d1a, 1).lineBetween(13, 13, 21, 13);
    });
    make('npc_cultist', 28, 44, (g) => {
      g.fillStyle(0xbdb7a8, 1).fillTriangle(1, 44, 14, 8, 27, 44);
      g.fillStyle(0xbdb7a8, 1).fillTriangle(6, 16, 14, 0, 22, 16);
      g.fillStyle(0x0c0a09, 1).fillRect(11, 8, 2, 2).fillRect(15, 8, 2, 2);
      g.fillStyle(0x7f1d1d, 1).fillRect(4, 26, 5, 8).fillRect(19, 26, 5, 8);
      g.fillStyle(0x0c0a09, 1).fillCircle(14, 26, 4);
    });
    make('npc_prisoner', 24, 40, (g) => {
      g.fillStyle(0x17110c, 1).fillRect(6, 30, 4, 10).fillRect(14, 30, 4, 10);
      g.fillStyle(0x4a4034, 1).fillRect(6, 14, 12, 18);
      g.fillStyle(0xbda88f, 1).fillRoundedRect(7, 3, 10, 11, 3).fillRect(2, 15, 4, 12).fillRect(18, 15, 4, 12);
      g.fillStyle(0x3a2f28, 1).fillRoundedRect(6, 1, 12, 5, 2);
      g.fillStyle(0x7f1d1d, 1).fillRect(7, 18, 9, 2).fillRect(9, 24, 8, 2);
    });
    make('boss_sett', 32, 54, (g) => {
      g.fillStyle(0x17110c, 1).fillRect(9, 38, 5, 16).fillRect(18, 38, 5, 16);
      g.fillStyle(0x3a3648, 1).fillRect(8, 14, 16, 26);
      g.fillStyle(0x4d4860, 1).fillTriangle(4, 44, 16, 14, 14, 44);
      g.fillStyle(0xd9c4a8, 1).fillRoundedRect(10, 3, 12, 12, 3);
      g.fillStyle(0x1c1917, 1).fillRoundedRect(9, 1, 14, 5, 2).fillRect(13, 8, 2, 1).fillRect(18, 8, 2, 1);
      g.fillStyle(0xd1d5db, 1).fillRect(26, 6, 2, 34);
    });
    make('npc_hedra', 26, 44, (g) => {
      g.fillStyle(0x17110c, 1).fillRect(7, 36, 5, 8).fillRect(14, 36, 5, 8);
      g.fillStyle(0x2f3a2c, 1).fillTriangle(1, 42, 13, 12, 25, 42);
      g.fillStyle(0x4a5540, 1).fillRect(8, 14, 10, 20);
      g.fillStyle(0xd9c4a8, 1).fillRoundedRect(7, 3, 12, 12, 3).fillRect(20, 18, 3, 10);
      g.fillStyle(0x8f8a80, 1).fillRoundedRect(5, 0, 16, 5, 2).fillRect(5, 3, 3, 16).fillRect(18, 3, 3, 16);
      g.fillStyle(0x1c1917, 1).fillRect(10, 8, 2, 2).fillRect(15, 8, 2, 2);
      g.fillStyle(0xa78bfa, 1).fillCircle(22, 15, 2);
    });
    make('npc_bram', 34, 48, (g) => {
      g.fillStyle(0x17110c, 1).fillRect(9, 36, 7, 12).fillRect(19, 36, 7, 12);
      g.fillStyle(0x4a3322, 1).fillRect(6, 16, 23, 22);
      g.fillStyle(0x2c1a10, 1).fillRect(9, 18, 17, 24); // apron
      g.fillStyle(0xc9a582, 1).fillRoundedRect(10, 3, 15, 14, 3).fillRect(2, 18, 5, 14).fillRect(28, 18, 5, 14);
      g.fillStyle(0xa8a29e, 1).fillRect(10, 11, 15, 8).fillRect(10, 2, 15, 3); // the beard, and what's left on top
      g.fillStyle(0x1c1917, 1).fillRect(13, 8, 2, 2).fillRect(20, 8, 2, 2);
    });
    make('npc_nell', 26, 44, (g) => {
      g.fillStyle(0x17110c, 1).fillRect(7, 34, 5, 10).fillRect(14, 34, 5, 10);
      g.fillStyle(0x57472f, 1).fillRect(6, 14, 14, 22);
      g.fillStyle(0x2c1a10, 1).fillRect(8, 18, 10, 18);
      g.fillStyle(0xd9c4a8, 1).fillRoundedRect(7, 2, 12, 12, 3).fillRect(20, 16, 3, 12).fillRect(3, 16, 3, 12);
      g.fillStyle(0x6b3a1a, 1).fillRoundedRect(6, 0, 14, 5, 2).fillRect(6, 3, 3, 12);
      g.fillStyle(0x1c1917, 1).fillRect(10, 7, 2, 2).fillRect(15, 7, 2, 2);
    });
    make('npc_king', 36, 56, (g) => {
      g.fillStyle(0x3a0d10, 1).fillTriangle(2, 56, 18, 12, 34, 56);
      g.fillStyle(0x27282e, 1).fillRect(11, 16, 14, 32);
      g.fillStyle(0xc9b39a, 1).fillRoundedRect(11, 4, 14, 13, 3);
      g.fillStyle(0xa8a29e, 1).fillRect(12, 13, 12, 9);
      g.fillStyle(0xb08a2c, 1).fillRect(10, 0, 16, 5).fillTriangle(10, 0, 13, 0, 11, -3);
      g.fillStyle(0x1c1917, 1).fillRect(14, 9, 2, 2).fillRect(20, 9, 2, 2);
    });
    // the Surveyor: tall and gaunt in a silt-grey coat, a hood, and a long rule notched for every flood she has read
    make('npc_marshal', 44, 72, (g) => {
      g.fillStyle(0x3a3d3a, 1).fillTriangle(4, 72, 22, 14, 40, 72); // the coat
      g.fillStyle(0x4a4e48, 1).fillTriangle(10, 72, 22, 22, 34, 72);
      g.fillStyle(0x5a5040, 0.9); // the hem, wet with silt
      for (let x = 6; x < 38; x += 4) g.fillRect(x, 66, 3, 6);
      g.fillStyle(0x3a3d3a, 1).fillRoundedRect(13, 2, 18, 20, 7); // the hood
      g.fillStyle(0xcfc6b4, 1).fillRoundedRect(16, 7, 12, 13, 4); // an old, patient face
      g.fillStyle(0x1c1917, 1).fillRect(18, 12, 3, 1).fillRect(23, 12, 3, 1);
      g.fillStyle(0x8a7a64, 1).fillRect(20, 17, 4, 1);
      g.fillStyle(0xcfc6b4, 1).fillRect(34, 30, 4, 4); // her hand on the rule
      g.fillStyle(0x7a6a50, 1).fillRect(36, 2, 3, 70); // the rule
      g.fillStyle(0x2a2420, 1);
      for (let y = 6; y < 66; y += 6) g.fillRect(38, y, 2, 1); // a notch for every flood
      g.fillStyle(0x5a5040, 1).fillRect(35, 64, 5, 8); // silt on the end of it
    });

    // ---- scenery that tells you what happened here ----
    make('scn_pilgrims', 120, 42, (g) => {
      for (const [x, h] of [[8, 34], [24, 40], [40, 30], [58, 38], [76, 32], [92, 40], [108, 35]]) {
        g.fillStyle(0x241f1a, 1).fillRoundedRect(x - 6, 42 - h, 12, h, 4);
        g.fillStyle(0x3a2f28, 1).fillCircle(x, 42 - h + 2, 5);
      }
    });
    make('scn_swords', 80, 44, (g) => {
      for (const [x, lean] of [[8, -3], [24, 2], [38, -1], [54, 4], [70, -2]]) {
        g.lineStyle(3, 0x4b4f55, 1).lineBetween(x, 44, x + lean, 10);
        g.lineStyle(2, 0x2a2015, 1).lineBetween(x + lean - 6, 16, x + lean + 6, 15);
        g.fillStyle(0x2a2015, 1).fillRect(x + lean - 1, 6, 3, 8);
      }
    });
    make('scn_anvil', 80, 40, (g) => {
      g.fillStyle(0x2c1a10, 1).fillRect(10, 24, 16, 16);
      g.fillStyle(0x27272a, 1).fillRect(4, 14, 28, 6).fillTriangle(32, 14, 44, 14, 32, 20).fillRect(12, 20, 12, 6);
      g.fillStyle(0x1c1712, 1).fillRoundedRect(52, 8, 26, 32, 3);
      g.fillStyle(0x8f1414, 1).fillEllipse(65, 24, 16, 10);
      g.fillStyle(0xf97316, 1).fillEllipse(65, 25, 8, 5);
    });
    make('scn_gallows', 90, 120, (g) => {
      g.fillStyle(0x1c1208, 1).fillRect(8, 0, 8, 120).fillRect(8, 0, 70, 7);
      g.lineStyle(2, 0x3a2a18, 1).lineBetween(58, 7, 58, 34).lineBetween(16, 26, 36, 7);
      g.fillStyle(0x17131c, 1).fillEllipse(58, 44, 12, 18).fillRect(53, 50, 10, 28);
    });
    make('scn_gibbet', 40, 90, (g) => {
      g.fillStyle(0x1c1208, 1).fillRect(4, 0, 5, 90).fillRect(4, 0, 30, 4);
      g.lineStyle(1, 0x3f3f46, 1).strokeRect(18, 14, 16, 34).lineBetween(26, 4, 26, 14);
      g.fillStyle(0x292016, 1).fillEllipse(26, 30, 9, 22);
    });
    make('scn_tollbeam', 110, 80, (g) => {
      g.fillStyle(0x1c1208, 1).fillRect(4, 8, 6, 72).fillRect(100, 8, 6, 72).fillRect(0, 2, 110, 7);
      g.fillStyle(0x17131c, 1);
      for (const x of [30, 55, 80]) { g.fillRect(x, 9, 1, 14); g.fillEllipse(x, 32, 10, 20); }
      g.fillStyle(0x6b4a26, 1).fillRect(38, 60, 34, 14);
    });
    make('scn_pyre', 70, 70, (g) => {
      g.fillStyle(0x1c1208, 1);
      for (let i = 0; i < 6; i++) g.fillRect(4 + i * 3, 56 - i * 6, 62 - i * 6, 5);
      g.fillStyle(0xf97316, 0.8).fillTriangle(14, 36, 35, 0, 56, 36);
      g.fillStyle(0xfde047, 0.8).fillTriangle(24, 36, 35, 14, 46, 36);
    });
    make('scn_banner', 30, 90, (g) => {
      g.fillStyle(0x1c1208, 1).fillRect(2, 0, 3, 90);
      g.fillStyle(0x6b7280, 1).fillTriangle(5, 4, 30, 16, 5, 32);
      g.fillStyle(0x1f2937, 1).fillTriangle(9, 12, 20, 16, 9, 24);
    });
    make('scn_cart', 70, 36, (g) => {
      g.fillStyle(0x3a2a18, 1).fillRect(6, 12, 54, 12);
      g.lineStyle(3, 0x1c1208, 1).strokeCircle(18, 28, 8).strokeCircle(50, 28, 7);
      g.fillStyle(0x17131c, 1).fillEllipse(30, 10, 22, 9);
    });
    make('npc_kestrel', 28, 44, (g) => {
      g.fillStyle(0x17110c, 1).fillRect(8, 30, 5, 14).fillRect(15, 30, 5, 14);
      g.fillStyle(0x3a3a3e, 1).fillRect(7, 13, 14, 18);
      g.fillStyle(0x6b7280, 1).fillTriangle(4, 34, 12, 12, 16, 34);
      g.fillStyle(0xc9a582, 1).fillRoundedRect(8, 2, 12, 11, 3);
      g.fillStyle(0x52525b, 1).fillRoundedRect(7, 0, 14, 6, 2);
      g.fillStyle(0x0c0a09, 1).fillRect(10, 7, 2, 2).fillRect(16, 7, 2, 2);
      g.fillStyle(0x9ca3af, 1).fillRect(23, 6, 3, 26);
    });
    make('npc_oriel', 26, 48, (g) => {
      g.fillStyle(0x4a4a5c, 1).fillTriangle(1, 48, 13, 14, 25, 48);
      g.fillStyle(0xb08a2c, 1).fillRect(9, 15, 8, 2);
      g.fillStyle(0xe6d3bb, 1).fillRoundedRect(8, 3, 10, 12, 3);
      g.fillStyle(0xc9b37c, 1).fillRoundedRect(7, 0, 12, 5, 2).fillRect(6, 2, 3, 15).fillRect(17, 2, 3, 15);
      g.fillStyle(0x1c1917, 1).fillRect(10, 8, 2, 1).fillRect(14, 8, 2, 1);
    });
    make('npc_duke', 28, 46, (g) => {
      g.fillStyle(0x3a1020, 1).fillTriangle(2, 46, 14, 14, 26, 46);
      g.fillStyle(0xb08a2c, 1).fillRect(9, 16, 10, 2);
      g.fillStyle(0xd9b48f, 1).fillRoundedRect(8, 3, 12, 12, 3);
      g.fillStyle(0x8a8a8a, 1).fillRect(8, 2, 12, 3);
      g.fillStyle(0x1c1917, 1).fillRect(10, 7, 2, 2).fillRect(16, 7, 2, 2);
    });
    make('npc_boy', 18, 30, (g) => {
      g.fillStyle(0x2b3a4c, 1).fillTriangle(2, 30, 9, 10, 16, 30);
      g.fillStyle(0xecd4bb, 1).fillCircle(9, 6, 5);
      g.fillStyle(0x3b2a18, 1).fillRect(4, 0, 10, 4);
      g.fillStyle(0x1c1917, 1).fillRect(7, 6, 1, 1).fillRect(10, 6, 1, 1);
    });
    make('boss_corven', 34, 56, (g) => {
      g.fillStyle(0x17110c, 1).fillRect(9, 38, 6, 18).fillRect(19, 38, 6, 18);
      g.fillStyle(0x3b4250, 1).fillRect(7, 14, 20, 26);
      g.fillStyle(0x52606f, 1).fillRoundedRect(9, 0, 16, 16, 4);
      g.fillStyle(0x0c0a09, 1).fillRect(12, 7, 10, 2);
      g.fillStyle(0x8f1414, 1).fillRect(15, 0, 4, 5);
      g.fillStyle(0xa1a1aa, 1).fillRect(29, 4, 3, 36);
      g.fillStyle(0x27272a, 1).fillRoundedRect(0, 16, 8, 22, 2);
    });
    make('scn_sheep', 30, 20, (g) => {
      g.fillStyle(0x7a766c, 1).fillEllipse(14, 9, 24, 13);
      g.fillStyle(0x1f1c18, 1).fillEllipse(26, 8, 8, 7).fillRect(7, 14, 3, 6).fillRect(19, 14, 3, 6);
    });
    make('scn_sheep_dead', 32, 14, (g) => {
      g.fillStyle(0x5c5850, 1).fillEllipse(15, 9, 26, 10);
      g.fillStyle(0x4c0508, 1).fillEllipse(17, 12, 30, 4);
      g.fillStyle(0x1f1c18, 1).fillEllipse(28, 10, 7, 5);
    });
    make('scn_impaled', 34, 82, (g) => {
      g.fillStyle(0x1c1208, 1).fillRect(15, 0, 4, 82);
      g.fillStyle(0x2a1f18, 1).fillEllipse(17, 26, 18, 30).fillRect(9, 36, 5, 26).fillRect(20, 34, 5, 24);
      g.fillStyle(0x5c0d10, 1).fillRect(15, 22, 4, 36);
      g.fillStyle(0x40352c, 1).fillCircle(21, 9, 6);
    });
    make('scn_corpses', 90, 32, (g) => {
      g.fillStyle(0x1f1a15, 1).fillEllipse(24, 24, 44, 14).fillEllipse(58, 26, 50, 12).fillEllipse(42, 14, 40, 13);
      g.fillStyle(0x362b22, 1).fillCircle(8, 21, 5).fillCircle(66, 12, 5).fillCircle(84, 24, 5);
      g.lineStyle(3, 0x241e18, 1).lineBetween(30, 12, 18, 2).lineBetween(58, 12, 70, 4);
      g.fillStyle(0x4c0508, 1).fillEllipse(44, 30, 80, 4);
    });
    make('scn_deadtree', 80, 120, (g) => {
      g.lineStyle(7, 0x120d08, 1).lineBetween(40, 120, 42, 56);
      g.lineStyle(5, 0x120d08, 1).lineBetween(42, 70, 16, 30).lineBetween(42, 56, 66, 18);
      g.lineStyle(3, 0x120d08, 1).lineBetween(26, 44, 10, 46).lineBetween(58, 30, 76, 34).lineBetween(16, 30, 22, 6).lineBetween(66, 18, 58, 2);
      g.lineStyle(1, 0x2a2118, 1).lineBetween(16, 30, 16, 50);
      g.fillStyle(0x17110c, 1).fillEllipse(16, 58, 7, 15); // someone is still up there
    });
    make('scn_cross', 50, 96, (g) => {
      g.fillStyle(0x17100a, 1).fillRect(22, 0, 6, 96).fillRect(4, 14, 42, 5);
      g.fillStyle(0x2a1f18, 1).fillEllipse(25, 40, 14, 30).fillRect(12, 18, 26, 4);
      g.fillStyle(0x40352c, 1).fillCircle(25, 22, 5);
    });
    make('scn_grave', 90, 26, (g) => {
      g.fillStyle(0x1c1610, 1).fillEllipse(45, 22, 88, 14);
      g.fillStyle(0x0c0a08, 1).fillEllipse(45, 18, 62, 8);
      g.fillStyle(0x362b22, 1).fillCircle(22, 15, 4).fillCircle(50, 13, 4).fillCircle(68, 16, 4);
    });
    make('scn_palace', 200, 170, (g) => {
      g.fillStyle(0x16141c, 1).fillRect(10, 40, 180, 130);
      g.fillStyle(0x201e28, 1);
      for (const x of [24, 66, 108, 150]) g.fillRect(x, 60, 22, 110);
      g.fillStyle(0xc99b4b, 0.9);
      for (const x of [33, 75, 117, 159]) g.fillRect(x, 74, 5, 26);
      g.fillStyle(0x0c0b10, 1).fillTriangle(0, 42, 100, 0, 200, 42);
    });
    make('scn_fountain', 90, 56, (g) => {
      g.fillStyle(0x2a2a30, 1).fillRect(4, 44, 82, 12).fillRect(38, 14, 14, 32);
      g.fillStyle(0x3a3a42, 1).fillRect(26, 10, 38, 5);
      g.fillStyle(0x51707a, 0.75).fillRect(8, 40, 74, 5).fillRect(44, 0, 2, 10);
    });
    make('scn_crow', 16, 12, (g) => {
      g.fillStyle(0x080608, 1).fillEllipse(8, 7, 11, 6).fillCircle(13, 4, 3).fillTriangle(14, 3, 16, 5, 13, 6).fillTriangle(1, 6, 5, 9, 4, 5);
      g.fillRect(6, 10, 1, 2).fillRect(9, 10, 1, 2);
    });
    make('fx_crowfly', 22, 12, (g) => {
      g.fillStyle(0x080608, 1).fillEllipse(11, 7, 9, 4).fillTriangle(0, 0, 11, 7, 7, 8).fillTriangle(22, 0, 11, 7, 15, 8);
    });
    make('realm_blade', 12, 44, (g) => {
      g.fillStyle(0x8f949c, 1).fillTriangle(3, 34, 6, 0, 9, 34);
      g.fillStyle(0x5a5f68, 1).fillRect(6, 4, 3, 30);
      g.fillStyle(0x201610, 1).fillRect(0, 33, 12, 3).fillRect(4, 36, 4, 8);
    });
    // the hotbar, drawn: no bright emoji in a world like this
    const icon = (key: string, draw: (g: Phaser.GameObjects.Graphics) => void) => make(`icon_${key}`, 28, 28, draw);
    icon('cannon', (g) => {
      g.fillStyle(0x0c0a09, 1).fillCircle(14, 15, 9);
      g.fillStyle(0x57534e, 1).fillCircle(11, 12, 3);
      g.lineStyle(2, 0xf97316, 1).lineBetween(19, 8, 23, 3);
    });
    icon('bolt', (g) => { g.lineStyle(2, 0x9aa0a8, 1).lineBetween(4, 24, 22, 6); g.fillStyle(0xcfd3d8, 1).fillTriangle(24, 4, 15, 8, 20, 13); g.fillStyle(0x6b2020, 1).fillRect(3, 21, 5, 4); });
    icon('pickaxe', (g) => { g.lineStyle(3, 0x5e4226, 1).lineBetween(6, 24, 20, 8); g.lineStyle(3, 0x9aa0a8, 1).lineBetween(10, 4, 26, 14); });
    icon('dirt', (g) => { g.fillStyle(0x3d2c1f, 1).fillRoundedRect(5, 7, 18, 16, 3); g.fillStyle(0x4e5230, 1).fillRect(5, 7, 18, 4); });
    icon('stone', (g) => { g.fillStyle(0x45464e, 1).fillRoundedRect(5, 8, 18, 15, 5); g.fillStyle(0x6a6c76, 1).fillRect(8, 11, 8, 3); });
    icon('wood', (g) => { g.fillStyle(0x4f3820, 1).fillRoundedRect(3, 10, 22, 9, 3); g.fillStyle(0x7a5a34, 1).fillCircle(22, 14, 4); });
    icon('torch', (g) => { g.fillStyle(0x4f3820, 1).fillRect(12, 12, 4, 13); g.fillStyle(0xdc6a1c, 1).fillTriangle(8, 13, 14, 2, 20, 13); g.fillStyle(0xfde047, 1).fillTriangle(11, 13, 14, 7, 17, 13); });
    icon('potion', (g) => { g.fillStyle(0x3f3f46, 1).fillRect(11, 3, 6, 6); g.fillStyle(0x7f1d1d, 1).fillRoundedRect(7, 9, 14, 16, 5); g.fillStyle(0xb91c1c, 1).fillRect(9, 15, 10, 8); });
    icon('fireward', (g) => { g.fillStyle(0x4b4436, 1).fillRoundedRect(6, 8, 16, 16, 3); g.fillStyle(0xdc6a1c, 1).fillTriangle(10, 20, 14, 11, 18, 20); });
    icon('gills', (g) => { g.fillStyle(0x3f3f46, 1).fillRect(11, 3, 6, 6); g.fillStyle(0x264d3d, 1).fillRoundedRect(7, 9, 14, 16, 5); g.fillStyle(0x4f8f70, 1).fillRect(9, 15, 10, 8); });
    icon('tonic', (g) => { g.fillStyle(0x3f3f46, 1).fillRect(11, 3, 6, 6); g.fillStyle(0x4b3a12, 1).fillRoundedRect(7, 9, 14, 16, 5); g.fillStyle(0xb08a2c, 1).fillRect(9, 15, 10, 8); });
    make('prop_cask', 18, 22, (g) => {
      g.fillStyle(0x4d3319, 1).fillRoundedRect(1, 1, 16, 21, 4);
      g.fillStyle(0x27272a, 1).fillRect(1, 5, 16, 2).fillRect(1, 16, 16, 2);
      g.fillStyle(0xfbbf24, 1).fillRect(8, 9, 2, 5); // what's in it stains the wood
    });
    make('prop_load', 48, 30, (g) => {
      g.lineStyle(3, 0x27272a, 1).strokeEllipse(24, 10, 44, 16);
      g.fillStyle(0x3f3f46, 1).fillRect(2, 10, 44, 6);
      g.fillStyle(0xfbbf24, 1);
      for (const x of [6, 18, 30, 42]) g.fillRect(x - 1, 2, 2, 7);
      g.fillStyle(0x27272a, 1).fillTriangle(16, 16, 32, 16, 24, 30);
    });
    make('fx_fire', 16, 24, (g) => {
      g.fillStyle(0xdc2626, 0.85).fillTriangle(0, 24, 8, 0, 16, 24);
      g.fillStyle(0xf97316, 0.95).fillTriangle(2, 24, 8, 7, 14, 24);
      g.fillStyle(0xfde047, 1).fillTriangle(5, 24, 8, 14, 11, 24);
    });
    make('fx_holy', 26, 16, (g) => {
      g.fillStyle(0xfde68a, 0.9).fillEllipse(13, 9, 26, 12);
      g.fillStyle(0xffffff, 1).fillEllipse(13, 9, 12, 5);
    });
    make('fx_shock', 30, 22, (g) => {
      g.fillStyle(0x78716c, 0.9).fillTriangle(0, 22, 30, 22, 24, 2);
      g.fillStyle(0xd6d3d1, 1).fillCircle(24, 7, 3);
    });

    // ---- what hunts her ---- (the creatures are in bossArt.ts; the men are here)
    // men at arms: two strides each, so a line of them marches
    const man = (key: string, tunic: number, helm: number, weapon: (g: Phaser.GameObjects.Graphics) => void, h = 42) => {
      const draw = (g: Phaser.GameObjects.Graphics, stride: number) => {
        // legs and boots
        g.fillStyle(0x17110c, 1).fillRect(9 - stride, h - 14, 5, 14).fillRect(16 + stride, h - 14, 5, 14);
        g.fillStyle(0x2e241b, 1).fillRect(9 - stride, h - 3, 6, 3).fillRect(16 + stride, h - 3, 6, 3);
        // the back arm, swinging against the stride
        g.fillStyle(shade(tunic, 0.45), 1).fillRect(6 + stride, 16, 3, h - 32);
        // the body: lit on the left, falling into shadow on the right, a tabard hem
        g.fillStyle(tunic, 1).fillRect(8, 14, 14, h - 28);
        g.fillStyle(shade(tunic, 1.25), 1).fillRect(8, 14, 2, h - 28);
        g.fillStyle(shade(tunic, 0.6), 1).fillRect(18, 14, 4, h - 28);
        g.fillStyle(shade(tunic, 0.75), 1).fillTriangle(8, h - 14, 22, h - 14, 15, h - 10);
        // mail under the tabard, showing in rings at the collar and the hem (Nov 19)
        g.fillStyle(shade(tunic, 0.4), 0.9);
        for (let y = 16; y < h - 16; y += 3) for (let x = 9 + ((y >> 1) & 1); x < 18; x += 3) g.fillRect(x, y, 1, 1);
        g.fillStyle(0x6b6b70, 1).fillRect(8, h - 15, 14, 2);
        g.fillStyle(0x3a3a3e, 1);
        for (let x = 8; x < 22; x += 2) g.fillRect(x, h - 14, 1, 1);
        // old blood down the front, and a rent where a blade went in
        g.fillStyle(0x4c0508, 0.85).fillRect(12, 20, 2, 7).fillRect(13, 26, 1, 4);
        g.lineStyle(1, 0x1a0606, 1).lineBetween(16, 24, 19, 21);
        g.fillStyle(0x17110c, 1).fillRect(8, h - 20, 14, 2); // a belt
        g.fillStyle(0x8a7a5a, 1).fillRect(14, h - 20, 2, 2);
        // knees, so the stride reads as walking
        g.fillStyle(0x2e241b, 1).fillRect(9 - stride, h - 9, 5, 2).fillRect(16 + stride, h - 9, 5, 2);
        // shoulders
        g.fillStyle(shade(tunic, 0.85), 1).fillRoundedRect(6, 13, 18, 4, 2);
        // the near arm, holding the weapon out
        g.fillStyle(shade(tunic, 0.9), 1).fillRect(20, 16, 4, 8);
        g.fillStyle(0xb39070, 1).fillRect(22, 23, 4, 3);
        // head, jaw shadow, helm with a lit rim
        g.fillStyle(0xc9a582, 1).fillRoundedRect(9, 2, 12, 12, 3);
        g.fillStyle(0xa3845f, 1).fillRect(17, 4, 4, 9);
        g.fillStyle(helm, 1).fillRoundedRect(8, 0, 14, 6, 2).fillRect(13, 5, 3, 5); // a helm and its nasal
        g.fillStyle(shade(helm, 1.5), 1).fillRect(9, 0, 8, 1);
        g.fillStyle(shade(helm, 0.6), 1).fillRect(8, 5, 14, 1);
        // a hard war's face: sunken sockets, a glint of eye, a scar, a mouth set in a line
        g.fillStyle(0x5a3f2a, 1).fillRect(10, 6, 4, 3).fillRect(16, 6, 4, 3);
        g.fillStyle(0x0c0a09, 1).fillRect(11, 7, 2, 2).fillRect(17, 7, 2, 2);
        g.fillStyle(0xe8dcb0, 1).fillRect(12, 7, 1, 1).fillRect(18, 7, 1, 1);
        g.fillStyle(0xa3845f, 1).fillRect(11, 10, 1, 2); // a hollow cheek
        g.lineStyle(1, 0x7f2a1a, 1).lineBetween(17, 5, 19, 10); // the scar
        g.fillStyle(0x5a3a26, 1).fillRect(13, 12, 3, 1); // a mouth set hard
        weapon(g);
      };
      make(key, 30, h, (g) => draw(g, 0));
      make(`${key}_w`, 30, h, (g) => draw(g, 3));
    };
    man('realm_thug', 0x57472f, 0x3f2d1a, (g) => { g.fillStyle(0x6b4a26, 1).fillRect(23, 12, 4, 22); });
    man('realm_soldier', 0x7f6b1e, 0x71717a, (g) => { g.fillStyle(0x9ca3af, 1).fillRect(24, 4, 3, 28); g.fillStyle(0x52525b, 1).fillRect(1, 16, 7, 14); });
    man('realm_hunter', 0x3b0d0d, 0x1c0606, (g) => { g.lineStyle(2, 0x6b4a26, 1).lineBetween(20, 22, 30, 22).lineBetween(26, 16, 26, 28); });
    man('realm_guard', 0x27272a, 0x52525b, (g) => {
      g.fillStyle(0xa1a1aa, 1).fillRect(25, 0, 4, 34);
      g.fillStyle(0x3f3f46, 1).fillRect(0, 14, 9, 20);
      g.fillStyle(0x7f1d1d, 1).fillRect(8, 22, 14, 3);
    }, 46);
    man('realm_houndknight', 0x17131c, 0x0c0a09, (g) => {
      g.fillStyle(0x0c0a09, 1).fillTriangle(9, 2, 8, -4, 14, 1).fillTriangle(21, 2, 22, -4, 16, 1); // the helm has ears
      g.fillStyle(0x8f1414, 1).fillRect(11, 7, 8, 2);
      g.fillStyle(0xa1a1aa, 1).fillRect(25, 2, 4, 32);
      g.fillStyle(0x27272a, 1).fillRect(0, 16, 8, 18);
    }, 46);
    man('realm_chainknight', 0xd6d3c4, 0x9ca3af, (g) => {
      g.lineStyle(2, 0x52525b, 1).lineBetween(8, 15, 22, 26);
      g.fillStyle(0xa1a1aa, 1).fillRect(25, 2, 4, 32);
      g.fillStyle(0xbdb7a8, 1).fillRect(0, 15, 8, 18);
    }, 46);
    man('realm_penitent', 0x4a3a2c, 0x3a2f28, (g) => {
      g.fillStyle(0x7f1d1d, 1).fillRect(9, 18, 12, 2).fillRect(9, 24, 12, 2);
      g.lineStyle(1, 0x6b4a26, 1).lineBetween(22, 16, 28, 30);
    });
    man('realm_corsair', 0x3a4048, 0x7f1d1d, (g) => {
      g.fillStyle(0xa1a1aa, 1).fillTriangle(24, 12, 28, 12, 26, 32);
      g.fillStyle(0x3f2d1a, 1).fillRect(23, 10, 6, 3);
    });
    man('realm_drowned', 0x4a5a58, 0x2a3a38, (g) => {
      g.fillStyle(0x7a9088, 1).fillRoundedRect(9, 2, 12, 12, 3);
      g.fillStyle(0x0c0a09, 1).fillRect(11, 7, 3, 3).fillRect(16, 7, 3, 3);
      g.lineStyle(1, 0x24402e, 1).lineBetween(10, 14, 6, 34).lineBetween(20, 14, 24, 32);
    });
    man('realm_whiterider', 0xd8d6cc, 0xbdb7a8, (g) => {
      g.fillStyle(0xa1a1aa, 1).fillRect(24, 4, 3, 28);
      g.fillStyle(0xe7e5e4, 1).fillRect(0, 15, 8, 16);
      g.fillStyle(0xb08a2c, 1).fillRect(3, 21, 2, 4);
    }, 44);
    man('realm_ashkar', 0x7a4a24, 0xb08a2c, (g) => {
      g.fillStyle(0x3f2d1a, 1).fillRect(25, 0, 2, 36);
      g.fillStyle(0xa1a1aa, 1).fillTriangle(23, 2, 26, -6, 29, 2).fillRect(24, 0, 4, 3);
      g.fillStyle(0x4a2a12, 1).fillRect(8, 14, 14, 3);
    }, 44);
    man('realm_ashkarbow', 0x6b4a26, 0x3f2d1a, (g) => {
      g.lineStyle(2, 0x3f2d1a, 1).beginPath().arc(25, 18, 12, -1.2, 1.2).strokePath();
      g.lineStyle(1, 0xd6d3d1, 1).lineBetween(29, 7, 29, 29);
    });
    man('realm_cultist', 0xbdb7a8, 0xbdb7a8, (g) => {
      g.fillStyle(0x0c0a09, 1).fillCircle(15, 24, 4);
      g.fillStyle(0x9ca3af, 1).fillRect(24, 14, 2, 14);
    });

    // ---- Votaries ----

    // ---- blows and missiles ----
    make('realm_sword', 22, 62, (g) => {
      g.fillStyle(0x52525b, 1).fillRect(3, 0, 16, 48);
      g.fillStyle(0x71717a, 1).fillRect(3, 0, 5, 48);
      g.fillStyle(0x3f3f46, 1).fillTriangle(3, 0, 19, 0, 11, -6);
      g.fillStyle(0x1c1917, 1).fillRect(0, 48, 22, 4).fillRect(9, 52, 4, 10);
    });
    make('fx_slash', 44, 76, (g) => {
      g.lineStyle(7, 0xa8a196, 0.7).beginPath().arc(2, 38, 32, -1.15, 1.15).strokePath();
      g.lineStyle(3, 0x7f1010, 0.9).beginPath().arc(2, 38, 37, -1.05, 1.05).strokePath();
    });
    make('fx_bolt', 20, 6, (g) => {
      g.fillStyle(0x6b7280, 1).fillRect(0, 2, 16, 2);
      g.fillStyle(0xd1d5db, 1).fillTriangle(14, 0, 20, 3, 14, 6);
    });
    make('fx_shot', 16, 4, (g) => { g.fillStyle(0xa8a29e, 1).fillRect(0, 1, 16, 2); g.fillStyle(0xef4444, 1).fillRect(0, 0, 3, 4); });
    make('fx_venom', 14, 14, (g) => { g.fillStyle(0xa3e635, 0.85).fillCircle(7, 7, 7); g.fillStyle(0xecfccb, 1).fillCircle(5, 5, 2); });
    make('fx_acid', 18, 18, (g) => { g.fillStyle(0x84cc16, 0.9).fillCircle(9, 9, 9); g.fillStyle(0x365314, 1).fillCircle(11, 11, 3); });
    make('fx_acid_wave', 34, 28, (g) => { g.fillStyle(0x65a30d, 0.85).fillTriangle(0, 28, 34, 28, 28, 2); g.fillStyle(0xbef264, 1).fillCircle(28, 6, 4); });
    make('fx_rubble', 26, 22, (g) => { g.fillStyle(0x3f3f46, 1).fillRoundedRect(0, 2, 26, 20, 4); g.fillStyle(0x71717a, 1).fillRect(4, 5, 12, 4); });
  }

  private makeLightBrush(): void {
    const brush = this.textures.createCanvas('lightBrush', 256, 256);
    const ctx = brush?.getContext();
    if (!brush || !ctx) return;
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    brush.refresh();
  }
}
