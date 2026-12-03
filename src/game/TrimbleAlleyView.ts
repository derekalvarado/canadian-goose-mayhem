import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";
import { createTrimbleMuralPanel } from "./GalleryFurnitureView.ts";

/**
 * Trimble Court alley landmarks & props modeled after Fort Collins' Old Town:
 * curved glass skybridge, TRIMBLE COURT dragonfly archway, brick paver walkway,
 * Trimble Court Artisans exterior storefront & raised terrace, Fort Collins
 * Mural Project brick alley mural wall, acorn lamp with hanging flower basket,
 * and a playable Pianos About Town painted upright street piano + bench.
 */
const T = PALETTE.trimble;
const G = PALETTE.gallery;

function mesh(geometry: THREE.BufferGeometry, color: number, castShadow = true, options: Partial<THREE.MeshToonMaterialParameters> = {}): THREE.Mesh {
  const result = new THREE.Mesh(geometry, toonMaterial(color, options));
  result.castShadow = castShadow;
  result.receiveShadow = true;
  return result;
}

function box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, castShadow = true): THREE.Mesh {
  const result = mesh(new THREE.BoxGeometry(w, h, d), color, castShadow);
  result.position.set(x, y, z);
  return result;
}

function mergedBoxes(boxes: readonly (readonly [w: number, h: number, d: number, x: number, y: number, z: number])[], color: number, castShadow = false): THREE.Mesh {
  const geometry = mergeGeometries(boxes.map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)))!;
  return mesh(geometry, color, castShadow);
}

const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Pianos About Town painted upright street piano (width 1.46 m, depth 0.64 m, height 1.24 m).
 * Faces +z with an open keyboard lid, white/black keys, sheet music, and colorful folk-art paint.
 */
export function createStreetPiano(): THREE.Group {
  const group = new THREE.Group();
  group.name = "painted street piano";
  // Main upright body painted bright teal/cobalt
  group.add(
    box(1.42, 1.18, 0.42, T.pianoCobalt, 0, 0.59, -0.08),
    box(1.48, 0.06, 0.48, T.pianoTeal, 0, 1.21, -0.06),
    // Lower kick panel & brass pedals
    box(1.36, 0.52, 0.44, T.pianoTeal, 0, 0.28, -0.06, false),
    box(0.06, 0.04, 0.14, G.brass, -0.14, 0.06, 0.16, false),
    box(0.06, 0.04, 0.14, G.brass, 0, 0.06, 0.16, false),
    box(0.06, 0.04, 0.14, G.brass, 0.14, 0.06, 0.16, false),
    // Front keybed shelf & side cheeks
    box(1.42, 0.1, 0.34, T.pianoCoral, 0, 0.72, 0.14),
    box(0.1, 0.2, 0.34, T.pianoCobalt, -0.66, 0.79, 0.14),
    box(0.1, 0.2, 0.34, T.pianoCobalt, 0.66, 0.79, 0.14),
    // White keybed + black sharp/flat keys
    box(1.22, 0.045, 0.22, T.pianoKeyWhite, 0, 0.785, 0.17, false),
  );
  for (let i = 0; i < 14; i += 1) {
    if (i % 7 === 2 || i % 7 === 6) continue;
    const kx = -0.54 + i * 0.082;
    group.add(box(0.036, 0.04, 0.13, T.pianoKeyBlack, kx, 0.812, 0.13, false));
  }
  // Painted folk-art Front Range mountains & golden sun on the upper front panel (+z)
  group.add(
    box(1.24, 0.34, 0.03, T.pianoTeal, 0, 1.0, 0.13, false),
    box(0.55, 0.18, 0.038, T.pianoCoral, -0.28, 0.94, 0.136, false),
    box(0.58, 0.22, 0.038, T.pianoCobalt, 0.22, 0.96, 0.136, false),
    // Sheet music propped on the music desk
    box(0.36, 0.22, 0.02, T.pianoKeyWhite, 0, 0.96, 0.16, false),
    box(0.28, 0.02, 0.024, T.pianoKeyBlack, 0, 1.01, 0.165, false),
    box(0.28, 0.02, 0.024, T.pianoKeyBlack, 0, 0.95, 0.165, false),
  );
  const sun = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 12), T.pianoSun, false);
  sun.rotation.x = Math.PI / 2;
  sun.position.set(0.42, 1.08, 0.145);
  group.add(sun);
  // Colorful painted stripes on both sides
  for (const sx of [-0.72, 0.72]) {
    group.add(
      box(0.02, 0.22, 0.34, T.pianoSun, sx, 0.95, -0.08, false),
      box(0.02, 0.22, 0.34, T.pianoCoral, sx, 0.55, -0.08, false),
    );
  }
  return group;
}

