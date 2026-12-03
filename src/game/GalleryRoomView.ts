import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

/**
 * Trimble Court Artisans gallery shell modeled after 118 Trimble Ct:
 * honey-amber natural oak floorboards, high cream / muted slate-blue / warm
 * brown-taupe walls with white baseboards, white crown molding, and white
 * gallery track lighting, a central square white structural column joining the
 * two bays, white-framed storefront display windows stocked with backlit art
 * glass, and a front doorway with a black doormat and glowing OPEN sign.
 */
export const GALLERY_WALL_HEIGHT = 4.0;
export const GALLERY_CUTAWAY_HEIGHT = 0.48;
const WALL_THICKNESS = 0.36;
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

/** Warm honey-amber oak strip plank floor (16 m × 12 m by default). */
export function createGalleryFloor(width = 16, depth = 12): THREE.Group {
  const group = new THREE.Group();
  group.name = "trimble gallery plank floor";
  group.add(box(width, 0.14, depth, G.floorSeam, 0, -0.07, 0, false));
  const board = 0.14;
  const seam = 0.012;
  const rows = Math.round(depth / board);
  const tones: (readonly [number, number, number, number, number, number])[][] = [[], [], []];
  const joints: (readonly [number, number, number, number, number, number])[] = [];
  for (let row = 0; row < rows; row += 1) {
    const z = -depth / 2 + (row + 0.5) * (depth / rows);
    let x = -width / 2 - hash(row, 3) * 1.4;
    for (let piece = 0; x < width / 2; piece += 1) {
      const length = 1.2 + hash(row, piece + 5) * 1.8;
      const start = Math.max(x, -width / 2);
      const end = Math.min(x + length, width / 2);
      if (end - start > 0.05) {
        tones[Math.floor(hash(piece, row + 11) * 3)].push([end - start - seam, 0.02, depth / rows - seam, (start + end) / 2, 0.01, z]);
        if (end < width / 2) joints.push([seam * 1.4, 0.021, depth / rows - seam, end, 0.01, z]);
      }
      x += length;
    }
  }
  [G.floorA, G.floorB, G.floorC].forEach((color, index) => group.add(mergedBoxes(tones[index], color)));
  if (joints.length > 0) group.add(mergedBoxes(joints, G.floorSeam));
  return group;
}

export type GalleryWallTone = "cream" | "slate" | "taupe";

/** Full-height gallery back wall with white baseboard, white crown molding, white track-lighting rail & spots, and dark cap. */
export function createGalleryWall(length: number, tone: GalleryWallTone = "cream"): THREE.Group {
  const group = new THREE.Group();
  group.name = `trimble gallery ${tone} wall`;
  const paint = tone === "slate" ? G.wallSlate : tone === "taupe" ? G.wallTaupe : G.wallCream;
  group.add(
    box(length, GALLERY_WALL_HEIGHT, WALL_THICKNESS, paint, 0, GALLERY_WALL_HEIGHT / 2, 0),
    // Crisp white baseboards and crown molding matching the real interior
    box(length + 0.04, 0.16, WALL_THICKNESS + 0.05, G.wallTrim, 0, 0.08, 0),
    box(length + 0.04, 0.12, WALL_THICKNESS + 0.06, G.wallTrim, 0, GALLERY_WALL_HEIGHT - 0.06, 0),
    box(length + 0.04, 0.07, WALL_THICKNESS + 0.04, G.wallCap, 0, GALLERY_WALL_HEIGHT + 0.035, 0),
    // White ceiling-mounted gallery track-lighting rail (+z faces interior)
    box(length - 0.6, 0.05, 0.06, G.cubbyWhite, 0, GALLERY_WALL_HEIGHT - 0.2, WALL_THICKNESS / 2 + 0.18, false),
  );
  const spotCount = Math.max(3, Math.floor(length / 2.4));
  for (let i = 0; i < spotCount; i += 1) {
    const x = -length / 2 + 1.1 + (i * (length - 2.2)) / Math.max(1, spotCount - 1);
    const can = mesh(new THREE.CylinderGeometry(0.052, 0.068, 0.16, 10), G.cubbyWhite, false);
    can.position.set(x, GALLERY_WALL_HEIGHT - 0.29, WALL_THICKNESS / 2 + 0.22);
    can.rotation.x = 0.55;
    group.add(can);
  }
  return group;
}

