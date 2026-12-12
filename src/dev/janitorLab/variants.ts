import { createJanitorModel } from "../../game/JanitorModel.ts";
import { JANITOR_CHASE, JANITOR_WALK, type WalkStyle } from "../../game/janitorGaits.ts";
import { cycleClip, pulse, walkClip, wave, type BoneName, type Pose, type Variant, type Vec3 } from "./keys.ts";

/**
 * Edit freely: the lab page hot-reloads on save. Walks are sets of knobs on
 * `walkClip` from ./keys.ts, e.g. `walkClip("try", { ...JANITOR_WALK, bob: 0.08 })`
 * (see WalkStyle in src/game/janitorGaits.ts). Cards named "In game"
 * show the clips exported in the GLB, built from JanitorModel.ts.
 */

const inGame = (name: string) => {
  const clip = createJanitorModel().animations.find((candidate) => candidate.name === name);
  if (!clip) throw new Error(`No in-game clip named ${name}`);
  return clip;
};

// --- Walk variants (all matched to gameplay walkSpeed = 1.76 m/s) ---

const WALK_PATROL: WalkStyle = {
  ...JANITOR_WALK,
  duration: 0.92,
  speed: JANITOR_WALK.speed,
  stance: 0.62,
  stepHeight: 0.11,
  liftShape: 0.95,
  crouch: 0.11,
  bob: 0.038,
  bounce: 0.35,
  sway: 0.036,
  roll: 0.055,
  twist: 0.14,
  lean: 0.08,
  headSteady: 0.65,
  nod: 0.05,
  armSwing: 0.42,
  armOut: 0.15,
  elbowBend: 0.36,
  elbowPump: 0.24,
  armLag: 0.06,
  heelStrike: 0.34,
};

const WALK_GRUMPY_TRUDGE: WalkStyle = {
  ...JANITOR_WALK,
  duration: 0.86,
  speed: JANITOR_WALK.speed,
  stance: 0.6,
  stepHeight: 0.075,
  liftShape: 1.35,
  crouch: 0.14,
  bob: 0.032,
  bounce: 0.45,
  sway: 0.058,
  roll: 0.088,
  twist: 0.1,
  lean: 0.2,
  leanPump: 0.03,
  headSteady: 0.55,
  nod: 0.09,
  armSwing: 0.36,
  armOut: 0.2,
  elbowBend: 0.42,
  elbowPump: 0.2,
  armLag: 0.08,
  heelStrike: 0.16,
};

const WALK_BRISK_STRIDE: WalkStyle = {
  ...JANITOR_WALK,
  duration: 0.74,
  speed: JANITOR_WALK.speed,
  stance: 0.56,
  stepHeight: 0.13,
  liftShape: 0.8,
  crouch: 0.11,
  bob: 0.048,
  bounce: 0.65,
  sway: 0.032,
  roll: 0.05,
  twist: 0.19,
  lean: 0.12,
  headSteady: 0.78,
  nod: 0.06,
  armSwing: 0.62,
  armOut: 0.19,
  elbowBend: 0.55,
  elbowPump: 0.42,
  armLag: 0.04,
  heelStrike: 0.3,
};

// --- Chase variants (all matched to gameplay jogSpeed = 3.0 m/s) ---

const CHASE_LEAN_DASH: WalkStyle = {
  ...JANITOR_CHASE,
  duration: 0.52,
  speed: JANITOR_CHASE.speed,
  stance: 0.48,
  stepHeight: 0.24,
  liftShape: 0.65,
  crouch: 0.18,
  bob: 0.052,
  bounce: 0.75,
  sway: 0.042,
  roll: 0.065,
  twist: 0.16,
  lean: 0.34,
  leanPump: 0.07,
  headSteady: 0.9,
  nod: 0.05,
  armSwing: 0.78,
  armOut: 0.3,
  elbowBend: 1.15,
  elbowPump: 0.45,
  armLag: 0.02,
  heelStrike: 0.1,
};

const CHASE_WINDMILL_STAMPEDE: WalkStyle = {
  ...JANITOR_CHASE,
  duration: 0.56,
  speed: JANITOR_CHASE.speed,
  stance: 0.5,
  stepHeight: 0.26,
  liftShape: 0.5,
  crouch: 0.15,
  bob: 0.065,
  bounce: 0.88,
  sway: 0.072,
  roll: 0.12,
  twist: 0.22,
  lean: 0.26,
  leanPump: 0.06,
  headSteady: 0.65,
  nod: 0.1,
  armSwing: 0.85,
  armOut: 0.38,
  elbowBend: 0.75,
  elbowPump: 0.5,
  armLag: 0.06,
  heelStrike: 0.06,
};

