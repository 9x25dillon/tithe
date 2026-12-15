import { dbGet, dbPut } from '../db/LocalDB';
import type { ItemId } from './items';
import type { HomesteadSave } from './homestead';
import type { HeroSave } from './RealmHero';
import { REGIONS, emptyProgress, type RegionId, type StoryProgress } from '../story/chapters';

/**
 * One saved game. The world itself is regenerated from `seed`; only the
 * player's changes are stored, as [tileIndex, tileId] pairs.
 */
export interface RealmSave {
  id: 'world';
  version: 7;
  /** which overworld the fields below belong to */
  region: RegionId;
  /** the overworld you aren't standing in */
  parked?: Partial<Record<RegionId, ParkedRegion>>;
  seed: number;
  edits: [number, number][];
  player: { x: number; y: number; hp: number };
  spawn: { x: number; y: number };
  inventory: Partial<Record<ItemId, number>>;
  sword: number;
  pickaxe: number;
  stats?: RealmStats;
  /** overworld minimap fog of war: one bit per tile, base64 */
  explored?: string;
  homestead?: HomesteadSave;
  /** XP, unbanked XP and spent revives: must survive level trips */
  hero?: HeroSave;
  story?: StoryProgress;
  /** ms into the day/night cycle */
  clock: number;
  savedAt: string;
}

/** everything that belongs to one overworld rather than to Ysra */
export type ParkedRegion = Pick<RealmSave, 'seed' | 'edits' | 'player' | 'spawn' | 'explored' | 'homestead'>;

/** the journey, shown at the end of a part */
export interface RealmStats {
  mined: number;
  placed: number;
  slain: number;
  bosses: number;
  deaths: number;
  crafted: number;
  playMs: number;
}

export function emptyStats(): RealmStats {
  return { mined: 0, placed: 0, slain: 0, bosses: 0, deaths: 0, crafted: 0, playMs: 0 };
}

export function packBits(bits: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bits.length; i += 0x8000) s += String.fromCharCode(...bits.subarray(i, i + 0x8000));
  return btoa(s);
}

export function unpackBits(b64: string, length: number): Uint8Array {
  const out = new Uint8Array(length);
  try {
    const s = atob(b64);
    for (let i = 0; i < Math.min(s.length, length); i++) out[i] = s.charCodeAt(i);
  } catch {
    // corrupt: start unexplored
  }
  return out;
}

/** how wide each overworld was in older saves: edits are stored by tile index */
const V3_PAST_W = 640;
const V4_PAST_W = 1320;
const V5_ROAD_W = 640;

/** before Part II there was one road, and all of it was this save */
type V2Save = Omit<RealmSave, 'version' | 'region' | 'parked'> & { version: 2 };
type V3Save = Omit<RealmSave, 'version'> & { version: 3 };
type V4Save = Omit<RealmSave, 'version'> & { version: 4 };
type V5Save = Omit<RealmSave, 'version'> & { version: 5 };
type V6Save = Omit<RealmSave, 'version'> & { version: 6 };

/** an overworld got wider: its edits move to the same tiles, and its fog of war no longer lines up */
function widen(save: RealmSave, region: RegionId, oldW: number): RealmSave {
  const moved = (edits: [number, number][]): [number, number][] => edits.map(([i, id]) => [Math.floor(i / oldW) * REGIONS[region].w + (i % oldW), id]);
  const parked = save.parked?.[region];
  return {
    ...save,
    edits: save.region === region ? moved(save.edits) : save.edits,
    explored: save.region === region ? undefined : save.explored,
    parked: { ...save.parked, ...(parked ? { [region]: { ...parked, edits: moved(parked.edits), explored: undefined } } : {}) },
  };
}

/** levels renamed in 1.1, when the last of the old story's names left the code; the omen at each level follows its name */
const RENAMED: Record<string, string> = {
  seal: 'countingroom',
  gallows: 'tollhouse',
  kestrels: 'reevesmen',
  kingcell: 'waterstairs',
  rebirth: 'foreclosure',
  houndlord: 'varrick',
  noon: 'calling',
  wren: 'almoner',
  witchfire: 'survey',
  chainknights: 'assayguard',
  confessor: 'vault',
  blackmass: 'accounts',
  conviction: 'ledgertower',
  inquisitor: 'chiefassayer',
  secondnoon: 'bankrun',
  reborn: 'chancery',
  marshalgift: 'coat',
  ulmarquay: 'measure',
  mothcourt: 'smallclaims',
  keptcity: 'escrow',
};
const renamed = (id: string) => RENAMED[id] ?? (id.startsWith('omen_') && RENAMED[id.slice(5)] ? `omen_${RENAMED[id.slice(5)]}` : id);
function renameStory(story: StoryProgress | undefined): StoryProgress | undefined {
  if (!story) return story;
  const list = <T extends string>(ids: T[] | undefined) => ids?.map((id) => renamed(id) as T);
  return { ...story, cleared: list(story.cleared) ?? [], visited: list(story.visited) ?? [], omens: list(story.omens) ?? [] };
}
const current = <T extends { story?: StoryProgress }>(save: T): RealmSave => ({ ...save, version: 7, story: renameStory(save.story) }) as unknown as RealmSave;

export const migrateV6 = (save: V6Save): RealmSave => current(save);

export const migrateV5 = (save: V5Save): RealmSave => widen(current(save), 'road', V5_ROAD_W);
export const migrateV4 = (save: V4Save): RealmSave => migrateV5({ ...widen(current(save), 'past', V4_PAST_W), version: 5 });
export const migrateV3 = (save: V3Save): RealmSave => migrateV5({ ...widen(current(save), 'past', V3_PAST_W), version: 5 });
export function migrateV2(save: V2Save): RealmSave {
  return migrateV5({ ...save, version: 5, region: 'road', parked: {}, story: { ...emptyProgress(), ...save.story } });
}

export async function loadRealm(): Promise<RealmSave | undefined> {
  const save = await dbGet<RealmSave | V6Save | V5Save | V4Save | V3Save | V2Save>('realm', 'world');
  if (save?.version === 7) return save;
  if (save?.version === 6) return migrateV6(save);
  if (save?.version === 5) return migrateV5(save);
  if (save?.version === 4) return migrateV4(save);
  if (save?.version === 3) return migrateV3(save);
  if (save?.version === 2) return migrateV2(save);
  return undefined;
}

export async function saveRealm(save: Omit<RealmSave, 'id' | 'version' | 'savedAt'>): Promise<void> {
  await dbPut('realm', { ...save, id: 'world', version: 7, savedAt: new Date().toISOString() });
}
