import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Building1View } from "../src/game/Building1View.ts";
import { CANONICAL_WORLD_LAYOUT, COFFEE_SHOP_AREA_ID, TRIMBLE_GALLERY_AREA_ID, cloneWorldLayout, getWorldArea, loadWorldLayout, loadPreviousWorldLayout, PRE_REBUILD_LAYOUT_STORAGE_KEY, WORLD_LAYOUT_STORAGE_KEY, saveWorldLayout } from "../src/game/worldLayout.ts";
import { createCentralPlazaRules, isWorldAreaPlayable } from "../src/game/worldLevel.ts";
import { getWorldAsset } from "../src/game/worldAssets.ts";

function memoryStore() {
  const values = new Map<string, string>();
  return { values, getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); }, removeItem: (k: string) => { values.delete(k); } };
}

test("square upgrade archives the previous draft, preserves other areas, and can be restored", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 3;
  getWorldArea(old).instances.find(i => i.id === "plaza.goose-fountain")!.transform.x = -7;
  old.areas.push({ id: "custom-garden", label: "My garden", chunks: [], instances: [] });
  saveWorldLayout(old, store);
  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  const canonicalFountain = getWorldArea(CANONICAL_WORLD_LAYOUT).instances.find(i => i.id === "plaza.goose-fountain")!;
  assert.equal(getWorldArea(updated).instances.find(i => i.id === "plaza.goose-fountain")!.transform.x, canonicalFountain.transform.x);
  assert.deepEqual(updated.areas[1], old.areas[1]);
  const backup = store.getItem(PRE_REBUILD_LAYOUT_STORAGE_KEY);
  assert.ok(backup);
  assert.equal(JSON.parse(backup).areas[0].instances.find((i: {id: string}) => i.id === "plaza.goose-fountain").transform.x, -7);
  loadWorldLayout(store);
  assert.equal(store.getItem(PRE_REBUILD_LAYOUT_STORAGE_KEY), backup);
  const restored = loadPreviousWorldLayout(store)!;
  saveWorldLayout(restored, store);
  assert.equal(getWorldArea(loadWorldLayout(store)).instances.find(i => i.id === "plaza.goose-fountain")!.transform.x, -7);
});

test("a full storage device cannot discard the user's previous layout", () => {
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 3;
  const store = { getItem: (k: string) => k === WORLD_LAYOUT_STORAGE_KEY ? JSON.stringify(old) : null, setItem: () => { throw new Error("quota"); }, removeItem: () => {} };
  assert.deepEqual(loadWorldLayout(store), old);
});

test("the gameplay content update preserves authored edits and is saved once", () => {
  const store = memoryStore();
  const authored = cloneWorldLayout(CANONICAL_WORLD_LAYOUT);
  authored.canonicalRevision = 4;
  const area = getWorldArea(authored);
  area.instances = area.instances.filter((item) => !["plaza.splash-faucet", "plaza.beer-can", "plaza.shop-entrance"].includes(item.id));
  area.controlLinks = [];
  area.instances.find((item) => item.id === "plaza.goose-fountain")!.transform.x = -14.25;
  saveWorldLayout(authored, store);

  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  assert.equal(getWorldArea(updated).instances.find((item) => item.id === "plaza.goose-fountain")?.transform.x, -14.25);
  assert.ok(getWorldArea(updated).instances.some((item) => item.id === "plaza.splash-faucet"));
  assert.deepEqual(getWorldArea(updated).controlLinks, [
    { controllerId: "plaza.splash-faucet", targetId: "plaza.splash-pad" },
    { controllerId: "oldtown.trimble.piano", targetId: "oldtown.trimble.piano" },
  ]);
  assert.equal(JSON.parse(store.getItem(WORLD_LAYOUT_STORAGE_KEY)!).canonicalRevision, 47);
  assert.equal(getWorldArea(updated).instances.filter((item) => item.assetId.startsWith("plaza.splash-kid-")).length, 3);
  assert.equal(getWorldArea(updated).instances.filter((item) => getWorldAsset(item.assetId)?.cleanupRole === "litter").length, 3);
  assert.equal(getWorldArea(updated).instances.filter((item) => ["trash-bag", "litter-picker"].includes(getWorldAsset(item.assetId)?.cleanupRole ?? "")).length, 2);
});

