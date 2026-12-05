import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";
import type { WorldEntityState } from "./simulation/Simulation.ts";

const G = PALETTE.gallery;

function hexCss(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

let cachedPortraitTexture: THREE.CanvasTexture | undefined;
let cachedBrokenTexture: THREE.CanvasTexture | undefined;

/** Paints an unmistakable Renaissance portrait (Mona Lisa vibe, no label) onto a canvas. */
function drawRenaissancePortrait(ctx: CanvasRenderingContext2D, w: number, h: number, cracked: boolean): void {
  // Warm golden-sepia atmospheric sky & distant misty hills.
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, "#7c8c78");
  sky.addColorStop(0.55, "#b7a982");
  sky.addColorStop(1, "#8d7d59");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Winding distant river & misty Tuscan hills.
  ctx.fillStyle = "#626a52";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.quadraticCurveTo(w * 0.25, h * 0.36, w * 0.5, h * 0.48);
  ctx.quadraticCurveTo(w * 0.78, h * 0.34, w, h * 0.46);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#8aa09a";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(w * 0.1, h * 0.58);
  ctx.quadraticCurveTo(w * 0.24, h * 0.5, w * 0.18, h * 0.44);
  ctx.stroke();

  // Dark Renaissance gown & draped sleeves.
  ctx.fillStyle = "#2b251f";
  ctx.beginPath();
  ctx.moveTo(w * 0.14, h);
  ctx.quadraticCurveTo(w * 0.18, h * 0.62, w * 0.38, h * 0.56);
  ctx.lineTo(w * 0.62, h * 0.56);
  ctx.quadraticCurveTo(w * 0.82, h * 0.62, w * 0.86, h);
  ctx.closePath();
  ctx.fill();

  // Warm ochre-gold bodice trim.
  ctx.fillStyle = "#5c482c";
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.68, w * 0.17, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Neck & chest.
  ctx.fillStyle = "#dfbe95";
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.56, w * 0.12, h * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // Long dark center-parted hair framing the face.
  ctx.fillStyle = "#241913";
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.39, w * 0.19, h * 0.21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(w * 0.32, h * 0.38, w * 0.36, h * 0.2);

  // Face (warm ivory-peach oval).
  ctx.fillStyle = "#e7c79f";
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.38, w * 0.125, h * 0.145, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft shadow on cheek & chin.
  ctx.fillStyle = "rgba(92, 62, 36, 0.18)";
  ctx.beginPath();
  ctx.ellipse(w * 0.56, h * 0.42, w * 0.06, h * 0.09, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Knowing eyes looking slightly toward the viewer.
  ctx.fillStyle = "#221812";
  ctx.beginPath();
  ctx.ellipse(w * 0.455, h * 0.365, 6, 4.5, 0, 0, Math.PI * 2);
  ctx.ellipse(w * 0.545, h * 0.365, 6, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff8ee";
  ctx.beginPath();
  ctx.arc(w * 0.452, h * 0.362, 1.8, 0, Math.PI * 2);
  ctx.arc(w * 0.542, h * 0.362, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Subtle nose bridge.
  ctx.strokeStyle = "#b78d62";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.37);
  ctx.lineTo(w * 0.492, h * 0.415);
  ctx.lineTo(w * 0.508, h * 0.42);
  ctx.stroke();

  // The famous enigmatic sly smile.
  ctx.strokeStyle = "#7a4438";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(w * 0.455, h * 0.455);
  ctx.quadraticCurveTo(w * 0.5, h * 0.472, w * 0.548, h * 0.45);
  ctx.stroke();

  // Folded hands resting gracefully at the bottom.
  ctx.fillStyle = "#e3c196";
  ctx.beginPath();
  ctx.ellipse(w * 0.47, h * 0.85, w * 0.11, h * 0.042, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.54, h * 0.82, w * 0.11, h * 0.042, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Subtle dark Renaissance vignette around the edges.
  ctx.strokeStyle = "rgba(25, 18, 12, 0.35)";
  ctx.lineWidth = 22;
  ctx.strokeRect(0, 0, w, h);

  if (cracked) {
    // Dramatic jagged canvas tear & splintered crack when dropped!
    ctx.strokeStyle = "#1b1410";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.12);
    ctx.lineTo(w * 0.42, h * 0.38);
    ctx.lineTo(w * 0.36, h * 0.56);
    ctx.lineTo(w * 0.68, h * 0.74);
    ctx.lineTo(w * 0.84, h * 0.92);
    ctx.stroke();

    ctx.strokeStyle = hexCss(G.wallCream);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.42, h * 0.38);
    ctx.lineTo(w * 0.65, h * 0.25);
    ctx.moveTo(w * 0.36, h * 0.56);
    ctx.lineTo(w * 0.15, h * 0.72);
    ctx.stroke();
  }
}

function portraitTexture(cracked: boolean): THREE.CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  if (!cracked && cachedPortraitTexture) return cachedPortraitTexture;
  if (cracked && cachedBrokenTexture) return cachedBrokenTexture;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 340;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  drawRenaissancePortrait(ctx, canvas.width, canvas.height, cracked);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  if (cracked) cachedBrokenTexture = texture;
  else cachedPortraitTexture = texture;
  return texture;
}

