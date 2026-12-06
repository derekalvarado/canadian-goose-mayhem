import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FIXED_STEP, Simulation, type GameplayEvent, type PlayerCommand } from "../src/game/simulation/Simulation.ts";
import { createCentralPlazaRules } from "../src/game/worldLevel.ts";
import type { WorldArea } from "../src/game/worldLayout.ts";

const IDLE: PlayerCommand = { moveX: 0, moveZ: 0, hurry: false, honkPressed: false };

function makeTankArea(): WorldArea {
  return {
    id: "test-brewery-area",
    name: "Test Brewery Area",
    theme: "old-town",
    chunkSize: 32,
    chunks: [
      { x: -1, z: -1, playable: true },
      { x: 0, z: -1, playable: true },
      { x: -1, z: 0, playable: true },
      { x: 0, z: 0, playable: true },
    ],
    controlLinks: [],
    instances: [
      {
        id: "ground",
        assetId: "plaza.paving-base",
        label: "Ground",
        transform: { x: 0, y: 0, z: 0, rotationY: 0 },
      },
      {
        id: "oldtown.brewery-tank",
        assetId: "oldtown.brewery-tank",
        label: "Brewery fermentation tank",
        transform: { x: 0, y: 0, z: 0, rotationY: 0 },
      },
    ],
  };
}

function advanceSeconds(sim: Simulation, seconds: number, command: PlayerCommand): GameplayEvent[] {
  const events: GameplayEvent[] = [];
  const steps = Math.round(seconds / FIXED_STEP);
  for (let i = 0; i < steps; i += 1) {
    events.push(...sim.advance(FIXED_STEP, command));
  }
  return events;
}

