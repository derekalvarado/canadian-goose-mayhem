import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

/**
 * Trimble Court Artisans furniture & displays modeled after real interior photos:
 * matte taupe-grey cube pedestals with dark charcoal caps & mandala plaques,
 * tall glass jewelry curio tower with black velvet busts, inline oak glass case,
 * blonde-oak slatted checkout counter with Square POS & colorful paper gift bags,
 * tall white 9-shelf ceramic mug bookcase, black metal open-grid shelving unit,
 * slant-top greeting-card bin, wrought-iron scarf rack, and salon-style art walls.
 */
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

/**
 * Matte warm taupe-grey cube display pedestal with a dark charcoal cap (top at y = 0.92 m),
 * framed artist bio card on the front, and a circular painted mandala plaque on the side.
 */
export function createGalleryPedestal(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery display pedestal";
  group.add(
    box(0.7, 0.06, 0.7, G.pedestalCap, 0, 0.03, 0),
    box(0.74, 0.8, 0.74, G.pedestal, 0, 0.46, 0),
    box(0.75, 0.025, 0.75, G.pedestalShade, 0, 0.85, 0, false),
    // Signature dark charcoal cap (top at y = 0.92)
    box(0.78, 0.06, 0.78, G.pedestalCap, 0, 0.89, 0),
    // Framed artist bio card mounted on the front face (+z)
    box(0.24, 0.18, 0.018, G.wood, 0, 0.68, 0.375, false),
    box(0.2, 0.14, 0.022, G.paper, 0, 0.68, 0.378, false),
  );
  // Circular painted mandala plaque mounted on the right side (+x), a real Trimble Court detail
  const mandala = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 16), G.cobalt, false);
  mandala.rotation.z = Math.PI / 2;
  mandala.position.set(0.38, 0.5, 0);
  const innerRing = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.024, 14), G.turqGlazeLight, false);
  innerRing.rotation.z = Math.PI / 2;
  innerRing.position.set(0.382, 0.5, 0);
  const centerDot = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.028, 12), G.ochre, false);
  centerDot.rotation.z = Math.PI / 2;
  centerDot.position.set(0.384, 0.5, 0);
  group.add(mandala, innerRing, centerDot);
  return group;
}

/**
 * Tall 3-tier tempered-glass curio jewelry tower on a matte taupe pedestal base
 * (0.76 m × 0.76 m × 1.72 m) filled with black velvet necklace busts and jewelry.
 */
export function createGalleryJewelryCase(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery glass jewelry tower";
  // Lower taupe pedestal base
  group.add(
    box(0.74, 0.64, 0.74, G.pedestal, 0, 0.32, 0),
    box(0.76, 0.04, 0.76, G.pedestalCap, 0, 0.65, 0),
  );
  // Three glass shelves with black velvet necklace busts & jewelry displays
  const shelfYs = [0.68, 1.02, 1.36];
  const gemColors = [G.turqGlaze, G.amberGlass, G.coralArt, G.periwinkle, G.brass, G.cobalt];
  shelfYs.forEach((sy, tier) => {
    if (tier > 0) {
      group.add(box(0.68, 0.02, 0.68, G.glass, 0, sy, 0, false));
    }
    for (let i = 0; i < 2; i += 1) {
      const bx = i === 0 ? -0.17 : 0.17;
      const bz = tier % 2 === 0 ? -0.06 : 0.06;
      // Black velvet necklace bust
      const bust = mesh(new THREE.ConeGeometry(0.085, 0.22, 8), G.velvet, false);
      bust.position.set(bx, sy + 0.12, bz);
      group.add(bust);
      // Pendant / necklace draped on the bust
      const gem = mesh(new THREE.OctahedronGeometry(0.032, 0), gemColors[(tier * 2 + i) % gemColors.length], false);
      gem.position.set(bx, sy + 0.13, bz + 0.065);
      group.add(gem);
    }
  });
  // Clear glass tower enclosure + chrome corner clips
  const glass = mesh(new THREE.BoxGeometry(0.72, 1.04, 0.72), G.glass, false, { transparent: true, opacity: 0.26 });
  glass.position.set(0, 1.19, 0);
  group.add(glass);
  for (const sx of [-0.36, 0.36]) {
    for (const sz of [-0.36, 0.36]) {
      for (const cy of [0.68, 1.02, 1.36, 1.7]) {
        group.add(box(0.045, 0.045, 0.045, G.chrome, sx, cy, sz, false));
      }
    }
  }
  return group;
}

