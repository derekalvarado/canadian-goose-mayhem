import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

/**
 * Stylized cel-shaded recreation of the "Spirit of Fort Collins" goose fountain
 * in Old Town Square, Fort Collins, CO:
 * - Low faceted elongated polygonal concrete basin with overhanging terracotta seating ledge
 * - Asymmetric stack of angular granite/sandstone boulders
 * - Three bronze Canada geese with green-turquoise verdigris patina rising from the peak boulder
 * - Frothy whitewater waterfall cascades, base foam ripples, underwater uplights,
 *   and the front bronze plaque + carved "OLD TOWN" stone emblem.
 *
 * Grounded at y = 0; local +z faces the main plaza approach.
 */

const C = PALETTE.fountain;

export const GOOSE_FOUNTAIN_RX = 2.95;
export const GOOSE_FOUNTAIN_RZ = 3.4;

const BASIN_WALL_HEIGHT = 0.48;
const COPING_BOTTOM_Y = 0.46;
const COPING_HEIGHT = 0.1;
const WATER_Y = 0.36;

/** Faceted elongated polygonal outline (10 crisp straight segments). */
function basinPolygonPoints(rx: number, rz: number): [number, number][] {
  const angles = [
    0.0,
    0.58,
    1.18,
    1.96,
    2.56,
    Math.PI,
    Math.PI + 0.58,
    Math.PI + 1.18,
    Math.PI + 1.96,
    Math.PI + 2.56,
  ];
  return angles.map((angle) => [Math.sin(angle) * rx, Math.cos(angle) * rz]);
}