test("a failed gameplay update leaves the stored authored revision untouched", () => {
  const authored = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); authored.canonicalRevision = 4;
  const area = getWorldArea(authored);
  area.instances = area.instances.filter((item) => item.id !== "plaza.splash-faucet"); area.controlLinks = [];
  const raw = JSON.stringify(authored);
  const store = { getItem: (key: string) => key === WORLD_LAYOUT_STORAGE_KEY ? raw : null,
    setItem: () => { throw new Error("quota"); }, removeItem: () => {} };
  assert.deepEqual(loadWorldLayout(store), authored);
});

test("canonical plaza authors one cleanup tool set and three persistent litter identities", () => {
  const area = getWorldArea(CANONICAL_WORLD_LAYOUT);
  const rules = createCentralPlazaRules(area);
  const byRole = (role: string) => rules.entities?.filter((entity) => entity.cleanup?.role === role) ?? [];
  assert.deepEqual(byRole("trash-can").map((entity) => entity.id), ["oldtown.bin-0", "oldtown.bin-1", "oldtown.bin-2", "oldtown.bin-3"]);
  assert.deepEqual(byRole("litter").map((entity) => entity.id).sort(), [
    "plaza.litter-chip-bag", "plaza.litter-crumpled-paper", "plaza.litter-food-tray",
  ]);
  assert.equal(byRole("trash-bag").length, 1);
  assert.equal(byRole("litter-picker").length, 1);
  assert.ok(rules.janitor?.cleanup);
  for (const entity of byRole("litter")) assert.equal(isWorldAreaPlayable(area, entity.position.x, entity.position.z), true);
});

test("drafts saved before the plaza rows were renamed gain the southwest/northeast ids and labels", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 15;
  const plaza = getWorldArea(old);
  for (const item of plaza.instances) {
    if (item.id.includes(".southwest.")) item.id = item.id.replace(".southwest.", ".north.");
    else if (item.id.includes(".northeast.")) item.id = item.id.replace(".northeast.", ".south.");
    if (item.label.startsWith("Southwest storefront")) item.label = item.label.replace("Southwest storefront", "North storefront");
    else if (item.label.startsWith("Northeast storefront")) item.label = item.label.replace("Northeast storefront", "South storefront");
  }
  saveWorldLayout(old, store);
  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  const updatedPlaza = getWorldArea(updated);
  assert.equal(updatedPlaza.instances.some((item) => item.id.includes(".north.") || item.id.includes(".south.")), false);
  assert.equal(updatedPlaza.instances.find((item) => item.id === "oldtown.southwest.shop-0")?.label, "Southwest storefront 1");
  assert.equal(updatedPlaza.instances.find((item) => item.id === "oldtown.northeast.bench-0")?.label.startsWith("South"), false);
});

test("all four storefront variants load with toon materials, correct footprint, and independent geometry", async () => {
  for (let variant = 2; variant <= 5; variant++) {
    const bytes = await readFile(new URL(`../assets/props/building${variant}.glb`, import.meta.url));
    const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
    const view = new Building1View(async () => gltf.scene, variant);
    await view.ready;
    const bounds = new THREE.Box3().setFromObject(view);
    const asset = getWorldAsset(`street.building${variant}`)!;
    assert.ok(bounds.max.y > 8 && bounds.max.y < 9.5);
    assert.ok(Math.abs(bounds.min.y) < 1e-5);
    assert.ok(Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x)) <= asset.halfWidth + 1e-5);
    assert.ok(Math.max(Math.abs(bounds.min.z),Math.abs(bounds.max.z)) <= asset.halfDepth + 1e-5);
    view.traverse(o => { if (o instanceof THREE.Mesh) assert.ok(o.material instanceof THREE.MeshToonMaterial); });
  }
});