/** Inline blonde-oak horizontal glass-top jewelry & craft display case (1.54 m × 0.72 m, top at y = 0.96 m). */
export function createGalleryLowJewelryCase(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery oak jewelry case";
  group.add(
    box(1.52, 0.58, 0.7, G.oakBlonde, 0, 0.29, 0),
    box(1.48, 0.06, 0.66, G.oakShade, 0, 0.03, 0),
    box(1.44, 0.04, 0.62, G.velvet, 0, 0.6, 0, false),
  );
  const trayColors = [G.turqGlaze, G.amberGlass, G.coralArt, G.periwinkle];
  for (let i = 0; i < 4; i += 1) {
    const x = -0.51 + i * 0.34;
    group.add(box(0.24, 0.025, 0.36, G.paper, x, 0.635, 0, false));
    const gem = mesh(new THREE.OctahedronGeometry(0.042, 0), trayColors[i], false);
    gem.position.set(x, 0.68, -0.04);
    group.add(gem);
    const bead = mesh(new THREE.TorusGeometry(0.052, 0.014, 6, 12), G.brass, false);
    bead.rotation.x = Math.PI / 2;
    bead.position.set(x, 0.66, 0.08);
    group.add(bead);
  }
  const glass = mesh(new THREE.BoxGeometry(1.5, 0.34, 0.68), G.glass, false, { transparent: true, opacity: 0.32 });
  glass.position.set(0, 0.77, 0);
  group.add(glass);
  for (const sx of [-0.74, 0.74]) {
    for (const sz of [-0.33, 0.33]) {
      group.add(box(0.04, 0.36, 0.04, G.oakBlonde, sx, 0.78, sz, false));
    }
  }
  group.add(box(1.54, 0.03, 0.72, G.oakBlonde, 0, 0.955, 0));
  return group;
}

/**
 * Tall white 9-shelf wooden ceramic mug bookcase (1.8 m × 0.46 m × 1.88 m),
 * packed with handmade mugs on every shelf and tall ceramic pitchers on top.
 */
export function createGalleryArtShelf(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery white mug bookcase";
  const w = 1.8;
  const h = 1.84;
  const d = 0.46;
  const sideH = h - 0.06;
  group.add(
    // Solid white back panel + side panels stopping cleanly under the cap
    box(w - 0.04, sideH, 0.04, G.cubbyWhite, 0, sideH / 2, -d / 2 + 0.02),
    box(0.06, sideH, d, G.cubbyWhite, -w / 2 + 0.03, sideH / 2, 0),
    box(0.06, sideH, d, G.cubbyWhite, w / 2 - 0.03, sideH / 2, 0),
    box(0.05, sideH - 0.06, d - 0.04, G.cubbyWhite, -0.3, sideH / 2, 0),
    box(0.05, sideH - 0.06, d - 0.04, G.cubbyWhite, 0.3, sideH / 2, 0),
    box(w - 0.04, 0.06, d, G.cubbyWhite, 0, 0.03, 0),
    box(w - 0.04, 0.05, d, G.cubbyWhite, 0, 0.62, 0),
    box(w - 0.04, 0.05, d, G.cubbyWhite, 0, 1.22, 0),
    box(w + 0.04, 0.06, d + 0.04, G.cubbyWhite, 0, h - 0.03, 0),
  );
  // Rows of colorful handmade ceramic mugs inside every cubby
  const shelfY = [0.06, 0.65, 1.25];
  const cubbyX = [-0.6, 0, 0.6];
  const colors = [G.turqGlaze, G.terracotta, G.cobalt, G.ochre, G.sageArt, G.coralArt, G.periwinkle, G.amberGlass, G.wood];
  let idx = 0;
  for (const y of shelfY) {
    for (const x of cubbyX) {
      for (let m = -1; m <= 1; m += 1) {
        const mug = mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.13, 10), colors[(idx + m + 3) % colors.length], false);
        mug.position.set(x + m * 0.15, y + 0.065, 0.04);
        group.add(mug);
      }
      idx += 1;
    }
  }
  // Tall ceramic pitchers standing along the top of the bookcase
  const topPitchers: readonly [number, number, number][] = [
    [-0.6, 0.32, G.cobalt],
    [-0.1, 0.26, G.terracotta],
    [0.45, 0.34, G.turqGlaze],
  ];
  for (const [px, ph, color] of topPitchers) {
    const pitcher = mesh(new THREE.CylinderGeometry(0.06, 0.095, ph, 10), color, false);
    pitcher.position.set(px, h + ph / 2, 0);
    group.add(pitcher);
  }
  return group;
}

