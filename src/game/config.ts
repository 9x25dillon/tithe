export const HEIGHT = 540;
/** the height is fixed; the width follows the screen, so a 19.5:9 phone is filled instead of letterboxed */
function screenWidth(): number {
  if (typeof window === 'undefined') return 960;
  const long = Math.max(window.innerWidth, window.innerHeight);
  const short = Math.max(1, Math.min(window.innerWidth, window.innerHeight));
  const w = Math.round((HEIGHT * long) / short / 2) * 2;
  return Math.min(1280, Math.max(960, w));
}
export const WIDTH = screenWidth();
/** layouts drawn for 960 wide shift right by this much to stay centred */
export const OX = (WIDTH - 960) / 2;

export const COLORS = {
  bg: 0x0b0714,
  accent: 0xf9d64b,
};
