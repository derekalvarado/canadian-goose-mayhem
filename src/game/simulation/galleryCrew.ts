import type { EntityTag, GameplayEvent, PlacementSurface, Position } from "./Simulation.ts";
import { CHARACTER_MASS, CHARACTER_RADIUS, steerAroundCharacters, type AvoidanceObstacle, type CharacterBody } from "./characterCollision.ts";
import { graphLinks, routeOverGraph, seeded, type TownGraph } from "./townsfolk.ts";

/**
 * People inside Trimble Court Artisans: one co-op shopkeeper who minds the
 * checkout counter, answers the brass desk bell, and puts dropped or stolen
 * artwork back on its pedestal; plus browsing visitors who wander between
 * pedestals and will happily applaud whatever oddity the goose exhibits.
 */

export const GALLERY_BELL_ANSWERED_FACT_ID = "gallery.bell-answered";
export const GALLERY_REDECORATED_FACT_ID = "gallery.redecorated";
export const GALLERY_CRITIC_FOOLED_FACT_ID = "gallery.critic-fooled";
export const GALLERY_MASTERPIECE_BROKEN_FACT_ID = "gallery.masterpiece-broken";

export type GalleryRole = "shopkeeper" | "browser";
export type GalleryActivity =
  | "idle"
  | "walking"
  | "answering-bell"
  | "greeting"
  | "admiring"
  | "clapping"
  | "chasing"
  | "retrieving"
  | "returning-art"
  | "shooing"
  | "startled";

export interface GalleryEntity {
  readonly id: string;
  readonly position: Readonly<Position>;
  readonly homePosition: Readonly<Position>;
  readonly holderId?: string;
  readonly containedBy?: string;
  readonly restingOn?: string;
  readonly restingKind?: PlacementSurface["kind"];
  readonly tags: readonly EntityTag[];
  readonly active?: boolean;
}

export interface GalleryGoose {
  readonly id: "goose" | "goose-2";
  readonly position: Readonly<Position>;
  readonly heldEntityId?: string;
  readonly startling: boolean;
}

export interface GalleryWorld {
  readonly geese: readonly GalleryGoose[];
  entity(id: string): GalleryEntity | undefined;
  entities(): readonly GalleryEntity[];
  acquire(entityId: string, actorId: string): boolean;
  place(entityId: string, actorId: string, at: Readonly<Position>, heading: number): boolean;
  setActive(entityId: string, active: boolean, actorId: string): void;
  pushGoose(actorId: string, from: Readonly<Position>, playerId?: "goose" | "goose-2"): void;
  recordFact(factId: string): void;
  emit(event: GameplayEvent): void;
}

export interface GallerySpot {
  readonly position: Readonly<Position>;
  readonly heading: number;
}

export interface GalleryPedestalSpot {
  readonly surfaceId: string;
  readonly approach: Readonly<Position>;
  readonly heading: number;
}

export interface ShopkeeperDefinition {
  readonly id: string;
  readonly look: string;
  readonly position: Readonly<Position>;
  readonly heading: number;
  readonly counterSpot: GallerySpot;
  readonly walkSpeed: number;
  readonly jogSpeed: number;
  readonly noticeRadius: number;
  readonly shooReach: number;
  readonly chaseSeconds: number;
  readonly counterSeconds: number;
  readonly patrolSeconds: number;
  readonly greetSeconds: number;
  readonly shooSeconds: number;
  readonly startleRadius: number;
  readonly startleSeconds: number;
  /** Front door point: when the masterpiece is broken, the horrified shopkeeper herds the goose out. */
  readonly exitPoint?: Readonly<Position>;
  readonly evictSeconds?: number;
}

export interface BrowserDefinition {
  readonly id: string;
  readonly look: string;
  readonly position: Readonly<Position>;
  readonly heading: number;
  readonly walkSpeed: number;
  readonly admireSeconds: Readonly<{ min: number; max: number }>;
  readonly startleRadius: number;
  readonly startleSeconds: number;
  /** Front door point: when the masterpiece is broken, the horrified shopkeeper herds the goose out. */
  readonly exitPoint?: Readonly<Position>;
  readonly evictSeconds?: number;
}

