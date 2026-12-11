// The game's sound (sw-architecture.md 14.4 "Sound", GAME-48, PWA-07) with Web Audio. One `AudioContext` serves the
// page: iOS limits the contexts a page may create, and the game is created anew on every visit. It is created when
// sound is first turned on and runs only after a gesture (the tap on the speaker button, or any tap or key later).
// One `GameAudio` per game outlives the restarts of the scene on a change of map, so music can play on. The files are
// decoded into buffers: Safari's `<audio>` needs byte-range requests, which the world file route does not answer.
import type { Point, TileSize } from "./geometry.ts";
import {
  filesOf,
  flyerSoundGain,
  groundDistance,
  musicPlaysOn,
  soundGain,
  startsOnce,
  type MusicSpec,
  type SoundSpec,
} from "./sound-mix.ts";

/** The fade of a page over the game (decided 2026-12-01). */
export const HUSH_FADE_S = 0.3;
/** The fade of a change of map: out when the portal is taken, in when the veil comes down (decided 2026-12-01). */
export const MAP_FADE_S = 1;
/** The share of its volume the music keeps while a portal is taken, until the flash of the entry (decided 2026-12-01). */
export const MUSIC_DIP = 0.1;
/**
 * The fade when the game is left (decided 2026-12-01, story 6.2g.1): the sound fades out over this time and stops
 * only then, because a source cut off at full volume crackles.
 */
export const LEAVE_FADE_S = 1;
/** The games that are gone but whose sound still fades out: the page's context rests only after them. */
let fadingOut = 0;
/** How long a flyer's sound takes to die away when its flight is over, and how long the source plays on for it (story 6.4s). */
const FLYER_FADE_S = 0.8;
/** How quickly a sound's gain follows the player's steps (a time constant, so steps do not crackle). */
const FOLLOW_S = 0.05;
/** How long a file that failed to load waits before it is fetched again. */
const RETRY_LOAD_S = 5;

/** What the test hook shows of the sound (GAME-48). */
export interface SoundState {
  /** The guest's choice. */
  on: boolean;
  /** Whether sound comes out now: on, no page over the game, the app in front and the context running. */
  audible: boolean;
  /** The music of the map, when it has one. */
  music: string | null;
  /** The sounds of the map: the gain each has at the player's place, and whether it plays. */
  sounds: { name: string; gain: number; playing: boolean }[];
  /** The files that are decoded and ready. */
  loaded: string[];
  /** How many pickup sounds have started in this game (GAME-47). */
  pickups: number;
  /** How many times the loading sound of the world has started in this game (MAP-38, GAME-56). */
  loadingSounds: number;
  /** The sound of the flyer in flight (story 6.4s): its gain at the player's place, and whether it plays. */
  flyer: { gain: number; playing: boolean };
}

let pageContext: AudioContext | undefined;
/** The sound of each game, kept apart from the scene, which restarts on every change of map. */
const ofGame = new WeakMap<object, GameAudio>();

/** The sound of a game (undefined before `attachGameAudio`). */
export function gameAudioOf(game: object): GameAudio | undefined {
  return ofGame.get(game);
}

/** Gives a game its sound. */
export function attachGameAudio(game: object, audio: GameAudio): void {
  ofGame.set(game, audio);
}
const games = new Set<GameAudio>();
/**
 * The games in the order they were made: only one music track plays on the page (decided 2026-12-01, story 6.2g.2),
 * the newest game's (the last). An older game that is still there (its teardown waits for a frame) does not start
 * music while a newer one exists; it gets the music back only when the newer games are gone.
 */
const musicOrder: GameAudio[] = [];
const ownsMusic = (game: GameAudio): boolean => musicOrder.at(-1) === game;

const anyOn = (): boolean => [...games].some((game) => game.on);

function resume(): void {
  if (pageContext === undefined || pageContext.state === "running" || document.hidden) return;
  pageContext.resume().catch(() => {
    // Not in a gesture: the next tap or key tries again.
  });
}

