import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

/**
 * The coffee shop's shell: an old plank floor, warm Explorado-inspired back walls
 * (historic Old Town red brick & bright cream plaster), dollhouse cutaway foreground
 * walls so the camera is never blocked, the cutaway front door with welcome mat,
 * the kitchen's tiled floor, and the chalk menu board. Metres, floor at y = 0.
 */
export const CAFE_WALL_HEIGHT = 4.2;
export const CAFE_CUTAWAY_HEIGHT = 0.48;
const WALL_THICKNESS = 0.36;
const C = PALETTE.coffee;

function mesh(geometry: THREE.BufferGeometry, color: number, castShadow = true, options: Partial<THREE.MeshToonMaterialParameters> = {}): THREE.Mesh {
  const result = new THREE.Mesh(geometry, toonMaterial(color, options));
  result.castShadow = castShadow; result.receiveShadow = true;
  return result;
}
function box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, castShadow = true): THREE.Mesh {
  const result = mesh(new THREE.BoxGeometry(w, h, d), color, castShadow);
  result.position.set(x, y, z);
  return result;
}
/** Many boxes of one color merged into a single mesh. */
function mergedBoxes(boxes: readonly (readonly [w: number, h: number, d: number, x: number, y: number, z: number])[], color: number, castShadow = false): THREE.Mesh {
  const geometry = mergeGeometries(boxes.map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)))!;
  return mesh(geometry, color, castShadow);
}
/** Deterministic 0..1 noise so the floor and brick accents look the same on every load. */
const hash = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Narrow early-1900s floorboards in three tones, butt joints staggered row to row. */
export function createCafeFloor(width = 18, depth = 14): THREE.Group {
  const group = new THREE.Group(); group.name = "coffee shop plank floor";
  group.add(box(width, 0.14, depth, C.plankSeam, 0, -0.07, 0, false));
  const board = 0.12; const seam = 0.012; const rows = Math.round(depth / board);
  const tones: (readonly [number, number, number, number, number, number])[][] = [[], [], []];
  const joints: (readonly [number, number, number, number, number, number])[] = [];
  for (let row = 0; row < rows; row += 1) {
    const z = -depth / 2 + (row + 0.5) * (depth / rows);
    let x = -width / 2 - hash(row, 0) * 1.6;
    for (let piece = 0; x < width / 2; piece += 1) {
      const length = 1.1 + hash(row, piece + 1) * 1.9;
      const start = Math.max(x, -width / 2); const end = Math.min(x + length, width / 2);
      if (end - start > 0.05) {
        tones[Math.floor(hash(piece, row + 7) * 3)].push([end - start - seam, 0.02, depth / rows - seam, (start + end) / 2, 0.01, z]);
        if (end < width / 2) joints.push([seam * 1.4, 0.021, depth / rows - seam, end, 0.01, z]);
      }
      x += length;
    }
  }
  [C.plankA, C.plankB, C.plankC].forEach((color, index) => group.add(mergedBoxes(tones[index], color)));
  if (joints.length > 0) group.add(mergedBoxes(joints, C.plankSeam));
  return group;
}

export type CafeWallStyle = "plaster" | "brick" | "kitchen";

/** A full-height interior back wall running along local x, with baseboard and dark cutaway cap. */
export function createCafeWall(length: number, style: CafeWallStyle = "plaster"): THREE.Group {
  const group = new THREE.Group(); group.name = `coffee shop ${style} wall`;
  group.add(
    box(length, CAFE_WALL_HEIGHT, WALL_THICKNESS, C.wallPaint, 0, CAFE_WALL_HEIGHT / 2, 0),
    box(length + 0.04, 0.2, WALL_THICKNESS + 0.05, C.wallTrim, 0, 0.1, 0),
    box(length + 0.04, 0.08, WALL_THICKNESS + 0.04, C.wallCap, 0, CAFE_WALL_HEIGHT + 0.04, 0),
  );
  if (style === "kitchen") {
    group.add(
      box(length - 0.04, 1.5, WALL_THICKNESS + 0.02, C.kitchenTile, 0, 0.92, 0),
      box(length, 0.06, WALL_THICKNESS + 0.05, PALETTE.kitchen.steelDark, 0, 1.68, 0),
    );
  }
  return group;
}

export type CutawayWallStyle = "plaster" | "storefront" | "kitchen";

/**
 * A low dollhouse cutaway wall for the camera-facing sides of the room.
 * Keeps the room's physical boundaries identical while never blocking the camera.
 */
