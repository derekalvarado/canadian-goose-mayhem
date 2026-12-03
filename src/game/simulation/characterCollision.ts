import type { Position } from "./Simulation.ts";

/**
 * Shared ground-plane body sizes (metres) used so characters bump and slide
 * past one another instead of clipping through each other.
 */
export const CHARACTER_RADIUS = {
  goose: 0.32,
  splashKid: 0.32,
  janitor: 0.46,
  adult: 0.46,
  cafeAdult: 0.38,
  dog: 0.28,
} as const;

/** Relative push resistance; 0 means immovable (seated people, stationary dogs). */
export const CHARACTER_MASS = {
  pinned: 0,
  gooseMoving: 1,
  gooseStanding: 20,
  splashKidMoving: 2.5,
  splashKidStanding: 20,
  adultMoving: 6,
  adultStanding: 50,
} as const;

/** Characters further apart vertically than this (e.g. stage vs ground) pass freely. */
const VERTICAL_CLEARANCE = 0.55;
/** Passes per tick so multi-character crowds and wall-pinned pairs settle cleanly. */
const SOLVER_ITERATIONS = 4;
/** Right-hand sidestep factor so characters arc smoothly around each other instead of stalling or bulldozing. */
const PASS_BY_TANGENT = 1.0;
const MAX_TANGENT_STEP = 0.09;
const SIDE_PROBE_DISTANCE = 0.85;
/** How far ahead a walking character looks to start curving around someone in their path. */
const STEER_LOOKAHEAD = 2.8;
/** Extra lateral breathing room beyond touching radii when steering around someone. */
const STEER_MARGIN = 0.45;
/** Small deadband around dead-ahead where both walkers consistently pass on the right. */
const STEER_HEAD_ON_BAND = 0.05;
const EPSILON = 1e-5;

export interface AvoidanceObstacle {
  readonly id: string;
  readonly position: Readonly<Position>;
  readonly radius: number;
}

export interface CharacterBody {
  readonly id: string;
  readonly position: Position;
  readonly radius: number;
  /** 0 = pinned/immovable; larger values yield less when pushed. */
  readonly mass: number;
  /** True when this character is walking/moving this tick. */
  readonly moving: boolean;
  /** Optional world-collision clamp so separation never pushes someone into a wall. */
  readonly resolve?: (current: Readonly<Position>, proposed: Readonly<Position>, output: Position) => void;
}

/** Stable fallback direction when two characters occupy the exact same point. */
function fallbackDirection(leftId: string, rightId: string): { x: number; z: number } {
  let hash = 2166136261;
  const key = `${leftId}|${rightId}`;
  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 16777619);
  }
  const angle = ((hash >>> 0) / 4294967296) * Math.PI * 2;
  return { x: Math.cos(angle), z: Math.sin(angle) };
}

function displace(body: CharacterBody, dx: number, dz: number): { dx: number; dz: number } {
  if (Math.abs(dx) < 1e-9 && Math.abs(dz) < 1e-9) return { dx: 0, dz: 0 };
  const startX = body.position.x;
  const startZ = body.position.z;
  const proposed: Position = { x: startX + dx, y: body.position.y, z: startZ + dz };
  if (body.resolve) {
    const resolved: Position = { ...body.position };
    body.resolve(body.position, proposed, resolved);
    body.position.x = resolved.x;
    body.position.y = resolved.y;
    body.position.z = resolved.z;
  } else {
    body.position.x = proposed.x;
    body.position.z = proposed.z;
  }
  return { dx: body.position.x - startX, dz: body.position.z - startZ };
}

/**
 * Prefers passing on the right (+1), but switches to the left (-1) when a nearby
 * wall blocks the right-hand side for the primary mover so nobody ping-pongs
 * against a wall beside another character.
 */
