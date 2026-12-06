import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";
import type { BreweryTankState } from "./simulation/Simulation.ts";

const MODEL_URL = new URL("../../assets/props/brewery_tank.glb", import.meta.url).href;
const COLORS: Readonly<Record<string, number>> = {
  "Tank shell": PALETTE.breweryTank.shell,
  "Tank brass": PALETTE.breweryTank.brass,
  "Tank frame": PALETTE.breweryTank.frame,
  "Tank frame brace": PALETTE.breweryTank.brace,
  "Tank footing": PALETTE.breweryTank.footing,
  "Tank railing": PALETTE.breweryTank.railing,
  "Tank service pipe": PALETTE.breweryTank.pipe,
  "Tank mural sky": PALETTE.breweryTank.muralSky,
  "Tank mural blue": PALETTE.breweryTank.muralBlue,
  "Tank mural teal": PALETTE.breweryTank.muralTeal,
  "Tank mural green": PALETTE.breweryTank.muralGreen,
  "Tank mural forest": PALETTE.breweryTank.muralForest,
  "Tank mural gold": PALETTE.breweryTank.muralGold,
  "Tank mural orange": PALETTE.breweryTank.muralOrange,
  "Tank mural rust": PALETTE.breweryTank.muralRust,
  "Tank mural cream": PALETTE.breweryTank.muralCream,
  "Tank mural slate": PALETTE.breweryTank.muralSlate,
};

const RAIL_RADIUS = 3.1;
const BAR_PIVOT_Y = 1.38;
const SPIGOT_Y = 0.48;
const SPIGOT_NOZZLE_Z = -1.58;
const PUDDLE_CENTER_Z = -3.45;
const MAX_DROPLETS = 84;
const MAX_FOAM_PUFFS = 56;
const GRAVITY = 8.8;

interface BeerParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  life: number;
  maxLife: number;
  foam: boolean;
}

