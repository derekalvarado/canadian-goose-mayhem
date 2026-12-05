import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

const S = PALETTE.searsIceCream;

function hexCss(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

function box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, castShadow = true): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toonMaterial(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

function cyl(rt: number, rb: number, h: number, color: number, x: number, y: number, z: number, segs = 10, castShadow = true): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), toonMaterial(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

let cachedSearsTex: THREE.CanvasTexture | undefined;
function searsSignTexture(): THREE.CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  if (cachedSearsTex) return cachedSearsTex;
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  ctx.fillStyle = hexCss(S.searsNavy);
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = hexCss(S.searsTrim);
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  ctx.fillStyle = hexCss(S.searsTrim);
  ctx.font = "900 84px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("SEARS", canvas.width / 2, 74);

  ctx.fillStyle = hexCss(S.brass);
  ctx.font = "700 20px system-ui, sans-serif";
  ctx.fillText("DEPARTMENT STORE", canvas.width / 2, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSearsTex = tex;
  return tex;
}

let cachedIceCreamTex: THREE.CanvasTexture | undefined;
function iceCreamSignTexture(): THREE.CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  if (cachedIceCreamTex) return cachedIceCreamTex;
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 176;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  ctx.fillStyle = hexCss(S.iceCreamWhite);
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = hexCss(S.icePink);
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  // Cute double-scoop cone doodle on left & right.
  const drawCone = (cx: number, cy: number) => {
    ctx.fillStyle = hexCss(S.waffleCone);
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy + 4);
    ctx.lineTo(cx + 18, cy + 4);
    ctx.lineTo(cx, cy + 46);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexCss(S.scoopMint);
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hexCss(S.scoopStrawberry);
    ctx.beginPath();
    ctx.arc(cx, cy - 22, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hexCss(S.cherryRed);
    ctx.beginPath();
    ctx.arc(cx, cy - 38, 5.5, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCone(62, 92);
  drawCone(canvas.width - 62, 92);

  ctx.fillStyle = hexCss(S.icePink);
  ctx.font = "900 50px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("JACK & JILL'S", canvas.width / 2, 68);

  ctx.fillStyle = hexCss(S.searsNavy);
  ctx.font = "800 32px system-ui, sans-serif";
  ctx.fillText("ICE CREAM", canvas.width / 2, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedIceCreamTex = tex;
  return tex;
}

let cachedIceBoardTex: THREE.CanvasTexture | undefined;
function iceCreamBoardTexture(): THREE.CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  if (cachedIceBoardTex) return cachedIceBoardTex;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  ctx.fillStyle = hexCss(S.iceCreamWhite);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = hexCss(S.iceMint);
  ctx.lineWidth = 12;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  ctx.fillStyle = hexCss(S.icePink);
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("CONES", canvas.width / 2, 74);
  ctx.fillStyle = hexCss(S.searsNavy);
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.fillText("& SHAKES", canvas.width / 2, 114);

  // Waffle cone + strawberry scoop.
  ctx.fillStyle = hexCss(S.waffleCone);
  ctx.beginPath();
  ctx.moveTo(96, 198);
  ctx.lineTo(160, 198);
  ctx.lineTo(128, 286);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hexCss(S.scoopStrawberry);
  ctx.beginPath();
  ctx.arc(128, 182, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hexCss(S.cherryRed);
  ctx.beginPath();
  ctx.arc(128, 146, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedIceBoardTex = tex;
  return tex;
}

/** Giant sidewalk ice cream cone statue outside Jack & Jill's Ice Cream. */
function createGiantIceCreamCone(): THREE.Group {
  const group = new THREE.Group();
  group.name = "giant ice cream cone statue";
  // Round pedestal base.
  group.add(
    cyl(0.32, 0.36, 0.14, S.searsTrim, 0, 0.07, 0, 12),
    // Tall golden waffle cone (inverted cone).
    cyl(0.28, 0.06, 0.96, S.waffleCone, 0, 0.62, 0, 12),
  );
  // Three generous ice cream scoops + cherry on top!
  const scoop1 = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), toonMaterial(S.scoopVanilla));
  scoop1.position.set(0, 1.16, 0);
  scoop1.castShadow = true;
  const scoop2 = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), toonMaterial(S.scoopMint));
  scoop2.position.set(-0.04, 1.44, 0.02);
  scoop2.castShadow = true;
  const scoop3 = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), toonMaterial(S.scoopStrawberry));
  scoop3.position.set(0.03, 1.68, -0.01);
  scoop3.castShadow = true;
  const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), toonMaterial(S.cherryRed));
  cherry.position.set(0.03, 1.9, 0);
  group.add(scoop1, scoop2, scoop3, cherry);
  return group;
}

