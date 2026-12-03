import assert from "node:assert/strict";
import test from "node:test";
import { CANONICAL_WORLD_LAYOUT, CENTRAL_PLAZA_AREA_ID, COFFEE_SHOP_AREA_ID, getWorldArea } from "../src/game/worldLayout.ts";
import { createWorldRules } from "../src/game/worldLevel.ts";
import { FIXED_STEP, Simulation, type PlayerCommand, type Position, type WorldRules } from "../src/game/simulation/Simulation.ts";
import { CHARACTER_MASS, CHARACTER_RADIUS, resolveCharacterCollisions, type CharacterBody } from "../src/game/simulation/characterCollision.ts";

const idle: PlayerCommand = { moveX: 0, moveZ: 0, hurry: false, honkPressed: false };
const openMovement: WorldRules["resolveMovement"] = (_current, proposed, output) => { Object.assign(output, proposed); };
const distance2d = (a: Readonly<Position>, b: Readonly<Position>) => Math.hypot(a.x - b.x, a.z - b.z);

test("neither goose can walk through the other in two-player play", () => {
  const simulation = new Simulation({ spawn: { x: -1, y: 0, z: 0 }, spawnHeading: 0, objectives: [], resolveMovement: openMovement });
  simulation.enableSecondPlayer({ x: 1, y: 0, z: 0 }, 0);
  const minDistance = CHARACTER_RADIUS.goose * 2 - 0.02;

  for (let tick = 0; tick < 120; tick += 1) {
    simulation.advancePlayers(FIXED_STEP, { ...idle, moveX: 1, hurry: true }, { ...idle, moveX: -1, hurry: true });
    assert.ok(distance2d(simulation.player.position, simulation.secondaryPlayer!.position) >= minDistance,
      "head-on geese must not clip into each other");
  }
});

test("a walking goose slides around a standing person instead of passing through them", () => {
  const rules: WorldRules = {
    spawn: { x: 0, y: 0, z: 2 },
    spawnHeading: 0,
    objectives: [],
    resolveMovement: openMovement,
    entities: [{ id: "pad", label: "Pad", position: { x: 20, y: 0, z: 20 }, active: true }],
    janitor: {
      id: "janitor",
      position: { x: 0, y: 0, z: 0 },
      heading: 0,
      guardPosition: { x: 0, y: 0, z: 0 },
      investigationPosition: { x: 20, y: 0, z: 20 },
      observedTargetId: "pad",
      walkSpeed: 1.8,
      guardRadius: 0.1,
      noticeRadius: 5,
      inspectSeconds: 1,
      scratchSeconds: 1,
      shooSeconds: 0.5,
    },
  };
  const simulation = new Simulation(rules);
  const minDistance = CHARACTER_RADIUS.goose + CHARACTER_RADIUS.janitor - 0.02;

  for (let tick = 0; tick < 120; tick += 1) {
    simulation.advance(FIXED_STEP, { ...idle, moveZ: -1, hurry: true });
    assert.ok(distance2d(simulation.player.position, simulation.world.janitor!.position) >= minDistance,
      "goose must stay outside the janitor's body");
  }
});

test("a seated person stays in their seat and blocks a goose walking into them", () => {
  const seat = { x: 0, y: 0, z: 0 };
  const bodies: CharacterBody[] = [
    { id: "seated", position: { ...seat }, radius: CHARACTER_RADIUS.adult, mass: CHARACTER_MASS.pinned, moving: false },
    { id: "goose", position: { x: 0.2, y: 0, z: 0 }, radius: CHARACTER_RADIUS.goose, mass: CHARACTER_MASS.gooseMoving, moving: true },
  ];
  resolveCharacterCollisions(bodies);
  assert.deepEqual(bodies[0].position, seat, "pinned seated person must not move");
  assert.ok(distance2d(bodies[0].position, bodies[1].position) >= CHARACTER_RADIUS.adult + CHARACTER_RADIUS.goose - 1e-4);
});