test("drafts saved before the tapered CooperSmith's pub swap the placeholder block once, keeping other edits", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 16;
  const plaza = getWorldArea(old);
  const pub = plaza.instances.find((item) => item.id === "oldtown.coopersmith")!;
  Object.assign(pub, { assetId: "oldtown.coopersmith-block", label: "CooperSmith’s block (photo interpretation)", transform: { x: -32, y: 0, z: 14.75, rotationY: 2.53 } });
  plaza.instances.find((item) => item.id === "plaza.goose-fountain")!.transform.x = -14.25;
  saveWorldLayout(old, store);

  const updated = getWorldArea(loadWorldLayout(store));
  const canonical = getWorldArea(CANONICAL_WORLD_LAYOUT).instances.find((item) => item.id === "oldtown.coopersmith")!;
  const swapped = updated.instances.filter((item) => item.id === "oldtown.coopersmith");
  assert.equal(swapped.length, 1);
  assert.equal(swapped[0].assetId, "oldtown.coopersmith-pub");
  assert.deepEqual(swapped[0].transform, canonical.transform);
  assert.equal(updated.instances.some((item) => item.assetId === "oldtown.coopersmith-block"), false);
  assert.equal(updated.instances.find((item) => item.id === "plaza.goose-fountain")!.transform.x, -14.25);
  assert.equal(JSON.parse(store.getItem(WORLD_LAYOUT_STORAGE_KEY)!).canonicalRevision, 47);
});

test("drafts saved before the latest plaza arrangement update untouched placements and remove retired defaults", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 17;
  const plaza = getWorldArea(old);
  plaza.instances.find((item) => item.id === "plaza.paving")!.transform = { x: 0, y: 0, z: 0, rotationY: 0 };
  plaza.instances.find((item) => item.id === "plaza.goose-fountain")!.transform = { x: -14.25, y: 0, z: -1, rotationY: 0 };
  plaza.instances.find((item) => item.id === "plaza.pavilion-stage")!.transform = { x: 20, y: 0, z: 0, rotationY: -Math.PI / 2 };
  plaza.instances.find((item) => item.id === "oldtown.coopersmith")!.transform = { x: -33.07, y: 0, z: 14.52, rotationY: 1.7808 };
  plaza.instances.find((item) => item.id === "oldtown.southwest.tree-2")!.transform = { x: 9, y: 0, z: -8.5, rotationY: 1.4 };
  plaza.instances.find((item) => item.id === "plaza.splash-faucet")!.transform = { x: -7.75, y: 0, z: 0, rotationY: -Math.PI / 2 };
  plaza.instances.push(
    { id: "oldtown.southwest.bed-1", assetId: "oldtown.flower-bed", label: "Flower and shrub bed", transform: { x: 3.8, y: 0, z: -8.5, rotationY: 0 } },
    { id: "oldtown.southwest.bed-2", assetId: "oldtown.flower-bed", label: "Flower and shrub bed", transform: { x: 12.8, y: 0, z: -8.5, rotationY: 0 } },
    { id: "oldtown.southwest.tree-3", assetId: "nature.deciduous-tree", label: "Shade tree", transform: { x: 16, y: 0, z: -8.5, rotationY: 0 } },
  );
  saveWorldLayout(old, store);

  const updated = loadWorldLayout(store);
  const canonical = getWorldArea(CANONICAL_WORLD_LAYOUT);
  const updatedPlaza = getWorldArea(updated);
  assert.equal(updated.canonicalRevision, 47);
  assert.notDeepEqual(updatedPlaza.instances.find((item) => item.id === "plaza.paving")!.transform, { x: 0, y: 0, z: 0, rotationY: 0 });
  for (const id of ["plaza.pavilion-stage", "oldtown.coopersmith", "oldtown.southwest.tree-2", "plaza.splash-faucet"]) {
    assert.deepEqual(updatedPlaza.instances.find((item) => item.id === id)!.transform, canonical.instances.find((item) => item.id === id)!.transform);
  }
  assert.equal(updatedPlaza.instances.find((item) => item.id === "plaza.goose-fountain")!.transform.x, -14.25);
  for (const id of ["oldtown.southwest.bed-1", "oldtown.southwest.bed-2", "oldtown.southwest.tree-3"]) {
    assert.equal(updatedPlaza.instances.some((item) => item.id === id), false);
  }
  assert.equal(JSON.parse(store.getItem(WORLD_LAYOUT_STORAGE_KEY)!).canonicalRevision, 47);
});

