// Automatic follow camera supporting three per-area / per-zone modes:
// - "corner-swing": holds its angle in the open, smoothly orbits around walls
//   and buildings when blocked, and stays at the new angle.
// - "follow-behind": Spyro-style calm drift behind the goose as it travels,
//   ignoring quick turns / U-turns / pacing in place, while still dodging walls.
// - "fixed": smoothly holds the area's default storybook angle (walls fade).
// Renderer-independent so it can be tested.

import type { CameraMode } from "./cameraTrack.ts";

export interface OrbitPoint { x: number; y: number; z: number }
export interface OrbitVelocity { x: number; z: number }
export interface OrbitPose { x: number; y: number; z: number; yaw: number }
export type SightlineBlocked = (camera: OrbitPoint, focus: OrbitPoint) => boolean;

const CANDIDATE_COUNT = 24;
const STEP_RADIANS = (2 * Math.PI) / CANDIDATE_COUNT;
const BLOCKED_HOLD_SECONDS = 0.08;
const DEFAULT_SWING_RESPONSE = 4.2;
const DEFAULT_MAX_SWING_SPEED = 2.6;
// Spyro-style follow-behind tuning: calm on quick turns, steady when running.
const FOLLOW_MIN_SPEED = 1.2;
const FOLLOW_MOVE_HOLD_SECONDS = 0.18;
const FOLLOW_DEADZONE_RADIANS = (14 * Math.PI) / 180;
const FOLLOW_UTURN_LIMIT_RADIANS = (135 * Math.PI) / 180;
const FOLLOW_DRIFT_RESPONSE = 1.25;
const FOLLOW_MAX_DRIFT_SPEED = 1.15;
// Prefer angles with breathing room on both sides so the camera clears corners
// cleanly instead of hugging the razor's edge of a wall.
const ONE_SIDE_MARGIN_PENALTY = STEP_RADIANS * 1.15;
const NO_MARGIN_PENALTY = STEP_RADIANS * 2.4;
const DIRECTION_BONUS = STEP_RADIANS * 0.35;
const SETTLE_EPSILON = 0.015;

export function normalizeAngle(angle: number): number {
  let wrapped = (angle + Math.PI) % (2 * Math.PI);
  if (wrapped <= 0) wrapped += 2 * Math.PI;
  return wrapped - Math.PI;
}

export function shortestAngleDelta(from: number, to: number): number {
  return normalizeAngle(to - from);
}

export function orbitPosition(focus: OrbitPoint, yaw: number, radius: number, height: number): OrbitPoint {
  return {
    x: focus.x + Math.sin(yaw) * radius,
    y: focus.y + height,
    z: focus.z + Math.cos(yaw) * radius,
  };
}

/**
 * Orbits horizontally around the goose using the active camera mode:
 * "corner-swing", "follow-behind" (Spyro-style), or "fixed".
 */
export class CameraCornerOrbit {
  private readonly defaultYaw: number;
  private readonly radius: number;
  private readonly height: number;
  private currentYaw: number;
  private targetYaw: number;
  private swingDirection = 0;
  private blockedFor = 0;
  private movingFor = 0;
  private smoothedMoveX = 0;
  private smoothedMoveZ = 0;

  constructor(defaultYaw: number, radius: number, height: number) {
    this.defaultYaw = normalizeAngle(defaultYaw);
    this.radius = radius;
    this.height = height;
    this.currentYaw = this.defaultYaw;
    this.targetYaw = this.defaultYaw;
  }

  get yaw(): number { return this.currentYaw; }
  get desiredYaw(): number { return this.targetYaw; }

  setYaw(yaw: number): void {
    this.currentYaw = normalizeAngle(yaw);
    this.targetYaw = this.currentYaw;
    this.swingDirection = 0;
    this.blockedFor = 0;
    this.movingFor = 0;
  }

  /** Places the camera immediately at the current yaw, or the nearest clear yaw if blocked (unless fixed). */
  snap(focus: OrbitPoint, isBlocked?: SightlineBlocked, mode: CameraMode = "corner-swing"): OrbitPose {
    this.blockedFor = 0;
    this.swingDirection = 0;
    this.movingFor = 0;
    if (mode === "fixed") {
      this.currentYaw = this.defaultYaw;
    } else if (isBlocked && isBlocked(orbitPosition(focus, this.currentYaw, this.radius, this.height), focus)) {
      const clearYaw = this.pickClearYaw(focus, isBlocked);
      if (clearYaw !== undefined) this.currentYaw = clearYaw;
    }
    this.targetYaw = this.currentYaw;
    return this.pose(focus);
  }

