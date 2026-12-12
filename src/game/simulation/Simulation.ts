import { Objectives, type ObjectiveDefinition } from "./Objectives.ts";
import { CafeCrew, type CafeCrewDefinition, type CafePersonState, type CafeWorld } from "./cafeCrew.ts";
import { CHARACTER_MASS, CHARACTER_RADIUS, resolveCharacterCollisions, steerAroundCharacters, type AvoidanceObstacle, type CharacterBody } from "./characterCollision.ts";
import { graphLinks, routeOverGraph, Townsfolk, type DogState, type TownGraph, type TownsfolkDefinition, type TownspersonState } from "./townsfolk.ts";
import { GUITAR_TWANG_FACT_ID, Musician, type HeardNoise, type MusicianDefinition, type MusicianState, type MusicianWorld } from "./musician.ts";
import { GalleryCrew, type GalleryCrewDefinition, type GalleryPersonState, type GalleryWorld } from "./galleryCrew.ts";

export const PIANO_PLAYED_FACT_ID = "oldtown.piano-played";
export const JANITOR_SOAKED_FACT_ID = "oldtown.janitor-soaked";
export const JANITOR_BAG_SPILLED_FACT_ID = "oldtown.janitor-bag-spilled";
export const JANITOR_CAP_STOLEN_FACT_ID = "oldtown.janitor-cap-stolen";
export const JANITOR_SLIPPED_FACT_ID = "oldtown.janitor-slipped";
export const JANITOR_WET_SIGN_FACT_ID = "oldtown.janitor-wet-sign-placed";

export interface Position { x: number; y: number; z: number }
export type PlayerId = "goose" | "goose-2";
export interface PlayerState {
  readonly id: PlayerId; readonly position: Readonly<Position>; readonly velocity: Readonly<Position>;
  readonly heading: number; readonly speed: number; readonly turnAmount: number;
  readonly wingsSpread: boolean; readonly sneaking: boolean; readonly threatening: boolean; readonly spooked: boolean;
  readonly heldEntityId?: string;
  /** Hauling something too big to lift (the guitar): head down, backing away from it in slow tugs, no hurrying. */
  readonly dragging: boolean;
  /** Actively pulling on the fermentation tank's loose fence bar. */
  readonly tugging: boolean;
  /** Progress (0..1) of the current fence-bar tug. */
  readonly tugProgress: number;
  /** Normalized progress (0..1) while being blasted backwards by the beer spigot and recovering. */
  readonly blastedProgress?: number;
}
export interface GoosePoop { readonly id: string; readonly position: Readonly<Position> }
export interface PlayerCommand {
  readonly moveX: number; readonly moveZ: number; readonly hurry: boolean; readonly honkPressed: boolean;
  readonly interactPressed?: boolean; readonly interactHeld?: boolean;
  readonly wingsSpread?: boolean; readonly sneaking?: boolean; readonly threatening?: boolean;
}
export interface CarryableDefinition {
  readonly interactionRange: number; readonly carryHeight: number; readonly carryDistance: number;
  readonly stealableWhileHeld?: boolean;
  /** Heavy items keep the goose from hurrying while it carries them. */
  readonly maxCarrySpeed?: number;
  /**
   * Too big to lift: whoever grabs it by one end drags the rest along the ground,
   * `length` metres behind, scraping loudly enough to be heard `scrapeRadius` away.
   */
  readonly drag?: Readonly<{ length: number; scrapeRadius: number }>;
}
export interface ControllerDefinition {
  readonly targetId: string; readonly interactionPoint: Readonly<Position>; readonly interactionRange: number;
  /** A momentary control (a bell) only switches its target on; someone else switches it back off. */
  readonly momentary?: boolean;
  /** Verb shown in the interaction prompt for a momentary control, e.g. "Ring". */
  readonly verb?: string;
}
/** Capabilities that tasks and people look for instead of hard-coded object IDs. */
export type EntityTag = "drink" | "pastry" | "tip-jar" | "music" | "order-cup" | "house" | "bell" | "guitar" | "art" | "pottery" | "glass" | "wood" | "sculpture" | "sign" | "piano" | "masterpiece" | "slip-hazard" | "janitor-cap" | "wet-floor-sign";
export type EntityCondition = "clean" | "full" | "empty" | "spilled";
/** A flat top (table, counter, shelf) that dropped or placed items rest on. */
export interface PlacementSurface {
  readonly id: string; readonly kind: "table" | "counter" | "shelf";
  readonly position: Readonly<Position>; readonly rotationY: number;
  readonly halfWidth: number; readonly halfDepth: number; readonly height: number;
}
export type CleanupRole = "trash-can" | "litter" | "trash-bag" | "litter-picker";
export interface CleanupDefinition {
  readonly role: CleanupRole; readonly routeOrder?: number; readonly interactionRange?: number;
  /** Authored plaza waypoints for this routine stop; this is not a general navigation mesh. */
  readonly routeWaypoints?: readonly Readonly<Position>[];
}
export interface WorldEntityDefinition {
  readonly id: string; readonly label: string; readonly position: Readonly<Position>; readonly heading?: number;
  /** Optional catalog ID used by presentation when a carryable crosses an area boundary. */
  readonly assetId?: string;
  readonly active?: boolean; readonly controller?: ControllerDefinition; readonly carryable?: CarryableDefinition;
  readonly cleanup?: CleanupDefinition;
  readonly tags?: readonly EntityTag[];
  /** The area this object was authored in; lets tasks notice when it has been carried elsewhere. */
  readonly homeAreaId?: string;
  /** An item the world cannot work without (a janitor's tool): it returns home rather than stay stranded in another area. */
  readonly essential?: boolean;
  readonly condition?: EntityCondition;
}
export interface WorldEntityState {
  readonly id: string; readonly label: string; readonly position: Readonly<Position>; readonly heading: number;
  readonly assetId?: string;
  readonly active?: boolean; readonly holderId?: string; readonly containedBy?: string; readonly serviceCount: number;
  readonly tags: readonly EntityTag[]; readonly homeAreaId?: string;
  readonly condition?: EntityCondition; readonly orderFor?: string;
  readonly restingOn?: string; readonly restingKind?: PlacementSurface["kind"];
  /** For a dragged item, the far end on the ground; `position` is the end it is grabbed by. */
  readonly trail?: Readonly<Position>;
}
export type CleanupPhase = "trash" | "litter";
export type JanitorActivity =
  | "guarding" | "walking-to-trash" | "emptying-trash" | "walking-to-litter" | "picking-litter"
  | "walking-to-pad" | "inspecting" | "scratching" | "returning" | "reacting"
  | "pursuing-tool" | "retrieving-tool" | "chasing-goose" | "shooing"
  | "soaked" | "slipping" | "pursuing-cap" | "retrieving-cap"
  | "fetching-wet-sign" | "carrying-wet-sign" | "placing-wet-sign";
export interface JanitorCleanupDefinition {
  readonly emptySeconds: number; readonly pickupSeconds: number; readonly reactionSeconds: number;
  readonly toolSearchSeconds: number; readonly shooRadius: number; readonly shooReach: number;
  readonly jogSpeed: number; readonly fumbleRadius: number;
}
export interface JanitorDefinition {
  readonly id: string; readonly position: Readonly<Position>; readonly heading: number;
  readonly guardPosition: Readonly<Position>; readonly investigationPosition: Readonly<Position>;
  readonly observedTargetId: string; readonly walkSpeed: number; readonly guardRadius: number;
  readonly noticeRadius: number; readonly inspectSeconds: number; readonly scratchSeconds: number; readonly shooSeconds: number;
  readonly cleanup?: JanitorCleanupDefinition;
  /** Radius around the splash pad where active jets soak the janitor. */
  readonly splashPadRadius?: number;
  /** Where the janitor sets down the wet floor sign after the brewery tank dumps beer. */
  readonly beerSignPosition?: Readonly<Position>;
  /** Optional paving graph so long cross-square trips route cleanly around buildings and planters. */
  readonly graph?: TownGraph;
  readonly canWalkDirect?: (a: Readonly<Position>, b: Readonly<Position>) => boolean;
}
export interface JanitorState {
  readonly id: string; readonly position: Readonly<Position>; readonly heading: number;
  readonly activity: JanitorActivity; readonly activitySecondsRemaining: number;
  readonly cleanupPhase?: CleanupPhase; readonly targetEntityId?: string; readonly heldToolId?: string;
  /** Set while the goose has, or has dropped, the janitor's tool and he is going after it. */
  readonly stolenToolId?: string;
  readonly completedTrashIdsThisLap: readonly string[];
  /** True while the janitor's cap has been knocked off and not yet put back on. */
  readonly capOff?: boolean;
  /** Seconds remaining of visible dripping/wetness after getting soaked at the splash pad. */
  readonly soakedSecondsRemaining?: number;
  /** True once the janitor has set the wet floor sign beside the brewery beer puddle. */
  readonly beerSignPlaced?: boolean;
}
export type SplashKidActivity = "playing" | "splashing" | "disappointed" | "walking-away" | "away" | "frightened" | "crying" | "returning";
export interface SplashKidDefinition {
  readonly id: string; readonly position: Readonly<Position>; readonly heading: number;
  readonly observedTargetId: string; readonly playRoute: readonly Readonly<Position>[];
  readonly retreatPositions: readonly Readonly<Position>[]; readonly playSpeed: number; readonly fleeSpeed: number;
  readonly threatRadius: number; readonly disappointedSeconds: number; readonly crySeconds: number;
  /** Seconds spent splashing in place at each play-route stop; 0 or absent keeps the kid moving. */
  readonly splashSeconds?: number;
}
export interface SplashKidState {
  readonly id: string; readonly position: Readonly<Position>; readonly heading: number;
  readonly activity: SplashKidActivity; readonly activitySecondsRemaining: number;
}
export interface ObjectiveZoneDefinition { readonly id: string; readonly position: Readonly<Position>; readonly radius: number; readonly factId: string; readonly guardedBy?: string }
export interface AreaTransitionDefinition {
  readonly id: string;
  readonly toAreaId: string;
  readonly triggerPosition: Readonly<Position>;
  readonly triggerRadius: number;
  readonly targetPosition: Readonly<Position>;
  readonly targetHeading: number;
}
export interface BreweryTankDefinition {
  readonly id: string;
  readonly barEntityId: string;
  readonly position: Readonly<Position>;
  readonly heading: number;
  readonly barPoint: Readonly<Position>;
  readonly barBarrierRadius: number;
  readonly barInteractionRange: number;
  readonly barDropPosition: Readonly<Position>;
  readonly spigotPoint: Readonly<Position>;
  readonly spigotInteractionRange: number;
  readonly blastDirection: Readonly<{ x: number; z: number }>;
  readonly tugDurationSeconds: number;
  readonly beerDurationSeconds: number;
}
export interface BreweryTankState {
  readonly id: string;
  readonly barDetached: boolean;
  readonly tugProgress: number;
  readonly tuggingActorId?: PlayerId;
  readonly spigotOpened: boolean;
  readonly beerFlowRemaining: number;
  readonly beerDuration: number;
  readonly beerPoolProgress: number;
}
export interface WorldSnapshot {
  readonly areaId: string;
  /** Primary player alias retained for existing objectives and presentation. */
  readonly player: PlayerState; readonly players: readonly PlayerState[]; readonly entities: readonly WorldEntityState[];
  readonly janitor?: JanitorState; readonly splashKids: readonly SplashKidState[]; readonly durableFacts: readonly string[];
  readonly cafePeople: readonly CafePersonState[];
  /** Parents, passers-by, and their dog in the square; empty elsewhere. */
  readonly townsfolk?: readonly TownspersonState[];
  readonly dogs?: readonly DogState[];
  /** The street musician on the square's stage, when there is one. */
  readonly musician?: MusicianState;
  /** Co-op shopkeeper and art browsers inside Trimble Court Artisans. */
  readonly galleryPeople?: readonly GalleryPersonState[];
  /** Dynamic state of the Old Town fermentation tank (loose bar, spigot, beer flow). */
  readonly breweryTank?: BreweryTankState;
}
export type GameplayEvent =
  | { readonly type: "goose-honked"; readonly actorId: PlayerId; readonly position: Readonly<Position> }
  | { readonly type: "goose-pooped"; readonly actorId: PlayerId; readonly poopId: string; readonly position: Readonly<Position> }
  | { readonly type: "entity-grabbed"; readonly actorId: string; readonly entityId: string }
  | { readonly type: "entity-dropped"; readonly actorId: string; readonly entityId: string; readonly position: Readonly<Position> }
  | { readonly type: "entity-recovered"; readonly actorId: string; readonly entityId: string; readonly position: Readonly<Position> }
  | { readonly type: "device-state-changed"; readonly actorId: "goose" | string; readonly controllerId?: string; readonly targetId: string; readonly active: boolean }
  | { readonly type: "trash-can-emptied"; readonly actorId: string; readonly entityId: string }
  | { readonly type: "litter-picked-up"; readonly actorId: string; readonly entityId: string; readonly containerId: string }
  | { readonly type: "janitor-fumbled"; readonly actorId: string; readonly entityId: string }
  | { readonly type: "janitor-soaked"; readonly actorId: string; readonly position: Readonly<Position> }
  | { readonly type: "trash-bag-spilled"; readonly actorId: string; readonly bagId: string; readonly litterIds: readonly string[]; readonly position: Readonly<Position> }
  | { readonly type: "janitor-cap-dropped"; readonly actorId: string; readonly capEntityId: string; readonly position: Readonly<Position> }
  | { readonly type: "janitor-cap-recovered"; readonly actorId: string; readonly capEntityId: string }
  | { readonly type: "janitor-slipped"; readonly actorId: string; readonly hazardId: string; readonly position: Readonly<Position> }
  | { readonly type: "wet-floor-sign-placed"; readonly actorId: string; readonly signId: string; readonly position: Readonly<Position> }
  | { readonly type: "goose-shooed"; readonly actorId: string; readonly targetId?: PlayerId; readonly position: Readonly<Position> }
  | { readonly type: "splash-kid-frightened"; readonly actorId: string; readonly position: Readonly<Position> }
  | { readonly type: "person-startled"; readonly actorId: string; readonly position: Readonly<Position> }
  | { readonly type: "dog-barked"; readonly actorId: string; readonly position: Readonly<Position> }
  | { readonly type: "drink-spilled"; readonly actorId: string; readonly entityId: string; readonly position: Readonly<Position> }
  | { readonly type: "order-called"; readonly actorId: string; readonly entityId: string; readonly forActorId: string; readonly position: Readonly<Position> }
  | { readonly type: "instrument-twanged"; readonly actorId: PlayerId; readonly entityId: string; readonly position: Readonly<Position> }
  | { readonly type: "tank-bar-popped"; readonly actorId: PlayerId; readonly tankId: string; readonly barEntityId: string; readonly position: Readonly<Position> }
  | { readonly type: "tank-bar-reattached"; readonly actorId: string; readonly tankId: string }
  | { readonly type: "tank-spigot-opened"; readonly actorId: PlayerId; readonly tankId: string; readonly position: Readonly<Position> }
  | { readonly type: "tank-spigot-reset"; readonly actorId: string; readonly tankId: string; readonly puddleCleared: boolean }
  | { readonly type: "area-transition-requested"; readonly transitionId: string; readonly toAreaId: string; readonly targetPosition: Readonly<Position>; readonly targetHeading: number }
  | { readonly type: "objective-completed"; readonly objectiveId: string };
export interface WorldRules {
  readonly areaId?: string;
  readonly spawn: Readonly<Position>; readonly spawnHeading: number;
  readonly objectives: readonly ObjectiveDefinition<WorldSnapshot>[];
  readonly entities?: readonly WorldEntityDefinition[]; readonly janitor?: JanitorDefinition;
  readonly splashKids?: readonly SplashKidDefinition[];
  readonly objectiveZones?: readonly ObjectiveZoneDefinition[];
  readonly transitions?: readonly AreaTransitionDefinition[];
  readonly surfaces?: readonly PlacementSurface[];
  readonly cafe?: CafeCrewDefinition;
  readonly townsfolk?: TownsfolkDefinition;
  readonly musician?: MusicianDefinition;
  readonly gallery?: GalleryCrewDefinition;
  readonly breweryTank?: BreweryTankDefinition;
  resolveMovement(current: Readonly<Position>, proposed: Readonly<Position>, output: Position): void;
}

export interface SimulationAreaState {
  readonly areaId: string;
  readonly entities: readonly SimulationEntityState[];
}
export interface SimulationEntityState {
  readonly id: string;
  readonly definition: WorldEntityDefinition;
  readonly position: Readonly<Position>;
  readonly heading: number;
  readonly active?: boolean;
  readonly holderId?: string;
  readonly containedBy?: string;
  readonly serviceCount: number;
  readonly condition?: EntityCondition;
  readonly orderFor?: string;
  readonly restingOn?: string;
  readonly trail?: Readonly<Position>;
}
export interface SimulationSessionState {
  readonly durableFacts: readonly string[];
  /** Tasks already crossed off; restored silently so they are never reported twice. */
  readonly completedObjectiveIds?: readonly string[];
  /** Per-area entity snapshots let carried and dropped objects survive scene swaps. */
  readonly areaStates?: readonly SimulationAreaState[];
}

