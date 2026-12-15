import Phaser from 'phaser';
import { PHYS } from './physics';

/** Ysra's movement: run acceleration, coyote time, jump buffering and variable jump height. */
export interface ControllerInput {
  left: boolean;
  right: boolean;
  /** true only on the frame jump was first pressed (edge-triggered) */
  jumpPressed: boolean;
  /** true for as long as jump is held (level-triggered) */
  jumpHeld: boolean;
}

export interface ControllerState {
  coyoteMs: number;
  jumpBufferMs: number;
  jumpCutApplied: boolean;
}

export function createControllerState(): ControllerState {
  return { coyoteMs: 0, jumpBufferMs: 0, jumpCutApplied: true };
}

export interface ControllerOptions {
  moveSpeed: number;
  moveAccel: number;
  /** multiplies jump velocity; default 1 */
  jumpScale?: number;
}

export function updateController(
  body: Phaser.Physics.Arcade.Body,
  input: ControllerInput,
  state: ControllerState,
  opts: ControllerOptions,
  dtMs: number,
): void {
  const grounded = body.blocked.down || body.touching.down;

  state.coyoteMs = grounded ? PHYS.coyoteMs : Math.max(0, state.coyoteMs - dtMs);
  state.jumpBufferMs = input.jumpPressed ? PHYS.jumpBufferMs : Math.max(0, state.jumpBufferMs - dtMs);

  const target = input.left && !input.right ? -opts.moveSpeed : input.right && !input.left ? opts.moveSpeed : 0;
  const vx = body.velocity.x;
  const diff = target - vx;
  const turning = target !== 0 && Math.sign(target) !== Math.sign(vx) && vx !== 0;
  const accel = !grounded ? PHYS.airScale : turning ? PHYS.turnScale : target === 0 ? PHYS.decelScale : 1;
  const maxDelta = opts.moveAccel * accel * (dtMs / 1000);
  body.setVelocityX(Math.abs(diff) <= maxDelta ? target : vx + Math.sign(diff) * maxDelta);

  if (state.jumpBufferMs > 0 && state.coyoteMs > 0) {
    body.setVelocityY(PHYS.jumpVelocity * (opts.jumpScale ?? 1));
    state.jumpBufferMs = 0;
    state.coyoteMs = 0;
    state.jumpCutApplied = false;
  } else if (!input.jumpHeld && body.velocity.y < 0 && !state.jumpCutApplied) {
    body.setVelocityY(body.velocity.y * PHYS.jumpCutMultiplier);
    state.jumpCutApplied = true;
  }

  if (body.velocity.y > PHYS.maxFallSpeed) body.setVelocityY(PHYS.maxFallSpeed);
}

/** gravity for this moment of a jump: light at the top of a held jump, heavy on the way down */
export function airGravity(vy: number, jumpHeld: boolean): number {
  if (vy > 0) return PHYS.gravityY * (Math.abs(vy) < PHYS.apexBand && jumpHeld ? PHYS.apexGravityScale : PHYS.fallGravityScale);
  return PHYS.gravityY * (Math.abs(vy) < PHYS.apexBand && jumpHeld ? PHYS.apexGravityScale : 1);
}
