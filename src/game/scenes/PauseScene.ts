import Phaser from 'phaser';
import { COLORS, HEIGHT, WIDTH } from '../config';
import { attachPadMenu } from '../ui/padMenu';

/** A separate scene freezes gameplay physics, timers, and tweens together. */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create(): void {
    const cy = HEIGHT / 2;
    this.add.rectangle(WIDTH / 2, cy, WIDTH, HEIGHT, COLORS.bg, 0.9).setInteractive();
    this.add.text(WIDTH / 2, cy - 120, 'PAUSED', {
      fontFamily: 'Georgia, serif', fontSize: '32px', fontStyle: 'bold', color: '#e7e0d4',
    }).setOrigin(0.5);

    const buttons = [
      this.button(cy - 40, 'RESUME', () => this.resume()),
      this.button(cy + 35, 'SAVE & QUIT', () => this.leave()),
    ];
    // B or Menu resumes, mirroring Escape
    attachPadMenu(this, buttons, { onBack: () => this.resume() });

    const onEscape = (event: KeyboardEvent) => {
      if (!event.repeat) this.resume();
    };
    this.input.keyboard?.on('keydown-ESC', onEscape);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown-ESC', onEscape));
  }

  private resume(): void {
    this.scene.resume('Realm');
    this.scene.stop();
  }

  private leave(): void {
    this.scene.stop('Realm');
    this.scene.start('Title');
  }

  private button(y: number, label: string, action: () => void): Phaser.GameObjects.Rectangle {
    const button = this.add.rectangle(WIDTH / 2, y, 280, 54, 0x2a0a0d).setStrokeStyle(1, 0x7f1d1d).setInteractive({ useHandCursor: true });
    this.add.text(WIDTH / 2, y, label, {
      fontFamily: 'Georgia, serif', fontSize: '18px', fontStyle: 'bold', color: '#e7e0d4',
    }).setOrigin(0.5);
    button.once('pointerdown', action);
    return button;
  }
}
