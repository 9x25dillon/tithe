import type { BossId } from '../realm/realmBosses';
import type { RealmEnemyId } from '../realm/realmEnemies';
import type { Element, Weather } from '../realm/elements';
import type { ItemId } from '../realm/items';

/**
 * Every level as one row of data. A level is a run of layout pieces (see
 * levelGen.ts), each carrying the events that fire as the player crosses
 * its columns. Adding a level should mostly mean adding a row here and its
 * scenes in script.ts.
 */
export type ChapterId = 'inn' | 'town' | 'keep' | 'pilgrims' | 'city' | 'lazar' | 'sewer' | 'castle' | 'unmade' | 'countingroom'
  | 'gibbet' | 'carrion' | 'bellmaw'
  | 'tollhouse' | 'plague' | 'sold' | 'sellsword' | 'reevesmen' | 'tower'
  | 'shepherd' | 'hundred' | 'gorge' | 'garden' | 'fountain' | 'dolmen' | 'burning' | 'snow'
  | 'ayear' | 'waterstairs' | 'outlaw' | 'foreclosure' | 'varrick' | 'calling' | 'forge'
  | 'hillgraves' | 'mothwood' | 'thenest' | 'almoner' | 'survey'
  | 'assayguard' | 'onecount' | 'stair' | 'vault' | 'accounts'
  | 'ledgertower' | 'chiefassayer' | 'bankrun' | 'chancery'
  | 'gratefulroad' | 'coat' | 'verel' | 'vellamar' | 'measure'
  | 'saltmile' | 'drownedfleet' | 'seakeeps'
  | 'greyshore' | 'smallclaims' | 'ledger' | 'hundredfour'
  | 'turning' | 'wethills' | 'escrow' | 'audit' | 'baddebt' | 'one';

export type RegionId = 'road' | 'past' | 'west';

/** `onward`: a second door, at the far end of a road that has somewhere further to go */
export const REGIONS: Record<RegionId, { name: string; w: number; seedOffset: number; doorX: number; doorTo: RegionId; doorLabel: string; onward?: { x: number; to: RegionId; label: string; after: ChapterId } }> = {
  road: { name: 'The Road', w: 1680, seedOffset: 0, doorX: 12, doorTo: 'past', doorLabel: 'A memory', onward: { x: 1672, to: 'west', label: 'West, toward the sea', after: 'chancery' } },
  past: { name: 'Averne, Years Earlier', w: 1880, seedOffset: 41, doorX: 12, doorTo: 'road', doorLabel: 'The road, now' },
  west: { name: 'The Western Road', w: 1600, seedOffset: 83, doorX: 12, doorTo: 'road', doorLabel: 'Back east' },
};

/** who you are in a given stretch of the story, and what she carries */
export type EraId = 'black' | 'young' | 'child' | 'shepherd' | 'commander' | 'thane' | 'irons' | 'wreck' | 'stump' | 'lost' | 'pell' | 'clerk';
export interface EraDef {
  sprite: string;
  blade: string;
  damage: number;
  missile: string;
  scale: number;
  pell: boolean;
  /** of a full run */
  pace?: number;
  noJump?: boolean;
  /** no swing, no throw, no dodge */
  unarmed?: boolean;
  /** you're playing someone else, so Ysra's own lines keep her own face */
  notYsra?: boolean;
  /** the name on the HUD, when it isn't hers */
  who?: string;
  /** small, and in the air: a press of jump is a wingbeat, from anywhere */
  flies?: boolean;
  /** bolts find where a thing is joined: they hit twice as hard */
  marksman?: boolean;
}
export const ERAS: Record<EraId, EraDef> = {
  black: { sprite: 'hero', blade: 'The Long Tally', damage: 1, missile: 'Wrist crossbow · fires a bolt where you aim', scale: 1, pell: true },
  young: { sprite: 'young', blade: 'Collector\'s Blade', damage: 0.8, missile: 'Throwing knife · through a flame, it carries the flame', scale: 1, pell: false },
  shepherd: { sprite: 'boy', blade: 'Measuring Rod', damage: 0.45, missile: 'Sling stone · through a flame, it carries the flame', scale: 0.78, pell: false, notYsra: true, who: 'Emeric Sael' },
  lost: { sprite: 'emeric', blade: 'Nothing', damage: 0, missile: 'Pebbles, and they are not for throwing', scale: 1, pell: false, unarmed: true, notYsra: true, who: 'Emeric Sael', pace: 0.72 },
  commander: { sprite: 'emeric', blade: 'A Clerk\'s Sword', damage: 0.7, missile: 'Throwing knife · through a flame, it carries the flame', scale: 1, pell: false, notYsra: true, who: 'Emeric Sael' },
  thane: { sprite: 'thane', blade: 'Nothing', damage: 0, missile: 'Nothing', scale: 1, pell: false, unarmed: true, notYsra: true, who: 'Garrick Thane' },
  irons: { sprite: 'thane', blade: 'Nothing', damage: 0, missile: 'Nothing', scale: 1, pell: false, unarmed: true, notYsra: true, who: 'Garrick Thane', pace: 0.6, noJump: true },
  wreck: { sprite: 'wreck', blade: 'Nothing', damage: 0, missile: 'Nothing', scale: 1, pell: false, unarmed: true, notYsra: true, who: 'Garrick Thane', pace: 0.3, noJump: true },
  clerk: { sprite: 'emeric', blade: 'A Clerk\'s Knife', damage: 0.5, missile: 'Crossbow · he knows where things are joined', scale: 1, pell: false, notYsra: true, who: 'Emeric Sael', marksman: true },
  pell: { sprite: 'pell', blade: 'Nothing', damage: 0, missile: 'Nothing, and Pell has never needed one', scale: 1, pell: false, unarmed: true, notYsra: true, who: 'Pell', flies: true },
  stump: { sprite: 'stump', blade: 'Left-Handed Blade', damage: 0.55, missile: 'Throwing knife · through a flame, it carries the flame', scale: 1, pell: false },
  child: { sprite: 'child', blade: 'Toll-Guard\'s Sword', damage: 0.6, missile: 'Thrown knife · through a flame, it carries the flame', scale: 0.78, pell: false },
};

export type SegmentKind = 'road' | 'inn' | 'street' | 'rooftops' | 'tower' | 'square' | 'rampart' | 'sewer' | 'gallery' | 'dungeon' | 'hall' | 'descent' | 'dais' | 'arena'
  | 'camp' | 'palisade' | 'siege' | 'forest' | 'pass' | 'gorge' | 'garden' | 'cellar' | 'cells' | 'mine' | 'smithy' | 'slaughter' | 'nest' | 'hill' | 'crowd' | 'deck' | 'wreck' | 'gullet';

/** when the player crosses `at` columns into the segment */
export interface EventDef {
  at: number;
  checkpoint?: boolean;
  scene?: string;
  /** enemies placed ahead of the player */
  wave?: RealmEnemyId[];
  /** bar the way until this wave is dead */
  hold?: boolean;
  /** a figure standing `npcOffset` columns ahead */
  npc?: string;
  npcOffset?: number;
  /** debris starts falling around the player */
  rubble?: boolean;
  /** remove the dais barrier */
  open?: boolean;
  /** a figure (by texture) that is gone once this event's scene ends */
  vanish?: string;
  /** the world turns with the story: its sky, its dark and its weather from here on (after any scene) */
  mood?: Mood;
  /** this much of the level catches, from here onward: `n` columns */
  blaze?: number;
  /** a wall of fire starts behind the player; `endFront` puts it out */
  front?: boolean;
  /** ...and it's water, not fire */
  flood?: boolean;
  endFront?: boolean;
  /** a flood stone stands here, `rise` tiles above the floor. Its id is in OMENS (script.ts). */
  omen?: string;
  rise?: number;
  /** people join you: `follow` is an escort to keep alive, `fight` a company */
  allies?: { texture: string; mode: 'follow' | 'fight' | 'cast' | 'heal'; hp: number; n: number };
  dismiss?: boolean;
  /** bar both ways and hold until this many are dead */
  horde?: { count: number; pool: RealmEnemyId[]; cap: number; barLeft: number; barRight: number; label?: string };
  /** she has this spell from now on (after any scene) */
  learn?: Element;
  /** she has the Iron Coat from now on (after any scene) */
  coat?: boolean;
  /** the bag gets these */
  give?: Partial<Record<ItemId, number>>;
  /** this spell goes cold for the rest of the level (after any scene) */
  closes?: Element;
  /** someone who can't fight back: hit them, or walk past. Either way the scene plays and the level goes on */
  spare?: { texture: string; strike: string; pass: string };
  /** no HUD from here on */
  hush?: boolean;
  /** from here on you are this: another body, or the same one with less of it (after any scene) */
  becomes?: EraId;
  /** the moment anyone in this level sees you and lives 3 seconds, the bell rings and these come */
  bell?: RealmEnemyId[];
  /** nothing moves on until this many casks have gone up; then `goalScene`, and the event's other effects */
  goal?: number;
  goalScene?: string;
}

export interface SegmentDef {
  kind: SegmentKind;
  len: number;
  /** tower: tiles climbed · descent: tiles dropped */
  rise?: number;
  /** tower: enemies standing on the platforms, bottom to top */
  garrison?: RealmEnemyId[];
  /** tower: climbed through living wood, not stone */
  bough?: boolean;
  /** forest: webs hung between the trees */
  webs?: boolean;
  /** arena: open to the sky, with no hall around it · deck: nothing on it to get stuck on */
  open?: boolean;
  /** arena: planks, not cobbles */
  deck?: boolean;
  /** dressing painted behind the action, to tell the place's story */
  scenery?: { at: number; key: string; rise?: number }[];
  events?: EventDef[];
}

export interface Mood {
  sky?: number;
  dark?: number;
  weather?: Weather;
  /** the colour of the dark: a pale one is fog, and only light cuts it */
  haze?: number;
}

export interface BossStage {
  id: BossId;
  /** she has this spell once it falls */
  learn?: Element;
  /** plays when it wakes / when it falls */
  intro?: string;
  outro?: string;
}

