import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

/**
 * Carryable local art pieces & co-op props for Trimble Court Artisans:
 * hand-thrown ceramic vase, painted terracotta pot, swirled blown-glass orb,
 * turned aspen wood bowl, folk-art goose figurine, and a tabletop DO NOT TOUCH sign.
 * Metres, grounded at y = 0.
 */
const G = PALETTE.gallery;

function mesh(geometry: THREE.BufferGeometry, color: number, castShadow = true, options: Partial<THREE.MeshToonMaterialParameters> = {}): THREE.Mesh {
  const result = new THREE.Mesh(geometry, toonMaterial(color, options));
  result.castShadow = castShadow;
  result.receiveShadow = true;
  return result;
}

/** Hand-thrown turquoise-glazed ceramic vase (height ~0.38 m). */
export function createCeramicVase(): THREE.Group {
  const group = new THREE.Group();
  group.name = "turquoise ceramic vase";
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.085, 0.0),
    new THREE.Vector2(0.125, 0.12),
    new THREE.Vector2(0.115, 0.22),
    new THREE.Vector2(0.062, 0.31),
    new THREE.Vector2(0.076, 0.37),
    new THREE.Vector2(0.062, 0.38),
    new THREE.Vector2(0.048, 0.32),
  ];
  group.add(mesh(new THREE.LatheGeometry(profile, 14), G.turqGlaze));
  const glazeBand = mesh(new THREE.CylinderGeometry(0.126, 0.12, 0.055, 14), G.turqGlazeLight, false);
  glazeBand.position.y = 0.15;
  group.add(glazeBand);
  return group;
}

/** Warm painted terracotta pitcher/pot (height ~0.34 m). */
export function createTerracottaPot(): THREE.Group {
  const group = new THREE.Group();
  group.name = "painted terracotta pot";
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.095, 0.0),
    new THREE.Vector2(0.135, 0.11),
    new THREE.Vector2(0.12, 0.23),
    new THREE.Vector2(0.088, 0.31),
    new THREE.Vector2(0.102, 0.34),
    new THREE.Vector2(0.082, 0.34),
  ];
  group.add(mesh(new THREE.LatheGeometry(profile, 14), G.terracotta));
  const stripe = mesh(new THREE.CylinderGeometry(0.134, 0.132, 0.045, 14), G.ochre, false);
  stripe.position.y = 0.14;
  group.add(stripe);
  const handle = mesh(new THREE.TorusGeometry(0.068, 0.015, 6, 12, Math.PI), G.terracottaDark, false);
  handle.position.set(0.11, 0.2, 0);
  handle.rotation.z = -Math.PI / 2;
  group.add(handle);
  return group;
}

/** Swirled amber-and-cobalt blown-glass sculpture on a tiny dark wood base (height ~0.32 m). */
export function createBlownGlassSculpture(): THREE.Group {
  const group = new THREE.Group();
  group.name = "blown glass sculpture";
  const base = mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.045, 12), G.woodDark);
  base.position.y = 0.0225;
  const orb = mesh(new THREE.SphereGeometry(0.125, 14, 12), G.cobalt);
  orb.position.y = 0.175;
  const swirl = mesh(new THREE.TorusGeometry(0.11, 0.024, 8, 16), G.amberGlass, false);
  swirl.position.y = 0.18;
  swirl.rotation.set(0.7, 0.4, 0.3);
  const crest = mesh(new THREE.SphereGeometry(0.048, 10, 8), G.turqGlazeLight, false);
  crest.position.set(0.03, 0.28, 0.02);
  group.add(base, orb, swirl, crest);
  return group;
}

/** Turned Colorado aspen wood bowl on a dark wood foot (height ~0.21 m). */
export function createTurnedWoodBowl(): THREE.Group {
  const group = new THREE.Group();
  group.name = "turned wood bowl";
  const foot = mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.035, 14), G.woodDark);
  foot.position.y = 0.0175;
  const profile = [
    new THREE.Vector2(0.0, 0.03),
    new THREE.Vector2(0.095, 0.03),
    new THREE.Vector2(0.175, 0.11),
    new THREE.Vector2(0.195, 0.2),
    new THREE.Vector2(0.17, 0.21),
    new THREE.Vector2(0.14, 0.11),
    new THREE.Vector2(0.0, 0.065),
  ];
  group.add(foot, mesh(new THREE.LatheGeometry(profile, 14), G.wood));
  const rim = mesh(new THREE.TorusGeometry(0.182, 0.014, 6, 16), G.ochre, false);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.205;
  group.add(rim);
  return group;
}

