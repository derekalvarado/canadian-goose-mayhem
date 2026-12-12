import type { EntityCondition, EntityTag } from "./simulation/Simulation.ts";
import { MUSICIAN_GUITAR_LENGTH } from "./musicianTuning.ts";

/**
 * Source-owned catalog metadata. Layout files intentionally reference these
 * stable IDs rather than serialising meshes or material recipes.
 */
export type WorldAssetCategory = "ground" | "architecture" | "landmark" | "furniture" | "planting" | "lighting" | "character" | "prop" | "gameplay";

export interface WorldAssetCollider {
  readonly shape: "box" | "circle";
  readonly x: number;
  readonly z: number;
  readonly halfWidth?: number;
  readonly halfDepth?: number;
  readonly radius?: number;
}

export interface WorldAssetDefinition {
  readonly assetId: string;
  readonly label: string;
  readonly category: WorldAssetCategory;
  /** Axis-aligned local footprint used for placement bounds and overlap warnings. */
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly colliders: readonly WorldAssetCollider[];
  readonly occludesCamera?: boolean;
  /**
   * People cannot see through it (walls, buildings, the brewery tank). Sight is its
   * own property, separate from walking and camera fading: a low bench blocks the
   * goose but not anyone's view. Uses `sightBlockers` when given, else `colliders`.
   */
  readonly blocksSight?: boolean;
  readonly sightBlockers?: readonly WorldAssetCollider[];
  /** Local visual pivot offset used when an asset's authored transform is not its mesh center. */
  readonly pivotOffset?: Readonly<{ x: number; z: number }>;
  /** Local doorway trigger point attached directly to a building or storefront (invisible, moves and rotates with it). */
  readonly doorwayOffset?: Readonly<{ x: number; z: number }>;
  /** Large compositional layers should not create meaningless overlap warnings. */
  readonly warnForOverlap?: boolean;
  /** Hidden from the editor catalog; kept so older saved drafts still load safely. */
  readonly retired?: boolean;
  /** A walkable surface's top height relative to its instance transform. */
  readonly surfaceHeight?: number;
  /** Higher surfaces win when authored tiles overlap. */
  readonly surfacePriority?: number;
  /** A simulation-owned boolean state that authored controls may target. */
  readonly activeTarget?: Readonly<{ initialActive: boolean }>;
  /** Local handle point and reach used by the common interaction resolver. */
  readonly controller?: Readonly<{ interactionOffset: Readonly<{ x: number; y: number; z: number }>; range: number; momentary?: boolean; verb?: string }>;
  /** Common grab/drop capability; the renderer never decides ownership. */
  readonly carryable?: Readonly<{ interactionRange: number; carryHeight: number; carryDistance: number; stealableWhileHeld?: boolean; maxCarrySpeed?: number;
    drag?: Readonly<{ length: number; scrapeRadius: number }> }>;
  /** Capabilities tasks and people look for (a drink, a pastry, the tip jar…). */
  readonly tags?: readonly EntityTag[];
  /** Starting state for drinks: a customer's mug starts full, a barista's cup starts clean. */
  readonly initialCondition?: EntityCondition;
  /** The world cannot run without it; it returns home rather than stay stranded in another area. */
  readonly essential?: boolean;
  /** A flat top that dropped or placed items rest on, relative to the instance transform. */
  readonly placementSurface?: Readonly<{ kind: "table" | "counter" | "shelf"; height: number; halfWidth: number; halfDepth: number; x?: number; z?: number }>;
  /** Shared simulation affordance used to build deterministic janitor routes. */
  readonly cleanupRole?: "trash-can" | "litter" | "trash-bag" | "litter-picker";
  /** How close a worker gets before using this cleanup affordance. */
  readonly cleanupRange?: number;
  readonly gameplayRole?: "janitor" | "splash-kid" | "shop-entrance" | "goose-spawn" | "barista" | "cafe-customer" | "cafe-worker"
    | "town-parent" | "town-walker" | "town-dog" | "cafe-patron" | "musician" | "gallery-shopkeeper" | "gallery-browser";
}

/** Evenly spaced circle colliders tracing a diagonal wall or fence, ends included. */
function circlesAlong(x0: number, z0: number, x1: number, z1: number, count: number, radius: number): WorldAssetCollider[] {
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return { shape: "circle", x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, radius };
  });
}

