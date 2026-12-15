import Phaser from 'phaser';
import { COLORS, WIDTH } from '../config';
import { levelForXp } from '../realm/hero';
import { loadRealm } from '../realm/realmSave';
import { nextChapter } from '../story/chapters';
import { music } from '../systems/music';
import { attachPadMenu } from '../ui/padMenu';

const FONT = 'Georgia, serif';

/** The front door: continue Ysra's road, or start it again. */
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  /** each view is its own scene start, so pad menus never stack */
  create(data: { confirm?: boolean } = {}): void {
    this.sys.settings.data = {};
    music.play('menu');
    this.cameras.main.setBackgroundColor(COLORS.bg);
    this.add.image(0, 0, 'title_art').setOrigin(0);
    const title = this.add.text(WIDTH / 2, 62, 'THE TITHE', { fontSize: '72px', fontFamily: FONT, fontStyle: 'bold', color: '#d8cfc0', stroke: '#050204', strokeThickness: 8 }).setOrigin(0.5);
    this.tweens.add({ targets: title, alpha: 0.82, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const part = this.add.text(WIDTH / 2, 118, 'Part I · The Collector', { fontSize: '18px', fontFamily: FONT, fontStyle: 'italic', color: '#c9352a', stroke: '#050204', strokeThickness: 4 }).setOrigin(0.5);
    void loadRealm().then((save) => {
      if (!this.scene.isActive()) return;
      const buttons: Phaser.GameObjects.Rectangle[] = [];
      if ((nextChapter(save?.story?.cleared ?? [])?.part ?? 2) >= 2 && (save?.story?.cleared?.length ?? 0) > 0) part.setText('Part II · The Drawing');
      if (save) {
        const level = levelForXp(save.hero?.xp ?? 0).level;
        const next = nextChapter(save.story?.cleared ?? []);
        buttons.push(this.button(370, 'CONTINUE', `Ysra Vane · Lv ${level} · ${next ? next.title : 'the story so far is done'}`, () => this.scene.start('Realm')));
      }
      const confirm = !!data.confirm;
      buttons.push(this.button(save ? 456 : 400, confirm ? 'AGAIN TO ERASE YOUR GAME' : 'NEW GAME', save ? 'starts the road again · your save is erased' : 'the road begins at night', () => {
        if (save && !confirm) this.scene.restart({ confirm: true });
        else this.scene.start('Realm', { newWorld: true });
      }));
      attachPadMenu(this, buttons);
    });
  }

  private button(y: number, label: string, sub: string, onTap: () => void): Phaser.GameObjects.Rectangle {
    const b = this.add.rectangle(WIDTH / 2, y, 420, 70, 0x070305, 0.86).setStrokeStyle(1, 0x7f1d1d).setInteractive({ useHandCursor: true });
    this.add.text(WIDTH / 2, y - 12, label, { fontSize: '22px', fontFamily: FONT, fontStyle: 'bold', color: '#e7e0d4' }).setOrigin(0.5);
    this.add.text(WIDTH / 2, y + 18, sub, { fontSize: '13px', fontFamily: FONT, color: '#a8a29e' }).setOrigin(0.5);
    b.on('pointerdown', onTap);
    return b;
  }
}
