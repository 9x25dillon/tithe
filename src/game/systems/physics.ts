/** Movement "feel" values: tuning happens here, not scattered across scene code. */
export const PHYS = {
  gravityY: 1600,
  jumpVelocity: -620,
  /** releasing jump early multiplies remaining upward velocity by this - the "hold to jump higher" feel */
  jumpCutMultiplier: 0.45,
  maxFallSpeed: 900,
  moveAccel: 1900,
  /** of moveAccel: stopping is firm, turning is quick, the air is looser */
  decelScale: 1.3,
  turnScale: 1.5,
  airScale: 0.68,
  /** falling is heavier than rising, and the top of a held jump hangs a moment */
  fallGravityScale: 1.3,
  apexGravityScale: 0.55,
  apexBand: 75,
  /** grace window after leaving a ledge where a jump still fires */
  coyoteMs: 110,
  /** grace window where a jump press just before landing still fires */
  jumpBufferMs: 140,
};