export function createCafeCutawayWall(length: number, style: CutawayWallStyle = "plaster"): THREE.Group {
  const group = new THREE.Group(); group.name = `coffee shop cutaway ${style} wall`;
  const bodyColor = style === "kitchen" ? C.kitchenTile : C.wallPaint;
  group.add(
    box(length, CAFE_CUTAWAY_HEIGHT, WALL_THICKNESS, bodyColor, 0, CAFE_CUTAWAY_HEIGHT / 2, 0),
    box(length + 0.04, 0.14, WALL_THICKNESS + 0.05, C.wallTrim, 0, 0.07, 0),
    box(length + 0.04, 0.06, WALL_THICKNESS + 0.04, C.wallCap, 0, CAFE_CUTAWAY_HEIGHT + 0.03, 0),
  );
  if (style === "storefront") {
    // Warm wooden window sill ledge on the inside (-z) and low metal window mullion stubs.
    group.add(box(length - 0.2, 0.05, 0.26, C.counterTop, 0, CAFE_CUTAWAY_HEIGHT + 0.02, -WALL_THICKNESS / 2 - 0.1));
    const mullions = Math.max(2, Math.round(length / 2.2));
    for (let index = 0; index <= mullions; index += 1) {
      const x = -length / 2 + 0.35 + (index * (length - 0.7)) / mullions;
      group.add(box(0.08, 0.14, 0.12, C.metal, x, CAFE_CUTAWAY_HEIGHT + 0.1, 0.04));
    }
    // Soft warm daylight pool falling across the floorboards from the Old Town Square windows.
    const sunPatch = new THREE.Mesh(
      new THREE.PlaneGeometry(length - 0.9, 2.2),
      toonMaterial(C.sunlight, { transparent: true, opacity: 0.22, depthWrite: false }, true),
    );
    sunPatch.rotation.x = -Math.PI / 2;
    sunPatch.position.set(0, 0.024, -1.35);
    sunPatch.receiveShadow = false;
    group.add(sunPatch);
  }
  return group;
}

/**
 * The north brick dividing wall between the café and the kitchen, with a doorway.
 * Splits into a low cutaway base and an upper brick section that smoothly drops
 * out of the way when the goose steps into the kitchen.
 */
export const KITCHEN_DOORWAY: readonly [number, number] = [-7.6, -5.4];
export const KITCHEN_DOORWAY_HEIGHT = 3.2;