function chooseTangentSign(a: CharacterBody, b: CharacterBody, tx: number, tz: number, shareA: number): number {
  const probeClear = (body: CharacterBody, dirX: number, dirZ: number): number => {
    if (!body.resolve) return SIDE_PROBE_DISTANCE;
    const out: Position = { ...body.position };
    body.resolve(body.position, { x: body.position.x + dirX * SIDE_PROBE_DISTANCE, y: body.position.y, z: body.position.z + dirZ * SIDE_PROBE_DISTANCE }, out);
    return (out.x - body.position.x) * dirX + (out.z - body.position.z) * dirZ;
  };
  const shareB = 1 - shareA;
  const rightClear = shareB * probeClear(b, tx, tz) + shareA * probeClear(a, -tx, -tz);
  if (rightClear >= SIDE_PROBE_DISTANCE * 0.85) return 1;
  const leftClear = shareB * probeClear(b, -tx, -tz) + shareA * probeClear(a, tx, tz);
  return leftClear > rightClear + 0.02 ? -1 : 1;
}

/**
 * Separates overlapping characters in the XZ plane using deterministic,
 * mass-weighted positional projection. Pinned bodies never move; wall-blocked
 * bodies transfer any remaining overlap to the other character.
 */
export function resolveCharacterCollisions(bodies: readonly CharacterBody[]): void {
  const count = bodies.length;
  if (count < 2) return;

  for (let iteration = 0; iteration < SOLVER_ITERATIONS; iteration += 1) {
    let anyOverlap = false;

    for (let i = 0; i < count - 1; i += 1) {
      const a = bodies[i];
      const invA = a.mass > 0 ? 1 / a.mass : 0;

      for (let j = i + 1; j < count; j += 1) {
        const b = bodies[j];
        const invB = b.mass > 0 ? 1 / b.mass : 0;
        const invTotal = invA + invB;
        if (invTotal === 0) continue;
        if (Math.abs(a.position.y - b.position.y) >= VERTICAL_CLEARANCE) continue;

        const minDistance = a.radius + b.radius;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distanceSq = dx * dx + dz * dz;
        if (distanceSq >= minDistance * minDistance - 1e-9) continue;

        anyOverlap = true;
        const distance = Math.sqrt(distanceSq);
        let nx: number;
        let nz: number;
        if (distance > EPSILON) {
          nx = dx / distance;
          nz = dz / distance;
        } else {
          const fallback = fallbackDirection(a.id, b.id);
          nx = fallback.x;
          nz = fallback.z;
        }

        const overlap = minDistance - distance;
        const shareA = invA / invTotal;

        // When a walking character meets another movable character, add a sidestep
        // on the first pass so head-on approaches arc around each other instead of stalling or bulldozing.
        const tangent = iteration === 0 && invA > 0 && invB > 0 && (a.moving || b.moving)
          ? Math.min(MAX_TANGENT_STEP, overlap * PASS_BY_TANGENT)
          : 0;
        const side = tangent > 0 ? chooseTangentSign(a, b, -nz, nx, shareA) : 1;
        const tnx = -nz * side;
        const tnz = nx * side;
        const tx = tnx * tangent;
        const tz = tnz * tangent;

        let resolvedAlongNormal = 0;
        let resolvedTangent = 0;
        if (invA > 0) {
          const pushA = overlap * shareA;
          const movedA = displace(a, -nx * pushA - tx * shareA, -nz * pushA - tz * shareA);
          resolvedAlongNormal += -(movedA.dx * nx + movedA.dz * nz);
          resolvedTangent += -(movedA.dx * tnx + movedA.dz * tnz);
        }

        const remainingForB = Math.max(0, overlap - resolvedAlongNormal);
        const remainingTangent = Math.max(0, tangent - resolvedTangent);
        if (invB > 0 && (remainingForB > 1e-7 || remainingTangent > 1e-7)) {
          const movedB = displace(b, nx * remainingForB + tnx * remainingTangent, nz * remainingForB + tnz * remainingTangent);
          resolvedAlongNormal += movedB.dx * nx + movedB.dz * nz;
        }

        // If B was pinned against a wall, let A absorb whatever overlap remains.
        const leftoverForA = Math.max(0, overlap - resolvedAlongNormal);
        if (invA > 0 && leftoverForA > 1e-7) {
          displace(a, -nx * leftoverForA, -nz * leftoverForA);
        }
      }
    }

    if (!anyOverlap) break;
  }
}