/** Matching painted wooden piano bench (0.86 m × 0.36 m × 0.48 m). */
export function createPianoBench(): THREE.Group {
  const group = new THREE.Group();
  group.name = "painted piano bench";
  group.add(
    box(0.86, 0.07, 0.36, T.pianoSun, 0, 0.45, 0),
    box(0.76, 0.08, 0.28, T.pianoTeal, 0, 0.38, 0),
    box(0.06, 0.42, 0.06, T.pianoCobalt, -0.36, 0.21, -0.12),
    box(0.06, 0.42, 0.06, T.pianoCobalt, 0.36, 0.21, -0.12),
    box(0.06, 0.42, 0.06, T.pianoCobalt, -0.36, 0.21, 0.12),
    box(0.06, 0.42, 0.06, T.pianoCobalt, 0.36, 0.21, 0.12),
  );
  return group;
}

/**
 * Red-and-tan brick paver alley segment (6.4 m × 8.0 m) bordered by concrete
 * curb bands and an inset square dark-metal drain grate.
 */
export function createTrimbleBrickPath(width = 6.4, depth = 8.0): THREE.Group {
  const group = new THREE.Group();
  group.name = "trimble court brick path";
  group.add(
    box(width, 0.08, depth, T.mortar, 0, -0.04, 0, false),
    // Light-gray concrete edge bands along both sides of the alley
    box(0.65, 0.03, depth, T.curb, -width / 2 + 0.325, 0.015, 0, false),
    box(0.65, 0.03, depth, T.curb, width / 2 - 0.325, 0.015, 0, false),
    box(0.05, 0.032, depth, T.curbShade, -width / 2 + 0.66, 0.016, 0, false),
    box(0.05, 0.032, depth, T.curbShade, width / 2 - 0.66, 0.016, 0, false),
  );
  const brickW = 0.42;
  const brickD = 0.22;
  const seam = 0.018;
  const innerW = width - 1.4;
  const cols = Math.floor(innerW / brickW);
  const rows = Math.floor(depth / brickD);
  const buckets: (readonly [number, number, number, number, number, number])[][] = [[], [], []];
  for (let r = 0; r < rows; r += 1) {
    const z = -depth / 2 + (r + 0.5) * (depth / rows);
    const stagger = (r % 2) * (brickW * 0.45);
    for (let c = 0; c < cols; c += 1) {
      const x = -innerW / 2 + (c + 0.5) * (innerW / cols) + (c === cols - 1 ? 0 : stagger * 0.15);
      buckets[Math.floor(hash(c + r * 17, r) * 3)].push([innerW / cols - seam, 0.02, depth / rows - seam, x, 0.01, z]);
    }
  }
  [T.brickA, T.brickB, T.brickC].forEach((color, i) => group.add(mergedBoxes(buckets[i], color)));
  // Square metal drain grate inset in the center of the brick walkway
  group.add(box(0.42, 0.025, 0.42, T.iron, 0, 0.013, 0, false));
  return group;
}

/**
 * Curved glass skybridge spanning the Old Town Square mouth of Trimble Court.
 * Clear 4.8 m wide central pedestrian pass-through underneath two-story brick piers.
 */
