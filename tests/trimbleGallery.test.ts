import assert from "node:assert/strict";
import test from "node:test";
import { CANONICAL_WORLD_LAYOUT, CENTRAL_PLAZA_AREA_ID, getWorldArea, TRIMBLE_GALLERY_AREA_ID } from "../src/game/worldLayout.ts";
import { createWorldRules } from "../src/game/worldLevel.ts";
import { GALLERY_TASK_IDS } from "../src/game/challenges.ts";
import { FIXED_STEP, PIANO_PLAYED_FACT_ID, Simulation, type GameplayEvent, type PlayerCommand, type SimulationSessionState, type WorldEntityState } from "../src/game/simulation/Simulation.ts";
import type { GalleryPersonState } from "../src/game/simulation/galleryCrew.ts";

const idle: PlayerCommand = { moveX: 0, moveZ: 0, hurry: false, honkPressed: false };
const galleryArea = () => getWorldArea(CANONICAL_WORLD_LAYOUT, TRIMBLE_GALLERY_AREA_ID);
const plazaArea = () => getWorldArea(CANONICAL_WORLD_LAYOUT, CENTRAL_PLAZA_AREA_ID);
const galleryRules = () => createWorldRules(galleryArea(), CANONICAL_WORLD_LAYOUT.transitions);
const plazaRules = () => createWorldRules(plazaArea(), CANONICAL_WORLD_LAYOUT.transitions);

function gallery(session?: SimulationSessionState): Simulation { return new Simulation(galleryRules(), session); }
function entity(simulation: Simulation, id: string): WorldEntityState {
  const found = simulation.world.entities.find((candidate) => candidate.id === id);
  assert.ok(found, `missing entity ${id}`);
  return found;
}
function person(simulation: Simulation, id: string): GalleryPersonState {
  const found = (simulation.world.galleryPeople ?? []).find((candidate) => candidate.id === id);
  assert.ok(found, `missing gallery person ${id}`);
  return found;
}
function run(simulation: Simulation, seconds: number, command: PlayerCommand = idle): GameplayEvent[] {
  const events: GameplayEvent[] = [];
  for (let tick = 0; tick < Math.ceil(seconds / FIXED_STEP); tick += 1) events.push(...simulation.advance(FIXED_STEP, command));
  return events;
}
function runUntil(simulation: Simulation, predicate: () => boolean, seconds: number): GameplayEvent[] {
  const events: GameplayEvent[] = [];
  for (let tick = 0; tick < Math.ceil(seconds / FIXED_STEP); tick += 1) {
    events.push(...simulation.advance(FIXED_STEP, idle));
    if (predicate()) return events;
  }
  assert.fail(`condition was not met within ${seconds}s`);
}
function interact(simulation: Simulation): GameplayEvent[] { return simulation.advance(FIXED_STEP, { ...idle, interactPressed: true }); }
function honk(simulation: Simulation): GameplayEvent[] { return simulation.advance(FIXED_STEP, { ...idle, honkPressed: true }); }
function standFacing(simulation: Simulation, target: Readonly<{ x: number; z: number }>, offset: Readonly<{ x: number; z: number }>): void {
  const x = target.x + offset.x;
  const z = target.z + offset.z;
  const heading = Math.atan2(-(target.x - x), -(target.z - z));
  simulation.setPlayerTransform({ x, y: 0, z }, heading);
}

test("ringing the gallery desk bell draws the shopkeeper to answer it and completes Ring for service", () => {
  const simulation = gallery();
  const bell = entity(simulation, "gallery.desk-bell");
  standFacing(simulation, bell.position, { x: 0, z: 0.7 });
  const ringEvents = interact(simulation);
  assert.ok(ringEvents.some((event) => event.type === "device-state-changed" && event.targetId === bell.id && event.active === true));
  runUntil(simulation, () => simulation.isObjectiveComplete(GALLERY_TASK_IDS.ringService), 15);
  assert.equal(entity(simulation, bell.id).active, false, "the shopkeeper silences the bell");
  assert.equal(person(simulation, "gallery.shopkeeper").activity, "greeting");
});

