import assert from 'node:assert/strict';

// Part I, start to finish, through real scene paths and real physics.
export async function verifyStory({ execute, evaluate, waitFor, scene, screenshot }) {
  const r = scene('Realm');

  // Every level generates and its way out is reachable, on any seed; so is every door on the road.
  const scan = await execute(`
    const { generateLevel } = await import('/src/game/story/levelGen.ts');
    const { canReach } = await import('/src/game/story/reach.ts');
    const { CHAPTERS, ROAD_GATES } = await import('/src/game/story/chapters.ts');
    const { generateWorld, regionSeed } = await import('/src/game/realm/worldGen.ts');
    const { IMPERMANENT } = await import('/src/game/realm/elements.ts');
    const { T } = await import('/src/game/realm/tiles.ts');
    const { SCENES } = await import('/src/game/story/script.ts');
    const bad = [];
    for (const c of CHAPTERS) for (let seed = 1; seed <= 30; seed++) {
      const l = generateLevel(c.id, seed);
      const open = (x, y) => l.tiles[y * l.w + x] === T.BARRICADE || (l.arena && x === l.arena.wall.tx && y < l.arena.wall.y1);
      const target = { tx: l.exit.tx, ty: l.exit.ty + 2 };
      if (!canReach(l, l.entrance, target, open)) bad.push(c.id + '#' + seed);
      // and again with everything that can burn or break already gone: no fire may ever end a run
      if (!canReach(l, l.entrance, target, (x, y) => open(x, y) || IMPERMANENT.includes(l.tiles[y * l.w + x]))) bad.push(c.id + '#' + seed + ' burned');
      for (const e of l.events) if (e.scene && !SCENES[e.scene]) bad.push('scene ' + e.scene);
      for (const o of l.omens) { if (!SCENES['omen_' + o.id]) bad.push('omen ' + o.id); if (!canReach(l, l.entrance, { tx: o.tx, ty: o.ty }, open)) bad.push(c.id + ' stone ' + o.id); }
    }
    for (const c of CHAPTERS) {
      if (c.outro && !SCENES[c.outro]) bad.push('scene ' + c.outro);
      for (const b of c.bosses ?? []) for (const k of [b.intro, b.outro]) if (k && !SCENES[k]) bad.push('scene ' + k);
    }
    for (const region of ['road', 'past', 'west']) for (const seed of [regionSeed(region), 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const world = generateWorld(seed, region);
      const open = (x, y) => { const g = world.gates.find(g => x >= g.tx && x < g.tx + 2); return !!g && y < g.floorY && y >= g.floorY - 5; };
      for (const site of world.sites) if (!canReach(world, world.spawn, { tx: site.tx, ty: site.ty + 2 }, open)) bad.push(region + ' ' + seed + ' to ' + site.chapter);
      if (world.onward && !canReach(world, world.spawn, { tx: world.onward.tx, ty: world.onward.ty + 2 }, open)) bad.push(region + ' ' + seed + ' to the far door');
      if (!canReach(world, world.spawn, { tx: world.crossing.tx, ty: world.crossing.ty + 2 }, open)) bad.push(region + ' ' + seed + ' to the crossing');
    }
    return bad;`);
  assert.deepEqual(scan, [], 'unreachable routes');

  // the bot: holds right, jumps ledges and gaps, lets water carry it under siphons. Nothing hurts it and nothing lives.
  await execute(`const { T } = await import('/src/game/realm/tiles.ts'); const { isSolid } = await import('/src/game/realm/tiles.ts');
    window.__storyT = T;
    window.__bot = (s) => {
      s.dialogue.open && s.dialogue.finish();
      for (const e of [...s.enemies]) s.despawn(e);
      for (const h of [...s.hazards]) s.removeHazard(h);
      s.hp = s.maxHp; s.invuln = 500; s.breath = 100;
      const b = s.player.body, tx = Math.floor(s.player.x / 16), ty = Math.floor((s.player.y - 2) / 16);
      const grounded = b.blocked.down;
      const inWater = s.isWaterAt(s.player.x, s.player.y - 18);
      const solid = (x, y) => isSolid(s.tileAt(x, y));
      const bad = (x) => { for (let y = ty + 1; y <= ty + 3; y++) { if (s.tileAt(x, y) === T.LAVA || s.tileAt(x, y) === T.WATER) return true; if (solid(x, y)) return false; } return true; };
      s.touch.left = false; s.touch.right = true;
      let jump = false;
      // a ledge has air above it, so climb out; a wall that runs up to the roof is a siphon, so sink under it
      const onLadder = s.tileAt(tx, ty) === T.LADDER || s.tileAt(tx, Math.floor((s.player.y - 20) / 16)) === T.LADDER;
      if (onLadder) { s.touch.jump = b.blocked.right; if (s.touch.jump) s.touchJumpPressed = false; return; }
      if (inWater) { let top = ty; while (top > 0 && solid(tx + 1, top)) top--; jump = b.blocked.right && solid(tx + 1, ty) && top > 10; }
      else if (grounded) jump = b.blocked.right || bad(tx + 1) || bad(tx + 2);
      s.touch.jump = jump || !grounded;
      if (jump) s.touchJumpPressed = true;
    };`);
  const run = async (until, seconds, label) => {
    for (let left = seconds; left > 0; left -= 2) {
      const done = await execute(`const g = window.__game; const s = ${r}; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
        try { for (let i = 0; i < 120; i++) { t += 1000 / 60; window.__bot(s); g.headlessStep(t, 1000 / 60); if (${until}) return true; } }
        finally { window.__storyClock = t; g.loop.wake(); } return false;`);
      if (done) return;
    }
    throw new Error(`Bot stuck in ${label}: ${JSON.stringify(await evaluate(`[${r}.pocket, Math.floor(${r}.player.x / 16), Math.floor(${r}.player.y / 16), ${r}.world.w, ${r}.director?.holdsOpen]`))}`);
  };
  // the tower climber: walk to the edge of this platform, jump for the next one, hold that way until landed
  await execute(`window.__climb = (s) => {
    const k = window.__tower, b = s.player.body, tx = s.player.x / 16, feet = Math.round(s.player.y / 16);
    s.dialogue.open && s.dialogue.finish();
    for (const e of [...s.enemies]) s.despawn(e);
    for (const h of [...s.hazards]) s.removeHazard(h);
    s.hp = s.maxHp; s.invuln = 500;
    s.touch.left = s.touch.right = false; s.touch.jump = !b.blocked.down;
    if (!b.blocked.down) { s.touch[k.dir > 0 ? 'right' : 'left'] = k.dir !== 0; return; }
    const n = Math.round((k.floor - feet) / 4);
    let edge, dir;
    if (n === 0) { edge = k.x0 + 11.5; dir = -1; }
    else if (n % 2 === 1) { edge = k.x0 + 9.2; dir = 1; }
    else { edge = k.x0 + k.len - 9.2; dir = -1; }
    if (Math.abs(tx - edge) > 0.4) { s.touch[tx < edge ? 'right' : 'left'] = true; return; }
    k.dir = dir; s.touch[dir > 0 ? 'right' : 'left'] = true; s.touch.jump = true; s.touchJumpPressed = true;
  };`);
  const climb = async (t) => {
    for (let left = 60; left > 0; left -= 2) {
      const done = await execute(`const g = window.__game; const s = ${r}; g.loop.sleep(); let c = window.__storyClock ?? performance.now();
        try { for (let i = 0; i < 120; i++) { c += 1000 / 60; window.__climb(s); g.headlessStep(c, 1000 / 60); if (Math.round(s.player.y / 16) <= window.__tower.top && s.player.body.blocked.down) return true; } }
        finally { window.__storyClock = c; g.loop.wake(); } return false;`);
      if (done) return;
    }
    throw new Error(`Climber stuck in shaft at ${t.x}: ${JSON.stringify(await evaluate(`[Math.floor(${r}.player.x / 16), Math.floor(${r}.player.y / 16)]`))}`);
  };
  const entered = async (target) => {
    await execute(`window.__prevWorld = ${r}.world;`);
    await execute(target);
    await waitFor(`${r}.ready && ${r}.world !== window.__prevWorld`);
    await execute(`const s = ${r}; s.spawnTimer = 1e9;`);
  };

  // A new game: opening scene, the first door open, later doors and the road shut.
  await entered(`if (window.__game.scene.isActive('Realm')) ${r}.scene.restart({ newWorld: true });
    else { for (const s of window.__game.scene.getScenes(true)) s.scene.stop(); window.__game.scene.start('Realm', { newWorld: true }); }`);
  assert.equal(await evaluate(`${r}.dialogue.played[0]`), 'intro');
  if (screenshot) await screenshot('story-intro-card');
  await execute(`${r}.dialogue.finish();`);
  assert.deepEqual(await execute(`const s = ${r}; const { T } = await import('/src/game/realm/tiles.ts');
    const g = s.world.gates[0];
    const door = (id) => { const site = s.world.sites.find(q => q.chapter === id); s.player.body.reset((site.tx + 0.5) * 16, (site.ty + 3) * 16); return s.doorHere(); };
    const inn = door('inn'), town = door('town');
    const barred = s.doorPrompt(town).startsWith('barred');
    s.useDoor(town); // does nothing
    return [inn.chapter, town.chapter, barred, s.ready, s.tileAt(g.tx, g.floorY - 1) === T.BARRICADE, s.objective().includes('Roadside Inn')];`),
    ['inn', 'town', true, true, true, true]);
  if (screenshot) { await execute(`const s = ${r}; const site = s.world.sites[0]; s.player.body.reset((site.tx - 3) * 16, (site.ty + 3) * 16);`); await run('false', 0.1, 'x').catch(() => {}); await new Promise(res => setTimeout(res, 500)); await screenshot('story-road'); }

  const { CHAPTERS } = { CHAPTERS: await evaluate(`import('/src/game/story/chapters.ts').then(m => m.CHAPTERS.map(c => {
    let x = 10; const towers = []; for (const seg of c.segments) { if (seg.kind === 'tower') towers.push({ x, len: seg.len, rise: seg.rise }); x += seg.len; }
    return { id: c.id, bosses: (c.bosses ?? []).map(b => b.id), outro: c.outro, towers, endsPart: !!c.endsPart };
  }))`) };
  for (const c of CHAPTERS) {
    await entered(`${r}.travel('${c.id}');`);
    assert.equal(await evaluate(`${r}.pocket`), c.id);
    await execute(`const s = ${r}; s.player.body.reset((s.level.entrance.tx + 2) * 16, (s.level.entrance.ty + 1) * 16);`);
    // climb every shaft by real jumps, platform to platform
    for (const t of c.towers) {
      await run(`${r}.player.x > ${t.x + 3} * 16`, 30, `${c.id} hall`);
      await execute(`const s = ${r}; window.__tower = { x0: ${t.x}, len: ${t.len}, floor: s.level.surface[${t.x}], top: s.level.surface[${t.x}] - ${t.rise}, dir: 0 };`);
      await climb(t);
    }
    // a cellar only opens once it has burned
    if (c.id === 'burning' || c.id === 'survey') await run(`(${r}.env.props.filter(p => p.kind === 'cask').forEach(p => ${r}.env.blast(p)), ${r}.level.events.every(e => !e.goal || ${r}.director.fired.has(e)) && !${r}.director.goal)`, 60, 'the cellar');
    await run(`${r}.level.arena ? ${r}.player.x > (${r}.level.arena.x0 + 4) * 16 : ${r}.doorHere()?.kind === 'exit'`, 90, c.id);
    if (screenshot) { await execute(`const s = ${r}; s.touch.right = false; s.cameras.main.centerOn(s.player.x, s.player.y);`); await new Promise(res => setTimeout(res, 500)); await screenshot(`story-${c.id}`); }
    if (c.bosses.length) {
      // Stand beside the boss and swing, for real, through its armour and open phases. Time how long it takes.
      const fight = await execute(`const g = window.__game; const s = ${r}; g.loop.sleep(); let t = window.__storyClock ?? performance.now(); let frames = 0;
        try {
          while (!s.bossDefeated && frames < 60 * 180) {
            t += 1000 / 60; frames++; s.dialogue.open && s.dialogue.finish();
            s.hp = s.maxHp; s.invuln = 500; s.touch.right = false;
            for (const e of [...s.enemies]) s.despawn(e);
            if (!s.boss) { g.headlessStep(t, 1000 / 60); continue; }
            s.facing = s.boss.sprite.x > s.player.x ? 1 : -1;
            s.touch.left = false;
            if (Math.abs(s.boss.sprite.x - s.player.x) > 70) s.touch[s.facing > 0 ? 'right' : 'left'] = true;
            if (s.swingTimer <= 0 && !s.dialogue.open) s.touchAttackPressed = true;
            g.headlessStep(t, 1000 / 60);
          }
        } finally { window.__storyClock = t; g.loop.wake(); }
        return [!s.boss, s.bossDefeated, frames / 60, s.tileAt(s.level.arena.wall.tx, s.level.arena.floorY - 1)];`);
      assert.deepEqual([fight[0], fight[1], fight[3]], [true, true, 0], `${c.id} boss fight`);
      console.log(`  ${c.bosses.join(' + ')}: ${fight[2].toFixed(0)}s of standing and swinging with the starting blade, taking no damage`);
      await execute(`${r}.touch.left = false;`);
      await run(`${r}.doorHere()?.kind === 'exit'`, 60, `${c.id} after the boss`);
    }
    // every event in the level fired on the way through
    assert.deepEqual(await execute(`const s = ${r}; return s.level.events.filter(e => !s.director.fired.has(e)).map(e => e.tx);`), [], `${c.id} events`);
    await execute(`window.__prevWorld = ${r}.world; ${r}.useDoor({ kind: 'exit' });`);
    if (c.outro) { assert.equal(await evaluate(`${r}.dialogue.played.at(-1)`), c.outro); await execute(`${r}.dialogue.finish();`); }
    if (c.endsPart) {
      const clearedBy = { countingroom: 10, forge: 31, chancery: 45, one: 63 }[c.id];
      assert.deepEqual(await evaluate(`[!!${r}.ending, ${r}.story.cleared.length]`), [true, clearedBy]);
      await new Promise(resolve => setTimeout(resolve, 600));
      if (screenshot) await screenshot(`story-end-of-${c.id}`);
      await execute(`const s = ${r}; s.endingReady = true; s.leaveEnding();`);
    }
    await waitFor(`${r}.ready && ${r}.world !== window.__prevWorld`);
    assert.deepEqual(await evaluate(`[${r}.pocket ?? null, ${r}.story.cleared.includes('${c.id}')]`), [null, true]);
    if (c.id === 'countingroom') {
      // the end of Part I moves her into the past, with the road parked, as a different woman
      assert.deepEqual(await evaluate(`[${r}.region, ${r}.era.sprite, !!${r}.pell, !!${r}.parked.road, ${r}.objective().includes('The Tollhouse')]`), ['past', 'child', false, true, true]);
    }
  }

  // The whole story is over: the end leaves her back on the road, with the west parked behind the far door.
  assert.deepEqual(await evaluate(`[${r}.region, !!${r}.parked.west, ${r}.onwardOpen(), ${r}.objective()]`), ['road', true, true, 'The account is closed.']);

  // The end of Part II brings her back: Pell, the opened road, and the marks the story left on it.
  assert.deepEqual(await execute(`const s = ${r}; const { T } = await import('/src/game/realm/tiles.ts'); const { chapterById } = await import('/src/game/story/chapters.ts');
    const keep = s.world.sites.find(q => q.chapter === 'keep'); const c = chapterById('keep');
    const ruined = s.tileAt(c.siteX + 3, keep.ty + 3 - 7) === T.AIR && s.tileAt(keep.tx, keep.ty) === T.PORTAL;
    return [s.region, s.era.sprite, !!s.pell, s.world.gates.every(g => s.tileAt(g.tx, g.floorY - 1) === T.AIR && s.tileAt(g.tx, g.floorY - 6) === T.BARRICADE), s.objective() === 'The account is closed.', s.hero.level > 1, s.stats.bosses >= 3, ruined, s.mood.weather];`),
    ['road', 'hero', false, true, true, true, true, true, 'none']);

  // A save from before Part II comes through whole: progress, terrain edits and a home.
  assert.deepEqual(await execute(`const { dbGet, dbPut } = await import('/src/game/db/LocalDB.ts'); const { loadRealm } = await import('/src/game/realm/realmSave.ts');
    const now = await dbGet('realm', 'world');
    await dbPut('realm', { id: 'world', version: 2, seed: 1997, edits: [[5000, 4]], player: { x: 400, y: 900, hp: 77 }, spawn: { x: 400, y: 900 }, inventory: { wood: 9 }, sword: 1, pickaxe: 1, clock: 5,
      story: { cleared: ['inn', 'town'], introSeen: true }, homestead: { furniture: [], homeId: undefined }, hero: { xp: 120, unbanked: 3, revivesUsed: 0 }, savedAt: 'then' });
    const old = await loadRealm();
    await dbPut('realm', now);
    return [old.version, old.region, old.seed, old.edits[0][0], old.player.hp, old.story.cleared.length, old.story.omens.length, old.hero.xp, old.inventory.wood];`),
    [7, 'road', 1997, 7 * 1680 + 520, 77, 2, 0, 120, 9]);
  // A 1.0 save names levels by their old ids: they load under the new ones, omens with them, and the rest is untouched.
  assert.deepEqual(await execute(`const { migrateV6 } = await import('/src/game/realm/realmSave.ts');
    const s = migrateV6({ version: 6, region: 'road', seed: 1, edits: [], story: { cleared: ['inn', 'noon', 'keptcity'], visited: ['seal'], omens: ['omen_noon', 'omen_inn', 'omen_x'], introSeen: true, spells: ['fire'] } });
    return [s.version, s.story.cleared, s.story.visited, s.story.omens, s.story.spells];`),
    [7, ['inn', 'calling', 'escrow'], ['countingroom'], ['omen_calling', 'omen_inn', 'omen_x'], ['fire']]);

  // The past got wider in Batch B: its saved edits have to land on the same tiles.
  assert.deepEqual(await execute(`const { migrateV3 } = await import('/src/game/realm/realmSave.ts');
    const standing = migrateV3({ version: 3, region: 'past', edits: [[2 * 640 + 5, 4]], explored: 'x', parked: { road: { edits: [[99, 1]] } } });
    const away = migrateV3({ version: 3, region: 'road', edits: [[99, 1]], explored: 'x', parked: { past: { edits: [[2 * 640 + 5, 4]], explored: 'y' } } });
    return [standing.edits[0][0], standing.explored ?? null, standing.parked.road.edits[0][0], away.edits[0][0], away.explored, away.parked.past.edits[0][0], away.parked.past.explored ?? null, standing.version];`),
    [2 * 1880 + 5, null, 99, 99, null, 2 * 1880 + 5, null, 7]);
  assert.deepEqual(await execute(`const { migrateV4 } = await import('/src/game/realm/realmSave.ts');
    const standing = migrateV4({ version: 4, region: 'past', edits: [[3 * 1320 + 1234, 4]], explored: 'x', parked: { road: { edits: [[99, 1]] } } });
    const away = migrateV4({ version: 4, region: 'road', edits: [[99, 1]], explored: 'x', parked: { past: { edits: [[3 * 1320 + 1234, 4]], explored: 'y' } } });
    return [standing.edits[0][0], standing.explored ?? null, standing.parked.road.edits[0][0], away.edits[0][0], away.explored, away.parked.past.edits[0][0], away.parked.past.explored ?? null, standing.version];`),
    [3 * 1880 + 1234, null, 99, 99, null, 3 * 1880 + 1234, null, 7]);
  // The road got wider for Part III, and only the road's edits move.
  assert.deepEqual(await execute(`const { migrateV5 } = await import('/src/game/realm/realmSave.ts');
    const standing = migrateV5({ version: 5, region: 'road', edits: [[4 * 640 + 7, 4]], explored: 'x', parked: { past: { edits: [[4 * 1880 + 7, 1]], explored: 'y' } } });
    const away = migrateV5({ version: 5, region: 'past', edits: [[4 * 1880 + 7, 1]], explored: 'y', parked: { road: { edits: [[4 * 640 + 7, 4]], explored: 'x' } } });
    return [standing.edits[0][0], standing.explored ?? null, standing.parked.past.edits[0][0], standing.parked.past.explored, away.edits[0][0], away.explored, away.parked.road.edits[0][0], away.parked.road.explored ?? null, standing.version];`),
    [4 * 1680 + 7, null, 4 * 1880 + 7, 'y', 4 * 1880 + 7, 'y', 4 * 1680 + 7, null, 7]);

  // The world answers: blows break things, casks roll and burst, fire spreads, burns out and hurts, rain and water stop it.
  await entered(`${r}.travel('inn');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, env = s.env; const T = window.__storyT; const { REALM_ENEMIES: E } = await import('/src/game/realm/realmEnemies.ts');
    g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; each(); g.headlessStep(t, 1000 / 60); } };
    const calm = () => { s.dialogue.open && s.dialogue.finish(); s.hp = s.maxHp; s.invuln = 500; };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; env.setWeather('none'); // the inn's rain is doing its job: fire won't spread in it
      for (const e of [...s.enemies]) s.despawn(e);
      const l = s.level; const px = 20, py = l.surface[20];
      s.player.body.reset(px * 16, py * 16); go(5, calm);
      for (let x = px - 3; x < px + 26; x++) { for (let y = py - 8; y < py; y++) s.setTile(x, y, T.AIR); s.setTile(x, py, T.COBBLE); s.setTile(x, py + 1, T.COBBLE); }
      s.player.body.reset(px * 16, py * 16); s.facing = 1; go(5, calm);
      // a blow breaks a crate; only a heavy one breaks a palisade
      s.setTile(px + 2, py - 1, T.CRATE); s.setTile(px + 2, py - 2, T.PALISADE);
      env.strike(s.player.x + 22, s.player.y - 22, 54, 1, false);
      const crate = s.tileAt(px + 2, py - 1); const light = s.tileAt(px + 2, py - 2);
      env.strike(s.player.x + 22, s.player.y - 22, 54, 1, true); const heavy = s.tileAt(px + 2, py - 2);
      // a struck cask rolls, flattening whoever's in the way, then bursts at the wall into oil
      s.setTile(px + 16, py - 1, T.WARD); s.setTile(px + 16, py - 2, T.WARD);
      env.addProp({ kind: 'cask', tx: px + 3, ty: py - 1 }); const cask = env.props.at(-1); go(5, calm);
      const man = s.spawnEnemy(E.thug, (px + 9) * 16, py * 16); man.aware = true; man.timer = 1e6; const hp0 = man.hp;
      env.strike(s.player.x + 22, s.player.y - 22, 60, 1, false); const rolling = cask.rolling;
      go(120, () => { calm(); man.timer = 1e6; });
      const rolled = s.enemies.includes(man) ? man.hp < hp0 : true; const gone = !env.props.includes(cask);
      let oil = 0; for (let x = px + 8; x < px + 17; x++) if (s.tileAt(x, py - 1) === T.OIL) oil++;
      // oil catches, spreads and burns away
      let oilAt = px + 8; while (s.tileAt(oilAt, py - 1) !== T.OIL) oilAt++; env.ignite(oilAt, py - 1); let spread = false; go(75, () => { calm(); if (env.fires.size > 1) spread = true; });
      go(330, calm); const out = env.fires.size === 0; let oilAfter = 0; for (let x = px + 8; x < px + 17; x++) if (s.tileAt(x, py - 1) === T.OIL) oilAfter++;
      for (const e of [...s.enemies]) s.despawn(e);
      // standing in fire hurts, a burning man runs and dies, and water puts it out
      for (let x = px; x < px + 3; x++) s.setTile(x, py - 1, T.BRUSH);
      s.player.body.reset((px + 1) * 16, py * 16); s.hp = s.maxHp; s.invuln = 0; env.ignite(px + 1, py - 1); go(14); const burned = s.hp < s.maxHp;
      s.hp = s.maxHp; go(60, calm);
      s.setTile(px + 6, py - 1, T.WOOD); env.ignite(px + 6, py - 1); env.apply('water', px + 6, py - 1); const doused = !env.fires.has(py - 1 * 0 + (py - 1) * s.world.w + px + 6 - py);
      s.setTile(px + 6, py - 1, T.AIR);
      const torch = s.spawnEnemy(E.soldier, (px + 12) * 16, py * 16); torch.burn = 9000; torch.hp = 20; go(120, calm);
      const panicDeath = !s.enemies.includes(torch);
      // a flame carried on a thrown blade lights a cask from across the room
      s.player.body.reset(px * 16, py * 16); go(5, calm);
      s.setTile(px + 4, py - 3, T.BRAZIER);
      env.addProp({ kind: 'cask', tx: px + 8, ty: py - 1 }); const far = env.props.at(-1); go(5, calm);
      s.inventory.bolt = 5; s.facing = 1; s.aim = { tx: px + 8, ty: py - 3 }; s.player.setPosition(px * 16, py * 16);
      s.fireBolt(); const bolt = s.projectiles.at(-1); bolt.sprite.setPosition((px + 4.5) * 16, (py - 2.5) * 16); bolt.sprite.body.reset((px + 4.5) * 16, (py - 2.5) * 16); bolt.sprite.body.setVelocity(600, 200);
      const blasts = env.tally.blasts; go(30, calm); const flaming = env.tally.blasts > blasts;
      go(240, calm); s.setTile(px + 4, py - 3, T.AIR);
      // cutting a rope drops the load on whoever stands beneath
      s.setTile(px + 16, py - 1, T.AIR); s.setTile(px + 16, py - 2, T.AIR);
      for (let y = py - 8; y < py - 4; y++) s.setTile(px + 15, y, T.ROPE);
      env.addProp({ kind: 'load', tx: px + 14, ty: py - 4, w: 3, rope: { tx: px + 15, y0: py - 8, y1: py - 4 } }); const load = env.props.at(-1);
      const under = s.spawnEnemy(E.thug, (px + 15.5) * 16, py * 16); under.timer = 1e6; under.hp = 40;
      env.boltAt((px + 15.5) * 16, (py - 6) * 16, false); go(90, () => { calm(); under.timer = 1e6; });
      const crushed = !s.enemies.includes(under) && !env.props.includes(load);
      // unseen, a blow lands double; a blow seen coming doesn't
      const a = s.spawnEnemy(E.guard, s.player.x + 400, s.player.y); a.aware = false; a.hp = 500; s.hurtEnemy(a, 10, 1); const sneak = 500 - a.hp; const b = 500 - (s.hurtEnemy(a, 10, 1), a.hp) - sneak;
      s.despawn(a);
      // a ladder is climbed, mud drags, rotten boards give way
      for (let y = py - 6; y < py; y++) s.setTile(px + 3, y, T.LADDER);
      s.player.body.reset((px + 3.5) * 16, py * 16); go(4, calm); const y0 = s.player.y; s.touch.jump = true; go(25, calm); s.touch.jump = false; const climbed = s.player.y < y0 - 40; const clung = s.climbing;
      go(20, calm); const held = Math.abs(s.player.body.velocity.y) < 1;
      for (let y = py - 6; y < py; y++) s.setTile(px + 3, y, T.AIR);
      go(40, calm);
      s.setTile(px + 10, py, T.ROTTEN); s.player.body.reset((px + 10.5) * 16, py * 16); go(60, calm); const rotted = s.tileAt(px + 10, py) === T.AIR;
      s.setTile(px + 10, py, T.COBBLE);
      for (let x = px + 4; x < px + 24; x++) s.setTile(x, py, T.MUD);
      s.player.body.reset((px + 4) * 16, py * 16); s.touch.right = true; go(50, calm); const mudSpeed = s.player.body.velocity.x; s.touch.right = false;
      // the story turns the sky and the air
      const sky0 = s.skyTarget(); s.director.host.mood({ sky: 0x4a0d18, dark: 0.2, weather: 'snow' }); const moved = [s.skyTarget() !== sky0, s.darknessAlpha(), s.env.weather]; s.director.host.mood({ weather: 'rain' });
      s.setTile(px + 18, py - 1, T.BRUSH); env.ignite(px + 18, py - 1); const before = env.fires.get((py - 1) * s.world.w + px + 18).ms; env.tickFires((x, y) => true); const rained = env.fires.get((py - 1) * s.world.w + px + 18).ms < before - 130 * 2;
      return [crate, light, heavy, rolling, rolled, gone, oil > 0, spread, out, oilAfter, burned, panicDeath, flaming, crushed, sneak, b, climbed, clung, held, rotted, mudSpeed < 130 && mudSpeed > 60, ...moved, rained];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [0, 43, 0, true, true, true, true, true, true, 0, true, true, true, true, 20, 10, true, true, true, true, true, true, 0.2, 'snow', true]);

  // Batch B's machinery. An escort keeps up, and losing him is losing; the pass counts its dead and keeps them by the 25.
  await entered(`${r}.travel('gorge');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; const { REALM_ENEMIES: E } = await import('/src/game/realm/realmEnemies.ts'); g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(2);
      const a = s.allies.add('npc_emeric', s.player.x - 40, s.player.y - 2, 'follow', 150); go(30);
      s.player.body.reset(s.player.x + 600, s.level.surface[Math.floor((s.player.x + 600) / 16)] * 16); go(30); const kept = Math.abs(a.sprite.x - s.player.x) < 200;
      const near = s.allies.nearest(a.sprite.x + 5, a.sprite.y, 50) === a;
      s.player.body.reset(a.sprite.x + 30, a.sprite.y); go(10);
      const man = s.spawnEnemy(E.thug, a.sprite.x - 34, a.sprite.y); const hp0 = a.hp; man.timer = 0; go(90, () => { s.hp = s.maxHp; s.invuln = 500; });
      const hit = a.hp < hp0; s.despawn(man);
      s.hero.guard = 0; s.hero.revivesLeft = 0; s.invuln = 0; s.allies.hurt(a, 9999, s.player.x); go(45);
      const lost = [s.allies.list.length, s.dead];
      go(180); return [kept, near, hit, ...lost, s.dead, s.allies.list.length];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [true, true, true, 0, true, false, 0]);
  await entered(`${r}.travel('hundred');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, l = s.level, d = s.director; const T = window.__storyT; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.hp = s.maxHp; s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.spawnTimer = 1e9;
      const e = l.events.find(x => x.horde); s.player.body.reset((e.tx + 1) * 16, l.surface[e.tx + 1] * 16); go(4);
      const [left, right] = e.hordeBars; const barred = s.tileAt(left, l.surface[left] - 1) === T.BARRICADE && s.tileAt(right, l.surface[right] - 1) === T.BARRICADE;
      go(120); const fighting = s.enemies.length > 0 && s.enemies.length <= e.horde.cap;
      const h = d.horde; h.slain = 63; d.onRespawn(); const kept = h.slain;
      h.slain = 99; go(30, () => { for (const q of [...s.enemies]) s.despawn(q); }); const open = !d.horde && s.tileAt(left, l.surface[left] - 1) === T.AIR;
      return [barred, fighting, kept, open];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [true, true, 50, true]);
  // Seen in the duke's garden, and still alive three seconds later: the bell.
  await entered(`${r}.travel('garden');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, d = s.director; const { REALM_ENEMIES: E } = await import('/src/game/realm/realmEnemies.ts'); g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.hp = s.maxHp; s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.spawnTimer = 1e9; go(10); s.player.body.reset(13 * 16, s.level.surface[13] * 16); go(5);
      const quiet = d.bell && !d.bell.rung; const man = s.spawnEnemy(E.soldier, s.player.x + 60, s.player.y); man.aware = true; man.timer = 1e6;
      go(100); const early = d.bell.rung; go(120); return [quiet, early, d.bell.rung, s.enemies.length > 1];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [true, false, true, true]);
  await entered(`${r}.travel('home');`);

  // The fights the story has already decided: going down to Thane isn't a death, and costs nothing.
  await entered(`${r}.travel('reevesmen');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      const a = s.level.arena; s.director.update = () => {}; s.bossStage = 1;
      s.player.body.reset((a.x0 + 6) * 16, a.floorY * 16); go(3, () => s.dialogue.open && s.dialogue.finish());
      go(5, () => s.dialogue.open && s.dialogue.finish());
      const name = s.boss?.def.id; s.hero.gainXp(100); const unbanked = s.hero.unbanked; const deaths = s.stats.deaths; s.hero.guard = 0; s.hero.revivesLeft = 0; s.invuln = 0;
      s.hurtPlayer(9999, s.player.x + 10);
      const after = [name, s.dead, s.stats.deaths === deaths, s.hp === s.maxHp, s.hero.unbanked === 0, !s.boss, s.bossDefeated, s.dialogue.played.at(-1)];
      s.dialogue.finish();
      return after;
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    ['thane', false, true, true, true, true, true, 'reevesmen_thane_down']);
  await entered(`${r}.travel('home');`);

  // Thane can't fight, and what they do to him slows him down. Ysra's lines keep her own face while you're someone else.
  await entered(`${r}.travel('waterstairs');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); each(); g.headlessStep(t, 1000 / 60); } };
    const run = () => { s.touch.right = true; go(50); const v = s.player.body.velocity.x; s.touch.right = false; go(20); return Math.round(v); };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(5);
      const bolts = s.count('bolt'); s.touchAttackPressed = true; go(2); const swung = s.swingTimer > 0; s.touchDodgePressed = true; go(2); const dodged = s.dash.ms > 0; s.slot = 0; s.fireBolt();
      const shot = s.count('bolt') !== bolts;
      const free = run();
      const face = s.dialogue.ysraFace();
      s.director.host.becomes('irons'); const irons = run();
      s.touchJumpPressed = true; s.touch.jump = true; go(6); const jumped = s.player.body.velocity.y < -1; s.touch.jump = false; go(20);
      s.director.host.becomes('wreck'); const wreck = run();
      return [swung, dodged, shot, free > 150, irons < free * 0.75, wreck < irons * 0.6, wreck > 25, jumped, face, s.art.texture.key.startsWith('wreck_')];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [false, false, false, true, true, true, true, false, 'young_ysra', true]);
  await entered(`${r}.travel('home');`);

  // The First Bailiff calls its drowned dogs at half and at a quarter; the Forge really does hand her the Long Tally.
  await entered(`${r}.travel('varrick');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.hp = s.maxHp; s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; const a = s.level.arena; s.player.body.reset((a.x0 + 6) * 16, a.floorY * 16); go(4);
      const b = s.boss; const id = b.def.id; const dogs = () => s.enemies.filter(e => e.def.id === 'hound').length;
      go(5); const none = dogs(); b.hp = b.def.hp * 0.49; go(3); const half = dogs(); b.hp = b.def.hp * 0.24; go(3); const quarter = dogs(); go(3);
      return [id, none, half, quarter];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    ['varrick', 0, 2, 4]);
  await entered(`${r}.travel('forge');`);
  assert.deepEqual(await execute(`const s = ${r};
    const before = [s.era.sprite, s.swordDamage()]; s.director.update = () => {}; s.director.host.becomes('black');
    return [before[0], s.era.sprite, s.swordDamage() > before[1]];`), ['stump', 'hero', true]);
  await entered(`${r}.travel('home');`);

  // Touch needs several fingers at once: holding a direction must not swallow the jump button.
  assert.ok(await evaluate(`window.__game.input.pointersTotal >= 3`), 'multi-touch');

  // Sold by Night's fire front: it catches you if you stop, and dying puts it back behind you.
  await entered(`${r}.travel('sold');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, env = s.env; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.dialogue.open && s.dialogue.finish();
      env.startFront(Math.floor(s.player.x / 16) - 10); s.hp = s.maxHp; s.invuln = 0; s.hero.guard = 0;
      const x0 = env.frontX; go(240); const caught = s.hp < s.maxHp; const moved = env.frontX > x0;
      env.resetFront(40); const back = env.frontX === 24 * 16;
      env.endFront(); return [caught, moved, back, env.frontX === undefined];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [true, true, true, true]);
  await entered(`${r}.travel('home');`);

  // Dying in a level: back to the checkpoint, the hold opens, its wave comes again, and the scene doesn't replay.
  await entered(`${r}.travel('inn');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, l = s.level;
    const hold = l.events.find(e => e.holdX); s.director.update(0);
    s.player.body.reset((hold.tx - 1) * 16, l.surface[hold.tx - 1] * 16); s.player.y = l.surface[hold.tx - 1] * 16;
    const played = s.dialogue.played.length;
    for (const e of l.events) if (e.tx <= hold.tx && e.scene) s.director.fired.add(e);
    s.player.body.reset((hold.tx + 1) * 16, (l.surface[hold.tx + 1]) * 16); s.player.y = l.surface[hold.tx + 1] * 16; s.player.x = (hold.tx + 1) * 16; s.director.update(0);
    const bars = () => { let n = 0; for (let y = 0; y < l.h; y++) if (s.tileAt(hold.holdX, y) === window.__storyT.BARRICADE) n++; return n; }; const barred = bars(); const n = s.enemies.length;
    s.director.onRespawn(); for (const e of [...s.enemies]) s.despawn(e);
    const open = bars();
    s.director.update(0);
    return [barred > 3, n > 0, open, s.enemies.length > 0, s.dialogue.played.length - played, s.director.holdsOpen];`),
    [true, true, 0, true, 0, 1]);

  // No building inside a level, and the pick only digs near the floor, and never under a fight.
  assert.deepEqual(await execute(`const s = ${r}; const T = window.__storyT; const tx = Math.floor(s.player.x / 16), ty = Math.floor(s.player.y / 16);
    s.inventory.stone = 5; const placed = s.placeTile(tx + 2, ty - 1, 'stone');
    const x = tx + 3, y = s.level.surface[x] + 1; s.setTile(x, y, T.STONE); s.slot = 1; s.aim = { tx: x, ty: y };
    const horde = s.director.horde; s.director.horde = { slain: 0 }; for (let i = 0; i < 40; i++) s.useTool(true, false, 50); const heldShut = s.tileAt(x, y) === T.STONE; s.director.horde = horde;
    s.aim = { tx: x, ty: s.level.surface[x] + 9 }; s.setTile(x, s.level.surface[x] + 9, T.STONE); for (let i = 0; i < 40; i++) s.useTool(true, false, 50); const tooDeep = s.tileAt(x, s.level.surface[x] + 9) === T.STONE;
    const holds = s.director.holds; s.director.holds = []; s.aim = { tx: x, ty: y }; for (let i = 0; i < 40; i++) s.useTool(true, false, 50); const dug = s.tileAt(x, y) === T.AIR; s.director.holds = holds;
    return [placed, heldShut, tooDeep, dug];`), [false, true, true, true]);

  // The new moves: a dodge passes through harm, a held attack lands the heavy blow, bolts cost a bolt.
  await entered(`${r}.travel('home');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; const { REALM_ENEMIES } = await import('/src/game/realm/realmEnemies.ts');
    g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.touchDodgePressed = true; go(2);
      const dodge = [s.dash.ms > 0, s.invuln > 0, Math.abs(s.player.body.velocity.x) > 300];
      go(60);
      const bolts = s.count('bolt'); s.slot = 0; s.aim = null; s.fireBolt(); const shot = [s.count('bolt') === bolts - 1, s.projectiles.length];
      s.touchAttackPressed = true; s.touch.attack = true; go(45); const charged = s.charge >= 650;
      const dummy = s.spawnEnemy(REALM_ENEMIES.guard, s.player.x + 40, s.player.y); dummy.hp = 500;
      s.touch.attack = false; go(1);
      return [...dodge, ...shot, charged, dummy.hp < 500, s.charge];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [true, true, true, true, 1, true, true, null]);

  // The flow: a one-tile step is walked up without pressing jump; three swings chain and wrap; an early press
  // is buffered; a dodge cancels recovery; dodging through a blow is a counter; men only hurt when they strike.
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; const { REALM_ENEMIES } = await import('/src/game/realm/realmEnemies.ts'); const { SWINGS, COUNTER_DAMAGE } = await import('/src/game/realm/combat.ts'); const T = window.__storyT;
    g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      for (const e of [...s.enemies]) s.despawn(e);
      s.spawnTimer = 1e9; s.touch = { left: false, right: false, jump: false, attack: false }; s.clock = 0.2 * 360000;
      // a flat test floor with one step in it
      const px = Math.floor(s.player.x / 16), py = Math.floor((s.player.y - 1) / 16);
      for (let x = px - 4; x < px + 30; x++) for (let y = py - 8; y <= py + 1; y++) s.setTile(x, y, y === py + 1 ? T.STONE : T.AIR);
      go(30);
      s.setTile(px + 6, py, T.STONE); for (let x = px + 7; x < px + 30; x++) s.setTile(x, py, T.STONE);
      s.touch.right = true; let jumps = 0; go(70);
      const stepped = [Math.floor(s.player.x / 16) > px + 7, Math.floor((s.player.y - 1) / 16) === py - 1, s.player.body.velocity.x > 120];
      s.touch.right = false; go(30);
      // the chain
      s.chain = 0; s.chainTimer = 0; s.swingTimer = 0;
      const stages = [];
      for (let n = 0; n < 4; n++) { stages.push(s.chain); s.touchAttackPressed = true; go(1); while (s.swingTimer > 0) go(1); }
      const chained = stages;
      go(60); const dropped = s.chain;
      // pressed mid-swing, it lands when the swing ends
      s.touchAttackPressed = true; go(10); const lock = s.swingTimer; s.touchAttackPressed = true; go(2); const held = s.attackBuffer > 0 || s.swingTimer > lock; go(20);
      const buffered = [held, s.chain === 2];
      go(60);
      // a dodge cancels recovery and keeps the chain
      s.touchAttackPressed = true; go(2); const before = s.chain; s.dash.cooldown = 0; s.touchDodgePressed = true; go(1);
      const cancelled = [s.swingTimer === 0, s.chain === before, s.dash.ms > 0];
      // dodging through a blow
      s.hp = s.maxHp; s.hurtPlayer(50, s.player.x + 10);
      const countered = [s.hp === s.maxHp, s.counterReady, s.warp.scale > 1];
      go(40);
      const restored = [s.warp.scale, s.physics.world.timeScale];
      s.counterReady = false;
      // a man at arm's length: harmless, then a warning, then the strike
      go(60); s.invuln = 0; s.hp = s.maxHp; s.hero.guard = 0;
      // back on known ground: the chain's steps forward have carried her along the road
      for (let x = px - 4; x < px + 30; x++) for (let y = py - 8; y <= py; y++) s.setTile(x, y, T.AIR);
      s.player.body.reset((px + 8) * 16, (py + 1) * 16); go(5);
      const man = s.spawnEnemy(REALM_ENEMIES.soldier, s.player.x + 24, s.player.y); man.timer = 0;
      go(2); const warned = man.attack === 'windup'; const hpWarned = s.hp;
      let struck = false; go(60, () => { s.touch.left = false; if (man.attack === 'strike') struck = true; });
      const fight = [warned, hpWarned === s.maxHp, struck, s.hp < s.maxHp];
      s.despawn(man);
      // she never gets a squash on the physics body
      return [...stepped, ...chained, dropped, ...buffered, ...cancelled, ...countered, ...restored, ...fight, s.player.scaleX, s.player.scaleY];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [true, true, true, 0, 1, 2, 0, 0, true, true, true, true, true, true, true, true, 1, 1, true, true, true, true, 1, 1]);

  // Part III's magic. She has no fire until she's taught; it lights what burns, costs Breath, and stones deepen it.
  await entered(`${r}.travel('survey');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, T = window.__storyT, env = s.env; const { REALM_ENEMIES: E } = await import('/src/game/realm/realmEnemies.ts'); g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.hp = s.maxHp; s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(3);
      const px = 20, py = s.level.surface[20];
      for (let x = px - 2; x < px + 26; x++) { for (let y = py - 8; y < py; y++) s.setTile(x, y, T.AIR); s.setTile(x, py, T.COBBLE); }
      s.player.body.reset(px * 16, py * 16); s.facing = 1; go(5);
      s.story.spells = []; s.story.spell = undefined; s.story.omens = []; s.spellPool = 30; s.setTile(px + 3, py - 1, T.BRUSH);
      s.castSpell(); const untaught = env.fires.size === 0 && s.spellPool === 30;
      s.director.host.learn('fire'); const known = s.story.spells[0];
      s.castSpell(); const lit = env.fires.size > 0; const spent = s.spellPool < 30 && s.spellPool >= 17; const cost = 30 - s.spellPool;
      go(90);
      const burned = s.tileAt(px + 3, py - 1) === T.AIR; const faded = env.fires.size === 0;
      env.addProp({ kind: 'cask', tx: px + 4, ty: py - 1 }); go(5); const blasts = env.tally.blasts; s.spellPool = 30; s.castSpell(); go(20); const blew = env.tally.blasts > blasts; go(240);
      s.setTile(px + 2, py - 1, T.WARD); s.setTile(px + 2, py - 2, T.WARD); s.spellPool = 30; s.castSpell(); const walled = !env.isFlame(px + 3, py - 1) && !env.isFlame(px + 4, py - 1); s.setTile(px + 2, py - 1, T.AIR); s.setTile(px + 2, py - 2, T.AIR);
      go(60);
      s.story.omens = ['a', 'b', 'c', 'd']; const deep = s.breathLabel().endsWith('/42');
      s.spellPool = 5; const f0 = env.fires.size; s.castSpell(); const dry = env.fires.size === f0 && s.spellPool === 5;
      go(120); const back = s.spellPool > 5;
      // a witch at her side does the direct harm; she can be knocked flat and it isn't a death
      const h = s.allies.add('npc_hedra', s.player.x - 30, s.player.y - 2, 'cast', 90); go(10);
      const man = s.spawnEnemy(E.guard, s.player.x + 140, s.player.y); man.hp = 500; man.timer = 1e6; let hit = false; go(150, () => { man.timer = 1e6; if (man.hp < 500) hit = true; });
      s.despawn(man); s.hero.guard = 0; s.hero.revivesLeft = 0; s.allies.hurt(h, 999, s.player.x); go(5); const standing = [s.allies.list.includes(h), !!s.dead, h.downMs > 0];
      go(400); const up = h.downMs === undefined && h.hp > 1; s.allies.clear();
      return [untaught, known, lit, spent, burned, faded, blew, walled, deep, dry, back, hit, ...standing, up];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [true, 'fire', true, true, true, true, true, true, true, true, true, true, true, false, true, true]);
  assert.deepEqual(await execute(`const { dbGet } = await import('/src/game/db/LocalDB.ts'); const s = ${r}; await s.save(); const save = await dbGet('realm', 'world'); return [save.version, save.story.spells];`), [7, ['fire']]);
  await entered(`${r}.travel('home');`);

  // Wind throws people and rolls casks without hurting anyone, and drops a duelist's guard. Water puts fire out and hardens pitch. One button swaps them.
  await entered(`${r}.travel('assayguard');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, T = window.__storyT, env = s.env; const { REALM_ENEMIES: E } = await import('/src/game/realm/realmEnemies.ts'); g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.hp = s.maxHp; s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(3);
      const a = s.level.arena, px = a.x0 + 6, py = a.floorY;
      s.player.body.reset(a.x0 * 16 - 60, s.level.surface[a.x0 - 4] * 16); go(3);
      s.story.spells = ['fire']; s.story.spell = 'fire'; s.director.host.learn('wind'); const newest = s.readySpell;
      s.director.host.learn('water'); s.cycleSpell(); const wrapped = s.readySpell; s.cycleSpell(); const second = s.readySpell; s.cycleSpell(); const third = s.readySpell;
      s.story.spell = 'wind'; const label = s.breathLabel().includes('Wind');
      s.player.body.reset(px * 16, py * 16); s.facing = 1; go(3);
      const b = s.boss; const armed = b?.def.id; b.phase = 'stalk'; b.timer = 500; b.sprite.body.reset((px + 5) * 16, py * 16); s.spellPool = 100;
      const blocked = (await import('/src/game/realm/realmBosses.ts')).hitBoss(b, 10, s.player.x);
      s.castSpell(); const opened = b.phase; const landed = (await import('/src/game/realm/realmBosses.ts')).hitBoss(b, 10, s.player.x); go(60);
      const man = s.spawnEnemy(E.guard, s.player.x + 60, s.player.y); man.hp = 500; s.spellPool = 100; const before = man.sprite.x; s.facing = man.sprite.x > s.player.x ? 1 : -1; s.castSpell(); go(10); const thrown = Math.abs(man.sprite.x - before) > 20; const unhurt = man.hp === 500; s.despawn(man);
      const blowing = env.wind === s.facing; go(120); const stilled = env.wind !== s.facing || env.windy;
      return [newest, wrapped, second, third, label, armed, blocked, opened, landed > 10, thrown, unhurt, blowing, stilled];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    ['wind', 'fire', 'wind', 'water', true, 'sett', 0, 'recover', true, true, true, true, true]);
  await entered(`${r}.travel('vault');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, T = window.__storyT, env = s.env; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.hp = s.maxHp; s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(3);
      const l = s.level; let pit = 0; for (let x = 12; x < l.w; x++) if (s.tileAt(x, l.surface[x]) === T.LAVA) { pit = x; break; }
      s.player.body.reset((pit - 2) * 16, l.surface[pit - 2] * 16); s.facing = 1; go(3);
      s.story.spells = ['water']; s.story.spell = 'water'; s.spellPool = 100;
      const lit = s.setTile(pit - 1, l.surface[pit] - 1, T.BRUSH); env.ignite(pit - 1, l.surface[pit] - 1); const burning = env.fires.size > 0;
      s.castSpell(); const out = env.fires.size === 0; const hard = s.tileAt(pit, l.surface[pit]);
      return [burning, out, hard === T.CASTLE, s.era.sprite];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [true, true, true, 'hero']);
  await entered(`${r}.travel('home');`);
  // Emeric among the pilgrims has nothing to fight with, and walks like it. The map keeps every place apart for a thumb.
  await entered(`${r}.travel('onecount');`);
  assert.deepEqual(await evaluate(`[${r}.era.sprite, ${r}.era.unarmed, ${r}.era.pace < 1, ${r}.era.who, ${r}.era.notYsra]`), ['emeric', true, true, 'Emeric Sael', true]);
  await entered(`${r}.travel('home');`);
  assert.equal(await execute(`const s = ${r}; const places = s.worldMap.layout(s.mapPlaces()); for (const a of places) for (const b of places) if (a !== b && Math.abs(a.x - b.x) < 64 && Math.abs(a.y - b.y) < 44) return a.id + ' overlaps ' + b.id; return true;`), true, 'map places crowd each other');

  // Earth stands up out of the floor and goes back down; it blocks hazards and holds back a flood. A flood catches you, and dying puts it back.
  await entered(`${r}.travel('bankrun');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, T = window.__storyT, env = s.env; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.hp = s.maxHp; s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(3);
      const l = s.level, px = 40, py = l.surface[40];
      for (let x = px - 2; x < px + 60; x++) { for (let y = py - 12; y < py; y++) s.setTile(x, y, T.AIR); s.setTile(x, py, T.COBBLE); l.surface[x] = py; }
      s.player.body.reset(px * 16, py * 16); s.facing = 1; go(4);
      s.story.spells = ['earth']; s.story.spell = 'earth'; s.spellPool = 100;
      s.castSpell(); const up = s.tileAt(px + 2, py - 1) === T.RAISED && s.tileAt(px + 2, py - 4) === T.RAISED; const cost = 100 - Math.floor(s.spellPool) >= 15;
      const blocked = s.player.x; s.touch.right = true; go(40); s.touch.right = false; const stopped = s.player.x < (px + 2) * 16;
      go(400); const down = s.tileAt(px + 2, py - 1) === T.AIR;
      env.startFront(px - 10, true); const x0 = env.frontX; go(60); const moved = env.frontX > x0;
      const row = py - 1; const col = Math.floor(env.frontX / 16) - 1; const drowned = s.tileAt(col, row) === T.WATER;
      s.player.body.reset((px + 30) * 16, py * 16); go(2); s.facing = -1; s.player.body.reset((Math.floor(env.frontX / 16) + 4) * 16, py * 16); s.spellPool = 100; s.castSpell(); go(90); const atWall = env.frontX; go(60); const held = env.frontX === atWall && s.tileAt(Math.floor(atWall / 16) + 1, py - 1) === T.RAISED;
      const under = Math.floor(env.frontX / 16); env.resetFront(px - 5); const clear = s.tileAt(under - 1, py - 1) === T.AIR; const back = env.frontX === (px - 21) * 16;
      env.endFront(); s.hp = 50; s.invuln = 0; s.spellPool = 100; return [up, cost, stopped, down, moved, drowned, held, clear, back];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    [true, true, true, true, true, true, true, true, true]);
  // Earth is level magic: on the road it would be saved into the world.
  await entered(`${r}.travel('home');`);
  assert.deepEqual(await execute(`const s = ${r}; const before = s.world.tiles.slice(); s.story.spells = ['earth']; s.story.spell = 'earth'; s.spellPool = 20; s.castSpell(); let changed = 0; for (let i = 0; i < before.length; i++) if (before[i] !== s.world.tiles[i]) changed++; return [changed, Math.floor(s.spellPool)];`), [0, 20]);
  // The rage: the gauge guards her up to 15%, letting it go defers every blow, each part builds it, and its price falls with use.
  assert.deepEqual(await execute(`const { Rage, RAGE_STAGES, rageStage, ragePrice, rageXpLevel } = await import('/src/game/realm/rage.ts'); const r = new Rage();
    const bare = r.takes(0.15); r.add(50); const half = r.takes(0.15); r.meter = 100; const full = r.takes(0.15);
    const early = new Rage(); early.add(40); const refused = !early.release(1000, 2);
    const went = r.release(1000, 2); const hard = r.damage(); r.owe(40, 1.25); let owed; for (let i = 0; i < 50 && owed === undefined; i++) owed = r.tick(50);
    const stages = [rageStage([], 0), rageStage(['keep'], 0), rageStage(['keep', 'countingroom', 'snow', 'calling'], 0), rageStage(['keep', 'countingroom', 'snow', 'calling', 'survey'], 3), rageStage(['keep', 'countingroom', 'snow', 'calling', 'survey'], 8)];
    return [bare, half, +full.toFixed(2), refused, went, hard, owed, r.meter, r.damage(), Math.max(...RAGE_STAGES.map(q => q.guard)), stages, ragePrice(1), ragePrice(1) > 1, ragePrice(rageXpLevel(1e9)) < 1, rageXpLevel(0)];`),
    [1, 0.925, 0.85, true, true, 2, 50, 0, 1, 0.15, [-1, 0, 3, 3, 4], 1.25, true, true, 1]);
  // Part IV's end: spells go out one at a time, Pell goes with them, and the wreck on the road can be struck or passed.
  await entered(`${r}.travel('baddebt');`);
  assert.deepEqual(await execute(`const s = ${r}; s.story.spells = ['fire', 'wind']; s.story.spell = 'fire'; const before = s.readySpell;
    s.director.host.closeSpell('fire'); const after = s.readySpell; s.director.host.closeSpell('wind'); const none = s.readySpell; s.spellPool = 100; s.castSpell(); const silent = s.spellPool === 100;
    const { hasPell } = await import('/src/game/story/chapters.ts');
    s.story.spells = []; s.story.spell = undefined;
    return [before, after, none ?? null, silent, hasPell(['inn']), hasPell(['inn', 'baddebt'])];`), ['fire', 'wind', null, true, true, false]);
  await entered(`${r}.travel('one');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; s.bossDefeated = true; go(3);
      const a = s.level.arena; const x = a.x1 + 8; s.player.body.reset(x * 16, s.level.surface[x] * 16); go(3);
      const spare = { texture: 'wreck_ysra', strike: 'one_strike', pass: 'one_pass' };
      s.director.host.spare(spare, x - 18); const sx = s.spareNow.sprite.x; s.player.body.reset(sx + 60, s.level.surface[x + 4] * 16); go(2);
      const walked = [s.spareNow, s.story.struck, s.dialogue.played.at(-1)]; go(1);
      s.director.host.spare(spare, x - 18); s.player.body.reset(s.spareNow.sprite.x - 20, s.level.surface[x] * 16); s.facing = 1; s.swingTimer = 0; go(1); s.swing();
      const hit = [s.spareNow, s.story.struck, s.dialogue.played.at(-1)]; go(1);
      s.director.host.hush(); const shown = s.children.list.filter(o => o.depth >= 60 && o.depth < 80 && o.visible).length; s.story.struck = undefined;
      return [walked[0] ?? null, walked[1], walked[2], hit[0] ?? null, hit[1], hit[2], shown, s.readySpell ?? null];
    } finally { window.__storyClock = t; g.loop.wake(); }`), [null, false, 'one_pass', null, true, 'one_strike', 0, null]);
  // Part IV: Pell flies. A wingbeat lifts it from anywhere, it falls slowly, and it can't swing.
  await entered(`${r}.travel('smallclaims');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(3); for (const e of [...s.enemies]) s.despawn(e);
      const name = s.era.who, armed = s.era.unarmed; const y0 = s.player.y; let top = y0;
      for (let i = 0; i < 4; i++) { s.touchJumpPressed = true; go(14, () => { top = Math.min(top, s.player.y); }); }
      const rose = y0 - top; let fastest = 0; go(40, () => { fastest = Math.max(fastest, s.player.body.velocity.y); });
      return [name, armed, rose > 70, fastest < 200];
    } finally { window.__storyClock = t; g.loop.wake(); }`), ['Pell', true, true, true]);
  // Part IV: a ship rolls under you, loose casks go with it, and the fleet's water pulls you down.
  await entered(`${r}.travel('drownedfleet');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, T = window.__storyT; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(3);
      const l = s.level; let px = 12; while (l.surface[px + 40] !== l.surface[px] || px > l.w) px++; const py = l.surface[px];
      for (let x = px; x < px + 44; x++) { for (let y = py - 16; y < py; y++) s.setTile(x, y, T.AIR); s.setTile(x, py, T.DECK); l.surface[x] = py; }
      s.player.body.reset((px + 20) * 16, py * 16); s.hp = s.maxHp; go(5);
      let lo = s.player.x, hi = s.player.x; go(360, () => { lo = Math.min(lo, s.player.x); hi = Math.max(hi, s.player.x); });
      const slides = hi - lo > 40 && hi - lo < 200;
      let wet = -1; for (let x = 0; x < l.w && wet < 0; x++) { for (let y = 0; y < l.h - 1; y++) if (s.tileAt(x, y) === T.WATER) { wet = x; var wy = y; break; } }
      s.breath = 100; s.hp = s.maxHp; const before = s.hp; s.player.body.reset((wet + 0.5) * 16, (wy + 3) * 16); go(30, () => { s.breath = 100; });
      const pulled = s.hp < before;
      s.hp = s.maxHp; return [slides, wet > 0, pulled, s.env.props.length >= 0];
    } finally { window.__storyClock = t; g.loop.wake(); }`), [true, true, true, true]);
  // Part IV: the Iron Coat eats her and won't let her die, it breaks, and the witch or the clock ends it. Ansa binds wounds.
  await entered(`${r}.travel('gratefulroad');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(3); s.allies.clear();
      s.story.coat = false; s.hp = s.maxHp; s.toggleCoat(); const untaught = !s.coat.on;
      s.director.host.giveCoat(); const taught = s.story.coat;
      s.hp = s.maxHp; const base = s.swordDamage(); s.toggleCoat(); const on = s.coat.on; const harder = s.swordDamage() > base;
      go(60); const eaten = s.hp < s.maxHp && s.hp > s.maxHp * 0.8;
      s.toggleCoat(); const off = !s.coat.on; const rest = s.coat.cooldown > 0; s.toggleCoat(); const refused = !s.coat.on;
      s.coat.reset(); s.hp = s.maxHp * 0.5; s.toggleCoat(); s.invuln = 0; s.hero.guard = 0; s.hp = 5; s.player.body.setVelocity(0, 0); s.hurtPlayer(50, s.player.x + 10);
      const unkilled = s.hp === 1 && !s.dead; const unstaggered = Math.abs(s.player.body.velocity.x) < 1; s.invuln = 0;
      go(6); const breaking = s.coat.broken; s.toggleCoat(); const stuck = s.coat.on;
      let frames = 6, wandered = false; while (s.coat.on && frames < 600) { go(1); frames++; wandered = wandered || s.coat.wander > 0; }
      const collapsed = !s.coat.on && s.coat.spent > 0 && frames > 6 * 60 && !s.swing();
      s.coat.reset(); s.swingTimer = 0; s.allies.add('npc_hedra', s.player.x + 20, s.player.y - 2, 'cast', 110); s.hp = s.maxHp * 0.2; s.toggleCoat();
      go(110); const called = !s.coat.on && s.coat.spent === 0;
      s.allies.clear(); s.coat.reset(); s.hp = 1; s.toggleCoat(); go(6);
      const friend = s.allies.add('npc_hedra', s.player.x + s.facing * 20, s.player.y - 2, 'cast', 110); s.coat.breaking = 1; s.swingTimer = 0; const hp0 = friend.hp;
      Math.random = ((real) => { s.__realRandom = real; return () => 0.9; })(Math.random); s.swing(); Math.random = s.__realRandom; const struck = friend.hp < hp0;
      s.allies.clear(); s.coat.reset(); s.hp = s.maxHp / 2; s.allies.add('npc_ansa', s.player.x + 30, s.player.y - 2, 'heal', 120).timer = 0;
      const h0 = s.hp; go(3, () => { s.sinceHit = 0; }); const bound = s.hp > h0 + 10;
      s.hp = s.maxHp; go(310, () => { s.sinceHit = 0; s.hp = s.maxHp; }); s.allies.clear();
      s.story.coat = false; s.coat.reset(); s.swingTimer = 0; s.hp = s.maxHp;
      return [untaught, taught, on, harder, eaten, off, rest, refused, unkilled, unstaggered, breaking, stuck, wandered, collapsed, called, struck, bound];
    } finally { window.__storyClock = t; g.loop.wake(); }`), Array(17).fill(true));
  // The Inquisitor is two fights in one arena, and the first one teaches Earth.
  await entered(`${r}.travel('chiefassayer');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.hp = s.maxHp; s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(3); s.story.spells = ['fire']; s.story.spell = 'fire';
      const a = s.level.arena; s.player.body.reset((a.x0 + 6) * 16, a.floorY * 16); go(4);
      const first = s.boss.def.id; s.damageBoss(99999); go(5); const known = s.readySpell; go(5);
      const second = s.boss?.def.id; const b = s.boss; b.timer = 0; go(2); const lit = s.hazards.length > 0; const phase = b.phase;
      return [first, known, second, lit, phase];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    ['assayer', 'earth', 'weighed', true, 'windup']);
  await entered(`${r}.travel('home');`);
  // Thane can't be hurt, and going down to him isn't a death.
  await entered(`${r}.travel('chancery');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(3);
      const a = s.level.arena; s.player.body.reset((a.x0 + 6) * 16, a.floorY * 16); go(4);
      const b = s.boss; const id = b.def.id; b.phase = 'stalk'; const hp = b.hp; s.damageBoss(500); const bar = b.def.surviveMs > 0; const deaths = s.stats.deaths; s.hero.guard = 0; s.hero.revivesLeft = 0; s.invuln = 0;
      s.hurtPlayer(9999, s.player.x + 10); return [id, bar, b.def.hp > 9000, s.dead, s.stats.deaths === deaths, s.bossDefeated];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    ['chancellor', true, true, false, true, true]);
  await execute(`${r}.dialogue.finish();`);
  await entered(`${r}.travel('home');`);

  // Webs drag at you and burn away. The Almoner flies out of reach, dives, and lies open on the floor; bolts reach her; she calls the Flock.
  await entered(`${r}.travel('almoner');`);
  assert.deepEqual(await execute(`const g = window.__game, s = ${r}, T = window.__storyT; g.loop.sleep(); let t = window.__storyClock ?? performance.now();
    const go = (frames, each = () => {}) => { for (let i = 0; i < frames; i++) { t += 1000 / 60; s.dialogue.open && s.dialogue.finish(); s.hp = s.maxHp; s.invuln = 500; each(); g.headlessStep(t, 1000 / 60); } };
    try {
      s.director.update = () => {}; s.spawnTimer = 1e9; go(3);
      const a = s.level.arena;
      s.player.body.reset((a.x0 + 6) * 16, a.floorY * 16); go(4);
      for (let x = a.x0 + 6; x < a.x0 + 24; x++) for (let y = 1; y <= 3; y++) s.setTile(x, a.floorY - y, T.WEB);
      const b = s.boss; const id = b.def.id; b.timer = 1e6; go(60);
      const high = b.sprite.y < a.floorY * 16 - 100;
      s.touch.right = true; go(30, () => { b.timer = 1e6; }); const webbed = s.player.body.velocity.x; s.touch.right = false;
      for (let x = a.x0 + 6; x < a.x0 + 24; x++) for (let y = 1; y <= 3; y++) s.setTile(x, a.floorY - y, T.AIR);
      s.touch.right = true; go(30, () => { b.timer = 1e6; }); const free = s.player.body.velocity.x; s.touch.right = false; go(5, () => { b.timer = 1e6; });
      const hp0 = b.hp; s.aim = { tx: Math.floor(b.sprite.x / 16), ty: Math.floor((b.sprite.y - 30) / 16) }; s.inventory.bolt = 5; s.player.setPosition(b.sprite.x, a.floorY * 16); s.fireBolt(); go(30, () => { b.timer = 1e6; }); const shot = b.hp < hp0;
      b.timer = 0; go(2); const windup = b.phase; let landed = false; go(120, () => { if (b.phase === 'spent') landed = true; }); const low = landed;
      const flock = () => s.enemies.filter(e => e.def.id === 'paleflock').length; const none = flock();
      b.hp = b.def.hp * 0.6; go(3); const called = flock();
      return [id, high, webbed < free * 0.75, shot, windup, low, none, called];
    } finally { window.__storyClock = t; g.loop.wake(); }`),
    ['almoner', true, true, true, 'windup', true, 0, 2]);
  await entered(`${r}.travel('home');`);

  // Every light in the room gets drawn, not just the last one in the list.
  await entered(`${r}.travel('inn');`);
  const lit = await execute(`const s = ${r}; s.director.update = () => {}; s.dialogue.finish(); const v = s.cameras.main.worldView; s.lightScanTimer = 1e9;
    s.lightSources = [{ x: v.x + 120, y: v.y + 110, r: 70 }, { x: v.x + 840, y: v.y + 110, r: 70 }];
    s.mood = { dark: 0.6 }; s.updateLighting(0); await new Promise(res => setTimeout(res, 150));
    const read = (x, y) => new Promise(res => s.darkness.snapshotPixel(x, y, c => res(c.alphaGL ?? c.alpha / 255)));
    return [await read(120, 110), await read(840, 110), await read(60, 500)];`);
  assert.ok(lit[0] < lit[2] * 0.5 && lit[1] < lit[2] * 0.5, `both lights should cut the dark: ${lit}`);
  await entered(`${r}.travel('home');`);

  // The map: from a game with nothing cleared, anywhere on either road, its door open, and no progress handed out.
  await entered(`${r}.scene.restart({ newWorld: true });`);
  await execute(`${r}.dialogue.finish();`);
  assert.deepEqual(await execute(`const s = ${r}; const shut = s.onwardOpen(); s.story.cleared.push('chancery'); const open = s.onwardOpen(); const prompt = s.doorPrompt({ kind: 'cross', onward: true }); s.story.cleared.pop(); return [s.region, !!s.world.onward, shut, open, prompt];`),
    ['road', true, false, true, '▼ West, toward the sea']);
  assert.deepEqual(await execute(`const s = ${r}; const p = s.mapPlaces(); s.toggleMap(); const open = s.worldMap.open; const paused = s.physics.world.isPaused; s.worldMap.select(3); s.worldMap.close();
    return [p.length, p.filter(q => q.next).map(q => q.id), p.filter(q => q.here).length, open, paused, s.physics.world.isPaused, s.worldMap.open];`), [66, ['inn'], 1, true, true, false, false]);
  await entered(`${r}.quickTravel('town');`);
  assert.deepEqual(await execute(`const s = ${r}; const d = s.doorHere(); return [s.region, d?.chapter, s.doorPrompt(d).startsWith('▼'), s.story.cleared.length, s.doorOpen('keep'), s.player.body.blocked.down || s.player.y >= 0];`),
    ['road', 'town', true, 0, false, true]);
  await entered(`${r}.quickTravel('forge');`);
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.deepEqual(await execute(`const s = ${r}; const d = s.doorHere(); const site = s.world.sites.find(q => q.chapter === 'forge');
    return [s.region, d?.chapter, s.doorPrompt(d).startsWith('▼'), Math.floor(s.player.y / 16) === site.ty + 3, s.story.cleared.length, s.era.sprite, s.spawnPoint.x === s.player.x || Math.abs(s.spawnPoint.x - s.player.x) < 8];`),
    ['past', 'forge', true, true, 0, 'young', true]);
  await entered(`${r}.useDoor(${r}.doorHere());`);
  assert.deepEqual(await evaluate(`[${r}.pocket, ${r}.era.sprite, !!${r}.worldMap]`), ['forge', 'stump', false]);
  await entered(`${r}.travel('home');`);
  assert.deepEqual(await execute(`const s = ${r}; const { dbGet } = await import('/src/game/db/LocalDB.ts'); const save = await dbGet('realm', 'world');
    s.spawnEnemy((await import('/src/game/realm/realmEnemies.ts')).REALM_ENEMIES.thug, s.player.x + 40, s.player.y); s.toggleMap(); const refused = !s.worldMap.open; for (const e of [...s.enemies]) s.despawn(e);
    return [save.story.visited, save.region, save.story.cleared.length, refused];`), [['town', 'forge'], 'past', 0, true]);
  await entered(`${r}.quickTravel('inn');`);
  assert.deepEqual(await evaluate(`[${r}.region, ${r}.doorHere()?.chapter, !!${r}.parked.past]`), ['road', 'inn', true]);

  console.log('PASS: Parts I and II: every route on 30 seeds, burned or not, both roads on 11, all 61 levels played through in order by a bot under real physics, both bosses beaten, gates, door locks, events, checkpoints and holds, digging only near the floor in levels, dodge, heavy blow, bolts, the living world (crates, casks, oil, fire, rain, ropes, ladders, mud, rot, unseen blows, moods, ruins), scripted fights, the escort, the hundred-man hold, the bell, the burning cellar, the fire front, the v2, v3 and v4 saves, Thane in the cellar, the Hound Lord\'s pack, Gravewright, step-up, sword chain, input buffer, dodge cancel, counters, telegraphed strikes, end of part, every light drawn, the quick travel map.');
}