export interface GalleryCrewDefinition {
  readonly shopkeeper?: ShopkeeperDefinition;
  readonly browsers: readonly BrowserDefinition[];
  readonly pedestals: readonly GalleryPedestalSpot[];
  readonly homePedestals: Readonly<Record<string, string>>;
  readonly graph: TownGraph;
  canPass(a: Readonly<Position>, b: Readonly<Position>): boolean;
}

export interface GalleryPersonState {
  readonly id: string;
  readonly role: GalleryRole;
  readonly look: string;
  readonly position: Readonly<Position>;
  readonly heading: number;
  readonly activity: GalleryActivity;
  readonly activitySecondsRemaining: number;
  readonly moving: boolean;
  readonly heldEntityId?: string;
}

interface MutableShopkeeper {
  readonly definition: ShopkeeperDefinition;
  readonly position: Position;
  heading: number;
  activity: GalleryActivity;
  timer: number;
  moving: boolean;
  heldEntityId?: string;
  targetEntityId?: string;
  targetGooseId?: "goose" | "goose-2";
  chaseRemaining: number;
  path: Position[];
  patrolIndex: number;
  atCounter: boolean;
  startleCooldown: number;
  shooCooldown: number;
  stuckSeconds: number;
  lastProgressPos: Position;
  evicting: boolean;
  evictRemaining: number;
  evictedMasterpiece: boolean;
}

interface MutableBrowser {
  readonly definition: BrowserDefinition;
  readonly position: Position;
  heading: number;
  activity: GalleryActivity;
  timer: number;
  moving: boolean;
  path: Position[];
  pedestalIndex: number;
  startleCooldown: number;
  random: () => number;
  stuckSeconds: number;
  lastProgressPos: Position;
}

const ARRIVE = 0.08;
const PLACE_REACH = 1.65;
const PICKUP_REACH = 0.95;
const DISPLACED_THRESHOLD = 0.45;
/** Personal-space buffer around occupied smart spots so characters spread across the shop. */
const SPOT_BUFFER_RADIUS = 2.6;
const distance2d = (a: Readonly<Position>, b: Readonly<Position>): number => Math.hypot(a.x - b.x, a.z - b.z);
const headingTo = (from: Readonly<Position>, to: Readonly<Position>): number => Math.atan2(-(to.x - from.x), -(to.z - from.z));
const isGalleryPiece = (entity: GalleryEntity): boolean => entity.tags.includes("art") || entity.tags.includes("sign");
const isModernArtOddity = (entity: GalleryEntity): boolean => !entity.holderId && !entity.containedBy
  && !entity.tags.includes("art") && !entity.tags.includes("sign");

export class GalleryCrew {
  private readonly definition: GalleryCrewDefinition;
  private readonly links: (readonly [number, number])[][];
  private readonly shopkeeper?: MutableShopkeeper;
  private readonly browsers: MutableBrowser[];

  constructor(definition: GalleryCrewDefinition) {
    this.definition = definition;
    this.links = graphLinks(definition.graph);
    this.shopkeeper = definition.shopkeeper ? {
      definition: definition.shopkeeper,
      position: { ...definition.shopkeeper.position },
      heading: definition.shopkeeper.heading,
      activity: "idle",
      timer: definition.shopkeeper.counterSeconds,
      moving: false,
      chaseRemaining: 0,
      path: [],
      patrolIndex: 0,
      atCounter: true,
      startleCooldown: 0,
      shooCooldown: 0,
      stuckSeconds: 0,
      lastProgressPos: { ...definition.shopkeeper.position },
      evicting: false,
      evictRemaining: 0,
      evictedMasterpiece: false,
    } : undefined;
    this.browsers = definition.browsers.map((browser, index) => ({
      definition: browser,
      position: { ...browser.position },
      heading: browser.heading,
      activity: "admiring",
      timer: browser.admireSeconds.min + (index % 2) * 1.2,
      moving: false,
      path: [],
      pedestalIndex: definition.pedestals.length > 0
        ? Math.floor((index * definition.pedestals.length) / Math.max(1, definition.browsers.length)) % definition.pedestals.length
        : 0,
      startleCooldown: 0,
      random: seeded(browser.id),
      stuckSeconds: 0,
      lastProgressPos: { ...browser.position },
    }));
  }