function shapeFromPoints(points: readonly [number, number][]): THREE.Shape {
  const shape = new THREE.Shape();
  points.forEach(([x, z], index) => {
    // Shape sits in XY and is rotated -PI/2 around X, so shape Y maps to -Z.
    if (index === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  return shape;
}

function pathFromPoints(points: readonly [number, number][]): THREE.Path {
  const path = new THREE.Path();
  points.forEach(([x, z], index) => {
    if (index === 0) path.moveTo(x, -z);
    else path.lineTo(x, -z);
  });
  path.closePath();
  return path;
}

function extrudeFlat(
  shape: THREE.Shape,
  height: number,
  color: number,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, toonMaterial(color));
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

function seededNoise(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

interface BoulderSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly scale: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
  readonly color: number;
  readonly seed: number;
  readonly flatTop?: number;
}

/**
 * Angular, fractured granite/sandstone boulder built from a non-indexed
 * icosahedron with deterministic vertex perturbation and flat cleavage planes.
 */
function createAngularBoulder(spec: BoulderSpec): THREE.Mesh {
  const base = new THREE.IcosahedronGeometry(spec.radius, 1);
  const pos = base.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const key = Math.round(v.x * 100) * 7 + Math.round(v.y * 100) * 13 + Math.round(v.z * 100) * 29 + spec.seed * 53;
    const jitter = 0.84 + seededNoise(key) * 0.3;
    v.multiplyScalar(jitter);
    // Flatten underside so boulders sit solidly in the pool.
    if (v.y < -spec.radius * 0.45) {
      v.y = -spec.radius * 0.45;
    }
    // Optional flat cleavage plane on top (e.g. peak boulder mount or waterfall shelf).
    if (spec.flatTop !== undefined && v.y > spec.radius * spec.flatTop) {
      v.y = spec.radius * spec.flatTop + (v.y - spec.radius * spec.flatTop) * 0.18;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  const faceted = base.toNonIndexed();
  faceted.computeVertexNormals();
  base.dispose();

  const mesh = new THREE.Mesh(faceted, toonMaterial(spec.color));
  mesh.position.set(spec.x, spec.y, spec.z);
  mesh.scale.set(spec.scale[0], spec.scale[1], spec.scale[2]);
  mesh.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function finish(mesh: THREE.Mesh, castShadow = true, receiveShadow = true): THREE.Mesh {
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

interface GoosePoseSpec {
  readonly name: string;
  readonly color: number;
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
  readonly scale: number;
  readonly wingLift: number;
  readonly wingSweep: number;
  readonly wingSpread: number;
  readonly neckPoints: readonly [number, number, number][];
  readonly headPos: readonly [number, number, number];
  readonly billDir: readonly [number, number, number];
}

/**
 * Single sculpted bronze Canada goose in weathered copper patina.
 */
function createBronzeGoose(pose: GoosePoseSpec): THREE.Group {
  const goose = new THREE.Group();
  goose.name = pose.name;

  const bronze = toonMaterial(pose.color);

  // Main torso
  const body = finish(new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), bronze));
  body.scale.set(0.66, 0.64, 1.38);
  goose.add(body);

  // Sculpted fan tail
  const tail = finish(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 8), bronze));
  tail.scale.set(1.15, 1, 0.32);
  tail.position.set(0, 0.04, -0.46);
  tail.rotation.x = -Math.PI / 2 + 0.25;
  goose.add(tail);

  // Curved neck
  const neckCurve = new THREE.CatmullRomCurve3(
    pose.neckPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  const neck = finish(new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 18, 0.072, 9), bronze));
  goose.add(neck);

  // Head and bill
  const head = finish(new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 10), bronze));
  head.scale.set(0.88, 0.86, 1.2);
  head.position.set(pose.headPos[0], pose.headPos[1], pose.headPos[2]);
  goose.add(head);

  const billDir = new THREE.Vector3(pose.billDir[0], pose.billDir[1], pose.billDir[2]).normalize();
  const bill = finish(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.23, 8), bronze));
  bill.position.set(
    pose.headPos[0] + billDir.x * 0.16,
    pose.headPos[1] + billDir.y * 0.16,
    pose.headPos[2] + billDir.z * 0.16,
  );
  bill.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), billDir);
  goose.add(bill);

  // Swept, layered wings with fanned primary feathers
  for (const side of [-1, 1] as const) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.17, 0.09, 0.04);
    wing.rotation.set(pose.wingSweep, side * -0.18, side * pose.wingLift);

    // Inner shoulder covert
    const inner = finish(new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), bronze));
    inner.scale.set(1.25 * pose.wingSpread, 0.2, 0.72);
    inner.position.set(side * 0.26 * pose.wingSpread, 0.02, -0.04);
    wing.add(inner);

    // Mid-wing airfoil
    const mid = finish(new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), bronze));
    mid.scale.set(1.42 * pose.wingSpread, 0.14, 0.64);
    mid.position.set(side * 0.6 * pose.wingSpread, 0.045, -0.09);
    mid.rotation.set(0.06, side * -0.14, side * 0.06);
    wing.add(mid);

    // Outer primary wingtip feathers anchored firmly into the mid-wing
    for (let f = 0; f < 4; f += 1) {
      const feather = finish(new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bronze));
      feather.scale.set(1.32, 0.09, 0.24);
      feather.position.set(
        side * (0.82 + f * 0.045) * pose.wingSpread,
        0.05 + f * 0.008,
        -0.06 - f * 0.055,
      );
      feather.rotation.set(0.04, side * (-0.1 - f * 0.1), side * (0.08 - f * 0.02));
      wing.add(feather);
    }

    goose.add(wing);
  }

  goose.position.set(pose.position[0], pose.position[1], pose.position[2]);
  goose.rotation.set(pose.rotation[0], pose.rotation[1], pose.rotation[2]);
  goose.scale.setScalar(pose.scale);
  return goose;
}

/**
 * Three-goose "Spirit of Fort Collins" bronze cluster mounted on the peak rock.
 */