export interface ChapterDef {
  id: ChapterId;
  part: 1 | 2 | 3 | 4;
  region: RegionId;
  era: EraId;
  title: string;
  blurb: string;
  /** overworld column of its door */
  siteX: number;
  /** door facade tile */
  facade: 'WOOD' | 'PLASTER' | 'CASTLE' | 'SEWER';
  sky: number;
  /** how dark it is with no light at all (0-1) */
  darkness: number;
  /** the colour of that dark: a pale one is fog, and only light cuts it */
  haze?: number;
  /** level height and the starting floor row */
  h: number;
  startY: number;
  ambient?: RealmEnemyId[];
  ambientCap?: number;
  weather?: Weather;
  windy?: boolean;
  /** what's behind it all: open hills by default, 'none' indoors and underground */
  backdrop?: 'hills' | 'city' | 'hell' | 'sea' | 'none';
  /** a ship: the whole floor slides under you, and loose things go with it */
  roll?: boolean;
  /** the water here pulls you down, and hurts */
  undertow?: boolean;
  /** the one place with no black sun, and a pale sky. It's the worst place in the game */
  bright?: boolean;
  /** off the story's path: its door opens once this level is cleared, and nothing ever waits on it */
  optional?: ChapterId;
  /** every flood stone is cold, and no spell answers */
  noMagic?: boolean;
  /** fought in order in the level's arena */
  bosses?: BossStage[];
  /** the last level of its part: shows the part's end card */
  endsPart?: boolean;
  /** what this level leaves behind on the road outside */
  after?: { mood?: Mood; ruin?: boolean };
  /** plays when you step through the way out */
  outro?: string;
  /** the journal line once cleared */
  journal: string;
  segments: SegmentDef[];
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'inn', part: 1, region: 'road', era: 'black', title: 'The Roadside Inn', blurb: 'the east road, at night', siteX: 72, facade: 'WOOD',
    sky: 0x0b1020, darkness: 0.55, h: 70, startY: 50, outro: 'inn_pell', weather: 'rain',
    journal: 'Saved a talking tally-stick named Pell from a fire at a roadside inn, without meaning to. It will not leave.',
    segments: [
      { kind: 'road', len: 46, scenery: [{ at: 24, key: 'scn_cart' }, { at: 8, key: 'scn_deadtree' }, { at: 36, key: 'scn_corpses' }], events: [
        { at: 14, wave: ['thug'] },
        { at: 32, wave: ['thug', 'thug'] },
      ] },
      { kind: 'inn', len: 60, events: [
        { at: 2, checkpoint: true, scene: 'inn_arrive', npc: 'npc_pell', npcOffset: 26 },
        { at: 8, wave: ['thug', 'thug', 'thug'], hold: true },
        { at: 22, scene: 'inn_upstairs', omen: 'inn', rise: 8 },
        { at: 36, wave: ['thug', 'soldier'], hold: true },
      ] },
      { kind: 'road', len: 14 },
    ],
  },
  {
    backdrop: 'city', id: 'town', part: 1, region: 'road', era: 'black', title: 'Tollgate Town', blurb: 'the Baron pays the river in strangers', siteX: 170, facade: 'PLASTER',
    sky: 0x2a2a33, darkness: 0.15, h: 70, startY: 50, outro: 'town_hanged', windy: true,
    journal: 'Tollgate Town has paid the river\'s tithe for seven years, in strangers hanged at the toll beam. Somebody told the Baron strangers count.',
    segments: [
      { kind: 'street', len: 70, scenery: [{ at: 12, key: 'scn_gibbet' }, { at: 34, key: 'scn_gibbet' }, { at: 52, key: 'scn_impaled' }, { at: 56, key: 'scn_impaled' }], events: [
        { at: 6, scene: 'town_gate' },
        { at: 18, wave: ['soldier', 'thug'] },
        { at: 42, wave: ['soldier', 'soldier'], hold: true },
      ] },
      { kind: 'rooftops', len: 76, events: [
        { at: 2, checkpoint: true, scene: 'town_rooftops' },
        { at: 16, wave: ['hunter', 'thug'] },
        { at: 44, wave: ['hunter', 'soldier'] },
      ] },
      { kind: 'square', len: 44, scenery: [{ at: 20, key: 'scn_tollbeam' }], events: [
        { at: 4, checkpoint: true, wave: ['soldier', 'soldier', 'hunter'], hold: true, omen: 'town', rise: 0 },
      ] },
    ],
  },
  {
    id: 'keep', part: 1, region: 'road', era: 'black', title: 'The Baron\'s Keep', blurb: 'up every stair he owns', siteX: 228, facade: 'CASTLE',
    sky: 0x161420, darkness: 0.5, h: 150, startY: 138, windy: true, after: { ruin: true }, bosses: [{ id: 'baron', intro: 'keep_baron', outro: 'baron_down' }], outro: 'rage_after',
    journal: 'The Serpent Baron was a Defaulter: he signed other people\'s names to the bailiff, and the signing made him into collateral. He gave a name before he died: the Assessor at Holm.',
    segments: [
      { kind: 'hall', len: 24, events: [{ at: 8, scene: 'keep_climb' }] },
      { kind: 'tower', len: 22, rise: 40, garrison: ['soldier', 'hunter', 'soldier', 'hunter', 'soldier', 'hunter', 'soldier'], events: [{ at: 1, checkpoint: true }] },
      { kind: 'hall', len: 20, events: [{ at: 2, checkpoint: true, wave: ['soldier', 'soldier'] }] },
      { kind: 'tower', len: 22, rise: 40, garrison: ['hunter', 'soldier', 'hunter', 'soldier', 'hunter', 'soldier', 'hunter'] },
      { kind: 'hall', len: 12, events: [{ at: 2, checkpoint: true, omen: 'keep', rise: 0 }] },
      { kind: 'arena', len: 44 },
    ],
  },
  {
    id: 'pilgrims', part: 1, region: 'road', era: 'black', title: 'The Pilgrim Road', blurb: 'they walk to Holm to be weighed', siteX: 300, facade: 'WOOD',
    sky: 0x1e1c1c, darkness: 0.34, haze: 0x2a2522, h: 70, startY: 50, outro: 'pilg_out', after: { mood: { sky: 0x2e2a28 } },
    journal: 'The Assessor takes his tithe on the road, before the pilgrims ever reach Holm. His tithe-taker chose by weighing them. It will not choose again.',
    bosses: [{ id: 'tithetaker', intro: 'pilg_taker', outro: 'pilg_taker_down' }],
    segments: [
      { kind: 'road', len: 50, scenery: [{ at: 6, key: 'scn_deadtree' }, { at: 16, key: 'scn_pilgrims' }, { at: 30, key: 'scn_corpses' }, { at: 42, key: 'scn_gibbet' }], events: [
        { at: 4, scene: 'pilg_road' },
        { at: 22, wave: ['soldier', 'hunter'] },
        { at: 38, wave: ['thug', 'thug', 'soldier'] },
      ] },
      { kind: 'crowd', len: 60, scenery: [{ at: 10, key: 'scn_pilgrims' }, { at: 34, key: 'scn_pilgrims' }, { at: 50, key: 'scn_impaled' }], events: [
        { at: 2, checkpoint: true, scene: 'pilg_choosing' },
        { at: 14, wave: ['soldier', 'soldier', 'hunter'], hold: true },
        { at: 40, wave: ['guard', 'hunter'], hold: true },
      ] },
      { kind: 'forest', len: 44, scenery: [{ at: 20, key: 'scn_corpses' }], events: [
        { at: 2, checkpoint: true, wave: ['crawler', 'crawler'] },
        { at: 26, wave: ['soldier', 'hunter', 'thug'] },
      ] },
      { kind: 'arena', len: 48, open: true, events: [{ at: 0, checkpoint: true }] },
      { kind: 'road', len: 16 },
    ],
  },
  {
    backdrop: 'city', id: 'city', part: 1, region: 'road', era: 'black', title: 'Holm', blurb: 'weighed at dawn, burned by noon', siteX: 330, facade: 'PLASTER',
    sky: 0x3a2518, darkness: 0.1, h: 70, startY: 50, outro: 'city_osric', weather: 'ash', after: { mood: { sky: 0x5a4a3c } },
    journal: 'Met Osric, the Assessor\'s clerk, who made the weights lie for nine years. He has seven fingers now, and a way under the walls.',
    segments: [
      { kind: 'square', len: 60, scenery: [{ at: 10, key: 'scn_cross' }, { at: 26, key: 'scn_pyre' }, { at: 36, key: 'scn_corpses' }, { at: 44, key: 'scn_pyre' }, { at: 54, key: 'scn_cross' }], events: [
        { at: 4, scene: 'city_arrive' },
        { at: 29, omen: 'city', rise: 5 },
        { at: 16, wave: ['hunter', 'soldier'] },
        { at: 36, wave: ['hunter', 'hunter', 'soldier'], hold: true },
      ] },
      { kind: 'rampart', len: 80, events: [
        { at: 2, checkpoint: true, wave: ['hunter'] },
        { at: 30, wave: ['soldier', 'hunter'] },
        { at: 56, wave: ['soldier', 'soldier'] },
      ] },
      { kind: 'street', len: 50, events: [
        { at: 2, checkpoint: true, wave: ['guard'], hold: true },
        { at: 28, npc: 'npc_osric', npcOffset: 14 },
      ] },
    ],
  },
  {
    backdrop: 'none', id: 'lazar', part: 1, region: 'road', era: 'black', title: 'The Lazar House', blurb: 'where Holm keeps the ones who came up light', siteX: 360, facade: 'PLASTER',
    sky: 0x0b0809, darkness: 0.7, h: 70, startY: 50, outro: 'lazar_drain',
    journal: 'Osric\'s way in began under the lazar house, where Holm keeps the ones who came up light until there is room on the pyre. Some of them asked to be finished. She obliged.',
    segments: [
      { kind: 'street', len: 34, scenery: [{ at: 8, key: 'scn_corpses' }, { at: 22, key: 'scn_cross' }], events: [
        { at: 4, scene: 'lazar_arrive', npc: 'npc_osric', npcOffset: 8 },
        { at: 20, wave: ['hunter'] },
      ] },
      { kind: 'hall', len: 64, events: [
        { at: 2, checkpoint: true, scene: 'lazar_ward' },
        { at: 12, wave: ['spawn', 'crawler', 'spawn'] },
        { at: 40, wave: ['slime', 'crawler', 'spawn'], hold: true },
      ] },
      { kind: 'cells', len: 60, events: [
        { at: 2, checkpoint: true, scene: 'lazar_cells' },
        { at: 20, wave: ['crawler', 'crawler', 'spawn'] },
        { at: 44, wave: ['guard', 'spawn'], hold: true },
      ] },
      { kind: 'dungeon', len: 64, events: [
        { at: 2, checkpoint: true, scene: 'lazar_cellar', horde: { count: 18, pool: ['spawn', 'crawler', 'slime', 'spawn', 'crawler'], cap: 6, barLeft: 2, barRight: 56, label: 'What he left down here wants you to stay.' } },
        { at: 58, npc: 'npc_osric', npcOffset: 4 },
      ] },
    ],
  },
  {
    backdrop: 'none', id: 'sewer', part: 1, region: 'road', era: 'black', title: 'Under the City', blurb: 'Osric\'s way in', siteX: 392, facade: 'SEWER',
    sky: 0x05080a, darkness: 0.8, h: 70, startY: 36, ambient: ['eel'], ambientCap: 3, outro: 'sewer_fate',
    journal: 'Osric led the way through the drains and died at the castle grate. He gave her the Assessor\'s counterweight and told her how to strike him.',
    segments: [
      { kind: 'sewer', len: 70, events: [
        { at: 4, scene: 'sewer_enter', npc: 'npc_osric', npcOffset: 6 },
        { at: 24, wave: ['slime', 'crawler'], omen: 'sewer', rise: 0 },
      ] },
      { kind: 'sewer', len: 70, events: [
        { at: 2, checkpoint: true },
        { at: 28, wave: ['crawler', 'crawler'] },
      ] },
      { kind: 'sewer', len: 60, events: [
        { at: 2, checkpoint: true, wave: ['slime', 'slime', 'crawler'] },
        { at: 50, npc: 'npc_osric', npcOffset: 6 },
      ] },
    ],
  },
  {
    backdrop: 'none', id: 'castle', part: 1, region: 'road', era: 'black', title: 'The Assessor\'s Castle', blurb: 'galleries above, cells below', siteX: 448, facade: 'CASTLE',
    sky: 0x120e18, darkness: 0.6, h: 70, startY: 50, outro: 'castle_lisbet',
    journal: 'Found the Assessor\'s daughter Lisbet locked in his cellar, hidden from the drawing. She does not know what he is.',
    segments: [
      { kind: 'gallery', len: 72, events: [
        { at: 6, scene: 'castle_gallery' },
        { at: 11, omen: 'castle', rise: 7 },
        { at: 14, wave: ['guard'] },
        { at: 44, wave: ['guard', 'hunter'], hold: true },
      ] },
      { kind: 'dungeon', len: 80, events: [
        { at: 2, checkpoint: true, wave: ['soldier', 'soldier'] },
        { at: 36, wave: ['guard', 'soldier'] },
        { at: 66, npc: 'npc_lisbet', npcOffset: 12 },
      ] },
    ],
  },
  {
    backdrop: 'none', id: 'unmade', part: 1, region: 'road', era: 'black', title: 'The Assessor Unmade', blurb: 'rooted to the floor, as Osric said', siteX: 478, facade: 'CASTLE',
    sky: 0x120e18, darkness: 0.5, h: 70, startY: 50, after: { ruin: true, mood: { sky: 0x3a2a2a, weather: 'ash' } }, bosses: [{ id: 'count', intro: 'count_arena', outro: 'count_down' }],
    journal: 'The Assessor was the Mire Assessor. Beaten, he screamed for his roll, and the castle began to fall.',
    segments: [
      { kind: 'hall', len: 30, events: [{ at: 10, wave: ['guard'], hold: true }] },
      { kind: 'arena', len: 56, events: [{ at: 0, checkpoint: true }] },
      { kind: 'hall', len: 70, events: [{ at: 1, checkpoint: true, rubble: true, omen: 'unmade', rise: 0, mood: { sky: 0x2a0d12, dark: 0.3, weather: 'ash' } }] },
    ],
  },
  {
    backdrop: 'hell', id: 'countingroom', part: 1, region: 'road', era: 'black', title: 'The Counting Room', blurb: 'there is no cellar here, only shelves', siteX: 536, facade: 'CASTLE',
    sky: 0x14040a, darkness: 0.45, h: 110, startY: 24, outro: 'countingroom_out', weather: 'ash', endsPart: true,
    journal: 'The river\'s bailiff called Holm\'s account and took the Assessor in settlement. Then it read Ysra\'s own: drawn in the dry spring, and paid, by Lene Sael, in her place.',
    segments: [
      { kind: 'descent', len: 90, rise: 36, events: [{ at: 4, scene: 'countingroom_arrive' }] },
      { kind: 'dais', len: 56, events: [
        { at: 2, npc: 'npc_reckoner', npcOffset: 28 },
        { at: 2, npc: 'npc_bailiff_tall', npcOffset: 22 },
        { at: 2, npc: 'npc_bailiff_small', npcOffset: 32 },
        { at: 2, npc: 'npc_bailiff_old', npcOffset: 38 },
        { at: 2, npc: 'npc_reckoner', npcOffset: 34 },
        { at: 2, npc: 'boss_count', npcOffset: 14 },
        { at: 2, npc: 'npc_lisbet', npcOffset: 7 },
        { at: 14, scene: 'countingroom_bailiffs', open: true, vanish: 'boss_count', mood: { sky: 0x4a0d18, dark: 0.2 } },
      ] },
      { kind: 'descent', len: 70, rise: 16, events: [{ at: 1, checkpoint: true, scene: 'countingroom_flight', rubble: true }] },
    ],
  },
  // ---------------- Part II, Batch A: The Gallows Child ----------------
  {
    id: 'tollhouse', part: 2, region: 'past', era: 'child', title: 'The Tollhouse', blurb: 'a crossing on the Drusk, and a room full of sticks', siteX: 72, facade: 'WOOD',
    sky: 0x2e2a2a, darkness: 0.2, h: 70, startY: 50, weather: 'none', outro: 'tollhouse_out', after: { mood: { sky: 0x4b4f55 } },
    journal: 'Ysra grew up at the crossing on the Drusk, where her mother kept the river\'s tally. Dunmore taught her a blade too heavy for her. Sabet fed her. Nobody of theirs had ever gone in.',
    segments: [
      { kind: 'road', len: 34, scenery: [{ at: 14, key: 'scn_tollhouse' }, { at: 26, key: 'scn_deadtree' }], events: [
        { at: 2, scene: 'tollhouse_birth', mood: { sky: 0x2e2a2a, dark: 0.2 } },
        { at: 16, scene: 'tollhouse_years', mood: { sky: 0x57606b, dark: 0 } },
      ] },
      { kind: 'camp', len: 70, events: [
        { at: 2, checkpoint: true, scene: 'tollhouse_drill', npc: 'npc_dunmore', npcOffset: 12 },
        { at: 22, wave: ['slime'], omen: 'tollhouse', rise: 0 },
        { at: 44, scene: 'tollhouse_sabet', npc: 'npc_sabet', npcOffset: 8 },
      ] },
    ],
  },
  {
    id: 'plague', part: 2, region: 'past', era: 'child', title: 'Plague Camp', blurb: 'Corve stopped paying the river', siteX: 170, facade: 'WOOD',
    sky: 0x4a4a3f, darkness: 0.15, h: 70, startY: 50, outro: 'plague_out', after: { mood: { sky: 0x45494f, weather: 'rain' } },
    journal: 'Corve, upriver, stopped paying the Drusk, and the plague came. Sabet died there and was burned with the rest. In the night the river came up a hand\'s width, as if it were pleased.',
    segments: [
      { kind: 'camp', len: 80, scenery: [{ at: 20, key: 'scn_pyre' }, { at: 38, key: 'scn_grave' }, { at: 54, key: 'scn_pyre' }, { at: 70, key: 'scn_corpses' }], events: [
        { at: 2, scene: 'plague_arrive' },
        { at: 30, wave: ['crawler'], omen: 'plague', rise: 0 },
        { at: 62, scene: 'plague_sabet', npc: 'npc_sabet', npcOffset: 7, mood: { sky: 0x3a3f46, dark: 0.15, weather: 'rain' } },
      ] },
      { kind: 'forest', len: 80, scenery: [{ at: 30, key: 'scn_banner' }, { at: 42, key: 'scn_corpses' }, { at: 60, key: 'scn_impaled' }], events: [
        { at: 2, checkpoint: true, scene: 'plague_field', wave: ['thug', 'thug'] },
        { at: 34, wave: ['thug', 'soldier'], hold: true },
        { at: 62, wave: ['thug', 'thug', 'thug'] },
      ] },
    ],
  },
  {
    id: 'sold', part: 2, region: 'past', era: 'child', title: 'The Drawing', blurb: 'midsummer, the jar, and the crier reading the lot', siteX: 258, facade: 'WOOD',
    sky: 0x0a0d18, darkness: 0.6, h: 70, startY: 50, outro: 'sold_out', after: { ruin: true, mood: { sky: 0x2f2a2a, weather: 'ash' } },
    journal: 'The crier drew her name for the river. She ran, and Dunmore went into the river after her. In the night her mother re-cut the tally, and at dawn the reeve read out Lene Sael instead. Lene took her shoes off and walked in.',
    bosses: [{ id: 'dunmore', intro: 'sold_cliff', outro: 'sold_fall' }],
    segments: [
      { kind: 'camp', len: 50, events: [
        { at: 2, scene: 'sold_deal', npc: 'npc_dunmore', npcOffset: 14 },
        { at: 22, wave: ['thug'], omen: 'sold', rise: 0 },
        { at: 36, scene: 'sold_run', front: true, blaze: 16, mood: { sky: 0x3a1208, dark: 0.3, weather: 'ash' } },
      ] },
      { kind: 'palisade', len: 30, events: [{ at: 1, checkpoint: true }] },
      { kind: 'forest', len: 60, events: [{ at: 2, checkpoint: true, wave: ['thug'] }, { at: 40, checkpoint: true, wave: ['thug'] }] },
      { kind: 'road', len: 14, events: [{ at: 8, endFront: true }] },
      { kind: 'arena', len: 44, open: true, events: [{ at: 0, checkpoint: true }] },
    ],
  },
  {
    id: 'sellsword', part: 2, region: 'past', era: 'young', title: 'The Exchequer\'s Hound', blurb: 'a paid name is struck off every roll', siteX: 380, facade: 'PLASTER',
    sky: 0x4a3b2c, darkness: 0.05, h: 90, startY: 72, windy: true, outro: 'sellsword_out',
    journal: 'A paid name comes off the roll, so no one on the river would sign her. The Exchequer hires the unlisted to collect. She took Pennick\'s wall for it, and a rider under a grey banner watched her do it.',
    bosses: [{ id: 'champion', intro: 'sellsword_champion', outro: 'sellsword_down' }],
    segments: [
      { kind: 'road', len: 40, scenery: [{ at: 8, key: 'scn_banner' }, { at: 18, key: 'scn_corpses' }, { at: 26, key: 'scn_cart' }, { at: 34, key: 'scn_grave' }], events: [{ at: 2, scene: 'sellsword_camp' }, { at: 20, wave: ['soldier'] }] },
      { kind: 'siege', len: 60, rise: 12, events: [
        { at: 1, checkpoint: true, rubble: true, scene: 'sellsword_ladder', omen: 'sellsword', rise: 0 },
        { at: 26, checkpoint: true, wave: ['soldier', 'hunter'] },
        { at: 46, wave: ['soldier', 'soldier', 'hunter'], hold: true },
      ] },
      { kind: 'arena', len: 44, open: true, events: [{ at: 0, checkpoint: true }] },
    ],
  },
  {
    id: 'reevesmen', part: 2, region: 'past', era: 'young', title: 'The Reeve\'s Men', blurb: 'a grey banner, a river and a chain', siteX: 470, facade: 'WOOD',
    sky: 0x4d5a4a, darkness: 0.1, h: 70, startY: 50, outro: 'reevesmen_out', after: { mood: { sky: 0x5c6b78 } },
    journal: 'Garrick Thane, Reeve of Drusk, beat her in front of his men and brought her home. He remembered the drawing. He had read the tally himself. Emeric Sael keeps Drusk\'s books, and he would not look at her.',
    bosses: [{ id: 'emeric', intro: 'reevesmen_emeric', outro: 'reevesmen_emeric_down' }, { id: 'thane', intro: 'reevesmen_thane', outro: 'reevesmen_thane_down' }],
    segments: [
      { kind: 'forest', len: 90, scenery: [{ at: 40, key: 'scn_banner' }], events: [
        { at: 2, scene: 'reevesmen_road' },
        { at: 26, wave: ['thug', 'thug'], omen: 'reevesmen', rise: 0 },
        { at: 60, wave: ['soldier', 'thug'], hold: true },
      ] },
      { kind: 'camp', len: 30, scenery: [{ at: 8, key: 'scn_banner' }, { at: 22, key: 'scn_banner' }], events: [{ at: 1, checkpoint: true }] },
      { kind: 'arena', len: 44, open: true, events: [{ at: 0, checkpoint: true }] },
    ],
  },
  {
    id: 'tower', part: 2, region: 'past', era: 'young', title: 'Harrow Keep', blurb: 'eleven years in arrears', siteX: 556, facade: 'CASTLE',
    sky: 0x1a1a2e, darkness: 0.5, h: 110, startY: 96, windy: true, weather: 'rain', outro: 'tower_out', after: { mood: { sky: 0x33354a } },
    journal: 'Lord Harrow had not paid in eleven years, and what was left of him had come up out of everything he owed. It could not find her in any book. It looked at Thane and said it would see him entered.',
    bosses: [{ id: 'harrow', intro: 'tower_harrow', outro: 'tower_harrow_down' }],
    segments: [
      { kind: 'hall', len: 24, events: [{ at: 4, scene: 'tower_enter' }, { at: 12, wave: ['soldier', 'guard'], hold: true }] },
      { kind: 'tower', len: 22, rise: 40, garrison: ['soldier', 'hunter', 'soldier', 'guard', 'hunter', 'soldier', 'guard'], events: [{ at: 1, checkpoint: true }] },
      { kind: 'hall', len: 14, events: [{ at: 2, checkpoint: true, scene: 'tower_bodies', omen: 'tower', rise: 0, mood: { sky: 0x2a0d12, dark: 0.35, weather: 'rain' } }] },
      { kind: 'arena', len: 48, open: true },
    ],
  },
  // ---------------- Part II, Batch B: The Rise ----------------
  {
    id: 'shepherd', part: 2, region: 'past', era: 'shepherd', title: 'The Clerk\'s Boy', blurb: 'Emeric, before she came home', siteX: 690, facade: 'WOOD',
    sky: 0x3c4750, darkness: 0.1, h: 70, startY: 50, outro: 'shepherd_out', after: { mood: { sky: 0x424c58 } },
    journal: 'Emeric Sael, eleven, found his sister\'s notch cut over someone else\'s on the drawing tally, and tore out the page. The wardens set dogs on him. Thane found him in the reeds, and told him to keep the page and never read it out.',
    segments: [
      { kind: 'road', len: 40, scenery: [{ at: 10, key: 'scn_sheep' }, { at: 18, key: 'scn_sheep' }, { at: 30, key: 'scn_cart' }], events: [{ at: 3, scene: 'shepherd_flock', omen: 'shepherd', rise: 0 }] },
      { kind: 'forest', len: 90, scenery: [{ at: 12, key: 'scn_sheep_dead' }, { at: 40, key: 'scn_deadtree' }], events: [
        { at: 2, checkpoint: true, scene: 'shepherd_hunt', wave: ['hound'], mood: { sky: 0x2c2a2a, dark: 0.22 } },
        { at: 30, wave: ['hound', 'hound'] },
        { at: 62, checkpoint: true, wave: ['soldier', 'hound'] },
      ] },
      { kind: 'road', len: 30, scenery: [{ at: 18, key: 'scn_corpses' }], events: [{ at: 10, scene: 'shepherd_thane', npc: 'npc_thane', npcOffset: 12, mood: { sky: 0x4a2a22, dark: 0.1 } }] },
    ],
  },
  {
    id: 'hundred', part: 2, region: 'past', era: 'young', title: 'The Weir', blurb: 'one way across, and she is standing in it', siteX: 770, facade: 'WOOD',
    sky: 0x3a2f2a, darkness: 0.16, h: 70, startY: 50, weather: 'ash', outro: 'hundred_out', after: { mood: { sky: 0x4c3e36 } },
    journal: 'The duchy\'s raiders came down the bank to open the weir in a flood year. She held the weir walk alone until the water dropped. Emeric came out for her body, and got her water instead.',
    segments: [
      { kind: 'forest', len: 34, scenery: [{ at: 20, key: 'scn_banner' }], events: [{ at: 3, scene: 'hundred_order', npc: 'npc_emeric', npcOffset: 10 }] },
      { kind: 'pass', len: 74, scenery: [{ at: 18, key: 'scn_deadtree' }, { at: 52, key: 'scn_deadtree' }], events: [
        { at: 22, checkpoint: true, scene: 'hundred_hold', omen: 'hundred', rise: 0, horde: { count: 100, pool: ['thug', 'soldier', 'soldier', 'hound', 'guard', 'hunter', 'soldier', 'guard', 'hound'], cap: 11, barLeft: 2, barRight: 71 } },
      ] },
      { kind: 'road', len: 24, scenery: [{ at: 6, key: 'scn_corpses' }, { at: 14, key: 'scn_corpses' }], events: [{ at: 4, scene: 'hundred_after', mood: { sky: 0x4a1e16, dark: 0.1 } }] },
    ],
  },
  {
    id: 'gorge', part: 2, region: 'past', era: 'young', title: 'The Gorge', blurb: 'two of them at the bottom of the river', siteX: 850, facade: 'WOOD',
    sky: 0x3a4148, darkness: 0.28, h: 80, startY: 40, weather: 'rain', outro: 'gorge_out', after: { mood: { sky: 0x3f4852, weather: 'rain' } },
    journal: 'The flood took her and Emeric down into the gorge. She carried him out, and told him she owed the Saels. His hand went to a waxed case in his coat, and came away again.',
    bosses: [{ id: 'corven', intro: 'gorge_corven', outro: 'gorge_corven_down' }],
    segments: [
      { kind: 'gorge', len: 90, scenery: [{ at: 14, key: 'scn_corpses' }], events: [
        { at: 2, scene: 'gorge_fall', allies: { texture: 'npc_emeric', mode: 'follow', hp: 150, n: 1 } },
        { at: 24, wave: ['soldier', 'hound'], omen: 'gorge', rise: 0 },
        { at: 60, checkpoint: true, wave: ['soldier', 'hunter', 'hound'] },
      ] },
      { kind: 'gorge', len: 70, events: [
        { at: 2, checkpoint: true, scene: 'gorge_fire' },
        { at: 30, wave: ['soldier', 'soldier', 'hound'], hold: true },
      ] },
      { kind: 'arena', len: 44, open: true, events: [{ at: 0, checkpoint: true }] },
    ],
  },
  {
    id: 'garden', part: 2, region: 'past', era: 'young', title: 'The Assessor\'s Garden', blurb: 'lamplight, a bell, and a fishpond', siteX: 930, facade: 'CASTLE', backdrop: 'city',
    sky: 0x0a0d18, darkness: 0.66, h: 70, startY: 50, outro: 'garden_out', after: { mood: { sky: 0x2c303c } },
    journal: 'The Assay Office sent Aldous to rate Drusk. Thane sent her to give him an accident with his fishpond. His son saw her face. She put a finger to her lips and let him run.',
    segments: [
      { kind: 'rooftops', len: 70, events: [{ at: 2, scene: 'garden_order', bell: ['guard', 'soldier', 'hunter'] }, { at: 20, wave: ['hunter'] }, { at: 46, wave: ['soldier'] }] },
      { kind: 'garden', len: 80, scenery: [{ at: 22, key: 'scn_fountain' }, { at: 58, key: 'scn_palace' }], events: [
        { at: 2, checkpoint: true, wave: ['guard', 'soldier'], omen: 'garden', rise: 0 },
        { at: 26, wave: ['soldier', 'soldier'] },
        { at: 44, scene: 'garden_duke', npc: 'npc_duke', npcOffset: 10, vanish: 'npc_duke', mood: { sky: 0x1a0a10, dark: 0.72 } },
        { at: 62, scene: 'garden_child', npc: 'npc_boy', npcOffset: 6, vanish: 'npc_boy' },
      ] },
    ],
  },
  {
    id: 'fountain', part: 2, region: 'past', era: 'young', title: 'The Fountain', blurb: 'the night Drusk was rated clear', siteX: 1000, facade: 'CASTLE', backdrop: 'city',
    sky: 0x121626, darkness: 0.5, h: 70, startY: 50, weather: 'snow', outro: 'fountain_out', after: { mood: { sky: 0x2a2f3e } },
    journal: 'Drusk was rated clear, and feasted. Emeric found her at the fountain where the drawing is held, and almost asked whether she would want to know if the tally had been wrong. She said Lene\'s name out loud, three times.',
    segments: [
      { kind: 'garden', len: 60, scenery: [{ at: 22, key: 'scn_palace' }], events: [{ at: 3, scene: 'fountain_feast' }, { at: 30, omen: 'fountain', rise: 0 }] },
      { kind: 'garden', len: 50, scenery: [{ at: 26, key: 'scn_fountain' }], events: [{ at: 20, scene: 'fountain_words', npc: 'npc_thane', npcOffset: 8, vanish: 'npc_thane' }] },
    ],
  },
  {
    id: 'dolmen', part: 2, region: 'past', era: 'young', title: 'The Siege of Drusk', blurb: 'the duchy comes over the walls', siteX: 1080, facade: 'CASTLE',
    sky: 0x4a3322, darkness: 0.14, h: 90, startY: 72, windy: true, weather: 'ash', outro: 'dolmen_out', after: { ruin: true, mood: { sky: 0x4f3a2c, weather: 'ash' } },
    journal: 'The duchy came over Drusk\'s walls, and General Vasht fell to her. Half the lower town died for him. Out on the plain the duchy\'s army did not move. It only waited.',
    bosses: [{ id: 'vasht', intro: 'dolmen_vasht', outro: 'dolmen_vasht_down' }],
    segments: [
      { kind: 'forest', len: 70, scenery: [{ at: 10, key: 'scn_banner' }, { at: 30, key: 'scn_corpses' }, { at: 42, key: 'scn_banner' }, { at: 56, key: 'scn_impaled' }, { at: 62, key: 'scn_impaled' }], events: [
        { at: 3, scene: 'dolmen_charge', allies: { texture: 'npc_drusker', mode: 'fight', hp: 70, n: 7 } },
        { at: 18, wave: ['soldier', 'soldier', 'hunter'] },
        { at: 42, wave: ['soldier', 'guard', 'hunter', 'soldier'], hold: true },
      ] },
      { kind: 'siege', len: 80, rise: 12, scenery: [{ at: 6, key: 'scn_corpses' }], events: [
        { at: 1, checkpoint: true, rubble: true, omen: 'dolmen', rise: 0 },
        { at: 24, checkpoint: true, wave: ['guard', 'hunter', 'soldier'] },
        { at: 50, wave: ['guard', 'guard', 'hunter'], hold: true },
      ] },
      { kind: 'arena', len: 56, open: true, events: [{ at: 0, checkpoint: true, dismiss: true }] },
    ],
  },
  {
    id: 'burning', part: 2, region: 'past', era: 'young', title: 'The Counting Tower', blurb: 'a hundred years of receipts, and the lamp oil', siteX: 1160, facade: 'CASTLE', backdrop: 'none',
    sky: 0x0c0a12, darkness: 0.55, h: 70, startY: 50, outro: 'burning_out', after: { ruin: true, mood: { sky: 0x3a2020, weather: 'ash' } },
    journal: 'The duchy\'s men were carrying Drusk\'s tallies out through the drain. Thane had her fire the oil in the cellar, with Drusk\'s own clerks still upstairs. Now Drusk had paid the river for a hundred years, and had nothing to show it.',
    segments: [
      { kind: 'hall', len: 40, events: [{ at: 3, scene: 'burning_plot', npc: 'npc_thane', npcOffset: 8, wave: ['guard'] }, { at: 26, omen: 'burning', rise: 0 }] },
      { kind: 'cellar', len: 60, events: [
        { at: 4, checkpoint: true, scene: 'burning_light', goal: 3, goalScene: 'burning_lit', open: true, front: true, blaze: 14, mood: { sky: 0x4a1208, dark: 0.2, weather: 'ash' } },
      ] },
      { kind: 'hall', len: 50, events: [{ at: 40, endFront: true }] },
    ],
  },
  {
    id: 'snow', part: 2, region: 'past', era: 'young', title: 'The Ice Bridge', blurb: 'one blade to one, for the crossing', siteX: 1240, facade: 'WOOD',
    sky: 0x2c3442, darkness: 0.28, h: 70, startY: 50, weather: 'snow', outro: 'snow_out', after: { mood: { sky: 0x39414e, weather: 'snow' } },
    journal: 'Brannoc, the duchy\'s champion, held the frozen river for three days. She broke his sword, and hers, and he walked back over the ice to wait for the thaw. Thane sent her to the hills to have something made that would not break.',
    bosses: [{ id: 'thane_true', intro: 'snow_thane', outro: 'snow_thane_down' }],
    segments: [
      { kind: 'forest', len: 60, scenery: [{ at: 34, key: 'scn_banner' }], events: [{ at: 3, scene: 'snow_leaving', omen: 'snow', rise: 0 }] },
      { kind: 'arena', len: 48, open: true, events: [{ at: 0, checkpoint: true }] },
      { kind: 'road', len: 20 },
    ],
  },
  // ---------------- Part II, Batch C: The Calling ----------------
  {
    id: 'ayear', part: 2, region: 'past', era: 'young', title: 'A Year', blurb: 'Bram\'s forge, cutting ore and owing no one', siteX: 1320, facade: 'WOOD',
    sky: 0x4b5460, darkness: 0.08, h: 80, startY: 50, outro: 'ayear_out', after: { mood: { sky: 0x3f4852 } },
    journal: 'A year at Old Bram\'s forge, and a long notched blade on the bench that was not finished. Then a rider came: the river had drowned the duchy on the ice, in winter, Thane was Chancellor, and the river wanted paying every week.',
    segments: [
      { kind: 'road', len: 30, scenery: [{ at: 12, key: 'scn_cart' }, { at: 24, key: 'scn_deadtree' }], events: [{ at: 3, scene: 'ayear_road' }] },
      { kind: 'smithy', len: 44, scenery: [{ at: 15, key: 'scn_anvil' }], events: [
        { at: 2, npc: 'npc_nell', npcOffset: 18 },
        { at: 3, checkpoint: true, scene: 'ayear_bram', npc: 'npc_bram', npcOffset: 10 },
        { at: 34, omen: 'ayear', rise: 0 },
      ] },
      { kind: 'mine', len: 110, events: [
        { at: 2, checkpoint: true, scene: 'ayear_mine', wave: ['thug', 'thug', 'hunter'] },
        { at: 34, wave: ['thug', 'soldier', 'soldier'] },
        { at: 60, checkpoint: true, wave: ['soldier', 'hunter', 'thug'] },
        { at: 88, wave: ['soldier', 'soldier', 'thug', 'thug'], hold: true },
      ] },
      { kind: 'smithy', len: 50, scenery: [{ at: 15, key: 'scn_anvil' }, { at: 38, key: 'scn_corpses' }], events: [
        { at: 2, checkpoint: true, scene: 'ayear_raid', blaze: 10, mood: { sky: 0x4a2418, dark: 0.12, weather: 'ash' } },
        { at: 8, wave: ['soldier', 'soldier', 'thug', 'hunter', 'guard'], hold: true },
        { at: 44, scene: 'ayear_rider', npc: 'npc_drusker', npcOffset: 4 },
      ] },
    ],
  },
  {
    id: 'waterstairs', part: 2, region: 'past', era: 'thane', title: 'The Water-Stairs', blurb: 'Garrick Thane, the last night before the thaw', siteX: 1400, facade: 'CASTLE', backdrop: 'none',
    sky: 0x100c14, darkness: 0.45, h: 80, startY: 40, outro: 'cell_out',
    journal: 'Under the tollhouse there are stairs down into the riverbed. Thane went down them alone and borrowed the next hundred years of Drusk\'s tithes from the Reckoner, to drown the duchy on the ice. He came up with his hair the colour of silt.',
    segments: [
      { kind: 'hall', len: 46, events: [
        { at: 3, scene: 'cell_morning' },
        { at: 18, scene: 'cell_king', npc: 'npc_king', npcOffset: 9, vanish: 'npc_king', becomes: 'irons', mood: { sky: 0x0a070c, dark: 0.55 } },
      ] },
      { kind: 'cells', len: 70, scenery: [{ at: 28, key: 'scn_corpses' }], events: [
        { at: 2, checkpoint: true, scene: 'cell_irons' },
        { at: 24, omen: 'waterstairs', rise: 0 },
        { at: 48, scene: 'cell_tally' },
      ] },
      { kind: 'cells', len: 36, events: [
        { at: 2, checkpoint: true, scene: 'cell_year', becomes: 'wreck', mood: { sky: 0x050305, dark: 0.68 } },
      ] },
    ],
  },
  {
    id: 'outlaw', part: 2, region: 'past', era: 'commander', title: 'The Ledger-House', blurb: 'Emeric, keeping the roll', siteX: 1480, facade: 'WOOD',
    sky: 0x0e1118, darkness: 0.5, h: 70, startY: 50, weather: 'rain', outro: 'outlaw_out', after: { ruin: true, mood: { sky: 0x2f3036, weather: 'rain' } },
    journal: 'Drusk starved paying the interest, and every week the river sent something up to collect. Emeric kept the roll: a hundred and eighteen, then a hundred and four. Then she came back.',
    segments: [
      { kind: 'camp', len: 66, scenery: [{ at: 10, key: 'scn_banner' }, { at: 54, key: 'scn_grave' }], events: [
        { at: 3, scene: 'outlaw_camp', allies: { texture: 'npc_drusker', mode: 'fight', hp: 60, n: 5 } },
        { at: 16, omen: 'outlaw', rise: 0 },
        { at: 34, scene: 'outlaw_raid', blaze: 16, wave: ['houndknight', 'hound', 'hound'], mood: { sky: 0x3a1408, dark: 0.3, weather: 'rain' } },
      ] },
      { kind: 'forest', len: 130, scenery: [{ at: 30, key: 'scn_corpses' }, { at: 62, key: 'scn_impaled' }, { at: 96, key: 'scn_corpses' }], events: [
        { at: 2, checkpoint: true, wave: ['hound', 'hound', 'hound'] },
        { at: 32, checkpoint: true, wave: ['houndknight', 'hunter', 'hound'] },
        { at: 62, wave: ['houndknight', 'houndknight', 'hunter'] },
        { at: 92, checkpoint: true, wave: ['houndknight', 'houndknight', 'hound', 'hound'], hold: true },
      ] },
      { kind: 'road', len: 30, events: [{ at: 8, scene: 'outlaw_ysra', npc: 'young_ysra', npcOffset: 9 }] },
    ],
  },
  {
    id: 'foreclosure', part: 2, region: 'past', era: 'young', title: 'The Foreclosure', blurb: 'what is taken back, they keep down here', siteX: 1560, facade: 'SEWER', backdrop: 'none',
    sky: 0x05080a, darkness: 0.7, h: 90, startY: 40, ambient: ['eel'], ambientCap: 2, outro: 'foreclosure_out',
    journal: 'The river took her mother for a fault in her sticks. Ysra went down the water-stairs and brought her out with no voice. Her mother drew on the back of her hand: a notch, and another cut across it.',
    segments: [
      { kind: 'sewer', len: 64, events: [{ at: 3, scene: 'foreclosure_drain' }, { at: 34, wave: ['slime', 'crawler'] }] },
      { kind: 'dungeon', len: 66, events: [
        { at: 2, checkpoint: true, scene: 'foreclosure_cells', wave: ['guard', 'soldier'], omen: 'foreclosure', rise: 0 },
        { at: 38, wave: ['guard', 'houndknight', 'hunter'] },
      ] },
      { kind: 'cells', len: 46, scenery: [{ at: 18, key: 'scn_corpses' }], events: [
        { at: 2, checkpoint: true },
        { at: 28, scene: 'foreclosure_found', npc: 'npc_wreck', npcOffset: 7, vanish: 'npc_wreck' },
        { at: 41, allies: { texture: 'npc_wreck', mode: 'follow', hp: 130, n: 1 } },
      ] },
      { kind: 'hall', len: 96, events: [
        { at: 2, checkpoint: true, scene: 'foreclosure_up', wave: ['guard', 'houndknight'] },
        { at: 30, wave: ['guard', 'hunter', 'houndknight'] },
        { at: 60, checkpoint: true, wave: ['guard', 'guard', 'hunter', 'houndknight'], hold: true },
      ] },
      { kind: 'road', len: 16 },
    ],
  },
  {
    id: 'varrick', part: 2, region: 'past', era: 'young', title: 'The Bailiff', blurb: 'the river\'s first bailiff, coming up the road', siteX: 1640, facade: 'WOOD',
    sky: 0x0f1014, darkness: 0.42, h: 70, startY: 50, outro: 'hound_out', after: { mood: { sky: 0x24262e } },
    journal: 'Varrick, the river\'s first bailiff, came up the road after the cart. Something worse picked it up and closed its hand. A woman reading silt told her the loan would be called at noon, and that she would not listen.',
    bosses: [{ id: 'varrick', intro: 'hound_varrick', outro: 'hound_varrick_down' }, { id: 'forfeit', intro: 'hound_forfeit', outro: 'hound_forfeit_down' }],
    segments: [
      { kind: 'forest', len: 74, scenery: [{ at: 8, key: 'scn_cart' }, { at: 44, key: 'scn_impaled' }], events: [
        { at: 3, scene: 'hound_road', allies: { texture: 'npc_drusker', mode: 'fight', hp: 70, n: 5 } },
        { at: 24, wave: ['houndknight', 'hound', 'hound'] },
        { at: 46, checkpoint: true, wave: ['houndknight', 'houndknight', 'hunter', 'hound'], omen: 'varrick', rise: 0 },
      ] },
      { kind: 'arena', len: 54, open: true, events: [{ at: 0, checkpoint: true, dismiss: true }] },
      { kind: 'road', len: 30, events: [{ at: 8, scene: 'hound_surveyor', npc: 'npc_surveyor', npcOffset: 8, vanish: 'npc_surveyor', mood: { sky: 0x17181f, dark: 0.5 } }] },
    ],
  },
  {
    id: 'calling', part: 2, region: 'past', era: 'young', title: 'The Calling', blurb: 'a clear day, on a bridge, with everyone she knows', siteX: 1720, facade: 'WOOD',
    sky: 0x56606c, darkness: 0.05, h: 120, startY: 30, outro: 'calling_out', after: { ruin: true, mood: { sky: 0x2a0d12, dark: 0.3, weather: 'ash' } },
    journal: 'At noon the river came up over the road. Thane entered Drusk as forfeit, every name, and walked. The bailiffs read Emeric aloud like a ledger. Ysra was paid, and not collectable, so they kept her to watch.',
    segments: [
      { kind: 'road', len: 40, scenery: [{ at: 7, key: 'scn_cart' }, { at: 30, key: 'scn_banner' }], events: [
        { at: 3, scene: 'calling_wagon', allies: { texture: 'npc_drusker', mode: 'fight', hp: 70, n: 8 } },
        { at: 16, omen: 'calling', rise: 0 },
        { at: 28, scene: 'calling_dark', mood: { sky: 0x4a0d18, dark: 0.32, weather: 'ash' } },
      ] },
      { kind: 'descent', len: 50, rise: 15, events: [
        { at: 2, checkpoint: true, scene: 'calling_opens', wave: ['spawn', 'spawn', 'crawler'] },
        { at: 26, wave: ['gnawer', 'gnawer', 'spawn', 'shade'] },
      ] },
      { kind: 'slaughter', len: 74, scenery: [{ at: 12, key: 'scn_corpses' }, { at: 34, key: 'scn_impaled' }, { at: 56, key: 'scn_corpses' }], events: [
        { at: 20, checkpoint: true, scene: 'calling_slaughter', horde: { count: 60, pool: ['spawn', 'gnawer', 'gnawer', 'shade', 'crawler', 'gnawer', 'shade'], cap: 11, barLeft: 2, barRight: 71, label: 'They are collecting Drusk. Stay alive.' } },
      ] },
      { kind: 'descent', len: 30, rise: 9, events: [{ at: 1, checkpoint: true, scene: 'calling_quiet', dismiss: true }] },
      { kind: 'dais', len: 56, events: [
        { at: 2, npc: 'npc_reckoner', npcOffset: 28 },
        { at: 2, npc: 'npc_bailiff_tall', npcOffset: 22 },
        { at: 2, npc: 'npc_bailiff_small', npcOffset: 32 },
        { at: 2, npc: 'npc_bailiff_old', npcOffset: 38 },
        { at: 2, npc: 'npc_chancellor', npcOffset: 34 },
        { at: 2, npc: 'npc_emeric', npcOffset: 16 },
        { at: 14, checkpoint: true, scene: 'calling_rite', open: true, vanish: 'npc_emeric', becomes: 'stump', mood: { sky: 0x1a0308, dark: 0.45 } },
      ] },
      { kind: 'descent', len: 64, rise: 12, events: [
        { at: 1, checkpoint: true, scene: 'calling_flight', rubble: true, allies: { texture: 'npc_emeric', mode: 'follow', hp: 220, n: 1 } },
        { at: 30, wave: ['shade', 'gnawer', 'gnawer', 'spawn'] },
      ] },
    ],
  },
  {
    id: 'forge', part: 2, region: 'past', era: 'stump', title: 'The Forge', blurb: 'the reading is not finished', siteX: 1800, facade: 'WOOD',
    sky: 0x2a2f38, darkness: 0.3, h: 80, startY: 50, weather: 'ash', outro: 'forge_out', endsPart: true, after: { mood: { sky: 0x2a2a30, weather: 'ash' } },
    journal: 'Bram set her arm and strapped a crossbow to it. She took the Long Tally off the bench, and when the river came for Emeric in the night she was waiting. She left him with Nell, and went east.',
    segments: [
      { kind: 'road', len: 30, scenery: [{ at: 22, key: 'scn_grave' }], events: [{ at: 3, scene: 'forge_wake' }] },
      { kind: 'smithy', len: 46, scenery: [{ at: 15, key: 'scn_anvil' }], events: [
        { at: 2, npc: 'npc_emeric', npcOffset: 18 },
        { at: 3, checkpoint: true, scene: 'forge_bram', npc: 'npc_bram', npcOffset: 10 },
        { at: 26, omen: 'forge', rise: 0 },
        { at: 36, scene: 'forge_night', wave: ['shade', 'spawn', 'shade'], hold: true, mood: { sky: 0x12141c, dark: 0.55 } },
      ] },
      { kind: 'mine', len: 54, events: [
        { at: 2, checkpoint: true, wave: ['shade', 'crawler'] },
        { at: 30, scene: 'forge_blade', becomes: 'black', mood: { sky: 0x1a0d10, dark: 0.45 } },
      ] },
      { kind: 'pass', len: 66, scenery: [{ at: 16, key: 'scn_deadtree' }], events: [
        { at: 10, checkpoint: true, scene: 'forge_come', horde: { count: 45, pool: ['shade', 'gnawer', 'gnawer', 'crawler', 'shade', 'gnawer'], cap: 11, barLeft: 2, barRight: 63, label: 'Let them come.' } },
      ] },
      { kind: 'road', len: 28, events: [{ at: 8, scene: 'forge_leave', npc: 'npc_nell', npcOffset: 8, vanish: 'npc_nell', mood: { sky: 0x3a3538, dark: 0.12 } }] },
    ],
  },
  // ---------------- Part III, Batch A: The Road to the Capital ----------------
  {
    id: 'hillgraves', part: 3, region: 'road', era: 'black', title: 'The Hill of Graves', blurb: 'the way back to the forge', siteX: 690, facade: 'WOOD',
    sky: 0x2e333c, darkness: 0.3, h: 70, startY: 50, outro: 'hill_out', after: { mood: { sky: 0x34363e } },
    journal: 'Bram is dead, and Nell has pushed a notched stick into the hill for every name on Drusk\'s roll. Emeric walked away in the night toward the capital, still counting. The river came up the hill looking for him, and she held it.',
    segments: [
      { kind: 'road', len: 30, scenery: [{ at: 16, key: 'scn_cart' }], events: [{ at: 3, scene: 'hill_road' }] },
      { kind: 'smithy', len: 44, scenery: [{ at: 15, key: 'scn_anvil' }, { at: 36, key: 'scn_grave' }], events: [
        { at: 2, npc: 'npc_nell', npcOffset: 12 },
        { at: 3, checkpoint: true, scene: 'hill_nell' },
        { at: 30, omen: 'hillgraves', rise: 0 },
      ] },
      { kind: 'hill', len: 66, scenery: [{ at: 8, key: 'scn_swords' }, { at: 20, key: 'scn_swords' }, { at: 33, key: 'scn_swords' }, { at: 46, key: 'scn_swords' }, { at: 58, key: 'scn_swords' }], events: [
        { at: 14, checkpoint: true, scene: 'hill_night', mood: { sky: 0x0d0f16, dark: 0.5 }, horde: { count: 34, pool: ['shade', 'crawler', 'gnawer', 'shade', 'gnawer'], cap: 10, barLeft: 2, barRight: 63, label: 'They came for the clerk. Hold the hill.' } },
      ] },
      { kind: 'road', len: 20, events: [{ at: 6, scene: 'hill_dawn', mood: { sky: 0x4a4038, dark: 0.1 } }] },
    ],
  },
  {
    id: 'mothwood', part: 3, region: 'road', era: 'black', title: 'The Moth Wood', blurb: 'a wood that eats what is written', siteX: 770, facade: 'WOOD',
    sky: 0x20261f, darkness: 0.78, haze: 0x3b4238, h: 70, startY: 50, ambient: ['paleflock'], ambientCap: 3, outro: 'moth_out', after: { mood: { sky: 0x2e3530 } },
    journal: 'Paper-moths have eaten the roll of a whole village, and Ashby has gone off every book on the river. Pell greeted them like family. They could not read themselves any more.',
    segments: [
      { kind: 'forest', len: 70, webs: true, scenery: [{ at: 18, key: 'scn_cart' }], events: [{ at: 3, scene: 'moth_edge' }, { at: 30, wave: ['paleflock', 'paleflock'], omen: 'mothwood', rise: 0 }] },
      { kind: 'forest', len: 80, webs: true, scenery: [{ at: 26, key: 'scn_corpses' }], events: [
        { at: 2, checkpoint: true, scene: 'moth_kin', wave: ['paleflock', 'paleflock', 'crawler'] },
        { at: 44, wave: ['paleflock', 'paleflock', 'paleflock'] },
      ] },
      { kind: 'forest', len: 60, webs: true, events: [
        { at: 2, checkpoint: true, wave: ['paleflock', 'crawler', 'paleflock'] },
        { at: 36, wave: ['paleflock', 'paleflock', 'crawler', 'crawler'], hold: true },
      ] },
    ],
  },
  {
    id: 'thenest', part: 3, region: 'road', era: 'black', title: 'The Nest', blurb: 'where the unrecorded hide', siteX: 850, facade: 'WOOD', backdrop: 'none',
    sky: 0x120f0b, darkness: 0.55, h: 110, startY: 96, outro: 'nest_out',
    journal: 'Inside the great tree, people are wrapped in pages with the names cut out, so that no drawing can find them. She cut down the ones who still had faces.',
    segments: [
      { kind: 'nest', len: 50, events: [{ at: 3, scene: 'nest_foot' }, { at: 22, wave: ['paleflock', 'crawler'], omen: 'thenest', rise: 0 }] },
      { kind: 'tower', bough: true, len: 22, rise: 40, garrison: ['crawler', 'paleflock', 'crawler', 'paleflock', 'crawler', 'paleflock', 'crawler'], events: [{ at: 1, checkpoint: true }] },
      { kind: 'nest', len: 60, events: [
        { at: 2, checkpoint: true, scene: 'nest_cocoons', wave: ['paleflock', 'paleflock', 'gnawer'] },
        { at: 36, wave: ['paleflock', 'gnawer', 'paleflock', 'crawler'], hold: true },
      ] },
    ],
  },
  {
    id: 'almoner', part: 3, region: 'road', era: 'black', title: 'The Almoner', blurb: 'someone has to be the mother of all this', siteX: 930, facade: 'WOOD',
    sky: 0x1e2028, darkness: 0.35, h: 70, startY: 50, outro: 'almoner_out', after: { ruin: true, mood: { sky: 0x3a3a3e } },
    journal: 'The Almoner bought children\'s names from their mothers and sold them to the Assay Office, to pay her own tithe and keep them by her. Her purse was full of receipts: RECEIVED, ONE NAME.',
    bosses: [{ id: 'almoner', intro: 'almoner_meet', outro: 'almoner_down' }],
    segments: [
      { kind: 'forest', len: 40, webs: true, events: [{ at: 3, scene: 'almoner_clearing', wave: ['paleflock', 'paleflock'], omen: 'almoner', rise: 0 }] },
      { kind: 'arena', len: 56, open: true, events: [{ at: 0, checkpoint: true }] },
      { kind: 'road', len: 16 },
    ],
  },
  {
    id: 'survey', part: 3, region: 'road', era: 'black', title: 'The Surveyor', blurb: 'a silt-reader, and a powder store', siteX: 1010, facade: 'WOOD',
    sky: 0x23262e, darkness: 0.34, h: 70, startY: 50, outro: 'survey_out',
    journal: 'The Surveyor warned her the Assay Office would fail before the summer was out. Hedra, who reads silt without a licence, showed her that the flood stones are the river\'s receipts, and that a paid woman can spend the credit. Fire first.',
    segments: [
      { kind: 'forest', len: 36, events: [{ at: 8, scene: 'survey_surveyor', npc: 'npc_surveyor', npcOffset: 8, vanish: 'npc_surveyor' }] },
      { kind: 'camp', len: 66, events: [
        { at: 4, checkpoint: true, scene: 'survey_hedra', npc: 'npc_hedra', npcOffset: 9, vanish: 'npc_hedra', learn: 'fire', omen: 'survey', rise: 0 },
        { at: 30, scene: 'survey_lesson', allies: { texture: 'npc_hedra', mode: 'cast', hp: 90, n: 1 } },
        { at: 36, wave: ['thug', 'thug', 'soldier'] },
      ] },
      { kind: 'cellar', len: 46, events: [
        { at: 2, checkpoint: true, scene: 'survey_cellar', goal: 2, goalScene: 'survey_lit', open: true, wave: ['thug', 'soldier'] },
      ] },
      { kind: 'road', len: 24, events: [{ at: 6, wave: ['soldier', 'hunter', 'thug'] }] },
    ],
  },
  // ---------------- Part III, Batch B: The Holy See ----------------
  {
    id: 'assayguard', part: 3, region: 'road', era: 'black', title: 'The Assay Guard', blurb: 'white riders with scales on their shoulders', siteX: 1090, facade: 'WOOD',
    sky: 0x454a52, darkness: 0.1, h: 80, startY: 50, windy: true, outro: 'chain_out', after: { mood: { sky: 0x4a4c50 } },
    journal: 'Ansa Verel, whose family owns half the debt paper on the Drusk, came with the Assay Guard to take back Pell as stolen property. Sett fell, and the river came up the moor drains at sundown, and the Guard broke.',
    bosses: [{ id: 'sett', intro: 'chain_sett', outro: 'chain_sett_down' }],
    segments: [
      { kind: 'road', len: 34, scenery: [{ at: 14, key: 'scn_banner' }, { at: 26, key: 'scn_gibbet' }], events: [{ at: 3, scene: 'chain_moor', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } }] },
      { kind: 'forest', len: 90, scenery: [{ at: 40, key: 'scn_banner' }, { at: 70, key: 'scn_impaled' }], events: [
        { at: 4, checkpoint: true, wave: ['assayguard', 'soldier'] },
        { at: 32, checkpoint: true, scene: 'chain_wind', learn: 'wind' },
        { at: 40, wave: ['assayguard', 'hunter', 'soldier'] },
        { at: 68, wave: ['assayguard', 'assayguard', 'hunter'], hold: true },
      ] },
      { kind: 'arena', len: 54, open: true, events: [{ at: 0, checkpoint: true }] },
      { kind: 'road', len: 16 },
    ],
  },
  {
    id: 'onecount', part: 3, region: 'road', era: 'lost', title: 'One. One. One.', blurb: 'three weeks earlier, a man who counts', siteX: 1170, facade: 'WOOD',
    sky: 0x4a4038, darkness: 0.14, h: 70, startY: 50, weather: 'ash', outro: 'one_out',
    journal: 'Emeric walked to the capital among the debtors, counting. Mab fed him and kept his pebble. The White Hoods knew him from the Calling, and took him below.',
    segments: [
      { kind: 'road', len: 26, scenery: [{ at: 12, key: 'scn_pilgrims' }], events: [{ at: 3, scene: 'one_walk' }] },
      { kind: 'crowd', len: 96, scenery: [{ at: 14, key: 'scn_pilgrims' }, { at: 42, key: 'scn_pilgrims' }, { at: 72, key: 'scn_cross' }], events: [
        { at: 4, checkpoint: true, scene: 'one_hide' },
        { at: 22, wave: ['soldier'], omen: 'onecount', rise: 0 },
        { at: 52, checkpoint: true, wave: ['soldier', 'soldier'] },
      ] },
      { kind: 'crowd', len: 74, scenery: [{ at: 20, key: 'scn_pilgrims' }, { at: 54, key: 'scn_pyre' }], events: [
        { at: 4, checkpoint: true, scene: 'one_mab', npc: 'npc_mab', npcOffset: 8, vanish: 'npc_mab' },
        { at: 30, wave: ['assayguard'] },
        { at: 58, scene: 'one_hoods', npc: 'npc_cultist', npcOffset: 9 },
      ] },
    ],
  },
  {
    id: 'stair', part: 3, region: 'road', era: 'black', title: 'The Stair of Penitents', blurb: 'debtors climbing the counting-house on their knees', siteX: 1250, facade: 'PLASTER', backdrop: 'city',
    sky: 0x3a3428, darkness: 0.2, h: 80, startY: 56, weather: 'ash', ambient: ['rat'], ambientCap: 3, outro: 'stair_out', after: { ruin: true, mood: { sky: 0x3f3a2e, weather: 'ash' } },
    journal: 'The capital is starving at the foot of the Assay Office, waiting for a Jubilee. The penitents climb its stair with their tallies round their necks, and they came at her because she wears a collector\'s coat.',
    segments: [
      { kind: 'crowd', len: 50, scenery: [{ at: 12, key: 'scn_pilgrims' }, { at: 34, key: 'scn_corpses' }], events: [{ at: 3, scene: 'stair_gate', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } }, { at: 28, wave: ['rat', 'rat', 'penitent'], omen: 'stair', rise: 0 }] },
      { kind: 'street', len: 90, scenery: [{ at: 14, key: 'scn_gibbet' }, { at: 44, key: 'scn_cross' }, { at: 70, key: 'scn_pyre' }], events: [
        { at: 2, checkpoint: true, scene: 'stair_street', bell: ['penitent', 'penitent', 'penitent', 'penitent', 'hunter'] },
        { at: 18, wave: ['penitent', 'penitent', 'rat', 'rat'] },
        { at: 56, wave: ['penitent', 'soldier', 'penitent', 'hunter'] },
      ] },
      { kind: 'rooftops', len: 84, events: [{ at: 2, checkpoint: true, wave: ['hunter', 'rat'] }, { at: 44, wave: ['hunter', 'assayguard'] }] },
      { kind: 'square', len: 60, scenery: [{ at: 12, key: 'scn_pyre' }, { at: 26, key: 'scn_tollbeam' }, { at: 48, key: 'scn_pyre' }], events: [
        { at: 4, checkpoint: true, scene: 'stair_mob', wave: ['penitent', 'penitent', 'penitent', 'assayguard', 'penitent', 'hunter'], hold: true },
      ] },
    ],
  },
  {
    id: 'vault', part: 3, region: 'road', era: 'black', title: 'The Vault', blurb: 'every door has a slate with a name and a sum', siteX: 1330, facade: 'CASTLE', backdrop: 'none',
    sky: 0x0c0a0e, darkness: 0.6, h: 80, startY: 40, outro: 'conf_out',
    journal: 'Under the Chief Assayer\'s house is the Vault, where debtors are kept until they are weighed. She learned water there, and broke every lock, and the Assayer smiled and fired the channels behind her.',
    segments: [
      { kind: 'dungeon', len: 70, events: [
        { at: 3, scene: 'conf_water', learn: 'water', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 30, wave: ['assayguard', 'hunter'], omen: 'vault', rise: 0 },
      ] },
      { kind: 'cells', len: 72, scenery: [{ at: 22, key: 'scn_corpses' }, { at: 50, key: 'scn_impaled' }], events: [
        { at: 2, checkpoint: true, wave: ['assayguard', 'soldier'] },
        { at: 34, scene: 'conf_cells', allies: { texture: 'npc_prisoner', mode: 'fight', hp: 45, n: 4 } },
        { at: 44, wave: ['assayguard', 'assayguard', 'hunter'] },
      ] },
      { kind: 'hall', len: 60, events: [
        { at: 4, checkpoint: true, scene: 'conf_assayer', npc: 'npc_assayer', npcOffset: 12, vanish: 'npc_assayer', front: true, blaze: 8, mood: { sky: 0x3a1208, dark: 0.3, weather: 'ash' } },
        { at: 24, wave: ['assayguard', 'soldier', 'soldier'] },
        { at: 54, endFront: true },
      ] },
    ],
  },
  {
    id: 'accounts', part: 3, region: 'road', era: 'black', title: 'The Mass of Accounts', blurb: 'they pay double to be first in line', siteX: 1410, facade: 'SEWER', backdrop: 'none',
    sky: 0x0a0608, darkness: 0.62, h: 110, startY: 44, outro: 'mass_out', after: { mood: { sky: 0x2e2a2a, weather: 'ash' } },
    journal: 'Below the Vault, the Mass of Accounts had made Emeric their Holy Witness, because he was read aloud at the Calling and left standing. She told him she knew about Lene, and carried him out through the fire.',
    segments: [
      { kind: 'mine', len: 96, events: [
        { at: 3, scene: 'mass_down', bell: ['cultist', 'cultist', 'cultist'], allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 28, wave: ['cultist', 'rat'], omen: 'accounts', rise: 0 },
        { at: 60, checkpoint: true, wave: ['cultist', 'cultist'] },
      ] },
      { kind: 'dais', len: 56, events: [
        { at: 2, npc: 'npc_cultist', npcOffset: 12 },
        { at: 2, npc: 'npc_emeric', npcOffset: 34 },
        { at: 14, checkpoint: true, scene: 'mass_rite', open: true, vanish: 'npc_emeric', wave: ['cultist', 'cultist', 'cultist'], mood: { sky: 0x3a0d10, dark: 0.34, weather: 'ash' } },
      ] },
      { kind: 'mine', len: 110, events: [
        { at: 2, checkpoint: true, scene: 'mass_flight', front: true, blaze: 10, allies: { texture: 'npc_emeric', mode: 'follow', hp: 200, n: 1 } },
        { at: 34, wave: ['cultist', 'cultist', 'rat'] },
        { at: 72, wave: ['cultist', 'gnawer', 'cultist'] },
        { at: 100, endFront: true },
      ] },
    ],
  },
  // ---------------- Part III, Batch C: The Tower ----------------
  {
    id: 'ledgertower', part: 3, region: 'road', era: 'black', title: 'The Tower of Ledgers', blurb: 'the Office is open, and there is no Jubilee in it', siteX: 1490, facade: 'CASTLE', backdrop: 'city',
    sky: 0x2a2420, darkness: 0.46, h: 150, startY: 138, windy: true, weather: 'ash', outro: 'conv_out', after: { mood: { sky: 0x2e2520, weather: 'ash' } },
    journal: 'The debtors broke into the Assay Office looking for the Jubilee writ. There was none. Ansa Verel stood aside on the stair and asked who holds the paper on all of it.',
    segments: [
      { kind: 'crowd', len: 34, scenery: [{ at: 12, key: 'scn_pilgrims' }], events: [{ at: 3, scene: 'conv_leave', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } }] },
      { kind: 'hall', len: 34, events: [{ at: 2, checkpoint: true, scene: 'conv_gate', wave: ['assayguard', 'cultist', 'penitent', 'cultist'] }] },
      { kind: 'tower', len: 22, rise: 40, garrison: ['assayguard', 'hunter', 'cultist', 'penitent', 'assayguard', 'cultist', 'hunter'], events: [{ at: 1, checkpoint: true }] },
      { kind: 'hall', len: 36, events: [{ at: 2, checkpoint: true, scene: 'conv_ansa', npc: 'npc_ansa', npcOffset: 12, vanish: 'npc_ansa' }, { at: 18, wave: ['cultist', 'cultist', 'gnawer', 'hunter'], hold: true }] },
      { kind: 'tower', len: 22, rise: 40, garrison: ['gnawer', 'assayguard', 'cultist', 'gnawer', 'hunter', 'assayguard', 'gnawer'] },
      { kind: 'hall', len: 20, events: [{ at: 2, checkpoint: true, omen: 'ledgertower', rise: 0 }] },
    ],
  },
  {
    id: 'chiefassayer', part: 3, region: 'road', era: 'black', title: 'The Chief Assayer', blurb: 'everything is weighed', siteX: 1550, facade: 'CASTLE', backdrop: 'hell',
    sky: 0x4a0d18, darkness: 0.3, h: 70, startY: 50, weather: 'ash', outro: 'assayer_out', after: { ruin: true, mood: { sky: 0x4a1a1a, dark: 0.26, weather: 'ash' } },
    journal: 'On the roof the river presented its bill, and the Chief Assayer was weighed at last. What came out of him was a balance with too many hands. She learned earth, and broke it.',
    bosses: [
      { id: 'assayer', intro: 'assayer_meet', outro: 'assayer_change', learn: 'earth' },
      { id: 'weighed', intro: 'assayer_weighed', outro: 'assayer_down' },
    ],
    segments: [
      { kind: 'hall', len: 40, events: [{ at: 3, scene: 'assayer_roof', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 }, omen: 'chiefassayer', rise: 0 }, { at: 22, wave: ['cultist', 'assayguard'] }] },
      { kind: 'arena', len: 66, events: [{ at: 0, checkpoint: true }] },
      { kind: 'hall', len: 20 },
    ],
  },
  {
    id: 'bankrun', part: 3, region: 'road', era: 'black', title: 'The Run on the Bank', blurb: 'a whole city running for its money', siteX: 1600, facade: 'PLASTER', backdrop: 'city',
    sky: 0x2a0d12, darkness: 0.42, h: 80, startY: 56, weather: 'rain', outro: 'second_out', after: { ruin: true, mood: { sky: 0x1f1214, dark: 0.36, weather: 'rain' } },
    journal: 'The Office failed and the capital ran for its money with the river at its heels. Mab held Emeric on a dry fountain. A grey clerk carried a writ up the Office steps, and Emeric gave him a pebble, and she let him pass.',
    segments: [
      { kind: 'street', len: 90, scenery: [{ at: 20, key: 'scn_pilgrims' }, { at: 54, key: 'scn_corpses' }], events: [
        { at: 3, scene: 'second_water', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 }, flood: true, front: true },
        { at: 30, wave: ['gnawer', 'spawn'], omen: 'bankrun', rise: 0 },
        { at: 66, wave: ['gnawer', 'cultist', 'spawn'] },
        { at: 86, endFront: true },
      ] },
      { kind: 'square', len: 70, scenery: [{ at: 10, key: 'scn_pyre' }, { at: 50, key: 'scn_cross' }], events: [
        { at: 4, checkpoint: true, scene: 'second_roof', allies: { texture: 'npc_emeric', mode: 'follow', hp: 220, n: 1 } },
        { at: 14, scene: 'second_hold', horde: { count: 30, pool: ['gnawer', 'shade', 'gnawer', 'spawn', 'crawler', 'gnawer'], cap: 10, barLeft: 2, barRight: 67, label: 'It is coming up out of the water. Keep him alive.' } },
      ] },
      { kind: 'street', len: 90, scenery: [{ at: 28, key: 'scn_impaled' }], events: [
        { at: 2, checkpoint: true, scene: 'second_thing', flood: true, front: true, mood: { sky: 0x4a0d18, dark: 0.3, weather: 'rain' } },
        { at: 40, wave: ['gnawer', 'gnawer', 'cultist'] },
        { at: 84, endFront: true },
      ] },
    ],
  },
  {
    id: 'chancery', part: 3, region: 'road', era: 'black', title: 'The Chancellor', blurb: 'a beautiful morning, and nothing owed', siteX: 1650, facade: 'PLASTER', backdrop: 'city',
    sky: 0x4a4250, darkness: 0.12, h: 70, startY: 50, outro: 'chancery_out', endsPart: true, after: { mood: { sky: 0x5a5660, dark: 0.08, weather: 'none' } },
    journal: 'Garrick Thane bought the failed Office\'s paper, every debt in the capital, and paid the river for all of them. The city knelt. Brannoc stood behind him. Only Emeric did not kneel. Hedra says whoever keeps the books at the river\'s mouth holds Thane\'s paper.',
    bosses: [{ id: 'chancellor', intro: 'chancery_meet', outro: 'chancery_stop' }],
    segments: [
      { kind: 'crowd', len: 50, scenery: [{ at: 12, key: 'scn_pilgrims' }, { at: 32, key: 'scn_pilgrims' }], events: [
        { at: 3, scene: 'chancery_light', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 }, mood: { sky: 0x6a6270, dark: 0.08, weather: 'none' } },
        { at: 28, omen: 'chancery', rise: 0 },
      ] },
      { kind: 'arena', len: 56, open: true, events: [{ at: 0, checkpoint: true }] },
      { kind: 'crowd', len: 40, scenery: [{ at: 14, key: 'scn_pilgrims' }], events: [{ at: 8, allies: { texture: 'npc_emeric', mode: 'follow', hp: 220, n: 1 } }] },
    ],
  },
  // ---------------- Part IV, Batch A: The Grateful Road ----------------
  {
    id: 'gratefulroad', part: 4, region: 'west', era: 'black', title: 'The Grateful Road', blurb: 'everyone is walking to the coast, and they all carry the same banner', siteX: 60, facade: 'WOOD', after: { mood: { sky: 0x3a3a40, weather: 'ash' } },
    sky: 0x3a3538, darkness: 0.12, h: 70, startY: 50, weather: 'ash', outro: 'grateful_out',
    journal: 'The Ashkar came over the river with war-beasts, racing for the river\'s mouth, and the people fled with the Chancellor\'s grey sewn on their coats. His riders saved a whole town in front of her. Somebody had told the Ashkar the fords were open.',
    segments: [
      { kind: 'road', len: 30, scenery: [{ at: 14, key: 'scn_pilgrims' }, { at: 24, key: 'scn_cart' }], events: [
        { at: 3, scene: 'grateful_walk', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 4, allies: { texture: 'boss_sett', mode: 'fight', hp: 220, n: 1 } },
        { at: 5, allies: { texture: 'npc_ansa', mode: 'heal', hp: 120, n: 1 } },
      ] },
      { kind: 'crowd', len: 54, scenery: [{ at: 10, key: 'scn_banner' }, { at: 30, key: 'scn_corpses' }, { at: 44, key: 'scn_pilgrims' }], events: [
        { at: 6, checkpoint: true, scene: 'grateful_raid', wave: ['ashkar', 'ashkar', 'ashkarbow'], hold: true },
        { at: 28, wave: ['ashkar', 'warbeast', 'warbeast'] },
        { at: 44, omen: 'gratefulroad', rise: 0 },
      ] },
      { kind: 'street', len: 60, scenery: [{ at: 22, key: 'scn_pyre' }, { at: 40, key: 'scn_banner' }], events: [
        { at: 4, checkpoint: true, wave: ['ashkar', 'ashkarbow', 'warbeast', 'ashkar'], hold: true, blaze: 12 },
        { at: 30, scene: 'grateful_rescue', allies: { texture: 'realm_guard', mode: 'fight', hp: 180, n: 6 }, wave: ['ashkar', 'ashkar', 'warbeast', 'ashkarbow', 'ashkar'] },
      ] },
      { kind: 'road', len: 20, events: [{ at: 4, dismiss: true }] },
    ],
  },
  {
    id: 'coat', part: 4, region: 'west', era: 'black', title: 'The Bailiff\'s Coat', blurb: 'it is that hour, and she has gone on ahead alone', siteX: 140, facade: 'CASTLE', after: { mood: { sky: 0x2a2a30, dark: 0.16 } },
    sky: 0x12141c, darkness: 0.5, h: 70, startY: 50, outro: 'gift_out',
    journal: 'The river things caught her alone at a ruined chapel, more than she could kill. A dead bailiff was sitting against the altar in his coat, and the Surveyor said it was for her, with a warning. It stops you minding. She put it on.',
    segments: [
      { kind: 'road', len: 24, scenery: [{ at: 12, key: 'scn_deadtree' }], events: [{ at: 3, scene: 'gift_alone' }] },
      { kind: 'pass', len: 60, scenery: [{ at: 18, key: 'scn_grave' }, { at: 36, key: 'scn_grave' }], events: [
        { at: 10, checkpoint: true, scene: 'gift_come', horde: { count: 20, pool: ['shade', 'gnawer', 'gnawer', 'vatthing'], cap: 9, barLeft: 2, barRight: 57, label: 'There are too many. Reach the chapel.' } },
      ] },
      { kind: 'hall', len: 32, events: [
        { at: 3, checkpoint: true, omen: 'coat', rise: 0 },
        { at: 14, scene: 'gift_coat', npc: 'npc_surveyor', npcOffset: 8, vanish: 'npc_surveyor', coat: true },
      ] },
      { kind: 'pass', len: 66, scenery: [{ at: 16, key: 'scn_swords' }], events: [
        { at: 10, checkpoint: true, scene: 'gift_wear', horde: { count: 45, pool: ['shade', 'gnawer', 'vatthing', 'gnawer', 'shade', 'vatthing'], cap: 13, barLeft: 2, barRight: 63, label: 'Put it on. Take it off before it takes you.' } },
      ] },
      { kind: 'road', len: 18, events: [{ at: 4, scene: 'gift_found', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 }, mood: { sky: 0x2a2a30, dark: 0.16 } }] },
    ],
  },
  {
    id: 'verel', part: 4, region: 'west', era: 'black', title: 'The House of Verel', blurb: 'Ansa Verel is going home, to buy a ship', siteX: 220, facade: 'PLASTER', backdrop: 'city', after: { mood: { sky: 0x3a3032, dark: 0.12 } },
    sky: 0x1c1418, darkness: 0.34, h: 70, startY: 50, outro: 'verel_out',
    journal: 'The Verels had traded their ships to the Chancellor for Drusk\'s paper. A guest who had sold his tenants\' tithes three times was collected at Lord Verel\'s table, during the soup. She got Ansa out through the fire. Her father had not looked at her once all night.',
    bosses: [{ id: 'guest', intro: 'verel_guest', outro: 'verel_guest_down' }],
    segments: [
      { kind: 'garden', len: 40, scenery: [{ at: 18, key: 'scn_fountain' }], events: [
        { at: 3, scene: 'verel_gate', bell: ['guard', 'guard', 'guard'], allies: { texture: 'npc_ansa', mode: 'heal', hp: 120, n: 1 } },
        { at: 30, wave: ['guard'] },
      ] },
      { kind: 'hall', len: 70, scenery: [{ at: 18, key: 'scn_banner' }, { at: 52, key: 'scn_banner' }], events: [
        { at: 4, checkpoint: true, omen: 'verel', rise: 0 },
        { at: 16, wave: ['guard', 'guard'] },
        { at: 40, scene: 'verel_dinner', npc: 'npc_verel', npcOffset: 12, mood: { sky: 0x2a1014, dark: 0.26 } },
      ] },
      { kind: 'arena', len: 56, events: [{ at: 0, checkpoint: true }] },
      { kind: 'hall', len: 40, events: [
        { at: 3, scene: 'verel_fire', front: true, blaze: 8, vanish: 'npc_verel', mood: { sky: 0x4a1a10, dark: 0.2 } },
        { at: 34, endFront: true },
      ] },
    ],
  },
  {
    id: 'vellamar', part: 4, region: 'west', era: 'black', title: 'Vellamar Burns', blurb: 'the Ashkar have come to the harbour, and they have brought what they grow', siteX: 300, facade: 'PLASTER', backdrop: 'city', after: { ruin: true, mood: { sky: 0x4a2a20, dark: 0.14, weather: 'ash' } },
    sky: 0x4a2418, darkness: 0.16, h: 70, startY: 50, weather: 'ash', windy: true, outro: 'vellamar_out',
    journal: 'The Ashkar took Vellamar with things grown in vats. Sett held the Fishgate bridge alone for as long as it took. Then the Chancellor\'s riders came in and carried every debt in the city, and the whole harbour cheered, including the people she had just carried out.',
    segments: [
      { kind: 'street', len: 70, scenery: [{ at: 14, key: 'scn_corpses' }, { at: 40, key: 'scn_pyre' }, { at: 58, key: 'scn_gibbet' }], events: [
        { at: 3, scene: 'vellamar_in', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 4, allies: { texture: 'npc_ansa', mode: 'heal', hp: 120, n: 1 } },
        { at: 5, allies: { texture: 'boss_sett', mode: 'fight', hp: 220, n: 1 } },
        { at: 14, checkpoint: true, wave: ['ashkar', 'ashkar', 'ashkarbow'], hold: true, blaze: 14 },
        { at: 42, wave: ['vatthing', 'ashkar', 'ashkarbow'] },
      ] },
      { kind: 'square', len: 60, scenery: [{ at: 30, key: 'scn_impaled' }], events: [
        { at: 4, checkpoint: true, scene: 'vellamar_vats', wave: ['vatthing', 'vatthing', 'warbeast', 'ashkar'], hold: true },
        { at: 36, omen: 'vellamar', rise: 0 },
      ] },
      { kind: 'rooftops', len: 56, events: [
        { at: 3, checkpoint: true, wave: ['ashkarbow', 'ashkarbow'] },
        { at: 30, wave: ['ashkar', 'ashkarbow', 'ashkar'] },
      ] },
      { kind: 'sewer', len: 60, events: [
        { at: 3, checkpoint: true, scene: 'vellamar_drain', flood: true, front: true },
        { at: 54, endFront: true },
      ] },
      { kind: 'pass', len: 66, scenery: [{ at: 20, key: 'scn_corpses' }, { at: 42, key: 'scn_cart' }], events: [
        { at: 10, checkpoint: true, scene: 'vellamar_bridge', horde: { count: 40, pool: ['ashkar', 'warbeast', 'ashkar', 'vatthing', 'ashkarbow'], cap: 12, barLeft: 2, barRight: 63, label: 'Sett is holding the far end. Hold this one.' } },
      ] },
      { kind: 'road', len: 24, scenery: [{ at: 12, key: 'scn_banner' }], events: [{ at: 4, scene: 'vellamar_cheer', dismiss: true, mood: { sky: 0x4a2a20, dark: 0.12 } }] },
    ],
  },
  {
    id: 'measure', part: 4, region: 'west', era: 'black', title: 'Brannoc\'s Measure', blurb: 'there is a ship, and there is someone standing between her and it', siteX: 380, facade: 'WOOD', after: { mood: { sky: 0x34343a, dark: 0.1 } },
    sky: 0x2a2c34, darkness: 0.12, h: 70, startY: 50, weather: 'rain', outro: 'quay_out',
    journal: 'Brannoc, who owes the Chancellor everything, stopped her on the quay because he wanted to know if she had got any better since the ice. When he had seen enough, he let the ship go. He said he would like to see it again when it was finished.',
    bosses: [{ id: 'brannoc_quay', intro: 'quay_brannoc', outro: 'quay_brannoc_down' }],
    segments: [
      { kind: 'road', len: 34, scenery: [{ at: 18, key: 'scn_cart' }], events: [
        { at: 3, scene: 'quay_walk' },
        { at: 22, omen: 'measure', rise: 0 },
      ] },
      { kind: 'arena', len: 64, open: true, events: [{ at: 0, checkpoint: true }] },
      { kind: 'road', len: 18 },
    ],
  },
  // ---------------- Part IV, Batch B: The Crossing ----------------
  {
    id: 'saltmile', part: 4, region: 'west', era: 'black', title: 'The Salt Mile', blurb: 'a very bad ship, and a great deal of water', siteX: 460, facade: 'WOOD', backdrop: 'sea', roll: true, after: { mood: { sky: 0x3a4048 } },
    sky: 0x3a4250, darkness: 0.1, h: 70, startY: 50, weather: 'rain', windy: true, outro: 'salt_out',
    journal: 'Captain Tull\'s ship had one mast that could be trusted, and a crew that could not. They came for Pell, for the bounty on river paper, and for Ansa\'s rings, on the third night out. Mab fed the ones who were left.',
    segments: [
      { kind: 'deck', len: 56, events: [
        { at: 3, scene: 'salt_tull', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 4, allies: { texture: 'boss_sett', mode: 'fight', hp: 220, n: 1 } },
        { at: 5, allies: { texture: 'npc_ansa', mode: 'heal', hp: 120, n: 1 } },
        { at: 30, omen: 'saltmile', rise: 0 },
      ] },
      { kind: 'deck', len: 60, events: [
        { at: 4, checkpoint: true, scene: 'salt_mutiny', wave: ['corsair', 'corsair', 'corsair'], hold: true, mood: { sky: 0x2a3038, dark: 0.3 } },
        { at: 34, wave: ['corsair', 'corsair', 'ashkarbow'] },
      ] },
      { kind: 'deck', len: 66, open: true, events: [
        { at: 10, checkpoint: true, scene: 'salt_board', horde: { count: 30, pool: ['corsair', 'corsair', 'ashkarbow', 'corsair', 'drowned'], cap: 10, barLeft: 2, barRight: 63, label: 'They are coming over the rail.' } },
      ] },
      { kind: 'deck', len: 24, events: [{ at: 4, mood: { sky: 0x3a4048, dark: 0.1 } }] },
    ],
  },
  {
    id: 'drownedfleet', part: 4, region: 'west', era: 'black', title: 'The Drowned Fleet', blurb: 'it is that hour, and there is nowhere on a ship to walk away to', siteX: 540, facade: 'WOOD', backdrop: 'sea', roll: true, undertow: true, after: { mood: { sky: 0x2a3038, dark: 0.2 } },
    sky: 0x12161e, darkness: 0.46, h: 70, startY: 50, outro: 'fleet_out',
    journal: 'Every ship that ever left a river owing something came up out of the sea around them. She crossed the fleet ship by ship to cut Tull\'s anchor free. Nothing in the water let go of anything.',
    segments: [
      { kind: 'deck', len: 30, events: [
        { at: 3, scene: 'fleet_hour', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 4, allies: { texture: 'npc_ansa', mode: 'heal', hp: 120, n: 1 } },
      ] },
      { kind: 'wreck', len: 90, events: [
        { at: 4, checkpoint: true, wave: ['drowned', 'drowned', 'shade'] },
        { at: 36, wave: ['drowned', 'shade', 'drowned'] },
        { at: 62, omen: 'drownedfleet', rise: 0 },
      ] },
      { kind: 'wreck', len: 96, events: [
        { at: 4, checkpoint: true, scene: 'fleet_hulls', wave: ['drowned', 'corsair', 'drowned'], mood: { sky: 0x1a1e28, dark: 0.54 } },
        { at: 40, wave: ['vatthing', 'drowned', 'shade'] },
        { at: 74, wave: ['drowned', 'drowned', 'corsair', 'shade'] },
      ] },
      { kind: 'deck', len: 40, open: true, events: [
        { at: 4, checkpoint: true, scene: 'fleet_anchor', wave: ['drowned', 'drowned', 'vatthing'], hold: true },
        { at: 30, mood: { sky: 0x2a3038, dark: 0.2 } },
      ] },
    ],
  },
  {
    id: 'seakeeps', part: 4, region: 'west', era: 'black', title: 'What the Sea Keeps', blurb: 'something very large has turned over, underneath them', siteX: 620, facade: 'WOOD', backdrop: 'sea', roll: true, after: { mood: { sky: 0x4a4640, dark: 0.06, weather: 'none' } },
    sky: 0x26303a, darkness: 0.2, h: 70, startY: 50, weather: 'rain', windy: true, outro: 'sea_landfall',
    journal: 'It wasn\'t a defaulter. It owed nothing, and nobody owed it. It took the ship in its arms the way a child picks up something off a beach, and when she had cut enough of it away, it swallowed her. She cut her way out through the side. It didn\'t seem to notice that either.',
    bosses: [
      { id: 'seaarm', intro: 'sea_arm', outro: 'sea_arm_down' },
      { id: 'seaarm2', outro: 'sea_arm2_down' },
      { id: 'seahead', intro: 'sea_head', outro: 'sea_swallow' },
    ],
    segments: [
      { kind: 'deck', len: 36, events: [
        { at: 3, scene: 'sea_calm', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 4, allies: { texture: 'npc_ansa', mode: 'heal', hp: 120, n: 1 } },
        { at: 22, omen: 'seakeeps', rise: 0 },
      ] },
      { kind: 'arena', len: 66, open: true, deck: true, scenery: [{ at: 33, key: 'scn_leviathan' }], events: [{ at: 0, checkpoint: true, mood: { sky: 0x1a2028, dark: 0.26 } }] },
      { kind: 'gullet', len: 74, events: [
        { at: 2, checkpoint: true, dismiss: true, scene: 'sea_inside', mood: { sky: 0x2a0a10, dark: 0.5 } },
        { at: 18, wave: ['drowned', 'gnawer', 'drowned'] },
        { at: 44, wave: ['vatthing', 'drowned', 'drowned', 'gnawer'] },
        { at: 66, scene: 'sea_cut', mood: { sky: 0x4a4640, dark: 0.08, weather: 'none' } },
      ] },
    ],
  },
  // ---------------- Part IV, Batch C: The Island ----------------
  {
    id: 'greyshore', part: 4, region: 'west', era: 'black', title: 'The Grey Shore', blurb: 'the mouth of the river, and nothing has come', siteX: 700, facade: 'WOOD', after: { mood: { sky: 0x4a4e50, dark: 0.04, weather: 'none' } },
    sky: 0x4a4e50, darkness: 0.08, h: 70, startY: 50, outro: 'shore_out',
    journal: 'Every river\'s flood stones wash down to the beach at the mouth, and everything here is already paid to the sea. For the first time since the Calling nothing came at that hour. Old Aune said Emeric was read out, not gone, and that the way in goes through the Court of Small Claims.',
    segments: [
      { kind: 'hill', len: 60, scenery: [{ at: 8, key: 'scn_cart' }], events: [
        { at: 3, scene: 'shore_land', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 16, omen: 'greyshore', rise: 0 },
        { at: 40, omen: 'greyshore2', rise: 0 },
      ] },
      { kind: 'forest', len: 70, events: [
        { at: 4, checkpoint: true, scene: 'shore_quiet', mood: { sky: 0x3a4040, dark: 0.12 } },
        { at: 30, omen: 'greyshore3', rise: 0 },
        { at: 56, omen: 'greyshore4', rise: 0 },
      ] },
      { kind: 'hill', len: 40, events: [{ at: 8, scene: 'shore_aune', npc: 'npc_aune', npcOffset: 10 }] },
    ],
  },
  {
    id: 'smallclaims', part: 4, region: 'west', era: 'pell', title: 'The Court of Small Claims', blurb: 'there is a price for the way in, and it is Pell they want to talk to', siteX: 780, facade: 'WOOD', after: { mood: { sky: 0x3a4040, dark: 0.1 } },
    sky: 0x20261f, darkness: 0.6, haze: 0x3b4238, h: 70, startY: 50, ambient: ['mothguard'], ambientCap: 3, outro: 'court_out',
    journal: 'Pell went alone to the small claims, to ask for the way in. They told Pell what a forged record is, and what happens to one when the forgery is struck. Pell paid what they asked, and has not told anyone what it was.',
    segments: [
      { kind: 'forest', len: 70, webs: true, events: [
        { at: 3, scene: 'court_pell', omen: 'smallclaims', rise: 0 },
        { at: 30, wave: ['mothguard', 'mothguard'] },
      ] },
      { kind: 'forest', len: 80, webs: true, events: [
        { at: 2, checkpoint: true, scene: 'court_watched', wave: ['mothguard', 'mothguard'] },
        { at: 44, wave: ['mothguard', 'mothguard', 'mothguard'] },
      ] },
      { kind: 'hill', len: 44, events: [{ at: 6, checkpoint: true, scene: 'court_queen', npc: 'npc_claims', npcOffset: 16, vanish: 'npc_claims' }] },
    ],
  },
  {
    id: 'ledger', part: 4, region: 'west', era: 'black', title: 'The Ledger', blurb: 'what is left of Emeric Sael, and she is going in', siteX: 860, facade: 'PLASTER', after: { mood: { sky: 0x3a4040, dark: 0.14 } },
    sky: 0x5a5a60, darkness: 0.5, haze: 0x6a6a70, h: 70, startY: 50, outro: 'ledger_out',
    journal: 'Old Aune laid Emeric on a stone and opened the way, and Hedra held the other end of it. Inside were all the places he had ever been, in the order he had counted them, with pages blowing through them. Something else was collecting the pages.',
    segments: [
      { kind: 'hill', len: 50, scenery: [{ at: 12, key: 'scn_sheep' }, { at: 26, key: 'scn_sheep' }], events: [
        { at: 3, scene: 'ledger_in' },
        { at: 16, scene: 'ledger_p1', npc: 'npc_page', npcOffset: 1, vanish: 'npc_page' },
        { at: 34, wave: ['shade', 'shade'] },
      ] },
      { kind: 'garden', len: 50, scenery: [{ at: 22, key: 'scn_fountain' }], events: [
        { at: 3, checkpoint: true, scene: 'ledger_p2', npc: 'npc_page', npcOffset: 1, vanish: 'npc_page', mood: { sky: 0x2a2a34, dark: 0.45 }, wave: ['shade', 'gnawer'] },
        { at: 30, omen: 'ledger', rise: 0 },
      ] },
      { kind: 'mine', len: 70, events: [
        { at: 3, checkpoint: true, scene: 'ledger_p3', npc: 'npc_page', npcOffset: 1, vanish: 'npc_page', wave: ['gnawer', 'shade', 'gnawer'] },
        { at: 40, wave: ['gnawer', 'gnawer', 'crawler'] },
      ] },
      { kind: 'hill', len: 44, events: [
        { at: 3, checkpoint: true, scene: 'ledger_p4', npc: 'npc_page', npcOffset: 1, vanish: 'npc_page', mood: { sky: 0x56606c, dark: 0.06 }, wave: ['gnawer', 'gnawer', 'shade', 'shade'], hold: true },
      ] },
    ],
  },
  {
    id: 'hundredfour', part: 4, region: 'west', era: 'black', title: 'A Hundred and Four', blurb: 'at the bottom of him, it is still a clear day', siteX: 940, facade: 'WOOD', after: { mood: { sky: 0x4a4e50, dark: 0.06 } },
    sky: 0x4a0d18, darkness: 0.32, h: 120, startY: 30, weather: 'ash', outro: 'hundred4_out',
    journal: 'At the bottom of him it was still the Calling, and he was still on the bridge. She fought back through all of them, by name, and she carried him up out of the water. He woke on the shore. He remembers everything. He has not looked at her yet.',
    segments: [
      { kind: 'road', len: 30, scenery: [{ at: 8, key: 'scn_cart' }, { at: 22, key: 'scn_banner' }], events: [{ at: 3, scene: 'h4_hill' }] },
      { kind: 'slaughter', len: 74, scenery: [{ at: 12, key: 'scn_corpses' }, { at: 34, key: 'scn_impaled' }, { at: 56, key: 'scn_corpses' }], events: [
        { at: 12, checkpoint: true, scene: 'h4_count', horde: { count: 104, pool: ['spawn', 'gnawer', 'gnawer', 'shade', 'crawler', 'vatthing', 'gnawer', 'shade'], cap: 13, barLeft: 2, barRight: 71, label: 'Every one of them. She knows their boots.' } },
      ] },
      { kind: 'hill', len: 30, events: [{ at: 6, checkpoint: true, scene: 'h4_straw', npc: 'npc_emeric', npcOffset: 10, vanish: 'npc_emeric', omen: 'hundredfour', rise: 0 }] },
      { kind: 'road', len: 70, scenery: [{ at: 20, key: 'scn_corpses' }, { at: 48, key: 'scn_cart' }], events: [
        { at: 3, checkpoint: true, scene: 'h4_carry', allies: { texture: 'npc_emeric', mode: 'follow', hp: 260, n: 1 }, wave: ['gnawer', 'shade'] },
        { at: 28, wave: ['gnawer', 'vatthing', 'shade'] },
        { at: 54, wave: ['gnawer', 'gnawer', 'shade', 'shade'], mood: { sky: 0x56606c, dark: 0.04, weather: 'none' } },
      ] },
      { kind: 'hill', len: 30, events: [{ at: 8, dismiss: true, scene: 'h4_wake', npc: 'npc_emeric', npcOffset: 6 }] },
    ],
  },
  // ---------------- Part IV, Batch D: The Escrow ----------------
  {
    id: 'turning', part: 4, region: 'west', era: 'black', title: 'The Turning', blurb: 'an emperor has pledged everything he has', siteX: 1020, facade: 'CASTLE', backdrop: 'hell', after: { ruin: true, mood: { sky: 0x4a0d18, dark: 0.22, weather: 'ash' } },
    sky: 0x3a3a40, darkness: 0.14, h: 70, startY: 50, weather: 'ash', outro: 'turning_out',
    journal: 'Beaten on the coast, Kesh Adur pledged his whole army to the Reckoner at once. It went wrong in the largest way there is. Every account on the coast was called together, the rivers stood still, and a city rose in the mouth of the river overnight.',
    bosses: [
      { id: 'kesh', intro: 'turning_kesh', outro: 'turning_kesh_change' },
      { id: 'keshgrown', outro: 'turning_kesh_down' },
    ],
    segments: [
      { kind: 'road', len: 34, scenery: [{ at: 14, key: 'scn_corpses' }, { at: 26, key: 'scn_banner' }], events: [
        { at: 3, scene: 'turning_back', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 4, allies: { texture: 'npc_ansa', mode: 'heal', hp: 120, n: 1 } },
        { at: 5, allies: { texture: 'boss_sett', mode: 'fight', hp: 220, n: 1 } },
      ] },
      { kind: 'street', len: 60, scenery: [{ at: 24, key: 'scn_pyre' }], events: [
        { at: 4, checkpoint: true, wave: ['ashkar', 'ashkar', 'vatthing'], hold: true },
        { at: 30, omen: 'turning', rise: 0 },
        { at: 40, wave: ['vatthing', 'ashkarbow', 'ashkar'], mood: { sky: 0x4a1a20, dark: 0.2 } },
      ] },
      { kind: 'arena', len: 66, open: true, events: [{ at: 0, checkpoint: true, mood: { sky: 0x4a0d18, dark: 0.26 } }] },
      { kind: 'road', len: 40, scenery: [{ at: 18, key: 'scn_cart' }], events: [
        { at: 4, checkpoint: true, scene: 'turning_opens', rubble: true, wave: ['stonewalker', 'gnawer', 'stonewalker'] },
      ] },
    ],
  },
  {
    id: 'wethills', part: 4, region: 'west', era: 'clerk', title: 'The Wet Hills', blurb: 'Emeric Sael has been given a crossbow, and he has some notes on it', siteX: 1100, facade: 'WOOD', after: { mood: { sky: 0x3a3a40, dark: 0.18, weather: 'rain' } },
    sky: 0x2a2e38, darkness: 0.2, h: 70, startY: 50, weather: 'rain', windy: true, outro: 'wet_out',
    journal: 'Emeric walked through a country that had come apart. He was bad at it, and he counted. He noticed where things were joined, and he put bolts there. He did not sleep near her. He kept arriving at a hundred and five.',
    segments: [
      { kind: 'hill', len: 50, scenery: [{ at: 20, key: 'scn_deadtree' }], events: [
        { at: 3, scene: 'wet_bow', give: { bolt: 40 }, allies: { texture: 'npc_mab', mode: 'follow', hp: 220, n: 1 } },
        { at: 28, wave: ['gnawer', 'shade'] },
      ] },
      { kind: 'forest', len: 70, events: [
        { at: 3, checkpoint: true, scene: 'wet_joints', wave: ['stonewalker', 'gnawer'], omen: 'wethills', rise: 0 },
        { at: 44, wave: ['stonewalker', 'shade', 'gnawer'] },
      ] },
      { kind: 'gorge', len: 60, events: [
        { at: 3, checkpoint: true, wave: ['crawler', 'stonewalker', 'shade'] },
        { at: 36, scene: 'wet_look', mood: { sky: 0x4a4e58, dark: 0.1 } },
      ] },
      { kind: 'road', len: 24, events: [{ at: 8, dismiss: true }] },
    ],
  },
  {
    id: 'escrow', part: 4, region: 'west', era: 'black', title: 'The Escrow', blurb: 'the only safe place left, because nothing in it is owned', siteX: 1180, facade: 'PLASTER', backdrop: 'city', bright: true, after: { mood: { sky: 0x8a8a90, dark: 0.02, weather: 'none' } },
    sky: 0x9a9aa4, darkness: 0.02, h: 70, startY: 50, outro: 'escrow_out',
    journal: 'It rose overnight in the river mouth, clean and warm, and everything in it is held in escrow, so the river cannot collect. Everyone will do anything to get in. He offered her a house. Nobody in the Escrow is hungry. Nobody in it has asked about anyone who isn\'t there.',
    segments: [
      { kind: 'crowd', len: 40, scenery: [{ at: 16, key: 'scn_whitebanner' }, { at: 30, key: 'scn_pilgrims' }], events: [{ at: 3, scene: 'escrow_gate', allies: { texture: 'npc_emeric', mode: 'follow', hp: 260, n: 1 } }] },
      { kind: 'street', len: 80, scenery: [{ at: 14, key: 'scn_whitebanner' }, { at: 38, key: 'scn_fountain' }, { at: 62, key: 'scn_whitebanner' }], events: [
        { at: 6, scene: 'escrow_street' },
        { at: 36, omen: 'escrow', rise: 0 },
        { at: 56, scene: 'escrow_hungry' },
      ] },
      { kind: 'garden', len: 50, scenery: [{ at: 24, key: 'scn_palace' }], events: [
        { at: 6, scene: 'escrow_oriel', npc: 'npc_oriel', npcOffset: 10, vanish: 'npc_oriel' },
        { at: 36, scene: 'escrow_thane', npc: 'npc_chancellor', npcOffset: 12, vanish: 'npc_chancellor' },
      ] },
      { kind: 'road', len: 20, events: [{ at: 6, dismiss: true }] },
    ],
  },
  {
    id: 'audit', part: 4, region: 'west', era: 'clerk', title: 'The Audit', blurb: 'every river\'s books run to the sea, and he has found where they keep them', siteX: 1260, facade: 'CASTLE', after: { mood: { sky: 0x6a4a4a, dark: 0.1 } },
    sky: 0x1a1820, darkness: 0.5, h: 70, startY: 50, outro: 'audit_out',
    journal: 'Emeric went into the archive under the Escrow with a pebble and a stolen lamp. He found Drusk\'s forfeit, and under it Drusk\'s drawings, with Lene\'s name cut over Ysra\'s. He showed the Reckoner its own mistake. It picked up a pen.',
    segments: [
      { kind: 'hall', len: 70, scenery: [{ at: 20, key: 'scn_whitebanner' }], events: [
        { at: 3, scene: 'audit_in', give: { bolt: 12 }, bell: ['whiterider', 'whiterider', 'whiterider'] },
        { at: 30, wave: ['whiterider'] },
        { at: 56, omen: 'audit', rise: 0 },
      ] },
      { kind: 'gallery', len: 70, events: [
        { at: 3, checkpoint: true, scene: 'audit_shelves', wave: ['whiterider'] },
        { at: 42, wave: ['whiterider', 'whiterider'] },
      ] },
      { kind: 'cells', len: 50, events: [{ at: 3, checkpoint: true, scene: 'audit_roll', npc: 'npc_page', npcOffset: 2, vanish: 'npc_page', mood: { sky: 0x2a1a20, dark: 0.34 } }] },
      { kind: 'dais', len: 56, events: [
        { at: 6, npc: 'npc_bailiff_small', npcOffset: 28 },
        { at: 14, checkpoint: true, scene: 'audit_desk', open: true, vanish: 'npc_bailiff_small', mood: { sky: 0x4a0d18, dark: 0.24 } },
      ] },
    ],
  },
  {
    id: 'baddebt', part: 4, region: 'west', era: 'black', title: 'The Bad Debt', blurb: 'he has been living on credit, and they have called it in', siteX: 1340, facade: 'PLASTER', backdrop: 'city', after: { ruin: true, mood: { sky: 0x3a3a40, dark: 0.12, weather: 'ash' } },
    sky: 0x6a4a4a, darkness: 0.12, h: 70, startY: 50, weather: 'ash', outro: 'debt_out',
    journal: 'The voice failed on the great stair, and the crowd looked up. The flood stones went cold one by one as she climbed, and the credit went with them, and so did the magic. The party held the doors. Brannoc had the time of his life. Pell was struck.',
    bosses: [{ id: 'brannoc_last', intro: 'debt_brannoc', outro: 'debt_brannoc_down' }],
    segments: [
      { kind: 'crowd', len: 44, scenery: [{ at: 14, key: 'scn_whitebanner' }, { at: 28, key: 'scn_pilgrims' }], events: [
        { at: 3, scene: 'debt_voice', allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 4, allies: { texture: 'npc_ansa', mode: 'heal', hp: 120, n: 1 } },
        { at: 5, allies: { texture: 'boss_sett', mode: 'fight', hp: 220, n: 1 } },
      ] },
      { kind: 'street', len: 70, scenery: [{ at: 30, key: 'scn_whitebanner' }], events: [
        { at: 3, checkpoint: true, scene: 'debt_fire', closes: 'fire', wave: ['whiterider', 'whiterider', 'stonewalker'], hold: true },
        { at: 40, wave: ['whiterider', 'vatthing', 'stonewalker'] },
        { at: 60, omen: 'baddebt', rise: 0 },
      ] },
      { kind: 'square', len: 60, events: [
        { at: 3, checkpoint: true, scene: 'debt_water', closes: 'water', dismiss: true, wave: ['whiterider', 'stonewalker', 'whiterider', 'vatthing'], hold: true },
        { at: 4, allies: { texture: 'npc_hedra', mode: 'cast', hp: 110, n: 1 } },
        { at: 36, closes: 'wind', wave: ['stonewalker', 'whiterider'] },
      ] },
      { kind: 'rampart', len: 56, events: [
        { at: 3, checkpoint: true, scene: 'debt_doors', closes: 'earth', dismiss: true, wave: ['whiterider', 'whiterider'] },
        { at: 30, wave: ['stonewalker', 'whiterider', 'whiterider'] },
      ] },
      { kind: 'arena', len: 66, open: true, events: [{ at: 0, checkpoint: true, mood: { sky: 0x4a2a2a, dark: 0.14 } }] },
      { kind: 'road', len: 30, events: [{ at: 6, scene: 'debt_surveyor', npc: 'npc_surveyor', npcOffset: 9, vanish: 'npc_surveyor' }, { at: 22, scene: 'debt_pell' }] },
    ],
  },
  {
    id: 'one', part: 4, region: 'west', era: 'black', title: 'One', blurb: 'that is my best collector', siteX: 1420, facade: 'CASTLE', backdrop: 'city', noMagic: true, endsPart: true,
    sky: 0x4a2a2a, darkness: 0.12, h: 70, startY: 50, weather: 'ash', outro: 'one_hill',
    journal: 'There is a hill, with a river, and you can see all the way across.',
    bosses: [
      { id: 'chancellor_fall', intro: 'one_chancellor', outro: 'one_chancellor_down' },
      { id: 'thane_man', intro: 'one_thane', outro: 'one_thane_down' },
    ],
    segments: [
      { kind: 'road', len: 30, scenery: [{ at: 14, key: 'scn_whitebanner' }], events: [{ at: 3, scene: 'one_stair', omen: 'one', rise: 0 }] },
      { kind: 'arena', len: 70, open: true, events: [{ at: 0, checkpoint: true }] },
      { kind: 'road', len: 44, events: [
        { at: 4, checkpoint: true, scene: 'one_wreck', spare: { texture: 'wreck_ysra', strike: 'one_strike', pass: 'one_pass' }, mood: { sky: 0x56606c, dark: 0.06, weather: 'none' } },
      ] },
      { kind: 'hill', len: 44, events: [
        { at: 2, hush: true, mood: { sky: 0x8a9aa8, dark: 0, weather: 'none' } },
        { at: 30, npc: 'npc_emeric', npcOffset: 8 },
      ] },
    ],
  },
  // ---------------- off the path: optional fights ----------------
  {
    id: 'gibbet', optional: 'keep', part: 1, region: 'road', era: 'black', title: 'The Gibbet Wood', blurb: 'the Baron\'s hanged, and what came to eat them', siteX: 255, facade: 'WOOD',
    sky: 0x161310, darkness: 0.42, haze: 0x231e1a, h: 70, startY: 50, outro: 'gibbet_out',
    journal: 'Something in the wood behind the Baron\'s keep had been cutting down his hanged and keeping them. It is cut down now too.',
    bosses: [{ id: 'gibbet', intro: 'gibbet_meet', outro: 'gibbet_down' }],
    segments: [
      { kind: 'forest', len: 56, scenery: [{ at: 8, key: 'scn_gibbet' }, { at: 18, key: 'scn_tollhouse' }, { at: 28, key: 'scn_gibbet' }, { at: 40, key: 'scn_corpses' }, { at: 48, key: 'scn_tollhouse' }], events: [
        { at: 3, scene: 'gibbet_enter' },
        { at: 20, wave: ['crawler', 'crawler'] },
        { at: 40, wave: ['crawler', 'spawn', 'crawler'], hold: true },
      ] },
      { kind: 'arena', len: 54, open: true, events: [{ at: 0, checkpoint: true }] },
      { kind: 'road', len: 14 },
    ],
  },
  {
    id: 'carrion', optional: 'tower', part: 2, region: 'past', era: 'young', title: 'The Field of Crows', blurb: 'a battle nobody buried', siteX: 612, facade: 'WOOD',
    sky: 0x2a2420, darkness: 0.25, h: 70, startY: 50, outro: 'carrion_out', weather: 'ash',
    journal: 'A knight who died on a field nobody claimed was still holding it. The crows had been keeping him company. She took the field.',
    bosses: [{ id: 'carrion', intro: 'carrion_meet', outro: 'carrion_down' }],
    segments: [
      { kind: 'road', len: 44, scenery: [{ at: 6, key: 'scn_swords' }, { at: 16, key: 'scn_corpses' }, { at: 26, key: 'scn_banner' }, { at: 34, key: 'scn_swords' }, { at: 40, key: 'scn_corpses' }], events: [
        { at: 3, scene: 'carrion_field' },
        { at: 18, wave: ['thug', 'soldier'] },
        { at: 34, wave: ['hound', 'hound'] },
      ] },
      { kind: 'forest', len: 34, scenery: [{ at: 12, key: 'scn_impaled' }], events: [
        { at: 2, checkpoint: true, wave: ['crawler', 'thug', 'soldier'], hold: true },
      ] },
      { kind: 'arena', len: 54, open: true, events: [{ at: 0, checkpoint: true }] },
      { kind: 'road', len: 14 },
    ],
  },
  {
    backdrop: 'none', id: 'bellmaw', optional: 'hillgraves', part: 3, region: 'road', era: 'black', title: 'The Drowned Chapel', blurb: 'a bell still rings under the marsh', siteX: 730, facade: 'SEWER',
    sky: 0x080a08, darkness: 0.72, haze: 0x141812, h: 70, startY: 50, outro: 'bell_out',
    journal: 'A chapel sank into the marsh with its congregation still in it. Something grew a body to carry the bell. It does not ring now.',
    bosses: [{ id: 'bellmaw', intro: 'bell_meet', outro: 'bell_down' }],
    segments: [
      { kind: 'sewer', len: 60, events: [
        { at: 4, scene: 'bell_enter' },
        { at: 22, wave: ['slime', 'crawler'] },
        { at: 44, wave: ['crawler', 'crawler', 'slime'], hold: true },
      ] },
      { kind: 'dungeon', len: 36, events: [{ at: 2, checkpoint: true, wave: ['spawn', 'crawler', 'spawn'] }] },
      { kind: 'arena', len: 64, events: [{ at: 0, checkpoint: true }] },
      { kind: 'road', len: 14 },
    ],
  },
];

