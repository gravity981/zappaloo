// The game world scene (sw-architecture.md 3.1, 3.5, 14.4; GAME-01, GAME-02, GAME-03, GAME-07, GAME-09, GAME-10,
// GAME-19). It draws the active map and the player's figure, reads the arrow keys and taps, and follows the player
// with the camera at the map's zoom. What the map means (collisions, paths, portals, draw order) is in the plain
// modules next to it; this scene only wires them to Phaser.
import { gameRandom } from "./random.ts";
import Phaser from "phaser";
import { walkable, playerCollisionEllipse } from "./collision.ts";
import { MARKER_RED, proximityAlpha, wallMarker } from "./wall-marker.ts";
import { walkFrameIndex } from "./figures.ts";
import { Atmosphere } from "./atmosphere.ts";
import { SpecialAnimations, type SpecialObject } from "./special-animation.ts";
import {
  MIST_CSS,
  atmospherePlan,
  prefersReducedMotion,
  type AtmospherePlan,
} from "./atmosphere-plan.ts";
import { sheetAnimationSource, TileAnimations, type AnimatedPicture } from "./tile-animation.ts";
import { BubbleBoard, type BubbleParticipant } from "./bubble-board.ts";
import { GREETING_BUBBLE_CLOSE_TILES, GREETING_BUBBLE_OPEN_TILES } from "./bubble.ts";
import { ObjectLabelLayer, measureObjectLabelText } from "./object-label-layer.ts";
import {
  chooseObjectLabels,
  objectLabelBox,
  objectLabelHeight,
  objectLabelWidth,
} from "./object-labels.ts";
import { NpcCrowd } from "./npc-crowd.ts";
import { npcTitle, npcKey } from "./npc-texts.ts";
import { GuestCrowd } from "./guest-crowd.ts";
import type { GuestFigure, PublicNpc, WorldObjectAction } from "@zappaloo/shared";
import { figureDepth, figureOcclusionSegment, occlusionSegmentRelation } from "./draw-order.ts";
import { distanceToRect, interiorPoint, mapBounds, type Point, tileToPixel } from "./geometry.ts";
import { cellKey, findPath, reachableCells, type Cell } from "./pathfinding.ts";
import {
  navigationGrid,
  warmSteps,
  type NavigationGrid,
  nearestReachablePoint,
  routeToPoint,
  startCells,
  walkRoute,
} from "./navigation.ts";
import {
  directionOf,
  keyDirection,
  SPEED_TILES_PER_SECOND,
  stepPosition,
  walkLength,
  WalkWatch,
  type Direction,
} from "./movement.ts";
import { portalAt, spawnPosition } from "./entry.ts";
import { burstDistance } from "./pickup-burst.ts";
import {
  actionOf,
  arrivedAt,
  clickableAt,
  clickableInReach,
  collectibleUnder,
  MAX_SPARKLES,
  nextShineDelay,
  nextSparkleDelay,
  shineGradient,
  visibleEdge,
  visiblePoint,
  type PlacedPicture,
} from "./interaction.ts";
import { playerSpritePosition } from "./player-anchor.ts";
import {
  AlphaMasks,
  coverOfPicture,
  coversOfTileLayer,
  MARKER_DEPTH,
  SilhouetteLayer,
  type MarkerShape,
} from "./silhouette-layer.ts";
import type { Cover } from "./silhouette.ts";
import { isTypingTarget } from "./keys.ts";
import { startsPaused } from "./pause.ts";
import { figureFeetOffset } from "./figure-feet.ts";
import { SHADOW_DEPTH_BELOW, figureShadow, figureShadowSpec } from "./figure-shadow.ts";
import { PORTAL_ARROW_BOB, PORTAL_ARROW_HOVER, PORTAL_ARROW_RISE } from "./portal-arrow.ts";
import { EdgeIndicatorLayer } from "./edge-indicators.ts";
import { JoystickLayer } from "./joystick-layer.ts";
import { SteeringGesture } from "./steering.ts";
import {
  afterPaint,
  hideLoadingOverlay,
  loadingOverlayWait,
  preloadLoadingArt,
  showLoadingOverlay,
} from "./loading-overlay.ts";
import {
  pictureRef,
  pictureRegion,
  pictureSprite,
  registerPictures,
  setTilesetPicture,
  showPicture,
} from "./pictures.ts";
import { hideWhiteout, showWhiteout } from "./whiteout.ts";
import {
  hideStartScreen,
  LOADER_SHARE,
  MAP_DRAWN,
  pickStepText,
  setStartProgress,
  startScreenIsUp,
} from "./start-screen.ts";
import {
  indicatorBox,
  indicatorInsets,
  indicatorPlace,
  isOutside,
  labelSide,
  labelWidth,
  selectIndicators,
  indicatorShown,
  portalWantsIndicator,
  indicatorSymbol,
  type IndicatorSymbol,
  type Rect,
} from "./indicators.ts";
import { NO_DEBUG_SWITCHES, parseDebugSwitches, type DebugSwitches } from "./debug-switches.ts";
import { glowRuns } from "./glow-culling.ts";
import { isoCullWithTallTiles } from "./iso-cull.ts";
import { alignTallTiles } from "./tall-tiles.ts";
import { ViewCuller } from "./view-culling.ts";
import { FramePacer, SETTLE_MS } from "./frame-pacing.ts";
import { gameAudioOf, MAP_FADE_S } from "./game-audio.ts";
import {
  GLOW_COLOR,
  NO_FEEDBACK,
  PULSE_MS,
  nextFeedback,
  objectGlowStrength,
  type FeedbackEvent,
  type WalkFeedback,
} from "./walk-feedback.ts";
import {
  applyFaceGuides,
  tilesetImageKey,
  type ClickableArea,
  type ParsedMap,
  type TileDraw,
} from "./map-model.ts";
import { lowerOutline } from "./face-guide.ts";
import type { FigureData, LoadedWorld } from "./world-data.ts";
import {
  ENGINE_CONFIG_REGISTRY_KEY,
  PIXEL_RATIO_REGISTRY_KEY,
  WORLD_SCENE_KEY,
  type GameGuides,
  type GameEngineOptions,
  type GameHost,
  type GameSelection,
  type GameView,
} from "./host.ts";

/** An object or portal that may get an edge indicator when it lies outside the view (GAME-26). */
interface IndicatorSource {
  id: string;
  kind: "object" | "portal";
  /** What its indicator shows: by the action for an object or NPC, a location pin for a portal. */
  symbol: IndicatorSymbol;
  label: string;
  /** Its bounds and centre in map pixels. */
  bounds: Rect;
  centre: Point;
  /** The point a tap on the indicator taps, where the object is now: the same as a tap on the object itself. */
  tap: () => Point;
  /** How far the label lifts above the top of the bounds: a portal's arrow bobs above its picture (GAME-41, 6.1f). */
  lift: number;
}

/** How long the screen flash of entering a map lasts, in milliseconds (GAME-30). */
const FLASH_MS = 450;
/** How long the screen fades out to white when a portal is taken, before the new map is loaded (GAME-30). */
const WHITEOUT_MS = 350;

/** The game registry's count of the maps entered in this game (test hook). */
const ENTRIES_REGISTRY_KEY = "zappaloo.game-map-entries";

/** The warm glow of a portal's floating arrow (GAME-15). */
const PORTAL_GLOW_COLOR = 0xffd36b;
/** The glow of a ring: warm and strong, stronger than that of a portal's arrow (GAME-46). */
const RING_GLOW_COLOR = 0xffe08a;

/** The colour of the silhouettes when the host gives none (GAME-42): a dark blue. */
const DEFAULT_SILHOUETTE_COLOR = 0x1d2b4f;

/** The zoom of the camera; fixed for every map (decided 2026-11-15). */
export const CAMERA_ZOOM = 2;

/** The distance in pixels at which a waypoint counts as reached. */
const REACHED = 1;
/** The keys the browser would use to scroll or press a button; the game takes them while it runs (GAME-09). */
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);
/** The keys that activate a clickable object. */
const ACTIVATE_CODES = new Set(["Enter", "Space"]);
const DEFAULT_GUIDES: GameGuides = {
  collisions: false,
  borders: false,
  spawns: false,
  portals: false,
  grid: false,
  occlusion: false,
};

/** The navigation grid of a map and the cells reachable from each start cell worked out so far (GAME-23). */
interface MapNavigation {
  map: ParsedMap;
  grid: NavigationGrid;
  reachable: Map<string, ReadonlySet<string>>;
}

/** The data the scene starts with. Without it, the scene enters the world where the guest was last. */
export interface WorldSceneData {
  /** Whether the new scene is entered with a screen flash (GAME-30); true unless it says so, as a change of zoom does. */
  flash?: boolean;
  mapId?: string;
  spawn?: string;
  artworkOnly?: boolean;
  zoom?: number;
  nativeObjects?: boolean;
}

/** The drawn picture of a tile object: a sprite when Phaser's native renderer drew it, an image otherwise. */
/** The pickup animation (GAME-47): above everything the scene draws, a flight of 0.6 s, a second at the middle after it arrives, four times the size. */
const PICKUP_DEPTH = 3_000_000;
const PICKUP_FLIGHT_MS = 600;
const PICKUP_HOLD_MS = 1000;
const PICKUP_GROWTH = 4;
const PICKUP_BURST_SPARKS = 28;
const PICKUP_REDUCED_FADE_MS = 200;
/**
 * From the start of the burst until its last sparkle has faded: the sparkles start within 0.12 s and fade within
 * 0.75 s (`#spark`). The card of an unlocked achievement waits that long (ACH-04, decided 2026-12-01).
 */
const PICKUP_BURST_MS = 1000;

type ObjectPicture = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;

/** The alpha (0 to 255) of each pixel of a picture, row by row (story 6.2g.1). */
interface AlphaMask {
  width: number;
  height: number;
  alpha: Uint8ClampedArray;
}

/** A glow with its sprite; `lit` is false while the glow is dark and needs no filter pass (6.2f.1f). */
interface GlowTarget {
  glow: Phaser.Filters.Glow;
  sprite: ObjectPicture;
  lit: boolean;
}
/** A ring: its picture, the visible edge of the picture where it sparkles (in map pixels) and its place before the bob. */
interface RingPicture {
  picture: ObjectPicture;
  edge: Point[];
  baseY: number;
}