export function createTrimbleSkybridge(): THREE.Group {
  const group = new THREE.Group();
  group.name = "trimble court glass skybridge";
  // Brick side piers framing the 4.8 m open walkway (left: x = -3.7, right: x = +3.7)
  for (const sx of [-3.7, 3.7]) {
    group.add(
      box(2.2, 6.4, 2.4, T.brickA, sx, 3.2, 0),
      box(2.3, 0.22, 2.5, T.sandstone, sx, 0.11, 0),
      box(2.34, 0.2, 2.54, T.sandstone, sx, 3.75, 0),
      box(2.36, 0.24, 2.56, T.sandstone, sx, 6.46, 0),
      // Teal-framed side display window on the inner face of the right pier
      box(0.12, 2.1, 1.3, T.glass, sx > 0 ? sx - 1.08 : sx + 1.08, 1.5, 0, false),
    );
  }
  // Overhead brick arch spandrel & curved glass-and-dark-metal skybridge (y = 3.8..6.1 m)
  group.add(
    box(5.4, 0.42, 2.2, T.brickB, 0, 3.9, 0),
    // Dark-metal curved fascia sign beam with raised lettering blocks
    box(5.6, 0.34, 2.45, T.iron, 0, 4.25, 0),
    box(3.4, 0.14, 2.52, T.signCream, 0, 4.25, 0, false),
    // Glazed skybridge corridor above
    box(5.2, 1.65, 2.0, T.glass, 0, 5.2, 0, false),
    box(5.4, 0.24, 2.35, T.iron, 0, 6.12, 0),
  );
  // Vertical dark-metal mullions across the skybridge glass
  for (const mx of [-2.0, -1.0, 0, 1.0, 2.0]) {
    group.add(box(0.09, 1.68, 2.14, T.iron, mx, 5.2, 0, false));
  }
  return group;
}

/**
 * Iconic curved dark-metal TRIMBLE COURT archway between brick piers,
 * featuring the colorful blue-and-orange dragonfly mural on its underside.
 */
export function createTrimbleArchway(): THREE.Group {
  const group = new THREE.Group();
  group.name = "trimble court dragonfly archway";
  // Twin brick piers at x = ±3.1 (clear 5.4 m walkway between them)
  for (const sx of [-3.1, 3.1]) {
    group.add(
      box(0.76, 3.6, 0.76, T.brickA, sx, 1.8, 0),
      box(0.84, 0.16, 0.84, T.sandstone, sx, 0.08, 0),
      box(0.86, 0.18, 0.86, T.sandstone, sx, 3.66, 0),
    );
  }
  // Curved dark-metal arch beam (stepped segments for a clean cel-shaded curve)
  const segments = 7;
  for (let i = 0; i < segments; i += 1) {
    const t = (i + 0.5) / segments;
    const x = -2.8 + t * 5.6;
    const arcY = 3.65 + Math.sin(t * Math.PI) * 0.62;
    const slope = Math.cos(t * Math.PI) * 0.24;
    const beam = box(0.92, 0.36, 0.52, T.iron, x, arcY, 0);
    beam.rotation.z = slope;
    group.add(beam);
    // Colorful blue & orange dragonfly mural painted on the underside of the arch
    const under = box(0.88, 0.06, 0.48, i % 2 === 0 ? T.dragonflyBlue : T.dragonflyTeal, x, arcY - 0.18, 0, false);
    under.rotation.z = slope;
    group.add(under);
    if (i === 2 || i === 4) {
      const wing = box(0.44, 0.05, 0.34, T.dragonflyOrange, x, arcY - 0.21, 0, false);
      wing.rotation.z = slope;
      group.add(wing);
    }
  }
  // Cut cream lettering bar across both faces of the arch
  group.add(box(2.9, 0.16, 0.58, T.signCream, 0, 4.22, 0, false));
  return group;
}

/**
 * Trimble Court Artisans exterior storefront (width 9.2 m, depth 5.6 m, height 4.3 m):
 * 1-story cream stucco building, terracotta roof trim, red-and-cream striped awning,
 * big display windows, raised brick terrace with handrails & planters, arched co-op sign,
 * glowing OPEN sign, and the blue geometric portrait mural mounted on its east wall (+x).
 */