test("a wall-pinned goose is never pushed through a wall; the walking person absorbs the remaining separation", () => {
  const wallX = 0;
  const clampRightOfWall: CharacterBody["resolve"] = (_current, proposed, output) => {
    Object.assign(output, { x: Math.max(wallX, proposed.x), y: proposed.y, z: proposed.z });
  };
  const bodies: CharacterBody[] = [
    { id: "goose", position: { x: wallX, y: 0, z: 0 }, radius: CHARACTER_RADIUS.goose, mass: CHARACTER_MASS.gooseMoving, moving: false, resolve: clampRightOfWall },
    { id: "walker", position: { x: 0.2, y: 0, z: 0 }, radius: CHARACTER_RADIUS.adult, mass: CHARACTER_MASS.adultMoving, moving: true, resolve: clampRightOfWall },
  ];
  resolveCharacterCollisions(bodies);
  assert.ok(bodies[0].position.x >= wallX - 1e-6, "goose must stay out of the wall");
  assert.ok(distance2d(bodies[0].position, bodies[1].position) >= CHARACTER_RADIUS.goose + CHARACTER_RADIUS.adult - 1e-3,
    "walker must absorb the remaining overlap when the goose is against a wall");
});

test("two walking splash kids crossing head-on slip past each other without clipping or stalling", () => {
  const rules: WorldRules = {
    spawn: { x: 0, y: 0, z: 10 },
    spawnHeading: 0,
    objectives: [],
    resolveMovement: openMovement,
    entities: [{ id: "pad", label: "Pad", position: { x: 0, y: 0, z: 0 }, active: true }],
    splashKids: [
      {
        id: "kid-left", position: { x: -2, y: 0, z: 0 }, heading: 0, observedTargetId: "pad",
        playRoute: [{ x: 2, y: 0, z: 0 }, { x: -2, y: 0, z: 0 }], retreatPositions: [{ x: -5, y: 0, z: 0 }],
        playSpeed: 1.8, fleeSpeed: 2.6, threatRadius: 2, disappointedSeconds: 1, crySeconds: 1,
      },
      {
        id: "kid-right", position: { x: 2, y: 0, z: 0 }, heading: 0, observedTargetId: "pad",
        playRoute: [{ x: -2, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }], retreatPositions: [{ x: 5, y: 0, z: 0 }],
        playSpeed: 1.8, fleeSpeed: 2.6, threatRadius: 2, disappointedSeconds: 1, crySeconds: 1,
      },
    ],
  };
  const simulation = new Simulation(rules);
  const minDistance = CHARACTER_RADIUS.splashKid * 2 - 0.02;
  let crossed = false;

  for (let tick = 0; tick < 240; tick += 1) {
    simulation.advance(FIXED_STEP, idle);
    const [left, right] = simulation.world.splashKids;
    assert.ok(distance2d(left.position, right.position) >= minDistance, "kids must not clip while passing");
    if (left.position.x > 0.5 && right.position.x < -0.5) crossed = true;
  }
  assert.equal(crossed, true, "head-on kids must smoothly pass each other instead of deadlocking");
});

test("walking characters curve around each other before colliding face-to-face", () => {
  const rules: WorldRules = {
    spawn: { x: 0, y: 0, z: 10 },
    spawnHeading: 0,
    objectives: [],
    resolveMovement: openMovement,
    entities: [{ id: "pad", label: "Pad", position: { x: 0, y: 0, z: 0 }, active: true }],
    splashKids: [
      {
        id: "kid-west", position: { x: -3, y: 0, z: 0 }, heading: 0, observedTargetId: "pad",
        playRoute: [{ x: 3, y: 0, z: 0 }, { x: -3, y: 0, z: 0 }], retreatPositions: [{ x: -5, y: 0, z: 0 }],
        playSpeed: 1.6, fleeSpeed: 2.6, threatRadius: 2, disappointedSeconds: 1, crySeconds: 1,
      },
      {
        id: "kid-east", position: { x: 3, y: 0, z: 0 }, heading: 0, observedTargetId: "pad",
        playRoute: [{ x: -3, y: 0, z: 0 }, { x: 3, y: 0, z: 0 }], retreatPositions: [{ x: 5, y: 0, z: 0 }],
        playSpeed: 1.6, fleeSpeed: 2.6, threatRadius: 2, disappointedSeconds: 1, crySeconds: 1,
      },
    ],
  };
  const simulation = new Simulation(rules);
  let minSeen = Infinity;
  let maxLateralOffset = 0;

  for (let tick = 0; tick < 240; tick += 1) {
    simulation.advance(FIXED_STEP, idle);
    const [west, east] = simulation.world.splashKids;
    minSeen = Math.min(minSeen, distance2d(west.position, east.position));
    maxLateralOffset = Math.max(maxLateralOffset, Math.abs(west.position.z), Math.abs(east.position.z));
  }
  // They should veer sideways early and pass with breathing room beyond mere touching radii.
  assert.ok(maxLateralOffset > 0.3, `expected early lateral arc around each other, got ${maxLateralOffset.toFixed(3)}m`);
  assert.ok(minSeen > CHARACTER_RADIUS.splashKid * 2 + 0.05,
    `expected proactive passing clearance, got minimum distance ${minSeen.toFixed(3)}m`);
});

