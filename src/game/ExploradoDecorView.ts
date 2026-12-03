import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";
import { CAFE_SEAT_HEIGHT } from "./CoffeeFurnitureView.ts";

/**
 * Explorado Market–inspired interior fixtures: glass gluten-free pastry case,
 * local goods market shelf, self-serve water & condiment station, upholstered
 * wall banquette, and indoor potted plants. Metres, floor at y = 0, facing +z.
 */
const C = PALETTE.cafe;
const W = PALETTE.coffee;

function mesh(geometry: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, options: Partial<THREE.MeshToonMaterialParameters> = {}): THREE.Mesh {
  const result = new THREE.Mesh(geometry, toonMaterial(color, options));
  result.position.set(x, y, z); result.castShadow = true; result.receiveShadow = true;
  return result;
}
const box = (w: number, h: number, d: number, color: number, x: number, y: number, z: number) => mesh(new THREE.BoxGeometry(w, h, d), color, x, y, z);
const cylinder = (top: number, bottom: number, height: number, color: number, x: number, y: number, z: number, segments = 14) =>
  mesh(new THREE.CylinderGeometry(top, bottom, height, segments), color, x, y, z);

/** Glass bakery display case stocked with gluten-free donuts, pastries, and focaccia. */
export function createPastryCase(): THREE.Group {
  const group = new THREE.Group(); group.name = "bakery pastry case";
  const baseH = 0.88;
  // Wood cabinet base matching the order counter, with pale tile kick band.
  group.add(
    box(1.5, baseH - 0.08, 1.05, C.counterFront, 0, (baseH - 0.08) / 2, 0),
    box(1.44, 0.12, 0.98, C.backBar, 0, 0.06, -0.02),
    box(1.5, 0.2, 0.03, C.counterTile, 0, 0.24, 0.535),
    box(1.58, 0.07, 1.12, C.counterTop, 0, baseH - 0.035, 0),
  );
  // Display shelves inside the glass hood.
  const shelfY1 = baseH + 0.03;
  const shelfY2 = baseH + 0.28;
  group.add(
    box(1.38, 0.03, 0.84, C.plate, 0, shelfY1, 0),
    box(1.34, 0.025, 0.62, C.plate, 0, shelfY2, -0.06),
  );
  // Bottom tray: colorful iced donuts on baking paper.
  const donutColors = [C.donutPink, C.donutChoc, C.donutGlaze, C.donutPink, C.donutChoc];
  for (let i = 0; i < donutColors.length; i += 1) {
    const x = -0.48 + i * 0.24;
    for (const z of [-0.16, 0.16]) {
      const cake = mesh(new THREE.TorusGeometry(0.065, 0.03, 8, 14), C.croissant, x, shelfY1 + 0.04, z);
      cake.rotation.x = Math.PI / 2;
      const glaze = mesh(new THREE.TorusGeometry(0.063, 0.022, 6, 14), donutColors[(i + (z > 0 ? 1 : 0)) % donutColors.length], x, shelfY1 + 0.056, z);
      glaze.rotation.x = Math.PI / 2;
      group.add(cake, glaze);
    }
  }
  // Upper tray: rustic focaccia squares and golden pastries.
  for (let i = 0; i < 4; i += 1) {
    const x = -0.45 + i * 0.3;
    group.add(
      box(0.2, 0.075, 0.18, C.focaccia, x, shelfY2 + 0.05, -0.14),
      box(0.16, 0.02, 0.14, C.croissantDark, x, shelfY2 + 0.09, -0.14),
      mesh(new THREE.SphereGeometry(0.065, 10, 8), C.croissant, x, shelfY2 + 0.05, 0.12),
    );
  }
  // Slim chrome frame posts + translucent glass hood.
  const glassH = 0.54;
  for (const x of [-0.73, 0.73]) for (const z of [-0.48, 0.48]) {
    group.add(box(0.035, glassH, 0.035, C.chromeDark, x, baseH + glassH / 2, z));
  }
  group.add(
    box(1.5, 0.035, 1.0, C.chromeDark, 0, baseH + glassH, 0),
    mesh(new THREE.BoxGeometry(1.44, glassH - 0.03, 0.025), C.glass, 0, baseH + glassH / 2, 0.48, { transparent: true, opacity: 0.32 }),
    mesh(new THREE.BoxGeometry(1.44, 0.025, 0.94), C.glass, 0, baseH + glassH - 0.015, 0, { transparent: true, opacity: 0.28 }),
    mesh(new THREE.BoxGeometry(0.025, glassH - 0.03, 0.94), C.glass, -0.72, baseH + glassH / 2, 0, { transparent: true, opacity: 0.3 }),
    mesh(new THREE.BoxGeometry(0.025, glassH - 0.03, 0.94), C.glass, 0.72, baseH + glassH / 2, 0, { transparent: true, opacity: 0.3 }),
  );
  return group;
}

