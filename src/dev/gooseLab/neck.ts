import * as THREE from "three";

/**
 * Dev-only neck & head flexibility solver for the goose animation lab.
 * Layers anatomical 6-segment neck flexing, walking head-bob/stabilization,
 * and passing-object look curving on top of the walk clip without touching the torso.
 */

export interface GooseNeckStyle {
  /** Reproduces the current Goose.ts + GooseAnimation.ts behavior for direct comparison. */
  legacy?: boolean;
  /** Maximum horizontal gaze angle (radians) the goose will track before letting go. */
  maxLookYaw: number;
  /** Maximum vertical gaze angle (radians), up or down. */
  maxLookPitch: number;
  /** Cutoff cos(angle) for noticing/holding a passing object (-0.5 ≈ 120°, 0.45 ≈ 63°). */
  attentionMinCos: number;
  /** Damping time (seconds) for the head & upper neck (faster = snappier eye lock). */
  headBlendSeconds: number;
  /** Damping time (seconds) for the lower & mid neck (slower = graceful follow-through). */
  neckBlendSeconds: number;
  /** Per-segment yaw share across [neck_1..neck_6, head]. Sum ≈ 1.0 aims the bill at the target. */
  yawWeights: readonly [number, number, number, number, number, number, number];
  /** Per-segment pitch share across [neck_1..neck_6, head]. */
  pitchWeights: readonly [number, number, number, number, number, number, number];
  /**
   * Lateral curve (roll) per segment across [neck_1..neck_6, head] per radian of look yaw.
   * Positive on lower neck leans the neck column out toward the target; negative on upper
   * neck & head counter-rolls so the eyes stay level.
   */
  lateralRollWeights: readonly [number, number, number, number, number, number, number];
  /**
   * S-curve forward crane when looking sideways or down: lower neck dips (-X),
   * upper neck counter-lifts (+X) to keep the head level.
   */
  sideCrane: number;
  /** Extra S-curve arch when looking down at low objects (makes the neck swoop instead of hinging). */
  lowLookSCurve: number;
  /** Subtle inquisitive head tilt (radians per radian of yaw, stronger on close/low targets). */
  headTilt: number;
  /** Walking S-curve head-bob amplitude (radians, twice per stride). */
  walkBobPitch: number;
  /** Phase lag (radians) between each neck segment on the walking head-bob wave. */
  walkBobWaveLag: number;
  /** Counter-pitch on the upper neck & head so the head glides instead of nodding stiffly. */
  walkHeadStabilize: number;
  /** Walking lateral counter-sway (roll) absorbing the body's waddle across the neck. */
  walkSwayRoll: number;
  /** Phase lag (radians) up the neck for the waddle absorption wave. */
  walkSwayLag: number;
  /** Gentle micro-yaw sway while walking (radians). */
  walkMicroYaw: number;
}

export const CURRENT_NECK: GooseNeckStyle = {
  legacy: true,
  maxLookYaw: 0.85,
  maxLookPitch: 0.38,
  attentionMinCos: 0.45,
  headBlendSeconds: 0.18,
  neckBlendSeconds: 0.18,
  yawWeights: [0, 0, 0.15, 0.15, 0.15, 0.15, 0.4],
  pitchWeights: [0, 0, 0.13, 0.13, 0.13, 0.13, 0.48],
  lateralRollWeights: [0, 0, 0, 0, 0, 0, 0],
  sideCrane: 0,
  lowLookSCurve: 0,
  headTilt: 0,
  walkBobPitch: 0,
  walkBobWaveLag: 0,
  walkHeadStabilize: 0,
  walkSwayRoll: 0,
  walkSwayLag: 0,
  walkMicroYaw: 0,
};

export const NATURAL_NECK: GooseNeckStyle = {
  maxLookYaw: 1.95, // ~112°
  maxLookPitch: 0.44,
  attentionMinCos: -0.42, // tracks past abeam (~115°)
  headBlendSeconds: 0.11,
  neckBlendSeconds: 0.22,
  yawWeights: [0.07, 0.12, 0.15, 0.18, 0.18, 0.14, 0.16],
  pitchWeights: [0.06, 0.08, 0.08, 0.08, 0.1, 0.18, 0.42],
  lateralRollWeights: [0.08, 0.08, 0.04, -0.02, -0.06, -0.06, -0.06],
  sideCrane: 0.05,
  lowLookSCurve: 0.12,
  headTilt: 0.03,
  walkBobPitch: 0.05,
  walkBobWaveLag: 0.45,
  walkHeadStabilize: 0.78,
  walkSwayRoll: 0.045,
  walkSwayLag: 0.32,
  walkMicroYaw: 0.016,
};