  reset(): void {
    if (this.shopkeeper) {
      const s = this.shopkeeper;
      Object.assign(s.position, s.definition.position);
      s.heading = s.definition.heading;
      s.activity = "idle";
      s.timer = s.definition.counterSeconds;
      s.moving = false;
      s.heldEntityId = undefined;
      s.targetEntityId = undefined;
      s.targetGooseId = undefined;
      s.chaseRemaining = 0;
      s.path = [];
      s.patrolIndex = 0;
      s.atCounter = true;
      s.startleCooldown = 0;
      s.shooCooldown = 0;
      s.stuckSeconds = 0;
      s.lastProgressPos = { ...s.definition.position };
      s.evicting = false;
      s.evictRemaining = 0;
      s.evictedMasterpiece = false;
    }
    this.browsers.forEach((b, index) => {
      Object.assign(b.position, b.definition.position);
      b.heading = b.definition.heading;
      b.activity = "admiring";
      b.timer = b.definition.admireSeconds.min + (index % 2) * 1.2;
      b.moving = false;
      b.path = [];
      b.pedestalIndex = this.definition.pedestals.length > 0
        ? Math.floor((index * this.definition.pedestals.length) / Math.max(1, this.browsers.length)) % this.definition.pedestals.length
        : 0;
      b.startleCooldown = 0;
      b.random = seeded(b.definition.id);
      b.stuckSeconds = 0;
      b.lastProgressPos = { ...b.definition.position };
    });
  }

  holdsFor(actorId: string, output: Position): boolean {
    const s = this.shopkeeper;
    if (!s || s.definition.id !== actorId) return false;
    output.x = s.position.x - Math.sin(s.heading) * 0.34;
    output.y = s.position.y + 0.96;
    output.z = s.position.z - Math.cos(s.heading) * 0.34;
    return true;
  }

  headingOf(actorId: string): number | undefined {
    return this.shopkeeper?.definition.id === actorId ? this.shopkeeper.heading : undefined;
  }

  onItemTaken(entityId: string, previousHolderId: string): void {
    if (this.shopkeeper?.definition.id === previousHolderId && this.shopkeeper.heldEntityId === entityId) {
      this.shopkeeper.heldEntityId = undefined;
    }
  }

  step(dt: number, world: GalleryWorld, obstacles: readonly AvoidanceObstacle[] = [], resolve?: CharacterBody["resolve"]): void {
    this.checkRedecorated(world);
    this.checkMasterpieceBroken(world);
    if (this.shopkeeper) this.stepShopkeeper(this.shopkeeper, dt, world, obstacles, resolve);
    for (const browser of this.browsers) this.stepBrowser(browser, dt, world, obstacles, resolve);
  }

  snapshot(): GalleryPersonState[] {
    const result: GalleryPersonState[] = [];
    if (this.shopkeeper) {
      const s = this.shopkeeper;
      result.push({
        id: s.definition.id,
        role: "shopkeeper",
        look: s.definition.look,
        position: { ...s.position },
        heading: s.heading,
        activity: s.activity,
        activitySecondsRemaining: s.timer,
        moving: s.moving,
        heldEntityId: s.heldEntityId,
      });
    }
    for (const b of this.browsers) {
      result.push({
        id: b.definition.id,
        role: "browser",
        look: b.definition.look,
        position: { ...b.position },
        heading: b.heading,
        activity: b.activity,
        activitySecondsRemaining: b.timer,
        moving: b.moving,
      });
    }
    return result;
  }