function createThreeGooseSculpture(): THREE.Group {
  const sculpture = new THREE.Group();
  sculpture.name = "spirit of fort collins bronze geese";

  // Weathered copper mounting collar anchoring the cluster directly into the peak rock
  const mount = finish(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.18, 8), toonMaterial(C.copperLow)));
  mount.position.set(0, 0.04, 0);
  sculpture.add(mount);

  // Sculpted support struts tucked naturally beneath the rising geese
  const strutMat = toonMaterial(C.bronzeDark);
  const midStrut = finish(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.058, 0.72, 7), strutMat));
  midStrut.position.set(0.18, 0.38, -0.08);
  midStrut.rotation.z = -0.35;
  sculpture.add(midStrut);

  const topStrut = finish(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.85, 7), strutMat));
  topStrut.position.set(-0.04, 0.88, -0.14);
  topStrut.rotation.z = 0.24;
  sculpture.add(topStrut);

  // 1. Lowest goose: landing/takeoff crouch on peak rock, wide horizontal wings
  sculpture.add(createBronzeGoose({
    name: "lower landing bronze goose",
    color: C.copperLow,
    position: [0.02, 0.34, 0.18],
    rotation: [-0.22, 0.12, 0.04],
    scale: 1.06,
    wingLift: 0.14,
    wingSweep: -0.1,
    wingSpread: 1.08,
    neckPoints: [
      [0, 0.1, 0.3],
      [0, 0.34, 0.44],
      [0, 0.56, 0.42],
      [0, 0.68, 0.54],
    ],
    headPos: [0, 0.71, 0.59],
    billDir: [0, -0.1, 1],
  }));

  // 2. Middle goose: rising upward-right with swept lifted wings
  sculpture.add(createBronzeGoose({
    name: "middle rising bronze goose",
    color: C.copperMid,
    position: [0.44, 0.88, -0.06],
    rotation: [-0.52, 0.68, -0.18],
    scale: 0.98,
    wingLift: 0.58,
    wingSweep: -0.28,
    wingSpread: 1.0,
    neckPoints: [
      [0, 0.08, 0.28],
      [0.04, 0.26, 0.5],
      [0.08, 0.42, 0.68],
    ],
    headPos: [0.1, 0.46, 0.74],
    billDir: [0.15, 0.24, 1],
  }));

  // 3. Top goose: climbing steeply upper-left with wings raised high overhead
  sculpture.add(createBronzeGoose({
    name: "top ascending bronze goose",
    color: C.copperHigh,
    position: [-0.28, 1.48, -0.18],
    rotation: [-0.68, -0.56, 0.24],
    scale: 0.96,
    wingLift: 0.86,
    wingSweep: -0.22,
    wingSpread: 1.02,
    neckPoints: [
      [0, 0.08, 0.28],
      [-0.04, 0.28, 0.5],
      [-0.08, 0.48, 0.68],
    ],
    headPos: [-0.1, 0.52, 0.75],
    billDir: [-0.18, 0.34, 1],
  }));

  return sculpture;
}

interface CascadeAnim {
  readonly mesh: THREE.Mesh;
  readonly baseY: number;
  readonly phase: number;
  readonly speed: number;
}

interface RippleAnim {
  readonly mesh: THREE.Mesh;
  readonly baseRadius: number;
  readonly phase: number;
  readonly speed: number;
}

/**
 * Builds the Old Town Square goose fountain group.
 * Exposes `userData.update(delta)` for gentle presentation-only waterfall and ripple animation.
 */
