import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

const C = PALETTE.clothingStore;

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

let cachedFasciaTex: THREE.CanvasTexture | undefined;
function fasciaSignTexture(): THREE.CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  if (cachedFasciaTex) return cachedFasciaTex;
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  ctx.fillStyle = hexCss(C.signBoard);
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = hexCss(C.brass);
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  // Little coat-hanger icon on the left & right.
  const drawHanger = (cx: number, cy: number) => {
    ctx.strokeStyle = hexCss(C.brass);
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.arc(cx, cy - 18, 9, Math.PI, Math.PI * 0.15, false);
    ctx.moveTo(cx, cy - 9);
    ctx.lineTo(cx - 28, cy + 12);
    ctx.lineTo(cx + 28, cy + 12);
    ctx.closePath();
    ctx.stroke();
  };
  drawHanger(58, 78);
  drawHanger(canvas.width - 58, 78);

  ctx.fillStyle = hexCss(C.trim);
  ctx.font = "700 44px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("OLD TOWN THREADS", canvas.width / 2, 70);

  ctx.fillStyle = hexCss(C.brass);
  ctx.font = "600 22px system-ui, sans-serif";
  ctx.fillText("APPAREL  ·  HATS  ·  VINTAGE", canvas.width / 2, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedFasciaTex = tex;
  return tex;
}

let cachedChalkTex: THREE.CanvasTexture | undefined;
function chalkboardTexture(): THREE.CanvasTexture | undefined {
  if (typeof document === "undefined") return undefined;
  if (cachedChalkTex) return cachedChalkTex;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  ctx.fillStyle = hexCss(C.chalkBoard);
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = hexCss(C.trim);
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  ctx.fillStyle = hexCss(C.bloomGold);
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("SALE!", canvas.width / 2, 74);

  ctx.fillStyle = hexCss(C.trim);
  ctx.font = "700 26px system-ui, sans-serif";
  ctx.fillText("NEW", canvas.width / 2, 142);
  ctx.fillText("ARRIVALS", canvas.width / 2, 176);

  // Cute dress silhouette doodle in chalk.
  ctx.fillStyle = hexCss(C.dressCoral);
  ctx.beginPath();
  ctx.moveTo(114, 212);
  ctx.lineTo(142, 212);
  ctx.lineTo(138, 240);
  ctx.lineTo(160, 284);
  ctx.lineTo(96, 284);
  ctx.lineTo(118, 240);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedChalkTex = tex;
  return tex;
}

/** A boutique window mannequin dressed in either a coral sundress + sunhat or a mustard jacket + scarf. */
function createMannequin(style: "dress" | "jacket"): THREE.Group {
  const group = new THREE.Group();
  // Stand base & pole.
  group.add(
    cyl(0.18, 0.2, 0.04, C.chalkFrame, 0, 0.02, 0, 10, false),
    cyl(0.024, 0.024, 0.72, C.brass, 0, 0.38, 0, 8, false),
  );
  // Torso & head.
  group.add(
    cyl(0.13, 0.1, 0.42, C.mannequin, 0, 0.96, 0, 10, false),
    cyl(0.042, 0.048, 0.1, C.mannequin, 0, 1.2, 0, 8, false),
  );
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), toonMaterial(C.mannequin));
  head.position.set(0, 1.32, 0);
  group.add(head);

  if (style === "dress") {
    // Coral sundress bodice + flared skirt + straw sunhat.
    group.add(
      cyl(0.138, 0.108, 0.32, C.dressCoral, 0, 0.96, 0, 10, false),
      cyl(0.115, 0.26, 0.48, C.dressCoral, 0, 0.58, 0, 12, false),
      // Wide straw sunhat tilted jauntily.
      cyl(0.26, 0.27, 0.024, C.strawHat, 0, 1.4, 0, 12, false),
      cyl(0.11, 0.125, 0.1, C.strawHat, 0, 1.45, 0, 10, false),
      cyl(0.126, 0.128, 0.03, C.hatRibbon, 0, 1.42, 0, 10, false),
    );
  } else {
    // Mustard blazer + navy scarf.
    group.add(
      cyl(0.145, 0.128, 0.44, C.sweaterMustard, 0, 0.94, 0, 10, false),
      box(0.08, 0.36, 0.09, C.sweaterMustard, -0.17, 0.92, 0, false),
      box(0.08, 0.36, 0.09, C.sweaterMustard, 0.17, 0.92, 0, false),
      cyl(0.11, 0.115, 0.08, C.scarfNavy, 0, 1.16, 0, 10, false),
      box(0.07, 0.28, 0.04, C.scarfNavy, 0.05, 1.0, 0.13, false),
    );
  }
  return group;
}

