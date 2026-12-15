import Phaser from 'phaser';
import { COLORS, HEIGHT, WIDTH } from '../config';
import { Ambience, type MoteKind } from '../realm/ambience';
import { PHYS } from '../systems/physics';
import { airGravity, createControllerState, updateController, type ControllerState } from '../systems/PlayerController';
import { mergePads, readPads, rumble, type PadFrame } from '../systems/gamepad';
import { FIRST_RAGE_DAMAGE, FIRST_RAGE_MS, RAGE_MAX, RAGE_PER_HIT, RAGE_PER_HP_LOST, RAGE_PER_KILL, RAGE_STAGES, RAGE_XP_HIT, RAGE_XP_KILL, RAGE_XP_RELEASE, Rage, ragePrice, rageStage, rageXpLevel, type RageStage } from '../realm/rage';
import { COAT_DAMAGE, COAT_PACE, COAT_SPENT_PACE, IronCoat } from '../realm/ironCoat';
import { music } from '../systems/music';
import {
  BREWS, BREW_IDS, HOTBAR, ITEM_ICON, ITEM_NAME, MINE_SPEED, PICKAXES, PLACES, POTION_HEAL, RECIPES, SWORDS,
  type BrewId, type HotbarSlot, type ItemId, type Recipe,
} from '../realm/items';
import { BOSSES, BOSS_HARMLESS, createBoss, enraged, fightsBack, hitBoss, maxPoise, secondWind, updateBoss, type BossCtx, type BossState, type HazardSpec, galeBoss } from '../realm/realmBosses';
import { REALM_ENEMIES, spawnCap, spawnTable, type RealmEnemyDef } from '../realm/realmEnemies';
import { emptyStats, loadRealm, packBits, saveRealm, unpackBits, type RealmSave, type RealmStats } from '../realm/realmSave';
import { SOLID_TILES, T, TILE_INFO, isSolid, type TileInfo } from '../realm/tiles';
import { FLAT_Y, TILE, generateWorld, regionSeed, type World } from '../realm/worldGen';
import { RealmHomestead } from '../realm/RealmHomestead';
import { RealmHeroMenu } from '../realm/RealmHeroMenu';
import { BOSS_XP, ORE_XP, killXp } from '../realm/hero';
import {
  ATTACK_BUFFER_MS, CHAIN_WINDOW_MS, CHARGE_COMMIT_MS, COUNTER_DAMAGE, LUNGE_MS, PERFECT_SLOW_MS, PERFECT_SLOW_SCALE, RECOVER_MS,
  STRIKE_MS, STRIKE_RANGE_PX, STRIKE_SPEED, SWINGS, WINDUP_MS,
} from '../realm/combat';
import { RealmFx } from '../realm/RealmFx';
import { RealmEnvironment } from '../realm/RealmEnvironment';
import { RealmAllies } from '../realm/RealmAllies';
import { BURN_DPS_ENEMY, MUD_SPEED, WEB_SPEED, OIL_GRIP, SIGHT_IN_BRUSH_PX, SIGHT_PX, SNEAK_DAMAGE } from '../realm/elements';
import { RealmHero } from '../realm/RealmHero';
import type { PanelRow } from '../realm/RealmPanel';
import { RealmMap, type MapPlace } from '../realm/RealmMap';
import { BREATH_PER_SECOND, SPELLS, maxBreath } from '../realm/spells';
import type { Element } from '../realm/elements';
import { CHAPTERS, ERAS, GATE_DOOR_H, REGIONS, ROAD_GATES, chapterById, chapterUnlocked, chaptersIn, emptyProgress, hasPell, nextChapter, regionMood, type ChapterDef, type ChapterId, type EraDef, type EraId, type Mood, type RegionId, type StoryProgress } from '../story/chapters';
import { generateLevel, type LevelWorld } from '../story/levelGen';
import { RealmDialogue } from '../story/RealmDialogue';
import { StoryDirector } from '../story/StoryDirector';

/** a hotbar entry */
type Slot = HotbarSlot;

/** where the player is standing that a press of down would use */
type DoorHere = { kind: 'site'; chapter: ChapterId } | { kind: 'leave' } | { kind: 'exit' } | { kind: 'cross'; onward?: boolean } | { kind: 'omen'; id: string };

/**
 * The road: an open world you can dig and build in, with story levels
 * behind doors along it. Each level restarts this scene with `data.pocket`
 * set to its chapter id, and the overworld is restored from the save after.
 *
 * Controls
 *   controller  stick move · A jump · X the Long Tally (hold to charge a heavy blow) · B dodge ·
 *               RT use slot (bolts, hold to mine) · right stick aim · LB/RB hotbar ·
 *               R3 potion · Y craft · LT home · L3 Ysra · Menu pause
 *   keyboard    A/D move · W/Space jump · J the Long Tally · L dodge · V block · Q potion · K use · arrows aim ·
 *               1-0 hotbar · Q potion · E craft · H home · I Ysra · Esc pause
 *   mouse       aim · left hold use · right click sword · wheel hotbar
 *   touch       ◀ ▶ ⤒ ⚔ ⟲ buttons · tap the world to use the slot there
 */
export const RW = WIDTH;
export const RH = HEIGHT;
const REACH_PX = TILE * 5.5;
const MOVE_SPEED = 190;
/** what the end of each part says */
const PART_ENDS: Record<ChapterDef['part'], { title: string; name: string; next: string }> = {
  1: { title: 'END OF PART I', name: 'The Collector', next: 'Next: Part II, The Drawing. The road runs backward.' },
  2: { title: 'END OF PART II', name: 'The Drawing', next: 'Next: Part III, The Assay. Back to the road, and on to the capital.' },
  3: { title: 'END OF PART III', name: 'The Assay', next: 'Next: Part IV, The Mouth. Down the river to the sea.' },
  4: { title: 'THE END', name: 'The Account', next: 'That is all of it. It balances.' },
};
const GALE_KNOCK = 420;
const GALE_LIFT = 180;
const GALE_STAGGER_MS = 700;
/** ~5 tiles up, ~7 across at a run */
const JUMP_SCALE = 0.84;
const BASE_HP = 100;
const LAVA_DAMAGE = 20;
const BREATH_MAX = 100;
const BREATH_LOSS_PER_S = 10;
const DROWN_PER_S = 10;
const SWIM_STROKE = -250;
const SWIM_MAX_FALL = 110;
const HIT_INVULN_MS = 700;
const COAT_WITCH_PX = 240;
const SPARE_PAST_PX = 40;
const MARKSMAN_DAMAGE = 2;
/** Pell in the air: a tally-stick weighs nothing, and each wingbeat lifts it */
const FLY_GRAVITY = 0.28;
const FLY_FLAP = -300;
const FLY_FALL = 170;
/** she gets up with this much of herself, in the fight that wakes it */
const RAGE_WAKES_AT = 0.6;
const RAGE_WAKE_INVULN_MS = 1500;
const RAGE_EMBERS_MS = 220;
/** the wrist crossbow: a bolt as fast as this while you hold it, or a shot when it's loaded */
const REPEATER_MS = 260;
const CANNON_RELOAD_MS = 1100;
const CANNON_SPEED = 430;
const CANNON_DAMAGE = 2.6;
const NEW_GAME_SHOT = 3;
/** holding up the Long Tally: what gets through from the front, and how fast she walks behind it */
const GUARD_TAKES = 0.3;
const GUARD_PACE = 0.4;
/** in a level the pick only works near the floor, and never while a fight has the way barred */
const DIG_DEPTH = 4;
const LEVEL_GROUND: Record<number, { hardness: number; drop: ItemId }> = { [T.COBBLE]: { hardness: 620, drop: 'stone' }, [T.MUD]: { hardness: 240, drop: 'dirt' } };
const ROLL_PERIOD_MS = 6000;
const ROLL_DRIFT_PX_S = 46;
const ROLL_CAM_BOB = 12;
const ROLL_FAR_BOB = 5;
const ROLL_NEAR_BOB = 14;
const ROLL_TIP_AT = 0.85;
const ROLL_CASK_PX = 340;
const UNDERTOW_PER_S = 9;
const UNDERTOW_PULL = 300;
const COAT_WILD_SWING = 0.4;
const REGEN_DELAY_MS = 4000;
const REGEN_PER_S = 2;
/** keep holding after a swing: released at this charge, it lands a heavy blow */
const CHARGE_MS = 650;
const CHARGE_MOVE = 0.55;
const HEAVY_DAMAGE = 2.2;
const DODGE_MS = 320;
const DODGE_SPEED = 380;
const DODGE_COOLDOWN_MS = 620;
/** the auto-hop over a one-tile step: enough to clear it without breaking stride */
const STEP_HOP = -310;
/** how far a rising head slides past a corner instead of stopping dead */
const CORNER_PX = 7;
const HIT_STOP_SCALE = 8;
/** Pell's paper dust */
const TAM_REGEN = 2;
const HUNTER_RANGE_PX = 300;
const HUNTER_FIRE_MS = 2100;
const PLACE_REPEAT_MS = 140;
export const CYCLE_MS = 6 * 60_000;
const AUTOSAVE_MS = 30_000;
/** how far above her the camera centres */
const CAM_LIFT = 56;
/** on a phone the world is drawn bigger, so the figures read; the HUD isn't zoomed */
const PHONE_ZOOM = 1.3;
/** objects at or above this depth are HUD and menus, drawn by the unzoomed camera */
const UI_DEPTH = 55;
const SPAWN_EVERY_MS = 1200;
const DESPAWN_PX = 1400;
const RESPAWN_MS = 1900;
/** the hotbar lives between the HP column (to x 236) and the sword label/buttons (from x ~795) */
const HOTBAR_X0 = 244;
const HOTBAR_X1 = RW - 170;
const HOTBAR_CX = (HOTBAR_X0 + HOTBAR_X1) / 2;

interface RealmEnemy {
  sprite: Phaser.Physics.Arcade.Sprite;
  def: RealmEnemyDef;
  hp: number;
  timer: number;
  colliders: Phaser.Physics.Arcade.Collider[];
  /** walkers: where they are in close, warn, strike */
  attack: 'none' | 'windup' | 'strike' | 'recover';
  attackMs: number;
  /** so a pack doesn't move as one body */
  pace: number;
  /** this strike has already landed on one of her people */
  struck: boolean;
  /** ms left on fire */
  burn: number;
  /** hasn't seen her yet: a blow now is a sneak blow */
  aware: boolean;
}

interface Hazard {
  sprite: Phaser.Physics.Arcade.Sprite;
  damage: number;
  colliders: Phaser.Physics.Arcade.Collider[];
}

interface Projectile {
  /** a cannon shot: bursts rather than pierces */
  bursts?: boolean;
  sprite: Phaser.Physics.Arcade.Sprite;
  damage: number;
  pierce: number;
  hit: Set<unknown>;
  /** it passed through a flame and carries it */
  flaming: boolean;
}

interface Aim {
  tx: number;
  ty: number;
}

/** 0 = full day, 1 = full night, with ramps at dusk (0.62-0.7) and dawn (0.95-1) of the cycle */
export function nightFactor(clockMs: number): number {
  const p = (((clockMs % CYCLE_MS) + CYCLE_MS) % CYCLE_MS) / CYCLE_MS;
  if (p < 0.62) return 0;
  if (p < 0.7) return (p - 0.62) / 0.08;
  if (p < 0.95) return 1;
  return 1 - (p - 0.95) / 0.05;
}

function lerpColor(a: number, b: number, t: number): number {
  const ca = Phaser.Display.Color.IntegerToColor(a);
  const cb = Phaser.Display.Color.IntegerToColor(b);
  return Phaser.Display.Color.GetColor(
    Math.round(ca.red + (cb.red - ca.red) * t),
    Math.round(ca.green + (cb.green - ca.green) * t),
    Math.round(ca.blue + (cb.blue - ca.blue) * t),
  );
}

export class RealmScene extends Phaser.Scene {
  private world!: World;
  private map!: Phaser.Tilemaps.Tilemap;
  private layer!: Phaser.Tilemaps.TilemapLayer;
  private player!: Phaser.Physics.Arcade.Sprite;
  private ctrl: ControllerState = createControllerState();
  private ready = false;
  /** saved and leaving for another world */
  private handedOff = false;
  private dead = false;
  private deathTimer = 0;

  /** set while in a story level (see story/chapters.ts); undefined = the overworld */
  private pocket?: ChapterId;
  private region: RegionId = 'road';
  private env!: RealmEnvironment;
  /** the story's hold on the sky and the dark in this place */
  private mood: Mood = {};
  private ambience?: Ambience;
  private skyNow = 0;
  private bossStage = 0;
  /** came here by the map: say where */
  private arrived?: ChapterId;
  /** spell power: filled on arrival, and it comes back on its own */
  private spellPool = Infinity;
  private spellButton = false;
  private spellSwitch = false;
  private touchZone?: (x: number, y: number, label: string, set: (down: boolean) => void) => void;
  private worldMap?: RealmMap;
  /** set by the story partway through a level */
  private eraNow?: EraId;
  /** the overworld you aren't in: only ever changed by crossing */
  private parked: RealmSave['parked'];
  private climbing = false;
  /** parallax layers: a silhouette takes `shade` of the way from the sky to black; lights glow; haze is a pale band */
  private backdrop: { sprite: Phaser.GameObjects.TileSprite; rate: number; y: number; shade: number; kind: 'sil' | 'lights' | 'haze'; bob: number }[] = [];
  private sun?: Phaser.GameObjects.Image;
  private hurtGlow!: Phaser.GameObjects.Image;
  private allies!: RealmAllies;
  private story: StoryProgress = emptyProgress();
  private director?: StoryDirector;
  private dialogue!: RealmDialogue;
  private npcs: Phaser.GameObjects.Image[] = [];
  private pell?: Phaser.GameObjects.Image;
  private buffs: Partial<Record<BrewId, number>> = {};
  private breath = BREATH_MAX;
  private boss?: BossState;
  private bossDefeated = false;
  private gateTiles: { tx: number; ty: number }[] = [];
  private hazards: Hazard[] = [];
  private coat = new IronCoat();
  private closedSpells = new Set<Element>();
  private spareNow?: { strike: string; pass: string; sprite: Phaser.GameObjects.Image };
  private hushed = false;
  private rage = new Rage();
  private rageButton = false;
  private rageEmbers = 0;
  private rageBack?: Phaser.GameObjects.Rectangle;
  private rageBar?: Phaser.GameObjects.Rectangle;
  private rageText?: Phaser.GameObjects.Text;
  private rollSide = 0;
  private rollDrift = 0;
  private coatButton = false;
  private portalLabels: Phaser.GameObjects.GameObject[] = [];
  private stats: RealmStats = emptyStats();
  private ending?: Phaser.GameObjects.Container;
  private endingReady = false;
  // minimap: one pixel per tile; the overworld's is fogged until explored (Terraria-style)
  private explored?: Uint8Array;
  private minimapTex?: Phaser.Textures.CanvasTexture;
  private minimapData?: ImageData;
  private minimapDirty: { x0: number; y0: number; x1: number; y1: number } | null = null;
  private minimapParts: Phaser.GameObjects.GameObject[] = [];
  private minimapDot?: Phaser.GameObjects.Rectangle;
  private minimapBox = { x: 0, y: 0, w: 0, h: 0 };
  private minimapTimer = 0;

  private hero!: RealmHero;
  private heroMenu?: RealmHeroMenu;
  private dash = { vx: 0, ms: 0, cooldown: 0 };
  /** ms the attack has been held since the last swing; null when it isn't */
  private charge: number | null = null;
  /** what you see: the physics sprite stays unscaled, so squash and lean can't disturb collisions */
  private art!: Phaser.GameObjects.Image;
  private fx!: RealmFx;
  private squash = 0;
  private stride = 0;
  private wasGrounded = true;
  private fallSpeed = 0;
  private airDashed = false;
  private ghostTimer = 0;
  private dustTimer = 0;
  private chain = 0;
  private chainTimer = 0;
  private attackBuffer = 0;
  private lunge = { vx: 0, ms: 0 };
  private counterReady = false;
  /** real ms of slowed time left, and how slow */
  private warp = { ms: 0, scale: 1 };
  private hpGhost!: Phaser.GameObjects.Rectangle;
  private heroText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private slots: Slot[] = [...HOTBAR];
  private projectiles: Projectile[] = [];
  private hp = BASE_HP;
  private invuln = 0;
  private sinceHit = 0;
  private facing: 1 | -1 = 1;
  private inventory: Partial<Record<ItemId, number>> = {};
  private sword = 0;
  private pickaxe = 0;
  private slot = 0;
  private spawnPoint = { x: 0, y: 0 };
  private clock = CYCLE_MS * 0.1;
  private homestead?: RealmHomestead;
  private homeText!: Phaser.GameObjects.Text;
  private objectiveText!: Phaser.GameObjects.Text;

  private edits = new Map<number, number>();
  private torches = new Set<number>();
  private enemies: RealmEnemy[] = [];
  private spawnTimer = 0;
  private autosaveTimer = 0;

  private aim: Aim | null = null;
  private mining: { index: number; progress: number } | null = null;
  private placeTimer = 0;
  private swingTimer = 0;

  // input
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private lastMouseMove = -1e9;
  private pointerUse = false;
  /** the finger that touched the world: the others are on the buttons */
  private usePointer?: Phaser.Input.Pointer;
  private pointerPressed = false;
  private touchUsePressed = false;
  private boltTimer = 0;
  private cannonTimer = 0;
  private guarding = false;
  private touch = { left: false, right: false, jump: false, attack: false, use: false, guard: false };
  private touchJumpPressed = false;
  private touchAttackPressed = false;
  private touchDodgePressed = false;

  // visuals
  private aimRect!: Phaser.GameObjects.Rectangle;
  private swordSprite!: Phaser.GameObjects.Image;
  private darkness!: Phaser.GameObjects.RenderTexture;
  /** draws the HUD and menus unzoomed while the world camera zooms in */
  private uiCam!: Phaser.Cameras.Scene2D.Camera;
  /** redrawn each frame with the sky-lit area, then used as one eraser on the darkness */
  private skyLight!: Phaser.GameObjects.Graphics;
  private lightSources: { x: number; y: number; r: number }[] = [];
  private lightScanTimer = 0;

  // HUD
  private hpBar!: Phaser.GameObjects.Rectangle;
  private hpText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private swordText!: Phaser.GameObjects.Text;
  private slotBoxes: Phaser.GameObjects.Rectangle[] = [];
  private slotTexts: Phaser.GameObjects.Text[] = [];
  private slotLabel!: Phaser.GameObjects.Text;
  private deathText?: Phaser.GameObjects.Text;
  private craftPanel?: Phaser.GameObjects.Container;
  private craftRows: { bg: Phaser.GameObjects.Rectangle; text: Phaser.GameObjects.Text; recipe: Recipe }[] = [];
  private craftIndex = 0;
  /** says what a tap on a recipe did, since its result lands behind the panel */
  private craftNote?: Phaser.GameObjects.Text;
  private buffText!: Phaser.GameObjects.Text;
  private breathBar!: Phaser.GameObjects.Rectangle;
  private breathBack!: Phaser.GameObjects.Rectangle;
  private promptText!: Phaser.GameObjects.Text;
  private bossBar!: Phaser.GameObjects.Rectangle;
  private bossBack!: Phaser.GameObjects.Rectangle;
  private bossText!: Phaser.GameObjects.Text;
  /** how close its stance is to breaking */
  private stanceBar!: Phaser.GameObjects.Rectangle;
  private bannerText!: Phaser.GameObjects.Text;
  private bannerAt = -1e9;
  /** the item name under the hotbar shows for a while after a change, then gets out of the way */
  private slotLabelAt = -1e9;
  private slotLabelShown = '';

  constructor() {
    super('Realm');
  }

  private get maxHp(): number {
    return BASE_HP + (this.hero?.stats.maxHpBonus ?? 0);
  }

  private get level(): LevelWorld | undefined {
    return this.pocket ? (this.world as LevelWorld) : undefined;
  }

  private get chapter(): ChapterDef | undefined {
    return this.pocket ? chapterById(this.pocket) : undefined;
  }

