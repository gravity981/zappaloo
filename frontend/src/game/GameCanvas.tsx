// Loads the active world and mounts the reusable engine, then destroys it on unmount. This module (and Phaser with
// it) is loaded lazily with the game route. Without an imported world, the guest is told so.
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  applyQuestChanges,
  createGame,
  entryPoint,
  setGameFigure,
  setGamePaused,
  setGamePlayerHeld,
  setGameGuestDialogue,
  setGameSound,
  type GameActivation,
  type GameInstance,
  type GameState,
  type LoadedWorld,
} from "@zappaloo/game-engine";
import {
  avatarResponseSchema,
  collectResponseSchema,
  contentResponseSchema,
  guestFiguresResponseSchema,
  talkResponseSchema,
  guestMetResponseSchema,
} from "@zappaloo/shared";
import type { GuestFigure, MinigamePlayItem, UnlockedAchievement } from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";
import { useSession } from "../app/session.ts";
import AchievementCard from "./AchievementCard.tsx";
import { guestPhotoUrl } from "./guest-photo.ts";
import { AchievementCards } from "./achievement-cards.ts";
import PickupToast from "./PickupToast.tsx";
import { PickupToasts, type PickupToastState } from "./pickup-toast.ts";
import { CollectQueue, guestsKey, talksKey } from "./collect-queue.ts";
import { exposeGame, exposeState, seedRandomForTests } from "./test-hook.ts";
import { rememberedMap, rememberMap } from "./map-preference.ts";
import { clearReturn, readReturn, tabStorage } from "./minigame-return.ts";
import type { ReturnPlace } from "./minigame-return.ts";
import { objectTitle } from "./titles.ts";
import { activeMinigames, hideUnavailableMinigames } from "./minigame-availability.ts";
import { accentColorAt } from "./silhouette-color.ts";
import { loadWorld } from "./world-data.ts";
import GameLoading from "./GameLoading.tsx";
import GameLoadFailed from "./GameLoadFailed.tsx";

/** The figure that applies to the signed-in player; undefined when it cannot be read. */
async function ownFigure(): Promise<string | undefined> {
  const result = await apiRequest("GET", "/api/avatar");
  const parsed = avatarResponseSchema.safeParse(result.body);
  return result.ok && parsed.success ? (parsed.data.persons[0]?.figure ?? undefined) : undefined;
}

/** The figures of the attending guests (PRES-01); none when they cannot be read, so the world still opens. */
async function guestFigures(): Promise<GuestFigure[]> {
  const result = await apiRequest("GET", "/api/world/guests");
  const parsed = guestFiguresResponseSchema.safeParse(result.body);
  return result.ok && parsed.success ? parsed.data.guests : [];
}

/** The titles of the content pages by their slugs, for the labels of the objects (GAME-40); none when unreadable. */
async function pageTitles(): Promise<Map<string, string>> {
  const result = await apiRequest("GET", "/api/content");
  const parsed = contentResponseSchema.safeParse(result.body);
  return result.ok && parsed.success
    ? new Map(parsed.data.pages.map((page) => [page.slug, page.title]))
    : new Map();
}

type Status =
  | { kind: "loading" }
  | { kind: "none" }
  | { kind: "failed" }
  | {
      kind: "ready";
      world: LoadedWorld;
      figure: string | undefined;
      guests: GuestFigure[];
      titles: Map<string, string>;
      minigames: Map<string, MinigamePlayItem>;
    };

function silhouetteOption(element: Element): { silhouetteColor?: number } {
  const silhouetteColor = accentColorAt(element);
  return silhouetteColor === undefined ? {} : { silhouetteColor };
}

/**
 * The game. The page above it (GAME-11) belongs to the parent: `paused` stands the game still while a page is open,
 * and `onActivate` tells the parent what the player used (GAME-06).
 */