/** Pastel A-frame sidewalk sign for Jack & Jill's Ice Cream. */
function createIceCreamAFrame(): THREE.Group {
  const group = new THREE.Group();
  const front = new THREE.Group();
  front.position.set(0, 0.41, 0.095);
  front.rotation.x = -0.22;
  front.add(box(0.54, 0.82, 0.04, S.icePink, 0, 0, 0));
  const tex = iceCreamBoardTexture();
  if (tex) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.72), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.z = 0.022;
    front.add(face);
  } else {
    front.add(box(0.46, 0.72, 0.01, S.iceCreamWhite, 0, 0, 0.02, false));
  }
  const back = box(0.54, 0.82, 0.04, S.icePink, 0, 0.41, -0.095);
  back.rotation.x = 0.22;
  group.add(front, back);
  return group;
}

/** Outdoor ice cream parlor cafe table with two chairs. */
function createParlorTableSet(): THREE.Group {
  const group = new THREE.Group();
  // Round table.
  group.add(
    cyl(0.42, 0.42, 0.05, S.iceCreamWhite, 0, 0.72, 0, 12),
    cyl(0.04, 0.04, 0.7, S.iron, 0, 0.35, 0, 8),
    cyl(0.24, 0.26, 0.04, S.iron, 0, 0.02, 0, 10),
  );
  // Two matching mint-pastel chairs flanking the table.
  for (const side of [-1, 1] as const) {
    const cx = side * 0.62;
    group.add(
      cyl(0.2, 0.2, 0.04, S.iceMint, cx, 0.45, 0, 10),
      box(0.04, 0.44, 0.34, S.iceMint, cx + side * 0.18, 0.68, 0),
      cyl(0.02, 0.02, 0.44, S.iron, cx - 0.12, 0.22, -0.12, 6, false),
      cyl(0.02, 0.02, 0.44, S.iron, cx + 0.12, 0.22, -0.12, 6, false),
      cyl(0.02, 0.02, 0.44, S.iron, cx - 0.12, 0.22, 0.12, 6, false),
      cyl(0.02, 0.02, 0.44, S.iron, cx + 0.12, 0.22, 0.12, 6, false),
    );
  }
  return group;
}

/**
 * Connected Old Town commercial block: SEARS department store on the left,
 * seamlessly connected to JACK & JILL'S ICE CREAM parlor on the right, complete
 * with striped awning, giant sidewalk cone statue, A-frame sign, and parlor seating.
 */