export const EXPRESSIVE_NECK: GooseNeckStyle = {
  maxLookYaw: 2.15, // ~123°
  maxLookPitch: 0.5,
  attentionMinCos: -0.55, // tracks well over the shoulder (~123°)
  headBlendSeconds: 0.085,
  neckBlendSeconds: 0.19,
  yawWeights: [0.09, 0.14, 0.16, 0.18, 0.16, 0.13, 0.14],
  pitchWeights: [0.08, 0.1, 0.09, 0.08, 0.1, 0.18, 0.37],
  lateralRollWeights: [0.12, 0.12, 0.06, -0.03, -0.09, -0.09, -0.09],
  sideCrane: 0.09,
  lowLookSCurve: 0.18,
  headTilt: 0.07,
  walkBobPitch: 0.075,
  walkBobWaveLag: 0.52,
  walkHeadStabilize: 0.82,
  walkSwayRoll: 0.065,
  walkSwayLag: 0.38,
  walkMicroYaw: 0.022,
};

/** B's exact curviness, with a much smoother, gyro-stabilized head glide while walking. */
export const B1_SMOOTH_GLIDE: GooseNeckStyle = {
  ...EXPRESSIVE_NECK,
  walkBobPitch: 0.022,
  walkBobWaveLag: 0.16,
  walkHeadStabilize: 1.15,
  walkSwayRoll: 0.032,
  walkSwayLag: 0.18,
  walkMicroYaw: 0.01,
};

/** B's exact curviness, with a soft, natural walking flex (about half of B's original bob). */
export const B2_GENTLE_BOB: GooseNeckStyle = {
  ...EXPRESSIVE_NECK,
  walkBobPitch: 0.038,
  walkBobWaveLag: 0.24,
  walkHeadStabilize: 1.05,
  walkSwayRoll: 0.045,
  walkSwayLag: 0.22,
  walkMicroYaw: 0.014,
};

/** B's exact curviness, almost completely steady head while walking and silkier look-on easing. */
export const B3_SILKY_STEADY: GooseNeckStyle = {
  ...EXPRESSIVE_NECK,
  headBlendSeconds: 0.12,
  neckBlendSeconds: 0.22,
  walkBobPitch: 0.014,
  walkBobWaveLag: 0.12,
  walkHeadStabilize: 1.2,
  walkSwayRoll: 0.024,
  walkSwayLag: 0.14,
  walkMicroYaw: 0.008,
};

export const SUPPLE_NECK: GooseNeckStyle = {
  maxLookYaw: 2.1, // ~120°
  maxLookPitch: 0.48,
  attentionMinCos: -0.5, // ~120°
  headBlendSeconds: 0.1,
  neckBlendSeconds: 0.28,
  yawWeights: [0.11, 0.15, 0.17, 0.17, 0.15, 0.12, 0.13],
  pitchWeights: [0.1, 0.11, 0.1, 0.08, 0.1, 0.17, 0.34],
  lateralRollWeights: [0.15, 0.14, 0.07, -0.04, -0.11, -0.11, -0.1],
  sideCrane: 0.13,
  lowLookSCurve: 0.24,
  headTilt: 0.05,
  walkBobPitch: 0.095,
  walkBobWaveLag: 0.62,
  walkHeadStabilize: 0.88,
  walkSwayRoll: 0.082,
  walkSwayLag: 0.45,
  walkMicroYaw: 0.028,
};

const NECK_CHAIN = ["neck_1", "neck_2", "neck_3", "neck_4", "neck_5", "neck_6", "head"] as const;
const NECK_ORIGIN_Y = 0.86;
const NECK_ORIGIN_Z = -0.35;

/**
 * Scripted passing-object loop for the lab (8.4s cycle):
 * Pass 1 (0..4.2s): glides past the goose's LEFT side at low prop height (y = 0.32 m).
 * Pass 2 (4.2..8.4s): glides past the goose's RIGHT side at mid-high height (y = 1.15 m).
 */