interface MutableEntity {
  readonly definition: WorldEntityDefinition; readonly position: Position; heading: number;
  active?: boolean; holderId?: string; containedBy?: string; serviceCount: number;
  condition?: EntityCondition; orderFor?: string; restingOn?: string;
  trail?: Position;
}
type JanitorResume = Readonly<{ activity: JanitorActivity; targetEntityId?: string }>;
interface MutableJanitor {
  readonly definition: JanitorDefinition; readonly position: Position; heading: number;
  activity: JanitorActivity; activitySecondsRemaining: number; cleanupPhase?: CleanupPhase;
  trashIndex: number; litterIndex: number; targetEntityId?: string; resume?: JanitorResume;
  routeEntityId?: string; routeWaypointIndex: number;
  stolenToolId?: string; toolSearchSecondsRemaining: number; reactionReason?: "fumble" | "theft" | "cap";
  targetPlayerId?: PlayerId;
  shooCooldownRemaining: number; chaseSecondsRemaining: number; completedTrashIdsThisLap: string[];
  capOff: boolean; capSearchSecondsRemaining: number;
  soakedSecondsRemaining: number; soakedGraceSeconds: number; leavingSplashPad: boolean;
  padWrapSide?: 1 | -1;
  slipCooldownRemaining: number; spillCooldownRemaining: number;
  beerSignPlaced: boolean;
  navTargetKey?: string; navPath?: Position[]; navIndex: number;
}
interface MutableSplashKid {
  readonly definition: SplashKidDefinition; readonly position: Position; heading: number;
  activity: SplashKidActivity; activitySecondsRemaining: number; routeIndex: number; destination?: Position;
}
interface MutableSecondPlayer {
  readonly id: "goose-2";
  readonly spawn: Position;
  readonly position: Position;
  readonly previousPosition: Position;
  readonly velocity: Position;
  heading: number;
  previousHeading: number;
  turnAmount: number;
  wingsSpread: boolean;
  sneaking: boolean;
  threatening: boolean;
  heldEntityId?: string;
  honkQueued: boolean;
  interactionQueued: boolean;
  dragPhase: number;
  blastedElapsed?: number;
  blastDirX: number;
  blastDirZ: number;
}
interface MutableBreweryTank {
  readonly definition: BreweryTankDefinition;
  barDetached: boolean;
  tugProgress: number;
  tuggingActorId?: PlayerId;
  spigotOpened: boolean;
  beerFlowRemaining: number;
  beerPoolProgress: number;
}
interface PlayerActorView {
  readonly id: PlayerId;
  readonly position: Position;
  readonly velocity: Position;
  readonly heldEntityId?: string;
  readonly wingsSpread: boolean;
  readonly threatening: boolean;
}

export const FIXED_STEP = 1 / 60;
export const WALK_SPEED = 2.4;
export const HURRY_SPEED = 4;
export const GOOSE_POOP_IDLE_SECONDS = 10;
export const MAX_GOOSE_POOPS = 10;
const MAX_STEPS_PER_FRAME = 8;
const SHOO_PUSH_SECONDS = 0.72;
const SHOO_PUSH_SPEED = 3.25;
const SHOO_COOLDOWN_SECONDS = 1.2;
const BEER_BLAST_DURATION = 1.55;
const BEER_BLAST_MOVE_FRACTION = 0.72;
const BEER_BLAST_INITIAL_SPEED = 9.4;
const TANK_TUG_DECAY_SECONDS = 2.4;
/** A dragging goose moves in tugs: one heave every this many seconds. */
const DRAG_TUG_SECONDS = 0.85;
/** The slowest part of a tug, as a fraction of the dragged item's top speed. */
const DRAG_TUG_SLACK = 0.3;
/** Dragging only scrapes audibly above this speed. */
const DRAG_SCRAPE_SPEED = 0.3;
/** How far a honk carries. */
const HONK_NOISE_RADIUS = 16;
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const distance2d = (left: Readonly<Position>, right: Readonly<Position>): number => Math.hypot(left.x - right.x, left.z - right.z);

/** Owns gameplay state. No meshes, browser APIs, audio, or UI are allowed here. */
export class Simulation {
  private readonly rules: WorldRules;
  private readonly objectives: Objectives<WorldSnapshot>;
  private readonly position: Position = { x: 0, y: 0, z: 0 };
  private readonly previousPosition: Position = { x: 0, y: 0, z: 0 };
  private previousHeading = 0;
  private readonly velocity: Position = { x: 0, y: 0, z: 0 };
  private readonly pushDirection: Position = { x: 0, y: 0, z: 0 };
  private readonly entitiesById = new Map<string, MutableEntity>();
  private readonly persistedAreaStates = new Map<string, Map<string, SimulationEntityState>>();
  private readonly cleanupRoutes = new Map<CleanupRole, string[]>();
  private readonly durableFacts = new Set<string>();
  private readonly poopRecords: GoosePoop[] = [];
  private readonly splashKids: MutableSplashKid[] = [];
  private readonly surfaces: readonly PlacementSurface[];
  private janitor?: MutableJanitor;
  private readonly janitorGraphLinks?: (readonly [number, number])[][];
  private readonly cafe?: CafeCrew;
  private readonly town?: Townsfolk;
  private readonly musician?: Musician;
  private readonly gallery?: GalleryCrew;
  private breweryTank?: MutableBreweryTank;
  private dragPhase = 0;
  private heading = 0; private turnAmount = 0; private wingsSpread = false; private sneaking = false; private threatening = false;
  private accumulator = 0; private honkQueued = false; private interactionQueued = false;
  private tickCount = 0; private idleSeconds = 0; private poopSequence = 0;
  private heldEntityId?: string; private spookedSeconds = 0;
  private blastedElapsed?: number; private blastDirX = 0; private blastDirZ = -1;
  private secondPlayer?: MutableSecondPlayer;
  private avoidance: readonly AvoidanceObstacle[] = [];

  constructor(rules: WorldRules, sessionState?: SimulationSessionState) {
    this.rules = rules;
    this.objectives = new Objectives(rules.objectives);
    this.surfaces = rules.surfaces ?? [];
    for (const definition of rules.entities ?? []) {
      if (this.entitiesById.has(definition.id)) throw new Error(`Duplicate world entity ID: ${definition.id}`);
      this.entitiesById.set(definition.id, { definition, position: { ...definition.position }, heading: definition.heading ?? 0,
        active: definition.active, serviceCount: 0, condition: definition.condition, restingOn: this.surfaceAt(definition.position)?.id });
    }
    for (const role of ["trash-can", "litter", "trash-bag", "litter-picker"] as const) {
      this.cleanupRoutes.set(role, [...this.entitiesById.values()].filter((entity) => entity.definition.cleanup?.role === role)
        .sort((left, right) => (left.definition.cleanup?.routeOrder ?? Number.MAX_SAFE_INTEGER)
          - (right.definition.cleanup?.routeOrder ?? Number.MAX_SAFE_INTEGER)
          || left.definition.id.localeCompare(right.definition.id)).map((entity) => entity.definition.id));
    }
    for (const entity of this.entitiesById.values()) {
      const targetId = entity.definition.controller?.targetId;
      if (!targetId) continue;
      const target = this.entitiesById.get(targetId);
      if (!target || target.active === undefined) throw new Error(`Controller ${entity.definition.id} has invalid target: ${targetId}`);
    }
    if (rules.janitor) {
      if (!this.entitiesById.has(rules.janitor.observedTargetId)) throw new Error(`Janitor has invalid observed target: ${rules.janitor.observedTargetId}`);
      if (rules.janitor.cleanup) {
        if (this.route("trash-can").length === 0) throw new Error("Janitor cleanup needs at least one trash can");
        if (this.route("trash-bag").length !== 1 || this.route("litter-picker").length !== 1) throw new Error("Janitor cleanup needs exactly one trash bag and litter picker");
      }
      this.janitor = { definition: rules.janitor, position: { ...rules.janitor.position }, heading: rules.janitor.heading,
        activity: "guarding", activitySecondsRemaining: 0, trashIndex: 0, litterIndex: 0,
        toolSearchSecondsRemaining: 0, shooCooldownRemaining: 0, chaseSecondsRemaining: 0, completedTrashIdsThisLap: [], routeWaypointIndex: 0,
        capOff: false, capSearchSecondsRemaining: 0, soakedSecondsRemaining: 0, soakedGraceSeconds: 0, leavingSplashPad: false,
        slipCooldownRemaining: 0, spillCooldownRemaining: 0, beerSignPlaced: false, navIndex: 0 };
      if (rules.janitor.graph) this.janitorGraphLinks = graphLinks(rules.janitor.graph);
    }
    for (const definition of rules.splashKids ?? []) {
      if (this.entitiesById.has(definition.id) || this.splashKids.some((child) => child.definition.id === definition.id)) throw new Error(`Duplicate splash kid ID: ${definition.id}`);
      const target = this.entitiesById.get(definition.observedTargetId);
      if (!target || target.active === undefined) throw new Error(`Splash kid ${definition.id} has invalid observed target: ${definition.observedTargetId}`);
      if (definition.playRoute.length === 0 || definition.retreatPositions.length === 0) throw new Error(`Splash kid ${definition.id} needs play and retreat positions`);
      this.splashKids.push({ definition, position: { ...definition.position }, heading: definition.heading,
        activity: "playing", activitySecondsRemaining: 0, routeIndex: Math.min(1, definition.playRoute.length - 1) });
    }
    if (rules.cafe) this.cafe = new CafeCrew(rules.cafe);
    if (rules.townsfolk) this.town = new Townsfolk(rules.townsfolk);
    if (rules.musician) {
      if (!this.entitiesById.get(rules.musician.guitarId)?.definition.carryable) throw new Error(`Musician has no guitar: ${rules.musician.guitarId}`);
      this.musician = new Musician(rules.musician);
    }
    if (rules.gallery) this.gallery = new GalleryCrew(rules.gallery);
    if (rules.breweryTank) {
      this.breweryTank = {
        definition: rules.breweryTank,
        barDetached: false,
        tugProgress: 0,
        spigotOpened: false,
        beerFlowRemaining: 0,
        beerPoolProgress: 0,
      };
    }
    this.reset();
    if (sessionState) this.restoreSessionState(sessionState);
  }

  get elapsed(): number { return this.tickCount * FIXED_STEP; }
  /** Read-only samples for presentation interpolation, never collision inputs. */
  get previousPlayerTransform(): { position: Readonly<Position>; heading: number } {
    return { position: { ...this.previousPosition }, heading: this.previousHeading };
  }
  get interpolationAlpha(): number { return clamp(this.accumulator / FIXED_STEP, 0, 1); }
  get player(): PlayerState {
    const tugging = this.breweryTank?.tuggingActorId === "goose";
    return { id: "goose", position: { ...this.position }, velocity: { ...this.velocity }, heading: this.heading,
      speed: Math.hypot(this.velocity.x, this.velocity.z), turnAmount: this.turnAmount,
      wingsSpread: this.wingsSpread, sneaking: this.sneaking, threatening: this.threatening, spooked: this.spookedSeconds > 0,
      heldEntityId: this.heldEntityId, dragging: this.isDragging(this.heldEntityId),
      tugging, tugProgress: tugging ? (this.breweryTank?.tugProgress ?? 0) : 0,
      blastedProgress: this.blastedElapsed !== undefined ? clamp(this.blastedElapsed / BEER_BLAST_DURATION, 0, 1) : undefined };
  }
  get secondaryPlayer(): PlayerState | undefined {
    const player = this.secondPlayer;
    if (!player) return undefined;
    const tugging = this.breweryTank?.tuggingActorId === "goose-2";
    return { id: player.id, position: { ...player.position }, velocity: { ...player.velocity }, heading: player.heading,
      speed: Math.hypot(player.velocity.x, player.velocity.z), turnAmount: player.turnAmount,
      wingsSpread: player.wingsSpread, sneaking: player.sneaking, threatening: player.threatening, spooked: false,
      heldEntityId: player.heldEntityId, dragging: this.isDragging(player.heldEntityId),
      tugging, tugProgress: tugging ? (this.breweryTank?.tugProgress ?? 0) : 0,
      blastedProgress: player.blastedElapsed !== undefined ? clamp(player.blastedElapsed / BEER_BLAST_DURATION, 0, 1) : undefined };
  }
  get players(): readonly PlayerState[] {
    const second = this.secondaryPlayer;
    return second ? [this.player, second] : [this.player];
  }
  get previousSecondaryPlayerTransform(): { position: Readonly<Position>; heading: number } | undefined {
    const player = this.secondPlayer;
    return player ? { position: { ...player.previousPosition }, heading: player.previousHeading } : undefined;
  }
  get world(): WorldSnapshot {
    const janitorTool = this.janitor ? [...this.entitiesById.values()].find((entity) => entity.holderId === this.janitor?.definition.id
      && (entity.definition.cleanup?.role === "trash-bag" || entity.definition.cleanup?.role === "litter-picker")) : undefined;
    return { areaId: this.rules.areaId ?? "", player: this.player, players: this.players, entities: [...this.entitiesById.values()].map((entity) => ({
      id: entity.definition.id, label: entity.definition.label, position: { ...entity.position }, heading: entity.heading,
      assetId: entity.definition.assetId,
      active: entity.active, holderId: entity.holderId, containedBy: entity.containedBy, serviceCount: entity.serviceCount,
      tags: entity.definition.tags ?? [], homeAreaId: entity.definition.homeAreaId,
      condition: entity.condition, orderFor: entity.orderFor,
      restingOn: entity.restingOn, restingKind: entity.restingOn ? this.surface(entity.restingOn)?.kind : undefined,
      trail: entity.trail ? { ...entity.trail } : undefined,
    })), janitor: this.janitor ? { id: this.janitor.definition.id, position: { ...this.janitor.position },
      heading: this.janitor.heading, activity: this.janitor.activity,
      activitySecondsRemaining: this.janitor.activitySecondsRemaining, cleanupPhase: this.janitor.cleanupPhase,
      targetEntityId: this.janitor.targetEntityId, heldToolId: janitorTool?.definition.id,
      stolenToolId: this.janitor.stolenToolId,
      completedTrashIdsThisLap: [...this.janitor.completedTrashIdsThisLap],
      capOff: this.janitor.capOff || undefined,
      soakedSecondsRemaining: this.janitor.soakedSecondsRemaining > 0 ? this.janitor.soakedSecondsRemaining : undefined,
      beerSignPlaced: this.janitor.beerSignPlaced || undefined } : undefined,
      splashKids: this.splashKids.map((child) => ({ id: child.definition.id, position: { ...child.position }, heading: child.heading,
        activity: child.activity, activitySecondsRemaining: child.activitySecondsRemaining })),
      durableFacts: [...this.durableFacts], cafePeople: this.cafe?.snapshot() ?? [],
      townsfolk: this.town?.snapshot() ?? [], dogs: this.town?.dogSnapshot() ?? [], musician: this.musician?.snapshot(),
      galleryPeople: this.gallery?.snapshot() ?? [],
      breweryTank: this.breweryTank ? {
        id: this.breweryTank.definition.id,
        barDetached: this.breweryTank.barDetached,
        tugProgress: this.breweryTank.tugProgress,
        tuggingActorId: this.breweryTank.tuggingActorId,
        spigotOpened: this.breweryTank.spigotOpened,
        beerFlowRemaining: this.breweryTank.beerFlowRemaining,
        beerDuration: this.breweryTank.definition.beerDurationSeconds,
        beerPoolProgress: this.breweryTank.beerPoolProgress,
      } : undefined };
  }
  get objectiveList(): readonly Readonly<{ id: string; description: string; areaId?: string; needsTwoGeese?: boolean; completed: boolean }>[] {
    return this.rules.objectives.map((objective) => ({ id: objective.id, description: objective.description, areaId: objective.areaId,
      needsTwoGeese: objective.needsTwoGeese, completed: this.objectives.isComplete(objective.id) }));
  }
  get goosePoops(): readonly GoosePoop[] { return this.poopRecords.map((poop) => ({ id: poop.id, position: { ...poop.position } })); }
  get sessionState(): SimulationSessionState {
    const currentAreaId = this.rules.areaId ?? "";
    const currentEntities = new Map<string, SimulationEntityState>();
    for (const entity of this.entitiesById.values()) {
      currentEntities.set(entity.definition.id, {
        id: entity.definition.id,
        definition: entity.definition,
        position: { ...entity.position },
        heading: entity.heading,
        active: entity.active,
        holderId: entity.holderId,
        containedBy: entity.containedBy,
        serviceCount: entity.serviceCount,
        condition: entity.condition,
        orderFor: entity.orderFor,
        restingOn: entity.restingOn,
        trail: entity.trail ? { ...entity.trail } : undefined,
      });
    }
    const areaStates = new Map(this.persistedAreaStates);
    areaStates.set(currentAreaId, currentEntities);
    return {
      durableFacts: [...this.durableFacts],
      completedObjectiveIds: this.objectives.completedIds,
      areaStates: [...areaStates.entries()].map(([areaId, entities]) => ({ areaId, entities: [...entities.values()] })),
    };
  }
  get interactionHint(): string | undefined {
    return this.interactionHintFor("goose");
  }
  interactionHintFor(playerId: PlayerId): string | undefined {
    const heldEntityId = playerId === "goose" ? this.heldEntityId : this.secondPlayer?.heldEntityId;
    if (heldEntityId) return `Drop ${this.entitiesById.get(heldEntityId)?.definition.label ?? "item"}`;
    const actor = playerId === "goose" ? this.position : this.secondPlayer?.position;
    if (!actor) return undefined;
    if (this.breweryTank) {
      if (!this.breweryTank.barDetached && distance2d(actor, this.breweryTank.definition.barPoint) <= this.breweryTank.definition.barInteractionRange) {
        return "Hold to tug loose bar";
      }
      if (this.breweryTank.barDetached && !this.breweryTank.spigotOpened
        && distance2d(actor, this.breweryTank.definition.spigotPoint) <= this.breweryTank.definition.spigotInteractionRange) {
        return "Open spigot";
      }
    }
    const candidate = this.findInteractionCandidate(actor, playerId);
    if (!candidate) return undefined;
    const controller = candidate.definition.controller;
    if (controller) {
      if (controller.momentary) return `${controller.verb ?? "Use"} ${candidate.definition.label}`;
      const target = this.entitiesById.get(controller.targetId);
      return `${target?.active ? "Turn off" : "Turn on"} ${candidate.definition.label}`;
    }
    if (candidate.containedBy) return `Pull out ${candidate.definition.label}`;
    if (candidate.holderId) return `Steal ${candidate.definition.label}`;
    return candidate.definition.carryable ? `Pick up ${candidate.definition.label}` : undefined;
  }
  isObjectiveComplete(id: string): boolean { return this.objectives.isComplete(id); }

