import { createJanitorModel } from "../../game/JanitorModel.ts";
import { JANITOR_CHASE, JANITOR_WALK, type WalkStyle } from "../../game/janitorGaits.ts";
import { cycleClip, pulse, walkClip, wave, type Variant } from "./keys.ts";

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
];