export function samplePassingTarget(time: number, out: THREE.Vector3): boolean {
  const halfCycle = 4.2;
  const wrapped = ((time % (halfCycle * 2)) + halfCycle * 2) % (halfCycle * 2);
  const rightSide = wrapped >= halfCycle;
  const localT = wrapped % halfCycle;
  const passDuration = 3.5;
  if (localT > passDuration) {
    // Brief pause between passes so you can see the neck relax back to forward.
    out.set(rightSide ? 1.1 : -1.1, rightSide ? 1.15 : 0.32, 2.2);
    return false;
  }
  const u = localT / passDuration;
  const x = (rightSide ? 1 : -1) * 1.05;
  const y = rightSide ? 1.15 : 0.32;
  const z = THREE.MathUtils.lerp(-2.1, 1.05, u);
  out.set(x, y, z);
  return true;
}

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const damp = (value: number, target: number, seconds: number, dt: number): number =>
  target + (value - target) * Math.exp(-dt / Math.max(0.001, seconds));

/** Layers realistic neck & head motion onto an already-posed goose armature. */
export class GooseNeckLayer {
  private readonly bones = new Map<string, THREE.Bone>();
  private readonly restRot = new Map<string, THREE.Quaternion>();
  private readonly restRotInv = new Map<string, THREE.Quaternion>();
  private readonly scratchEuler = new THREE.Euler();
  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchBasis = new THREE.Quaternion();
  private readonly scratchTarget = new THREE.Vector3();

  private headYaw = 0;
  private headPitch = 0;
  private neckYaw = 0;
  private neckPitch = 0;
  private lastTime = -1;

  constructor(armature: THREE.Object3D) {
    const restWorld = new Map<string, THREE.Quaternion>();
    armature.updateMatrixWorld(true);
    armature.traverse((object) => {
      if (!(object instanceof THREE.Bone)) return;
      this.bones.set(object.name, object);
      const q = new THREE.Quaternion();
      // Rest orientation in armature space (before any clip plays).
      let cur: THREE.Object3D | null = object;
      const chain: THREE.Object3D[] = [];
      while (cur && cur !== armature) {
        chain.push(cur);
        cur = cur.parent;
      }
      q.identity();
      for (let i = chain.length - 1; i >= 0; i -= 1) q.multiply(chain[i].quaternion);
      restWorld.set(object.name, q);
      this.restRot.set(object.name, q);
      this.restRotInv.set(object.name, q.clone().invert());
    });
  }

  /**
   * Applies the neck style on top of the current walk pose at `time` and `phase`.
   * Re-simulates smoothly when scrubbing or restarting so frame-stepping is exact.
   */
  apply(style: GooseNeckStyle, time: number, phase: number): void {
    if (this.lastTime < 0 || time < this.lastTime || time - this.lastTime > 0.25) {
      // Deterministic warmup so jumping to any time / stepping back matches continuous play.
      this.headYaw = 0;
      this.headPitch = 0;
      this.neckYaw = 0;
      this.neckPitch = 0;
      const warmupStart = Math.max(0, time - 1.2);
      const steps = 36;
      const stepDt = (time - warmupStart) / steps;
      if (stepDt > 0) {
        for (let i = 1; i <= steps; i += 1) {
          this.stepState(style, warmupStart + stepDt * i, stepDt);
        }
      }
    } else {
      const dt = time - this.lastTime;
      if (dt > 0) this.stepState(style, time, dt);
    }
    this.lastTime = time;

    if (style.legacy) {
      this.applyLegacy();
      return;
    }

    const wave = Math.PI * 2 * phase;
    const absYaw = Math.abs(this.neckYaw);
    const sideAmount = clamp(absYaw / 1.4, 0, 1);
    // Smooth bounded lateral factor (-1..1) so looking over the shoulder never flops the neck sideways.
    const lateralFactor = Math.sign(this.neckYaw) * Math.sin(Math.min(absYaw, Math.PI * 0.5));
    const lowAmount = clamp(-this.neckPitch / 0.45, 0, 1);

    // S-curve shape across the 6 neck segments + head:
    // Lower neck dips forward-down (-X), upper neck counter-lifts (+X) to keep the head level.
    const sCurveProfile = [-0.65, -0.45, -0.1, 0.25, 0.4, 0.35, 0.2] as const;

    for (let i = 0; i < NECK_CHAIN.length; i += 1) {
      const name = NECK_CHAIN[i];
      const isUpper = i >= 4;
      const blendT = i / (NECK_CHAIN.length - 1);
      // Lower neck follows the slower neckYaw/neckPitch; head leads with headYaw/headPitch.
      const yaw = THREE.MathUtils.lerp(this.neckYaw, this.headYaw, blendT * blendT);
      const pitch = THREE.MathUtils.lerp(this.neckPitch, this.headPitch, blendT * blendT);

      // 1. Passing-object curve: full-chain yaw, pitch, graceful lateral arc, and S-curve crane.
      let segPitch = pitch * style.pitchWeights[i]
        + sCurveProfile[i] * (style.sideCrane * sideAmount + style.lowLookSCurve * lowAmount);
      let segYaw = yaw * style.yawWeights[i];
      let segRoll = lateralFactor * style.lateralRollWeights[i];

      // Subtle curious head tilt on the head bone when inspecting a passing object.
      if (name === "head") {
        segRoll += -lateralFactor * style.headTilt * (0.6 + 0.4 * lowAmount);
      }

      // 2. Walking flexibility: traveling S-wave head-bob & lateral waddle absorption.
      if (i < 6) {
        const bobWave = Math.sin(2 * wave - i * style.walkBobWaveLag);
        // Lower 3 segments flex forward/back; upper 3 counter-flex to stabilize the head.
        const bobSign = i < 3 ? 1 : -style.walkHeadStabilize;
        const bobEnvelope = i < 3 ? (1 - i * 0.15) : (0.55 + (i - 3) * 0.18);
        segPitch += style.walkBobPitch * bobSign * bobEnvelope * bobWave;

        // Lateral waddle absorption: counter-roll against bodyRoll * cos(wave) with upward lag.
        const swayWave = Math.cos(wave - i * style.walkSwayLag);
        const swaySign = isUpper ? 0.55 : -1;
        segRoll += style.walkSwayRoll * swaySign * swayWave;

        segYaw += style.walkMicroYaw * Math.sin(wave - i * 0.35) * (1 - sideAmount * 0.6);
      } else {
        // Head subtly counter-pitches to keep the bill gliding smoothly.
        segPitch += -style.walkBobPitch * style.walkHeadStabilize * 0.65 * Math.sin(2 * wave - 6 * style.walkBobWaveLag);
        segRoll += style.walkSwayRoll * 0.45 * Math.cos(wave - 6 * style.walkSwayLag);
      }

      this.rotateArmatureSpace(name, segPitch, segYaw, segRoll);
    }
  }