/** Wooden market retail shelf stocked with coffee bags, local jars, and a trailing plant. */
export function createMarketShelf(): THREE.Group {
  const group = new THREE.Group(); group.name = "explorado market shelf";
  const width = 1.9; const depth = 0.48; const height = 2.05;
  // Side uprights and back panel.
  for (const x of [-width / 2 + 0.04, width / 2 - 0.04]) {
    group.add(box(0.06, height, depth, W.metal, x, height / 2, 0));
  }
  group.add(box(width - 0.1, height - 0.12, 0.04, C.backBar, 0, height / 2 + 0.04, -depth / 2 + 0.03));
  const shelfYs = [0.22, 0.78, 1.34, 1.92];
  for (const y of shelfYs) {
    group.add(box(width - 0.06, 0.05, depth - 0.02, C.shelf, 0, y, 0));
  }
  // Coffee bean bags on shelves 2 & 3.
  const bagColors = [C.bagSage, C.bagRust, C.bagCream, C.bagSage, C.bagCream, C.bagRust];
  for (let i = 0; i < 6; i += 1) {
    const x = -0.68 + i * 0.27;
    group.add(
      box(0.16, 0.28, 0.11, bagColors[i], x, shelfYs[2] + 0.165, 0.02),
      box(0.12, 0.11, 0.115, C.label, x, shelfYs[2] + 0.17, 0.025),
    );
  }
  // Local honey/jam jars & boxed treats on shelf 1.
  for (let i = 0; i < 5; i += 1) {
    const x = -0.64 + i * 0.32;
    if (i % 2 === 0) {
      group.add(
        cylinder(0.065, 0.065, 0.18, C.glass, x, shelfYs[1] + 0.115, 0.02, 10),
        cylinder(0.058, 0.058, 0.12, C.coins, x, shelfYs[1] + 0.095, 0.02, 10),
        cylinder(0.068, 0.068, 0.03, C.counterFront, x, shelfYs[1] + 0.21, 0.02, 10),
      );
    } else {
      group.add(box(0.22, 0.22, 0.16, C.bagCream, x, shelfYs[1] + 0.135, 0.02), box(0.18, 0.06, 0.165, C.bagRust, x, shelfYs[1] + 0.16, 0.02));
    }
  }
  // Woven storage baskets on the bottom shelf.
  for (const x of [-0.46, 0.46]) {
    group.add(box(0.68, 0.32, 0.34, W.mat, x, shelfYs[0] + 0.185, 0.02));
  }
  // Top shelf: ceramic canisters + trailing potted plant.
  for (const x of [-0.55, -0.22]) {
    group.add(cylinder(0.09, 0.09, 0.22, C.potCream, x, shelfYs[3] + 0.135, 0, 12));
  }
  group.add(
    cylinder(0.11, 0.085, 0.18, C.potTerracotta, 0.48, shelfYs[3] + 0.115, 0.02, 12),
    mesh(new THREE.DodecahedronGeometry(0.16, 0), C.plantLeaf, 0.48, shelfYs[3] + 0.28, 0.04),
    mesh(new THREE.DodecahedronGeometry(0.11, 0), C.plantLeafLight, 0.62, shelfYs[3] + 0.18, 0.14),
  );
  return group;
}

