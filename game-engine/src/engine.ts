import Phaser from "phaser";
import { ENGINE_CONFIG_REGISTRY_KEY, PIXEL_RATIO_REGISTRY_KEY, WORLD_SCENE_KEY } from "./host.ts";
import { showDiagnostics } from "./diagnostics.ts";
import { PhaseTimes } from "./frame-stats.ts";
import { parseDebugSwitches } from "./debug-switches.ts";
import { canvasBufferSize, canvasPixelRatio, MAX_PIXEL_RATIO } from "./pixel-grid.ts";
import { WorldScene } from "./GameScene.ts";
import { FrameClock } from "./frame-clock.ts";
import { attachGameAudio, GameAudio, gameAudioOf } from "./game-audio.ts";
import { isPlayedByHand } from "./manual-clock.ts";
import { rememberPause, setLoopAsleep, wakeToFinish } from "./pause.ts";
import { gameRandom } from "./random.ts";
import { releaseContext } from "./release-context.ts";
import { hideLoadingOverlay } from "./loading-overlay.ts";
import { showStartScreen } from "./start-screen.ts";
import { hideWhiteout } from "./whiteout.ts";
import type { GameEngineOptions, GameGuides, GameSelection, GameView } from "./host.ts";

export type GameInstance = Phaser.Game;

/**
 * The development switch of the pixel ratio (`&ratio=3`, set only with the diagnostics overlay): the most device pixels
 * per CSS pixel in place of {@link MAX_PIXEL_RATIO}, to compare with the ratio the canvas had before (6.2f.1f).
 */
let debugRatioCap: number | undefined;

/** The canvas's pixel ratio of this device: at most {@link MAX_PIXEL_RATIO}, or the development switch. */
function deviceRatio(): number {
  return canvasPixelRatio(window.devicePixelRatio, debugRatioCap ?? MAX_PIXEL_RATIO);
}

/**
 * Moves the game at each step by the time since its last step (`FrameClock`), in place of the time Phaser hands it:
 * with a frame limit Phaser counts time twice, and without one it smooths it (6.2f.1f). A game a test plays by hand
 * (`advanceGame`) keeps the time the test gives.
 */
function stepByElapsedTime(game: GameInstance): void {
  const clock = new FrameClock();
  const step = game.step.bind(game);
  game.step = (time: number, delta: number): void => {
    step(time, isPlayedByHand(game) ? delta : clock.next(time, delta));
  };
}

export type GameMountOptions = GameEngineOptions & { parent: HTMLElement };

/** Creates the reusable Phaser game with host selection and callbacks. */
export function createGame({ parent, ...options }: GameMountOptions): GameInstance {
  // The canvas buffer has the size of the parent in device pixels (GAME-27). Phaser's RESIZE mode would use CSS pixels
  // and let the browser scale the canvas up, which makes the view step in coarse jumps while the camera follows.
  debugRatioCap =
    options.diagnostics === true ? parseDebugSwitches(window.location.search).ratio : undefined;
  const ratio = deviceRatio();
  const initial = canvasBufferSize(parentSize(parent), ratio);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    pixelArt: true,
    transparent: options.transparent ?? false,
    render: { preserveDrawingBuffer: options.preserveDrawingBuffer ?? false },
    scale: { mode: Phaser.Scale.NONE, width: initial.width, height: initial.height },
    scene: [WorldScene],
    // The game's sound is its own (`game-audio.ts`, GAME-48); Phaser would open a second audio context.
    audio: { noAudio: true },
    // Before the loop starts and binds the step (GAME-10, GAME-51).
    callbacks: { postBoot: stepByElapsedTime },
  });
  game.registry.set(ENGINE_CONFIG_REGISTRY_KEY, options);
  const audio = new GameAudio(options.world.audio);
  attachGameAudio(game, audio);
  // Destroyed, the game is silent at once, and a loop asleep behind a page wakes so that Phaser finishes the teardown
  // in its next frame: otherwise its music played on beside the music of the next game (story 6.2g.2).
  const destroy = game.destroy.bind(game);
  game.destroy = (removeCanvas: boolean, noReturn?: boolean): void => {
    audio.destroy();
    destroy(removeCanvas, noReturn);
    wakeToFinish(game.loop, game.isBooted, isPlayedByHand(game));
  };
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    audio.destroy();
  });
  game.registry.set(PIXEL_RATIO_REGISTRY_KEY, ratio);
  keepCanvasSized(game, parent);
  // Black, with a bar, until the first map is ready (GAME-43).
  showStartScreen(game, parent, options.texts?.loadingSteps ?? [], gameRandom);
  setGameDiagnostics(game, options.diagnostics === true);
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    setGameDiagnostics(game, false);
    // The veil and the white layer of a portal belong to the game: a game destroyed during a map change would leave
    // them over its parent, and the veil's give-up timer running (story 6.4e).
    hideLoadingOverlay(game);
    hideWhiteout(game, 0);
    // Phaser deletes its GL objects after this event but keeps the context: release it once it is done (PWA-07).
    const gl =
      game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer ? game.renderer.gl : null;
    const canvas = game.canvas;
    if (gl)
      setTimeout(() => {
        releaseContext(gl, canvas);
      }, 0);
  });
  return game;
}

