import * as THREE from "three";
import { SPLASH_PAD_RADIUS } from "./plazaLevel.ts";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

const NOZZLE_COUNT = 12;
const PAVER_TOP_Y = 0.1075;
const PUDDLE_Y = PAVER_TOP_Y + 0.003;
const RIPPLE_Y = PAVER_TOP_Y + 0.007;
const NOZZLE_TOP_Y = 0.132;
const GRAVITY = 9.0;

const MAX_FOAM_PUFFS = NOZZLE_COUNT * 15;
const MAX_WHITE_DROPLETS = 180;
const MAX_AQUA_DROPLETS = 180;
const MAX_RIPPLES = 72;

const UP = new THREE.Vector3(0, 1, 0);

interface SplashJet {
  readonly x: number;
  readonly z: number;
  readonly baseHeight: number;
  readonly phase: number;
  readonly interval: number;
  readonly duration: number;
  readonly spinSpeed: number;
  readonly swayPhase: number;
  nextBurst: number;
  burstRemaining: number;
  currentHeight: number;
  pressure: number;
  dropCarry: number;
  puddleWetness: number;
}

interface WaterDroplet {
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
  bounced: boolean;
  aqua: boolean;
}

interface SplashRipple {
  active: boolean;
  x: number;
  z: number;
  age: number;
  duration: number;
  startRadius: number;
  endRadius: number;
}