test("drafts saved before Ari got water wings swap the runner model once and keep other kid edits", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 18;
  const kids = getWorldArea(old).instances;
  kids.find((item) => item.id === "plaza.splash-kid-ari")!.assetId = "plaza.splash-kid-runner";
  kids.find((item) => item.id === "plaza.splash-kid-june")!.transform.x = -2.4;
  saveWorldLayout(old, store);
  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  const plaza = getWorldArea(updated);
  assert.equal(plaza.instances.find((item) => item.id === "plaza.splash-kid-ari")?.assetId, "plaza.splash-kid-floaties");
  assert.equal(plaza.instances.find((item) => item.id === "plaza.splash-kid-milo")?.assetId, "plaza.splash-kid-runner");
  assert.equal(plaza.instances.find((item) => item.id === "plaza.splash-kid-june")?.transform.x, -2.4);
  assert.equal(plaza.instances.filter((item) => item.assetId.startsWith("plaza.splash-kid-")).length, 3);
});

test("drafts saved before the southwest row moved back take the new spots only where they were never moved by hand", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 25;
  const square = getWorldArea(old);
  const shop = (layout: typeof old, id: string) => getWorldArea(layout).instances.find((item) => item.id === id)!;
  shop(old, "oldtown.southwest.shop-0").transform.z = -17.5;
  shop(old, "oldtown.southwest.shop-1").transform.z = -15;
  square.cameraTracks = [{ id: "main", label: "Main track", points: [[-60, 14, -18, 1], [-20, 14, -18, 1], [12, 14, -18, 1], [34, 14, -16, 1], [44, 14, -4, 1.1], [44, 14, 24, 1.1]]
    .map(([x, y, z, zoom]) => ({ x, y, z, zoom })) }];
  saveWorldLayout(old, store);
  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  assert.deepEqual(shop(updated, "oldtown.southwest.shop-0").transform, shop(CANONICAL_WORLD_LAYOUT, "oldtown.southwest.shop-0").transform);
  assert.equal(shop(updated, "oldtown.southwest.shop-1").transform.z, -15, "a shop moved by hand stays where it was put");
  assert.deepEqual(getWorldArea(updated).cameraTracks, getWorldArea(CANONICAL_WORLD_LAYOUT).cameraTracks);
});

test("drafts saved before the café entrance moved north relocate the default entrance and exit spawn without disturbing hand-moved ones", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 26;
  const entrance = getWorldArea(old).instances.find((item) => item.id === "plaza.shop-entrance")!;
  entrance.transform.x = -10; entrance.transform.z = 14.22;
  const exit = old.transitions.find((transition) => transition.id === "transition.coffee-shop.exit")!;
  exit.targetPosition = { x: -10, y: 0, z: 13.05 };
  saveWorldLayout(old, store);

  const updated = loadWorldLayout(store);
  const canonicalEntrance = getWorldArea(CANONICAL_WORLD_LAYOUT).instances.find((item) => item.id === "plaza.shop-entrance")!;
  const canonicalExit = CANONICAL_WORLD_LAYOUT.transitions.find((transition) => transition.id === "transition.coffee-shop.exit")!;
  assert.equal(updated.canonicalRevision, 47);
  assert.deepEqual(getWorldArea(updated).instances.find((item) => item.id === "plaza.shop-entrance")?.transform, canonicalEntrance.transform);
  assert.deepEqual(updated.transitions.find((transition) => transition.id === "transition.coffee-shop.exit")?.targetPosition, canonicalExit.targetPosition);

  const customStore = memoryStore();
  const custom = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); custom.canonicalRevision = 26;
  const customEntrance = getWorldArea(custom).instances.find((item) => item.id === "plaza.shop-entrance")!;
  customEntrance.transform.x = 2; customEntrance.transform.z = 14.22;
  saveWorldLayout(custom, customStore);
  const preserved = loadWorldLayout(customStore);
  assert.equal(preserved.canonicalRevision, 47);
  assert.equal(getWorldArea(preserved).instances.find((item) => item.id === "plaza.shop-entrance")?.transform.x, 2);
});