export function createGooseFountain(): THREE.Group {
  const group = new THREE.Group();
  group.name = "old town square goose fountain";

  // 1. Faceted concrete basin wall
  const outerPts = basinPolygonPoints(GOOSE_FOUNTAIN_RX, GOOSE_FOUNTAIN_RZ);
  const innerPts = basinPolygonPoints(GOOSE_FOUNTAIN_RX - 0.36, GOOSE_FOUNTAIN_RZ - 0.36);

  const wallShape = shapeFromPoints(outerPts);
  wallShape.holes.push(pathFromPoints(innerPts));
  const basinWall = extrudeFlat(wallShape, BASIN_WALL_HEIGHT, C.concreteWall);
  group.add(basinWall);

  // Subtle vertical expansion joint lines on the exterior wall segments
  const jointMat = toonMaterial(C.concreteJoint);
  for (let i = 0; i < outerPts.length; i += 1) {
    const [x1, z1] = outerPts[i];
    const [x2, z2] = outerPts[(i + 1) % outerPts.length];
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const angle = Math.atan2(dx, dz);
    const joint = finish(new THREE.Mesh(new THREE.BoxGeometry(0.03, BASIN_WALL_HEIGHT - 0.04, 0.045), jointMat), false);
    joint.position.set(mx * 1.003, BASIN_WALL_HEIGHT * 0.5, mz * 1.003);
    joint.rotation.y = angle;
    group.add(joint);
  }

  // 2. Overhanging terracotta/reddish-brown beveled coping seating ledge
  const copingOuterPts = basinPolygonPoints(GOOSE_FOUNTAIN_RX + 0.12, GOOSE_FOUNTAIN_RZ + 0.12);
  const copingInnerPts = basinPolygonPoints(GOOSE_FOUNTAIN_RX - 0.44, GOOSE_FOUNTAIN_RZ - 0.44);

  const copingUnderShape = shapeFromPoints(copingOuterPts);
  copingUnderShape.holes.push(pathFromPoints(copingInnerPts));
  const copingUnder = extrudeFlat(copingUnderShape, 0.04, C.terracottaCopingShade);
  copingUnder.position.y = COPING_BOTTOM_Y;
  group.add(copingUnder);

  const copingTopOuterPts = basinPolygonPoints(GOOSE_FOUNTAIN_RX + 0.09, GOOSE_FOUNTAIN_RZ + 0.09);
  const copingTopInnerPts = basinPolygonPoints(GOOSE_FOUNTAIN_RX - 0.41, GOOSE_FOUNTAIN_RZ - 0.41);
  const copingTopShape = shapeFromPoints(copingTopOuterPts);
  copingTopShape.holes.push(pathFromPoints(copingTopInnerPts));
  const copingTop = extrudeFlat(copingTopShape, COPING_HEIGHT - 0.03, C.terracottaCoping);
  copingTop.position.y = COPING_BOTTOM_Y + 0.03;
  group.add(copingTop);

  // 3. Recessed shallow pool floor & water surface
  const poolShape = shapeFromPoints(innerPts);
  const poolFloor = extrudeFlat(poolShape, 0.14, C.waterDeep, false, true);
  group.add(poolFloor);

  const waterSurface = extrudeFlat(poolShape, 0.03, C.waterPool, false, true);
  waterSurface.position.y = WATER_Y - 0.03;
  group.add(waterSurface);

  // 4. Submerged warm underwater uplight fixtures
  const uplightBodyMat = toonMaterial(C.bronzeDark);
  const uplightGlowMat = toonMaterial(C.uplightGlow);
  for (const [lx, lz] of [
    [-1.45, 0.95],
    [1.45, 0.85],
    [-1.2, -1.25],
    [1.25, -1.15],
  ] as const) {
    const housing = finish(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 8), uplightBodyMat), false);
    housing.position.set(lx, 0.2, lz);
    group.add(housing);
    const lens = finish(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 8), uplightGlowMat), false, false);
    lens.position.set(lx, 0.255, lz);
    group.add(lens);
  }

  // 5. Asymmetric angular boulder stack (7 boulders + wet base rocks)
  const boulders: readonly BoulderSpec[] = [
    // Tall central peak boulder supporting the 3-goose sculpture
    { x: -0.08, y: 0.96, z: -0.14, radius: 0.96, scale: [1.12, 1.05, 1.04], rotation: [0.05, 0.4, -0.04], color: C.rockRust, seed: 11, flatTop: 0.72 },
    // Prominent front angled boulder (holds the bronze plaque & OLD TOWN emblem)
    { x: 0.26, y: 0.64, z: 0.96, radius: 0.78, scale: [1.14, 0.82, 0.92], rotation: [0.12, -0.22, 0.06], color: C.rockOchre, seed: 23, flatTop: 0.68 },
    // Left stepped waterfall boulder
    { x: -0.96, y: 0.66, z: 0.34, radius: 0.76, scale: [1.05, 0.8, 0.96], rotation: [-0.08, 1.1, 0.14], color: C.rockGray, seed: 37, flatTop: 0.65 },
    // Right stepped waterfall boulder
    { x: 0.94, y: 0.68, z: -0.18, radius: 0.74, scale: [1.02, 0.84, 1.06], rotation: [0.09, -0.85, -0.12], color: C.rockRust, seed: 47, flatTop: 0.64 },
    // Rear shoulder boulder
    { x: -0.22, y: 0.74, z: -1.04, radius: 0.76, scale: [1.18, 0.86, 0.88], rotation: [-0.14, 2.3, 0.05], color: C.rockOchre, seed: 61 },
    // Lower wet skirt boulders anchoring the base in the pool
    { x: -0.78, y: 0.36, z: 1.16, radius: 0.56, scale: [1.2, 0.56, 0.9], rotation: [0.04, 0.7, 0.08], color: C.rockWet, seed: 73 },
    { x: 0.84, y: 0.38, z: 0.84, radius: 0.54, scale: [1.08, 0.58, 0.95], rotation: [-0.06, -1.2, -0.05], color: C.rockWet, seed: 89 },
    { x: 0.58, y: 0.4, z: -1.08, radius: 0.58, scale: [1.12, 0.62, 0.94], rotation: [0.05, 1.9, -0.07], color: C.rockWet, seed: 97 },
    { x: -1.06, y: 0.38, z: -0.68, radius: 0.56, scale: [1.1, 0.58, 0.92], rotation: [-0.04, 2.7, 0.06], color: C.rockWet, seed: 109 },
  ];
  for (const spec of boulders) {
    group.add(createAngularBoulder(spec));
  }

  // 6. Three-goose bronze sculpture mounted directly onto the peak boulder
  const sculpture = createThreeGooseSculpture();
  sculpture.position.set(-0.08, 1.72, -0.14);
  group.add(sculpture);

  // 8. Frothy whitewater waterfall cascades + animated base foam ripples
  const cascadeMat = toonMaterial(C.waterCascade);
  const foamMat = toonMaterial(C.waterFoam);
  const cascadeAnims: CascadeAnim[] = [];
  const rippleAnims: RippleAnim[] = [];

  const cascadePaths: readonly {
    readonly points: readonly [number, number, number][];
    readonly width: number;
    readonly landing: readonly [number, number];
    readonly phase: number;
  }[] = [
    // Front-left waterfall curtain spilling down beside the plaque boulder
    {
      points: [
        [-0.32, 1.44, 0.42],
        [-0.56, 1.12, 0.78],
        [-0.64, 0.74, 1.14],
        [-0.68, WATER_Y, 1.38],
      ],
      width: 0.26,
      landing: [-0.68, 1.42],
      phase: 0.0,
    },
    // Right-front waterfall curtain
    {
      points: [
        [0.44, 1.38, 0.24],
        [0.86, 1.06, 0.46],
        [1.12, 0.68, 0.64],
        [1.24, WATER_Y, 0.76],
      ],
      width: 0.24,
      landing: [1.26, 0.8],
      phase: 1.7,
    },
    // Left-rear cascade
    {
      points: [
        [-0.62, 1.32, -0.34],
        [-1.08, 0.96, -0.44],
        [-1.34, 0.62, -0.52],
        [-1.46, WATER_Y, -0.58],
      ],
      width: 0.22,
      landing: [-1.48, -0.58],
      phase: 3.1,
    },
    // Rear-right cascade
    {
      points: [
        [0.34, 1.34, -0.56],
        [0.64, 1.0, -0.92],
        [0.82, 0.64, -1.2],
        [0.92, WATER_Y, -1.36],
      ],
      width: 0.22,
      landing: [0.94, -1.38],
      phase: 4.4,
    },
  ];

  for (const cascade of cascadePaths) {
    const curve = new THREE.CatmullRomCurve3(
      cascade.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    // Main broad waterfall sheet
    const sheet = finish(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, cascade.width * 0.42, 7), cascadeMat), false, false);
    sheet.scale.set(1.18, 1, 0.72);
    group.add(sheet);

    // Animated whitewater foam streak riding the cascade
    const foamStreak = finish(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, cascade.width * 0.22, 6), foamMat), false, false);
    foamStreak.position.y = 0.03;
    group.add(foamStreak);
    cascadeAnims.push({ mesh: foamStreak, baseY: 0.03, phase: cascade.phase, speed: 3.2 });

    // Frothy base cushion where water hits the pool
    const cushion = finish(new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), foamMat), false, false);
    cushion.scale.set(1.35, 0.26, 1.25);
    cushion.position.set(cascade.landing[0], WATER_Y + 0.015, cascade.landing[1]);
    group.add(cushion);

    // Expanding concentric ripple rings on the water surface
    for (let ringIndex = 0; ringIndex < 2; ringIndex += 1) {
      const ripple = finish(
        new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 16), ringIndex === 0 ? foamMat : cascadeMat),
        false,
        false,
      );
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.set(cascade.landing[0], WATER_Y + 0.012 + ringIndex * 0.004, cascade.landing[1]);
      group.add(ripple);
      rippleAnims.push({
        mesh: ripple,
        baseRadius: 1,
        phase: cascade.phase + ringIndex * 0.5,
        speed: 0.52,
      });
    }
  }

  let elapsed = 0;
  group.userData.update = (delta: number) => {
    elapsed += delta;
    for (const anim of cascadeAnims) {
      const wave = Math.sin(elapsed * anim.speed + anim.phase);
      anim.mesh.position.y = anim.baseY + wave * 0.025;
      const pulse = 0.94 + 0.1 * Math.sin(elapsed * (anim.speed * 1.3) + anim.phase);
      anim.mesh.scale.set(pulse, 1, pulse);
    }
    for (const ripple of rippleAnims) {
      const t = (elapsed * ripple.speed + ripple.phase) % 1;
      const scale = ripple.baseRadius * (0.72 + t * 1.45);
      ripple.mesh.scale.set(scale, scale, 1);
      ripple.mesh.visible = t < 0.88;
    }
  };

  return group;
}