/** Black metal open-grid tubular shelving unit (1.5 m × 0.44 m × 1.66 m) stocked with pottery, bowls, and mini-frames. */
export function createGalleryBlackGridShelf(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery black metal grid shelf";
  const w = 1.5;
  const h = 1.66;
  const d = 0.44;
  // Four corner posts + middle divider posts
  for (const px of [-w / 2 + 0.02, 0, w / 2 - 0.02]) {
    for (const pz of [-d / 2 + 0.02, d / 2 - 0.02]) {
      group.add(box(0.032, h, 0.032, G.metal, px, h / 2, pz));
    }
  }
  const tiers = [0.1, 0.56, 1.02, 1.48];
  const itemColors = [G.terracotta, G.turqGlaze, G.ochre, G.cobalt, G.coralArt, G.sageArt, G.amberGlass, G.periwinkle];
  tiers.forEach((ty, tIdx) => {
    group.add(box(w, 0.028, d, G.metal, 0, ty, 0));
    if (tIdx < 3) {
      for (let slot = 0; slot < 4; slot += 1) {
        const sx = -0.54 + slot * 0.36;
        const color = itemColors[(tIdx * 4 + slot) % itemColors.length];
        if ((slot + tIdx) % 2 === 0) {
          const bowl = mesh(new THREE.CylinderGeometry(0.11, 0.065, 0.14, 10), color, false);
          bowl.position.set(sx, ty + 0.085, 0);
          group.add(bowl);
        } else {
          group.add(
            box(0.22, 0.26, 0.03, G.wood, sx, ty + 0.145, -0.05, false),
            box(0.17, 0.21, 0.034, color, sx, ty + 0.145, -0.045, false),
          );
        }
      }
    }
  });
  return group;
}

/** Grey-taupe slant-top greeting-card and matted-print bin cabinet (1.4 m × 0.58 m × 1.02 m). */
export function createGalleryCardBin(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery greeting card bin";
  group.add(
    box(1.38, 0.66, 0.54, G.pedestal, 0, 0.33, 0),
    box(1.4, 0.05, 0.56, G.pedestalCap, 0, 0.025, 0),
    // Raised back lip & side cheeks holding rows of matted prints
    box(1.38, 0.34, 0.05, G.pedestalShade, 0, 0.83, -0.24),
    box(0.05, 0.28, 0.54, G.pedestalShade, -0.665, 0.8, 0),
    box(0.05, 0.28, 0.54, G.pedestalShade, 0.665, 0.8, 0),
    box(1.38, 0.16, 0.05, G.pedestalShade, 0, 0.74, 0.24),
  );
  // Rows of colorful matted prints & greeting cards standing upright inside the bin
  const cardColors = [G.periwinkle, G.terracotta, G.ochre, G.turqGlaze, G.coralArt, G.sageArt];
  for (let row = 0; row < 2; row += 1) {
    const cz = row === 0 ? -0.08 : 0.1;
    for (let col = 0; col < 5; col += 1) {
      const cx = -0.48 + col * 0.24;
      const card = box(0.2, 0.24, 0.022, G.paper, cx, 0.82 - row * 0.04, cz, false);
      card.rotation.x = -0.22;
      const art = box(0.14, 0.16, 0.025, cardColors[(row * 5 + col) % cardColors.length], cx, 0.82 - row * 0.04, cz + 0.004, false);
      art.rotation.x = -0.22;
      group.add(card, art);
    }
  }
  return group;
}

/** Curved black wrought-iron freestanding scarf & fiber-art rack with colorful draped scarves. */
export function createGalleryScarfRack(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery wrought-iron scarf rack";
  // Four-footed wrought-iron base + central pole + top crossbar
  group.add(
    box(0.56, 0.04, 0.05, G.metal, 0, 0.02, 0),
    box(0.05, 0.04, 0.56, G.metal, 0, 0.02, 0),
    box(0.045, 1.56, 0.045, G.metal, 0, 0.78, 0),
    box(0.76, 0.04, 0.04, G.metal, 0, 1.52, 0),
    box(0.04, 0.04, 0.62, G.metal, 0, 1.32, 0),
  );
  // Draped woven scarves in rich co-op colors
  const scarves: readonly [number, number, number, number][] = [
    [-0.26, 0.0, 1.18, G.terracotta],
    [-0.09, 0.0, 1.12, G.turqGlaze],
    [0.12, 0.0, 1.2, G.ochre],
    [0.28, 0.0, 1.14, G.cobalt],
    [0.0, 0.22, 0.96, G.coralArt],
    [0.0, -0.22, 0.98, G.sageArt],
  ];
  for (const [sx, sz, sy, color] of scarves) {
    group.add(box(0.11, 0.68, 0.07, color, sx, sy, sz, false));
  }
  return group;
}