  /** Repositions the player after an authored area transition without resetting the session. */
  setPlayerTransform(position: Readonly<Position>, heading = this.rules.spawnHeading): void {
    Object.assign(this.position, position); Object.assign(this.velocity, { x: 0, y: 0, z: 0 });
    Object.assign(this.pushDirection, { x: 0, y: 0, z: 0 }); this.heading = heading;
    this.turnAmount = 0; this.idleSeconds = 0; this.spookedSeconds = 0;
    this.suspend(); this.syncOwnedEntities();
  }

  /** Adds the only supported additional player without changing single-player saves. */
  enableSecondPlayer(position?: Readonly<Position>, heading = this.rules.spawnHeading): PlayerState {
    if (!this.secondPlayer) {
      const desired = position ?? { x: this.position.x + 0.9, y: this.position.y, z: this.position.z };
      const resolved = { ...this.position };
      this.rules.resolveMovement(this.position, desired, resolved);
      this.secondPlayer = {
        id: "goose-2",
        spawn: { ...resolved },
        position: { ...resolved },
        previousPosition: { ...resolved },
        velocity: { x: 0, y: 0, z: 0 },
        heading,
        previousHeading: heading,
        turnAmount: 0,
        wingsSpread: false,
        sneaking: false,
        threatening: false,
        honkQueued: false,
        interactionQueued: false,
        dragPhase: 0,
        blastDirX: 0,
        blastDirZ: -1,
      };
      this.secondPlayer.heldEntityId = [...this.entitiesById.values()].find((entity) => entity.holderId === "goose-2")?.definition.id;
    }
    return this.secondaryPlayer!;
  }

  /** Ends a shared game: Goose 2 lets go of anything it carries where it stands, then leaves. */
  disableSecondPlayer(): GameplayEvent[] {
    const events: GameplayEvent[] = [];
    if (!this.secondPlayer) return events;
    this.dropHeldEntity(events, "goose-2");
    this.secondPlayer = undefined;
    return events;
  }

  setSecondPlayerTransform(position: Readonly<Position>, heading = this.rules.spawnHeading): void {
    const player = this.secondPlayer;
    if (!player) throw new Error("Goose 2 is not active.");
    Object.assign(player.position, position);
    Object.assign(player.previousPosition, position);
    Object.assign(player.velocity, { x: 0, y: 0, z: 0 });
    player.heading = heading;
    player.previousHeading = heading;
    player.turnAmount = 0;
    this.syncOwnedEntities();
  }

  /** Edges survive frames with no tick and fire once across catch-up ticks. */
  advance(delta: number, command: PlayerCommand): GameplayEvent[] {
    return this.advancePlayers(delta, command);
  }

  advancePlayers(delta: number, primaryCommand: PlayerCommand, secondaryCommand?: PlayerCommand): GameplayEvent[] {
    if (!Number.isFinite(delta) || delta <= 0) return [];
    this.honkQueued ||= primaryCommand.honkPressed;
    this.interactionQueued ||= primaryCommand.interactPressed === true;
    if (this.secondPlayer && secondaryCommand) {
      this.secondPlayer.honkQueued ||= secondaryCommand.honkPressed;
      this.secondPlayer.interactionQueued ||= secondaryCommand.interactPressed === true;
    }
    this.accumulator += Math.min(delta, FIXED_STEP * MAX_STEPS_PER_FRAME);
    const events: GameplayEvent[] = [];
    while (this.accumulator + 1e-10 >= FIXED_STEP) {
      this.accumulator = Math.max(0, this.accumulator - FIXED_STEP);
      this.step(primaryCommand, events, secondaryCommand);
    }
    return events;
  }
  suspend(): void {
    this.accumulator = 0; this.honkQueued = false; this.interactionQueued = false;
    Object.assign(this.previousPosition, this.position); this.previousHeading = this.heading;
    this.wingsSpread = false; this.sneaking = false; this.threatening = false;
    if (this.secondPlayer) {
      this.secondPlayer.honkQueued = false; this.secondPlayer.interactionQueued = false;
      Object.assign(this.secondPlayer.previousPosition, this.secondPlayer.position);
      this.secondPlayer.previousHeading = this.secondPlayer.heading;
      this.secondPlayer.wingsSpread = false; this.secondPlayer.sneaking = false; this.secondPlayer.threatening = false;
      Object.assign(this.secondPlayer.velocity, { x: 0, y: 0, z: 0 });
    }
  }
  reset(): void {
    Object.assign(this.position, this.rules.spawn); Object.assign(this.velocity, { x: 0, y: 0, z: 0 });
    Object.assign(this.pushDirection, { x: 0, y: 0, z: 0 }); this.heading = this.rules.spawnHeading;
    Object.assign(this.previousPosition, this.position); this.previousHeading = this.heading;
    this.turnAmount = 0; this.wingsSpread = false; this.sneaking = false; this.threatening = false; this.tickCount = 0;
    this.idleSeconds = 0; this.poopSequence = 0; this.heldEntityId = undefined; this.spookedSeconds = 0; this.dragPhase = 0;
    this.blastedElapsed = undefined;
    if (this.breweryTank) {
      this.entitiesById.delete(this.breweryTank.definition.barEntityId);
      this.breweryTank.barDetached = false;
      this.breweryTank.tugProgress = 0;
      this.breweryTank.tuggingActorId = undefined;
      this.breweryTank.spigotOpened = false;
      this.breweryTank.beerFlowRemaining = 0;
      this.breweryTank.beerPoolProgress = 0;
    }
    if (this.secondPlayer) {
      const player = this.secondPlayer;
      Object.assign(player.position, player.spawn); Object.assign(player.previousPosition, player.spawn);
      Object.assign(player.velocity, { x: 0, y: 0, z: 0 });
      player.heading = this.rules.spawnHeading; player.previousHeading = player.heading; player.turnAmount = 0;
      player.wingsSpread = false; player.sneaking = false; player.threatening = false;
      player.heldEntityId = undefined; player.honkQueued = false; player.interactionQueued = false; player.dragPhase = 0;
      player.blastedElapsed = undefined;
    }
    this.poopRecords.length = 0; this.durableFacts.clear();
    for (const entity of this.entitiesById.values()) {
      Object.assign(entity.position, entity.definition.position); entity.heading = entity.definition.heading ?? 0;
      entity.active = entity.definition.active; entity.holderId = undefined; entity.containedBy = undefined; entity.serviceCount = 0;
      entity.condition = entity.definition.condition; entity.orderFor = undefined; entity.restingOn = this.surfaceAt(entity.position)?.id;
      entity.trail = undefined;
    }
    this.cafe?.reset();
    this.town?.reset();
    this.musician?.reset();
    this.gallery?.reset();
    if (this.janitor) {
      const janitor = this.janitor;
      this.entitiesById.delete(this.janitorCapEntityId());
      const bagId = this.route("trash-bag")[0];
      if (bagId) {
        for (let i = 0; i < 3; i += 1) {
          const spillId = `${bagId}.spill-${i}`;
          this.entitiesById.delete(spillId);
          const litterRoute = this.cleanupRoutes.get("litter");
          if (litterRoute) {
            const idx = litterRoute.indexOf(spillId);
            if (idx >= 0) litterRoute.splice(idx, 1);
          }
        }
      }
      Object.assign(janitor.position, janitor.definition.position); janitor.heading = janitor.definition.heading;
      janitor.activity = "guarding"; janitor.activitySecondsRemaining = 0; janitor.cleanupPhase = undefined;
      janitor.trashIndex = 0; janitor.litterIndex = 0; janitor.targetEntityId = undefined; janitor.resume = undefined;
      janitor.routeEntityId = undefined; janitor.routeWaypointIndex = 0;
      janitor.stolenToolId = undefined; janitor.toolSearchSecondsRemaining = 0; janitor.reactionReason = undefined;
      janitor.targetPlayerId = undefined;
      janitor.shooCooldownRemaining = 0; janitor.chaseSecondsRemaining = 0; janitor.completedTrashIdsThisLap = [];
      janitor.capOff = false; janitor.capSearchSecondsRemaining = 0;
      janitor.soakedSecondsRemaining = 0; janitor.soakedGraceSeconds = 0; janitor.leavingSplashPad = false;
      janitor.padWrapSide = undefined;
      janitor.slipCooldownRemaining = 0; janitor.spillCooldownRemaining = 0;
      janitor.beerSignPlaced = false;
      janitor.navTargetKey = undefined; janitor.navPath = undefined; janitor.navIndex = 0;
      if (janitor.definition.cleanup) this.beginPass("trash");
    }
    for (const child of this.splashKids) {
      Object.assign(child.position, child.definition.position); child.heading = child.definition.heading;
      child.activity = "playing"; child.activitySecondsRemaining = 0;
      child.routeIndex = Math.min(1, child.definition.playRoute.length - 1); child.destination = undefined;
    }
    this.suspend(); this.objectives.reset(); this.syncOwnedEntities();
  }

  /** Reattaches the fermentation tank's loose fence bar (for future NPCs or resets). */
  reattachTankFenceBar(actorId = "npc", events?: GameplayEvent[]): boolean {
    const tank = this.breweryTank;
    if (!tank || !tank.barDetached) return false;
    const barEntity = this.entitiesById.get(tank.definition.barEntityId);
    if (barEntity) {
      if (barEntity.holderId) this.releaseEntity(barEntity, false);
      this.entitiesById.delete(tank.definition.barEntityId);
    }
    tank.barDetached = false;
    tank.tugProgress = 0;
    tank.tuggingActorId = undefined;
    events?.push({ type: "tank-bar-reattached", actorId, tankId: tank.definition.id });
    return true;
  }

  /** Closes and refills the fermentation tank spigot, optionally clearing the beer puddle. */
  resetTankSpigot(actorId = "npc", events?: GameplayEvent[], options?: Readonly<{ clearPuddle?: boolean }>): boolean {
    const tank = this.breweryTank;
    if (!tank) return false;
    const clearPuddle = options?.clearPuddle !== false;
    tank.spigotOpened = false;
    tank.beerFlowRemaining = 0;
    if (clearPuddle) {
      tank.beerPoolProgress = 0;
      if (this.janitor) this.janitor.beerSignPlaced = false;
    }
    events?.push({ type: "tank-spigot-reset", actorId, tankId: tank.definition.id, puddleCleared: clearPuddle });
    return true;
  }

  /** Restores the fermentation tank (reattaches fence bar, resets spigot, clears beer puddle). */
  resetBreweryTank(actorId = "npc", events?: GameplayEvent[]): boolean {
    if (!this.breweryTank) return false;
    const barChanged = this.reattachTankFenceBar(actorId, events);
    const spigotChanged = this.resetTankSpigot(actorId, events, { clearPuddle: true });
    return barChanged || spigotChanged;
  }

  private resolvePlayerMovement(current: Readonly<Position>, proposed: Readonly<Position>, output: Position): Position {
    const tank = this.breweryTank;
    if (!tank || tank.barDetached) {
      this.rules.resolveMovement(current, proposed, output);
      return output;
    }
    const { barPoint, barBarrierRadius } = tank.definition;
    const blocked = (point: Readonly<Position>): boolean => distance2d(point, barPoint) < barBarrierRadius;
    const candidate = { ...current };
    for (const [x, z] of [[proposed.x, proposed.z], [proposed.x, current.z], [current.x, proposed.z], [current.x, current.z]] as const) {
      this.rules.resolveMovement(current, { x, y: current.y, z }, candidate);
      if (!blocked(candidate)) return Object.assign(output, candidate);
    }
    return Object.assign(output, current);
  }

  private updateBreweryTank(command: PlayerCommand, secondaryCommand: PlayerCommand | undefined, events: GameplayEvent[]): void {
    const tank = this.breweryTank;
    if (!tank) return;
    if (!tank.barDetached) {
      const canTug = (playerId: PlayerId, cmd: PlayerCommand | undefined): boolean => {
        if (!cmd?.interactHeld) return false;
        const pos = playerId === "goose" ? this.position : this.secondPlayer?.position;
        const heldId = playerId === "goose" ? this.heldEntityId : this.secondPlayer?.heldEntityId;
        const blasted = playerId === "goose" ? this.blastedElapsed !== undefined : this.secondPlayer?.blastedElapsed !== undefined;
        const spooked = playerId === "goose" ? this.spookedSeconds > 0 : false;
        return Boolean(pos && !heldId && !blasted && !spooked
          && distance2d(pos, tank.definition.barPoint) <= tank.definition.barInteractionRange);
      };
      const tugger: PlayerId | undefined = canTug("goose", command)
        ? "goose"
        : (canTug("goose-2", secondaryCommand) ? "goose-2" : undefined);
      tank.tuggingActorId = tugger;
      if (tugger) {
        const pos = tugger === "goose" ? this.position : this.secondPlayer!.position;
        const headingToBar = Math.atan2(-(tank.definition.barPoint.x - pos.x), -(tank.definition.barPoint.z - pos.z));
        if (tugger === "goose") {
          this.heading = headingToBar;
          Object.assign(this.velocity, { x: 0, y: 0, z: 0 });
        } else if (this.secondPlayer) {
          this.secondPlayer.heading = headingToBar;
          Object.assign(this.secondPlayer.velocity, { x: 0, y: 0, z: 0 });
        }
        tank.tugProgress = Math.min(1, tank.tugProgress + FIXED_STEP / tank.definition.tugDurationSeconds);
        if (tank.tugProgress >= 1) {
          tank.barDetached = true;
          tank.tuggingActorId = undefined;
          const barDef: WorldEntityDefinition = {
            id: tank.definition.barEntityId,
            label: "Loose fence bar",
            assetId: "oldtown.tank-fence-bar",
            position: { ...tank.definition.barDropPosition },
            heading: tank.definition.heading + 0.38,
            homeAreaId: this.rules.areaId,
            carryable: { interactionRange: 1.15, carryHeight: 0.62, carryDistance: 0.56 },
          };
          this.entitiesById.set(barDef.id, {
            definition: barDef,
            position: { ...barDef.position },
            heading: barDef.heading ?? 0,
            serviceCount: 0,
          });
          if (tugger === "goose") {
            const awayX = this.position.x - tank.definition.barPoint.x;
            const awayZ = this.position.z - tank.definition.barPoint.z;
            const awayLen = Math.hypot(awayX, awayZ) || 1;
            this.pushDirection.x = awayX / awayLen;
            this.pushDirection.z = awayZ / awayLen;
            this.spookedSeconds = 0.24;
          }
          events.push({
            type: "tank-bar-popped",
            actorId: tugger,
            tankId: tank.definition.id,
            barEntityId: barDef.id,
            position: { ...tank.definition.barDropPosition },
          });
        }
      } else if (tank.tugProgress > 0) {
        tank.tugProgress = Math.max(0, tank.tugProgress - FIXED_STEP / TANK_TUG_DECAY_SECONDS);
      }
    }
    if (tank.beerFlowRemaining > 0) {
      tank.beerFlowRemaining = Math.max(0, tank.beerFlowRemaining - FIXED_STEP);
      tank.beerPoolProgress = clamp(1 - tank.beerFlowRemaining / tank.definition.beerDurationSeconds, 0, 1);
    }
  }

