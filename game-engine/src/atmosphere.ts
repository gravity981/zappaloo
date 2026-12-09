// The atmosphere of a map as the scene draws it (GAME-31, GAME-32, GAME-34, GAME-54): the cloud banks at the ends of
// cliffs, the cloud shadows that drift over the map and the flyers that cross the view. The rules and the movement are
// in cloud-bank.ts, clouds.ts, flyers.ts and atmosphere-plan.ts; this makes the pictures and puts them in place. The
// depth order from below: the ground, the cloud banks, the objects and figures, the cloud shadows over them, the
// flyers above it all. There is no fog since story 6.4q: beyond a map's edge the camera background, the mist
// colour, shows.
import Phaser from "phaser";
import { MIST_COLOUR, type AtmospherePlan } from "./atmosphere-plan.ts";
import { gameAudioOf } from "./game-audio.ts";
import { FlightSchedule, flyerFrame } from "./flyers.ts";
import { bankPuffs, bankSteps, clearDiamond, type TilePicture } from "./cloud-bank.ts";
import { CLOUD_OPACITY, CloudField } from "./clouds.ts";
import { mapBounds, tileToPixel, type Point, type TileSize } from "./geometry.ts";
import type { ParsedMap } from "./map-model.ts";
import { pictureRegion, pictureSprite, showPicture } from "./pictures.ts";
import type { LoadedWorld } from "./world-data.ts";

/** Above the objects, the figures and their name tags, below the editor guides (2 000 000). */
export const CLOUD_DEPTH = 1_700_000;
/**
 * The cloud banks at the ends of cliffs (GAME-54): over the ground layers (below -990 000), under every object, figure
 * and foreground layer (from 0 up), so a tree or a guest in front of a cliff is not covered by its mist (6.4r).
 */
export const BANK_DEPTH = -500_000;
/** The raster of the baked banks, in map pixels per cell: the banks are soft, so a coarse raster is enough. */
export const BANK_CELL = 8;
/**
 * What a cut-out shape is drawn larger on every side, in raster cells: two anti-aliased edges that meet leave a thin
 * line of mist along the seam (white stripes over the cliffs and the ground), so neighbouring shapes overlap (6.4r).
 */
const SEAM = 0.5;
export const FLYER_DEPTH = 1_900_000;

/** The pictures of the shadows: a few, so that the shadows are not all alike. */
const CLOUD_SHAPES = 3;
const CLOUD_TEXTURE = { width: 256, height: 128 } as const;
/** The longest step of one frame, so that a stalled tab does not make the effects jump. */
const MAX_DELTA_MS = 100;

/** What the test hook shows of the atmosphere of the map. */
export interface AtmosphereState {
  /** How many puffs the cloud banks of the map's cliffs have (GAME-54); 0 without a marked layer. */
  banks: number;
  /** How many cloud shadows are over the map, and how many flyers are in the view now. */
  clouds: number;
  flyers: number;
  /** Where the flight in the view is in the world and how it flies, while there is one (test hook, story 6.4o). */
  flight?: { x: number; y: number; path: "level" | "grid" };
}

/** A pseudo-random number from a seed, so that the pictures of the shadows are the same on every device. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

/** One shadow picture: soft dark blobs of a loose 2 : 1 cloud, fading out to nothing at every edge. */
function cloudCanvas(shape: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = CLOUD_TEXTURE.width;
  canvas.height = CLOUD_TEXTURE.height;
  const context = canvas.getContext("2d");
  if (context === null) return canvas;
  const random = seeded(shape * 7919 + 17);
  const blobs = 6 + shape;
  for (let index = 0; index < blobs; index++) {
    // Blobs gather in the middle: a cloud, not a ring.
    const x = CLOUD_TEXTURE.width * (0.26 + 0.48 * random());
    const y = CLOUD_TEXTURE.height * (0.3 + 0.4 * random());
    const radius = CLOUD_TEXTURE.height * (0.28 + 0.2 * random());
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, "rgba(20, 28, 48, 0.85)");
    gradient.addColorStop(0.55, "rgba(20, 28, 48, 0.35)");
    gradient.addColorStop(1, "rgba(20, 28, 48, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, CLOUD_TEXTURE.width, CLOUD_TEXTURE.height);
  }
  return canvas;
}