const diagnosticsOverlays = new WeakMap<GameInstance, () => void>();

/** Shows or hides the development diagnostics overlay (frame rate, canvas size, camera step; GAME-27). */
export function setGameDiagnostics(game: GameInstance, on: boolean): void {
  const shown = diagnosticsOverlays.get(game);
  if (!on) {
    shown?.();
    diagnosticsOverlays.delete(game);
    return;
  }
  if (shown !== undefined) return;
  const step = new PhaseTimes();
  const render = new PhaseTimes();
  let drawnFrames = 0;
  const listeners: [string, () => void][] = [
    [
      Phaser.Core.Events.PRE_STEP,
      () => {
        step.start(performance.now());
      },
    ],
    [
      Phaser.Core.Events.POST_STEP,
      () => {
        step.stop(performance.now());
      },
    ],
    [
      Phaser.Core.Events.PRE_RENDER,
      () => {
        render.start(performance.now());
      },
    ],
    [
      Phaser.Core.Events.POST_RENDER,
      () => {
        render.stop(performance.now());
        drawnFrames += 1;
      },
    ],
  ];
  for (const [event, listener] of listeners) game.events.on(event, listener);
  const parent = game.canvas.parentElement;
  if (parent === null) {
    for (const [event, listener] of listeners) game.events.off(event, listener);
    return;
  }
  if (getComputedStyle(parent).position === "static") parent.style.position = "relative";
  const hide = showDiagnostics(parent, {
    timing: () => {
      const scene = game.scene.getScene(WORLD_SCENE_KEY);
      const tiles = { drawn: 0, total: 0 };
      const camera = scene.cameras.main.id;
      let drawn = 0;
      for (const child of scene.children.list) {
        // Left out of the main camera by the culling of the pictures (6.2f.1f).
        if ((child.cameraFilter & camera) === 0) drawn += 1;
        if (!(child instanceof Phaser.Tilemaps.TilemapLayer) || !child.visible) continue;
        tiles.drawn += child.tilesDrawn;
        tiles.total += child.tilesTotal;
      }
      return { step, render, objects: scene.children.length, drawn, tiles };
    },
    pixelRatio: () => deviceRatio(),
    frames: () => ({ drawn: drawnFrames, limit: game.loop.fpsLimit }),
    camera: () => {
      const scene = game.scene.getScene(WORLD_SCENE_KEY);
      if (!(scene instanceof WorldScene) || !scene.sys.isActive()) return undefined;
      const camera = scene.cameras.main;
      return {
        x: camera.midPoint.x,
        y: camera.midPoint.y,
        zoom: camera.zoom,
        width: camera.width,
        height: camera.height,
      };
    },
  });
  diagnosticsOverlays.set(game, () => {
    hide();
    for (const [event, listener] of listeners) game.events.off(event, listener);
  });
}

function parentSize(parent: HTMLElement): { width: number; height: number } {
  return { width: parent.clientWidth, height: parent.clientHeight };
}

/** The canvas fills its parent in CSS pixels, and its buffer follows the parent's size in device pixels. */
function keepCanvasSized(game: GameInstance, parent: HTMLElement): void {
  const canvas = game.canvas;
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.display = "block";
  const observer = new ResizeObserver(() => {
    const ratio = deviceRatio();
    const size = canvasBufferSize(parentSize(parent), ratio);
    const ratioChanged = game.registry.get(PIXEL_RATIO_REGISTRY_KEY) !== ratio;
    if (ratioChanged) game.registry.set(PIXEL_RATIO_REGISTRY_KEY, ratio);
    if (ratioChanged || size.width !== game.scale.width || size.height !== game.scale.height) {
      game.scale.resize(size.width, size.height);
    }
  });
  observer.observe(parent);
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    observer.disconnect();
  });
}

