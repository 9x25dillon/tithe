import Phaser from 'phaser';

/**
 * The defaulters and the other things the story fights, drawn to be looked at and regretted. Everything is
 * painted from shapes here and then inked (outline, hatching, old blood) by `make`. No images.
 *
 * The shapes lean on a few habits: meat that sags (a dark underside, a wet highlight), too many
 * eyes, teeth where there shouldn't be any, and the remains of whoever the thing used to be.
 */
type G = Phaser.GameObjects.Graphics;
type Make = (key: string, w: number, h: number, draw: (g: G) => void) => void;

export function drawBosses(make: Make): void {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const reseed = (n: number) => { seed = n; };

  // ---------------- the kit ----------------
  const shade = (c: number, k: number) => {
    const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1))));
    return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
  };
  /** a lump of flesh: dark where it sags, wet where the light finds it, pitted all over */
  const meat = (g: G, x: number, y: number, w: number, h: number, base: number) => {
    g.fillStyle(shade(base, 0.55), 1).fillEllipse(x, y + h * 0.06, w, h);
    g.fillStyle(base, 1).fillEllipse(x - w * 0.04, y - h * 0.04, w * 0.92, h * 0.86);
    g.fillStyle(shade(base, 1.35), 0.8).fillEllipse(x - w * 0.18, y - h * 0.22, w * 0.34, h * 0.22);
    g.fillStyle(shade(base, 0.4), 0.7);
    for (let i = 0; i < Math.max(3, Math.round((w * h) / 260)); i++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 0.42;
      g.fillCircle(x + Math.cos(a) * w * r, y + Math.sin(a) * h * r, 0.8 + rand() * 1.6);
    }
  };
  /** an eye that shouldn't be there: yellowed, bloodshot, looking at you */
  const eye = (g: G, x: number, y: number, r: number, iris = 0xb91c1c) => {
    g.fillStyle(0x1a0606, 1).fillEllipse(x, y, r * 2.6, r * 2.1);
    g.fillStyle(0xe8dcb0, 1).fillEllipse(x, y, r * 2.2, r * 1.7);
    g.lineStyle(1, 0xb91c1c, 0.7).lineBetween(x - r, y, x - r * 0.4, y - r * 0.3).lineBetween(x + r, y + r * 0.2, x + r * 0.5, y);
    g.fillStyle(iris, 1).fillCircle(x, y, r * 0.7);
    g.fillStyle(0x050203, 1).fillCircle(x, y, r * 0.35);
    g.fillStyle(0xffffff, 0.9).fillCircle(x - r * 0.25, y - r * 0.3, Math.max(0.6, r * 0.18));
  };
  /** a row of teeth, uneven, some missing */
  const teeth = (g: G, x0: number, x1: number, y: number, size: number, down = true, color = 0xe7dfc8) => {
    g.fillStyle(color, 1);
    for (let x = x0; x < x1 - 1; x += size * (0.7 + rand() * 0.5)) {
      if (rand() < 0.12) continue;
      const len = size * (0.8 + rand() * 0.9);
      g.fillTriangle(x, y, x + size * 0.8, y, x + size * 0.4, y + (down ? len : -len));
    }
  };
  /** a mouth: a wet black gap with teeth top and bottom */
  const maw = (g: G, x: number, y: number, w: number, h: number, size = 3) => {
    g.fillStyle(0x3a0508, 1).fillEllipse(x, y, w + 4, h + 4);
    g.fillStyle(0x050203, 1).fillEllipse(x, y, w, h);
    teeth(g, x - w / 2 + 2, x + w / 2 - 2, y - h / 2 + 1, size, true);
    teeth(g, x - w / 2 + 2, x + w / 2 - 2, y + h / 2 - 1, size, false);
  };
  /** ribs showing through, or bared outright */
  const ribs = (g: G, cx: number, y: number, n: number, w: number, gap = 5, color = 0xd6cfb8) => {
    g.fillStyle(0x1a0606, 1).fillEllipse(cx, y + (n * gap) / 2, w + 4, n * gap + 6);
    g.lineStyle(2, color, 1);
    for (let i = 0; i < n; i++) {
      const yy = y + i * gap, ww = w * (1 - i * 0.06) / 2;
      g.beginPath().arc(cx, yy + ww * 0.5, ww, Math.PI * 1.15, Math.PI * 1.85).strokePath();
    }
    g.lineStyle(2, shade(color, 0.8), 1).lineBetween(cx, y - 2, cx, y + n * gap);
  };
  /** an open wound: wet red round a black slit */
  const gash = (g: G, x: number, y: number, w: number, h: number) => {
    g.fillStyle(0x7f0d10, 1).fillEllipse(x, y, w, h);
    g.fillStyle(0xb91c1c, 1).fillEllipse(x - w * 0.1, y - h * 0.15, w * 0.6, h * 0.4);
    g.fillStyle(0x050203, 1).fillEllipse(x, y, w * 0.7, Math.max(1, h * 0.28));
  };
  /** blood, or worse, running down */
  const drips = (g: G, x0: number, x1: number, y: number, n: number, color = 0x5c0508) => {
    g.fillStyle(color, 0.95);
    for (let i = 0; i < n; i++) {
      const x = x0 + rand() * (x1 - x0), len = 3 + rand() * 9;
      g.fillRect(x, y, 1 + Math.round(rand()), len).fillCircle(x + 0.5, y + len, 1.2);
    }
  };
  /** veins over a surface */
  const veins = (g: G, x0: number, y0: number, w: number, h: number, n: number, color = 0x3a0a14) => {
    g.lineStyle(1, color, 0.85);
    for (let i = 0; i < n; i++) {
      let x = x0 + rand() * w, y = y0 + rand() * h;
      for (let s = 0; s < 4; s++) { const nx = x + (rand() - 0.5) * 10, ny = y + (rand() - 0.3) * 8; g.lineBetween(x, y, nx, ny); x = nx; y = ny; }
    }
  };
  /** a hand, too long in the finger */
  const hand = (g: G, x: number, y: number, dir: number, len: number, color = 0xb8a088) => {
    g.fillStyle(color, 1).fillEllipse(x, y, 7, 6);
    for (let f = -2; f <= 2; f++) g.lineStyle(1.5, color, 1).lineBetween(x, y, x + dir * len * (0.7 + 0.1 * (2 - Math.abs(f))), y + f * 2 + len * 0.4);
  };
  /** a face that is still mostly a man's, which is the worst part */
  const manFace = (g: G, x: number, y: number, w: number, h: number, skin = 0xc9a582) => {
    g.fillStyle(shade(skin, 0.6), 1).fillEllipse(x + 1, y + 1, w, h);
    g.fillStyle(skin, 1).fillEllipse(x, y, w, h);
    g.fillStyle(0x1a0606, 1).fillEllipse(x - w * 0.2, y - h * 0.08, w * 0.22, h * 0.16).fillEllipse(x + w * 0.2, y - h * 0.08, w * 0.22, h * 0.16);
    g.fillStyle(0xe8dcb0, 1).fillCircle(x - w * 0.2, y - h * 0.08, Math.max(0.8, w * 0.05)).fillCircle(x + w * 0.2, y - h * 0.08, Math.max(0.8, w * 0.05));
  };

  // ---------------- Part I ----------------

  // The Serpent Baron: what's left of the man rides up out of the snake, and the snake is winning
  reseed(11);
  make('boss_baron', 92, 96, (g) => {
    // coils, banded and scaled, with mouths where the bands split
    meat(g, 46, 82, 90, 26, 0x2f4a12);
    meat(g, 30, 70, 50, 20, 0x3f6212);
    meat(g, 66, 72, 40, 18, 0x365314);
    g.lineStyle(1, 0x1a2a08, 1);
    for (let x = 6; x < 90; x += 6) g.lineBetween(x, 72, x + 3, 94);
    for (const [x, y] of [[18, 84], [72, 86]] as const) maw(g, x, y, 10, 4, 2);
    eye(g, 40, 76, 2.4, 0xfde047); eye(g, 58, 80, 2, 0xfde047);
    // the man: grey, split down the chest, a second set of ribs where his own gave way
    g.fillStyle(0x4d5a3a, 1).fillRoundedRect(32, 22, 28, 50, 8);
    ribs(g, 46, 30, 5, 22, 5);
    gash(g, 46, 54, 10, 16);
    g.fillStyle(0x713f12, 1).fillRect(32, 46, 28, 4); // a baron's sash, sodden
    drips(g, 34, 58, 50, 6);
    // arms that have forgotten how many joints they had
    g.lineStyle(4, 0x4d5a3a, 1).lineBetween(34, 28, 20, 40).lineBetween(20, 40, 14, 30).lineBetween(58, 28, 74, 38).lineBetween(74, 38, 82, 28);
    hand(g, 14, 30, -1, 7, 0x6b7a4a); hand(g, 82, 28, 1, 7, 0x6b7a4a);
    // the head: the jaw has come unhinged and hangs open to the chest
    meat(g, 46, 14, 24, 22, 0x7a8a50);
    g.fillStyle(0x050203, 1).fillEllipse(46, 24, 14, 18);
    teeth(g, 40, 52, 16, 2.5, true); teeth(g, 40, 52, 32, 2.5, false);
    g.fillStyle(0xfde047, 1).fillEllipse(40, 10, 5, 6).fillEllipse(52, 10, 5, 6);
    g.fillStyle(0x050203, 1).fillRect(39.5, 8, 1.5, 5).fillRect(51.5, 8, 1.5, 5);
    g.lineStyle(1.5, 0xb91c1c, 1).lineBetween(46, 30, 44, 40).lineBetween(46, 30, 49, 40); // the forked tongue, down to his chest
  });

  // The Bailiff of Eels: the Assessor sank in his own mire with the roll in his arms, and the eels took the job.
  // A magistrate's robe gone to slime, eels where the body was, his face still reading out sums at the front.
  reseed(23);
  make('boss_count', 170, 120, (g) => {
    meat(g, 82, 94, 168, 48, 0x1c2414);
    // the robe, a bell of black weed over everything
    g.fillStyle(0x161a12, 1).fillTriangle(10, 116, 118, 30, 160, 116);
    g.fillStyle(0x23291a, 1).fillTriangle(30, 116, 116, 42, 146, 116);
    // the eels: pale, blind, knotted, every one with a man's mouth
    for (let i = 0; i < 9; i++) {
      const x = 20 + i * 13 + rand() * 6, y = 72 + rand() * 30, len = 22 + rand() * 18, up = rand() < 0.5 ? -1 : 1;
      g.lineStyle(7, 0x6b7a5a, 1).beginPath().moveTo(x, y + 18).lineTo(x + up * 6, y + 6).lineTo(x - up * 4, y - len * 0.4).lineTo(x + up * 3, y - len * 0.7).strokePath();
      g.lineStyle(3, 0xa8b894, 0.8).beginPath().moveTo(x - 1, y + 16).lineTo(x + up * 6 - 1, y + 5).lineTo(x - up * 4 - 1, y - len * 0.4).strokePath();
      g.fillStyle(0x3a0508, 1).fillEllipse(x + up * 3, y - len * 0.7, 6, 4);
      g.fillStyle(0xe7dfc8, 1).fillRect(x + up * 3 - 2, y - len * 0.7 - 1, 4, 1);
    }
    veins(g, 20, 70, 110, 40, 12, 0x0e1208);
    // the roll, still clutched, unrolling into the mud
    g.fillStyle(0xd6cfb8, 1).fillRect(60, 96, 70, 10);
    g.lineStyle(1, 0x3a2a1c, 0.8);
    for (let x = 64; x < 128; x += 6) g.lineBetween(x, 99, x + 4, 99).lineBetween(x, 103, x + 3, 103);
    g.fillStyle(0x7f1d1d, 1).fillCircle(130, 101, 4); // the seal, still unbroken
    drips(g, 12, 150, 104, 16, 0x2a3410);
    // the face at the front: swollen, wet, mouth still moving through the sums
    manFace(g, 132, 46, 54, 62, 0xb8b090);
    veins(g, 110, 22, 44, 48, 8, 0x4a5a2a);
    eye(g, 121, 38, 3, 0x65a30d); eye(g, 143, 38, 3, 0x65a30d);
    maw(g, 132, 62, 30, 14, 3.2);
    g.fillStyle(0x0c0a09, 1).fillRect(108, 12, 48, 8).fillTriangle(106, 20, 132, 6, 158, 20); // the magistrate's cap, gone soft
    g.lineStyle(1, 0xd6cfb8, 0.9).lineBetween(110, 20, 154, 20);
    // eels for fingers, reaching
    g.lineStyle(4, 0x6b7a5a, 1).lineBetween(108, 30, 92, 6).lineBetween(156, 30, 168, 8);
    g.fillStyle(0x3a0508, 1).fillCircle(92, 6, 3).fillCircle(168, 8, 3);
  });

  // ---------------- Part II ----------------

  // The Wall's Champion: a cage for a head, chained to himself, and still smiling inside it
  reseed(31);
  make('boss_champion', 44, 68, (g) => {
    g.fillStyle(0x1c1712, 1).fillRect(12, 48, 8, 20).fillRect(24, 48, 8, 20);
    g.fillStyle(0x3f3a36, 1).fillRect(10, 18, 24, 32);
    g.fillStyle(0x6b5a48, 1).fillRect(10, 18, 6, 32); // bare where the mail tore
    gash(g, 15, 30, 6, 10);
    g.lineStyle(2, 0x52525b, 1).lineBetween(10, 20, 34, 44).lineBetween(34, 20, 10, 44); // chains, through the skin
    for (const [x, y] of [[14, 24], [30, 24], [22, 32], [14, 40], [30, 40]] as const) g.fillStyle(0x7f1d1d, 1).fillCircle(x, y, 1.5);
    g.fillStyle(0x2a2522, 1).fillRoundedRect(12, 0, 20, 20, 4);
    g.fillStyle(0xc9a582, 1).fillEllipse(22, 11, 13, 14);
    g.fillStyle(0x050203, 1).fillRect(17, 8, 3, 3).fillRect(24, 8, 3, 3);
    maw(g, 22, 15, 9, 3, 1.5);
    g.lineStyle(1.5, 0x71717a, 1);
    for (let x = 13; x <= 31; x += 4) g.lineBetween(x, 1, x, 19); // the cage
    drips(g, 14, 30, 19, 4);
    g.fillStyle(0x52525b, 1).fillRect(36, 0, 6, 50).fillStyle(0x7f1d1d, 1).fillRect(36, 10, 6, 18); // the blade, and what's dried on it
  });

  // General Vasht: his own dead hang off his armour, and the helm has a face on the inside too
  reseed(37);
  make('boss_vasht', 64, 86, (g) => {
    g.fillStyle(0x2a0608, 1).fillTriangle(2, 84, 30, 14, 58, 84);
    for (let x = 6; x < 58; x += 6) g.fillStyle(0x1a0405, 1).fillTriangle(x, 84, x + 3, 84, x + 1, 74); // the cloak, cut from banners and worse
    g.fillStyle(0x27282e, 1).fillRect(14, 22, 34, 38);
    g.fillStyle(0x17181c, 1).fillRect(16, 60, 12, 26).fillRect(34, 60, 12, 26);
    for (const [x, y] of [[18, 34], [30, 40], [42, 32]] as const) { // skulls, wired on
      g.fillStyle(0xd6cfb8, 1).fillEllipse(x, y, 8, 9);
      g.fillStyle(0x050203, 1).fillCircle(x - 1.5, y - 1, 1.2).fillCircle(x + 1.5, y - 1, 1.2).fillRect(x - 1.5, y + 2, 3, 1);
    }
    g.fillStyle(0xb08a2c, 1).fillRect(14, 50, 34, 3);
    g.fillStyle(0x3b3d46, 1).fillRoundedRect(20, 0, 22, 24, 4);
    g.fillStyle(0x050203, 1).fillRect(23, 9, 16, 4);
    g.fillStyle(0xdc2626, 1).fillCircle(27, 11, 1.4).fillCircle(35, 11, 1.4);
    drips(g, 22, 40, 13, 4);
    g.fillStyle(0x52525b, 1).fillRect(52, 0, 7, 70);
    g.fillStyle(0x71717a, 1).fillRect(46, 0, 18, 9);
    g.fillStyle(0x5c0508, 1).fillRect(52, 20, 7, 30);
  });

  // Lord Harrow, forfeit: flayed to the muscle, the skull showing through the snout, a mouth that opens sideways
  reseed(41);
  make('boss_harrow', 96, 120, (g) => {
    g.fillStyle(0x1a0806, 1).fillRect(20, 90, 22, 30).fillRect(56, 90, 22, 30);
    g.fillStyle(0xe7dfc8, 1).fillTriangle(20, 120, 24, 112, 28, 120).fillTriangle(70, 120, 74, 112, 78, 120); // hooves split to claws
    meat(g, 48, 62, 72, 68, 0x5c1a12);
    // the muscle, in cords
    g.lineStyle(2, 0x8a2a1a, 1);
    for (let i = 0; i < 9; i++) g.lineBetween(20 + i * 7, 34, 26 + i * 6, 92);
    g.lineStyle(1, 0xd6a08a, 0.6);
    for (let i = 0; i < 9; i++) g.lineBetween(22 + i * 7, 36, 27 + i * 6, 88);
    ribs(g, 48, 46, 5, 30, 6);
    gash(g, 30, 72, 10, 16); gash(g, 66, 66, 8, 12);
    // arms like trunks, one ending in a fist of bone
    meat(g, 14, 60, 18, 46, 0x4a140e); meat(g, 84, 58, 18, 46, 0x4a140e);
    hand(g, 10, 84, -1, 9, 0xd6cfb8);
    // the head: a bull's skull pushed out through a bull's face
    meat(g, 48, 22, 40, 32, 0x5c1a12);
    g.fillStyle(0xd6cfb8, 1).fillEllipse(48, 26, 22, 26);
    g.fillStyle(0x050203, 1).fillEllipse(41, 20, 7, 8).fillEllipse(55, 20, 7, 8);
    g.fillStyle(0xfde047, 1).fillCircle(41, 21, 1.8).fillCircle(55, 21, 1.8);
    g.fillStyle(0x050203, 1).fillRect(46, 30, 4, 10); // the mouth opens down the middle of the snout
    teeth(g, 44, 52, 30, 1.6, true);
    g.fillStyle(0xe7dfc8, 1).fillTriangle(30, 14, 4, 0, 26, 26).fillTriangle(66, 14, 92, 0, 70, 26);
    g.fillStyle(0x8a7a60, 1).fillTriangle(26, 18, 8, 6, 24, 24).fillTriangle(70, 18, 88, 6, 72, 24);
    drips(g, 36, 60, 38, 7);
    g.fillStyle(0x52525b, 1).fillRect(86, 20, 8, 80).fillStyle(0x3a0508, 1).fillRect(86, 40, 8, 26);
  });

  // The First Bailiff: a drowned clerk in a coat that never dried, a slate in one hand, a smile further back than a mouth goes
  reseed(43);
  make('boss_varrick', 70, 90, (g) => {
    g.fillStyle(0x0c0a09, 1).fillRect(22, 70, 9, 20).fillRect(39, 70, 9, 20); // boots full of river
    // the coat, wet to the shoulders, weed in the hem
    g.fillStyle(0x1e2a26, 1).fillTriangle(8, 84, 35, 20, 62, 84);
    g.fillStyle(0x2c3a34, 1).fillTriangle(16, 82, 35, 28, 54, 82);
    g.fillStyle(0x3f5a2a, 0.9);
    for (let x = 10; x < 60; x += 5) g.fillRect(x, 78 + rand() * 4, 2, 6 + rand() * 6);
    g.lineStyle(2, 0x6b7280, 1).lineBetween(20, 40, 50, 56).lineBetween(20, 56, 50, 40); // the chain across him, the river's
    g.fillStyle(0x94a3b8, 1).fillCircle(35, 48, 3);
    drips(g, 14, 56, 60, 10, 0x2a4a44);
    // long arms; one holds the slate, one has the nails
    meat(g, 8, 48, 10, 34, 0x2c3a34); meat(g, 62, 48, 10, 34, 0x2c3a34);
    g.fillStyle(0x3a3a3a, 1).fillRect(56, 56, 14, 18); // the slate
    g.lineStyle(1, 0xd6d3d1, 0.9);
    for (let y = 60; y < 72; y += 3) g.lineBetween(58, y, 66 - rand() * 4, y);
    g.fillStyle(0xe7dfc8, 1).fillTriangle(2, 62, 6, 74, 10, 62);
    // the head: grey and swollen under a wet hood, the notch in its brow, and that smile
    g.fillStyle(0x1e2a26, 1).fillTriangle(18, 22, 35, -2, 52, 22);
    manFace(g, 35, 14, 22, 22, 0x9aa49a);
    g.fillStyle(0x7f1d1d, 1).fillRect(34, 4, 2, 5); // the notch, cut from inside
    g.fillStyle(0xdc2626, 1).fillCircle(31, 12, 1).fillCircle(39, 12, 1);
    g.fillStyle(0x050203, 1).fillEllipse(35, 20, 22, 4); // a mouth that goes on round the side of the head
    teeth(g, 25, 45, 18.5, 1.8, true); teeth(g, 25, 45, 21.5, 1.8, false);
    drips(g, 26, 44, 24, 5, 0x5a6a5a);
  });

  // ---------------- Part III ----------------

  // The Almoner: wings made of the names she bought, a grey habit, a purse that never empties, and a kind face with the eyes cut out
  reseed(53);
  make('boss_almoner', 88, 70, (g) => {
    for (const side of [-1, 1]) {
      const cx = 44;
      g.lineStyle(1.5, 0xd6cfb8, 1); // the ribs of the wing, drawn from a child's bones
      for (const [tx, ty] of [[44, 2], [40, 18], [34, 34], [30, 50]] as const) g.lineBetween(cx + side * 4, 24, cx + side * tx, ty);
      // and the slips pinned along them, each with a name, each sealed
      for (const [tx, ty] of [[44, 2], [40, 18], [34, 34], [30, 50]] as const) {
        for (let k = 1; k <= 4; k++) {
          const f = k / 4.4, x = cx + side * (4 + (tx - 4) * f) + (rand() - 0.5) * 3, y = 24 + (ty - 24) * f + (rand() - 0.5) * 3;
          g.fillStyle(0xe7e0cc, 0.95).fillRect(x - 4, y - 3, 8, 6);
          g.lineStyle(1, 0x3a2a1c, 0.8).lineBetween(x - 3, y - 1, x + 2, y - 1).lineBetween(x - 3, y + 1, x + 1, y + 1);
          if (rand() < 0.35) g.fillStyle(0x7f1d1d, 1).fillCircle(x + 3, y + 2, 1.2);
        }
      }
    }
    g.fillStyle(0x6b6a66, 1).fillTriangle(28, 68, 44, 18, 60, 68); // the habit
    g.fillStyle(0x56544f, 1).fillTriangle(34, 68, 44, 28, 54, 68);
    g.fillStyle(0x2a2420, 1);
    for (let x = 30; x < 58; x += 4) g.fillRect(x, 60 + rand() * 4, 2, 8); // the hem gone to strips
    g.fillStyle(0x7a5a38, 1).fillEllipse(52, 46, 10, 12); // the purse, heavy
    g.lineStyle(1, 0x3a2a1c, 1).lineBetween(46, 30, 52, 40);
    g.fillStyle(0xd6cfb8, 0.9).fillRect(50, 50, 6, 4); // a receipt, sticking out
    // the face: a kind, tired woman, with two neat holes where the eyes were, the way you cut a name out of a page
    g.fillStyle(0x56544f, 1).fillRoundedRect(35, 1, 18, 22, 6);
    g.fillStyle(0xd9c4a8, 1).fillRoundedRect(38, 5, 12, 15, 4);
    g.fillStyle(0x050203, 1).fillRect(40, 10, 3, 2).fillRect(45, 10, 3, 2);
    g.lineStyle(1, 0x8a5e48, 1).lineBetween(42, 16, 46, 16);
    drips(g, 40, 48, 12, 3, 0x3a2a1c);
  });

  // What the Assayer Weighed: a balance as wide as the hall, hands spilling out of both pans, a body of everyone he weighed,
  // and at the top, where a head should be, a brass weight with a ring of coin eyes
  reseed(59);
  make('boss_weighed', 130, 120, (g) => {
    g.lineStyle(4, 0x8a6a2a, 1).lineBetween(8, 22, 122, 22); // the beam
    g.fillStyle(0xb08a3a, 1).fillCircle(65, 22, 5);
    for (const side of [-1, 1]) {
      const px = 65 + side * 50;
      g.lineStyle(1.5, 0xb08a3a, 1).lineBetween(px, 22, px - 12, 50).lineBetween(px, 22, px + 12, 50);
      g.fillStyle(0x8a6a2a, 1).fillEllipse(px, 52, 30, 8); // the pan
      for (let i = 0; i < 5; i++) hand(g, px - 10 + i * 5, 46 - rand() * 4, side, 7 + rand() * 3, i % 2 ? 0xe7dfc8 : 0xc9b39a); // and what is in it
      for (let i = 0; i < 4; i++) g.fillStyle(0xfde68a, 1).fillCircle(px - 8 + rand() * 16, 56 + rand() * 12, 1.6); // coins, falling out
    }
    meat(g, 65, 70, 34, 58, 0xc9b39a);
    for (const [x, y] of [[58, 58], [72, 66], [60, 80], [70, 88]] as const) manFace(g, x, y, 8, 9, 0xb8a088); // the weighed, pressed into one body
    veins(g, 50, 44, 30, 50, 8, 0x7f1d1d);
    g.fillStyle(0x050203, 1).fillTriangle(46, 118, 65, 94, 84, 118);
    drips(g, 50, 80, 98, 8, 0x8a6a2a);
    // the weight where the head should be, stamped with his office
    g.fillStyle(0x6b5220, 1).fillTriangle(50, 44, 65, 26, 80, 44);
    g.fillStyle(0xb08a3a, 1).fillRect(52, 30, 26, 14);
    g.fillStyle(0x6b5220, 1).fillRect(60, 26, 10, 4);
    g.lineStyle(1, 0x3a2a10, 1).lineBetween(58, 37, 72, 37).lineBetween(65, 33, 65, 41);
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; eye(g, 65 + Math.cos(a) * 22, 34 + Math.sin(a) * 18, 2, 0xfde68a); }
  });

  // ---------------- Part IV ----------------

  // A Guest of the House: tall, thin, polite, and its face opens like a flower when it's hungry
  reseed(61);
  make('boss_guest', 54, 76, (g) => {
    g.fillStyle(0x17110c, 1).fillRect(17, 60, 6, 16).fillRect(31, 60, 6, 16);
    g.fillStyle(0x1e3326, 1).fillRoundedRect(14, 22, 26, 42, 6);
    g.fillStyle(0xe7e5e4, 1).fillRect(14, 22, 6, 10); // a good collar
    ribs(g, 27, 34, 4, 14, 5);
    // arms to the ankle, fingers longer than the forearm
    g.fillStyle(0xb8a088, 1).fillRect(6, 26, 6, 34).fillRect(42, 26, 6, 36);
    hand(g, 9, 62, -1, 12); hand(g, 45, 64, 1, 12);
    // the head, peeled back into petals, with the teeth on the inside of every one
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.5, x = 27 + Math.cos(a) * 13, y = 13 + Math.sin(a) * 11;
      g.fillStyle(0xc9a582, 1).fillTriangle(27, 14, x - 4, y + 2, x + 4, y - 2);
      g.fillStyle(0xe7dfc8, 1).fillTriangle(x - 2, y, x, y + 3, x + 2, y);
    }
    g.fillStyle(0x3a0508, 1).fillCircle(27, 15, 7);
    g.fillStyle(0x050203, 1).fillCircle(27, 15, 4.5);
    teeth(g, 22, 32, 11, 1.5, true);
    eye(g, 27, 15, 1.4, 0xfde047); // something looks out of the throat
    drips(g, 20, 34, 20, 5);
  });

  // Kesh's work, grown: an emperor's head on a hill of everyone he paid with
  reseed(67);
  make('boss_keshgrown', 130, 170, (g) => {
    meat(g, 65, 112, 126, 116, 0x4d1c1c);
    meat(g, 40, 140, 60, 50, 0x3a1414);
    meat(g, 92, 132, 54, 56, 0x5c2420);
    for (const [x, y, s] of [[26, 104, 14], [100, 92, 13], [52, 140, 15], [88, 134, 12], [20, 138, 11], [64, 112, 12], [110, 120, 10], [40, 120, 10]] as const) {
      manFace(g, x, y, s, s * 1.2, 0xb08a6a);
      maw(g, x, y + s * 0.35, s * 0.5, s * 0.3, 1.2);
    }
    for (const [x, y, d] of [[8, 96, -1], [122, 104, 1], [16, 152, -1], [118, 150, 1]] as const) hand(g, x, y, d, 10, 0xc9a582);
    veins(g, 10, 60, 110, 100, 22, 0x2a0608);
    drips(g, 10, 120, 164, 12);
    g.fillStyle(0x7a4a24, 1).fillRect(28, 82, 76, 6); // the gilt, still on it in strips
    g.fillStyle(0xb08a2c, 1).fillRect(52, 34, 26, 6);
    g.fillStyle(0x4d1c1c, 1).fillRect(60, 36, 10, 30); // the neck, far too long
    manFace(g, 65, 22, 22, 28, 0xc9a582);
    g.fillStyle(0xb08a2c, 1).fillTriangle(54, 10, 58, 0, 62, 10).fillTriangle(62, 10, 66, 0, 70, 10).fillTriangle(70, 10, 74, 0, 76, 10);
    maw(g, 65, 30, 10, 6, 1.5);
  });

  // What the Sea Keeps, its arms: drowned men bound into a limb, every sucker a mouth
  reseed(71);
  make('boss_seaarm', 110, 180, (g) => {
    meat(g, 55, 152, 96, 56, 0x22302e);
    meat(g, 52, 104, 74, 72, 0x2a3a38);
    meat(g, 58, 54, 48, 70, 0x2f4240);
    meat(g, 62, 18, 26, 34, 0x364c48);
    for (const [x, y] of [[40, 140], [34, 100], [46, 64], [56, 30]] as const) manFace(g, x, y, 12, 14, 0x7a9088); // the drowned, still in it
    for (const [x, y, r] of [[72, 152, 8], [66, 116, 7], [66, 82, 6], [64, 52, 5], [64, 28, 4]] as const) {
      g.fillStyle(0x9ab0a6, 1).fillCircle(x, y, r);
      g.fillStyle(0x3a0508, 1).fillCircle(x, y, r * 0.65);
      teeth(g, x - r * 0.6, x + r * 0.6, y - r * 0.2, Math.max(1, r * 0.3), true, 0xd6d3c4);
    }
    veins(g, 20, 20, 70, 150, 16, 0x0d1a18);
    drips(g, 30, 90, 170, 10, 0x1a3a30);
  });

  // What the Sea Keeps: a head as big as a boat, eyes in a cluster like eggs, three rows of teeth
  reseed(73);
  make('boss_seahead', 170, 170, (g) => {
    meat(g, 85, 92, 166, 150, 0x182424);
    meat(g, 70, 58, 96, 60, 0x223030);
    for (const [x, y, r] of [[52, 56, 6], [64, 48, 4.5], [44, 44, 4], [118, 54, 5], [128, 46, 3.5], [108, 44, 3], [86, 38, 3.5]] as const) eye(g, x, y, r, 0xd8c78a);
    veins(g, 20, 70, 130, 30, 14, 0x0a1414);
    g.fillStyle(0x3a0508, 1).fillEllipse(85, 126, 120, 56);
    g.fillStyle(0x050203, 1).fillEllipse(85, 128, 108, 46);
    for (let row = 0; row < 3; row++) {
      teeth(g, 34 + row * 8, 136 - row * 8, 106 + row * 6, 6 - row, true, shade(0xd6cfb8, 1 - row * 0.15));
      teeth(g, 34 + row * 8, 136 - row * 8, 150 - row * 5, 6 - row, false, shade(0xd6cfb8, 1 - row * 0.15));
    }
    g.fillStyle(0x7a9088, 1).fillEllipse(85, 136, 16, 10); // and at the back of the throat, a man, still holding on
    g.fillStyle(0x050203, 1).fillCircle(83, 135, 1).fillCircle(88, 135, 1);
    drips(g, 40, 130, 150, 14, 0x1a3a30);
  });

  // ---------------- new ----------------

  // The Tithe-Taker: the Count's collector. A sack for a head, a strongbox for a chest, and it has been paid in teeth
  reseed(79);
  make('boss_tithetaker', 60, 96, (g) => {
    g.fillStyle(0x0c0a09, 1).fillRect(20, 70, 7, 26).fillRect(34, 70, 7, 26);
    g.fillStyle(0x2a2420, 1).fillTriangle(10, 92, 30, 24, 50, 92); // a long coat, soaked to the knee
    g.fillStyle(0x1a1410, 1);
    for (let x = 12; x < 50; x += 5) g.fillTriangle(x, 92, x + 3, 92, x + 1, 84);
    // the chest stands open like a box, and what it's been paid is inside
    g.fillStyle(0x5c4030, 1).fillRect(20, 30, 20, 26);
    g.fillStyle(0x1a0606, 1).fillRect(22, 32, 16, 22);
    ribs(g, 30, 33, 4, 14, 5, 0xc8bfa6);
    g.fillStyle(0xe7dfc8, 1);
    for (let i = 0; i < 16; i++) g.fillRect(23 + rand() * 13, 42 + rand() * 10, 1.5, 2); // teeth, a great many
    g.lineStyle(1.5, 0x8a7a5a, 1).lineBetween(20, 30, 14, 26).lineBetween(40, 30, 46, 26); // the lid, hinged on the collarbones
    // arms like a heron's, each ending in a hook
    g.lineStyle(3, 0x3a3028, 1).lineBetween(20, 34, 8, 52).lineBetween(8, 52, 10, 70).lineBetween(40, 34, 52, 50).lineBetween(52, 50, 54, 66);
    g.lineStyle(2, 0x9ca3af, 1).beginPath().arc(13, 72, 4, 0, Math.PI * 1.3).strokePath().beginPath().arc(50, 68, 4, Math.PI * 1.7, Math.PI * 3).strokePath();
    // the head: a sack, sewn shut, sewn shut again, with a scale hung from its neck
    g.fillStyle(0x8a7a5a, 1).fillEllipse(30, 16, 22, 26);
    g.fillStyle(0x6b5a40, 1).fillEllipse(34, 20, 10, 14);
    g.lineStyle(1, 0x2a1a10, 1);
    for (let x = 22; x < 38; x += 2) g.lineBetween(x, 22, x + 1, 25);
    g.fillStyle(0x050203, 1).fillCircle(25, 13, 2.4).fillCircle(35, 13, 2.4);
    g.fillStyle(0xdc2626, 1).fillCircle(25, 13, 0.9).fillCircle(35, 13, 0.9);
    drips(g, 22, 38, 25, 5);
    g.lineStyle(1, 0xb08a2c, 1).lineBetween(30, 28, 30, 36).lineBetween(24, 36, 36, 36);
    g.fillStyle(0xb08a2c, 1).fillTriangle(22, 40, 26, 40, 24, 36).fillTriangle(34, 40, 38, 40, 36, 36);
  });

  // The Gibbet Mother: every one the Baron hanged, cut down, bound in a bundle and hung back up. Something lives in the middle
  reseed(83);
  make('boss_gibbet', 96, 110, (g) => {
    g.lineStyle(3, 0x6b4a26, 1).lineBetween(48, 0, 48, 20); // the rope she hangs from
    g.lineStyle(2, 0x6b4a26, 1);
    for (let i = 0; i < 6; i++) g.lineBetween(48, 18, 22 + i * 10, 30 + rand() * 10);
    meat(g, 48, 56, 76, 72, 0x4a4238);
    // bodies, bound in, heads hanging
    for (const [x, y] of [[24, 40], [70, 38], [30, 70], [66, 72], [48, 30]] as const) {
      g.fillStyle(0x2a2420, 1).fillEllipse(x, y + 6, 12, 18);
      manFace(g, x, y - 2, 9, 10, 0x8a8070);
      g.lineStyle(1.5, 0x6b4a26, 1).lineBetween(x - 5, y + 3, x + 5, y + 3);
    }
    // legs, dangling from everywhere
    g.lineStyle(3, 0x3a3028, 1);
    for (let i = 0; i < 9; i++) { const x = 18 + i * 7.5; g.lineBetween(x, 80, x + (rand() - 0.5) * 6, 100 + rand() * 9); }
    // the mother: a face the size of a door in the belly of the bundle, and a mouth that is mostly open
    meat(g, 48, 58, 34, 34, 0x8a6a58);
    eye(g, 40, 50, 3.2, 0x7f1d1d); eye(g, 56, 50, 3.2, 0x7f1d1d);
    maw(g, 48, 66, 20, 12, 2.5);
    veins(g, 22, 40, 52, 40, 12, 0x3a0a10);
    drips(g, 20, 76, 84, 12);
  });

  // The Carrion Knight: died on the field and stood up anyway. The crows are still eating; they're inside now
  reseed(89);
  make('boss_carrion', 64, 90, (g) => {
    g.fillStyle(0x17181c, 1).fillRect(18, 62, 11, 28).fillRect(35, 62, 11, 28);
    g.fillStyle(0x3b3d46, 1).fillRect(14, 22, 36, 42);
    g.fillStyle(0x52545e, 1).fillRect(14, 22, 6, 42);
    // the breastplate is torn open, and the ribs are a cage for crows
    g.fillStyle(0x1a0606, 1).fillEllipse(32, 42, 22, 26);
    ribs(g, 32, 32, 5, 18, 5);
    for (const [x, y] of [[27, 38], [36, 44], [30, 50]] as const) {
      g.fillStyle(0x0c0a09, 1).fillEllipse(x, y, 7, 5).fillTriangle(x + 3, y, x + 7, y - 1, x + 3, y + 1);
      g.fillStyle(0xdc2626, 1).fillCircle(x - 1, y - 1, 0.8);
    }
    drips(g, 22, 42, 54, 6);
    // a tabard in rags, arrows still in it
    g.fillStyle(0x5c4030, 1).fillTriangle(16, 64, 32, 54, 48, 64);
    g.lineStyle(1, 0x8a7a5a, 1).lineBetween(16, 28, 8, 22).lineBetween(46, 40, 56, 34).lineBetween(20, 50, 10, 48);
    // the helm, its visor gone; the skull's hinged jaw keeps working
    g.fillStyle(0x3b3d46, 1).fillRoundedRect(20, 0, 24, 24, 5);
    g.fillStyle(0xd6cfb8, 1).fillEllipse(32, 13, 15, 17);
    g.fillStyle(0x050203, 1).fillEllipse(28, 11, 4, 5).fillEllipse(36, 11, 4, 5).fillRect(30, 15, 4, 2);
    g.fillStyle(0xdc2626, 1).fillCircle(28, 11, 1).fillCircle(36, 11, 1);
    teeth(g, 27, 37, 18, 1.6, true);
    g.fillStyle(0x0c0a09, 1).fillEllipse(44, 2, 9, 6).fillTriangle(48, 2, 52, 0, 48, 4); // one sits on the helm, waiting its turn
    // a cleaver as tall as he is
    g.fillStyle(0x52525b, 1).fillRect(54, 0, 8, 62);
    g.fillStyle(0x6b7280, 1).fillRect(54, 0, 3, 62);
    g.fillStyle(0x4c0508, 1).fillRect(54, 18, 8, 22);
  });

  // The Bell-Maw: a chapel bell, sunk in the marsh so long that something grew a body to carry it
  reseed(97);
  make('boss_bellmaw', 150, 100, (g) => {
    // the body: a long dragging thing of drowned congregation
    meat(g, 60, 78, 116, 36, 0x2a2a20);
    for (let i = 0; i < 7; i++) {
      const x = 14 + i * 14;
      g.lineStyle(3, 0x3a3428, 1).lineBetween(x, 86, x - 4, 99).lineBetween(x + 5, 86, x + 8, 99); // legs that were arms
      hand(g, x - 4, 98, -1, 4, 0x8a8070);
      manFace(g, x + 2, 72 + (i % 2) * 6, 8, 9, 0x6a7060);
    }
    veins(g, 10, 62, 100, 30, 14, 0x1a1a10);
    // candles still burning on its back
    for (const x of [24, 44, 66, 86]) { g.fillStyle(0xe7dfc8, 1).fillRect(x, 54, 3, 10); g.fillStyle(0xfbbf24, 1).fillTriangle(x - 1, 54, x + 4, 54, x + 1.5, 48); }
    // the bell, green with age, and inside it, a mouth
    g.fillStyle(0x2f4a3a, 1).fillTriangle(100, 92, 124, 14, 148, 92);
    g.fillStyle(0x3f6a50, 1).fillRoundedRect(110, 8, 28, 24, 10);
    g.fillStyle(0x5a8a68, 1).fillRect(110, 40, 4, 48);
    g.fillStyle(0x2f4a3a, 1).fillRect(96, 84, 56, 8);
    g.fillStyle(0x3a0508, 1).fillEllipse(124, 84, 44, 18);
    g.fillStyle(0x050203, 1).fillEllipse(124, 84, 38, 12);
    teeth(g, 106, 142, 78, 3, true);
    teeth(g, 106, 142, 90, 3, false);
    g.fillStyle(0xe7dfc8, 1).fillCircle(124, 84, 4); // the clapper is a skull
    g.fillStyle(0x050203, 1).fillCircle(122.5, 83, 0.9).fillCircle(125.5, 83, 0.9);
    eye(g, 116, 24, 2.4, 0xfde68a); eye(g, 130, 22, 2, 0xfde68a);
    drips(g, 100, 148, 92, 8, 0x1a3a20);
  });

  // ---------------- what hunts her (Nov 19) ----------------
  // The common things she meets on the road and down the mines, redrawn with the same kit as the
  // bosses. Sizes match the old sprites, so their bodies and spawn heights are unchanged.
  // Every one faces right; the scene flips them. A `_w` frame is the other half of a stride.

  // Grave Slime: a sack of grave-water with somebody's skull still dissolving in it
  for (const [key, squash] of [['realm_slime', 0], ['realm_slime_w', 1]] as const) {
    reseed(201);
    make(key, 28, 22, (g) => {
      const w = 26 + squash * 2, h = 17 - squash * 3, cy = 13 + squash * 2;
      g.fillStyle(0x1c0a18, 0.95).fillEllipse(14, cy + 2, w, h);
      g.fillStyle(0x4a1d42, 0.9).fillEllipse(14, cy, w - 2, h - 2);
      // the skull inside, half gone, and a finger bone
      g.fillStyle(0xcfc6a8, 0.75).fillCircle(12, cy + 1, 4.5).fillRect(9, cy + 4, 6, 2);
      g.fillStyle(0x1c0a18, 0.9).fillCircle(10.5, cy, 1.3).fillCircle(13.5, cy, 1.3);
      g.lineStyle(1, 0xcfc6a8, 0.6).lineBetween(18, cy + 3, 22, cy + 1);
      // the skin catches the light; bubbles rise in it
      g.fillStyle(0xa0457e, 0.7).fillEllipse(9, cy - h * 0.3, 9, 3);
      g.fillStyle(0xe8b4d8, 0.8).fillCircle(20, cy - 3, 1).fillCircle(6, cy + 2, 0.8);
      // eyes it grew, all looking her way
      eye(g, 20, cy - 2, 1.8, 0xfde047); eye(g, 24, cy + 2, 1.2, 0xfde047);
      drips(g, 4, 24, cy + h / 2 - 1, 4, 0x3a0d30);
    });
  }

  // Bone Crawler: a skeleton that won't stand up straight, with arms gone long from crawling
  for (const [key, step] of [['realm_crawler', 0], ['realm_crawler_w', 1]] as const) {
    reseed(203);
    make(key, 26, 34, (g) => {
      const bone = 0xd8d0b8, dark = 0x8a8068;
      // legs, the knees bent backward
      g.lineStyle(2, dark, 1).lineBetween(9, 22, 6 + step * 3, 28).lineBetween(6 + step * 3, 28, 8, 34);
      g.lineStyle(2, bone, 1).lineBetween(13, 22, 17 - step * 3, 28).lineBetween(17 - step * 3, 28, 15, 34);
      // the spine bowed forward, ribs hanging off it, a scrap of sinew still wet
      g.lineStyle(2, bone, 1).lineBetween(10, 22, 13, 15).lineBetween(13, 15, 18, 10);
      g.lineStyle(1.5, bone, 1);
      for (let i = 0; i < 4; i++) g.beginPath().arc(14 + i * 0.6, 13 + i * 2.4, 4.2 - i * 0.4, Math.PI * 0.2, Math.PI * 1.1).strokePath();
      g.fillStyle(0x7f1d1d, 0.9).fillRect(11, 17, 3, 3);
      // the far arm drags, the near one reaches past its own head
      g.lineStyle(1.5, dark, 1).lineBetween(14, 12, 8, 20).lineBetween(8, 20, 6, 26 - step * 2);
      g.lineStyle(2, bone, 1).lineBetween(17, 12, 22, 16 + step).lineBetween(22, 16 + step, 25, 22 + step);
      hand(g, 25, 22 + step, 1, 3, bone);
      // the skull, jaw hanging, a red ember in each socket
      g.fillStyle(bone, 1).fillCircle(20, 7, 5.5);
      g.fillStyle(0xa89e84, 1).fillRect(21, 9, 4, 3);
      g.fillStyle(0x0c0606, 1).fillCircle(19, 6, 1.8).fillCircle(23, 6, 1.5).fillRect(19, 12, 5, 2 + step);
      g.fillStyle(0xef4444, 1).fillCircle(19, 6, 0.8).fillCircle(23, 6, 0.7);
      g.fillStyle(bone, 1).fillRect(19, 14 + step, 5, 1.5);
      g.lineStyle(1, 0x5a5040, 1).lineBetween(16, 3, 19, 5);
    });
  }

  // Tithe-Shade: a scream with a body hung under it, dragging its own grave-clothes
  for (const [key, flick] of [['realm_shade', 0], ['realm_shade_w', 1]] as const) {
    reseed(207);
    make(key, 30, 34, (g) => {
      // the tail of rags, torn into points
      g.fillStyle(0x7f1d1d, 0.5).fillRoundedRect(5, 12, 20, 14, 4);
      for (const [x, d] of [[5, 0], [11, 2], [17, -1]] as const) g.fillTriangle(x + flick * 2, 25, x + 8 + flick * 2, 25, x + 4 + d + flick * 4, 34);
      g.fillStyle(0xb91c1c, 0.35).fillEllipse(15, 18, 26, 18);
      // arms out to hold her, all knuckle
      g.lineStyle(1.5, 0xe8d0c8, 0.85).lineBetween(8, 16, 2, 20 - flick * 3).lineBetween(22, 16, 28, 19 - flick * 3);
      hand(g, 28, 19 - flick * 3, 1, 3, 0xe8d0c8);
      hand(g, 2, 20 - flick * 3, -1, 3, 0xe8d0c8);
      // the face, stretched long by the scream
      g.fillStyle(0xd8c8c0, 0.92).fillEllipse(15, 10, 14, 18);
      g.fillStyle(0xa89090, 0.9).fillEllipse(18, 11, 6, 15);
      g.fillStyle(0x050203, 1).fillEllipse(11, 7, 4, 6).fillEllipse(19, 7, 4, 6);
      g.fillStyle(0xfef2f2, 1).fillCircle(11, 7, 0.8).fillCircle(19, 7, 0.8);
      g.fillStyle(0x050203, 1).fillEllipse(15, 15, 6, 8 + flick);
      g.fillStyle(0x7f1d1d, 1).fillEllipse(15, 17, 3, 3);
      drips(g, 9, 21, 14, 3, 0x7f1d1d);
    });
  }

  // Drain Eel: pale, blind, and the mouth on it is a man's
  for (const [key, bend] of [['realm_eel', 0], ['realm_eel_w', 1]] as const) {
    reseed(211);
    make(key, 44, 18, (g) => {
      const y = (x: number) => 9 + Math.sin(x / 7 + bend * 2) * 2.5 * (1 - x / 44);
      // the body, a ribbon of grey flesh with a darker back
      for (let x = 2; x < 36; x += 2) {
        g.fillStyle(0x4a5248, 1).fillEllipse(x, y(x), 4, 10 - Math.abs(x - 22) * 0.2);
        g.fillStyle(0x7a8478, 1).fillEllipse(x, y(x) + 1.5, 3, 4);
      }
      g.fillStyle(0x2a3028, 1).fillTriangle(0, y(0), 6, y(0) - 6, 6, y(0) + 5); // a ragged fin
      // gill slits that open and close like mouths
      g.fillStyle(0x7f1d1d, 1).fillRect(28, 6, 1, 5).fillRect(30, 6, 1, 5).fillRect(32, 7, 1, 4);
      // the head: no eyes, just a sore where they were, and lips
      meat(g, 38, 9, 12, 11, 0x9aa294);
      g.fillStyle(0x5c0508, 1).fillCircle(37, 5, 1.4);
      g.fillStyle(0xc28a7a, 1).fillEllipse(42, 10, 5, 6);
      g.fillStyle(0x050203, 1).fillEllipse(42.5, 10, 3, 3 + bend);
      g.fillStyle(0xe7dfc8, 1).fillRect(41, 8.5, 1, 1).fillRect(43, 8.5, 1, 1).fillRect(42, 11.5, 1, 1);
    });
  }

  // Plague Rat: mange, sores, and a tail like a length of gut
  for (const [key, step] of [['realm_rat', 0], ['realm_rat_w', 1]] as const) {
    reseed(213);
    make(key, 26, 14, (g) => {
      g.lineStyle(1.5, 0xb88a7a, 1).lineBetween(5, 9, 2, 10 + step * 2).lineBetween(2, 10 + step * 2, 0, 7);
      g.fillStyle(0x17110c, 1).fillRect(7 - step, 11, 2, 3).fillRect(16 + step, 11, 2, 3);
      meat(g, 12, 8, 17, 9, 0x6a5a48);
      g.fillStyle(0x9a8a72, 1).fillEllipse(12, 5, 10, 2); // its spine shows through the fur
      g.fillStyle(0xb91c1c, 1).fillCircle(9, 8, 1.5).fillCircle(14, 10, 1.1); // sores
      meat(g, 21, 7, 9, 7, 0x7a6a58);
      g.fillStyle(0xd8a0a0, 1).fillCircle(19, 3, 1.8); // a ragged ear
      g.fillStyle(0xff5050, 1).fillCircle(22, 6, 1.3);
      g.fillStyle(0xe7dfc8, 1).fillRect(24, 9, 1, 2).fillRect(25, 9, 1, 1.5);
    });
  }

  // War Hound: starved to the bone so it'll run faster at a smell
  for (const [key, step] of [['realm_hound', 0], ['realm_hound_w', 1]] as const) {
    reseed(217);
    make(key, 40, 24, (g) => {
      const fur = 0x241c16;
      // legs: in the stride the fore and hind reach apart
      g.lineStyle(2.5, 0x17110c, 1).lineBetween(9, 13, 6 - step * 4, 23).lineBetween(28, 13, 30 + step * 4, 23);
      g.lineStyle(2, fur, 1).lineBetween(12, 13, 13 + step * 2, 23).lineBetween(25, 13, 24 - step * 2, 23);
      g.fillStyle(fur, 1).fillTriangle(0, 6 - step * 2, 9, 9, 8, 13); // the tail, a hairless whip
      // the body, ribs and spine all showing
      meat(g, 18, 11, 26, 11, fur);
      g.lineStyle(1, 0x5a4a3a, 1);
      for (const x of [15, 18, 21, 24]) g.lineBetween(x, 8, x - 1, 15);
      g.fillStyle(0x5a4a3a, 1).fillRect(8, 6, 20, 1);
      gash(g, 12, 11, 5, 3);
      // the head, low and forward, all jaw
      meat(g, 33, 9, 13, 9, 0x2c241c);
      g.fillStyle(0x17110c, 1).fillTriangle(29, 4, 32, -1, 33, 5);
      g.fillStyle(0x050203, 1).fillTriangle(32, 11, 40, 9, 40, 14);
      teeth(g, 33, 40, 10, 1.6, true); teeth(g, 33, 40, 13.5, 1.6, false);
      g.fillStyle(0xdc2626, 1).fillCircle(34, 7, 1.2);
      drips(g, 35, 39, 14, 2, 0x7f1d1d);
    });
  }

  // Silt-Gnawer: a mouth that grew a body because it needed legs to reach things
  for (const [key, step] of [['realm_gnawer', 0], ['realm_gnawer_w', 1]] as const) {
    reseed(219);
    make(key, 38, 40, (g) => {
      g.fillStyle(0x2c0d0d, 1).fillRect(6 - step * 4, 32, 6, 8).fillRect(26 + step * 4, 32, 6, 8);
      hand(g, 9 - step * 4, 39, -1, 3, 0x6a3030); hand(g, 29 + step * 4, 39, 1, 3, 0x6a3030);
      meat(g, 19, 23 - step, 34, 28, 0x5a1f1f);
      veins(g, 4, 12, 18, 18, 6, 0x2c0808);
      // the mouth is most of it, and it doesn't close
      g.fillStyle(0x3a0508, 1).fillEllipse(25, 24 - step, 20, 18);
      g.fillStyle(0x050203, 1).fillEllipse(26, 24 - step, 16, 14);
      teeth(g, 18, 34, 17 - step, 2.6, true); teeth(g, 18, 34, 31 - step, 2.6, false);
      g.fillStyle(0xb91c1c, 1).fillEllipse(26, 27 - step, 6, 3); // a tongue
      // eyes in a cluster over the brow, every one a different size
      eye(g, 10, 13 - step, 2.2, 0xfca5a5); eye(g, 16, 9 - step, 1.8, 0xfca5a5); eye(g, 7, 19 - step, 1.4, 0xfca5a5);
      drips(g, 18, 34, 32 - step, 4);
    });
  }

  // Silt Spawn: a grub of what the Calling left, eyes all down its length
  for (const [key, squash] of [['realm_spawn', 0], ['realm_spawn_w', 1]] as const) {
    reseed(223);
    make(key, 30, 24, (g) => {
      const h = 17 - squash * 3, cy = 15 + squash * 1.5;
      for (let i = 0; i < 4; i++) meat(g, 5 + i * 6, cy + (i % 2) * squash, 12, h - i * 1.5, 0x8a5a3a);
      g.lineStyle(1, 0x3a1a08, 1);
      for (const x of [8, 14, 20]) g.lineBetween(x, cy - h / 2 + 3, x, cy + h / 2 - 2);
      // it lifts its front end to look at her, and opens
      meat(g, 24, cy - 3, 11, 13, 0xa86a48);
      maw(g, 26, cy - 1, 7, 8, 1.8);
      eye(g, 7, cy - 3, 2.2, 0xfde047); eye(g, 14, cy - 4, 2.6, 0xfde047); eye(g, 21, cy - 9, 1.8, 0xfde047);
      drips(g, 4, 26, cy + h / 2 - 2, 3, 0x3a1a08);
    });
  }

  // Court Moth: a courtier's powdered face on a moth's body, dust falling off it as it beats
  for (const [key, up] of [['realm_mothguard', 0], ['realm_mothguard_w', 1]] as const) {
    reseed(229);
    make(key, 30, 26, (g) => {
      const wy = up ? 7 : 12;
      for (const [cx, d] of [[8, -1], [22, 1]] as const) {
        g.fillStyle(0x2e342c, 1).fillEllipse(cx, wy, 15, up ? 12 : 18);
        g.fillStyle(0x6a7460, 1).fillEllipse(cx + d, wy - 1, 11, up ? 9 : 14);
        eye(g, cx + d * 2, wy, 2, 0x1a1a1a); // the eyespot looks back
        g.fillStyle(0xbdb7a8, 0.6).fillRect(cx - 5, wy + 4, 1, 1).fillRect(cx + 3, wy - 5, 1, 1);
      }
      g.fillStyle(0x8a8470, 1).fillEllipse(15, 17, 7, 16);
      g.lineStyle(1, 0x4a4436, 1);
      for (const y of [13, 16, 19, 22]) g.lineBetween(12, y, 18, y);
      // the face: rouged, painted mouth, black eyes with nothing in them
      g.fillStyle(0xe8e0d0, 1).fillEllipse(15, 6, 9, 10);
      g.fillStyle(0xd88a8a, 0.8).fillCircle(12, 8, 1.2).fillCircle(18, 8, 1.2);
      g.fillStyle(0x050203, 1).fillEllipse(13, 5, 2, 3).fillEllipse(17, 5, 2, 3);
      g.fillStyle(0x8a1a2a, 1).fillRect(14, 9, 3, 1);
      g.lineStyle(1, 0x3a3428, 1).lineBetween(13, 1, 10, -2).lineBetween(17, 1, 20, -2); // feathered feelers
      g.fillStyle(0xd6d3c4, 0.5).fillRect(13, 24, 1, 2).fillRect(17, 25, 1, 1); // dust
    });
  }

  // Pale Flock: grown people, once; the wood grew wings out of their shoulder blades
  for (const [key, up] of [['realm_paleflock', 0], ['realm_paleflock_w', 1]] as const) {
    reseed(233);
    make(key, 34, 26, (g) => {
      // wings of skin over long finger bones
      for (const d of [-1, 1] as const) {
        const cx = 17 + d * 9, tip = up ? 1 : 6;
        g.fillStyle(0x8a8c7c, 0.85).fillTriangle(17 + d * 3, 9, cx + d * 8, tip, cx + d * 6, 22 - up * 6);
        g.lineStyle(1, 0xd6cfb8, 1).lineBetween(17 + d * 3, 9, cx + d * 8, tip).lineBetween(17 + d * 3, 9, cx + d * 7, 14 - up * 3).lineBetween(17 + d * 3, 9, cx + d * 6, 22 - up * 6);
      }
      // the body, starved and bent double, arms hanging
      g.fillStyle(0xbdb7a8, 1).fillRoundedRect(13, 7, 8, 13, 3);
      ribs(g, 17, 9, 3, 6, 3, 0x8a8470);
      g.lineStyle(1.5, 0xbdb7a8, 1).lineBetween(14, 10, 12, 21).lineBetween(20, 10, 22, 21);
      g.lineStyle(1.5, 0x9a9488, 1).lineBetween(15, 19, 14, 25).lineBetween(19, 19, 20, 25);
      // a face gone soft as bark, mouth open on nothing
      manFace(g, 17, 5, 9, 9, 0xd9c4a8);
      g.fillStyle(0x050203, 1).fillEllipse(17, 8, 3, 3);
      drips(g, 15, 19, 20, 2, 0x4c0508);
    });
  }

  // Something from a Story: a hill troll out of a child's tale, stone and moss and old bones in its teeth
  for (const [key, step] of [['realm_stonewalker', 0], ['realm_stonewalker_w', 1]] as const) {
    reseed(239);
    make(key, 46, 62, (g) => {
      const rock = 0x4a4840;
      g.fillStyle(0x2a2822, 1).fillRect(11 - step * 3, 44, 10, 18).fillRect(25 + step * 3, 44, 10, 18);
      g.fillStyle(0x3a3830, 1).fillRect(9 - step * 3, 58, 14, 4).fillRect(23 + step * 3, 58, 14, 4);
      // a body of boulders, cracked, with moss in the cracks
      meat(g, 23, 30, 34, 32, rock);
      g.lineStyle(1.5, 0x14120e, 1).lineBetween(14, 22, 22, 34).lineBetween(22, 34, 18, 44).lineBetween(30, 18, 34, 30);
      g.fillStyle(0x3a4a24, 0.9).fillEllipse(16, 20, 8, 3).fillEllipse(32, 38, 6, 2).fillEllipse(26, 15, 5, 2);
      // arms to the ground; one drags a tree for a club
      // long arms, a shoulder of boulder and a forearm hanging to the knee
      g.fillStyle(0x2e2c26, 1).fillCircle(7, 20, 6).fillCircle(39, 20, 6);
      g.fillStyle(0x3e3c34, 1).fillRoundedRect(2, 22 + step, 7, 24, 3).fillRoundedRect(37, 22 - step, 7, 22, 3);
      g.fillStyle(0x5a5850, 1).fillRect(3, 23 + step, 2, 20).fillRect(38, 23 - step, 2, 18);
      hand(g, 6, 46 + step, -1, 4, 0x5a5850); hand(g, 41, 44 - step, 1, 4, 0x5a5850);
      g.fillStyle(0x2a1c10, 1).fillRect(42, 4 - step, 4, 44);
      g.fillStyle(0x3a2a18, 1).fillRect(41, 2 - step, 6, 6);
      // the head sunk between the shoulders: a carved face, too wide a mouth, a jawbone in it
      meat(g, 23, 10, 20, 16, 0x5a5850);
      g.fillStyle(0xfde68a, 1).fillCircle(18, 8, 1.6).fillCircle(28, 8, 1.6);
      g.fillStyle(0x050203, 1).fillRect(15, 13, 16, 4);
      teeth(g, 16, 30, 13, 2, true, 0xbdb7a0);
      g.fillStyle(0xd6cfb8, 1).fillRect(20, 15, 7, 1.5); // somebody's jaw
    });
  }

  // War-Beast: an Ashkar beast in barding, tusked, with the last rider's arm still in the stirrup
  for (const [key, step] of [['realm_warbeast', 0], ['realm_warbeast_w', 1]] as const) {
    reseed(241);
    make(key, 48, 34, (g) => {
      g.fillStyle(0x17110c, 1).fillRect(8 - step * 4, 24, 6, 10).fillRect(16 + step * 2, 24, 5, 10).fillRect(28 - step * 2, 24, 5, 10).fillRect(34 + step * 4, 24, 6, 10);
      meat(g, 22, 17, 38, 20, 0x4a3a2c);
      // barding: bronze plates, riveted, hacked
      g.fillStyle(0x7a5a24, 1).fillRoundedRect(8, 8, 26, 10, 3);
      g.fillStyle(0xb08a2c, 1).fillRect(9, 8, 24, 2);
      g.fillStyle(0x3a2a10, 1).fillCircle(13, 13, 1).fillCircle(20, 13, 1).fillCircle(27, 13, 1);
      g.lineStyle(1, 0x1a0e04, 1).lineBetween(22, 9, 25, 17);
      g.lineStyle(2, 0x6a4a2a, 1).lineBetween(18, 18, 17, 24); hand(g, 17, 25, -1, 3, 0x9a7a5a); // the arm in the stirrup
      // the head: low, heavy, tusks up past the eyes
      meat(g, 40, 17, 15, 12, 0x6a5040);
      g.fillStyle(0x8a6a50, 1).fillEllipse(44, 18, 7, 6); // the snout
      g.fillStyle(0x050203, 1).fillTriangle(39, 21, 48, 20, 47, 25);
      g.fillStyle(0xe7dfc8, 1).fillTriangle(43, 20, 45, 20, 47, 9); // a tusk
      eye(g, 39, 14, 1.6, 0xfca5a5);
      g.fillStyle(0x0c0a09, 1).fillTriangle(0, 10, 6, 14, 4, 18);
      drips(g, 40, 47, 21, 2);
    });
  }

  // Vat-Grown: a soldier who went into the vat and came out four times the size, armour sunk in the meat
  for (const [key, step] of [['realm_vatthing', 0], ['realm_vatthing_w', 1]] as const) {
    reseed(251);
    make(key, 44, 56, (g) => {
      g.fillStyle(0x3a2420, 1).fillRect(10 - step * 3, 42, 10, 14).fillRect(25 + step * 3, 42, 10, 14);
      meat(g, 22, 28, 38, 36, 0x7a5a4e);
      veins(g, 6, 14, 30, 28, 10, 0x4a1a1a);
      // the old breastplate, too small now, the flesh bulging round its edges
      g.fillStyle(0x52525b, 1).fillRoundedRect(13, 22, 16, 12, 3);
      g.fillStyle(0x8a8a94, 1).fillRect(14, 22, 14, 2);
      g.fillStyle(0x7a5a4e, 1).fillEllipse(21, 35, 18, 5);
      // stitches, and a feeding tube still in its side
      g.lineStyle(1, 0x1a0606, 1);
      for (let y = 12; y < 22; y += 2) g.lineBetween(30, y, 34, y + 1);
      g.lineStyle(2, 0x6a6a5a, 1).lineBetween(6, 30, 2, 44);
      gash(g, 10, 36, 5, 6);
      // a forearm grown into a cleaver
      g.fillStyle(0x6a4a3e, 1).fillRoundedRect(32, 22 - step, 8, 14, 3);
      g.fillStyle(0x9ca3af, 1).fillTriangle(36, 34 - step, 44, 34 - step, 40, 52 - step);
      // the head, small on the body, still wearing its helmet
      manFace(g, 24, 10, 12, 12, 0xc9a582);
      g.fillStyle(0x3f3f46, 1).fillRoundedRect(17, 2, 14, 6, 2);
      g.fillStyle(0x050203, 1).fillEllipse(24, 14, 5, 3);
    });
  }

  // ---------------- what the fights throw ----------------

  // where the ground is about to open: a red crack
  make('fx_mark', 44, 10, (g) => {
    g.fillStyle(0x7f1d1d, 0.55).fillEllipse(22, 5, 44, 8);
    g.lineStyle(1.5, 0xf87171, 0.9).lineBetween(4, 5, 14, 3).lineBetween(14, 3, 24, 6).lineBetween(24, 6, 34, 3).lineBetween(34, 3, 40, 5);
  });
  // and then it does: a spike of black bone
  make('fx_spike', 22, 56, (g) => {
    g.fillStyle(0x1a0606, 1).fillTriangle(1, 56, 11, 0, 21, 56);
    g.fillStyle(0x5c0508, 1).fillTriangle(6, 56, 11, 12, 13, 56);
    g.fillStyle(0xd6cfb8, 1).fillTriangle(10, 18, 11, 0, 12, 18);
  });
  // a ring of force, for a roar
  make('fx_roar', 40, 40, (g) => {
    g.lineStyle(3, 0xf87171, 0.9).strokeCircle(20, 20, 17);
    g.lineStyle(1, 0xfde68a, 0.8).strokeCircle(20, 20, 13);
  });
}