export const VARIANTS: Variant[] = [
  {
    name: "Rest pose", group: "model", clip: cycleClip("rest", 1, () => ({})),
    notes: "Bind pose for checking the mesh itself.",
  },
  {
    name: "Arms swinging", group: "model",
    clip: cycleClip("arm-test", 2, (p) => ({ rot: {
      left_shoulder: [0.9 * Math.sin(p * Math.PI * 2), 0, -0.1], right_shoulder: [-0.9 * Math.sin(p * Math.PI * 2), 0, 0.5 * Math.max(0, Math.sin(p * Math.PI * 2))],
    } })),
    notes: "Stress test for sleeves and armholes: full forward/back swing and a sideways raise.",
  },
  {
    name: "In game: walk", group: "walk", travelSpeed: JANITOR_WALK.speed, clip: inGame("walk"),
    notes: "Current shipped walk: bouncy shuffle at 1.76 m/s.",
  },
  {
    name: "A — Unhurried patrol", group: "walk", travelSpeed: WALK_PATROL.speed, clip: walkClip("walk-patrol", WALK_PATROL),
    notes: "Heavier boots-on-paving stride, longer step, crisp heel strike, softer bob, relaxed dangling arms with natural lag.",
  },
  {
    name: "B — Grumpy trudge", group: "walk", travelSpeed: WALK_GRUMPY_TRUDGE.speed, clip: walkClip("walk-trudge", WALK_GRUMPY_TRUDGE),
    notes: "Weary hunched-forward shuffle, heavier side-to-side waddle, low scuffing boots, and weighty swinging arms.",
  },
  {
    name: "C — Brisk square-keeper", group: "walk", travelSpeed: WALK_BRISK_STRIDE.speed, clip: walkClip("walk-brisk", WALK_BRISK_STRIDE),
    notes: "Purposeful march with lively shoulder counter-twist, big readable arm pump, and steady upright head.",
  },
  {
    name: "In game: chase", group: "chase", travelSpeed: JANITOR_CHASE.speed, clip: inGame("chase"),
    notes: "Current shipped chase: furious stomp at 3.0 m/s.",
  },
  {
    name: "A — Lean-in dash", group: "chase", travelSpeed: CHASE_LEAN_DASH.speed, clip: walkClip("chase-dash", CHASE_LEAN_DASH),
    notes: "Hard forward lean, high knees, tight pumping elbows, and head locked onto the goose.",
  },
  {
    name: "B — Windmill stampede", group: "chase", travelSpeed: CHASE_WINDMILL_STAMPEDE.speed, clip: walkClip("chase-stampede", CHASE_WINDMILL_STAMPEDE),
    notes: "Big cartoon stomp with bouncy hips, wide side-to-side sway, and flailing arms.",
  },
  ...(["shoo", "inspect", "scratch", "look", "idle"] as const).map((name): Variant => ({
    name: `In game: ${name}`, group: "react", clip: inGame(name),
    notes: "Current shipped one-shot/idle clip.",
  })),
  {
    name: "A — Shoo (two-handed sweep)", group: "react",
    clip: cycleClip("shoo-sweep", 0.9, (p) => {
      const lunge = pulse(p, 0);
      const sweep = wave(p, -0.08);
      return {
        move: { hips: [0, -0.1 * lunge, -0.06 * lunge] },
        rot: {
          hips: [0, 0.14 * sweep, 0],
          spine: [-0.26 * lunge, -0.18 * sweep, 0],
          chest: [-0.14 * lunge, -0.12 * sweep, 0],
          neck: [0.16 * lunge, 0.08 * sweep, 0],
          head: [0.1 * lunge, 0.22 * wave(p * 2), 0],
          left_shoulder: [1.15 * lunge + 0.22 * sweep, 0, -0.52 - 0.35 * lunge],
          left_elbow: [0.65 - 0.25 * lunge, 0, 0],
          right_shoulder: [1.2 * lunge - 0.22 * sweep, 0, 0.52 + 0.35 * lunge],
          right_elbow: [0.65 - 0.25 * lunge, 0, 0],
          left_hip: [0.22 * lunge, 0, 0],
          left_knee: [-0.42 * lunge, 0, 0],
          left_ankle: [0.2 * lunge, 0, 0],
          right_hip: [-0.08 * lunge, 0, 0],
          right_knee: [-0.18 * lunge, 0, 0],
          right_ankle: [0.26 * lunge, 0, 0],
        },
      };
    }),
    notes: "Wide double-arm shoo with forward lunge and stern head shake — reads clearly from the overhead camera.",
  },
  {
    name: "B — Idle (weight shift & scan)", group: "react",
    clip: cycleClip("idle-scan", 4.2, (p) => {
      const shift = wave(p);
      const breath = wave(p * 2);
      const look = Math.sin(p * Math.PI * 2) * 0.36;
      return {
        move: { hips: [0.04 * shift, -0.02 + 0.012 * breath, 0] },
        rot: {
          hips: [0, 0.06 * shift, -0.04 * shift],
          spine: [-0.04 - 0.02 * breath, 0.05 * shift, 0.03 * shift],
          chest: [0.02 * breath, 0.08 * look, 0],
          neck: [0.02, 0.28 * look, 0.02 * shift],
          head: [-0.02 + 0.03 * breath, 0.45 * look, -0.03 * look],
          left_shoulder: [0.06 - 0.05 * shift, 0, -0.14 - 0.03 * breath],
          left_elbow: [0.32 + 0.06 * breath, 0, 0],
          right_shoulder: [0.06 + 0.05 * shift, 0, 0.14 + 0.03 * breath],
          right_elbow: [0.32 + 0.06 * breath, 0, 0],
          left_hip: [0.04, 0, 0.04 * shift],
          left_knee: [-0.12 - 0.05 * Math.max(0, -shift), 0, 0],
          left_ankle: [0.08 + 0.05 * Math.max(0, -shift), 0, 0],
          right_hip: [0.04, 0, 0.04 * shift],
          right_knee: [-0.12 - 0.05 * Math.max(0, shift), 0, 0],
          right_ankle: [0.08 + 0.05 * Math.max(0, shift), 0, 0],
        },
      };
    }),
    notes: "Gentle hip weight shift, breathing chest, and periodic left-right scan over the square while guarding.",
  },
  {
    name: "C — Confused scratch (side of cap)", group: "react",
    clip: cycleClip("scratch-temple", 2.8, (p) => {
      // Smooth trapezoidal envelope: lift (0..0.22), scratch (0.22..0.76), lower (0.76..1.0).
      const smooth = (t: number) => t * t * (3 - 2 * t);
      const lift = p < 0.22 ? smooth(p / 0.22) : p < 0.76 ? 1 : smooth((1 - p) / 0.24);
      const scratchPhase = p > 0.22 && p < 0.76 ? (p - 0.22) / 0.54 : 0;
      const scratchEnv = p > 0.22 && p < 0.76 ? Math.sin(Math.PI * scratchPhase) : 0;
      const rub = Math.sin(scratchPhase * Math.PI * 6) * scratchEnv; // 3 natural back-and-forth strokes
      const glance = Math.sin(scratchPhase * Math.PI * 2) * scratchEnv;
      return {
        move: { hips: [0.035 * lift, -0.035 * lift, 0] },
        rot: {
          hips: [0, -0.06 * lift, 0.035 * lift],
          spine: [-0.05 * lift, 0.04 * lift, -0.025 * lift],
          chest: [-0.04 * lift, 0.05 * lift + 0.04 * glance, 0],
          neck: [0.04 * lift, -0.06 * lift + 0.14 * glance, 0.09 * lift + 0.03 * rub],
          head: [0.06 * lift - 0.03 * rub, -0.08 * lift + 0.2 * glance, 0.11 * lift + 0.04 * rub],
          // Left arm relaxes slightly akimbo to counterbalance.
          left_shoulder: [0.08 * lift, 0, -0.14 - 0.14 * lift],
          left_elbow: [0.28 + 0.34 * lift, 0, 0],
          // Right hand lifts smoothly to the measured right-temple / cap-brim target and scratches.
          right_shoulder: [1.3 * lift + 0.05 * rub, 1.2 * lift, 0.12 + 1.18 * lift + 0.04 * rub],
          right_elbow: [0.28 + 1.4 * lift + 0.14 * rub, 0, 0],
          right_wrist: [0.24 * rub, 0, -0.18 * lift + 0.12 * rub],
          left_hip: [0.07 * lift, 0, -0.035 * lift],
          left_knee: [-0.16 * lift, 0, 0],
          left_ankle: [0.09 * lift, 0, 0],
          right_hip: [0.05 * lift, 0, -0.035 * lift],
          right_knee: [-0.12 * lift, 0, 0],
          right_ankle: [0.07 * lift, 0, 0],
        },
      };
    }, 64),
    notes: "Measured hand-to-temple contact: smooth lift to under the cap brim, 3 natural scratch strokes while glancing left & right, then lowers cleanly.",
  },
  {
    name: "D — Confused scratch (back of head)", group: "react",
    clip: cycleClip("scratch-back-head", 3.0, (p) => {
      const smooth = (t: number) => t * t * (3 - 2 * t);
      const lift = p < 0.24 ? smooth(p / 0.24) : p < 0.78 ? 1 : smooth((1 - p) / 0.22);
      const scratchPhase = p > 0.24 && p < 0.78 ? (p - 0.24) / 0.54 : 0;
      const scratchEnv = p > 0.24 && p < 0.78 ? Math.sin(Math.PI * scratchPhase) : 0;
      const rub = Math.sin(scratchPhase * Math.PI * 6) * scratchEnv;
      const lookAround = Math.sin(scratchPhase * Math.PI * 2) * scratchEnv;
      return {
        move: { hips: [-0.03 * lift, -0.045 * lift, 0.02 * lift] },
        rot: {
          hips: [0, 0.05 * lift, -0.03 * lift],
          spine: [-0.08 * lift, -0.03 * lift, 0.02 * lift],
          chest: [-0.06 * lift, 0.05 * lift, 0],
          neck: [-0.04 * lift, 0.16 * lookAround, 0.07 * lift],
          head: [-0.08 * lift - 0.03 * rub, 0.24 * lookAround, 0.09 * lift + 0.03 * rub],
          left_shoulder: [-0.06 * lift, 0, -0.14 - 0.1 * lift],
          left_elbow: [0.24 + 0.22 * lift, 0, 0],
          // Right hand reaches to the measured back-of-cap target and scratches while looking down/around.
          right_shoulder: [1.5 * lift + 0.06 * rub, 1.2 * lift, 0.12 + 1.28 * lift + 0.05 * rub],
          right_elbow: [0.26 + 1.42 * lift + 0.16 * rub, 0, 0],
          right_wrist: [0.26 * rub, 0, -0.2 * lift + 0.1 * rub],
          left_hip: [0.09 * lift, 0, 0.03 * lift],
          left_knee: [-0.2 * lift, 0, 0],
          left_ankle: [0.11 * lift, 0, 0],
          right_hip: [0.06 * lift, 0, 0.03 * lift],
          right_knee: [-0.14 * lift, 0, 0],
          right_ankle: [0.08 * lift, 0, 0],
        },
      };
    }, 64),
    notes: "Classic confused back-of-head scratch: slight hunch & chin dip, reaches under the back of his cap for 3 rhythmic strokes while scanning the ground.",
  },
  ...createSlipVariants(),
];