test("snatching the Do Not Touch sign completes Break the one rule and prompts the shopkeeper to recover it", () => {
  const simulation = gallery();
  const sign = entity(simulation, "gallery.do-not-touch-sign");
  standFacing(simulation, sign.position, { x: 0, z: 0.75 });
  interact(simulation);
  assert.equal(simulation.player.heldEntityId, sign.id);
  assert.equal(simulation.isObjectiveComplete(GALLERY_TASK_IDS.breakRule), true);
  // Drop it on the floor near the counter; the shopkeeper picks it up and puts it back.
  simulation.setPlayerTransform({ x: -3.5, y: 0, z: 0.5 }, 0);
  interact(simulation);
  assert.equal(entity(simulation, sign.id).restingOn, undefined);
  runUntil(simulation, () => entity(simulation, sign.id).restingOn !== undefined && !entity(simulation, sign.id).holderId, 25);
});

test("carrying the folk-art goose figurine out to Old Town Square completes Free a fellow goose", () => {
  const inside = gallery();
  const gooseFigurine = inside.world.entities.find((item) => item.tags.includes("sculpture"))!;
  standFacing(inside, gooseFigurine.position, { x: 0, z: 0.85 });
  interact(inside);
  assert.equal(inside.player.heldEntityId, gooseFigurine.id);
  assert.equal(inside.isObjectiveComplete(GALLERY_TASK_IDS.freeGoose), false);

  const outside = new Simulation(plazaRules(), inside.sessionState);
  run(outside, 0.1);
  assert.equal(outside.isObjectiveComplete(GALLERY_TASK_IDS.freeGoose), true);
});

test("swapping two gallery art pieces onto different pedestals completes Redecorate the gallery", () => {
  const simulation = gallery();
  const artPieces = simulation.world.entities.filter((item) => item.tags.includes("art") && item.restingKind === "table");
  assert.ok(artPieces.length >= 2);
  const [first, second] = artPieces;
  const firstPos = { ...first.position };
  const secondPos = { ...second.position };

  // Pick up first piece and set it onto the floor, move second onto first's pedestal, then first onto second's pedestal.
  standFacing(simulation, firstPos, { x: 0, z: 0.85 });
  interact(simulation);
  simulation.setPlayerTransform({ x: 0, y: 0, z: 3.5 }, 0);
  interact(simulation);

  standFacing(simulation, secondPos, { x: 0, z: 0.85 });
  interact(simulation);
  standFacing(simulation, firstPos, { x: 0, z: 0.62 });
  interact(simulation);
  run(simulation, 0.1);
  assert.equal(simulation.isObjectiveComplete(GALLERY_TASK_IDS.redecorate), false, "moving one piece is not enough");

  const firstNow = entity(simulation, first.id).position;
  standFacing(simulation, firstNow, { x: 0, z: 0.6 });
  interact(simulation);
  standFacing(simulation, secondPos, { x: 0, z: 0.62 });
  interact(simulation);
  run(simulation, 0.1);
  assert.equal(simulation.isObjectiveComplete(GALLERY_TASK_IDS.redecorate), true);
});

test("placing an outside item on a pedestal completes Make modern art and fools an admiring art browser", () => {
  const plaza = new Simulation(plazaRules());
  const can = plaza.world.entities.find((item) => item.tags.includes("drink"))!;
  standFacing(plaza, can.position, { x: 0.5, z: 0 });
  interact(plaza);
  assert.equal(plaza.player.heldEntityId, can.id);

  const inside = gallery(plaza.sessionState);
  const firstArt = inside.world.entities.find((item) => item.tags.includes("art") && item.restingKind === "table")!;
  standFacing(inside, firstArt.position, { x: 0, z: 0.62 });
  interact(inside);
  assert.equal(entity(inside, can.id).restingOn, firstArt.restingOn);
  assert.equal(inside.isObjectiveComplete(GALLERY_TASK_IDS.modernArt), true);

  // Move the goose out of the way and let a browser circulate along the invisible track to admire the beer can.
  inside.setPlayerTransform({ x: 0, y: 0, z: 4.5 }, 0);
  runUntil(inside, () => inside.isObjectiveComplete(GALLERY_TASK_IDS.foolCritic), 60);
});