/**
 * Bends a walking character's desired unit direction `(goalX, goalZ)` smoothly
 * around other characters ahead so people curve past each other before colliding
 * face-to-face. Prefers passing on the right when head-on, and flips to the open
 * side when a nearby wall blocks the preferred side.
 */
export function steerAroundCharacters(
  selfId: string,
  position: Readonly<Position>,
  selfRadius: number,
  goalX: number,
  goalZ: number,
  obstacles: readonly AvoidanceObstacle[],
  options?: Readonly<{
    ignoreId?: string;
    goalDistance?: number;
    resolve?: CharacterBody["resolve"];
  }>,
): { x: number; z: number } {
  if (obstacles.length === 0) return { x: goalX, z: goalZ };

  const rightX = -goalZ;
  const rightZ = goalX;
  const ignoreId = options?.ignoreId;
  const goalDistance = options?.goalDistance ?? Infinity;
  // Fade proactive steering out smoothly near a final destination so characters can
  // still reach a chair, counter, or prop next to someone (hard separation still prevents clipping).
  const arrivalFade = goalDistance < 1.5 ? Math.max(0, (goalDistance - 0.85) / 0.65) : 1;
  if (arrivalFade <= 1e-4) return { x: goalX, z: goalZ };
  const resolve = options?.resolve;

  const probeSide = (dirX: number, dirZ: number): number => {
    if (!resolve) return SIDE_PROBE_DISTANCE;
    const out: Position = { ...position };
    resolve(
      position,
      { x: position.x + dirX * SIDE_PROBE_DISTANCE, y: position.y, z: position.z + dirZ * SIDE_PROBE_DISTANCE },
      out,
    );
    return (out.x - position.x) * dirX + (out.z - position.z) * dirZ;
  };

  let lateralPush = 0;
  for (const other of obstacles) {
    if (other.id === selfId || other.id === ignoreId) continue;
    if (Math.abs(other.position.y - position.y) >= VERTICAL_CLEARANCE) continue;

    const rx = other.position.x - position.x;
    const rz = other.position.z - position.z;
    const forward = rx * goalX + rz * goalZ;
    if (forward <= -0.1 || forward >= STEER_LOOKAHEAD) continue;
    // Ignore someone standing well behind our destination.
    if (forward > goalDistance + 0.35) continue;
    // Already overlapping: let hard separation resolve contact cleanly without fighting it.
    if (rx * rx + rz * rz < (selfRadius + other.radius) ** 2) continue;

    const lateral = rx * rightX + rz * rightZ;
    const clearance = selfRadius + other.radius + STEER_MARGIN;
    if (Math.abs(lateral) >= clearance) continue;

    // Pass on the right when dead-ahead; otherwise steer away from whichever side the obstacle is on.
    let side = Math.abs(lateral) <= STEER_HEAD_ON_BAND ? 1 : lateral > 0 ? -1 : 1;
    if (resolve) {
      const chosenClear = probeSide(rightX * side, rightZ * side);
      if (chosenClear < SIDE_PROBE_DISTANCE * 0.8) {
        const otherClear = probeSide(-rightX * side, -rightZ * side);
        if (otherClear > chosenClear + 0.08) side = -side;
      }
    }

    const longitudinal = 1 - Math.max(0, forward) / STEER_LOOKAHEAD;
    const intrusion = (clearance - Math.abs(lateral)) / clearance;
    const strength = longitudinal * (0.45 + 0.95 * intrusion) * arrivalFade;
    lateralPush += side * strength;
  }

  if (Math.abs(lateralPush) < 1e-4) return { x: goalX, z: goalZ };

  // Cap lateral deflection (~52 deg max) so the character arcs smoothly around while keeping brisk forward progress.
  const clampedLateral = Math.max(-1.25, Math.min(1.25, lateralPush));
  const sx = goalX + rightX * clampedLateral;
  const sz = goalZ + rightZ * clampedLateral;
  const length = Math.hypot(sx, sz);
  if (length < EPSILON) return { x: goalX, z: goalZ };
  return { x: sx / length, z: sz / length };
}