// --- Banana slip / falling on his butt variants (2.6s) ---

type PoseBeat = { t: number; move?: Vec3; rot?: Partial<Record<BoneName, Vec3>> };

function sampleBeats(p: number, beats: readonly PoseBeat[]): Pose {
  const slipBones: readonly BoneName[] = [
    "hips", "spine", "chest", "neck", "head",
    "left_shoulder", "left_elbow", "left_wrist",
    "right_shoulder", "right_elbow", "right_wrist",
    "left_hip", "left_knee", "left_ankle",
    "right_hip", "right_knee", "right_ankle",
  ];
  let a = beats[0];
  let b = beats[beats.length - 1];
  for (let i = 0; i < beats.length - 1; i += 1) {
    if (p >= beats[i].t && p <= beats[i + 1].t) {
      a = beats[i];
      b = beats[i + 1];
      break;
    }
  }
  const span = Math.max(1e-5, b.t - a.t);
  const u = Math.min(1, Math.max(0, (p - a.t) / span));
  const s = u * u * (3 - 2 * u);
  const lerp3 = (v0: Vec3 = [0, 0, 0], v1: Vec3 = [0, 0, 0]): Vec3 => [
    v0[0] + (v1[0] - v0[0]) * s,
    v0[1] + (v1[1] - v0[1]) * s,
    v0[2] + (v1[2] - v0[2]) * s,
  ];
  const rot: Partial<Record<BoneName, Vec3>> = {};
  for (const bone of slipBones) {
    const v = lerp3(a.rot?.[bone], b.rot?.[bone]);
    // Guarantee anatomical joint limits on every sampled frame.
    if (bone.endsWith("_knee")) v[0] = Math.min(0, v[0]);
    if (bone.endsWith("_elbow")) v[0] = Math.max(0, v[0]);
    rot[bone] = v;
  }
  return { move: { hips: lerp3(a.move, b.move) }, rot };
}