  private stepState(style: GooseNeckStyle, time: number, dt: number): void {
    const visible = samplePassingTarget(time, this.scratchTarget);
    let targetYaw = 0;
    let targetPitch = 0;
    if (visible) {
      const dx = this.scratchTarget.x;
      const dy = this.scratchTarget.y - NECK_ORIGIN_Y;
      const dz = this.scratchTarget.z - NECK_ORIGIN_Z;
      const horiz = Math.hypot(dx, dz);
      const rawYaw = Math.atan2(-dx, -dz);
      if (Math.cos(rawYaw) >= style.attentionMinCos) {
        targetYaw = clamp(rawYaw, -style.maxLookYaw, style.maxLookYaw);
        targetPitch = clamp(Math.atan2(dy, Math.max(0.25, horiz)), -style.maxLookPitch, style.maxLookPitch);
      }
    }
    this.headYaw = damp(this.headYaw, targetYaw, style.headBlendSeconds, dt);
    this.headPitch = damp(this.headPitch, targetPitch, style.headBlendSeconds, dt);
    this.neckYaw = damp(this.neckYaw, targetYaw, style.neckBlendSeconds, dt);
    this.neckPitch = damp(this.neckPitch, targetPitch, style.neckBlendSeconds, dt);
  }

  /** Exact match to Goose.ts applySecondaryMotion() (raw local Euler on neck_3..6 + head). */
  private applyLegacy(): void {
    for (let index = 3; index <= 6; index += 1) {
      this.rotateLocal(`neck_${index}`, this.headPitch * 0.13, this.headYaw * 0.15, 0);
    }
    this.rotateLocal("head", this.headPitch * 0.48, this.headYaw * 0.4, 0);
  }

  private rotateLocal(name: string, x: number, y: number, z: number): void {
    const bone = this.bones.get(name);
    if (!bone) return;
    this.scratchEuler.set(x, y, z, "XYZ");
    this.scratchQuat.setFromEuler(this.scratchEuler);
    bone.quaternion.multiply(this.scratchQuat);
  }

  private rotateArmatureSpace(name: string, pitchX: number, yawY: number, rollZ: number): void {
    const bone = this.bones.get(name);
    const rest = this.restRot.get(name);
    const restInv = this.restRotInv.get(name);
    if (!bone || !rest || !restInv) return;
    this.scratchEuler.set(pitchX, yawY, rollZ, "YXZ");
    this.scratchQuat.setFromEuler(this.scratchEuler);
    this.scratchBasis.copy(restInv).multiply(this.scratchQuat).multiply(rest);
    bone.quaternion.multiply(this.scratchBasis);
  }
}