  private step(command: PlayerCommand, events: GameplayEvent[], secondaryCommand?: PlayerCommand): void {
    Object.assign(this.previousPosition, this.position); this.previousHeading = this.heading;
    if (this.secondPlayer) {
      Object.assign(this.secondPlayer.previousPosition, this.secondPlayer.position);
      this.secondPlayer.previousHeading = this.secondPlayer.heading;
    }
    this.wingsSpread = command.wingsSpread === true; this.sneaking = command.sneaking === true; this.threatening = command.threatening === true;
    const interacted = this.interactionQueued;
    if (interacted) { this.resolveInteraction(events, "goose"); this.interactionQueued = false; }
    if (this.secondPlayer?.interactionQueued) { this.resolveInteraction(events, "goose-2"); this.secondPlayer.interactionQueued = false; }
    this.updateBreweryTank(command, secondaryCommand, events);
    const tuggingPrimary = this.breweryTank?.tuggingActorId === "goose";
    const requestedX = Number.isFinite(command.moveX) ? command.moveX : 0;
    const requestedZ = Number.isFinite(command.moveZ) ? command.moveZ : 0;
    const length = Math.hypot(requestedX, requestedZ); const scale = 1 / Math.max(1, length);
    let hasInput = false;
    if (this.blastedElapsed !== undefined) {
      this.blastedElapsed += FIXED_STEP;
      const progress = this.blastedElapsed / BEER_BLAST_DURATION;
      if (progress < BEER_BLAST_MOVE_FRACTION) {
        const moveRatio = 1 - progress / BEER_BLAST_MOVE_FRACTION;
        const blastSpeed = BEER_BLAST_INITIAL_SPEED * moveRatio * moveRatio;
        this.velocity.x = this.blastDirX * blastSpeed;
        this.velocity.z = this.blastDirZ * blastSpeed;
        const proposed = { x: this.position.x + this.velocity.x * FIXED_STEP, y: this.position.y, z: this.position.z + this.velocity.z * FIXED_STEP };
        const resolved = { ...this.position };
        this.resolvePlayerMovement(this.position, proposed, resolved);
        Object.assign(this.position, resolved);
      } else {
        Object.assign(this.velocity, { x: 0, y: 0, z: 0 });
      }
      this.turnAmount = 0;
      if (this.blastedElapsed >= BEER_BLAST_DURATION) this.blastedElapsed = undefined;
    } else if (!tuggingPrimary) {
      const acceptingMovement = this.spookedSeconds <= 0;
      hasInput = acceptingMovement && length * length > 0.001;
      const heldMaxSpeed = this.heldEntityId ? this.entitiesById.get(this.heldEntityId)?.definition.carryable?.maxCarrySpeed : undefined;
      this.dragPhase = this.isDragging(this.heldEntityId) && hasInput ? (this.dragPhase + FIXED_STEP / DRAG_TUG_SECONDS) % 1 : 0;
      const speed = Math.min(command.hurry ? HURRY_SPEED : WALK_SPEED, heldMaxSpeed ?? Infinity) * this.tugFactor(this.heldEntityId, this.dragPhase);
      const smoothing = 1 - Math.exp(-(hasInput ? 11 : 16) * FIXED_STEP);
      this.velocity.x += ((hasInput ? requestedX * scale * speed : 0) - this.velocity.x) * smoothing;
      this.velocity.z += ((hasInput ? requestedZ * scale * speed : 0) - this.velocity.z) * smoothing;
      const pushScale = this.spookedSeconds > 0 ? SHOO_PUSH_SPEED * (this.spookedSeconds / SHOO_PUSH_SECONDS) : 0;
      const proposed = { x: this.position.x + (this.velocity.x + this.pushDirection.x * pushScale) * FIXED_STEP,
        y: this.position.y, z: this.position.z + (this.velocity.z + this.pushDirection.z * pushScale) * FIXED_STEP };
      const resolved = { ...this.position }; this.resolvePlayerMovement(this.position, proposed, resolved);
      if (Math.abs(resolved.x - proposed.x) > 0.001) this.velocity.x *= 0.12;
      if (Math.abs(resolved.z - proposed.z) > 0.001) this.velocity.z *= 0.12;
      Object.assign(this.position, resolved); this.spookedSeconds = Math.max(0, this.spookedSeconds - FIXED_STEP);
      this.turnAmount = 0;
      if (Math.hypot(this.velocity.x, this.velocity.z) > 0.08 && this.spookedSeconds <= 0) {
        // Dragging, the goose backs away facing what it pulls; otherwise it faces where it goes.
        const target = this.isDragging(this.heldEntityId) ? Math.atan2(this.velocity.x, this.velocity.z) : Math.atan2(-this.velocity.x, -this.velocity.z);
        const difference = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
        const previous = this.heading; this.heading += difference * Math.min(1, FIXED_STEP * 10.5);
        const angularVelocity = (this.heading - previous) / FIXED_STEP;
        this.turnAmount = clamp(difference * 1.8, -1, 1) + clamp(angularVelocity * 0.02, -0.25, 0.25);
      }
    } else {
      this.turnAmount = 0;
    }
    this.moveSecondPlayer(secondaryCommand);
    this.syncOwnedEntities();
    const honked = this.honkQueued;
    if (honked) { events.push({ type: "goose-honked", actorId: "goose", position: { ...this.position } }); this.honkQueued = false; }
    const secondHonked = this.secondPlayer?.honkQueued === true;
    if (secondHonked && this.secondPlayer) {
      events.push({ type: "goose-honked", actorId: "goose-2", position: { ...this.secondPlayer.position } });
      this.secondPlayer.honkQueued = false;
    }
    if (honked) { this.twang(events, "goose"); this.checkGooseShakeTrashBag(events, "goose"); }
    if (secondHonked) { this.twang(events, "goose-2"); this.checkGooseShakeTrashBag(events, "goose-2"); }
    const resolve: CharacterBody["resolve"] = (current, proposed, output) => {
      this.rules.resolveMovement(current, proposed, output);
    };
    this.avoidance = this.avoidanceObstacles();
    const kidStarts = this.splashKids.map((child) => ({ x: child.position.x, z: child.position.z }));
    this.updateSplashKids(events);
    const movedKids = this.splashKids.map((child, index) =>
      Math.hypot(child.position.x - kidStarts[index].x, child.position.z - kidStarts[index].z) > 1e-5);
    const janitorStart = this.janitor ? { x: this.janitor.position.x, z: this.janitor.position.z } : undefined;
    this.updateJanitor(events, honked || secondHonked);
    const janitorMoved = Boolean(this.janitor && janitorStart
      && Math.hypot(this.janitor.position.x - janitorStart.x, this.janitor.position.z - janitorStart.z) > 1e-5);
    this.cafe?.update(this.cafeWorld(events, honked || secondHonked), events, FIXED_STEP, this.avoidance, resolve);
    this.town?.update(([this.playerActor("goose"), this.playerActor("goose-2")].filter((player): player is PlayerActorView => Boolean(player)))
      .map((player) => ({ position: player.position, startling: honked || secondHonked || player.wingsSpread || player.threatening })), events, FIXED_STEP,
      this.splashKids.filter((child) => child.activity === "frightened" || child.activity === "crying").map((child) => child.position), this.avoidance);
    this.musician?.update(this.musicianWorld(events, [...(honked ? ["goose" as const] : []), ...(secondHonked ? ["goose-2" as const] : [])]), events, FIXED_STEP, this.avoidance, resolve);
    this.gallery?.step(FIXED_STEP, this.galleryWorld(events, honked || secondHonked), this.avoidance, resolve);
    this.separateCharacters(janitorMoved, movedKids);
    this.syncOwnedEntities();
    for (const zone of this.rules.objectiveZones ?? []) {
      const guarded = zone.guardedBy === this.janitor?.definition.id
        && (this.janitor?.activity === "guarding" || this.janitor?.activity === "shooing");
      if (!guarded && distance2d(this.position, zone.position) <= zone.radius) this.durableFacts.add(zone.factId);
    }
    if (hasInput || honked || interacted || tuggingPrimary || this.blastedElapsed !== undefined || this.wingsSpread || this.sneaking || this.threatening || this.spookedSeconds > 0) this.idleSeconds = 0;
    else { this.idleSeconds += FIXED_STEP; if (this.idleSeconds + 1e-10 >= GOOSE_POOP_IDLE_SECONDS) this.leavePoop(events); }
    this.tickCount += 1;
    for (const objectiveId of this.objectives.evaluate(this.world)) events.push({ type: "objective-completed", objectiveId });
    for (const transition of this.rules.transitions ?? []) {
      const crossedIntoTrigger = distance2d(this.previousPosition, transition.triggerPosition) > transition.triggerRadius
        && distance2d(this.position, transition.triggerPosition) <= transition.triggerRadius;
      if (crossedIntoTrigger) {
        events.push({ type: "area-transition-requested", transitionId: transition.id, toAreaId: transition.toAreaId,
          targetPosition: { ...transition.targetPosition }, targetHeading: transition.targetHeading });
        break;
      }
    }
  }

  private moveSecondPlayer(command?: PlayerCommand): void {
    const player = this.secondPlayer;
    if (!player) return;
    if (player.blastedElapsed !== undefined) {
      player.blastedElapsed += FIXED_STEP;
      const progress = player.blastedElapsed / BEER_BLAST_DURATION;
      if (progress < BEER_BLAST_MOVE_FRACTION) {
        const moveRatio = 1 - progress / BEER_BLAST_MOVE_FRACTION;
        const blastSpeed = BEER_BLAST_INITIAL_SPEED * moveRatio * moveRatio;
        player.velocity.x = player.blastDirX * blastSpeed;
        player.velocity.z = player.blastDirZ * blastSpeed;
        const proposed = { x: player.position.x + player.velocity.x * FIXED_STEP, y: player.position.y, z: player.position.z + player.velocity.z * FIXED_STEP };
        const resolved = { ...player.position };
        this.resolvePlayerMovement(player.position, proposed, resolved);
        Object.assign(player.position, resolved);
      } else {
        Object.assign(player.velocity, { x: 0, y: 0, z: 0 });
      }
      player.turnAmount = 0;
      if (player.blastedElapsed >= BEER_BLAST_DURATION) player.blastedElapsed = undefined;
      return;
    }
    if (this.breweryTank?.tuggingActorId === "goose-2") {
      player.turnAmount = 0;
      return;
    }
    if (!command) {
      player.wingsSpread = false; player.sneaking = false; player.threatening = false; player.turnAmount = 0;
      Object.assign(player.velocity, { x: 0, y: 0, z: 0 });
      return;
    }
    player.wingsSpread = command?.wingsSpread === true;
    player.sneaking = command?.sneaking === true;
    player.threatening = command?.threatening === true;
    const requestedX = Number.isFinite(command.moveX) ? command.moveX : 0;
    const requestedZ = Number.isFinite(command.moveZ) ? command.moveZ : 0;
    const length = Math.hypot(requestedX, requestedZ); const scale = 1 / Math.max(1, length);
    const hasInput = length * length > 0.001;
    const heldMaxSpeed = player.heldEntityId ? this.entitiesById.get(player.heldEntityId)?.definition.carryable?.maxCarrySpeed : undefined;
    player.dragPhase = this.isDragging(player.heldEntityId) && hasInput ? (player.dragPhase + FIXED_STEP / DRAG_TUG_SECONDS) % 1 : 0;
    const speed = Math.min(command.hurry ? HURRY_SPEED : WALK_SPEED, heldMaxSpeed ?? Infinity) * this.tugFactor(player.heldEntityId, player.dragPhase);
    const smoothing = 1 - Math.exp(-(hasInput ? 11 : 16) * FIXED_STEP);
    player.velocity.x += ((hasInput ? requestedX * scale * speed : 0) - player.velocity.x) * smoothing;
    player.velocity.z += ((hasInput ? requestedZ * scale * speed : 0) - player.velocity.z) * smoothing;
    const proposed = { x: player.position.x + player.velocity.x * FIXED_STEP, y: player.position.y,
      z: player.position.z + player.velocity.z * FIXED_STEP };
    const resolved = { ...player.position };
    this.resolvePlayerMovement(player.position, proposed, resolved);
    if (Math.abs(resolved.x - proposed.x) > 0.001) player.velocity.x *= 0.12;
    if (Math.abs(resolved.z - proposed.z) > 0.001) player.velocity.z *= 0.12;
    Object.assign(player.position, resolved);
    player.turnAmount = 0;
    if (Math.hypot(player.velocity.x, player.velocity.z) > 0.08) {
      const target = this.isDragging(player.heldEntityId) ? Math.atan2(player.velocity.x, player.velocity.z) : Math.atan2(-player.velocity.x, -player.velocity.z);
      const difference = Math.atan2(Math.sin(target - player.heading), Math.cos(target - player.heading));
      const previous = player.heading;
      player.heading += difference * Math.min(1, FIXED_STEP * 10.5);
      const angularVelocity = (player.heading - previous) / FIXED_STEP;
      player.turnAmount = clamp(difference * 1.8, -1, 1) + clamp(angularVelocity * 0.02, -0.25, 0.25);
    }
  }

  /** Current active character positions so walking NPCs can curve around each other early. */
  private avoidanceObstacles(): AvoidanceObstacle[] {
    const obstacles: AvoidanceObstacle[] = [{ id: "goose", position: { ...this.position }, radius: CHARACTER_RADIUS.goose }];
    if (this.secondPlayer) obstacles.push({ id: this.secondPlayer.id, position: { ...this.secondPlayer.position }, radius: CHARACTER_RADIUS.goose });
    if (this.janitor) obstacles.push({ id: this.janitor.definition.id, position: { ...this.janitor.position }, radius: CHARACTER_RADIUS.janitor });
    for (const child of this.splashKids) obstacles.push({ id: child.definition.id, position: { ...child.position }, radius: CHARACTER_RADIUS.splashKid });
    if (this.cafe) for (const body of this.cafe.collisionBodies()) obstacles.push({ id: body.id, position: { ...body.position }, radius: body.radius });
    if (this.town) for (const body of this.town.collisionBodies()) obstacles.push({ id: body.id, position: { ...body.position }, radius: body.radius });
    if (this.musician) {
      const body = this.musician.collisionBody();
      obstacles.push({ id: body.id, position: { ...body.position }, radius: body.radius });
    }
    if (this.gallery) for (const body of this.gallery.collisionBodies()) obstacles.push({ id: body.id, position: { ...body.position }, radius: body.radius });
    return obstacles;
  }

  /** Keeps all live characters (geese, people, kids, dogs) from overlapping each other. */
  private separateCharacters(janitorMoved: boolean, movedKids: readonly boolean[]): void {
    const resolve: CharacterBody["resolve"] = (current, proposed, output) => {
      this.rules.resolveMovement(current, proposed, output);
    };
    const primaryBefore = { x: this.position.x, z: this.position.z };
    const secondaryBefore = this.secondPlayer ? { x: this.secondPlayer.position.x, z: this.secondPlayer.position.z } : undefined;
    const gooseMoving = Math.hypot(this.velocity.x, this.velocity.z) > 0.05;
    const bodies: CharacterBody[] = [{
      id: "goose",
      position: this.position,
      radius: CHARACTER_RADIUS.goose,
      mass: gooseMoving ? CHARACTER_MASS.gooseMoving : CHARACTER_MASS.gooseStanding,
      moving: gooseMoving,
      resolve,
    }];
    if (this.secondPlayer) {
      const secondMoving = Math.hypot(this.secondPlayer.velocity.x, this.secondPlayer.velocity.z) > 0.05;
      bodies.push({
        id: this.secondPlayer.id,
        position: this.secondPlayer.position,
        radius: CHARACTER_RADIUS.goose,
        mass: secondMoving ? CHARACTER_MASS.gooseMoving : CHARACTER_MASS.gooseStanding,
        moving: secondMoving,
        resolve,
      });
    }
    if (this.janitor) {
      bodies.push({
        id: this.janitor.definition.id,
        position: this.janitor.position,
        radius: CHARACTER_RADIUS.janitor,
        mass: janitorMoved ? CHARACTER_MASS.adultMoving : CHARACTER_MASS.adultStanding,
        moving: janitorMoved,
        resolve,
      });
    }
    for (let index = 0; index < this.splashKids.length; index += 1) {
      const child = this.splashKids[index];
      const moved = movedKids[index] === true;
      bodies.push({
        id: child.definition.id,
        position: child.position,
        radius: CHARACTER_RADIUS.splashKid,
        mass: moved ? CHARACTER_MASS.splashKidMoving : CHARACTER_MASS.splashKidStanding,
        moving: moved,
        resolve,
      });
    }
    if (this.cafe) bodies.push(...this.cafe.collisionBodies(resolve));
    if (this.town) bodies.push(...this.town.collisionBodies(resolve));
    if (this.musician) bodies.push(this.musician.collisionBody(resolve));
    if (this.gallery) bodies.push(...this.gallery.collisionBodies(resolve));

    resolveCharacterCollisions(bodies);

    // Strip inward velocity when a goose is pushed back so sliding around people stays smooth.
    const dampInward = (velocity: Position, before: Readonly<{ x: number; z: number }>, after: Readonly<Position>) => {
      const pushX = after.x - before.x;
      const pushZ = after.z - before.z;
      const pushLength = Math.hypot(pushX, pushZ);
      if (pushLength <= 0.001) return;
      const nx = pushX / pushLength;
      const nz = pushZ / pushLength;
      const inward = velocity.x * nx + velocity.z * nz;
      if (inward < 0) {
        velocity.x -= nx * inward;
        velocity.z -= nz * inward;
      }
    };
    dampInward(this.velocity, primaryBefore, this.position);
    if (this.secondPlayer && secondaryBefore) {
      dampInward(this.secondPlayer.velocity, secondaryBefore, this.secondPlayer.position);
    }
  }