  collisionBodies(resolve?: CharacterBody["resolve"]): CharacterBody[] {
    const bodies: CharacterBody[] = [];
    if (this.shopkeeper) {
      bodies.push({
        id: this.shopkeeper.definition.id,
        position: this.shopkeeper.position,
        radius: CHARACTER_RADIUS.adult,
        mass: this.shopkeeper.moving ? CHARACTER_MASS.adultMoving : CHARACTER_MASS.adultStanding,
        moving: this.shopkeeper.moving,
        resolve,
      });
    }
    for (const b of this.browsers) {
      bodies.push({
        id: b.definition.id,
        position: b.position,
        radius: CHARACTER_RADIUS.adult,
        mass: b.moving ? CHARACTER_MASS.adultMoving : CHARACTER_MASS.adultStanding,
        moving: b.moving,
        resolve,
      });
    }
    return bodies;
  }

  private checkRedecorated(world: GalleryWorld): void {
    const homePedestals = this.definition.homePedestals;
    let movedCount = 0;
    for (const entity of world.entities()) {
      if (!entity.tags.includes("art") || entity.holderId || entity.restingKind !== "table" || !entity.restingOn) continue;
      const home = homePedestals[entity.id];
      if (home && entity.restingOn !== home) movedCount += 1;
    }
    if (movedCount >= 2) world.recordFact(GALLERY_REDECORATED_FACT_ID);
  }

  private checkMasterpieceBroken(world: GalleryWorld): void {
    const broken = world.entities().find((entity) => entity.tags.includes("masterpiece") && entity.active === true);
    if (!broken) return;
    world.recordFact(GALLERY_MASTERPIECE_BROKEN_FACT_ID);
    const s = this.shopkeeper;
    if (!s || s.evictedMasterpiece) return;
    s.evictedMasterpiece = true;
    s.evicting = true;
    s.evictRemaining = s.definition.evictSeconds ?? 18;
    s.targetEntityId = undefined;
    s.path = [];
    s.heading = headingTo(s.position, broken.position);
    s.activity = "startled";
    s.timer = 0.65;
    world.emit({ type: "person-startled", actorId: s.definition.id, position: { ...s.position } });
  }