test("playing the painted street piano in Trimble Court alley records that it was played", () => {
  const plaza = new Simulation(plazaRules());
  const piano = plaza.world.entities.find((item) => item.tags.includes("piano"))!;
  const offset = { x: Math.sin(piano.heading) * 0.68, z: Math.cos(piano.heading) * 0.68 };
  standFacing(plaza, piano.position, offset);
  interact(plaza);
  assert.equal(plaza.world.durableFacts.includes(PIANO_PLAYED_FACT_ID), true);
});

test("honking near a gallery browser startles them", () => {
  const simulation = gallery();
  const browser = person(simulation, "gallery.browser-1");
  standFacing(simulation, browser.position, { x: 0, z: 1.0 });
  const events = honk(simulation);
  assert.ok(events.some((event) => event.type === "person-startled" && event.actorId === browser.id));
});

test("left alone, Trimble Court Artisans never crosses any task off by itself", () => {
  const simulation = gallery();
  const events = run(simulation, 90);
  assert.deepEqual(events.filter((event) => event.type === "objective-completed"), []);
});

test("gallery visitors and shopkeeper circulate cleanly without jamming on the same pedestal", () => {
  const simulation = gallery();
  const visited = new Map<string, Set<string>>();
  for (let second = 0; second < 90; second += 1) {
    run(simulation, 1);
    const people = simulation.world.galleryPeople ?? [];
    for (const p of people) {
      if (!visited.has(p.id)) visited.set(p.id, new Set());
      visited.get(p.id)!.add(`${Math.round(p.position.x)},${Math.round(p.position.z)}`);
    }
    const admiring = people.filter((p) => p.activity === "admiring");
    for (let i = 0; i < admiring.length; i += 1) {
      for (let j = i + 1; j < admiring.length; j += 1) {
        const d = Math.hypot(admiring[i].position.x - admiring[j].position.x, admiring[i].position.z - admiring[j].position.z);
        assert.ok(d > 1.8, `${admiring[i].id} and ${admiring[j].id} violated the spot buffer (${d.toFixed(2)}m)`);
      }
    }
  }
  for (const [id, cells] of visited) {
    assert.ok(cells.size >= 4, `${id} should keep circulating instead of jamming (visited ${cells.size} cells)`);
  }
});

test("pulling the masterpiece wire breaks the painting, completes Ruin a masterpiece, and gets the goose shooed out", () => {
  const simulation = gallery();
  const masterpiece = entity(simulation, "gallery.masterpiece");
  assert.equal(masterpiece.active, false, "painting starts intact");
  // Stand beside the hanging wire cleat on the right side of the shrine and pull it.
  standFacing(simulation, masterpiece.position, { x: 1.04, z: 0.85 });
  const pullEvents = interact(simulation);
  assert.ok(pullEvents.some((event) => event.type === "device-state-changed" && event.targetId === masterpiece.id && event.active === true));
  assert.equal(entity(simulation, masterpiece.id).active, true, "painting is now broken");
  assert.equal(simulation.isObjectiveComplete(GALLERY_TASK_IDS.ruinMasterpiece), true);

  // Move the goose into the open aisle; the horrified shopkeeper chases and herds it out the front door.
  simulation.setPlayerTransform({ x: 0, y: 0, z: 3.4 }, 0);
  const events: GameplayEvent[] = [];
  let evicted = false;
  for (let tick = 0; tick < Math.ceil(35 / FIXED_STEP); tick += 1) {
    const stepEvents = simulation.advance(FIXED_STEP, idle);
    events.push(...stepEvents);
    if (stepEvents.some((event) => event.type === "area-transition-requested")) { evicted = true; break; }
  }
  assert.ok(events.some((event) => event.type === "goose-shooed" && event.actorId === "gallery.shopkeeper"), "shopkeeper shoos the goose");
  assert.equal(evicted, true, "shopkeeper herds the goose out the front door");
});