/** The page's context, created on the first call; undefined where the browser has no Web Audio. */
function context(): AudioContext | undefined {
  if (pageContext !== undefined) return pageContext;
  const Context =
    (window.AudioContext as typeof AudioContext | undefined) ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (Context === undefined) return undefined;
  pageContext = new Context();
  // Browsers let a context run only after a gesture: the first tap, click or key with sound on starts it.
  for (const event of ["pointerup", "touchend", "click", "keydown"]) {
    document.addEventListener(
      event,
      () => {
        if (anyOn()) resume();
      },
      { capture: true, passive: true },
    );
  }
  // Nothing plays while the app is in the background (PWA-07).
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void pageContext?.suspend();
    else if (anyOn()) resume();
  });
  return pageContext;
}

/**
 * Starts the page's sound inside a gesture: the host calls it from the click of its speaker button, before the
 * button's state reaches the game, because iOS starts a context only in the handler of the gesture itself.
 */
export function unlockGameSound(): void {
  context();
  resume();
}

/** A sound of the map as it plays: its gain node and the source of the moment. */
interface Voice {
  spec: SoundSpec;
  wasInRange: boolean;
  gain: number;
  /** The gain last given to the node: what we set, not what the browser reads back from an automated parameter. */
  applied?: number;
  node?: GainNode;
  source?: AudioBufferSourceNode;
}

/** The music as it plays. */
interface Music {
  spec: MusicSpec;
  node?: GainNode;
  source?: AudioBufferSourceNode;
}

/** Ramps a gain to a value over a time, from where it is now. */
function rampTo(param: AudioParam, value: number, seconds: number, now: number): void {
  param.cancelScheduledValues(now);
  param.setValueAtTime(param.value, now);
  param.linearRampToValueAtTime(value, now + seconds);
}

function stop(source: AudioBufferSourceNode | undefined): void {
  if (source === undefined) return;
  source.onended = null;
  try {
    source.stop();
  } catch {
    // Never started.
  }
  source.disconnect();
}

/** The sound of one game: the guest's choice, the page over the game, the map's sounds and music. */
export class GameAudio {
  readonly #urls: ReadonlyMap<string, string>;
  #on = false;
  #hushed = false;
  #master?: GainNode;
  /** The map's sounds go through the map's bus, so a change of map fades them together. */
  #bus?: GainNode;
  #size: TileSize = { width: 64, height: 32 };
  #mapId?: string;
  #voices: Voice[] = [];
  #music?: Music;
  /** The sounds of the map's collectibles, played when one is picked up. */
  #pickups: MusicSpec[] = [];
  #pickupsPlayed = 0;
  /** The key of the world's loading sound in the URLs (MAP-38), loaded with the map's files; undefined: the world has none. */
  #loadingFile?: string;
  #loadingSoundsPlayed = 0;
  /** The flyers' sound files (story 6.4s), loaded with the map's, and the sound of the flight that is in the air. */
  #flyerFiles: string[] = [];
  #flyerGain = 0;
  #flyerApplied = 0;
  #flyerFile?: string;
  #flyerNode?: GainNode;
  #flyerSource?: AudioBufferSourceNode;
  #flyerStop?: ReturnType<typeof setTimeout>;
  #player?: Point;
  readonly #buffers = new Map<string, AudioBuffer>();
  readonly #loading = new Set<string>();
  #offTimer?: ReturnType<typeof setTimeout>;
  #destroyed = false;

  constructor(urls: ReadonlyMap<string, string>) {
    this.#urls = urls;
    games.add(this);
    musicOrder.at(-1)?.stopMusicForNewerGame();
    musicOrder.push(this);
  }

  get on(): boolean {
    return this.#on;
  }

