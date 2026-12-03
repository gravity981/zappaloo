// The atmosphere of a map as the scene draws it (GAME-31 – GAME-34): the fog along the border, the cloud shadows that
// drift over the map and the flyers that cross the view. The rules and the movement are in fog.ts, clouds.ts,
// flyers.ts and atmosphere-plan.ts; this makes the pictures and puts them in place. The depth order from below: the
// ground, the objects and figures, the cloud shadows over them, the fog over everything, the flyers above it all.
import Phaser from "phaser";
import { type AtmospherePlan } from "./atmosphere-plan.ts";
import { FlightSchedule, flyerFrame } from "./flyers.ts";
import { bankPuffs } from "./cloud-bank.ts";
import { CLOUD_OPACITY, CloudField } from "./clouds.ts";
import { FOG_CELL, FOG_COLOUR, fogRaster } from "./fog.ts";
import { mapBounds } from "./geometry.ts";
import type { ParsedMap } from "./map-model.ts";
import { pictureSprite, showPicture } from "./pictures.ts";
import type { LoadedWorld } from "./world-data.ts";

/** Above the objects, the figures and their name tags, below the editor guides (2 000 000). */
export const CLOUD_DEPTH = 1_700_000;
export const FOG_DEPTH = 1_800_000;
/** The cloud banks at the ends of cliffs (GAME-54): over the cloud shadows and the fog, under the flyers. */
export const BANK_DEPTH = 1_850_000;
/** The raster of the baked banks, in map pixels per cell: the banks are soft, so a coarse raster is enough. */
export const BANK_CELL = 8;
export const FLYER_DEPTH = 1_900_000;

/** The pictures of the shadows: a few, so that the shadows are not all alike. */
const CLOUD_SHAPES = 3;
const CLOUD_TEXTURE = { width: 256, height: 128 } as const;
/** The longest step of one frame, so that a stalled tab does not make the effects jump. */
const MAX_DELTA_MS = 100;

/** What the test hook shows of the atmosphere of the map. */
export interface AtmosphereState {
  fog: boolean;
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
  readonly #fog: Phaser.GameObjects.Image | undefined;
  readonly #banks: Phaser.GameObjects.Image | undefined;
  readonly #bankPuffs: number = 0;
  readonly #field: CloudField | undefined;
  readonly #cloudSprites: Phaser.GameObjects.Image[] = [];
  readonly #schedule: FlightSchedule | undefined;
  #flyerSprite: Phaser.GameObjects.Sprite | undefined;
  #clock = 0;

