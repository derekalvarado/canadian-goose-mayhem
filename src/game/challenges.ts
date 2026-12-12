import { JANITOR_BAG_SPILLED_FACT_ID, JANITOR_CAP_STOLEN_FACT_ID, JANITOR_SLIPPED_FACT_ID, JANITOR_SOAKED_FACT_ID, JANITOR_WET_SIGN_FACT_ID, type WorldSnapshot } from "./simulation/Simulation.ts";
import type { ObjectiveDefinition } from "./simulation/Objectives.ts";
import { SPILLED_DRINK_FACT_ID } from "./simulation/cafeCrew.ts";
import { GALLERY_BELL_ANSWERED_FACT_ID, GALLERY_CRITIC_FOOLED_FACT_ID, GALLERY_MASTERPIECE_BROKEN_FACT_ID, GALLERY_REDECORATED_FACT_ID } from "./simulation/galleryCrew.ts";
import { GUITAR_HIDDEN_FACT_ID, GUITAR_TWANG_FACT_ID } from "./simulation/musician.ts";
import { CENTRAL_PLAZA_AREA_ID, COFFEE_SHOP_AREA_ID, TRIMBLE_GALLERY_AREA_ID } from "./worldLayout.ts";

/**
 * The village to-do lists. Each task belongs to one level, and the HUD shows
 * only the current level's list. Every task is still checked in every area, so
 * a coffee-shop task finished out in the square (the tip jar) counts. Each task
 * observes an outcome in the world snapshot, never a sequence of button presses.
 */
export const LEVEL_NAMES: Readonly<Record<string, string>> = {
  [CENTRAL_PLAZA_AREA_ID]: "Old Town Square",
  [COFFEE_SHOP_AREA_ID]: "The coffee shop",
  [TRIMBLE_GALLERY_AREA_ID]: "Trimble Court Artisans",
};
export const ENTER_SHOP_OBJECTIVE_ID = "plaza.enter-north-shop";
export const ENTER_SHOP_FACT_ID = "plaza.entered-north-shop";
export const CAFE_TASK_IDS = {
  musicOff: "cafe.music-off",
  spillCoffee: "cafe.spill-coffee",
  stealCroissant: "cafe.steal-croissant",
  stealOrder: "cafe.steal-order",
  coffeeBreak: "cafe.coffee-break",
  tipJarOutside: "cafe.tip-jar-outside",
} as const;
export const GUITAR_TASK_IDS = {
  steal: "oldtown.steal-guitar",
  hide: "oldtown.hide-guitar",
  twang: "oldtown.guitar-twang",
} as const;
export const JANITOR_TASK_IDS = {
  soak: "oldtown.soak-janitor",
  spillBag: "oldtown.spill-trash-bag",
  stealCap: "oldtown.steal-janitor-cap",
  bananaSlip: "oldtown.banana-slip",
  wetFloorSign: "oldtown.wet-floor-sign",
} as const;
export const GALLERY_TASK_IDS = {
  modernArt: "gallery.modern-art",
  breakRule: "gallery.break-rule",
  freeGoose: "gallery.free-goose",
  ringService: "gallery.ring-service",
  redecorate: "gallery.redecorate",
  foolCritic: "gallery.fool-critic",
  ruinMasterpiece: "gallery.ruin-masterpiece",
} as const;

const held = (world: WorldSnapshot) => world.entities.find((entity) => entity.id === world.player.heldEntityId);
const heldByAnyGoose = (world: WorldSnapshot, tag: WorldSnapshot["entities"][number]["tags"][number]) => world.entities.some((entity) => entity.tags.includes(tag)
  && (entity.holderId === "goose" || entity.holderId === "goose-2"));
const guitarHeldByGoose = (world: WorldSnapshot) => heldByAnyGoose(world, "guitar");

/** A non-art object placed on a gallery pedestal as an impromptu exhibit. */
function hasModernArtOnPedestal(world: WorldSnapshot): boolean {
  if (world.areaId !== TRIMBLE_GALLERY_AREA_ID) return false;
  return world.entities.some((entity) => !entity.holderId && !entity.containedBy
    && entity.restingKind === "table" && entity.restingOn !== undefined
    && !entity.tags.includes("art") && !entity.tags.includes("sign"));
}

/** A table nobody sits at with a drink and a pastry both set down on it. */
function hasCoffeeBreak(world: WorldSnapshot): boolean {
  const occupied = new Set(world.cafePeople.flatMap((person) => person.tableSurfaceId ? [person.tableSurfaceId] : []));
  const resting = world.entities.filter((entity) => !entity.holderId && entity.restingKind === "table" && entity.restingOn && !occupied.has(entity.restingOn));
  return resting.some((drink) => drink.tags.includes("drink")
    && resting.some((pastry) => pastry.tags.includes("pastry") && pastry.restingOn === drink.restingOn));
}