  private restoreSessionState(state: SimulationSessionState): void {
    for (const areaState of state.areaStates ?? []) {
      this.persistedAreaStates.set(areaState.areaId, new Map(areaState.entities.map((entity) => [entity.id, entity])));
    }
    this.durableFacts.clear();
    for (const fact of state.durableFacts) this.durableFacts.add(fact);
    this.objectives.restore(state.completedObjectiveIds ?? []);
    const currentAreaId = this.rules.areaId ?? "";
    const currentEntities = this.persistedAreaStates.get(currentAreaId) ?? new Map<string, SimulationEntityState>();
    this.persistedAreaStates.set(currentAreaId, currentEntities);

    for (const [areaId, entities] of this.persistedAreaStates) {
      if (areaId === currentAreaId) continue;
      for (const [entityId, entity] of entities) {
        // A goose-held item belongs to the area it is entering. Move it out of the
        // source area's snapshot so dropping it there later does not duplicate it.
        if (entity.holderId === "goose" || entity.holderId === "goose-2") {
          entities.delete(entityId);
          currentEntities.set(entityId, entity);
          continue;
        }
        const authored = this.entitiesById.get(entityId);
        if (!authored || currentEntities.has(entityId)) continue;
        // An essential item left behind elsewhere walks home instead of stranding this area's routine.
        if (authored.definition.essential && authored.definition.homeAreaId === currentAreaId) { entities.delete(entityId); continue; }
        // Otherwise the object lives in the other area now: never rebuild a second copy at home.
        this.entitiesById.delete(entityId);
      }
    }
    for (const entityState of currentEntities.values()) {
      let entity = this.entitiesById.get(entityState.id);
      if (!entity) {
        entity = {
          definition: entityState.definition,
          position: { ...entityState.position },
          heading: entityState.heading,
          serviceCount: entityState.serviceCount,
        };
        this.entitiesById.set(entityState.id, entity);
      } else {
        Object.assign(entity.position, entityState.position);
        entity.heading = entityState.heading;
        entity.serviceCount = entityState.serviceCount;
      }
      entity.active = entityState.active;
      entity.holderId = entityState.holderId;
      entity.containedBy = entityState.containedBy;
      entity.condition = entityState.condition;
      entity.orderFor = entityState.orderFor;
      entity.restingOn = entityState.restingOn && this.surface(entityState.restingOn) ? entityState.restingOn : undefined;
      entity.trail = entityState.trail ? { ...entityState.trail } : undefined;
      // People other than the janitor restart their routine on entry, so nothing may stay in their hands.
      if (entity.holderId && entity.holderId !== "goose" && entity.holderId !== "goose-2" && entity.holderId !== this.janitor?.definition.id) {
        entity.holderId = undefined;
        const home = entity.definition.homeAreaId === currentAreaId;
        if (home) { Object.assign(entity.position, entity.definition.position); entity.heading = entity.definition.heading ?? 0; entity.trail = undefined; }
        entity.restingOn = this.surfaceAt(entity.position)?.id;
      }
      if (entity.holderId === "goose") this.heldEntityId = entity.definition.id;
      if (entity.holderId === "goose-2" && this.secondPlayer) this.secondPlayer.heldEntityId = entity.definition.id;
    }
    if (this.janitor && this.entitiesById.has(this.janitorCapEntityId())) {
      this.janitor.capOff = true;
      this.janitor.capSearchSecondsRemaining = 14;
    }
    this.syncOwnedEntities();
  }

  private resolveInteraction(events: GameplayEvent[], playerId: PlayerId): void {
    const actor = playerId === "goose" ? this.position : this.secondPlayer?.position;
    const heldEntityId = playerId === "goose" ? this.heldEntityId : this.secondPlayer?.heldEntityId;
    if (!actor) return;
    if (heldEntityId) { this.dropHeldEntity(events, playerId); return; }
    if (this.breweryTank && this.breweryTank.barDetached && !this.breweryTank.spigotOpened
      && distance2d(actor, this.breweryTank.definition.spigotPoint) <= this.breweryTank.definition.spigotInteractionRange) {
      const tank = this.breweryTank;
      tank.spigotOpened = true;
      tank.beerFlowRemaining = tank.definition.beerDurationSeconds;
      const facingSpigot = Math.atan2(-(tank.definition.spigotPoint.x - actor.x), -(tank.definition.spigotPoint.z - actor.z));
      if (playerId === "goose") {
        this.heading = facingSpigot;
        this.blastedElapsed = 0;
        this.blastDirX = tank.definition.blastDirection.x;
        this.blastDirZ = tank.definition.blastDirection.z;
      } else if (this.secondPlayer) {
        this.secondPlayer.heading = facingSpigot;
        this.secondPlayer.blastedElapsed = 0;
        this.secondPlayer.blastDirX = tank.definition.blastDirection.x;
        this.secondPlayer.blastDirZ = tank.definition.blastDirection.z;
      }
      events.push({ type: "tank-spigot-opened", actorId: playerId, tankId: tank.definition.id, position: { ...tank.definition.spigotPoint } });
      return;
    }
    const candidate = this.findInteractionCandidate(actor, playerId); if (!candidate) return;
    const controller = candidate.definition.controller;
    if (controller) {
      const target = this.entitiesById.get(controller.targetId); if (!target || target.active === undefined) return;
      if (controller.momentary && target.active) return;
      target.active = !target.active;
      if (candidate.definition.tags?.includes("piano") || target.definition.tags?.includes("piano")) {
        this.durableFacts.add(PIANO_PLAYED_FACT_ID);
      }
      if (this.janitor && target.definition.id === this.janitor.definition.observedTargetId && target.active) {
        this.janitor.soakedGraceSeconds = 0;
        this.janitor.leavingSplashPad = false;
      }
      events.push({ type: "device-state-changed", actorId: playerId, controllerId: candidate.definition.id, targetId: target.definition.id, active: target.active });
      return;
    }
    if (!candidate.definition.carryable) return;
    const previousHolder = candidate.holderId;
    if (previousHolder && !candidate.definition.carryable.stealableWhileHeld) return;
    if (previousHolder) this.releaseEntity(candidate, false);
    candidate.containedBy = undefined;
    this.acquireEntity(candidate, playerId);
    if (this.janitor && previousHolder === this.janitor.definition.id) {
      if (candidate.definition.cleanup?.role === "trash-bag") {
        const hasTrash = this.janitor.completedTrashIdsThisLap.length > 0
          || [...this.entitiesById.values()].some((item) => item.containedBy === candidate.definition.id);
        if (hasTrash) this.spillTrashBag(playerId, events);
      }
      this.onJanitorToolStolen(candidate);
    } else if (previousHolder) {
      this.cafe?.onItemTaken(candidate.definition.id, previousHolder);
      this.gallery?.onItemTaken(candidate.definition.id, previousHolder);
    }
    if (candidate.definition.tags?.includes("janitor-cap")) {
      this.durableFacts.add(JANITOR_CAP_STOLEN_FACT_ID);
      if (this.janitor) {
        this.janitor.capSearchSecondsRemaining = 10;
        if (this.janitor.activity !== "slipping" && this.janitor.activity !== "soaked" && this.janitor.activity !== "shooing") {
          this.rememberCleanupTask();
          this.janitor.activity = "reacting";
          this.janitor.reactionReason = "cap";
          this.janitor.activitySecondsRemaining = this.janitor.definition.cleanup?.reactionSeconds ?? 0.6;
        }
      }
    }
    events.push({ type: "entity-grabbed", actorId: playerId, entityId: candidate.definition.id });
  }
  private findInteractionCandidate(actorPosition: Readonly<Position>, playerId: PlayerId): MutableEntity | undefined {
    return [...this.entitiesById.values()].flatMap((entity) => {
      const control = entity.definition.controller; const carryable = entity.definition.carryable;
      if (!control && !carryable) return [];
      if (entity.holderId && (!carryable?.stealableWhileHeld || entity.holderId === playerId
        || entity.holderId === "goose" || entity.holderId === "goose-2")) return [];
      const container = entity.containedBy ? this.entitiesById.get(entity.containedBy) : undefined;
      if (entity.containedBy && (!container || container.holderId)) return [];
      const point = control?.interactionPoint ?? container?.position ?? entity.position;
      const range = control?.interactionRange ?? carryable?.interactionRange ?? 0;
      const distance = distance2d(actorPosition, point);
      return distance <= range ? [{ entity, distance, contained: entity.containedBy ? 0 : 1 }] : [];
    }).sort((left, right) => left.distance - right.distance || left.contained - right.contained
      || left.entity.definition.id.localeCompare(right.entity.definition.id))[0]?.entity;
  }
  private acquireEntity(entity: MutableEntity, actorId: string): boolean {
    if (entity.holderId || entity.containedBy || !entity.definition.carryable) return false;
    entity.holderId = actorId; entity.restingOn = undefined;
    // A dragged item's far end starts wherever it lies and is pulled out behind the goose; people simply lift it.
    if (entity.definition.carryable.drag && (actorId === "goose" || actorId === "goose-2")) entity.trail ??= { ...entity.position };
    else entity.trail = undefined;
    if (actorId === "goose") this.heldEntityId = entity.definition.id;
    else if (actorId === "goose-2" && this.secondPlayer) this.secondPlayer.heldEntityId = entity.definition.id;
    return true;
  }
  private releaseEntity(entity: MutableEntity, placeAtHome: boolean): void {
    if (entity.holderId === "goose" && this.heldEntityId === entity.definition.id) this.heldEntityId = undefined;
    if (entity.holderId === "goose-2" && this.secondPlayer?.heldEntityId === entity.definition.id) this.secondPlayer.heldEntityId = undefined;
    entity.holderId = undefined;
    if (placeAtHome) {
      Object.assign(entity.position, entity.definition.position); entity.heading = entity.definition.heading ?? 0; entity.trail = undefined;
      entity.restingOn = this.surfaceAt(entity.position)?.id;
    }
  }
  private surface(id: string): PlacementSurface | undefined { return this.surfaces.find((surface) => surface.id === id); }
  /** The highest authored top under a point, if any. Items resting there sit at its height. */
  private surfaceAt(point: Readonly<{ x: number; z: number }>): PlacementSurface | undefined {
    let best: PlacementSurface | undefined;
    for (const surface of this.surfaces) {
      const dx = point.x - surface.position.x; const dz = point.z - surface.position.z;
      const c = Math.cos(surface.rotationY); const s = Math.sin(surface.rotationY);
      const localX = dx * c - dz * s; const localZ = dx * s + dz * c;
      if (Math.abs(localX) > surface.halfWidth || Math.abs(localZ) > surface.halfDepth) continue;
      if (!best || surface.height > best.height) best = surface;
    }
    return best;
  }
  /** One release rule for everyone: an item set down over a table, counter, or shelf rests on it; otherwise on the floor. */
  private placeEntity(entity: MutableEntity, at: Readonly<{ x: number; z: number }>, heading: number, floorY: number): void {
    const surface = this.surfaceAt(at);
    entity.position.x = at.x; entity.position.z = at.z; entity.position.y = surface ? surface.position.y + surface.height : floorY;
    entity.heading = heading; entity.restingOn = surface?.id;
  }
  private syncOwnedEntities(): void {
    const janitor = this.janitor;
    for (const entity of this.entitiesById.values()) {
      const carryable = entity.definition.carryable;
      if (!carryable) continue;
      if (carryable.drag && (entity.holderId === "goose" || entity.holderId === "goose-2")) {
        const player = entity.holderId === "goose" ? { position: this.position, heading: this.heading } : this.secondPlayer;
        if (player) this.dragAlong(entity, carryable, player.position, player.heading);
      } else if (this.musician && entity.holderId === this.musician.id) {
        const hold = this.musician.holdPoint();
        Object.assign(entity.position, hold.position); entity.heading = hold.heading;
      } else if (entity.holderId === "goose") {
        entity.position.x = this.position.x - Math.sin(this.heading) * carryable.carryDistance;
        entity.position.y = this.position.y + carryable.carryHeight;
        entity.position.z = this.position.z - Math.cos(this.heading) * carryable.carryDistance;
        entity.heading = this.heading;
      } else if (this.secondPlayer && entity.holderId === "goose-2") {
        entity.position.x = this.secondPlayer.position.x - Math.sin(this.secondPlayer.heading) * carryable.carryDistance;
        entity.position.y = this.secondPlayer.position.y + carryable.carryHeight;
        entity.position.z = this.secondPlayer.position.z - Math.cos(this.secondPlayer.heading) * carryable.carryDistance;
        entity.heading = this.secondPlayer.heading;
      } else if (janitor && entity.holderId === janitor.definition.id) {
        entity.position.x = janitor.position.x - Math.sin(janitor.heading) * carryable.carryDistance;
        entity.position.y = janitor.position.y + carryable.carryHeight;
        entity.position.z = janitor.position.z - Math.cos(janitor.heading) * carryable.carryDistance;
        entity.heading = janitor.heading;
      } else if (entity.holderId && this.cafe?.holdsFor(entity.holderId, entity.position)) {
        entity.heading = this.cafe.headingOf(entity.holderId) ?? entity.heading;
      } else if (entity.holderId && this.gallery?.holdsFor(entity.holderId, entity.position)) {
        entity.heading = this.gallery.headingOf(entity.holderId) ?? entity.heading;
      } else if (entity.containedBy) {
        const container = this.entitiesById.get(entity.containedBy);
        if (container) { Object.assign(entity.position, container.position); entity.heading = container.heading; }
      }
    }
  }
  private dropHeldEntity(events: GameplayEvent[], playerId: PlayerId = "goose"): void {
    const player = playerId === "goose" ? { position: this.position, heading: this.heading, heldEntityId: this.heldEntityId }
      : this.secondPlayer;
    if (!player?.heldEntityId) return;
    const entity = this.entitiesById.get(player.heldEntityId); if (!entity) return;
    this.releaseEntity(entity, false);
    if (entity.definition.carryable?.drag && entity.trail) {
      // Let go where it lies: the grabbed end drops to the ground and the rest stays put behind.
      entity.position.y = player.position.y;
      const length = entity.definition.carryable.drag.length;
      const dx = entity.trail.x - entity.position.x; const dz = entity.trail.z - entity.position.z; const reach = Math.hypot(dx, dz) || 1;
      entity.trail.x = entity.position.x + dx / reach * length; entity.trail.z = entity.position.z + dz / reach * length;
      entity.restingOn = undefined;
      events.push({ type: "entity-dropped", actorId: playerId, entityId: entity.definition.id, position: { ...entity.position } });
      return;
    }
    this.placeEntity(entity, { x: player.position.x - Math.sin(player.heading) * 0.62, z: player.position.z - Math.cos(player.heading) * 0.62 },
      player.heading, player.position.y);
    events.push({ type: "entity-dropped", actorId: playerId, entityId: entity.definition.id, position: { ...entity.position } });
  }

  private isDragging(entityId: string | undefined): boolean {
    return entityId !== undefined && this.entitiesById.get(entityId)?.definition.carryable?.drag !== undefined;
  }
  /** Dragging moves in heaves: quick on the pull, nearly stopped between them. */
  private tugFactor(entityId: string | undefined, phase: number): number {
    if (!this.isDragging(entityId)) return 1;
    return DRAG_TUG_SLACK + (1 - DRAG_TUG_SLACK) * Math.sin(Math.PI * phase) ** 2;
  }
  /** The grabbed end follows the bill; the far end slides along the ground after it like a rod on a tether. */
  private dragAlong(entity: MutableEntity, carryable: CarryableDefinition, from: Readonly<Position>, heading: number): void {
    const drag = carryable.drag!;
    const grip = { x: from.x - Math.sin(heading) * carryable.carryDistance, y: from.y + carryable.carryHeight, z: from.z - Math.cos(heading) * carryable.carryDistance };
    const reach = Math.sqrt(Math.max(0.01, drag.length ** 2 - carryable.carryHeight ** 2));
    const trail = entity.trail ?? { x: from.x + Math.sin(heading) * reach, y: from.y, z: from.z + Math.cos(heading) * reach };
    let dx = trail.x - grip.x; let dz = trail.z - grip.z; const length = Math.hypot(dx, dz);
    if (length < 1e-4) { dx = Math.sin(heading); dz = Math.cos(heading); } else { dx /= length; dz /= length; }
    entity.trail = { x: grip.x + dx * reach, y: from.y, z: grip.z + dz * reach };
    Object.assign(entity.position, grip);
    entity.heading = Math.atan2(dx, dz);
  }
  /** Honking with an instrument in the bill plays it, after a fashion. */
  private twang(events: GameplayEvent[], playerId: PlayerId): void {
    const heldId = playerId === "goose" ? this.heldEntityId : this.secondPlayer?.heldEntityId;
    const held = heldId ? this.entitiesById.get(heldId) : undefined;
    if (!held?.definition.tags?.includes("guitar")) return;
    this.durableFacts.add(GUITAR_TWANG_FACT_ID);
    events.push({ type: "instrument-twanged", actorId: playerId, entityId: held.definition.id, position: { ...held.position } });
  }
  /** What the musician can notice this step: the geese, honks, and the scrape of anything being dragged. */
  private musicianWorld(events: GameplayEvent[], honkers: readonly PlayerId[]): MusicianWorld {
    const players = [this.playerActor("goose"), this.playerActor("goose-2")].filter((player): player is PlayerActorView => Boolean(player));
    const noises: HeardNoise[] = honkers.flatMap((id) => {
      const player = this.playerActor(id); return player ? [{ kind: "honk" as const, sourceId: id, position: { ...player.position }, radius: HONK_NOISE_RADIUS }] : [];
    });
    for (const player of players) {
      const held = player.heldEntityId ? this.entitiesById.get(player.heldEntityId) : undefined;
      const drag = held?.definition.carryable?.drag;
      if (!held || !drag || Math.hypot(player.velocity.x, player.velocity.z) < DRAG_SCRAPE_SPEED) continue;
      noises.push({ kind: "scrape", sourceId: player.id, position: { ...(held.trail ?? held.position) }, radius: drag.scrapeRadius });
    }
    const guitarId = this.rules.musician!.guitarId;
    return {
      geese: players.map((player) => ({ id: player.id, position: { ...player.position }, heldEntityId: player.heldEntityId })),
      noises,
      guitar: () => {
        const entity = this.entitiesById.get(guitarId);
        return entity ? { id: guitarId, position: { ...entity.position }, holderId: entity.holderId } : undefined;
      },
      acquire: (entityId, actorId) => {
        const entity = this.entitiesById.get(entityId);
        if (!entity || !this.acquireEntity(entity, actorId)) return false;
        events.push({ type: "entity-grabbed", actorId, entityId });
        return true;
      },
      returnToStand: (entityId, actorId) => {
        const entity = this.entitiesById.get(entityId); if (!entity || entity.holderId !== actorId) return false;
        this.releaseEntity(entity, true);
        events.push({ type: "entity-dropped", actorId, entityId, position: { ...entity.position } });
        return true;
      },
      pushGoose: (actorId, from, playerId) => this.pushGooseAway(actorId, from, events, playerId),
      recordFact: (factId) => { this.durableFacts.add(factId); },
    };
  }