export default function GameCanvas({
  paused,
  sound,
  onActivate,
  onEntered,
  onOpenAchievements,
  talkingGuest,
  onGuestTalk,
  holdPlayer: held = false,
  unlockedBefore,
  onProgress,
}: {
  paused: boolean;
  /** The guest's choice of sound and whether a page over the game hushes it (GAME-48). */
  sound: { on: boolean; hushed: boolean };
  /**
   * The player used an object or NPC (GAME-06). For a minigame it also says where the player stands and which game it
   * is: the world keeps running behind the confirmation, and the place is kept only once the guest starts the game.
   */
  onActivate: (
    activation: GameActivation,
    minigame?: { game: MinigamePlayItem; place: ReturnPlace },
  ) => void;
  /** The player's figure waits, as long as a confirmation before a minigame is open (MG-24). */
  holdPlayer?: boolean;
  /** The guest whose dialogue is open, if one is: the figure keeps standing and its speech bubble is gone (PRES-10). */
  talkingGuest?: string | undefined;
  /** A guest's speech bubble was tapped: the page shows the guest dialogue (PRES-10, story 6.4h). */
  onGuestTalk?: (guest: GuestFigure) => void;
  /** The game is entered: the loading screens are gone and the flash has played (GAME-17). */
  onEntered?: () => void;
  /** Opens the profile's section "Erfolge" over the game, from the card of an unlocked achievement (ACH-04). */
  onOpenAchievements?: () => void;
  /** The achievements the minigame before this entry unlocked: their cards show in the world (ACH-07). */
  unlockedBefore?: readonly UnlockedAchievement[];
  /** A find or a talk was answered: the discovery log may have changed (GAME-59). */
  onProgress?: () => void;
}) {
  const { t } = useTranslation();
  const { csrfToken, user } = useSession();
  const parent = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const game = useRef<GameInstance>(null);
  /** Reads where the player stands, for the place a minigame returns to (MG-01). */
  const readState = useRef<(() => GameState) | null>(null);
  /** The cards of unlocked achievements still to show, the first one in view (ACH-04). */
  const [cards, setCards] = useState<UnlockedAchievement[]>([]);
  const [toast, setToast] = useState<PickupToastState | null>(null);
  const pickupToasts = useRef<PickupToasts | null>(null);
  const tapToast = useCallback(() => {
    pickupToasts.current?.tap();
  }, []);
  /** The cards of the minigame before this entry wait until the world is entered, after its flash (ACH-07). */
  const cardsBeforeEntry = useRef<readonly UnlockedAchievement[]>(unlockedBefore ?? []);
  // The engine keeps the first callbacks it gets; these refs let it call the latest ones.
  const activate = useRef(onActivate);
  const entered = useRef(onEntered);
  const guestTalk = useRef(onGuestTalk);
  const progress = useRef(onProgress);
  const translate = useRef(t);
  const csrf = useRef(csrfToken);
  const userId = useRef(user?.id);
  useEffect(() => {
    userId.current = user?.id;
    activate.current = onActivate;
    entered.current = onEntered;
    guestTalk.current = onGuestTalk;
    progress.current = onProgress;
    translate.current = t;
    csrf.current = csrfToken;
  });

  useEffect(() => {
    let active = true;
    // The world, and the figure the player chose in the avatar editor (AVA-04); without one, the world's first.
    Promise.all([loadWorld(), ownFigure(), guestFigures(), pageTitles(), activeMinigames()]).then(
      ([world, figure, guests, titles, minigames]) => {
        if (active) {
          // An object whose game is not active has no action, indicator or label (4.2).
          if (world !== undefined) hideUnavailableMinigames(world, minigames);
          setStatus(
            world === undefined
              ? { kind: "none" }
              : { kind: "ready", world, figure, guests, titles, minigames },
          );
        }
      },
      () => {
        if (active) setStatus({ kind: "failed" });
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (status.kind !== "ready" || !parent.current) return;
    let storage: Storage | undefined;
    try {
      storage = window.localStorage;
    } catch {
      storage = undefined;
    }
    // After a minigame the world is entered where the player stood (MG-01); a map that is gone leaves the spawn point.
    const place = readReturn(tabStorage());
    const returned = place !== undefined && status.world.maps.has(place.mapId) ? place : undefined;
    const selection =
      returned === undefined
        ? entryPoint(status.world, rememberedMap(status.world, storage))
        : {
            mapId: returned.mapId,
            spawn: "start",
            start: { x: returned.x, y: returned.y, direction: returned.direction },
          };
    const figureId = status.figure ?? status.world.figures[0]?.id;
    seedRandomForTests();
    // A find that unlocks an achievement shows its card after the pickup animation and once its toast is closed (ACH-04).
    // The toast of a pickup (GAME-60) shows what the server answers for five seconds and fades out; a tap or a new find
    // closes it earlier.
    const unlocks = new AchievementCards((achievements) => {
      setCards((waiting) => [...waiting, ...achievements]);
    });
    const toasts = new PickupToasts(setToast, (key) => {
      unlocks.toastClosed(key);
    });
    pickupToasts.current = toasts;
    // The finds go to the server in the background and are sent again until it has them (GAME-47). A find the last
    // game of this tab could not send waits in the tab: it is sent now, and its item stays gone meanwhile.
    const tab = tabStorage();
    const finds = new CollectQueue(
      async (find) => {
        const result = await apiRequest(
          "POST",
          `/api/world/collectibles/${encodeURIComponent(find.mapId)}/${encodeURIComponent(find.object)}`,
          { csrfToken: csrf.current },
        );
        const parsed = collectResponseSchema.safeParse(result.body);
        if (result.ok && parsed.success) {
          const key = `${find.mapId}/${find.object}`;
          const toast = toasts.answered(key, parsed.data.set);
          unlocks.answered(key, parsed.data.unlocked, toast);
          // A find can complete a stage: items appear and NPCs say something else without a reload (QST-04, QST-06).
          if (game.current) applyQuestChanges(game.current, parsed.data);
          progress.current?.();
        }
        return result;
      },
      tab === undefined || userId.current === undefined
        ? undefined
        : { storage: tab, userId: userId.current },
    );
    for (const key of finds.waitingKeys) status.world.collected.add(key);
    void finds.flush();
    // The talks to NPCs go the same way: an NPC's dialogue opened (QST-03). A talk is stored again each time, the
    // server keeps the first time and the last. Its answer says what the talk changed: the collectibles a start talk
    // shows and the NPCs whose dialogue is another one now (QST-04, QST-06).
    const talks = new CollectQueue(
      async (talk) => {
        const result = await apiRequest(
          "POST",
          `/api/world/npcs/${encodeURIComponent(talk.mapId)}/${encodeURIComponent(talk.object)}/talk`,
          { csrfToken: csrf.current },
        );
        const parsed = talkResponseSchema.safeParse(result.body);
        if (result.ok && parsed.success) {
          // A talk can complete a quest: the card waits until the dialogue is closed, since the game is paused while
          // it is open and the card shows only over a running game (QST-05, ACH-04).
          if (parsed.data.unlocked.length > 0) {
            setCards((waiting) => [...waiting, ...parsed.data.unlocked]);
          }
          if (game.current) applyQuestChanges(game.current, parsed.data);
          progress.current?.();
        }
        return result;
      },
      tab === undefined || userId.current === undefined
        ? undefined
        : { storage: tab, userId: userId.current, key: talksKey(userId.current) },
    );
    void talks.flush();
    // The guests the player meets go the same way: a guest dialogue opened (ACH-08). The server counts a guest once
    // and refuses one who is no figure for the player (404, not sent again). An achievement it unlocks shows its card
    // once the guest dialogue is closed (ACH-04).
    const meetings = new CollectQueue(
      async (meeting) => {
        const result = await apiRequest(
          "POST",
          `/api/world/guests/${encodeURIComponent(meeting.object)}/meet`,
          { csrfToken: csrf.current },
        );
        const parsed = guestMetResponseSchema.safeParse(result.body);
        if (result.ok && parsed.success && parsed.data.unlocked.length > 0) {
          setCards((waiting) => [...waiting, ...parsed.data.unlocked]);
        }
        return result;
      },
      tab === undefined || userId.current === undefined
        ? undefined
        : { storage: tab, userId: userId.current, key: guestsKey(userId.current) },
    );
    void meetings.flush();
    const instance = createGame({
      parent: parent.current,
      world: status.world,
      guests: status.guests,
      // The game bar floats over the top of the world: indicators, labels and bubbles stay below its pills.
      topInset: () => {
        const element = parent.current;
        const bar = element?.closest(".game-window")?.querySelector(".game-bar > *");
        if (!element || !bar) return 0;
        const pills = [...(bar.parentElement?.children ?? [])];
        const bottom = Math.max(...pills.map((pill) => pill.getBoundingClientRect().bottom));
        return Math.max(0, Math.ceil(bottom - element.getBoundingClientRect().top) + 8);
      },
      host: {
        selection: { ...selection, ...(figureId === undefined ? {} : { figureId }) },
        rememberMap: (mapId) => {
          rememberMap(mapId, storage);
        },
        onStateChange: (reader) => {
          readState.current = reader;
          exposeState(reader);
        },
        onEntered: () => {
          const before = cardsBeforeEntry.current;
          cardsBeforeEntry.current = [];
          if (before.length > 0) setCards((waiting) => [...before, ...waiting]);
          clearReturn(tabStorage());
          entered.current?.();
        },
        onCollect: (collection) => {
          toasts.started(`${collection.mapId}/${collection.object}`);
          finds.add({ mapId: collection.mapId, object: collection.object });
        },
        onCollectEnd: (collection) => {
          toasts.ended(`${collection.mapId}/${collection.object}`);
          unlocks.animationEnded(`${collection.mapId}/${collection.object}`);
        },
        onGuestTalk: (guest) => {
          meetings.add({ mapId: "guests", object: guest.id });
          guestTalk.current?.(guest);
        },
        onActivate: (activation) => {
          // A minigame asks for a confirmation first, over a world that goes on; its figure waits (MG-24). The place
          // is handed on and kept only when the guest starts the game (MG-01).
          const state = readState.current?.();
          const minigame =
            activation.action.kind === "minigame"
              ? status.minigames.get(activation.action.minigameId)
              : undefined;
          if (minigame !== undefined && state !== undefined) {
            activate.current(activation, {
              game: minigame,
              place: { mapId: state.mapId, x: state.x, y: state.y, direction: state.direction },
            });
            return;
          }
          // Every other activation opens a page or a dialogue, over a game that stands still. The game stops now,
          // before React starts on the page, and not in the effect after its first commit: the page then opens
          // without a game drawing behind it (GAME-44).
          if (game.current) setGamePaused(game.current, true);
          // The dialogue of an NPC opens: the guest talks to it (QST-03). A clickable object is no NPC.
          if (
            activation.action.kind === "dialog" &&
            status.world.npcs.has(`${activation.mapId}/${activation.object}`)
          ) {
            talks.add({ mapId: activation.mapId, object: activation.object });
          }
          activate.current(activation);
        },
      },
      // The words the engine shows come from the app, in the guest's language.
      texts: {
        loading: translate.current("game.mapLoading"),
        mapLoadingSteps: translate.current("game.mapLoadingSteps", { returnObjects: true }),
        loadingSteps: translate.current("game.loadingSteps", { returnObjects: true }),
        defaultGreeting: translate.current("game.defaultGreeting"),
      },
      // The name of what an object or NPC shows names its edge indicator and its label (GAME-40): the figure name of a
      // dialogue, the title of a page, the name of a minigame.
      titleOf: (action) =>
        objectTitle(
          action,
          translate.current,
          status.titles,
          status.world.dialogues,
          status.minigames,
        ),
      // The photo of a guest for the speech bubble (PRES-10); the version lets the browser keep it.
      guestPhoto: guestPhotoUrl,
      // The silhouettes of figures behind objects are in the event's accent colour (GAME-42).
      ...silhouetteOption(parent.current),
      transparent: import.meta.env.VITE_TEST_HOOKS === "true",
      preserveDrawingBuffer: import.meta.env.VITE_TEST_HOOKS === "true",
      // The frame diagnostics (GAME-27) exist on the dev server only; a production build drops them.
      diagnostics:
        import.meta.env.DEV &&
        new URLSearchParams(window.location.search).get("debug") === "frames",
    });
    game.current = instance;
    exposeGame(instance);
    return () => {
      finds.stop();
      toasts.stop();
      pickupToasts.current = null;
      talks.stop();
      meetings.stop();
      exposeGame(null);
      game.current = null;
      instance.destroy(true);
    };
  }, [status]);

  // The game's sound follows the speaker button and the page over the game (GAME-48).
  const { on: soundOn, hushed } = sound;
  useEffect(() => {
    if (game.current) setGameSound(game.current, { on: soundOn, hushed });
  }, [soundOn, hushed, status]);

  // The player's figure waits while a card or a guest dialogue is open; the world goes on (ACH-04, PRES-10).
  const cardOpen = cards.length > 0;
  const holdPlayer = cardOpen || talkingGuest !== undefined || held;
  useEffect(() => {
    if (game.current) setGamePlayerHeld(game.current, holdPlayer);
  }, [holdPlayer, status]);
  // The guest dialogue replaces the guest's speech bubble, and the figure keeps standing (PRES-10, story 6.4h).
  useEffect(() => {
    if (game.current) setGameGuestDialogue(game.current, talkingGuest);
  }, [talkingGuest, status]);

  // The game stands still while a page is open, and goes on at the same spot when it is closed.
  useEffect(() => {
    if (!game.current) return undefined;
    setGamePaused(game.current, paused);
    if (paused) return undefined;
    // A page may have changed the avatar (the profile leads to the editor): the player wears the new figure.
    let active = true;
    void ownFigure().then((figure) => {
      if (active && figure !== undefined && game.current) setGameFigure(game.current, figure);
    });
    return () => {
      active = false;
    };
  }, [paused, status]);

  if (status.kind === "loading") return <GameLoading />;
  if (status.kind === "none") return <p>{t("game.noWorld")}</p>;
  if (status.kind === "failed") return <GameLoadFailed />;
  const card = cards[0];
  const closeCard = () => {
    setCards((waiting) => waiting.slice(1));
  };
  return (
    <>
      <div ref={parent} className="game-canvas game-tap-layer" data-testid="game-canvas" />
      {/* The toast is hidden while the game is paused or a guest dialogue is open: a dialogue, the log or a page
          stands in front (GAME-60); its time runs on. */}
      <PickupToast toast={paused || talkingGuest !== undefined ? null : toast} onTap={tapToast} />
      {/* A card waits while a page or a guest dialogue is open (ACH-04, ACH-08). */}
      {card !== undefined && !paused && talkingGuest === undefined && (
        <AchievementCard
          key={card.id}
          achievement={card}
          onClose={closeCard}
          onOpenAchievements={() => {
            closeCard();
            onOpenAchievements?.();
          }}
        />
      )}
    </>
  );
}
