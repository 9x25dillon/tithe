import Phaser from 'phaser';
import './phaserFixes';
import { HEIGHT, WIDTH } from './config';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { PauseScene } from './scenes/PauseScene';
import { RealmScene } from './scenes/RealmScene';

export function createGame(parent: string): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: WIDTH,
    height: HEIGHT,
    backgroundColor: '#0b0714',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    // two thumbs at once: hold a direction and tap jump or strike
    input: { activePointers: 4 },
    // gravity is set per-body, so the world default stays inert
    physics: {
      default: 'arcade',
      arcade: { gravity: { x: 0, y: 0 }, debug: false },
    },
    scene: [BootScene, TitleScene, RealmScene, PauseScene],
  });
  (window as unknown as { __game?: Phaser.Game }).__game = game; // test hook for automated drives
  return game;
}