/**
 * Blonde-oak co-op checkout counter modeled after Trimble Court Artisans:
 * slatted wooden card-cubby front, light oak countertop, Square dual-screen POS
 * register, receipt printer, and a stack of colorful paper shopping bags.
 */
export function createGalleryCheckoutCounter(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery checkout counter";
  group.add(
    // Blonde oak counter body & plinth
    box(2.74, 0.9, 0.84, G.oakBlonde, 0, 0.45, 0),
    box(2.68, 0.08, 0.8, G.oakShade, 0, 0.04, 0),
    // Warm blonde-oak countertop (top at y = 0.96)
    box(2.84, 0.08, 0.94, G.oakBlonde, 0, 0.92, 0),
  );
  // Signature wooden grid/cubby slatted front holding rows of colorful rectangular art cards (+z)
  const cardColors = [G.terracotta, G.turqGlaze, G.ochre, G.periwinkle, G.coralArt, G.sageArt, G.cobalt, G.amberGlass];
  for (let row = 0; row < 3; row += 1) {
    const ry = 0.24 + row * 0.23;
    group.add(box(2.54, 0.025, 0.05, G.oakShade, 0, ry - 0.1, 0.43, false));
    for (let col = 0; col < 8; col += 1) {
      const cx = -1.12 + col * 0.32;
      group.add(box(0.22, 0.16, 0.02, cardColors[(row * 8 + col) % cardColors.length], cx, ry, 0.435, false));
    }
  }
  // Square dual-screen POS register on the right-center of the counter
  group.add(
    box(0.32, 0.04, 0.24, G.cubbyWhite, 0.48, 0.98, -0.05, false),
    box(0.34, 0.24, 0.035, G.cubbyWhite, 0.48, 1.12, -0.1, false),
    box(0.28, 0.18, 0.04, G.ink, 0.48, 1.12, -0.095, false),
    // Customer-facing front Square screen
    box(0.22, 0.15, 0.03, G.cubbyWhite, 0.48, 1.06, 0.08, false),
    box(0.18, 0.11, 0.034, G.ink, 0.48, 1.06, 0.085, false),
    // Small black receipt printer beside the POS
    box(0.16, 0.13, 0.18, G.metal, 0.84, 1.025, -0.08, false),
  );
  // Stack of brightly colored paper shopping/gift bags on the far right corner
  const bagColors = [G.coralArt, G.turqGlaze, G.ochre];
  bagColors.forEach((color, idx) => {
    group.add(box(0.24, 0.28, 0.12, color, 1.18, 1.1, -0.18 + idx * 0.13, false));
  });
  return group;
}

/** Framed Colorado Foothills / Horsetooth sunset painting hung on a back wall (faces +z). */
export function createGalleryLandscapePainting(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery landscape painting";
  const y = 2.15;
  group.add(
    box(1.9, 1.32, 0.08, G.wood, 0, y, 0),
    box(1.72, 1.14, 0.09, G.paper, 0, y, 0.01, false),
    box(1.56, 0.54, 0.1, G.periwinkle, 0, y + 0.22, 0.015, false),
    box(1.56, 0.22, 0.102, G.ochre, 0, y - 0.02, 0.016, false),
    box(1.56, 0.36, 0.105, G.cobalt, 0, y - 0.22, 0.018, false),
    box(0.95, 0.28, 0.108, G.terracotta, -0.3, y - 0.32, 0.02, false),
    box(0.85, 0.24, 0.108, G.sageArt, 0.35, y - 0.34, 0.02, false),
  );
  const sun = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 14), G.amberGlass, false);
  sun.rotation.x = Math.PI / 2;
  sun.position.set(0.36, y + 0.22, 0.068);
  group.add(sun);
  return group;
}

/** Framed bold geometric abstract painting hung on a back wall (faces +z). */
export function createGalleryAbstractPainting(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery abstract painting";
  const y = 2.15;
  group.add(
    box(1.42, 1.56, 0.08, G.metal, 0, y, 0),
    box(1.26, 1.4, 0.09, G.cubbyWhite, 0, y, 0.01, false),
    box(0.56, 0.72, 0.1, G.terracotta, -0.24, y + 0.22, 0.016, false),
    box(0.58, 0.56, 0.102, G.turqGlaze, 0.24, y - 0.28, 0.018, false),
    box(0.94, 0.18, 0.105, G.ochre, 0, y - 0.02, 0.02, false),
    box(0.18, 0.92, 0.106, G.ink, 0.14, y + 0.08, 0.022, false),
  );
  return group;
}

/**
 * Dense salon-style co-op gallery wall cluster: multiple varied framed prints
 * paired with decorative glazed ceramic plates mounted floor-to-ceiling (faces +z).
 */