describe("fermentation tank loose fence bar and beer spigot", () => {
  it("blocks entry through the north fence gap until 3 seconds of persistent tugging pops the bar off", () => {
    const area = makeTankArea();
    const rules = createCentralPlazaRules(area);
    const sim = new Simulation(rules);

    // Stand just outside the north gap (z = -3.65) and try walking south (+z) into the fence.
    sim.setPlayerTransform({ x: 0, y: 0, z: -3.65 }, Math.PI);
    advanceSeconds(sim, 0.8, { ...IDLE, moveZ: 1 });
    assert.ok(sim.player.position.z < -3.1, "goose should be blocked by the attached loose bar");
    assert.equal(sim.world.breweryTank?.barDetached, false);

    // Partial tug (1.5s) then release: progress rises while held, decays on release, bar stays attached.
    sim.setPlayerTransform({ x: 0, y: 0, z: -3.75 }, Math.PI);
    advanceSeconds(sim, 1.5, { ...IDLE, interactHeld: true });
    const midProgress = sim.world.breweryTank?.tugProgress ?? 0;
    assert.ok(midProgress > 0.4 && midProgress < 0.65, `expected ~0.5 progress, got ${midProgress}`);
    assert.equal(sim.player.tugging, true);
    assert.equal(sim.world.breweryTank?.barDetached, false);

    advanceSeconds(sim, 0.6, IDLE);
    assert.equal(sim.player.tugging, false);
    assert.ok((sim.world.breweryTank?.tugProgress ?? 0) < midProgress, "tug progress should decay when released");

    // Persistent tug until the bar pops off (~3s total).
    const popEvents = advanceSeconds(sim, 3.2, { ...IDLE, interactHeld: true });
    assert.equal(sim.world.breweryTank?.barDetached, true);
    const popEvent = popEvents.find((event) => event.type === "tank-bar-popped");
    assert.ok(popEvent, "should emit tank-bar-popped");

    // The popped bar is now a carryable entity the goose can pick up.
    const barEntity = sim.world.entities.find((entity) => entity.assetId === "oldtown.tank-fence-bar");
    assert.ok(barEntity, "detached fence bar should spawn as a world entity");
    sim.setPlayerTransform({ x: barEntity.position.x, y: 0, z: barEntity.position.z }, 0);
    sim.advance(FIXED_STEP, { ...IDLE, interactPressed: true });
    assert.equal(sim.player.heldEntityId, barEntity.id);
    sim.advance(FIXED_STEP, { ...IDLE, interactPressed: true });
    assert.equal(sim.player.heldEntityId, undefined);

    // Now the goose can walk straight through the north gap into the fenced yard toward the spigot.
    sim.setPlayerTransform({ x: 0, y: 0, z: -3.65 }, Math.PI);
    advanceSeconds(sim, 0.9, { ...IDLE, moveZ: 1 });
    assert.ok(sim.player.position.z > -2.8, `goose should walk inside fence gap, got z=${sim.player.position.z}`);
  });

  it("opens the spigot inside the fence, blasts the goose backwards, pools beer for 10s, and stops", () => {
    const area = makeTankArea();
    const rules = createCentralPlazaRules(area);
    const sim = new Simulation(rules);

    // Detach the bar first.
    sim.setPlayerTransform({ x: 0, y: 0, z: -3.75 }, Math.PI);
    advanceSeconds(sim, 3.2, { ...IDLE, interactHeld: true });
    assert.equal(sim.world.breweryTank?.barDetached, true);

    // Walk inside the fence to the spigot and interact.
    sim.setPlayerTransform({ x: 0, y: 0, z: -2.15 }, Math.PI);
    assert.equal(sim.interactionHint, "Open spigot");
    const openEvents = sim.advance(FIXED_STEP, { ...IDLE, interactPressed: true });
    assert.ok(openEvents.some((event) => event.type === "tank-spigot-opened"), "should emit tank-spigot-opened");
    assert.equal(sim.world.breweryTank?.spigotOpened, true);
    assert.ok(sim.player.blastedProgress !== undefined, "goose should enter blasted state");

    // Advance through the blast animation: goose should fly backwards out through the fence gap.
    const startZ = sim.player.position.z;
    advanceSeconds(sim, 1.7, IDLE);
    assert.ok(sim.player.position.z < startZ - 2.5, `goose should be blasted backwards out of the fence, got z=${sim.player.position.z}`);
    assert.equal(sim.player.blastedProgress, undefined, "goose should recover after the blast animation");

    // Beer flows and pools out over 10 seconds, then stops.
    assert.ok((sim.world.breweryTank?.beerFlowRemaining ?? 0) > 7.5);
    assert.ok((sim.world.breweryTank?.beerPoolProgress ?? 0) > 0.1);
    advanceSeconds(sim, 9.0, IDLE);
    assert.equal(sim.world.breweryTank?.beerFlowRemaining, 0);
    assert.equal(sim.world.breweryTank?.beerPoolProgress, 1);

    // One-time spill: interacting with the spigot again does not re-trigger it.
    sim.setPlayerTransform({ x: 0, y: 0, z: -2.15 }, Math.PI);
    assert.equal(sim.interactionHint, undefined);
    const secondTry = sim.advance(FIXED_STEP, { ...IDLE, interactPressed: true });
    assert.ok(!secondTry.some((event) => event.type === "tank-spigot-opened"));
  });

  it("supports clean reset hooks so a future character can restore the bar, spigot, and puddle", () => {
    const area = makeTankArea();
    const rules = createCentralPlazaRules(area);
    const sim = new Simulation(rules);

    // Detach bar and open spigot.
    sim.setPlayerTransform({ x: 0, y: 0, z: -3.75 }, Math.PI);
    advanceSeconds(sim, 3.2, { ...IDLE, interactHeld: true });
    sim.setPlayerTransform({ x: 0, y: 0, z: -2.15 }, Math.PI);
    sim.advance(FIXED_STEP, { ...IDLE, interactPressed: true });
    advanceSeconds(sim, 2.0, IDLE);

    // Reset via the future-NPC API.
    const resetEvents: GameplayEvent[] = [];
    const changed = sim.resetBreweryTank("brewery-worker", resetEvents);
    assert.equal(changed, true);
    assert.ok(resetEvents.some((event) => event.type === "tank-bar-reattached"));
    assert.ok(resetEvents.some((event) => event.type === "tank-spigot-reset" && event.puddleCleared));
    assert.equal(sim.world.breweryTank?.barDetached, false);
    assert.equal(sim.world.breweryTank?.spigotOpened, false);
    assert.equal(sim.world.breweryTank?.beerFlowRemaining, 0);
    assert.equal(sim.world.breweryTank?.beerPoolProgress, 0);
    assert.equal(sim.world.entities.some((entity) => entity.assetId === "oldtown.tank-fence-bar"), false);

    // Gap is blocked again until tugged off again.
    sim.setPlayerTransform({ x: 0, y: 0, z: -3.65 }, Math.PI);
    advanceSeconds(sim, 0.8, { ...IDLE, moveZ: 1 });
    assert.ok(sim.player.position.z < -3.1, "reattached fence bar should block the gap again");
  });
});