/** Prominent square white structural column that divides the two main bays of Trimble Court Artisans. */
export function createGalleryColumn(): THREE.Group {
  const group = new THREE.Group();
  group.name = "trimble gallery structural column";
  const h = 3.2;
  group.add(
    box(0.54, 0.18, 0.54, G.wallTrim, 0, 0.09, 0),
    box(0.48, h, 0.48, G.cubbyWhite, 0, h / 2, 0),
    box(0.54, 0.14, 0.54, G.wallTrim, 0, h - 0.07, 0),
    box(0.52, 0.06, 0.52, G.wallCap, 0, h + 0.03, 0),
    // Framed artist spotlight card mounted on the front face (+z)
    box(0.32, 0.42, 0.025, G.wood, 0, 1.55, 0.25, false),
    box(0.26, 0.36, 0.03, G.paper, 0, 1.55, 0.254, false),
    box(0.18, 0.18, 0.033, G.turqGlaze, 0, 1.61, 0.256, false),
  );
  return group;
}

/** Deep warm brown-taupe interior bay divider stub extending from the north wall. */
export function createGalleryTaupeDivider(): THREE.Group {
  const group = new THREE.Group();
  group.name = "trimble gallery taupe bay divider";
  const length = 2.6;
  group.add(
    box(WALL_THICKNESS, GALLERY_WALL_HEIGHT, length, G.wallTaupe, 0, GALLERY_WALL_HEIGHT / 2, 0),
    box(WALL_THICKNESS + 0.05, 0.16, length + 0.04, G.wallTrim, 0, 0.08, 0),
    box(WALL_THICKNESS + 0.06, 0.12, length + 0.04, G.wallTrim, 0, GALLERY_WALL_HEIGHT - 0.06, 0),
    box(WALL_THICKNESS + 0.04, 0.07, length + 0.04, G.wallCap, 0, GALLERY_WALL_HEIGHT + 0.035, 0),
    // Floating white wall shelves mounted on the right (+x) face of the taupe divider
    box(0.22, 0.045, 1.5, G.cubbyWhite, WALL_THICKNESS / 2 + 0.11, 1.25, 0.2, false),
    box(0.22, 0.045, 1.5, G.cubbyWhite, WALL_THICKNESS / 2 + 0.11, 1.95, 0.2, false),
  );
  // Small decorative ceramics sitting on the floating white shelves
  const pieces: readonly [number, number, number][] = [
    [1.27, -0.3, G.turqGlaze],
    [1.27, 0.15, G.terracotta],
    [1.27, 0.6, G.ochre],
    [1.97, -0.25, G.cobalt],
    [1.97, 0.25, G.coralArt],
    [1.97, 0.65, G.sageArt],
  ];
  for (const [py, pz, color] of pieces) {
    const vase = mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.22, 10), color, false);
    vase.position.set(WALL_THICKNESS / 2 + 0.12, py + 0.11, pz);
    group.add(vase);
  }
  return group;
}

export type GalleryCutawayStyle = "plain" | "storefront";