export function createTrimbleArtisansFacade(): THREE.Group {
  const group = new THREE.Group();
  group.name = "trimble court artisans storefront";
  // Main 1-story cream stucco building shell
  group.add(
    box(9.0, 4.1, 4.8, T.stucco, 0, 2.05, -0.4),
    box(9.2, 0.28, 5.0, T.terracotta, 0, 4.22, -0.4),
    box(8.8, 0.12, 4.6, T.curbShade, 0, 4.38, -0.4, false),
    // Raised brick & sandstone terrace along the front (+z)
    box(9.0, 0.28, 1.35, T.brickB, 0, 0.14, 2.45),
    box(9.1, 0.08, 1.42, T.sandstone, 0, 0.31, 2.45),
    // Black tubular metal handrails flanking the center entrance opening
    box(2.6, 0.05, 0.05, T.iron, -3.0, 1.05, 3.05),
    box(0.05, 0.78, 0.05, T.iron, -4.25, 0.68, 3.05),
    box(0.05, 0.78, 0.05, T.iron, -1.75, 0.68, 3.05),
    box(2.6, 0.05, 0.05, T.iron, 3.0, 1.05, 3.05),
    box(0.05, 0.78, 0.05, T.iron, 1.75, 0.68, 3.05),
    box(0.05, 0.78, 0.05, T.iron, 4.25, 0.68, 3.05),
    // Recessed front doorway (center) + twin big white-framed display windows
    box(1.7, 2.45, 0.24, G.woodDark, 0, 1.54, 1.98),
    box(1.3, 1.8, 0.26, T.glass, 0, 1.72, 2.0, false),
    box(2.7, 2.0, 0.18, T.signCream, -2.8, 1.72, 2.0),
    box(2.45, 1.75, 0.22, T.glass, -2.8, 1.72, 2.02, false),
    box(2.7, 2.0, 0.18, T.signCream, 2.8, 1.72, 2.0),
    box(2.45, 1.75, 0.22, T.glass, 2.8, 1.72, 2.02, false),
    // Neon red/green OPEN sign glowing inside the right window
    box(0.46, 0.22, 0.04, G.neonRed, 2.15, 1.7, 2.16, false),
    // Arched cream-and-terracotta Trimble Court ARTISANS sign above the door
    box(3.4, 0.72, 0.14, T.terracotta, 0, 3.42, 2.06),
    box(3.16, 0.54, 0.16, T.signCream, 0, 3.42, 2.08, false),
    box(2.4, 0.18, 0.18, T.signGreen, 0, 3.44, 2.1, false),
  );
  // Red-and-cream striped awning spanning across the front windows
  const stripes = 11;
  for (let i = 0; i < stripes; i += 1) {
    const sx = -4.0 + (i + 0.5) * (8.0 / stripes);
    const awning = box(8.0 / stripes + 0.01, 0.12, 1.1, i % 2 === 0 ? T.awningRed : T.awningCream, sx, 2.86, 2.45);
    awning.rotation.x = 0.26;
    group.add(awning);
  }
  // Oversized round terracotta flower planters on the terrace edges
  for (const px of [-3.9, 3.9]) {
    const pot = mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.44, 12), T.terracotta);
    pot.position.set(px, 0.56, 2.72);
    const foliage = mesh(new THREE.SphereGeometry(0.34, 10, 8), T.basketGreen, false);
    foliage.position.set(px, 0.88, 2.72);
    const bloom = mesh(new THREE.SphereGeometry(0.14, 8, 6), T.petuniaPink, false);
    bloom.position.set(px + 0.1, 1.02, 2.84);
    group.add(pot, foliage, bloom);
  }
  // Signature Trimble Court blue geometric portrait mural on the east exterior wall (+x)
  const mural = createTrimbleMuralPanel();
  mural.rotation.y = Math.PI / 2;
  mural.position.set(4.54, 0.15, -0.4);
  group.add(mural);
  return group;
}