/** Rolling sidewalk clothing rack hung with colorful garments. */
function createOutdoorClothingRack(): THREE.Group {
  const group = new THREE.Group();
  group.name = "outdoor clothing rack";
  const width = 1.42;
  const height = 1.44;
  // Base feet, wheels, uprights, and top hanging rail.
  group.add(
    box(width, 0.035, 0.05, C.iron, 0, 0.08, 0),
    box(0.05, 0.035, 0.46, C.iron, -width / 2, 0.08, 0),
    box(0.05, 0.035, 0.46, C.iron, width / 2, 0.08, 0),
    cyl(0.02, 0.02, height - 0.08, C.chrome, -width / 2, height / 2 + 0.04, 0, 8),
    cyl(0.02, 0.02, height - 0.08, C.chrome, width / 2, height / 2 + 0.04, 0, 8),
  );
  const topBar = cyl(0.02, 0.02, width + 0.18, C.chrome, 0, height, 0, 8);
  topBar.rotation.z = Math.PI / 2;
  group.add(topBar);
  for (const wx of [-width / 2, width / 2]) {
    for (const wz of [-0.19, 0.19]) {
      group.add(cyl(0.036, 0.036, 0.03, C.iron, wx, 0.036, wz, 8, false));
    }
  }
  // 5 colorful hanging garments along the rail.
  const garments: readonly [number, number, number, number][] = [
    [-0.5, 0.72, C.dressCoral, 0.05],
    [-0.25, 0.58, C.jacketDenim, -0.04],
    [0.0, 0.62, C.sweaterMustard, 0.03],
    [0.25, 0.56, C.shirtSage, -0.05],
    [0.5, 0.68, C.scarfNavy, 0.04],
  ];
  for (const [gx, gh, color, tilt] of garments) {
    const garment = new THREE.Group();
    garment.position.set(gx, height - 0.04, 0);
    garment.rotation.z = tilt;
    // Little wooden hanger + garment body hanging perpendicular to the rail.
    const hanger = box(0.024, 0.025, 0.32, C.chalkFrame, 0, -0.05, 0, false);
    const body = box(0.085, gh, 0.34, color, 0, -0.08 - gh / 2, 0);
    garment.add(hanger, body);
    group.add(garment);
  }
  // Small woven display basket of rolled scarves beside the rack foot.
  group.add(
    cyl(0.2, 0.16, 0.28, C.strawHat, 0.94, 0.14, 0.04, 10),
    cyl(0.055, 0.055, 0.14, C.dressCoral, 0.88, 0.28, 0.02, 8, false),
    cyl(0.055, 0.055, 0.16, C.sweaterMustard, 0.98, 0.29, 0.08, 8, false),
    cyl(0.055, 0.055, 0.13, C.shirtSage, 0.96, 0.27, -0.04, 8, false),
  );
  return group;
}

/** Wooden A-frame sidewalk chalkboard sign ("SALE! NEW ARRIVALS"). */
function createAFrameSign(): THREE.Group {
  const group = new THREE.Group();
  group.name = "boutique a-frame sign";
  const front = new THREE.Group();
  front.position.set(0, 0.41, 0.095);
  front.rotation.x = -0.22;
  front.add(box(0.56, 0.82, 0.04, C.chalkFrame, 0, 0, 0));
  const tex = chalkboardTexture();
  if (tex) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.72), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.z = 0.022;
    front.add(face);
  } else {
    front.add(box(0.48, 0.72, 0.01, C.chalkBoard, 0, 0, 0.02, false));
  }
  const back = box(0.56, 0.82, 0.04, C.chalkFrame, 0, 0.41, -0.095);
  back.rotation.x = 0.22;
  group.add(front, back);
  return group;
}

/** Potted boxwood topiary in a terracotta planter flanking the shop door. */
function createPottedTopiary(): THREE.Group {
  const group = new THREE.Group();
  group.add(
    cyl(0.24, 0.18, 0.42, C.potTerracotta, 0, 0.21, 0, 10),
    cyl(0.26, 0.25, 0.06, C.potTerracotta, 0, 0.41, 0, 10),
    cyl(0.045, 0.05, 0.34, C.doorWood, 0, 0.56, 0, 8),
  );
  const lower = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), toonMaterial(C.foliage));
  lower.position.set(0, 0.82, 0);
  lower.castShadow = true;
  const upper = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), toonMaterial(C.foliageLight));
  upper.position.set(0, 1.18, 0);
  upper.castShadow = true;
  group.add(lower, upper);
  return group;
}

