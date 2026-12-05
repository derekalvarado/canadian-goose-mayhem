import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

/**
 * Long pointed Old Town plaza planter (~30 ft × 10 ft = 9.2 m × 3.04 m):
 * elongated hexagonal concrete walls with a warm sandstone slab coping,
 * packed tightly with layered ornamental fountain grasses, broad-leaf foliage
 * rosettes, crimson canna spikes, magenta/pink/coral impatiens drifts, and a
 * trailing blue-violet border hugging the stone edge.
 *
 * Grounded at y = 0, centered at (0, 0, 0), long axis along X.
 */

const C = PALETTE.pointedPlanter;

/** Overall footprint dimensions (meters): ~30.2 ft long × ~10.0 ft wide. */
export const POINTED_PLANTER_HALF_LENGTH = 4.6;
export const POINTED_PLANTER_HALF_WIDTH = 1.52;
export const POINTED_PLANTER_STRAIGHT_HALF = 2.95;

const FOOTING_H = 0.05;
const WALL_H = 0.43;
const REVEAL_H = 0.03;
const CAP_Y = FOOTING_H + WALL_H + REVEAL_H; // 0.51 m
const CAP_H = 0.09; // top of sandstone cap at 0.60 m
const CAP_OUTSET = 0.06;
const CAP_INSET = 0.24;
const SOIL_BASE_Y = 0.49;

type P2 = readonly [number, number];

/** Counter-clockwise XZ vertices of the outer concrete wall. */
const WALL_VERTICES: readonly P2[] = [
  [-POINTED_PLANTER_HALF_LENGTH, 0],
  [-POINTED_PLANTER_STRAIGHT_HALF, POINTED_PLANTER_HALF_WIDTH],
  [POINTED_PLANTER_STRAIGHT_HALF, POINTED_PLANTER_HALF_WIDTH],
  [POINTED_PLANTER_HALF_LENGTH, 0],
  [POINTED_PLANTER_STRAIGHT_HALF, -POINTED_PLANTER_HALF_WIDTH],
  [-POINTED_PLANTER_STRAIGHT_HALF, -POINTED_PLANTER_HALF_WIDTH],
];

/** Deterministic PRNG so the plantings are lush and organic yet identical every load. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Offsets a convex CCW XZ polygon outward by `offset` (negative = inward). */
function offsetPolygon(pts: readonly P2[], offset: number): P2[] {
  const n = pts.length;
  const normals: P2[] = [];
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % n];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    // For CCW in (x, -z) / CW in (x, z) check:
    // Edge 0: (-4.6, 0) -> (-2.95, 1.52) has dx > 0, dz > 0; outward normal is (-dz, dx) = (-1.52, 1.65) -> (-x, +z) YES!
    normals.push([-dz / len, dx / len]);
  }
  const out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = (i + n - 1) % n;
    const [n0x, n0z] = normals[prev];
    const [n1x, n1z] = normals[i];
    // Intersect lines shifted along n0 and n1 from vertex pts[i]:
    // (p - v) · n0 = offset, (p - v) · n1 = offset
    const det = n0x * n1z - n0z * n1x;
    const dx = ((n1z - n0z) * offset) / det;
    const dz = ((n0x - n1x) * offset) / det;
    out.push([pts[i][0] + dx, pts[i][1] + dz]);
  }
  return out;
}

/** Exact inward distance from the outer concrete wall polygon (positive inside). */
function inwardDistance(x: number, z: number): number {
  let minD = Infinity;
  const n = WALL_VERTICES.length;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = WALL_VERTICES[i];
    const [x1, z1] = WALL_VERTICES[(i + 1) % n];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    // Inward normal is (dz/len, -dx/len)
    const d = ((x - x0) * dz - (z - z0) * dx) / len;
    if (d < minD) minD = d;
  }
  return minD;
}

/** Soil surface height at (x, z), gently mounded toward the center spine. */
function soilY(x: number, z: number): number {
  const d = Math.max(0, inwardDistance(x, z) - CAP_INSET);
  const centerFactor = Math.min(1, d / 1.1);
  return SOIL_BASE_Y + centerFactor * 0.11;
}

