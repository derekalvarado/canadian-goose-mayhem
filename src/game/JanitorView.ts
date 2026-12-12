import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { JANITOR_COLORS } from "./JanitorModel.ts";
import { PALETTE } from "./palette.ts";
import { RiggedCharacterView, type CharacterLoader } from "./RiggedCharacterView.ts";
import { toonMaterial } from "./toonMaterial.ts";
import type { JanitorActivity, JanitorState } from "./simulation/Simulation.ts";

const MODEL_URL = new URL("../../assets/characters/janitor/models/janitor-street-sweeper.glb", import.meta.url).href;
let sourcePromise: Promise<GLTF> | undefined;
function loadModel(): Promise<GLTF> {
  sourcePromise ??= new GLTFLoader().loadAsync(MODEL_URL).catch((error: unknown) => {
    sourcePromise = undefined;
    throw error;
  });
  return sourcePromise;
}

const MAX_DRIPS = 28;
interface WaterDrip {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

/** Animation is presentation only; simulation owns movement and activity. */
export class JanitorView extends RiggedCharacterView {
  private capOff = false;
  private soakedRemaining = 0;
  private lastActivity: JanitorActivity = "guarding";
  private readonly drips: WaterDrip[] = [];
  private readonly dripMesh: THREE.InstancedMesh;
  private readonly dripMatrix = new THREE.Matrix4();
  private readonly dripPos = new THREE.Vector3();
  private readonly dripQuat = new THREE.Quaternion();
  private readonly dripScale = new THREE.Vector3();
  private dripCarry = 0;
  private dripCursor = 0;
  private rngState = 0x31a9c2f7;

  constructor(loader?: CharacterLoader) {
    super({
      name: "street janitor", errorLabel: "the street janitor", palette: JANITOR_COLORS,
      loader: loader ?? (typeof window === "undefined" ? undefined : loadModel),
    });
    const dropGeo = new THREE.IcosahedronGeometry(0.032, 0);
    this.dripMesh = new THREE.InstancedMesh(
      dropGeo,
      toonMaterial(PALETTE.plaza.waterLight, { transparent: true, opacity: 0.88 }),
      MAX_DRIPS,
    );
    this.dripMesh.name = "Janitor water drips";
    this.dripMesh.frustumCulled = false;
    this.dripMesh.castShadow = false;
    this.dripMesh.count = 0;
    this.add(this.dripMesh);
    for (let i = 0; i < MAX_DRIPS; i += 1) {
      this.drips.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6 });
    }
    void this.ready.then(() => { this.syncCapVisibility(); });
  }

  private nextRand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 0xffffffff;
  }

  private syncCapVisibility(): void {
    const cap = this.getObjectByName("janitor-cap");
    if (cap) cap.visible = !this.capOff;
  }

  private spawnDrip(burst: boolean): void {
    const drop = this.drips[this.dripCursor];
    this.dripCursor = (this.dripCursor + 1) % this.drips.length;
    const angle = this.nextRand() * Math.PI * 2;
    const radius = burst ? 0.16 + this.nextRand() * 0.25 : 0.2 + this.nextRand() * 0.24;
    drop.active = true;
    drop.x = Math.cos(angle) * radius;
    drop.z = Math.sin(angle) * radius;
    drop.y = burst ? 0.85 + this.nextRand() * 1.45 : 0.75 + this.nextRand() * 1.35;
    const speed = burst ? 1.1 + this.nextRand() * 1.4 : 0.18 + this.nextRand() * 0.28;
    drop.vx = Math.cos(angle) * speed;
    drop.vz = Math.sin(angle) * speed;
    drop.vy = burst ? 1.2 + this.nextRand() * 1.6 : 0.1 + this.nextRand() * 0.25;
    drop.life = 0;
    drop.maxLife = burst ? 0.55 + this.nextRand() * 0.35 : 0.45 + this.nextRand() * 0.35;
  }

  /** `recoveringStolenTool` marks a jog-speed dash back to a tool the goose dropped. */
  setActivity(activity: JanitorActivity, recoveringStolenTool = false): void {
    const becameSoaked = activity === "soaked" && this.lastActivity !== "soaked";
    this.lastActivity = activity;
    this.userData.gameplayState = activity;
    if (becameSoaked) {
      for (let i = 0; i < 16; i += 1) this.spawnDrip(true);
    }
    if (activity === "slipping" && this.hasAnimation("slip")) {
      this.playAnimation("slip", 0.08, THREE.LoopOnce);
      return;
    }
    const clip = recoveringStolenTool && activity === "retrieving-tool" ? "chase"
      : activity === "walking-to-pad" || activity === "returning" || activity === "walking-to-trash"
      || activity === "walking-to-litter" || activity === "retrieving-tool" ? "walk"
      : activity === "pursuing-tool" || activity === "chasing-goose" || activity === "pursuing-cap"
      || activity === "retrieving-cap" || activity === "fetching-wet-sign" || activity === "carrying-wet-sign" ? "chase"
      : activity === "shooing" || activity === "soaked" ? "shoo"
      : activity === "emptying-trash" || activity === "picking-litter" || activity === "placing-wet-sign" ? "inspect"
      : activity === "reacting" || activity === "slipping" ? "look"
      : activity === "inspecting" || activity === "scratching" ? "scratch" : "idle";
    this.playAnimation(clip, 0.18);
  }

  setState(state: JanitorState): void {
    this.capOff = state.capOff === true;
    this.soakedRemaining = state.soakedSecondsRemaining ?? 0;
    this.syncCapVisibility();
    this.setActivity(state.activity, state.stolenToolId !== undefined);
  }

  override update(delta: number): void {
    super.update(delta);
    const dt = Math.min(Math.max(delta, 0), 0.1);
    if (dt <= 0) return;
    if (this.soakedRemaining > 0) {
      const rate = this.lastActivity === "soaked" ? 28 : 11;
      this.dripCarry += dt * rate;
      while (this.dripCarry >= 1) {
        this.dripCarry -= 1;
        this.spawnDrip(this.lastActivity === "soaked");
      }
    }
    let count = 0;
    for (const drop of this.drips) {
      if (!drop.active) continue;
      drop.life += dt;
      if (drop.life >= drop.maxLife || drop.y <= 0.02) {
        drop.active = false;
        continue;
      }
      drop.vy -= 8.5 * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.z += drop.vz * dt;
      const fade = 1 - drop.life / drop.maxLife;
      const s = 0.55 + 0.75 * fade;
      this.dripPos.set(drop.x, Math.max(0.02, drop.y), drop.z);
      this.dripScale.set(s * 0.85, s * 1.35, s * 0.85);
      this.dripMatrix.compose(this.dripPos, this.dripQuat, this.dripScale);
      this.dripMesh.setMatrixAt(count, this.dripMatrix);
      count += 1;
    }
    this.dripMesh.count = count;
    if (count > 0) this.dripMesh.instanceMatrix.needsUpdate = true;
  }
}