function createBeerStreamGeometry(): THREE.LatheGeometry {
  const profile = [
    new THREE.Vector2(0.032, 0.0),
    new THREE.Vector2(0.036, 0.16),
    new THREE.Vector2(0.044, 0.40),
    new THREE.Vector2(0.056, 0.68),
    new THREE.Vector2(0.068, 0.88),
    new THREE.Vector2(0.048, 0.97),
    new THREE.Vector2(0.004, 1.0),
  ];
  const geometry = new THREE.LatheGeometry(profile, 12);
  // Orient along -Z (pointing straight out through the north fence gap).
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

function createOrganicBeerPuddleGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  const segments = 32;
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const r = 1
      + Math.sin(a * 3 + 0.35) * 0.13
      + Math.cos(a * 5 - 0.7) * 0.07
      + Math.sin(a * 2 + 1.1) * 0.1;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

let modelPromise: Promise<THREE.Group> | undefined;
function loadModel(): Promise<THREE.Group> {
  modelPromise ??= new GLTFLoader().loadAsync(MODEL_URL).then((gltf) => gltf.scene).catch((error: unknown) => {
    modelPromise = undefined;
    throw error;
  });
  return modelPromise;
}

/**
 * Fermentation tank landmark with a dynamic loose north fence bar, a bottom
 * brass spigot inside the fence, and pressurized beer blast + puddle FX.
 * Purely reactive to `BreweryTankState` so future NPC resets restore every part.
 */
export class BreweryTankView extends THREE.Group {
  readonly ready: Promise<void>;

  private readonly looseBarPivot = new THREE.Group();
  private readonly spigotHandlePivot = new THREE.Group();
  private readonly streamMesh: THREE.Mesh;
  private readonly streamFoamCore: THREE.Mesh;
  private readonly puddleGroup = new THREE.Group();
  private readonly puddleFoamRim: THREE.Mesh;
  private readonly puddleAmber: THREE.Mesh;
  private readonly puddleCore: THREE.Mesh;
  private readonly dropletMesh: THREE.InstancedMesh;
  private readonly foamMesh: THREE.InstancedMesh;

  private readonly particles: BeerParticle[] = [];
  private readonly dummyMatrix = new THREE.Matrix4();
  private readonly dummyPos = new THREE.Vector3();
  private readonly dummyQuat = new THREE.Quaternion();
  private readonly dummyScale = new THREE.Vector3();

  private barDetached = false;
  private tugProgress = 0;
  private tugging = false;
  private spigotOpened = false;
  private beerFlowRemaining = 0;
  private beerPoolProgress = 0;
  private elapsed = 0;
  private emitCarry = 0;
  private rngState = 0x7b3a91c5;
  private particleCursor = 0;

  constructor(loader?: () => Promise<THREE.Group>) {
    super();
    this.name = "Brewery fermentation tank";
    const meshes = new Map<string, THREE.Mesh>();
    for (const [name, color] of Object.entries(COLORS)) {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), toonMaterial(color));
      mesh.name = name;
      mesh.castShadow = true;
      meshes.set(name, mesh);
      this.add(mesh);
    }

    // 1. Attached loose fence bar at the north gap (0, 0, -3.10), slightly crooked at rest.
    const ironMat = toonMaterial(PALETTE.breweryTank.railing);
    this.looseBarPivot.name = "Loose fence bar pivot";
    this.looseBarPivot.position.set(0, BAR_PIVOT_Y, -RAIL_RADIUS);
    const looseBar = new THREE.Mesh(new THREE.BoxGeometry(0.052, 1.38, 0.052), ironMat);
    looseBar.name = "Loose fence bar";
    looseBar.position.set(0, -0.69, 0);
    looseBar.castShadow = true;
    this.looseBarPivot.add(looseBar);
    const looseBottomStub = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), ironMat);
    looseBottomStub.name = "Loose bar bottom stub";
    looseBottomStub.position.set(0, -1.27, 0);
    looseBottomStub.castShadow = true;
    this.looseBarPivot.add(looseBottomStub);
    this.looseBarPivot.rotation.x = -0.15;
    this.looseBarPivot.rotation.z = 0.05;
    this.add(this.looseBarPivot);

    // 2. Bottom brass spigot extending from the center discharge valve toward the north gap.
    const brassMat = toonMaterial(PALETTE.breweryTank.brass);
    const handleMat = toonMaterial(PALETTE.breweryTank.spigotHandle);
    const spigotGroup = new THREE.Group();
    spigotGroup.name = "Tank beer spigot";

    const feedPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.24, 12), brassMat);
    feedPipe.rotation.x = Math.PI / 2;
    feedPipe.position.set(0, SPIGOT_Y, -0.88);
    feedPipe.castShadow = true;
    spigotGroup.add(feedPipe);

    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14), brassMat);
    flange.rotation.x = Math.PI / 2;
    flange.position.set(0, SPIGOT_Y, -1.36);
    flange.castShadow = true;
    spigotGroup.add(flange);

    const valveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 12), brassMat);
    valveBody.position.set(0, SPIGOT_Y + 0.02, -1.46);
    valveBody.castShadow = true;
    spigotGroup.add(valveBody);

    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.22, 12), brassMat);
    spout.rotation.x = Math.PI / 2 + 0.18;
    spout.position.set(0, SPIGOT_Y - 0.02, -1.56);
    spout.castShadow = true;
    spigotGroup.add(spout);

    // Bright red T-handle at goose height that turns 90 deg when opened.
    this.spigotHandlePivot.name = "Spigot handle";
    this.spigotHandlePivot.position.set(0, SPIGOT_Y + 0.14, -1.46);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.1, 10), brassMat);
    this.spigotHandlePivot.add(stem);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.042, 0.048), handleMat);
    lever.position.set(0, 0.05, 0);
    lever.castShadow = true;
    this.spigotHandlePivot.add(lever);
    spigotGroup.add(this.spigotHandlePivot);
    this.add(spigotGroup);

    // 3. Pressurized beer stream + foamy core shooting out of the spigot.
    const beerStreamMat = toonMaterial(PALETTE.breweryTank.beer, { transparent: true, opacity: 0.92 });
    const foamStreamMat = toonMaterial(PALETTE.breweryTank.beerFoam, { transparent: true, opacity: 0.85 });
    const streamGeo = createBeerStreamGeometry();
    this.streamMesh = new THREE.Mesh(streamGeo, beerStreamMat);
    this.streamMesh.name = "Beer blast stream";
    this.streamMesh.position.set(0, SPIGOT_Y - 0.03, SPIGOT_NOZZLE_Z);
    this.streamMesh.rotation.x = -0.11;
    this.streamMesh.visible = false;
    this.add(this.streamMesh);

    this.streamFoamCore = new THREE.Mesh(streamGeo, foamStreamMat);
    this.streamFoamCore.name = "Beer blast foam";
    this.streamFoamCore.position.set(0, SPIGOT_Y - 0.01, SPIGOT_NOZZLE_Z - 0.06);
    this.streamFoamCore.rotation.x = -0.105;
    this.streamFoamCore.visible = false;
    this.add(this.streamFoamCore);

    // 4. Expanding golden-amber beer puddle with white foam rim.
    const puddleGeo = createOrganicBeerPuddleGeometry();
    this.puddleGroup.name = "Beer puddle";
    this.puddleGroup.position.set(0, 0.016, PUDDLE_CENTER_Z);
    this.puddleGroup.visible = false;

    this.puddleFoamRim = new THREE.Mesh(
      puddleGeo,
      toonMaterial(PALETTE.breweryTank.beerFoam, { transparent: true, opacity: 0.86, side: THREE.DoubleSide }),
    );
    this.puddleFoamRim.scale.set(1.07, 1, 1.07);
    this.puddleGroup.add(this.puddleFoamRim);

    this.puddleAmber = new THREE.Mesh(
      puddleGeo,
      toonMaterial(PALETTE.breweryTank.beer, { transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
    );
    this.puddleAmber.position.y = 0.002;
    this.puddleGroup.add(this.puddleAmber);

    this.puddleCore = new THREE.Mesh(
      puddleGeo,
      toonMaterial(PALETTE.breweryTank.beerDark, { transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    this.puddleCore.position.y = 0.004;
    this.puddleCore.scale.set(0.68, 1, 0.68);
    this.puddleGroup.add(this.puddleCore);
    this.add(this.puddleGroup);

    // 5. Instanced beer droplets & white foam bursts.
    const sphereGeo = new THREE.IcosahedronGeometry(1, 0);
    this.dropletMesh = new THREE.InstancedMesh(sphereGeo, toonMaterial(PALETTE.breweryTank.beer), MAX_DROPLETS);
    this.dropletMesh.name = "Beer droplets";
    this.dropletMesh.frustumCulled = false;
    this.dropletMesh.count = 0;
    this.add(this.dropletMesh);

    this.foamMesh = new THREE.InstancedMesh(sphereGeo, toonMaterial(PALETTE.breweryTank.beerFoam), MAX_FOAM_PUFFS);
    this.foamMesh.name = "Beer foam puffs";
    this.foamMesh.frustumCulled = false;
    this.foamMesh.count = 0;
    this.add(this.foamMesh);

    for (let i = 0; i < MAX_DROPLETS + MAX_FOAM_PUFFS; i += 1) {
      this.particles.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, radius: 0.04, life: 0, maxLife: 0.5, foam: i >= MAX_DROPLETS });
    }

    if (!loader && typeof window === "undefined") {
      this.ready = Promise.resolve();
      return;
    }
    this.ready = (loader ?? loadModel)().then((source) => {
      source.updateMatrixWorld(true);
      source.traverse((object) => {
        if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return;
        const target = meshes.get(object.material.name);
        if (!target) throw new Error(`Unknown brewery tank material: ${object.material.name}`);
        target.geometry.dispose();
        // Bake the GLB's Y-up transform, retaining a ground-centered view pivot.
        target.geometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
        target.castShadow = this.userData.editorIgnore !== true;
      });
    });
    void this.ready.catch((error: unknown) => console.error("Unable to load the brewery tank model", error));
  }

  setState(state: BreweryTankState): void {
    this.barDetached = state.barDetached;
    this.tugProgress = state.tugProgress;
    this.tugging = state.tuggingActorId !== undefined;
    this.spigotOpened = state.spigotOpened;
    this.beerFlowRemaining = state.beerFlowRemaining;
    this.beerPoolProgress = state.beerPoolProgress;
  }

  update(delta: number): void {
    const dt = Math.min(Math.max(delta, 0), 0.1);
    this.elapsed += dt;

    // Loose fence bar pose: visibly crooked at rest, bends and shudders while tugged, hides when popped off.
    this.looseBarPivot.visible = !this.barDetached;
    if (!this.barDetached) {
      const tugPulse = this.tugging ? Math.sin(this.elapsed * 14) * 0.065 * (0.4 + this.tugProgress * 0.6) : 0;
      const rattleZ = this.tugging ? Math.sin(this.elapsed * 33) * 0.04 * (0.3 + this.tugProgress * 0.7) : 0;
      const idleCreak = Math.sin(this.elapsed * 2.1) * 0.01;
      this.looseBarPivot.rotation.x = -(0.15 + this.tugProgress * 0.48 + tugPulse + idleCreak);
      this.looseBarPivot.rotation.z = 0.05 + rattleZ;
    }

    // Spigot T-handle snaps smoothly between closed (0) and open (90 deg).
    const targetHandleY = this.spigotOpened ? Math.PI / 2 : 0;
    this.spigotHandlePivot.rotation.y += (targetHandleY - this.spigotHandlePivot.rotation.y) * Math.min(1, dt * 16);

    // Beer stream pressure: strong blast that sputters down in the last 1.5s.
    const flowing = this.beerFlowRemaining > 0;
    const pressure = flowing ? Math.min(1, this.beerFlowRemaining / 1.5) : 0;
    this.streamMesh.visible = flowing;
    this.streamFoamCore.visible = flowing;
    if (flowing) {
      const sputter = pressure < 1 ? 0.8 + 0.2 * Math.sin(this.elapsed * 28) : 1;
      const pulse = 1 + Math.sin(this.elapsed * 22) * 0.07;
      const length = (0.75 + 2.35 * pressure) * sputter;
      const thickness = (0.7 + 0.55 * pressure) * pulse;
      this.streamMesh.scale.set(thickness, thickness, length);
      this.streamFoamCore.scale.set(thickness * 0.72, thickness * 0.72, length * 0.92);
      this.emitParticles(dt, pressure);
    }

    // Expanding beer puddle.
    if (this.beerPoolProgress > 0.001) {
      this.puddleGroup.visible = true;
      const ease = 1 - (1 - this.beerPoolProgress) ** 2;
      const ripple = flowing ? 1 + Math.sin(this.elapsed * 8.5) * 0.025 : 1;
      const rx = (0.35 + 2.05 * ease) * ripple;
      const rz = (0.45 + 2.35 * ease) * ripple;
      this.puddleGroup.scale.set(rx, 1, rz);
      this.puddleFoamRim.rotation.y = this.elapsed * (flowing ? 0.14 : 0.02);
    } else {
      this.puddleGroup.visible = false;
    }

    this.stepParticles(dt);
  }

  private nextRand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 0xffffffff;
  }

  private emitParticles(dt: number, pressure: number): void {
    const rate = 42 + 65 * pressure;
    this.emitCarry += dt * rate;
    while (this.emitCarry >= 1) {
      this.emitCarry -= 1;
      const isFoam = this.nextRand() < 0.42;
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      p.active = true;
      p.foam = isFoam;
      p.life = 0;
      p.maxLife = isFoam ? 0.35 + this.nextRand() * 0.35 : 0.4 + this.nextRand() * 0.35;
      p.radius = isFoam ? 0.055 + this.nextRand() * 0.055 : 0.032 + this.nextRand() * 0.028;
      // Spawn either along the jet or splashing up from the impact zone on the paving.
      if (this.nextRand() < 0.55) {
        p.x = (this.nextRand() - 0.5) * 0.12;
        p.y = SPIGOT_Y - 0.03 + (this.nextRand() - 0.5) * 0.08;
        p.z = SPIGOT_NOZZLE_Z - 0.1 - this.nextRand() * 0.5;
        p.vx = (this.nextRand() - 0.5) * 1.4;
        p.vy = 0.25 + this.nextRand() * 0.85;
        p.vz = -(3.4 + 4.4 * pressure + this.nextRand() * 1.6);
      } else {
        const impactZ = SPIGOT_NOZZLE_Z - (1.0 + 1.8 * pressure) + (this.nextRand() - 0.5) * 0.85;
        p.x = (this.nextRand() - 0.5) * 0.9;
        p.y = 0.05;
        p.z = impactZ;
        p.vx = (this.nextRand() - 0.5) * 2.2;
        p.vy = 0.8 + this.nextRand() * 1.6 * pressure;
        p.vz = -0.8 + (this.nextRand() - 0.5) * 2.0;
      }
    }
  }

  private stepParticles(dt: number): void {
    let dropCount = 0;
    let foamCount = 0;
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy -= GRAVITY * dt * (p.foam ? 0.55 : 1);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.03) {
        p.y = 0.03;
        p.vy *= -0.25;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      const fade = 1 - p.life / p.maxLife;
      const s = p.radius * (0.4 + 0.8 * fade);
      this.dummyPos.set(p.x, p.y, p.z);
      this.dummyScale.set(s, s, s);
      this.dummyMatrix.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
      if (p.foam) {
        if (foamCount < MAX_FOAM_PUFFS) {
          this.foamMesh.setMatrixAt(foamCount, this.dummyMatrix);
          foamCount += 1;
        }
      } else if (dropCount < MAX_DROPLETS) {
        this.dropletMesh.setMatrixAt(dropCount, this.dummyMatrix);
        dropCount += 1;
      }
    }
    this.dropletMesh.count = dropCount;
    this.foamMesh.count = foamCount;
    if (dropCount > 0) this.dropletMesh.instanceMatrix.needsUpdate = true;
    if (foamCount > 0) this.foamMesh.instanceMatrix.needsUpdate = true;
  }
}
