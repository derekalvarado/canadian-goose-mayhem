/// <reference types="vite/client" />
import * as THREE from "three";
import { createPointedPlanter } from "../../game/PointedPlanterView.ts";
import { createTownBed } from "../../game/OldTownViews.ts";
import { STORYBOOK_LIGHTING, toonMaterial } from "../../game/toonMaterial.ts";
import { getWorldAsset } from "../../game/worldAssets.ts";

/**
 * Dev-only multi-view preview lab for the pointed plaza planter, matching the
 * layout and storybook lighting of the character labs.
 */

interface PlanterEntry {
  name: string;
  meta: string;
  notes: string;
  assetId: string;
  build(): THREE.Group;
  frameHalfX: number;
  frameHalfSide: number;
  orbitDistance: number;
  closeupTarget: [number, number, number];
  closeupOffset: [number, number, number];
}

const ENTRIES: readonly PlanterEntry[] = [
  {
    name: "Pointed plaza planter (new)",
    meta: "9.2 m × 3.04 m (~30 ft × 10 ft) · oldtown.pointed-planter",
    notes: "Pointed hexagonal concrete walls with segmented sandstone coping, packed with arching fountain grasses, crimson canna spikes, magenta/pink/coral 5-petal impatiens, and a trailing blue-violet edge.",
    assetId: "oldtown.pointed-planter",
    build: createPointedPlanter,
    frameHalfX: 5.2,
    frameHalfSide: 5.2,
    orbitDistance: 13.2,
    closeupTarget: [2.15, 0.72, 0.25],
    closeupOffset: [2.6, 1.85, 2.75],
  },
  {
    name: "Existing flower bed (comparison)",
    meta: "4.75 m × 1.85 m (~15.6 ft × 6 ft) · oldtown.flower-bed",
    notes: "Current rectangular brick flower bed shown at the same camera scale for comparison.",
    assetId: "oldtown.flower-bed",
    build: createTownBed,
    frameHalfX: 5.2,
    frameHalfSide: 5.2,
    orbitDistance: 13.2,
    closeupTarget: [0.6, 0.65, 0],
    closeupOffset: [2.6, 1.85, 2.75],
  },
];

const canvas = document.querySelector<HTMLCanvasElement>("#gl")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.setScissorTest(true);

// 1-meter checkerboard floor texture matching the character labs.
const floorTexture = (() => {
  const size = 128;
  const paint = document.createElement("canvas");
  paint.width = paint.height = size;
  const ctx = paint.getContext("2d")!;
  ctx.fillStyle = "#e5e0d3";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#d4cebd";
  ctx.fillRect(0, 0, size / 2, size / 2);
  ctx.fillRect(size / 2, size / 2, size / 2, size / 2);
  const texture = new THREE.CanvasTexture(paint);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.NearestFilter;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
})();

function buildColliderOverlay(assetId: string): THREE.Group {
  const group = new THREE.Group();
  const def = getWorldAsset(assetId);
  if (!def) return group;
  const mat = new THREE.MeshBasicMaterial({
    color: 0x2e8b57,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1b5e38, wireframe: true });
  for (const c of def.colliders) {
    const geo =
      c.shape === "box"
        ? new THREE.BoxGeometry((c.halfWidth ?? 0.5) * 2, 0.62, (c.halfDepth ?? 0.5) * 2)
        : new THREE.CylinderGeometry(c.radius ?? 0.3, c.radius ?? 0.3, 0.62, 16);
    const fill = new THREE.Mesh(geo, mat);
    fill.position.set(c.x, 0.31, c.z);
    const wire = new THREE.Mesh(geo, wireMat);
    wire.position.set(c.x, 0.31, c.z);
    group.add(fill, wire);
  }
  group.visible = false;
  return group;
}

interface OrbitState {
  yaw: number;
  pitch: number;
  distance: number;
}

interface CardView {
  element: HTMLElement;
  camera: THREE.Camera;
  kind: "orbit" | "closeup" | "top" | "side";
  baseTarget: THREE.Vector3;
  orbit?: OrbitState;
}

interface Card {
  scene: THREE.Scene;
  model: THREE.Group;
  colliderGroup: THREE.Group;
  views: CardView[];
}

const DEFAULT_YAW = 0.62;
const DEFAULT_PITCH = 0.62;