test("characters separated vertically (such as stage vs ground) do not block each other", () => {
  const bodies: CharacterBody[] = [
    { id: "stage-musician", position: { x: 0, y: 0.61, z: 0 }, radius: CHARACTER_RADIUS.adult, mass: CHARACTER_MASS.adultStanding, moving: false },
    { id: "ground-goose", position: { x: 0, y: 0, z: 0 }, radius: CHARACTER_RADIUS.goose, mass: CHARACTER_MASS.gooseMoving, moving: true },
  ];
  resolveCharacterCollisions(bodies);
  assert.deepEqual(bodies[0].position, { x: 0, y: 0.61, z: 0 });
  assert.deepEqual(bodies[1].position, { x: 0, y: 0, z: 0 });
});

test("live characters in the square and coffee shop stay separated during routine play", () => {
  for (const areaId of [CENTRAL_PLAZA_AREA_ID, COFFEE_SHOP_AREA_ID]) {
    const area = getWorldArea(CANONICAL_WORLD_LAYOUT, areaId);
    const simulation = new Simulation(createWorldRules(area, CANONICAL_WORLD_LAYOUT.transitions));

    for (let tick = 0; tick < 60 * 30; tick += 1) {
      simulation.advance(FIXED_STEP, idle);
      const world = simulation.world;
      const active: { id: string; position: Readonly<Position>; radius: number }[] = [
        { id: world.player.id, position: world.player.position, radius: CHARACTER_RADIUS.goose },
        ...(world.janitor ? [{ id: world.janitor.id, position: world.janitor.position, radius: CHARACTER_RADIUS.janitor }] : []),
        ...world.splashKids.map((kid) => ({ id: kid.id, position: kid.position, radius: CHARACTER_RADIUS.splashKid })),
        ...world.cafePeople.filter((p) => p.activity !== "away").map((p) => ({ id: p.id, position: p.position, radius: CHARACTER_RADIUS.cafeAdult })),
        ...(world.townsfolk ?? []).filter((p) => !p.hidden).map((p) => ({ id: p.id, position: p.position, radius: CHARACTER_RADIUS.adult })),
        ...(world.dogs ?? []).map((d) => ({ id: d.id, position: d.position, radius: CHARACTER_RADIUS.dog })),
        ...(world.musician ? [{ id: world.musician.id, position: world.musician.position, radius: CHARACTER_RADIUS.adult }] : []),
      ];

      for (let i = 0; i < active.length - 1; i += 1) {
        for (let j = i + 1; j < active.length; j += 1) {
          const a = active[i];
          const b = active[j];
          if (Math.abs(a.position.y - b.position.y) >= 0.55) continue;
          const minDistance = a.radius + b.radius - 0.04;
          const actual = distance2d(a.position, b.position);
          assert.ok(actual >= minDistance, `${areaId} tick ${tick}: ${a.id} and ${b.id} overlapped (${actual.toFixed(3)}m < ${minDistance.toFixed(3)}m)`);
        }
      }
    }
  }
});

test("an idle goose in the square does not trap townsfolk in a step-back and re-bump loop", () => {
  const area = getWorldArea(CANONICAL_WORLD_LAYOUT, CENTRAL_PLAZA_AREA_ID);
  const simulation = new Simulation(createWorldRules(area, CANONICAL_WORLD_LAYOUT.transitions));
  const stepBackCount = new Map<string, number>();
  const prevActivity = new Map<string, string>();

  for (let tick = 0; tick < 60 * 60; tick += 1) {
    simulation.advance(FIXED_STEP, idle);
    for (const person of simulation.world.townsfolk ?? []) {
      const prev = prevActivity.get(person.id);
      if (person.activity === "stepping-back" && prev !== "stepping-back") {
        stepBackCount.set(person.id, (stepBackCount.get(person.id) ?? 0) + 1);
      }
      prevActivity.set(person.id, person.activity);
    }
  }

  for (const [id, count] of stepBackCount) {
    assert.ok(count <= 2, `${id} repeatedly stepped back from the idle goose (${count} times)`);
  }
});