  private stepShopkeeper(s: MutableShopkeeper, dt: number, world: GalleryWorld, obstacles: readonly AvoidanceObstacle[], resolve?: CharacterBody["resolve"]): void {
    const def = s.definition;
    s.moving = false;
    s.startleCooldown = Math.max(0, s.startleCooldown - dt);
    s.shooCooldown = Math.max(0, s.shooCooldown - dt);
    if (s.heldEntityId && world.entity(s.heldEntityId)?.holderId !== def.id) s.heldEntityId = undefined;

    if (s.activity === "shooing") {
      s.timer = Math.max(0, s.timer - dt);
      if (s.timer <= 0) {
        s.activity = s.evicting ? "chasing" : "idle";
        s.timer = 0.25;
      }
      return;
    }
    if (s.activity === "startled") {
      s.timer = Math.max(0, s.timer - dt);
      if (s.timer <= 0) {
        s.activity = s.evicting ? "chasing" : "idle";
        s.timer = 0.4;
      }
      return;
    }
    if (s.evicting) {
      const target = [...world.geese].sort((a, b) => distance2d(s.position, a.position) - distance2d(s.position, b.position))[0];
      s.evictRemaining = Math.max(0, s.evictRemaining - dt);
      if (!target || s.evictRemaining <= 0) {
        s.evicting = false;
        s.activity = "idle";
        s.timer = 0.8;
        s.path = [];
        return;
      }
      s.activity = "chasing";
      const exit = def.exitPoint;
      // Aim just behind the goose relative to the front door so every shoo drives it out of the shop.
      let pushOrigin: Readonly<Position> = s.position;
      let chaseGoal: Readonly<Position> = target.position;
      if (exit) {
        const toExitX = exit.x - target.position.x;
        const toExitZ = exit.z - target.position.z;
        const dist = Math.hypot(toExitX, toExitZ) || 1;
        pushOrigin = { x: target.position.x - (toExitX / dist) * 0.8, y: target.position.y, z: target.position.z - (toExitZ / dist) * 0.8 };
        chaseGoal = distance2d(s.position, target.position) < 2.2 ? pushOrigin : target.position;
      }
      if (distance2d(s.position, target.position) <= def.shooReach + 0.15 && s.shooCooldown <= 0) {
        s.heading = headingTo(s.position, target.position);
        world.pushGoose(def.id, pushOrigin, target.id);
        s.activity = "shooing";
        s.timer = 0.55;
        s.shooCooldown = 0.85;
        s.evictRemaining = def.evictSeconds ?? 18;
        s.path = [];
        return;
      }
      this.walkAlong(s, chaseGoal, def.jogSpeed * 1.08, dt, obstacles, true, resolve);
      return;
    }
    if (s.activity === "greeting") {
      s.timer = Math.max(0, s.timer - dt);
      if (s.timer <= 0) {
        s.activity = "idle";
        s.timer = def.counterSeconds;
        s.atCounter = true;
      }
      return;
    }

    // Carrying recovered artwork back to its home pedestal or counter.
    if (s.heldEntityId) {
      const held = world.entity(s.heldEntityId);
      if (!held) { s.heldEntityId = undefined; s.activity = "idle"; return; }
      s.activity = "returning-art";
      const goal = this.approachFor(held.homePosition);
      if (distance2d(s.position, held.homePosition) <= PLACE_REACH || this.walkAlong(s, goal, def.walkSpeed, dt, obstacles, false, resolve)) {
        s.heading = headingTo(s.position, held.homePosition);
        world.place(held.id, def.id, held.homePosition, s.heading);
        s.heldEntityId = undefined;
        s.path = [];
        s.activity = "idle";
        s.timer = 0.6;
      }
      return;
    }

    // Check if the brass desk bell is ringing — pulls the shopkeeper back to the counter.
    const ringingBell = world.entities().find((entity) => entity.tags.includes("bell") && entity.active === true);
    if (ringingBell) {
      s.activity = "answering-bell";
      s.targetEntityId = undefined;
      s.targetGooseId = undefined;
      const reached = distance2d(s.position, def.counterSpot.position) <= ARRIVE
        || this.walkAlong(s, def.counterSpot.position, def.walkSpeed * 1.15, dt, obstacles, false, resolve);
      if (reached) {
        s.heading = def.counterSpot.heading;
        s.path = [];
        world.setActive(ringingBell.id, false, def.id);
        world.recordFact(GALLERY_BELL_ANSWERED_FACT_ID);
        s.activity = "greeting";
        s.timer = def.greetSeconds;
        s.atCounter = true;
      }
      return;
    }

    // Startled by a close honk when not mid-chase.
    const startler = s.startleCooldown <= 0
      ? world.geese.find((g) => g.startling && distance2d(s.position, g.position) <= def.startleRadius)
      : undefined;
    if (startler && s.activity !== "chasing") {
      s.heading = headingTo(s.position, startler.position);
      s.activity = "startled";
      s.timer = def.startleSeconds;
      s.startleCooldown = 2.5;
      s.path = [];
      world.emit({ type: "person-startled", actorId: def.id, position: { ...s.position } });
      return;
    }

    // Notice a goose carrying gallery art or the "Do Not Touch" sign.
    const thief = world.geese.find((g) => {
      if (!g.heldEntityId) return false;
      const item = world.entity(g.heldEntityId);
      return item !== undefined && isGalleryPiece(item) && distance2d(s.position, g.position) <= def.noticeRadius;
    });
    if (thief) {
      if (s.activity !== "chasing" || s.targetGooseId !== thief.id) {
        s.activity = "chasing";
        s.targetGooseId = thief.id;
        s.chaseRemaining = def.chaseSeconds;
        s.path = [];
      }
      s.chaseRemaining = Math.max(0, s.chaseRemaining - dt);
      if (distance2d(s.position, thief.position) <= def.shooReach && s.shooCooldown <= 0) {
        s.heading = headingTo(s.position, thief.position);
        world.pushGoose(def.id, s.position, thief.id);
        s.activity = "shooing";
        s.timer = def.shooSeconds;
        s.shooCooldown = 1.4;
        s.path = [];
        return;
      }
      if (s.chaseRemaining > 0) {
        this.walkAlong(s, thief.position, def.jogSpeed, dt, obstacles, true, resolve);
        return;
      }
      s.activity = "idle";
      s.targetGooseId = undefined;
      s.timer = 0.6;
      return;
    }

    // Notice a gallery piece dropped on the floor (not on a pedestal/counter).
    // Once spotted, keep retrieving it even if walking around the counter temporarily increases distance.
    const currentDropped = s.activity === "retrieving" && s.targetEntityId ? world.entity(s.targetEntityId) : undefined;
    const stillDropped = currentDropped && isGalleryPiece(currentDropped) && !currentDropped.holderId
      && !currentDropped.containedBy && currentDropped.restingOn === undefined
      && distance2d(currentDropped.position, currentDropped.homePosition) > DISPLACED_THRESHOLD
      ? currentDropped : undefined;
    const droppedArt = stillDropped ?? world.entities()
      .filter((entity) => isGalleryPiece(entity) && !entity.holderId && !entity.containedBy
        && entity.restingOn === undefined && distance2d(entity.position, entity.homePosition) > DISPLACED_THRESHOLD
        && distance2d(s.position, entity.position) <= def.noticeRadius)
      .sort((a, b) => distance2d(s.position, a.position) - distance2d(s.position, b.position))[0];
    if (droppedArt) {
      if (s.activity !== "retrieving" || s.targetEntityId !== droppedArt.id) {
        s.activity = "retrieving";
        s.targetEntityId = droppedArt.id;
        s.path = [];
      }
      if (distance2d(s.position, droppedArt.position) <= PICKUP_REACH
        || this.walkAlong(s, droppedArt.position, def.walkSpeed, dt, obstacles, false, resolve)) {
        if (world.acquire(droppedArt.id, def.id)) {
          s.heldEntityId = droppedArt.id;
          s.targetEntityId = undefined;
          s.path = [];
          s.activity = "returning-art";
        }
      }
      return;
    }

    // Routine: alternate between minding the checkout counter and patrolling a free pedestal.
    if (s.activity === "walking") {
      const target = s.atCounter
        ? def.counterSpot
        : this.definition.pedestals[s.patrolIndex % Math.max(1, this.definition.pedestals.length)];
      if (!target) { s.activity = "idle"; s.timer = def.counterSeconds; return; }
      const dest = "position" in target ? target.position : target.approach;
      if (this.walkAlong(s, dest, def.walkSpeed, dt, obstacles, false, resolve)) {
        s.heading = target.heading;
        s.path = [];
        s.activity = s.atCounter ? "idle" : "admiring";
        s.timer = s.atCounter ? def.counterSeconds : def.patrolSeconds;
      } else if (s.stuckSeconds > 1.2) {
        s.stuckSeconds = 0;
        s.path = [];
        s.atCounter = !s.atCounter;
        if (!s.atCounter) s.patrolIndex = this.nextFreePedestal(s.patrolIndex, s.definition.id);
      }
      return;
    }

    s.timer = Math.max(0, s.timer - dt);
    if (s.timer <= 0) {
      if (s.atCounter && this.definition.pedestals.length > 0) {
        s.atCounter = false;
        s.patrolIndex = this.nextFreePedestal(s.patrolIndex, s.definition.id);
        s.activity = "walking";
        s.path = [];
      } else {
        s.atCounter = true;
        s.activity = "walking";
        s.path = [];
      }
    }
  }