  private route(role: CleanupRole): readonly string[] { return this.cleanupRoutes.get(role) ?? []; }
  private janitorTool(role: "trash-bag" | "litter-picker"): MutableEntity { return this.entitiesById.get(this.route(role)[0])!; }
  private phaseTool(janitor: MutableJanitor): MutableEntity {
    return this.janitorTool(janitor.cleanupPhase === "trash" ? "trash-bag" : "litter-picker");
  }
  private beginPass(phase: CleanupPhase): void {
    const janitor = this.janitor!;
    janitor.cleanupPhase = phase; janitor.targetEntityId = undefined; janitor.resume = undefined;
    janitor.stolenToolId = undefined; janitor.toolSearchSecondsRemaining = 0;
    if (phase === "trash") {
      janitor.trashIndex = 0; janitor.completedTrashIdsThisLap = [];
      janitor.targetEntityId = this.route("trash-can")[0];
    } else {
      janitor.litterIndex = 0; this.selectNextLitterTarget();
    }
    janitor.activity = "retrieving-tool";
  }
  private selectNextLitterTarget(): boolean {
    const janitor = this.janitor!; const route = this.route("litter");
    while (janitor.litterIndex < route.length) {
      const candidate = this.entitiesById.get(route[janitor.litterIndex]);
      if (candidate && !candidate.holderId && !candidate.containedBy) {
        janitor.targetEntityId = candidate.definition.id; return true;
      }
      janitor.litterIndex += 1;
    }
    janitor.targetEntityId = undefined; return false;
  }
  private releasePhaseTool(): void {
    const janitor = this.janitor!; const tool = this.phaseTool(janitor);
    if (tool.holderId === janitor.definition.id) this.releaseEntity(tool, true);
  }
  private startCurrentCleanupTarget(): void {
    const janitor = this.janitor!;
    if (janitor.cleanupPhase === "trash") {
      janitor.targetEntityId = this.route("trash-can")[janitor.trashIndex];
      janitor.activity = "walking-to-trash";
      return;
    }
    if (this.selectNextLitterTarget()) janitor.activity = "walking-to-litter";
    else { this.releasePhaseTool(); this.beginPass("trash"); }
  }
  private rememberCleanupTask(): void {
    const janitor = this.janitor!;
    if (!janitor.resume) janitor.resume = { activity: janitor.activity, targetEntityId: janitor.targetEntityId };
  }
  private beginReturnToTask(): void {
    const janitor = this.janitor!;
    janitor.navPath = undefined;
    janitor.activity = "returning"; janitor.activitySecondsRemaining = 0;
  }
  private resumeCleanupTask(): void {
    const janitor = this.janitor!; const resume = janitor.resume;
    janitor.resume = undefined; janitor.reactionReason = undefined;
    if (resume?.targetEntityId) janitor.targetEntityId = resume.targetEntityId;
    const target = janitor.targetEntityId ? this.entitiesById.get(janitor.targetEntityId) : undefined;
    if (janitor.cleanupPhase === "trash") {
      if (!target || target.definition.cleanup?.role !== "trash-can") this.startCurrentCleanupTarget();
      else janitor.activity = "walking-to-trash";
    } else if (!target || target.holderId || target.containedBy) {
      if (target) janitor.litterIndex = Math.max(janitor.litterIndex, this.route("litter").indexOf(target.definition.id) + 1);
      this.startCurrentCleanupTarget();
    } else janitor.activity = "walking-to-litter";
  }
  private playerActor(id: PlayerId): PlayerActorView | undefined {
    if (id === "goose") return { id, position: this.position, velocity: this.velocity, heldEntityId: this.heldEntityId,
      wingsSpread: this.wingsSpread, threatening: this.threatening };
    const player = this.secondPlayer;
    return player ? { id, position: player.position, velocity: player.velocity, heldEntityId: player.heldEntityId,
      wingsSpread: player.wingsSpread, threatening: player.threatening } : undefined;
  }
  private nearestPlayer(from: Readonly<Position>, predicate: (player: PlayerActorView) => boolean = () => true): PlayerActorView | undefined {
    return ([this.playerActor("goose"), this.playerActor("goose-2")].filter((player): player is PlayerActorView => Boolean(player))
      .filter(predicate).sort((left, right) => distance2d(from, left.position) - distance2d(from, right.position)
        || left.id.localeCompare(right.id)))[0];
  }
  private onJanitorToolStolen(entity: MutableEntity): void {
    const janitor = this.janitor; const cleanup = janitor?.definition.cleanup;
    if (!janitor || !cleanup || (entity.definition.cleanup?.role !== "trash-bag" && entity.definition.cleanup?.role !== "litter-picker")) return;
    this.rememberCleanupTask(); janitor.stolenToolId = entity.definition.id;
    janitor.toolSearchSecondsRemaining = cleanup.toolSearchSeconds;
    janitor.activity = "reacting"; janitor.reactionReason = "theft";
    janitor.activitySecondsRemaining = cleanup.reactionSeconds;
  }
  private recoverStolenTool(events: GameplayEvent[]): void {
    const janitor = this.janitor!; const tool = janitor.stolenToolId ? this.entitiesById.get(janitor.stolenToolId) : undefined;
    if (!tool) return;
    if (tool.holderId === "goose" || tool.holderId === "goose-2") this.releaseEntity(tool, false);
    tool.containedBy = undefined; this.releaseEntity(tool, true);
    janitor.stolenToolId = undefined;
    events.push({ type: "entity-recovered", actorId: janitor.definition.id, entityId: tool.definition.id, position: { ...tool.position } });
    janitor.activity = "retrieving-tool";
  }
  private updateToolRecovery(events: GameplayEvent[]): boolean {
    const janitor = this.janitor!; const cleanup = janitor.definition.cleanup!;
    const tool = janitor.stolenToolId ? this.entitiesById.get(janitor.stolenToolId) : this.phaseTool(janitor);
    if (!tool) return false;
    if (tool.holderId === janitor.definition.id) {
      janitor.stolenToolId = undefined; janitor.toolSearchSecondsRemaining = 0; this.resumeCleanupTask(); return true;
    }
    if (janitor.stolenToolId) {
      janitor.toolSearchSecondsRemaining = Math.max(0, janitor.toolSearchSecondsRemaining - FIXED_STEP);
      if (janitor.toolSearchSecondsRemaining <= 0) { this.recoverStolenTool(events); return true; }
    }
    if (tool.holderId === "goose" || tool.holderId === "goose-2") {
      const player = this.playerActor(tool.holderId);
      if (!player) return false;
      janitor.targetPlayerId = player.id;
      janitor.activity = "pursuing-tool";
      if (this.moveJanitorToward(player.position, cleanup.jogSpeed) || distance2d(janitor.position, player.position) <= cleanup.shooReach) {
        this.shooGoose(events, true, player.id);
      }
      return true;
    }
    janitor.activity = "retrieving-tool";
    const displaced = distance2d(tool.position, tool.definition.position) > 1.5;
    const reached = (janitor.stolenToolId || displaced)
      ? this.moveJanitorViaGraph(tool.position, janitor.stolenToolId ? cleanup.jogSpeed : janitor.definition.walkSpeed)
      : this.moveJanitorAlongCleanupRoute(tool, 0);
    if (reached) {
      this.acquireEntity(tool, janitor.definition.id); janitor.stolenToolId = undefined; janitor.toolSearchSecondsRemaining = 0;
      if (janitor.resume) this.resumeCleanupTask(); else this.startCurrentCleanupTarget();
    }
    return true;
  }

  private janitorCapEntityId(): string {
    return `${this.janitor?.definition.id ?? "janitor"}.cap`;
  }
  private findEntityByTag(tag: EntityTag): MutableEntity | undefined {
    for (const entity of this.entitiesById.values()) {
      if (entity.definition.tags?.includes(tag)) return entity;
    }
    return undefined;
  }
  private needsBeerSign(): boolean {
    const janitor = this.janitor;
    if (!janitor || !janitor.definition.beerSignPosition || janitor.beerSignPlaced) return false;
    return this.breweryTank?.spigotOpened === true && this.findEntityByTag("wet-floor-sign") !== undefined;
  }
  private checkGooseShakeTrashBag(events: GameplayEvent[], playerId: PlayerId): void {
    const heldId = playerId === "goose" ? this.heldEntityId : this.secondPlayer?.heldEntityId;
    if (!heldId) return;
    const held = this.entitiesById.get(heldId);
    if (held?.definition.cleanup?.role === "trash-bag") this.spillTrashBag(playerId, events);
  }
  private safeDropOffset(origin: Readonly<Position>, dx: number, dz: number): Position {
    const out: Position = { ...origin };
    this.rules.resolveMovement(origin, { x: origin.x + dx, y: origin.y, z: origin.z + dz }, out);
    return out;
  }
  /** If a drop lands on an active splash pad, toss it onto dry paving just outside the jets. */
  private dryDropSpot(origin: Readonly<Position>, dx: number, dz: number): Position {
    let spot = this.safeDropOffset(origin, dx, dz);
    const janitor = this.janitor;
    const pad = janitor ? this.entitiesById.get(janitor.definition.observedTargetId) : undefined;
    const radius = janitor?.definition.splashPadRadius;
    if (pad?.active && radius !== undefined) {
      const dist = distance2d(spot, pad.position);
      const dryRadius = radius + 1.25;
      if (dist < dryRadius) {
        const dirX = dist > 1e-4 ? (spot.x - pad.position.x) / dist : 1;
        const dirZ = dist > 1e-4 ? (spot.z - pad.position.z) / dist : 0;
        const dryCandidate: Position = { x: pad.position.x + dirX * dryRadius, y: origin.y, z: pad.position.z + dirZ * dryRadius };
        const out: Position = { ...spot };
        this.rules.resolveMovement(spot, dryCandidate, out);
        spot = out;
      }
    }
    return spot;
  }
  private spillTrashBag(actorId: string, events: GameplayEvent[]): boolean {
    const bagId = this.route("trash-bag")[0];
    const bag = bagId ? this.entitiesById.get(bagId) : undefined;
    if (!bag) return false;
    const origin = { x: bag.position.x, y: 0, z: bag.position.z };
    const contained = [...this.entitiesById.values()].filter((entity) => entity.containedBy === bag.definition.id);
    const spilledIds: string[] = [];
    const scatterOffsets: readonly [number, number][] = [
      [0.85, 0.35], [-0.78, 0.55], [0.15, -0.92], [-0.9, -0.4], [0.7, -0.7],
    ];
    contained.forEach((item, index) => {
      item.containedBy = undefined;
      const [ox, oz] = scatterOffsets[index % scatterOffsets.length];
      const spot = this.safeDropOffset(origin, ox, oz);
      this.placeEntity(item, spot, (index * 1.1) % (Math.PI * 2), spot.y);
      spilledIds.push(item.definition.id);
    });
    const spillTemplates: readonly { assetId: string; label: string }[] = [
      { assetId: "litter.crumpled-paper", label: "Spilled crumpled paper" },
      { assetId: "litter.chip-bag", label: "Spilled chip bag" },
      { assetId: "litter.food-tray", label: "Spilled food tray" },
    ];
    for (let i = 0; i < spillTemplates.length && spilledIds.length < 3; i += 1) {
      const spillId = `${bag.definition.id}.spill-${i}`;
      let item = this.entitiesById.get(spillId);
      if (item && !item.containedBy && !item.holderId) continue;
      const [ox, oz] = scatterOffsets[(spilledIds.length + i) % scatterOffsets.length];
      const spot = this.safeDropOffset(origin, ox, oz);
      if (!item) {
        const template = spillTemplates[i];
        const def: WorldEntityDefinition = {
          id: spillId,
          label: template.label,
          assetId: template.assetId,
          position: { ...spot },
          heading: i * 1.2,
          homeAreaId: this.rules.areaId,
          cleanup: { role: "litter", interactionRange: 0.72 },
          carryable: { interactionRange: 0.9, carryHeight: 0.68, carryDistance: 0.5 },
        };
        item = { definition: def, position: { ...spot }, heading: def.heading ?? 0, serviceCount: 0 };
        this.entitiesById.set(spillId, item);
        const litterRoute = this.cleanupRoutes.get("litter");
        if (litterRoute && !litterRoute.includes(spillId)) litterRoute.push(spillId);
      } else {
        item.containedBy = undefined;
        if (item.holderId) this.releaseEntity(item, false);
        this.placeEntity(item, spot, i * 1.2, spot.y);
      }
      spilledIds.push(spillId);
    }
    this.durableFacts.add(JANITOR_BAG_SPILLED_FACT_ID);
    events.push({ type: "trash-bag-spilled", actorId, bagId: bag.definition.id, litterIds: spilledIds, position: { ...origin } });
    return true;
  }
  private popJanitorCap(events: GameplayEvent[]): void {
    const janitor = this.janitor;
    if (!janitor || janitor.capOff || !janitor.definition.cleanup) return;
    janitor.capOff = true;
    janitor.capSearchSecondsRemaining = 10;
    const capId = this.janitorCapEntityId();
    const sideX = Math.cos(janitor.heading) * 0.82 - Math.sin(janitor.heading) * 0.25;
    const sideZ = -Math.sin(janitor.heading) * 0.82 - Math.cos(janitor.heading) * 0.25;
    const dropPos = this.dryDropSpot(janitor.position, sideX, sideZ);
    const capDef: WorldEntityDefinition = {
      id: capId,
      label: "Janitor's cap",
      assetId: "prop.janitor-cap",
      position: { ...dropPos },
      heading: janitor.heading + 0.5,
      homeAreaId: this.rules.areaId,
      essential: true,
      tags: ["janitor-cap"],
      carryable: { interactionRange: 1.05, carryHeight: 0.62, carryDistance: 0.48, stealableWhileHeld: true },
    };
    this.entitiesById.set(capId, {
      definition: capDef,
      position: { ...dropPos },
      heading: capDef.heading ?? 0,
      serviceCount: 0,
      restingOn: this.surfaceAt(dropPos)?.id,
    });
    events.push({ type: "janitor-cap-dropped", actorId: janitor.definition.id, capEntityId: capId, position: { ...dropPos } });
  }
  private dropJanitorHeldProps(actorId: string, events: GameplayEvent[]): void {
    const janitor = this.janitor; if (!janitor) return;
    for (const entity of this.entitiesById.values()) {
      if (entity.holderId !== janitor.definition.id) continue;
      this.releaseEntity(entity, false);
      const spot = this.dryDropSpot(janitor.position, -Math.sin(janitor.heading) * 0.55, -Math.cos(janitor.heading) * 0.55);
      this.placeEntity(entity, spot, entity.heading, spot.y);
      if (entity.definition.cleanup?.role === "trash-bag") this.spillTrashBag(actorId, events);
    }
  }
  private triggerJanitorSoaked(events: GameplayEvent[]): void {
    const janitor = this.janitor!;
    this.rememberCleanupTask();
    this.dropJanitorHeldProps("goose", events);
    this.popJanitorCap(events);
    janitor.activity = "soaked";
    janitor.activitySecondsRemaining = 2.0;
    janitor.soakedSecondsRemaining = 9.0;
    janitor.soakedGraceSeconds = 5.5;
    janitor.leavingSplashPad = true;
    janitor.navPath = undefined;
    this.durableFacts.add(JANITOR_SOAKED_FACT_ID);
    events.push({ type: "janitor-soaked", actorId: janitor.definition.id, position: { ...janitor.position } });
  }
  private triggerJanitorSlip(hazard: MutableEntity, events: GameplayEvent[]): void {
    const janitor = this.janitor!;
    this.rememberCleanupTask();
    this.dropJanitorHeldProps("goose", events);
    this.popJanitorCap(events);
    // Slide the banana peel out from under his boot so it does not re-trigger immediately.
    const slideX = -Math.sin(janitor.heading) * 0.65 + Math.cos(janitor.heading) * 0.25;
    const slideZ = -Math.cos(janitor.heading) * 0.65 - Math.sin(janitor.heading) * 0.25;
    const slidePos = this.safeDropOffset(hazard.position, slideX, slideZ);
    this.placeEntity(hazard, slidePos, hazard.heading + 0.9, slidePos.y);
    janitor.activity = "slipping";
    janitor.activitySecondsRemaining = 2.6;
    janitor.slipCooldownRemaining = 4.5;
    janitor.navPath = undefined;
    this.durableFacts.add(JANITOR_SLIPPED_FACT_ID);
    events.push({ type: "janitor-slipped", actorId: janitor.definition.id, hazardId: hazard.definition.id, position: { ...janitor.position } });
  }
  private restoreJanitorCap(events: GameplayEvent[]): void {
    const janitor = this.janitor!;
    const capId = this.janitorCapEntityId();
    const cap = this.entitiesById.get(capId);
    if (cap?.holderId) this.releaseEntity(cap, false);
    this.entitiesById.delete(capId);
    janitor.capOff = false;
    janitor.capSearchSecondsRemaining = 0;
    janitor.navPath = undefined;
    events.push({ type: "janitor-cap-recovered", actorId: janitor.definition.id, capEntityId: capId });
    if (this.needsBeerSign()) janitor.activity = "fetching-wet-sign";
    else if (janitor.resume) this.resumeCleanupTask();
    else this.startCurrentCleanupTarget();
  }
  private updateCapRecovery(events: GameplayEvent[]): boolean {
    const janitor = this.janitor!; const cleanup = janitor.definition.cleanup!;
    if (!janitor.capOff) return false;
    const capId = this.janitorCapEntityId();
    const cap = this.entitiesById.get(capId);
    janitor.capSearchSecondsRemaining = Math.max(0, janitor.capSearchSecondsRemaining - FIXED_STEP);
    if (!cap || janitor.capSearchSecondsRemaining <= 0) {
      this.restoreJanitorCap(events);
      return true;
    }
    if (cap.holderId === "goose" || cap.holderId === "goose-2") {
      const player = this.playerActor(cap.holderId);
      if (!player) { this.restoreJanitorCap(events); return true; }
      janitor.targetPlayerId = player.id;
      janitor.activity = "pursuing-cap";
      if (this.moveJanitorToward(player.position, cleanup.jogSpeed) || distance2d(janitor.position, player.position) <= cleanup.shooReach) {
        this.shooGoose(events, true, player.id);
      }
      return true;
    }
    janitor.activity = "retrieving-cap";
    const reached = distance2d(janitor.position, cap.position) <= 0.85
      || this.moveJanitorViaGraph(cap.position, cleanup.jogSpeed);
    if (reached) this.restoreJanitorCap(events);
    return true;
  }
  private updateBeerSignResponse(events: GameplayEvent[]): boolean {
    const janitor = this.janitor!; const cleanup = janitor.definition.cleanup!;
    const signTarget = janitor.definition.beerSignPosition;
    if (!this.needsBeerSign() || !signTarget) return false;
    const sign = this.findEntityByTag("wet-floor-sign");
    if (!sign) return false;
    if (janitor.activity !== "fetching-wet-sign" && janitor.activity !== "carrying-wet-sign" && janitor.activity !== "placing-wet-sign") {
      this.rememberCleanupTask();
      for (const entity of this.entitiesById.values()) {
        if (entity.holderId === janitor.definition.id && entity.definition.id !== sign.definition.id) {
          this.releaseEntity(entity, false);
          this.placeEntity(entity, janitor.position, entity.heading, janitor.position.y);
        }
      }
      janitor.navPath = undefined;
      janitor.activity = sign.holderId === janitor.definition.id ? "carrying-wet-sign" : "fetching-wet-sign";
    }
    if (janitor.activity === "fetching-wet-sign") {
      if (sign.holderId === janitor.definition.id) {
        janitor.navPath = undefined;
        janitor.activity = "carrying-wet-sign";
        return true;
      }
      if (sign.holderId === "goose" || sign.holderId === "goose-2") {
        const player = this.playerActor(sign.holderId);
        if (player) {
          janitor.targetPlayerId = player.id;
          if (this.moveJanitorToward(player.position, cleanup.jogSpeed) || distance2d(janitor.position, player.position) <= cleanup.shooReach) {
            this.shooGoose(events, true, player.id);
          }
        }
        return true;
      }
      const reached = distance2d(janitor.position, sign.position) <= 1.05
        || this.moveJanitorViaGraph(sign.position, cleanup.jogSpeed);
      if (reached) {
        sign.containedBy = undefined;
        this.acquireEntity(sign, janitor.definition.id);
        janitor.navPath = undefined;
        janitor.activity = "carrying-wet-sign";
      }
      return true;
    }
    if (janitor.activity === "carrying-wet-sign") {
      if (sign.holderId !== janitor.definition.id) {
        janitor.navPath = undefined;
        janitor.activity = "fetching-wet-sign";
        return true;
      }
      if (this.moveJanitorViaGraph(signTarget, cleanup.jogSpeed)) {
        const tankPos = this.breweryTank?.definition.position ?? signTarget;
        janitor.heading = Math.atan2(-(tankPos.x - janitor.position.x), -(tankPos.z - janitor.position.z));
        janitor.activity = "placing-wet-sign";
        janitor.activitySecondsRemaining = 1.1;
        janitor.navPath = undefined;
      }
      return true;
    }
    if (janitor.activity === "placing-wet-sign") {
      janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
      if (janitor.activitySecondsRemaining <= 0) {
        if (sign.holderId === janitor.definition.id) this.releaseEntity(sign, false);
        this.placeEntity(sign, signTarget, janitor.heading + Math.PI, signTarget.y);
        janitor.beerSignPlaced = true;
        this.durableFacts.add(JANITOR_WET_SIGN_FACT_ID);
        events.push({ type: "wet-floor-sign-placed", actorId: janitor.definition.id, signId: sign.definition.id, position: { ...sign.position } });
        janitor.activity = "scratching";
        janitor.activitySecondsRemaining = 1.4;
      }
      return true;
    }
    return false;
  }
  private moveJanitorViaGraph(destination: Readonly<Position>, speed = this.janitor!.definition.walkSpeed): boolean {
    const janitor = this.janitor!;
    const graph = janitor.definition.graph;
    const links = this.janitorGraphLinks;
    if (!graph || !links) return this.moveJanitorToward(destination, speed);
    const key = `${Math.round(destination.x * 2)},${Math.round(destination.z * 2)}`;
    if (janitor.navTargetKey !== key || !janitor.navPath) {
      janitor.navTargetKey = key;
      const canPass = janitor.definition.canWalkDirect ?? (() => true);
      janitor.navPath = routeOverGraph(graph, links, canPass, janitor.position, destination) ?? [{ ...destination }];
      janitor.navIndex = 0;
    }
    while (janitor.navIndex < janitor.navPath.length && distance2d(janitor.position, janitor.navPath[janitor.navIndex]) <= 0.35) {
      janitor.navIndex += 1;
    }
    const next = janitor.navPath[janitor.navIndex];
    if (next) {
      if (this.moveJanitorToward(next, speed)) janitor.navIndex += 1;
      return false;
    }
    return this.moveJanitorToward(destination, speed);
  }