function box(w: number, h: number, d: number, color: number, castShadow = true): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toonMaterial(color));
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

/**
 * The gallery's prized Renaissance portrait shrine: ornate gilded frame hung by a
 * brass wire from a wall hook down to a floor-level cleat, with a candlelit display
 * shelf directly underneath (where the "DO NOT TOUCH!" sign rests).
 *
 * When `entity.active` flips to `false`, the wire snaps slack and the framed painting
 * tumbles off the wall and breaks on the floor!
 */
export function createGalleryMasterpiece(): THREE.Group {
  const group = new THREE.Group();
  group.name = "gallery masterpiece shrine";

  // --- Console shelf underneath the painting (top at y = 0.78 m) ---
  const shelfTop = box(1.9, 0.07, 0.52, G.woodDark);
  shelfTop.position.set(0, 0.745, 0.26);
  const shelfApron = box(1.76, 0.08, 0.44, G.oakBlonde);
  shelfApron.position.set(0, 0.67, 0.26);
  const shelfLower = box(1.72, 0.05, 0.42, G.woodDark);
  shelfLower.position.set(0, 0.22, 0.26);
  group.add(shelfTop, shelfApron, shelfLower);

  for (const x of [-0.82, 0.82]) {
    for (const z of [0.08, 0.44]) {
      const leg = box(0.07, 0.71, 0.07, G.woodDark);
      leg.position.set(x, 0.355, z);
      group.add(leg);
    }
  }

  // Velvet runner under the "Do Not Touch" sign spot in the center of the shelf.
  const runner = box(0.76, 0.012, 0.46, G.velvet, false);
  runner.position.set(0, 0.786, 0.26);
  group.add(runner);

  // --- Warm glowing pillar candles flanking the shelf ---
  const flames: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  const candleSpecs: readonly [number, number, number, number][] = [
    [-0.72, 0.2, 0.22, 0.0],
    [-0.56, 0.14, 0.34, 1.4],
    [-0.63, 0.11, 0.14, 2.7],
    [0.72, 0.19, 0.22, 0.9],
    [0.56, 0.13, 0.34, 2.1],
    [0.64, 0.1, 0.14, 3.6],
  ];
  for (const [cx, height, cz, phase] of candleSpecs) {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.02, 10), toonMaterial(G.brass));
    holder.position.set(cx, 0.79, cz);
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, height, 10), toonMaterial(G.cubbyWhite));
    wax.position.set(cx, 0.8 + height / 2, cz);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.068, 7), new THREE.MeshBasicMaterial({ color: G.sunlight }));
    const baseY = 0.8 + height + 0.036;
    flame.position.set(cx, baseY, cz);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: G.amberGlass, transparent: true, opacity: 0.38 }));
    halo.position.set(0, -0.005, 0);
    flame.add(halo);
    group.add(holder, wax, flame);
    flames.push({ mesh: flame, baseY, phase });
  }

  // --- Wall hanging hook & wire cleat (goose pulls the wire right here!) ---
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), toonMaterial(G.brass));
  hook.rotation.x = Math.PI / 2;
  hook.position.set(0, 2.74, 0.04);
  group.add(hook);

  // Brass wall cleat on the right side of the shelf at goose beak height (y = 0.42).
  const cleatBase = box(0.14, 0.18, 0.05, G.brass, false);
  cleatBase.position.set(1.04, 0.42, 0.04);
  const cleatPin = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8), toonMaterial(G.ochre));
  cleatPin.rotation.x = Math.PI / 2;
  cleatPin.position.set(1.04, 0.42, 0.1);
  group.add(cleatBase, cleatPin);

  // Taut hanging wire (V from frame to hook + tension cable down to the cleat).
  const tautWire = new THREE.Group();
  tautWire.name = "taut hanging wire";
  const wireMat = toonMaterial(G.brass);
  const leftV = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.56, 6), wireMat);
  leftV.position.set(-0.22, 2.54, 0.045);
  leftV.rotation.z = -0.78;
  const rightV = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.56, 6), wireMat);
  rightV.position.set(0.22, 2.54, 0.045);
  rightV.rotation.z = 0.78;
  // Tension line from hook across to right pulley, then straight down to the floor-level cleat.
  const topPulley = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 10), toonMaterial(G.brass));
  topPulley.rotation.x = Math.PI / 2;
  topPulley.position.set(1.04, 2.74, 0.05);
  const topSpan = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.04, 6), wireMat);
  topSpan.rotation.z = Math.PI / 2;
  topSpan.position.set(0.52, 2.74, 0.05);
  const dropLine = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.32, 6), wireMat);
  dropLine.position.set(1.04, 1.58, 0.06);
  // Little brass pull-loop hanging off the cleat so players immediately notice it!
  const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 6, 14), toonMaterial(G.ochre));
  pullRing.position.set(1.04, 0.34, 0.14);
  tautWire.add(leftV, rightV, topSpan, dropLine, pullRing);
  group.add(topPulley, tautWire);

  // Slack broken wire coiled on the floor after the goose pulls it.
  const slackWire = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 6, 16), wireMat);
  slackWire.rotation.x = Math.PI / 2;
  slackWire.position.set(1.04, 0.018, 0.34);
  slackWire.visible = false;
  group.add(slackWire);

  // --- Ornate gilded framed portrait (pivots/drops when broken!) ---
  const painting = new THREE.Group();
  painting.name = "renaissance portrait";
  painting.position.set(0, 1.88, 0.06);

  const frameW = 1.18;
  const frameH = 1.48;
  const border = 0.11;
  const topBar = box(frameW, border, 0.08, G.ochre);
  topBar.position.y = (frameH - border) / 2;
  const botBar = box(frameW, border, 0.08, G.ochre);
  botBar.position.y = -(frameH - border) / 2;
  const leftBar = box(border, frameH - border * 2, 0.08, G.ochre);
  leftBar.position.x = -(frameW - border) / 2;
  const rightBar = box(border, frameH - border * 2, 0.08, G.ochre);
  rightBar.position.x = (frameW - border) / 2;
  // Inner gilded fillet & backing.
  const backing = box(frameW - 0.14, frameH - 0.14, 0.04, G.woodDark, false);
  backing.position.z = -0.01;
  painting.add(topBar, botBar, leftBar, rightBar, backing);

  const intactTex = portraitTexture(false);
  const brokenTex = portraitTexture(true);
  const canvasMat = intactTex
    ? new THREE.MeshBasicMaterial({ map: intactTex })
    : toonMaterial(G.ochre);
  const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(frameW - border * 2, frameH - border * 2), canvasMat);
  canvasMesh.position.z = 0.025;
  painting.add(canvasMesh);

  // Small gilded museum picture light above the frame.
  const lampBar = box(0.56, 0.045, 0.12, G.brass, false);
  lampBar.position.set(0, 2.68, 0.14);
  const lampGlow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.02, 0.06), new THREE.MeshBasicMaterial({ color: G.sunlight }));
  lampGlow.position.set(0, 2.65, 0.14);
  group.add(lampBar, lampGlow, painting);

  // Splintered gold frame shards that scatter onto the floor when it crashes.
  const shards = new THREE.Group();
  shards.name = "broken frame shards";
  shards.visible = false;
  const shardSpecs: readonly [number, number, number, number][] = [
    [-0.58, 0.025, 0.96, 0.45],
    [0.52, 0.025, 1.08, -0.62],
    [0.14, 0.025, 1.24, 1.15],
    [-0.24, 0.025, 0.82, -0.25],
  ];
  for (const [sx, sy, sz, rotY] of shardSpecs) {
    const piece = box(0.24, 0.04, 0.06, G.ochre, false);
    piece.position.set(sx, sy, sz);
    piece.rotation.y = rotY;
    shards.add(piece);
  }
  group.add(shards);

  // --- Live state & animation (dynamic, so staticMeshBake leaves this group animated) ---
  let isBroken = false;
  let fallProgress = 0;
  let clock = 0;

  group.userData.syncState = (entity: WorldEntityState) => {
    const broken = entity.active === true;
    if (broken === isBroken) return;
    isBroken = broken;
    tautWire.visible = !broken;
    slackWire.visible = broken;
    if (!broken) {
      fallProgress = 0;
      painting.position.set(0, 1.88, 0.06);
      painting.rotation.set(0, 0, 0);
      shards.visible = false;
      if (intactTex && canvasMat instanceof THREE.MeshBasicMaterial) {
        canvasMat.map = intactTex;
        canvasMat.needsUpdate = true;
      }
    }
  };

  group.userData.update = (delta: number) => {
    clock += delta;
    for (const f of flames) {
      const flick = Math.sin(clock * 11 + f.phase) * 0.14 + Math.sin(clock * 17 + f.phase * 1.7) * 0.08;
      f.mesh.scale.set(1 - flick * 0.25, 1 + flick, 1 - flick * 0.25);
      f.mesh.position.y = f.baseY + flick * 0.008;
    }
    if (isBroken && fallProgress < 1) {
      fallProgress = Math.min(1, fallProgress + delta * 3.8);
      const t = fallProgress * fallProgress; // ease-in gravity drop
      // Crashes down in front of the candle shelf onto the wood floor, cracked and crooked.
      painting.position.set(
        0.08 * t,
        THREE.MathUtils.lerp(1.88, 0.1, t),
        THREE.MathUtils.lerp(0.06, 0.94, t),
      );
      painting.rotation.set(
        -Math.PI / 2 * 0.92 * t,
        0.22 * t,
        -0.18 * t,
      );
      if (fallProgress >= 0.85 && !shards.visible) {
        shards.visible = true;
        if (brokenTex && canvasMat instanceof THREE.MeshBasicMaterial) {
          canvasMat.map = brokenTex;
          canvasMat.needsUpdate = true;
        }
      }
    }
  };

  return group;
}