  private stepBrowser(b: MutableBrowser, dt: number, world: GalleryWorld, obstacles: readonly AvoidanceObstacle[], resolve?: CharacterBody["resolve"]): void {
    const def = b.definition;
    b.moving = false;
    b.startleCooldown = Math.max(0, b.startleCooldown - dt);

    if (b.activity === "startled") {
      b.timer = Math.max(0, b.timer - dt);
      if (b.timer <= 0) {
        this.pickNextPedestal(b);
      }
      return;
    }

    const startler = b.startleCooldown <= 0
      ? world.geese.find((g) => g.startling && distance2d(b.position, g.position) <= def.startleRadius)
      : undefined;
    if (startler) {
      b.heading = headingTo(b.position, startler.position);
      b.activity = "startled";
      b.timer = def.startleSeconds;
      b.startleCooldown = 2.5;
      b.path = [];
      world.emit({ type: "person-startled", actorId: def.id, position: { ...b.position } });
      return;
    }

    const pedestals = this.definition.pedestals;
    if (pedestals.length === 0) { b.activity = "idle"; return; }
    const spot = pedestals[b.pedestalIndex % pedestals.length];

    if (b.activity === "walking") {
      if (this.walkAlong(b, spot.approach, def.walkSpeed, dt, obstacles, false, resolve)) {
        b.heading = spot.heading;
        b.path = [];
        b.activity = "admiring";
        b.timer = def.admireSeconds.min + b.random() * (def.admireSeconds.max - def.admireSeconds.min);
      } else if (b.stuckSeconds > 1.2) {
        // Blocked in a narrow aisle: skip ahead to the next free pedestal instead of jamming.
        b.stuckSeconds = 0;
        this.pickNextPedestal(b);
      }
      return;
    }

    // Admiring the current pedestal — check if the goose put something weird on it!
    const oddity = world.entities().find((entity) => entity.restingOn === spot.surfaceId && isModernArtOddity(entity));
    if (oddity) {
      b.activity = "clapping";
      world.recordFact(GALLERY_CRITIC_FOOLED_FACT_ID);
    } else if (b.activity === "clapping") {
      b.activity = "admiring";
    }

    b.timer = Math.max(0, b.timer - dt);
    if (b.timer <= 0) this.pickNextPedestal(b);
  }