export function createSearsIceCream(): THREE.Group {
  const group = new THREE.Group();
  group.name = "sears and jack and jills ice cream";

  const D = 4.6;
  const bodyZ = -0.4;
  const frontZ = bodyZ + D / 2; // +1.9

  // =========================================================================
  // LEFT WING: SEARS (x from -6.5 to +0.9, width 7.4, height 7.4)
  // =========================================================================
  const searsW = 7.4;
  const searsX = -2.8; // [-6.5 .. +0.9]
  const searsH = 7.4;
  group.add(
    box(searsW, searsH, D, S.searsBrick, searsX, searsH / 2, bodyZ),
    box(searsW + 0.16, 0.36, D + 0.22, S.searsTrim, searsX, searsH - 0.12, bodyZ),
    box(searsW + 0.06, 0.18, D + 0.1, S.roof, searsX, searsH + 0.14, bodyZ),
    // Mid-level stone cornice.
    box(searsW + 0.12, 0.24, 0.26, S.searsTrim, searsX, 3.68, frontZ + 0.04),
    // Corner pilasters.
    box(0.4, searsH - 0.3, 0.16, S.searsBrickShade, -6.3, (searsH - 0.3) / 2, frontZ + 0.03),
    box(0.36, searsH - 0.3, 0.16, S.searsBrickShade, 0.72, (searsH - 0.3) / 2, frontZ + 0.03),
  );

  // SEARS navy canopy + overhead signboard.
  group.add(
    box(searsW - 0.3, 0.32, 1.15, S.searsCanopy, searsX, 3.28, frontZ + 0.56),
    box(searsW - 0.26, 0.08, 1.2, S.searsTrim, searsX, 3.45, frontZ + 0.56, false),
    box(5.2, 1.05, 0.16, S.searsNavy, searsX, 4.32, frontZ + 0.08),
  );
  const searsTex = searsSignTexture();
  if (searsTex) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(5.08, 0.96), new THREE.MeshBasicMaterial({ map: searsTex }));
    face.position.set(searsX, 4.32, frontZ + 0.165);
    group.add(face);
  }

  // SEARS center double doors (at x = searsX = -2.8) + doormat.
  group.add(
    box(1.68, 2.52, 0.14, S.searsNavyDark, searsX, 1.26, frontZ + 0.05),
    box(0.62, 1.92, 0.04, S.windowInterior, searsX - 0.38, 1.38, frontZ + 0.13, false),
    box(0.62, 1.92, 0.04, S.windowInterior, searsX + 0.38, 1.38, frontZ + 0.13, false),
    box(0.05, 0.3, 0.06, S.brass, searsX - 0.07, 1.16, frontZ + 0.16, false),
    box(0.05, 0.3, 0.06, S.brass, searsX + 0.07, 1.16, frontZ + 0.16, false),
    box(1.5, 0.024, 0.7, S.doormat, searsX, 0.012, frontZ + 0.52, false),
  );

  // SEARS flanking display windows with department-store merchandise boxes.
  for (const wx of [searsX - 2.15, searsX + 2.15]) {
    group.add(
      box(2.26, 0.68, 0.4, S.searsNavy, wx, 0.34, frontZ + 0.15),
      box(2.3, 0.08, 0.44, S.searsNavyDark, wx, 0.7, frontZ + 0.17),
      box(2.14, 2.22, 0.06, S.windowBack, wx, 1.84, frontZ + 0.03, false),
      box(2.16, 0.08, 0.38, S.windowInterior, wx, 0.78, frontZ + 0.18, false),
      box(2.32, 0.12, 0.42, S.searsNavyDark, wx, 2.98, frontZ + 0.16, false),
      box(0.1, 2.24, 0.4, S.searsNavyDark, wx - 1.12, 1.84, frontZ + 0.16, false),
      box(0.1, 2.24, 0.4, S.searsNavyDark, wx + 1.12, 1.84, frontZ + 0.16, false),
      // Stacked merchandise display boxes inside the window.
      box(0.56, 0.44, 0.24, S.boxBlue, wx - 0.42, 1.04, frontZ + 0.2, false),
      box(0.46, 0.62, 0.24, S.boxTan, wx + 0.22, 1.13, frontZ + 0.2, false),
      box(0.36, 0.32, 0.2, S.boxRed, wx - 0.36, 1.42, frontZ + 0.2, false),
    );
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.14, 2.16),
      new THREE.MeshBasicMaterial({ color: S.windowGlass, transparent: true, opacity: 0.18 }),
    );
    glass.position.set(wx, 1.84, frontZ + 0.37);
    group.add(glass);
  }

  // SEARS 2nd-story windows (3 tall paired windows).
  for (const ux of [searsX - 2.2, searsX, searsX + 2.2]) {
    group.add(
      box(1.36, 1.62, 0.14, S.searsTrim, ux, 5.85, frontZ + 0.04),
      box(1.16, 1.4, 0.08, S.windowGlass, ux, 5.85, frontZ + 0.09, false),
      box(0.06, 1.4, 0.1, S.searsTrim, ux, 5.85, frontZ + 0.11, false),
      box(1.16, 0.06, 0.1, S.searsTrim, ux, 5.85, frontZ + 0.11, false),
      box(1.48, 0.12, 0.2, S.searsTrim, ux, 5.02, frontZ + 0.08, false),
    );
  }

  // =========================================================================
  // RIGHT WING: JACK & JILL'S ICE CREAM (x from +0.9 to +6.5, width 5.6, height 6.6)
  // =========================================================================
  const iceW = 5.6;
  const iceX = 3.7; // [+0.9 .. +6.5]
  const iceH = 6.6;
  group.add(
    box(iceW, iceH, D, S.iceWall, iceX, iceH / 2, bodyZ),
    // Cheerful pink & cream scalloped roofline trim.
    box(iceW + 0.16, 0.32, D + 0.22, S.icePink, iceX, iceH - 0.1, bodyZ),
    box(iceW + 0.06, 0.16, D + 0.1, S.roof, iceX, iceH + 0.12, bodyZ),
    // Mint-pastel cornice band.
    box(iceW + 0.12, 0.22, 0.24, S.iceMint, iceX, 3.55, frontZ + 0.04),
    // Right corner pilaster.
    box(0.36, iceH - 0.3, 0.16, S.iceWallShade, 6.32, (iceH - 0.3) / 2, frontZ + 0.03),
  );

  // JACK & JILL'S ICE CREAM overhead signboard.
  group.add(box(4.8, 1.12, 0.16, S.icePink, iceX, 4.3, frontZ + 0.08));
  const iceTex = iceCreamSignTexture();
  if (iceTex) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(4.68, 1.04), new THREE.MeshBasicMaterial({ map: iceTex }));
    face.position.set(iceX, 4.3, frontZ + 0.165);
    group.add(face);
  }

  // Pink-and-white striped ice cream parlor awning.
  const awning = new THREE.Group();
  awning.position.set(iceX, 3.16, frontZ + 0.62);
  const stripes = 9;
  const sw = 5.1 / stripes;
  for (let i = 0; i < stripes; i += 1) {
    const sx = -2.55 + (i + 0.5) * sw;
    const color = i % 2 === 0 ? S.icePink : S.iceCreamWhite;
    const slope = box(sw + 0.005, 0.1, 1.26, color, sx, 0, 0);
    slope.rotation.x = 0.34;
    const valance = box(sw + 0.005, 0.26, 0.06, color, sx, -0.31, 0.57, false);
    awning.add(slope, valance);
  }
  group.add(awning);

  // Parlor entrance door (left side of parlor wing at x = 2.25) + doormat.
  const iceDoorX = 2.25;
  group.add(
    box(1.36, 2.48, 0.14, S.iceMint, iceDoorX, 1.24, frontZ + 0.05),
    box(0.96, 1.7, 0.04, S.windowInterior, iceDoorX, 1.46, frontZ + 0.13, false),
    box(0.05, 0.24, 0.06, S.brass, iceDoorX + 0.36, 1.14, frontZ + 0.16, false),
    box(1.16, 0.024, 0.64, S.doormat, iceDoorX, 0.012, frontZ + 0.5, false),
  );

  // Walk-up scoop display window + serving counter ledge (right side of parlor wing at x = 4.65).
  const scoopX = 4.65;
  group.add(
    box(2.7, 0.96, 0.42, S.iceMint, scoopX, 0.48, frontZ + 0.15),
    // Wide tiled serving counter ledge!
    box(2.84, 0.1, 0.58, S.iceCreamWhite, scoopX, 0.99, frontZ + 0.22),
    box(2.54, 1.88, 0.06, S.windowInterior, scoopX, 1.96, frontZ + 0.03, false),
    box(2.74, 0.12, 0.42, S.icePink, scoopX, 2.92, frontZ + 0.16, false),
    box(0.1, 1.96, 0.4, S.icePink, scoopX - 1.32, 1.96, frontZ + 0.16, false),
    box(0.1, 1.96, 0.4, S.icePink, scoopX + 1.32, 1.96, frontZ + 0.16, false),
    // Colorful tubs of ice cream lined up behind the scoop window!
    cyl(0.16, 0.14, 0.22, S.scoopStrawberry, scoopX - 0.65, 1.15, frontZ + 0.2, 10, false),
    cyl(0.16, 0.14, 0.22, S.scoopMint, scoopX - 0.2, 1.15, frontZ + 0.2, 10, false),
    cyl(0.16, 0.14, 0.22, S.scoopVanilla, scoopX + 0.25, 1.15, frontZ + 0.2, 10, false),
    cyl(0.16, 0.14, 0.22, S.iceSky, scoopX + 0.7, 1.15, frontZ + 0.2, 10, false),
  );
  const scoopGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(2.56, 1.84),
    new THREE.MeshBasicMaterial({ color: S.windowGlass, transparent: true, opacity: 0.16 }),
  );
  scoopGlass.position.set(scoopX, 1.96, frontZ + 0.36);
  group.add(scoopGlass);

  // Parlor 2nd-story windows (2 cheerful windows with mint trim).
  for (const ux of [2.5, 4.9]) {
    group.add(
      box(1.18, 1.18, 0.14, S.iceMint, ux, 5.65, frontZ + 0.04),
      box(0.96, 0.96, 0.08, S.windowGlass, ux, 5.65, frontZ + 0.09, false),
      box(0.06, 0.96, 0.1, S.iceCreamWhite, ux, 5.65, frontZ + 0.11, false),
      box(0.96, 0.06, 0.1, S.iceCreamWhite, ux, 5.65, frontZ + 0.11, false),
    );
  }

  // =========================================================================
  // OUTDOOR ICE CREAM PARLOR DECOR (+z sidewalk)
  // =========================================================================
  const giantCone = createGiantIceCreamCone();
  giantCone.position.set(1.22, 0, frontZ + 0.72);
  group.add(giantCone);

  const aFrame = createIceCreamAFrame();
  aFrame.position.set(5.95, 0, frontZ + 0.76);
  aFrame.rotation.y = -0.32;
  group.add(aFrame);

  const tableSet = createParlorTableSet();
  tableSet.position.set(4.15, 0, frontZ + 1.05);
  group.add(tableSet);

  return group;
}