test("drafts saved before the Explorado interior redesign replace the coffee shop while keeping plaza edits", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 27;
  const plazaBench = getWorldArea(old).instances.find((item) => item.assetId === "oldtown.bench")!;
  plazaBench.transform.x = 12.5;
  const oldCafe = getWorldArea(old, COFFEE_SHOP_AREA_ID);
  oldCafe.instances = oldCafe.instances.filter((item) => item.id !== "coffee.pastry-case");
  delete oldCafe.cameraTracks;
  saveWorldLayout(old, store);

  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  assert.equal(getWorldArea(updated).instances.find((item) => item.id === plazaBench.id)?.transform.x, 12.5);
  const upgradedCafe = getWorldArea(updated, COFFEE_SHOP_AREA_ID);
  assert.ok(upgradedCafe.instances.some((item) => item.id === "coffee.pastry-case"));
  assert.ok((upgradedCafe.cameraTracks?.length ?? 0) >= 2);
});

test("drafts saved before Trimble Court Artisans add the gallery, entrance, and transitions once without disturbing edits", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 28;
  old.areas = old.areas.filter((area) => area.id !== TRIMBLE_GALLERY_AREA_ID);
  const plaza = getWorldArea(old);
  plaza.instances = plaza.instances.filter((item) => item.id !== "plaza.gallery-entrance");
  const plazaBench = plaza.instances.find((item) => item.assetId === "oldtown.bench")!;
  plazaBench.transform.x = 11.25;
  old.transitions = old.transitions.filter((transition) => !transition.id.startsWith("transition.trimble-gallery."));
  saveWorldLayout(old, store);

  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  assert.equal(getWorldArea(updated).instances.find((item) => item.id === plazaBench.id)?.transform.x, 11.25);
  assert.ok(updated.areas.some((area) => area.id === TRIMBLE_GALLERY_AREA_ID));
  assert.ok(getWorldArea(updated).instances.some((item) => item.id === "oldtown.trimble.artisans-facade"));
  assert.equal(getWorldArea(updated).instances.some((item) => item.id === "plaza.gallery-entrance"), false);
  const enter = updated.transitions.find((transition) => transition.id === "transition.trimble-gallery.enter");
  const exit = updated.transitions.find((transition) => transition.id === "transition.trimble-gallery.exit");
  assert.equal(enter?.fromInstanceId, "oldtown.trimble.artisans-facade");
  assert.equal(exit?.toInstanceId, "oldtown.trimble.artisans-facade");
});

test("drafts saved before the gallery crew add the shopkeeper and browsers once without disturbing gallery edits", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 39;
  const gallery = getWorldArea(old, TRIMBLE_GALLERY_AREA_ID);
  gallery.instances = gallery.instances.filter((item) => !["gallery.shopkeeper", "gallery.browser-1", "gallery.browser-2"].includes(item.id));
  const pedestal = gallery.instances.find((item) => item.assetId === "gallery.pedestal")!;
  pedestal.transform.x += 0.5;
  const movedX = pedestal.transform.x;
  saveWorldLayout(old, store);

  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  const upgradedGallery = getWorldArea(updated, TRIMBLE_GALLERY_AREA_ID);
  assert.equal(upgradedGallery.instances.find((item) => item.id === pedestal.id)?.transform.x, movedX);
  assert.ok(upgradedGallery.instances.some((item) => item.id === "gallery.shopkeeper"));
  assert.ok(upgradedGallery.instances.some((item) => item.id === "gallery.browser-1"));
  assert.ok(upgradedGallery.instances.some((item) => item.id === "gallery.browser-2"));
});