  /** Pedestal indices currently claimed by other gallery people, so nobody crowds the same exhibit. */
  private reservedPedestals(excludeId: string): Set<number> {
    const reserved = new Set<number>();
    if (this.shopkeeper && this.shopkeeper.definition.id !== excludeId
      && !this.shopkeeper.atCounter && (this.shopkeeper.activity === "walking" || this.shopkeeper.activity === "admiring")) {
      reserved.add(this.shopkeeper.patrolIndex);
    }
    for (const other of this.browsers) {
      if (other.definition.id !== excludeId) reserved.add(other.pedestalIndex);
    }
    return reserved;
  }

  /**
   * Spots inside another character's personal-space buffer: both the occupied spot
   * itself, its immediate neighbors on the loop, and any spot within `SPOT_BUFFER_RADIUS`
   * of another gallery person.
   */
  private bufferedPedestals(excludeId: string): Set<number> {
    const count = this.definition.pedestals.length;
    const reserved = this.reservedPedestals(excludeId);
    const buffered = new Set<number>(reserved);
    for (const index of reserved) {
      buffered.add((index + 1) % count);
      buffered.add((index + count - 1) % count);
    }
    const others: Readonly<Position>[] = [];
    if (this.shopkeeper && this.shopkeeper.definition.id !== excludeId) others.push(this.shopkeeper.position);
    for (const other of this.browsers) {
      if (other.definition.id !== excludeId) others.push(other.position);
    }
    for (let i = 0; i < count; i += 1) {
      const spot = this.definition.pedestals[i].approach;
      if (others.some((pos) => distance2d(pos, spot) <= SPOT_BUFFER_RADIUS)) buffered.add(i);
    }
    return buffered;
  }