/** the story's path, in order. Optional levels are off it */
export const CHAPTER_ORDER = CHAPTERS.filter((c) => !c.optional).map((c) => c.id);

export function chapterById(id: ChapterId): ChapterDef {
  return CHAPTERS.find((c) => c.id === id)!;
}

export interface StoryProgress {
  cleared: ChapterId[];
  introSeen: boolean;
  /** the flood stones she's stood at (see OMENS in script.ts) */
  omens: string[];
  /** the spells she has been taught */
  spells: Element[];
  /** the one she has ready; the newest, until she picks */
  spell?: Element;
  /** what she did on the road at the end. Nothing changes because of it. She knows, is all */
  struck?: boolean;
  /** how many times she's let the rage go; there's no rage until this is set. See rage.ts */
  rage?: number;
  /** what she's done while it was let go */
  rageXp?: number;
  /** the furthest stage she's been told about, and whether she's been told it pays now */
  rageSeen?: number;
  ragePays?: boolean;
  /** the dead knight's armour: see ironCoat.ts */
  coat?: boolean;
  /** doors reached by the map: they stay open, whatever's been cleared */
  visited: ChapterId[];
}

export function emptyProgress(): StoryProgress {
  return { cleared: [], introSeen: false, omens: [], spells: [], visited: [] };
}

