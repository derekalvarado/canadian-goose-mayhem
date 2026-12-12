import assert from "node:assert/strict";
import test from "node:test";
import { CANONICAL_WORLD_LAYOUT, CENTRAL_PLAZA_AREA_ID, getWorldArea } from "../src/game/worldLayout.ts";
import { createCentralPlazaRules } from "../src/game/worldLevel.ts";
import { JANITOR_TASK_IDS, VILLAGE_TASKS } from "../src/game/challenges.ts";
import {
  FIXED_STEP,
  JANITOR_BAG_SPILLED_FACT_ID,
  JANITOR_CAP_STOLEN_FACT_ID,
  JANITOR_SLIPPED_FACT_ID,
  JANITOR_SOAKED_FACT_ID,
  JANITOR_WET_SIGN_FACT_ID,
  Simulation,
  type GameplayEvent,
  type PlayerCommand,
  type WorldRules,
} from "../src/game/simulation/Simulation.ts";

const idle: PlayerCommand = { moveX: 0, moveZ: 0, hurry: false, honkPressed: false };
const at = (x: number, z = 0) => ({ x, y: 0, z });
const openMovement: WorldRules["resolveMovement"] = (_current, proposed, output) => { Object.assign(output, proposed); };
const carryable = (interactionRange = 1) => ({ interactionRange, carryHeight: 0.5, carryDistance: 0.42 });

function prankRules(options: {
  spawn?: { x: number; y: number; z: number };
  bananaAt?: { x: number; y: number; z: number };
  wetSignAt?: { x: number; y: number; z: number };
  beerSignTarget?: { x: number; y: number; z: number };
  padActive?: boolean;
  withTank?: boolean;
} = {}): WorldRules {
  return {
    areaId: "old-town-square.central-plaza",
    spawn: options.spawn ?? at(40, 0),
    spawnHeading: 0,
    resolveMovement: openMovement,
    objectives: VILLAGE_TASKS,
    entities: [
      { id: "pad", label: "Splash pad", position: at(10, 0), active: options.padActive ?? true },
      { id: "faucet", label: "Faucet", position: at(16, 0),
        controller: { targetId: "pad", interactionPoint: at(16, 0), interactionRange: 1.0 } },
      { id: "trash-a", label: "Bin A", position: at(4, 0), cleanup: { role: "trash-can", interactionRange: 0.9 } },
      { id: "trash-b", label: "Bin B", position: at(20, 0), cleanup: { role: "trash-can", interactionRange: 0.9 } },
      { id: "bag", label: "Trash bag", position: at(0, 0), cleanup: { role: "trash-bag" },
        carryable: { ...carryable(), stealableWhileHeld: true } },
      { id: "picker", label: "Litter picker", position: at(0, 0), cleanup: { role: "litter-picker" },
        carryable: { ...carryable(), stealableWhileHeld: true } },
      { id: "litter-a", label: "Paper", position: at(6, 0), cleanup: { role: "litter", interactionRange: 0.72 }, carryable: carryable() },
      ...(options.bananaAt ? [{
        id: "banana", label: "Banana peel", assetId: "prop.banana-peel", position: options.bananaAt,
        tags: ["slip-hazard" as const], carryable: carryable(),
      }] : []),
      ...(options.wetSignAt ? [{
        id: "wet-sign", label: "Wet floor sign", assetId: "prop.wet-floor-sign", position: options.wetSignAt,
        tags: ["wet-floor-sign" as const], essential: true, carryable: { ...carryable(), stealableWhileHeld: true },
      }] : []),
    ],
    janitor: {
      id: "janitor", position: at(0, 0), heading: 0, guardPosition: at(0, 0), investigationPosition: at(10, 0),
      observedTargetId: "pad", walkSpeed: 6, guardRadius: 1, noticeRadius: 100,
      inspectSeconds: 1.5, scratchSeconds: 0.3, shooSeconds: 0.1,
      splashPadRadius: 3.5,
      beerSignPosition: options.beerSignTarget,
      cleanup: {
        emptySeconds: 0.4, pickupSeconds: 0.4, reactionSeconds: 0.2,
        toolSearchSeconds: 6, shooRadius: 0.1, shooReach: 0.8, jogSpeed: 8, fumbleRadius: 3.0,
      },
    },
    breweryTank: options.withTank ? {
      id: "tank", barEntityId: "tank.bar", position: at(-10, 0), heading: 0,
      barPoint: at(-10, -3.1), barBarrierRadius: 0.6, barInteractionRange: 1.25,
      barDropPosition: at(-9.2, -3.7), spigotPoint: at(-10, -1.55), spigotInteractionRange: 1.35,
      blastDirection: { x: 0, z: -1 }, tugDurationSeconds: 0.2, beerDurationSeconds: 2.0,
    } : undefined,
  };
}

function runUntil(sim: Simulation, predicate: () => boolean, maxTicks = 2500, command = idle): GameplayEvent[] {
  const events: GameplayEvent[] = [];
  for (let tick = 0; tick < maxTicks && !predicate(); tick += 1) events.push(...sim.advance(FIXED_STEP, command));
  assert.equal(predicate(), true, `condition not reached; janitor=${JSON.stringify(sim.world.janitor)}`);
  return events;
}