  update(
    focus: OrbitPoint,
    delta: number,
    isBlocked: SightlineBlocked,
    response = DEFAULT_SWING_RESPONSE,
    maxSpeed = DEFAULT_MAX_SWING_SPEED,
    mode: CameraMode = "corner-swing",
    velocity?: OrbitVelocity,
  ): OrbitPose {
    const dt = Math.max(0, delta);

    if (mode === "fixed") {
      this.blockedFor = 0;
      this.movingFor = 0;
      this.swingDirection = 0;
      this.targetYaw = this.defaultYaw;
      this.advanceYaw(dt, response, maxSpeed);
      return this.pose(focus);
    }

    const targetBlocked = isBlocked(orbitPosition(focus, this.targetYaw, this.radius, this.height), focus);

    if (!targetBlocked) {
      this.blockedFor = 0;
      if (mode === "follow-behind") {
        this.applyFollowBehind(focus, dt, isBlocked, velocity);
        this.advanceYaw(dt, Math.min(response, FOLLOW_DRIFT_RESPONSE), Math.min(maxSpeed, FOLLOW_MAX_DRIFT_SPEED));
        return this.pose(focus);
      }
    } else {
      this.blockedFor += dt;
      this.movingFor = 0;
      const midSwing = Math.abs(shortestAngleDelta(this.currentYaw, this.targetYaw)) > SETTLE_EPSILON;
      if (midSwing || this.blockedFor >= BLOCKED_HOLD_SECONDS) {
        const bestYaw = this.pickClearYaw(focus, isBlocked);
        if (bestYaw !== undefined) {
          const swing = shortestAngleDelta(this.currentYaw, bestYaw);
          this.targetYaw = bestYaw;
          if (Math.abs(swing) > SETTLE_EPSILON) this.swingDirection = Math.sign(swing);
        } else {
          // Completely enclosed: hold steady and let the foreground fader reveal the goose.
          this.targetYaw = this.currentYaw;
          this.swingDirection = 0;
        }
        this.blockedFor = 0;
      }
    }

    this.advanceYaw(dt, response, maxSpeed);
    return this.pose(focus);
  }

  private applyFollowBehind(focus: OrbitPoint, dt: number, isBlocked: SightlineBlocked, velocity?: OrbitVelocity): void {
    const speed = velocity ? Math.hypot(velocity.x, velocity.z) : 0;
    if (!velocity || speed < FOLLOW_MIN_SPEED) {
      this.movingFor = 0;
      return;
    }
    const rawHeading = Math.atan2(velocity.x, velocity.z);
    const cameraForward = normalizeAngle(this.currentYaw + Math.PI);
    // If currently running straight back toward the camera (U-turn), stay calm and reset inertia.
    if (Math.abs(shortestAngleDelta(cameraForward, rawHeading)) > FOLLOW_UTURN_LIMIT_RADIANS) {
      this.movingFor = 0;
      this.targetYaw = this.currentYaw;
      return;
    }

    // Smooth the travel direction so quick zig-zags or flicks do not yank the camera.
    const smooth = this.movingFor === 0 ? 1 : 1 - Math.exp(-3.5 * dt);
    this.smoothedMoveX += (velocity.x / speed - this.smoothedMoveX) * smooth;
    this.smoothedMoveZ += (velocity.z / speed - this.smoothedMoveZ) * smooth;
    this.movingFor += dt;
    if (this.movingFor < FOLLOW_MOVE_HOLD_SECONDS) return;

    const smoothedSpeed = Math.hypot(this.smoothedMoveX, this.smoothedMoveZ);
    if (smoothedSpeed < 0.25) return;

    const moveHeading = Math.atan2(this.smoothedMoveX, this.smoothedMoveZ);
    const turnOffset = Math.abs(shortestAngleDelta(cameraForward, moveHeading));
    if (turnOffset < FOLLOW_DEADZONE_RADIANS || turnOffset > FOLLOW_UTURN_LIMIT_RADIANS) return;

    const behindYaw = Math.atan2(-this.smoothedMoveX, -this.smoothedMoveZ);
    if (!isBlocked(orbitPosition(focus, behindYaw, this.radius, this.height), focus)) {
      this.targetYaw = behindYaw;
    }
  }

  private advanceYaw(dt: number, response: number, maxSpeed: number): void {
    const remaining = shortestAngleDelta(this.currentYaw, this.targetYaw);
    if (Math.abs(remaining) <= SETTLE_EPSILON) {
      this.currentYaw = this.targetYaw;
      this.swingDirection = 0;
    } else if (dt > 0) {
      const damped = remaining * (1 - Math.exp(-response * dt));
      const maxStep = maxSpeed * dt;
      const step = Math.sign(damped) * Math.min(Math.abs(damped), maxStep);
      this.currentYaw = normalizeAngle(this.currentYaw + step);
    }
  }

  private pose(focus: OrbitPoint): OrbitPose {
    return { ...orbitPosition(focus, this.currentYaw, this.radius, this.height), yaw: this.currentYaw };
  }

  private pickClearYaw(focus: OrbitPoint, isBlocked: SightlineBlocked): number | undefined {
    const yaws: number[] = [];
    const clear: boolean[] = [];
    for (let index = 0; index < CANDIDATE_COUNT; index += 1) {
      const yaw = normalizeAngle(this.currentYaw + index * STEP_RADIANS);
      yaws.push(yaw);
      clear.push(!isBlocked(orbitPosition(focus, yaw, this.radius, this.height), focus));
    }

    let bestYaw: number | undefined;
    let bestScore = Infinity;
    for (let index = 0; index < CANDIDATE_COUNT; index += 1) {
      if (!clear[index]) continue;
      const prevClear = clear[(index + CANDIDATE_COUNT - 1) % CANDIDATE_COUNT];
      const nextClear = clear[(index + 1) % CANDIDATE_COUNT];
      const marginPenalty = prevClear && nextClear ? 0 : prevClear || nextClear ? ONE_SIDE_MARGIN_PENALTY : NO_MARGIN_PENALTY;
      const deltaAngle = shortestAngleDelta(this.currentYaw, yaws[index]);
      const directionBonus = this.swingDirection !== 0 && Math.sign(deltaAngle) === this.swingDirection ? -DIRECTION_BONUS : 0;
      const score = Math.abs(deltaAngle) + marginPenalty + directionBonus;
      if (score < bestScore) {
        bestScore = score;
        bestYaw = yaws[index];
      }
    }
    return bestYaw;
  }
}
