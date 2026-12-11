// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MusicSpec, SoundSpec } from "./sound-mix.ts";

/** A small stand-in for Web Audio: gains jump to their target, sources record what they did. */
class FakeParam {
  value: number;
  constructor(value: number) {
    this.value = value;
  }
  cancelScheduledValues = (): undefined => undefined;
  setValueAtTime(value: number): void {
    this.value = value;
  }
  linearRampToValueAtTime(value: number): void {
    this.value = value;
  }
  setTargetAtTime(value: number): void {
    this.value = value;
  }
}
class FakeGain {
  gain = new FakeParam(1);
  connect = (): undefined => undefined;
  disconnect = (): undefined => undefined;
}
class FakeSource {
  buffer: { file: string } | null = null;
  loop = false;
  onended: (() => void) | null = null;
  started = false;
  stopped = false;
  /** The gain node it plays through. */
  node?: FakeGain;
  connect = (node: FakeGain): undefined => {
    this.node = node;
    return undefined;
  };
  disconnect = (): undefined => undefined;
  start(): void {
    this.started = true;
    sources.push(this);
  }
  stop(): void {
    this.stopped = true;
  }
}
let sources: FakeSource[] = [];
let contexts: FakeContext[] = [];
class FakeContext {
  state: AudioContextState = "suspended";
  currentTime = 0;
  /** The gain nodes made, in order: a game's first is its master. */
  gains: FakeGain[] = [];
  destination = {};
  constructor() {
    contexts.push(this);
  }
  createGain(): FakeGain {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
  createBufferSource(): FakeSource {
    return new FakeSource();
  }
  resume(): Promise<void> {
    this.state = "running";
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.state = "suspended";
    return Promise.resolve();
  }
  decodeAudioData(bytes: ArrayBuffer): Promise<{ file: string }> {
    return Promise.resolve({ file: new TextDecoder().decode(bytes) });
  }
}

const TILE = { width: 64, height: 32 };
const URLS = new Map([
  ["musik.mp3", "/a/musik.mp3"],
  ["anders.mp3", "/a/anders.mp3"],
  ["brunnen.mp3", "/a/brunnen.mp3"],
  ["glocke.mp3", "/a/glocke.mp3"],
]);
const BRUNNEN: SoundSpec = {
  name: "brunnen",
  file: "brunnen.mp3",
  position: { x: 0, y: 0 },
  radius: 2,
  loop: true,
  volume: 0.8,
};
const GLOCKE: SoundSpec = {
  name: "glocke",
  file: "glocke.mp3",
  position: { x: 640, y: 0 },
  radius: 2,
  loop: false,
  volume: 1,
};
const MUSIK: MusicSpec = { file: "musik.mp3", volume: 0.5 };
let fetched: string[] = [];

/** A fresh module per test: the page's context is a module variable. */
async function load() {
  vi.resetModules();
  return import("./game-audio.ts");
}

/** Lets the fetches and decodes finish. */
async function settle(): Promise<void> {
  for (let index = 0; index < 10; index++) await Promise.resolve();
}

beforeEach(() => {
  sources = [];
  contexts = [];
  fetched = [];
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      fetched.push(url);
      const file = url.slice(url.lastIndexOf("/") + 1);
      return Promise.resolve({
        ok: true,
        arrayBuffer: () => Promise.resolve(new TextEncoder().encode(file).buffer),
      });
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the game's sound", () => {
  it("[GAME-48] is off by default: no context and no file is loaded", async () => {
    const { GameAudio } = await load();
    const audio = new GameAudio(URLS);
    audio.enter("garten", [BRUNNEN], MUSIK, TILE);
    audio.update({ x: 0, y: 0 });
    await settle();
    expect(contexts).toHaveLength(0);
    expect(fetched).toEqual([]);
    expect(audio.state).toMatchObject({ on: false, audible: false, music: "musik.mp3" });
    // The gain is worked out all the same, for the test hook.
    expect(audio.state.sounds).toEqual([{ name: "brunnen", gain: 0.8, playing: false }]);
  });

  it("[GAME-48] on: loads the map's files, loops the music and a sound in range at its gain by distance", async () => {
    const { GameAudio, unlockGameSound } = await load();
    const audio = new GameAudio(URLS);
    audio.enter("garten", [BRUNNEN, GLOCKE], MUSIK, TILE);
    unlockGameSound();
    audio.setOn(true);
    await settle();
    expect(fetched.sort()).toEqual(["/a/brunnen.mp3", "/a/glocke.mp3", "/a/musik.mp3"]);
    audio.update({ x: 32, y: 16 }); // one tile of two on the ground: half the volume
    expect(audio.state.audible).toBe(true);
    expect(audio.state.sounds).toEqual([
      { name: "brunnen", gain: 0.4, playing: true },
      { name: "glocke", gain: 0, playing: false },
    ]);
    expect(sources.map((source) => [source.buffer?.file, source.loop])).toEqual([
      ["brunnen.mp3", true],
      ["musik.mp3", true],
    ]);
    // Out of range a looping sound stops.
    audio.update({ x: 320, y: 0 });
    expect(audio.state.sounds[0]).toEqual({ name: "brunnen", gain: 0, playing: false });
  });

  it("[GAME-48] a sound that does not loop plays once per entry into its range", async () => {
    const { GameAudio, unlockGameSound } = await load();
    const audio = new GameAudio(URLS);
    audio.enter("garten", [GLOCKE], undefined, TILE);
    unlockGameSound();
    audio.setOn(true);
    await settle();
    audio.update({ x: 640, y: 0 });
    audio.update({ x: 630, y: 0 });
    expect(sources.filter((source) => source.buffer?.file === "glocke.mp3")).toHaveLength(1);
    // Out and in again while it still plays: no second start.
    audio.update({ x: 0, y: 0 });
    audio.update({ x: 640, y: 0 });
    expect(sources).toHaveLength(1);
    // It ends; the next entry starts it again.
    sources[0]?.onended?.();
    audio.update({ x: 0, y: 0 });
    audio.update({ x: 640, y: 0 });
    expect(sources).toHaveLength(2);
  });

  it("[GAME-48] a sound that does not loop plays when the player already stands in its range as its file arrives or sound is turned on", async () => {
    const { GameAudio, unlockGameSound } = await load();
    const audio = new GameAudio(URLS);
    audio.enter("garten", [GLOCKE], undefined, TILE);
    // In range with sound off: nothing plays, and the entry is not used up.
    audio.update({ x: 640, y: 0 });
    unlockGameSound();
    audio.setOn(true);
    // In range again before the file has arrived.
    audio.update({ x: 640, y: 0 });
    expect(sources).toHaveLength(0);
    await settle();
    audio.update({ x: 640, y: 0 });
    expect(sources.map((source) => source.buffer?.file)).toEqual(["glocke.mp3"]);
  });

  it("[GAME-48] a page over the game hushes it; the app in the background suspends the context (PWA-07)", async () => {
    const { GameAudio, unlockGameSound } = await load();
    const audio = new GameAudio(URLS);
    audio.enter("garten", [BRUNNEN], MUSIK, TILE);
    unlockGameSound();
    audio.setOn(true);
    audio.setHushed(true);
    expect(audio.state.audible).toBe(false);
    audio.setHushed(false);
    expect(audio.state.audible).toBe(true);
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(contexts[0]?.state).toBe("suspended");
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(contexts[0]?.state).toBe("running");
  });

  it("[GAME-48] a first tap or key starts a context that was created outside a gesture", async () => {
    const { GameAudio } = await load();
    const audio = new GameAudio(URLS);
    audio.setOn(true);
    const context = contexts[0];
    if (context === undefined) throw new Error("no context");
    context.state = "suspended";
    document.dispatchEvent(new Event("pointerup"));
    expect(context.state).toBe("running");
  });

  it("[GAME-48] the same music plays on through a change of map; other music and the sounds stop", async () => {
    vi.useFakeTimers();
    const { GameAudio, MAP_FADE_S, unlockGameSound } = await load();
    const audio = new GameAudio(URLS);
    audio.enter("kirche", [BRUNNEN], MUSIK, TILE);
    unlockGameSound();
    audio.setOn(true);
    await settle();
    audio.update({ x: 0, y: 0 });
    const music = sources.find((source) => source.buffer?.file === "musik.mp3");
    const brunnen = sources.find((source) => source.buffer?.file === "brunnen.mp3");
    audio.leave({ file: "musik.mp3", volume: 1 });
    vi.advanceTimersByTime(MAP_FADE_S * 1000);
    audio.enter("garten", [], { file: "musik.mp3", volume: 1 }, TILE);
    audio.update({ x: 0, y: 0 });
    expect(brunnen?.stopped).toBe(true);
    expect(music?.stopped).toBe(false);
    expect(sources.filter((source) => source.buffer?.file === "musik.mp3")).toHaveLength(1);
    // Another map with other music: this music fades out and stops.
    audio.leave({ file: "anders.mp3", volume: 1 });
    vi.advanceTimersByTime(MAP_FADE_S * 1000);
    expect(music?.stopped).toBe(true);
    audio.enter("saal", [], { file: "anders.mp3", volume: 1 }, TILE);
    await settle();
    audio.update({ x: 0, y: 0 });
    expect(audio.state.music).toBe("anders.mp3");
    // The files of the map that was left are let go.
    expect(audio.state.loaded).toEqual(["anders.mp3"]);
  });

  it("[GAME-47][GAME-48] a picked-up item plays its sound once at its volume, only with sound on and its file loaded", async () => {
    const { GameAudio, unlockGameSound } = await load();
    const audio = new GameAudio(new Map([...URLS, ["fund.mp3", "/a/fund.mp3"]]));
    const fund = { file: "fund.mp3", volume: 0.7 };
    audio.enter("garten", [], undefined, TILE, [fund]);
    audio.playPickup(fund);
    expect(audio.state.pickups).toBe(0);
    unlockGameSound();
    audio.setOn(true);
    await settle();
    expect(fetched).toEqual(["/a/fund.mp3"]);
    audio.playPickup(fund);
    expect(audio.state.pickups).toBe(1);
    const source = sources.find((item) => item.buffer?.file === "fund.mp3");
    expect(source?.loop).toBe(false);
  });

  it("[GAME-56] the loading sound plays once per call at the white screen, only with sound on and its file loaded; without one nothing plays", async () => {
    const { GameAudio, unlockGameSound } = await load();
    const urls = new Map([...URLS, ["loading/sound.mp3", "/a/loading/sound.mp3"]]);
    const audio = new GameAudio(urls);
    audio.setLoadingSound("loading/sound.mp3");
    audio.enter("garten", [], undefined, TILE);
    // Sound off: nothing plays and nothing is fetched.
    audio.playLoadingSound();
    expect(audio.state.loadingSounds).toBe(0);
    expect(fetched).toEqual([]);
    unlockGameSound();
    audio.setOn(true);
    // The file is not decoded yet: nothing plays.
    audio.playLoadingSound();
    expect(audio.state.loadingSounds).toBe(0);
    await settle();
    expect(fetched).toEqual(["/a/loading/sound.mp3"]);
    audio.playLoadingSound();
    expect(audio.state.loadingSounds).toBe(1);
    const source = sources.find((item) => item.buffer?.file === "sound.mp3");
    expect(source?.loop).toBe(false);
    // Sound off again: it does not play.
    audio.setOn(false);
    audio.playLoadingSound();
    expect(audio.state.loadingSounds).toBe(1);
    // A world without a loading sound plays nothing.
    const without = new GameAudio(URLS);
    without.setOn(true);
    await settle();
    without.playLoadingSound();
    expect(without.state.loadingSounds).toBe(0);
  });

  it("[GAME-56] the loading sound is no sound of the map: the fade of a change of map does not stop it, and a new map keeps its file", async () => {
    const { GameAudio, MAP_FADE_S, unlockGameSound } = await load();
    vi.useFakeTimers();
    const urls = new Map([...URLS, ["loading/sound.mp3", "/a/loading/sound.mp3"]]);
    const audio = new GameAudio(urls);
    audio.setLoadingSound("loading/sound.mp3");
    audio.enter("garten", [BRUNNEN], undefined, TILE);
    unlockGameSound();
    audio.setOn(true);
    await settle();
    audio.update({ x: 0, y: 0 });
    audio.leave(undefined);
    audio.playLoadingSound();
    const source = sources.find((item) => item.buffer?.file === "sound.mp3");
    expect(source?.started).toBe(true);
    vi.advanceTimersByTime(MAP_FADE_S * 1000);
    // The map's sounds stopped; the loading sound was not cut off.
    expect(sources.find((item) => item.buffer?.file === "brunnen.mp3")?.stopped).toBe(true);
    expect(source?.stopped).toBe(false);
    audio.enter("saal", [], undefined, TILE);
    await settle();
    expect(audio.state.loaded).toContain("loading/sound.mp3");
  });

  it("[GAME-48][GAME-30] the music that plays on dips to a tenth while a portal is taken and comes back at the entry", async () => {
    const { GameAudio, MUSIC_DIP, unlockGameSound } = await load();
    const audio = new GameAudio(URLS);
    audio.enter("kirche", [], MUSIK, TILE);
    unlockGameSound();
    audio.setOn(true);
    await settle();
    audio.update({ x: 0, y: 0 });
    const music = sources.find((source) => source.buffer?.file === "musik.mp3");
    expect(music?.node?.gain.value).toBe(0.5);
    audio.leave(MUSIK, 0.35);
    expect(music?.node?.gain.value).toBeCloseTo(0.5 * MUSIC_DIP);
    expect(music?.stopped).toBe(false);
    audio.enter("garten", [], MUSIK, TILE, [], 0.45);
    audio.update({ x: 0, y: 0 });
    expect(music?.node?.gain.value).toBe(0.5);
    expect(sources.filter((source) => source.buffer?.file === "musik.mp3")).toHaveLength(1);
  });

  it("[GAME-48] only one music track plays on the page: a newer game owns it, the older one plays again only when the newer is gone", async () => {
    vi.useFakeTimers();
    const { GameAudio, LEAVE_FADE_S, unlockGameSound } = await load();
    const older = new GameAudio(URLS);
    older.enter("kirche", [], MUSIK, TILE);
    unlockGameSound();
    older.setOn(true);
    await settle();
    older.update({ x: 0, y: 0 });
    const first = sources.find((source) => source.buffer?.file === "musik.mp3");
    expect(first?.stopped).toBe(false);
    // A second game, as when the first is left behind a page or React mounts the game twice.
    const newer = new GameAudio(URLS);
    expect(first?.stopped).toBe(true);
    newer.enter("kirche", [], MUSIK, TILE);
    newer.setOn(true);
    await settle();
    older.update({ x: 0, y: 0 });
    newer.update({ x: 0, y: 0 });
    const playing = sources.filter(
      (source) => source.buffer?.file === "musik.mp3" && !source.stopped,
    );
    expect(playing).toHaveLength(1);
    // The newer game goes and the older one stays (the preview drops a reload that failed): it plays again.
    newer.destroy();
    vi.advanceTimersByTime(LEAVE_FADE_S * 1000);
    older.update({ x: 0, y: 0 });
    expect(
      sources.filter((source) => source.buffer?.file === "musik.mp3" && !source.stopped),
    ).toHaveLength(1);
  });

  it("[GAME-48][PWA-07] a game that is left fades out over a second, stops then and starts nothing more; the context rests", async () => {
    vi.useFakeTimers();
    const { GameAudio, LEAVE_FADE_S, unlockGameSound } = await load();
    const audio = new GameAudio(URLS);
    audio.enter("garten", [BRUNNEN], MUSIK, TILE);
    unlockGameSound();
    audio.setOn(true);
    await settle();
    audio.update({ x: 0, y: 0 });
    expect(sources.length).toBeGreaterThan(0);
    const master = contexts[0]?.gains[0];
    expect(master?.gain.value).toBe(1);
    audio.destroy();
    // Not cut off while loud (that crackles): the master fades to silence, and the sources play on meanwhile.
    expect(master?.gain.value).toBe(0);
    expect(sources.some((source) => source.stopped)).toBe(false);
    expect(contexts[0]?.state).toBe("running");
    vi.advanceTimersByTime(LEAVE_FADE_S * 1000);
    expect(sources.every((source) => source.stopped)).toBe(true);
    expect(contexts[0]?.state).toBe("suspended");
    const started = sources.length;
    audio.destroy();
    audio.setOn(true);
    audio.update({ x: 0, y: 0 });
    audio.playPickup({ file: "brunnen.mp3", volume: 1 });
    expect(sources).toHaveLength(started);
  });

  it("[GAME-48] off fades out, stops everything and lets the files go", async () => {
    vi.useFakeTimers();
    const { GameAudio, HUSH_FADE_S, unlockGameSound } = await load();
    const audio = new GameAudio(URLS);
    audio.enter("garten", [BRUNNEN], MUSIK, TILE);
    unlockGameSound();
    audio.setOn(true);
    await settle();
    audio.update({ x: 0, y: 0 });
    audio.setOn(false);
    vi.advanceTimersByTime(HUSH_FADE_S * 1000);
    expect(sources.every((source) => source.stopped)).toBe(true);
    expect(audio.state).toMatchObject({ on: false, loaded: [] });
    expect(contexts[0]?.state).toBe("suspended");
  });
});