test("turning the splash pad back on while the janitor inspects it soaks him, pops his cap, and finishes the task", () => {
  const sim = new Simulation(prankRules({ spawn: at(16, 0) }));
  // Turn off the faucet to lure the janitor onto the pad.
  sim.advance(FIXED_STEP, { ...idle, interactPressed: true });
  runUntil(sim, () => sim.world.janitor?.activity === "inspecting");

  // Flip the faucet back ON while he stands over the nozzles.
  const events = sim.advance(FIXED_STEP, { ...idle, interactPressed: true });
  const soakEvents = [...events, ...sim.advance(FIXED_STEP, idle)];
  assert.ok(soakEvents.some((event) => event.type === "janitor-soaked"));
  assert.equal(sim.world.janitor?.activity, "soaked");
  assert.equal(sim.world.janitor?.capOff, true);
  assert.ok((sim.world.janitor?.soakedSecondsRemaining ?? 0) > 0);
  assert.ok(sim.world.durableFacts.includes(JANITOR_SOAKED_FACT_ID));
  assert.equal(sim.isObjectiveComplete(JANITOR_TASK_IDS.soak), true);
});

test("janitor repairing the splash pad on his own does not falsely soak him", () => {
  const sim = new Simulation(prankRules({ spawn: at(40, 0), padActive: false }));
  const events = runUntil(sim, () => sim.world.entities.find((e) => e.id === "pad")?.active === true);
  // Let him walk off the pad after restoring it.
  for (let i = 0; i < 60; i += 1) events.push(...sim.advance(FIXED_STEP, idle));
  assert.equal(events.some((event) => event.type === "janitor-soaked"), false);
  assert.equal(sim.isObjectiveComplete(JANITOR_TASK_IDS.soak), false);
});

test("startling the janitor while carrying his trash bag spills litter onto the square and completes the task", () => {
  const sim = new Simulation(prankRules({ spawn: at(4, 1.5) }));
  runUntil(sim, () => sim.world.janitor?.activity === "emptying-trash");
  const events = sim.advance(FIXED_STEP, { ...idle, honkPressed: true });
  assert.ok(events.some((event) => event.type === "trash-bag-spilled"));
  assert.ok(sim.world.durableFacts.includes(JANITOR_BAG_SPILLED_FACT_ID));
  assert.equal(sim.isObjectiveComplete(JANITOR_TASK_IDS.spillBag), true);
  const spilled = sim.world.entities.filter((entity) => entity.id.startsWith("bag.spill-") && !entity.containedBy);
  assert.ok(spilled.length >= 2, "spilled litter should scatter onto the paving");
});

test("banana peel makes the janitor slip, drops his tool and cap, slides away, and lets the goose steal his cap", () => {
  const sim = new Simulation(prankRules({ spawn: at(40, 0), bananaAt: at(2, 0) }));
  const slipEvents = runUntil(sim, () => sim.world.janitor?.activity === "slipping");
  assert.ok(slipEvents.some((event) => event.type === "janitor-slipped"));
  assert.ok(sim.world.durableFacts.includes(JANITOR_SLIPPED_FACT_ID));
  assert.equal(sim.isObjectiveComplete(JANITOR_TASK_IDS.bananaSlip), true);
  assert.equal(sim.world.janitor?.capOff, true);
  // Tool was dropped when he slipped.
  assert.equal(sim.world.entities.find((entity) => entity.id === "bag")?.holderId, undefined);
  // Banana peel slid away from where he fell.
  const banana = sim.world.entities.find((entity) => entity.id === "banana")!;
  assert.ok(Math.hypot(banana.position.x - 2, banana.position.z) > 0.25);

  // Swoop in and steal his cap while he's sitting on his butt!
  const cap = sim.world.entities.find((entity) => entity.tags.includes("janitor-cap"))!;
  assert.ok(cap, "cap should spawn as a carryable world prop");
  sim.setPlayerTransform({ ...cap.position }, 0);
  sim.advance(FIXED_STEP, { ...idle, interactPressed: true });
  assert.equal(sim.player.heldEntityId, cap.id);
  assert.ok(sim.world.durableFacts.includes(JANITOR_CAP_STOLEN_FACT_ID));
  assert.equal(sim.isObjectiveComplete(JANITOR_TASK_IDS.stealCap), true);

  // Once he stands back up, he chases bareheaded, shoos the goose, and puts his cap back on.
  const chaseEvents = runUntil(sim, () => sim.world.janitor?.capOff !== true, 3000);
  assert.ok(chaseEvents.some((event) => event.type === "goose-shooed"));
  assert.ok(chaseEvents.some((event) => event.type === "janitor-cap-recovered"));
  assert.equal(sim.world.entities.some((entity) => entity.tags.includes("janitor-cap")), false);
});