  create(data: { newWorld?: boolean; pocket?: ChapterId; arrived?: ChapterId } = {}): void {
    // Phaser hands a scene its previous start data again when started with none;
    // "new game" must apply once, or the next visit would wipe the save again
    this.sys.settings.data = {};
    this.handedOff = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      // travel() already saved: a second, late write could clobber what the next scene saves
      if (!this.handedOff) void this.save();
    });
    // the camera outlives restarts: clear travel()'s fade-out, or every door trip ends on a black screen
    this.cameras.main.resetFX();
    this.cameras.main.setFollowOffset(0, CAM_LIFT);
    this.resetState();
    this.pocket = data.pocket;
    this.arrived = data.arrived;
    this.cameras.main.setBackgroundColor(this.chapter?.sky ?? COLORS.bg);
    music.play('explore');
    const loading = this.add.text(RW / 2, RH / 2, this.chapter?.title ?? 'the road…', {
      fontSize: '18px', fontFamily: 'Georgia, serif', color: '#a8a29e',
    }).setOrigin(0.5).setScrollFactor(0);

    void (data.newWorld ? Promise.resolve(undefined) : loadRealm()).then((save) => {
      if (!this.scene.isActive()) return;
      loading.destroy();
      this.build(save);
    });
  }

  private resetState(): void {
    this.physics.resume();
    this.ready = false;
    this.dead = false;
    this.deathTimer = 0;
    this.pocket = undefined;
    this.story = emptyProgress();
    this.region = 'road';
    this.mood = {};
    this.bossStage = 0;
    this.eraNow = undefined;
    this.climbing = false;
    this.backdrop = [];
    this.sun = undefined;
    this.director = undefined;
    this.npcs = [];
    this.pell = undefined;
    this.buffs = {};
    this.breath = BREATH_MAX;
    this.boss = undefined;
    this.bossDefeated = false;
    this.gateTiles = [];
    this.hazards = [];
    this.coat = new IronCoat();
    this.closedSpells = new Set();
    this.spareNow = undefined;
    this.hushed = false;
    this.rage = new Rage();
    this.rageButton = false;
    this.coatButton = false;
    this.portalLabels = [];
    this.stats = emptyStats();
    this.ending = undefined;
    this.endingReady = false;
    this.explored = undefined;
    this.minimapTex = undefined;
    this.minimapData = undefined;
    this.minimapDirty = null;
    this.minimapParts = [];
    this.minimapDot = undefined;
    this.minimapTimer = 0;
    this.hp = BASE_HP;
    this.invuln = 0;
    this.sinceHit = 0;
    this.facing = 1;
    this.inventory = { torch: 6, potion: 2, bolt: 12, cannon: NEW_GAME_SHOT };
    this.sword = 0;
    this.pickaxe = 0;
    this.slot = 0;
    this.clock = CYCLE_MS * 0.1;
    this.edits = new Map();
    this.torches = new Set();
    this.enemies = [];
    this.spawnTimer = 0;
    this.autosaveTimer = 0;
    this.aim = null;
    this.mining = null;
    this.placeTimer = 0;
    this.swingTimer = 0;
    this.ctrl = createControllerState();
    this.pointerUse = false;
    this.touch = { left: false, right: false, jump: false, attack: false, use: false, guard: false };
    this.touchJumpPressed = false;
    this.touchAttackPressed = false;
    this.slotBoxes = [];
    this.slotTexts = [];
    this.craftPanel = undefined;
    this.craftRows = [];
    this.deathText = undefined;
    this.lightSources = [];
    this.homestead = undefined;
    this.heroMenu = undefined;
    this.worldMap = undefined;
    this.spellPool = Infinity;
    this.spellButton = false;
    this.spellSwitch = false;
    this.touchDodgePressed = false;
    this.dash = { vx: 0, ms: 0, cooldown: 0 };
    this.charge = null;
    this.squash = 0;
    this.stride = 0;
    this.wasGrounded = true;
    this.fallSpeed = 0;
    this.airDashed = false;
    this.ghostTimer = 0;
    this.dustTimer = 0;
    this.chain = 0;
    this.chainTimer = 0;
    this.attackBuffer = 0;
    this.lunge = { vx: 0, ms: 0 };
    this.counterReady = false;
    this.warp = { ms: 0, scale: 1 };
    this.physics.world.timeScale = 1;
    this.tweens.timeScale = 1;
    this.slots = [...HOTBAR];
    this.projectiles = [];
  }

  // ---------------- world ----------------

  private build(save: RealmSave | undefined): void {
    this.story = { ...emptyProgress(), ...save?.story };
    // levels are rebuilt every visit; only the overworld keeps its edits
    this.region = save?.region ?? 'road';
    this.parked = save?.parked;
    this.world = this.pocket ? generateLevel(this.pocket) : generateWorld(save?.seed ?? regionSeed(this.region), this.region);
    this.mood = this.pocket ? {} : regionMood(this.region, this.story.cleared);
    const { w, h, tiles } = this.world;
    if (save) {
      if (!this.pocket) {
        for (const [index, id] of save.edits) {
          if (index >= 0 && index < tiles.length) {
            tiles[index] = id;
            this.edits.set(index, id);
          }
        }
        this.clock = save.clock;
      }
      this.inventory = { ...save.inventory };
      // saves from before the hand had a cannon
      if (this.inventory.cannon === undefined) this.inventory.cannon = NEW_GAME_SHOT;
      this.sword = save.sword;
      this.pickaxe = save.pickaxe;
      this.stats = { ...emptyStats(), ...save.stats };
    }
    if (!this.pocket) this.openRoadGates();
    this.hero = new RealmHero({
      float: (text, color) => this.floatText(this.player.x, this.player.y - 56, text, color),
      notify: (title, sub) => this.banner(title, sub),
      statsChanged: () => { this.hp = Math.min(this.hp, this.maxHp); this.updateHud(); },
    }, save?.hero);

    this.map = this.make.tilemap({ tileWidth: TILE, tileHeight: TILE, width: w, height: h });
    const tileset = this.map.addTilesetImage('realmTiles', 'realmTiles', TILE, TILE, 0, 0)!;
    this.layer = this.map.createBlankLayer('ground', tileset, 0, 0)!;
    const rows: number[][] = [];
    for (let y = 0; y < h; y++) {
      const row = new Array<number>(w);
      for (let x = 0; x < w; x++) {
        const id = tiles[y * w + x];
        row[x] = id === T.AIR ? -1 : id;
        if (id === T.TORCH) this.torches.add(y * w + x);
      }
      rows.push(row);
    }
    this.map.putTilesAt(rows, 0, 0, false, this.layer);
    this.map.setCollision(SOLID_TILES, true, true, this.layer);

    this.physics.world.setBounds(0, 0, w * TILE, h * TILE);
    // a little sky above the world's top row, so the camera can still lift when she stands high
    this.cameras.main.setBounds(0, -CAM_LIFT * 2, w * TILE, h * TILE + CAM_LIFT * 2);

    const spawn = { x: this.world.spawn.tx * TILE + TILE / 2, y: (this.world.spawn.ty + 1) * TILE };
    this.spawnPoint = this.pocket ? spawn : save?.spawn ?? spawn;
    const at = this.pocket ? spawn : save?.player ?? spawn;
    this.player = this.physics.add.sprite(at.x, at.y, 'hero_ysra').setOrigin(0.5, 1).setDepth(10).setAlpha(0);
    this.art = this.add.image(at.x, at.y, `${this.era.sprite}_ysra`).setOrigin(0.5, 1).setDepth(10);
    this.fx = new RealmFx(this);
    // after the physics step, so what you see is never a frame behind where she is
    const followBody = () => { this.art.setPosition(this.player.x, this.player.y).setVisible(this.player.visible); };
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, followBody);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.POST_UPDATE, followBody));
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(16, 40).setOffset(7, 6);
    body.setCollideWorldBounds(true);
    body.setGravityY(PHYS.gravityY);
    this.physics.add.collider(this.player, this.layer);
    this.hp = save ? Phaser.Math.Clamp(save.player.hp, 1, this.maxHp) : this.maxHp;

    if (!this.pocket) {
      this.homestead = new RealmHomestead(this, {
        tile: (x, y) => this.tileAt(x, y),
        pack: () => this.inventory,
        player: () => this.player,
        available: () => this.ready && !this.dead && !this.ending && !this.craftPanel?.visible && !this.heroMenu?.open,
        danger: () => this.enemies.some(e => e.hp > 0 && Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, this.player.x, this.player.y) < 160),
        changed: (crafted) => { if (crafted !== undefined) this.stats.placed++; if (crafted) this.stats.crafted++; this.lightScanTimer = 0; this.updateHud(); void this.save(); },
        claim: (at) => { this.spawnPoint = at ?? spawn; },
        rest: () => {
          this.hero.restore(); this.hero.bank();
          this.hp = this.maxHp; this.sinceHit = REGEN_DELAY_MS;
          if (nightFactor(this.clock) > 0) this.clock = Math.ceil(this.clock / CYCLE_MS) * CYCLE_MS + CYCLE_MS * 0.1;
          this.updateHud(); this.updateLighting(0); void this.save();
        },
        pause: (open) => {
          this.pointerUse = false; this.mining = null;
          this.touch = { left: false, right: false, jump: false, attack: false, use: false, guard: false };
          this.touchJumpPressed = false; this.touchAttackPressed = false;
          if (open) { this.physics.pause(); this.aimRect?.setVisible(false); }
          else this.physics.resume();
        },
        notify: (message) => { this.banner('HOMESTEAD', message); this.bannerText.setFontSize(18); },
      }, save?.homestead);
      // A removed or invalid saved bed must never leave a spawn in blocked terrain.
      if (save?.homestead?.homeId && !this.homestead.home) this.spawnPoint = spawn;
      const home = this.homestead.home;
      if (home) this.spawnPoint = { x: (home.tx + 1.5) * TILE, y: (home.ty + 1) * TILE };
    }

    this.cameras.main.setZoom(this.sys.game.device.os.desktop ? 1 : PHONE_ZOOM);
    this.uiCam = this.cameras.getCamera('ui') ?? this.cameras.add(0, 0, RW, RH, false, 'ui');
    const route = () => {
      const world = this.cameras.main.id;
      const ui = this.uiCam.id;
      for (const o of this.children.list) o.cameraFilter = (o as unknown as { depth: number }).depth >= UI_DEPTH ? world : ui;
    };
    this.events.on(Phaser.Scenes.Events.PRE_RENDER, route);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.PRE_RENDER, route));
    this.cameras.main.startFollow(this.player, true, 0.11, 0.09);
    this.cameras.main.setDeadzone(24, 70);
    this.cameras.main.setRoundPixels(true);

    // background wall behind everything below the original surface, so dug-out
    // tunnels and caves read as dark rock rather than open sky
    if (this.level) {
      for (const b of this.level.backdrops) this.add.tileSprite(b.x * TILE, b.y * TILE, b.w * TILE, b.h * TILE, 'room').setOrigin(0).setDepth(-1).setTint(lerpColor(b.color, 0x040305, 0.35));
    } else {
      // rough rock, cut to the shape of the ground: a tunnel you've dug shows its walls (was flat near-black, Nov 19)
      const wall = this.make.graphics({}, false);
      wall.fillStyle(0xffffff, 1);
      const pts: Phaser.Math.Vector2[] = [];
      for (let x = 0; x < w; x++) {
        const y = (this.world.surface[x] + 2) * TILE;
        pts.push(new Phaser.Math.Vector2(x * TILE, y), new Phaser.Math.Vector2((x + 1) * TILE, y));
      }
      pts.push(new Phaser.Math.Vector2(w * TILE, h * TILE), new Phaser.Math.Vector2(0, h * TILE));
      wall.fillPoints(pts, true);
      const top = Math.min(...this.world.surface) * TILE;
      this.add.tileSprite(0, top, w * TILE, h * TILE - top, 'cave').setOrigin(0).setDepth(-1).setTint(0x4a3c3e)
        .setMask(wall.createGeometryMask());
    }

    for (const sc of this.level?.scenery ?? []) this.add.image((sc.tx + 0.5) * TILE, sc.ty * TILE, sc.key).setOrigin(0.5, 1).setDepth(-0.5).setFlipX(sc.tx % 2 === 0);
    if (this.level) this.shadeGround();
    this.buildBackdrop();
    const motes = this.moteKind();
    this.ambience = motes ? new Ambience(this, motes) : undefined;
    this.env = new RealmEnvironment(this, {
      level: !!this.pocket,
      tile: (x, y) => this.tileAt(x, y),
      setTile: (x, y, id) => this.setTile(x, y, id),
      world: () => this.world,
      layer: () => this.layer,
      player: () => this.player,
      enemies: () => this.enemies,
      hurtVictim: (v, damage, dir) => this.hurtEnemy(v as RealmEnemy, damage, dir),
      bossHit: (damage, x, y) => {
        const b = this.boss;
        if (b && Math.hypot(b.sprite.x - x, b.sprite.y - 40 - y) < 110) this.damageBoss(damage);
      },
      hurtPlayer: (damage, fromX) => this.hurtPlayer(damage, fromX),
      burnPlayer: (damage) => { if (this.invuln <= 0) this.drain(damage); },
      grant: (item, n, at) => this.addItem(item, n, at),
      protects: (x, y) => !!this.homestead?.protects(x, y, true),
      shake: (ms, intensity) => this.cameras.main.shake(ms, intensity),
      burst: (x, y, color, n, speed) => this.fx.burst(x, y, color, n, speed),
      float: (x, y, text, color) => this.floatText(x, y, text, color),
    }, { weather: this.chapter?.weather ?? this.mood.weather, windy: this.chapter?.windy, props: this.level?.props });
    this.skyNow = this.skyTarget();
    this.allies = new RealmAllies(this, {
      player: () => this.player,
      layer: () => this.layer,
      tile: (x, y) => this.tileAt(x, y),
      enemies: () => this.enemies,
      hurtEnemy: (v, damage, dir) => this.hurtEnemy(v as RealmEnemy, damage, dir, false, { knock: 150, lift: -90, heavy: false }),
      lost: () => { this.banner('HE IS DOWN', 'without him there is no way out of here'); this.time.delayedCall(500, () => { if (!this.dead) this.die(); }); },
      fallen: (sprite, dir) => { this.fx.burst(sprite.x, sprite.y - 20, 0x7f0d0d, 10, 130); this.fx.stain(sprite.x, sprite.y, true); this.fx.corpse(sprite, dir, false); },
      hpShare: () => this.hp / this.maxHp,
      heal: (amount, x, y) => { this.hp = Math.min(this.maxHp, this.hp + amount); this.fx.burst(this.player.x, this.player.y - 24, 0xe7e0d4, 5, 60); this.floatText(x, y - 54, 'hold still', '#e7e0d4'); },
      gravity: PHYS.gravityY,
      worldH: this.world.h,
    });

    this.aimRect = this.add.rectangle(0, 0, TILE, TILE).setOrigin(0).setStrokeStyle(2, 0xffffff, 0.9).setDepth(20).setVisible(false);
    this.swordSprite = this.add.image(0, 0, 'realm_sword').setOrigin(0.5, 0.95).setDepth(11).setVisible(false);

    this.darkness = this.add.renderTexture(0, 0, RW, RH).setOrigin(0).setScrollFactor(0).setDepth(50);
    // off the display list: only ever drawn into the darkness texture as an eraser
    this.skyLight = new Phaser.GameObjects.Graphics(this);

    if (!this.pocket) {
      this.worldMap = new RealmMap(this, {
        places: () => this.mapPlaces(),
        pause: (open) => this.menuPause(open),
        travel: (id) => void this.quickTravel(id as ChapterId),
      });
    }
    this.heroMenu = new RealmHeroMenu(this, {
      hero: () => this.hero,
      pause: (open) => this.menuPause(open),
      records: () => this.records(),
      journal: () => this.journalRows(),
    });
    this.dialogue = new RealmDialogue(this, () => this.menuPause(false), () => (this.era.notYsra ? 'young_ysra' : `${this.era.sprite}_ysra`));
    if (this.level) {
      this.director = new StoryDirector({
        world: this.level,
        playerTx: () => Math.floor(this.player.x / TILE),
        spawn: (spec) => { const e = this.spawnEnemy(REALM_ENEMIES[spec.id], (spec.tx + 0.5) * TILE, spec.ty * TILE); e.aware = !!spec.aware; e.sprite.setFlipX(Math.random() < 0.5); return e; },
        alive: (handle) => this.enemies.includes(handle as RealmEnemy),
        scene: (id, done) => this.playScene(id, done),
        checkpoint: (tx) => {
          const floor = this.floorBelow(tx);
          this.spawnPoint = { x: (tx + 0.5) * TILE, y: floor * TILE };
          this.floatText(this.player.x, this.player.y - 60, 'checkpoint', '#a8a29e');
        },
        npc: (texture, tx, ty) => this.placeNpc(texture, tx, ty),
        removeNpc: (texture) => { for (const n of this.npcs) if (n.texture.key === texture) n.destroy(); this.npcs = this.npcs.filter((n) => n.active); },
        tile: (x, y) => this.tileAt(x, y),
        setTile: (x, y, id) => this.setTile(x, y, id),
        rubble: () => this.spawnHazard({ x: this.player.x + (Math.random() - 0.3) * 220, y: this.player.y - 240, texture: 'fx_rubble', vx: 0, vy: 40, gravity: 800, damage: 14, lifespanMs: 2200, solidStops: true }),
        mood: (m) => {
          this.mood = { ...this.mood, ...m };
          if (m.weather) this.env.setWeather(m.weather);
        },
        learn: (element) => this.learnSpell(element),
        giveCoat: () => this.giveCoat(),
        give: (items) => { for (const [item, n] of Object.entries(items)) this.addItem(item as ItemId, n as number, { x: this.player.x, y: this.player.y - 40 }); },
        closeSpell: (element) => this.closeSpell(element),
        spare: (s, tx) => this.setSpare(s, tx),
        hush: () => this.hushHud(),
        becomes: (era) => {
          this.eraNow = era;
          this.charge = null;
          this.art.clearTint();
        },
        blaze: (tx, n) => {
          for (let x = tx; x < tx + n; x++) for (let dy = 0; dy <= 8; dy++) if (Math.random() < 0.6) this.env.ignite(x, this.level!.surface[x] - dy);
        },
        addAllies: (a, tx) => {
          for (let i = 0; i < a.n; i++) this.allies.add(a.texture, (tx - 6 - i * 3) * TILE, this.player.y - 2, a.mode, a.hp);
        },
        dismissAllies: () => this.allies.clear(),
        anyAlerted: () => this.enemies.some((e) => e.aware),
        bellRings: (ids) => {
          this.banner('THE BELL', 'they know she is here');
          this.cameras.main.shake(200, 0.004);
          ids.forEach((id, i) => { const tx = Math.floor(this.player.x / TILE) + 18 + i * 3; if (tx < this.world.w - 2) this.spawnEnemy(REALM_ENEMIES[id], (tx + 0.5) * TILE, this.world.surface[tx] * TILE); });
        },
        casks: () => ({ blasts: this.env.tally.blasts, left: this.env.casksLeft() }),
        startFront: (tx, flood) => this.env.startFront(tx, flood),
        endFront: () => this.env.endFront(),
        resetFront: (tx) => this.env.resetFront(tx),
      });
    }
    if (this.era.pell && hasPell(this.story.cleared)) this.pell = this.add.image(this.player.x, this.player.y - 40, 'npc_pell').setDepth(11);
    this.buildDoorLabels();
    this.buildHud();
    this.buildMinimap(save);
    this.buildInput();
    this.ready = true;
    if (this.chapter) this.banner(this.chapter.title, this.chapter.blurb);
    else if (this.arrived) this.banner(chapterById(this.arrived).title, chapterById(this.arrived).blurb);
    this.cameras.main.fadeIn(300, 0, 0, 0);
    void this.save();
    if (!this.pocket && !this.story.introSeen) {
      this.story.introSeen = true;
      this.playScene('intro');
    }
  }

  /** who she is right now */
  private get era(): EraDef {
    if (this.eraNow) return ERAS[this.eraNow];
    const here = this.chapter?.era;
    if (here) return ERAS[here];
    if (this.region === 'road') return ERAS.black;
    const next = nextChapter(this.story.cleared);
    return ERAS[next?.region === 'past' ? next.era : 'young'];
  }

  /** the palisades follow the story, not the save's edits, and so do the places it has ruined */
  private openRoadGates(): void {
    const { w, tiles } = this.world;
    ROAD_GATES.filter((g) => g.region === this.region).forEach((g, i) => {
      if (!this.story.cleared.includes(g.after)) return;
      const { tx, floorY } = this.world.gates![i];
      for (let dx = 0; dx < 2; dx++) for (let dy = 1; dy <= GATE_DOOR_H; dy++) tiles[(floorY - dy) * w + tx + dx] = T.AIR;
    });
    for (const site of this.world.sites ?? []) {
      const c = chapterById(site.chapter);
      if (!c.after?.ruin || !this.story.cleared.includes(c.id)) continue;
      // burned out: the frame is gone, a few black stakes stand where it was, and the door still opens on what's left
      const floorY = site.ty + 3;
      for (let x = c.siteX - 1; x <= c.siteX + 10; x++) for (let y = floorY - 9; y < floorY; y++) {
        if (tiles[y * w + x] !== T.PORTAL) tiles[y * w + x] = T.AIR;
      }
      for (const dx of [0, 2, 8, 9]) for (let dy = 1; dy <= 2 + (dx % 3); dy++) tiles[(floorY - dy) * w + c.siteX + dx] = T.STAKE;
    }
  }

  private buildDoorLabels(): void {
    const label = (x: number, y: number, text: string, color: number) => {
      const glow = this.add.ellipse(x, y + 26, 44, 60, color, 0.25).setDepth(-0.5);
      this.tweens.add({ targets: glow, alpha: 0.1, duration: 900, yoyo: true, repeat: -1 });
      const t = this.add.text(x, y - 12, text, { fontSize: '10px', fontFamily: 'Georgia, serif', fontStyle: 'bold', color: '#e7e0d4', align: 'center', backgroundColor: '#070406aa', padding: { x: 4, y: 2 } })
        .setOrigin(0.5, 1).setDepth(12);
      this.portalLabels.push(glow, t);
    };
    const level = this.level;
    if (level) {
      label(4 * TILE, (level.entrance.ty - 2) * TILE, '↩ THE ROAD\n▼ to leave', 0x78716c);
      label((level.exit.tx + 1) * TILE, level.exit.ty * TILE, 'ONWARD\n▼ to go', 0xfde68a);
      for (const o of level.omens) {
        const glow = this.add.ellipse((o.tx + 0.5) * TILE, (o.ty) * TILE, 34, 56, 0x7dd3c0, 0.14).setDepth(-0.4);
        this.tweens.add({ targets: glow, alpha: 0.05, duration: 1700, yoyo: true, repeat: -1 });
      }
      return;
    }
    for (const site of this.world.sites ?? []) {
      const c = chapterById(site.chapter);
      const done = this.story.cleared.includes(c.id);
      const open = this.doorOpen(c.id);
      label((site.tx + 1) * TILE, site.ty * TILE, `${done ? '✓ ' : ''}${open ? c.title : '???'}\n${open ? c.blurb : 'not yet'}`, done ? 0x57534e : open ? 0xd97706 : 0x292524);
    }
    ROAD_GATES.filter((g) => g.region === this.region).forEach((g, i) => {
      if (this.story.cleared.includes(g.after)) return;
      const { tx, floorY } = this.world.gates![i];
      label((tx + 1) * TILE, (floorY - 9) * TILE, `${g.label}\nshut`, 0x57534e);
    });
    const cross = this.world.crossing;
    if (cross && this.crossingOpen()) label((cross.tx + 1) * TILE, cross.ty * TILE, `${REGIONS[this.region].doorLabel}\n▼`, 0x7dd3c0);
    const on = this.world.onward;
    if (on && this.onwardOpen()) label((on.tx + 1) * TILE, on.ty * TILE, `${REGIONS[this.region].onward!.label}\n▼`, 0x7dd3c0);
  }

  /** the row a figure at this column would stand on: the first floor below the player's height */
  private floorBelow(tx: number): number {
    for (let ty = Math.floor((this.player.y - 8) / TILE); ty < this.world.h - 1; ty++) if (isSolid(this.tileAt(tx, ty + 1))) return ty + 1;
    return this.world.surface[tx];
  }

  private placeNpc(texture: string, tx: number, ty: number): void {
    this.npcs.push(this.add.image((tx + 0.5) * TILE, ty * TILE, texture).setOrigin(0.5, 1).setDepth(8));
  }

  /** the world holds still while people talk */
  private playScene(id: string, done?: () => void): void {
    this.menuPause(true);
    this.dialogue.play(id, done);
  }

  private tileAt(tx: number, ty: number): number {
    const { w, h, tiles } = this.world;
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return T.BEDROCK;
    return tiles[ty * w + tx];
  }

  private setTile(tx: number, ty: number, id: number): void {
    const { w, tiles } = this.world;
    const index = ty * w + tx;
    tiles[index] = id;
    this.edits.set(index, id);
    if (id === T.AIR) this.layer.removeTileAt(tx, ty);
    else this.layer.putTileAt(id, tx, ty);
    if (id === T.TORCH) this.torches.add(index);
    else this.torches.delete(index);
    this.lightScanTimer = 0;
    this.paintMinimap(index);
  }

  private addItem(item: ItemId, n: number, at?: { x: number; y: number }): void {
    this.inventory[item] = (this.inventory[item] ?? 0) + n;
    if (at && n > 0) this.floatText(at.x, at.y, `+${n} ${ITEM_ICON[item]}`, '#d8c78a');
  }

  private count(item: ItemId): number {
    return this.inventory[item] ?? 0;
  }

  /** mining a trunk fells the whole tree above it, leaves and all */
  private breakTile(tx: number, ty: number): void {
    if (this.homestead?.protects(tx, ty, true)) return;
    const id = this.tileAt(tx, ty);
    const info = this.digInfo(id);
    if (!info || id === T.AIR) return;
    const at = { x: tx * TILE + TILE / 2, y: ty * TILE };
    if (id === T.TRUNK) {
      let top = ty;
      while (this.tileAt(tx, top - 1) === T.TRUNK) top--;
      let bottom = ty;
      while (this.tileAt(tx, bottom + 1) === T.TRUNK) bottom++;
      for (let y = top; y <= bottom; y++) this.setTile(tx, y, T.AIR);
      for (let dy = -3; dy <= 2; dy++) {
        for (let dx = -3; dx <= 3; dx++) if (this.tileAt(tx + dx, top + dy) === T.LEAVES) this.setTile(tx + dx, top + dy, T.AIR);
      }
      this.addItem('wood', (bottom - top + 1) * 2, at);
      return;
    }
    this.setTile(tx, ty, T.AIR);
    this.stats.mined += 1;
    const ore = info.drop ? ORE_XP[info.drop] : undefined;
    if (info.drop) this.addItem(info.drop, 1, at);
    if (ore) this.hero.gainXp(ore);
    // plants and torches don't float: whatever sat on this tile drops too
    const above = this.tileAt(tx, ty - 1);
    if (above === T.HERB || above === T.TORCH) this.breakTile(tx, ty - 1);
  }

  /** place a block/torch; returns whether it happened */
  private placeTile(tx: number, ty: number, item: ItemId): boolean {
    if (this.pocket) return false; // levels are authored: no building your way past them
    if (this.homestead?.protects(tx, ty)) return false;
    const id = PLACES[item];
    if (id === undefined || this.count(item) <= 0 || this.tileAt(tx, ty) !== T.AIR) return false;
    const neighbors = [this.tileAt(tx - 1, ty), this.tileAt(tx + 1, ty), this.tileAt(tx, ty - 1), this.tileAt(tx, ty + 1)];
    if (id === T.TORCH ? !neighbors.some(isSolid) : neighbors.every((n) => n === T.AIR)) return false;
    if (isSolid(id)) {
      const rect = new Phaser.Geom.Rectangle(tx * TILE, ty * TILE, TILE, TILE);
      const bodies = [this.player, ...this.enemies.map((e) => e.sprite)].map((s) => (s.body as Phaser.Physics.Arcade.Body));
      if (bodies.some((b) => Phaser.Geom.Intersects.RectangleToRectangle(rect, new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height)))) return false;
    }
    this.setTile(tx, ty, id);
    this.inventory[item] = this.count(item) - 1;
    this.stats.placed += 1;
    return true;
  }

  // ---------------- HUD ----------------

  private buildHud(): void {
    const font = 'Georgia, serif';
    const hud = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T) =>
      o.setScrollFactor(0).setDepth(60);
    hud(this.add.rectangle(16, 14, 220, 16, 0x100c0d).setOrigin(0).setStrokeStyle(1, 0x7f1d1d));
    this.hpGhost = hud(this.add.rectangle(17, 15, 218, 14, 0xd6b98c).setOrigin(0));
    this.hpBar = hud(this.add.rectangle(17, 15, 218, 14, 0x8f1414).setOrigin(0));
    // the rage: a thin bar right under the blood, once she has one
    this.rageBack = hud(this.add.rectangle(16, 30, 220, 7, 0x100c0d).setOrigin(0).setStrokeStyle(1, 0x4a1010).setVisible(false));
    this.rageBar = hud(this.add.rectangle(17, 31, 0, 5, 0xc2410c).setOrigin(0).setVisible(false));
    this.rageText = hud(this.add.text(HOTBAR_CX, 102, '', { fontSize: '13px', fontFamily: font, fontStyle: 'bold', color: '#f97316', stroke: '#070406', strokeThickness: 3 }).setOrigin(0.5, 0).setVisible(false));
    this.hpText = hud(this.add.text(126, 22, '', { fontSize: '11px', fontFamily: font, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5));
    this.heroText = hud(this.add.text(16, 39, '', { fontSize: '11px', fontFamily: font, fontStyle: 'bold', color: '#d8c78a', lineSpacing: 1 }));
    this.infoText = hud(this.add.text(16, 72, '', { fontSize: '12px', fontFamily: font, color: '#c9c0b4' }));
    this.swordText = hud(this.add.text(RW - 16, 10, '', { fontSize: '13px', fontFamily: font, fontStyle: 'bold', color: '#c9786a' }).setOrigin(1, 0));

    this.buffText = hud(this.add.text(16, 90, '', { fontSize: '12px', fontFamily: font, color: '#a7b89a' }));
    this.breathBack = hud(this.add.rectangle(16, 110, 120, 8, 0x0c1a2e).setOrigin(0).setStrokeStyle(1, 0x38bdf8).setVisible(false));
    this.breathBar = hud(this.add.rectangle(17, 111, 118, 6, 0x38bdf8).setOrigin(0).setVisible(false));

    this.slotLabel = hud(this.add.text(HOTBAR_CX, 64, '', { fontSize: '12px', fontFamily: font, color: '#d8c78a' }).setOrigin(0.5, 0));
    this.comboText = hud(this.add.text(HOTBAR_CX, 82, '', { fontSize: '15px', fontFamily: font, fontStyle: 'bold', color: '#c9352a', stroke: '#070406', strokeThickness: 3 }).setOrigin(0.5, 0));
    this.rebuildHotbar();

    const btn = (y: number, label: string, onTap: () => void) => {
      const b = hud(this.add.rectangle(RW - 52, y, 80, 26, 0x3a2a26).setInteractive({ useHandCursor: true }));
      hud(this.add.text(RW - 52, y, label, { fontSize: '11px', fontFamily: font, fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5));
      b.on('pointerdown', onTap);
    };
    btn(44, 'PAUSE', () => this.pauseRealm());
    btn(76, 'CRAFT', () => this.toggleCraft());
    if (this.homestead) btn(108, 'HOME · H', () => this.toggleHome());
    btn(this.homestead ? 140 : 108, 'YSRA · I', () => this.toggleHeroMenu());
    if (this.worldMap) btn(172, 'MAP · M', () => this.toggleMap());
    this.homeText = hud(this.add.text(16, 122, '', { fontSize: '12px', fontFamily: font, color: '#a7b89a' }));
    this.objectiveText = hud(this.add.text(16, 142, '', { fontSize: '12px', fontFamily: 'Georgia, serif', color: '#f9d68c', wordWrap: { width: 510 } }));

    this.promptText = hud(this.add.text(RW / 2, RH - 60, '', {
      fontSize: '14px', fontFamily: font, fontStyle: 'bold', color: '#ffffff', backgroundColor: '#070406cc', padding: { x: 8, y: 4 },
    }).setOrigin(0.5).setVisible(false));
    this.promptText.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      if (!this.ready || this.dead || this.homestead?.open || this.craftPanel?.visible || this.heroMenu?.open || this.dialogue.open) return;
      const door = this.doorHere();
      if (door) this.useDoor(door);
      else if (!this.homestead?.placing) this.homestead?.interact();
    });
    this.bossBack = hud(this.add.rectangle(RW / 2, 112, 404, 14, 0x100c0d).setStrokeStyle(1, 0x8f1414).setVisible(false));
    this.bossBar = hud(this.add.rectangle(RW / 2 - 200, 112, 400, 10, 0x8f1414).setOrigin(0, 0.5).setVisible(false));
    this.stanceBar = hud(this.add.rectangle(RW / 2 - 200, 122, 0, 4, 0xd6b98c).setOrigin(0, 0.5).setVisible(false));
    this.bossText = hud(this.add.text(RW / 2, 97, '', { fontSize: '12px', fontFamily: font, fontStyle: 'bold', color: '#d8b0a8' }).setOrigin(0.5).setVisible(false));
    this.bannerText = hud(this.add.text(RW / 2, RH / 2 - 90, '', {
      fontSize: '26px', fontFamily: font, fontStyle: 'bold', color: '#d8c78a', align: 'center', stroke: '#070406', strokeThickness: 5, wordWrap: { width: 860 },
    }).setOrigin(0.5).setAlpha(0).setDepth(65));

    const hint = hud(this.add.text(RW / 2, RH - 12,
      'A/D move · W jump · J strike ×3, hold to charge · L dodge · V block · R rage · K use · Q potion · C coat · E craft · S door    🎮 A jump · X strike · B dodge · ▼ block · RT+LT rage · RT use · Y craft · ▼ door',
      { fontSize: '11px', fontFamily: font, color: '#a59c90' }).setOrigin(0.5, 1));
    if (!this.sys.game.device.os.desktop) hint.setVisible(false); // the phone has its buttons on screen
    this.tweens.add({ targets: hint, alpha: 0, delay: 25_000, duration: 1500 });

    if (!this.sys.game.device.os.desktop) this.buildTouchControls();
    this.updateHud();
  }

  private learnSpell(element: Element): void {
    if (!this.story.spells.includes(element)) this.story.spells.push(element);
    this.story.spell = element;
    this.buildSpellButton();
    void this.save();
  }

  /** the Long Tally up in front of her: most of what comes from that side stops there */
  private updateGuard(want: boolean): void {
    const up = want && !this.era.unarmed && !this.dead && this.dash.ms <= 0 && this.coat.spent <= 0;
    if (up) {
      this.tweens.killTweensOf(this.swordSprite);
      this.swordSprite.setTexture(this.era === ERAS.black ? 'realm_sword' : 'realm_blade');
      this.swordSprite.setPosition(this.player.x + this.facing * 14, this.player.y - 20).setFlipX(this.facing < 0).setVisible(true).setAngle(this.facing * -12);
    } else if (this.guarding) this.swordSprite.setVisible(false);
    this.guarding = up;
  }

  private get rageAwake(): boolean {
    return this.story.rage !== undefined || this.story.cleared.includes('keep');
  }

  /** it's Ysra's, once she's grown into it: not a child's, and not anyone else's */
  private get rageEra(): boolean {
    return this.era === ERAS.black || this.era === ERAS.young || this.era === ERAS.stump;
  }

  private get rageDef(): RageStage {
    return RAGE_STAGES[Math.max(0, rageStage(this.story.cleared, this.story.rage ?? 0))];
  }

  private get ragePriceNow(): number {
    return ragePrice(rageXpLevel(this.story.rageXp ?? 0));
  }

  private gainRage(amount: number): void {
    if (!this.rageAwake || !this.rageEra) return;
    const wasFull = this.rage.full;
    this.rage.add(amount);
    if (this.rage.full && !wasFull) {
      this.floatText(this.player.x, this.player.y - 62, 'LET IT OUT', '#f97316');
      for (const p of readPads(this.time.now)) rumble(p.index, 160, 0.5);
    }
  }

  private gainRageXp(amount: number): void {
    this.story.rageXp = (this.story.rageXp ?? 0) + amount;
    if (this.ragePriceNow < 1 && !this.story.ragePays) {
      this.story.ragePays = true;
      this.banner('IT PAYS NOW', 'What it takes from her, it gives back with interest.');
    }
  }

  private landedHit(): void {
    this.hero.hitLanded();
    this.gainRage(RAGE_PER_HIT);
    if (this.rage.active > 0) this.gainRageXp(RAGE_XP_HIT);
  }

  private buildRageButton(): void {
    if (!this.rageAwake || !this.rageEra || this.rageButton || this.sys.game.device.os.desktop || !this.touchZone) return;
    this.rageButton = true;
    this.touchZone(105, RH - 150, '🔥', (d) => { if (d) this.releaseRage(); });
  }

  /** it's full, and she lets it go. Each time counts, and it never forgets. */
  private releaseRage(): void {
    if (!this.rageAwake || !this.rageEra || this.dead || !this.ready) return;
    const def = this.rageDef;
    const first = !!this.boss?.def.unlosable;
    if (!this.rage.release(first ? FIRST_RAGE_MS : def.ms, first ? FIRST_RAGE_DAMAGE : def.damage)) {
      if (this.rage.active <= 0) this.floatText(this.player.x, this.player.y - 56, `not yet · ${Math.floor(this.rage.meter)}%`, '#a8a29e');
      return;
    }
    this.story.rage = (this.story.rage ?? 0) + 1;
    this.gainRageXp(RAGE_XP_RELEASE);
    this.cameras.main.flash(180, 140, 30, 0);
    this.cameras.main.shake(200, 0.009);
    this.fx.burst(this.player.x, this.player.y - 24, 0xf97316, 18, 180);
    for (const p of readPads(this.time.now)) rumble(p.index, 300, 0.9);
    if (def.shock) this.shockwave(this.swordDamage());
    const stage = rageStage(this.story.cleared, this.story.rage);
    if (stage > (this.story.rageSeen ?? -1)) {
      this.story.rageSeen = stage;
      this.banner(RAGE_STAGES[stage].name, RAGE_STAGES[stage].line);
    } else this.banner(first ? 'RAGE' : def.name);
  }

  /** the first fight: she goes down, and what gets up isn't sorry about it */
  private wakeRage(): void {
    const first = this.story.rage === undefined;
    this.story.rage = this.story.rage ?? 0;
    this.buildRageButton();
    this.hp = Math.max(this.hp, Math.ceil(this.maxHp * RAGE_WAKES_AT));
    this.invuln = RAGE_WAKE_INVULN_MS;
    this.rage.meter = RAGE_MAX;
    this.rage.active = 0;
    this.releaseRage();
    if (first) this.playScene('rage_wakes');
    void this.save();
  }

  private updateRage(dt: number): void {
    const owed = this.rage.tick(dt);
    if (owed !== undefined) {
      this.art.clearTint();
      if (owed > 0) {
        // all of it, at once. It takes her to the edge, and it doesn't take her over: nothing is won by dying after the fight
        this.hp = Math.max(1, this.hp - owed);
        this.sinceHit = 0;
        this.cameras.main.flash(220, 150, 20, 40);
        this.cameras.main.shake(180, 0.008);
        this.fx.burst(this.player.x, this.player.y - 24, 0x7f0d0d, 14, 130);
        this.floatText(this.player.x, this.player.y - 60, `-${Math.round(owed)} · it all lands`, '#ef4444');
      } else this.floatText(this.player.x, this.player.y - 56, 'it leaves her cold', '#a8a29e');
    }
    if (this.rage.active > 0) {
      this.art.setTint(Math.floor(this.time.now / 90) % 2 ? 0xf97316 : 0xdc2626);
      this.rageEmbers -= dt;
      if (this.rageEmbers <= 0) { this.rageEmbers = RAGE_EMBERS_MS; this.fx.burst(this.player.x, this.player.y - 26, 0xf97316, 3, 70); }
    }
    const show = this.rageAwake && this.rageEra && !this.hushed;
    this.rageBack?.setVisible(show);
    this.rageBar?.setVisible(show);
    this.rageText?.setVisible(show && (this.rage.full || this.rage.active > 0));
    if (!show) return;
    const pulse = this.rage.full && this.rage.active <= 0 && Math.floor(this.time.now / 180) % 2 === 0;
    this.rageBar!.width = 218 * this.rage.meter / RAGE_MAX;
    this.rageBar!.fillColor = this.rage.active > 0 ? 0xf97316 : pulse ? 0xfde68a : 0xc2410c;
    const owes = this.rage.debt > 0 ? ` · ${Math.round(this.rage.debt)} waiting` : '';
    this.rageText!.setText(this.rage.active > 0 ? `${Math.ceil(this.rage.active / 1000)}s${owes}` : '🔥 RAGE IS FULL');
  }

  private giveCoat(): void {
    this.story.coat = true;
    this.buildCoatButton();
    this.banner('THE IRON COAT', this.sys.game.device.os.desktop ? 'C, or both bumpers · on and off' : '⛨ · on and off, while you still can');
    void this.save();
  }

  private buildCoatButton(): void {
    if (!this.story.coat || this.coatButton || this.sys.game.device.os.desktop || !this.touchZone) return;
    this.coatButton = true;
    this.touchZone(RW - 105, RH - 226, '⛨', (d) => { if (d) this.toggleCoat(); });
  }

  private toggleCoat(): void {
    if (!this.story.coat || this.era !== ERAS.black || this.dead || !this.ready) return;
    if (this.coat.toggle()) {
      if (this.coat.on) { this.cameras.main.flash(120, 90, 10, 10); this.fx.burst(this.player.x, this.player.y - 24, 0x7f1d1d, 10, 110); }
      else this.art.clearTint();
      return;
    }
    const why = this.coat.on ? 'it will not come off' : this.coat.spent > 0 ? 'she cannot' : `not yet · ${Math.ceil(this.coat.cooldown / 1000)}s`;
    this.floatText(this.player.x, this.player.y - 56, why, '#a8a29e');
  }

  /** the coat eats her while it's on, and past a point it isn't hers to take off */
  private updateCoat(dt: number): void {
    const witch = this.allies?.list.find((a) => a.mode === 'cast' && a.downMs === undefined && Math.abs(a.sprite.x - this.player.x) < COAT_WITCH_PX);
    const { drain, event } = this.coat.tick(dt, this.hp / this.maxHp, !!witch);
    this.hp = Math.max(1, this.hp - drain);
    if (event !== 'none') {
      this.art.clearTint();
      this.cameras.main.flash(160, 40, 0, 0);
      if (event === 'called') this.floatText(witch!.sprite.x, witch!.sprite.y - 54, 'YSRA.', '#a7c9a0');
      else this.floatText(this.player.x, this.player.y - 56, 'it lets her go', '#a8a29e');
      this.updateHud();
    }
    if (this.coat.on) this.art.setTint(this.coat.broken && Math.floor(this.time.now / 140) % 2 ? 0xdc2626 : 0x5a2424);
  }

  private coatLabel(): string {
    if (!this.story.coat) return '';
    if (this.coat.on) return this.coat.broken ? ' · ⛨ BREAKING' : ' · ⛨ ON';
    return this.coat.cooldown > 0 ? ` · ⛨ ${Math.ceil(this.coat.cooldown / 1000)}s` : ' · ⛨ ready';
  }

  /** only once she has something to cast */
  private buildSpellButton(): void {
    if (!this.story.spells.length || this.sys.game.device.os.desktop || !this.touchZone) return;
    if (!this.spellButton) {
      this.spellButton = true;
      this.touchZone(RW - 195, RH - 140, '✦', (d) => { if (d) this.castSpell(); });
    }
    if (!this.spellSwitch && this.story.spells.length > 1) {
      this.spellSwitch = true;
      this.touchZone(RW - 195, RH - 226, '⇄', (d) => { if (d) this.cycleSpell(); });
    }
  }

  /** what still answers: the stones go cold one at a time, at the end */
  private get liveSpells(): Element[] {
    return this.chapter?.noMagic ? [] : this.story.spells.filter((e) => !this.closedSpells.has(e));
  }

  private get readySpell(): Element | undefined {
    const { spell } = this.story;
    const live = this.liveSpells;
    return spell && live.includes(spell) ? spell : live.at(-1);
  }

  private closeSpell(element: Element): void {
    if (!this.story.spells.includes(element) || this.closedSpells.has(element)) return;
    this.closedSpells.add(element);
    this.banner(`${SPELLS[element]?.name?.toUpperCase()} GOES OUT`, 'Somewhere, a stone has gone cold.');
  }

  /** someone on the ground in the road, and it's up to you */
  private setSpare(s: { texture: string; strike: string; pass: string }, tx: number): void {
    const x = (tx + 22) * TILE;
    const y = (this.level?.surface[tx + 22] ?? 0) * TILE;
    this.spareNow = { ...s, sprite: this.add.image(x, y, s.texture).setOrigin(0.5, 1).setDepth(9).setAngle(80) };
    this.banner('HE CANNOT FIGHT BACK', 'Strike him, or walk past him.');
  }

  private updateSpare(): void {
    const s = this.spareNow;
    if (!s || this.dialogue.open) return;
    if (this.player.x > s.sprite.x + SPARE_PAST_PX) this.settleSpare(false);
  }

  private settleSpare(struck: boolean): void {
    const s = this.spareNow!;
    this.spareNow = undefined;
    this.story.struck = struck;
    if (struck) {
      this.fx.burst(s.sprite.x, s.sprite.y - 12, 0x7f0d0d, 12, 120);
      this.fx.stain(s.sprite.x, s.sprite.y, true);
      s.sprite.setTint(0x5a4a4a);
    }
    this.playScene(struck ? s.strike : s.pass);
  }

  /** nothing on the screen but her and the hill */
  private hushHud(): void {
    this.hushed = true;
    for (const o of this.children.list) {
      const d = o as Phaser.GameObjects.Image;
      if (d.depth >= 60 && d.depth < 80 && d.setVisible) d.setVisible(false);
    }
  }

  private cycleSpell(): void {
    const spells = this.liveSpells;
    if (spells.length < 2) return;
    const next = spells[(spells.indexOf(this.readySpell!) + 1) % spells.length];
    this.story.spell = next;
    this.floatText(this.player.x, this.player.y - 56, `✦ ${SPELLS[next]?.name}`, '#c4b5fd');
  }

  private breathLabel(): string {
    if (!this.liveSpells.length) return '';
    const max = maxBreath(this.story.omens.length);
    return ` · ✦ ${SPELLS[this.readySpell!]?.name} ${Math.floor(Math.min(this.spellPool, max))}/${max}`;
  }

  /** Ysra's magic works the world: fire stands on the air in front of her and catches what will burn */
  private castSpell(): void {
    const known = this.readySpell;
    const spell = known && SPELLS[known];
    if (!known || !spell || !this.ready || this.dead || this.era.unarmed || this.dash.ms > 0) return;
    const max = maxBreath(this.story.omens.length);
    this.spellPool = Math.min(this.spellPool, max);
    if (this.spellPool < spell.cost) { this.floatText(this.player.x, this.player.y - 56, 'no breath', '#a8a29e'); return; }
    this.spellPool -= spell.cost;
    const tx = Math.floor(this.player.x / TILE);
    const feet = Math.floor((this.player.y - 6) / TILE);
    const rows = [feet, Math.floor((this.player.y - 24) / TILE)];
    this.fx.burst(this.player.x + this.facing * 16, this.player.y - 26, known === 'fire' ? 0xf97316 : known === 'wind' ? 0xd6d3d1 : 0x60a5fa, 6, 120, this.facing);
    if (known === 'wind') {
      const range = spell.reach * TILE;
      this.env.gale(this.player.x, this.player.y, this.facing, range);
      for (const e of this.enemies) {
        const ahead = (e.sprite.x - this.player.x) * this.facing;
        if (ahead < 0 || ahead > range || Math.abs(e.sprite.y - this.player.y) > 70) continue;
        (e.sprite.body as Phaser.Physics.Arcade.Body).setVelocity(this.facing * GALE_KNOCK, -GALE_LIFT);
        e.timer = Math.max(e.timer, GALE_STAGGER_MS);
        e.attack = 'none';
      }
      if (this.boss && (this.boss.sprite.x - this.player.x) * this.facing > 0 && Math.abs(this.boss.sprite.x - this.player.x) < range && galeBoss(this.boss)) this.floatText(this.boss.sprite.x, this.boss.sprite.y - 70, 'OFF BALANCE', '#c4b5fd');
      return;
    }
    // water also reaches the floor beneath her: that's where the pitch is
    if (known === 'water') rows.push(feet + 1, feet + 2);
    if (known === 'earth') {
      if (!this.pocket) { this.floatText(this.player.x, this.player.y - 56, 'the road will not answer', '#a8a29e'); this.spellPool += spell.cost; return; }
      this.env.apply('earth', tx + this.facing * spell.reach, feet);
      this.cameras.main.shake(90, 0.004);
      return;
    }
    for (const ty of rows) {
      for (let d = known === 'water' ? 0 : 1; d <= spell.reach; d++) {
        const x = tx + this.facing * d;
        if (isSolid(this.tileAt(x, ty))) { if (known === 'water' && ty > feet) continue; break; }
        this.env.apply(known, x, ty);
      }
    }
  }

  private buildTouchControls(): void {
    const zone = (x: number, y: number, label: string, set: (down: boolean) => void) => {
      const r = this.add.circle(x, y, 38, 0xffffff, 0.14).setScrollFactor(0).setDepth(60).setInteractive();
      this.add.text(x, y, label, { fontSize: '20px', color: '#ffffff' }).setOrigin(0.5).setScrollFactor(0).setDepth(61);
      r.on('pointerdown', () => set(true));
      r.on('pointerup', () => set(false));
      r.on('pointerout', () => set(false));
    };
    zone(60, RH - 60, '◀', (d) => { this.touch.left = d; });
    zone(150, RH - 60, '▶', (d) => { this.touch.right = d; });
    zone(RW - 150, RH - 60, '⚔', (d) => { if (d && !this.touch.attack) this.touchAttackPressed = true; this.touch.attack = d; });
    zone(RW - 60, RH - 60, '⤒', (d) => { if (d && !this.touch.jump) this.touchJumpPressed = true; this.touch.jump = d; });
    zone(RW - 105, RH - 140, '⟲', (d) => { if (d) this.touchDodgePressed = true; });
    zone(RW - 240, RH - 60, 'USE', (d) => { if (d && !this.touch.use) this.touchUsePressed = true; this.touch.use = d; });
    zone(RW - 285, RH - 140, '🛡', (d) => { this.touch.guard = d; });
    zone(RW - 285, RH - 226, '🧪', (d) => { if (d) this.drinkPotion(); });
    this.touchZone = zone;
    this.buildSpellButton();
    this.buildCoatButton();
    this.buildRageButton();
  }

  private banner(title: string, sub = ''): void {
    this.bannerText.setFontSize(26).setText(sub ? `${title}\n${sub}` : title).setAlpha(1);
    // faded by the scene clock in updateHud, not a tween: hit stop slows tweens, and in a long fight
    // the title used to hang over the screen for half a minute
    this.bannerAt = this.time.now;
  }

  private updateHud(): void {
    this.objectiveText?.setText(this.objective());
    const home = this.homestead?.home;
    const dx = home ? (home.tx + 1.5) * TILE - this.player.x : 0;
    const dy = home ? (home.ty + 1) * TILE - this.player.y : 0;
    const distance = Math.round(Math.hypot(dx, dy) / TILE);
    this.homeText?.setText(this.homestead ? `${home ? distance < 4 ? '⌂ Home' : `⌂ Home ${Math.abs(dy) > Math.abs(dx) ? dy < 0 ? '↑' : '↓' : dx < 0 ? '←' : '→'} ${distance} m` : 'H / LT · build a homestead'}${this.homestead.warmth() ? ' · Warmth +' : ''}` : '');
    const hpWidth = 218 * Math.max(0, this.hp) / this.maxHp;
    this.hpBar.width += (hpWidth - this.hpBar.width) * 0.35;
    // the part you just lost lingers, then drains
    this.hpGhost.width = hpWidth > this.hpGhost.width ? hpWidth : this.hpGhost.width + (hpWidth - this.hpGhost.width) * 0.05;
    this.hpText.setText(`HP ${Math.ceil(Math.max(0, this.hp))} / ${this.maxHp}`);
    this.buffText.setText(BREW_IDS.filter((b) => (this.buffs[b] ?? 0) > 0).map((b) => `${ITEM_ICON[b]} ${Math.ceil(this.buffs[b]! / 1000)}s`).join('  '));
    const h = this.hero;
    const xp = h.xpProgress();
    this.heroText.setText(`${this.era.who ?? 'Ysra Vane'} · Lv ${xp.level}${xp.level < 20 ? ` · ${xp.into}/${xp.need} XP` : ''}\n${h.unbanked ? `+${h.unbanked} unbanked` : 'all XP banked'}`
      + `${h.stats.guardPips ? ` · 🛡${'◆'.repeat(h.guard)}${'◇'.repeat(h.stats.guardPips - h.guard)}` : ''}${h.stats.revives ? ` · ✚${h.revivesLeft}` : ''}`);
    this.comboText.setText(h.combo > 1 ? `COMBO ×${h.combo} · +${Math.round((h.comboMult - 1) * 100)}%` : '');
    const showBreath = this.breath < BREATH_MAX;
    this.breathBack.setVisible(showBreath);
    this.breathBar.setVisible(showBreath).width = 118 * (this.breath / BREATH_MAX);
    const b = this.boss;
    for (const o of [this.bossBack, this.bossBar, this.bossText]) o.setVisible(!!b);
    this.stanceBar.setVisible(!!b && fightsBack(b));
    if (b && fightsBack(b)) {
      const broken = b.phase === 'staggered';
      const worn = broken ? 1 : 1 - (b.data.poise ?? maxPoise(b)) / maxPoise(b);
      this.stanceBar.width += (400 * worn - this.stanceBar.width) * 0.3;
      this.stanceBar.setFillStyle(broken ? 0xfde047 : worn > 0.7 ? 0xf59e0b : 0xd6b98c);
    }
    if (b) {
      this.bossBar.width += (400 * (b.def.surviveMs ? 1 - (b.data.elapsed ?? 0) / b.def.surviveMs : b.hp / b.def.hp) - this.bossBar.width) * 0.3;
      const held = b.def.surviveMs ? ` · hold on ${Math.ceil((b.def.surviveMs - (b.data.elapsed ?? 0)) / 1000)}s` : b.phase === 'staggered' ? ' · OPEN' : secondWind(b) ? ' · SECOND WIND' : enraged(b) ? ' · ENRAGED' : '';
      this.bossText.setText(`${b.def.name}${held}`);
    }
    if (this.chapter) {
      this.infoText.setText(`${this.chapter.title} · 🧪 ${this.count('potion')} · ➶ ${this.count('bolt')}${this.breathLabel()}${this.coatLabel()}`);
    } else {
      const night = nightFactor(this.clock) > 0.5;
      const depth = this.depthTiles();
      this.infoText.setText(`${night ? '🌙 Night' : '☀ Day'} · ${depth > 0 ? `${depth} m deep` : 'surface'} · 🧪 ${this.count('potion')} · ➶ ${this.count('bolt')}${this.breathLabel()}${this.coatLabel()}`);
    }
    this.swordText.setText(`⚔ ${this.era === ERAS.black ? SWORDS[this.sword].name : this.era.blade} (${Math.round(this.swordDamage() * this.hero.stats.damageMult)})`);
    this.slots.forEach((slot, i) => {
      const selected = i === this.slot;
      this.slotBoxes[i]?.setStrokeStyle(selected ? 3 : 2, selected ? 0xb08a2c : 0x3a2a26);
      this.slotTexts[i]?.setText(this.slotIcon(slot));
    });
    const label = this.slotName(this.slots[this.slot]);
    if (label !== this.slotLabelShown) { this.slotLabelShown = label; this.slotLabelAt = this.time.now; }
    const labelAge = this.time.now - this.slotLabelAt;
    this.slotLabel.setText(label).setAlpha(Phaser.Math.Clamp(1 - (labelAge - 3500) / 600, 0, 1));
    const bannerAge = this.time.now - this.bannerAt;
    if (bannerAge >= 0 && bannerAge < 4000) this.bannerText.setAlpha(Phaser.Math.Clamp(1 - (bannerAge - 2600) / 900, 0, 1));
  }

  private slotIcon(slot: Slot): string {
    return slot === 'pickaxe' ? '' : `${this.count(slot)}`;
  }

  private slotName(slot: Slot | undefined): string {
    if (!slot) return '';
    if (slot === 'pickaxe') return PICKAXES[this.pickaxe].name;
    if (slot === 'bolt') return `${this.era.missile} · ×${this.count('bolt')}`;
    if (slot === 'cannon') return `Crossbow, loaded with shot · it bursts on what it hits · ×${this.count('cannon')}`;
    const brew = (BREW_IDS as string[]).includes(slot) ? ` · ${BREWS[slot as BrewId].effect}` : '';
    return `${ITEM_NAME[slot]} ×${this.count(slot)}${brew}`;
  }

  private rebuildHotbar(): void {
    if (!this.hero || !this.slotLabel) return;
    for (const o of [...this.slotBoxes, ...this.slotTexts]) o.destroy();
    this.slotBoxes = [];
    this.slotTexts = [];
    const n = this.slots.length;
    // between the HP column and the button column
    const gap = Math.min(52, Math.floor((HOTBAR_X1 - HOTBAR_X0) / n));
    const size = gap - 4;
    this.slots.forEach((_, i) => {
      const x = HOTBAR_CX + (i - (n - 1) / 2) * gap;
      const box = this.add.rectangle(x, 30, size, size, 0x100c0d, 0.85).setStrokeStyle(2, 0x3a2a26).setInteractive().setScrollFactor(0).setDepth(60);
      box.on('pointerdown', () => {
        this.slot = i;
        const slot = this.slots[i];
        // something you drink is drunk: there's nothing to aim
        if (slot === 'potion') this.drinkPotion();
        else if ((BREW_IDS as string[]).includes(slot)) this.drinkBrew(slot as BrewId);
      });
      this.slotBoxes.push(box);
      this.add.image(x, 30, `icon_${this.slots[i]}`).setScrollFactor(0).setDepth(60);
      this.slotTexts.push(this.add.text(x + size / 2 - 3, 30 + size / 2 - 2, '', { fontSize: '11px', fontFamily: 'Georgia, serif', fontStyle: 'bold', color: '#d8d0c4', stroke: '#050204', strokeThickness: 3 }).setOrigin(1, 1).setScrollFactor(0).setDepth(61));
    });
    if (this.ready) this.updateHud(); // buildHud() refreshes once everything exists
  }

  private floatText(x: number, y: number, text: string, color: string): void {
    const t = this.add.text(x, y, text, { fontSize: '12px', fontFamily: 'Georgia, serif', fontStyle: 'bold', color })
      .setOrigin(0.5).setDepth(45);
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }

  // ---------------- input ----------------

  private buildInput(): void {
    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = kb.addKeys({
      a: K.A, d: K.D, w: K.W, space: K.SPACE, j: K.J, k: K.K, e: K.E, q: K.Q, esc: K.ESC,
      up: K.UP, down: K.DOWN, left: K.LEFT, right: K.RIGHT,
      one: K.ONE, two: K.TWO, three: K.THREE, four: K.FOUR, five: K.FIVE, six: K.SIX,
      seven: K.SEVEN, eight: K.EIGHT, nine: K.NINE, zero: K.ZERO, s: K.S, tab: K.TAB, h: K.H, i: K.I, l: K.L, m: K.M, f: K.F, g: K.G, c: K.C, v: K.V, r: K.R,
    }) as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', () => { this.lastMouseMove = this.time.now; });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.ending) {
        if (this.endingReady) this.leaveEnding();
        return;
      }
      if (over.length > 0 || this.craftPanel?.visible || this.homestead?.open || this.heroMenu?.open || this.dialogue.open || this.dead || !this.ready) return;
      this.lastMouseMove = this.time.now;
      if (pointer.rightButtonDown()) this.swing();
      else { this.pointerUse = true; this.pointerPressed = true; this.usePointer = pointer; }
    });
    // lifting a thumb off the move button must not stop the other hand
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => { if (!this.usePointer || pointer === this.usePointer) { this.pointerUse = false; this.usePointer = undefined; } });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.cycleSlot(dy > 0 ? 1 : -1));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointermove');
      this.input.off('pointerdown');
      this.input.off('pointerup');
      this.input.off('wheel');
      kb.removeAllKeys(true);
    });
  }

  private cycleSlot(dir: number): void {
    this.slot = (this.slot + dir + this.slots.length) % this.slots.length;
  }

  private toggleMap(): void {
    if (!this.worldMap) return;
    if (!this.worldMap.open) {
      if (!this.ready || this.dead || this.homestead?.open || this.craftPanel?.visible || this.heroMenu?.open || this.ending || this.dialogue.open) return;
      if (this.enemies.some((e) => e.hp > 0 && Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, this.player.x, this.player.y) < 160)) {
        this.banner('NOT NOW', 'not with them this close');
        this.bannerText.setFontSize(18);
        return;
      }
      this.homestead?.cancelPlacement();
    }
    this.worldMap.toggle();
  }

  /** every door on both roads, in the order you'd walk them */
  private mapPlaces(): MapPlace[] {
    const next = nextChapter(this.story.cleared);
    const px = this.player.x / TILE;
    const nearest = CHAPTERS.filter((c) => c.region === this.region).reduce((a, b) => (Math.abs(b.siteX - px) < Math.abs(a.siteX - px) ? b : a));
    // by where they stand on the road, so a level added later, or one off the path, sits where you'd find it
    return [...CHAPTERS].sort((a, b) => a.siteX - b.siteX).map((c) => ({
      id: c.id, title: c.optional ? `${c.title} · off the path` : c.title, blurb: c.blurb, region: c.region, regionName: REGIONS[c.region].name,
      cleared: this.story.cleared.includes(c.id), next: c.id === next?.id, here: c === nearest,
    }));
  }

  /** the long way, without the walking: she arrives at the door, and it's open to her */
  private async quickTravel(id: ChapterId): Promise<void> {
    if (!this.ready) return;
    const c = chapterById(id);
    const at = { x: (c.siteX + 5) * TILE, y: FLAT_Y * TILE };
    if (!this.story.visited.includes(id)) this.story.visited.push(id);
    if (c.region !== this.region) { await this.crossRegion(c.region, { at, arrived: id }); return; }
    this.ready = false;
    (this.player.body as Phaser.Physics.Arcade.Body).reset(at.x, at.y);
    if (!this.homestead?.home) this.spawnPoint = at;
    await this.save();
    this.handedOff = true;
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.time.delayedCall(420, () => this.scene.restart({ arrived: id }));
  }

  private toggleHeroMenu(): void {
    if (!this.heroMenu?.open && (!this.ready || this.dead || this.homestead?.open || this.craftPanel?.visible || this.ending || this.dialogue.open)) return;
    this.homestead?.cancelPlacement();
    this.heroMenu?.toggle();
  }

  /** every full-screen menu freezes the world the same way */
  private menuPause(open: boolean): void {
    this.pointerUse = false;
    this.mining = null;
    this.touch = { left: false, right: false, jump: false, attack: false, use: false, guard: false };
    this.touchJumpPressed = false;
    this.touchAttackPressed = false;
    this.charge = null;
    this.art?.clearTint();
    this.endWarp();
    if (open) { this.physics.pause(); this.aimRect?.setVisible(false); } else this.physics.resume();
  }

  private records(): string[] {
    const s = this.stats;
    const minutes = Math.floor(s.playMs / 60_000);
    return [
      `⛏ ${s.mined} mined · 🧱 ${s.placed} placed · ⚒ ${s.crafted} crafted · ⏳ ${Math.floor(minutes / 60)}h ${minutes % 60}m`,
      `⚔ ${s.slain} slain · 👑 ${s.bosses} Defaulters · ✝ ${s.deaths} deaths`,
      `${this.story.cleared.length}/${CHAPTERS.length} levels cleared · ${this.story.omens.length} flood stones found`,
    ];
  }

  private journalRows(): PanelRow[] {
    const cleared = CHAPTERS.filter((c) => this.story.cleared.includes(c.id)).map((c) => ({ label: `${c.title} · ${c.journal}`, enabled: true }));
    const next = nextChapter(this.story.cleared);
    return [...cleared, ...(next ? [{ label: `Ahead: ${next.title}. ${next.blurb}.`, enabled: true, color: '#f9d68c' }] : [])];
  }

  /** the line under the HP bar: where the story wants you */
  private objective(): string {
    if (this.pocket) {
      if (this.env?.frontX !== undefined) return 'Keep moving.';
      if (this.director?.horde) return `${this.director.horde.slain} of ${this.director.horde.def.count} dead. ${this.director.horde.def.label ?? 'Hold the pass.'}`;
      return this.director?.holdsOpen ? 'The way is barred. Cut them down, or burn them out.' : '';
    }
    const next = nextChapter(this.story.cleared);
    if (!next) return 'The account is closed.';
    if (next.region !== this.region) {
      const onward = REGIONS[this.region].onward;
      const goOn = onward?.to === next.region;
      const back = ((goOn ? this.world.onward : this.world.crossing)?.tx ?? 0) - Math.floor(this.player.x / TILE);
      return `⚑ ${goOn ? onward!.label : REGIONS[this.region].doorLabel} · ${Math.abs(back)} m ${back < 0 ? 'west' : 'east'}`;
    }
    const dist = next.siteX + 5 - Math.floor(this.player.x / TILE);
    return `⚑ ${next.title} · ${Math.abs(dist)} m ${dist < 0 ? 'west' : 'east'}`;
  }

  private pauseRealm(): void {
    if (!this.ready || !this.scene.isActive()) return;
    this.pointerUse = false;
    this.touch = { left: false, right: false, jump: false, attack: false, use: false, guard: false };
    void this.save();
    this.scene.launch('Pause');
    this.scene.pause();
  }

  // ---------------- crafting ----------------

  private toggleHome(): void {
    if (this.homestead?.placing) this.homestead.cancelPlacement();
    else this.homestead?.toggle();
  }

  private toggleCraft(): void {
    if (!this.ready || this.dead || this.homestead?.open || this.heroMenu?.open || this.ending || this.dialogue.open) return;
    this.homestead?.cancelPlacement();
    if (!this.craftPanel) this.buildCraftPanel();
    const open = !this.craftPanel!.visible;
    this.craftPanel!.setVisible(open);
    this.menuPause(open);
    if (open) { this.craftNote?.setText(''); this.refreshCraft(); }
  }

  private buildCraftPanel(): void {
    const font = 'Georgia, serif';
    const panel = this.add.container(RW / 2, RH / 2).setScrollFactor(0).setDepth(80);
    // both take the tap, so nothing reaches the HUD or the touch controls beneath; outside the bench closes it
    panel.add(this.add.rectangle(0, 0, RW, RH, 0x020102, 0.7).setInteractive().on('pointerdown', () => this.toggleCraft()));
    panel.add(this.add.rectangle(0, 0, 900, 480, 0x070406, 0.96).setStrokeStyle(2, 0x7f1d1d).setInteractive());
    panel.add(this.add.rectangle(408, -212, 72, 44, 0x1a1012).setStrokeStyle(1, 0x7f1d1d).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.toggleCraft()));
    panel.add(this.add.text(408, -212, '✕', { fontSize: '20px', fontFamily: font, color: '#e7e0d4' }).setOrigin(0.5));
    panel.add(this.add.text(0, -218, 'THE BENCH', { fontSize: '18px', fontFamily: font, fontStyle: 'bold', color: '#c9b7a0' }).setOrigin(0.5));
    panel.add(this.add.text(0, 224, 'tap / A to craft · ↑ ↓ choose · ✕ / E / Y / B to close', { fontSize: '11px', fontFamily: font, color: '#6b625a' }).setOrigin(0.5));
    const perColumn = Math.ceil(RECIPES.length / 2);
    RECIPES.forEach((recipe, i) => {
      const x = i < perColumn ? -222 : 222;
      const y = -166 + (i % perColumn) * 46; // the top row clears the close button
      const bg = this.add.rectangle(x, y, 432, 40, 0x100c0d).setStrokeStyle(1, 0x3a2a26).setInteractive({ useHandCursor: true });
      const text = this.add.text(x - 206, y, '', { fontSize: '12px', fontFamily: font, color: '#ffffff', lineSpacing: 2 }).setOrigin(0, 0.5);
      bg.on('pointerdown', () => { this.craftIndex = i; this.craft(recipe); });
      panel.add([bg, text]);
      this.craftRows.push({ bg, text, recipe });
    });
    this.craftNote = this.add.text(0, 196, '', { fontSize: '14px', fontFamily: font, color: '#f9d68c' }).setOrigin(0.5);
    panel.add(this.craftNote);
    for (const child of panel.list) (child as Phaser.GameObjects.Rectangle | Phaser.GameObjects.Text).setScrollFactor(0);
    panel.setVisible(false);
    this.craftPanel = panel;
  }

  private canCraft(recipe: Recipe): boolean {
    if ('sword' in recipe.gives && this.sword >= recipe.gives.sword) return false;
    if ('pickaxe' in recipe.gives && this.pickaxe >= recipe.gives.pickaxe) return false;
    return Object.entries(recipe.cost).every(([item, n]) => this.count(item as ItemId) >= (n ?? 0));
  }

  private refreshCraft(): void {
    this.craftRows.forEach(({ bg, text, recipe }, i) => {
      const owned = ('sword' in recipe.gives && this.sword >= recipe.gives.sword) || ('pickaxe' in recipe.gives && this.pickaxe >= recipe.gives.pickaxe);
      const cost = Object.entries(recipe.cost)
        .map(([item, n]) => `${ITEM_ICON[item as ItemId]} ${this.count(item as ItemId)}/${n}`)
        .join('   ');
      text.setText(`${recipe.name}\n${owned ? '✓ owned' : cost}`);
      text.setColor(owned ? '#6b625a' : this.canCraft(recipe) ? '#4ade80' : '#a59c90');
      bg.setStrokeStyle(i === this.craftIndex ? 2 : 1, i === this.craftIndex ? 0xb08a2c : 0x3a2a26);
    });
  }

  private craft(recipe: Recipe): boolean {
    if (!this.canCraft(recipe)) {
      this.craftNote?.setText(`Not enough for ${recipe.name}.`);
      this.refreshCraft();
      return false;
    }
    this.craftNote?.setText(`Made: ${recipe.name}.`);
    for (const [item, n] of Object.entries(recipe.cost)) this.inventory[item as ItemId] = this.count(item as ItemId) - (n ?? 0);
    this.stats.crafted += 1;
    this.hero.gainXp(2);
    const g = recipe.gives;
    if ('item' in g) this.addItem(g.item, g.count);
    else if ('sword' in g) this.sword = g.sword;
    else this.pickaxe = g.pickaxe;
    this.floatText(this.player.x, this.player.y - 50, `✦ ${recipe.name}`, '#c9b7a0');
    this.refreshCraft();
    this.updateHud();
    return true;
  }

  // ---------------- update ----------------

  update(time: number, deltaMs: number): void {
    if (!this.ready) return;
    const realDt = Math.min(deltaMs, 50);
    this.tickWarp(realDt);
    const dt = realDt / this.warp.scale;
    const pads = readPads(time);
    const pad = mergePads(pads);
    const k = this.keys;
    const J = Phaser.Input.Keyboard.JustDown;

    if (this.ending) {
      if (this.endingReady && (pad.pressed.a || J(k.space) || J(k.k) || J(k.j))) this.leaveEnding();
      return;
    }
    if (this.homestead?.open) {
      if (pad.pressed.menu) this.pauseRealm();
      else this.homestead.updateInput(pad.pressed, k);
      return;
    }
    if (this.dialogue.open) {
      this.dialogue.updateInput(pad.pressed, k);
      return;
    }
    if (this.worldMap?.open) {
      this.worldMap.updateInput(pad.pressed, k);
      return;
    }
    if (this.heroMenu?.open) {
      if (pad.pressed.menu) this.pauseRealm();
      else this.heroMenu.updateInput(pad.pressed, k);
      return;
    }
    if (pad.pressed.l3 || J(k.i)) { this.toggleHeroMenu(); return; }
    if (this.homestead?.placing && (pad.pressed.b || J(k.esc))) { this.homestead.cancelPlacement(); return; }
    if (pad.pressed.menu || J(k.esc)) {
      this.pauseRealm();
      return;
    }
    if (this.worldMap && (pad.pressed.view || J(k.m))) { this.toggleMap(); return; }
    if (pad.pressed.view || J(k.tab)) for (const o of this.minimapParts) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(!(o as unknown as Phaser.GameObjects.Components.Visible).visible);
    if (pad.pressed.y || J(k.e)) this.toggleCraft();
    if (this.craftPanel?.visible) {
      this.updateCraftInput(pad, k);
      return;
    }

    if (!this.pocket) this.clock += dt;
    this.stats.playMs += dt;
    this.updateLighting(dt);

    if (this.dead) {
      this.deathTimer -= dt;
      if (this.deathTimer <= 0) this.respawn();
      return;
    }
    const rageChord = pad.pressed.lt && pad.held.rt;
    if (J(k.r) || rageChord) this.releaseRage();
    if (J(k.g) || (this.pocket && pad.pressed.lt && !rageChord)) this.cycleSpell();
    if ((pad.pressed.lt && !rageChord) || J(k.h)) { this.toggleHome(); return; }

    // hotbar & potion
    if (pad.pressed.lb && !pad.held.rb) this.cycleSlot(-1);
    if (pad.pressed.rb && !pad.held.lb) this.cycleSlot(1);
    (['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'zero'] as const).forEach((key, i) => { if (J(k[key]) && i < this.slots.length) this.slot = i; });
    if (pad.pressed.r3 || J(k.q)) this.drinkPotion();
    if (J(k.f) || (pad.pressed.up && !this.climbing)) this.castSpell();
    this.updateGuard(k.v.isDown || (pad.held.down && !this.climbing) || this.touch.guard);
    if (J(k.c) || (pad.held.lb && pad.held.rb && (pad.pressed.lb || pad.pressed.rb))) this.toggleCoat();
    this.updateRage(dt);
    this.updateSpare();
    this.updateCoat(dt);
    this.spellPool = Math.min(maxBreath(this.story.omens.length), this.spellPool + (BREATH_PER_SECOND * dt) / 1000);

    const downPressed = pad.pressed.down || J(k.s) || J(k.down);

    // movement
    const wantLeft = k.a.isDown || k.left.isDown || pad.held.left || this.touch.left;
    const wantRight = k.d.isDown || k.right.isDown || pad.held.right || this.touch.right;
    // a breaking coat takes her legs for a moment, and her legs go the other way
    const left = this.coat.wander > 0 ? wantRight : wantLeft;
    const right = this.coat.wander > 0 ? wantLeft : wantRight;
    const jumpPressed = pad.pressed.a || J(k.w) || J(k.space) || this.touchJumpPressed;
    const jumpHeld = pad.held.a || k.w.isDown || k.space.isDown || this.touch.jump;
    this.touchJumpPressed = false;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const grounded = body.blocked.down || body.touching.down;
    const inWater = this.isWaterAt(this.player.x, this.player.y - 18);

    // doors: stand in one and press down
    const door = this.doorHere();
    const furniture = !door ? this.homestead?.nearby() : undefined;
    const placing = !!this.homestead?.placing;
    this.promptText.setVisible(!!door || !!furniture || placing).setText(
      door ? this.doorPrompt(door)
      : placing ? this.homestead!.placementHint()
      : furniture ? `▼ / S / tap · ${ITEM_NAME[furniture.kind]}` : '',
    );
    if (door && downPressed) { this.useDoor(door); return; }
    if (furniture && !placing && downPressed) { this.homestead?.interact(); return; }

    if (grounded) { this.airDashed = false; }
    const feetRow = Math.floor((this.player.y - 4) / TILE);
    const feetX = Math.floor(this.player.x / TILE);
    const onLadder = this.tileAt(feetX, feetRow) === T.LADDER || this.tileAt(feetX, Math.floor((this.player.y - 20) / TILE)) === T.LADDER;
    const climbUp = k.w.isDown || k.up.isDown || pad.held.up || jumpHeld;
    const climbDown = k.s.isDown || k.down.isDown || pad.held.down;
    this.climbing = onLadder && (this.climbing || climbUp || climbDown);
    const underfoot = this.tileAt(feetX, Math.floor((this.player.y + 2) / TILE));
    const mired = grounded && underfoot === T.MUD;
    const slick = this.tileAt(feetX, feetRow) === T.OIL;
    if (grounded) this.env.stepOn(feetX, Math.floor((this.player.y + 2) / TILE));
    const webbed = this.tileAt(feetX, feetRow) === T.WEB || this.tileAt(feetX, Math.floor((this.player.y - 24) / TILE)) === T.WEB;
    const swimSpeed = inWater ? 0.7 : mired ? MUD_SPEED : webbed ? WEB_SPEED : 1;
    const committed = (this.charge !== null && this.charge > CHARGE_COMMIT_MS) || (this.swingTimer > 0 && grounded);
    const coatPace = (this.coat.on ? COAT_PACE : this.coat.spent > 0 ? COAT_SPENT_PACE : 1) * (this.guarding ? GUARD_PACE : 1);
    const speed = MOVE_SPEED * (this.era.pace ?? 1) * swimSpeed * coatPace * (committed ? CHARGE_MOVE : 1);
    body.setVelocityX(body.velocity.x - this.rollDrift);
    this.rollDrift = 0;
    updateController(body, { left, right, jumpPressed: jumpPressed && !inWater && !this.climbing && !this.era.noJump, jumpHeld }, this.ctrl,
      { moveSpeed: speed, moveAccel: PHYS.moveAccel * swimSpeed * (slick ? OIL_GRIP : 1), jumpScale: JUMP_SCALE }, dt);
    if (this.chapter?.roll && !inWater && !this.climbing) this.updateRoll(body);
    if (jumpPressed && !this.era.noJump && !inWater && this.ctrl.jumpBufferMs === 0 && body.velocity.y < 0) this.squash = -0.12;
    body.setGravityY(airGravity(body.velocity.y, jumpHeld));
    if (this.era.flies && !inWater) {
      body.setGravityY(PHYS.gravityY * FLY_GRAVITY);
      if (jumpPressed) body.setVelocityY(FLY_FLAP);
      if (body.velocity.y > FLY_FALL) body.setVelocityY(FLY_FALL);
    }
    if (this.climbing) {
      body.setGravityY(0);
      body.setVelocityY(climbUp ? -160 : climbDown ? 160 : 0);
      body.setVelocityX(Phaser.Math.Clamp(body.velocity.x, -110, 110));
    } else {
      this.stepAndCorner(body, grounded, left, right, inWater);
      if (!grounded && !inWater) body.setVelocityX(body.velocity.x + (this.env.gust() * dt) / 1000);
    }

    // the dodge: fast, low, untouchable, and it cancels a swing's recovery. One in the air.
    this.dash.cooldown = Math.max(0, this.dash.cooldown - dt);
    if ((pad.pressed.b || J(k.l) || this.touchDodgePressed) && this.dash.cooldown <= 0 && !this.era.unarmed && !inWater && (grounded || !this.airDashed)) {
      const dir = left && !right ? -1 : right && !left ? 1 : this.facing;
      this.dash = { vx: dir * DODGE_SPEED, ms: DODGE_MS, cooldown: DODGE_COOLDOWN_MS };
      this.facing = dir;
      if (!grounded) this.airDashed = true;
      this.invuln = Math.max(this.invuln, DODGE_MS);
      this.charge = null;
      this.art.clearTint();
      this.swingTimer = 0;
      this.lunge.ms = 0;
      this.swordSprite.setVisible(false);
      if (grounded) this.fx.dust(this.player.x, this.player.y, 4);
    }
    this.touchDodgePressed = false;
    if (this.dash.ms > 0) {
      this.dash.ms -= dt;
      // eases off, so it flows back into the run
      body.setVelocityX(this.dash.vx * (0.5 + 0.5 * Math.max(0, this.dash.ms) / DODGE_MS));
      if (!grounded) body.setVelocityY(Math.min(body.velocity.y, 40));
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0) { this.ghostTimer = 45; this.fx.ghost(this.art); }
    } else if (this.lunge.ms > 0) {
      this.lunge.ms -= dt;
      body.setVelocityX(this.lunge.vx);
    }
    this.updateEnvironment(dt, body, { inWater, grounded, jumpPressed, jumpHeld });
    // she commits to a swing's direction until it's over
    if (this.swingTimer <= 0 && this.dash.ms <= 0) {
      if (left && !right) this.facing = -1;
      else if (right && !left) this.facing = 1;
    }
    this.invuln = Math.max(0, this.invuln - dt);

    // sword
    this.swingTimer = Math.max(0, this.swingTimer - dt);
    this.chainTimer = Math.max(0, this.chainTimer - dt);
    if (this.chainTimer <= 0 && this.swingTimer <= 0) this.chain = 0;
    this.attackBuffer = Math.max(0, this.attackBuffer - dt);
    const attackHeld = pad.held.x || k.j.isDown || this.touch.attack;
    if (pad.pressed.x || J(k.j) || this.touchAttackPressed) this.attackBuffer = ATTACK_BUFFER_MS;
    this.touchAttackPressed = false;
    if (this.attackBuffer > 0 && this.dash.ms <= 0 && !this.era.unarmed && this.swing()) {
      this.attackBuffer = 0;
      if (attackHeld) this.charge = 0;
    }
    this.updateCharge(attackHeld, dt);
    this.animate(body, grounded, inWater, dt);

    // aim & tool use
    this.aim = this.computeAim(pads, k);
    const using = pad.held.rt || k.k.isDown || this.pointerUse || this.touch.use;
    this.useTool(using, pad.pressed.rt || J(k.k) || this.pointerPressed || this.touchUsePressed, dt);
    this.pointerPressed = false;
    this.touchUsePressed = false;
    this.drawAim();

    // regen
    this.sinceHit += dt;
    const pellDust = this.pell ? TAM_REGEN : 1;
    if (this.sinceHit > REGEN_DELAY_MS && this.hp < this.maxHp && !this.coat.on) this.hp = Math.min(this.maxHp, this.hp + (((REGEN_PER_S * pellDust) + (this.homestead?.warmth() ? 4 : 0)) * dt) / 1000);
    this.hero.tick(dt);
    if (this.pell) {
      // she drifts after you rather than being nailed to your shoulder
      this.pell.x += (this.player.x - this.facing * 22 - this.pell.x) * 0.1;
      this.pell.y += (this.player.y - 46 + Math.sin(this.time.now / 260) * 6 - this.pell.y) * 0.12;
    }
    this.updateProjectiles();
    for (const b of BREW_IDS) if ((this.buffs[b] ?? 0) > 0) this.buffs[b] = Math.max(0, this.buffs[b]! - dt);

    this.updateMinimap(dt);
    this.updateEnemies(dt);
    this.updateHazards();
    this.updateBossFight(dt);
    this.director?.update(dt);
    this.updateBackdrop();
    this.allies.update(dt);
    this.env.update(dt, (tx, ty) => this.env.weather === 'rain' && this.openToSky(tx, ty));
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = SPAWN_EVERY_MS;
      this.trySpawn();
    }

    if (this.pocket) music.play(this.boss ? 'danger' : this.bossDefeated ? 'win' : 'explore');
    else music.play(nightFactor(this.clock) > 0.5 && this.depthTiles() < 12 ? 'danger' : 'explore');
    this.updateHud();
    this.autosaveTimer += dt;
    if (this.autosaveTimer >= AUTOSAVE_MS) {
      this.autosaveTimer = 0;
      void this.save();
    }
  }

  /** the sky is a stage: a black sun, far hills, the dead wood, and the edges of the screen closing in */
  /**
   * A level's floor catches the light on its lip, and the solid ground under it falls away into
   * shadow, so the slab under your feet stops reading as one flat wall of tiles (Nov 19).
   * Only solid tiles are shaded, a column's runs at a time, so anything played below the floor stays lit.
   */
  private shadeGround(): void {
    const { w, h } = this.world;
    const sf = this.level!.surface;
    const g = this.add.graphics().setDepth(0.5);
    const DEEP = 7, MAX = 0.8, ink = 0x030204;
    const a = (d: number) => Math.min(MAX, (d / DEEP) * MAX);
    for (let x = 0; x < w; x++) {
      const top = sf[x];
      if (top <= 0 || top >= h) continue;
      if (isSolid(this.tileAt(x, top))) {
        g.fillStyle(0xe8d8b8, 0.16).fillRect(x * TILE, top * TILE, TILE, 1);
        g.fillStyle(0x000000, 0.25).fillRect(x * TILE, top * TILE + TILE - 2, TILE, 2);
      }
      let y = top + 1;
      while (y < h) {
        if (!isSolid(this.tileAt(x, y))) { y++; continue; }
        const y0 = y;
        while (y < h && isSolid(this.tileAt(x, y))) y++;
        const d0 = y0 - top, d1 = Math.min(y, top + DEEP + 1) - top;
        if (d1 > d0) g.fillGradientStyle(ink, ink, ink, ink, a(d0 - 1), a(d0 - 1), a(d1 - 1), a(d1 - 1)).fillRect(x * TILE, y0 * TILE, TILE, (top + d1 - y0) * TILE);
        if (y > top + DEEP + 1) g.fillStyle(ink, MAX).fillRect(x * TILE, Math.max(y0, top + DEEP + 1) * TILE, TILE, (y - Math.max(y0, top + DEEP + 1)) * TILE);
      }
    }
  }

  private buildBackdrop(): void {
    const theme = this.chapter?.backdrop ?? 'hills';
    this.backdrop = [];
    const add = (key: string, y: number, h: number, depth: number, rate: number, shade: number, kind: 'sil' | 'lights' | 'haze' = 'sil', bob = 0) => {
      const t = this.add.tileSprite(0, y, RW, h, key).setOrigin(0).setScrollFactor(0).setDepth(depth);
      this.backdrop.push({ sprite: t, rate, y, shade, kind, bob });
    };
    // a silhouette, its lights if it has any, and haze settling at its foot
    const layer = (key: string, y: number, h: number, depth: number, rate: number, shade: number, bob: number, haze = true) => {
      add(key, y, h, depth, rate, shade, 'sil', bob);
      if (this.textures.exists(`${key}_lights`)) add(`${key}_lights`, y, h, depth + 0.05, rate, 0, 'lights', bob);
      if (haze) add('bg_haze', y + h * 0.45, 120, depth + 0.1, 0, shade, 'haze', bob);
    };
    if (theme !== 'none') {
      if (!this.chapter?.bright) this.sun = this.add.image(RW * 0.68, 150, 'bg_sun').setScrollFactor(0).setDepth(-6).setScale(1.2);
      const F = ROLL_FAR_BOB, N = ROLL_NEAR_BOB, M = (F + N) / 2;
      if (theme === 'hell') { layer('bg_hell', 120, 300, -5, 0.08, 0.62, F); layer('bg_hellmid', 170, 300, -4.6, 0.14, 0.74, M); layer('bg_hell', 210, 300, -4, 0.22, 0.86, N, false); }
      else if (theme === 'city') { layer('bg_far', 110, 300, -5, 0.06, 0.62, F); layer('bg_citymid', 140, 280, -4.6, 0.11, 0.74, M); layer('bg_city', 200, 260, -4, 0.18, 0.86, N, false); }
      else if (theme === 'sea') { layer('bg_sea', 110, 300, -5, 0.05, 0.62, F); layer('bg_sea', 210, 300, -4, 0.2, 0.86, N, false); }
      else { layer('bg_far', 110, 300, -5, 0.06, 0.62, F); layer('bg_mid', 170, 280, -4.6, 0.12, 0.74, M); layer('bg_near', 210, 260, -4, 0.2, 0.86, N, false); }
    }
    this.add.image(0, 0, 'skyfade').setOrigin(0).setDisplaySize(RW, RH).setScrollFactor(0).setDepth(-3);
    if (!this.chapter?.bright) this.add.image(0, 0, 'vignette').setOrigin(0).setDisplaySize(RW, RH).setScrollFactor(0).setDepth(49);
    this.hurtGlow = this.add.image(0, 0, 'hurtglow').setOrigin(0).setDisplaySize(RW, RH).setScrollFactor(0).setDepth(49).setAlpha(0);
    for (const sc of this.level?.scenery ?? []) if (sc.key === 'scn_tollhouse' || sc.key === 'scn_deadtree' || sc.key === 'scn_corpses') this.fx.addCrow((sc.tx + 0.5) * TILE, sc.ty * TILE);
  }

  private updateBackdrop(): void {
    const cam = this.cameras.main;
    const bright = this.chapter?.bright;
    const anchor = this.level ? this.level.surface[Math.floor(this.player.x / TILE)] * TILE : this.world.surface[Math.floor(this.player.x / TILE)] * TILE;
    const lift = Phaser.Math.Clamp((anchor - cam.scrollY - RH * 0.72) * 0.5, -120, 200);
    const roll = this.chapter?.roll ? Math.cos(this.rollPhase()) : 0;
    const flicker = 0.75 + Math.sin(this.time.now / 170) * 0.12 + Math.sin(this.time.now / 53) * 0.08;
    for (const b of this.backdrop) {
      // a silhouette is a shade of the sky, always darker than the sky behind it; the further, the paler
      if (b.kind === 'sil') b.sprite.setTint(bright ? lerpColor(0xe4e2d8, 0x9a9488, (b.shade - 0.62) / 0.24) : lerpColor(this.skyNow, 0x040304, b.shade));
      else if (b.kind === 'haze') b.sprite.setTint(bright ? 0xf2f0e8 : lerpColor(this.skyNow, 0xb8b0a8, 0.18)).setAlpha(bright ? 0.25 : 0.45);
      // lights: fire and lamp-glow, brighter by night
      else b.sprite.setTint(bright ? 0xfff4d6 : 0xff9a3c).setAlpha((bright ? 0.15 : 0.45 + 0.5 * (this.pocket ? 0.6 : nightFactor(this.clock))) * flicker);
      b.sprite.tilePositionX = cam.scrollX * b.rate;
      b.sprite.y = b.y + lift + roll * b.bob;
    }
    if (this.sun) {
      this.sun.setTint(lerpColor(this.skyNow, 0xb0301c, 0.7)).setPosition(RW * 0.68 - cam.scrollX * 0.012 % 200, 150 + lift * 0.4);
    }
    this.hurtGlow.setAlpha(Phaser.Math.Clamp(1 - this.hp / this.maxHp - 0.35, 0, 0.65) * (1.2 + Math.sin(this.time.now / 260) * 0.25));
    this.fx.updateCrows(this.player.x);
    this.ambience?.update(this.game.loop.delta, cam);
  }

  /** what hangs in the air here */
  private moteKind(): MoteKind | undefined {
    const c = this.chapter;
    const weather = c?.weather ?? this.mood.weather;
    if (weather === 'rain' || weather === 'snow') return undefined;
    if (!c) return 'ash';
    if (c.haze) return 'spore';
    if (c.backdrop === 'hell' || /"(blaze|front)"/.test(JSON.stringify(c.segments))) return 'ember';
    if (c.backdrop === 'none') return 'dust';
    return 'ash';
  }

  private rollPhase(): number {
    return (this.time.now / ROLL_PERIOD_MS) * Math.PI * 2;
  }

  /** a ship: the floor slides out from under her, and the casks go with it. Fighting the slope is always faster than the slope. */
  private updateRoll(body: Phaser.Physics.Arcade.Body): void {
    const lean = Math.sin(this.rollPhase());
    // through her velocity, never her position: a nudge can walk her through a thin wall
    this.rollDrift = lean * ROLL_DRIFT_PX_S;
    body.setVelocityX(body.velocity.x + this.rollDrift);
    const side = lean > 0 ? 1 : -1;
    if (this.rollSide !== side && Math.abs(lean) > ROLL_TIP_AT) {
      this.rollSide = side;
      this.env.gale(this.player.x - side * ROLL_CASK_PX, this.player.y, side, ROLL_CASK_PX * 2);
    }
  }

  private openToSky(tx: number, ty: number): boolean {
    for (let y = ty - 1; y >= Math.max(0, ty - 10); y--) if (isSolid(this.tileAt(tx, y))) return false;
    return true;
  }

  private isWaterAt(x: number, y: number): boolean {
    return this.tileAt(Math.floor(x / TILE), Math.floor(y / TILE)) === T.WATER;
  }

  /** Water (swim, breath) and burning pitch. Runs after the controller so it can override it. */
  private updateEnvironment(dt: number, body: Phaser.Physics.Arcade.Body, s: { inWater: boolean; grounded: boolean; jumpPressed: boolean; jumpHeld: boolean }): void {
    const secs = dt / 1000;
    // swimming: floaty, strokes on jump, and your breath runs out with your head under
    const headUnder = this.isWaterAt(this.player.x, this.player.y - 36);
    if (s.inWater) {
      body.setGravityY(PHYS.gravityY * 0.18);
      // at the surface (head out) a jump breaches, full height, so you can climb out onto land
      if (s.jumpPressed) body.setVelocityY(headUnder ? SWIM_STROKE : PHYS.jumpVelocity * JUMP_SCALE);
      if (body.velocity.y > SWIM_MAX_FALL) body.setVelocityY(SWIM_MAX_FALL);
    }
    const canBreathe = (this.buffs.gills ?? 0) > 0;
    if (headUnder && !canBreathe) this.breath = Math.max(0, this.breath - BREATH_LOSS_PER_S * secs);
    else this.breath = Math.min(BREATH_MAX, this.breath + 40 * secs);
    if (this.breath <= 0) this.drain(DROWN_PER_S * secs);
    if (this.chapter?.undertow && s.inWater) { this.drain(UNDERTOW_PER_S * secs); body.setVelocityY(body.velocity.y + UNDERTOW_PULL * secs); }

    // pitch burns (a Pitch Salve halves it)
    const feet = this.tileAt(Math.floor(this.player.x / TILE), Math.floor((this.player.y - 4) / TILE));
    const mid = this.tileAt(Math.floor(this.player.x / TILE), Math.floor((this.player.y - 20) / TILE));
    if (feet === T.LAVA || mid === T.LAVA) {
      if (this.invuln <= 0) {
        this.hurtPlayer(LAVA_DAMAGE * ((this.buffs.fireward ?? 0) > 0 ? 0.5 : 1), this.player.x);
        body.setVelocityY(-420);
      }
    }
  }

  /** environmental damage: no knockback, no invulnerability window */
  private drain(amount: number): void {
    if (this.dead || amount <= 0) return;
    if (this.rage.active > 0) { this.rage.owe(amount, this.ragePriceNow); return; }
    this.hp -= amount;
    this.sinceHit = 0;
    if (this.hp <= 0) this.die();
  }

  /** which door the player is standing in */
  private doorHere(): DoorHere | null {
    const tx = Math.floor(this.player.x / TILE);
    const id = this.tileAt(tx, Math.floor((this.player.y - 8) / TILE));
    if (id === T.EXIT) return { kind: 'exit' };
    if (id === T.OLDSTONE && this.level) {
      const stone = this.level.omens.find((o) => o.tx === tx);
      return stone ? { kind: 'omen', id: stone.id } : null;
    }
    if (id !== T.PORTAL) return null;
    if (this.pocket) return { kind: 'leave' };
    const cross = this.world.crossing;
    if (cross && tx >= cross.tx && tx < cross.tx + 2) return { kind: 'cross' };
    const on = this.world.onward;
    if (on && tx >= on.tx && tx < on.tx + 2) return { kind: 'cross', onward: true };
    const site = (this.world.sites ?? []).find((q) => tx >= q.tx && tx < q.tx + 2);
    return site ? { kind: 'site', chapter: site.chapter } : null;
  }

  private doorPrompt(door: DoorHere): string {
    if (door.kind === 'leave') return '▼ back to the road';
    if (door.kind === 'exit') return '▼ onward';
    if (door.kind === 'cross' && door.onward) return this.onwardOpen() ? `▼ ${REGIONS[this.region].onward!.label}` : 'an old door. It will not open yet.';
    if (door.kind === 'cross') return this.crossingOpen() ? `▼ ${REGIONS[this.region].doorLabel}` : 'an old door. It will not open yet.';
    if (door.kind === 'omen') return this.story.omens.includes(door.id) ? 'the flood stone is quiet' : '▼ touch the flood stone';
    const c = chapterById(door.chapter);
    return this.doorOpen(c.id) ? `▼ ${c.title}` : `barred · finish ${nextChapter(this.story.cleared)?.title}`;
  }

  private useDoor(door: DoorHere): void {
    if (door.kind === 'leave') void this.travel('home');
    else if (door.kind === 'exit') this.clearLevel();
    else if (door.kind === 'cross' && door.onward) { if (this.onwardOpen()) void this.crossRegion(REGIONS[this.region].onward!.to); }
    else if (door.kind === 'cross') { if (this.crossingOpen()) void this.crossRegion(REGIONS[this.region].doorTo); }
    else if (door.kind === 'omen') this.touchStone(door.id);
    else if (this.doorOpen(door.chapter)) void this.travel(door.chapter);
  }

  /** you can walk between now and then once Part I has brought you to it */
  private doorOpen(id: ChapterId): boolean {
    return chapterUnlocked(id, this.story.cleared, this.story.visited);
  }

  private crossingOpen(): boolean {
    return this.region === 'west' || chapterUnlocked('tollhouse', this.story.cleared);
  }

  private onwardOpen(): boolean {
    const onward = REGIONS[this.region].onward;
    return !!onward && (this.story.cleared.includes(onward.after) || chaptersIn(onward.to).some((c) => this.story.visited.includes(c.id)));
  }

  /** a flood stone: it steadies you, and it remembers. Part III's spells read this list. */
  private touchStone(id: string): void {
    if (this.story.omens.includes(id)) return;
    this.story.omens.push(id);
    this.hp = this.maxHp;
    this.hero.restore();
    this.fx.burst(this.player.x, this.player.y - 30, 0x7dd3c0, 10, 70);
    this.playScene(`omen_${id}`);
  }

  /** park this overworld and stand in the other one */
  private async crossRegion(to: RegionId, by?: { at: { x: number; y: number }; arrived: ChapterId }): Promise<void> {
    if (!this.ready) return;
    this.ready = false;
    await this.save();
    const base = await loadRealm();
    if (!base) return;
    const { id: _id, version: _v, savedAt: _at, ...rest } = base;
    const next = base.parked?.[to];
    const seed = next?.seed ?? regionSeed(to);
    let arrive = next;
    if (!arrive) {
      const w = generateWorld(seed, to);
      const at = { x: w.spawn.tx * TILE + TILE / 2, y: (w.spawn.ty + 1) * TILE };
      arrive = { seed, edits: [], player: { ...at, hp: base.player.hp }, spawn: at };
    }
    if (by) arrive = { ...arrive, player: { ...by.at, hp: base.player.hp }, spawn: arrive.homestead?.homeId ? arrive.spawn : by.at };
    await saveRealm({
      ...rest, ...arrive, region: to, explored: arrive.explored, homestead: arrive.homestead,
      parked: { ...base.parked, [base.region]: { seed: base.seed, edits: base.edits, player: base.player, spawn: base.spawn, explored: base.explored, homestead: base.homestead } },
    });
    this.handedOff = true;
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.time.delayedCall(420, () => this.scene.restart(by ? { arrived: by.arrived } : {}));
  }

  /** the way out: the level's last scene, then it counts as done */
  private clearLevel(): void {
    const c = this.chapter!;
    const finish = () => {
      if (!this.story.cleared.includes(c.id)) this.story.cleared.push(c.id);
      this.hero.bank();
      if (c.endsPart) this.showEnding();
      else void this.travel('home');
    };
    if (c.outro) this.playScene(c.outro, finish);
    else finish();
  }

  private async travel(to: ChapterId | 'home'): Promise<void> {
    if (!this.ready) return;
    this.ready = false; // freeze input while we save and swap worlds
    await this.save();
    this.handedOff = true;
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.time.delayedCall(260, () => this.scene.restart(to === 'home' ? {} : { pocket: to }));
  }

  private updateCraftInput(pad: ReturnType<typeof mergePads>, k: Record<string, Phaser.Input.Keyboard.Key>): void {
    const J = Phaser.Input.Keyboard.JustDown;
    const n = this.craftRows.length;
    if (pad.pressed.down || J(k.down)) this.craftIndex = (this.craftIndex + 1) % n;
    if (pad.pressed.up || J(k.up)) this.craftIndex = (this.craftIndex - 1 + n) % n;
    if (pad.pressed.a || J(k.k) || J(k.space)) this.craft(this.craftRows[this.craftIndex].recipe);
    if (pad.pressed.b) this.toggleCraft();
    this.refreshCraft();
  }

  private depthTiles(): number {
    const tx = Phaser.Math.Clamp(Math.floor(this.player.x / TILE), 0, this.world.w - 1);
    return Math.max(0, Math.floor(this.player.y / TILE) - this.world.surface[tx]);
  }

  /** right stick > mouse (if used recently) > smart aim in front of / above / below you */
  private computeAim(pads: PadFrame[], k: Record<string, Phaser.Input.Keyboard.Key>): Aim | null {
    const cx = this.player.x;
    const cy = this.player.y - 20;
    let ax: number;
    let ay: number;
    const stick = pads.find((p) => Math.hypot(p.sticks.rx, p.sticks.ry) > 0.35)?.sticks;
    const pointer = this.input.activePointer;
    if (stick) {
      ax = cx + stick.rx * REACH_PX;
      ay = cy + stick.ry * REACH_PX;
    } else if (this.pointerUse || (this.sys.game.device.os.desktop && this.time.now - this.lastMouseMove < 2500)) {
      const at = this.usePointer ?? pointer;
      at.updateWorldPoint(this.cameras.main);
      ax = at.worldX;
      ay = at.worldY;
    } else {
      const padFrames = mergePads(pads).held;
      const up = k.up.isDown || (padFrames.up && !padFrames.left && !padFrames.right);
      const down = k.down.isDown || (padFrames.down && !padFrames.left && !padFrames.right);
      if (up) {
        ax = cx;
        ay = this.player.y - 44;
      } else if (down) {
        ax = cx;
        ay = this.player.y + 8;
      } else {
        ax = cx + this.facing * 18;
        ay = cy;
        // pickaxe: chest height, else foot height, else the ground just in front of you
        const tx = Math.floor(ax / TILE);
        if (this.slots[this.slot] === 'pickaxe') {
          for (const y of [cy, this.player.y - 6, this.player.y + 8]) {
            ay = y;
            if (this.tileAt(tx, Math.floor(y / TILE)) !== T.AIR) break;
          }
        }
      }
    }
    const dx = ax - cx;
    const dy = ay - cy;
    const d = Math.hypot(dx, dy);
    if (d > REACH_PX) {
      ax = cx + (dx / d) * REACH_PX;
      ay = cy + (dy / d) * REACH_PX;
    }
    if (ax < 0 || ay < 0) return null;
    return { tx: Math.floor(ax / TILE), ty: Math.floor(ay / TILE) };
  }

  private useTool(held: boolean, pressed: boolean, dt: number): void {
    if (this.homestead?.placing) {
      this.mining = null;
      if (this.aim) this.homestead.aim(this.aim.tx, this.aim.ty);
      if (held) { this.homestead.place(); this.pointerUse = false; }
      return;
    }
    const slot = this.slots[this.slot];
    this.placeTimer = Math.max(0, this.placeTimer - dt);
    this.boltTimer = Math.max(0, this.boltTimer - dt);
    this.cannonTimer = Math.max(0, this.cannonTimer - dt);
    if (slot === 'bolt') {
      this.mining = null;
      if ((pressed || held) && this.boltTimer <= 0) { this.fireBolt(); this.boltTimer = REPEATER_MS; }
      return;
    }
    if (slot === 'cannon') {
      this.mining = null;
      if (pressed && this.cannonTimer <= 0) { this.fireCannon(); this.cannonTimer = CANNON_RELOAD_MS; }
      return;
    }
    if (!held || !this.aim) {
      this.mining = null;
      return;
    }
    const { tx, ty } = this.aim;
    if (slot === 'pickaxe') {
      if (this.pocket && !this.canDig(tx, ty)) { this.mining = null; return; }
      const id = this.tileAt(tx, ty);
      const info = this.digInfo(id);
      if (!info || id === T.AIR || info.minPick > this.pickaxe || !Number.isFinite(info.hardness)) {
        this.mining = null;
        return;
      }
      const index = ty * this.world.w + tx;
      if (!this.mining || this.mining.index !== index) this.mining = { index, progress: 0 };
      this.mining.progress += dt * PICKAXES[this.pickaxe].speed * MINE_SPEED;
      if (this.mining.progress >= info.hardness) {
        this.mining = null;
        this.breakTile(tx, ty);
      }
    } else if (slot === 'potion') {
      if (pressed) this.drinkPotion();
    } else if ((BREW_IDS as string[]).includes(slot)) {
      if (pressed) this.drinkBrew(slot as BrewId);
    } else if (pressed || this.placeTimer <= 0) {
      if (this.placeTile(tx, ty, slot)) this.placeTimer = PLACE_REPEAT_MS;
    }
  }

  /** in a level, paving and mud are only ground: everything built stays built */
  private digInfo(id: number): TileInfo | undefined {
    const info = TILE_INFO[id];
    const ground = this.pocket ? LEVEL_GROUND[id] : undefined;
    return info && ground ? { ...info, ...ground, minPick: 0 } : info;
  }

  /** a level's ground gives way near the floor. Nobody digs under a fight that's holding the way shut, or out of a boss's arena. */
  private canDig(tx: number, ty: number): boolean {
    const level = this.level;
    if (!level || this.boss || this.director?.holdsOpen || this.director?.horde) return false;
    const a = level.arena;
    if (a && tx >= a.x0 - 1 && tx <= a.x1 + 1) return false;
    return ty <= level.surface[tx] + DIG_DEPTH;
  }

  private drawAim(): void {
    if (this.homestead?.placing) { this.aimRect.setVisible(false); return; }
    const slot = this.slots[this.slot];
    if (!this.aim || (this.pocket && slot !== 'pickaxe') || slot === 'bolt' || slot === 'cannon' || slot === 'potion' || (BREW_IDS as string[]).includes(slot)) {
      this.aimRect.setVisible(false);
      return;
    }
    const { tx, ty } = this.aim;
    const id = this.tileAt(tx, ty);
    const info = this.digInfo(id);
    let ok: boolean;
    if (slot === 'pickaxe') ok = !!info && id !== T.AIR && info.minPick <= this.pickaxe && Number.isFinite(info.hardness) && (!this.pocket || this.canDig(tx, ty));
    else ok = id === T.AIR && this.count(slot) > 0;
    const progress = this.mining && info ? Math.min(1, this.mining.progress / info.hardness) : 0;
    this.aimRect
      .setPosition(tx * TILE, ty * TILE)
      .setVisible(true)
      .setStrokeStyle(2, ok ? 0xffffff : 0xef4444, ok ? 0.9 : 0.6)
      .setFillStyle(0xb08a2c, progress * 0.6);
  }

  private drinkPotion(): void {
    if (this.count('potion') <= 0 || this.hp >= this.maxHp || this.dead) return;
    this.inventory.potion = this.count('potion') - 1;
    this.hp = Math.min(this.maxHp, this.hp + POTION_HEAL);
    this.floatText(this.player.x, this.player.y - 50, `+${POTION_HEAL} HP`, '#4ade80');
  }

  private drinkBrew(brew: BrewId): void {
    if (this.count(brew) <= 0 || this.dead) return;
    this.inventory[brew] = this.count(brew) - 1;
    this.buffs[brew] = BREWS[brew].ms;
    this.floatText(this.player.x, this.player.y - 50, `${ITEM_ICON[brew]} ${ITEM_NAME[brew]}`, '#a7b89a');
  }

  /** blade tier, and a Strength Tonic */
  private swordDamage(): number {
    return Math.round(SWORDS[this.sword].damage * this.era.damage * ((this.buffs.tonic ?? 0) > 0 ? 1.5 : 1) * (this.coat.on ? COAT_DAMAGE : 1) * this.rage.damage());
  }

  // ---------------- combat ----------------

  /** returns whether a swing started. Each one continues the chain (see combat.ts). */
  private swing(): boolean {
    if (this.swingTimer > 0 || this.dead || !this.ready || this.coat.spent > 0 || this.guarding) return false;
    // breaking: she isn't choosing which way any more
    if (this.coat.broken && Math.random() < COAT_WILD_SWING) this.facing = this.facing === 1 ? -1 : 1;
    const def = SWINGS[this.chain];
    this.swingTimer = def.lock;
    this.chainTimer = def.lock + CHAIN_WINDOW_MS;
    this.chain = (this.chain + 1) % SWINGS.length;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const dir = this.facing;
    if (body.blocked.down) this.lunge = { vx: dir * def.lunge, ms: LUNGE_MS };
    const hx = this.player.x + dir * 22;
    const hy = this.player.y - 22;
    this.tweens.killTweensOf(this.swordSprite);
    this.swordSprite.setTexture(this.era === ERAS.black ? 'realm_sword' : 'realm_blade');
    this.swordSprite.setPosition(this.player.x + dir * 6, this.player.y - 18).setFlipX(dir < 0).setVisible(true).setAngle(dir * def.from);
    this.tweens.add({
      targets: this.swordSprite,
      angle: dir * def.to,
      duration: Math.min(190, def.lock * 0.7),
      ease: 'Cubic.easeOut',
      onUpdate: () => this.swordSprite.setPosition(this.player.x + dir * 6, this.player.y - 18),
      onComplete: () => this.swordSprite.setVisible(false),
    });
    this.fx.slash(this.player.x, this.player.y - 22, dir, def.from > 0, def.heavy ? 1.4 : 1);
    this.env.strike(hx, hy, def.range, dir, def.heavy);
    const counter = this.counterReady ? COUNTER_DAMAGE : 1;
    const { damage, crit } = this.hero.strike(this.swordDamage() * def.damage * counter);
    const inReach = (b: Phaser.Physics.Arcade.Body) => Math.hypot(b.center.x - hx, b.center.y - hy) <= def.range + Math.max(b.width, b.height) / 2;
    let landed = false;
    for (const e of [...this.enemies]) {
      const eb = e.sprite.body as Phaser.Physics.Arcade.Body;
      if (inReach(eb) && Math.sign(eb.center.x - this.player.x) !== -dir) { this.hurtEnemy(e, damage, dir, crit, def); landed = true; }
    }
    const boss = this.boss;
    if (boss && inReach(boss.sprite.body as Phaser.Physics.Arcade.Body) && this.damageBoss(damage, crit) > 0) landed = true;
    if (this.spareNow && Math.hypot(this.spareNow.sprite.x - hx, this.spareNow.sprite.y - 10 - hy) <= def.range + 24) this.settleSpare(true);
    if (this.coat.broken) {
      for (const a of [...(this.allies?.list ?? [])]) {
        if (a.mode !== 'follow' && a.downMs === undefined && inReach(a.sprite.body as Phaser.Physics.Arcade.Body)) this.allies.hurt(a, damage, this.player.x);
      }
    }
    if (landed) {
      this.landedHit();
      this.counterReady = false;
      this.startWarp(def.stop, HIT_STOP_SCALE);
      if (def.heavy) { this.cameras.main.shake(110, 0.004); for (const p of readPads(this.time.now)) rumble(p.index, 110, 0.5); }
    }
    return true;
  }

  /** a moment of slowed time. Never shortens one already running. */
  private startWarp(ms: number, scale: number): void {
    if (this.warp.ms >= ms && this.warp.scale >= scale) return;
    this.warp = { ms, scale };
    this.physics.world.timeScale = scale;
    this.tweens.timeScale = 1 / scale;
  }

  private tickWarp(realDt: number): void {
    if (this.warp.ms <= 0) return;
    this.warp.ms -= realDt;
    if (this.warp.ms <= 0) this.endWarp();
  }

  private endWarp(): void {
    this.warp = { ms: 0, scale: 1 };
    if (!this.scene.isActive()) return; // a scene that's already gone has no clock to put right
    this.physics.world.timeScale = 1;
    this.tweens.timeScale = 1;
  }

  /** the road is full of one-tile steps: walk up them, and slide a rising head past corners */
  private stepAndCorner(body: Phaser.Physics.Arcade.Body, grounded: boolean, left: boolean, right: boolean, inWater: boolean): void {
    const solid = (tx: number, ty: number) => isSolid(this.tileAt(tx, ty));
    if (grounded && !inWater && this.dash.ms <= 0) {
      const dir = right && body.blocked.right ? 1 : left && body.blocked.left ? -1 : 0;
      if (dir) {
        const feet = Math.floor((body.bottom - 1) / TILE);
        const ahead = Math.floor((dir > 0 ? body.right + 2 : body.left - 2) / TILE);
        const here = Math.floor(body.center.x / TILE);
        if (solid(ahead, feet) && !solid(ahead, feet - 1) && !solid(ahead, feet - 2) && !solid(ahead, feet - 3) && !solid(here, feet - 3)) {
          body.setVelocityY(STEP_HOP);
          this.ctrl.jumpCutApplied = true;
          this.ctrl.coyoteMs = 0;
        }
      }
    }
    if (body.velocity.y < 0) {
      const row = Math.floor((body.top - 4) / TILE);
      const lx = Math.floor(body.left / TILE);
      const rx = Math.floor((body.right - 1) / TILE);
      if (lx !== rx) {
        const overL = (lx + 1) * TILE - body.left;
        const overR = body.right - rx * TILE;
        if (solid(lx, row) && !solid(rx, row) && overL <= CORNER_PX) this.player.x += overL;
        else if (solid(rx, row) && !solid(lx, row) && overR <= CORNER_PX) this.player.x -= overR;
      }
    }
  }

  /** everything you see of her: pose, lean, squash, dust, and where the camera looks */
  private animate(body: Phaser.Physics.Arcade.Body, grounded: boolean, inWater: boolean, dt: number): void {
    const art = this.art;
    const vx = body.velocity.x;
    const speed = Math.abs(vx);
    if (grounded && !this.wasGrounded && this.fallSpeed > 260) {
      this.squash = Math.min(0.22, this.fallSpeed / 3000);
      this.fx.dust(this.player.x, this.player.y, Math.min(6, Math.ceil(this.fallSpeed / 150)));
    }
    this.wasGrounded = grounded;
    this.fallSpeed = grounded ? 0 : Math.max(this.fallSpeed, body.velocity.y);

    const look = this.era;
    let pose = `${look.sprite}_ysra`;
    if (this.dash.ms > 0) pose = `${look.sprite}_roll`;
    else if (this.climbing) pose = `${look.sprite}_run${Math.floor(this.player.y / 14) % 4}`;
    else if (!grounded && !inWater) pose = `${look.sprite}_${body.velocity.y < 0 ? 'jump' : 'fall'}`;
    else if (speed > 25) {
      // the feet follow the distance covered, so they never skate
      this.stride += (speed * dt) / 1000;
      pose = `${look.sprite}_run${Math.floor(this.stride / 13) % 4}`;
      this.dustTimer -= dt;
      if (speed > 150 && !inWater && this.dustTimer <= 0) { this.dustTimer = 170; this.fx.dust(this.player.x - this.facing * 8, this.player.y, 1); }
    }
    if (art.texture.key !== pose) art.setTexture(pose);
    this.squash += (0 - this.squash) * Math.min(1, dt / 70);
    const breathe = speed < 25 && grounded ? Math.sin(this.time.now / 520) * 0.012 : 0;
    art.setFlipX(this.facing < 0)
      .setScale((1 + this.squash * 0.7) * look.scale, (1 - this.squash + breathe) * look.scale)
      .setAngle(Phaser.Math.Clamp(vx / 42, -5, 5))
      .setAlpha(this.invuln > 0 && this.dash.ms <= 0 && Math.floor(this.invuln / 80) % 2 === 0 ? 0.45 : 1);

    // look where she's going, and down when she falls
    const cam = this.cameras.main;
    const aheadX = speed > 60 ? -this.facing * Math.round(RW * 0.07) : cam.followOffset.x * 0.98;
    // she stands a little below the middle: more sky and the road ahead, less dirt under the thumbs
    const aheadY = body.velocity.y > 420 ? -70 : CAM_LIFT;
    cam.followOffset.x += (aheadX - cam.followOffset.x) * Math.min(1, dt / 420);
    const swell = this.chapter?.roll ? Math.cos(this.rollPhase()) * ROLL_CAM_BOB : 0;
    cam.followOffset.y += (aheadY + swell - cam.followOffset.y) * Math.min(1, dt / 260);
  }

  /** hold the attack after a swing and let go once it glows: the heavy blow */
  private updateCharge(held: boolean, dt: number): void {
    if (this.charge === null) return;
    if (held) {
      const before = this.charge;
      this.charge += dt;
      if (before < CHARGE_MS && this.charge >= CHARGE_MS) { this.art.setTint(0xfca5a5); this.fx.burst(this.player.x, this.player.y - 24, 0xfca5a5, 6, 50); }
      return;
    }
    const ready = this.charge >= CHARGE_MS;
    this.charge = null;
    this.art.clearTint();
    if (ready) {
      this.swingTimer = SWINGS[2].lock;
      this.chain = 0;
      this.shockwave(this.swordDamage() * HEAVY_DAMAGE);
      this.startWarp(90, HIT_STOP_SCALE);
    }
  }

  /** any blow on the boss (sword, bolt, shockwave): armor, numbers, flash, defeat */
  private damageBoss(damage: number, crit = false): number {
    const boss = this.boss;
    if (!boss) return 0;
    const dealt = hitBoss(boss, damage, this.player.x);
    if (boss.data.broke) {
      // its stance breaks: down on a knee, and open
      boss.data.broke = 0;
      this.floatText(boss.sprite.x, boss.sprite.y - boss.sprite.height - 10, 'STANCE BROKEN', '#fde68a');
      this.cameras.main.shake(160, 0.007);
      this.startWarp(160, HIT_STOP_SCALE);
    }
    if (boss.data.crit) {
      boss.data.crit = 0;
      this.floatText(boss.sprite.x, boss.sprite.y - boss.sprite.height - 24, `CRITICAL ${dealt}`, '#fde047');
      this.cameras.main.shake(260, 0.014);
      this.startWarp(260, HIT_STOP_SCALE);
      this.fx.burst(boss.sprite.x, boss.sprite.y - boss.sprite.height * 0.5, 0x7f0d0d, 16, 220);
      for (const p of readPads(this.time.now)) rumble(p.index, 260, 1);
    }
    if (dealt === 0) {
      this.floatText(boss.sprite.x, boss.sprite.y - 60, boss.phase === 'roar' ? '—' : 'BLOCKED', '#94a3b8');
    } else {
      this.floatText(boss.sprite.x, boss.sprite.y - 60, crit ? `${dealt}!` : `${dealt}`, crit ? '#fde047' : '#c9786a');
      this.fx.burst((boss.sprite.x + this.player.x) / 2, this.player.y - 26, 0x7f0d0d, 8, 130, Math.sign(boss.sprite.x - this.player.x));
      this.fx.stain(boss.sprite.x, boss.sprite.y);
      boss.sprite.setTint(0xff5c5c);
      this.time.delayedCall(90, () => { if (boss.sprite.active) boss.sprite.clearTint(); });
      const floor = boss.def.floor ?? 0;
      if (boss.hp <= boss.def.hp * floor) this.defeatBoss(floor > 0);
    }
    return dealt;
  }

  private hurtEnemy(e: RealmEnemy, damage: number, dir: number, crit = false, blow: { knock: number; lift: number; heavy: boolean } = { knock: 230, lift: -200, heavy: true }): void {
    if (!e.aware) {
      damage *= SNEAK_DAMAGE;
      this.floatText(e.sprite.x, e.sprite.y - 42, 'UNSEEN', '#d8c78a');
      this.alertAround(e);
    }
    e.hp -= damage;
    const body = e.sprite.body as Phaser.Physics.Arcade.Body;
    // armoured men hold their ground and finish their swing unless the blow is a heavy one
    const staggered = blow.heavy || e.def.id !== 'guard';
    body.setVelocity(dir * blow.knock * (staggered ? 1 : 0.3), staggered ? blow.lift : 0);
    if (staggered) {
      e.timer = Math.max(e.timer, blow.heavy ? 520 : 320);
      e.attack = 'none';
    }
    e.sprite.setTint(0xff5c5c); // hit flash
    this.time.delayedCall(90, () => { if (e.sprite.active && this.enemies.includes(e)) e.sprite.clearTint(); });
    this.floatText(e.sprite.x, e.sprite.y - 24, crit ? `${damage}!` : `${damage}`, crit ? '#fde047' : '#c9786a');
    this.fx.burst(e.sprite.x - dir * 6, e.sprite.y - 22, e.def.phasing ? 0xd6d3d1 : 0x7f0d0d, blow.heavy ? 11 : 6, blow.heavy ? 170 : 110, dir);
    if (!e.def.phasing) this.fx.stain(e.sprite.x + dir * 14, e.sprite.y, blow.heavy);
    if (e.hp <= 0) this.killEnemy(e);
  }

  /** a shout carries */
  private alertAround(e: RealmEnemy): void {
    e.aware = true;
    for (const o of this.enemies) if (!o.aware && Math.abs(o.sprite.x - e.sprite.x) < 180) o.aware = true;
  }

  private killEnemy(e: RealmEnemy): void {
    this.enemies = this.enemies.filter((x) => x !== e);
    this.stats.slain += 1;
    this.gainRage(RAGE_PER_KILL);
    if (this.rage.active > 0) {
      this.gainRageXp(RAGE_XP_KILL);
      this.hp = Math.min(this.maxHp, this.hp + (this.rageDef.killHeal ?? 0));
      this.rage.feed(this.rageDef.killFeedMs ?? 0);
    }
    for (const c of e.colliders) c.destroy();
    const drops = 1 + Math.floor(Math.random() * e.def.dropMax);
    this.addItem(e.def.drop, drops, { x: e.sprite.x, y: e.sprite.y - 30 });
    const xp = this.hero.gainXp(killXp(e.def.hp, e.def.damage), true);
    this.floatText(e.sprite.x, e.sprite.y - 46, `+${xp} XP`, '#c9b7a0');
    (e.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
    this.fx.burst(e.sprite.x, e.sprite.y - 20, e.def.phasing ? 0xd6d3d1 : 0x7f0d0d, 12, 150);
    if (e.def.phasing || e.def.ai === 'swim') {
      this.tweens.add({ targets: e.sprite, alpha: 0, scaleY: 0.2, duration: 320, onComplete: () => e.sprite.destroy() });
    } else {
      this.fx.stain(e.sprite.x, e.sprite.y, true);
      this.fx.corpse(e.sprite, e.sprite.flipX ? 1 : -1, e.burn > 0);
    }
  }

  private hurtPlayer(damage: number, fromX: number): void {
    if (this.dead) return;
    if (this.invuln > 0) {
      // passing through a blow mid-dodge: time slows, and the next swing is a counter
      if (this.dash.ms > 0 && !this.counterReady) {
        this.counterReady = true;
        this.dash.cooldown = 0;
        this.startWarp(PERFECT_SLOW_MS, PERFECT_SLOW_SCALE);
        this.floatText(this.player.x, this.player.y - 60, 'COUNTER', '#d8c78a');
        this.fx.burst(this.player.x, this.player.y - 24, 0xfde68a, 6, 80);
      }
      return;
    }
    if (this.hero.absorb()) {
      this.invuln = HIT_INVULN_MS;
      (this.player.body as Phaser.Physics.Arcade.Body).setVelocity((this.player.x < fromX ? -1 : 1) * 140, -120);
      return;
    }
    damage *= this.rage.takes(this.rageAwake && this.rageEra ? this.rageDef.guard : 0);
    this.gainRage(damage * RAGE_PER_HP_LOST);
    const blocked = this.guarding && fromX !== this.player.x && Math.sign(fromX - this.player.x) === this.facing;
    if (this.rage.active > 0) {
      // she doesn't feel it. That isn't the same as it not happening.
      this.rage.owe(damage * (blocked ? GUARD_TAKES : 1), this.ragePriceNow);
      this.invuln = HIT_INVULN_MS;
      this.fx.burst(this.player.x, this.player.y - 24, 0x7f0d0d, 6, 90);
      this.cameras.main.shake(70, 0.003);
      if (!this.rageDef.unstaggered && !this.coat.on) (this.player.body as Phaser.Physics.Arcade.Body).setVelocityX((this.player.x < fromX ? -1 : 1) * 120);
      return;
    }
    if (blocked) {
      this.hp -= damage * GUARD_TAKES;
      if (this.coat.on) this.hp = Math.max(1, this.hp);
      this.invuln = HIT_INVULN_MS;
      this.sinceHit = 0;
      this.floatText(this.player.x + this.facing * 20, this.player.y - 50, 'BLOCKED', '#d8d0c4');
      this.fx.burst(this.player.x + this.facing * 16, this.player.y - 26, 0xd6d3d1, 7, 120, -this.facing);
      this.cameras.main.shake(70, 0.003);
      for (const p of readPads(this.time.now)) rumble(p.index, 90, 0.4);
      if (this.hp <= 0) this.die();
      return;
    }
    this.hero.hurt();
    this.chain = 0;
    this.charge = null;
    this.counterReady = false;
    this.lunge.ms = 0;
    this.art.clearTint();
    this.hp -= damage;
    this.invuln = HIT_INVULN_MS;
    this.sinceHit = 0;
    const away = this.player.x < fromX ? -1 : 1;
    // the coat doesn't stagger, and it doesn't let her die in it
    if (this.coat.on) this.hp = Math.max(1, this.hp);
    else (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(away * 220, -200);
    this.cameras.main.flash(90, 150, 20, 40);
    this.cameras.main.shake(90, 0.004);
    this.startWarp(70, HIT_STOP_SCALE);
    this.fx.burst(this.player.x, this.player.y - 24, 0x7f0d0d, 8, 110, away);
    this.fx.stain(this.player.x, this.player.y);
    for (const p of readPads(this.time.now)) rumble(p.index, 150, 0.6);
    if (this.hp <= 0) this.die();
  }

  private die(): void {
    // the first fight she ever has: what gets up off that floor isn't her, and that's the point
    if (this.boss?.def.unlosable) { this.wakeRage(); return; }
    // a fight the story has already decided: going down here isn't dying
    if (this.boss && (this.boss.def.floor || this.boss.def.surviveMs)) { this.hp = 1; this.defeatBoss(true); return; }
    if (this.hero.tryRevive()) {
      this.hp = Math.ceil(this.maxHp / 2);
      this.invuln = 2000;
      this.cameras.main.flash(300, 253, 230, 138);
      this.banner('BACK ON YOUR FEET', `a revive spent · ${this.hero.revivesLeft} left until you sleep`);
      return;
    }
    const lost = this.hero.onDeath();
    this.homestead?.cancelPlacement();
    this.dead = true;
    this.stats.deaths += 1;
    this.deathTimer = RESPAWN_MS;
    this.charge = null;
    this.endWarp();
    this.art.clearTint();
    this.player.setVisible(false);
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0).enable = false;
    this.aimRect.setVisible(false);
    music.play('loss');
    const penalty = lost ? `\n${lost} unbanked XP lost` : '';
    this.deathText = this.add.text(RW / 2, RH / 2, `THE RIVER WILL NOT TAKE YOU TWICE\n${this.pocket ? 'back to the last place you stood' : 'the road takes you back'}${penalty}`, {
      fontSize: '26px', fontFamily: 'Georgia, serif', fontStyle: 'bold', color: '#e11d48', align: 'center',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(70);
  }

  private respawn(): void {
    this.dead = false;
    this.hp = this.maxHp;
    this.breath = BREATH_MAX;
    this.coat.reset();
    this.rage = new Rage();
    // dying in a level sends you back to its last checkpoint and resets any boss fight
    if (this.boss) this.endBossFight(false);
    for (const h of [...this.hazards]) this.removeHazard(h);
    this.invuln = 1500;
    this.deathText?.destroy();
    this.deathText = undefined;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.enable = true;
    body.reset(this.spawnPoint.x, this.spawnPoint.y);
    this.player.setVisible(true);
    for (const e of [...this.enemies]) if (this.pocket || Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, this.player.x, this.player.y) < 500) this.despawn(e);
    this.env.onRespawn();
    this.allies.onRespawn(this.spawnPoint.x, this.spawnPoint.y);
    this.director?.onRespawn();
  }

  // ---------------- the wrist crossbow ----------------

  /** a bolt at the aim point (or straight ahead): pierces one creature, costs one bolt */
  private fireBolt(): void {
    if (this.era.unarmed) return;
    if (this.count('bolt') <= 0) { this.floatText(this.player.x, this.player.y - 56, 'no bolts', '#a8a29e'); return; }
    this.inventory.bolt = this.count('bolt') - 1;
    const from = { x: this.player.x + this.facing * 12, y: this.player.y - 26 };
    const target = this.aim ? { x: (this.aim.tx + 0.5) * TILE, y: (this.aim.ty + 0.5) * TILE } : { x: from.x + this.facing * 100, y: from.y };
    const angle = Math.hypot(target.x - from.x, target.y - from.y) < 24 ? (this.facing > 0 ? 0 : Math.PI) : Math.atan2(target.y - from.y, target.x - from.x);
    const sprite = this.physics.add.sprite(from.x, from.y, 'fx_bolt').setDepth(12).setRotation(angle);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false).setVelocity(Math.cos(angle) * 620, Math.sin(angle) * 620);
    const p: Projectile = { sprite, damage: this.hero.strike(this.swordDamage() * 0.7 * (this.era.marksman ? MARKSMAN_DAMAGE : 1)).damage, pierce: 2, hit: new Set(), flaming: false };
    this.projectiles.push(p);
    this.time.delayedCall(900, () => this.removeProjectile(p));
  }

  /** the crossbow's other use: slow, heavy, and it bursts on whatever it meets */
  private fireCannon(): void {
    if (this.era !== ERAS.black) { this.floatText(this.player.x, this.player.y - 56, 'not with this hand', '#a8a29e'); return; }
    if (this.count('cannon') <= 0) { this.floatText(this.player.x, this.player.y - 56, 'no shot', '#a8a29e'); return; }
    this.inventory.cannon = this.count('cannon') - 1;
    const from = { x: this.player.x + this.facing * 12, y: this.player.y - 26 };
    const target = this.aim ? { x: (this.aim.tx + 0.5) * TILE, y: (this.aim.ty + 0.5) * TILE } : { x: from.x + this.facing * 100, y: from.y };
    const angle = Math.hypot(target.x - from.x, target.y - from.y) < 24 ? (this.facing > 0 ? 0 : Math.PI) : Math.atan2(target.y - from.y, target.x - from.x);
    const sprite = this.physics.add.sprite(from.x, from.y, 'icon_cannon').setDepth(12).setScale(0.5);
    (sprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false).setVelocity(Math.cos(angle) * CANNON_SPEED, Math.sin(angle) * CANNON_SPEED);
    const p: Projectile = { sprite, damage: this.hero.strike(this.swordDamage() * CANNON_DAMAGE).damage, pierce: 1, hit: new Set(), flaming: false, bursts: true };
    this.projectiles.push(p);
    this.cameras.main.shake(90, 0.004);
    this.fx.burst(from.x, from.y, 0xf97316, 6, 120, this.facing);
    this.time.delayedCall(1400, () => { if (this.projectiles.includes(p)) this.burstShot(p); });
  }

  private burstShot(p: Projectile): void {
    this.env.cannonBlast(p.sprite.x, p.sprite.y, p.damage);
    this.removeProjectile(p);
  }

  private removeProjectile(p: Projectile): void {
    this.projectiles = this.projectiles.filter((q) => q !== p);
    if (p.sprite.active) p.sprite.destroy();
  }

  private updateProjectiles(): void {
    for (const p of [...this.projectiles]) {
      const { x, y } = p.sprite;
      const tx = Math.floor(x / TILE);
      const ty = Math.floor(y / TILE);
      if (!p.sprite.active || isSolid(this.tileAt(tx, ty))) {
        if (p.bursts && p.sprite.active) { this.burstShot(p); continue; }
        if (p.flaming) this.env.igniteAround(x, y, 1);
        this.removeProjectile(p);
        continue;
      }
      if (p.bursts) {
        const near = (b: Phaser.Physics.Arcade.Body) => Math.abs(b.center.x - x) < b.width / 2 + 9 && Math.abs(b.center.y - y) < b.height / 2 + 9;
        if (this.enemies.some((e) => near(e.sprite.body as Phaser.Physics.Arcade.Body)) || (this.boss && near(this.boss.sprite.body as Phaser.Physics.Arcade.Body))) this.burstShot(p);
        continue;
      }
      if (!p.flaming && this.env.isFlame(tx, ty)) { p.flaming = true; p.sprite.setTint(0xf97316); }
      if (this.env.boltAt(x, y, p.flaming)) { this.removeProjectile(p); continue; }
      const dir = (p.sprite.body as Phaser.Physics.Arcade.Body).velocity.x < 0 ? -1 : 1;
      const touching = (b: Phaser.Physics.Arcade.Body) => Math.abs(b.center.x - x) < b.width / 2 + 9 && Math.abs(b.center.y - y) < b.height / 2 + 9;
      for (const e of [...this.enemies]) {
        if (p.pierce <= 0 || p.hit.has(e) || !touching(e.sprite.body as Phaser.Physics.Arcade.Body)) continue;
        p.hit.add(e); p.pierce--;
        if (p.flaming) e.burn = Math.max(e.burn, 1800);
        this.hurtEnemy(e, p.damage, dir);
        this.landedHit();
      }
      const boss = this.boss;
      if (boss && p.pierce > 0 && !p.hit.has(boss) && touching(boss.sprite.body as Phaser.Physics.Arcade.Body)) {
        p.hit.add(boss); p.pierce = 0;
        if (this.damageBoss(p.damage) > 0) this.landedHit();
      }
      if (p.pierce <= 0) this.removeProjectile(p);
    }
  }

  private shockwave(base: number): void {
    const { x, y } = this.player;
    const damage = this.hero.strike(base).damage;
    this.env.strike(x, y - 16, 104, 0, true);
    const ring = this.add.ellipse(x, y - 4, 40, 14, 0xfde68a, 0.7).setDepth(12);
    this.tweens.add({ targets: ring, scaleX: 5.5, scaleY: 2.5, alpha: 0, duration: 320, onComplete: () => ring.destroy() });
    this.cameras.main.shake(180, 0.008);
    for (const pad of readPads(this.time.now)) rumble(pad.index, 200, 0.8);
    const inRange = (b: Phaser.Physics.Arcade.Body) => Math.abs(b.center.x - x) < 110 + b.width / 2 && Math.abs(b.center.y - (y - 20)) < 60 + b.height / 2;
    let landed = false;
    for (const e of [...this.enemies]) if (inRange(e.sprite.body as Phaser.Physics.Arcade.Body)) { this.hurtEnemy(e, damage, e.sprite.x < x ? -1 : 1); landed = true; }
    if (this.boss && inRange(this.boss.sprite.body as Phaser.Physics.Arcade.Body) && this.damageBoss(damage) > 0) landed = true;
    if (landed) this.landedHit();
  }

  // ---------------- defaulters ----------------

  /** a flash where a blow is about to come from: the cue to roll */
  private glint(x: number, y: number, color: number): void {
    const star = this.add.image(x, y, 'fx_roar').setDepth(14).setTint(color).setScale(0.3).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: star, scale: 1.4, alpha: 0, duration: 260, onComplete: () => star.destroy() });
    this.fx.burst(x, y, color, 6, 70);
  }

  private bossCtx(): BossCtx {
    const a = this.level!.arena!;
    return {
      player: this.player,
      arena: { x0: a.x0 * TILE, x1: a.x1 * TILE, floorY: a.floorY * TILE },
      hazard: (spec) => this.spawnHazard(spec),
      summon: (id, x, y) => { this.spawnEnemy(REALM_ENEMIES[id], x, y); },
      shake: (ms, intensity) => this.cameras.main.shake(ms, intensity),
      float: (x, y, text, color) => this.floatText(x, y, text, color),
      announce: (title, sub) => this.banner(title, sub),
      glint: (x, y, color = 0xffffff) => this.glint(x, y, color),
      later: (ms, fn) => { const b = this.boss; this.time.delayedCall(ms, () => { if (this.boss && this.boss === b) fn(); }); },
    };
  }

  /** stepping into the arena closes the gate behind you and wakes the boss */
  private updateBossFight(dt: number): void {
    const a = this.level?.arena;
    if (!a || !this.chapter?.bosses) return;
    if (!this.boss && !this.bossDefeated && this.player.x > (a.x0 + 3) * TILE && this.player.x < a.x1 * TILE) this.startBossFight();
    // nothing gets past a boss that's still standing
    if (!this.bossDefeated && this.player.x >= a.x1 * TILE) (this.player.body as Phaser.Physics.Arcade.Body).reset((a.x1 - 2) * TILE, a.floorY * TILE);
    const b = this.boss;
    if (!b) return;
    updateBoss(b, this.bossCtx(), dt);
    if (b.def.surviveMs) {
      b.data.elapsed = (b.data.elapsed ?? 0) + dt;
      if (b.data.elapsed >= b.def.surviveMs) { this.defeatBoss(true); return; }
    }
    b.sprite.x = Phaser.Math.Clamp(b.sprite.x, (a.x0 + 1) * TILE, (a.x1 - 1) * TILE);
    if (b.sprite.y > this.world.h * TILE) (b.sprite.body as Phaser.Physics.Arcade.Body).reset((a.x0 + a.x1) / 2 * TILE, (a.floorY - 2) * TILE);
  }

  private startBossFight(): void {
    const c = this.chapter!;
    const a = this.level!.arena!;
    const stage = c.bosses![this.bossStage];
    const def = BOSSES[stage.id];
    const sprite = this.physics.add.sprite(((a.x0 + a.x1) / 2 + 8) * TILE, a.floorY * TILE, def.texture).setOrigin(0.5, 1).setDepth(9);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setGravityY(PHYS.gravityY);
    this.physics.add.collider(sprite, this.layer);
    this.physics.add.overlap(this.player, sprite, () => {
      const b = this.boss;
      if (b && b.sprite === sprite && !BOSS_HARMLESS.has(b.phase)) this.hurtPlayer(def.contactDamage, sprite.x);
    });
    this.boss = createBoss(def, sprite);
    // close the arena behind you
    this.gateTiles = [];
    for (let ty = a.floorY - 1; ty > a.floorY - 17 && ty > 0; ty--) {
      if (this.tileAt(a.x0, ty) === T.AIR) {
        this.gateTiles.push({ tx: a.x0, ty });
        this.setTile(a.x0, ty, T.WARD);
      }
    }
    this.cameras.main.shake(250, 0.006);
    if (stage.intro) this.playScene(stage.intro);
    else this.banner(def.name.toUpperCase());
  }

  /** a loss (death) resets the arena; a win leaves the fallen boss to fade */
  private endBossFight(victory: boolean): void {
    const b = this.boss;
    if (!b) return;
    this.boss = undefined;
    for (const g of this.gateTiles) this.setTile(g.tx, g.ty, T.AIR);
    this.gateTiles = [];
    for (const h of [...this.hazards]) this.removeHazard(h);
    if (!victory) {
      b.sprite.destroy();
      return;
    }
    (b.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
    this.tweens.add({ targets: b.sprite, alpha: 0, scale: 1.3, duration: 900, onComplete: () => b.sprite.destroy() });
  }

  /** `scripted`: the fight ended the way the story needs, whoever was winning */
  private defeatBoss(scripted = false): void {
    const c = this.chapter!;
    const a = this.level!.arena!;
    const stage = c.bosses![this.bossStage];
    this.endBossFight(!scripted);
    if (!scripted) this.stats.bosses += 1;
    for (const e of [...this.enemies]) this.killEnemy(e);
    this.hero.gainXp(BOSS_XP[stage.id] ?? 200);
    this.hero.bank();
    this.hp = this.maxHp;
    this.invuln = 1200;
    for (const p of readPads(this.time.now)) rumble(p.index, 400, 0.8);
    if (stage.learn) this.learnSpell(stage.learn);
    this.bossStage += 1;
    if (this.bossStage >= c.bosses!.length) {
      this.bossDefeated = true;
      // the arena's far wall comes down
      for (let ty = a.wall.y0; ty < a.wall.y1; ty++) this.setTile(a.wall.tx, ty, T.AIR);
    }
    void this.save();
    if (stage.outro) this.playScene(stage.outro);
  }

  private spawnHazard(spec: HazardSpec): void {
    const sprite = this.physics.add.sprite(spec.x, spec.y, spec.texture).setDepth(12);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(!!spec.gravity);
    if (spec.gravity) body.setGravityY(spec.gravity);
    body.setVelocity(spec.vx, spec.vy);
    sprite.setFlipX(spec.vx < 0);
    const h: Hazard = { sprite, damage: spec.damage, colliders: [] };
    // a mark on the ground is a warning, not a blow
    if (spec.damage > 0) h.colliders.push(this.physics.add.overlap(this.player, sprite, () => {
      const through = this.invuln > 0;
      this.hurtPlayer(h.damage, sprite.x);
      if (!through) this.removeHazard(h);
    }));
    if (spec.solidStops) h.colliders.push(this.physics.add.collider(sprite, this.layer, () => this.removeHazard(h)));
    this.hazards.push(h);
    this.time.delayedCall(spec.lifespanMs, () => this.removeHazard(h));
  }

  private removeHazard(h: Hazard): void {
    if (!this.hazards.includes(h)) return;
    this.hazards = this.hazards.filter((x) => x !== h);
    for (const c of h.colliders) c.destroy();
    if (h.sprite.active) h.sprite.destroy();
  }

  private updateHazards(): void {
    for (const h of [...this.hazards]) if (!h.sprite.active) this.removeHazard(h);
  }

  // ---------------- creatures ----------------

  private trySpawn(): void {
    const depth = this.depthTiles();
    const night = nightFactor(this.clock) > 0.5;
    const c = this.chapter;
    if (c && (!c.ambient || this.boss)) return;
    if (this.enemies.length >= (c ? c.ambientCap ?? 0 : spawnCap(depth, night))) return;
    const table = c ? c.ambient! : spawnTable(depth, night);
    const def = REALM_ENEMIES[table[Math.floor(Math.random() * table.length)]];
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = this.player.x + side * (RW / 2 + 60 + Math.random() * 160);
    const tx = Math.floor(x / TILE);
    if (tx < 2 || tx >= this.world.w - 2) return;
    let y: number | null = null;
    if (def.ai === 'swim') {
      const pty = Math.floor(this.player.y / TILE);
      for (let off = 0; off <= 14 && y === null; off++) {
        for (const ty of [pty + off, pty - off]) if (this.tileAt(tx, ty) === T.WATER && this.tileAt(tx, ty - 1) === T.WATER) { y = ty * TILE; break; }
      }
    } else if (def.phasing) {
      y = this.player.y - 60 - Math.random() * 120;
    } else {
      const pty = Math.floor(this.player.y / TILE);
      for (let off = 0; off <= 16 && y === null; off++) {
        for (const ty of [pty - off, pty + off]) {
          const standable = this.tileAt(tx, ty) === T.AIR && this.tileAt(tx, ty - 1) === T.AIR && this.tileAt(tx, ty - 2) === T.AIR && isSolid(this.tileAt(tx, ty + 1));
          if (standable) { y = (ty + 1) * TILE; break; }
        }
      }
    }
    if (y === null) return;
    this.spawnEnemy(def, x, y);
  }

  private spawnEnemy(def: RealmEnemyDef, x: number, y: number): RealmEnemy {
    const floats = def.ai === 'fly' || def.ai === 'swim';
    const sprite = this.physics.add.sprite(x, y, def.texture).setOrigin(0.5, floats ? 0.5 : 1).setDepth(9);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    const e: RealmEnemy = { sprite, def, hp: def.hp, timer: 300 + Math.random() * 500, colliders: [], attack: 'none', attackMs: 0, pace: 0.86 + Math.random() * 0.28, burn: 0, aware: true, struck: false };
    if (floats) body.setAllowGravity(false);
    else body.setGravityY(PHYS.gravityY);
    if (!def.phasing) e.colliders.push(this.physics.add.collider(sprite, this.layer));
    // men only hurt when they strike; beasts and shades hurt to touch
    e.colliders.push(this.physics.add.overlap(this.player, sprite, () => { if (def.ai !== 'walk' || e.attack === 'strike') this.hurtPlayer(def.damage, sprite.x); }));
    this.enemies.push(e);
    return e;
  }

  private despawn(e: RealmEnemy): void {
    this.enemies = this.enemies.filter((x) => x !== e);
    for (const c of e.colliders) c.destroy();
    e.sprite.destroy();
  }

  private updateEnemies(dt: number): void {
    for (const e of [...this.enemies]) {
      const body = e.sprite.body as Phaser.Physics.Arcade.Body;
      const px = this.player.x - e.sprite.x;
      const py = this.player.y - 20 - e.sprite.y;
      if (Math.hypot(px, py) > DESPAWN_PX) {
        this.despawn(e);
        continue;
      }
      // whoever's nearer: her, or one of her people
      const friend = this.allies.nearest(e.sprite.x, e.sprite.y, Math.hypot(px, py));
      const dx = friend ? friend.sprite.x - e.sprite.x : px;
      const dy = friend ? friend.sprite.y - 20 - e.sprite.y : py;
      const dir = dx < 0 ? -1 : 1;
      const held = this.tileAt(Math.floor(e.sprite.x / TILE), Math.floor((e.sprite.y - 4) / TILE));
      if (held === T.LAVA) e.burn = Math.max(e.burn, 1500);
      if (e.burn > 0) {
        // on fire: they stop fighting, run, and take the fire with them
        e.burn -= dt;
        e.hp -= (BURN_DPS_ENEMY * dt) / 1000;
        e.attack = 'none';
        e.sprite.setTint(0xfb923c);
        if (Math.random() < 0.12) this.fx.burst(e.sprite.x, e.sprite.y - 20, 0xf97316, 1, 40);
        if (Math.random() < 0.05) this.env.igniteAround(e.sprite.x, e.sprite.y - 8, 0);
        if (!e.def.phasing && e.def.ai !== 'swim') body.setVelocityX(-dir * e.def.speed * 1.5);
        if (e.burn <= 0) e.sprite.clearTint();
        if (e.hp <= 0) { this.killEnemy(e); continue; }
        continue;
      }
      if (!e.aware) {
        const hidden = this.tileAt(Math.floor(this.player.x / TILE), Math.floor((this.player.y - 8) / TILE)) === T.BRUSH;
        if (Math.hypot(dx, dy) < (hidden ? SIGHT_IN_BRUSH_PX : SIGHT_PX)) this.alertAround(e);
        else { body.setVelocityX(0); continue; }
      }
      e.timer -= dt;
      if (e.attack === 'none' || e.attack === 'recover') e.sprite.setFlipX(dir < 0);
      if (this.textures.exists(`${e.def.texture}_w`)) {
        const stride = Math.abs(body.velocity.x) > 20 && Math.floor((this.time.now + e.sprite.x) / 170) % 2 === 0;
        const key = stride ? `${e.def.texture}_w` : e.def.texture;
        if (e.sprite.texture.key !== key) e.sprite.setTexture(key);
      }
      const grounded = body.blocked.down || body.touching.down;
      switch (e.def.ai) {
        case 'hop':
          if (grounded) {
            body.setVelocityX(body.velocity.x * 0.8);
            if (e.timer <= 0) {
              body.setVelocity(dir * e.def.speed * 1.6, -330 - Math.random() * 80);
              e.timer = 900 + Math.random() * 700;
            }
          }
          break;
        case 'walk': {
          if (e.timer > 0) { e.sprite.setAngle(0); break; } // staggered
          e.attackMs -= dt;
          if (e.attack === 'windup') {
            body.setVelocityX(0);
            e.sprite.setTint(0xfde68a).setAngle(-(e.sprite.flipX ? -1 : 1) * 6);
            if (e.attackMs <= 0) { e.attack = 'strike'; e.attackMs = STRIKE_MS; e.sprite.clearTint(); body.setVelocityX(e.sprite.flipX ? -e.def.speed * STRIKE_SPEED : e.def.speed * STRIKE_SPEED); }
            break;
          }
          if (e.attack === 'strike') {
            e.sprite.setAngle((e.sprite.flipX ? -1 : 1) * 8);
            // it can catch one of her people in passing, once
            if (!e.struck) {
              const hit = this.allies.nearest(e.sprite.x, e.sprite.y, 34);
              if (hit) { e.struck = true; this.allies.hurt(hit, e.def.damage, e.sprite.x); }
            }
            if (e.attackMs <= 0) {
              e.attack = 'recover'; e.attackMs = RECOVER_MS; body.setVelocityX(0); e.sprite.setAngle(0);
            }
            break;
          }
          if (e.attack === 'recover') {
            body.setVelocityX(0);
            if (e.attackMs <= 0) e.attack = 'none';
            break;
          }
          if (Math.abs(dx) < STRIKE_RANGE_PX && Math.abs(dy) < 44) {
            e.attack = 'windup';
            e.struck = false;
            e.attackMs = WINDUP_MS;
            body.setVelocityX(0);
            break;
          }
          body.setVelocityX(dir * e.def.speed * e.pace);
          e.sprite.setAngle(Phaser.Math.Clamp(body.velocity.x / 30, -4, 4));
          if (grounded && (body.blocked.left || body.blocked.right)) {
            body.setVelocityY(-430);
            e.timer = 240;
          }
          break;
        }
        case 'shoot': {
          // holds its ground at range and fires along the line it sees you on
          const near = Math.abs(dx) < HUNTER_RANGE_PX * 0.5;
          if (e.timer > -HUNTER_FIRE_MS) body.setVelocityX(near ? -dir * e.def.speed : Math.abs(dx) > HUNTER_RANGE_PX ? dir * e.def.speed : 0);
          if (e.timer > 0 && e.timer < 360) e.sprite.setTint(0xfde68a);
          if (e.timer <= 0 && Math.abs(dx) < HUNTER_RANGE_PX * 1.4 && Math.abs(dy) < 120) {
            e.timer = HUNTER_FIRE_MS;
            e.sprite.clearTint();
            this.spawnHazard({ x: e.sprite.x + dir * 16, y: e.sprite.y - 24, texture: 'fx_shot', vx: dir * 300, vy: 0, damage: e.def.damage, lifespanMs: 1600, solidStops: true });
          }
          break;
        }
        case 'swim': {
          // eels never leave the water: any step that would take them out is cancelled
          if (e.timer > 0) break;
          const d = Math.hypot(dx, dy) || 1;
          const chase = this.isWaterAt(this.player.x, this.player.y - 18);
          let vx = chase ? (dx / d) * e.def.speed : Math.sin(this.time.now / 900 + e.sprite.x) * 50;
          let vy = chase ? (dy / d) * e.def.speed : 0;
          if (!this.isWaterAt(e.sprite.x + Math.sign(vx) * 18, e.sprite.y)) vx = 0;
          if (!this.isWaterAt(e.sprite.x, e.sprite.y + Math.sign(vy) * 14)) vy = 0;
          body.setVelocity(vx, vy);
          if (!this.isWaterAt(e.sprite.x, e.sprite.y)) body.setVelocityY(90); // stranded: sink back in
          break;
        }
        case 'fly': {
          if (e.timer > 0) break; // staggered
          const d = Math.hypot(dx, dy) || 1;
          body.setVelocity((dx / d) * e.def.speed, (dy / d) * e.def.speed + Math.sin(this.clock / 300) * 20);
          break;
        }
      }
      // knocked into the dark, they count as yours
      if (e.sprite.y > this.world.h * TILE + 50) { if (this.pocket) this.killEnemy(e); else this.despawn(e); }
    }
  }

  // ---------------- lighting ----------------

  /** dark by night and underground; torches and soulstone push it back */
  /** the dark is pinned to the screen but zoomed about its centre with the world: where a world point lands on it */
  private darkOffset(): [number, number] {
    const k = 1 - 1 / this.cameras.main.zoom;
    return [Math.round((RW / 2) * k), Math.round((RH / 2) * k)];
  }

  private darknessAlpha(): number {
    if (this.chapter) return Math.max(0.14, this.mood.dark ?? this.chapter.darkness);
    // deep enough to need a torch, not so deep you can't see the tunnel you just dug (was 0.95, Nov 19)
    return Math.max(0.16, nightFactor(this.clock) * 0.72, this.undergroundness() * 0.8);
  }

  /** 0 near the grass, 1 from about 17 tiles down; only the overworld has an underground */
  private undergroundness(): number {
    return this.pocket ? 0 : Phaser.Math.Clamp((this.depthTiles() - 3) / 14, 0, 1);
  }

  private skyTarget(): number {
    const night = this.pocket ? 0 : nightFactor(this.clock);
    return this.pocket ? this.mood.sky ?? this.chapter!.sky : lerpColor(this.mood.sky ?? 0x38404c, 0x070406, night);
  }

  private updateLighting(dt: number): void {
    const night = this.pocket ? 0 : nightFactor(this.clock);
    // the background is the sky; caves are dark because the darkness layer covers them, not the sky
    // the sky turns slowly toward whatever the story wants of it
    this.skyNow = lerpColor(this.skyNow, this.skyTarget(), Math.min(1, dt / 900));
    this.cameras.main.setBackgroundColor(this.skyNow);

    const alpha = this.darknessAlpha();
    if (alpha < 0.02) {
      this.darkness.setVisible(false);
      return;
    }
    this.darkness.setVisible(true);
    const cam = this.cameras.main;
    this.lightScanTimer -= dt;
    if (this.lightScanTimer <= 0) {
      this.lightScanTimer = 250;
      this.lightSources = [];
      this.lightSources.push(...(this.homestead?.lights() ?? []), ...this.env.lights());
      const { w } = this.world;
      for (const index of this.torches) {
        const x = (index % w) * TILE + TILE / 2;
        const y = Math.floor(index / w) * TILE + TILE / 2;
        if (x > cam.worldView.x - 200 && x < cam.worldView.right + 200 && y > cam.worldView.y - 200 && y < cam.worldView.bottom + 200) {
          this.lightSources.push({ x, y, r: TILE_INFO[T.TORCH].light! });
        }
      }
      // soulstone glows faintly - a trail of breadcrumbs in the deep
      const x0 = Math.max(0, Math.floor(cam.worldView.x / TILE));
      const x1 = Math.min(w - 1, Math.ceil(cam.worldView.right / TILE));
      const y0 = Math.max(0, Math.floor(cam.worldView.y / TILE));
      const y1 = Math.min(this.world.h - 1, Math.ceil(cam.worldView.bottom / TILE));
      for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          const id = this.world.tiles[ty * w + tx];
          if (id === T.SOULSTONE) this.lightSources.push({ x: tx * TILE + 8, y: ty * TILE + 8, r: 34 });
          // ore glints, so a seam can be found from across a cave
          else if (id === T.COPPER || id === T.IRON) this.lightSources.push({ x: tx * TILE + 8, y: ty * TILE + 8, r: 30 });
          else if (id === T.LAVA || id === T.PORTAL || id === T.EXIT || id === T.STAKE || id === T.BRAZIER || id === T.OLDSTONE) this.lightSources.push({ x: tx * TILE + 8, y: ty * TILE + 8, r: TILE_INFO[id].light! });
        }
      }
    }
    const rt = this.darkness;
    rt.clear();
    rt.fill(this.mood.haze ?? this.chapter?.haze ?? 0x05030a, alpha);
    // sunlight/moonlight reaches everything above the ground line: there the
    // darkness only needs to be as deep as the time of day makes it
    const skyDark = night * 0.62;
    // levels have no sun: their darkness is their own
    const skyErase = !this.pocket && alpha > 0 ? 1 - skyDark / alpha : 0;
    if (skyErase > 0.01) {
      const g = this.skyLight.clear();
      const [offX, offY] = this.darkOffset();
      const x0 = Math.max(0, Math.floor(cam.worldView.x / TILE));
      const x1 = Math.min(this.world.w - 1, Math.ceil(cam.worldView.right / TILE));
      for (let tx = x0; tx <= x1; tx++) {
        const sx = Math.round(tx * TILE - cam.worldView.x + offX);
        const groundY = Math.round(this.world.surface[tx] * TILE - cam.worldView.y + offY);
        if (groundY > 0) g.fillStyle(0xffffff, skyErase).fillRect(sx, 0, TILE, groundY);
        if (groundY > -48) {
          g.fillGradientStyle(0xffffff, 0xffffff, 0xffffff, 0xffffff, skyErase, skyErase, 0, 0).fillRect(sx, groundY, TILE, 48);
        }
      }
      rt.erase(g);
    }
    // a stamp keeps its own position and size; rt.erase(object) only keeps the object, so every light would land on the last one
    const [ox, oy] = this.darkOffset();
    const erase = (x: number, y: number, r: number) => {
      rt.stamp('lightBrush', undefined, Math.round(x - cam.worldView.x + ox), Math.round(y - cam.worldView.y + oy), { scale: (r * 2) / 256, blendMode: Phaser.BlendModes.ERASE });
    };
    // her light grows underground: the deep is for digging, not for groping about
    if (!this.dead) erase(this.player.x, this.player.y - 20, 150 + 90 * this.undergroundness());
    // a boss is never lost in the dark: its tells have to be readable to be fair
    const b = this.boss;
    if (b?.sprite.active) erase(b.sprite.x, b.sprite.y - b.sprite.height / 2, Math.max(110, b.sprite.height * 0.9));
    for (const l of this.lightSources) erase(l.x, l.y, l.r);
    rt.render();
  }

  // ---------------- the ending ----------------

  /** the end of a part moves you on to where the next one starts */
  private leaveEnding(): void {
    // with nothing left to play, the story's back on the road it left
    const to = nextChapter(this.story.cleared)?.region ?? 'road';
    if (to !== this.region) void this.crossRegion(to);
    else void this.travel('home');
  }

  private showEnding(): void {
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(95);
    this.ending = c;
    const bg = this.add.rectangle(RW / 2, RH / 2, RW, RH, 0x030106, 1).setAlpha(0).setScrollFactor(0);
    c.add(bg);
    this.tweens.add({ targets: bg, alpha: 0.96, duration: 1400 });
    const s = this.stats;
    const hours = Math.floor(s.playMs / 3_600_000);
    const minutes = Math.floor((s.playMs % 3_600_000) / 60_000);
    const card = PART_ENDS[this.chapter?.part ?? 1];
    const lines: [string, number, string][] = [
      [card.title, 30, '#e7e0d4'],
      [card.name, 16, '#b91c1c'],
      ['', 12, '#ffffff'],
      [`⚔ ${s.slain} slain   👑 ${s.bosses} Defaulters   ✝ ${s.deaths} deaths   ⏳ ${hours}h ${minutes}m`, 14, '#d6d3d1'],
      [`⛏ ${s.mined} mined   🧱 ${s.placed} placed   ⚒ ${s.crafted} crafted`, 14, '#d6d3d1'],
      ['', 12, '#ffffff'],
      [card.next, 14, '#a8a29e'],
      ['The road stays open, and every level can be walked again.', 12, '#a8a29e'],
      ['', 16, '#ffffff'],
      ['press A / Space / tap to go on', 14, '#f9d68c'],
    ];
    let y = 110;
    lines.forEach(([text, size, color], i) => {
      const t = this.add.text(RW / 2, y, text, { fontSize: `${size}px`, fontFamily: 'Georgia, serif', fontStyle: i === 0 ? 'bold' : 'normal', color, align: 'center' })
        .setOrigin(0.5, 0).setAlpha(0).setScrollFactor(0);
      c.add(t);
      this.tweens.add({ targets: t, alpha: 1, delay: 1400 + i * 350, duration: 600 });
      y += size + 14;
    });
    this.time.delayedCall(1400 + lines.length * 350, () => { this.endingReady = true; });
    void this.save();
  }

  // ---------------- minimap ----------------

  private buildMinimap(save: RealmSave | undefined): void {
    const { w, h } = this.world;
    const key = 'realmMinimap';
    if (this.textures.exists(key)) this.textures.remove(key);
    const tex = this.textures.createCanvas(key, w, h);
    if (!tex) return;
    this.minimapTex = tex;
    this.minimapData = tex.getContext().createImageData(w, h);
    this.explored = this.pocket ? undefined : save?.explored ? unpackBits(save.explored, w * h) : new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) this.paintMinimap(i, false);
    tex.getContext().putImageData(this.minimapData, 0, 0);
    tex.refresh();

    // tall levels would otherwise cover half the screen
    const dh = Math.min(90, Math.round((220 * h) / w));
    const dw = Math.min(220, Math.round((dh * w) / h));
    // left of the button column, so it never sits under YSRA or MAP
    const box = { x: RW - 104 - dw, y: 100, w: dw, h: dh };
    this.minimapBox = box;
    const frame = this.add.rectangle(box.x - 2, box.y - 2, dw + 4, dh + 4, 0x000000, 0.6).setOrigin(0).setStrokeStyle(1, 0x7f1d1d)
      .setScrollFactor(0).setDepth(58);
    const img = this.add.image(box.x, box.y, key).setOrigin(0).setDisplaySize(dw, dh).setScrollFactor(0).setDepth(59);
    this.minimapDot = this.add.rectangle(0, 0, 4, 4, 0xffffff).setScrollFactor(0).setDepth(60);
    this.minimapParts = [frame, img, this.minimapDot];
    const mark = (tx: number, ty: number, color: number) => {
      this.minimapParts.push(this.add.rectangle(box.x + (tx / w) * dw, box.y + (ty / h) * dh, 4, 4, color).setScrollFactor(0).setDepth(60));
    };
    const next = nextChapter(this.story.cleared);
    for (const site of this.world.sites ?? []) {
      if (this.doorOpen(site.chapter)) mark(site.tx + 1, site.ty + 1, site.chapter === next?.id ? 0xfde68a : 0x78716c);
    }
    if (this.level) mark(this.level.exit.tx, this.level.exit.ty, 0xfde68a);
    this.revealAround(true);
  }

  /** write one tile's color into the minimap buffer (flushed in batches by updateMinimap) */
  private paintMinimap(index: number, markDirty = true): void {
    const data = this.minimapData;
    if (!data) return;
    const { w, tiles, surface } = this.world;
    const x = index % w;
    const y = Math.floor(index / w);
    const id = tiles[index];
    let color: number;
    let alpha = 235;
    if (id === T.AIR) {
      const below = y > surface[x] + 1;
      color = below ? 0x120c1f : this.chapter?.sky ?? 0x2a3a5c;
      alpha = below ? 235 : 180;
    } else {
      const info = TILE_INFO[id];
      const bright = [T.GRASS, T.COPPER, T.IRON, T.SOULSTONE, T.TORCH, T.LAVA, T.PORTAL, T.EXIT, T.BARRICADE, T.HERB, T.WATER];
      color = info ? (bright.includes(id as never) ? info.color[1] : info.color[0]) : 0xff00ff;
    }
    if (this.explored && !this.explored[index]) alpha = 0;
    const o = index * 4;
    data.data[o] = (color >> 16) & 0xff;
    data.data[o + 1] = (color >> 8) & 0xff;
    data.data[o + 2] = color & 0xff;
    data.data[o + 3] = alpha;
    if (markDirty) {
      const d = this.minimapDirty;
      this.minimapDirty = d
        ? { x0: Math.min(d.x0, x), y0: Math.min(d.y0, y), x1: Math.max(d.x1, x), y1: Math.max(d.y1, y) }
        : { x0: x, y0: y, x1: x, y1: y };
    }
  }

  /** uncover the map in a circle around the player (overworld only) */
  private revealAround(flush = false): void {
    const ex = this.explored;
    if (ex) {
      const { w, h } = this.world;
      const cx = Math.floor(this.player.x / TILE);
      const cy = Math.floor(this.player.y / TILE);
      const r = 16;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = cx + dx;
          const y = cy + dy;
          if (x < 0 || y < 0 || x >= w || y >= h || dx * dx + dy * dy > r * r) continue;
          const i = y * w + x;
          if (!ex[i]) {
            ex[i] = 1;
            this.paintMinimap(i);
          }
        }
      }
    }
    if (flush) this.flushMinimap();
  }

  private flushMinimap(): void {
    const d = this.minimapDirty;
    if (!d || !this.minimapTex || !this.minimapData) return;
    this.minimapTex.getContext().putImageData(this.minimapData, 0, 0, d.x0, d.y0, d.x1 - d.x0 + 1, d.y1 - d.y0 + 1);
    this.minimapTex.refresh();
    this.minimapDirty = null;
  }

  private updateMinimap(dt: number): void {
    if (!this.minimapDot) return;
    const b = this.minimapBox;
    this.minimapDot.setPosition(b.x + (this.player.x / TILE / this.world.w) * b.w, b.y + (this.player.y / TILE / this.world.h) * b.h);
    this.minimapTimer -= dt;
    if (this.minimapTimer <= 0) {
      this.minimapTimer = 200;
      this.revealAround(true);
    }
  }

  // ---------------- save ----------------

  private async save(): Promise<void> {
    if (!this.world || !this.player) return;
    if (this.pocket) {
      // a level never overwrites the overworld: only your gear, pack and story travel back
      const base = await loadRealm();
      if (!base) return;
      const { id: _id, version: _v, savedAt: _at, ...rest } = base;
      await saveRealm({ ...rest, inventory: this.inventory, sword: this.sword, pickaxe: this.pickaxe, stats: this.stats, hero: this.hero?.save(), story: this.story });
      return;
    }
    await saveRealm({
      region: this.region,
      parked: this.parked,
      seed: this.world.seed,
      edits: [...this.edits.entries()],
      player: { x: this.dead ? this.spawnPoint.x : this.player.x, y: this.dead ? this.spawnPoint.y : this.player.y, hp: this.dead ? this.maxHp : this.hp },
      spawn: this.spawnPoint,
      inventory: this.inventory,
      sword: this.sword,
      pickaxe: this.pickaxe,
      clock: this.clock,
      stats: this.stats,
      explored: this.explored ? packBits(this.explored) : undefined,
      homestead: this.homestead?.data,
      hero: this.hero?.save(),
      story: this.story,
    });
  }
}