export const VILLAGE_TASKS: readonly ObjectiveDefinition<WorldSnapshot>[] = [
  { id: ENTER_SHOP_OBJECTIVE_ID, areaId: CENTRAL_PLAZA_AREA_ID, description: "Get inside the coffee shop", isSatisfied: (world) => world.durableFacts.includes(ENTER_SHOP_FACT_ID) },
  { id: CAFE_TASK_IDS.musicOff, areaId: COFFEE_SHOP_AREA_ID, description: "Turn off the café music",
    isSatisfied: (world) => world.entities.some((entity) => entity.tags.includes("music") && entity.active === false) },
  { id: CAFE_TASK_IDS.spillCoffee, areaId: COFFEE_SHOP_AREA_ID, description: "Make someone spill their coffee", isSatisfied: (world) => world.durableFacts.includes(SPILLED_DRINK_FACT_ID) },
  { id: CAFE_TASK_IDS.stealCroissant, areaId: COFFEE_SHOP_AREA_ID, description: "Steal a croissant", isSatisfied: (world) => held(world)?.tags.includes("pastry") === true },
  { id: CAFE_TASK_IDS.stealOrder, areaId: COFFEE_SHOP_AREA_ID, description: "Steal someone's order",
    isSatisfied: (world) => { const item = held(world); return item?.tags.includes("order-cup") === true && item.condition === "full" && item.orderFor !== undefined; } },
  { id: CAFE_TASK_IDS.coffeeBreak, areaId: COFFEE_SHOP_AREA_ID, description: "Have a coffee break at the empty table", isSatisfied: hasCoffeeBreak },
  { id: CAFE_TASK_IDS.tipJarOutside, areaId: COFFEE_SHOP_AREA_ID, description: "Take the tip jar outside",
    isSatisfied: (world) => world.areaId !== "" && world.entities.some((entity) => entity.tags.includes("tip-jar")
      && entity.homeAreaId !== undefined && entity.homeAreaId !== world.areaId) },
  { id: GUITAR_TASK_IDS.steal, areaId: CENTRAL_PLAZA_AREA_ID, description: "Take the stage", isSatisfied: guitarHeldByGoose },
  { id: GUITAR_TASK_IDS.twang, areaId: CENTRAL_PLAZA_AREA_ID, description: "Play a solo",
    isSatisfied: (world) => world.durableFacts.includes(GUITAR_TWANG_FACT_ID) },
  { id: GUITAR_TASK_IDS.hide, areaId: CENTRAL_PLAZA_AREA_ID, description: "Stash the guitar",
    isSatisfied: (world) => world.durableFacts.includes(GUITAR_HIDDEN_FACT_ID) },
  { id: JANITOR_TASK_IDS.soak, areaId: CENTRAL_PLAZA_AREA_ID, description: "Get the janitor wet",
    isSatisfied: (world) => world.durableFacts.includes(JANITOR_SOAKED_FACT_ID) },
  { id: JANITOR_TASK_IDS.spillBag, areaId: CENTRAL_PLAZA_AREA_ID, description: "Spill the janitor's trash bag",
    isSatisfied: (world) => world.durableFacts.includes(JANITOR_BAG_SPILLED_FACT_ID) },
  { id: JANITOR_TASK_IDS.stealCap, areaId: CENTRAL_PLAZA_AREA_ID, description: "Steal the janitor's cap",
    isSatisfied: (world) => world.durableFacts.includes(JANITOR_CAP_STOLEN_FACT_ID) || heldByAnyGoose(world, "janitor-cap") },
  { id: JANITOR_TASK_IDS.bananaSlip, areaId: CENTRAL_PLAZA_AREA_ID, description: "Make the janitor slip on a banana",
    isSatisfied: (world) => world.durableFacts.includes(JANITOR_SLIPPED_FACT_ID) },
  { id: JANITOR_TASK_IDS.wetFloorSign, areaId: CENTRAL_PLAZA_AREA_ID, description: "Make the janitor put out a wet floor sign",
    isSatisfied: (world) => world.durableFacts.includes(JANITOR_WET_SIGN_FACT_ID) },
  { id: GALLERY_TASK_IDS.modernArt, areaId: TRIMBLE_GALLERY_AREA_ID, description: "Make modern art",
    isSatisfied: hasModernArtOnPedestal },
  { id: GALLERY_TASK_IDS.breakRule, areaId: TRIMBLE_GALLERY_AREA_ID, description: "Break the one rule",
    isSatisfied: (world) => heldByAnyGoose(world, "sign")
      || (world.areaId !== "" && world.entities.some((entity) => entity.tags.includes("sign")
        && entity.homeAreaId !== undefined && entity.homeAreaId !== world.areaId)) },
  { id: GALLERY_TASK_IDS.freeGoose, areaId: TRIMBLE_GALLERY_AREA_ID, description: "Free a fellow goose",
    isSatisfied: (world) => world.areaId !== "" && world.entities.some((entity) => entity.tags.includes("sculpture")
      && entity.homeAreaId !== undefined && entity.homeAreaId !== world.areaId) },
  { id: GALLERY_TASK_IDS.ringService, areaId: TRIMBLE_GALLERY_AREA_ID, description: "Ring for service",
    isSatisfied: (world) => world.durableFacts.includes(GALLERY_BELL_ANSWERED_FACT_ID) },
  { id: GALLERY_TASK_IDS.redecorate, areaId: TRIMBLE_GALLERY_AREA_ID, description: "Redecorate the gallery",
    isSatisfied: (world) => world.durableFacts.includes(GALLERY_REDECORATED_FACT_ID) },
  { id: GALLERY_TASK_IDS.foolCritic, areaId: TRIMBLE_GALLERY_AREA_ID, description: "Fool an art critic",
    isSatisfied: (world) => world.durableFacts.includes(GALLERY_CRITIC_FOOLED_FACT_ID) },
  { id: GALLERY_TASK_IDS.ruinMasterpiece, areaId: TRIMBLE_GALLERY_AREA_ID, description: "Ruin a masterpiece",
    isSatisfied: (world) => world.durableFacts.includes(GALLERY_MASTERPIECE_BROKEN_FACT_ID) },
];
