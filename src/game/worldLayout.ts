import canonicalWorldLayoutJson from "./content/world-layout.json" with { type: "json" };
import { PLAZA_LAYOUT_STORAGE_KEY, type PlazaLayout, validatePlazaLayout } from "./plazaLayout.ts";
import { getWorldAsset } from "./worldAssets.ts";
import { type CameraBehaviorZone, type CameraMode, type CameraTrack, validateCameraBehaviorZones, validateCameraMode, validateCameraTracks } from "./cameraTrack.ts";

export const WORLD_LAYOUT_SCHEMA_VERSION = 3;
export const WORLD_LAYOUT_STORAGE_KEY = "goose-game-2.world-layout.v1";
export const CENTRAL_PLAZA_AREA_ID = "old-town-square.central-plaza";
export const COFFEE_SHOP_AREA_ID = "old-town-square.coffee-shop";
export const TRIMBLE_GALLERY_AREA_ID = "old-town-square.trimble-gallery";
export const DEFAULT_START_AREA_ID = CENTRAL_PLAZA_AREA_ID;
export const FOUNTAIN_INSTANCE_ID = "plaza.goose-fountain";
export const WORLD_CHUNK_SIZE = 64;
const JANITOR_CONTENT_REVISION = 3;
const OLD_TOWN_CONTENT_REVISION = 4;
const GAMEPLAY_CONTENT_REVISION = 5;
const SPLASH_KIDS_CONTENT_REVISION = 6;
const JANITOR_CLEANUP_CONTENT_REVISION = 7;
const JANITOR_CLEANUP_POLISH_REVISION = 9;
const COFFEE_SHOP_CONTENT_REVISION = 11;
const COFFEE_SHOP_TRANSITION_CONTENT_REVISION = 12;
const GAS_METER_CONTENT_REVISION = 13;
const BREWERY_TANK_CONTENT_REVISION = 14;
const GAS_METER_PAIR_CONTENT_REVISION = 15;
const NORTHEAST_SOUTHWEST_RELABEL_REVISION = 16;
const COOPERSMITH_PUB_REVISION = 17;
const OLD_TOWN_PLACEMENT_REVISION = 18;
const ARI_FLOATIES_REVISION = 19;
const CAMERA_TRACK_REVISION = 20;
const CAFE_CHALLENGES_REVISION = 21;
const CAFE_KITCHEN_REVISION = 22;
const CAFE_KITCHEN_MOVE_REVISION = 23;
const TOWNSFOLK_REVISION = 24;
const MUSICIAN_REVISION = 25;
const SOUTHWEST_ROW_SETBACK_REVISION = 26;
const CAFE_ENTRANCE_NORTH_REVISION = 27;
const CAFE_EXPLORADO_INTERIOR_REVISION = 28;
const TRIMBLE_GALLERY_REVISION = 29;
const TRIMBLE_GALLERY_PHOTO_MATCH_REVISION = 30;
const TRIMBLE_COURT_ALLEY_REVISION = 31;
const TRIMBLE_LAYOUT_EXPORT_REVISION = 32;
const TRIMBLE_ARCH_LAMP_POLISH_REVISION = 33;
const TRIMBLE_DOORWAY_ATTACH_REVISION = 34;
const WEST_PLAZA_EXPANSION_REVISION = 35;
const SOUTH_ROAD_ALIGN_REVISION = 36;
const NORTH_PLAZA_REALIGN_REVISION = 37;
const ROTATION_EXPORT_FIX_REVISION = 38;
const FOUNTAIN_PIANO_ALIGN_REVISION = 39;
const GALLERY_CREW_CONTENT_REVISION = 40;
const GALLERY_MASTERPIECE_REVISION = 42;
const SEARS_PLAZA_UPDATE_REVISION = 43;
const SINGLE_GOOSE_SPAWN_REVISION = 44;
const EAST_PLAZA_CAMERA_UPDATE_REVISION = 45;
const CORNER_SWING_LAYOUT_REVISION = 46;
const JANITOR_PRANKS_CONTENT_REVISION = 47;
export const PRE_REBUILD_LAYOUT_STORAGE_KEY = "goose-game-2.world-layout.before-old-town.v4";

export interface WorldTransform { x: number; y: number; z: number; rotationY: number }
export interface WorldPoint { x: number; y: number; z: number }
export interface WorldInstance { id: string; assetId: string; label: string; transform: WorldTransform; disableOcclusionFade?: boolean }
export interface WorldChunk { x: number; z: number; playable: boolean }
export interface WorldControlLink { controllerId: string; targetId: string }
export interface WorldArea { id: string; label: string; chunks: WorldChunk[]; instances: WorldInstance[]; controlLinks: WorldControlLink[]; cameraMode?: CameraMode; cameraTracks?: CameraTrack[]; cameraZones?: CameraBehaviorZone[] }

export function resolveAreaCameraMode(area: Pick<WorldArea, "id" | "cameraMode">): CameraMode {
  if (area.cameraMode) return area.cameraMode;
  return area.id === COFFEE_SHOP_AREA_ID || area.id === TRIMBLE_GALLERY_AREA_ID ? "fixed" : "corner-swing";
}
export interface WorldAreaTransition {
  id: string;
  fromAreaId: string;
  fromInstanceId: string;
  toAreaId: string;
  toInstanceId: string;
  triggerRadius: number;
  targetPosition: WorldPoint;
  targetHeading: number;
}
export interface WorldLayout { schemaVersion: number; worldId: string; canonicalRevision: number; units: "meters"; coordinateSystem: "right-handed-y-up"; areas: WorldArea[]; transitions: WorldAreaTransition[] }
export interface WorldLayoutStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }

function record(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function finite(value: unknown, path: string): number { if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${path} must be a finite number`); return value; }
function validId(value: unknown, path: string): string { if (typeof value !== "string" || !/^[a-z0-9][a-z0-9.-]*$/.test(value)) throw new Error(`${path} must be a stable lowercase ID`); return value; }
function cleanLabel(value: unknown, path: string): string { if (typeof value !== "string" || value.trim() === "") throw new Error(`${path} must be a non-empty string`); return value.trim(); }

export function worldChunkCoordinates(x: number, z: number): Readonly<{ x: number; z: number }> { return { x: Math.floor(x / WORLD_CHUNK_SIZE), z: Math.floor(z / WORLD_CHUNK_SIZE) }; }
export function worldChunkKey(x: number, z: number): string { return `${x},${z}`; }
function legacyChunks(instances: readonly WorldInstance[], playable: boolean): WorldChunk[] {
  const chunks = new Map<string, WorldChunk>();
  for (const item of instances) { const coordinate = worldChunkCoordinates(item.transform.x, item.transform.z); chunks.set(worldChunkKey(coordinate.x, coordinate.z), { ...coordinate, playable }); }
  return [...chunks.values()];
}

function validateChunks(value: unknown, areaId: string): WorldChunk[] {
  if (!Array.isArray(value)) throw new Error(`${areaId}.chunks must be an array`);
  const seen = new Set<string>();
  return value.map((item, index) => { if (!record(item)) throw new Error(`${areaId}.chunks[${index}] must be an object`); const x = finite(item.x, `${areaId}.chunks[${index}].x`); const z = finite(item.z, `${areaId}.chunks[${index}].z`); if (!Number.isInteger(x) || !Number.isInteger(z)) throw new Error(`${areaId}.chunks[${index}] coordinates must be integers`); if (typeof item.playable !== "boolean") throw new Error(`${areaId}.chunks[${index}].playable must be boolean`); const key = worldChunkKey(x, z); if (seen.has(key)) throw new Error(`Duplicate chunk: ${key}`); seen.add(key); return { x, z, playable: item.playable }; });
}

export function validateWorldLayout(value: unknown): WorldLayout {
  if (!record(value)) throw new Error("World layout must be a JSON object");
  const sourceSchema = value.schemaVersion;
  if (sourceSchema !== 1 && sourceSchema !== 2 && sourceSchema !== WORLD_LAYOUT_SCHEMA_VERSION) throw new Error(`Unsupported world schema: ${String(sourceSchema)}`);
  if (value.units !== "meters" || value.coordinateSystem !== "right-handed-y-up") throw new Error("World coordinate system is not supported");
  const worldId = validId(value.worldId, "worldId"); const canonicalRevision = finite(value.canonicalRevision, "canonicalRevision");
  if (!Number.isInteger(canonicalRevision) || canonicalRevision < 1) throw new Error("canonicalRevision must be a positive integer");
  if (!Array.isArray(value.areas) || value.areas.length === 0) throw new Error("World must contain at least one area");
  const areaIds = new Set<string>(); const instanceIds = new Set<string>();
  const areas = value.areas.map((candidate, areaIndex) => {
    if (!record(candidate)) throw new Error(`areas[${areaIndex}] must be an object`);
    const id = validId(candidate.id, `areas[${areaIndex}].id`); if (areaIds.has(id)) throw new Error(`Duplicate area ID: ${id}`); areaIds.add(id);
    if (!Array.isArray(candidate.instances)) throw new Error(`${id}.instances must be an array`);
    let instances = candidate.instances.map((item, index) => {
      if (!record(item)) throw new Error(`${id}.instances[${index}] must be an object`);
      const instanceId = validId(item.id, `${id}.instances[${index}].id`); if (instanceIds.has(instanceId)) throw new Error(`Duplicate instance ID: ${instanceId}`); instanceIds.add(instanceId);
      let assetId = validId(item.assetId, `${instanceId}.assetId`);
      if (instanceId === "plaza.paving" && assetId === "plaza.paving-patch") assetId = "plaza.paving-base";
      if (!getWorldAsset(assetId)) throw new Error(`Unknown world asset: ${assetId}`);
      if (!record(item.transform)) throw new Error(`${instanceId}.transform must be an object`);
      const x = finite(item.transform.x, `${instanceId}.transform.x`); const y = finite(item.transform.y, `${instanceId}.transform.y`); const z = finite(item.transform.z, `${instanceId}.transform.z`); const rotationY = finite(item.transform.rotationY, `${instanceId}.transform.rotationY`);
      if (Math.abs(x) > 10_000_000 || Math.abs(y) > 1000 || Math.abs(z) > 10_000_000) throw new Error(`${instanceId}.transform is outside supported editing limits`);
      if (item.disableOcclusionFade !== undefined && typeof item.disableOcclusionFade !== "boolean") throw new Error(`${instanceId}.disableOcclusionFade must be boolean`);
      return { id: instanceId, assetId, label: cleanLabel(item.label, `${instanceId}.label`), transform: { x, y, z, rotationY }, ...(item.disableOcclusionFade ? { disableOcclusionFade: true } : {}) };
    });
    instances = migrateLegacyPlanterCluster(instances, instanceIds);
    const localInstances = new Map(instances.map((item) => [item.id, item]));
    const rawLinks = candidate.controlLinks ?? [];
    if (!Array.isArray(rawLinks)) throw new Error(`${id}.controlLinks must be an array`);
    const controllerIds = new Set<string>();
    const controlLinks = rawLinks.flatMap((link, index) => {
      if (!record(link)) throw new Error(`${id}.controlLinks[${index}] must be an object`);
      const controllerId = validId(link.controllerId, `${id}.controlLinks[${index}].controllerId`);
      const targetId = validId(link.targetId, `${id}.controlLinks[${index}].targetId`);
      if (controllerIds.has(controllerId)) throw new Error(`Duplicate controller link: ${controllerId}`);
      controllerIds.add(controllerId);
      const controller = localInstances.get(controllerId); const target = localInstances.get(targetId);
      if (!controller || !getWorldAsset(controller.assetId)?.controller) return [];
      if (!target || !getWorldAsset(target.assetId)?.activeTarget) return [];
      return [{ controllerId, targetId }];
    });
    const chunks = sourceSchema === 1 ? legacyChunks(instances, id === CENTRAL_PLAZA_AREA_ID) : validateChunks(candidate.chunks, id);
    const cameraMode = validateCameraMode(candidate.cameraMode, `${id}.cameraMode`);
    const cameraTracks = validateCameraTracks(candidate.cameraTracks, candidate.cameraTrack, `${id}.cameraTracks`);
    const cameraZones = validateCameraBehaviorZones(candidate.cameraZones, `${id}.cameraZones`);
    return {
      id,
      label: cleanLabel(candidate.label, `${id}.label`),
      chunks,
      instances,
      controlLinks,
      ...(cameraMode ? { cameraMode } : {}),
      ...(cameraTracks ? { cameraTracks } : {}),
      ...(cameraZones ? { cameraZones } : {}),
    };
  });
  if (!areaIds.has(CENTRAL_PLAZA_AREA_ID)) throw new Error("World must contain the central plaza area");
  const rawTransitions = value.transitions ?? [];
  if (!Array.isArray(rawTransitions)) throw new Error("transitions must be an array");
  const transitionIds = new Set<string>();
  const transitions = rawTransitions.flatMap((candidate, index) => {
    if (!record(candidate)) throw new Error(`transitions[${index}] must be an object`);
    const id = validId(candidate.id, `transitions[${index}].id`);
    if (transitionIds.has(id)) throw new Error(`Duplicate transition ID: ${id}`);
    transitionIds.add(id);
    const fromAreaId = validId(candidate.fromAreaId, `transitions[${index}].fromAreaId`);
    const fromInstanceId = validId(candidate.fromInstanceId, `transitions[${index}].fromInstanceId`);
    const toAreaId = validId(candidate.toAreaId, `transitions[${index}].toAreaId`);
    const toInstanceId = validId(candidate.toInstanceId, `transitions[${index}].toInstanceId`);
    const fromArea = areas.find((area) => area.id === fromAreaId);
    const toArea = areas.find((area) => area.id === toAreaId);
    // Authoring can remove a portal or its destination area. Drop stale links in
    // the same way controlLinks are dropped instead of making the whole draft
    // impossible to save.
    if (!fromArea || !fromArea.instances.some((item) => item.id === fromInstanceId)) return [];
    if (!toArea || !toArea.instances.some((item) => item.id === toInstanceId)) return [];
    const triggerRadius = finite(candidate.triggerRadius, `transitions[${index}].triggerRadius`);
    if (triggerRadius <= 0 || triggerRadius > 10) throw new Error(`transitions[${index}].triggerRadius must be between 0 and 10`);
    if (!record(candidate.targetPosition)) throw new Error(`transitions[${index}].targetPosition must be an object`);
    const targetPosition = {
      x: finite(candidate.targetPosition.x, `transitions[${index}].targetPosition.x`),
      y: finite(candidate.targetPosition.y, `transitions[${index}].targetPosition.y`),
      z: finite(candidate.targetPosition.z, `transitions[${index}].targetPosition.z`),
    };
    const targetHeading = finite(candidate.targetHeading, `transitions[${index}].targetHeading`);
    return [{ id, fromAreaId, fromInstanceId, toAreaId, toInstanceId, triggerRadius, targetPosition, targetHeading }];
  });
  return { schemaVersion: WORLD_LAYOUT_SCHEMA_VERSION, worldId, canonicalRevision, units: "meters", coordinateSystem: "right-handed-y-up", areas, transitions };
}

function instance(id: string, assetId: string, label: string, x: number, z: number, rotationY = 0): WorldInstance { return { id, assetId, label, transform: { x, y: 0, z, rotationY } }; }
const LEGACY_PLANTER_PARTS = [
  { id: "plaza.planter-east-north", assetId: "plaza.planter-east-north", label: "East north planter", x: 19.35, z: -7.2 },
  { id: "plaza.planter-east-south", assetId: "plaza.planter-east-south", label: "East south planter", x: 19.35, z: 6.2 },
  { id: "plaza.planter-south", assetId: "plaza.planter-south", label: "South planter", x: 7.8, z: 16.7 },
] as const;

function migrateLegacyPlanterCluster(instances: WorldInstance[], instanceIds: Set<string>): WorldInstance[] {
  const legacy = instances.find((item) => item.assetId === "plaza.planter-cluster");
  if (!legacy) return instances;
  instanceIds.delete(legacy.id);
  const cosine = Math.cos(legacy.transform.rotationY);
  const sine = Math.sin(legacy.transform.rotationY);
  const replacements = LEGACY_PLANTER_PARTS.map((part) => {
    const x = legacy.transform.x + part.x * cosine + part.z * sine;
    const z = legacy.transform.z - part.x * sine + part.z * cosine;
    const replacement = instance(part.id, part.assetId, part.label, x, z, legacy.transform.rotationY);
    replacement.transform.y = legacy.transform.y;
    if (instanceIds.has(replacement.id)) throw new Error(`Duplicate instance ID: ${replacement.id}`);
    instanceIds.add(replacement.id);
    return replacement;
  });
  const index = instances.indexOf(legacy);
  return [...instances.slice(0, index), ...replacements, ...instances.slice(index + 1)];
}

function migrateStreetJanitor(layout: WorldLayout): WorldLayout {
  if (layout.canonicalRevision >= JANITOR_CONTENT_REVISION) return layout;
  const plaza = getWorldArea(layout);
  if (!plaza.instances.some((item) => item.id === "plaza.street-janitor")) {
    plaza.instances.push(instance("plaza.street-janitor", "plaza.street-janitor", "Street janitor", -7.8, -5.4));
  }
  layout.canonicalRevision = JANITOR_CONTENT_REVISION;
  return layout;
}

export function migratePlazaLayout(layout: PlazaLayout): WorldLayout {
  const l = validatePlazaLayout(layout); const group = l.groups;
  const instances = [
    instance("plaza.paving", "plaza.paving-base", "Plaza paving", 0, 0), instance("plaza.buildings", "plaza.building-frontage", "Building frontage", 0, 0),
    instance(FOUNTAIN_INSTANCE_ID, "plaza.goose-fountain", group["plaza.goose-fountain"].label, group["plaza.goose-fountain"].position.x, group["plaza.goose-fountain"].position.z, group["plaza.goose-fountain"].rotationY),
    instance("plaza.splash-pad", "plaza.splash-pad", group["plaza.splash-pad"].label, group["plaza.splash-pad"].position.x, group["plaza.splash-pad"].position.z, group["plaza.splash-pad"].rotationY),
    instance("plaza.play-area", "plaza.play-area", group["plaza.play-area"].label, group["plaza.play-area"].position.x, group["plaza.play-area"].position.z, group["plaza.play-area"].rotationY),
    instance("plaza.pavilion-stage", "plaza.pavilion-stage", group["plaza.pavilion-stage"].label, group["plaza.pavilion-stage"].position.x, group["plaza.pavilion-stage"].position.z, group["plaza.pavilion-stage"].rotationY),
    ...(["plaza.cafe-table-1", "plaza.cafe-table-2", "plaza.cafe-table-3"] as const).map((id) => instance(id, "plaza.cafe-table-set", group[id].label, group[id].position.x, group[id].position.z, group[id].rotationY)),
    instance("plaza.planter-east-north", "plaza.planter-east-north", "East north planter", 19.35, -7.2), instance("plaza.planter-east-south", "plaza.planter-east-south", "East south planter", 19.35, 6.2), instance("plaza.planter-south", "plaza.planter-south", "South planter", 7.8, 16.7), instance("plaza.trees", "plaza.tree-cluster", "Tree cluster", 0, 0), instance("plaza.lights", "plaza.string-lights", "String lights", 0, 0),
  ];
  return migrateStreetJanitor(validateWorldLayout({ schemaVersion: WORLD_LAYOUT_SCHEMA_VERSION, worldId: "old-town-square", canonicalRevision: l.canonicalRevision, units: "meters", coordinateSystem: "right-handed-y-up", areas: [{ id: CENTRAL_PLAZA_AREA_ID, label: "Central Plaza", chunks: [{ x: -1, z: -1, playable: true }, { x: 0, z: -1, playable: true }, { x: -1, z: 0, playable: true }, { x: 0, z: 0, playable: true }], instances, controlLinks: [] }], transitions: [] }));
}

export const CANONICAL_WORLD_LAYOUT = validateWorldLayout(canonicalWorldLayoutJson);
export function cloneWorldLayout(layout: WorldLayout): WorldLayout { return validateWorldLayout(JSON.parse(JSON.stringify(layout)) as unknown); }
export function serializeWorldLayout(layout: WorldLayout): string { return `${JSON.stringify(validateWorldLayout(layout), null, 2)}\n`; }
function storage(): WorldLayoutStorage | undefined { try { return typeof window === "undefined" ? undefined : window.localStorage; } catch { return undefined; } }
/** Refresh the central composition only after the previous draft is safely archived. */
function upgradeOldTown(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= OLD_TOWN_CONTENT_REVISION || !store) return layout;
  const previous = serializeWorldLayout(layout);
  try {
    if (!store.getItem(PRE_REBUILD_LAYOUT_STORAGE_KEY)) {
      store.setItem(PRE_REBUILD_LAYOUT_STORAGE_KEY, previous);
      if (store.getItem(PRE_REBUILD_LAYOUT_STORAGE_KEY) !== previous) return layout;
    }
    const updated = cloneWorldLayout(layout);
    updated.areas = updated.areas.map(area => area.id === CENTRAL_PLAZA_AREA_ID
      ? getWorldArea(cloneWorldLayout(CANONICAL_WORLD_LAYOUT)) : area);
    updated.canonicalRevision = OLD_TOWN_CONTENT_REVISION;
    store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(updated));
    return updated;
  } catch (error) {
    console.warn("Keeping the previous world because its upgrade could not be saved", error);
    return layout;
  }
}
function addGameplayContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision < OLD_TOWN_CONTENT_REVISION) return layout;
  if (layout.canonicalRevision >= GAMEPLAY_CONTENT_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = getWorldArea(updated);
  const add = (id: string, assetId: string, label: string, x: number, z: number, rotationY = 0) => {
    if (!plaza.instances.some((item) => item.id === id)) plaza.instances.push(instance(id, assetId, label, x, z, rotationY));
  };
  add("plaza.splash-faucet", "plaza.splash-faucet", "Splash-pad faucet", -7.75, 0, -Math.PI / 2);
  add("plaza.beer-can", "prop.beer-can", "Little beer can", -20.5, -2.25);
  add("plaza.shop-entrance", "gameplay.shop-entrance", "Coffee shop entrance", -10, 14.22, Math.PI);
  const janitor = plaza.instances.find((item) => item.id === "plaza.street-janitor");
  if (janitor && ((janitor.transform.x === -20 && janitor.transform.z === -6)
    || (janitor.transform.x === -7.8 && janitor.transform.z === -5.4))) {
    Object.assign(janitor.transform, { x: -11, y: 0, z: -12.45, rotationY: 0 });
  }
  if (!plaza.controlLinks.some((link) => link.controllerId === "plaza.splash-faucet")) {
    plaza.controlLinks.push({ controllerId: "plaza.splash-faucet", targetId: "plaza.splash-pad" });
  }
  updated.canonicalRevision = GAMEPLAY_CONTENT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) {
      console.warn("Keeping the previous world because its gameplay update could not be saved", error);
      return layout;
    }
  }
  return validated;
}
function addSplashKidsContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision < GAMEPLAY_CONTENT_REVISION || layout.canonicalRevision >= SPLASH_KIDS_CONTENT_REVISION) return layout;
  const updated = cloneWorldLayout(layout); const plaza = getWorldArea(updated);
  const add = (id: string, assetId: string, label: string, x: number, z: number, rotationY: number) => {
    if (!plaza.instances.some((item) => item.id === id)) plaza.instances.push(instance(id, assetId, label, x, z, rotationY));
  };
  add("plaza.splash-kid-milo", "plaza.splash-kid-runner", "Milo at the splash pad", -4.35, -0.85, -0.7);
  add("plaza.splash-kid-june", "plaza.splash-kid-boots", "June at the splash pad", -2.1, 1.15, 2.35);
  add("plaza.splash-kid-ari", "plaza.splash-kid-runner", "Ari at the splash pad", -1.8, -1.2, 1.7);
  updated.canonicalRevision = SPLASH_KIDS_CONTENT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its character update could not be saved", error); return layout; }
  }
  return validated;
}
function addJanitorCleanupContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision < SPLASH_KIDS_CONTENT_REVISION || layout.canonicalRevision >= JANITOR_CLEANUP_CONTENT_REVISION) return layout;
  const updated = cloneWorldLayout(layout); const plaza = getWorldArea(updated);
  const add = (id: string, assetId: string, label: string, x: number, z: number, rotationY = 0) => {
    if (!plaza.instances.some((item) => item.id === id)) plaza.instances.push(instance(id, assetId, label, x, z, rotationY));
  };
  add("plaza.janitor-trash-bag", "prop.trash-bag", "Janitor's trash bag", 20.45, 11.8);
  add("plaza.janitor-litter-picker", "prop.litter-picker", "Janitor's litter picker", -20.5, -4.7);
  add("plaza.litter-chip-bag", "litter.chip-bag", "Discarded chip bag", -17.25, -5.2, 0.25);
  add("plaza.litter-crumpled-paper", "litter.crumpled-paper", "Crumpled paper", 2, 6, -0.4);
  add("plaza.litter-food-tray", "litter.food-tray", "Paper food tray", 14, -4, 0.3);
  updated.canonicalRevision = JANITOR_CLEANUP_CONTENT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its janitor cleanup update could not be saved", error); return layout; }
  }
  return validated;
}
function polishJanitorCleanupContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision < JANITOR_CLEANUP_CONTENT_REVISION || layout.canonicalRevision >= JANITOR_CLEANUP_POLISH_REVISION) return layout;
  const updated = cloneWorldLayout(layout); const plaza = getWorldArea(updated);
  const moveDefault = (id: string, previousX: number, previousZ: number, x: number, z: number) => {
    const item = plaza.instances.find((candidate) => candidate.id === id);
    if (item && item.transform.x === previousX && item.transform.z === previousZ) Object.assign(item.transform, { x, z });
  };
  moveDefault("plaza.janitor-trash-bag", -10.35, -11.7, 20.45, 11.8);
  moveDefault("plaza.janitor-litter-picker", -11.15, -11.45, -20.5, -4.7);
  moveDefault("plaza.janitor-litter-picker", 20.05, 11.75, -20.5, -4.7);
  updated.canonicalRevision = JANITOR_CLEANUP_POLISH_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its janitor cleanup polish could not be saved", error); return layout; }
  }
  return validated;
}

function canonicalCoffeeShopArea(): WorldArea {
  const canonical = validateWorldLayout(canonicalWorldLayoutJson);
  const area = canonical.areas.find((candidate) => candidate.id === COFFEE_SHOP_AREA_ID);
  if (!area) throw new Error(`Canonical layout is missing ${COFFEE_SHOP_AREA_ID}`);
  return JSON.parse(JSON.stringify(area)) as WorldArea;
}

function addCoffeeShopContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  const hasCoffeeShop = layout.areas.some((area) => area.id === COFFEE_SHOP_AREA_ID);
  if (hasCoffeeShop && layout.canonicalRevision >= COFFEE_SHOP_CONTENT_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const coffeeShop = updated.areas.find((area) => area.id === COFFEE_SHOP_AREA_ID);
  if (!coffeeShop) updated.areas.push(canonicalCoffeeShopArea());
  else {
    const barista = coffeeShop.instances.find((item) => item.id === "coffee.person-barista");
    if (barista && barista.transform.x === -7.25 && barista.transform.z === -1) barista.transform.x = -8.35;
  }
  updated.canonicalRevision = Math.max(updated.canonicalRevision, COFFEE_SHOP_CONTENT_REVISION);
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its coffee shop update could not be saved", error); return layout; }
  }
  return validated;
}

function canonicalCoffeeShopTransitions(): WorldAreaTransition[] {
  const canonical = validateWorldLayout(canonicalWorldLayoutJson);
  return JSON.parse(JSON.stringify(canonical.transitions.filter((transition) => transition.id.startsWith("transition.coffee-shop")))) as WorldAreaTransition[];
}

function addCoffeeShopTransitionContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  const requiredIds = new Set(["transition.coffee-shop.enter", "transition.coffee-shop.exit"]);
  const hasRequiredTransitions = [...requiredIds].every((id) => layout.transitions.some((transition) => transition.id === id));
  const entrance = layout.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID)?.instances.find((item) => item.id === "plaza.shop-entrance");
  const entranceNeedsRelocation = entrance?.transform.x === -11 && entrance.transform.z === -13.72;
  if (layout.canonicalRevision >= COFFEE_SHOP_TRANSITION_CONTENT_REVISION && hasRequiredTransitions && !entranceNeedsRelocation) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = getWorldArea(updated);
  const updatedEntrance = plaza.instances.find((item) => item.id === "plaza.shop-entrance");
  if (updatedEntrance) {
    if (updatedEntrance.transform.x === -11 && updatedEntrance.transform.z === -13.72) Object.assign(updatedEntrance.transform, { x: -10, z: 14.22, rotationY: Math.PI });
    updatedEntrance.label = "Coffee shop entrance";
  }
  const canonicalTransitions = canonicalCoffeeShopTransitions();
  updated.transitions = [
    ...updated.transitions.filter((transition) => !requiredIds.has(transition.id)),
    ...canonicalTransitions,
  ];
  updated.canonicalRevision = Math.max(updated.canonicalRevision, COFFEE_SHOP_TRANSITION_CONTENT_REVISION);
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its coffee shop transition update could not be saved", error); return layout; }
  }
  return validated;
}

/** Adds the photo-informed gas meter bank to drafts saved before it existed. */
function addGasMeterContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= GAS_METER_CONTENT_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = getWorldArea(updated);
  const canonical = getWorldArea(CANONICAL_WORLD_LAYOUT).instances.find((item) => item.id === "oldtown.gas-meter-bank");
  if (canonical && !plaza.instances.some((item) => item.id === canonical.id)) plaza.instances.push(JSON.parse(JSON.stringify(canonical)) as WorldInstance);
  updated.canonicalRevision = GAS_METER_CONTENT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its gas meter update could not be saved", error); return layout; }
  }
  return validated;
}

function addBreweryTankContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= BREWERY_TANK_CONTENT_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = getWorldArea(updated);
  if (!plaza.instances.some((item) => item.id === "oldtown.brewery-tank")) {
    plaza.instances.push(instance("oldtown.brewery-tank", "oldtown.brewery-tank", "Brewery fermentation tank", -17.5, -14.5));
  }
  updated.canonicalRevision = BREWERY_TANK_CONTENT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its brewery tank update could not be saved", error); return layout; }
  }
  return validated;
}

/** Replaces the single corner gas meter bank with the wall-mounted pair added during the plaza restyle, for drafts saved before it existed. */
function addGasMeterPairContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= GAS_METER_PAIR_CONTENT_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = getWorldArea(updated);
  const canonicalMeters = getWorldArea(CANONICAL_WORLD_LAYOUT).instances.filter((item) => item.assetId === "oldtown.gas-meter-bank");
  for (const meter of canonicalMeters) {
    if (!plaza.instances.some((item) => item.id === meter.id)) plaza.instances.push(JSON.parse(JSON.stringify(meter)) as WorldInstance);
  }
  updated.canonicalRevision = GAS_METER_PAIR_CONTENT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its gas meter bank update could not be saved", error); return layout; }
  }
  return validated;
}

/** Renames the plaza's north/south row instances to southwest/northeast, for drafts saved before the swap. */
function renameNorthSouthRows(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= NORTHEAST_SOUTHWEST_RELABEL_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = getWorldArea(updated);
  for (const item of plaza.instances) {
    if (item.id.includes(".north.")) item.id = item.id.replace(".north.", ".southwest.");
    else if (item.id.includes(".south.")) item.id = item.id.replace(".south.", ".northeast.");
    if (item.label.startsWith("North storefront")) item.label = item.label.replace("North storefront", "Southwest storefront");
    else if (item.label.startsWith("South storefront")) item.label = item.label.replace("South storefront", "Northeast storefront");
  }
  updated.canonicalRevision = NORTHEAST_SOUTHWEST_RELABEL_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its row relabeling could not be saved", error); return layout; }
  }
  return validated;
}

/**
 * Swaps the placeholder CooperSmith's block for the photo-based tapered pub in
 * drafts saved before it existed. The two shapes differ, so the instance keeps
 * its identity but takes the canonical transform; a draft that deleted it stays
 * without one.
 */
function swapCoopersmithPub(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= COOPERSMITH_PUB_REVISION) return updateOldTownPlacement(layout, store);
  const updated = cloneWorldLayout(layout);
  const canonical = getWorldArea(CANONICAL_WORLD_LAYOUT).instances.find((item) => item.id === "oldtown.coopersmith");
  for (const item of getWorldArea(updated).instances) {
    if (item.assetId !== "oldtown.coopersmith-block" || item.id !== "oldtown.coopersmith" || !canonical) continue;
    item.assetId = canonical.assetId; item.label = canonical.label; item.transform = { ...canonical.transform };
  }
  updated.canonicalRevision = COOPERSMITH_PUB_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its CooperSmith's update could not be saved", error); return layout; }
  }
  return updateOldTownPlacement(validated, store);
}

/** Applies the latest editor-authored plaza arrangement to untouched older drafts. */
function updateOldTownPlacement(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= OLD_TOWN_PLACEMENT_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = getWorldArea(updated);
  const sameTransform = (item: WorldInstance, expected: WorldTransform) => item.transform.x === expected.x
    && item.transform.y === expected.y && item.transform.z === expected.z && item.transform.rotationY === expected.rotationY;
  const moveDefault = (id: string, previous: WorldTransform, next: WorldTransform) => {
    const item = plaza.instances.find((candidate) => candidate.id === id);
    if (item && sameTransform(item, previous)) item.transform = { ...next };
  };
  moveDefault("plaza.paving", { x: 0, y: 0, z: 0, rotationY: 0 }, { x: 0.25, y: 0, z: 0, rotationY: 0 });
  moveDefault("plaza.goose-fountain", { x: -16, y: 0, z: -1, rotationY: 0 }, { x: -16, y: 0, z: -1, rotationY: 4.799655442984401 });
  moveDefault("plaza.pavilion-stage", { x: 20, y: 0, z: 0, rotationY: -1.5707963267948966 }, { x: 20, y: 0, z: -2.25, rotationY: 5.235987755982988 });
  moveDefault("oldtown.coopersmith", { x: -33.07, y: 0, z: 14.52, rotationY: 1.7808 }, { x: -33.07, y: 0, z: 14.52, rotationY: 1.8680664625997156 });
  moveDefault("oldtown.southwest.tree-2", { x: 9, y: 0, z: -8.5, rotationY: 1.4 }, { x: 8.25, y: 0, z: -8.5, rotationY: 1.7490658503988659 });
  moveDefault("plaza.splash-faucet", { x: -7.75, y: 0, z: 0, rotationY: -1.5707963267948966 }, { x: -6, y: 0, z: 7, rotationY: 6.108652381980152 });
  const removedDefaults = new Map<string, { assetId: string; transform: WorldTransform }>([
    ["oldtown.southwest.bed-1", { assetId: "oldtown.flower-bed", transform: { x: 3.8, y: 0, z: -8.5, rotationY: 0 } }],
    ["oldtown.southwest.bed-2", { assetId: "oldtown.flower-bed", transform: { x: 12.8, y: 0, z: -8.5, rotationY: 0 } }],
    ["oldtown.southwest.tree-3", { assetId: "nature.deciduous-tree", transform: { x: 16, y: 0, z: -8.5, rotationY: 0 } }],
  ]);
  plaza.instances = plaza.instances.filter((item) => {
    const expected = removedDefaults.get(item.id);
    return !expected || item.assetId !== expected.assetId || !sameTransform(item, expected.transform);
  });
  updated.canonicalRevision = OLD_TOWN_PLACEMENT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its plaza placement update could not be saved", error); return layout; }
  }
  return validated;
}

/** Ari, the youngest splash-pad kid, now wears water wings instead of reusing Milo's runner model. */
function giveAriFloaties(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= ARI_FLOATIES_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const ari = getWorldArea(updated).instances.find((item) => item.id === "plaza.splash-kid-ari");
  if (ari?.assetId === "plaza.splash-kid-runner") ari.assetId = "plaza.splash-kid-floaties";
  updated.canonicalRevision = ARI_FLOATIES_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its splash kid update could not be saved", error); return layout; }
  }
  return validated;
}

function addPlazaCameraTrack(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= CAMERA_TRACK_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = getWorldArea(updated);
  const canonicalTracks = getWorldArea(CANONICAL_WORLD_LAYOUT).cameraTracks;
  if (!plaza.cameraTracks && canonicalTracks) plaza.cameraTracks = JSON.parse(JSON.stringify(canonicalTracks)) as CameraTrack[];
  updated.canonicalRevision = CAMERA_TRACK_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its camera track update could not be saved", error); return layout; }
  }
  return validated;
}

/**
 * The coffee shop became a puzzle room: bigger furniture, a real counter and back bar,
 * props, and people with routines. Older drafts only ever held the graybox room, so
 * their coffee shop is replaced with the canonical one; the square is left as edited.
 */
function rebuildCoffeeShopForChallenges(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  return replaceCoffeeShop(layout, CAFE_CHALLENGES_REVISION, store);
}

/** The coffee shop gained tall black walls, a plank floor, and a kitchen through the back wall. */
function addCoffeeShopKitchen(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  return replaceCoffeeShop(layout, CAFE_KITCHEN_REVISION, store);
}

/** The kitchen moved behind the back wall, with its doorway beside the counter. */
function moveCoffeeShopKitchen(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  return replaceCoffeeShop(layout, CAFE_KITCHEN_MOVE_REVISION, store);
}

/** Upgrades older drafts to the Explorado-inspired coffee shop interior and cutaway camera tracks. */
function updateCoffeeShopExploradoInterior(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  return replaceCoffeeShop(layout, CAFE_EXPLORADO_INTERIOR_REVISION, store);
}

function replaceCoffeeShop(layout: WorldLayout, revision: number, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= revision) return layout;
  const updated = cloneWorldLayout(layout);
  const index = updated.areas.findIndex((area) => area.id === COFFEE_SHOP_AREA_ID);
  if (index >= 0) updated.areas[index] = canonicalCoffeeShopArea();
  updated.canonicalRevision = revision;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its coffee shop rebuild could not be saved", error); return layout; }
  }
  return validated;
}

/**
 * Splash-pad parents, a small white dog, passers-by in the square, and café regulars
 * who come and go: added once to drafts saved before they existed, leaving every
 * other edit alone.
 */
function addTownsfolkContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= TOWNSFOLK_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const roles = new Set(["town-parent", "town-walker", "town-dog", "cafe-patron"]);
  for (const canonical of CANONICAL_WORLD_LAYOUT.areas) {
    const area = updated.areas.find((candidate) => candidate.id === canonical.id); if (!area) continue;
    for (const item of canonical.instances) {
      if (!roles.has(getWorldAsset(item.assetId)?.gameplayRole ?? "") || area.instances.some((existing) => existing.id === item.id)) continue;
      area.instances.push(JSON.parse(JSON.stringify(item)) as WorldInstance);
    }
  }
  updated.canonicalRevision = TOWNSFOLK_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its townsfolk could not be saved", error); return layout; }
  }
  return validated;
}

/** The street musician, their guitar, and its stand on the square's stage: added once to drafts saved before they existed. */
const MUSICIAN_INSTANCE_IDS = ["oldtown.street-musician", "oldtown.guitar-stand", "oldtown.musician-guitar"];
function addMusicianContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= MUSICIAN_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonical = getWorldArea(CANONICAL_WORLD_LAYOUT).instances.filter((item) => MUSICIAN_INSTANCE_IDS.includes(item.id));
  if (plaza) for (const item of canonical) {
    if (!plaza.instances.some((existing) => existing.id === item.id)) plaza.instances.push(JSON.parse(JSON.stringify(item)) as WorldInstance);
  }
  updated.canonicalRevision = MUSICIAN_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its street musician could not be saved", error); return layout; }
  }
  return validated;
}

/**
 * The southwest shop row and its gas meters moved back 3 m, the splash-pad faucet
 * shifted, and the square's camera track was redrawn: applied to older drafts only
 * where they still hold the previous defaults, so anything moved by hand stays put.
 */
function setBackSouthwestRow(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= SOUTHWEST_ROW_SETBACK_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonical = getWorldArea(CANONICAL_WORLD_LAYOUT);
  const previous: Readonly<Record<string, Readonly<{ x: number; z: number }>>> = {
    "oldtown.southwest.shop-0": { x: -11, z: -17.5 }, "oldtown.southwest.shop-1": { x: -4.1, z: -17.5 },
    "oldtown.southwest.shop-2": { x: 2.8, z: -17.5 }, "oldtown.southwest.shop-3": { x: 10.1, z: -17.5 },
    "oldtown.southwest.shop-4": { x: 17, z: -17.5 }, "plaza.splash-faucet": { x: -6, z: 7 }, "oldtown.gas-meter-bank-muegqelt": { x: -15, z: -16.5 },
  };
  const previousTrack = [[-60, 14, -18, 1], [-20, 14, -18, 1], [12, 14, -18, 1], [34, 14, -16, 1], [44, 14, -4, 1.1], [44, 14, 24, 1.1]];
  if (plaza) {
    for (const item of plaza.instances) {
      const was = previous[item.id]; const next = canonical.instances.find((candidate) => candidate.id === item.id);
      if (was && next && item.transform.x === was.x && item.transform.z === was.z && item.transform.rotationY === next.transform.rotationY) item.transform = { ...next.transform };
    }
    const track = plaza.cameraTracks?.find((candidate) => candidate.id === "main");
    const untouched = track && track.points.length === previousTrack.length
      && track.points.every((point, index) => [point.x, point.y, point.z, point.zoom].every((value, axis) => value === previousTrack[index][axis]));
    const nextTrack = canonical.cameraTracks?.find((candidate) => candidate.id === "main");
    if (track && untouched && nextTrack) {
      track.points = JSON.parse(JSON.stringify(nextTrack.points)) as typeof track.points;
      if (nextTrack.zone) track.zone = JSON.parse(JSON.stringify(nextTrack.zone)) as typeof track.zone;
    }
  }
  updated.canonicalRevision = SOUTHWEST_ROW_SETBACK_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its southwest row update could not be saved", error); return layout; }
  }
  return validated;
}

/** Moves the coffee shop entrance and exit spawn to the north end of Miller Block when still at the old south-end default. */
function moveCafeEntranceNorth(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= CAFE_ENTRANCE_NORTH_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalEntrance = getWorldArea(CANONICAL_WORLD_LAYOUT).instances.find((item) => item.id === "plaza.shop-entrance");
  const entrance = plaza?.instances.find((item) => item.id === "plaza.shop-entrance");
  if (entrance && canonicalEntrance && entrance.transform.x === -10 && entrance.transform.z === 14.22) {
    entrance.transform = { ...canonicalEntrance.transform };
  }
  const canonicalExit = CANONICAL_WORLD_LAYOUT.transitions.find((transition) => transition.id === "transition.coffee-shop.exit");
  const exit = updated.transitions.find((transition) => transition.id === "transition.coffee-shop.exit");
  if (exit && canonicalExit && exit.targetPosition.x === -10 && exit.targetPosition.z === 13.05) {
    exit.targetPosition = { ...canonicalExit.targetPosition };
  }
  updated.canonicalRevision = CAFE_ENTRANCE_NORTH_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because its coffee shop entrance update could not be saved", error); return layout; }
  }
  return validated;
}

/** Adds Trimble Court Artisans gallery, its plaza entrance, and its doorway transitions once to older drafts. */
function addTrimbleGalleryContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= TRIMBLE_GALLERY_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const canonicalGallery = CANONICAL_WORLD_LAYOUT.areas.find((area) => area.id === TRIMBLE_GALLERY_AREA_ID);
  if (canonicalGallery && !updated.areas.some((area) => area.id === TRIMBLE_GALLERY_AREA_ID)) {
    updated.areas.push(cloneWorldLayout(CANONICAL_WORLD_LAYOUT).areas.find((area) => area.id === TRIMBLE_GALLERY_AREA_ID)!);
  }
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalEntrance = getWorldArea(CANONICAL_WORLD_LAYOUT).instances.find((item) => item.id === "plaza.gallery-entrance");
  if (plaza && canonicalEntrance && !plaza.instances.some((item) => item.id === "plaza.gallery-entrance")) {
    plaza.instances.push({ ...canonicalEntrance, transform: { ...canonicalEntrance.transform } });
  }
  for (const id of ["transition.trimble-gallery.enter", "transition.trimble-gallery.exit"]) {
    const canonicalTransition = CANONICAL_WORLD_LAYOUT.transitions.find((transition) => transition.id === id);
    if (canonicalTransition && !updated.transitions.some((transition) => transition.id === id)) {
      updated.transitions.push({ ...canonicalTransition, targetPosition: { ...canonicalTransition.targetPosition } });
    }
  }
  updated.canonicalRevision = TRIMBLE_GALLERY_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because Trimble Court Artisans could not be saved", error); return layout; }
  }
  return validated;
}

/** Replaces the initial Trimble Court Artisans draft with the photo-matched two-bay interior while keeping edits to other areas. */
function refreshTrimbleGalleryInterior(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= TRIMBLE_GALLERY_PHOTO_MATCH_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const canonicalGallery = cloneWorldLayout(CANONICAL_WORLD_LAYOUT).areas.find((area) => area.id === TRIMBLE_GALLERY_AREA_ID);
  if (canonicalGallery) {
    const index = updated.areas.findIndex((area) => area.id === TRIMBLE_GALLERY_AREA_ID);
    if (index >= 0) updated.areas[index] = canonicalGallery;
    else updated.areas.push(canonicalGallery);
  }
  updated.canonicalRevision = TRIMBLE_GALLERY_PHOTO_MATCH_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the Trimble Court Artisans interior update could not be saved", error); return layout; }
  }
  return validated;
}

const TRIMBLE_ALLEY_INSTANCE_IDS = [
  "oldtown.trimble.path-0",
  "oldtown.trimble.path-1",
  "oldtown.trimble.path-2",
  "oldtown.trimble.skybridge",
  "oldtown.trimble.archway",
  "oldtown.trimble.mural-wall",
  "oldtown.trimble.piano",
  "oldtown.trimble.piano-bench",
  "oldtown.trimble.artisans-facade",
  "oldtown.trimble.lamp-0",
  "oldtown.trimble.lamp-1",
  "oldtown.trimble.lamp-2",
  "oldtown.trimble.lamp-3",
] as const;

/** Adds the Trimble Court alley, skybridge, dragonfly archway, mural wall, and street piano once to older drafts. */
function addTrimbleCourtAlleyContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= TRIMBLE_COURT_ALLEY_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    for (const id of TRIMBLE_ALLEY_INSTANCE_IDS) {
      const canonicalItem = canonicalPlaza.instances.find((item) => item.id === id);
      if (canonicalItem && !plaza.instances.some((item) => item.id === id)) {
        plaza.instances.push({ ...canonicalItem, transform: { ...canonicalItem.transform } });
      }
    }
    const entrance = plaza.instances.find((item) => item.id === "plaza.gallery-entrance");
    const canonicalEntrance = canonicalPlaza.instances.find((item) => item.id === "plaza.gallery-entrance");
    if (entrance && canonicalEntrance && entrance.transform.x === -11 && entrance.transform.z === -16.65) {
      entrance.transform = { ...canonicalEntrance.transform };
    }
    if (!plaza.controlLinks.some((link) => link.controllerId === "oldtown.trimble.piano")) {
      plaza.controlLinks.push({ controllerId: "oldtown.trimble.piano", targetId: "oldtown.trimble.piano" });
    }
  }
  const exit = updated.transitions.find((transition) => transition.id === "transition.trimble-gallery.exit");
  const canonicalExit = CANONICAL_WORLD_LAYOUT.transitions.find((transition) => transition.id === "transition.trimble-gallery.exit");
  if (exit && canonicalExit && exit.targetPosition.x === -11 && exit.targetPosition.z === -15.4) {
    exit.targetPosition = { ...canonicalExit.targetPosition };
  }
  updated.canonicalRevision = TRIMBLE_COURT_ALLEY_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the Trimble Court alley could not be saved", error); return layout; }
  }
  return validated;
}

const TRIMBLE_EXPORT_ADDED_IDS = [
  "street.road-tile-mxah9kwo",
  "street.road-tile-mxah9l11",
  "street.road-tile-mxah9lhi",
  "paving-patch-mxahbvhg",
] as const;

const TRIMBLE_EXPORT_MOVED_DEFAULTS: Readonly<Record<string, Readonly<{ x: number; z: number }>>> = {
  "oldtown.walnut.0": { x: 29, z: -24 },
  "plaza.goose-fountain": { x: -16, z: -1 },
  "oldtown.southwest.shop-4": { x: 17, z: -20.5 },
  "oldtown.bin-0": { x: -22, z: -6 },
  "oldtown.fireplace": { x: 14, z: 11 },
  "plaza.janitor-litter-picker": { x: -20.5, z: -4.7 },
  "oldtown.gas-meter-bank-muegqelt": { x: -15, z: -19.5 },
  "plaza.gallery-entrance": { x: -22, z: -36.5 },
  "oldtown.trimble.path-0": { x: -22, z: -20.5 },
  "oldtown.trimble.path-1": { x: -22, z: -28.5 },
  "oldtown.trimble.path-2": { x: -22, z: -36.5 },
  "oldtown.trimble.skybridge": { x: -22, z: -18.5 },
  "oldtown.trimble.mural-wall": { x: -18.4, z: -29.8 },
  "oldtown.trimble.piano": { x: -19.35, z: -29.8 },
  "oldtown.trimble.piano-bench": { x: -20.2, z: -29.8 },
  "oldtown.trimble.artisans-facade": { x: -22, z: -39.5 },
  "oldtown.trimble.lamp-2": { x: -24.8, z: -31.8 },
  "oldtown.trimble.lamp-3": { x: -19.2, z: -34.2 },
};

/** Applies the owner's hand-arranged Trimble Court & plaza layout once to older drafts while keeping custom edits. */
function applyTrimbleLayoutExport(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= TRIMBLE_LAYOUT_EXPORT_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    for (const id of TRIMBLE_EXPORT_ADDED_IDS) {
      const canonicalItem = canonicalPlaza.instances.find((item) => item.id === id);
      if (canonicalItem && !plaza.instances.some((item) => item.id === id)) {
        plaza.instances.push({ ...canonicalItem, transform: { ...canonicalItem.transform } });
      }
    }
    for (const item of plaza.instances) {
      const was = TRIMBLE_EXPORT_MOVED_DEFAULTS[item.id];
      const next = canonicalPlaza.instances.find((candidate) => candidate.id === item.id);
      if (was && next && item.transform.x === was.x && item.transform.z === was.z) {
        item.transform = { ...next.transform };
      }
    }
  }
  const exit = updated.transitions.find((transition) => transition.id === "transition.trimble-gallery.exit");
  const canonicalExit = CANONICAL_WORLD_LAYOUT.transitions.find((transition) => transition.id === "transition.trimble-gallery.exit");
  if (exit && canonicalExit && exit.targetPosition.x === -22 && exit.targetPosition.z === -35.2) {
    exit.targetPosition = { ...canonicalExit.targetPosition };
  }
  updated.canonicalRevision = TRIMBLE_LAYOUT_EXPORT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the Trimble layout update could not be saved", error); return layout; }
  }
  return validated;
}

const TRIMBLE_ARCH_LAMP_DEFAULTS: Readonly<Record<string, Readonly<{ x: number; z: number }>>> = {
  "oldtown.trimble.archway": { x: -22, z: -25 },
  "oldtown.trimble.lamp-0": { x: -24.8, z: -21.8 },
  "oldtown.trimble.lamp-1": { x: -19.2, z: -21.8 },
};

/** Moves the Trimble Court dragonfly archway and north acorn lamps to match the owner's aligned alley. */
function applyTrimbleArchLampPolish(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= TRIMBLE_ARCH_LAMP_POLISH_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    for (const item of plaza.instances) {
      const was = TRIMBLE_ARCH_LAMP_DEFAULTS[item.id];
      const next = canonicalPlaza.instances.find((candidate) => candidate.id === item.id);
      if (was && next && item.transform.x === was.x && item.transform.z === was.z) {
        item.transform = { ...next.transform };
      }
    }
  }
  updated.canonicalRevision = TRIMBLE_ARCH_LAMP_POLISH_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the Trimble arch/lamp update could not be saved", error); return layout; }
  }
  return validated;
}

/** Attaches the Trimble Court Artisans doorway trigger directly to the storefront and removes the old separate mat. */
function attachTrimbleGalleryDoorway(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= TRIMBLE_DOORWAY_ATTACH_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  if (plaza && plaza.instances.some((item) => item.id === "oldtown.trimble.artisans-facade")) {
    plaza.instances = plaza.instances.filter((item) => item.id !== "plaza.gallery-entrance");
    const enter = updated.transitions.find((transition) => transition.id === "transition.trimble-gallery.enter");
    if (enter) {
      enter.fromInstanceId = "oldtown.trimble.artisans-facade";
      enter.triggerRadius = 0.9;
    } else {
      const canonicalEnter = CANONICAL_WORLD_LAYOUT.transitions.find((transition) => transition.id === "transition.trimble-gallery.enter");
      if (canonicalEnter) updated.transitions.push({ ...canonicalEnter, targetPosition: { ...canonicalEnter.targetPosition } });
    }
    const exit = updated.transitions.find((transition) => transition.id === "transition.trimble-gallery.exit");
    if (exit) {
      exit.toInstanceId = "oldtown.trimble.artisans-facade";
    } else {
      const canonicalExit = CANONICAL_WORLD_LAYOUT.transitions.find((transition) => transition.id === "transition.trimble-gallery.exit");
      if (canonicalExit) updated.transitions.push({ ...canonicalExit, targetPosition: { ...canonicalExit.targetPosition } });
    }
  }
  updated.canonicalRevision = TRIMBLE_DOORWAY_ATTACH_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the Trimble doorway update could not be saved", error); return layout; }
  }
  return validated;
}

const WEST_PLAZA_ADDED_IDS = [
  "paving-base-mxajdtif",
  "oldtown.pointed-planter-mxak6hnr",
  "oldtown.shade-tree-mxakdck7",
  "oldtown.pointed-planter-mxake7yh",
  "oldtown.flower-bed-mxakf02e",
  "oldtown.flower-bed-mxakh7l3",
  "oldtown.flower-bed-mxakhehx",
  "oldtown.flower-bed-mxakhljt",
  "oldtown.flower-bed-mxakhqxz",
  "oldtown.flower-bed-mxakhx1q",
  "oldtown.pointed-planter-mxakicxm",
  "oldtown.pointed-planter-mxakizxf",
  "oldtown.pointed-planter-mxakm392",
  "oldtown.pointed-planter-mxakmumm",
  "oldtown.fireplace-mxakp2li",
  "oldtown.flower-bed-mxakprlo",
  "oldtown.flower-bed-mxakpwv4",
] as const;

const WEST_PLAZA_MOVED_DEFAULTS: Readonly<Record<string, Readonly<{ x: number; z: number }>>> = {
  "oldtown.coopersmith": { x: -33.07, z: 14.52 },
  "oldtown.shade-tree-muega1gz": { x: -51.5, z: 7.5 },
  "oldtown.trimble.skybridge": { x: -19, z: -19 },
  "oldtown.trimble.archway": { x: -19, z: -20.75 },
  "oldtown.trimble.piano": { x: -26.25, z: -9.5 },
  "oldtown.trimble.piano-bench": { x: -27, z: -9.5 },
  "street.road-tile-mxah9kwo": { x: 4.5, z: -27.5 },
};

/** Applies the owner's west plaza expansion and Trimble skybridge/arch/piano polish once to older drafts. */
function applyWestPlazaExpansion(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= WEST_PLAZA_EXPANSION_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    for (const chunk of canonicalPlaza.chunks) ensureWorldChunk(plaza, chunk.x, chunk.z, chunk.playable);
    for (const id of WEST_PLAZA_ADDED_IDS) {
      const canonicalItem = canonicalPlaza.instances.find((item) => item.id === id);
      if (canonicalItem && !plaza.instances.some((item) => item.id === id)) {
        plaza.instances.push({ ...canonicalItem, transform: { ...canonicalItem.transform } });
      }
    }
    for (const item of plaza.instances) {
      const was = WEST_PLAZA_MOVED_DEFAULTS[item.id];
      const next = canonicalPlaza.instances.find((candidate) => candidate.id === item.id);
      if (was && next && item.transform.x === was.x && item.transform.z === was.z) {
        item.transform = { ...next.transform };
      }
    }
  }
  updated.canonicalRevision = WEST_PLAZA_EXPANSION_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the west plaza expansion could not be saved", error); return layout; }
  }
  return validated;
}

const SOUTH_ROAD_MOVED_DEFAULTS: Readonly<Record<string, Readonly<{ x: number; z: number }>>> = {
  "oldtown.walnut.0": { x: -3.5, z: -27.5 },
  "oldtown.southwest.shop-1": { x: -4.1, z: -20.5 },
  "oldtown.gas-meter-bank-muegqelt": { x: -14.25, z: -13.25 },
  "oldtown.trimble.mural-wall": { x: -10.25, z: -23.75 },
  "street.road-tile-mxah9kwo": { x: 4.5, z: -26.25 },
  "street.road-tile-mxah9l11": { x: 12.25, z: -27.5 },
  "street.road-tile-mxah9lhi": { x: -11.5, z: -27.5 },
};

/** Aligns the south cross-street road tiles, gas meter bank, mural wall, and shop-1 from the owner's latest export. */
function applySouthRoadAlign(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= SOUTH_ROAD_ALIGN_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    for (const item of plaza.instances) {
      const was = SOUTH_ROAD_MOVED_DEFAULTS[item.id];
      const next = canonicalPlaza.instances.find((candidate) => candidate.id === item.id);
      if (was && next && item.transform.x === was.x && item.transform.z === was.z) {
        item.transform = { ...next.transform };
      }
    }
  }
  updated.canonicalRevision = SOUTH_ROAD_ALIGN_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the south road alignment could not be saved", error); return layout; }
  }
  return validated;
}

const NORTH_PLAZA_REMOVED_IDS: ReadonlySet<string> = new Set([
  "oldtown.northeast.miller-block",
  "street.road-tile-muxf419m",
  "oldtown.trimble.archway",
]);

const NORTH_PLAZA_ADDED_IDS = [
  "oldtown.walnut.48",
  "oldtown.miller-block-row-mxappiir",
] as const;

const NORTH_PLAZA_MOVED_DEFAULTS: Readonly<Record<string, Readonly<{ x: number; z: number }>>> = {
  "plaza.paving": { x: 3, z: 0 },
  "oldtown.approach.4": { x: -12.75, z: 26 },
  "oldtown.approach.5": { x: 3.25, z: 26 },
  "oldtown.approach.6": { x: 19.25, z: 26 },
  "plaza.goose-fountain": { x: -22.25, z: -8.5 },
  "plaza.street-janitor": { x: -11, z: -12.45 },
  "oldtown.coopersmith": { x: -33, z: 20.25 },
  "oldtown.bin-0": { x: -14, z: -8.25 },
  "oldtown.brewery-tank": { x: -21.75, z: 24.25 },
  "paving-base-mueg1scb": { x: -41, z: 0 },
  "oldtown.gas-meter-bank-muegp2ri": { x: -14.5, z: 17.5 },
  "oldtown.trimble.mural-wall": { x: -10.5, z: -23.75 },
  "plaza.litter-chip-bag": { x: -17.25, z: -5.2 },
};

/** Applies the owner's north plaza, CooperSmith's, Miller Block, fountain, and janitor realignment once to older drafts. */
function applyNorthPlazaRealign(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= NORTH_PLAZA_REALIGN_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    plaza.instances = plaza.instances.filter((item) => !NORTH_PLAZA_REMOVED_IDS.has(item.id));
    for (const id of NORTH_PLAZA_ADDED_IDS) {
      const canonicalItem = canonicalPlaza.instances.find((item) => item.id === id);
      if (canonicalItem && !plaza.instances.some((item) => item.id === id)) {
        plaza.instances.push({ ...canonicalItem, transform: { ...canonicalItem.transform } });
      }
    }
    for (const item of plaza.instances) {
      const was = NORTH_PLAZA_MOVED_DEFAULTS[item.id];
      const next = canonicalPlaza.instances.find((candidate) => candidate.id === item.id);
      if (was && next && item.transform.x === was.x && item.transform.z === was.z) {
        item.transform = { ...next.transform };
      }
    }
  }
  updated.canonicalRevision = NORTH_PLAZA_REALIGN_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the north plaza realignment could not be saved", error); return layout; }
  }
  return validated;
}

const ROTATION_FIX_IDS: ReadonlySet<string> = new Set([
  "oldtown.gas-meter-bank-muegqelt",
  "oldtown.trimble.mural-wall",
  "oldtown.miller-block-row-mxappiir",
]);

/** Applies the corrected ~180° rotations for Miller Block, the mural wall, and the south gas meter bank once to older drafts. */
function applyRotationExportFix(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= ROTATION_EXPORT_FIX_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    for (const item of plaza.instances) {
      if (ROTATION_FIX_IDS.has(item.id) && Math.abs(item.transform.rotationY) < 1e-9) {
        const next = canonicalPlaza.instances.find((candidate) => candidate.id === item.id);
        if (next) item.transform.rotationY = next.transform.rotationY;
      }
      if (item.id === "plaza.litter-chip-bag" && item.transform.x === -17.25 && item.transform.z === -5.2) {
        const next = canonicalPlaza.instances.find((candidate) => candidate.id === item.id);
        if (next) item.transform = { ...next.transform };
      }
    }
  }
  updated.canonicalRevision = ROTATION_EXPORT_FIX_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the rotation fix could not be saved", error); return layout; }
  }
  return validated;
}

const FOUNTAIN_PIANO_MOVED_DEFAULTS: Readonly<Record<string, Readonly<{ x: number; z: number }>>> = {
  "plaza.goose-fountain": { x: -19, z: -6 },
  "plaza.litter-chip-bag": { x: -14.75, z: -5.2 },
  "oldtown.gas-meter-bank-muegqelt": { x: -4, z: -24.25 },
  "oldtown.trimble.piano": { x: -18, z: -8.25 },
  "oldtown.trimble.piano-bench": { x: -17.5, z: -8.25 },
};

/** Applies the Goose fountain, piano/bench, chip bag, and south gas meter alignment once to older drafts. */
function applyFountainPianoAlign(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= FOUNTAIN_PIANO_ALIGN_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    for (const item of plaza.instances) {
      const was = FOUNTAIN_PIANO_MOVED_DEFAULTS[item.id];
      const next = canonicalPlaza.instances.find((candidate) => candidate.id === item.id);
      if (was && next && item.transform.x === was.x && item.transform.z === was.z) {
        item.transform = { ...next.transform };
      }
    }
  }
  updated.canonicalRevision = FOUNTAIN_PIANO_ALIGN_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the fountain/piano alignment could not be saved", error); return layout; }
  }
  return validated;
}

const GALLERY_CREW_INSTANCE_IDS = ["gallery.shopkeeper", "gallery.browser-1", "gallery.browser-2"] as const;

/** Adds the co-op shopkeeper and art browsers inside Trimble Court Artisans once to older drafts. */
function addGalleryCrewContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= GALLERY_CREW_CONTENT_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const gallery = updated.areas.find((area) => area.id === TRIMBLE_GALLERY_AREA_ID);
  const canonicalGallery = CANONICAL_WORLD_LAYOUT.areas.find((area) => area.id === TRIMBLE_GALLERY_AREA_ID);
  if (gallery && canonicalGallery) {
    for (const id of GALLERY_CREW_INSTANCE_IDS) {
      const canonicalItem = canonicalGallery.instances.find((item) => item.id === id);
      if (canonicalItem && !gallery.instances.some((item) => item.id === id)) {
        gallery.instances.push({ ...canonicalItem, transform: { ...canonicalItem.transform } });
      }
    }
  }
  updated.canonicalRevision = GALLERY_CREW_CONTENT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the gallery crew could not be saved", error); return layout; }
  }
  return validated;
}

/** Adds the candlelit masterpiece shrine with breakable wire and moves the Do Not Touch sign onto its shelf once to older drafts. */
function addGalleryMasterpieceContent(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= GALLERY_MASTERPIECE_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const gallery = updated.areas.find((area) => area.id === TRIMBLE_GALLERY_AREA_ID);
  const canonicalGallery = CANONICAL_WORLD_LAYOUT.areas.find((area) => area.id === TRIMBLE_GALLERY_AREA_ID);
  if (gallery && canonicalGallery) {
    gallery.instances = gallery.instances.filter((item) => item.id !== "gallery.painting-nw");
    const salon = gallery.instances.find((item) => item.id === "gallery.salon-north");
    const canonicalSalon = canonicalGallery.instances.find((item) => item.id === "gallery.salon-north");
    if (salon && canonicalSalon && salon.transform.x === 2.2 && salon.transform.z === -5.76) {
      salon.transform = { ...canonicalSalon.transform };
    }
    const canonicalMasterpiece = canonicalGallery.instances.find((item) => item.id === "gallery.masterpiece");
    const existingMasterpiece = gallery.instances.find((item) => item.id === "gallery.masterpiece");
    if (canonicalMasterpiece) {
      if (!existingMasterpiece) gallery.instances.push({ ...canonicalMasterpiece, transform: { ...canonicalMasterpiece.transform } });
      else if (existingMasterpiece.transform.x === -4.4 && existingMasterpiece.transform.z === -5.82) existingMasterpiece.transform = { ...canonicalMasterpiece.transform };
    }
    const sign = gallery.instances.find((item) => item.id === "gallery.do-not-touch-sign");
    const canonicalSign = canonicalGallery.instances.find((item) => item.id === "gallery.do-not-touch-sign");
    if (sign && canonicalSign && ((sign.transform.x === -4.9 && sign.transform.z === 2.65) || (sign.transform.x === -4.4 && sign.transform.z === -5.54))) {
      sign.transform = { ...canonicalSign.transform };
    }
    const cardBin = gallery.instances.find((item) => item.id === "gallery.card-bin-nw");
    const canonicalBin = canonicalGallery.instances.find((item) => item.id === "gallery.card-bin-nw");
    if (cardBin && canonicalBin && cardBin.transform.x === -4.6 && cardBin.transform.z === -5.4) {
      cardBin.transform = { ...canonicalBin.transform };
    }
    if (!gallery.controlLinks.some((link) => link.controllerId === "gallery.masterpiece")) {
      gallery.controlLinks.push({ controllerId: "gallery.masterpiece", targetId: "gallery.masterpiece" });
    }
  }
  updated.canonicalRevision = GALLERY_MASTERPIECE_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the gallery masterpiece could not be saved", error); return layout; }
  }
  return validated;
}

const SEARS_PLAZA_ADDED_IDS = [
  "oldtown.sears-ice-cream-mxba5534",
  "gameplay.goose-spawn-mxbadkjm",
] as const;

const SEARS_PLAZA_MOVED_DEFAULTS: Readonly<Record<string, Readonly<{ x: number; z: number }>>> = {
  "nature.deciduous-tree-mueg9zb1": { x: -42.5, z: 3.5 },
  "oldtown.shade-tree-muega1gz": { x: -49.5, z: 7.5 },
  "oldtown.flower-bed-muegabyp": { x: -42.75, z: 3 },
  "oldtown.trimble.path-2": { x: -18.75, z: -37.75 },
};

/** Adds the Sears & Jack & Jill's Ice Cream block and updated west-plaza tree/flowerbed spots once to older drafts. */
function applySearsPlazaUpdate(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= SEARS_PLAZA_UPDATE_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    for (const id of SEARS_PLAZA_ADDED_IDS) {
      const canonicalItem = canonicalPlaza.instances.find((item) => item.id === id);
      if (canonicalItem && !plaza.instances.some((item) => item.id === id)) {
        plaza.instances.push({ ...canonicalItem, transform: { ...canonicalItem.transform } });
      }
    }
    for (const item of plaza.instances) {
      const was = SEARS_PLAZA_MOVED_DEFAULTS[item.id];
      const next = canonicalPlaza.instances.find((candidate) => candidate.id === item.id);
      if (was && next && item.transform.x === was.x && item.transform.z === was.z) {
        item.transform = { ...next.transform };
      }
    }
  }
  updated.canonicalRevision = SEARS_PLAZA_UPDATE_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the Sears plaza update could not be saved", error); return layout; }
  }
  return validated;
}

/** Keeps at most one Goose spawn marker per area in older saved drafts. */
function deduplicateGooseSpawns(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= SINGLE_GOOSE_SPAWN_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  for (const area of updated.areas) {
    let kept = false;
    area.instances = area.instances.filter((item) => {
      if (getWorldAsset(item.assetId)?.gameplayRole !== "goose-spawn") return true;
      if (kept) return false;
      kept = true;
      return true;
    });
  }
  updated.canonicalRevision = SINGLE_GOOSE_SPAWN_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the Goose spawn cleanup could not be saved", error); return layout; }
  }
  return validated;
}

const EAST_PLAZA_ADDED_IDS = [
  "paving-patch-mxbwy0qf",
  "street.road-tile-mxbwz4vz",
] as const;

const EAST_PLAZA_MOVED_DEFAULTS: Readonly<Record<string, Readonly<{ x: number; z: number }>>> = {
  "plaza.paving": { x: 0.25, z: 0 },
  "oldtown.approach.6": { x: 19, z: 24 },
  "oldtown.walnut.8": { x: 29, z: -16 },
  "oldtown.walnut.16": { x: 29, z: -8 },
  "oldtown.walnut.24": { x: 29, z: 0 },
  "oldtown.walnut.32": { x: 29, z: 8 },
  "oldtown.walnut.40": { x: 29, z: 16 },
  "oldtown.walnut.48": { x: 29, z: 24 },
};

/** Applies the east-plaza paving/road alignment, new goose spawn, and camera track update once to older drafts. */
function applyEastPlazaCameraUpdate(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= EAST_PLAZA_CAMERA_UPDATE_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    for (const id of EAST_PLAZA_ADDED_IDS) {
      const canonicalItem = canonicalPlaza.instances.find((item) => item.id === id);
      if (canonicalItem && !plaza.instances.some((item) => item.id === id)) {
        plaza.instances.push({ ...canonicalItem, transform: { ...canonicalItem.transform } });
      }
    }
    for (const item of plaza.instances) {
      const was = EAST_PLAZA_MOVED_DEFAULTS[item.id];
      const next = canonicalPlaza.instances.find((candidate) => candidate.id === item.id);
      if (was && next && item.transform.x === was.x && item.transform.z === was.z) {
        item.transform = { ...next.transform };
      }
    }
    const canonicalSpawn = canonicalPlaza.instances.find((item) => getWorldAsset(item.assetId)?.gameplayRole === "goose-spawn");
    if (canonicalSpawn && !plaza.instances.some((item) => item.id === canonicalSpawn.id)) {
      const oldSpawnIndex = plaza.instances.findIndex((item) => item.id === "gameplay.goose-spawn-mxbadkjm");
      if (oldSpawnIndex >= 0) {
        plaza.instances[oldSpawnIndex] = { ...canonicalSpawn, transform: { ...canonicalSpawn.transform } };
      } else if (!plaza.instances.some((item) => getWorldAsset(item.assetId)?.gameplayRole === "goose-spawn")) {
        plaza.instances.push({ ...canonicalSpawn, transform: { ...canonicalSpawn.transform } });
      }
    }
    const prevTrack = plaza.cameraTracks?.length === 1 && plaza.cameraTracks[0].id === "main" && !plaza.cameraTracks[0].zone
      ? plaza.cameraTracks[0]
      : undefined;
    const isPreviousCanonicalTrack = prevTrack !== undefined
      && prevTrack.points.length === 7
      && prevTrack.points[1].x === -36.25
      && prevTrack.points[1].y === 6.25
      && prevTrack.points[2].x === -18
      && prevTrack.points[2].z === -21;
    if (canonicalPlaza.cameraTracks && isPreviousCanonicalTrack) {
      plaza.cameraTracks = canonicalPlaza.cameraTracks.map((track) => ({
        ...track,
        points: track.points.map((point) => ({ ...point })),
        ...(track.zone ? { zone: track.zone.map((corner) => ({ ...corner })) } : {}),
      }));
    }
  }
  updated.canonicalRevision = EAST_PLAZA_CAMERA_UPDATE_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the east plaza update could not be saved", error); return layout; }
  }
  return validated;
}

/** Retires the old canonical plaza track so Old Town Square uses the corner-swinging camera, and updates the default spawn once. */
function applyCornerSwingLayoutUpdate(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= CORNER_SWING_LAYOUT_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    const prevTrack = plaza.cameraTracks?.length === 1 && plaza.cameraTracks[0].id === "main" ? plaza.cameraTracks[0] : undefined;
    const isOldCanonicalTrack = prevTrack !== undefined && (
      (prevTrack.points.length === 6 && prevTrack.points[0].x === -60 && prevTrack.points[1].x === -20 && prevTrack.points[1].z === -18)
      || (prevTrack.points.length === 8 && prevTrack.points[0].x === -60 && prevTrack.points[1].x === -26.25 && prevTrack.points[2].x === -22.25)
    );
    if (isOldCanonicalTrack && !canonicalPlaza.cameraTracks) delete plaza.cameraTracks;
    const canonicalSpawn = canonicalPlaza.instances.find((item) => getWorldAsset(item.assetId)?.gameplayRole === "goose-spawn");
    if (canonicalSpawn && !plaza.instances.some((item) => item.id === canonicalSpawn.id)) {
      const oldSpawnIndex = plaza.instances.findIndex((item) => item.id === "gameplay.goose-spawn-mxbwyi1z");
      if (oldSpawnIndex >= 0) plaza.instances[oldSpawnIndex] = { ...canonicalSpawn, transform: { ...canonicalSpawn.transform } };
    }
  }
  updated.canonicalRevision = CORNER_SWING_LAYOUT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the corner-swing layout update could not be saved", error); return layout; }
  }
  return validated;
}

/** Adds the banana peel and wet floor sign once to older saved drafts without moving existing edits. */
function addJanitorPrankProps(layout: WorldLayout, store?: WorldLayoutStorage): WorldLayout {
  if (layout.canonicalRevision >= JANITOR_PRANKS_CONTENT_REVISION) return layout;
  const updated = cloneWorldLayout(layout);
  const plaza = updated.areas.find((area) => area.id === CENTRAL_PLAZA_AREA_ID);
  const canonicalPlaza = getWorldArea(CANONICAL_WORLD_LAYOUT);
  if (plaza) {
    for (const id of ["plaza.banana-peel", "plaza.wet-floor-sign"]) {
      const canonical = canonicalPlaza.instances.find((item) => item.id === id);
      if (canonical && !plaza.instances.some((item) => item.id === id)) {
        plaza.instances.push({ ...canonical, transform: { ...canonical.transform } });
      }
    }
  }
  updated.canonicalRevision = JANITOR_PRANKS_CONTENT_REVISION;
  const validated = validateWorldLayout(updated);
  if (store) {
    try { store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(validated)); }
    catch (error) { console.warn("Keeping the previous world because the janitor prank props update could not be saved", error); return layout; }
  }
  return validated;
}

export function loadPreviousWorldLayout(store = storage()): WorldLayout | undefined {
  try {
    const raw = store?.getItem(PRE_REBUILD_LAYOUT_STORAGE_KEY);
    if (!raw) return undefined;
    const layout = validateWorldLayout(JSON.parse(raw));
    // A deliberate restoration must survive reload without being upgraded again.
    layout.canonicalRevision = Math.max(layout.canonicalRevision, OLD_TOWN_CONTENT_REVISION);
    return layout;
  } catch { return undefined; }
}
export function loadWorldLayout(store = storage()): WorldLayout {
  try {
    const saved = store?.getItem(WORLD_LAYOUT_STORAGE_KEY);
    if (saved) return addJanitorPrankProps(applyCornerSwingLayoutUpdate(applyEastPlazaCameraUpdate(deduplicateGooseSpawns(applySearsPlazaUpdate(addGalleryMasterpieceContent(addGalleryCrewContent(applyFountainPianoAlign(applyRotationExportFix(applyNorthPlazaRealign(applySouthRoadAlign(applyWestPlazaExpansion(attachTrimbleGalleryDoorway(applyTrimbleArchLampPolish(applyTrimbleLayoutExport(addTrimbleCourtAlleyContent(refreshTrimbleGalleryInterior(addTrimbleGalleryContent(updateCoffeeShopExploradoInterior(moveCafeEntranceNorth(setBackSouthwestRow(addMusicianContent(addTownsfolkContent(moveCoffeeShopKitchen(addCoffeeShopKitchen(rebuildCoffeeShopForChallenges(addPlazaCameraTrack(giveAriFloaties(swapCoopersmithPub(renameNorthSouthRows(addGasMeterPairContent(addBreweryTankContent(addGasMeterContent(addCoffeeShopTransitionContent(addCoffeeShopContent(polishJanitorCleanupContent(addJanitorCleanupContent(addSplashKidsContent(addGameplayContent(upgradeOldTown(migrateStreetJanitor(validateWorldLayout(JSON.parse(saved))), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store);
    const legacy = store?.getItem(PLAZA_LAYOUT_STORAGE_KEY);
    return legacy ? addJanitorPrankProps(applyCornerSwingLayoutUpdate(applyEastPlazaCameraUpdate(deduplicateGooseSpawns(applySearsPlazaUpdate(addGalleryMasterpieceContent(addGalleryCrewContent(applyFountainPianoAlign(applyRotationExportFix(applyNorthPlazaRealign(applySouthRoadAlign(applyWestPlazaExpansion(attachTrimbleGalleryDoorway(applyTrimbleArchLampPolish(applyTrimbleLayoutExport(addTrimbleCourtAlleyContent(refreshTrimbleGalleryInterior(addTrimbleGalleryContent(updateCoffeeShopExploradoInterior(moveCafeEntranceNorth(setBackSouthwestRow(addMusicianContent(addTownsfolkContent(moveCoffeeShopKitchen(addCoffeeShopKitchen(rebuildCoffeeShopForChallenges(addPlazaCameraTrack(giveAriFloaties(swapCoopersmithPub(renameNorthSouthRows(addGasMeterPairContent(addBreweryTankContent(addGasMeterContent(addCoffeeShopTransitionContent(addCoffeeShopContent(polishJanitorCleanupContent(addJanitorCleanupContent(addSplashKidsContent(addGameplayContent(upgradeOldTown(migratePlazaLayout(validatePlazaLayout(JSON.parse(legacy))), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store), store) : cloneWorldLayout(CANONICAL_WORLD_LAYOUT);
  } catch (error) {
    console.warn("Ignoring invalid saved world layout", error);
    return cloneWorldLayout(CANONICAL_WORLD_LAYOUT);
  }
}
export function saveWorldLayout(layout: WorldLayout, store = storage()): boolean { try { if (!store) return false; store.setItem(WORLD_LAYOUT_STORAGE_KEY, serializeWorldLayout(layout)); return true; } catch (error) { console.warn("Could not save world layout", error); return false; } }
export function resetWorldLayout(store = storage()): WorldLayout { try { store?.removeItem(WORLD_LAYOUT_STORAGE_KEY); store?.removeItem(PLAZA_LAYOUT_STORAGE_KEY); } catch { /* storage is optional */ } return cloneWorldLayout(CANONICAL_WORLD_LAYOUT); }
export function getWorldArea(layout: WorldLayout, areaId = CENTRAL_PLAZA_AREA_ID): WorldArea { const area = layout.areas.find((item) => item.id === areaId); if (!area) throw new Error(`Missing world area: ${areaId}`); return area; }
export function resolveStartAreaId(layout: WorldLayout, devMode: boolean, requestedAreaId?: string | null): string {
  const fallback = layout.areas.some((area) => area.id === DEFAULT_START_AREA_ID) ? DEFAULT_START_AREA_ID : CENTRAL_PLAZA_AREA_ID;
  if (!devMode) return fallback;
  const normalizedAreaId = requestedAreaId === "coffee-shop"
    ? COFFEE_SHOP_AREA_ID
    : requestedAreaId === "trimble-gallery" || requestedAreaId === "gallery"
      ? TRIMBLE_GALLERY_AREA_ID
      : requestedAreaId;
  return normalizedAreaId && layout.areas.some((area) => area.id === normalizedAreaId) ? normalizedAreaId : fallback;
}
export function addWorldArea(layout: WorldLayout, id: string, label: string): WorldArea { validId(id, "area ID"); if (layout.areas.some((area) => area.id === id)) throw new Error(`Area already exists: ${id}`); const area: WorldArea = { id, label: cleanLabel(label, "area label"), chunks: [], instances: [], controlLinks: [] }; layout.areas.push(area); return area; }
export function deleteWorldArea(layout: WorldLayout, id: string): void { if (id === CENTRAL_PLAZA_AREA_ID) throw new Error("The central plaza cannot be deleted"); const index = layout.areas.findIndex((area) => area.id === id); if (index < 0) throw new Error(`Unknown area: ${id}`); layout.areas.splice(index, 1); }
export function getWorldChunk(area: WorldArea, x: number, z: number): WorldChunk | undefined { return area.chunks.find((chunk) => chunk.x === x && chunk.z === z); }
export function ensureWorldChunk(area: WorldArea, x: number, z: number, playable = false): WorldChunk { const existing = getWorldChunk(area, x, z); if (existing) return existing; const chunk = { x, z, playable }; area.chunks.push(chunk); return chunk; }
export function toggleWorldChunkPlayable(area: WorldArea, x: number, z: number): WorldChunk { const chunk = ensureWorldChunk(area, x, z); chunk.playable = !chunk.playable; return chunk; }
export function isWorldChunkPlayable(area: WorldArea, x: number, z: number): boolean { const coordinate = worldChunkCoordinates(x, z); return getWorldChunk(area, coordinate.x, coordinate.z)?.playable === true; }
export function createInstance(area: WorldArea, assetId: string, id: string, x: number, z: number): WorldInstance { const asset = getWorldAsset(assetId); if (!asset) throw new Error(`Unknown world asset: ${assetId}`); const item = instance(id, assetId, asset.label, x, z); area.instances.push(item); const chunk = worldChunkCoordinates(x, z); ensureWorldChunk(area, chunk.x, chunk.z); return item; }
/** Areas are unbounded while authoring; this only guards malformed vertical transforms. */
export function clampWorldInstance(instance: WorldInstance): void { if (!Number.isFinite(instance.transform.x) || !Number.isFinite(instance.transform.z)) throw new Error("Instance position must be finite"); instance.transform.y = Math.max(-1000, Math.min(1000, instance.transform.y)); }
