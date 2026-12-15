import Phaser from 'phaser';

/**
 * Phaser 4.2.1: under the canvas renderer a TileSprite registers its display canvas as a texture
 * (under a random key) and `preDestroy` only drops the reference, so every TileSprite ever made
 * stays in the TextureManager with its canvas and pixel buffer. Each level builds a dozen of
 * them (backdrops, parallax), so after a hundred-odd level loads the browser runs out of canvas
 * memory and the next level never finishes building. Destroying the texture with the sprite
 * removes the key and hands the canvas back to the pool.
 */
type Leaky = { preDestroy(): void; displayTexture: Phaser.Textures.CanvasTexture | null };
const tileSprite = Phaser.GameObjects.TileSprite.prototype as unknown as Leaky;
const preDestroy = tileSprite.preDestroy;
tileSprite.preDestroy = function (this: Leaky) {
  const texture = this.displayTexture;
  preDestroy.call(this);
  texture?.destroy();
};