export class WorldScene extends Phaser.Scene {
  #world: LoadedWorld | undefined;
  #host: GameHost | undefined;
  #map: ParsedMap | undefined;
  #guides: GameGuides = DEFAULT_GUIDES;
  #guideGraphics: Phaser.GameObjects.Graphics | undefined;
  #occlusionGraphics: Phaser.GameObjects.Graphics | undefined;
  #occlusionActorGraphics: Phaser.GameObjects.Graphics | undefined;
  #collisionActorGraphics: Phaser.GameObjects.Graphics | undefined;
  #position: Point = { x: 0, y: 0 };
  #player: Phaser.GameObjects.Sprite | undefined;
  #figure: FigureData | undefined;
  #direction: Direction = "south";
  #artworkOnly = false;
  #nativeObjects = false;
  #zoom: number | undefined;
  #view: GameView | undefined;
  #walkClock = 0;
  /** Waypoints of a tap-to-move walk, in pixels. */
  #path: Point[] = [];
  /** Whether portals may take the player: false while the player stands in one after arriving. */
  #armed = true;
  #transitioning = false;
  /** The restart for the next map of a portal that was due while a page held the game paused (see `#transition`). */
  #restartOnResume: (() => void) | undefined;
  /** The ends of the pickup animations still running, told at the latest when the scene ends (see `#collect`). */
  readonly #pickupEnds = new Set<() => void>();
  /** The text the veil of the last map change showed, so that the next one differs (story 6.2c.2). */
  #mapLoadingText: string | undefined;
  /** The clickable object a walk leads to: its action runs when the avatar arrives (GAME-16). */
  #pending: ClickableArea | undefined;
  /** Where the walk to `#pending` ends: its approach point, or the nearest reachable point (story 6.2g.1). */
  #pendingGoal: Point | undefined;
  /**
   * The collectibles picked up, as `<map>/<object>` (GAME-47): the guest's finds from the server (`LoadedWorld.collected`)
   * and those of this run. The preview has no server and keeps the finds of the running game only.
   */
  #collected = new Set<string>();
  /** The ring effects of the hidden collectibles that are rings, by the Tiled id of their object, until they are shown (QST-06). */
  #hiddenRings = new Map<number, RingPicture>();
  /** What an object has beside its picture (a ring's shadow), which goes with it when it is picked up. */
  #extras = new Map<ObjectPicture, Phaser.GameObjects.GameObject[]>();
  /** The arrows of the portals by the Tiled id of their tile object, which wobble (GAME-15). */
  #objectSprites = new Map<number, ObjectPicture>();
  /** The pictures of tiles without an object id, such as the faces of the terrain levels (MAP-37), each at its depth. */
  #facePictures: ObjectPicture[] = [];
  /** The map's pictures (objects, and ground tiles drawn as pictures), drawn only in or near the view (6.2f.1f). */
  #pictureCuller = new ViewCuller<ObjectPicture>();
  /** The frame rate: 50 fps while the player acts, 20 fps while they stand (GAME-51). Kept across maps. */
  readonly #pacer = new FramePacer();
  #pacingQueued = false;
  /** The tile layers drawn above the figures (the Foreground), which can cover them (GAME-42). */
  #foregroundLayers: Phaser.Tilemaps.TilemapLayer[] = [];
  /** Every drawn tile layer of the map, for the tall tiles' bounds (MAP-32, the e2e tests). */
  #tileLayers: Phaser.Tilemaps.TilemapLayer[] = [];
  #silhouettes: SilhouetteLayer | undefined;
  /** The half width of the target marker's ring in map pixels. */
  #markerRadius = 0;
  /** How many sparkles have appeared in this map, and how many are visible now (GAME-15). */
  #sparkles = 0;
  #activeSparkles = 0;
  #shines = 0;
  /** The shine textures that are not finished yet; a shine a map change interrupts is removed at shutdown. */
  readonly #shineKeys = new Set<string>();
  /** The visible edge of each tile object's picture in map pixels, by object name (GAME-15). */
  #edges = new Map<string, Point[]>();
  /** The alpha of the pictures of the tile objects, by texture and frame, read once for the tap (story 6.2g.1). */
  #alphaMasks = new Map<string, AlphaMask | null>();
  #sparkleTimer: Phaser.Time.TimerEvent | undefined;
  #shineTimer: Phaser.Time.TimerEvent | undefined;
  #activateKeys: Phaser.Input.Keyboard.Key[] = [];
  #arrows: Record<"left" | "right" | "up" | "down", Phaser.Input.Keyboard.Key> | undefined;
  #wasd: Record<"W" | "A" | "S" | "D", Phaser.Input.Keyboard.Key> | undefined;
  /** After a resume, the activation keys that were still held do not activate until they are released (GAME-11). */
  #activationBlocked = false;
  /** Enter or Space went down since the last frame, from the browser's event (GAME-51). */
  #activatePressed = false;
  /**
   * The player's figure waits while the host shows something over the running game (the card of an unlocked
   * achievement, ACH-04): taps and keys do not move it or activate anything; the rest of the world goes on.
   */
  #held = false;
  /** The press that steers or taps (GAME-52, GAME-53), and the joystick it shows (story 6.4m). */
  readonly #steering = new SteeringGesture();
  #joystick: JoystickLayer | undefined;
  #joystickShown = false;
  /** The press began on the game's canvas; one that began on an edge indicator is a tap for its button's own click. */
  #pressOnCanvas = true;
  /** A press that steered ended: the click that follows it, on an edge indicator, is not a tap. */
  #suppressClick = false;
  /** Whether the walk to the current waypoint still gets nearer; a walk that is stuck is stopped (GAME-10). */
  readonly #walkWatch = new WalkWatch();
  /** The navigation grid of the map and the cells reachable from a start cell, kept while the player taps (GAME-23). */
  #navigation: MapNavigation | undefined;
  /** Counts the starts of the scene, so that a step still waiting from an earlier start does nothing (see `#afterPaint`). */
  #starts = 0;
  /** The marker at the target of a tap walk and the glow of the object it leads to (GAME-24, GAME-25). */
  #feedback: WalkFeedback = NO_FEEDBACK;
  /** The ring of the marker, and the tween that makes it pulse. */
  #marker: Phaser.GameObjects.Container | undefined;
  #markerPulse: Phaser.Tweens.Tween | undefined;
  /** The target the ring is at now, so that a new target restarts the pulse. */
  #markerAt: Point | undefined;
  /** The glow of every clickable object and of every portal's arrow, by the Tiled id of the object (GAME-25, GAME-29). */
  #glows = new Map<number, Phaser.Filters.Glow>();
  /** The ids of the glows that are a portal's arrow's, which have a glow of their own that breathes (GAME-15). */
  readonly #portalGlows = new Set<number>();
  /** When the walk that makes an object glow started, in scene time (GAME-25). */
  #glowSince = 0;
  /** Whether this scene is entered with a screen flash (GAME-30). */
  #flash = true;
  /** The shadow under the player's figure (GAME-28). */
  #shadow: Phaser.GameObjects.Ellipse | undefined;
  /** The wandering guest figures of the map (PRES-01). */
  #crowd: GuestCrowd | undefined;
  /** The NPCs of the map (GAME-36). */
  #npcs: NpcCrowd | undefined;
  /** The speech bubbles of the guests and the NPCs (PRES-10, GAME-37). */
  #board: BubbleBoard | undefined;
  /** The glow of each tappable NPC by its Tiled id: dark, until a walk leads to the NPC (GAME-38). */
  #npcGlows = new Map<number, GlowTarget>();
  /** Every glow with its sprite: a glow runs only in or near the view (6.2f.1f). */
  #glowTargets: GlowTarget[] = [];
  /** What the development switches leave out (`&off=…`); none without the diagnostics overlay (6.2f.1f). */
  #debug: DebugSwitches = NO_DEBUG_SWITCHES;
  #debugObjectsHidden = false;
  readonly #glowBounds = new Phaser.Geom.Rectangle();
  /** The cloud banks, the cloud shadows and the flyers of the map (GAME-31, GAME-32, GAME-34, GAME-54). */
  #atmosphere: Atmosphere | undefined;
  #tileAnimations: TileAnimations | undefined;
  /** The cloud objects and the rings of the map (GAME-46) and the timer of the glints of the rings. */
  #special: SpecialAnimations | undefined;
  #ringGlintTimer: Phaser.Time.TimerEvent | undefined;
  #ringSparkleTimer: Phaser.Time.TimerEvent | undefined;
  /** The rings of the map, which sparkle and shine; how many ring sparkles have appeared and are visible now. */
  #rings: RingPicture[] = [];
  #ringSparkles = 0;
  #activeRingSparkles = 0;
  /** The marked walls of the map (GAME-49): each with its bounds and the picture of its marker. */
  #walls: {
    polygon: readonly Point[];
    bounds: Rect;
    marker: Phaser.GameObjects.Graphics;
    alpha: number;
  }[] = [];
  /** The sheet tiles of the map that play an animation in the tile layers (MAP-23). */
  #sheetTiles = 0;
  #guests: readonly GuestFigure[] = [];
  /** The height of what the app covers the top of the view with (the game bar), read each frame. */
  #topInset: () => number = () => 0;
  /** The edge indicators over the canvas and the objects they may point to (GAME-26). */
  #indicatorLayer: EdgeIndicatorLayer | undefined;
  /** The labels of the objects in sight (GAME-41). */
  #labelLayer: ObjectLabelLayer | undefined;
  #indicatorSources: IndicatorSource[] = [];
  /** The ids of the figures whose bubble is open in this frame: their labels are hidden while it is open (GAME-41). */
  #openBubbles: ReadonlySet<string> = new Set();
  readonly #onKeyDown = (event: KeyboardEvent): void => {
    // While the player is held, the keys belong to what the host shows over the game.
    if (this.#held) return;
    // The scroll and button keys are the game's only while it runs and no field or button of the page has the focus.
    if (
      this.sys.isActive() &&
      SCROLL_KEYS.has(event.code) &&
      !isTypingTarget(document.activeElement)
    ) {
      event.preventDefault();
      this.#actNow();
    }
    // Noted here, not only by Phaser's key, so that a press within one frame is not lost (GAME-51).
    if (
      this.sys.isActive() &&
      ACTIVATE_CODES.has(event.code) &&
      !event.repeat &&
      !isTypingTarget(document.activeElement)
    ) {
      this.#activatePressed = true;
      this.#actNow();
    }
  };
  readonly #onContextMenu = (event: Event): void => {
    event.preventDefault();
  };
  /** A mouse that leaves the game ends its press (GAME-52); an indicator over the canvas is still inside the parent. */
  readonly #onPointerLeave = (event: PointerEvent): void => {
    if (event.pointerType === "mouse") this.#cancelSteering();
  };
  readonly #onKeyUp = (event: KeyboardEvent): void => {
    if (ACTIVATE_CODES.has(event.code)) this.#activationBlocked = false;
  };
  /** A pointer event's point in CSS pixels of the canvas. */
  #canvasPoint(event: PointerEvent): Point {
    const rect = this.game.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  /**
   * A press on the canvas or on an edge indicator begins a tap or a steer (GAME-52, GAME-53). The press is followed from
   * the window, in the capture phase, so that the indicators, which stop their events, take part too. Only the first
   * finger and the main button count.
   */
  readonly #onPointerDown = (event: PointerEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const onCanvas = target === this.game.canvas;
    if (!onCanvas && target.closest('[data-testid="edge-indicator"]') === null) return;
    if (!this.sys.isActive() || this.#transitioning || event.button !== 0 || !event.isPrimary)
      return;
    this.#actNow();
    if (this.#held) return;
    const kind = event.pointerType === "mouse" ? "mouse" : "touch";
    if (this.#steering.down(event.pointerId, kind, this.#canvasPoint(event), this.game.loop.now)) {
      this.#pressOnCanvas = onCanvas;
    }
  };

  readonly #onPointerMove = (event: PointerEvent): void => {
    if (this.#steering.pressed) this.#steering.move(event.pointerId, this.#canvasPoint(event));
  };

  readonly #onPointerUp = (event: PointerEvent): void => {
    const release = this.#steering.up(
      event.pointerId,
      this.#canvasPoint(event),
      this.game.loop.now,
    );
    if (release === undefined) return;
    this.#showJoystick();
    if (release.kind === "steered") {
      this.#suppressClick = true;
      setTimeout(() => {
        this.#suppressClick = false;
      }, 0);
      return;
    }
    if (this.#pressOnCanvas && this.sys.isActive() && !this.#transitioning)
      this.#tapAt(release.point);
  };

  /** A press that steered must not also activate the edge indicator it ends on. */
  readonly #onClickCapture = (event: MouseEvent): void => {
    if (this.#suppressClick) event.stopPropagation();
  };

  /** The press ends without a tap: the pointer leaving the game, a lost window focus, a held player. */
  readonly #cancelSteering = (): void => {
    this.#steering.cancel();
    this.#showJoystick();
  };
  /** A `pointercancel` ends the press only for the pointer that steers: another finger's cancel leaves it (GAME-53). */
  readonly #onPointerCancel = (event: PointerEvent): void => {
    this.#steering.cancel(event.pointerId);
    this.#showJoystick();
  };

  /** Shows the joystick of the steering press, or hides it. */
  #showJoystick(): void {
    const stick = this.#steering.joystick;
    if (stick !== undefined) {
      this.#joystick?.show(stick.centre, stick.knob);
      this.#joystickShown = true;
    } else if (this.#joystickShown) {
      this.#joystick?.hide();
      this.#joystickShown = false;
    }
  }

  /** The point on the canvas, in CSS pixels, where a world point is drawn. */
  #screenPoint(point: Point): Point {
    const camera = this.cameras.main;
    const ratio = this.#pixelRatio();
    return {
      x: (point.x - camera.midPoint.x) * (camera.zoom / ratio) + camera.width / ratio / 2,
      y: (point.y - camera.midPoint.y) * (camera.zoom / ratio) + camera.height / ratio / 2,
    };
  }

  /** A tap or click (GAME-10, GAME-16, GAME-23): a point of the canvas in CSS pixels. */
  #tapAt(point: Point): void {
    const ratio = this.#pixelRatio();
    const world = this.cameras.main.getWorldPoint(point.x * ratio, point.y * ratio);
    // A tap on a guest figure whose bubble is open opens its dialogue, like a tap on the bubble (PRES-10).
    const talkable = this.#held ? undefined : this.#crowd?.talkableAt(world);
    if (talkable !== undefined) {
      this.#host?.onGuestTalk?.(talkable);
      return;
    }
    this.#tapTo({ x: world.x, y: world.y });
  }

  constructor() {
    super(WORLD_SCENE_KEY);
  }

  /** The player tapped or pressed a key: the full frame rate at once, so that the answer is not held back (GAME-51). */
  #actNow(ms?: number): void {
    const now = this.game.loop.now;
    this.#pacer.keepActive(now, ms);
    this.#pace(now);
  }

  /**
   * Sets the frame limit that the pacer decides (GAME-51). Changing it restarts Phaser's frame loop; inside a frame's
   * own callback that would leave two loops running (each frame stepped and drawn twice), so the change is made in a
   * microtask, after the callback has returned and asked for the next frame.
   */
  #pace(now: number): void {
    if (this.#pacingQueued || this.game.loop.fpsLimit === this.#pacer.limit(now)) return;
    this.#pacingQueued = true;
    queueMicrotask(() => {
      this.#pacingQueued = false;
      const loop = this.game.loop;
      const limit = this.#pacer.limit(now);
      if (loop.fpsLimit !== limit) loop.setFPSLimit(limit);
    });
  }

  init(data: WorldSceneData): void {
    const options = this.game.registry.get(ENGINE_CONFIG_REGISTRY_KEY) as GameEngineOptions;
    const { world, host, view, guides } = options;
    this.#debug =
      options.diagnostics === true ? parseDebugSwitches(window.location.search) : NO_DEBUG_SWITCHES;
    this.#world = world;
    this.#host = host;
    // The finds the server knows come with the world; the ones of this run are in the set already.
    for (const key of world.collected) this.#collected.add(key);
    const map =
      world.maps.get(data.mapId ?? host.selection.mapId) ?? world.maps.get(world.startMap);
    if (map === undefined) throw new Error("the world has no start map");
    this.#map = map;
    this.#artworkOnly = data.artworkOnly ?? this.#view?.artworkOnly ?? view?.artworkOnly ?? false;
    this.#nativeObjects = data.nativeObjects ?? true;
    this.#zoom = data.zoom ?? this.#view?.zoom ?? view?.zoom;
    this.#view = { artworkOnly: this.#artworkOnly, zoom: this.#zoom ?? CAMERA_ZOOM };
    this.#guides = { ...DEFAULT_GUIDES, ...guides };
    this.#figure =
      world.figures.find((figure) => figure.id === host.selection.figureId) ?? world.figures[0];
    const spawn = data.spawn ?? (map.id === host.selection.mapId ? host.selection.spawn : "start");
    this.#position = spawnPosition(map, spawn) ?? { x: 0, y: 0 };
    this.#player = undefined;
    this.#direction = "south";
    // The game was torn down for a minigame and is loaded again where the player stood (MG-01).
    const start = host.selection.start;
    if (start !== undefined && map.id === host.selection.mapId && data.mapId === undefined) {
      this.#position = { x: start.x, y: start.y };
      this.#direction =
        (["south", "west", "east", "north"] as const).find((known) => known === start.direction) ??
        "south";
    }
    this.#walkClock = 0;
    this.#path = [];
    this.#pending = undefined;
    this.#objectSprites = new Map();
    this.#facePictures = [];
    this.#pictureCuller = new ViewCuller();
    this.#debugObjectsHidden = false;
    this.#foregroundLayers = [];
    this.#tileLayers = [];
    this.#silhouettes = undefined;
    this.#feedback = NO_FEEDBACK;
    this.#marker = undefined;
    this.#markerPulse = undefined;
    this.#markerAt = undefined;
    this.#glows = new Map();
    this.#portalGlows.clear();
    this.#shadow = undefined;
    this.#crowd = undefined;
    this.#npcs = undefined;
    this.#board = undefined;
    this.#npcGlows = new Map();
    this.#glowTargets = [];
    this.#atmosphere = undefined;
    this.#tileAnimations = undefined;
    this.#special = undefined;
    this.#extras = new Map();
    this.#hiddenRings = new Map();
    this.#ringGlintTimer = undefined;
    this.#ringSparkleTimer = undefined;
    this.#rings = [];
    this.#ringSparkles = 0;
    this.#activeRingSparkles = 0;
    this.#walls = [];
    this.#sheetTiles = 0;
    this.#guests = options.guests ?? [];
    this.#topInset = options.topInset ?? (() => 0);
    this.#indicatorLayer?.destroy();
    this.#indicatorLayer = undefined;
    this.#labelLayer?.destroy();
    this.#labelLayer = undefined;
    this.#indicatorSources = [];
    this.#flash = data.flash ?? true;
    this.#sparkles = 0;
    this.#activeSparkles = 0;
    this.#edges = new Map();
    this.#alphaMasks = new Map();
    this.#sparkleTimer = undefined;
    this.#shineTimer = undefined;
    this.#transitioning = false;
    this.#restartOnResume = undefined;
  }

  preload(): void {
    const world = this.#world;
    if (world === undefined) return;
    // The loading animation of a map change is fetched now, so that it plays at once when a portal is slow (GAME-50).
    preloadLoadingArt(world.loading);
    // The loading sound of the world (MAP-38) is fetched with the map's sounds, so that it is ready at the first portal.
    gameAudioOf(this.game)?.setLoadingSound(world.loading.sound);
    // The bar of the start screen follows the loader (GAME-43); after a portal the screen is gone.
    if (startScreenIsUp(this.game)) {
      this.load.on(Phaser.Loader.Events.PROGRESS, (value: number) => {
        setStartProgress(this.game, value * LOADER_SHARE);
      });
    }
    // The atlas pages (MAP-30), and the pictures that stayed single files.
    for (const [key, url] of [...world.atlases.pages, ...world.images]) {
      if (!this.textures.exists(key)) this.load.image(key, url);
    }
  }

  create(): void {
    const map = this.#map;
    if (map === undefined) return;
    this.#starts++;
    if (this.#world !== undefined) registerPictures(this, this.#world.atlases);
    this.cameras.main.setBackgroundColor(this.#artworkOnly ? "rgba(0,0,0,0)" : MIST_CSS);
    this.#applyZoom();
    // The canvas has device pixels (GAME-27), so its size changes the zoom's share of the view, and a new pixel
    // ratio (the window moves to another screen) changes the zoom itself.
    this.scale.on(Phaser.Scale.Events.RESIZE, this.#onResize);
    this.#drawMap(map);
    setStartProgress(this.game, MAP_DRAWN);
    this.#tileAnimations = this.#animateObjects(map);
    this.#special = this.#animateSpecial(map);
    // An item the guest has picked up before is not there when they come back to the map (GAME-47).
    for (const area of map.collectibles) {
      if (this.#collected.has(this.#collectibleKey(map, area))) this.#removeObject(area.objectId);
      // An item of a quest the guest has not reached is not there yet; it appears silently later (QST-06).
      else if (this.#world?.hidden.has(this.#collectibleKey(map, area)) === true)
        this.#hideObject(area.objectId);
    }
    this.#createWalls(map);
    // The guides lie above every layer, the foreground ones included (MAP-18).
    this.#guideGraphics = this.add.graphics().setDepth(2_000_000);
    this.#occlusionGraphics = this.add.graphics().setDepth(2_000_001);
    this.#occlusionActorGraphics = this.add.graphics().setDepth(2_000_002);
    this.#collisionActorGraphics = this.add.graphics().setDepth(2_000_003);
    this.#drawGuides();
    this.#drawOcclusionGuides();
    this.#armed = portalAt(map, this.#position) === undefined;
    if (!this.#artworkOnly && this.#figure !== undefined) {
      const spritePosition = playerSpritePosition(this.#position, CAMERA_ZOOM, this.#pixelRatio());
      const sprite = pictureSprite(
        this,
        spritePosition.x,
        spritePosition.y,
        this.#figure.standing.south,
      );
      sprite.setOrigin(0.5, 1);
      sprite.setDepth(figureDepth(this.#position, map.occluders, map.size.width, map.figureBase));
      this.#player = sprite;
      this.#createShadow(map, sprite);
      if (this.#world !== undefined) {
        const options = this.game.registry.get(ENGINE_CONFIG_REGISTRY_KEY) as GameEngineOptions;
        const parent = this.game.canvas.parentElement;
        const camera = this.cameras.main;
        this.#board =
          parent === null
            ? undefined
            : new BubbleBoard(
                {
                  parent,
                  defaultGreeting: options.texts?.defaultGreeting,
                  // A point of the map in the game view, in CSS pixels (the camera's zoom includes the pixel ratio).
                  project: (point) => ({
                    x:
                      (point.x - camera.midPoint.x) * (camera.zoom / this.#pixelRatio()) +
                      camera.width / this.#pixelRatio() / 2,
                    y:
                      (point.y - camera.midPoint.y) * (camera.zoom / this.#pixelRatio()) +
                      camera.height / this.#pixelRatio() / 2,
                  }),
                  viewSize: () => ({
                    width: camera.width / this.#pixelRatio(),
                    height: camera.height / this.#pixelRatio(),
                  }),
                  topInset: () => this.#topInset(),
                },
                map.size.width,
              );
        this.#crowd = new GuestCrowd(
          this,
          map,
          this.#world,
          this.#navigationOf(map).grid,
          this.#guests,
          CAMERA_ZOOM,
          () => this.#pixelRatio(),
          this.#board,
          options.guestPhoto,
          (guest) => {
            if (this.sys.isActive() && !this.#transitioning && !this.#held) {
              this.#host?.onGuestTalk?.(guest);
            }
          },
        );
        // The NPCs walk and wave; those with an action glow while the player walks to them (GAME-36, GAME-38).
        this.#npcs = new NpcCrowd(
          this,
          map,
          this.#world,
          CAMERA_ZOOM,
          () => this.#pixelRatio(),
          this.#board,
          // A tap on the bubble of an NPC with an action does what a tap on the NPC does (GAME-37).
          (area) => {
            if (this.sys.isActive() && !this.#transitioning)
              this.#tapTo(interiorPoint(area.polygon));
          },
        );
        this.#glowNpcs(this.#npcs);
        // Development switch (6.2k.2a): without the figures' shadows, to see what they cost on a device.
        if (this.#debug.off.has("shadows")) {
          for (const shadow of [this.#shadow, ...this.#crowd.shadows, ...this.#npcs.shadows]) {
            shadow?.setVisible(false);
          }
        }
        // The cloud shadows and the flyers, unless the map or the device switches them off (GAME-34).
        this.#atmosphere = new Atmosphere(
          this,
          // The development switch `&off=banks` leaves out the cloud banks at the cliffs (6.4r).
          this.#debug.off.has("banks") ? { ...map, cloudBanks: [] } : map,
          this.#world,
          this.#withoutSwitchedOff(atmospherePlan(map, this.#world, prefersReducedMotion())),
        );
      }
      this.#createMarker(map);
      this.#createSilhouettes();
      // The camera does not follow by itself: it is centred on the snapped sprite in update() (GAME-27).
      this.cameras.main.setRoundPixels(true);
    }
    this.#drawOcclusionActor();
    this.#drawCollisionActor();
    const bounds = mapBounds(map.columns, map.rows, map.size);
    this.cameras.main.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
    this.#followPlayer();
    if (this.#artworkOnly) {
      this.cameras.main.centerOn(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    }
    this.#bindInput();
    if (!this.#artworkOnly) {
      this.#floatPortals(map);
      this.#startSparkles(map);
      this.#glowClickables(map);
      this.#createIndicators(map);
      this.#startShines(map);
      this.#startRingEffects();
      this.#host?.rememberMap?.(map.id);
    }

    const readState = () => {
      const camera = this.cameras.main;
      return {
        mapId: map.id,
        x: Math.round(this.#position.x),
        y: Math.round(this.#position.y),
        direction: this.#direction,
        sparkles: this.#sparkles,
        walk: { marker: this.#feedback.marker ?? null, glow: this.#feedback.glow ?? null },
        glows: this.#glows.size,
        guests: this.#crowd?.states ?? [],
        npcs: this.#npcs?.states ?? [],
        atmosphere: this.#atmosphere?.state ?? { banks: 0, clouds: 0, flyers: 0 },
        // The depths of the sort passes (MAP-37), for the tests: the figure, the faces and the tile objects by id.
        drawOrder: {
          player: this.#player?.depth ?? 0,
          figureBase: map.figureBase,
          faces: map.faces.map(({ draw }) => draw.depth),
          objects: [...this.#objectSprites.entries()].map(([id, picture]) => ({
            id,
            depth: picture.depth,
          })),
          layers: [...map.layerDepths.values()],
        },
        silhouettes: this.#silhouettes?.state(this.#player) ?? {
          player: false,
          figures: 0,
          marker: false,
        },
        tileAnimation: {
          objects: this.#tileAnimations?.count ?? 0,
          frames: [...(this.#tileAnimations?.shown ?? [])],
          sheetTiles: this.#sheetTiles,
        },
        background: camera.backgroundColor.color,
        walls: this.#walls.map((wall) => Math.round(wall.alpha * 100) / 100),
        special: {
          ...(this.#special?.state ?? { rings: 0, clouds: 0, offsets: [] }),
          sparkles: this.#ringSparkles,
        },
        sound: gameAudioOf(this.game)?.state ?? {
          on: false,
          audible: false,
          music: null,
          sounds: [],
          loaded: [],
          pickups: 0,
          loadingSounds: 0,
          flyer: { gain: 0, playing: false },
        },
        entries: (this.game.registry.get(ENTRIES_REGISTRY_KEY) as number | undefined) ?? 0,
        view: {
          // In CSS pixels, whatever the pixel ratio of the canvas is.
          x: camera.midPoint.x,
          y: camera.midPoint.y,
          zoom: camera.zoom / this.#pixelRatio(),
          width: camera.width / this.#pixelRatio(),
          height: camera.height / this.#pixelRatio(),
        },
      };
    };
    // The page paints the bar only when this block has ended, so the navigation is warmed (the longest step of the
    // start) and the map entered after a paint each: the bar then shows the build as done, then full.
    this.#afterPaint(() => {
      this.#warmNavigation(map);
      setStartProgress(this.game, 1);
      this.#afterPaint(() => {
        this.#enterMap();
        this.#host?.onStateChange?.(readState);
        this.#host?.onReady?.();
      });
    });
    // Phaser sets the scene to running after create() returns, so a pause the page asked for earlier is applied then.
    this.events.once(Phaser.Scenes.Events.CREATE, () => {
      if (startsPaused(this.registry)) this.setPaused(true);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const ended of [...this.#pickupEnds]) ended();
      this.#removeShines();
      this.#indicatorLayer?.destroy();
      this.#indicatorLayer = undefined;
      this.#labelLayer?.destroy();
      this.#labelLayer = undefined;
      this.#board?.destroy();
      this.#board = undefined;
      this.#crowd = undefined;
      this.#atmosphere?.destroy();
      this.#atmosphere = undefined;
      this.scale.off(Phaser.Scale.Events.RESIZE, this.#onResize);
      window.removeEventListener("keydown", this.#onKeyDown);
      window.removeEventListener("keyup", this.#onKeyUp);
      this.game.canvas.removeEventListener("contextmenu", this.#onContextMenu);
      this.game.canvas.parentElement?.removeEventListener("pointerleave", this.#onPointerLeave);
      window.removeEventListener("pointerdown", this.#onPointerDown, true);
      window.removeEventListener("pointermove", this.#onPointerMove, true);
      window.removeEventListener("pointerup", this.#onPointerUp, true);
      window.removeEventListener("pointercancel", this.#onPointerCancel, true);
      window.removeEventListener("click", this.#onClickCapture, true);
      window.removeEventListener("blur", this.#cancelSteering);
      this.#joystick?.destroy();
      this.#joystick = undefined;
      this.#sparkleTimer?.remove();
      this.#sparkleTimer = undefined;
      this.#shineTimer?.remove();
      this.#shineTimer = undefined;
      this.#ringGlintTimer?.remove();
      this.#ringGlintTimer = undefined;
      this.#ringSparkleTimer?.remove();
      this.#ringSparkleTimer = undefined;
      this.#host?.onStateChange?.(null);
      this.#guideGraphics = undefined;
      this.#occlusionGraphics = undefined;
      this.#occlusionActorGraphics = undefined;
      this.#collisionActorGraphics = undefined;
    });
  }

  /** The canvas's device pixels per CSS pixel (GAME-27). */
  #pixelRatio(): number {
    const ratio: unknown = this.game.registry.get(PIXEL_RATIO_REGISTRY_KEY);
    return typeof ratio === "number" ? ratio : 1;
  }

  /** The camera's zoom in device pixels per world pixel: the zoom of the map times the canvas's pixel ratio. */
  #applyZoom(): void {
    const zoom = this.#artworkOnly ? (this.#zoom ?? 1) : CAMERA_ZOOM;
    this.cameras.main.setZoom(zoom * this.#pixelRatio());
  }

  readonly #onResize = (): void => {
    this.#applyZoom();
    this.#followPlayer();
  };

  /** Centres the camera on the player's snapped sprite; the scene has no other camera movement (GAME-27). */
  #followPlayer(): void {
    const player = this.#player;
    if (player === undefined) return;
    const camera = this.cameras.main;
    camera.centerOn(player.x, player.y);
  }

  /** The box of an object in the map: its picture's, or its shape's when it has no picture. */
  #boundsOf(objectId: number | undefined, polygon: Point[]): Rect {
    const sprite = objectId === undefined ? undefined : this.#objectSprites.get(objectId);
    if (sprite !== undefined) {
      const box = sprite.getBounds();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    }
    const xs = polygon.map((point) => point.x);
    const ys = polygon.map((point) => point.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  }

  /**
   * The clickable objects whose dialogue has a greeting, as bubble participants (GAME-37, CNT-09): the greeting shows over
   * the top of the object when the player is within 1 tile of its shape, and a tap on it does what a tap on the object
   * does. `labels` are the names by id, the bubble itself holds the greeting only.
   */
  #objectGreetings(labels: ReadonlyMap<string, string>): BubbleParticipant[] {
    const world = this.#world;
    const map = this.#map;
    if (world === undefined || map === undefined) return [];
    return map.clickables.flatMap((area) => {
      const greeting = world.greetings.get(npcKey(map.id, area.name));
      if (greeting === undefined) return [];
      const box = this.#boundsOf(area.objectId, area.polygon);
      const id = `object:${area.name}`;
      return [
        {
          id,
          distance: distanceToRect(this.#position, box),
          head: { x: box.x + box.width / 2, y: box.y },
          content: { name: labels.get(id) ?? area.label ?? area.name, greeting, compact: true },
          openTiles: GREETING_BUBBLE_OPEN_TILES,
          closeTiles: GREETING_BUBBLE_CLOSE_TILES,
          onTap: () => {
            if (this.sys.isActive() && !this.#transitioning) this.#tapTo(this.#tapPointOf(area));
          },
        },
      ];
    });
  }

  /**
   * The objects that may get an edge indicator: the clickable objects with an action and the portals with a target
   * (GAME-26). Their bounds are the picture's, or the shape's when the object has no picture.
   */
  #createIndicators(map: ParsedMap): void {
    const world = this.#world;
    const parent = this.game.canvas.parentElement;
    if (world === undefined || parent === null) return;
    const options = this.game.registry.get(ENGINE_CONFIG_REGISTRY_KEY) as GameEngineOptions;
    const bounds = (objectId: number | undefined, polygon: Point[]): Rect =>
      this.#boundsOf(objectId, polygon);
    const sources: IndicatorSource[] = [];
    for (const area of map.clickables) {
      if (area.portal !== undefined) {
        // A portal of format version 3 is clickable, but its indicator keeps the arrow and the name of the map it
        // leads to, so that it can be told from a clickable object (GAME-26).
        if (
          !portalWantsIndicator(
            area.portal.targetMap !== undefined,
            indicatorShown(world.showIndicator, npcKey(map.id, area.name)),
          )
        )
          continue;
        const portalBox = bounds(area.objectId, area.polygon);
        sources.push({
          id: `portal:${area.name}`,
          kind: "portal",
          symbol: "portal",
          label:
            world.maps.get(area.portal.targetMap ?? "")?.name ?? area.portal.targetMap ?? area.name,
          bounds: portalBox,
          centre: {
            x: portalBox.x + portalBox.width / 2,
            y: portalBox.y + portalBox.height / 2,
          },
          tap: () => this.#tapPointOf(area),
          lift: 0,
        });
        continue;
      }
      const action = actionOf(world.actions, map.id, area);
      // Only the setting `showIndicator` decides (the admin turns it off for side notes and surprises), whatever the
      // object is: an easter egg, an object without an action or one that shows a dialogue included.
      if (!indicatorShown(world.showIndicator, npcKey(map.id, area.name))) continue;
      const box = bounds(area.objectId, area.polygon);
      sources.push({
        id: `object:${area.name}`,
        kind: "object",
        symbol: indicatorSymbol(action),
        // The title of what the object opens, else its label, else its name (GAME-40).
        label: options.titleOf?.(action) ?? area.label ?? area.name,
        bounds: box,
        centre: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        tap: () => this.#tapPointOf(area),
        lift: 0,
      });
    }
    for (const portal of map.portals) {
      if (
        !portalWantsIndicator(
          portal.targetMap !== undefined,
          indicatorShown(world.showIndicator, npcKey(map.id, portal.name)),
        )
      )
        continue;
      const box = bounds(portal.objectId, portal.polygon);
      sources.push({
        id: `portal:${portal.name}`,
        kind: "portal",
        symbol: "portal",
        // A portal is labelled with where it leads (there may be several on a map): the name of its target map.
        label: world.maps.get(portal.targetMap ?? "")?.name ?? portal.targetMap ?? portal.name,
        bounds: box,
        centre: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        tap: () => interiorPoint(portal.polygon),
        // The label clears the highest point of the bobbing arrow, not only the picture's top (decision 7).
        lift: PORTAL_ARROW_RISE,
      });
    }
    this.#indicatorSources = sources;
    this.#labelLayer = new ObjectLabelLayer(parent);
    this.#joystick = new JoystickLayer(parent);
    // A tap on an indicator does what a tap on the object does.
    this.#indicatorLayer = new EdgeIndicatorLayer(parent, (id) => {
      const source = [...this.#indicatorSources, ...this.#npcIndicatorSources()].find(
        (item) => item.id === id,
      );
      if (source !== undefined && this.sys.isActive() && !this.#transitioning)
        this.#tapTo(source.tap());
    });
  }

  /**
   * The indicators of the NPCs (GAME-39): labelled with the NPC's name, and following the NPC, so
   * their bounds and the point a tap on the indicator taps are those of the NPC now.
   */
  #npcIndicatorSources(): IndicatorSource[] {
    const world = this.#world;
    const map = this.#map;
    if (world === undefined || map === undefined) return [];
    const options = this.game.registry.get(ENGINE_CONFIG_REGISTRY_KEY) as GameEngineOptions;
    return (this.#npcs?.bodies ?? [])
      .filter((body) => indicatorShown(world.showIndicator, npcKey(map.id, body.name)))
      .map((body) => {
        const xs = body.polygon.map((point) => point.x);
        const ys = body.polygon.map((point) => point.y);
        const x = Math.min(...xs);
        const y = Math.min(...ys);
        const bounds = { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
        return {
          id: `npc:${body.name}`,
          kind: "object" as const,
          symbol: indicatorSymbol(
            world.actions.get(npcKey(map.id, body.name)) ?? body.preset ?? { kind: "none" },
            true,
          ),
          // The figure name of its dialogue, else the title of the page it opens, else its label or name (GAME-40).
          label: npcTitle(
            body,
            world.npcs.get(npcKey(map.id, body.name)),
            options.titleOf?.(
              world.actions.get(npcKey(map.id, body.name)) ?? body.preset ?? { kind: "none" },
            ),
          ),
          bounds,
          centre: { x: x + bounds.width / 2, y: y + bounds.height / 2 },
          tap: () => interiorPoint(body.polygon),
          lift: 0,
        };
      });
  }

  /**
   * The labels of the objects in sight (GAME-41): an object, portal or NPC with an indicator that is not outside the
   * view carries its label on top, the nearest first and without overlaps. While a greeting bubble is open over its
   * figure, the label is hidden: the bubble takes its place (decided 2026-11-20, reversing the 6.1d rule that the
   * label stays).
   */
  #updateLabels(): void {
    const layer = this.#labelLayer;
    if (layer === undefined) return;
    const camera = this.cameras.main;
    const ratio = this.#pixelRatio();
    const view = { width: camera.width / ratio, height: camera.height / ratio };
    const toView = (point: Point): Point => ({
      x: (point.x - camera.midPoint.x) * CAMERA_ZOOM + view.width / 2,
      y: (point.y - camera.midPoint.y) * CAMERA_ZOOM + view.height / 2,
    });
    const candidates = [...this.#indicatorSources, ...this.#npcIndicatorSources()]
      .filter((source) => !isOutside(source.bounds, camera.worldView))
      // The greeting bubble of the figure takes the label's place while it is open (GAME-37, GAME-41).
      .filter((source) => !this.#openBubbles.has(source.id))
      .map((source) => {
        const width = objectLabelWidth(source.label, view.width, measureObjectLabelText);
        return {
          source,
          width,
          id: source.id,
          box: objectLabelBox(
            toView({
              x: source.bounds.x + source.bounds.width / 2,
              y: source.bounds.y - source.lift,
            }),
            width,
            view,
            objectLabelHeight(source.label, width, measureObjectLabelText),
            this.#topInset(),
          ),
          distance: Math.hypot(
            source.centre.x - this.#position.x,
            source.centre.y - this.#position.y,
          ),
        };
      });
    const shown = new Set(chooseObjectLabels(candidates));
    layer.update(
      candidates
        .filter((candidate) => shown.has(candidate.id))
        .map(({ source, width, box }) => ({
          id: source.id,
          text: source.label,
          x: box.x,
          y: box.y,
          width,
        })),
    );
  }

  /** Shows the indicators of the objects outside the view, the nearest first and without overlaps (GAME-26). */
  #updateIndicators(): void {
    const layer = this.#indicatorLayer;
    if (layer === undefined) return;
    const camera = this.cameras.main;
    const ratio = this.#pixelRatio();
    // The view in CSS pixels: the camera's zoom is CAMERA_ZOOM times the pixel ratio (GAME-27).
    const view = { width: camera.width / ratio, height: camera.height / ratio };
    const toView = (point: Point): Point => ({
      x: (point.x - camera.midPoint.x) * CAMERA_ZOOM + view.width / 2,
      y: (point.y - camera.midPoint.y) * CAMERA_ZOOM + view.height / 2,
    });
    const avatar = toView(this.#position);
    const candidates = [...this.#indicatorSources, ...this.#npcIndicatorSources()]
      .filter((source) => isOutside(source.bounds, camera.worldView))
      .map((source) => {
        const place = indicatorPlace(
          avatar,
          toView(source.centre),
          view,
          indicatorInsets(this.#topInset()),
        );
        const side = labelSide(place.point, view.width);
        const width = labelWidth(
          source.label,
          place.point,
          view.width,
          side,
          measureObjectLabelText,
        );
        return {
          source,
          point: place.point,
          angle: place.angle,
          side,
          width,
          box: indicatorBox(place.point, side, width),
          distance: Math.hypot(
            source.centre.x - this.#position.x,
            source.centre.y - this.#position.y,
          ),
        };
      });
    layer.update(
      selectIndicators(candidates).map(({ source, point, angle, side, width }) => ({
        id: source.id,
        kind: source.kind,
        symbol: source.symbol,
        label: source.label,
        side,
        labelWidth: width,
        x: point.x,
        y: point.y,
        angle,
      })),
    );
  }

  /** The shape, offset and measured feet of the player's shadow for the direction they face (GAME-28, MAP-34). */
  #shadowSpec(): ReturnType<typeof figureShadowSpec> {
    const figure = this.#figure;
    return figureShadowSpec(
      figure,
      this.#direction,
      figure === undefined ? undefined : figureFeetOffset(this, figure, this.#direction),
    );
  }

  /** The shadow of the player's figure: an ellipse on the ground under its feet (GAME-28). */
  #createShadow(map: ParsedMap, sprite: Phaser.GameObjects.Sprite): void {
    const shadow = figureShadow(
      this.#position,
      map.size.width,
      CAMERA_ZOOM,
      this.#pixelRatio(),
      this.#shadowSpec(),
    );
    this.#shadow = this.add
      .ellipse(shadow.x, shadow.y, shadow.width, shadow.height, 0x000000, shadow.opacity)
      .setDepth(sprite.depth - SHADOW_DEPTH_BELOW);
  }

  /** Moves the shadow with the figure, a hair below it in depth, so that objects in front cover both (GAME-28). */
  #placeShadow(map: ParsedMap, player: Phaser.GameObjects.Sprite): void {
    const shadow = figureShadow(
      this.#position,
      map.size.width,
      CAMERA_ZOOM,
      this.#pixelRatio(),
      this.#shadowSpec(),
    );
    this.#shadow?.setPosition(shadow.x, shadow.y).setDepth(player.depth - SHADOW_DEPTH_BELOW);
  }

  /**
   * What covers the figures (the tile objects and the foreground layers) and the silhouettes that show them through
   * (GAME-42). The covers are measured once per map; only animated objects are read again as they change.
   */
  #createSilhouettes(): void {
    const options = this.game.registry.get(ENGINE_CONFIG_REGISTRY_KEY) as GameEngineOptions;
    const masks = new AlphaMasks(this);
    const covers: Cover[] = [
      ...[...this.#objectSprites.values(), ...this.#facePictures].map((picture) =>
        coverOfPicture(picture, masks),
      ),
      ...this.#foregroundLayers.flatMap((layer) => coversOfTileLayer(layer, masks)),
    ];
    this.#silhouettes = new SilhouetteLayer(
      this,
      options.silhouetteColor ?? DEFAULT_SILHOUETTE_COLOR,
      masks,
      covers,
    );
  }

  /** The silhouettes of the player, the guest figures, the NPCs and the target marker, as they stand this frame. */
  #updateSilhouettes(player: Phaser.GameObjects.Sprite): void {
    const marker = this.#marker;
    const shape: MarkerShape | undefined =
      marker?.visible === true
        ? {
            centre: { x: marker.x, y: marker.y },
            radiusX: this.#markerRadius,
            radiusY: this.#markerRadius / 2,
            scale: marker.scale,
            alpha: marker.alpha,
          }
        : undefined;
    this.#silhouettes?.update(
      [player, ...(this.#crowd?.sprites ?? []), ...(this.#npcs?.sprites ?? [])],
      shape,
    );
  }

  /**
   * The ring of the target marker (GAME-24): an ellipse of the tile's 2 : 1 ratio, 0.4 tile widths wide, in the colour
   * of the glow with a dark contour, flat on the ground. It pulses once per second, from 0.8 to 1.2 times its size
   * while it fades out. It lies above the ground layers and below objects and figures.
   */
  #createMarker(map: ParsedMap): void {
    const width = map.size.width * 0.4;
    this.#markerRadius = width / 2;
    const contour = this.add.ellipse(0, 0, width, width / 2).setStrokeStyle(3.5, 0x141414, 0.9);
    const ring = this.add.ellipse(0, 0, width, width / 2).setStrokeStyle(2, GLOW_COLOR, 1);
    const marker = this.add
      .container(0, 0, [contour, ring])
      .setDepth(MARKER_DEPTH)
      .setVisible(false);
    this.#marker = marker;
    this.#markerPulse = this.tweens.add({
      targets: marker,
      scale: { from: 0.8, to: 1.2 },
      alpha: { from: 1, to: 0 },
      duration: PULSE_MS,
      repeat: -1,
      paused: true,
    });
  }

  /** Runs `work` after the browser has painted what the scene has changed so far (not when the scene has ended or started again). */
  #afterPaint(work: () => void): void {
    const start = this.#starts;
    requestAnimationFrame(() => {
      setTimeout(() => {
        const status = this.sys.settings.status;
        // The scene object is started again for a portal: only the start that asked for this step may run it.
        if (start !== this.#starts) return;
        if (status !== Phaser.Scenes.SHUTDOWN && status !== Phaser.Scenes.DESTROYED) work();
      }, 0);
    });
  }

  /**
   * The map is ready: the veil of the portal comes down, and the map is entered with a screen flash (GAME-30). A
   * change of zoom in the preview restarts the scene too, but is no entry of a map.
   */
  #enterMap(): void {
    // A veil with the loading animation stays for its minimum time, so that the animation is seen (GAME-50); the map
    // is ready and waits under it.
    const wait = loadingOverlayWait(this.game);
    if (wait > 0) {
      this.time.delayedCall(wait, () => {
        this.#revealMap();
      });
      return;
    }
    this.#revealMap();
  }

  /** The veil comes down and the map is entered with its flash (see `#enterMap`). */
  #revealMap(): void {
    hideLoadingOverlay(this.game);
    hideStartScreen(this.game);
    // The white of the portal stays until the flash below has begun from white (GAME-30).
    hideWhiteout(this.game);
    if (this.#artworkOnly) return;
    // The map's sounds and music fade in as the veil comes down (GAME-48).
    const map = this.#map;
    if (map !== undefined) {
      gameAudioOf(this.game)?.enter(
        map.id,
        map.sounds,
        map.music,
        map.size,
        map.collectibles.flatMap((item) =>
          item.collectible?.sound === undefined ? [] : [item.collectible.sound],
        ),
        // Over the flash of the entry, the music back from its dip and the new sounds in (story 6.2g.2).
        this.#flash ? FLASH_MS / 1000 : MAP_FADE_S,
      );
      gameAudioOf(this.game)?.update(this.#position);
    }
    const entries = (this.game.registry.get(ENTRIES_REGISTRY_KEY) as number | undefined) ?? 0;
    if (this.#flash) {
      this.game.registry.set(ENTRIES_REGISTRY_KEY, entries + 1);
      // The flash of the entry at the full frame rate (GAME-51).
      this.#actNow(FLASH_MS + SETTLE_MS);
      this.cameras.main.flash(FLASH_MS, 255, 255, 255);
      // Told when the flash is over: a pause before that would stop it at white (GAME-17).
      this.time.delayedCall(FLASH_MS, () => {
        this.#host?.onEntered?.();
      });
    } else {
      this.#host?.onEntered?.();
    }
  }

  /**
   * The map with the tappable NPCs among its clickable objects, for the tap, Enter and Space. The NPCs are not in
   * `map.clickables`, so they have neither sparkles nor an edge indicator (GAME-38).
   */
  #interactiveMap(map: ParsedMap): ParsedMap {
    const areas = [
      ...(this.#npcs?.areas ?? []),
      ...map.collectibles.filter((area) => !this.#gone(map, area)),
    ];
    return areas.length === 0 ? map : { ...map, clickables: [...map.clickables, ...areas] };
  }

  /** Whether the collectible is not there for the guest: picked up, or hidden by a quest that is not that far (QST-06). */
  #gone(map: ParsedMap, area: ClickableArea): boolean {
    const key = this.#collectibleKey(map, area);
    return this.#collected.has(key) || this.#world?.hidden.has(key) === true;
  }

  #collectibleKey(map: ParsedMap, area: ClickableArea): string {
    return `${map.id}/${area.name}`;
  }

  /**
   * Picks an item up: it is gone at once, the host is told (it stores the find), the item's picture flies to the middle
   * of the view and bursts into sparkles (GAME-47, decision 4).
   */
  #collect(map: ParsedMap, area: ClickableArea): void {
    const set = area.collectible?.set;
    const key = this.#collectibleKey(map, area);
    if (set === undefined || this.#collected.has(key)) return;
    this.#collected.add(key);
    this.#path = [];
    const picture =
      area.objectId === undefined ? undefined : this.#objectSprites.get(area.objectId);
    const copy = picture === undefined ? undefined : this.#copyOf(picture);
    this.#removeObject(area.objectId);
    const collection = { mapId: map.id, object: area.name, set };
    this.#host?.onCollect?.(collection);
    // The host may show something after the animation, such as the card of an unlocked achievement (ACH-04): it is
    // told when the last sparkle of the burst has faded, or the fade of reduced motion has ended.
    // A map that starts again (a portal taken during the animation) loses its timers and tweens: the end is told then,
    // or the card would never come (story 6.4e).
    const ended = (): void => {
      if (!this.#pickupEnds.delete(ended)) return;
      this.#host?.onCollectEnd?.(collection);
    };
    this.#pickupEnds.add(ended);
    // The item's sound plays as the picture starts to fly (decided 2026-12-01, GAME-48).
    const sound = area.collectible?.sound;
    if (sound !== undefined) gameAudioOf(this.game)?.playPickup(sound);
    // A collectible has no action (decision 5): the animation is all there is, at the full frame rate (GAME-51).
    this.#actNow(PICKUP_FLIGHT_MS + PICKUP_HOLD_MS + SETTLE_MS);
    if (copy === undefined) {
      ended();
      return;
    }
    this.#flyToMiddle(copy, (burst) => {
      if (burst) {
        this.#host?.onCollectBurst?.(collection);
        this.time.delayedCall(PICKUP_BURST_MS, ended);
      } else ended();
    });
  }

  /** A second picture of a tile object, in the same place and size (anchored at its middle), for the pickup animation to move. */
  #copyOf(source: ObjectPicture): Phaser.GameObjects.Image {
    // The copy is anchored at its own middle, so that it flies to the middle of the view and bursts where it is.
    const middle = source.getCenter();
    return this.add
      .image(middle.x, middle.y, source.texture.key, source.frame.name)
      .setOrigin(0.5, 0.5)
      .setScale(source.scaleX, source.scaleY)
      .setDepth(PICKUP_DEPTH);
  }

  /**
   * The pickup animation (GAME-47): the picture flies to the middle of the view and grows to four times its size
   * (0.6 s), stays a second at the middle once it has arrived, and bursts into sparkles. The middle is the camera's own, read at every
   * frame, so the picture keeps it while the view follows the player. With reduced motion the picture only fades
   * out where it was. `done` runs when the picture is gone: at the start of the burst (`burst` true), or at the end of
   * the fade.
   */
  #flyToMiddle(picture: Phaser.GameObjects.Image, done?: (burst: boolean) => void): void {
    if (prefersReducedMotion()) {
      this.tweens.add({
        targets: picture,
        alpha: 0,
        duration: PICKUP_REDUCED_FADE_MS,
        onComplete: () => {
          picture.destroy();
          done?.(false);
        },
      });
      return;
    }
    const from = { x: picture.x, y: picture.y, scaleX: picture.scaleX, scaleY: picture.scaleY };
    const camera = this.cameras.main;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: PICKUP_FLIGHT_MS,
      ease: "Cubic.easeOut",
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 1;
        const middle = camera.worldView;
        picture.setPosition(
          from.x + (middle.centerX - from.x) * t,
          from.y + (middle.centerY - from.y) * t,
        );
        const scale = 1 + (PICKUP_GROWTH - 1) * t;
        picture.setScale(from.scaleX * scale, from.scaleY * scale);
      },
      onComplete: () => {
        // The second starts when the picture has arrived; then it bursts.
        this.time.delayedCall(PICKUP_HOLD_MS, () => {
          const middle = camera.worldView;
          const size = { width: picture.displayWidth, height: picture.displayHeight };
          picture.destroy();
          this.#burst({ x: middle.centerX, y: middle.centerY }, size);
          done?.(true);
        });
      },
    });
    // The picture follows the middle of the view while it waits.
    const follow = (): void => {
      if (!picture.active) return;
      picture.setPosition(camera.worldView.centerX, camera.worldView.centerY);
    };
    this.time.delayedCall(PICKUP_FLIGHT_MS, () => {
      const timer = this.time.addEvent({ delay: 16, loop: true, callback: follow });
      this.time.delayedCall(PICKUP_HOLD_MS, () => {
        timer.remove();
      });
    });
  }

  /**
   * An explosion of sparkles around a point of the map: they appear around the picture, whose size when it bursts
   * (`size`, map pixels) sets how far they lie, and fade out (GAME-47).
   */
  #burst(at: Point, size: { width: number; height: number }): void {
    for (let index = 0; index < PICKUP_BURST_SPARKS; index += 1) {
      const angle = (index / PICKUP_BURST_SPARKS) * Math.PI * 2 + gameRandom() * 0.4;
      const distance = burstDistance(size.width, size.height, gameRandom());
      this.time.delayedCall(gameRandom() * 120, () => {
        this.#spark(
          { x: at.x + Math.cos(angle) * distance, y: at.y + Math.sin(angle) * distance },
          4 + gameRandom() * 4,
          () => undefined,
        );
      });
    }
  }

  /** Takes a tile object out of the scene: its picture, what it has beside it, and its ring sparkles. */
  #removeObject(objectId: number | undefined): void {
    const picture = objectId === undefined ? undefined : this.#objectSprites.get(objectId);
    if (picture === undefined) return;
    picture.setVisible(false);
    for (const extra of this.#extras.get(picture) ?? []) extra.destroy();
    this.#extras.delete(picture);
    this.#rings = this.#rings.filter((ring) => ring.picture !== picture);
    if (objectId !== undefined) this.#glows.delete(objectId);
    this.#glowTargets = this.#glowTargets.filter((target) => target.sprite !== picture);
  }

  /**
   * Hides a collectible the guest has not reached (QST-06): its picture and what it has beside it, and its ring
   * effects, which come back when it is shown (`#revealObject`). Not for a pickup, which takes the object out for good.
   */
  #hideObject(objectId: number | undefined): void {
    const picture = objectId === undefined ? undefined : this.#objectSprites.get(objectId);
    if (picture === undefined || objectId === undefined) return;
    picture.setVisible(false);
    for (const extra of this.#extras.get(picture) ?? []) {
      (
        extra as Phaser.GameObjects.GameObject & { setVisible?: (visible: boolean) => unknown }
      ).setVisible?.(false);
    }
    const ring = this.#rings.find((candidate) => candidate.picture === picture);
    if (ring !== undefined) {
      this.#hiddenRings.set(objectId, ring);
      this.#rings = this.#rings.filter((candidate) => candidate !== ring);
    }
  }

  /** Shows a hidden collectible again, as it was: no sound, no flash, no animation of its own (QST-06). */
  #revealObject(objectId: number | undefined): void {
    const picture = objectId === undefined ? undefined : this.#objectSprites.get(objectId);
    if (picture === undefined || objectId === undefined) return;
    picture.setVisible(true);
    for (const extra of this.#extras.get(picture) ?? []) {
      (
        extra as Phaser.GameObjects.GameObject & { setVisible?: (visible: boolean) => unknown }
      ).setVisible?.(true);
    }
    const ring = this.#hiddenRings.get(objectId);
    if (ring === undefined) return;
    this.#hiddenRings.delete(objectId);
    this.#rings.push(ring);
    // The sparkles and shines of the rings start only when the map has a ring to show: this may be the first.
    if (this.#ringSparkleTimer === undefined) this.#startRingEffects();
  }

  /**
   * What a find or a talk changed in the guest's quests (QST-04, QST-06), told by the host from the server's answer:
   * the collectibles that are shown now appear on the map the player is in without an effect, and the NPCs whose dialogue
   * changed show the new one (their action, name, greeting and portrait are read from the world each time).
   */
  applyQuestChanges(changes: {
    shown: readonly { map: string; object: string }[];
    npcs: readonly {
      map: string;
      name: string;
      action: WorldObjectAction | null;
      npc: PublicNpc | null;
    }[];
  }): void {
    const world = this.#world;
    if (world === undefined) return;
    for (const change of changes.npcs) {
      const key = npcKey(change.map, change.name);
      if (change.action === null) world.actions.delete(key);
      else world.actions.set(key, change.action);
      if (change.npc === null) world.npcs.delete(key);
      else world.npcs.set(key, change.npc);
    }
    this.#npcs?.refresh();
    const map = this.#map;
    for (const item of changes.shown) {
      const key = `${item.map}/${item.object}`;
      world.hidden.delete(key);
      const area =
        item.map === map?.id ? map.collectibles.find((a) => a.name === item.object) : undefined;
      if (area !== undefined && !this.#collected.has(key)) this.#revealObject(area.objectId);
    }
  }

  /** A glow on the figure of each tappable NPC, dark until the player walks to it (GAME-38). */
  #glowNpcs(npcs: NpcCrowd): void {
    // Every NPC gets one: a quest can make an NPC tappable later (QST-04).
    for (const area of npcs.allAreas) {
      if (area.objectId === undefined) continue;
      const sprite = npcs.spriteOf(area.objectId);
      if (sprite === undefined) continue;
      sprite.enableFilters();
      const glow = sprite.filters?.internal.addGlow(GLOW_COLOR, 0, 0, 0.8, false, 8, 10);
      if (glow === undefined) continue;
      glow.setPaddingOverride(null);
      this.#npcGlows.set(area.objectId, this.#watchGlow(glow, sprite, false));
    }
  }

  /** The glow along the edges of the clickable objects that sparkle, steady until a walk leads to one (GAME-29). */
  #glowClickables(map: ParsedMap): void {
    for (const area of map.clickables) {
      if (area.hidden || area.objectId === undefined || !this.#edges.has(area.name)) continue;
      const sprite = this.#objectSprites.get(area.objectId);
      if (sprite === undefined) continue;
      sprite.enableFilters();
      const glow = sprite.filters?.internal.addGlow(GLOW_COLOR, 0, 0, 0.8, false, 8, 10);
      if (glow === undefined) continue;
      // Without this, a glow is cut off at the picture's own bounds.
      glow.setPaddingOverride(null);
      this.#watchGlow(glow, sprite);
      this.#glows.set(area.objectId, glow);
    }
  }

  /** Shows the marker where the walk leads, and makes the object or portal it leads to pulse (GAME-24, GAME-25). */
  #showFeedback(time: number): void {
    const { marker: at, glow: glowing } = this.#feedback;
    const marker = this.#marker;
    if (marker !== undefined) {
      if (at === undefined) {
        if (this.#markerAt !== undefined) {
          this.#markerAt = undefined;
          marker.setVisible(false);
          this.#markerPulse?.pause();
        }
      } else if (this.#markerAt !== at) {
        this.#markerAt = at;
        marker.setPosition(at.x, at.y).setVisible(true);
        this.#markerPulse?.restart();
      }
    }
    // An NPC glows only while the player walks to it, and is dark otherwise (GAME-38).
    for (const [id, target] of this.#npcGlows) {
      const strength = id === glowing ? objectGlowStrength(true, time - this.#glowSince) : 0;
      target.glow.outerStrength = strength;
      target.lit = strength > 0;
    }
    for (const [id, glow] of this.#glows) {
      if (this.#portalGlows.has(id)) {
        // A portal's arrow glows warm and breathes; while the avatar walks into it, it pulses like an object.
        if (id === glowing) {
          glow.color = GLOW_COLOR;
          glow.outerStrength = objectGlowStrength(true, time - this.#glowSince);
        } else {
          glow.color = PORTAL_GLOW_COLOR;
        }
        continue;
      }
      glow.outerStrength = objectGlowStrength(id === glowing, time - this.#glowSince);
    }
    this.#cullGlows();
    this.#cullPictures();
  }

  /** The atmosphere plan without the parts the development switches leave out. */
  #withoutSwitchedOff(plan: AtmospherePlan): AtmospherePlan {
    const { off } = this.#debug;
    return {
      clouds: plan.clouds && !off.has("clouds"),
      flyers: plan.flyers && !off.has("flyers"),
    };
  }

  /** Registers a glow with its sprite, so that it runs only while it lights and the sprite is in or near the view. */
  #watchGlow(glow: Phaser.Filters.Glow, sprite: ObjectPicture, lit = true): GlowTarget {
    glow.setActive(false);
    const target: GlowTarget = { glow, sprite, lit };
    this.#glowTargets.push(target);
    return target;
  }

  /**
   * Switches off the glow filters that cannot be seen: a filtered sprite is drawn through its own padded offscreen
   * buffer every frame, which drains the battery and heats the iPhone. A glow is switched on a quarter of a view
   * before its sprite comes in, so it is already running when the sprite appears (6.2f.1f).
   */
  #cullGlows(): void {
    const view = this.cameras.main.worldView;
    const off = this.#debug.off.has("glow");
    for (const { glow, sprite, lit } of this.#glowTargets) {
      glow.setActive(!off && glowRuns(sprite.getBounds(this.#glowBounds), view, lit));
    }
  }

  setGuides(guides: GameGuides): void {
    this.#guides = { ...guides };
    this.#drawGuides();
    this.#drawOcclusionGuides();
    this.#drawOcclusionActor();
    this.#drawCollisionActor();
  }

  setSelection(selection: GameSelection): void {
    const host = this.#host;
    if (host === undefined) return;
    host.selection = selection;
    this.scene.restart({ mapId: selection.mapId, spawn: selection.spawn });
  }

  /** Another figure for the player, at once and where the player stands (the avatar editor, AVA-04). */
  setFigure(figureId: string): void {
    const world = this.#world;
    const host = this.#host;
    if (world === undefined || host === undefined) return;
    host.selection = { ...host.selection, figureId };
    this.#figure = world.figures.find((figure) => figure.id === figureId) ?? this.#figure;
  }

  setView(view: GameView): void {
    const host = this.#host;
    if (host === undefined) return;
    this.#view = view;
    this.scene.restart({
      mapId: host.selection.mapId,
      spawn: host.selection.spawn,
      artworkOnly: view.artworkOnly,
      zoom: view.zoom,
      flash: false,
    });
  }

  /**
   * The tall tiles drawn now (MAP-32): the cell of each (column and row), the top and bottom of its picture and the
   * bottom of its grid cell, in map pixels. A tile is bottom-aligned when the two bottoms are equal.
   */
  tallTiles(): { x: number; y: number; top: number; bottom: number; cellBottom: number }[] {
    const baseHeight = this.#map?.source.tileheight ?? 0;
    // The tall tiles of the face layers are pictures, bottom-aligned on their cell by construction (MAP-37).
    const faces = (this.#map?.faces ?? []).map(({ draw, column, row, cellBottom }) => ({
      x: column,
      y: row,
      top: draw.y,
      bottom: draw.y + draw.height,
      cellBottom,
    }));
    return faces.concat(
      this.#tileLayers.flatMap((layer) =>
        layer.getTilesWithin().flatMap((tile) => {
          const tileset = tile.index < 0 ? undefined : layer.gidMap[tile.index];
          if (tileset === undefined || tileset.tileHeight <= baseHeight) return [];
          const top = layer.y + tile.pixelY - tileset.tileOffset.y;
          return [
            {
              x: tile.x,
              y: tile.y,
              top,
              bottom: top + tileset.tileHeight,
              cellBottom: layer.y + tile.pixelY + baseHeight,
            },
          ];
        }),
      ),
    );
  }

  renderStack(): { type: string; depth: number; width?: number }[] {
    return this.children.list.flatMap((object) => {
      if (!("depth" in object) || typeof object.depth !== "number") return [];
      const width =
        "width" in object && typeof object.width === "number" ? object.width : undefined;
      return [
        { type: object.type, depth: object.depth, ...(width === undefined ? {} : { width }) },
      ];
    });
  }

  override update(time: number, delta: number): void {
    const map = this.#map;
    const figure = this.#figure;
    const player = this.#player;
    if (map === undefined || figure === undefined || player === undefined || this.#transitioning)
      return;
    const size = map.size;
    const isWalkable = (point: Point) =>
      walkable(map.obstacles, playerCollisionEllipse(point, size.width));
    const step = (size.width * SPEED_TILES_PER_SECOND * delta) / 1000;

    // The keys win over a walk to a point. Otherwise the walk heads for its next waypoint, skipping the ones reached.
    // A held player stands: no keys, no walk, no activation (ACH-04).
    let move = this.#held ? { x: 0, y: 0 } : keyDirection(this.#keys());
    const keysHeld = move.x !== 0 || move.y !== 0;
    // A held press steers like the keys do (GAME-52, GAME-53): the keys win while one is down, and a steer ends a
    // walk to a point, with its marker and glow, from its first frame, also while the pointer is in the dead zone.
    this.#steering.update(time);
    const steerDirection =
      this.#held || keysHeld
        ? undefined
        : this.#steering.direction(this.#screenPoint(this.#position));
    if (steerDirection !== undefined) move = steerDirection;
    const steering = this.#steering.steering && !this.#held;
    const inputHeld = keysHeld || steering;
    this.#showJoystick();
    if (inputHeld) {
      this.#path = [];
      this.#pending = undefined;
    }
    // Every activation key is read, so a press is used up even when it does not activate. A press noted from the
    // browser's event counts too: at the reduced frame rate a short press can go down and up within one frame, and
    // Phaser's key then never reports it as just down (GAME-51).
    const pressed =
      this.#activateKeys.map((key) => Phaser.Input.Keyboard.JustDown(key)).some((value) => value) ||
      this.#activatePressed;
    this.#activatePressed = false;
    if (
      pressed &&
      !this.#held &&
      !this.#activationBlocked &&
      !isTypingTarget(document.activeElement)
    ) {
      const area = clickableInReach(this.#interactiveMap(map), this.#position);
      if (area !== undefined) {
        this.#path = [];
        this.#pending = undefined;
        // The object in reach is chosen, and the figure walks up to it before its action runs (GAME-16).
        this.#walkToObject(map, area);
      }
    }
    let toWaypoint: number | undefined;
    while (!inputHeld && this.#path.length > 0) {
      const next = this.#path[0];
      if (next === undefined) break;
      const dx = next.x - this.#position.x;
      const dy = next.y - this.#position.y;
      const distance = Math.hypot(dx, dy);
      if (distance > REACHED) {
        move = { x: dx / distance, y: dy / distance };
        toWaypoint = distance;
        break;
      }
      this.#path.shift();
      this.#walkWatch.reset();
    }
    const walking = !inputHeld && (move.x !== 0 || move.y !== 0);

    const before = this.#position;
    // A walk to a waypoint steps no further than the waypoint, so a long frame does not overshoot it (6.2f.1c).
    const length = walkLength(step, toWaypoint);
    const after = stepPosition(before, { x: move.x * length, y: move.y * length }, isWalkable);
    const moved = after.x !== before.x || after.y !== before.y;
    // A walk stops where its way is blocked: it does not move at all, or it slides along a wall and gets no nearer.
    if (walking && !moved) this.#stopWalk();
    else if (walking && toWaypoint !== undefined && this.#walkWatch.update(toWaypoint, delta)) {
      this.#stopWalk();
    }
    if (!walking) this.#walkWatch.reset();
    this.#position = after;
    // The sounds of the map follow the player's feet (GAME-48).
    gameAudioOf(this.game)?.update(this.#position);
    if (moved) this.#direction = directionOf(move);
    this.#walkClock = moved ? this.#walkClock + delta : 0;
    // 50 fps while the player walks or is about to; 20 fps once they have stood for a while (GAME-51).
    if (
      inputHeld ||
      this.#steering.pressed ||
      moved ||
      this.#path.length > 0 ||
      this.#pending !== undefined
    ) {
      this.#pacer.keepActive(time);
    }
    this.#pace(time);

    const frames = figure.walk[this.#direction];
    const texture =
      moved && frames.length > 0
        ? frames[walkFrameIndex(this.#walkClock, frames.length)]
        : figure.standing[this.#direction];
    if (texture !== undefined) showPicture(player, texture);
    // The sprite and the camera are snapped to the same device-pixel grid (GAME-27).
    const spritePosition = playerSpritePosition(this.#position, CAMERA_ZOOM, this.#pixelRatio());
    player.setPosition(spritePosition.x, spritePosition.y);
    this.#followPlayer();
    // The speech bubble, with the camera of this frame: only one is open (GAME-37), the nearest
    // figure's, of the guest figures, the NPCs and the objects with a greeting (PRES-10).
    const labels = new Map(
      [...this.#indicatorSources, ...this.#npcIndicatorSources()].map((source) => [
        source.id,
        source.label,
      ]),
    );
    const shown =
      this.#board?.update(
        [
          ...(this.#crowd?.participants(this.#position) ?? []),
          ...(this.#npcs?.participants(this.#position) ?? []),
          ...this.#objectGreetings(labels),
        ],
        time,
        moved,
      ) ?? new Set<string>();
    // A figure whose greeting bubble is open has no label this frame (GAME-41, decided 2026-11-20).
    this.#openBubbles = shown;
    if (!this.#debug.off.has("guests")) this.#crowd?.update(delta, this.#position, shown);
    // The NPC the player walks to waits for them (GAME-38).
    const walkingTo = this.#pending;
    this.#npcs?.hold(
      walkingTo !== undefined && this.#npcs.areas.includes(walkingTo) ? walkingTo.name : undefined,
    );
    if (!this.#debug.off.has("npcs")) this.#npcs?.update(delta, this.#position, shown);
    if (!this.#debugObjectsHidden && this.#debug.off.has("objects")) {
      this.#debugObjectsHidden = true;
      for (const picture of this.#objectSprites.values()) picture.setVisible(false);
    }
    this.#atmosphere?.update(delta, this.#position);
    if (!this.#debug.off.has("tiles")) this.#tileAnimations?.update(delta);
    this.#special?.update(delta);
    this.#updateWalls(map);
    player.setDepth(figureDepth(this.#position, map.occluders, map.size.width, map.figureBase));
    this.#placeShadow(map, player);
    this.#updateSilhouettes(player);
    this.#drawOcclusionActor();
    this.#drawCollisionActor();

    // A walk to an object has ended: the action runs where the avatar stands in front of it (GAME-16).
    const pending = this.#pending;
    if (pending !== undefined && this.#path.length === 0) {
      this.#pending = undefined;
      if (arrivedAt(pending, this.#position, this.#pendingGoal)) this.#activate(pending);
    }

    // Walking onto an item picks it up (GAME-47).
    const under = collectibleUnder(
      map.collectibles.filter((area) => !this.#gone(map, area)),
      this.#position,
      map.size.width / 3,
    );
    if (under !== undefined) this.#collect(map, under);

    this.#feedbackEvent({ type: "frame", waypoints: this.#path.length, keysHeld: inputHeld });
    this.#showFeedback(time);
    this.#updateIndicators();
    this.#updateLabels();

    const portal = portalAt(map, this.#position);
    if (!this.#armed) {
      if (portal === undefined) this.#armed = true;
    } else if (portal?.targetMap !== undefined) {
      this.#transition(portal.targetMap, portal.targetSpawn);
    }
  }

  /** The marked walls get the picture of their marker, empty until the player comes near (GAME-49). */
  #createWalls(map: ParsedMap): void {
    this.#walls = map.wallMarks.map((polygon) => {
      const xs = polygon.map((point) => point.x);
      const ys = polygon.map((point) => point.y);
      const bounds = {
        x: Math.min(...xs),
        y: Math.min(...ys),
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
      };
      // On the ground: above the ground layers, below the objects and the figures.
      return { polygon, bounds, marker: this.add.graphics().setDepth(-100), alpha: 0 };
    });
  }

  /**
   * A collision polygon with the property `visible: true` shows its edge nearest to the player when the player is near
   * (GAME-49): a red line on the ground and, behind it, a red and white stripe 5 pixels wide, both the stronger the
   * nearer the player is. The marker follows the player along the wall and is gone when they are 1.5 tiles away.
   */
  #updateWalls(map: ParsedMap): void {
    const width = map.size.width;
    const feet = playerCollisionEllipse(this.#position, width).center;
    const margin = 1.5 * width;
    for (const wall of this.#walls) {
      const { bounds } = wall;
      const far =
        feet.x < bounds.x - margin ||
        feet.x > bounds.x + bounds.width + margin ||
        feet.y < bounds.y - margin ||
        feet.y > bounds.y + bounds.height + margin;
      const shown = far ? undefined : wallMarker(wall.polygon, feet, width);
      const alpha = shown === undefined ? 0 : proximityAlpha(shown.distance, width);
      if (alpha === 0 && wall.alpha === 0) continue;
      wall.alpha = alpha;
      wall.marker.clear();
      if (shown === undefined || alpha === 0) continue;
      for (const quad of shown.quads) {
        if (quad.alpha <= 0) continue;
        wall.marker.fillStyle(quad.colour, quad.alpha * alpha);
        wall.marker.fillPoints(
          quad.points.map((point) => new Phaser.Math.Vector2(point.x, point.y)),
          true,
        );
      }
      for (const line of shown.lines) {
        if (line.alpha <= 0) continue;
        wall.marker.lineStyle(2, MARKER_RED, line.alpha * alpha);
        wall.marker.lineBetween(line.a.x, line.a.y, line.b.x, line.b.y);
      }
    }
  }

  /** Draws the ground, then the objects in depth order. The player is drawn among them. */
  #drawMap(map: ParsedMap): void {
    this.#measureFaces(map);
    const native = this.#drawNativeLayers(map, this.#nativeObjects);
    const cull = (picture: ObjectPicture): void => {
      this.#pictureCuller.add(picture, picture.getBounds());
    };
    if (!native.ground) {
      for (const draw of map.ground) cull(this.#drawTile(draw));
    }
    if (native.objects) {
      for (const picture of this.#objectSprites.values()) cull(picture);
    } else {
      for (const draw of map.objects) {
        const picture = this.#drawTile(draw);
        cull(picture);
        if (draw.objectId !== undefined) this.#objectSprites.set(draw.objectId, picture);
        else this.#facePictures.push(picture);
      }
    }
  }

  /**
   * Gives the tall tiles of the face layers the depth of the foot of their paint and, among the figures, their guide
   * (MAP-37): the lower outline of the opaque pixels, measured once per picture.
   */
  #measureFaces(map: ParsedMap): void {
    if (map.faces.length === 0) return;
    const masks = new AlphaMasks(this);
    const outlines = new Map<string, Point[] | undefined>();
    applyFaceGuides(map, (image) => {
      const id = `${image.key}|${JSON.stringify(image.crop)}`;
      if (!outlines.has(id)) {
        const { texture, frame } = pictureRegion(this, image.key, image.crop);
        outlines.set(
          id,
          lowerOutline(
            (x, y) => masks.alpha(texture, frame, x, y),
            image.crop.width,
            image.crop.height,
          ),
        );
      }
      return outlines.get(id);
    });
  }

  /**
   * Leaves the map's pictures that are not in or near the view out of the render: Phaser would draw them all, every
   * frame (6.2f.1f). Works only when the view changed; the development switch `&off=culling` draws them all.
   */
  #cullPictures(force = false): void {
    const camera = this.cameras.main;
    const { worldView } = camera;
    this.#pictureCuller.update(
      { x: worldView.x, y: worldView.y, width: worldView.width, height: worldView.height },
      camera.id,
      { force, enabled: !this.#debug.off.has("culling") },
    );
  }

  /**
   * The special animations (GAME-46): a `cloud` object bobs a couple of pixels and casts no shadow; a `ring` hovers and
   * bobs like the arrow of a portal, over a shadow on the ground, in a glow that breathes with the bob. Its sparkles and
   * shines come from timers (#startRingEffects).
   */
  #animateSpecial(map: ParsedMap): SpecialAnimations {
    const objects: SpecialObject[] = [];
    this.#rings = [];
    for (const draw of map.objects) {
      const picture =
        draw.special === undefined || draw.objectId === undefined
          ? undefined
          : this.#objectSprites.get(draw.objectId);
      if (picture === undefined) continue;
      if (draw.special === "cloud") {
        objects.push({ picture, special: "cloud" });
        continue;
      }
      // The shadow of a ring on the ground, as under the arrow of a portal: it keeps the ground's depth, shrinks and
      // fades as the ring rises.
      const bounds = picture.getBounds();
      const shadow = this.add
        .ellipse(
          bounds.centerX,
          bounds.bottom - bounds.height * 0.15,
          bounds.width * 0.6,
          bounds.height * 0.3,
          0x000000,
          0.3,
        )
        .setDepth(picture.depth - 0.5);
      picture.enableFilters();
      const glow = picture.filters?.internal.addGlow(RING_GLOW_COLOR, 4, 0, 0.8);
      // Without this, a glow is cut off at the picture's own bounds.
      glow?.setPaddingOverride(null);
      if (glow) this.#watchGlow(glow, picture);
      this.#extras.set(picture, [shadow]);
      this.#rings.push({ picture, edge: this.#edgeOf(picture) ?? [], baseY: picture.y });
      objects.push({
        picture,
        special: "ring",
        onRise: (rise) => {
          shadow.setScale(1 - 0.25 * rise);
          shadow.setAlpha(1 - 0.4 * rise);
          if (glow) glow.outerStrength = 4 + 4 * rise;
        },
      });
    }
    return new SpecialAnimations(objects, prefersReducedMotion());
  }

  /**
   * A ring sparkles and shines much more than a clickable object does (GAME-46): a sparkle about every 0.13 seconds,
   * up to 16 at a time and larger, and a shine every 1 to 2.5 seconds, against 0.3 seconds, 5 and 3 to 7 seconds.
   * With reduced motion neither plays.
   */
  #startRingEffects(): void {
    if (this.#rings.length === 0 || prefersReducedMotion()) return;
    const pick = (): RingPicture | undefined =>
      this.#rings[Math.floor(gameRandom() * this.#rings.length)];
    const sparkle = (): void => {
      this.#ringSparkleTimer = this.time.delayedCall(70 + gameRandom() * 130, () => {
        const ring = pick();
        const at = ring?.edge[Math.floor(gameRandom() * ring.edge.length)];
        if (ring !== undefined && at !== undefined && this.#activeRingSparkles < 16) {
          this.#ringSparkles += 1;
          this.#activeRingSparkles += 1;
          this.#spark(
            { x: at.x, y: at.y + (ring.picture.y - ring.baseY) },
            2 + gameRandom() * 2,
            () => (this.#activeRingSparkles -= 1),
          );
        }
        sparkle();
      });
    };
    const shine = (): void => {
      this.#ringGlintTimer = this.time.delayedCall(1000 + gameRandom() * 1500, () => {
        const ring = pick();
        if (ring !== undefined) this.#shinePicture(ring.picture);
        shine();
      });
    };
    sparkle();
    shine();
  }

  /** The tile objects with an animation play it (GAME-35); with reduced motion they stay on their first frame. */
  #animateObjects(map: ParsedMap): TileAnimations {
    const pictures: AnimatedPicture[] = [];
    for (const draw of map.objects) {
      const frames = draw.image.animation;
      const picture =
        draw.objectId === undefined ? undefined : this.#objectSprites.get(draw.objectId);
      if (frames === undefined || picture === undefined) continue;
      pictures.push({
        frames,
        show: (key) => {
          showPicture(picture, key);
        },
      });
    }
    return new TileAnimations(pictures, prefersReducedMotion());
  }

  /** Use Phaser's native isometric renderer for sheet and image-collection tile layers. */
  #drawNativeLayers(
    map: ParsedMap,
    drawObjects: boolean,
  ): {
    ground: boolean;
    objects: boolean;
  } {
    if (map.ground.length === 0) {
      return { ground: false, objects: false };
    }

    const cacheKey = `world-map:${map.id}`;
    this.cache.tilemap.remove(cacheKey);
    // Phaser plays the animation of sheet tiles itself; with reduced motion it is taken out (GAME-45).
    const sheet = sheetAnimationSource(map.source, prefersReducedMotion());
    this.#sheetTiles = sheet.tiles;
    this.cache.tilemap.add(cacheKey, {
      format: Phaser.Tilemaps.Formats.TILED_JSON,
      data: sheet.source,
    });

    try {
      const tilemap = this.make.tilemap({ key: cacheKey });
      const imageKeys = new Set(
        [...map.ground, ...(drawObjects ? map.objects : [])].map((draw) => draw.image.key),
      );
      const tilesets: Phaser.Tilemaps.Tileset[] = [];
      for (const set of map.source.tilesets) {
        if (set.image !== undefined) {
          const key = tilesetImageKey(set.image);
          if (!imageKeys.has(key)) continue;
          const tileset = tilemap.addTilesetImage(set.name, key);
          if (tileset === null) throw new Error(`Could not load tileset ${set.name}`);
          continue;
        }

        for (const tile of set.tiles ?? []) {
          if (tile.image === undefined) continue;
          const firstgid = set.firstgid + tile.id;
          const tileset = tilemap.tilesets.find((candidate) => candidate.firstgid === firstgid);
          if (tileset === undefined)
            throw new Error(`Could not find image-collection tile ${String(firstgid)}`);
          const key = tilesetImageKey(tile.image);
          if (!imageKeys.has(key)) continue;
          // A packed tile (MAP-30) is the rectangle of its picture in its atlas page.
          if (!setTilesetPicture(this, tileset, key))
            throw new Error(`Could not load tileset image ${key}`);
        }
      }

      tilesets.push(...tilemap.tilesets.filter((tileset) => tileset.image !== null));
      // Tall tiles are drawn bottom-aligned on their cell, as Tiled does (MAP-32).
      const tallExtra = alignTallTiles(tilesets, map.source.tileheight);
      const layerOrder = new Map<number, number>();
      let nextOrder = 0;
      const indexLayers = (layers: typeof map.source.layers): void => {
        for (const layer of layers) {
          if (layer.type === "group") indexLayers(layer.layers);
          else {
            if (layer.id !== undefined) layerOrder.set(layer.id, nextOrder);
            nextOrder += 1;
          }
        }
      };
      indexLayers(map.source.layers);
      // The actor is drawn above the first layer with tile objects; without those, above the first object layer.
      // Without any object layer, every tile layer is ground (an empty minimum would make them all ground anyway).
      const visibleObjectLayers = tilemap.objects.filter((layer) => layer.visible);
      const tileObjectLayers = visibleObjectLayers.filter((layer) =>
        layer.objects.some((object) => object.visible && object.gid !== undefined),
      );
      const actorCandidates = tileObjectLayers.length > 0 ? tileObjectLayers : visibleObjectLayers;
      const actorLayerOrder =
        map.figureLayer ??
        Math.min(
          ...actorCandidates.map((layer) => layerOrder.get(layer.id) ?? Number.POSITIVE_INFINITY),
        );
      for (const layer of tilemap.layers) {
        if (!layer.visible || layer.name.split("/").at(-1) === "collision") continue;
        const displayLayer = tilemap.createLayer(layer.name, tilesets, 0, 0);
        const order = layerOrder.get(layer.id) ?? 0;
        // The layers are drawn in the file's order when the map has a walking layer (MAP-37).
        const depth =
          map.layerDepths.get(layer.id) ??
          (order > actorLayerOrder ? 1_000_000 + order * 1000 : -1_000_000 + order * 1000);
        displayLayer.setDepth(depth);
        // The tall tiles of a face layer are drawn as pictures among the objects of a pass (MAP-37).
        if (displayLayer instanceof Phaser.Tilemaps.TilemapLayer) {
          for (const cell of map.faceCells) {
            if (cell.layerId === layer.id) displayLayer.removeTileAt(cell.column, cell.row);
          }
        }
        // Phaser's isometric culling tests every tile of the layer every frame; this one only the tiles near the view.
        if (
          displayLayer instanceof Phaser.Tilemaps.TilemapLayer &&
          displayLayer.layer.orientation === Phaser.Tilemaps.Orientation.ISOMETRIC
        ) {
          displayLayer.cullCallback = isoCullWithTallTiles(tallExtra);
        }
        // The development switches `&off=ground` and `&off=foreground` leave out the tile layers (6.2f.1f).
        const foreground = order > actorLayerOrder;
        if (this.#debug.off.has(foreground ? "foreground" : "ground"))
          displayLayer.setVisible(false);
        if (displayLayer instanceof Phaser.Tilemaps.TilemapLayer)
          this.#tileLayers.push(displayLayer);
        if (foreground && displayLayer instanceof Phaser.Tilemaps.TilemapLayer) {
          this.#foregroundLayers.push(displayLayer);
        }
      }
      const objects = drawObjects && this.#drawNativeTileObjects(map, tilemap);
      return { ground: true, objects };
    } finally {
      this.cache.tilemap.remove(cacheKey);
    }
  }

  /** Use Phaser's object conversion for bottom-aligned image-collection objects with zero offsets. */
  #drawNativeTileObjects(map: ParsedMap, tilemap: Phaser.Tilemaps.Tilemap): boolean {
    if (map.objects.length === 0) return true;
    if (map.source.layers.some((layer) => layer.type === "group")) {
      return false;
    }

    const tiles = new Map<
      number,
      {
        key: string;
        alignment: string | undefined;
        offset: { x: number; y: number };
      }
    >();
    for (const set of map.source.tilesets) {
      if (set.image !== undefined) continue;
      for (const tile of set.tiles ?? []) {
        if (tile.image === undefined) continue;
        tiles.set(set.firstgid + tile.id, {
          key: tilesetImageKey(tile.image),
          alignment: set.objectalignment,
          offset: { x: set.tileoffset?.x ?? 0, y: set.tileoffset?.y ?? 0 },
        });
      }
    }

    const objects = tilemap.objects
      .filter((layer) => layer.visible)
      .flatMap((layer) =>
        layer.objects.filter((object) => object.visible && object.gid !== undefined),
      );
    const layers = tilemap.objects.filter(
      (layer) =>
        layer.visible && layer.objects.some((object) => object.visible && object.gid !== undefined),
    );
    if (objects.length !== map.objects.length || layers.length !== 1) return false;
    const layer = layers[0];
    if (layer === undefined) return false;
    const sourceLayer = map.source.layers.find(
      (candidate) => candidate.type === "objectgroup" && candidate.id === layer.id,
    );
    if (sourceLayer === undefined || (sourceLayer.draworder ?? "topdown") !== "topdown")
      return false;
    if (
      map.objects.some(
        (draw) =>
          !draw.image.collection ||
          draw.width !== draw.image.width ||
          draw.height !== draw.image.height,
      )
    ) {
      return false;
    }

    const objectTiles = objects.map((object) =>
      object.gid === undefined ? undefined : tiles.get(object.gid),
    );
    if (
      objectTiles.some(
        (tile) =>
          tile === undefined ||
          (tile.alignment ?? "bottom") !== "bottom" ||
          tile.offset.x !== 0 ||
          tile.offset.y !== 0,
      )
    ) {
      return false;
    }

    for (const [index, object] of objects.entries()) {
      const tile = objectTiles[index];
      if (object.gid === undefined || tile === undefined) return false;
      const ref = pictureRef(this, tile.key);
      const sprite = tilemap.createFromObjects(layer.name, {
        id: object.id,
        key: ref.texture,
        frame: ref.frame ?? this.textures.get(ref.texture).firstFrame,
        ignoreTileset: true,
      })[0];
      if (!(sprite instanceof Phaser.GameObjects.Sprite)) return false;
      this.#objectSprites.set(object.id, sprite);
      const feetY = sprite.y + (1 - sprite.originY) * sprite.displayHeight;
      // The tie-break stays below the actor's half-step slot, however many objects the map has.
      sprite.setDepth(map.figureBase + feetY + (index / (objects.length + 1)) * 0.25);
    }

    return true;
  }

  #drawGuides(): void {
    const graphics = this.#guideGraphics;
    const map = this.#map;
    if (graphics === undefined || map === undefined) return;
    graphics.clear();
    if (this.#artworkOnly) return;

    const stroke = (points: readonly Point[], color: number): void => {
      const first = points[0];
      if (first === undefined || points.length < 2) return;
      graphics.lineStyle(2, color, 0.9);
      graphics.beginPath();
      graphics.moveTo(first.x, first.y);
      for (const point of points.slice(1)) graphics.lineTo(point.x, point.y);
      graphics.closePath();
      graphics.strokePath();
    };
    const fill = (points: readonly Point[]): void => {
      graphics.fillPoints(
        points.map(({ x, y }) => new Phaser.Math.Vector2(x, y)),
        true,
      );
    };

    if (this.#guides.grid || this.#guides.collisions) {
      for (let row = 0; row < map.rows; row++) {
        for (let column = 0; column < map.columns; column++) {
          const top = tileToPixel({ x: column, y: row }, map.size);
          const halfWidth = map.size.width / 2;
          const halfHeight = map.size.height / 2;
          const polygon = [
            top,
            { x: top.x + halfWidth, y: top.y + halfHeight },
            { x: top.x, y: top.y + map.size.height },
            { x: top.x - halfWidth, y: top.y + halfHeight },
          ];
          const blocked = map.obstacles.blockedCells.has(`${String(column)},${String(row)}`);
          if (blocked && this.#guides.collisions) {
            graphics.fillStyle(0xff3b30, 0.3);
            fill(polygon);
          }
          if (this.#guides.grid) stroke(polygon, blocked ? 0xff3b30 : 0xffffff);
        }
      }
    }

    if (this.#guides.collisions) {
      for (const polygon of map.obstacles.solids) stroke(polygon, 0xff3b30);
    }
    if (this.#guides.borders) {
      for (const polygon of map.obstacles.borders) stroke(polygon, 0x36a3ff);
    }
    if (this.#guides.spawns) {
      graphics.fillStyle(0x36a3ff, 0.9);
      for (const point of map.spawns.values()) graphics.fillCircle(point.x, point.y, 5);
    }
    if (this.#guides.portals) {
      for (const portal of map.portals) {
        graphics.fillStyle(0xb35cff, 0.25);
        fill(portal.polygon);
        stroke(portal.polygon, 0xb35cff);
      }
    }
  }

  #drawOcclusionGuides(): void {
    const graphics = this.#occlusionGraphics;
    const map = this.#map;
    if (graphics === undefined || map === undefined) return;
    graphics.clear();
    const visible = this.#guides.occlusion && !this.#artworkOnly;
    graphics.setVisible(visible);
    if (!visible) return;

    graphics.lineStyle(3, 0x00e5ff, 1);
    for (const { line } of map.occluders) {
      const first = line[0];
      if (first === undefined || line.length < 2) continue;
      graphics.beginPath();
      graphics.moveTo(first.x, first.y);
      for (const point of line.slice(1)) graphics.lineTo(point.x, point.y);
      graphics.strokePath();
      graphics.fillStyle(0xffffff, 1);
      for (const point of line) graphics.fillCircle(point.x, point.y, 3);
    }
  }

  #drawOcclusionActor(): void {
    const graphics = this.#occlusionActorGraphics;
    const map = this.#map;
    if (graphics === undefined || map === undefined) return;
    const visible = this.#guides.occlusion && !this.#artworkOnly && this.#player !== undefined;
    if (!visible) {
      if (graphics.visible) graphics.clear();
      graphics.setVisible(false);
      return;
    }
    graphics.setVisible(true);
    graphics.clear();

    const segment = figureOcclusionSegment(this.#position, map.size.width);
    const intersections: Point[] = [];
    for (const { line } of map.occluders) {
      const relation = occlusionSegmentRelation(segment, line);
      if (relation === undefined) continue;
      const color = relation.behind ? 0xff5d73 : 0x4dff88;
      graphics.lineStyle(2, color, 0.9);
      graphics.lineBetween(
        relation.sample.x,
        segment.center.y,
        relation.sample.x,
        relation.sample.y,
      );
      graphics.fillStyle(color, 1);
      graphics.fillCircle(relation.sample.x, relation.sample.y, 3);
      intersections.push(...relation.intersections);
    }

    graphics.lineStyle(2, 0xffff00, 1);
    graphics.lineBetween(segment.start.x, segment.start.y, segment.end.x, segment.end.y);
    graphics.fillStyle(0xffff00, 1);
    graphics.fillCircle(segment.center.x, segment.center.y, 2);
    for (const point of intersections) graphics.fillCircle(point.x, point.y, 3);
  }

  #drawCollisionActor(): void {
    const graphics = this.#collisionActorGraphics;
    const map = this.#map;
    if (graphics === undefined || map === undefined) return;
    const visible = this.#guides.collisions && !this.#artworkOnly && this.#player !== undefined;
    if (!visible) {
      if (graphics.visible) graphics.clear();
      graphics.setVisible(false);
      return;
    }
    graphics.setVisible(true);
    graphics.clear();

    const ellipse = playerCollisionEllipse(this.#position, map.size.width);
    graphics.lineStyle(2, 0xffa500, 1);
    graphics.strokeEllipse(
      ellipse.center.x,
      ellipse.center.y,
      ellipse.radiusX * 2,
      ellipse.radiusY * 2,
    );
    graphics.fillStyle(0xffffff, 1);
    graphics.fillCircle(ellipse.center.x, ellipse.center.y, 2);
  }

  /**
   * Draws a tile as a frame of its image. A frame is a rectangle of the texture (a sheet's cell, or the whole image
   * of a collection tile); frames are Phaser's own, so no crop of the texture is needed.
   */
  #drawTile(draw: TileDraw): Phaser.GameObjects.Image {
    const { image } = draw;
    const { width, height } = image.crop;
    const { texture, frame } = pictureRegion(this, image.key, image.crop);
    const sprite = this.add
      .image(Math.round(draw.x), Math.round(draw.y), texture, frame)
      .setOrigin(0, 0)
      .setDepth(draw.depth);
    sprite.setScale(draw.width / width, draw.height / height);
    return sprite;
  }

  #bindInput(): void {
    const keyboard = this.input.keyboard;
    if (keyboard !== null) {
      // The keys are added without capture: Phaser then leaves the page's own fields and buttons their keys (GAME-09).
      // Only #onKeyDown prevents the browser's default, and only while the game runs.
      const key = (code: number) => keyboard.addKey(code, false);
      this.#arrows = {
        left: key(Phaser.Input.Keyboard.KeyCodes.LEFT),
        right: key(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        up: key(Phaser.Input.Keyboard.KeyCodes.UP),
        down: key(Phaser.Input.Keyboard.KeyCodes.DOWN),
      };
      this.#wasd = {
        W: key(Phaser.Input.Keyboard.KeyCodes.W),
        A: key(Phaser.Input.Keyboard.KeyCodes.A),
        S: key(Phaser.Input.Keyboard.KeyCodes.S),
        D: key(Phaser.Input.Keyboard.KeyCodes.D),
      };
      this.#activateKeys = [
        key(Phaser.Input.Keyboard.KeyCodes.ENTER),
        key(Phaser.Input.Keyboard.KeyCodes.SPACE),
      ];
    }
    // The canvas takes no scroll, selection, callout or menu from a long press (GAME-53).
    const canvas = this.game.canvas;
    for (const element of [canvas, canvas.parentElement]) {
      if (element === null) continue;
      element.style.touchAction = "none";
      element.style.userSelect = "none";
      element.style.setProperty("-webkit-user-select", "none");
      element.style.setProperty("-webkit-touch-callout", "none");
    }
    canvas.addEventListener("contextmenu", this.#onContextMenu);
    canvas.parentElement?.addEventListener("pointerleave", this.#onPointerLeave);
    window.addEventListener("pointerdown", this.#onPointerDown, true);
    window.addEventListener("pointermove", this.#onPointerMove, true);
    window.addEventListener("pointerup", this.#onPointerUp, true);
    window.addEventListener("pointercancel", this.#onPointerCancel, true);
    window.addEventListener("click", this.#onClickCapture, true);
    window.addEventListener("blur", this.#cancelSteering);
    window.addEventListener("keydown", this.#onKeyDown);
    window.addEventListener("keyup", this.#onKeyUp);
  }

  /** The arrow keys, and W A S D, as they are held; none while a field or button of the page has the focus. */
  #keys(): { left: boolean; right: boolean; up: boolean; down: boolean } {
    if (isTypingTarget(document.activeElement)) {
      return { left: false, right: false, up: false, down: false };
    }
    const arrows = this.#arrows;
    const wasd = this.#wasd;
    return {
      left: arrows?.left.isDown === true || wasd?.A.isDown === true,
      right: arrows?.right.isDown === true || wasd?.D.isDown === true,
      up: arrows?.up.isDown === true || wasd?.W.isDown === true,
      down: arrows?.down.isDown === true || wasd?.S.isDown === true,
    };
  }

  /** The glow of a walk and its marker follow the events of the scene (GAME-24, GAME-25). */
  #feedbackEvent(event: FeedbackEvent): void {
    this.#feedback = nextFeedback(this.#feedback, event);
  }

  /** A walk to the end of the new path has started: the marker lies there, and the object or portal `glow` glows. */
  #beginFeedback(glow?: number): void {
    const target = this.#path[this.#path.length - 1];
    if (target === undefined) return;
    this.#glowSince = this.time.now;
    this.#feedbackEvent({ type: "walk", target, ...(glow === undefined ? {} : { glow }) });
  }

  /** Tap-to-move (GAME-10): walks around the blocked shapes to the tapped point, or into a portal. */
  #tapTo(point: Point): void {
    const map = this.#map;
    if (map === undefined || this.#held) return;
    const size = map.size;
    const portal = portalAt(map, point);
    // A tap on a clickable object walks to its approach point, where its action runs (GAME-16).
    // A tile object means its visible picture, not the transparent canvas around it (story 6.2g.1).
    const area =
      portal === undefined
        ? clickableAt(this.#interactiveMap(map), point, (item) => this.#pictureOf(item))
        : undefined;
    this.#pending = undefined;
    this.#feedbackEvent({ type: "tap" });
    if (area !== undefined) {
      this.#walkToObject(map, area);
      return;
    }
    const { grid } = this.#navigationOf(map);
    const start = startCells(map, grid, this.#position);
    if (portal !== undefined) {
      const goal = interiorPoint(portal.polygon);
      const cells = findPath(grid, start, grid.cellAt(goal));
      if (cells === undefined) return;
      const route = walkRoute(map, grid, this.#position, cells, goal);
      if (route !== undefined) {
        this.#path = route;
        this.#beginFeedback(portal.objectId);
      }
      return;
    }
    const goal = grid.cellAt(point);
    const free = walkable(map.obstacles, playerCollisionEllipse(point, size.width));
    // A free point in a cell the avatar fits: the walk of old. The set of reachable cells is worked out only when
    // this fails (a blocked or cut-off tap), not on every tap (story 6.2f.1a).
    const cells = free && grid.walkable(goal) ? findPath(grid, start, goal) : undefined;
    if (cells !== undefined) {
      // The walk ends where the player tapped, not at the centre of that cell.
      this.#path = routeToPoint(map, grid, this.#position, cells, point);
      this.#beginFeedback();
      return;
    }
    // A blocked point, or one that cannot be reached: the nearest reachable point nearby, or nothing (GAME-23). The
    // path leads to the reachable cell the point was found from; the point itself may lie in a cell whose centre is
    // blocked, which no path leads to.
    const target = nearestReachablePoint(map, grid, this.#reachableFrom(map, start), point);
    if (target === undefined) return;
    const toCell = findPath(grid, start, target.cell);
    if (toCell === undefined) return;
    const route = walkRoute(map, grid, this.#position, toCell, target.point);
    if (route !== undefined) {
      this.#path = route;
      this.#beginFeedback();
    }
  }

  /**
   * Works out the navigation of the map while its loading screen is still up (story 6.2f.1a): the steps that a walk
   * checks are cached in the grid, so the first tap does not have to pay for them. The cells reachable from where
   * the avatar stands are the largest part of the work.
   */
  #warmNavigation(map: ParsedMap): void {
    if (this.#artworkOnly) return;
    const { grid } = this.#navigationOf(map);
    const reachable = this.#reachableFrom(map, startCells(map, grid, this.#position));
    // The flood fill checks only the steps it takes, a search needs many more: all are checked here, behind the veil.
    warmSteps(grid, reachable);
  }

  /** The navigation grid of a map, built once while the player taps on it. */
  #navigationOf(map: ParsedMap): MapNavigation {
    if (this.#navigation?.map !== map) {
      this.#navigation = { map, grid: navigationGrid(map), reachable: new Map() };
    }
    return this.#navigation;
  }

  /** The cells that a path leads to from a start cell, worked out once per start cell (GAME-23). */
  #reachableFrom(map: ParsedMap, start: readonly Cell[]): ReadonlySet<string> {
    const navigation = this.#navigationOf(map);
    const key = start.map(cellKey).join(";");
    let reachable = navigation.reachable.get(key);
    if (reachable === undefined) {
      reachable = reachableCells(navigation.grid, start);
      navigation.reachable.set(key, reachable);
    }
    return reachable;
  }

  /**
   * Walks to the approach point of an object (or the nearest point that can be reached); stands already there, the
   * action runs at once. Portals, clickable objects and NPCs alike: the figure walks up to them, however near it
   * stands (story 6.2g.1, GAME-16 changed 2026-12-11).
   */
  #walkToObject(map: ParsedMap, area: ClickableArea): void {
    if (arrivedAt(area, this.#position)) {
      this.#path = [];
      this.#activate(area);
      return;
    }
    const grid = this.#navigationOf(map).grid;
    const start = startCells(map, grid, this.#position);
    const cells = findPath(grid, start, grid.cellAt(area.approach));
    let goal = area.approach;
    let route =
      cells === undefined ? undefined : walkRoute(map, grid, this.#position, cells, area.approach);
    if (route === undefined) {
      // The approach point is blocked or cannot be reached (the default one lies under the object, which may stand
      // against a wall): the nearest point the avatar can reach beside it takes its place (story 6.2c.2, GAME-23).
      const target = nearestReachablePoint(
        map,
        grid,
        this.#reachableFrom(map, start),
        area.approach,
      );
      const toCell = target === undefined ? undefined : findPath(grid, start, target.cell);
      if (target === undefined || toCell === undefined) return;
      goal = target.point;
      route = walkRoute(map, grid, this.#position, toCell, target.point);
    }
    if (route === undefined) return;
    this.#path = route;
    this.#pending = area;
    this.#pendingGoal = goal;
    this.#beginFeedback(area.objectId);
  }

  /**
   * A tile object's picture where it is drawn now, for the tap (story 6.2g.1): undefined for an object without a
   * drawn picture (a rectangle, a polygon, an NPC, or a tile object of a hidden layer) or whose pixels cannot be read.
   */
  #pictureOf(area: ClickableArea): PlacedPicture | undefined {
    const sprite = area.objectId === undefined ? undefined : this.#objectSprites.get(area.objectId);
    const mask = sprite === undefined ? undefined : this.#alphaMaskOf(sprite);
    if (sprite === undefined || mask === undefined) return undefined;
    // Where the picture is drawn: the top left of the sprite, as Phaser places it (a bobbing ring included).
    const topLeft = sprite.getTopLeft();
    return {
      x: topLeft.x,
      y: topLeft.y,
      width: mask.width,
      height: mask.height,
      scaleX: sprite.displayWidth / mask.width,
      scaleY: sprite.displayHeight / mask.height,
      alphaAt: (x, y) => mask.alpha[y * mask.width + x] ?? 0,
    };
  }

  /** The alpha of a picture's current frame, read once per texture frame; undefined when it cannot be read. */
  #alphaMaskOf(sprite: ObjectPicture): AlphaMask | undefined {
    const frame = sprite.frame;
    const key = `${sprite.texture.key}\n${frame.name}`;
    const known = this.#alphaMasks.get(key);
    if (known !== undefined) return known ?? undefined;
    let mask: AlphaMask | null = null;
    try {
      const width = frame.cutWidth;
      const height = frame.cutHeight;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (context !== null && width > 0 && height > 0) {
        const image = sprite.texture.getSourceImage(frame.name) as CanvasImageSource;
        context.drawImage(image, frame.cutX, frame.cutY, width, height, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;
        const alpha = new Uint8ClampedArray(width * height);
        for (let index = 0; index < alpha.length; index++)
          alpha[index] = pixels[index * 4 + 3] ?? 0;
        mask = { width, height, alpha };
      }
    } catch {
      // The pixels cannot be read: the object counts by its rectangle, as before.
      mask = null;
    }
    this.#alphaMasks.set(key, mask);
    return mask ?? undefined;
  }

  /**
   * The point a tap on an object's indicator or bubble taps (GAME-26, story 6.2g.1): a visible pixel of its picture
   * near the middle, else a point inside its shape.
   */
  #tapPointOf(area: ClickableArea): Point {
    const picture = this.#pictureOf(area);
    return (
      (picture === undefined ? undefined : visiblePoint(picture)) ?? interiorPoint(area.polygon)
    );
  }

  /** Ends a walk where it is: its path and the object it was walking to (GAME-10). */
  #stopWalk(): void {
    this.#feedbackEvent({ type: "stopped" });
    this.#path = [];
    this.#pending = undefined;
    this.#walkWatch.reset();
  }

  /** Runs the action of an object through the host (GAME-06); an object without an action does nothing. */
  #activate(area: ClickableArea): void {
    const world = this.#world;
    const map = this.#map;
    if (world === undefined || map === undefined) return;
    // A portal of format version 3 is taken like an action (story 6.2c.2); one without a target does nothing.
    if (area.portal !== undefined) {
      if (area.portal.targetMap !== undefined && !this.#transitioning)
        this.#transition(area.portal.targetMap, area.portal.targetSpawn);
      return;
    }
    // A collectible is picked up; it has no action (decision 5).
    if (area.collectible !== undefined) {
      this.#collect(map, area);
      return;
    }
    const action = actionOf(world.actions, map.id, area);
    if (action.kind === "none") return;
    this.#host?.onActivate?.({
      mapId: map.id,
      object: area.name,
      ...(area.label === undefined ? {} : { label: area.label }),
      action,
    });
  }

  /**
   * The arrow of each portal floats smoothly up and down, again and again, like a boat on waves, above a shadow
   * on the ground that shrinks and fades while the arrow rises (GAME-15).
   */
  #floatPortals(map: ParsedMap): void {
    // The arrow hovers above the ground, so its shadow shows below it, and rises and sinks by the amplitude.
    /** Above the foreground layers (at most about 1,100,000), below the effects of the objects (1,500,000). */
    const PORTAL_ARROW_DEPTH = 1_200_000;
    for (const portal of map.portals) {
      const sprite = this.#objectSprites.get(portal.objectId);
      if (sprite === undefined) continue;
      const bounds = sprite.getBounds();
      const shadow = this.add
        .ellipse(
          bounds.centerX,
          bounds.bottom - bounds.height * 0.15,
          bounds.width * 0.6,
          bounds.height * 0.3,
          0x000000,
          0.3,
        )
        .setDepth(sprite.depth - 0.5);
      // The arrow floats above the world: nothing in it, no prop and no foreground layer, covers it. Its shadow
      // keeps the depth of the ground it lies on, so a figure in front still stands over the shadow.
      sprite.setDepth(PORTAL_ARROW_DEPTH);
      const base = sprite.y - PORTAL_ARROW_HOVER;
      // A warm glow around the arrow's own pixels, which breathes with the float.
      sprite.enableFilters();
      const glow = sprite.filters?.internal.addGlow(PORTAL_GLOW_COLOR, 3, 0, 0.8);
      // Without this, a glow is cut off at the picture's own bounds.
      glow?.setPaddingOverride(null);
      if (glow !== undefined) {
        this.#watchGlow(glow, sprite);
        this.#glows.set(portal.objectId, glow);
        this.#portalGlows.add(portal.objectId);
      }
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 1500,
        ease: "Sine.easeInOut",
        yoyo: true,
        repeat: -1,
        onUpdate: (tween) => {
          const rise = tween.getValue() ?? 0;
          sprite.y = base - PORTAL_ARROW_BOB * rise;
          shadow.setScale(1 - 0.25 * rise);
          shadow.setAlpha(1 - 0.4 * rise);
          // While the avatar walks into this portal, the pulse of the walk sets the glow (GAME-25).
          if (glow && this.#feedback.glow !== portal.objectId) glow.outerStrength = 2 + 3 * rise;
        },
      });
    }
  }

  /**
   * Small sparkles appear at random points along the edges of the clickable objects, a few at a time (GAME-15).
   * Easter eggs do not sparkle (GAME-08).
   */
  #startSparkles(map: ParsedMap): void {
    // Only objects with a picture sparkle, and only on the opaque pixels of that picture: a shape without one has
    // nothing visible to sparkle on.
    for (const area of map.clickables) if (!area.hidden) this.#readEdge(area);
    const visible = map.clickables.filter((area) => this.#edges.has(area.name));
    if (visible.length === 0) return;
    const schedule = (): void => {
      this.#sparkleTimer = this.time.delayedCall(nextSparkleDelay(), () => {
        const area = visible[Math.floor(gameRandom() * visible.length)];
        if (area !== undefined && this.#activeSparkles < MAX_SPARKLES) this.#sparkle(area);
        schedule();
      });
    };
    schedule();
  }

  /**
   * The visible edge of a tile object's picture, read once from its pixels: sparkles must not appear on the
   * transparent pixels of its image, and they sit where the picture is drawn (GAME-15). A picture that cannot be
   * read has no edge, and the object does not sparkle.
   */
  #readEdge(area: ClickableArea): void {
    const source = area.objectId === undefined ? undefined : this.#objectSprites.get(area.objectId);
    const edge = source === undefined ? undefined : this.#edgeOf(source);
    if (edge !== undefined) this.#edges.set(area.name, edge);
  }

  /** The visible edge of a picture in map pixels, where it is drawn now; undefined when it has none or cannot be read. */
  #edgeOf(source: ObjectPicture): Point[] | undefined {
    try {
      const key = source.texture.key;
      const frame = source.frame.name;
      const edge = visibleEdge(
        (x, y) => this.textures.getPixelAlpha(x, y, key, frame),
        source.frame.width,
        source.frame.height,
      );
      // Where the picture is drawn: the top left of the sprite, as Phaser places it (origin, scale and all).
      const topLeft = source.getTopLeft();
      const scaleX = source.displayWidth / source.frame.width;
      const scaleY = source.displayHeight / source.frame.height;
      if (edge.length === 0) return undefined;
      return edge.map((point) => ({
        x: topLeft.x + point.x * scaleX,
        y: topLeft.y + point.y * scaleY,
      }));
    } catch {
      // The pixels cannot be read: the object does not sparkle.
      return undefined;
    }
  }

  #sparkle(area: ClickableArea): void {
    const edge = this.#edges.get(area.name);
    const at = edge?.[Math.floor(gameRandom() * edge.length)];
    if (at === undefined) return;
    this.#sparkles += 1;
    this.#activeSparkles += 1;
    this.#spark(at, 1.5 + gameRandom() * 1.5, () => (this.#activeSparkles -= 1));
  }

  /** One four-pointed star that grows, turns and fades out where it is put (GAME-15, GAME-46). */
  #spark(at: Point, radius: number, done: () => void): void {
    const star = this.add.graphics({ x: at.x, y: at.y }).setDepth(1_500_000);
    star.fillStyle(0xfff3a0, 1);
    star.fillPoints(
      [
        { x: 0, y: -radius },
        { x: radius * 0.25, y: -radius * 0.25 },
        { x: radius, y: 0 },
        { x: radius * 0.25, y: radius * 0.25 },
        { x: 0, y: radius },
        { x: -radius * 0.25, y: radius * 0.25 },
        { x: -radius, y: 0 },
        { x: -radius * 0.25, y: -radius * 0.25 },
      ].map(({ x, y }) => new Phaser.Math.Vector2(x, y)),
      true,
    );
    this.tweens.add({
      targets: star,
      alpha: 0,
      scale: 1.8,
      angle: 45,
      duration: 450 + gameRandom() * 300,
      onComplete: () => {
        star.destroy();
        done();
      },
    });
  }

  /** Now and then a shine sweeps once over one clickable object that has a picture (GAME-15, GAME-08). */
  #startShines(map: ParsedMap): void {
    const visible = map.clickables.filter(
      (area) =>
        !area.hidden && area.objectId !== undefined && this.#objectSprites.has(area.objectId),
    );
    if (visible.length === 0) return;
    const schedule = (): void => {
      this.#shineTimer = this.time.delayedCall(nextShineDelay(), () => {
        const area = visible[Math.floor(gameRandom() * visible.length)];
        if (area !== undefined) this.#shine(area);
        schedule();
      });
    };
    schedule();
  }

  /**
   * A diagonal band of light moves through the object's picture. The light is painted into a canvas of the
   * picture's size with the picture itself as the stencil (`source-in`), so it shows only on the picture's opaque
   * pixels; the canvas is drawn over the object, and nothing else is touched. An object without a picture has
   * no shine: there are no pixels of its own to light.
   */
  #shine(area: ClickableArea): void {
    const source = area.objectId === undefined ? undefined : this.#objectSprites.get(area.objectId);
    if (source !== undefined) this.#shinePicture(source);
  }

  /** The shine over one picture; the light follows the picture, so a bobbing ring keeps its glint (GAME-46). */
  #shinePicture(source: ObjectPicture): void {
    const DURATION = 800;
    const frame = source.frame;
    const image = source.texture.getSourceImage(frame.name) as CanvasImageSource;
    const width = frame.cutWidth;
    const height = frame.cutHeight;
    this.#shines += 1;
    const key = `shine:${String(this.#shines)}`;
    const canvas = this.textures.createCanvas(key, width, height);
    if (canvas === null) return;
    this.#shineKeys.add(key);
    const context = canvas.getContext();
    const copy = this.add
      .sprite(source.x, source.y, key)
      .setOrigin(source.originX, source.originY)
      .setDisplaySize(source.displayWidth, source.displayHeight)
      .setDepth(source.depth + 0.0005)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: DURATION,
      ease: "Sine.easeInOut",
      onUpdate: (tween) => {
        copy.setPosition(source.x, source.y);
        const line = shineGradient(width, height, tween.getValue() ?? 0);
        const gradient = context.createLinearGradient(line.x0, line.y0, line.x1, line.y1);
        gradient.addColorStop(0, "rgba(255,255,255,0)");
        gradient.addColorStop(0.5, "rgba(255,255,255,0.7)");
        gradient.addColorStop(1, "rgba(255,255,255,0)");
        context.clearRect(0, 0, width, height);
        context.globalCompositeOperation = "source-over";
        context.drawImage(image, frame.cutX, frame.cutY, width, height, 0, 0, width, height);
        context.globalCompositeOperation = "source-in";
        context.fillStyle = gradient;
        context.fillRect(0, 0, width, height);
        context.globalCompositeOperation = "source-over";
        canvas.refresh();
      },
      onComplete: () => {
        copy.destroy();
        this.#shineKeys.delete(key);
        this.textures.remove(key);
      },
    });
  }

  /** Removes the shine textures a map change left behind, when the scene shuts down (GAME-15). */
  #removeShines(): void {
    for (const key of this.#shineKeys) {
      if (this.textures.exists(key)) this.textures.remove(key);
    }
    this.#shineKeys.clear();
  }

  /**
   * Holds the player's figure while the host shows something over the running game (ACH-04): it stops where it is,
   * and taps and keys do nothing until it is let go. A key still held then (Enter that closed the card) does not
   * activate an object.
   */
  setHeld(held: boolean): void {
    if (this.#held === held) return;
    this.#held = held;
    if (held) this.#cancelSteering();
    this.#path = [];
    this.#pending = undefined;
    if (!held) this.#activationBlocked = this.#activateKeys.some((key) => key.isDown);
    this.input.keyboard?.resetKeys();
  }

  /** The guest dialogue of this figure is open, or none (story 6.4h): its bubble is gone and the figure keeps standing. */
  setGuestDialogue(id: string | undefined): void {
    this.#board?.setDialogue(id);
  }

  /** Stops the game while a page is open above it, and lets the keys reach the page (GAME-11). */
  setPaused(paused: boolean): void {
    const keyboard = this.input.keyboard;
    if (paused) {
      this.#cancelSteering();
      this.scene.pause();
      this.#indicatorLayer?.setHidden(true);
      this.#labelLayer?.setHidden(true);
      this.#board?.setHidden(true);
      keyboard?.resetKeys();
      return;
    }
    // An activation key still held when the page closes (Enter on its close button) must not open an object again.
    this.#activationBlocked = this.#activateKeys.some((key) => key.isDown);
    this.scene.resume();
    const restart = this.#restartOnResume;
    this.#restartOnResume = undefined;
    restart?.();
    this.#indicatorLayer?.setHidden(false);
    this.#labelLayer?.setHidden(false);
    this.#board?.setHidden(false);
    keyboard?.resetKeys();
  }

  /**
   * The collectibles of the map the player is in (test hook, GAME-47): the point a tap on one means (a visible pixel of
   * its picture near the middle, story 6.2g.1), its approach point and whether it is picked up.
   */
  collectibles(): {
    name: string;
    x: number;
    y: number;
    ax: number;
    ay: number;
    collected: boolean;
    /** Whether a quest hides it from the guest for now (QST-06). */
    hidden: boolean;
  }[] {
    const map = this.#map;
    if (map === undefined) return [];
    return map.collectibles.map((area) => {
      const tap = this.#tapPointOf(area);
      return {
        name: area.name,
        x: tap.x,
        y: tap.y,
        ax: area.approach.x,
        ay: area.approach.y,
        collected: this.#collected.has(this.#collectibleKey(map, area)),
        hidden: this.#world?.hidden.has(this.#collectibleKey(map, area)) === true,
      };
    });
  }

  /**
   * The clickable objects of the map the player is in (test hook): the point a tap on one means (a visible pixel of a
   * tile object's picture near the middle, story 6.2g.1), its approach point, and whether Enter would activate it.
   */
  clickables(): {
    name: string;
    x: number;
    y: number;
    ax: number;
    ay: number;
    hidden: boolean;
    /** Whether Enter would activate this object now: the one the avatar's reach picks (GAME-06). */
    reachable: boolean;
  }[] {
    const map = this.#map;
    const inReach =
      map === undefined
        ? undefined
        : clickableInReach(this.#interactiveMap(map), this.#position)?.name;
    return (map?.clickables ?? []).map((area) => {
      const tap = this.#tapPointOf(area);
      return {
        name: area.name,
        x: tap.x,
        y: tap.y,
        ax: area.approach.x,
        ay: area.approach.y,
        hidden: area.hidden,
        reachable: area.name === inReach,
      };
    });
  }

  #transition(mapId: string, spawn: string | undefined): void {
    this.#transitioning = true;
    // The map's sounds fade out; its music too, unless the next map plays the same (GAME-48).
    gameAudioOf(this.game)?.leave(this.#world?.maps.get(mapId)?.music, WHITEOUT_MS / 1000);
    // The screen fades out to white first (GAME-30); only when it is white is the new map loaded. The restart throws
    // the camera's fade away, so a white layer of the game takes over at that moment, and the loading veil goes up
    // over it; the new scene takes both down when it is ready, and enters with its flash from white.
    const options = this.game.registry.get(ENGINE_CONFIG_REGISTRY_KEY) as GameEngineOptions;
    this.cameras.main.fade(
      WHITEOUT_MS,
      255,
      255,
      255,
      true,
      (_camera: unknown, progress: number) => {
        if (progress < 1) return;
        showWhiteout(this.game);
        // The loading sound plays once as the white screen appears, outside the fade of the map's sounds (GAME-56).
        gameAudioOf(this.game)?.playLoadingSound();
        const pool = options.texts?.mapLoadingSteps ?? [];
        this.#mapLoadingText = pickStepText(pool, this.#mapLoadingText, gameRandom);
        showLoadingOverlay(
          this.game,
          this.#mapLoadingText ?? options.texts?.loading,
          this.#world?.loading,
        );
        // The restart builds the map in one block that keeps the browser from painting, so the veil must be on the
        // screen first (GAME-30); without this, a large map shows nothing but the white.
        afterPaint(() => {
          const restart = () => {
            this.scene.restart({ mapId, spawn: spawn ?? "start" });
          };
          // A page that opened since the fade has paused the scene and put the loop to sleep, which would never run
          // the queued restart: it waits for the resume, or the game would stay on the white screen (story 6.4e).
          if (this.sys.isPaused()) this.#restartOnResume = restart;
          else if (this.sys.isActive()) restart();
        });
      },
    );
  }
}
