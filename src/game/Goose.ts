import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { GOOSE_COLORS } from "./GooseModel.ts";
import { toonMaterial } from "./toonMaterial.ts";
import { GOOSE_ANIMATION, GooseAnimationState, type GooseLocomotion } from "./GooseAnimation.ts";

const MODEL_URL = new URL("../../assets/characters/goose/models/canada-goose.glb", import.meta.url).href;
const HELD_CLIPS = ["wings_spread", "aggressive"] as const;
const WING_LOOPS = ["wing_flap", "wing_flutter"] as const;
type HeldClip = typeof HELD_CLIPS[number];

// Neck & head flexibility recipe (B2: Gentle bird bob from the goose lab).
const NECK_CHAIN = ["neck_1", "neck_2", "neck_3", "neck_4", "neck_5", "neck_6", "head"] as const;
const NECK_YAW_WEIGHTS = [0.09, 0.14, 0.16, 0.18, 0.16, 0.13, 0.14] as const;
const NECK_PITCH_WEIGHTS = [0.08, 0.1, 0.09, 0.08, 0.1, 0.18, 0.37] as const;
const NECK_LATERAL_ROLL_WEIGHTS = [0.12, 0.12, 0.06, -0.03, -0.09, -0.09, -0.09] as const;
const NECK_S_CURVE = [-0.65, -0.45, -0.1, 0.25, 0.4, 0.35, 0.2] as const;
const NECK_SIDE_CRANE = 0.09;
const NECK_LOW_S_CURVE = 0.18;
const NECK_HEAD_TILT = 0.07;
const NECK_WALK_BOB_PITCH = 0.038;
const NECK_WALK_BOB_LAG = 0.24;
const NECK_WALK_HEAD_STABILIZE = 1.05;
const NECK_WALK_SWAY_ROLL = 0.045;
const NECK_WALK_SWAY_LAG = 0.22;
const NECK_WALK_MICRO_YAW = 0.014;
const NECK_ORIGIN_Y = 0.86;
const NECK_ORIGIN_Z = -0.35;

let sourcePromise: Promise<GLTF> | undefined;
function loadModel(): Promise<GLTF> {
  sourcePromise ??= new GLTFLoader().loadAsync(MODEL_URL).catch((error: unknown) => {
    sourcePromise = undefined;
    throw error;
  });
  return sourcePromise;
}

/** Rigged player-character view. Gameplay owns movement and held pose state. */
export class Goose extends THREE.Group {
  readonly ready: Promise<void>;
  private readonly mouthSocket = new THREE.Object3D();
  private model?: THREE.Object3D;
  private mixer?: THREE.AnimationMixer;
  private tugging = false;
  private tugProgress = 0;
  private blastedProgress?: number;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly heldActions = new Map<HeldClip, THREE.AnimationAction>();
  private readonly poseProgress: Record<HeldClip, number> = { wings_spread: 0, aggressive: 0 };
  private honkQueued = false;
  private spookQueued = false;
  private grabQueued = false;
  private readonly animation = new GooseAnimationState();
  private readonly bones = new Map<string, THREE.Object3D>();
  private readonly baseRotations = new Map<string, THREE.Quaternion>();
  private readonly restRotations = new Map<string, THREE.Quaternion>();
  private readonly restRotationsInv = new Map<string, THREE.Quaternion>();
  private readonly lookTarget = new THREE.Vector3();
  private hasLookTarget = false;
  private readonly localTarget = new THREE.Vector3();
  private readonly secondaryRotation = new THREE.Quaternion();
  private readonly secondaryBasis = new THREE.Quaternion();
  private readonly secondaryEuler = new THREE.Euler();