export class Atmosphere {
  readonly #scene: Phaser.Scene;
  readonly #world: LoadedWorld;
  readonly #banks: Phaser.GameObjects.Image[] = [];
  readonly #bankPuffs: number = 0;
  readonly #field: CloudField | undefined;
  readonly #cloudSprites: Phaser.GameObjects.Image[] = [];
  readonly #schedule: FlightSchedule | undefined;
  readonly #size: TileSize;
  #flyerSprite: Phaser.GameObjects.Sprite | undefined;
  #clock = 0;

  constructor(scene: Phaser.Scene, map: ParsedMap, world: LoadedWorld, plan: AtmospherePlan) {
    this.#scene = scene;
    this.#world = world;
    this.#size = map.size;
    const bounds = mapBounds(map.columns, map.rows, map.size);
    // The banks are part of the cliffs' look: the map switch `clouds` and reduced motion do not apply (GAME-54).
    const puffs = bankPuffs(map.id, map.cloudBanks, map.size);
    if (puffs.length > 0) {
      this.#bankPuffs = puffs.length;
      for (const kind of ["foot", "top"] as const) {
        const ofKind = puffs.filter((puff) => puff.kind === kind);
        if (ofKind.length > 0) this.#banks.push(this.#makeBanks(map, bounds, ofKind, kind));
      }
    }
    if (plan.clouds) {
      this.#field = new CloudField(bounds, CLOUD_SHAPES);
      for (const cloud of this.#field.clouds) this.#cloudSprites.push(this.#makeCloud(cloud.shape));
      this.#placeClouds();
    }
    if (plan.flyers) {
      // Half the sprite and a little more, so that it is wholly outside the view when it comes in and when it is gone.
      const shapes = world.flyers.map((flyer) => ({
        directions: (["east", "west"] as const).filter(
          (direction) => flyer.flying[direction].length > 0,
        ),
        margin: flyer.size.width / 2 + 8,
        marginY: flyer.size.height / 2 + 8,
        path: flyer.path,
        // A flyer with a sound flies in and out of earshot (story 6.5k).
        ...(flyer.sound === undefined ? {} : { soundRadius: flyer.soundRadius }),
      }));
      // A grid flight follows the grid axis of the map: its slope is the tile's height over its width.
      this.#schedule = new FlightSchedule(shapes, undefined, map.size.height / map.size.width);
      // The flyers' sounds load with the map's (story 6.4s).
      gameAudioOf(scene.game)?.setFlyerSounds(
        world.flyers.flatMap((flyer) => (flyer.sound === undefined ? [] : [flyer.sound])),
      );
    }
  }

  /**
   * The cloud banks, baked once: the puffs drawn into one coarse canvas over the map, shown smoothed as one picture
   * (one draw call a frame, nothing to update).
   */
  #makeBanks(
    map: ParsedMap,
    bounds: ReturnType<typeof mapBounds>,
    puffs: ReturnType<typeof bankPuffs>,
    kind: "foot" | "top",
  ): Phaser.GameObjects.Image {
    const columns = Math.ceil(bounds.width / BANK_CELL);
    const rows = Math.ceil(bounds.height / BANK_CELL);
    const key = `atmosphere:banks:${kind}:${this.#world.version}:${map.id}`;
    if (!this.#scene.textures.exists(key)) {
      const canvas = document.createElement("canvas");
      canvas.width = columns;
      canvas.height = rows;
      const context = canvas.getContext("2d");
      if (context !== null) {
        const { r, g, b } = MIST_COLOUR;
        // A picture is shrunk to the raster once (tiles share pictures) and its alpha is raised, so that the half
        // transparent edge pixels of the shrinking cut the mist completely and no thin line of it is left along the
        // seams of neighbouring tiles.
        const shrunk = new Map<string, HTMLCanvasElement | undefined>();
        const shrink = (image: TilePicture): HTMLCanvasElement | undefined => {
          const { texture, frame } = pictureRegion(this.#scene, image.key, image.crop);
          const id = `${texture}|${frame}`;
          if (shrunk.has(id)) return shrunk.get(id);
          const source = this.#scene.textures.getFrame(texture, frame);
          const piece = document.createElement("canvas");
          piece.width = Math.max(1, Math.round(image.width / BANK_CELL));
          piece.height = Math.max(1, Math.round(image.height / BANK_CELL));
          const pieceContext = piece.getContext("2d");
          if (pieceContext === null) {
            shrunk.set(id, undefined);
            return undefined;
          }
          pieceContext.drawImage(
            source.texture.getSourceImage(source.name) as CanvasImageSource,
            source.cutX,
            source.cutY,
            source.cutWidth,
            source.cutHeight,
            0,
            0,
            piece.width,
            piece.height,
          );
          // Adding the picture to itself twice makes the alpha four times as strong (up to opaque).
          pieceContext.globalCompositeOperation = "lighter";
          pieceContext.drawImage(piece, 0, 0);
          pieceContext.drawImage(piece, 0, 0);
          shrunk.set(id, piece);
          return piece;
        };
        context.fillStyle = "#000";
        // Painter's order (MAP-35, story 6.4r): a cut takes away only the puffs drawn before it, the mist of cliffs
        // behind the ground or the cliff it belongs to.
        for (const step of bankSteps(puffs, map.cloudBanks, map.cloudClear)) {
          if (step.kind === "puff") {
            const { puff } = step;
            const x = (puff.x - bounds.x) / BANK_CELL;
            const y = (puff.y - bounds.y) / BANK_CELL;
            const radius = puff.radius / BANK_CELL;
            const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
            // A solid core (the hidden end must not show through), fading to nothing at the rim.
            const colour = (alpha: number): string =>
              `rgba(${String(r)}, ${String(g)}, ${String(b)}, ${String(alpha)})`;
            gradient.addColorStop(0, colour(puff.alpha));
            gradient.addColorStop(0.4, colour(puff.alpha));
            gradient.addColorStop(0.75, colour(puff.alpha * 0.45));
            gradient.addColorStop(1, colour(0));
            context.globalCompositeOperation = "source-over";
            context.fillStyle = gradient;
            context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
            continue;
          }
          const { cell } = step;
          context.globalCompositeOperation = "destination-out";
          context.fillStyle = "#000";
          context.beginPath();
          clearDiamond(cell, map.size, SEAM * BANK_CELL).forEach((corner, index) => {
            const px = (corner.x - bounds.x) / BANK_CELL;
            const py = (corner.y - bounds.y) / BANK_CELL;
            if (index === 0) context.moveTo(px, py);
            else context.lineTo(px, py);
          });
          context.closePath();
          context.fill();
          const piece = cell.image === undefined ? undefined : shrink(cell.image);
          if (cell.image !== undefined && piece !== undefined) {
            const corner = tileToPixel({ x: cell.column, y: cell.row }, map.size);
            context.drawImage(
              piece,
              Math.round((corner.x - bounds.x) / BANK_CELL) - SEAM,
              Math.round((corner.y + map.size.height - cell.image.height - bounds.y) / BANK_CELL) -
                SEAM,
              piece.width + 2 * SEAM,
              piece.height + 2 * SEAM,
            );
          }
        }
        context.globalCompositeOperation = "source-over";
      }
      this.#scene.textures.addCanvas(key, canvas);
      this.#scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    return this.#scene.add
      .image(bounds.x, bounds.y, key)
      .setOrigin(0, 0)
      .setDisplaySize(columns * BANK_CELL, rows * BANK_CELL)
      .setDepth(kind === "top" ? map.topBankDepth : BANK_DEPTH);
  }

  #makeCloud(shape: number): Phaser.GameObjects.Image {
    const key = `atmosphere:cloud:${String(shape)}`;
    if (!this.#scene.textures.exists(key)) {
      this.#scene.textures.addCanvas(key, cloudCanvas(shape));
      this.#scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    return this.#scene.add.image(0, 0, key).setAlpha(CLOUD_OPACITY).setDepth(CLOUD_DEPTH);
  }

  #placeClouds(): void {
    const field = this.#field;
    if (field === undefined) return;
    field.clouds.forEach((cloud, index) => {
      let sprite = this.#cloudSprites[index];
      // A shadow that was replaced may have another picture.
      const key = `atmosphere:cloud:${String(cloud.shape)}`;
      if (sprite !== undefined && sprite.texture.key !== key) {
        sprite.destroy();
        sprite = this.#makeCloud(cloud.shape);
        this.#cloudSprites[index] = sprite;
      }
      sprite?.setPosition(cloud.x, cloud.y).setDisplaySize(cloud.width, cloud.height);
    });
  }

  /** What the test hook shows: how many cloud-bank puffs, how many shadows and how many flyers are there now. */
  get state(): AtmosphereState {
    const sprite = this.#flyerSprite;
    const flight = this.#schedule?.flight;
    return {
      banks: this.#bankPuffs,
      clouds: this.#cloudSprites.length,
      flyers: sprite?.visible === true ? 1 : 0,
      ...(sprite?.visible === true && flight !== undefined
        ? {
            flight: {
              x: flight.x,
              y: flight.y,
              path: flight.slope > 0 ? ("grid" as const) : ("level" as const),
            },
          }
        : {}),
    };
  }

  /** `player` is where the player is, in map pixels: a flyer with a sound comes and goes by its distance (story 6.5k). */
  update(delta: number, player?: Point): void {
    const dt = Math.min(delta, MAX_DELTA_MS);
    this.#clock += dt;
    if (this.#field !== undefined) {
      this.#field.update(dt);
      this.#placeClouds();
    }
    if (this.#schedule !== undefined) this.#fly(dt, player);
  }

  /** The flyers: one sprite of a flight that goes through the world, at its own place in it. */
  #fly(delta: number, player: Point | undefined): void {
    const schedule = this.#schedule;
    if (schedule === undefined) return;
    const view = this.#scene.cameras.main.worldView;
    schedule.update(delta, view, player === undefined ? undefined : { player, size: this.#size });
    const flight = schedule.flight;
    const frames =
      flight === undefined
        ? []
        : (this.#world.flyers[flight.flyer]?.flying[flight.direction] ?? []);
    const first = frames[0];
    const flyer = flight === undefined ? undefined : this.#world.flyers[flight.flyer];
    // The flyer's sound plays while the flight lasts and follows its place in the world (story 6.4s).
    gameAudioOf(this.#scene.game)?.updateFlyer(
      flight === undefined || flyer?.sound === undefined || first === undefined
        ? undefined
        : {
            file: flyer.sound,
            position: { x: flight.x, y: flight.y },
            radius: flyer.soundRadius,
            volume: flyer.soundVolume,
          },
    );
    if (flight === undefined || first === undefined) {
      this.#flyerSprite?.setVisible(false);
      return;
    }
    // A still flyer has one frame; the flight of an animated one is played at a fixed rate.
    this.#flyerSprite ??= pictureSprite(this.#scene, 0, 0, first).setDepth(FLYER_DEPTH);
    const texture = flyerFrame(frames, this.#clock) ?? first;
    showPicture(this.#flyerSprite, texture);
    this.#flyerSprite.setPosition(flight.x, flight.y).setVisible(true);
  }

  destroy(): void {
    if (this.#schedule !== undefined) {
      const audio = gameAudioOf(this.#scene.game);
      audio?.updateFlyer(undefined);
      audio?.setFlyerSounds([]);
    }
    for (const bank of this.#banks) bank.destroy();
    for (const sprite of this.#cloudSprites) sprite.destroy();
    this.#flyerSprite?.destroy();
    this.#flyerSprite = undefined;
    this.#cloudSprites.length = 0;
  }
}