/** the level the story is waiting on; undefined once the part is done */
export function nextChapter(cleared: ChapterId[]): ChapterDef | undefined {
  return CHAPTERS.find((c) => !c.optional && !cleared.includes(c.id));
}

/** a door opens once every level before it is cleared, or once you've come to it by the map; cleared levels stay open to replay */
export function chapterUnlocked(id: ChapterId, cleared: ChapterId[], visited: ChapterId[] = []): boolean {
  if (visited.includes(id)) return true;
  const optional = CHAPTERS.find((c) => c.id === id)?.optional;
  if (optional) return cleared.includes(optional);
  const i = CHAPTER_ORDER.indexOf(id);
  return CHAPTER_ORDER.slice(0, i).every((prev) => cleared.includes(prev));
}

/**
 * The road's story gates: full-height unbreakable palisades, so nobody digs
 * past the story. Each opens when `after` has been cleared.
 */
export const ROAD_GATES: { region: RegionId; x: number; after: ChapterId; label: string }[] = [
  { region: 'road', x: 130, after: 'inn', label: 'Tollgate palisade' },
  { region: 'road', x: 280, after: 'keep', label: 'The Count\'s border wall' },
  { region: 'road', x: 510, after: 'unmade', label: 'A wall that was not here before' },
  { region: 'past', x: 130, after: 'tollhouse', label: 'The crossing chain' },
  { region: 'past', x: 320, after: 'sold', label: 'Years' },
  { region: 'past', x: 520, after: 'reevesmen', label: 'The reeve\'s orders' },
  { region: 'past', x: 820, after: 'hundred', label: 'Drusk\'s levee' },
  { region: 'past', x: 1040, after: 'fountain', label: 'The siege lines' },
  { region: 'past', x: 1290, after: 'snow', label: 'A year' },
  { region: 'past', x: 1600, after: 'foreclosure', label: 'The flood line' },
  { region: 'road', x: 660, after: 'forge', label: 'Everything she has not yet remembered' },
  { region: 'road', x: 1130, after: 'assayguard', label: 'The Assay Guard\'s lines' },
  { region: 'road', x: 1460, after: 'accounts', label: 'The Tower\'s wall' },
  { region: 'west', x: 360, after: 'vellamar', label: 'Vellamar\'s sea wall' },
  { region: 'west', x: 440, after: 'measure', label: 'The open sea' },
  { region: 'west', x: 680, after: 'seakeeps', label: 'The tide line' },
  { region: 'west', x: 1000, after: 'hundredfour', label: 'The way back over' },
  { region: 'west', x: 1240, after: 'escrow', label: 'The city wall' },
];

export const GATE_DOOR_H = 5;

/** Pell joins after the inn: a counted wound closes faster. */
export const hasPell = (cleared: ChapterId[]) => cleared.includes('inn') && !cleared.includes('baddebt');

/** a region's look is set by the last level there to leave its mark */
export function regionMood(region: RegionId, cleared: ChapterId[]): Mood {
  let mood: Mood = {};
  for (const c of CHAPTERS) if (c.region === region && cleared.includes(c.id) && c.after?.mood) mood = { ...mood, ...c.after.mood };
  return mood;
}

export const chaptersIn = (region: RegionId) => CHAPTERS.filter((c) => c.region === region);