let spinning = false;
let showColliders = false;
let zoomed = new URLSearchParams(location.search).has("zoom");
if (zoomed) document.body.classList.add("zoom");

const cardsRoot = document.querySelector<HTMLElement>("#cards")!;
const cards: Card[] = [];

function createScene(entry: PlanterEntry): { scene: THREE.Scene; model: THREE.Group; colliderGroup: THREE.Group } {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf2efe7);
  scene.add(new THREE.AmbientLight(0xffffff, STORYBOOK_LIGHTING.ambient));

  const sun = new THREE.DirectionalLight(0xffffff, STORYBOOK_LIGHTING.sun + Math.PI * 0.26);
  sun.position.set(-6, 12, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 30 });
  scene.add(sun);

  const floorTex = floorTexture.clone();
  floorTex.needsUpdate = true;
  floorTex.repeat.set(12, 12); // 24 m / 12 = 2 m per repeat -> 1 m per square
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    toonMaterial(0xffffff, { map: floorTex }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const model = entry.build();
  scene.add(model);

  const colliderGroup = buildColliderOverlay(entry.assetId);
  scene.add(colliderGroup);

  return { scene, model, colliderGroup };
}

function attachOrbit(el: HTMLElement, state: OrbitState, minDist: number, maxDist: number): void {
  el.classList.add("orbit");
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  el.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    state.yaw -= dx * 0.008;
    state.pitch = Math.max(0.12, Math.min(1.48, state.pitch + dy * 0.007));
  });
  el.addEventListener("pointerup", () => { dragging = false; });
  el.addEventListener("pointercancel", () => { dragging = false; });
  el.addEventListener("wheel", (e) => {
    e.preventDefault();
    state.distance = Math.max(minDist, Math.min(maxDist, state.distance * (1 + e.deltaY * 0.0012)));
  }, { passive: false });
}

for (const entry of ENTRIES) {
  const { scene, model, colliderGroup } = createScene(entry);

  const section = document.createElement("section");
  section.className = "card";
  section.innerHTML = `
    <header>
      <h2>${entry.name}</h2>
      <span class="meta">${entry.meta}</span>
    </header>
    <p class="notes">${entry.notes}</p>
    <div class="views">
      <figure><div class="view" data-kind="orbit"></div><figcaption>Game camera (drag to orbit)</figcaption></figure>
      <figure><div class="view" data-kind="closeup"></div><figcaption>Plant &amp; coping close-up (drag to orbit)</figcaption></figure>
      <figure><div class="view" data-kind="top"></div><figcaption>Top-down (1 m squares)</figcaption></figure>
      <figure><div class="view" data-kind="side"></div><figcaption>Side profile</figcaption></figure>
    </div>
  `;
  cardsRoot.append(section);

  const orbitCam = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const orbitState: OrbitState = { yaw: DEFAULT_YAW, pitch: DEFAULT_PITCH, distance: entry.orbitDistance };

  const closeupCam = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  const closeupDist = Math.hypot(...entry.closeupOffset);
  const closeupState: OrbitState = {
    yaw: Math.atan2(entry.closeupOffset[0], entry.closeupOffset[2]),
    pitch: Math.asin(entry.closeupOffset[1] / closeupDist),
    distance: closeupDist,
  };

  const topCam = new THREE.OrthographicCamera(-entry.frameHalfX, entry.frameHalfX, entry.frameHalfX, -entry.frameHalfX, 0.1, 40);
  topCam.position.set(0, 15, 0);
  topCam.up.set(0, 0, -1);
  topCam.lookAt(0, 0, 0);

  const sideCam = new THREE.OrthographicCamera(-entry.frameHalfSide, entry.frameHalfSide, entry.frameHalfSide, -entry.frameHalfSide, 0.1, 40);
  sideCam.position.set(0, 0.85, 14);
  sideCam.lookAt(0, 0.85, 0);

  const orbitEl = section.querySelector<HTMLElement>('[data-kind="orbit"]')!;
  const closeupEl = section.querySelector<HTMLElement>('[data-kind="closeup"]')!;
  const topEl = section.querySelector<HTMLElement>('[data-kind="top"]')!;
  const sideEl = section.querySelector<HTMLElement>('[data-kind="side"]')!;

  attachOrbit(orbitEl, orbitState, 4, 24);
  attachOrbit(closeupEl, closeupState, 1.4, 9);

  cards.push({
    scene,
    model,
    colliderGroup,
    views: [
      { element: orbitEl, camera: orbitCam, kind: "orbit", baseTarget: new THREE.Vector3(0, 0.55, 0), orbit: orbitState },
      { element: closeupEl, camera: closeupCam, kind: "closeup", baseTarget: new THREE.Vector3(...entry.closeupTarget), orbit: closeupState },
      { element: topEl, camera: topCam, kind: "top", baseTarget: new THREE.Vector3(0, 0, 0) },
      { element: sideEl, camera: sideCam, kind: "side", baseTarget: new THREE.Vector3(0, 0.85, 0) },
    ],
  });
}