export const WORLD_ASSETS: readonly WorldAssetDefinition[] = [
  { assetId: "plaza.paving-patch", label: "Paving patch", category: "ground", halfWidth: 4, halfDepth: 4, colliders: [], surfaceHeight: 0, surfacePriority: 1 },
  { assetId: "plaza.paving-patch-large", label: "Large paving patch", category: "ground", halfWidth: 8, halfDepth: 8, colliders: [], surfaceHeight: 0, surfacePriority: 1 },
  { assetId: "plaza.paving-base", label: "Plaza paving base", category: "ground", halfWidth: 22, halfDepth: 18, colliders: [], warnForOverlap: false, surfaceHeight: 0, surfacePriority: 1 },
  { assetId: "coffee.shop-floor", label: "Coffee shop floor", category: "ground", halfWidth: 9, halfDepth: 7, colliders: [], warnForOverlap: false, surfaceHeight: 0, surfacePriority: 10 },
  { assetId: "coffee.wall-long", label: "Coffee shop long wall", category: "architecture", halfWidth: 8.8, halfDepth: 0.18, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 8.8, halfDepth: 0.18 }], occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "coffee.wall-side", label: "Coffee shop side wall", category: "architecture", halfWidth: 0.18, halfDepth: 6.8, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.18, halfDepth: 6.8 }], occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "coffee.wall-door-wing", label: "Coffee shop front wall", category: "architecture", halfWidth: 3.5, halfDepth: 0.18, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.5, halfDepth: 0.18 }], occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "coffee.wall-side-cutaway", label: "Coffee shop cutaway side wall", category: "architecture", halfWidth: 0.18, halfDepth: 6.8, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.18, halfDepth: 6.8 }], occludesCamera: false, warnForOverlap: false },
  { assetId: "coffee.wall-storefront-cutaway", label: "Coffee shop cutaway storefront wall", category: "architecture", halfWidth: 3.5, halfDepth: 0.18, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.5, halfDepth: 0.18 }], occludesCamera: false, warnForOverlap: false },
  { assetId: "coffee.kitchen-wall-short-cutaway", label: "Kitchen cutaway short wall", category: "architecture", halfWidth: 3.68, halfDepth: 0.18, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.68, halfDepth: 0.18 }], occludesCamera: false, warnForOverlap: false },
  { assetId: "coffee.front-door", label: "Coffee shop front door", category: "architecture", halfWidth: 2.1, halfDepth: 0.18, colliders: [], warnForOverlap: false },
  { assetId: "coffee.wall-board", label: "Coffee shop menu board", category: "furniture", halfWidth: 1.7, halfDepth: 0.08, colliders: [], occludesCamera: true, warnForOverlap: false },
  { assetId: "coffee.counter", label: "Coffee shop counter", category: "furniture", halfWidth: 3.1, halfDepth: 0.7, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.1, halfDepth: 0.68 }], occludesCamera: true,
    placementSurface: { kind: "counter", height: 1.23, halfWidth: 3.1, halfDepth: 0.72 } },
  { assetId: "coffee.back-bar", label: "Espresso back bar", category: "furniture", halfWidth: 3.1, halfDepth: 0.3, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.1, halfDepth: 0.3 }], occludesCamera: true, warnForOverlap: false,
    placementSurface: { kind: "shelf", height: 1.23, halfWidth: 3.1, halfDepth: 0.32 } },
  { assetId: "coffee.table", label: "Coffee shop table", category: "furniture", halfWidth: 0.6, halfDepth: 0.6, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.58, halfDepth: 0.58 }],
    placementSurface: { kind: "table", height: 0.95, halfWidth: 0.6, halfDepth: 0.6 } },
  { assetId: "coffee.chair", label: "Coffee shop chair", category: "furniture", halfWidth: 0.4, halfDepth: 0.4, colliders: [{ shape: "circle", x: 0, z: 0, radius: 0.34 }] },
  { assetId: "coffee.pastry-case", label: "Bakery pastry case", category: "furniture", halfWidth: 0.8, halfDepth: 0.56, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.78, halfDepth: 0.54 }], occludesCamera: true },
  { assetId: "coffee.market-shelf", label: "Explorado market shelf", category: "furniture", halfWidth: 0.96, halfDepth: 0.28, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.95, halfDepth: 0.26 }], occludesCamera: true, warnForOverlap: false },
  { assetId: "coffee.condiment-bar", label: "Condiment and water station", category: "furniture", halfWidth: 0.8, halfDepth: 0.34, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.78, halfDepth: 0.32 }], occludesCamera: false, warnForOverlap: false },
  { assetId: "coffee.banquette", label: "Café banquette bench", category: "furniture", halfWidth: 1.72, halfDepth: 0.36, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 1.7, halfDepth: 0.34 }], occludesCamera: false, warnForOverlap: false },
  { assetId: "coffee.potted-plant", label: "Café potted plant", category: "planting", halfWidth: 0.4, halfDepth: 0.4, colliders: [{ shape: "circle", x: 0, z: 0, radius: 0.3 }], occludesCamera: false, warnForOverlap: false },
  { assetId: "coffee.radio", label: "Café radio", category: "prop", halfWidth: 0.45, halfDepth: 0.3, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.42, halfDepth: 0.26 }], warnForOverlap: false,
    controller: { interactionOffset: { x: 0, y: 0, z: 0.75 }, range: 0.85 }, activeTarget: { initialActive: true }, tags: ["music"] },
  { assetId: "coffee.service-bell", label: "Service bell", category: "prop", halfWidth: 0.1, halfDepth: 0.1, colliders: [], warnForOverlap: false,
    controller: { interactionOffset: { x: 0, y: 0, z: 0.8 }, range: 0.75, momentary: true, verb: "Ring" }, activeTarget: { initialActive: false }, tags: ["bell"] },
  { assetId: "coffee.tip-jar", label: "Tip jar", category: "prop", halfWidth: 0.12, halfDepth: 0.12, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1, carryHeight: 0.6, carryDistance: 0.48, maxCarrySpeed: 3.1 }, tags: ["tip-jar", "house"] },
  { assetId: "coffee.croissant", label: "Croissant", category: "prop", halfWidth: 0.14, halfDepth: 0.1, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1, carryHeight: 0.66, carryDistance: 0.46 }, tags: ["pastry"] },
  { assetId: "coffee.counter-croissant", label: "Croissant", category: "prop", halfWidth: 0.14, halfDepth: 0.1, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1, carryHeight: 0.66, carryDistance: 0.46 }, tags: ["pastry", "house"] },
  { assetId: "coffee.mug", label: "Coffee mug", category: "prop", halfWidth: 0.08, halfDepth: 0.08, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1, carryHeight: 0.62, carryDistance: 0.44 }, tags: ["drink"], initialCondition: "full" },
  { assetId: "coffee.order-cup", label: "Coffee order", category: "prop", halfWidth: 0.07, halfDepth: 0.07, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1, carryHeight: 0.62, carryDistance: 0.44, stealableWhileHeld: true }, tags: ["drink", "order-cup"], initialCondition: "clean" },
  { assetId: "coffee.plate", label: "Plate", category: "prop", halfWidth: 0.16, halfDepth: 0.16, colliders: [], warnForOverlap: false },
  { assetId: "coffee.laptop", label: "Laptop", category: "prop", halfWidth: 0.24, halfDepth: 0.18, colliders: [], warnForOverlap: false },
  /** Legacy graybox person kept so older browser drafts still load before their coffee shop is upgraded. */
  { assetId: "coffee.placeholder-person", label: "Retired graybox café person", category: "character", halfWidth: 0.32, halfDepth: 0.32, colliders: [], warnForOverlap: false },
  { assetId: "coffee.person-barista", label: "Barista", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "barista" },
  { assetId: "coffee.person-laptop", label: "Café customer — laptop worker", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "cafe-customer" },
  { assetId: "coffee.person-reader", label: "Café customer — newspaper reader", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "cafe-customer" },
  { assetId: "coffee.wall-long-doorway", label: "Coffee shop back wall with kitchen doorway", category: "architecture", halfWidth: 8.8, halfDepth: 0.18, colliders: [
    { shape: "box", x: -8.2, z: 0, halfWidth: 0.6, halfDepth: 0.18 },
    { shape: "box", x: 1.7, z: 0, halfWidth: 7.1, halfDepth: 0.18 },
  ], occludesCamera: true, warnForOverlap: false },
  /** Retired side-wall doorway; kept so drafts saved with it still load before their coffee shop is upgraded. */
  { assetId: "coffee.wall-side-doorway", label: "Retired side wall with doorway", category: "architecture", halfWidth: 0.18, halfDepth: 6.8,
    colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.18, halfDepth: 6.8 }], occludesCamera: true, warnForOverlap: false },
  { assetId: "coffee.kitchen-floor", label: "Kitchen tile floor", category: "ground", halfWidth: 4.2, halfDepth: 3.5, colliders: [], warnForOverlap: false, surfaceHeight: 0, surfacePriority: 10 },
  { assetId: "coffee.kitchen-wall", label: "Kitchen long wall", category: "architecture", halfWidth: 4.2, halfDepth: 0.18, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 4.2, halfDepth: 0.18 }], occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "coffee.kitchen-wall-short", label: "Kitchen short wall", category: "architecture", halfWidth: 3.68, halfDepth: 0.18, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.68, halfDepth: 0.18 }], occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "coffee.kitchen-oven", label: "Deck oven", category: "furniture", halfWidth: 0.95, halfDepth: 0.65, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.95, halfDepth: 0.62 }], occludesCamera: true },
  { assetId: "coffee.pastry-rack", label: "Pastry rack", category: "furniture", halfWidth: 0.42, halfDepth: 0.34, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.42, halfDepth: 0.34 }], occludesCamera: true },
  { assetId: "coffee.kitchen-sink", label: "Industrial sink", category: "furniture", halfWidth: 1.2, halfDepth: 0.42, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 1.2, halfDepth: 0.4 }], occludesCamera: true },
  { assetId: "coffee.prep-table", label: "Bakery prep table", category: "furniture", halfWidth: 1.3, halfDepth: 0.55, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 1.3, halfDepth: 0.55 }], occludesCamera: true,
    placementSurface: { kind: "counter", height: 1.15, halfWidth: 1.3, halfDepth: 0.55 } },
  { assetId: "coffee.kitchen-shelf", label: "Dry goods shelf", category: "furniture", halfWidth: 1.0, halfDepth: 0.26, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 1.0, halfDepth: 0.26 }], occludesCamera: true },
  { assetId: "coffee.person-baker", label: "Baker", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "cafe-worker" },
  { assetId: "coffee.patron-red-coat", label: "Café regular — red coat (comes and goes)", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "cafe-patron" },
  { assetId: "coffee.patron-bucket-hat", label: "Café regular — bucket hat (comes and goes)", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "cafe-patron" },
  { assetId: "coffee.patron-raincoat", label: "Café regular — yellow raincoat (comes and goes)", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "cafe-patron" },
  { assetId: "coffee.patron-bow-tie", label: "Café regular — bow tie (comes and goes)", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "cafe-patron" },
  { assetId: "coffee.person-student", label: "Café customer — student", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "cafe-customer" },
  { assetId: "gallery.floor", label: "Gallery plank floor", category: "ground", halfWidth: 8, halfDepth: 6, colliders: [], warnForOverlap: false, surfaceHeight: 0, surfacePriority: 10 },
  { assetId: "gallery.wall-north", label: "Gallery back wall (cream)", category: "architecture", halfWidth: 8, halfDepth: 0.18, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 8, halfDepth: 0.18 }], occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "gallery.wall-west", label: "Gallery side wall (slate blue)", category: "architecture", halfWidth: 0.18, halfDepth: 6, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.18, halfDepth: 6 }], occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "gallery.wall-east-cutaway", label: "Gallery cutaway side wall", category: "architecture", halfWidth: 0.18, halfDepth: 6, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.18, halfDepth: 6 }], occludesCamera: false, warnForOverlap: false },
  { assetId: "gallery.wall-south-cutaway", label: "Gallery cutaway storefront wall", category: "architecture", halfWidth: 3.3, halfDepth: 0.18, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.3, halfDepth: 0.18 }], occludesCamera: false, warnForOverlap: false },
  { assetId: "gallery.front-door", label: "Gallery front door", category: "architecture", halfWidth: 1.4, halfDepth: 0.22, colliders: [], warnForOverlap: false },
  { assetId: "gallery.pedestal", label: "Gallery display pedestal", category: "furniture", halfWidth: 0.4, halfDepth: 0.4, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.39, halfDepth: 0.39 }],
    placementSurface: { kind: "table", height: 0.92, halfWidth: 0.4, halfDepth: 0.4 } },
  { assetId: "gallery.jewelry-case", label: "Gallery glass jewelry tower", category: "furniture", halfWidth: 0.39, halfDepth: 0.39, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.38, halfDepth: 0.38 }], occludesCamera: true },
  { assetId: "gallery.low-jewelry-case", label: "Gallery oak jewelry case", category: "furniture", halfWidth: 0.78, halfDepth: 0.36, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.77, halfDepth: 0.35 }],
    placementSurface: { kind: "counter", height: 0.96, halfWidth: 0.76, halfDepth: 0.35 } },
  { assetId: "gallery.art-shelf", label: "Gallery white mug bookcase", category: "furniture", halfWidth: 0.92, halfDepth: 0.25, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.91, halfDepth: 0.24 }], occludesCamera: true, warnForOverlap: false },
  { assetId: "gallery.black-grid-shelf", label: "Gallery black metal grid shelf", category: "furniture", halfWidth: 0.76, halfDepth: 0.24, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.75, halfDepth: 0.23 }], occludesCamera: true, warnForOverlap: false },
  { assetId: "gallery.card-bin", label: "Gallery greeting card bin", category: "furniture", halfWidth: 0.7, halfDepth: 0.28, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.69, halfDepth: 0.27 }], warnForOverlap: false },
  { assetId: "gallery.scarf-rack", label: "Gallery wrought-iron scarf rack", category: "furniture", halfWidth: 0.4, halfDepth: 0.34, colliders: [{ shape: "circle", x: 0, z: 0, radius: 0.34 }] },
  { assetId: "gallery.column", label: "Gallery structural column", category: "architecture", halfWidth: 0.28, halfDepth: 0.28, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.26, halfDepth: 0.26 }], occludesCamera: true, blocksSight: true },
  { assetId: "gallery.wall-taupe-divider", label: "Gallery taupe bay divider", category: "architecture", halfWidth: 0.22, halfDepth: 1.3, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.2, halfDepth: 1.3 }], occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "gallery.checkout-counter", label: "Gallery checkout counter", category: "furniture", halfWidth: 1.42, halfDepth: 0.47, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 1.41, halfDepth: 0.46 }], occludesCamera: true,
    placementSurface: { kind: "counter", height: 0.96, halfWidth: 1.4, halfDepth: 0.46 } },
  { assetId: "gallery.wall-painting-landscape", label: "Framed Colorado foothills painting", category: "furniture", halfWidth: 0.95, halfDepth: 0.08, colliders: [], occludesCamera: true, warnForOverlap: false },
  { assetId: "gallery.wall-painting-abstract", label: "Framed geometric painting", category: "furniture", halfWidth: 0.72, halfDepth: 0.08, colliders: [], occludesCamera: true, warnForOverlap: false },
  { assetId: "gallery.salon-wall-cluster", label: "Salon gallery art & plate wall", category: "furniture", halfWidth: 1.45, halfDepth: 0.08, colliders: [], occludesCamera: true, warnForOverlap: false },
  { assetId: "gallery.wall-mural-panel", label: "Trimble Court blue geometric mural", category: "landmark", halfWidth: 1.7, halfDepth: 0.08, colliders: [], occludesCamera: true, warnForOverlap: false },
  { assetId: "gallery.hanging-quilt", label: "Woven fiber-art tapestry", category: "furniture", halfWidth: 0.78, halfDepth: 0.08, colliders: [], occludesCamera: true, warnForOverlap: false },
  { assetId: "gallery.ceramic-vase", label: "Turquoise ceramic vase", category: "prop", halfWidth: 0.14, halfDepth: 0.14, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1.05, carryHeight: 0.62, carryDistance: 0.48 }, tags: ["art", "pottery"] },
  { assetId: "gallery.terracotta-pot", label: "Painted terracotta pot", category: "prop", halfWidth: 0.15, halfDepth: 0.15, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1.05, carryHeight: 0.62, carryDistance: 0.48 }, tags: ["art", "pottery"] },
  { assetId: "gallery.blown-glass", label: "Blown-glass sculpture", category: "prop", halfWidth: 0.14, halfDepth: 0.14, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1.05, carryHeight: 0.62, carryDistance: 0.48 }, tags: ["art", "glass"] },
  { assetId: "gallery.wood-bowl", label: "Turned aspen wood bowl", category: "prop", halfWidth: 0.19, halfDepth: 0.19, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1.05, carryHeight: 0.62, carryDistance: 0.48 }, tags: ["art", "wood"] },
  { assetId: "gallery.goose-sculpture", label: "Folk-art goose figurine", category: "prop", halfWidth: 0.13, halfDepth: 0.13, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1.05, carryHeight: 0.62, carryDistance: 0.48 }, tags: ["art", "sculpture"] },
  { assetId: "gallery.do-not-touch-sign", label: "Do Not Touch sign", category: "prop", halfWidth: 0.26, halfDepth: 0.14, colliders: [], warnForOverlap: false,
    carryable: { interactionRange: 1.05, carryHeight: 0.62, carryDistance: 0.46 }, tags: ["sign"] },
  { assetId: "gallery.masterpiece", label: "Gallery masterpiece shrine (candle shelf & hanging wire)", category: "landmark", halfWidth: 1.18, halfDepth: 0.56,
    colliders: [{ shape: "box", x: 0, z: 0.26, halfWidth: 0.96, halfDepth: 0.27 }],
    placementSurface: { kind: "counter", height: 0.79, halfWidth: 0.9, halfDepth: 0.24, x: 0, z: 0.26 },
    activeTarget: { initialActive: false },
    controller: { interactionOffset: { x: 1.04, y: 0.34, z: 0.42 }, range: 0.95, momentary: true, verb: "Pull wire" },
    tags: ["art", "masterpiece"] },
  { assetId: "oldtown.street-piano", label: "Pianos About Town painted piano", category: "prop", halfWidth: 0.75, halfDepth: 0.36, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.74, halfDepth: 0.34 }], warnForOverlap: false,
    controller: { interactionOffset: { x: 0, y: 0, z: 0.68 }, range: 0.95, momentary: true, verb: "Play" }, activeTarget: { initialActive: false }, tags: ["piano"] },
  { assetId: "oldtown.piano-bench", label: "Painted piano bench", category: "furniture", halfWidth: 0.44, halfDepth: 0.19, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.43, halfDepth: 0.18 }], warnForOverlap: false },
  { assetId: "oldtown.trimble-brick-path", label: "Trimble Court brick paver path", category: "ground", halfWidth: 3.2, halfDepth: 4, colliders: [], warnForOverlap: false, surfaceHeight: 0, surfacePriority: 6 },
  { assetId: "oldtown.trimble-skybridge", label: "Trimble Court curved glass skybridge", category: "landmark", halfWidth: 4.8, halfDepth: 1.25, colliders: [
    { shape: "box", x: -3.7, z: 0, halfWidth: 1.1, halfDepth: 1.2 },
    { shape: "box", x: 3.7, z: 0, halfWidth: 1.1, halfDepth: 1.2 },
  ], occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "oldtown.trimble-archway", label: "Trimble Court dragonfly archway", category: "landmark", halfWidth: 3.55, halfDepth: 0.45, retired: true, colliders: [
    { shape: "box", x: -3.1, z: 0, halfWidth: 0.4, halfDepth: 0.4 },
    { shape: "box", x: 3.1, z: 0, halfWidth: 0.4, halfDepth: 0.4 },
  ], occludesCamera: true, warnForOverlap: false },
  { assetId: "oldtown.trimble-artisans-facade", label: "Trimble Court Artisans storefront", category: "architecture", halfWidth: 4.6, halfDepth: 3.2, colliders: [{ shape: "box", x: 0, z: -0.4, halfWidth: 4.5, halfDepth: 2.4 }], doorwayOffset: { x: 0, z: 2.75 }, occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "oldtown.clothing-store", label: "Old Town Threads — clothing boutique", category: "architecture", halfWidth: 4.15, halfDepth: 3.05, colliders: [
    { shape: "box", x: 0, z: -0.4, halfWidth: 4.0, halfDepth: 2.3 },
    { shape: "box", x: -2.4, z: 2.68, halfWidth: 0.95, halfDepth: 0.3 },
    { shape: "box", x: 2.55, z: 2.66, halfWidth: 0.34, halfDepth: 0.25 },
    { shape: "circle", x: -1.18, z: 2.32, radius: 0.28 },
    { shape: "circle", x: 1.18, z: 2.32, radius: 0.28 },
  ], sightBlockers: [{ shape: "box", x: 0, z: -0.4, halfWidth: 4.0, halfDepth: 2.3 }], occludesCamera: true, blocksSight: true },
  { assetId: "oldtown.sears-ice-cream", label: "Sears & Jack & Jill’s Ice Cream — connected block", category: "architecture", halfWidth: 6.6, halfDepth: 3.45, colliders: [
    { shape: "box", x: 0, z: -0.4, halfWidth: 6.5, halfDepth: 2.3 },
    { shape: "circle", x: 1.22, z: 2.62, radius: 0.38 },
    { shape: "box", x: 4.15, z: 2.95, halfWidth: 0.85, halfDepth: 0.45 },
    { shape: "box", x: 5.95, z: 2.66, halfWidth: 0.32, halfDepth: 0.25 },
  ], sightBlockers: [{ shape: "box", x: 0, z: -0.4, halfWidth: 6.5, halfDepth: 2.3 }], occludesCamera: true, blocksSight: true },
  { assetId: "oldtown.trimble-mural-wall", label: "Old Town alley mural wall", category: "landmark", halfWidth: 3.75, halfDepth: 0.28, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.7, halfDepth: 0.25 }], occludesCamera: true, blocksSight: true, warnForOverlap: false },
  { assetId: "oldtown.acorn-lamp", label: "Trimble acorn lamp with flower basket", category: "lighting", halfWidth: 0.26, halfDepth: 0.55, colliders: [{ shape: "circle", x: 0, z: 0, radius: 0.22 }], warnForOverlap: false },
  { assetId: "street.sidewalk-tile", label: "Sidewalk tile", category: "ground", halfWidth: 4, halfDepth: 4, colliders: [], surfaceHeight: 0, surfacePriority: 3 },
  { assetId: "street.road-tile", label: "Lowered road tile", category: "ground", halfWidth: 4, halfDepth: 4, colliders: [], surfaceHeight: -0.15, surfacePriority: 2 },
  { assetId: "street.curb-straight", label: "Straight curb", category: "ground", halfWidth: 4, halfDepth: 0.2, colliders: [] },
  { assetId: "plaza.building-frontage", label: "Building frontage", category: "architecture", halfWidth: 22, halfDepth: 22, colliders: [], occludesCamera: true, pivotOffset: { x: 0, z: -20 }, warnForOverlap: false },
  { assetId: "street.building1", label: "Building 1 — arched brick storefront", category: "architecture", halfWidth: 3.45, halfDepth: 3.45, colliders: [{ shape: "box", x: 0, z: -0.184, halfWidth: 3.289, halfDepth: 3.197 }], occludesCamera: true, blocksSight: true },
  { assetId: "street.building2", label: "Café with striped awning", category: "architecture", halfWidth: 3.45, halfDepth: 3.72, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.35, halfDepth: 3.16 }], occludesCamera: true, blocksSight: true },
  { assetId: "street.building3", label: "Paired-window shop", category: "architecture", halfWidth: 3.45, halfDepth: 3.42, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.35, halfDepth: 3.16 }], occludesCamera: true, blocksSight: true },
  { assetId: "street.building4", label: "Brick arcade", category: "architecture", halfWidth: 3.85, halfDepth: 3.72, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.75, halfDepth: 3.16 }], occludesCamera: true, blocksSight: true },
  { assetId: "street.building5", label: "Sage townhouse", category: "architecture", halfWidth: 3.15, halfDepth: 3.7, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.05, halfDepth: 3.16 }], occludesCamera: true, blocksSight: true },
  { assetId: "oldtown.miller-block", label: "Miller Block — historic brick corner", category: "architecture", halfWidth: 8.2, halfDepth: 5.1, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 7.99, halfDepth: 4.07 }], occludesCamera: true, blocksSight: true },
  { assetId: "oldtown.miller-block-row", label: "Miller Block — five-shop row", category: "architecture", halfWidth: 17.9, halfDepth: 4.3, colliders: [{ shape: "box", x: 0, z: -0.2, halfWidth: 17.55, halfDepth: 3.2 }], occludesCamera: true, blocksSight: true },
  { assetId: "oldtown.coopersmith-block", label: "CooperSmith’s — glazed canopy block", category: "architecture", halfWidth: 8.9, halfDepth: 5.8, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 8.69, halfDepth: 4.07 }], occludesCamera: true, blocksSight: true },
  { assetId: "oldtown.coopersmith-pub", label: "CooperSmith’s — tapered pub & umbrella patio", category: "architecture", halfWidth: 8.6, halfDepth: 10.8, colliders: [
    // Brick block: the full-width rear, then boxes stepping in under the
    // diagonal facade, with small circles sealing the sawtooth along it.
    { shape: "box", x: 0.5, z: -5, halfWidth: 5.5, halfDepth: 5.6 },
    { shape: "box", x: -0.4125, z: 1.45, halfWidth: 4.5875, halfDepth: 0.85 },
    { shape: "box", x: -1.325, z: 3.15, halfWidth: 3.675, halfDepth: 0.85 },
    { shape: "box", x: -2.2375, z: 4.85, halfWidth: 2.7625, halfDepth: 0.85 },
    { shape: "box", x: -3.15, z: 6.55, halfWidth: 1.85, halfDepth: 0.85 },
    ...circlesAlong(-1.3, 7.4, 5.8, 0.786, 17, 0.25),
    // Black glass room and the raised planter along the long side wall.
    { shape: "box", x: -6.75, z: -7.45, halfWidth: 1.75, halfDepth: 3 },
    { shape: "box", x: -5.88, z: 0.775, halfWidth: 0.88, halfDepth: 5.075 },
    // Patio fence; the gap in the left run (z 7.6–8.7) is the gate.
    { shape: "box", x: -5.45, z: 6.2, halfWidth: 0.45, halfDepth: 0.05 },
    { shape: "box", x: -5.9, z: 6.9, halfWidth: 0.05, halfDepth: 0.7 },
    { shape: "box", x: -5.9, z: 8.95, halfWidth: 0.05, halfDepth: 0.25 },
    ...circlesAlong(-5.9, 9.2, -4.6, 10.6, 7, 0.1),
    { shape: "box", x: 0.6, z: 10.6, halfWidth: 5.2, halfDepth: 0.05 },
    { shape: "box", x: 5.8, z: 5.693, halfWidth: 0.05, halfDepth: 4.907 },
    // Pergola posts and the umbrella tables (poles stand in the tables).
    { shape: "circle", x: 0.4836, z: 8.7451, radius: 0.08 },
    { shape: "circle", x: 2.9715, z: 6.4277, radius: 0.08 },
    { shape: "circle", x: 5.4593, z: 4.1103, radius: 0.08 },
    ...[[-4.1, 9.6], [-1.7, 9.6], [0.7, 9.6], [3.1, 9.6], [1, 7.1], [3.4, 7.1], [4, 4.8]].map(([x, z]) => ({ shape: "circle" as const, x, z, radius: 0.4 })),
  ], occludesCamera: true, blocksSight: true, sightBlockers: [
    // The brick block and the black glass room hide what is behind them; the
    // planter, patio fence and umbrellas do not.
    { shape: "box", x: 0.5, z: -5, halfWidth: 5.5, halfDepth: 5.6 },
    { shape: "box", x: -0.4125, z: 1.45, halfWidth: 4.5875, halfDepth: 0.85 },
    { shape: "box", x: -1.325, z: 3.15, halfWidth: 3.675, halfDepth: 0.85 },
    { shape: "box", x: -2.2375, z: 4.85, halfWidth: 2.7625, halfDepth: 0.85 },
    { shape: "box", x: -3.15, z: 6.55, halfWidth: 1.85, halfDepth: 0.85 },
    ...circlesAlong(-1.3, 7.4, 5.8, 0.786, 17, 0.25),
    { shape: "box", x: -6.75, z: -7.45, halfWidth: 1.75, halfDepth: 3 },
  ] },
  { assetId: "oldtown.stage", label: "Old Town performance stage", category: "landmark", halfWidth: 7, halfDepth: 3.65, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 6.3, halfDepth: 2.7 }], occludesCamera: true },
  { assetId: "oldtown.brewery-tank", label: "Brewery fermentation tank", category: "landmark", halfWidth: 3.2, halfDepth: 3.2, colliders: [
    // Tank base and legs inside the safety fence.
    { shape: "circle", x: 0, z: 0, radius: 1.42 },
    // 31 of 32 perimeter fence balusters around r = 3.10 m, leaving the north gap (-Z) open for the loose bar.
    ...Array.from({ length: 32 }, (_, index) => index).filter((index) => index !== 8).map((index) => {
      const angle = (Math.PI * 2 * index) / 32;
      return { shape: "circle" as const, x: Math.cos(angle) * 3.1, z: -Math.sin(angle) * 3.1, radius: 0.12 };
    }),
  ], occludesCamera: true, blocksSight: true, sightBlockers: [{ shape: "circle", x: 0, z: 0, radius: 1.85 }] },
  { assetId: "oldtown.tank-fence-bar", label: "Loose fence bar", category: "prop", halfWidth: 0.16, halfDepth: 0.72, colliders: [], occludesCamera: false, warnForOverlap: false, carryable: { interactionRange: 1.15, carryHeight: 0.62, carryDistance: 0.56 } },
  { assetId: "oldtown.bench", label: "Old Town bench", category: "furniture", halfWidth: 1.125, halfDepth: 0.35, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 1.125, halfDepth: 0.35 }], occludesCamera: false },
  { assetId: "oldtown.flower-bed", label: "Stone-edged flower bed", category: "planting", halfWidth: 2.375, halfDepth: 0.925, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 2.375, halfDepth: 0.925 }], occludesCamera: false },
  { assetId: "oldtown.pointed-planter", label: "Pointed plaza planter", category: "planting", halfWidth: 4.66, halfDepth: 1.58, colliders: [
    { shape: "box", x: 0, z: 0, halfWidth: 2.95, halfDepth: 1.56 },
    { shape: "box", x: -3.5, z: 0, halfWidth: 0.58, halfDepth: 0.86 },
    { shape: "box", x: 3.5, z: 0, halfWidth: 0.58, halfDepth: 0.86 },
    ...circlesAlong(2.95, 1.38, 4.46, 0, 5, 0.22),
    ...circlesAlong(2.95, -1.38, 4.46, 0, 5, 0.22),
    ...circlesAlong(-2.95, 1.38, -4.46, 0, 5, 0.22),
    ...circlesAlong(-2.95, -1.38, -4.46, 0, 5, 0.22),
  ], occludesCamera: false },
  { assetId: "oldtown.lamp", label: "Old Town banner lamp", category: "lighting", halfWidth: 1, halfDepth: 0.24, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.17, halfDepth: 0.17 }], occludesCamera: false },
  { assetId: "oldtown.fireplace", label: "Communal fireplace", category: "furniture", halfWidth: 1.4, halfDepth: 0.7, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 1.4, halfDepth: 0.7 }], occludesCamera: false },
  { assetId: "oldtown.gas-meter-bank", label: "Wall-mounted gas meter bank", category: "prop", halfWidth: 2.2, halfDepth: 0.6, colliders: [
    { shape: "box", x: -1.45, z: -0.38, halfWidth: 0.75, halfDepth: 0.22 },
    { shape: "box", x: 0.72, z: -0.07, halfWidth: 1.45, halfDepth: 0.53 },
  ], occludesCamera: false },
  { assetId: "oldtown.bike-rack", label: "Wire bike rack", category: "furniture", halfWidth: 1.22, halfDepth: 0.36, colliders: [{ shape: "box", x: 0, z: -0.02, halfWidth: 1.2, halfDepth: 0.32 }], occludesCamera: false },
  { assetId: "oldtown.shade-tree", label: "Old Town shade tree", category: "planting", halfWidth: 3.6, halfDepth: 2.736, colliders: [{ shape: "circle", x: 0, z: 0, radius: 0.4824 }], occludesCamera: true },
  { assetId: "oldtown.oval-inlay", label: "Oval plaza paving inlay", category: "ground", halfWidth: 13.76, halfDepth: 8, colliders: [], warnForOverlap: false },
  { assetId: "oldtown.light-span", label: "Old Town festoon span", category: "lighting", halfWidth: 0.1, halfDepth: 8.1, colliders: [], warnForOverlap: false },
  { assetId: "plaza.corner-market-building", label: "Corner market building", category: "architecture", halfWidth: 7.8, halfDepth: 6.8, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 7.25, halfDepth: 6.1 }], occludesCamera: true, blocksSight: true },
  { assetId: "plaza.goose-fountain", label: "Goose fountain", category: "landmark", halfWidth: 3.1, halfDepth: 3.55, colliders: [
    { shape: "circle", x: 0, z: 0, radius: 3.0 },
    { shape: "circle", x: 0, z: 0.72, radius: 2.75 },
    { shape: "circle", x: 0, z: -0.72, radius: 2.75 },
  ] },
  { assetId: "plaza.splash-pad", label: "Splash pad", category: "landmark", halfWidth: 4.9, halfDepth: 4.9, colliders: [], activeTarget: { initialActive: true } },
  { assetId: "plaza.play-area", label: "Play area", category: "landmark", halfWidth: 6.75, halfDepth: 3.25, colliders: [
    { shape: "box", x: 0, z: -3, halfWidth: 6.5, halfDepth: 0.25 },
    { shape: "box", x: 0, z: 3, halfWidth: 6.5, halfDepth: 0.25 },
    { shape: "box", x: -6.5, z: 0, halfWidth: 0.25, halfDepth: 3 },
    { shape: "box", x: 6.5, z: -1.35, halfWidth: 0.25, halfDepth: 1.65 },
    { shape: "circle", x: -3.1, z: -0.1, radius: 0.72 },
    { shape: "circle", x: 1.3, z: 0, radius: 0.92 },
  ] },
  { assetId: "plaza.pavilion-stage", label: "Stage and pavilion", category: "landmark", halfWidth: 7.4, halfDepth: 2.75, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 6.8, halfDepth: 2.25 }], occludesCamera: true },
  { assetId: "plaza.cafe-table-set", label: "Café table set", category: "furniture", halfWidth: 1.0, halfDepth: 0.44, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 0.96, halfDepth: 0.4 }] },
  { assetId: "street.trash-can", label: "Trash can", category: "furniture", halfWidth: 0.46, halfDepth: 0.46, colliders: [{ shape: "circle", x: 0, z: 0, radius: 0.46 }], cleanupRole: "trash-can", cleanupRange: 1.2 },
  { assetId: "plaza.street-janitor", label: "Street janitor", category: "character", halfWidth: 0.72, halfDepth: 0.72, colliders: [], warnForOverlap: false, gameplayRole: "janitor" },
  { assetId: "plaza.splash-kid-runner", label: "Splash-pad kid — runner", category: "character", halfWidth: 0.38, halfDepth: 0.38, colliders: [], warnForOverlap: false, gameplayRole: "splash-kid" },
  { assetId: "plaza.splash-kid-boots", label: "Splash-pad kid — yellow boots", category: "character", halfWidth: 0.38, halfDepth: 0.38, colliders: [], warnForOverlap: false, gameplayRole: "splash-kid" },
  { assetId: "plaza.splash-kid-floaties", label: "Splash-pad kid — water wings", category: "character", halfWidth: 0.38, halfDepth: 0.38, colliders: [], warnForOverlap: false, gameplayRole: "splash-kid" },
  { assetId: "plaza.parent-sunhat-mom", label: "Splash-pad parent — mom in a sun hat", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "town-parent" },
  { assetId: "plaza.parent-cap-dad", label: "Splash-pad parent — dad in a red cap", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "town-parent" },
  { assetId: "plaza.parent-phone-mom", label: "Splash-pad parent — mom filming on her phone", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "town-parent" },
  { assetId: "plaza.parent-beard-dad", label: "Splash-pad parent — bearded dad with a coffee", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "town-parent" },
  { assetId: "plaza.walker-jogger", label: "Passer-by — jogger", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "town-walker" },
  { assetId: "plaza.walker-grandpa", label: "Passer-by — grandpa in a flat cap", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "town-walker" },
  { assetId: "plaza.walker-teen", label: "Passer-by — teen with headphones", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "town-walker" },
  { assetId: "plaza.walker-commuter", label: "Passer-by — commuter in a blazer", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "town-walker" },
  { assetId: "plaza.walker-artist", label: "Passer-by — sketcher in a long coat", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "town-walker" },
  { assetId: "plaza.street-musician", label: "Street musician (plays the stage, takes guitar breaks)", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "musician" },
  { assetId: "gallery.shopkeeper", label: "Gallery shopkeeper (minds the counter, answers the bell)", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "gallery-shopkeeper" },
  { assetId: "gallery.browser-critic", label: "Gallery browser — red coat", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "gallery-browser" },
  { assetId: "gallery.browser-bowtie", label: "Gallery browser — bow tie", category: "character", halfWidth: 0.45, halfDepth: 0.45, colliders: [], warnForOverlap: false, gameplayRole: "gallery-browser" },
  { assetId: "plaza.small-white-dog", label: "Small white dog (sits with the nearest parent)", category: "character", halfWidth: 0.25, halfDepth: 0.4, colliders: [], warnForOverlap: false, gameplayRole: "town-dog" },
  { assetId: "plaza.splash-faucet", label: "Splash-pad faucet", category: "gameplay", halfWidth: 0.4, halfDepth: 0.28, colliders: [{ shape: "circle", x: 0, z: 0, radius: 0.2 }], warnForOverlap: false, controller: { interactionOffset: { x: 0, y: 0.58, z: -0.19 }, range: 1.05 } },
  { assetId: "oldtown.guitar-stand", label: "Guitar stand", category: "prop", halfWidth: 0.22, halfDepth: 0.22, colliders: [], warnForOverlap: false },
  { assetId: "prop.guitar", label: "Musician's guitar", category: "prop", halfWidth: 0.3, halfDepth: MUSICIAN_GUITAR_LENGTH / 2, colliders: [], warnForOverlap: false, tags: ["guitar"], essential: true,
    carryable: { interactionRange: 1.15, carryHeight: 0.42, carryDistance: 0.58, maxCarrySpeed: 1.9, drag: { length: MUSICIAN_GUITAR_LENGTH, scrapeRadius: 9 } } },
  { assetId: "prop.beer-can", label: "Little beer can", category: "prop", halfWidth: 0.09, halfDepth: 0.09, colliders: [], warnForOverlap: false, tags: ["drink"], carryable: { interactionRange: 0.95, carryHeight: 0.72, carryDistance: 0.54 } },
  { assetId: "prop.banana-peel", label: "Banana peel", category: "prop", halfWidth: 0.22, halfDepth: 0.22, colliders: [], warnForOverlap: false, tags: ["slip-hazard"], carryable: { interactionRange: 1.0, carryHeight: 0.62, carryDistance: 0.48 } },
  { assetId: "prop.janitor-cap", label: "Janitor's cap", category: "prop", halfWidth: 0.26, halfDepth: 0.34, colliders: [], warnForOverlap: false, tags: ["janitor-cap"], essential: true, carryable: { interactionRange: 1.05, carryHeight: 0.62, carryDistance: 0.48, stealableWhileHeld: true } },
  { assetId: "prop.wet-floor-sign", label: "Wet floor sign", category: "prop", halfWidth: 0.2, halfDepth: 0.22, colliders: [], warnForOverlap: false, tags: ["wet-floor-sign"], essential: true, carryable: { interactionRange: 1.05, carryHeight: 0.54, carryDistance: 0.5, maxCarrySpeed: 3.1, stealableWhileHeld: true } },
  { assetId: "prop.trash-bag", label: "Janitor's trash bag", category: "prop", halfWidth: 0.24, halfDepth: 0.18, colliders: [], warnForOverlap: false, cleanupRole: "trash-bag", essential: true, carryable: { interactionRange: 1, carryHeight: 0.68, carryDistance: 0.48, stealableWhileHeld: true } },
  { assetId: "prop.litter-picker", label: "Janitor's litter picker", category: "prop", halfWidth: 0.12, halfDepth: 0.78, colliders: [], warnForOverlap: false, cleanupRole: "litter-picker", essential: true, carryable: { interactionRange: 1.5, carryHeight: 0.16, carryDistance: 0.45, stealableWhileHeld: true } },
  { assetId: "litter.chip-bag", label: "Chip bag", category: "prop", halfWidth: 0.16, halfDepth: 0.11, colliders: [], warnForOverlap: false, cleanupRole: "litter", cleanupRange: 0.72, carryable: { interactionRange: 0.9, carryHeight: 0.7, carryDistance: 0.5 } },
  { assetId: "litter.crumpled-paper", label: "Crumpled paper", category: "prop", halfWidth: 0.12, halfDepth: 0.12, colliders: [], warnForOverlap: false, cleanupRole: "litter", cleanupRange: 0.72, carryable: { interactionRange: 0.9, carryHeight: 0.7, carryDistance: 0.5 } },
  { assetId: "litter.food-tray", label: "Paper food tray", category: "prop", halfWidth: 0.22, halfDepth: 0.16, colliders: [], warnForOverlap: false, cleanupRole: "litter", cleanupRange: 0.72, carryable: { interactionRange: 0.9, carryHeight: 0.68, carryDistance: 0.5 } },
  { assetId: "gameplay.shop-entrance", label: "Shop entrance", category: "gameplay", halfWidth: 0.72, halfDepth: 0.42, colliders: [], warnForOverlap: false, gameplayRole: "shop-entrance" },
  { assetId: "gameplay.goose-spawn", label: "Goose spawn", category: "gameplay", halfWidth: 0.45, halfDepth: 0.55, colliders: [], warnForOverlap: false, gameplayRole: "goose-spawn" },
  { assetId: "plaza.planter-cluster", label: "Planter cluster", category: "planting", halfWidth: 22, halfDepth: 18, retired: true, colliders: [
    { shape: "box", x: 19.35, z: -7.2, halfWidth: 1.45, halfDepth: 3.3 },
    { shape: "box", x: 19.35, z: 6.2, halfWidth: 1.45, halfDepth: 3.1 },
    { shape: "box", x: 7.8, z: 16.7, halfWidth: 3.5, halfDepth: 1.3 },
  ], warnForOverlap: false },
  { assetId: "plaza.planter-east-north", label: "East north planter", category: "planting", halfWidth: 1.45, halfDepth: 3.3, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 1.45, halfDepth: 3.3 }], warnForOverlap: false },
  { assetId: "plaza.planter-east-south", label: "East south planter", category: "planting", halfWidth: 1.45, halfDepth: 3.1, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 1.45, halfDepth: 3.1 }], warnForOverlap: false },
  { assetId: "plaza.planter-south", label: "South planter", category: "planting", halfWidth: 3.5, halfDepth: 1.3, colliders: [{ shape: "box", x: 0, z: 0, halfWidth: 3.5, halfDepth: 1.3 }], warnForOverlap: false },
  { assetId: "nature.deciduous-tree", label: "Deciduous tree", category: "planting", halfWidth: 5, halfDepth: 3.8, colliders: [{ shape: "circle", x: 0, z: 0, radius: 0.67 }], occludesCamera: true },
  { assetId: "plaza.tree-cluster", label: "Tree cluster", category: "planting", halfWidth: 22, halfDepth: 18, retired: true, colliders: [] , occludesCamera: true, warnForOverlap: false },
  { assetId: "plaza.string-lights", label: "String-light span", category: "lighting", halfWidth: 19, halfDepth: 11, colliders: [], warnForOverlap: false },
] as const;

export const WORLD_ASSET_IDS = WORLD_ASSETS.map((asset) => asset.assetId);

export function getWorldAsset(assetId: string): WorldAssetDefinition | undefined {
  return WORLD_ASSETS.find((asset) => asset.assetId === assetId);
}