/** Builds a Three.js Shape in XY from XZ points (mapped as (x, -z) for rotation.x = -PI/2). */
function shapeFromXZ(pts: readonly P2[]): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], -pts[i][1]);
  shape.closePath();
  return shape;
}

function extrudePolygon(
  pts: readonly P2[],
  height: number,
  yBottom: number,
  material: THREE.Material,
  bevel?: { thickness: number; size: number },
): THREE.Mesh {
  const geo = new THREE.ExtrudeGeometry(shapeFromXZ(pts), {
    depth: bevel ? Math.max(0.01, height - bevel.thickness * 2) : height,
    bevelEnabled: Boolean(bevel),
    bevelThickness: bevel?.thickness ?? 0,
    bevelSize: bevel?.size ?? 0,
    bevelSegments: 1,
    curveSegments: 1,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = yBottom + (bevel ? bevel.thickness : 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Shared curved tapering grass blade geometry rising along +Y and arching toward +Z. */
function createGrassBladeGeometry(height: number, baseWidth: number, arch: number): THREE.BufferGeometry {
  const segments = 4;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const y = height * Math.sin(t * Math.PI * 0.56);
    const z = arch * t * t;
    const halfW = baseWidth * 0.5 * Math.pow(1 - t, 0.85);
    if (i < segments) {
      positions.push(-halfW, y, z, halfW, y, z);
    } else {
      // Single pointed tip vertex
      positions.push(0, y, z);
    }
  }
  for (let i = 0; i < segments - 1; i++) {
    const r0 = i * 2;
    const r1 = (i + 1) * 2;
    indices.push(r0, r0 + 1, r1, r0 + 1, r1 + 1, r1);
  }
  const lastRow = (segments - 1) * 2;
  const tip = segments * 2;
  indices.push(lastRow, lastRow + 1, tip);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Shared sculpted cupped broad leaf geometry extending along +Z with a midrib V-fold. */
function createLeafGeometry(length: number, width: number, arch: number, cup: number): THREE.BufferGeometry {
  // 0: stem base, 1/2/3: lower left/mid/right, 4/5/6: upper left/mid/right, 7: pointed tip
  const hw1 = width * 0.46;
  const hw2 = width * 0.38;
  const positions = new Float32Array([
    0, 0, 0,
    -hw1, cup + arch * 0.35, length * 0.34,
    0, arch * 0.42, length * 0.36,
    hw1, cup + arch * 0.35, length * 0.34,
    -hw2, cup * 0.7 + arch * 0.32, length * 0.72,
    0, arch * 0.38, length * 0.74,
    hw2, cup * 0.7 + arch * 0.32, length * 0.72,
    0, -arch * 0.12, length,
  ]);
  const indices = [
    0, 2, 1, 0, 3, 2,
    1, 2, 4, 2, 5, 4,
    2, 3, 5, 3, 6, 5,
    4, 5, 7, 5, 6, 7,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Shared cupped flower petal geometry extending along +Z. */
function createPetalGeometry(length: number, width: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const positions = new Float32Array([
    0, 0, 0,
    -hw, 0.008, length * 0.55,
    0, 0.003, length * 0.52,
    hw, 0.008, length * 0.55,
    -hw * 0.55, 0.012, length * 0.92,
    0, 0.008, length,
    hw * 0.55, 0.012, length * 0.92,
  ]);
  const indices = [
    0, 2, 1, 0, 3, 2,
    1, 2, 4, 2, 5, 4,
    2, 3, 5, 3, 6, 5,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Shared geometries built once and reused across every planter instance. */
const SHARED_GEOS = {
  grassTall: createGrassBladeGeometry(0.95, 0.052, 0.44),
  grassMid: createGrassBladeGeometry(0.68, 0.044, 0.32),
  plumeStalk: createGrassBladeGeometry(1.12, 0.022, 0.36),
  plumeHead: new THREE.ConeGeometry(0.036, 0.22, 5),
  leafBroad: createLeafGeometry(0.32, 0.18, 0.08, 0.024),
  leafCanna: createLeafGeometry(0.56, 0.21, 0.11, 0.03),
  leafSmall: createLeafGeometry(0.18, 0.11, 0.045, 0.014),
  moundCore: new THREE.IcosahedronGeometry(1, 1),
  petal: createPetalGeometry(0.058, 0.048),
  petalSmall: createPetalGeometry(0.034, 0.028),
  flowerCenter: new THREE.SphereGeometry(0.016, 6, 4),
  spikeStem: new THREE.CylinderGeometry(0.011, 0.016, 0.62, 5),
  spikeFloret: new THREE.ConeGeometry(0.046, 0.095, 5),
};

export function createPointedPlanter(): THREE.Group {
  const g = new THREE.Group();
  g.name = "Pointed plaza planter";

  const rand = mulberry32(4172026);

  // Materials (double-sided for thin leaves/blades/petals so staticMeshBake groups cleanly).
  const matConcrete = toonMaterial(C.concreteWall);
  const matConcreteShade = toonMaterial(C.concreteShade);
  const matConcreteJoint = toonMaterial(C.concreteJoint);
  const matCaps = [toonMaterial(C.capMain), toonMaterial(C.capWarm), toonMaterial(C.capShade)];
  const matSoil = toonMaterial(C.soil);

  const matFoliageDeep = toonMaterial(C.foliageDeep, { side: THREE.DoubleSide });
  const matFoliageMid = toonMaterial(C.foliageMid, { side: THREE.DoubleSide });
  const matFoliageBright = toonMaterial(C.foliageBright, { side: THREE.DoubleSide });
  const matFoliageSage = toonMaterial(C.foliageSage, { side: THREE.DoubleSide });
  const matFoliageSolidDeep = toonMaterial(C.foliageDeep);
  const matFoliageSolidMid = toonMaterial(C.foliageMid);

  const matGrassDark = toonMaterial(C.grassDark, { side: THREE.DoubleSide });
  const matGrassMid = toonMaterial(C.grassMid, { side: THREE.DoubleSide });
  const matGrassTip = toonMaterial(C.grassTip, { side: THREE.DoubleSide });
  const matPlume = toonMaterial(C.plume);

  const matMagenta = toonMaterial(C.flowerMagenta, { side: THREE.DoubleSide });
  const matPink = toonMaterial(C.flowerPink, { side: THREE.DoubleSide });
  const matCoral = toonMaterial(C.flowerCoral, { side: THREE.DoubleSide });
  const matCrimson = toonMaterial(C.flowerCrimson);
  const matBlue = toonMaterial(C.flowerBlue, { side: THREE.DoubleSide });
  const matCenter = toonMaterial(C.flowerCenter);

  // ── 1. Concrete base, walls, shadow reveal, and expansion joints ───────────
  const footingPoly = offsetPolygon(WALL_VERTICES, -0.025);
  g.add(extrudePolygon(footingPoly, FOOTING_H, 0, matConcreteShade));
  g.add(extrudePolygon(WALL_VERTICES, WALL_H, FOOTING_H, matConcrete));
  g.add(extrudePolygon(footingPoly, REVEAL_H, FOOTING_H + WALL_H, matConcreteShade));

  // Subtle vertical expansion joint lines on the long concrete walls.
  const jointGeo = new THREE.BoxGeometry(0.018, WALL_H - 0.02, 0.012);
  for (const side of [-1, 1]) {
    for (const x of [-1.95, -0.65, 0.65, 1.95]) {
      const joint = new THREE.Mesh(jointGeo, matConcreteJoint);
      joint.position.set(x, FOOTING_H + WALL_H * 0.5, side * (POINTED_PLANTER_HALF_WIDTH + 0.002));
      g.add(joint);
    }
  }

  // ── 2. Segmented sandstone coping slabs around all 6 edges ─────────────────
  const capOuter = offsetPolygon(WALL_VERTICES, CAP_OUTSET);
  const capInner = offsetPolygon(WALL_VERTICES, -CAP_INSET);

  let slabIdx = 0;
  for (let i = 0; i < WALL_VERTICES.length; i++) {
    const next = (i + 1) % WALL_VERTICES.length;
    const oA = capOuter[i];
    const oB = capOuter[next];
    const iA = capInner[i];
    const iB = capInner[next];
    const edgeLen = Math.hypot(oB[0] - oA[0], oB[1] - oA[1]);
    const slabs = Math.max(3, Math.round(edgeLen / 0.78));
    // Metric half-gap that clears the 0.007 m extrude bevel with zero slab overlap at corners or joints.
    const halfGapU = 0.015 / edgeLen;

    for (let s = 0; s < slabs; s++) {
      const t0 = s / slabs + halfGapU;
      const t1 = (s + 1) / slabs - halfGapU;
      const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const quad: readonly P2[] = [
        lerp2(oA, oB, t0),
        lerp2(oA, oB, t1),
        lerp2(iA, iB, t1),
        lerp2(iA, iB, t0),
      ];
      const mat = matCaps[(slabIdx + Math.floor(rand() * 2)) % matCaps.length];
      slabIdx++;
      g.add(extrudePolygon(quad, CAP_H, CAP_Y, mat, { thickness: 0.01, size: 0.007 }));
    }
  }

  // ── 3. Soil bed (slightly recessed below coping top, gently mounded) ───────
  const soilPoly = offsetPolygon(WALL_VERTICES, -(CAP_INSET - 0.02));
  g.add(extrudePolygon(soilPoly, 0.08, SOIL_BASE_Y - 0.06, matSoil));

  // Inner slightly raised mulch mound along the center spine so plants sit high & full.
  const innerMoundPoly = offsetPolygon(WALL_VERTICES, -0.68);
  g.add(extrudePolygon(innerMoundPoly, 0.09, SOIL_BASE_Y, matSoil, { thickness: 0.03, size: 0.08 }));

  // ── 4. Botanical builders ──────────────────────────────────────────────────

  /** Adds a 5-petal cupped flower blossom at (x, y, z) facing slightly outward/upward. */
  function addBlossom(
    x: number,
    y: number,
    z: number,
    petalMat: THREE.Material,
    scale: number,
    tiltX: number,
    tiltZ: number,
    small = false,
  ): void {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.set(tiltX, rand() * Math.PI * 2, tiltZ);
    holder.scale.setScalar(scale);

    const petalGeo = small ? SHARED_GEOS.petalSmall : SHARED_GEOS.petal;
    const count = small ? 4 : 5;
    for (let p = 0; p < count; p++) {
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.rotation.y = (p / count) * Math.PI * 2 + (rand() - 0.5) * 0.16;
      petal.rotation.x = -0.18 - rand() * 0.14;
      holder.add(petal);
    }
    if (!small) {
      const center = new THREE.Mesh(SHARED_GEOS.flowerCenter, matCenter);
      center.position.y = 0.012;
      holder.add(center);
    }
    g.add(holder);
  }

  /** Adds a dense, layered leafy rosette mound with real sculpted leaves. */
  function addLeafyClump(
    x: number,
    z: number,
    radius: number,
    height: number,
    leafCount: number,
    small = false,
  ): number {
    const baseY = soilY(x, z);
    // Compact recessed foliage core tucked beneath the sculpted leaves so soil never peeks through.
    const core = new THREE.Mesh(
      SHARED_GEOS.moundCore,
      rand() > 0.45 ? matFoliageSolidDeep : matFoliageSolidMid,
    );
    core.position.set(x, baseY + height * 0.32, z);
    core.scale.set(radius * 0.72, height * 0.44, radius * 0.72);
    core.rotation.y = rand() * Math.PI * 2;
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);

    const leafGeo = small ? SHARED_GEOS.leafSmall : SHARED_GEOS.leafBroad;
    const leafMats = small
      ? [matFoliageSage, matFoliageMid, matFoliageDeep]
      : [matFoliageDeep, matFoliageMid, matFoliageBright];

    for (let i = 0; i < leafCount; i++) {
      const tier = i / leafCount; // 0 = lower outer ring, 1 = upper crown
      const yaw = i * 2.39996 + rand() * 0.45; // golden angle for natural rosette
      const mat = tier < 0.35 ? leafMats[0] : tier < 0.75 ? leafMats[1] : leafMats[2];
      const leaf = new THREE.Mesh(leafGeo, mat);
      const rOff = radius * (0.34 - tier * 0.24);
      leaf.position.set(
        x + Math.sin(yaw) * rOff,
        baseY + height * (0.24 + tier * 0.62),
        z + Math.cos(yaw) * rOff,
      );
      leaf.rotation.order = "YXZ";
      leaf.rotation.y = yaw;
      leaf.rotation.x = 0.32 - tier * 0.82 + (rand() - 0.5) * 0.2;
      const s = (0.88 + rand() * 0.44) * (radius / (small ? 0.24 : 0.4));
      leaf.scale.set(s, s, s);
      g.add(leaf);
    }
    return baseY + height;
  }

  /** Adds a lush arching ornamental fountain grass tuft with wispy seed plumes. */
  function addFountainGrass(x: number, z: number, scale: number): void {
    const baseY = soilY(x, z) - 0.02;
    const bladeCount = 26;
    const grassMats = [matGrassDark, matGrassMid, matGrassMid, matGrassTip];

    for (let i = 0; i < bladeCount; i++) {
      const inner = i < 10;
      const yaw = (i / bladeCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const mat = inner ? matGrassDark : grassMats[Math.floor(rand() * grassMats.length)];
      const blade = new THREE.Mesh(inner ? SHARED_GEOS.grassMid : SHARED_GEOS.grassTall, mat);
      const r = (inner ? 0.05 : 0.13) * scale * rand();
      blade.position.set(x + Math.sin(yaw) * r, baseY, z + Math.cos(yaw) * r);
      blade.rotation.order = "YXZ";
      blade.rotation.y = yaw;
      blade.rotation.x = (inner ? 0.06 : 0.22) + rand() * 0.24;
      const s = scale * (0.78 + rand() * 0.4);
      blade.scale.set(s, s * (0.85 + rand() * 0.3), s);
      blade.castShadow = !inner;
      g.add(blade);
    }

    // 4 feathery golden-tan seed plumes arching above the grass crown.
    for (let p = 0; p < 4; p++) {
      const yaw = (p / 4) * Math.PI * 2 + rand() * 0.8;
      const s = scale * (0.88 + rand() * 0.24);
      const stalk = new THREE.Mesh(SHARED_GEOS.plumeStalk, matGrassTip);
      stalk.position.set(x, baseY, z);
      stalk.rotation.order = "YXZ";
      stalk.rotation.y = yaw;
      stalk.rotation.x = 0.14 + rand() * 0.15;
      stalk.scale.setScalar(s);
      g.add(stalk);

      // Tip of stalk sits roughly at (0, 1.09, 0.36) in local coords.
      const plume = new THREE.Mesh(SHARED_GEOS.plumeHead, matPlume);
      const tipLocal = new THREE.Vector3(0, 1.06 * s, 0.35 * s).applyEuler(stalk.rotation);
      plume.position.set(x + tipLocal.x, baseY + tipLocal.y, z + tipLocal.z);
      plume.rotation.order = "YXZ";
      plume.rotation.y = yaw;
      plume.rotation.x = 0.55 + rand() * 0.25;
      plume.scale.setScalar(scale * 0.95);
      g.add(plume);
    }
  }

  /** Adds a tall crimson canna/salvia flower clump with upright broad leaves. */
  function addCrimsonCanna(x: number, z: number, scale: number): void {
    const baseY = soilY(x, z);
    // Upright broad canna leaves
    for (let i = 0; i < 6; i++) {
      const yaw = (i / 6) * Math.PI * 2 + rand() * 0.4;
      const leaf = new THREE.Mesh(SHARED_GEOS.leafCanna, i % 2 === 0 ? matFoliageDeep : matFoliageMid);
      leaf.position.set(x, baseY + 0.04, z);
      leaf.rotation.order = "YXZ";
      leaf.rotation.y = yaw;
      leaf.rotation.x = -0.78 + rand() * 0.28;
      leaf.scale.setScalar(scale * (0.8 + rand() * 0.28));
      leaf.castShadow = true;
      g.add(leaf);
    }
    // 2–3 crimson flower spikes
    const spikes = 2 + (rand() > 0.45 ? 1 : 0);
    for (let s = 0; s < spikes; s++) {
      const ox = (rand() - 0.5) * 0.2;
      const oz = (rand() - 0.5) * 0.2;
      const h = (0.58 + rand() * 0.22) * scale;
      const stem = new THREE.Mesh(SHARED_GEOS.spikeStem, matFoliageDeep);
      stem.position.set(x + ox, baseY + h * 0.5, z + oz);
      stem.scale.set(1, h / 0.62, 1);
      g.add(stem);

      for (let f = 0; f < 6; f++) {
        const fy = baseY + h * (0.62 + (f / 5) * 0.46);
        const yaw = f * 2.2 + rand() * 0.5;
        const floret = new THREE.Mesh(SHARED_GEOS.spikeFloret, matCrimson);
        floret.position.set(x + ox + Math.sin(yaw) * 0.045, fy, z + oz + Math.cos(yaw) * 0.045);
        floret.rotation.order = "YXZ";
        floret.rotation.y = yaw;
        floret.rotation.x = 0.55;
        floret.scale.setScalar(scale * (1.05 - f * 0.08));
        g.add(floret);
      }
    }
  }

  // ── 5. Populate the planter in lush, tightly packed layers ─────────────────

  // Layer A: Tall ornamental fountain grasses along the central spine.
  const grassSpots: readonly [number, number, number][] = [
    [-2.65, 0.08, 0.88],
    [-1.45, -0.16, 1.05],
    [-0.15, 0.14, 1.18],
    [1.15, -0.1, 1.12],
    [2.35, 0.12, 0.92],
    [-3.45, -0.02, 0.68],
    [3.35, 0.02, 0.72],
  ];
  for (const [gx, gz, gs] of grassSpots) addFountainGrass(gx, gz, gs);

  // Layer B: Bold crimson canna/salvia focal clusters tucked beside the grasses.
  const cannaSpots: readonly [number, number, number][] = [
    [-2.05, -0.35, 0.95],
    [-0.78, 0.42, 1.02],
    [0.52, -0.42, 1.05],
    [1.82, 0.36, 0.96],
    [2.85, -0.22, 0.84],
  ];
  for (const [cx, cz, cs] of cannaSpots) addCrimsonCanna(cx, cz, cs);

  // Layer C: Dense billowing mid-layer foliage mounds & vibrant impatiens flower drifts.
  // Walk a tight jittered hex grid across the entire interior bed so there are NO bare gaps.
  const stepX = 0.52;
  const stepZ = 0.46;
  let row = 0;
  for (let z = -1.2; z <= 1.21; z += stepZ) {
    row++;
    const xShift = (row % 2) * (stepX * 0.5);
    for (let x = -4.2 + xShift; x <= 4.2; x += stepX) {
      const px = x + (rand() - 0.5) * 0.16;
      const pz = z + (rand() - 0.5) * 0.14;
      const d = inwardDistance(px, pz);
      if (d < CAP_INSET + 0.16) continue;

      const isOuter = d < CAP_INSET + 0.55;
      const radius = isOuter ? 0.34 + rand() * 0.09 : 0.42 + rand() * 0.11;
      const height = isOuter ? 0.24 + rand() * 0.1 : 0.34 + rand() * 0.14;
      const topY = addLeafyClump(px, pz, radius, height, isOuter ? 12 : 14, false);

      // Color drifts: smooth waves of magenta, coral-orange, and soft pink blossoms.
      const wave = Math.sin(px * 0.85 + pz * 0.9);
      const driftMat =
        wave > 0.32 ? matMagenta
          : wave < -0.28 ? matCoral
            : matPink;
      const altMat = wave > 0 ? matCoral : matMagenta;

      const blossomCount = isOuter ? 7 : 6;
      for (let b = 0; b < blossomCount; b++) {
        const ang = (b / blossomCount) * Math.PI * 2 + rand() * 0.9;
        const br = radius * (0.14 + rand() * 0.62);
        const bx = px + Math.cos(ang) * br;
        const bz = pz + Math.sin(ang) * br;
        const by = topY - (br / radius) * height * 0.36 + 0.025 + rand() * 0.045;
        const mat = rand() > 0.28 ? driftMat : altMat;
        addBlossom(
          bx,
          by,
          bz,
          mat,
          1.05 + rand() * 0.48,
          (rand() - 0.5) * 0.55,
          (rand() - 0.5) * 0.55,
        );
      }
    }
  }

  // Layer D: Tight edging & spilling border hugging every edge of the sandstone coping
  // (including all the way into both pointed tips), dotted with blue-violet lobelia & pink/coral.
  for (let i = 0; i < WALL_VERTICES.length; i++) {
    const next = (i + 1) % WALL_VERTICES.length;
    const [x0, z0] = capInner[i];
    const [x1, z1] = capInner[next];
    const edgeLen = Math.hypot(x1 - x0, z1 - z0);
    const dx = (x1 - x0) / edgeLen;
    const dz = (z1 - z0) / edgeLen;
    // Inward normal from inner coping edge into soil
    const inX = dz;
    const inZ = -dx;
    const tufts = Math.max(4, Math.round(edgeLen / 0.38));

    for (let t = 0; t < tufts; t++) {
      const u = (t + 0.5) / tufts;
      const ex = x0 + (x1 - x0) * u + inX * (0.11 + rand() * 0.08);
      const ez = z0 + (z1 - z0) * u + inZ * (0.11 + rand() * 0.08);
      const topY = addLeafyClump(ex, ez, 0.22 + rand() * 0.06, 0.16 + rand() * 0.06, 7, true);

      // A couple of leaves gently draping outward over the inner sandstone lip
      for (let spill = 0; spill < 2; spill++) {
        const leaf = new THREE.Mesh(SHARED_GEOS.leafSmall, spill === 0 ? matFoliageSage : matFoliageMid);
        leaf.position.set(
          ex - inX * 0.08 + (rand() - 0.5) * 0.1,
          CAP_Y + CAP_H + 0.015,
          ez - inZ * 0.08 + (rand() - 0.5) * 0.1,
        );
        leaf.rotation.order = "YXZ";
        leaf.rotation.y = Math.atan2(-inX, -inZ) + (rand() - 0.5) * 0.7;
        leaf.rotation.x = 0.25 + rand() * 0.2;
        leaf.scale.setScalar(0.85 + rand() * 0.35);
        g.add(leaf);
      }

      // Blue-violet lobelia border clusters with occasional pink/coral accents
      for (let b = 0; b < 4; b++) {
        const bx = ex + (rand() - 0.5) * 0.24 - inX * (rand() * 0.09);
        const bz = ez + (rand() - 0.5) * 0.24 - inZ * (rand() * 0.09);
        const by = topY - 0.02 + rand() * 0.05;
        const mat = rand() > 0.22 ? matBlue : rand() > 0.5 ? matPink : matCoral;
        addBlossom(
          bx,
          by,
          bz,
          mat,
          0.85 + rand() * 0.4,
          (rand() - 0.5) * 0.6,
          (rand() - 0.5) * 0.6,
          true,
        );
      }
    }
  }

  return g;
}
