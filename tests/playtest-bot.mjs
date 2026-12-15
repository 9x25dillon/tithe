// A bot that can die and can cast. Not a pass or fail: it prints what happened, for a person to read.
// POGO_SUITE=play node tests/browser-regression.mjs
// POGO_PLAY_LEVELS=almoner,assayguard POGO_PLAY_RUNS=3 POGO_PLAY_CAP=150 POGO_PLAY_LEVEL=14 POGO_PLAY_STONES=12
const list = (v, d) => (v ?? d).split(',').filter(Boolean);
const LEVELS = list(process.env.POGO_PLAY_LEVELS, 'almoner,assayguard,chiefassayer');
const MODES = list(process.env.POGO_PLAY_MODES, 'plain,cast');
const RUNS = Number(process.env.POGO_PLAY_RUNS ?? 3);
const CAP_S = Number(process.env.POGO_PLAY_CAP ?? 150);
const HERO_LEVEL = Number(process.env.POGO_PLAY_LEVEL ?? 14);
const STONES = Number(process.env.POGO_PLAY_STONES ?? 12);
/** start at a later stage of a level's boss, to measure one the bot can't reach */
const BOSS_STAGE = Number(process.env.POGO_PLAY_STAGE ?? 0);
/** go straight to the arena, for bosses at the top of what the bot can't climb */
const ARENA = !!process.env.POGO_PLAY_ARENA;
/** as if she'd walked here: everything before it cleared, an iron sword, and the rage let go this many times */
const LATE = Number(process.env.POGO_PLAY_LATE ?? 0);
const STEP_FRAMES = 240;
const FRAME_MS = 1000 / 60;

/** the spells she'd know walking into each level, going by where the script teaches them */
const ALL_SPELLS = ['fire', 'wind', 'water', 'earth'];
const KNOWN = { almoner: [], assayguard: ['fire'], chiefassayer: ['fire', 'wind', 'water'] };
const SHOT_EVERY_S = 24;