function finishMesh(mesh: THREE.Mesh, castShadow = true, receiveShadow = true): THREE.Mesh {
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

function splashVariation(index: number, salt: number): number {
  const value = Math.sin((index + 1) * (12.9898 + salt * 78.233)) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * Builds an aerated fountain stream profile: slender at the nozzle, gently
 * widening as air mixes in, and rounding off into a soft dome rather than a
 * pointed spike. Normalized to unit height (y in [0, 1]).
 */
function createAeratedStreamGeometry(): THREE.LatheGeometry {
  const profile = [
    new THREE.Vector2(0.022, 0.0),
    new THREE.Vector2(0.023, 0.14),
    new THREE.Vector2(0.027, 0.34),
    new THREE.Vector2(0.032, 0.56),
    new THREE.Vector2(0.039, 0.76),
    new THREE.Vector2(0.043, 0.89),
    new THREE.Vector2(0.034, 0.965),
    new THREE.Vector2(0.017, 0.996),
    new THREE.Vector2(0.002, 1.0),
  ];
  return new THREE.LatheGeometry(profile, 10);
}

/**
 * Builds a soft, irregular puddle silhouette so wet patches around nozzles read
 * as natural splashed water rather than geometric circles.
 */
function createOrganicPuddleGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  const segments = 28;
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const r = 1
      + Math.sin(a * 3 + 0.4) * 0.11
      + Math.cos(a * 5 - 0.8) * 0.06
      + Math.sin(a * 2 + 1.5) * 0.08;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** Presentation-only splash pad animation; it has no gameplay or simulation state. */
export class SplashPadView extends THREE.Group {
  private readonly jets: SplashJet[] = [];
  private readonly droplets: WaterDroplet[] = [];
  private readonly ripples: SplashRipple[] = [];

  private readonly puddleMesh: THREE.InstancedMesh;
  private readonly streamMesh: THREE.InstancedMesh;
  private readonly foamMesh: THREE.InstancedMesh;
  private readonly whiteDropletMesh: THREE.InstancedMesh;
  private readonly aquaDropletMesh: THREE.InstancedMesh;
  private readonly rippleMesh: THREE.InstancedMesh;

  private readonly dummyMatrix = new THREE.Matrix4();
  private readonly dummyPos = new THREE.Vector3();
  private readonly dummyQuat = new THREE.Quaternion();
  private readonly dummyScale = new THREE.Vector3();
  private readonly dummyDir = new THREE.Vector3();
  private readonly yAxis = new THREE.Vector3(0, 1, 0);

  private active = true;
  private elapsed = 0;
  private rngState = 0x51a549ad;
  private dropletCursor = 0;
  private rippleCursor = 0;

  constructor() {
    super();
    this.name = "Splash pad";

    const border = finishMesh(new THREE.Mesh(
      new THREE.RingGeometry(SPLASH_PAD_RADIUS, SPLASH_PAD_RADIUS + 0.52, 64),
      toonMaterial(PALETTE.plaza.concrete, { side: THREE.DoubleSide }),
    ), false);
    border.rotation.x = -Math.PI / 2;
    border.position.y = 0.08;
    this.add(border);

    const surface = finishMesh(new THREE.Mesh(
      new THREE.CircleGeometry(SPLASH_PAD_RADIUS, 64),
      toonMaterial(PALETTE.stone.mid, { side: THREE.DoubleSide }),
    ), false);
    surface.rotation.x = -Math.PI / 2;
    surface.position.y = 0.06;
    this.add(surface);

    const paverGeometry = new THREE.BoxGeometry(0.95, 0.045, 0.62);
    const paverColors = [PALETTE.stone.light, PALETTE.stone.mid, PALETTE.stone.dark];
    const pavers = paverColors.map((color) => new THREE.InstancedMesh(
      paverGeometry,
      toonMaterial(color),
      180,
    ));
    const counts = paverColors.map(() => 0);
    const matrix = new THREE.Matrix4();
    for (let row = -7; row <= 7; row += 1) {
      for (let column = -7; column <= 7; column += 1) {
        const x = column * 1.02 + (row & 1 ? 0.51 : 0);
        const z = row * 0.66;
        if (Math.hypot(x, z) > SPLASH_PAD_RADIUS - 0.18) continue;
        const variant = ((row * 5 + column * 3 + 30) % paverColors.length + paverColors.length) % paverColors.length;
        matrix.makeTranslation(x, 0.085, z);
        pavers[variant].setMatrixAt(counts[variant], matrix);
        counts[variant] += 1;
      }
    }
    pavers.forEach((mesh, index) => {
      mesh.count = counts[index];
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.needsUpdate = true;
      this.add(mesh);
    });

    // Wet sheen puddles around active nozzles
    const puddleGeometry = createOrganicPuddleGeometry();
    this.puddleMesh = new THREE.InstancedMesh(
      puddleGeometry,
      toonMaterial(PALETTE.plaza.water, { transparent: true, opacity: 0.17, side: THREE.DoubleSide }),
      NOZZLE_COUNT,
    );
    this.puddleMesh.castShadow = false;
    this.puddleMesh.receiveShadow = true;
    this.puddleMesh.frustumCulled = false;
    this.puddleMesh.count = 0;
    this.add(this.puddleMesh);

    // Nozzle grates
    const nozzleMaterial = toonMaterial(PALETTE.plaza.iron);
    const nozzleGeometry = new THREE.CylinderGeometry(0.115, 0.115, 0.028, 12);
    for (let index = 0; index < NOZZLE_COUNT; index += 1) {
      const angle = index * Math.PI * 2 / NOZZLE_COUNT + (index % 2) * 0.12;
      const radius = index % 3 === 0 ? 3.15 : index % 3 === 1 ? 2.05 : 1.1;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      const nozzle = finishMesh(new THREE.Mesh(nozzleGeometry, nozzleMaterial), false);
      nozzle.position.set(x, 0.12, z);
      nozzle.userData.splashPadNozzle = true;
      this.add(nozzle);

      const phase = splashVariation(index, 0.31);
      const tallJet = index % 3 === 2 || index % 4 === 0;
      const duration = tallJet
        ? 1.55 + splashVariation(index, 1.91) * 1.05
        : 0.95 + splashVariation(index, 1.91) * 0.7;
      const pause = 0.75 + splashVariation(index, 1.17) * 1.95;
      this.jets.push({
        x,
        z,
        baseHeight: tallJet
          ? 1.05 + splashVariation(index, 0.73) * 0.55
          : 0.65 + splashVariation(index, 0.73) * 0.42,
        phase,
        interval: duration + pause,
        duration,
        spinSpeed: (index % 2 === 0 ? 1 : -1) * (4.2 + splashVariation(index, 2.3) * 2.4),
        swayPhase: splashVariation(index, 3.1) * Math.PI * 2,
        nextBurst: phase * (duration + pause) * 0.65,
        burstRemaining: 0,
        currentHeight: 0,
        pressure: 0,
        dropCarry: 0,
        puddleWetness: 0.55,
      });
    }

    // Instanced aerated water streams
    const streamGeometry = createAeratedStreamGeometry();
    this.streamMesh = new THREE.InstancedMesh(
      streamGeometry,
      toonMaterial(PALETTE.fountain.waterCascade, { transparent: true, opacity: 0.8 }),
      NOZZLE_COUNT,
    );
    this.streamMesh.castShadow = false;
    this.streamMesh.receiveShadow = false;
    this.streamMesh.frustumCulled = false;
    this.streamMesh.count = 0;
    this.add(this.streamMesh);

    // Instanced rising foam beads, frothy apex plumes, and nozzle eruption collars
    const puffGeometry = new THREE.IcosahedronGeometry(1, 1);
    this.foamMesh = new THREE.InstancedMesh(
      puffGeometry,
      toonMaterial(PALETTE.fountain.waterFoam, { transparent: true, opacity: 0.92 }),
      MAX_FOAM_PUFFS,
    );
    this.foamMesh.castShadow = false;
    this.foamMesh.receiveShadow = false;
    this.foamMesh.frustumCulled = false;
    this.foamMesh.count = 0;
    this.add(this.foamMesh);

    // Instanced ballistic water droplets (whitewater foam + light aqua)
    const dropletGeometry = new THREE.IcosahedronGeometry(1, 0);
    this.whiteDropletMesh = new THREE.InstancedMesh(
      dropletGeometry,
      toonMaterial(PALETTE.fountain.waterFoam, { transparent: true, opacity: 0.9 }),
      MAX_WHITE_DROPLETS,
    );
    this.whiteDropletMesh.castShadow = false;
    this.whiteDropletMesh.receiveShadow = false;
    this.whiteDropletMesh.frustumCulled = false;
    this.whiteDropletMesh.count = 0;
    this.add(this.whiteDropletMesh);

    this.aquaDropletMesh = new THREE.InstancedMesh(
      dropletGeometry,
      toonMaterial(PALETTE.plaza.waterLight, { transparent: true, opacity: 0.82 }),
      MAX_AQUA_DROPLETS,
    );
    this.aquaDropletMesh.castShadow = false;
    this.aquaDropletMesh.receiveShadow = false;
    this.aquaDropletMesh.frustumCulled = false;
    this.aquaDropletMesh.count = 0;
    this.add(this.aquaDropletMesh);

    // Instanced expanding surface splash ripples
    const rippleGeometry = new THREE.RingGeometry(0.89, 1.0, 20);
    rippleGeometry.rotateX(-Math.PI / 2);
    this.rippleMesh = new THREE.InstancedMesh(
      rippleGeometry,
      toonMaterial(PALETTE.fountain.waterFoam, { transparent: true, opacity: 0.5, side: THREE.DoubleSide }),
      MAX_RIPPLES,
    );
    this.rippleMesh.castShadow = false;
    this.rippleMesh.receiveShadow = false;
    this.rippleMesh.frustumCulled = false;
    this.rippleMesh.count = 0;
    this.add(this.rippleMesh);

    const totalDroplets = MAX_WHITE_DROPLETS + MAX_AQUA_DROPLETS;
    for (let i = 0; i < totalDroplets; i += 1) {
      this.droplets.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        radius: 0.025,
        life: 0,
        maxLife: 1,
        bounced: false,
        aqua: i % 2 === 1,
      });
    }
    for (let i = 0; i < MAX_RIPPLES; i += 1) {
      this.ripples.push({
        active: false,
        x: 0,
        z: 0,
        age: 0,
        duration: 0.5,
        startRadius: 0.05,
        endRadius: 0.28,
      });
    }

    // Pre-warm so the splash pad is already bubbling and arcing on the first frame.
    for (let step = 0; step < 30; step += 1) {
      this.update(0.05);
    }
  }

  private nextRand(): number {
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x >>> 0;
    return this.rngState / 0xffffffff;
  }

  private spawnDroplet(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    radius: number,
    bounced: boolean,
    aqua: boolean,
  ): void {
    const count = this.droplets.length;
    for (let attempt = 0; attempt < count; attempt += 1) {
      const idx = (this.dropletCursor + attempt) % count;
      const drop = this.droplets[idx];
      if (!drop.active) {
        drop.active = true;
        drop.x = x;
        drop.y = y;
        drop.z = z;
        drop.vx = vx;
        drop.vy = vy;
        drop.vz = vz;
        drop.radius = radius;
        drop.life = 0;
        drop.maxLife = 1.4;
        drop.bounced = bounced;
        drop.aqua = aqua;
        this.dropletCursor = (idx + 1) % count;
        return;
      }
    }
  }

  private spawnRipple(x: number, z: number, startRadius: number, endRadius: number, duration: number): void {
    const idx = this.rippleCursor;
    this.rippleCursor = (idx + 1) % this.ripples.length;
    const ripple = this.ripples[idx];
    ripple.active = true;
    ripple.x = x;
    ripple.z = z;
    ripple.age = 0;
    ripple.duration = duration;
    ripple.startRadius = startRadius;
    ripple.endRadius = endRadius;
  }

  update(delta: number): void {
    const dt = Math.min(Math.max(delta, 0), 0.1);
    if (dt <= 0) return;
    this.elapsed += dt;

    let streamCount = 0;
    let foamCount = 0;
    let puddleCount = 0;

    for (let index = 0; index < this.jets.length; index += 1) {
      const jet = this.jets[index];

      if (this.active) {
        jet.nextBurst -= dt;
        if (jet.nextBurst <= 0) {
          jet.nextBurst += jet.interval;
          jet.burstRemaining = jet.duration;
        }
        jet.puddleWetness = Math.min(1, jet.puddleWetness + dt * 0.35);
      } else {
        // Shut off valve pressure smoothly so active columns collapse naturally.
        jet.burstRemaining = Math.max(0, jet.burstRemaining - dt * 4.5);
        jet.puddleWetness = Math.max(0, jet.puddleWetness - dt * 0.16);
      }

      if (jet.burstRemaining > 0) {
        jet.burstRemaining = Math.max(0, jet.burstRemaining - dt);
        const progress = 1 - jet.burstRemaining / jet.duration;

        // Hydraulic pressure envelope: quick shoot-up, lively bubbling sustain, smooth drop-off.
        let envelope: number;
        if (progress < 0.14) {
          const t = progress / 0.14;
          envelope = 1 - (1 - t) * (1 - t);
        } else if (progress < 0.78) {
          envelope = 1;
        } else {
          const t = (progress - 0.78) / 0.22;
          envelope = Math.max(0, 1 - t * t);
        }

        const flutter = 1
          + Math.sin(this.elapsed * 9.5 + jet.phase * 11) * 0.055
          + Math.sin(this.elapsed * 16.2 + jet.phase * 7) * 0.03;

        jet.pressure = envelope;
        jet.currentHeight = Math.max(0, jet.baseHeight * envelope * flutter);
      } else {
        jet.pressure = Math.max(0, jet.pressure - dt * 6);
        jet.currentHeight = Math.max(0, jet.currentHeight - dt * 4.5);
      }

      // Wet sheen puddle under each nozzle
      if (jet.puddleWetness > 0.02) {
        const pulse = jet.pressure > 0.1 ? 1 + Math.sin(this.elapsed * 4 + jet.phase * 6) * 0.04 : 1;
        const r = (0.32 + 0.22 * jet.puddleWetness + 0.12 * jet.pressure) * pulse;
        this.dummyPos.set(jet.x, PUDDLE_Y, jet.z);
        this.dummyQuat.setFromAxisAngle(this.yAxis, jet.swayPhase);
        this.dummyScale.set(r, 1, r);
        this.dummyMatrix.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.puddleMesh.setMatrixAt(puddleCount, this.dummyMatrix);
        puddleCount += 1;
      }

      if (jet.currentHeight <= 0.04) continue;

      const h = jet.currentHeight;
      const swayX = Math.sin(this.elapsed * 5.2 + jet.swayPhase) * 0.014 * h;
      const swayZ = Math.cos(this.elapsed * 4.7 + jet.swayPhase * 1.3) * 0.014 * h;

      // 1. Slender aerated core stream
      const radialBreath = (0.85 + 0.25 * jet.pressure) * (0.94 + Math.sin(this.elapsed * 14 + jet.phase * 9) * 0.06);
      this.dummyPos.set(jet.x + swayX * 0.35, NOZZLE_TOP_Y, jet.z + swayZ * 0.35);
      this.dummyQuat.setFromAxisAngle(this.yAxis, this.elapsed * jet.spinSpeed + jet.phase * 6);
      this.dummyScale.set(radialBreath, h, radialBreath);
      this.dummyMatrix.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
      this.streamMesh.setMatrixAt(streamCount, this.dummyMatrix);
      streamCount += 1;

      // 2. Nozzle eruption foam collar (3 churning puffs right at the grate)
      for (let c = 0; c < 3 && foamCount < MAX_FOAM_PUFFS; c += 1) {
        const angle = this.elapsed * 3.4 + c * (Math.PI * 2 / 3) + jet.phase * 5;
        const offset = 0.042 + Math.sin(this.elapsed * 11 + c * 2.1) * 0.012;
        const puffR = (0.032 + 0.014 * jet.pressure) * (0.85 + Math.sin(this.elapsed * 13 + c * 1.7) * 0.15);
        this.dummyPos.set(
          jet.x + Math.cos(angle) * offset,
          NOZZLE_TOP_Y + 0.016,
          jet.z + Math.sin(angle) * offset,
        );
        this.dummyQuat.identity();
        this.dummyScale.set(puffR * 1.15, puffR * 0.62, puffR * 1.15);
        this.dummyMatrix.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.foamMesh.setMatrixAt(foamCount, this.dummyMatrix);
        foamCount += 1;
      }

      // 3. Rising aerated foam beads traveling up the water column
      const beadCount = 6;
      const travelSpeed = 2.6 + jet.baseHeight * 0.7;
      for (let b = 0; b < beadCount && foamCount < MAX_FOAM_PUFFS; b += 1) {
        const u = (this.elapsed * travelSpeed + b / beadCount + jet.phase) % 1;
        const by = NOZZLE_TOP_Y + u * h * 0.94;
        const spiral = u * 5.0 + b * 1.9 + jet.phase * 8;
        const radial = (0.016 + u * 0.024) * radialBreath;
        const size = (0.019 + u * 0.018) * (0.65 + 0.35 * jet.pressure);
        this.dummyPos.set(
          jet.x + swayX * u + Math.cos(spiral) * radial,
          by,
          jet.z + swayZ * u + Math.sin(spiral) * radial,
        );
        this.dummyQuat.identity();
        this.dummyScale.set(size * 0.85, size * 1.75, size * 0.85);
        this.dummyMatrix.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.foamMesh.setMatrixAt(foamCount, this.dummyMatrix);
        foamCount += 1;
      }

      // 4. Frothy blossoming crown / plume at the apex of the jet
      const crownCount = 5;
      for (let k = 0; k < crownCount && foamCount < MAX_FOAM_PUFFS; k += 1) {
        const angle = k * (Math.PI * 2 / crownCount) + this.elapsed * (1.8 + (k % 2) * 0.7) + jet.phase * 4;
        const bob = Math.sin(this.elapsed * 12.5 + k * 1.4 + jet.phase * 7);
        const spread = (0.036 + 0.042 * jet.pressure) * (0.85 + 0.25 * bob);
        const puffR = (0.032 + 0.022 * jet.pressure) * (0.86 + 0.2 * Math.cos(this.elapsed * 10 + k * 2.2));
        this.dummyPos.set(
          jet.x + swayX + Math.cos(angle) * spread,
          NOZZLE_TOP_Y + h * (0.93 + 0.07 * bob),
          jet.z + swayZ + Math.sin(angle) * spread,
        );
        this.dummyQuat.identity();
        this.dummyScale.set(puffR * 1.15, puffR * 0.95, puffR * 1.15);
        this.dummyMatrix.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
        this.foamMesh.setMatrixAt(foamCount, this.dummyMatrix);
        foamCount += 1;
      }

      // 5. Spawn ballistic water droplets arcing out from the plume
      if (jet.pressure > 0.22) {
        const spawnRate = 26 + jet.baseHeight * 11;
        jet.dropCarry += dt * spawnRate * jet.pressure;
        while (jet.dropCarry >= 1) {
          jet.dropCarry -= 1;
          const az = this.nextRand() * Math.PI * 2;
          const radialSpeed = (0.3 + this.nextRand() * 0.78) * (0.75 + jet.baseHeight * 0.28);
          const upSpeed = (0.6 + this.nextRand() * 1.45) * (0.75 + jet.baseHeight * 0.25);
          const launchFraction = 0.72 + this.nextRand() * 0.28;
          const radius = 0.018 + this.nextRand() * 0.016;
          this.spawnDroplet(
            jet.x + swayX + Math.cos(az) * 0.035,
            NOZZLE_TOP_Y + h * launchFraction,
            jet.z + swayZ + Math.sin(az) * 0.035,
            Math.cos(az) * radialSpeed,
            upSpeed,
            Math.sin(az) * radialSpeed,
            radius,
            false,
            this.nextRand() < 0.48,
          );
        }
      }
    }

    // Integrate ballistic droplets & stretch along velocity vector
    let whiteCount = 0;
    let aquaCount = 0;
    for (let i = 0; i < this.droplets.length; i += 1) {
      const drop = this.droplets[i];
      if (!drop.active) continue;

      drop.life += dt;
      drop.vy -= GRAVITY * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.z += drop.vz * dt;

      if (drop.y <= PAVER_TOP_Y + 0.008 && drop.vy < 0) {
        drop.active = false;
        // Keep splash ripples inside the splash pad pavers.
        if (Math.hypot(drop.x, drop.z) < SPLASH_PAD_RADIUS - 0.25) {
          if (!drop.bounced && this.nextRand() < 0.45) {
            this.spawnRipple(
              drop.x,
              drop.z,
              0.04,
              0.18 + this.nextRand() * 0.14,
              0.38 + this.nextRand() * 0.24,
            );
          }
          // Tiny secondary splash bounce on stone
          if (!drop.bounced && this.nextRand() < 0.26) {
            const az = this.nextRand() * Math.PI * 2;
            const vr = 0.22 + this.nextRand() * 0.36;
            this.spawnDroplet(
              drop.x,
              PAVER_TOP_Y + 0.015,
              drop.z,
              Math.cos(az) * vr,
              0.45 + this.nextRand() * 0.48,
              Math.sin(az) * vr,
              0.014 + this.nextRand() * 0.007,
              true,
              false,
            );
          }
        }
        continue;
      }

      if (drop.life >= drop.maxLife) {
        drop.active = false;
        continue;
      }

      const speed = Math.hypot(drop.vx, drop.vy, drop.vz);
      this.dummyPos.set(drop.x, drop.y, drop.z);
      if (speed > 0.05) {
        this.dummyDir.set(drop.vx / speed, drop.vy / speed, drop.vz / speed);
        // Guard against anti-parallel vector to UP (-Y) where setFromUnitVectors is well-defined
        // in Three.js, and clamp stretch so droplets stay readable.
        this.dummyQuat.setFromUnitVectors(UP, this.dummyDir);
      } else {
        this.dummyQuat.identity();
      }
      const stretch = 1.15 + Math.min(speed * 0.34, 1.45);
      const r = drop.radius;
      this.dummyScale.set(r * 0.82, r * stretch, r * 0.82);
      this.dummyMatrix.compose(this.dummyPos, this.dummyQuat, this.dummyScale);

      if (drop.aqua) {
        if (aquaCount < MAX_AQUA_DROPLETS) {
          this.aquaDropletMesh.setMatrixAt(aquaCount, this.dummyMatrix);
          aquaCount += 1;
        }
      } else if (whiteCount < MAX_WHITE_DROPLETS) {
        this.whiteDropletMesh.setMatrixAt(whiteCount, this.dummyMatrix);
        whiteCount += 1;
      }
    }

    // Update expanding surface splash ripples
    let rippleCount = 0;
    for (let i = 0; i < this.ripples.length; i += 1) {
      const ripple = this.ripples[i];
      if (!ripple.active) continue;
      ripple.age += dt;
      if (ripple.age >= ripple.duration) {
        ripple.active = false;
        continue;
      }
      const t = ripple.age / ripple.duration;
      const eased = 1 - (1 - t) * (1 - t);
      const radius = ripple.startRadius + (ripple.endRadius - ripple.startRadius) * eased;
      // Gently hide right before disappearing so it doesn't linger at max radius.
      if (t > 0.9) continue;
      this.dummyPos.set(ripple.x, RIPPLE_Y, ripple.z);
      this.dummyQuat.identity();
      this.dummyScale.set(radius, 1, radius);
      this.dummyMatrix.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
      this.rippleMesh.setMatrixAt(rippleCount, this.dummyMatrix);
      rippleCount += 1;
    }

    this.puddleMesh.count = puddleCount;
    this.puddleMesh.instanceMatrix.needsUpdate = true;

    this.streamMesh.count = streamCount;
    this.streamMesh.instanceMatrix.needsUpdate = true;

    this.foamMesh.count = foamCount;
    this.foamMesh.instanceMatrix.needsUpdate = true;

    this.whiteDropletMesh.count = whiteCount;
    this.whiteDropletMesh.instanceMatrix.needsUpdate = true;

    this.aquaDropletMesh.count = aquaCount;
    this.aquaDropletMesh.instanceMatrix.needsUpdate = true;

    this.rippleMesh.count = rippleCount;
    this.rippleMesh.instanceMatrix.needsUpdate = true;
  }

  setActive(active: boolean): void {
    if (this.active === active) return;
    this.active = active;
    if (active) {
      for (const jet of this.jets) {
        jet.nextBurst = Math.min(jet.nextBurst, 0.14 + jet.phase * 0.45);
      }
    }
  }
}