test("dumping beer from the fermentation tank brings the janitor over to put out the wet floor sign", () => {
  const signTarget = at(-8, -4.3);
  const sim = new Simulation(prankRules({
    spawn: at(-10, -3.7),
    wetSignAt: at(-4, -3.5),
    beerSignTarget: signTarget,
    withTank: true,
  }));

  // Pop the loose fence bar and open the beer spigot.
  runUntil(sim, () => sim.world.breweryTank?.barDetached === true, 200, { ...idle, interactHeld: true });
  sim.setPlayerTransform(at(-10, -2.1), Math.PI);
  sim.advance(FIXED_STEP, { ...idle, interactPressed: true });
  assert.equal(sim.world.breweryTank?.spigotOpened, true);

  // Move the goose out of the way and watch the janitor fetch the wet floor sign and set it beside the puddle.
  sim.setPlayerTransform(at(35, 0), 0);
  const events = runUntil(sim, () => sim.world.janitor?.beerSignPlaced === true, 3000);
  assert.ok(events.some((event) => event.type === "wet-floor-sign-placed"));
  assert.ok(sim.world.durableFacts.includes(JANITOR_WET_SIGN_FACT_ID));
  assert.equal(sim.isObjectiveComplete(JANITOR_TASK_IDS.wetFloorSign), true);
  const sign = sim.world.entities.find((entity) => entity.id === "wet-sign")!;
  assert.equal(sign.holderId, undefined);
  assert.ok(Math.hypot(sign.position.x - signTarget.x, sign.position.z - signTarget.z) < 0.25);
});

test("janitor gives up chasing if the goose keeps running away, then resumes his cleanup route", () => {
  const base = prankRules({ spawn: at(2, 0) });
  const sim = new Simulation({
    ...base,
    janitor: {
      ...base.janitor!,
      cleanup: { ...base.janitor!.cleanup!, shooRadius: 3.5, jogSpeed: 2.5 },
    },
  });
  runUntil(sim, () => sim.world.janitor?.activity === "chasing-goose");
  // Keep sprinting away (in +Z, clear of the splash pad) so he cannot catch up.
  const events = runUntil(sim, () => sim.world.janitor?.activity !== "chasing-goose", 400, { ...idle, moveZ: 1, hurry: true });
  assert.equal(events.some((event) => event.type === "goose-shooed"), false, "janitor should give up before shooing a fleeing goose");
  assert.equal(sim.world.janitor?.activity, "reacting");
  runUntil(sim, () => sim.world.janitor?.activity === "walking-to-trash" || sim.world.janitor?.activity === "returning", 400, idle);
});

test("janitor avoids the splash pad when it is on and never gets stuck re-soaking after being splashed", () => {
  // 1. Walking past an active splash pad skirts cleanly around it without getting soaked.
  const walkPast = new Simulation(prankRules({ spawn: at(40, 0), padActive: true }));
  const patrolEvents = runUntil(walkPast, () => walkPast.world.entities.find((e) => e.id === "trash-b")?.serviceCount === 1, 1200);
  assert.equal(patrolEvents.some((event) => event.type === "janitor-soaked"), false);

  // 2. After being soaked while inspecting, he walks off onto dry paving, recovers his cap, and does not re-soak.
  const soaked = new Simulation(prankRules({ spawn: at(16, 0) }));
  soaked.advance(FIXED_STEP, { ...idle, interactPressed: true });
  runUntil(soaked, () => soaked.world.janitor?.activity === "inspecting");
  soaked.advance(FIXED_STEP, { ...idle, interactPressed: true });
  runUntil(soaked, () => soaked.world.janitor?.activity === "soaked");
  // Move goose away and verify he exits the pad, gets his cap back, and resumes work with only ONE soak event.
  soaked.setPlayerTransform(at(40, 0), 0);
  const afterEvents = runUntil(soaked, () => soaked.world.janitor?.capOff !== true && soaked.world.janitor?.activity !== "soaked", 1200);
  assert.equal(afterEvents.some((event) => event.type === "janitor-soaked"), false, "janitor must not get stuck re-soaking on the pad");
  const pad = soaked.world.entities.find((e) => e.id === "pad")!;
  const jPos = soaked.world.janitor!.position;
  assert.ok(Math.hypot(jPos.x - pad.position.x, jPos.z - pad.position.z) > 3.5, "janitor should exit onto dry paving");

  // 3. In the real Old Town Square layout, the janitor walks his full bin lap without entering the active splash pad.
  const plaza = getWorldArea(CANONICAL_WORLD_LAYOUT, CENTRAL_PLAZA_AREA_ID);
  const realSim = new Simulation(createCentralPlazaRules(plaza, CANONICAL_WORLD_LAYOUT.transitions));
  realSim.setPlayerTransform(at(-22, 20.25), 0);
  const realEvents = runUntil(realSim, () => realSim.world.janitor?.cleanupPhase === "litter", 4500);
  assert.equal(realEvents.some((event) => event.type === "janitor-soaked"), false, "janitor must not walk into the active splash pad on normal rounds");
});