  private updateJanitor(events: GameplayEvent[], honked: boolean): void {
    const janitor = this.janitor; if (!janitor) return;
    const definition = janitor.definition; const observedTarget = this.entitiesById.get(definition.observedTargetId);
    if (!observedTarget || observedTarget.active === undefined) return;
    janitor.shooCooldownRemaining = Math.max(0, janitor.shooCooldownRemaining - FIXED_STEP);
    janitor.soakedSecondsRemaining = Math.max(0, janitor.soakedSecondsRemaining - FIXED_STEP);
    janitor.soakedGraceSeconds = Math.max(0, janitor.soakedGraceSeconds - FIXED_STEP);
    janitor.slipCooldownRemaining = Math.max(0, janitor.slipCooldownRemaining - FIXED_STEP);
    janitor.spillCooldownRemaining = Math.max(0, janitor.spillCooldownRemaining - FIXED_STEP);
    if (!definition.cleanup) { this.updateLegacyJanitor(events, observedTarget); return; }
    const cleanup = definition.cleanup;

    if (janitor.activity === "slipping") {
      janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
      if (janitor.activitySecondsRemaining <= 0) {
        if (janitor.capOff) janitor.activity = "retrieving-cap";
        else if (this.needsBeerSign()) janitor.activity = "fetching-wet-sign";
        else this.beginReturnToTask();
      }
      return;
    }
    if (janitor.activity === "soaked") {
      janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
      if (janitor.activitySecondsRemaining <= 0) {
        if (janitor.capOff) janitor.activity = "retrieving-cap";
        else if (this.needsBeerSign()) janitor.activity = "fetching-wet-sign";
        else this.beginReturnToTask();
      }
      return;
    }
    if (janitor.activity === "reacting") {
      janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
      if (janitor.activitySecondsRemaining <= 0) {
        if (janitor.reactionReason === "theft") janitor.activity = "pursuing-tool";
        else if (janitor.reactionReason === "cap" && janitor.capOff) janitor.activity = "pursuing-cap";
        else if (janitor.capOff) janitor.activity = "retrieving-cap";
        else this.beginReturnToTask();
      }
      return;
    }
    if (janitor.activity === "shooing") {
      janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
      if (janitor.activitySecondsRemaining <= 0) {
        if (janitor.capOff) janitor.activity = "retrieving-cap";
        else if (janitor.stolenToolId) janitor.activity = "retrieving-tool";
        else if (this.needsBeerSign()) janitor.activity = "fetching-wet-sign";
        else this.beginReturnToTask();
      }
      return;
    }
    const moving = janitor.activity === "walking-to-trash" || janitor.activity === "walking-to-litter"
      || janitor.activity === "walking-to-pad" || janitor.activity === "returning"
      || janitor.activity === "pursuing-tool" || janitor.activity === "retrieving-tool"
      || janitor.activity === "chasing-goose" || janitor.activity === "pursuing-cap"
      || janitor.activity === "retrieving-cap" || janitor.activity === "fetching-wet-sign"
      || janitor.activity === "carrying-wet-sign";
    if (moving && janitor.slipCooldownRemaining <= 0) {
      for (const entity of this.entitiesById.values()) {
        if (!entity.definition.tags?.includes("slip-hazard") || entity.holderId || entity.containedBy) continue;
        if (distance2d(janitor.position, entity.position) <= 0.62) {
          this.triggerJanitorSlip(entity, events);
          return;
        }
      }
    }
    if (definition.splashPadRadius !== undefined && janitor.leavingSplashPad
      && distance2d(janitor.position, observedTarget.position) > definition.splashPadRadius + 0.65) {
      janitor.leavingSplashPad = false;
    }
    if (observedTarget.active && definition.splashPadRadius !== undefined && janitor.soakedGraceSeconds <= 0
      && !janitor.leavingSplashPad
      && distance2d(janitor.position, observedTarget.position) <= definition.splashPadRadius) {
      this.triggerJanitorSoaked(events);
      return;
    }
    if (janitor.capOff && this.updateCapRecovery(events)) return;
    if (this.updateBeerSignResponse(events)) return;
    if (janitor.activity === "pursuing-tool" || janitor.activity === "retrieving-tool" || this.phaseTool(janitor).holderId !== definition.id) {
      if (this.updateToolRecovery(events)) return;
    }
    if (janitor.activity === "chasing-goose") {
      const player = this.playerActor(janitor.targetPlayerId ?? "goose") ?? this.nearestPlayer(janitor.position);
      janitor.chaseSecondsRemaining = Math.max(0, janitor.chaseSecondsRemaining - FIXED_STEP);
      if (!player || janitor.chaseSecondsRemaining <= 0 || distance2d(janitor.position, player.position) > 9.5) {
        janitor.shooCooldownRemaining = 6.0;
        janitor.activity = "reacting";
        janitor.reactionReason = undefined;
        janitor.activitySecondsRemaining = 0.7;
        return;
      }
      if (this.moveJanitorToward(player.position, cleanup.jogSpeed) || distance2d(janitor.position, player.position) <= cleanup.shooReach) {
        this.shooGoose(events, false, player.id);
      }
      return;
    }
    const startlingPlayer = this.nearestPlayer(janitor.position, (player) => honked || player.wingsSpread || player.threatening);
    if (startlingPlayer && distance2d(janitor.position, startlingPlayer.position) <= cleanup.fumbleRadius) {
      if (janitor.activity === "picking-litter") {
        const entityId = janitor.targetEntityId; if (!entityId) return;
        this.rememberCleanupTask(); janitor.activity = "reacting"; janitor.reactionReason = "fumble";
        janitor.activitySecondsRemaining = cleanup.reactionSeconds;
        this.popJanitorCap(events);
        events.push({ type: "janitor-fumbled", actorId: definition.id, entityId }); return;
      }
      const bag = this.janitorTool("trash-bag");
      if ((janitor.activity === "walking-to-trash" || janitor.activity === "emptying-trash")
        && bag.holderId === definition.id && janitor.spillCooldownRemaining <= 0) {
        this.rememberCleanupTask();
        this.dropJanitorHeldProps(startlingPlayer.id, events);
        if (janitor.activity === "emptying-trash") this.popJanitorCap(events);
        janitor.activity = "reacting"; janitor.reactionReason = "fumble";
        janitor.activitySecondsRemaining = cleanup.reactionSeconds;
        janitor.spillCooldownRemaining = 5;
        return;
      }
      if (janitor.activity === "inspecting" && !janitor.capOff) {
        this.popJanitorCap(events);
        janitor.activity = "reacting"; janitor.reactionReason = "fumble";
        janitor.activitySecondsRemaining = cleanup.reactionSeconds;
        return;
      }
    }
    const working = janitor.activity === "walking-to-trash" || janitor.activity === "emptying-trash"
      || janitor.activity === "walking-to-litter" || janitor.activity === "picking-litter" || janitor.activity === "returning";
    const nearbyPlayer = this.nearestPlayer(janitor.position);
    if (working && nearbyPlayer && janitor.shooCooldownRemaining <= 0 && distance2d(janitor.position, nearbyPlayer.position) <= cleanup.shooRadius) {
      this.rememberCleanupTask(); janitor.targetPlayerId = nearbyPlayer.id; janitor.chaseSecondsRemaining = 4.5; janitor.activity = "chasing-goose"; return;
    }
    if (!observedTarget.active && working && !janitor.resume
      && distance2d(janitor.position, definition.investigationPosition) <= definition.noticeRadius) {
      this.rememberCleanupTask(); janitor.activity = "walking-to-pad"; janitor.activitySecondsRemaining = 0;
    } else if (observedTarget.active && (janitor.activity === "walking-to-pad" || janitor.activity === "inspecting")) {
      janitor.activity = "scratching"; janitor.activitySecondsRemaining = definition.scratchSeconds;
    }
    switch (janitor.activity) {
      case "walking-to-pad":
        if (this.moveJanitorToward(definition.investigationPosition)) { janitor.activity = "inspecting"; janitor.activitySecondsRemaining = definition.inspectSeconds; }
        break;
      case "inspecting":
        janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
        if (janitor.activitySecondsRemaining <= 0) {
          janitor.soakedGraceSeconds = 4.5;
          janitor.leavingSplashPad = true;
          observedTarget.active = true;
          events.push({ type: "device-state-changed", actorId: definition.id, targetId: observedTarget.definition.id, active: true });
          this.beginReturnToTask();
        }
        break;
      case "scratching":
        janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
        if (janitor.activitySecondsRemaining <= 0) this.beginReturnToTask();
        break;
      case "returning": {
        const target = janitor.resume?.targetEntityId ? this.entitiesById.get(janitor.resume.targetEntityId) : undefined;
        const destination = target?.position ?? definition.guardPosition;
        if (this.moveJanitorViaGraph(destination)) this.resumeCleanupTask();
        break;
      }
      case "walking-to-trash": {
        const target = janitor.targetEntityId ? this.entitiesById.get(janitor.targetEntityId) : undefined;
        if (!target) { this.startCurrentCleanupTarget(); break; }
        if (this.moveJanitorAlongCleanupRoute(target, target.definition.cleanup?.interactionRange ?? 0)) {
          janitor.activity = "emptying-trash"; janitor.activitySecondsRemaining = cleanup.emptySeconds;
        }
        break;
      }
      case "emptying-trash": {
        janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
        if (janitor.activitySecondsRemaining > 0) break;
        const target = janitor.targetEntityId ? this.entitiesById.get(janitor.targetEntityId) : undefined;
        if (target) {
          target.serviceCount += 1; janitor.completedTrashIdsThisLap.push(target.definition.id);
          events.push({ type: "trash-can-emptied", actorId: definition.id, entityId: target.definition.id });
        }
        janitor.trashIndex += 1;
        if (janitor.trashIndex >= this.route("trash-can").length) { this.releasePhaseTool(); this.beginPass("litter"); }
        else this.startCurrentCleanupTarget();
        break;
      }
      case "walking-to-litter": {
        const target = janitor.targetEntityId ? this.entitiesById.get(janitor.targetEntityId) : undefined;
        if (!target || target.holderId || target.containedBy) {
          janitor.litterIndex += 1; this.startCurrentCleanupTarget(); break;
        }
        if (this.moveJanitorAlongCleanupRoute(target, target.definition.cleanup?.interactionRange ?? 0)) {
          janitor.activity = "picking-litter"; janitor.activitySecondsRemaining = cleanup.pickupSeconds;
        }
        break;
      }
      case "picking-litter": {
        const target = janitor.targetEntityId ? this.entitiesById.get(janitor.targetEntityId) : undefined;
        if (!target || target.holderId || target.containedBy) { janitor.litterIndex += 1; this.startCurrentCleanupTarget(); break; }
        janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
        if (janitor.activitySecondsRemaining > 0) break;
        const bag = this.janitorTool("trash-bag"); target.containedBy = bag.definition.id; target.serviceCount += 1;
        Object.assign(target.position, bag.position);
        events.push({ type: "litter-picked-up", actorId: definition.id, entityId: target.definition.id, containerId: bag.definition.id });
        janitor.litterIndex += 1; this.startCurrentCleanupTarget();
        break;
      }
      case "guarding": this.beginPass("trash"); break;
      default: break;
    }
  }
  private updateLegacyJanitor(events: GameplayEvent[], target: MutableEntity): void {
    const janitor = this.janitor!; const definition = janitor.definition;
    if (!target.active && (janitor.activity === "guarding" || janitor.activity === "returning")
      && distance2d(janitor.position, definition.investigationPosition) <= definition.noticeRadius) {
      janitor.activity = "walking-to-pad"; janitor.activitySecondsRemaining = 0;
    } else if (target.active && (janitor.activity === "walking-to-pad" || janitor.activity === "inspecting")) {
      janitor.activity = "scratching"; janitor.activitySecondsRemaining = definition.scratchSeconds;
    }
    switch (janitor.activity) {
      case "walking-to-pad":
        if (this.moveJanitorToward(definition.investigationPosition)) { janitor.activity = "inspecting"; janitor.activitySecondsRemaining = definition.inspectSeconds; }
        break;
      case "inspecting":
        janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
        if (janitor.activitySecondsRemaining <= 0) {
          target.active = true;
          events.push({ type: "device-state-changed", actorId: definition.id, targetId: target.definition.id, active: true });
          janitor.activity = "returning";
        }
        break;
      case "scratching":
        janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
        if (janitor.activitySecondsRemaining <= 0) janitor.activity = "returning";
        break;
      case "returning": if (this.moveJanitorToward(definition.guardPosition)) janitor.activity = "guarding"; break;
      case "shooing":
        janitor.activitySecondsRemaining = Math.max(0, janitor.activitySecondsRemaining - FIXED_STEP);
        if (janitor.activitySecondsRemaining <= 0) janitor.activity = "guarding";
        break;
      case "guarding": {
        const player = this.nearestPlayer(definition.guardPosition);
        if (player && distance2d(player.position, definition.guardPosition) <= definition.guardRadius) this.shooGoose(events, false, player.id);
        break;
      }
      default: break;
    }
  }
  private updateSplashKids(events: GameplayEvent[]): void {
    for (const child of this.splashKids) {
      const definition = child.definition; const target = this.entitiesById.get(definition.observedTargetId);
      if (!target || target.active === undefined) continue;
      const threat = this.nearestPlayer(child.position, (player) => player.threatening || player.wingsSpread);
      const threatened = Boolean(threat && distance2d(child.position, threat.position) <= definition.threatRadius);
      if (threatened && child.activity !== "frightened" && child.activity !== "crying") {
        child.activity = "frightened"; child.activitySecondsRemaining = 0;
        child.destination = this.chooseSplashKidRetreat(child, threat?.position);
        events.push({ type: "splash-kid-frightened", actorId: definition.id, position: { ...child.position } });
      }
      if (child.activity === "frightened") {
        if (child.destination && this.moveSplashKidToward(child, child.destination, definition.fleeSpeed)) {
          child.activity = "crying"; child.activitySecondsRemaining = definition.crySeconds;
        }
        continue;
      }
      if (child.activity === "crying") {
        child.activitySecondsRemaining = threatened ? definition.crySeconds : Math.max(0, child.activitySecondsRemaining - FIXED_STEP);
        if (child.activitySecondsRemaining <= 0) {
          if (target.active) { child.activity = "returning"; child.destination = { ...definition.playRoute[0] }; }
          else child.activity = "away";
        }
        continue;
      }
      if (!target.active) {
        if (child.activity === "playing" || child.activity === "splashing" || child.activity === "returning") {
          child.activity = "disappointed"; child.activitySecondsRemaining = definition.disappointedSeconds; child.destination = undefined;
        } else if (child.activity === "disappointed") {
          child.activitySecondsRemaining = Math.max(0, child.activitySecondsRemaining - FIXED_STEP);
          if (child.activitySecondsRemaining <= 0) {
            child.activity = "walking-away";
            child.destination = this.chooseSplashKidRetreat(child);
          }
        } else if (child.activity === "walking-away" && child.destination
          && this.moveSplashKidToward(child, child.destination, definition.playSpeed)) child.activity = "away";
        continue;
      }
      if (child.activity === "disappointed" || child.activity === "walking-away" || child.activity === "away") {
        child.activity = "returning"; child.activitySecondsRemaining = 0; child.destination = { ...definition.playRoute[0] };
      }
      if (child.activity === "returning") {
        if (child.destination && this.moveSplashKidToward(child, child.destination, definition.playSpeed)) {
          child.activity = "playing"; child.routeIndex = Math.min(1, definition.playRoute.length - 1); child.destination = undefined;
        }
        continue;
      }
      if (child.activity === "splashing") {
        child.activitySecondsRemaining = Math.max(0, child.activitySecondsRemaining - FIXED_STEP);
        if (child.activitySecondsRemaining <= 0) child.activity = "playing";
        continue;
      }
      if (child.activity === "playing") {
        const destination = definition.playRoute[child.routeIndex];
        if (this.moveSplashKidToward(child, destination, definition.playSpeed)) {
          child.routeIndex = (child.routeIndex + 1) % definition.playRoute.length;
          if ((definition.splashSeconds ?? 0) > 0) { child.activity = "splashing"; child.activitySecondsRemaining = definition.splashSeconds!; }
        }
      }
    }
  }
  /**
   * Scatter instead of flocking: prefer spots on the far side of the kid from the goose
   * (or simply nearby when walking off), and avoid spots another kid is already heading to.
   */
  private chooseSplashKidRetreat(child: MutableSplashKid, threat?: Readonly<Position>): Position {
    const claimed = this.splashKids.filter((other) => other !== child && other.destination
      && (other.activity === "frightened" || other.activity === "walking-away" || other.activity === "crying" || other.activity === "away"))
      .map((other) => other.destination!);
    const awayX = threat ? child.position.x - threat.x : 0; const awayZ = threat ? child.position.z - threat.z : 0;
    const awayLength = Math.hypot(awayX, awayZ);
    let best = child.definition.retreatPositions[0]; let bestScore = -Infinity;
    for (const candidate of child.definition.retreatPositions) {
      const dx = candidate.x - child.position.x; const dz = candidate.z - child.position.z; const distance = Math.hypot(dx, dz);
      let score = -distance;
      if (threat) {
        // Running toward the goose is worst; running straight away from it is best.
        const alignment = awayLength > 1e-6 && distance > 1e-6 ? (dx * awayX + dz * awayZ) / (distance * awayLength) : 0;
        score = alignment * 6 + distance2d(candidate, threat) * 0.5 - distance * 0.25;
      }
      if (claimed.some((spot) => distance2d(spot, candidate) < 1.5)) score -= 20;
      if (score > bestScore) { bestScore = score; best = candidate; }
    }
    return { ...best };
  }
  private moveSplashKidToward(child: MutableSplashKid, destination: Readonly<Position>, speed: number): boolean {
    const dx = destination.x - child.position.x; const dz = destination.z - child.position.z;
    const distance = Math.hypot(dx, dz); const step = speed * FIXED_STEP;
    if (distance <= step) { Object.assign(child.position, destination); return true; }
    const goalX = dx / distance; const goalZ = dz / distance;
    const resolve: CharacterBody["resolve"] = (current, proposed, output) => { this.rules.resolveMovement(current, proposed, output); };
    const steered = steerAroundCharacters(child.definition.id, child.position, CHARACTER_RADIUS.splashKid, goalX, goalZ, this.avoidance,
      { goalDistance: distance, resolve });
    child.heading = Math.atan2(-steered.x, -steered.z);
    child.position.x += steered.x * step; child.position.z += steered.z * step;
    return false;
  }
  private moveJanitorToward(destination: Readonly<Position>, speed = this.janitor!.definition.walkSpeed): boolean {
    const janitor = this.janitor!; const dx = destination.x - janitor.position.x; const dz = destination.z - janitor.position.z;
    const distance = Math.hypot(dx, dz); const step = speed * FIXED_STEP;
    if (distance <= step) { Object.assign(janitor.position, destination); return true; }
    let goalX = dx / distance; let goalZ = dz / distance;
    // Avoid walking through the splash pad whenever its jets are on.
    const pad = this.entitiesById.get(janitor.definition.observedTargetId);
    const padRadius = janitor.definition.splashPadRadius;
    if (pad?.active && padRadius !== undefined) {
      const avoidRadius = padRadius + 0.65;
      const rx = janitor.position.x - pad.position.x;
      const rz = janitor.position.z - pad.position.z;
      const padDist = Math.hypot(rx, rz);
      const outX = padDist > 1e-4 ? rx / padDist : 1;
      const outZ = padDist > 1e-4 ? rz / padDist : 0;
      const movingInward = goalX * outX + goalZ * outZ < -0.05;
      if (padDist < avoidRadius - 0.15) {
        // Already inside the wet pad: walk straight out toward dry paving!
        const blendX = outX * 0.85 + goalX * 0.25;
        const blendZ = outZ * 0.85 + goalZ * 0.25;
        const len = Math.hypot(blendX, blendZ) || 1;
        goalX = blendX / len; goalZ = blendZ / len;
      } else if (padDist < avoidRadius + 0.55 && movingInward) {
        // Skirting the outer rim of the active splash pad: wrap tangentially around it.
        const cwX = -outZ; const cwZ = outX;
        const ccwX = outZ; const ccwZ = -outX;
        const cwDot = cwX * goalX + cwZ * goalZ;
        const ccwDot = ccwX * goalX + ccwZ * goalZ;
        if (janitor.padWrapSide === undefined || Math.abs(cwDot - ccwDot) > 0.25) {
          janitor.padWrapSide = cwDot >= ccwDot ? 1 : -1;
        }
        const tanX = janitor.padWrapSide === 1 ? cwX : ccwX;
        const tanZ = janitor.padWrapSide === 1 ? cwZ : ccwZ;
        const pushOut = padDist < avoidRadius ? 0.35 : 0.05;
        const wrapX = tanX + outX * pushOut;
        const wrapZ = tanZ + outZ * pushOut;
        const len = Math.hypot(wrapX, wrapZ) || 1;
        goalX = wrapX / len; goalZ = wrapZ / len;
      } else if (padDist >= avoidRadius + 0.9) {
        janitor.padWrapSide = undefined;
      }
    }
    const resolve: CharacterBody["resolve"] = (current, proposed, output) => { this.rules.resolveMovement(current, proposed, output); };
    const chasing = janitor.activity === "chasing-goose" || janitor.activity === "pursuing-tool"
      || janitor.activity === "pursuing-cap" || janitor.activity === "fetching-wet-sign";
    const steered = steerAroundCharacters(janitor.definition.id, janitor.position, CHARACTER_RADIUS.janitor, goalX, goalZ, this.avoidance,
      { ignoreId: chasing ? (janitor.targetPlayerId ?? "goose") : undefined, goalDistance: distance, resolve });
    janitor.heading = Math.atan2(-steered.x, -steered.z);
    janitor.position.x += steered.x * step; janitor.position.z += steered.z * step;
    return false;
  }
  private moveJanitorIntoCleanupRange(target: MutableEntity): boolean {
    const range = target.definition.cleanup?.interactionRange ?? 0;
    const distance = distance2d(this.janitor!.position, target.position);
    if (distance <= range) return true;
    const janitor = this.janitor!;
    this.moveJanitorToward(target.position);
    return distance2d(janitor.position, target.position) <= range;
  }
  private moveJanitorAlongCleanupRoute(target: MutableEntity, range: number): boolean {
    const janitor = this.janitor!; const waypoints = target.definition.cleanup?.routeWaypoints ?? [];
    if (janitor.routeEntityId !== target.definition.id) {
      janitor.routeEntityId = target.definition.id;
      janitor.routeWaypointIndex = waypoints.reduce((closest, waypoint, index) =>
        distance2d(janitor.position, waypoint) < distance2d(janitor.position, waypoints[closest]) ? index : closest, 0);
    }
    while (janitor.routeWaypointIndex < waypoints.length
      && distance2d(janitor.position, waypoints[janitor.routeWaypointIndex]) <= 0.35) janitor.routeWaypointIndex += 1;
    const waypoint = waypoints[janitor.routeWaypointIndex];
    if (waypoint) {
      if (this.moveJanitorToward(waypoint)) janitor.routeWaypointIndex += 1;
      return false;
    }
    if (range > 0) return this.moveJanitorIntoCleanupRange(target);
    return this.moveJanitorToward(target.position);
  }
  private shooGoose(events: GameplayEvent[], retrievingTool: boolean, playerId: PlayerId = "goose"): void {
    const janitor = this.janitor!;
    const player = this.playerActor(playerId); if (!player) return;
    janitor.heading = Math.atan2(-(player.position.x - janitor.position.x), -(player.position.z - janitor.position.z));
    if (!retrievingTool && janitor.definition.cleanup) this.rememberCleanupTask();
    janitor.activity = "shooing"; janitor.activitySecondsRemaining = janitor.definition.shooSeconds; janitor.shooCooldownRemaining = SHOO_COOLDOWN_SECONDS;
    this.pushGooseAway(janitor.definition.id, janitor.position, events, playerId);
  }
  /** The shared non-violent setback: a short push away from someone, which makes the goose let go. */
  private pushGooseAway(actorId: string, from: Readonly<Position>, events: GameplayEvent[], playerId: PlayerId = "goose"): void {
    const player = this.playerActor(playerId); if (!player) return;
    const dx = player.position.x - from.x; const dz = player.position.z - from.z;
    const length = Math.max(0.0001, Math.hypot(dx, dz));
    if (playerId === "goose") {
      this.pushDirection.x = dx / length; this.pushDirection.z = dz / length;
      this.spookedSeconds = SHOO_PUSH_SECONDS;
    }
    player.velocity.x = 0; player.velocity.z = 0;
    this.dropHeldEntity(events, playerId);
    events.push({ type: "goose-shooed", actorId, targetId: playerId, position: { ...player.position } });
  }
  /** The narrow view of the world café people act through; every grab and release uses the goose's rules. */
  private cafeWorld(events: GameplayEvent[], honked: boolean): CafeWorld {
    const view = (entity: MutableEntity) => ({
      id: entity.definition.id, position: { ...entity.position }, homePosition: { ...entity.definition.position },
      holderId: entity.holderId, containedBy: entity.containedBy, condition: entity.condition, orderFor: entity.orderFor,
      restingOn: entity.restingOn, restingKind: entity.restingOn ? this.surface(entity.restingOn)?.kind : undefined,
      tags: entity.definition.tags ?? [], active: entity.active, interactionPoint: entity.definition.controller?.interactionPoint,
    });
    const geese = ([this.playerActor("goose"), this.playerActor("goose-2")].filter((player): player is PlayerActorView => Boolean(player)))
      .map((player) => ({ id: player.id, position: { ...player.position }, heldEntityId: player.heldEntityId,
        startling: honked || player.wingsSpread || player.threatening }));
    return {
      goose: geese[0], geese,
      entity: (id) => { const entity = this.entitiesById.get(id); return entity ? view(entity) : undefined; },
      entities: () => [...this.entitiesById.values()].map(view),
      surface: (id) => this.surface(id),
      acquire: (entityId, actorId) => {
        const entity = this.entitiesById.get(entityId);
        if (!entity || !this.acquireEntity(entity, actorId)) return false;
        events.push({ type: "entity-grabbed", actorId, entityId });
        return true;
      },
      place: (entityId, actorId, at, heading) => {
        const entity = this.entitiesById.get(entityId); if (!entity || entity.holderId !== actorId) return false;
        this.releaseEntity(entity, false); this.placeEntity(entity, at, heading, at.y);
        events.push({ type: "entity-dropped", actorId, entityId, position: { ...entity.position } });
        return true;
      },
      setCondition: (entityId, condition, orderFor) => {
        const entity = this.entitiesById.get(entityId); if (!entity) return;
        entity.condition = condition; entity.orderFor = orderFor;
      },
      setActive: (entityId, active, actorId) => {
        const entity = this.entitiesById.get(entityId); if (!entity || entity.active === undefined || entity.active === active) return;
        entity.active = active;
        events.push({ type: "device-state-changed", actorId, targetId: entityId, active });
      },
      pushGoose: (actorId, from, playerId) => this.pushGooseAway(actorId, from, events, playerId ?? "goose"),
      recordFact: (factId) => { this.durableFacts.add(factId); },
      emit: (event) => { events.push(event); },
    };
  }
  /** The narrow view of the world gallery people act through; every grab and release uses the goose's rules. */
  private galleryWorld(events: GameplayEvent[], honked: boolean): GalleryWorld {
    const view = (entity: MutableEntity) => ({
      id: entity.definition.id, position: { ...entity.position }, homePosition: { ...entity.definition.position },
      holderId: entity.holderId, containedBy: entity.containedBy,
      restingOn: entity.restingOn, restingKind: entity.restingOn ? this.surface(entity.restingOn)?.kind : undefined,
      tags: entity.definition.tags ?? [], active: entity.active,
    });
    const geese = ([this.playerActor("goose"), this.playerActor("goose-2")].filter((player): player is PlayerActorView => Boolean(player)))
      .map((player) => ({ id: player.id, position: { ...player.position }, heldEntityId: player.heldEntityId,
        startling: honked || player.wingsSpread || player.threatening }));
    return {
      geese,
      entity: (id) => { const entity = this.entitiesById.get(id); return entity ? view(entity) : undefined; },
      entities: () => [...this.entitiesById.values()].map(view),
      acquire: (entityId, actorId) => {
        const entity = this.entitiesById.get(entityId);
        if (!entity || !this.acquireEntity(entity, actorId)) return false;
        events.push({ type: "entity-grabbed", actorId, entityId });
        return true;
      },
      place: (entityId, actorId, at, heading) => {
        const entity = this.entitiesById.get(entityId); if (!entity || entity.holderId !== actorId) return false;
        this.releaseEntity(entity, false); this.placeEntity(entity, at, heading, at.y);
        events.push({ type: "entity-dropped", actorId, entityId, position: { ...entity.position } });
        return true;
      },
      setActive: (entityId, active, actorId) => {
        const entity = this.entitiesById.get(entityId); if (!entity || entity.active === undefined || entity.active === active) return;
        entity.active = active;
        events.push({ type: "device-state-changed", actorId, targetId: entityId, active });
      },
      pushGoose: (actorId, from, playerId) => this.pushGooseAway(actorId, from, events, playerId ?? "goose"),
      recordFact: (factId) => { this.durableFacts.add(factId); },
      emit: (event) => { events.push(event); },
    };
  }
  private leavePoop(events: GameplayEvent[]): void {
    this.idleSeconds = 0; const id = `goose-poop-${this.poopSequence++}`;
    const position = { x: this.position.x + Math.sin(this.heading) * 0.34, y: this.position.y, z: this.position.z + Math.cos(this.heading) * 0.34 };
    this.poopRecords.push({ id, position }); if (this.poopRecords.length > MAX_GOOSE_POOPS) this.poopRecords.shift();
    events.push({ type: "goose-pooped", actorId: "goose", poopId: id, position: { ...position } });
  }
}