export function createCafeDoorwayWall(length = 17.6, opening: readonly [number, number] = KITCHEN_DOORWAY): THREE.Group {
  const group = new THREE.Group(); group.name = "coffee shop wall with kitchen doorway";
  const [start, end] = opening; const half = length / 2;

  const base = new THREE.Group(); base.name = "kitchen divider cutaway base";
  const upper = new THREE.Group(); upper.name = "kitchen divider upper wall";
  const upperHeight = CAFE_WALL_HEIGHT - CAFE_CUTAWAY_HEIGHT;

  for (const [from, to] of [[-half, start], [end, half]] as const) {
    const run = to - from; if (run <= 0) continue;
    const cx = (from + to) / 2;
    base.add(
      box(run, CAFE_CUTAWAY_HEIGHT, WALL_THICKNESS, C.wallPaint, cx, CAFE_CUTAWAY_HEIGHT / 2, 0),
      box(run, 0.2, WALL_THICKNESS + 0.05, C.wallTrim, cx, 0.1, 0),
      box(run + 0.02, 0.05, WALL_THICKNESS + 0.04, C.wallCap, cx, CAFE_CUTAWAY_HEIGHT + 0.025, 0),
    );
    upper.add(
      box(run, upperHeight, WALL_THICKNESS, C.wallPaint, cx, CAFE_CUTAWAY_HEIGHT + upperHeight / 2, 0),
      box(run + 0.04, 0.08, WALL_THICKNESS + 0.04, C.wallCap, cx, CAFE_WALL_HEIGHT + 0.04, 0),
    );
  }

  // Lintel over the doorway and a warm wooden frame around it.
  upper.add(
    box(end - start, CAFE_WALL_HEIGHT - KITCHEN_DOORWAY_HEIGHT, WALL_THICKNESS, C.wallPaint, (start + end) / 2,
      (CAFE_WALL_HEIGHT + KITCHEN_DOORWAY_HEIGHT) / 2, 0),
    box(end - start + 0.04, 0.08, WALL_THICKNESS + 0.04, C.wallCap, (start + end) / 2, CAFE_WALL_HEIGHT + 0.04, 0),
  );
  for (const x of [start, end]) {
    base.add(box(0.1, CAFE_CUTAWAY_HEIGHT, WALL_THICKNESS + 0.08, C.counterTop, x, CAFE_CUTAWAY_HEIGHT / 2, 0));
    upper.add(box(0.1, KITCHEN_DOORWAY_HEIGHT - CAFE_CUTAWAY_HEIGHT, WALL_THICKNESS + 0.08, C.counterTop, x,
      (KITCHEN_DOORWAY_HEIGHT + CAFE_CUTAWAY_HEIGHT) / 2, 0));
  }
  upper.add(box(end - start + 0.2, 0.14, WALL_THICKNESS + 0.08, C.counterTop, (start + end) / 2, KITCHEN_DOORWAY_HEIGHT, 0));

  // Trio of Colorado-inspired framed prints along the brick wall above the seating area.
  const artPalette = PALETTE.cafe;
  for (const [index, ax] of [[-0.8, 1.8], [0.95, 2.05], [2.7, 1.8]].entries()) {
    const [x, w] = [ax[0], 1.15];
    const h = index === 1 ? 0.95 : 0.85;
    const y = 2.55;
    const z = WALL_THICKNESS / 2 + 0.03;
    const frame = new THREE.Group(); frame.position.set(x, y, z);
    frame.add(
      box(w, h, 0.04, artPalette.artFrame, 0, 0, 0, false),
      box(w - 0.1, h - 0.1, 0.045, C.plaster, 0, 0, 0.005, false),
      box(w - 0.2, h - 0.2, 0.05, artPalette.artSky, 0, 0, 0.01, false),
      // Stylized foothills / sun motif
      box(w - 0.2, (h - 0.2) * 0.42, 0.055, artPalette.artMountain, 0, -(h - 0.2) * 0.29, 0.012, false),
      box(0.22, 0.22, 0.055, artPalette.artSun, index === 1 ? 0 : (index === 0 ? -0.18 : 0.18), 0.12, 0.012, false),
    );
    upper.add(frame);
  }

  group.add(base, upper);

  // Smoothly lower/hide the upper wall when the goose steps into the kitchen.
  let targetCutaway = false;
  let shown = 1;
  group.userData.setKitchenCutaway = (cutaway: boolean) => { targetCutaway = cutaway; };
  group.userData.update = (delta: number) => {
    const goal = targetCutaway ? 0 : 1;
    const step = delta > 0 ? 1 - Math.exp(-12 * delta) : 1;
    shown += (goal - shown) * step;
    if (Math.abs(shown - goal) < 0.005) shown = goal;
    upper.visible = shown > 0.02;
    upper.scale.y = Math.max(0.001, shown);
    upper.position.y = CAFE_CUTAWAY_HEIGHT * (1 - shown);
  };

  return group;
}

/** Cutaway storefront entrance with low door jamb stubs, threshold, and woven welcome mat. */
export function createCafeFrontDoor(): THREE.Group {
  const group = new THREE.Group(); group.name = "coffee shop front door";
  const h = CAFE_CUTAWAY_HEIGHT + 0.1;
  group.add(
    box(0.18, h, 0.2, C.metal, -1.7, h / 2, 0),
    box(0.18, h, 0.2, C.metal, 1.7, h / 2, 0),
    box(0.22, 0.05, 0.24, C.wallCap, -1.7, h + 0.025, 0),
    box(0.22, 0.05, 0.24, C.wallCap, 1.7, h + 0.025, 0),
  );
  const threshold = box(3.4, 0.025, 0.62, PALETTE.earth.pathShade, 0, 0.014, 0, false);
  // Warm woven welcome mat just inside the entrance.
  const mat = box(2.1, 0.022, 1.05, C.mat, 0, 0.018, -0.95, false);
  const matBorder = box(1.88, 0.025, 0.84, C.matBorder, 0, 0.019, -0.95, false);
  const matInner = box(1.74, 0.027, 0.7, C.mat, 0, 0.02, -0.95, false);
  group.add(threshold, mat, matBorder, matInner);
  return group;
}

/** Black-and-white checkered kitchen tile. */
export function createKitchenFloor(width: number, depth: number): THREE.Group {
  const group = new THREE.Group(); group.name = "kitchen tile floor";
  group.add(box(width, 0.14, depth, PALETTE.kitchen.tileDark, 0, -0.07, 0, false));
  const tile = 0.36; const light: [number, number, number, number, number, number][] = [];
  const columns = Math.round(width / tile); const rows = Math.round(depth / tile);
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      if ((column + row) % 2) continue;
      light.push([width / columns - 0.01, 0.02, depth / rows - 0.01, -width / 2 + (column + 0.5) * (width / columns), 0.01, -depth / 2 + (row + 0.5) * (depth / rows)]);
    }
  }
  group.add(mergedBoxes(light, PALETTE.kitchen.tileLight));
  return group;
}

// --- Menu board --------------------------------------------------------------------------------