function createSlipVariants(): Variant[] {
  const classicBeats: PoseBeat[] = [
    { t: 0.0, move: [0, 0, 0], rot: { left_shoulder: [0.05, 0, -0.14], right_shoulder: [0.05, 0, 0.14], left_elbow: [0.22, 0, 0], right_elbow: [0.22, 0, 0] } },
    // Right boot shoots out forward, torso snaps back, arms fly high.
    { t: 0.09, move: [0, 0.08, -0.05], rot: {
      hips: [0.42, -0.08, 0.08], spine: [0.22, 0, 0], chest: [0.18, 0, 0], neck: [-0.25, 0, 0], head: [-0.2, 0, 0],
      left_shoulder: [2.25, 0, -0.7], left_elbow: [0.35, 0, 0],
      right_shoulder: [2.45, 0, 0.85], right_elbow: [0.28, 0, 0],
      left_hip: [0.45, 0, -0.12], left_knee: [-0.45, 0, 0], left_ankle: [0.2, 0, 0],
      right_hip: [1.65, 0, 0.18], right_knee: [-0.08, 0, 0], right_ankle: [0.45, 0, 0],
    } },
    // Airborne horizontal banana-slip hang: both feet high in the air.
    { t: 0.18, move: [0, -0.1, 0.1], rot: {
      hips: [0.85, 0.05, -0.06], spine: [0.2, 0, 0], chest: [0.15, 0, 0], neck: [-0.35, 0, 0], head: [-0.3, 0, 0],
      left_shoulder: [2.0, 0, -1.1], left_elbow: [0.55, 0, 0],
      right_shoulder: [1.75, 0, 1.15], right_elbow: [0.55, 0, 0],
      left_hip: [1.15, 0.1, -0.18], left_knee: [-0.25, 0, 0], left_ankle: [0.4, 0, 0],
      right_hip: [1.35, -0.12, 0.2], right_knee: [-0.15, 0, 0], right_ankle: [0.5, 0, 0],
    } },
    // Heavy THUD onto his butt on the paving, hands bracing behind.
    { t: 0.27, move: [0, -0.68, 0.2], rot: {
      hips: [0.24, 0, 0], spine: [0.1, 0, 0], chest: [0.06, 0, 0], neck: [-0.22, 0, 0], head: [-0.28, 0, 0],
      left_shoulder: [-0.42, 0, -0.45], left_elbow: [0.25, 0, 0],
      right_shoulder: [-0.42, 0, 0.45], right_elbow: [0.25, 0, 0],
      left_hip: [1.42, 0.16, -0.16], left_knee: [-0.14, 0, 0], left_ankle: [0.35, 0, 0],
      right_hip: [1.38, -0.16, 0.16], right_knee: [-0.16, 0, 0], right_ankle: [0.35, 0, 0],
    } },
    // Little cartoon butt-bounce recoil!
    { t: 0.33, move: [0, -0.58, 0.22], rot: {
      hips: [0.3, 0, 0], spine: [0.14, 0, 0], chest: [0.08, 0, 0], neck: [-0.12, 0, 0], head: [0.08, 0, 0],
      left_shoulder: [-0.25, 0, -0.58], left_elbow: [0.35, 0, 0],
      right_shoulder: [-0.25, 0, 0.58], right_elbow: [0.35, 0, 0],
      left_hip: [1.54, 0.18, -0.18], left_knee: [-0.1, 0, 0], left_ankle: [0.45, 0, 0],
      right_hip: [1.5, -0.18, 0.18], right_knee: [-0.12, 0, 0], right_ankle: [0.45, 0, 0],
    } },
    // Settled sitting on his butt, dazed head shake left + right hand rubs temple.
    { t: 0.44, move: [0, -0.68, 0.22], rot: {
      hips: [0.18, 0, 0], spine: [-0.1, 0, 0], chest: [-0.08, 0, 0], neck: [0.05, 0.24, 0.06], head: [-0.08, 0.4, 0.08],
      left_shoulder: [-0.36, 0, -0.34], left_elbow: [0.22, 0, 0],
      right_shoulder: [1.45, 0.85, 0.95], right_elbow: [1.45, 0, 0],
      left_hip: [1.46, 0.16, -0.15], left_knee: [-0.16, 0, 0], left_ankle: [0.3, 0, 0],
      right_hip: [1.42, -0.16, 0.15], right_knee: [-0.18, 0, 0], right_ankle: [0.3, 0, 0],
    } },
    // Dazed head shake right.
    { t: 0.58, move: [0, -0.68, 0.22], rot: {
      hips: [0.18, 0, 0], spine: [-0.12, 0, 0], chest: [-0.08, 0, 0], neck: [0.04, -0.24, -0.05], head: [-0.1, -0.38, -0.06],
      left_shoulder: [-0.36, 0, -0.34], left_elbow: [0.22, 0, 0],
      right_shoulder: [1.4, 0.8, 0.9], right_elbow: [1.35, 0, 0],
      left_hip: [1.46, 0.16, -0.15], left_knee: [-0.16, 0, 0], left_ankle: [0.3, 0, 0],
      right_hip: [1.42, -0.16, 0.15], right_knee: [-0.18, 0, 0], right_ankle: [0.3, 0, 0],
    } },
    // Tuck boots under into a crouch and push off to stand.
    { t: 0.74, move: [0, -0.24, 0.08], rot: {
      hips: [-0.08, 0, 0], spine: [-0.36, 0, 0], chest: [-0.22, 0, 0], neck: [0.26, 0, 0], head: [0.2, 0, 0],
      left_shoulder: [0.55, 0, -0.32], left_elbow: [0.42, 0, 0],
      right_shoulder: [0.55, 0, 0.32], right_elbow: [0.42, 0, 0],
      left_hip: [1.1, 0, -0.08], left_knee: [-1.45, 0, 0], left_ankle: [0.35, 0, 0],
      right_hip: [0.95, 0, 0.08], right_knee: [-1.28, 0, 0], right_ankle: [0.33, 0, 0],
    } },
    // Rising smoothly, knees straightening.
    { t: 0.87, move: [0, -0.08, 0.02], rot: {
      hips: [-0.03, 0, 0], spine: [-0.18, 0, 0], chest: [-0.1, 0, 0], neck: [0.12, 0, 0], head: [0.1, 0, 0],
      left_shoulder: [0.22, 0, -0.22], left_elbow: [0.36, 0, 0],
      right_shoulder: [0.22, 0, 0.22], right_elbow: [0.36, 0, 0],
      left_hip: [0.45, 0, 0], left_knee: [-0.74, 0, 0], left_ankle: [0.29, 0, 0],
      right_hip: [0.36, 0, 0], right_knee: [-0.62, 0, 0], right_ankle: [0.26, 0, 0],
    } },
    { t: 1.0, move: [0, 0, 0], rot: { left_shoulder: [0.05, 0, -0.14], right_shoulder: [0.05, 0, 0.14], left_elbow: [0.22, 0, 0], right_elbow: [0.22, 0, 0] } },
  ];

  const teeterBeats: PoseBeat[] = [
    { t: 0.0, move: [0, 0, 0], rot: { left_shoulder: [0.05, 0, -0.14], right_shoulder: [0.05, 0, 0.14], left_elbow: [0.22, 0, 0], right_elbow: [0.22, 0, 0] } },
    // Teeter 1: left boot slips forward, arms windmill wildly trying to save balance.
    { t: 0.09, move: [-0.04, -0.03, -0.04], rot: {
      hips: [0.22, 0.15, -0.14], spine: [0.14, -0.1, 0.08], chest: [0.12, -0.15, 0.1], neck: [-0.15, 0, 0], head: [-0.15, 0.1, 0],
      left_shoulder: [1.65, 0, -0.85], left_elbow: [0.3, 0, 0],
      right_shoulder: [-0.55, 0, 0.9], right_elbow: [0.45, 0, 0],
      left_hip: [1.1, 0, -0.12], left_knee: [-0.18, 0, 0], left_ankle: [0.35, 0, 0],
      right_hip: [0.12, 0, 0.1], right_knee: [-0.32, 0, 0], right_ankle: [0.2, 0, 0],
    } },
    // Teeter 2: pitches the opposite way, arms reverse windmill!
    { t: 0.2, move: [0.06, -0.05, 0.02], rot: {
      hips: [0.34, -0.18, 0.16], spine: [0.22, 0.12, -0.1], chest: [0.16, 0.16, -0.1], neck: [-0.22, 0, 0], head: [-0.2, -0.14, 0],
      left_shoulder: [-0.5, 0, -0.95], left_elbow: [0.45, 0, 0],
      right_shoulder: [1.95, 0, 0.95], right_elbow: [0.28, 0, 0],
      left_hip: [0.3, 0, -0.14], left_knee: [-0.45, 0, 0], left_ankle: [0.18, 0, 0],
      right_hip: [1.3, 0, 0.16], right_knee: [-0.14, 0, 0], right_ankle: [0.4, 0, 0],
    } },
    // Gives up to gravity: feet fly forward, drops straight down!
    { t: 0.3, move: [0, -0.22, 0.12], rot: {
      hips: [0.68, 0, 0], spine: [0.18, 0, 0], chest: [0.14, 0, 0], neck: [-0.3, 0, 0], head: [-0.25, 0, 0],
      left_shoulder: [1.85, 0, -0.9], left_elbow: [0.45, 0, 0],
      right_shoulder: [1.85, 0, 0.9], right_elbow: [0.45, 0, 0],
      left_hip: [1.22, 0.12, -0.15], left_knee: [-0.2, 0, 0], left_ankle: [0.38, 0, 0],
      right_hip: [1.22, -0.12, 0.15], right_knee: [-0.2, 0, 0], right_ankle: [0.38, 0, 0],
    } },
    // Plop flat onto his butt!
    { t: 0.39, move: [0, -0.68, 0.2], rot: {
      hips: [0.16, 0, 0], spine: [-0.08, 0, 0], chest: [-0.08, 0, 0], neck: [-0.18, 0, 0], head: [-0.22, 0, 0],
      left_shoulder: [0.15, 0, -0.45], left_elbow: [0.6, 0, 0],
      right_shoulder: [0.15, 0, 0.45], right_elbow: [0.6, 0, 0],
      left_hip: [1.46, 0.14, -0.14], left_knee: [-0.16, 0, 0], left_ankle: [0.32, 0, 0],
      right_hip: [1.46, -0.14, 0.14], right_knee: [-0.16, 0, 0], right_ankle: [0.32, 0, 0],
    } },
    // Slumped forward sitting grumpy, looking down at his boots with a slow sigh.
    { t: 0.56, move: [0, -0.68, 0.2], rot: {
      hips: [0.12, 0, 0], spine: [-0.28, 0, 0], chest: [-0.2, 0, 0], neck: [-0.14, 0.15, 0], head: [-0.26, 0.22, 0.08],
      left_shoulder: [0.42, 0, -0.22], left_elbow: [0.75, 0, 0],
      right_shoulder: [0.42, 0, 0.22], right_elbow: [0.75, 0, 0],
      left_hip: [1.54, 0.12, -0.12], left_knee: [-0.22, 0, 0], left_ankle: [0.22, 0, 0],
      right_hip: [1.54, -0.12, 0.12], right_knee: [-0.22, 0, 0], right_ankle: [0.22, 0, 0],
    } },
    { t: 0.68, move: [0, -0.68, 0.2], rot: {
      hips: [0.12, 0, 0], spine: [-0.26, 0, 0], chest: [-0.18, 0, 0], neck: [-0.12, -0.18, 0], head: [-0.22, -0.25, -0.06],
      left_shoulder: [0.4, 0, -0.22], left_elbow: [0.75, 0, 0],
      right_shoulder: [0.4, 0, 0.22], right_elbow: [0.75, 0, 0],
      left_hip: [1.54, 0.12, -0.12], left_knee: [-0.22, 0, 0], left_ankle: [0.22, 0, 0],
      right_hip: [1.54, -0.12, 0.12], right_knee: [-0.22, 0, 0], right_ankle: [0.22, 0, 0],
    } },
    // Rock forward into a crouch & heave up.
    { t: 0.8, move: [0, -0.22, 0.08], rot: {
      hips: [-0.08, 0, 0], spine: [-0.36, 0, 0], chest: [-0.22, 0, 0], neck: [0.24, 0, 0], head: [0.2, 0, 0],
      left_shoulder: [0.5, 0, -0.3], left_elbow: [0.42, 0, 0],
      right_shoulder: [0.5, 0, 0.3], right_elbow: [0.42, 0, 0],
      left_hip: [1.05, 0, -0.08], left_knee: [-1.38, 0, 0], left_ankle: [0.33, 0, 0],
      right_hip: [0.92, 0, 0.08], right_knee: [-1.22, 0, 0], right_ankle: [0.3, 0, 0],
    } },
    { t: 0.91, move: [0, -0.07, 0.02], rot: {
      hips: [-0.03, 0, 0], spine: [-0.16, 0, 0], chest: [-0.08, 0, 0], neck: [0.1, 0, 0], head: [0.08, 0, 0],
      left_shoulder: [0.18, 0, -0.2], left_elbow: [0.34, 0, 0],
      right_shoulder: [0.18, 0, 0.2], right_elbow: [0.34, 0, 0],
      left_hip: [0.38, 0, 0], left_knee: [-0.66, 0, 0], left_ankle: [0.28, 0, 0],
      right_hip: [0.3, 0, 0], right_knee: [-0.54, 0, 0], right_ankle: [0.24, 0, 0],
    } },
    { t: 1.0, move: [0, 0, 0], rot: { left_shoulder: [0.05, 0, -0.14], right_shoulder: [0.05, 0, 0.14], left_elbow: [0.22, 0, 0], right_elbow: [0.22, 0, 0] } },
  ];

  const pratfallBeats: PoseBeat[] = [
    { t: 0.0, move: [0, 0, 0], rot: { left_shoulder: [0.05, 0, -0.14], right_shoulder: [0.05, 0, 0.14], left_elbow: [0.22, 0, 0], right_elbow: [0.22, 0, 0] } },
    // Explosive snappy kick-out + sideways twist like a starfish!
    { t: 0.08, move: [0.05, 0.16, -0.02], rot: {
      hips: [0.62, -0.35, 0.18], spine: [0.24, 0.18, -0.1], chest: [0.18, 0.2, -0.1], neck: [-0.28, 0, 0], head: [-0.22, -0.18, 0],
      left_shoulder: [1.55, 0, -1.25], left_elbow: [0.2, 0, 0],
      right_shoulder: [2.35, 0, 1.1], right_elbow: [0.18, 0, 0],
      left_hip: [0.85, 0.1, -0.24], left_knee: [-0.22, 0, 0], left_ankle: [0.35, 0, 0],
      right_hip: [1.85, -0.18, 0.28], right_knee: [-0.06, 0, 0], right_ankle: [0.55, 0, 0],
    } },
    // Hard landing straight onto his butt with legs flying wide.
    { t: 0.19, move: [0.04, -0.68, 0.24], rot: {
      hips: [0.34, -0.22, 0.06], spine: [0.2, 0.1, 0], chest: [0.14, 0.08, 0], neck: [-0.25, 0, 0], head: [-0.32, 0.12, 0],
      left_shoulder: [-0.52, 0, -0.45], left_elbow: [0.2, 0, 0],
      right_shoulder: [-0.48, 0, 0.48], right_elbow: [0.2, 0, 0],
      left_hip: [1.46, 0.22, -0.24], left_knee: [-0.12, 0, 0], left_ankle: [0.42, 0, 0],
      right_hip: [1.44, -0.22, 0.26], right_knee: [-0.12, 0, 0], right_ankle: [0.42, 0, 0],
    } },
    // Big cartoon bounce up!
    { t: 0.26, move: [0.03, -0.52, 0.26], rot: {
      hips: [0.42, -0.16, -0.04], spine: [0.24, 0.08, 0], chest: [0.16, 0.06, 0], neck: [-0.1, 0, 0], head: [0.12, -0.08, 0],
      left_shoulder: [-0.22, 0, -0.72], left_elbow: [0.35, 0, 0],
      right_shoulder: [-0.22, 0, 0.72], right_elbow: [0.35, 0, 0],
      left_hip: [1.65, 0.26, -0.28], left_knee: [-0.1, 0, 0], left_ankle: [0.5, 0, 0],
      right_hip: [1.62, -0.26, 0.28], right_knee: [-0.1, 0, 0], right_ankle: [0.5, 0, 0],
    } },
    // Second thump, leaning back on both palms staring wide-eyed.
    { t: 0.35, move: [0.02, -0.68, 0.24], rot: {
      hips: [0.28, -0.1, 0], spine: [0.16, 0.05, 0], chest: [0.12, 0.05, 0], neck: [-0.18, 0.22, 0], head: [-0.18, 0.32, 0.08],
      left_shoulder: [-0.52, 0, -0.34], left_elbow: [0.18, 0, 0],
      right_shoulder: [-0.52, 0, 0.34], right_elbow: [0.18, 0, 0],
      left_hip: [1.42, 0.22, -0.22], left_knee: [-0.14, 0, 0], left_ankle: [0.35, 0, 0],
      right_hip: [1.42, -0.22, 0.22], right_knee: [-0.14, 0, 0], right_ankle: [0.35, 0, 0],
    } },
    { t: 0.58, move: [0, -0.68, 0.24], rot: {
      hips: [0.24, 0, 0], spine: [0.12, 0, 0], chest: [0.08, 0, 0], neck: [-0.14, -0.26, 0], head: [-0.14, -0.36, -0.08],
      left_shoulder: [-0.5, 0, -0.34], left_elbow: [0.2, 0, 0],
      right_shoulder: [-0.5, 0, 0.34], right_elbow: [0.2, 0, 0],
      left_hip: [1.42, 0.2, -0.2], left_knee: [-0.14, 0, 0], left_ankle: [0.32, 0, 0],
      right_hip: [1.42, -0.2, 0.2], right_knee: [-0.14, 0, 0], right_ankle: [0.32, 0, 0],
    } },
    // Snappy scramble back up!
    { t: 0.75, move: [0, -0.24, 0.08], rot: {
      hips: [-0.08, 0, 0], spine: [-0.38, 0, 0], chest: [-0.22, 0, 0], neck: [0.26, 0, 0], head: [0.2, 0, 0],
      left_shoulder: [0.62, 0, -0.34], left_elbow: [0.45, 0, 0],
      right_shoulder: [0.62, 0, 0.34], right_elbow: [0.45, 0, 0],
      left_hip: [1.1, 0, -0.1], left_knee: [-1.42, 0, 0], left_ankle: [0.34, 0, 0],
      right_hip: [0.96, 0, 0.1], right_knee: [-1.26, 0, 0], right_ankle: [0.32, 0, 0],
    } },
    { t: 0.89, move: [0, -0.06, 0.02], rot: {
      hips: [-0.03, 0, 0], spine: [-0.16, 0, 0], chest: [-0.08, 0, 0], neck: [0.1, 0, 0], head: [0.08, 0, 0],
      left_shoulder: [0.2, 0, -0.22], left_elbow: [0.34, 0, 0],
      right_shoulder: [0.2, 0, 0.22], right_elbow: [0.34, 0, 0],
      left_hip: [0.36, 0, 0], left_knee: [-0.64, 0, 0], left_ankle: [0.28, 0, 0],
      right_hip: [0.28, 0, 0], right_knee: [-0.52, 0, 0], right_ankle: [0.24, 0, 0],
    } },
    { t: 1.0, move: [0, 0, 0], rot: { left_shoulder: [0.05, 0, -0.14], right_shoulder: [0.05, 0, 0.14], left_elbow: [0.22, 0, 0], right_elbow: [0.22, 0, 0] } },
  ];

  return [
    {
      name: "In game: slip",
      group: "slip",
      clip: inGame("slip"),
      notes: "Shipped realistic banana slip: front boot slides out, back knee buckles under gravity, heavy butt landing with palms catching behind, dazed head rub, asymmetric push-off back up.",
    },
    {
      name: "A — Classic banana slip",
      group: "slip",
      clip: cycleClip("slip-classic", 2.6, (p) => sampleBeats(p, classicBeats), 78),
      notes: "Right boot kicks straight up, airborne hang, heavy butt thud + little bounce, dazed head shake rubbing his head, then pushes back up.",
    },
    {
      name: "B — Comical teeter & plop",
      group: "slip",
      clip: cycleClip("slip-teeter", 2.6, (p) => sampleBeats(p, teeterBeats), 78),
      notes: "Half-second balance wobble with windmilling arms before both feet fly out, plops flat on his backside, slumps forward sighing, then heaves up.",
    },
    {
      name: "C — Big pratfall & bounce",
      group: "slip",
      clip: cycleClip("slip-pratfall", 2.6, (p) => sampleBeats(p, pratfallBeats), 78),
      notes: "Snappy sideways kick-out like a starfish, big cartoon butt-bounce landing leaning back on both palms, wide-eyed head shake, snappy scramble up.",
    },
  ];
}