  constructor(scene: Phaser.Scene, map: ParsedMap, world: LoadedWorld, plan: AtmospherePlan) {
    this.#scene = scene;
    this.#world = world;
    const bounds = mapBounds(map.columns, map.rows, map.size);
    if (plan.fog) this.#fog = this.#makeFog(map, bounds);
    // The banks are part of the cliffs' look: the map switch `clouds` and reduced motion do not apply (GAME-54).
    const puffs = bankPuffs(map.id, map.cloudBanks, map.size);
    if (puffs.length > 0) {
      this.#bankPuffs = puffs.length;
      this.#banks = this.#makeBanks(map, bounds, puffs);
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
      }));
      // A grid flight follows the grid axis of the map: its slope is the tile's height over its width.
      this.#schedule = new FlightSchedule(shapes, undefined, map.size.height / map.size.width);
    }
  }

  /** The fog: the raster of the opacity as a smoothed picture over the map and the fade around it. */
  #makeFog(map: ParsedMap, bounds: ReturnType<typeof mapBounds>): Phaser.GameObjects.Image {
    const raster = fogRaster(bounds, map.obstacles.borders, map.size.width);
    const key = `atmosphere:fog:${this.#world.version}:${map.id}`;
    if (!this.#scene.textures.exists(key)) {
      const canvas = document.createElement("canvas");
      canvas.width = raster.columns;
      canvas.height = raster.rows;
      const context = canvas.getContext("2d");
      if (context !== null) {
        const data = context.createImageData(raster.columns, raster.rows);
        for (let index = 0; index < raster.alpha.length; index++) {
          data.data[index * 4] = FOG_COLOUR.r;
          data.data[index * 4 + 1] = FOG_COLOUR.g;
          data.data[index * 4 + 2] = FOG_COLOUR.b;
          data.data[index * 4 + 3] = raster.alpha[index] ?? 0;
        }
        context.putImageData(data, 0, 0);
      }
      this.#scene.textures.addCanvas(key, canvas);
      // The game draws pixel art without smoothing; the fog is a soft picture of a coarse raster.
      this.#scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    return this.#scene.add
      .image(raster.area.x, raster.area.y, key)
      .setOrigin(0, 0)
      .setDisplaySize(raster.columns * FOG_CELL, raster.rows * FOG_CELL)
      .setDepth(FOG_DEPTH);
  }

  /**
   * The cloud banks, baked once: the puffs drawn into one coarse canvas over the map, shown smoothed as one picture
   * (one draw call a frame, nothing to update).
   */
  #makeBanks(
    map: ParsedMap,
    bounds: ReturnType<typeof mapBounds>,
    puffs: ReturnType<typeof bankPuffs>,
  ): Phaser.GameObjects.Image {
    const columns = Math.ceil(bounds.width / BANK_CELL);
    const rows = Math.ceil(bounds.height / BANK_CELL);
    const key = `atmosphere:banks:${this.#world.version}:${map.id}`;
    if (!this.#scene.textures.exists(key)) {
      const canvas = document.createElement("canvas");
      canvas.width = columns;
      canvas.height = rows;
      const context = canvas.getContext("2d");
      if (context !== null) {
        const { r, g, b } = FOG_COLOUR;
        for (const puff of puffs) {
          const x = (puff.x - bounds.x) / BANK_CELL;
          const y = (puff.y - bounds.y) / BANK_CELL;
          const radius = puff.radius / BANK_CELL;
          const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
          gradient.addColorStop(
            0,
            `rgba(${String(r)}, ${String(g)}, ${String(b)}, ${String(puff.alpha)})`,
          );
          gradient.addColorStop(
            0.5,
            `rgba(${String(r)}, ${String(g)}, ${String(b)}, ${String(puff.alpha * 0.7)})`,
          );
          gradient.addColorStop(1, `rgba(${String(r)}, ${String(g)}, ${String(b)}, 0)`);
          context.fillStyle = gradient;
          context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        }
      }
      this.#scene.textures.addCanvas(key, canvas);
      this.#scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    return this.#scene.add
      .image(bounds.x, bounds.y, key)
      .setOrigin(0, 0)
      .setDisplaySize(columns * BANK_CELL, rows * BANK_CELL)
      .setDepth(BANK_DEPTH);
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

  /** What the test hook shows: whether there is fog, how many shadows and how many flyers are there now. */
  get state(): AtmosphereState {
    const sprite = this.#flyerSprite;
    const flight = this.#schedule?.flight;
    return {
      fog: this.#fog !== undefined,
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

  update(delta: number): void {
    const dt = Math.min(delta, MAX_DELTA_MS);
    this.#clock += dt;
    if (this.#field !== undefined) {
      this.#field.update(dt);
      this.#placeClouds();
    }
    if (this.#schedule !== undefined) this.#fly(dt);
  }

  /** The flyers: one sprite of a flight that goes through the world, at its own place in it. */
  #fly(delta: number): void {
    const schedule = this.#schedule;
    if (schedule === undefined) return;
    const view = this.#scene.cameras.main.worldView;
    schedule.update(delta, view);
    const flight = schedule.flight;
    const frames =
      flight === undefined
        ? []
        : (this.#world.flyers[flight.flyer]?.flying[flight.direction] ?? []);
    const first = frames[0];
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
    this.#fog?.destroy();
    this.#banks?.destroy();
    for (const sprite of this.#cloudSprites) sprite.destroy();
    this.#flyerSprite?.destroy();
    this.#flyerSprite = undefined;
    this.#cloudSprites.length = 0;
  }
}