/** Self-serve condiment & water station with glass carafe, cups, napkins, and trash slot. */
export function createCondimentBar(): THREE.Group {
  const group = new THREE.Group(); group.name = "coffee condiment station";
  const top = 1.05;
  group.add(
    box(1.5, top - 0.06, 0.6, C.counterFront, 0, (top - 0.06) / 2, 0),
    box(1.56, 0.06, 0.66, C.counterTop, 0, top - 0.03, 0),
    box(1.36, 0.64, 0.03, C.counterPanel, 0, 0.52, 0.305),
    // Built-in trash cutout on the right side of the front panel.
    box(0.32, 0.22, 0.04, W.wallPaint, 0.42, 0.72, 0.31),
  );
  // Water dispenser jug on a small wooden riser + stack of cups.
  group.add(
    cylinder(0.14, 0.14, 0.08, C.shelf, -0.44, top + 0.04, -0.04, 12),
    cylinder(0.13, 0.13, 0.34, C.waterCarafe, -0.44, top + 0.25, -0.04, 14),
    cylinder(0.135, 0.135, 0.035, C.chromeDark, -0.44, top + 0.43, -0.04, 14),
    cylinder(0.05, 0.045, 0.18, C.cupPaper, -0.14, top + 0.09, 0.08, 12),
  );
  // Napkin dispenser, sugar caddies, and stirrers.
  group.add(
    box(0.2, 0.15, 0.12, C.chromeDark, 0.16, top + 0.075, 0.04),
    box(0.16, 0.12, 0.02, C.plate, 0.16, top + 0.1, 0.1),
    box(0.22, 0.09, 0.16, C.shelf, 0.46, top + 0.045, 0.02),
    cylinder(0.035, 0.035, 0.12, C.cupSleeve, 0.46, top + 0.1, 0.02, 10),
  );
  return group;
}

/** Cozy upholstered banquette bench along a wall, sized to café seat height. */
export function createCafeBanquette(length = 3.4): THREE.Group {
  const group = new THREE.Group(); group.name = "coffee shop banquette";
  const depth = 0.68;
  // Dark wood base plinth + warm wood top rail.
  group.add(
    box(length, CAFE_SEAT_HEIGHT - 0.12, depth - 0.06, C.backBar, 0, (CAFE_SEAT_HEIGHT - 0.12) / 2, -0.02),
    // Seat cushion.
    box(length - 0.04, 0.14, depth, C.banquette, 0, CAFE_SEAT_HEIGHT - 0.05, 0),
    // Backrest cushion.
    box(length - 0.04, 0.56, 0.16, C.banquette, 0, CAFE_SEAT_HEIGHT + 0.27, -depth / 2 + 0.09),
    box(length + 0.02, 0.06, 0.2, C.counterTop, 0, CAFE_SEAT_HEIGHT + 0.57, -depth / 2 + 0.09),
  );
  // Subtle vertical stitching channels on the backrest.
  const ribs = Math.max(3, Math.round(length / 0.55));
  for (let i = 1; i < ribs; i += 1) {
    const x = -length / 2 + (i * length) / ribs;
    group.add(box(0.025, 0.5, 0.03, C.banquetteShade, x, CAFE_SEAT_HEIGHT + 0.27, -depth / 2 + 0.175));
  }
  return group;
}

/** Lush indoor potted plant in a warm terracotta planter. */
export function createPottedPlant(): THREE.Group {
  const group = new THREE.Group(); group.name = "coffee shop potted plant";
  // Terracotta planter + rim + dark soil.
  group.add(
    cylinder(0.26, 0.19, 0.46, C.potTerracotta, 0, 0.23, 0, 14),
    cylinder(0.28, 0.265, 0.07, C.potTerracotta, 0, 0.45, 0, 14),
    cylinder(0.23, 0.23, 0.04, C.backBar, 0, 0.46, 0, 12),
  );
  // Central woody stems.
  const stemA = cylinder(0.022, 0.032, 0.72, C.counterFront, -0.03, 0.78, 0, 8); stemA.rotation.z = 0.09;
  const stemB = cylinder(0.018, 0.026, 0.58, C.counterFront, 0.05, 0.7, 0.03, 8); stemB.rotation.z = -0.14;
  group.add(stemA, stemB);
  // Layered cel-shaded foliage clusters.
  const clusters: readonly (readonly [number, number, number, number, number])[] = [
    [0, 1.24, 0, 0.34, C.plantLeaf],
    [-0.22, 1.06, 0.12, 0.26, C.plantLeafLight],
    [0.24, 1.02, -0.1, 0.27, C.plantLeaf],
    [0.06, 1.38, 0.14, 0.22, C.plantLeafLight],
    [-0.14, 0.88, -0.18, 0.22, C.plantLeaf],
    [0.18, 0.82, 0.18, 0.2, C.plantLeafLight],
  ];
  for (const [x, y, z, r, color] of clusters) {
    const leaf = mesh(new THREE.DodecahedronGeometry(r, 0), color, x, y, z);
    leaf.scale.set(1.1, 0.82, 1.05);
    group.add(leaf);
  }
  return group;
}