/** Folk-art bronze-and-brass miniature goose sculpture on a plinth (height ~0.34 m). */
export function createGooseSculpture(): THREE.Group {
  const group = new THREE.Group();
  group.name = "folk art goose sculpture";
  const plinth = mesh(new THREE.BoxGeometry(0.2, 0.05, 0.22), G.woodDark);
  plinth.position.y = 0.025;
  const body = mesh(new THREE.SphereGeometry(0.085, 12, 10), PALETTE.fountain.bronzePatina);
  body.scale.set(0.85, 0.78, 1.35);
  body.position.set(0, 0.14, 0);
  const neck = mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.14, 10), PALETTE.fountain.bronzePatina);
  neck.position.set(0, 0.24, 0.065);
  neck.rotation.x = 0.18;
  const head = mesh(new THREE.SphereGeometry(0.036, 10, 8), PALETTE.fountain.bronzePatinaLight);
  head.position.set(0, 0.31, 0.08);
  const bill = mesh(new THREE.ConeGeometry(0.018, 0.055, 8), G.brass, false);
  bill.rotation.x = Math.PI / 2;
  bill.position.set(0, 0.305, 0.125);
  group.add(plinth, body, neck, head, bill);
  return group;
}

function hexCss(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

let cachedSignTexture: THREE.CanvasTexture | undefined;
function doNotTouchTexture(): THREE.CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  if (cachedSignTexture) return cachedSignTexture;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 360;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  ctx.fillStyle = hexCss(G.cubbyWhite);
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Thick red gallery warning border & top bar.
  ctx.strokeStyle = hexCss(G.neonRed);
  ctx.lineWidth = 22;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  ctx.fillStyle = hexCss(G.neonRed);
  ctx.fillRect(28, 28, canvas.width - 56, 78);

  ctx.fillStyle = hexCss(G.cubbyWhite);
  ctx.font = "900 44px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PLEASE", canvas.width / 2, 68);

  ctx.fillStyle = hexCss(G.ink);
  ctx.font = "900 92px system-ui, -apple-system, sans-serif";
  ctx.fillText("DO NOT", canvas.width / 2, 178);
  ctx.fillStyle = hexCss(G.neonRed);
  ctx.fillText("TOUCH!", canvas.width / 2, 276);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  cachedSignTexture = texture;
  return texture;
}

/** Chunky tabletop "DO NOT TOUCH!" gallery placard (width ~0.52 m, height ~0.40 m), angled toward the camera. */
export function createDoNotTouchSign(): THREE.Group {
  const group = new THREE.Group();
  group.name = "do not touch sign";

  const base = mesh(new THREE.BoxGeometry(0.5, 0.04, 0.2), G.brass);
  base.position.y = 0.02;

  const tilt = -0.38;
  const board = mesh(new THREE.BoxGeometry(0.52, 0.36, 0.034), G.cubbyWhite);
  board.position.set(0, 0.21, 0);
  board.rotation.x = tilt;

  const texture = doNotTouchTexture();
  if (texture) {
    const faceMat = new THREE.MeshBasicMaterial({ map: texture });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.34), faceMat);
    face.position.set(0, 0, 0.019);
    board.add(face);
  } else {
    const stripe = mesh(new THREE.BoxGeometry(0.42, 0.08, 0.01), G.neonRed, false);
    stripe.position.set(0, 0.08, 0.018);
    const textLine = mesh(new THREE.BoxGeometry(0.36, 0.045, 0.01), G.ink, false);
    textLine.position.set(0, -0.05, 0.018);
    board.add(stripe, textLine);
  }

  group.add(base, board);
  return group;
}