const MENU_LINES: readonly (readonly [item: string, price: string])[] = [
  ["Espresso", "3.25"], ["Cherry Latte", "5.00"], ["Cappuccino", "4.50"], ["Dirty Soda", "4.00"],
  ["GF Donut", "3.75"], ["Focaccia", "4.50"],
];
const hex = (color: number) => `#${color.toString(16).padStart(6, "0")}`;

/** Hand-lettered chalk menu drawn once onto a canvas. */
function chalkMenuTexture(): THREE.CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  const canvas = document.createElement("canvas"); canvas.width = 1024; canvas.height = 480;
  const context = canvas.getContext("2d"); if (!context) return undefined;
  context.fillStyle = hex(C.chalkboard); context.fillRect(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < 18; index += 1) {
    context.fillStyle = "rgba(239,233,216,0.035)";
    context.beginPath();
    context.ellipse(hash(index, 1) * 1024, hash(index, 2) * 480, 60 + hash(index, 3) * 120, 20 + hash(index, 4) * 40, hash(index, 5) * 3, 0, Math.PI * 2);
    context.fill();
  }
  const hand = "'Chalkboard SE', 'Marker Felt', 'Bradley Hand', 'Comic Sans MS', cursive";
  const chalk = (text: string, x: number, y: number, size: number, color: number, align: CanvasTextAlign = "left") => {
    context.font = `${size}px ${hand}`; context.textAlign = align; context.fillStyle = hex(color);
    context.globalAlpha = 0.92; context.fillText(text, x, y);
    context.globalAlpha = 0.25; context.fillText(text, x + 1.5, y + 1);
    context.globalAlpha = 1;
  };
  chalk("EXPLORADO", 512, 82, 66, C.chalkYellow, "center");
  context.strokeStyle = hex(C.chalk); context.lineWidth = 3; context.globalAlpha = 0.7;
  context.beginPath(); context.moveTo(310, 102); context.quadraticCurveTo(512, 112, 714, 100); context.stroke();
  context.globalAlpha = 1;
  MENU_LINES.forEach(([item, price], index) => {
    const y = 162 + index * 50;
    chalk(item, 150, y, 36, index < 4 ? C.chalk : C.chalkPink);
    chalk(price, 770, y, 36, C.chalkBlue, "right");
    context.strokeStyle = "rgba(239,233,216,0.3)"; context.setLineDash([4, 10]); context.lineWidth = 2;
    context.beginPath(); context.moveTo(150 + context.measureText(item).width + 14, y - 8); context.lineTo(680, y - 8); context.stroke();
    context.setLineDash([]);
  });
  context.strokeStyle = hex(C.chalk); context.lineWidth = 4; context.globalAlpha = 0.85;
  context.strokeRect(842, 250, 80, 62);
  context.beginPath(); context.arc(930, 281, 18, -Math.PI / 2, Math.PI / 2); context.stroke();
  for (const x of [862, 882, 902]) { context.beginPath(); context.moveTo(x, 238); context.bezierCurveTo(x - 10, 222, x + 10, 212, x, 196); context.stroke(); }
  context.strokeStyle = hex(C.chalkYellow);
  context.beginPath(); context.arc(880, 400, 46, Math.PI * 1.05, Math.PI * 1.95); context.stroke();
  context.beginPath(); context.arc(880, 388, 30, Math.PI * 1.1, Math.PI * 1.9); context.stroke();
  context.globalAlpha = 1;
  chalk("fresh baked daily · 100% GF", 150, 452, 28, C.chalkYellow);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  return texture;
}

export function createMenuBoard(): THREE.Group {
  const group = new THREE.Group(); group.name = "coffee shop menu board";
  group.add(
    box(3.2, 1.55, 0.1, C.chalkboard, 0, 2.7, 0),
    box(3.35, 0.08, 0.16, C.counterTop, 0, 3.52, 0),
    box(3.35, 0.08, 0.16, C.counterTop, 0, 1.88, 0),
    box(0.08, 1.7, 0.16, C.counterTop, -1.62, 2.7, 0),
    box(0.08, 1.7, 0.16, C.counterTop, 1.62, 2.7, 0),
  );
  const texture = chalkMenuTexture();
  if (texture) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.45), toonMaterial(0xffffff, { map: texture }, true));
    face.position.set(0, 2.7, 0.052); face.name = "chalk menu";
    group.add(face);
  } else {
    for (const [width, y] of [[1.45, 3.15], [1.9, 2.85], [1.6, 2.6], [1.8, 2.35]] as const) group.add(box(width, 0.045, 0.01, C.chalk, -0.2, y, 0.055));
  }
  return group;
}