export function createGallerySalonCluster(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery salon wall cluster";
  const frames: readonly [number, number, number, number, number, number][] = [
    [-0.95, 2.55, 0.92, 0.76, G.wood, G.periwinkle],
    [0.05, 2.7, 0.86, 0.68, G.metal, G.terracotta],
    [0.98, 2.48, 0.78, 0.92, G.oakBlonde, G.sageArt],
    [-0.88, 1.62, 0.76, 0.82, G.metal, G.ochre],
    [0.12, 1.72, 0.98, 0.74, G.wood, G.cobalt],
  ];
  for (const [fx, fy, fw, fh, frameColor, artColor] of frames) {
    group.add(
      box(fw, fh, 0.06, frameColor, fx, fy, 0),
      box(fw - 0.12, fh - 0.12, 0.07, G.paper, fx, fy, 0.008, false),
      box(fw - 0.22, fh - 0.22, 0.075, artColor, fx, fy, 0.012, false),
    );
  }
  // Decorative ceramic wall plates tucked into the salon cluster
  const plates: readonly [number, number, number, number][] = [
    [0.98, 1.62, 0.2, G.turqGlaze],
    [1.06, 3.2, 0.16, G.coralArt],
    [-0.1, 3.3, 0.18, G.amberGlass],
  ];
  for (const [px, py, radius, color] of plates) {
    const plate = mesh(new THREE.CylinderGeometry(radius, radius * 0.82, 0.035, 16), color, false);
    plate.rotation.x = Math.PI / 2;
    plate.position.set(px, py, 0.03);
    const center = mesh(new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, 0.04, 14), G.paper, false);
    center.rotation.x = Math.PI / 2;
    center.position.set(px, py, 0.034);
    group.add(plate, center);
  }
  return group;
}

/**
 * Large faceted geometric portrait mural panel in shades of blue, periwinkle, and cream,
 * inspired by the signature east-wall mural at Trimble Court Artisans (faces +z).
 */
export function createTrimbleMuralPanel(): THREE.Group {
  const group = new THREE.Group();
  group.name = "trimble court blue geometric mural";
  const y = 2.05;
  group.add(
    box(3.4, 2.3, 0.08, G.wallSlateDeep, 0, y, 0),
    box(3.24, 2.14, 0.09, G.cobalt, 0, y, 0.01, false),
  );
  const facets: readonly [number, number, number, number, number, number][] = [
    [1.15, 1.15, -0.95, 0.42, 0.02, G.periwinkle],
    [0.95, 0.95, 0.95, 0.48, 0.02, G.turqGlaze],
    [1.2, 0.85, -0.82, -0.52, 0.022, G.turqGlazeLight],
    [1.1, 0.95, 0.88, -0.45, 0.022, G.periwinkle],
    [0.92, 1.35, 0.02, 0.06, 0.026, G.cubbyWhite],
    [0.52, 0.85, -0.18, 0.14, 0.03, G.periwinkle],
    [0.44, 0.65, 0.24, 0.18, 0.03, G.turqGlaze],
    [0.64, 0.22, 0.02, -0.42, 0.032, G.cobalt],
    [0.24, 0.24, -0.22, 0.28, 0.034, G.ink],
    [0.24, 0.24, 0.22, 0.28, 0.034, G.ink],
    [0.36, 0.45, 0.02, -0.82, 0.028, G.amberGlass],
  ];
  for (const [fw, fh, fx, fy, fz, color] of facets) {
    const piece = box(fw, fh, 0.04, color, fx, y + fy, 0.04 + fz, false);
    if (Math.abs(fx) > 0.6) piece.rotation.z = fx < 0 ? 0.12 : -0.12;
    group.add(piece);
  }
  return group;
}

/** Local fiber-art woven tapestry hung from a wooden dowel on a back wall (faces +z). */
export function createGalleryHangingQuilt(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery hanging fiber art";
  const y = 2.15;
  group.add(
    box(1.56, 0.06, 0.06, G.wood, 0, y + 0.72, 0.03),
    box(1.36, 1.34, 0.05, G.paper, 0, y, 0.02),
    box(1.22, 0.3, 0.06, G.terracotta, 0, y + 0.42, 0.025, false),
    box(1.22, 0.34, 0.06, G.ochre, 0, y + 0.04, 0.025, false),
    box(1.22, 0.32, 0.06, G.turqGlaze, 0, y - 0.34, 0.025, false),
    box(0.42, 0.42, 0.07, G.cobalt, 0, y + 0.04, 0.03, false),
  );
  return group;
}