test("drafts saved before the gallery masterpiece add the shrine and move the default sign once", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 40;
  const gallery = getWorldArea(old, TRIMBLE_GALLERY_AREA_ID);
  gallery.instances = gallery.instances.filter((item) => item.id !== "gallery.masterpiece");
  gallery.controlLinks = gallery.controlLinks.filter((link) => link.controllerId !== "gallery.masterpiece");
  const sign = gallery.instances.find((item) => item.id === "gallery.do-not-touch-sign")!;
  sign.transform = { x: -4.9, y: 0.96, z: 2.65, rotationY: 0 };
  saveWorldLayout(old, store);

  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  const upgradedGallery = getWorldArea(updated, TRIMBLE_GALLERY_AREA_ID);
  assert.ok(upgradedGallery.instances.some((item) => item.id === "gallery.masterpiece"));
  assert.ok(upgradedGallery.controlLinks.some((link) => link.controllerId === "gallery.masterpiece"));
  assert.notEqual(upgradedGallery.instances.find((item) => item.id === "gallery.do-not-touch-sign")?.transform.z, 2.65);
});

test("drafts saved before the east-plaza update add the new paving/road tiles and swap the default spawn once", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 44;
  const plaza = getWorldArea(old);
  plaza.instances = plaza.instances.filter((item) => item.id !== "paving-patch-mxbwy0qf" && item.id !== "street.road-tile-mxbwz4vz" && item.assetId !== "gameplay.goose-spawn");
  plaza.instances.push({ id: "gameplay.goose-spawn-mxbadkjm", assetId: "gameplay.goose-spawn", label: "Goose spawn", transform: { x: -22.5, y: 0, z: 9.25, rotationY: 0 } });
  saveWorldLayout(old, store);

  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  const upgradedPlaza = getWorldArea(updated);
  assert.ok(upgradedPlaza.instances.some((item) => item.id === "paving-patch-mxbwy0qf"));
  assert.ok(upgradedPlaza.instances.some((item) => item.id === "street.road-tile-mxbwz4vz"));
  assert.ok(upgradedPlaza.instances.some((item) => item.id === "gameplay.goose-spawn-mxc1sv9f"));
  assert.equal(upgradedPlaza.instances.filter((item) => item.assetId === "gameplay.goose-spawn").length, 1);
});

test("drafts saved before the janitor pranks update add the banana peel and wet floor sign once without disturbing edits", () => {
  const store = memoryStore();
  const old = cloneWorldLayout(CANONICAL_WORLD_LAYOUT); old.canonicalRevision = 46;
  const plaza = getWorldArea(old);
  plaza.instances = plaza.instances.filter((item) => item.id !== "plaza.banana-peel" && item.id !== "plaza.wet-floor-sign");
  plaza.instances.push({ id: "custom.bench", assetId: "oldtown.bench", label: "Custom bench", transform: { x: 1, y: 0, z: 1, rotationY: 0 } });
  saveWorldLayout(old, store);

  const updated = loadWorldLayout(store);
  assert.equal(updated.canonicalRevision, 47);
  const upgradedPlaza = getWorldArea(updated);
  assert.ok(upgradedPlaza.instances.some((item) => item.id === "plaza.banana-peel"));
  assert.ok(upgradedPlaza.instances.some((item) => item.id === "plaza.wet-floor-sign"));
  assert.ok(upgradedPlaza.instances.some((item) => item.id === "custom.bench"));
});