  constructor(loader?: () => Promise<Pick<GLTF, "scene" | "animations">>) {
    super();
    this.name = "goose";
    this.userData = { assetRole: "rigged-player-character", visualDetailTier: 6 };
    this.mouthSocket.name = "goose-mouth-socket";
    this.mouthSocket.position.set(0, 0.83, -0.66);
    this.add(this.mouthSocket);
    if (!loader && typeof window === "undefined") {
      this.ready = Promise.resolve();
      return;
    }
    this.ready = (loader ?? loadModel)().then((gltf) => {
      const model = clone(gltf.scene);
      const materials = new Map<string, THREE.MeshToonMaterial>();
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const convert = (source: THREE.Material): THREE.MeshToonMaterial => {
          let material = materials.get(source.name);
          if (!material) {
            const color = GOOSE_COLORS[source.name as keyof typeof GOOSE_COLORS];
            if (color === undefined) throw new Error(`Unknown goose material: ${source.name}`);
            material = toonMaterial(color, {}, true);
            material.name = source.name;
            materials.set(source.name, material);
          }
          return material;
        };
        object.material = Array.isArray(object.material) ? object.material.map(convert) : convert(object.material);
        object.castShadow = true;
        object.receiveShadow = false;
        if (object instanceof THREE.SkinnedMesh) object.frustumCulled = false;
      });
      this.model = model;
      this.add(model);
      const armature = model.getObjectByName("canada-goose") ?? model;
      model.traverse((object) => {
        if (!(object instanceof THREE.Bone)) return;
        this.bones.set(object.name, object);
        this.baseRotations.set(object.name, object.quaternion.clone());
        // Armature-space rest rotation so neck rotations bend cleanly along game axes.
        const chain: THREE.Object3D[] = [];
        let cursor: THREE.Object3D | null = object;
        while (cursor && cursor !== armature) {
          chain.push(cursor);
          cursor = cursor.parent;
        }
        const rest = new THREE.Quaternion();
        for (let i = chain.length - 1; i >= 0; i -= 1) rest.multiply(chain[i].quaternion);
        this.restRotations.set(object.name, rest);
        this.restRotationsInv.set(object.name, rest.clone().invert());
      });
      this.mixer = new THREE.AnimationMixer(model);
      for (const sourceClip of gltf.animations) {
        const clip = HELD_CLIPS.includes(sourceClip.name as HeldClip) || ["honk", "spooked", "grab", ...WING_LOOPS].includes(sourceClip.name)
          ? THREE.AnimationUtils.makeClipAdditive(sourceClip.clone())
          : sourceClip;
        this.actions.set(sourceClip.name, this.mixer.clipAction(clip));
      }
      for (const name of ["idle", "walk", "hurry", "sneak"] as const) {
        const action = this.actions.get(name);
        if (!action) continue;
        action.setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(name === "idle" ? 1 : 0).play();
        if (name !== "idle") action.paused = true;
      }
      for (const name of HELD_CLIPS) {
        const action = this.actions.get(name);
        if (!action) continue;
        action.setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1).play();
        action.paused = true;
        action.time = 0;
        this.heldActions.set(name, action);
      }
      for (const name of WING_LOOPS) {
        this.actions.get(name)?.setLoop(THREE.LoopRepeat, Infinity).setEffectiveWeight(0).play();
      }
      if (this.honkQueued) this.playHonk();
      if (this.spookQueued) this.playSpooked();
      if (this.grabQueued) this.playGrab();
      this.mixer.update(0);
      for (const [name, bone] of this.bones) this.baseRotations.get(name)!.copy(bone.quaternion);
      // Held props ride just behind the bill tip and follow every head bob, honk, and peck.
      const bill = this.bones.get("lower_bill") ?? this.bones.get("head");
      if (bill) {
        this.mouthSocket.position.set(0, 0.82, -0.665);
        this.updateMatrixWorld(true);
        bill.attach(this.mouthSocket);
      }
    });
    void this.ready.catch((error: unknown) => console.error("Unable to load the Canada goose model", error));
  }

  honk(): void {
    this.honkQueued = true;
    this.playHonk();
  }

  spook(): void {
    this.spookQueued = true;
    this.playSpooked();
  }

  /** A resolved interaction is the only source of this one-shot. */
  grab(): void {
    this.grabQueued = true;
    this.playGrab();
  }

  /** Presentation-only attachment point for props held between the beak; it follows the bill once the model loads. */
  getMouthSocket(): THREE.Object3D {
    return this.mouthSocket;
  }

  /** True only for the render frame in which the walk cycle lands a foot. */
  get stepped(): boolean {
    return this.animation.stepped;
  }

  /** Optional visible point of interest, in world coordinates. */
  setLookTarget(target?: Readonly<{ x: number; y: number; z: number }>): void {
    this.hasLookTarget = target !== undefined;
    if (target) this.lookTarget.copy(target);
  }

  update(
    delta: number,
    _elapsed: number,
    speedRatio: number,
    turnAmount: number,
    wingsSpread: boolean,
    sneakPose: boolean,
    backward = false,
    tugging = false,
    tugProgress = 0,
    blastedProgress?: number,
  ): void {
    if (!this.mixer || !Number.isFinite(delta) || delta <= 0) return;
    const dt = Math.min(delta, 0.1);
    this.tugging = tugging;
    this.tugProgress = tugProgress;
    this.blastedProgress = blastedProgress;
    const blasting = blastedProgress !== undefined;
    let yaw = turnAmount * 0.5;
    let pitch = 0;
    if (this.hasLookTarget && !tugging && !blasting) {
      this.updateWorldMatrix(true, false);
      this.localTarget.copy(this.lookTarget);
      this.worldToLocal(this.localTarget);
      const dx = this.localTarget.x;
      const dy = this.localTarget.y - NECK_ORIGIN_Y;
      const dz = this.localTarget.z - NECK_ORIGIN_Z;
      const rawYaw = Math.atan2(-dx, -dz);
      if (Math.cos(rawYaw) >= GOOSE_ANIMATION.attentionMinCos) {
        yaw = rawYaw;
        pitch = Math.atan2(dy, Math.max(0.25, Math.hypot(dx, dz)));
      }
    }
    const effectiveWings = wingsSpread || blasting || (tugging && Math.sin(this.animation.elapsed * 13.5) > 0.15);
    this.animation.update(dt, blasting || tugging ? 0 : speedRatio, blasting || tugging ? 0 : turnAmount,
      effectiveWings, tugging ? false : sneakPose, yaw, pitch, backward);
    for (const name of ["idle", "walk", "hurry", "sneak"] as GooseLocomotion[]) {
      const action = this.actions.get(name);
      if (!action) continue;
      action.setEffectiveWeight(this.animation.weights[name]);
      if (name !== "idle") action.time = this.animation.phase * action.getClip().duration;
    }
    this.advanceHeldPose("wings_spread", effectiveWings, dt);
    this.advanceHeldPose("aggressive", tugging ? false : sneakPose, dt);
    const flutter = blasting ? 1 : tugging ? 0.75 : THREE.MathUtils.smoothstep(this.animation.speed, 0.6, 1);
    const wingWeight = blasting ? 1 : tugging ? 0.55 + tugProgress * 0.35 : this.animation.wings ** 2;
    this.actions.get("wing_flap")?.setEffectiveWeight(wingWeight * (1 - flutter));
    this.actions.get("wing_flutter")?.setEffectiveWeight(wingWeight * flutter);
    // Mixer caches unchanged channels. Restore its base before layering so a
    // held pose/constant channel cannot accumulate rotations each render frame.
    for (const [name, bone] of this.bones) bone.quaternion.copy(this.baseRotations.get(name)!);
    this.mixer.update(dt);
    for (const [name, bone] of this.bones) this.baseRotations.get(name)!.copy(bone.quaternion);
    this.applySecondaryMotion();
    this.applyActionPoses();
  }

  private advanceHeldPose(name: HeldClip, held: boolean, delta: number): void {
    const action = this.heldActions.get(name);
    if (!action) return;
    const target = held ? 1 : 0;
    const duration = action.getClip().duration;
    const step = delta / GOOSE_ANIMATION.heldPoseSeconds[name];
    this.poseProgress[name] = target > this.poseProgress[name]
      ? Math.min(target, this.poseProgress[name] + step)
      : Math.max(target, this.poseProgress[name] - step);
    action.time = this.poseProgress[name] * duration;
  }

  private playHonk(): void {
    const action = this.actions.get("honk");
    if (!action) return;
    this.honkQueued = false;
    action.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1);
    action.clampWhenFinished = false;
    action.play();
  }

  private playSpooked(): void {
    const action = this.actions.get("spooked");
    if (!action) return;
    this.spookQueued = false;
    action.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1);
    action.clampWhenFinished = false;
    action.play();
  }

  private playGrab(): void {
    const action = this.actions.get("grab");
    if (!action) return;
    this.grabQueued = false;
    action.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1).play();
  }

  private rotateBone(name: string, x: number, y: number, z: number): void {
    const bone = this.bones.get(name);
    if (!bone) return;
    this.secondaryEuler.set(x, y, z);
    this.secondaryRotation.setFromEuler(this.secondaryEuler);
    bone.quaternion.multiply(this.secondaryRotation);
  }

  private rotateBoneArmatureSpace(name: string, pitchX: number, yawY: number, rollZ: number): void {
    const bone = this.bones.get(name);
    const rest = this.restRotations.get(name);
    const restInv = this.restRotationsInv.get(name);
    if (!bone || !rest || !restInv) return;
    this.secondaryEuler.set(pitchX, yawY, rollZ, "YXZ");
    this.secondaryRotation.setFromEuler(this.secondaryEuler);
    this.secondaryBasis.copy(restInv).multiply(this.secondaryRotation).multiply(rest);
    bone.quaternion.multiply(this.secondaryBasis);
  }

  private applySecondaryMotion(): void {
    const state = this.animation;
    const attention = 1 - state.headDown * 0.85;
    const walkFlex = THREE.MathUtils.smoothstep(state.speed, 0.05, 0.35) * attention;
    const wave = Math.PI * 2 * state.phase;
    const neckYaw = state.lookYaw * attention;
    const neckPitch = state.lookPitch * attention;
    const headYaw = state.headLookYaw * attention;
    const headPitch = state.headLookPitch * attention;
    const absYaw = Math.abs(neckYaw);
    const sideAmount = THREE.MathUtils.clamp(absYaw / 1.4, 0, 1);
    const lateralFactor = Math.sign(neckYaw) * Math.sin(Math.min(absYaw, Math.PI * 0.5));
    const lowAmount = THREE.MathUtils.clamp(-neckPitch / 0.45, 0, 1);

    // Full-length anatomical neck curve + gentle stabilized walking flex; torso stays untouched.
    for (let i = 0; i < NECK_CHAIN.length; i += 1) {
      const name = NECK_CHAIN[i];
      const isUpper = i >= 4;
      const blendT = i / (NECK_CHAIN.length - 1);
      const yaw = THREE.MathUtils.lerp(neckYaw, headYaw, blendT * blendT);
      const pitch = THREE.MathUtils.lerp(neckPitch, headPitch, blendT * blendT);

      let segPitch = pitch * NECK_PITCH_WEIGHTS[i]
        + NECK_S_CURVE[i] * (NECK_SIDE_CRANE * sideAmount + NECK_LOW_S_CURVE * lowAmount);
      let segYaw = yaw * NECK_YAW_WEIGHTS[i];
      let segRoll = lateralFactor * NECK_LATERAL_ROLL_WEIGHTS[i];

      if (name === "head") {
        segRoll += -lateralFactor * NECK_HEAD_TILT * (0.6 + 0.4 * lowAmount) - state.turn * 0.035;
      } else if (i >= 2) {
        segRoll += -state.turn * state.speed * 0.015;
      }

      if (walkFlex > 0) {
        if (i < 6) {
          const bobWave = Math.sin(2 * wave - i * NECK_WALK_BOB_LAG);
          const bobSign = i < 3 ? 1 : -NECK_WALK_HEAD_STABILIZE;
          const bobEnvelope = i < 3 ? (1 - i * 0.15) : (0.55 + (i - 3) * 0.18);
          segPitch += walkFlex * NECK_WALK_BOB_PITCH * bobSign * bobEnvelope * bobWave;

          const swayWave = Math.cos(wave - i * NECK_WALK_SWAY_LAG);
          const swaySign = isUpper ? 0.55 : -1;
          segRoll += walkFlex * NECK_WALK_SWAY_ROLL * swaySign * swayWave;

          segYaw += walkFlex * NECK_WALK_MICRO_YAW * Math.sin(wave - i * 0.35) * (1 - sideAmount * 0.6);
        } else {
          segPitch += -walkFlex * NECK_WALK_BOB_PITCH * NECK_WALK_HEAD_STABILIZE * 0.65 * Math.sin(2 * wave - 6 * NECK_WALK_BOB_LAG);
          segRoll += walkFlex * NECK_WALK_SWAY_ROLL * 0.45 * Math.cos(wave - 6 * NECK_WALK_SWAY_LAG);
        }
      }

      this.rotateBoneArmatureSpace(name, segPitch, segYaw, segRoll);
    }

    this.rotateBone("chest", -THREE.MathUtils.clamp(state.acceleration * 0.025, -0.04, 0.045),
      state.turn * 0.035, -state.turn * state.speed * 0.055);
    // Tail's local Y runs along its length; local -Z is the rig's yaw axis.
    this.rotateBone("tail", 0, 0, state.turn * 0.12);
  }

  /** Procedural full-body poses for tugging the loose fence bar and getting blasted by beer. */
  private applyActionPoses(): void {
    const model = this.model;
    if (!model) return;
    const t = this.animation.elapsed;

    if (this.blastedProgress !== undefined) {
      const p = THREE.MathUtils.clamp(this.blastedProgress, 0, 1);
      if (p < 0.42) {
        // Phase 1: Airborne backwards tumble — feet kicking skyward, wings flailing, beak open.
        const u = p / 0.42;
        const arc = Math.sin(u * Math.PI);
        model.position.set(0, arc * 0.64, 0);
        model.rotation.set(0.35 + arc * 1.15, 0, Math.sin(t * 24) * 0.36);
        const kick = Math.sin(t * 28) * 0.85;
        this.rotateBoneArmatureSpace("left_leg", 0.55 + kick, 0, -0.22);
        this.rotateBoneArmatureSpace("right_leg", 0.55 - kick, 0, 0.22);
        this.rotateBoneArmatureSpace("left_foot", -0.45 + kick * 0.4, 0, 0);
        this.rotateBoneArmatureSpace("right_foot", -0.45 - kick * 0.4, 0, 0);
        for (let i = 0; i < NECK_CHAIN.length; i += 1) {
          this.rotateBoneArmatureSpace(NECK_CHAIN[i], 0.14, Math.sin(t * 18 + i * 0.4) * 0.12, Math.cos(t * 20) * 0.08);
        }
        this.rotateBoneArmatureSpace("lower_bill", -0.42, 0, 0);
      } else if (p < 0.74) {
        // Phase 2: Belly/tail skid across the paving with legs sticking out forward.
        const u = (p - 0.42) / 0.32;
        const settle = 1 - u * 0.35;
        model.position.set(0, 0.05 * settle, 0);
        model.rotation.set(0.74 * settle, 0, Math.sin(t * 18) * 0.14 * settle);
        const wiggle = Math.sin(t * 22) * 0.35;
        this.rotateBoneArmatureSpace("left_leg", 0.85 + wiggle, 0, -0.28);
        this.rotateBoneArmatureSpace("right_leg", 0.85 - wiggle, 0, 0.28);
        for (let i = 0; i < NECK_CHAIN.length; i += 1) {
          this.rotateBoneArmatureSpace(NECK_CHAIN[i], -0.05, Math.sin(t * 14 + i * 0.5) * 0.14, 0);
        }
        this.rotateBoneArmatureSpace("lower_bill", -0.22 * settle, 0, 0);
      } else {
        // Phase 3: Scramble back upright + comical wet-feather shimmy shake.
        const u = (p - 0.74) / 0.26;
        const easeUp = 1 - (1 - u) * (1 - u);
        const shakeEnv = Math.sin(u * Math.PI);
        const shake = Math.sin(t * 44) * 0.26 * shakeEnv;
        model.position.set(0, 0.03 * (1 - easeUp), 0);
        model.rotation.set(0.48 * (1 - easeUp), 0, shake);
        for (let i = 0; i < NECK_CHAIN.length; i += 1) {
          this.rotateBoneArmatureSpace(NECK_CHAIN[i], 0, Math.sin(t * 44 - i * 0.45) * 0.18 * shakeEnv, -shake * 0.35);
        }
        this.rotateBone("tail", 0, 0, Math.sin(t * 48) * 0.35 * shakeEnv);
      }
      return;
    }

    if (this.tugging) {
      // Unique straining tug animation: planted feet, leaning back, rhythmic heave + head worry-shake.
      const intensity = 0.45 + this.tugProgress * 0.55;
      const heave = (Math.sin(t * (11.5 + this.tugProgress * 5)) * 0.5 + 0.5) ** 2;
      const worry = Math.sin(t * (24 + this.tugProgress * 8)) * 0.18 * intensity;
      const leanBack = 0.24 + heave * 0.18 * intensity + this.tugProgress * 0.14;
      model.position.set(0, -0.04 * heave, 0.08 + heave * 0.09 * intensity);
      model.rotation.set(leanBack, worry * 0.25, worry * 0.35);
      // Brace feet forward against the ground.
      this.rotateBoneArmatureSpace("left_leg", 0.28 + heave * 0.12, 0, -0.14);
      this.rotateBoneArmatureSpace("right_leg", 0.28 + heave * 0.12, 0, 0.14);
      // Stretch neck taut forward toward the loose bar while worrying it side-to-side.
      const neckReach = [-0.26, -0.22, -0.14, -0.04, 0.08, 0.16, 0.24];
      for (let i = 0; i < NECK_CHAIN.length; i += 1) {
        this.rotateBoneArmatureSpace(
          NECK_CHAIN[i],
          neckReach[i] * (0.9 + heave * 0.25),
          worry * (i >= 4 ? 1.15 : 0.35),
          -worry * (i >= 4 ? 0.55 : 0.2),
        );
      }
      this.rotateBone("tail", 0, 0, Math.sin(t * 28) * 0.25 * intensity);
      return;
    }

    model.position.set(0, 0, 0);
    model.rotation.set(0, 0, 0);
  }
}
