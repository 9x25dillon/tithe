import assert from 'node:assert/strict';

// The hands on the glass. Every other suite calls game code directly, which is how a phone with
// no working crossbow, potions or pick got past them. Here only real touch events press anything.
// POGO_SUITE=touch node tests/browser-regression.mjs
const RW = 960;
const RH = 540;
const USE = [RW - 240, RH - 60];
const GUARD = [RW - 285, RH - 140];
const POTION = [RW - 285, RH - 226];
const RIGHT = [150, RH - 60];
const OPEN_SKY = [640, 170];

export async function verifyTouch({ execute, evaluate, waitFor, scene, fingers, pause, screenshot }) {
  const r = scene('Realm');
  const tap = async (p) => { await fingers([p]); await pause(120); await fingers([]); await pause(120); };
  const entered = async (t) => {
    await execute(`window.__prevWorld = ${r}.world;`);
    await execute(t);
    await waitFor(`${r}.ready && ${r}.world !== window.__prevWorld`);
    await execute(`const s = ${r}; s.dialogue.open && s.dialogue.finish(); s.spawnTimer = 1e9;`);
    await pause(300);
  };
  const slot = async (name) => {
    const box = await evaluate(`(() => { const s = ${r}; const b = s.slotBoxes[s.slots.indexOf('${name}')]; return [b.x, b.y]; })()`);
    await tap(box);
    assert.equal(await evaluate(`${r}.slots[${r}.slot]`), name, `tapping the ${name} slot selects it`);
  };
  const count = (item) => evaluate(`${r}.count('${item}')`);

  await entered(`for (const s of window.__game.scene.getScenes(true)) s.scene.stop(); window.__game.scene.start('Realm', { newWorld: true });`);
  assert.equal(await evaluate(`!!${r}.touchZone`), true, 'a phone gets touch controls');

  // the crossbow, from the button and from a tap on the world
  await slot('bolt');
  let bolts = await count('bolt');
  await tap(USE);
  assert.ok(await count('bolt') < bolts, 'the USE button fires a bolt');
  bolts = await count('bolt');
  await pause(350);
  await tap(OPEN_SKY);
  assert.ok(await count('bolt') < bolts, 'a tap on the world fires a bolt');
  await pause(350);
  bolts = await count('bolt');
  await fingers([USE]); await pause(1600); await fingers([]); await pause(120);
  assert.ok(bolts - await count('bolt') >= 2, 'holding USE repeats');

  // two thumbs: holding a direction must not swallow the other hand
  await pause(350);
  bolts = await count('bolt');
  const x0 = await evaluate(`${r}.player.x`);
  await fingers([RIGHT]); await pause(150); await fingers([RIGHT, USE]); await pause(300); await fingers([]); await pause(120);
  assert.ok(await count('bolt') < bolts, 'a thumb on the direction leaves USE working');
  assert.ok(await evaluate(`${r}.player.x`) > x0, 'and she kept walking');

  // the cannon
  await slot('cannon');
  const shot = await count('cannon');
  await tap(USE);
  assert.equal(await count('cannon'), shot - 1, 'the iron hand fires a shot');

  // potions: the button, and a tap on the slot
  await execute(`${r}.hp = 20;`);
  const potions = await count('potion');
  await tap(POTION);
  assert.equal(await count('potion'), potions - 1, 'the potion button drinks');
  assert.ok(await evaluate(`${r}.hp > 20`), 'and it heals');
  await execute(`${r}.hp = 20; ${r}.inventory.potion = 1;`);
  const slotBox = await evaluate(`(() => { const s = ${r}; const b = s.slotBoxes[s.slots.indexOf('potion')]; return [b.x, b.y]; })()`);
  await tap(slotBox);
  assert.equal(await count('potion'), 0, 'tapping the potion slot drinks');

  // the block: a held button, from the side she's facing
  await execute(`const s = ${r}; s.hp = 100; s.invuln = 0; s.hero.guard = 0; s.facing = 1;`);
  await fingers([GUARD]); await pause(150);
  assert.equal(await evaluate(`${r}.guarding`), true, 'the button holds up the slab');
  const blocked = await execute(`const s = ${r}; s.invuln = 0; s.hero.guard = 0; const a = s.hp; s.hurtPlayer(50, s.player.x + 40); const front = a - s.hp; s.invuln = 0; s.hero.guard = 0; const b = s.hp; s.hurtPlayer(50, s.player.x - 40); return [front, b - s.hp];`);
  await fingers([]); await pause(150);
  assert.ok(blocked[0] < 20, `a blow from the front mostly stops: ${blocked[0]}`);
  assert.equal(blocked[1], 50, 'one from behind does not');
  assert.equal(await evaluate(`${r}.guarding`), false, 'and letting go lowers it');

  // the pick: the ground in front of her, into the inventory, and on to the bench
  await execute(`${r}.hp = ${r}.maxHp; ${r}.invuln = 1e6;`);
  await slot('pickaxe');
  const dug = async () => evaluate(`${r}.stats.mined`);
  const before = await dug();
  const dirt = await evaluate(`${r}.count('dirt') + ${r}.count('stone')`);
  await fingers([USE]); await pause(2600); await fingers([]); await pause(150);
  assert.ok(await dug() > before, 'holding USE with the pick digs into the ground');
  assert.ok(await evaluate(`${r}.count('dirt') + ${r}.count('stone')`) > dirt, 'and what it digs goes in the bag');
  const tapDug = await dug();
  const ground = await evaluate(`(() => { const s = ${r}, c = s.cameras.main; const tx = Math.floor(s.player.x / 16) + 3; let ty = Math.floor(s.player.y / 16) - 2; while (s.tileAt(tx, ty) === 0) ty++; return [((tx + 0.5) * 16 - c.worldView.x) * c.zoom, ((ty + 0.5) * 16 - c.worldView.y) * c.zoom]; })()`);
  await fingers([ground]); await pause(2600); await fingers([]); await pause(150);
  assert.ok(await dug() > tapDug, 'so does holding a finger on the ground');

  // inside a level it digs, except where a fight holds the way
  await entered(`${r}.travel('town');`);
  const inLevel = await evaluate(`${r}.stats.mined`);
  await execute(`const s = ${r}; s.director.update = () => {}; s.invuln = 1e6; const tx = 34; s.player.body.reset((tx + 0.5) * 16, s.level.surface[tx] * 16);`);
  await pause(200);
  await slot('pickaxe');
  await fingers([USE]); await pause(3000); await fingers([]); await pause(150);
  assert.ok(await evaluate(`${r}.stats.mined`) > inLevel, 'the pick works inside a level');
  assert.equal(await execute(`const s = ${r}; const tx = Math.floor(s.player.x / 16); const open = s.canDig(tx, s.level.surface[tx]); const deep = s.canDig(tx, s.level.surface[tx] + 9); return [open, deep].join();`), 'true,false');
  // what started all this: the Serpent Baron, a crossbow, an iron hand and a potion
  await entered(`${r}.travel('keep');`);
  await execute(`const s = ${r}; s.director.update = () => {}; s.invuln = 1e6; s.inventory.bolt = 12; s.inventory.cannon = 3; s.inventory.potion = 2; const a = s.level.arena; s.player.body.reset((a.x0 + 6) * 16, a.floorY * 16);`);
  await waitFor(`!!${r}.boss`);
  await execute(`const s = ${r}; s.dialogue.open && s.dialogue.finish(); s.boss.timer = 1e6; s.boss.sprite.body.reset(s.player.x + 150, s.boss.sprite.y); s.facing = 1;`);
  await pause(200);
  if (screenshot) await screenshot('touch-boss');
  const hurtBy = async (name) => {
    await slot(name);
    await execute(`const s = ${r}; s.facing = 1; s.boss.sprite.body.reset(s.player.x + 120, s.boss.sprite.y); window.__bossHp = s.boss.hp;`);
    await tap(USE); await pause(700);
    return evaluate(`window.__bossHp - ${r}.boss.hp`);
  };
  assert.ok(await hurtBy('bolt') > 0, 'the crossbow hurts the Baron');
  assert.ok(await hurtBy('cannon') > 0, 'so does the iron hand');
  await execute(`${r}.hp = 20;`);
  await tap(POTION);
  assert.ok(await evaluate(`${r}.hp > 20`), 'a potion works mid-fight');
  await execute(`const s = ${r}; s.toggleCraft(); `);
  await pause(300);
  if (screenshot) await screenshot('touch-craft');
  await execute(`${r}.toggleCraft();`);
  // the first boss can't be lost: she goes down, the rage wakes, and it's on the screen from then on
  await execute(`const s = ${r}; s.invuln = 0; s.hero.guard = 0; s.story.rage = undefined; s.hp = 1; s.boss.timer = 1e6; s.hurtPlayer(500, s.player.x + 40);`);
  assert.deepEqual(await evaluate(`[${r}.dead, ${r}.story.rage, ${r}.rage.active > 0, ${r}.hp > 1, !!${r}.boss, ${r}.dialogue.played.at(-1)]`), [false, 1, true, true, true, 'rage_wakes']);
  await execute(`${r}.dialogue.finish();`);
  await pause(200);
  if (screenshot) await screenshot('touch-rage');
  const blowFor = await execute(`const s = ${r}; const up = s.swordDamage(); s.rage.active = 0; s.rage.meter = 100; const calm = s.swordDamage(); s.rage.meter = 100; return [up, calm];`);
  assert.ok(blowFor[0] > blowFor[1], 'it hits harder while it lasts');
  await tap([105, 540 - 150]);
  assert.ok(await evaluate(`${r}.rage.active > 0 && ${r}.story.rage === 2`), 'the button lets it go, and every time counts');
  // nothing lands while it's let go. It all lands when it ends, and more than was dealt
  const debt = await execute(`const s = ${r}; s.hp = 80; s.invuln = 0; s.hero.guard = 0; s.hurtPlayer(20, s.player.x + 40); const during = s.hp; const owed = s.rage.debt; s.rage.active = 1; s.updateRage(16); return [during, owed, s.hp];`);
  assert.equal(debt[0], 80, 'a blow in the rage does not land yet');
  assert.ok(debt[1] > 20, `and it costs more than the blow: ${debt[1]}`);
  assert.equal(debt[2], 80 - debt[1], 'until it ends');
  console.log('PASS: on a phone, by touch alone: crossbow, repeat fire, two thumbs, cannon, potions, block, pick and harvest, in the world and in a level.');
}