export function setGameGuides(game: GameInstance, guides: GameGuides): void {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  if (scene instanceof WorldScene) scene.setGuides(guides);
}

export function setGameSelection(game: GameInstance, selection: GameSelection): void {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  if (scene instanceof WorldScene) scene.setSelection(selection);
}

export function getGameRenderStack(game: GameInstance): { type: string; depth: number }[] {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  if (!(scene instanceof WorldScene)) throw new Error("the game world scene is not running");
  return scene.renderStack();
}

export function getGameTallTiles(game: GameInstance): ReturnType<WorldScene["tallTiles"]> {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  if (!(scene instanceof WorldScene)) throw new Error("the game world scene is not running");
  return scene.tallTiles();
}

export function setGameView(game: GameInstance, view: GameView): void {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  if (scene instanceof WorldScene) scene.setView(view);
}

export { WORLD_SCENE_KEY };

/** Gives the player another figure without restarting the map (AVA-04). */
export function setGameFigure(game: GameInstance, figureId: string): void {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  if (scene instanceof WorldScene) scene.setFigure(figureId);
}

/**
 * Pauses the game while a page is open above it, and resumes it when the page is closed (GAME-11). The state is
 * kept even when the scene does not run yet; the scene applies it when it starts.
 */
export function setGamePaused(game: GameInstance, paused: boolean): void {
  rememberPause(game.registry, paused);
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  if (scene instanceof WorldScene && (scene.sys.isActive() || scene.sys.isPaused())) {
    scene.setPaused(paused);
    setLoopAsleep(game.loop, paused, isPlayedByHand(game));
  }
}

/**
 * Holds the player's figure while the host shows something over the running game, such as the card of an unlocked
 * achievement (ACH-04): it stops, and taps and keys do nothing, while the world, its figures and its sound go on.
 */
export function setGamePlayerHeld(game: GameInstance, held: boolean): void {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  if (scene instanceof WorldScene) scene.setHeld(held);
}

/**
 * Tells the running game that the host shows the guest dialogue of this guest figure, or none (PRES-10, story 6.4h): the
 * figure's speech bubble is gone while it is open, and the figure keeps standing. The host holds the player's figure
 * itself (`setGamePlayerHeld`).
 */
export function setGameGuestDialogue(game: GameInstance, guestId: string | undefined): void {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  if (scene instanceof WorldScene) scene.setGuestDialogue(guestId);
}

/**
 * Tells the running game what a find or a talk changed in the guest's quests (QST-04, QST-06), from the server's answer:
 * collectibles that are shown now appear without an effect, and NPCs show their new dialogue, without a reload.
 */
export function applyQuestChanges(
  game: GameInstance,
  changes: Parameters<WorldScene["applyQuestChanges"]>[0],
): void {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  if (scene instanceof WorldScene) scene.applyQuestChanges(changes);
}

/**
 * The game's sound (GAME-48): `on` is the guest's choice (the speaker button), `hushed` a page open over the game
 * (GAME-11), which fades it out; an NPC dialogue does not hush it. Turning it on inside a click needs
 * `unlockGameSound` in that click as well (iOS).
 */
export function setGameSound(game: GameInstance, sound: { on: boolean; hushed: boolean }): void {
  const audio = gameAudioOf(game);
  audio?.setHushed(sound.hushed);
  audio?.setOn(sound.on);
}

export { unlockGameSound } from "./game-audio.ts";

/** The clickable objects of the current map: names and positions in map pixels (test hook). */
/** The collectibles of the current map: positions in map pixels and whether picked up (test hook, GAME-47). */
export function getGameCollectibles(game: GameInstance): ReturnType<WorldScene["collectibles"]> {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  return scene instanceof WorldScene ? scene.collectibles() : [];
}

export function getGameClickables(game: GameInstance): ReturnType<WorldScene["clickables"]> {
  const scene = game.scene.getScene(WORLD_SCENE_KEY);
  return scene instanceof WorldScene ? scene.clickables() : [];
}