export async function verifyPlay({ execute, evaluate, waitFor, scene, screenshot }) {
  const r = scene('Realm');
  const entered = async (t) => {
    await execute(`window.__prevWorld = ${r}.world;`);
    await execute(t);
    await waitFor(`${r}.ready && ${r}.world !== window.__prevWorld`);
    await execute(`${r}.spawnTimer = 1e9;`);
  };
  await execute(`const { T, isSolid } = await import('/src/game/realm/tiles.ts');
    const { SPELLS } = await import('/src/game/realm/spells.ts');
    const WIND_RANGE = SPELLS.wind.reach * 16;
    const CROWD = 3;
    window.__play = (s) => {
      s.dialogue.open && s.dialogue.finish();
      const st = window.__stat, b = s.player.body, tx = Math.floor(s.player.x / 16), ty = Math.floor((s.player.y - 2) / 16);
      st.minHp = Math.min(st.minHp, s.hp / s.maxHp);
      s.touch.left = false; s.touch.right = false; s.touch.jump = false;
      if (s.dead) {
        if (!st.wasDead) {
          st.wasDead = true;
          st.deaths.push({ s: Math.round(st.frames / 60), boss: s.boss?.def.id ?? null, left: s.boss ? +(s.boss.hp / s.boss.def.hp).toFixed(2) : null, x: tx });
        }
        return;
      }
      st.wasDead = false;
      st.frames++;
      const grounded = b.blocked.down, inWater = s.isWaterAt(s.player.x, s.player.y - 18);
      const solid = (x, y) => isSolid(s.tileAt(x, y));
      const bad = (x) => { for (let y = ty + 1; y <= ty + 3; y++) { if (s.tileAt(x, y) === T.LAVA || s.tileAt(x, y) === T.WATER) return true; if (solid(x, y)) return false; } return true; };
      const cast = (element, dir) => {
        if (!st.casting || !s.story.spells.includes(element) || s.spellPool < SPELLS[element].cost) return false;
        const pool = s.spellPool, phase = s.boss?.phase;
        s.story.spell = element; s.facing = dir; s.castSpell();
        if (s.spellPool >= pool) return false;
        st.casts[element] = (st.casts[element] ?? 0) + 1;
        if (s.boss && s.boss.phase !== phase) st.opened++;
        return true;
      };
      for (const h of s.hazards) {
        if (grounded && Math.abs(h.sprite.x - s.player.x) < 70 && h.sprite.y > s.player.y - 40) { s.touch.jump = true; s.touchJumpPressed = true; break; }
      }
      let foe = null, d = 1e9, close = 0;
      for (const e of s.enemies) {
        const q = Math.abs(e.sprite.x - s.player.x);
        if (Math.abs(e.sprite.y - s.player.y) >= 80) continue;
        if (q < 110) close++;
        if (q < d) { d = q; foe = e; }
      }
      if (st.coating && s.story.coat && s.boss && !s.coat.on && s.hp / s.maxHp > 0.6) { s.toggleCoat(); if (s.coat.on) st.coats++; }
      if (st.coating && s.coat.on && !s.coat.broken && s.hp / s.maxHp < 0.35) s.toggleCoat();
      if (s.boss && st.stages.at(-1) !== s.boss.def.id) st.stages.push(s.boss.def.id);
      if (st.casting && s.rage.full) { s.releaseRage(); st.rages++; }
      const boss = s.boss;
      const canHit = !s.era.unarmed;
      if (boss && canHit) {
        const bd = Math.abs(boss.sprite.x - s.player.x), to = boss.sprite.x > s.player.x ? 1 : -1;
        const toward = to > 0 ? 'right' : 'left', away = to > 0 ? 'left' : 'right';
        st.bossSeen[boss.def.id] = Math.min(st.bossSeen[boss.def.id] ?? 1, boss.hp / boss.def.hp);
        if (['stalk', 'windup', 'hover'].includes(boss.phase) && bd < WIND_RANGE && cast('wind', to)) return;
        if (boss.phase === 'windup' && bd < 150 && s.dash.cooldown <= 0) { s.facing = to; s.touch[toward] = true; s.touchDodgePressed = true; st.dodges++; return; }
        if (['recover', 'spent', 'stuck'].includes(boss.phase)) {
          if (bd > 60) s.touch[toward] = true; else { s.facing = to; s.touchAttackPressed = true; st.hits++; }
          return;
        }
        if (bd < 140) s.touch[away] = true; else if (bd > 230) s.touch[toward] = true;
        return;
      }
      let dir = 1;
      if (foe && d < 150 && canHit) {
        const to = foe.sprite.x > s.player.x ? 1 : -1;
        if (close >= CROWD && cast('wind', to)) return;
        if (foe.attack === 'windup' && d < 60 && s.dash.cooldown <= 0) { s.touch[to > 0 ? 'right' : 'left'] = true; s.touchDodgePressed = true; st.dodges++; return; }
        if (d < 56) { s.facing = to; s.touchAttackPressed = true; st.hits++; return; }
        dir = to;
      }
      s.touch[dir > 0 ? 'right' : 'left'] = true;
      const onLadder = s.tileAt(tx, ty) === T.LADDER || s.tileAt(tx, Math.floor((s.player.y - 20) / 16)) === T.LADDER;
      if (onLadder) { s.touch.jump = b.blocked.right; return; }
      let jump = false;
      if (inWater) { let top = ty; while (top > 0 && solid(tx + 1, top)) top--; jump = b.blocked.right && solid(tx + 1, ty) && top > 10; }
      else if (grounded) jump = b.blocked.right || bad(tx + dir) || bad(tx + dir * 2);
      s.touch.jump = s.touch.jump || jump || !grounded;
      if (jump) s.touchJumpPressed = true;
    };`);

  const play = async (id, mode, run) => {
    await entered(run === 0 && id === LEVELS[0] && mode === MODES[0]
      ? `for (const s of window.__game.scene.getScenes(true)) s.scene.stop(); window.__game.scene.start('Realm', { newWorld: true });`
      : `const s = ${r}; s.dialogue.open && s.dialogue.finish(); s.scene.restart({ newWorld: true });`);
    await execute(`${r}.dialogue.finish();
      const { xpToNext } = await import('/src/game/realm/hero.ts');
      let xp = 0; for (let l = 1; l < ${HERO_LEVEL}; l++) xp += xpToNext(l);
      const s = ${r}; s.hero.xp = xp; s.hero.recompute(); s.story.spells = ${JSON.stringify(KNOWN[id] ?? ALL_SPELLS)}; s.story.spell = s.story.spells[0]; s.story.coat = ${mode === 'coat' && id !== 'coat' ? 'true' : 'false'};
      s.story.omens = Array.from({ length: ${STONES} }, (_, i) => 'bot' + i);`);
    if (LATE) await execute(`const s = ${r}; const { CHAPTER_ORDER } = await import('/src/game/story/chapters.ts'); s.story.cleared = CHAPTER_ORDER.slice(0, CHAPTER_ORDER.indexOf('${id}')); s.story.rage = ${LATE}; s.sword = 2;`);
    await entered(`${r}.quickTravel('${id}');`);
    await execute(`${r}.dialogue.finish();`);
    await entered(`${r}.useDoor(${r}.doorHere());`);
    if (ARENA) await execute(`const s = ${r}, a = s.level.arena; s.player.body.reset((a.x0 + 5) * 16, a.floorY * 16);`);
    if (BOSS_STAGE) await execute(`${r}.bossStage = ${BOSS_STAGE};`);
    await execute(`window.__stat = { minHp: 1, hits: 0, dodges: 0, opened: 0, casts: {}, deaths: [], bossSeen: {}, frames: 0, rages: 0, stages: [], coats: 0, casting: ${mode !== 'plain'}, coating: ${mode === 'coat'} };`);
    let done = false;
    let shotAt = 4;
    for (let secs = 0; secs < CAP_S && !done; secs += STEP_FRAMES / 60) {
      if (screenshot && secs >= shotAt && run === 0) { shotAt += SHOT_EVERY_S; await new Promise(resolve => setTimeout(resolve, 250)); await screenshot(`${id}-${mode}-${String(Math.round(secs)).padStart(3, '0')}`); }
      done = await execute(`const g = window.__game, s = ${r}; g.loop.sleep(); let t = window.__clk ?? performance.now(); let end = false;
        try { for (let i = 0; i < ${STEP_FRAMES}; i++) { t += ${FRAME_MS}; window.__play(s); g.headlessStep(t, ${FRAME_MS}); if (s.doorHere()?.kind === 'exit') { end = true; break; } } }
        finally { window.__clk = t; g.loop.wake(); } return end;`);
    }
    const out = await evaluate(`(() => { const st = window.__stat, s = ${r}; return { id: '${id}', mode: '${mode}', run: ${run}, done: ${done}, secs: Math.round(st.frames / 60), level: s.hero.level, deaths: st.deaths.length,
      offBoss: st.deaths.filter(d => !d.boss).length, bossLeft: st.deaths.filter(d => d.boss).map(d => d.boss + ':' + d.left), bestHit: st.bossSeen, minHp: +st.minHp.toFixed(2),
      door: s.doorHere()?.kind ?? null, feet: s.tileAt(Math.floor(s.player.x / 16), Math.floor((s.player.y - 8) / 16)), exits: s.level ? s.level.w : 0, casts: st.casts, rages: st.rages, rank: s.story.rage ?? null, coats: st.coats, opened: st.opened, stage: s.bossStage, walled: !!s.level?.arena && s.tileAt(s.level.arena.wall.tx, s.level.arena.wall.y1 - 1) !== 0, stages: st.stages, dodges: st.dodges, x: Math.floor(s.player.x / 16), w: s.world.w }; })()`);
    console.log(JSON.stringify(out));
    return out;
  };
  const rows = [];
  for (const id of LEVELS) for (const mode of MODES) for (let run = 0; run < RUNS; run++) rows.push(await play(id, mode, run));
  for (const id of LEVELS) for (const mode of MODES) {
    const rs = rows.filter(x => x.id === id && x.mode === mode);
    const casts = rs.reduce((n, x) => n + Object.values(x.casts).reduce((a, b) => a + b, 0), 0);
    console.log(`${id} ${mode}: cleared ${rs.filter(x => x.done).length}/${rs.length}, deaths ${rs.map(x => x.deaths).join(' ')}, off the boss ${rs.map(x => x.offBoss).join(' ')}, casts ${casts}, guards opened ${rs.reduce((n, x) => n + x.opened, 0)}`);
  }
}