/** Low dollhouse cutaway wall for camera-facing sides (+x east and +z south storefront). */
export function createGalleryCutawayWall(length: number, style: GalleryCutawayStyle = "plain"): THREE.Group {
  const group = new THREE.Group();
  group.name = `trimble gallery cutaway ${style} wall`;
  group.add(
    box(length, GALLERY_CUTAWAY_HEIGHT, WALL_THICKNESS, G.wallCream, 0, GALLERY_CUTAWAY_HEIGHT / 2, 0),
    box(length + 0.04, 0.14, WALL_THICKNESS + 0.05, G.wallTrim, 0, 0.07, 0),
    box(length + 0.04, 0.06, WALL_THICKNESS + 0.04, G.wallCap, 0, GALLERY_CUTAWAY_HEIGHT + 0.03, 0),
  );
  if (style === "storefront") {
    // Deep white-painted storefront window sill with colorful backlit blown-glass vessels along the sill
    group.add(box(length - 0.16, 0.06, 0.36, G.cubbyWhite, 0, GALLERY_CUTAWAY_HEIGHT + 0.02, -WALL_THICKNESS / 2 - 0.16));
    const mullions = Math.max(2, Math.round(length / 2.0));
    for (let i = 0; i <= mullions; i += 1) {
      const x = -length / 2 + 0.3 + (i * (length - 0.6)) / mullions;
      group.add(box(0.08, 0.15, 0.12, G.wallTrim, x, GALLERY_CUTAWAY_HEIGHT + 0.1, 0.04));
    }
    // Colorful blown-glass vases and bowls lined up along the sunlit white window sill
    const glassColors = [G.cobalt, G.amberGlass, G.turqGlaze, G.coralArt, G.periwinkle, G.ochre];
    const count = Math.max(3, Math.floor(length / 1.15));
    for (let i = 0; i < count; i += 1) {
      const gx = -length / 2 + 0.65 + (i * (length - 1.3)) / Math.max(1, count - 1);
      const color = glassColors[i % glassColors.length];
      const vessel = mesh(
        i % 2 === 0 ? new THREE.CylinderGeometry(0.055, 0.075, 0.2, 10) : new THREE.SphereGeometry(0.085, 10, 8),
        color,
        false,
      );
      vessel.position.set(gx, GALLERY_CUTAWAY_HEIGHT + (i % 2 === 0 ? 0.15 : 0.13), -WALL_THICKNESS / 2 - 0.16);
      group.add(vessel);
    }
    const sunPatch = new THREE.Mesh(
      new THREE.PlaneGeometry(length - 0.6, 2.0),
      toonMaterial(G.sunlight, { transparent: true, opacity: 0.24, depthWrite: false }, true),
    );
    sunPatch.rotation.x = -Math.PI / 2;
    sunPatch.position.set(0, 0.024, -1.25);
    sunPatch.receiveShadow = false;
    group.add(sunPatch);
  }
  return group;
}

/** Cutaway front doorway for Trimble Court Artisans with white-trimmed jambs, black entryway doormat, and glowing OPEN sign. */
export function createGalleryFrontDoor(): THREE.Group {
  const group = new THREE.Group();
  group.name = "trimble gallery front door";
  // Threshold & white-painted door jamb stubs flush with the south cutaway wall openings (x = ±1.4)
  group.add(
    box(2.44, 0.03, 0.42, G.brass, 0, 0.015, 0.18, false),
    box(0.18, GALLERY_CUTAWAY_HEIGHT + 0.22, 0.42, G.wallTrim, -1.31, (GALLERY_CUTAWAY_HEIGHT + 0.22) / 2, 0.18),
    box(0.18, GALLERY_CUTAWAY_HEIGHT + 0.22, 0.42, G.wallTrim, 1.31, (GALLERY_CUTAWAY_HEIGHT + 0.22) / 2, 0.18),
    // Real store's black rectangular entryway doormat right inside the door (-z)
    box(1.95, 0.024, 1.1, G.matBorder, 0, 0.012, -0.76, false),
    box(1.8, 0.026, 0.96, G.mat, 0, 0.014, -0.76, false),
  );
  // Propped-open white-framed glass door leaf angled outward with vertical green/red neon OPEN plaque
  const leaf = new THREE.Group();
  leaf.position.set(-1.22, 0, 0.24);
  leaf.rotation.y = -0.72;
  leaf.add(
    box(0.92, GALLERY_CUTAWAY_HEIGHT + 0.14, 0.08, G.wallTrim, 0.46, (GALLERY_CUTAWAY_HEIGHT + 0.14) / 2, 0),
    box(0.72, 0.22, 0.09, G.signGreen, 0.46, 0.16, 0, false),
    box(0.28, 0.14, 0.03, G.neonRed, 0.46, 0.42, 0.05, false),
  );
  group.add(leaf);
  return group;
}