  /**
   * Picks the next clear smart spot along the one-way invisible track: prefers spots
   * outside every other person's buffer, falling back to any unreserved spot if needed.
   */
  private nextFreePedestal(currentIndex: number, actorId: string): number {
    const count = this.definition.pedestals.length;
    if (count <= 1) return 0;
    const buffered = this.bufferedPedestals(actorId);
    for (let step = 1; step <= count; step += 1) {
      const candidate = (currentIndex + step) % count;
      if (!buffered.has(candidate)) return candidate;
    }
    const reserved = this.reservedPedestals(actorId);
    for (let step = 1; step <= count; step += 1) {
      const candidate = (currentIndex + step) % count;
      if (!reserved.has(candidate)) return candidate;
    }
    return (currentIndex + 1) % count;
  }

  private pickNextPedestal(b: MutableBrowser): void {
    const count = this.definition.pedestals.length;
    if (count <= 1) {
      b.activity = "admiring";
      b.timer = b.definition.admireSeconds.min;
      return;
    }
    b.pedestalIndex = this.nextFreePedestal(b.pedestalIndex, b.definition.id);
    b.activity = "walking";
    b.path = [];
  }

  private approachFor(target: Readonly<Position>): Readonly<Position> {
    const pedestal = this.definition.pedestals.find((spot) => distance2d(spot.approach, target) < 1.8);
    if (pedestal) return pedestal.approach;
    return this.shopkeeper && distance2d(this.shopkeeper.definition.counterSpot.position, target) < 2.2
      ? this.shopkeeper.definition.counterSpot.position
      : target;
  }

  private walkAlong(
    actor: {
      readonly definition: { readonly id: string };
      position: Position;
      heading: number;
      moving: boolean;
      path: Position[];
      stuckSeconds: number;
      lastProgressPos: Position;
    },
    goal: Readonly<Position>,
    speed: number,
    dt: number,
    obstacles: readonly AvoidanceObstacle[],
    repathOnDrift = false,
    resolve?: CharacterBody["resolve"],
  ): boolean {
    if (distance2d(actor.position, goal) <= ARRIVE) {
      actor.path = [];
      actor.stuckSeconds = 0;
      return true;
    }
    const last = actor.path[actor.path.length - 1];
    if (actor.path.length === 0 || (repathOnDrift && (!last || distance2d(last, goal) > 0.6))) {
      // Strictly follow the invisible gallery track rails during normal walking/browsing so nobody
      // cuts diagonals across pedestals; allow direct stepping only when actively chasing the goose.
      const shortcut = repathOnDrift ? this.definition.canPass : () => false;
      actor.path = routeOverGraph(this.definition.graph, this.links, shortcut, actor.position, goal) ?? [{ ...goal }];
    }
    while (actor.path.length > 0 && distance2d(actor.position, actor.path[0]) <= ARRIVE) actor.path.shift();
    const next = actor.path[0];
    if (!next) return true;
    const dx = next.x - actor.position.x;
    const dz = next.z - actor.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= ARRIVE) { actor.path.shift(); return actor.path.length === 0; }
    const steered = steerAroundCharacters(
      actor.definition.id,
      actor.position,
      CHARACTER_RADIUS.adult,
      dx / distance,
      dz / distance,
      obstacles,
      { goalDistance: distance2d(actor.position, goal), resolve },
    );
    const step = Math.min(distance, speed * dt);
    const proposed = { x: actor.position.x + steered.x * step, y: actor.position.y, z: actor.position.z + steered.z * step };
    if (resolve) resolve(actor.position, proposed, actor.position);
    else { actor.position.x = proposed.x; actor.position.z = proposed.z; }
    actor.heading = Math.atan2(-steered.x, -steered.z);
    actor.moving = true;
    if (distance2d(actor.position, actor.lastProgressPos) > 0.16) {
      actor.lastProgressPos = { ...actor.position };
      actor.stuckSeconds = 0;
    } else {
      actor.stuckSeconds += dt;
    }
    return distance2d(actor.position, goal) <= ARRIVE;
  }
}