const spinBtn = document.querySelector<HTMLButtonElement>("#spin")!;
const collidersBtn = document.querySelector<HTMLButtonElement>("#colliders")!;
const zoomBtn = document.querySelector<HTMLButtonElement>("#zoom")!;
const resetBtn = document.querySelector<HTMLButtonElement>("#reset")!;

zoomBtn.setAttribute("aria-pressed", String(zoomed));

spinBtn.addEventListener("click", () => {
  spinning = !spinning;
  spinBtn.setAttribute("aria-pressed", String(spinning));
});
collidersBtn.addEventListener("click", () => {
  showColliders = !showColliders;
  collidersBtn.setAttribute("aria-pressed", String(showColliders));
  for (const card of cards) card.colliderGroup.visible = showColliders;
});
zoomBtn.addEventListener("click", () => {
  zoomed = !zoomed;
  document.body.classList.toggle("zoom", zoomed);
  zoomBtn.setAttribute("aria-pressed", String(zoomed));
});
resetBtn.addEventListener("click", () => {
  cards.forEach((card, i) => {
    const entry = ENTRIES[i];
    const orbit = card.views[0].orbit!;
    orbit.yaw = DEFAULT_YAW;
    orbit.pitch = DEFAULT_PITCH;
    orbit.distance = entry.orbitDistance;

    const close = card.views[1].orbit!;
    const d = Math.hypot(...entry.closeupOffset);
    close.yaw = Math.atan2(entry.closeupOffset[0], entry.closeupOffset[2]);
    close.pitch = Math.asin(entry.closeupOffset[1] / d);
    close.distance = d;
  });
});

let lastTime = performance.now();

function render(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
  }
  renderer.setScissorTest(false);
  renderer.setClearColor(0x000000, 0); // scene backgrounds leave an opaque clear colour behind
  renderer.clear();
  renderer.setScissorTest(true);

  for (const card of cards) {
    if (spinning) {
      card.views[0].orbit!.yaw += dt * 0.35;
      card.views[1].orbit!.yaw += dt * 0.25;
    }

    for (const view of card.views) {
      const rect = view.element.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > h || rect.width <= 0 || rect.height <= 0) continue;
      const bottom = h - rect.bottom;
      renderer.setViewport(rect.left, bottom, rect.width, rect.height);
      renderer.setScissor(rect.left, bottom, rect.width, rect.height);

      const aspect = rect.width / rect.height;
      if (view.camera instanceof THREE.PerspectiveCamera) {
        view.camera.aspect = aspect;
        view.camera.updateProjectionMatrix();
        if (view.orbit) {
          const { yaw, pitch, distance } = view.orbit;
          const horiz = Math.cos(pitch) * distance;
          view.camera.position.set(
            view.baseTarget.x + Math.sin(yaw) * horiz,
            view.baseTarget.y + Math.sin(pitch) * distance,
            view.baseTarget.z + Math.cos(yaw) * horiz,
          );
          view.camera.lookAt(view.baseTarget);
        }
      } else if (view.camera instanceof THREE.OrthographicCamera) {
        const halfW = view.kind === "top" ? 5.2 : 5.2;
        const halfH = halfW / aspect;
        view.camera.left = -halfW;
        view.camera.right = halfW;
        view.camera.top = halfH;
        view.camera.bottom = -halfH;
        view.camera.updateProjectionMatrix();
      }
      renderer.render(card.scene, view.camera);
    }
  }
  requestAnimationFrame(render);
}

requestAnimationFrame(render);