/**
 * Two-story historic Old Town clothing boutique with a striped awning, display
 * windows with dressed mannequins, outdoor rolling clothing rack, sidewalk
 * chalkboard A-frame, potted topiaries, and upper-story flower boxes.
 */
export function createClothingStore(): THREE.Group {
  const group = new THREE.Group();
  group.name = "old town clothing store";

  const W = 8.0;
  const D = 4.6;
  const H = 7.2;
  const bodyZ = -0.4; // Front facade sits at z = +1.9, back at z = -2.7.
  const frontZ = bodyZ + D / 2; // +1.9

  // --- Main two-story brick body & stepped roof parapet ---
  group.add(
    box(W, H, D, C.brick, 0, H / 2, bodyZ),
    box(W + 0.24, 0.34, D + 0.24, C.trim, 0, H - 0.12, bodyZ),
    box(W + 0.1, 0.18, D + 0.1, C.roof, 0, H + 0.14, bodyZ),
    // Mid-building stringcourse cornice separating storefront and upper story.
    box(W + 0.18, 0.22, 0.26, C.trim, 0, 3.62, frontZ + 0.04),
    // Corner pilasters framing the facade.
    box(0.42, H - 0.3, 0.16, C.brickShade, -W / 2 + 0.22, (H - 0.3) / 2, frontZ + 0.03),
    box(0.42, H - 0.3, 0.16, C.brickShade, W / 2 - 0.22, (H - 0.3) / 2, frontZ + 0.03),
  );

  // --- Ground-floor boutique storefront ---
  // Split teal wainscoting left and right of the doorway so the double doors reach cleanly to the mat.
  for (const side of [-1, 1] as const) {
    const wx = side * 2.35;
    group.add(
      box(2.7, 0.76, 0.44, C.wainscot, wx, 0.38, frontZ + 0.16),
      box(2.76, 0.08, 0.48, C.wainscotDark, wx, 0.78, frontZ + 0.18),
    );
  }
  // Storefront columns flanking the center door.
  group.add(
    box(0.24, 3.52, 0.22, C.wainscot, -0.92, 1.76, frontZ + 0.08),
    box(0.24, 3.52, 0.22, C.wainscot, 0.92, 1.76, frontZ + 0.08),
  );

  // Center double boutique door (flush in front of wall, full height down to threshold) + doormat + brass sconces.
  group.add(
    box(1.64, 2.52, 0.14, C.doorWood, 0, 1.26, frontZ + 0.05),
    box(0.58, 1.82, 0.04, C.windowInterior, -0.37, 1.38, frontZ + 0.13, false),
    box(0.58, 1.82, 0.04, C.windowInterior, 0.37, 1.38, frontZ + 0.13, false),
    box(0.05, 0.26, 0.06, C.brass, -0.07, 1.15, frontZ + 0.16, false),
    box(0.05, 0.26, 0.06, C.brass, 0.07, 1.15, frontZ + 0.16, false),
    // Transom window above door.
    box(1.56, 0.42, 0.1, C.windowGlass, 0, 2.74, frontZ + 0.06, false),
    // Welcome doormat.
    box(1.32, 0.024, 0.68, C.doormat, 0, 0.012, frontZ + 0.52, false),
  );
  // Warm brass wall sconces beside the door.
  for (const sx of [-0.92, 0.92]) {
    group.add(
      box(0.1, 0.24, 0.12, C.brass, sx, 2.15, frontZ + 0.22, false),
      new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), new THREE.MeshBasicMaterial({ color: C.windowInterior }))
        .translateX(sx).translateY(2.22).translateZ(frontZ + 0.28),
    );
  }

  // --- Left & right projecting glass display bays with dressed mannequins clearly visible inside ---
  for (const [wx, style] of [[-2.35, "dress"], [2.35, "jacket"]] as const) {
    // Warm cream interior backdrop mounted cleanly on the front wall, with a shallow stage shelf in front.
    group.add(
      box(2.44, 2.16, 0.06, C.windowBack, wx, 1.9, frontZ + 0.03, false),
      box(2.46, 0.08, 0.42, C.windowInterior, wx, 0.84, frontZ + 0.2, false),
      // Teal bay-window header & side mullions framing the showcase.
      box(2.68, 0.12, 0.46, C.wainscotDark, wx, 2.98, frontZ + 0.18, false),
      box(0.1, 2.2, 0.44, C.wainscotDark, wx - 1.28, 1.9, frontZ + 0.18, false),
      box(0.1, 2.2, 0.44, C.wainscotDark, wx + 1.28, 1.9, frontZ + 0.18, false),
    );
    const mannequin = createMannequin(style);
    mannequin.position.set(wx, 0.88, frontZ + 0.22);
    mannequin.rotation.y = style === "dress" ? 0.22 : -0.22;
    group.add(mannequin);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.46, 2.12),
      new THREE.MeshBasicMaterial({ color: C.windowGlass, transparent: true, opacity: 0.16 }),
    );
    glass.position.set(wx, 1.9, frontZ + 0.41);
    group.add(glass);
  }

  // --- Overhead boutique fascia signboard ("OLD TOWN THREADS") ---
  group.add(box(5.8, 0.92, 0.16, C.signBoard, 0, 4.18, frontZ + 0.08));
  const fasciaTex = fasciaSignTexture();
  if (fasciaTex) {
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(5.68, 0.84), new THREE.MeshBasicMaterial({ map: fasciaTex }));
    signFace.position.set(0, 4.18, frontZ + 0.165);
    group.add(signFace);
  }

  // --- Striped sage-teal & cream boutique awning ---
  const awning = new THREE.Group();
  awning.position.set(0, 3.22, frontZ + 0.62);
  const stripeCount = 11;
  const stripeW = 7.2 / stripeCount;
  for (let i = 0; i < stripeCount; i += 1) {
    const sx = -3.6 + (i + 0.5) * stripeW;
    const color = i % 2 === 0 ? C.awningTeal : C.awningCream;
    const slope = box(stripeW + 0.005, 0.1, 1.28, color, sx, 0, 0);
    slope.rotation.x = 0.34;
    const valance = box(stripeW + 0.005, 0.26, 0.06, color, sx, -0.32, 0.58, false);
    awning.add(slope, valance);
  }
  group.add(awning);

  // --- Upper-story windows with shutters & flower boxes ---
  for (const ux of [-2.4, 0, 2.4]) {
    group.add(
      // Window frame & glass.
      box(1.18, 1.56, 0.14, C.trim, ux, 5.65, frontZ + 0.04),
      box(0.96, 1.34, 0.08, C.windowGlass, ux, 5.65, frontZ + 0.09, false),
      box(0.06, 1.34, 0.1, C.trim, ux, 5.65, frontZ + 0.11, false),
      box(0.96, 0.06, 0.1, C.trim, ux, 5.65, frontZ + 0.11, false),
      // Teal louvered shutters.
      box(0.36, 1.52, 0.08, C.wainscot, ux - 0.78, 5.65, frontZ + 0.06, false),
      box(0.36, 1.52, 0.08, C.wainscot, ux + 0.78, 5.65, frontZ + 0.06, false),
      // Window flower box with greenery & blossoms resting snugly inside the planter.
      box(1.28, 0.22, 0.26, C.wainscotDark, ux, 4.82, frontZ + 0.16, false),
      box(1.16, 0.14, 0.2, C.foliage, ux, 4.93, frontZ + 0.16, false),
    );
    for (const [bx, color] of [[-0.36, C.bloomPink], [0, C.bloomGold], [0.36, C.bloomPink]] as const) {
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 6), toonMaterial(color));
      bloom.position.set(ux + bx, 5.01, frontZ + 0.18);
      group.add(bloom);
    }
  }

  // --- Outdoor sidewalk decor (rolling rack, A-frame chalkboard, potted topiaries) ---
  const rack = createOutdoorClothingRack();
  rack.position.set(-2.55, 0, frontZ + 0.78);
  rack.rotation.y = 0.12;
  group.add(rack);

  const aFrame = createAFrameSign();
  aFrame.position.set(2.55, 0, frontZ + 0.76);
  aFrame.rotation.y = -0.28;
  group.add(aFrame);

  for (const tx of [-1.18, 1.18]) {
    const topiary = createPottedTopiary();
    topiary.position.set(tx, 0, frontZ + 0.42);
    group.add(topiary);
  }

  return group;
}