/**
 * Fort Collins Mural Project outdoor brick alley wall (7.4 m × 0.45 m × 4.0 m)
 * featuring a bold cel-shaded Colorado mountain, Poudre River, sun, and soaring geese mural.
 */
export function createTrimbleMuralWall(): THREE.Group {
  const group = new THREE.Group();
  group.name = "old town alley mural wall";
  group.add(
    box(7.4, 4.0, 0.44, T.brickA, 0, 2.0, 0),
    box(7.5, 0.18, 0.5, T.sandstone, 0, 4.08, 0),
    // Mural canvas border & sky backdrop (+z face)
    box(6.2, 2.9, 0.05, T.signCream, 0, 2.05, 0.23, false),
    box(5.96, 2.66, 0.06, T.muralSky, 0, 2.05, 0.24, false),
    // Layered foothills & river ribbon
    box(5.96, 0.95, 0.07, T.muralPeak, 0, 1.38, 0.25, false),
    box(3.2, 0.72, 0.075, T.dragonflyBlue, -1.3, 1.56, 0.255, false),
    box(2.8, 0.84, 0.075, T.terracotta, 1.4, 1.48, 0.255, false),
    box(5.96, 0.46, 0.08, T.muralRiver, 0, 1.06, 0.26, false),
    box(5.96, 0.28, 0.085, T.muralMeadow, 0, 0.82, 0.265, false),
    // Stylized soaring geese silhouettes in the sky
    box(0.42, 0.07, 0.08, T.signCream, -1.6, 2.72, 0.27, false),
    box(0.36, 0.06, 0.08, T.signCream, -0.8, 2.94, 0.27, false),
    box(0.34, 0.06, 0.08, T.signCream, -0.1, 2.64, 0.27, false),
  );
  const sun = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 18), T.pianoSun, false);
  sun.rotation.x = Math.PI / 2;
  sun.position.set(1.75, 2.68, 0.275);
  group.add(sun);
  return group;
}

/** Vintage black acorn-globe pedestrian lamp post with a trailing hanging flower basket. */
export function createAcornLamp(): THREE.Group {
  const group = new THREE.Group();
  group.name = "trimble acorn lamp with flower basket";
  const pole = mesh(new THREE.CylinderGeometry(0.055, 0.085, 3.1, 10), T.iron);
  pole.position.y = 1.55;
  const globe = mesh(new THREE.SphereGeometry(0.21, 12, 10), T.lampGlobe, false);
  globe.scale.set(0.92, 1.25, 0.92);
  globe.position.y = 3.32;
  const finial = mesh(new THREE.ConeGeometry(0.11, 0.16, 10), T.iron, false);
  finial.position.y = 3.58;
  group.add(
    box(0.38, 0.22, 0.38, T.iron, 0, 0.11, 0),
    pole,
    globe,
    finial,
    // Bracket arm & hanging flower basket (+z)
    box(0.04, 0.04, 0.48, T.iron, 0, 2.52, 0.24, false),
    box(0.025, 0.28, 0.025, T.iron, 0, 2.38, 0.44, false),
  );
  const basket = mesh(new THREE.CylinderGeometry(0.22, 0.13, 0.22, 10), T.terracotta, false);
  basket.position.set(0, 2.16, 0.44);
  const leaves = mesh(new THREE.SphereGeometry(0.24, 10, 8), T.basketGreen, false);
  leaves.position.set(0, 2.3, 0.44);
  const flowerA = mesh(new THREE.SphereGeometry(0.09, 8, 6), T.petuniaPink, false);
  flowerA.position.set(-0.1, 2.38, 0.56);
  const flowerB = mesh(new THREE.SphereGeometry(0.08, 8, 6), T.petuniaGold, false);
  flowerB.position.set(0.12, 2.36, 0.52);
  group.add(basket, leaves, flowerA, flowerB);
  return group;
}