  /** The guest's choice (the speaker button): on loads the map's files and plays; off fades out and lets them go. */
  setOn(on: boolean): void {
    if (on === this.#on || this.#destroyed) return;
    this.#on = on;
    if (on) {
      clearTimeout(this.#offTimer);
      const audio = context();
      if (audio === undefined) return;
      resume();
      if (this.#master === undefined) {
        this.#master = audio.createGain();
        this.#master.gain.value = 0;
        this.#master.connect(audio.destination);
      }
      this.#buildMap(audio);
      this.#applyMaster(HUSH_FADE_S);
      this.#loadFiles();
      if (this.#player !== undefined) this.update(this.#player);
      return;
    }
    this.#applyMaster(HUSH_FADE_S);
    this.#offTimer = setTimeout(() => {
      if (this.#on) return;
      this.#tearDown();
      this.#buffers.clear();
      if (!anyOn()) void pageContext?.suspend();
    }, HUSH_FADE_S * 1000);
  }

  /** A page is open over the game (GAME-11): the sound fades out, and back when it closes. */
  setHushed(hushed: boolean): void {
    if (hushed === this.#hushed || this.#destroyed) return;
    this.#hushed = hushed;
    this.#applyMaster(HUSH_FADE_S);
  }

  /**
   * The player has entered a map (the veil came down): its sounds and new music fade in over `fadeIn` seconds (the
   * flash of the entry), and music that played on comes back from its dip to its volume. A restart of the same map
   * (a change of zoom in the preview) changes nothing.
   */
  enter(
    mapId: string,
    sounds: readonly SoundSpec[],
    music: MusicSpec | undefined,
    size: TileSize,
    pickups: readonly MusicSpec[] = [],
    fadeIn = MAP_FADE_S,
  ): void {
    if (mapId === this.#mapId || this.#destroyed) return;
    this.#pickups = [...pickups];
    this.#leaveSounds();
    this.#changeMusic(music, fadeIn);
    this.#mapId = mapId;
    this.#size = size;
    this.#voices = sounds.map((spec) => ({ spec, wasInRange: false, gain: 0 }));
    this.#player = undefined;
    const audio = this.#on ? pageContext : undefined;
    if (audio !== undefined) {
      this.#buildMap(audio, fadeIn);
      this.#release();
      this.#loadFiles();
    }
  }

  /**
   * A portal is taken: the map's sounds fade out, and its music too unless the next map plays the same; that music
   * dips to {@link MUSIC_DIP} of its volume within `dip` seconds (the white-out) until the next map is entered
   * (decided 2026-12-01).
   */
  leave(nextMusic: MusicSpec | undefined, dip = HUSH_FADE_S): void {
    if (this.#destroyed) return;
    this.#leaveSounds();
    const music = this.#music;
    if (music === undefined || !musicPlaysOn(music.spec, nextMusic)) this.#changeMusic(undefined);
    else if (music.node !== undefined && pageContext !== undefined) {
      rampTo(music.node.gain, music.spec.volume * MUSIC_DIP, dip, pageContext.currentTime);
    }
    this.#mapId = undefined;
    this.#voices = [];
  }

  /**
   * A collectible was picked up (GAME-47): its sound plays once at its volume, not by distance (the player is at the
   * item). Without sound, or before its file is there, nothing plays; under a page it is hushed like every sound.
   */
  playPickup(sound: MusicSpec): void {
    const audio = this.#on && !this.#destroyed ? pageContext : undefined;
    const buffer = this.#buffers.get(sound.file);
    if (audio === undefined || this.#master === undefined || buffer === undefined) return;
    const node = audio.createGain();
    node.gain.value = sound.volume;
    node.connect(this.#master);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(node);
    source.onended = () => {
      source.disconnect();
      node.disconnect();
    };
    source.start();
    this.#pickupsPlayed += 1;
  }

  /** The world's loading sound (MAP-38): the key of its file in the URLs; it loads with the map's files and is never let go. */
  setLoadingSound(file: string | undefined): void {
    this.#loadingFile = file;
    if (file !== undefined && this.#on && !this.#destroyed) this.#loadFiles();
  }

  /**
   * The white screen of a portal has appeared (GAME-30, GAME-56): the loading sound plays once at full volume. It goes
   * straight to the master, not through the map's bus, so the fade of the map that was left does not cut it off, and
   * it is not part of any map's sounds. Without sound, or before its file is there, nothing plays; under a page it is
   * hushed like every sound (GAME-48). It is never played on the first entry, which has no portal.
   */
  playLoadingSound(): void {
    const audio = this.#on && !this.#destroyed ? pageContext : undefined;
    const buffer =
      this.#loadingFile === undefined ? undefined : this.#buffers.get(this.#loadingFile);
    if (audio === undefined || this.#master === undefined || buffer === undefined) return;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.onended = () => {
      source.disconnect();
    };
    source.connect(this.#master);
    source.start();
    this.#loadingSoundsPlayed += 1;
  }

  /** The sound files of the world's flyers (story 6.4s): they load like the map's, so a flight has its sound at hand. */
  setFlyerSounds(files: readonly string[]): void {
    this.#flyerFiles = [...files];
    if (this.#on && !this.#destroyed) this.#loadFiles();
  }

  /**
   * The flyer in flight, at `flight.position` in the map's pixel space, or none (story 6.4s): its sound loops while
   * the flight lasts and follows the distance to the player as a `sound` object's does, up to the flyer's `radius` in tiles and at its `volume`; when the flight is over it dies
   * away. Called every frame by the scene.
   */
  updateFlyer(
    flight: { file: string; position: Point; radius: number; volume: number } | undefined,
  ): void {
    if (this.#destroyed) return;
    const audio = this.#on ? pageContext : undefined;
    const buffer = flight === undefined ? undefined : this.#buffers.get(flight.file);
    this.#flyerGain =
      flight === undefined || this.#player === undefined
        ? 0
        : flyerSoundGain(flight.position, this.#player, this.#size, flight.radius, flight.volume);
    if (audio === undefined || this.#master === undefined) return;
    if (flight === undefined || buffer === undefined) {
      this.#endFlyer(audio);
      return;
    }
    if (this.#flyerSource !== undefined && this.#flyerFile !== flight.file) this.#stopFlyer();
    clearTimeout(this.#flyerStop);
    this.#flyerStop = undefined;
    if (this.#flyerNode === undefined) {
      this.#flyerNode = audio.createGain();
      this.#flyerNode.gain.value = 0;
      this.#flyerApplied = 0;
      this.#flyerNode.connect(this.#master);
    }
    if (this.#flyerSource === undefined) {
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(this.#flyerNode);
      source.start();
      this.#flyerSource = source;
      this.#flyerFile = flight.file;
    }
    if (Math.abs(this.#flyerApplied - this.#flyerGain) > 0.001) {
      this.#flyerNode.gain.setTargetAtTime(this.#flyerGain, audio.currentTime, FOLLOW_S);
      this.#flyerApplied = this.#flyerGain;
    }
  }

  /** The flight is over: its sound dies away and stops (once, however often this is called). */
  #endFlyer(audio: AudioContext): void {
    if (this.#flyerSource === undefined || this.#flyerStop !== undefined) return;
    this.#flyerNode?.gain.setTargetAtTime(0, audio.currentTime, FLYER_FADE_S / 4);
    this.#flyerApplied = 0;
    this.#flyerStop = setTimeout(() => {
      this.#flyerStop = undefined;
      this.#stopFlyer();
    }, FLYER_FADE_S * 1000);
  }

  #stopFlyer(): void {
    clearTimeout(this.#flyerStop);
    this.#flyerStop = undefined;
    stop(this.#flyerSource);
    this.#flyerSource = undefined;
    this.#flyerNode?.disconnect();
    this.#flyerNode = undefined;
  }

  /** The player's feet moved: each sound's gain follows the distance; loops start and stop with the range (GAME-48). */
  update(player: Point): void {
    if (this.#destroyed) return;
    this.#player = player;
    const audio = this.#on ? pageContext : undefined;
    for (const voice of this.#voices) {
      const { spec } = voice;
      const distance = groundDistance(spec.position, player, this.#size);
      const inRange = distance < spec.radius;
      voice.gain = soundGain(distance, spec.radius, spec.volume);
      const buffer = this.#buffers.get(spec.file);
      if (audio !== undefined && voice.node !== undefined && buffer !== undefined) {
        if (spec.loop) {
          if (inRange && voice.source === undefined) this.#start(audio, voice, buffer);
          else if (!inRange && voice.source !== undefined) {
            stop(voice.source);
            voice.source = undefined;
          }
        } else if (startsOnce(voice.wasInRange, inRange, voice.source !== undefined)) {
          this.#start(audio, voice, buffer);
        }
        if (voice.applied === undefined || Math.abs(voice.applied - voice.gain) > 0.001) {
          voice.node.gain.setTargetAtTime(voice.gain, audio.currentTime, FOLLOW_S);
          voice.applied = voice.gain;
        }
        // Only while the sound could start: a player who stands in range when its file arrives, or when sound is
        // turned on, has not heard it yet and hears it now (story 6.2n).
        voice.wasInRange = inRange;
      }
    }
    const music = this.#music;
    // A game that owns the music again (the newer game is gone) fades its music in anew.
    if (audio !== undefined && ownsMusic(this) && music !== undefined && music.node === undefined) {
      this.#buildMap(audio, MAP_FADE_S);
    }
    const musicBuffer = music === undefined ? undefined : this.#buffers.get(music.spec.file);
    if (
      audio !== undefined &&
      ownsMusic(this) &&
      music?.node !== undefined &&
      music.source === undefined &&
      musicBuffer !== undefined
    ) {
      music.source = audio.createBufferSource();
      music.source.buffer = musicBuffer;
      music.source.loop = true;
      music.source.connect(music.node);
      music.source.start();
    }
  }

  get state(): SoundState {
    return {
      on: this.#on,
      audible: this.#on && !this.#hushed && !document.hidden && pageContext?.state === "running",
      music: this.#music?.spec.file ?? null,
      sounds: this.#voices.map((voice) => ({
        name: voice.spec.name,
        gain: Math.round(voice.gain * 100) / 100,
        playing: voice.source !== undefined,
      })),
      loaded: [...this.#buffers.keys()].sort(),
      pickups: this.#pickupsPlayed,
      loadingSounds: this.#loadingSoundsPlayed,
      flyer: {
        gain: Math.round(this.#flyerGain * 100) / 100,
        playing: this.#flyerSource !== undefined,
      },
    };
  }

  /**
   * The game is gone: it starts nothing more, its sound fades out over {@link LEAVE_FADE_S} and stops then (at once
   * when nothing is audible), and the page's context rests if no other game plays.
   */
  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    musicOrder.splice(musicOrder.indexOf(this), 1);
    clearTimeout(this.#offTimer);
    this.#buffers.clear();
    games.delete(this);
    const audio = pageContext;
    const master = this.#master;
    this.#master = undefined;
    const finish = (): void => {
      this.#tearDown();
      master?.disconnect();
      if (!anyOn() && fadingOut === 0) void pageContext?.suspend();
    };
    // A source cut off while it is loud crackles: the sound fades out first. Under a page or in the background it is
    // silent already, and it stops at once.
    if (
      audio === undefined ||
      master === undefined ||
      audio.state !== "running" ||
      master.gain.value === 0
    ) {
      finish();
      return;
    }
    rampTo(master.gain, 0, LEAVE_FADE_S, audio.currentTime);
    fadingOut += 1;
    setTimeout(() => {
      fadingOut -= 1;
      finish();
    }, LEAVE_FADE_S * 1000);
  }

  #applyMaster(seconds: number): void {
    const audio = pageContext;
    if (audio === undefined || this.#master === undefined) return;
    rampTo(this.#master.gain, this.#on && !this.#hushed ? 1 : 0, seconds, audio.currentTime);
  }

  #start(audio: AudioContext, voice: Voice, buffer: AudioBuffer): void {
    if (voice.node === undefined) return;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = voice.spec.loop;
    source.connect(voice.node);
    // A sound that does not loop is over at its end; coming into the range again then starts it again.
    source.onended = () => {
      if (voice.source === source) voice.source = undefined;
      source.disconnect();
    };
    // A source that starts is heard at once at the gain of its place, whatever the node was left at.
    voice.node.gain.cancelScheduledValues(audio.currentTime);
    voice.node.gain.value = voice.gain;
    voice.applied = voice.gain;
    source.start();
    voice.source = source;
  }

  /** The nodes of the map's sounds and music; with `fadeIn` seconds the bus and new music rise from silence. */
  #buildMap(audio: AudioContext, fadeIn?: number): void {
    const master = this.#master;
    if (master === undefined) return;
    const now = audio.currentTime;
    if (this.#bus === undefined) {
      this.#bus = audio.createGain();
      this.#bus.connect(master);
      if (fadeIn !== undefined) {
        this.#bus.gain.value = 0;
        rampTo(this.#bus.gain, 1, fadeIn, now);
      }
    }
    for (const voice of this.#voices) {
      if (voice.node !== undefined) continue;
      voice.node = audio.createGain();
      voice.node.gain.value = voice.gain;
      voice.applied = voice.gain;
      voice.node.connect(this.#bus);
    }
    const music = this.#music;
    if (music !== undefined && music.node === undefined) {
      music.node = audio.createGain();
      music.node.connect(master);
      if (fadeIn !== undefined) {
        music.node.gain.value = 0;
        rampTo(music.node.gain, music.spec.volume, fadeIn, now);
      } else music.node.gain.value = music.spec.volume;
    }
  }

  /** The map's sounds fade out within a second and stop. */
  #leaveSounds(): void {
    const bus = this.#bus;
    const voices = this.#voices;
    this.#bus = undefined;
    const audio = pageContext;
    if (bus === undefined || audio === undefined) {
      for (const voice of voices) stop(voice.source);
      return;
    }
    rampTo(bus.gain, 0, MAP_FADE_S, audio.currentTime);
    setTimeout(() => {
      for (const voice of voices) {
        stop(voice.source);
        voice.node?.disconnect();
      }
      bus.disconnect();
    }, MAP_FADE_S * 1000);
  }

  /**
   * The music of the next map: the same file plays on and goes to the new map's volume within `fadeIn` seconds (from
   * its dip, after a portal); another fades out.
   */
  #changeMusic(next: MusicSpec | undefined, fadeIn = MAP_FADE_S): void {
    const current = this.#music;
    const audio = pageContext;
    if (current !== undefined && next !== undefined && musicPlaysOn(current.spec, next)) {
      current.spec = next;
      if (current.node !== undefined && audio !== undefined) {
        rampTo(current.node.gain, next.volume, fadeIn, audio.currentTime);
      }
      return;
    }
    if (current !== undefined) {
      const { node, source } = current;
      if (node !== undefined && audio !== undefined) {
        rampTo(node.gain, 0, MAP_FADE_S, audio.currentTime);
        setTimeout(() => {
          stop(source);
          node.disconnect();
        }, MAP_FADE_S * 1000);
      } else stop(source);
    }
    this.#music = next === undefined ? undefined : { spec: next };
  }

  /** A newer game owns the music: this game's music stops now and starts again only when the newer games are gone. */
  stopMusicForNewerGame(): void {
    if (this.#music === undefined) return;
    stop(this.#music.source);
    this.#music.node?.disconnect();
    this.#music = { spec: this.#music.spec };
  }

  #tearDown(): void {
    this.#stopFlyer();
    for (const voice of this.#voices) {
      stop(voice.source);
      voice.source = undefined;
      voice.node?.disconnect();
      voice.node = undefined;
      // Turned on again, a sound that plays once is heard again by a player who stands in its range.
      voice.wasInRange = false;
    }
    this.#bus?.disconnect();
    this.#bus = undefined;
    if (this.#music !== undefined) {
      stop(this.#music.source);
      this.#music.node?.disconnect();
      this.#music = { spec: this.#music.spec };
    }
  }

  /** The files the map needs now. */
  #needed(): string[] {
    return [
      ...new Set([
        ...filesOf(
          this.#voices.map((voice) => voice.spec),
          this.#music?.spec,
        ),
        ...this.#pickups.map((sound) => sound.file),
        ...this.#flyerFiles,
        ...(this.#loadingFile === undefined ? [] : [this.#loadingFile]),
      ]),
    ];
  }

  /** Lets the decoded files go that the map does not need (the map that was left). */
  #release(): void {
    const needed = new Set(this.#needed());
    for (const file of [...this.#buffers.keys()]) if (!needed.has(file)) this.#buffers.delete(file);
  }

  /** Loads and decodes the map's files; the map does not wait, and a sound starts when its file is there. */
  #loadFiles(): void {
    const audio = pageContext;
    if (audio === undefined) return;
    for (const file of this.#needed()) {
      const url = this.#urls.get(file);
      if (url === undefined || this.#buffers.has(file) || this.#loading.has(file)) continue;
      this.#loading.add(file);
      fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error(`audio ${file}: ${String(response.status)}`);
          return response.arrayBuffer();
        })
        .then((bytes) => audio.decodeAudioData(bytes))
        .then((buffer) => {
          // Kept whenever sound is on: the map may be between `leave` and `enter` just now, and a file dropped here
          // would never load again (`#release` lets go of what the next map does not need).
          if (this.#on && !this.#destroyed) this.#buffers.set(file, buffer);
          if (this.#player !== undefined) this.update(this.#player);
        })
        .catch((error: unknown) => {
          // A file that cannot be loaded stays silent; the game goes on.
          console.warn(error);
          // A hiccup of the network must not silence the sound for good: try again.
          setTimeout(() => {
            if (this.#on && !this.#destroyed) this.#loadFiles();
          }, RETRY_LOAD_S * 1000);
        })
        .finally(() => {
          this.#loading.delete(file);
        });
    }
  }
}
