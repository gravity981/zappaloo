// The game page (GAME-12 – GAME-14, GAME-17; UX mocks `game`, `onboard-avatar`). On the first entry the
// guest first chooses the avatar of everybody who has none (the same editor as in the profile), then says hello
// (a guest only), then plays freely; the RSVP is not part of it (GAME-13). The welcome dialogue the admin picked opens once, when
// those steps are done. In the game: the bar at the top. Pages open as an overlay above the paused game.
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router";
import type {
  GuestFigure,
  MinigameBackend,
  MinigamePlayItem,
  UnlockedAchievement,
} from "@zappaloo/shared";
import AvatarEditor from "../avatar/AvatarEditor.tsx";
import { useFeature } from "../app/event.ts";
import { useSession } from "../app/session.ts";
import { useFirstEntry, useWorldEntry } from "../app/gameEntry.ts";
import ProfileEditor from "../profile/ProfileEditor.tsx";
import { unlockGameSound } from "@zappaloo/game-engine/sound";
import GameBar from "../game/GameBar.tsx";
import { deviceStorage, rememberSound, soundRemembered } from "../game/sound-preference.ts";
import DialogueBox from "../game/DialogueBox.tsx";
import GuestDialogue from "../game/GuestDialogue.tsx";
import DiscoveryLog from "../game/DiscoveryLog.tsx";
import { isNewEntry, useDiscoveries } from "../game/discoveries.ts";
import GameLoading from "../game/GameLoading.tsx";
import GameOverlay from "../game/GameOverlay.tsx";
import MinigameConfirm from "../game/MinigameConfirm.tsx";
import MinigameOverlay from "../game/MinigameOverlay.tsx";
import { rememberReturn, tabStorage } from "../game/minigame-return.ts";
import type { ReturnPlace } from "../game/minigame-return.ts";
import { minigameApiBase, serverMinigameBackend } from "../game/minigame-backend.ts";
import type { Overlay } from "../game/GameOverlay.tsx";
import { ACHIEVEMENTS_SECTION } from "../profile/Achievements.tsx";
import { reminderShown, useRsvpState } from "../rsvp/reminder.ts";
import { useHoldUpdate } from "../app/updateCheck.ts";

const RSVP_PAGE = "rsvp";
/** The profile, which the card of an unlocked achievement opens at its section "Erfolge" (ACH-04). */
const PROFILE_PAGE = "profile";
/** What the card's link opens: the profile as a page over the game. */
const PROFILE_ACTION = { kind: "page", page: PROFILE_PAGE } as const;

/** The colour of the game's frame (`.game-page` in styles.css): the page's own background while the game is open. */
const GAME_BACKGROUND = "#111111";

/**
 * While the game is open, the page behind it is the game's colour. An installed iPhone app keeps the strip above the
 * layout (the status bar's area) outside the game's frame, and there the page's own background shows, which is the
 * website's colour; it is the game's colour here, and so are the browser's bar (`theme-color`) and the overscroll.
 */
function useGameBackground(): void {
  useEffect(() => {
    const root = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = { background: root.style.background, color: meta?.content };
    root.style.background = GAME_BACKGROUND;
    if (meta) meta.content = GAME_BACKGROUND;
    return () => {
      root.style.background = before.background;
      if (meta && before.color !== undefined) meta.content = before.color;
    };
  }, []);
}

// Phaser is only downloaded when the game is opened, so the website stays light.
const GameCanvas = lazy(() => import("../game/GameCanvas.tsx"));

export default function GamePage() {
  const { t } = useTranslation();
  useGameBackground();
  const session = useSession();
  const rsvpEnabled = useFeature("rsvp") && (session.user?.roles.includes("vip") ?? false);
  const worldEntry = useWorldEntry(true);
  const world = worldEntry?.active;
  const [firstEntry, finishEntry] = useFirstEntry();
  const [overlay, setOverlay] = useState<Overlay>();
  /**
   * The discovery log (GAME-59, story 7.3c): its latest answer, for the button and the diamonds (GAME-58). It is read
   * once the game is shown, not during the guided first entry.
   */
  const discoveries = useDiscoveries(world === true && firstEntry === false);
  const [logOpen, setLogOpen] = useState(false);
  /**
   * The time the log was read up to when it was opened: the rows changed after it keep their diamond while it is open.
   * Undefined while it is not known yet (the log was opened before the first answer came): then the answer's time counts.
   */
  const [readBefore, setReadBefore] = useState<{ at: string | null }>();
  /**
   * The minigame that runs over the screen. While it does, the game world does not exist: it is torn down on the
   * start and loaded again on the close (MG-01, sw-architecture.md 4.2).
   */
  /** The confirmation before a minigame starts, while it is open: the game, where the player stands (MG-24). */
  const [confirm, setConfirm] = useState<{ game: MinigamePlayItem; place: ReturnPlace }>();
  const [minigame, setMinigame] = useState<{ game: MinigamePlayItem; backend: MinigameBackend }>();
  /** What the last minigame unlocked: the cards show in the world once it is loaded again (ACH-07). */
  const [minigameUnlocks, setMinigameUnlocks] = useState<UnlockedAchievement[]>([]);
  /** The id of the dialogue an NPC or object shows in the dialogue box (CNT-02), if one is open. */
  const [dialogue, setDialogue] = useState<string>();
  /** The guest whose dialogue is open: a tap on their speech bubble (PRES-10, story 6.4h). The game is not paused. */
  const [guestDialogue, setGuestDialogue] = useState<GuestFigure>();
  /** The welcome dialogue (GAME-17) waits here from the end of the first entry until nothing else is open. */
  const [welcomePending, setWelcomePending] = useState(false);
  /** The game is entered: its loading screens are gone and the flash of the entry has played (GAME-17, GAME-30). */
  const [entered, setEntered] = useState(false);
  // The reminder on the title in the bar (RSVP-27): read again when an overlay closes, so the answer shows at once.
  const rsvpState = useRsvpState(rsvpEnabled, overlay);
  /** The second step of the first entry, "Sag hallo": the profile of a guest (GAME-13, PRES-09). */
  const [hello, setHello] = useState(false);
  const isVip = session.user?.roles.includes("vip") ?? false;
  /** The game's sound (GAME-48): off until the guest turns it on, remembered on the device. */
  const [sound, setSound] = useState(() => soundRemembered(deviceStorage()));
  const toggleSound = () => {
    const on = !sound;
    // iOS starts sound only inside the click itself, not in an effect after it.
    if (on) unlockGameSound();
    rememberSound(on, deviceStorage());
    setSound(on);
  };

  const welcome = worldEntry?.welcomeDialogue ?? null;
  // The welcome opens once, after the guided steps (GAME-13, GAME-17).
  const welcomeOpen =
    welcomePending &&
    entered &&
    firstEntry === false &&
    overlay === undefined &&
    !logOpen &&
    welcome !== null;
  const shownDialogue = dialogue ?? (welcomeOpen ? welcome : undefined);
  /** The welcome itself is on the screen (not an NPC dialogue in front of it). */
  const welcomeShown = welcomeOpen && dialogue === undefined;
  // A new release waits while an overlay, a dialogue or the guided first entry is open (PWA-06).
  useHoldUpdate(
    overlay !== undefined ||
      shownDialogue !== undefined ||
      logOpen ||
      confirm !== undefined ||
      minigame !== undefined ||
      firstEntry !== false,
  );

  const openPage = useCallback((page: string, label: string) => {
    setOverlay({ action: { kind: "page", page }, label });
  }, []);
  const navigate = useNavigate();
  // A page of the overlay that leaves the game (a sign-out ends in the login) closes it and goes there.
  const leaveOverlay = useCallback(
    (path: string) => {
      setOverlay(undefined);
      void navigate(path);
    },
    [navigate],
  );
  /**
   * Opens the discovery log over the paused game, whenever no page, minigame or confirmation is in front; it takes the
   * place of an open NPC or guest dialogue, and of the welcome when that is on the screen. A welcome still waiting (the
   * game is loading) waits on and opens once the log is closed (GAME-17). The bar button (story 7.3d) calls it.
   */
  const openDiscoveries = () => {
    if (overlay !== undefined || minigame !== undefined || confirm !== undefined) return;
    setGuestDialogue(undefined);
    setDialogue(undefined);
    if (welcomeShown) setWelcomePending(false);
    discoveries.refresh();
    setReadBefore(discoveries.log === undefined ? undefined : { at: discoveries.readAt });
    setLogOpen(true);
  };
  /** The log is closed (×, Escape, a tap beside it, or Info in its place): what the guest has seen is read (GAME-58). */
  const closeDiscoveries = () => {
    // Here at once, on the server in the background.
    discoveries.markRead(session.csrfToken);
    setLogOpen(false);
  };
  const closeOverlay = useCallback(() => {
    setOverlay(undefined);
  }, []);
  const closeMinigame = useCallback(() => {
    setMinigame(undefined);
  }, []);
  /** "Spielen": the place is kept for the entry after the game, and the world is torn down by the overlay (MG-01, MG-24). */
  const playMinigame = useCallback(
    (game: MinigamePlayItem, place: ReturnPlace) => {
      rememberReturn(place, tabStorage());
      setConfirm(undefined);
      setMinigameUnlocks([]);
      setMinigame({
        game,
        backend: serverMinigameBackend({
          base: minigameApiBase(game.id, "play"),
          csrfToken: session.csrfToken,
          onUnlocked: (unlocked) => {
            setMinigameUnlocks((before) => [...before, ...unlocked]);
          },
        }),
      });
    },
    [session.csrfToken],
  );

  // Without a world, or with guest access off, a guest has no game: the website is the way (MAP-19).
  if (world === false) return <Navigate to="/" replace />;
  if (world === undefined || firstEntry === undefined)
    return <div className="game-boot" aria-busy="true" data-testid="game-boot" />;
  // The first entry never opens the RSVP by itself (GAME-13, RSVP-27): the title in the bar does, while it is open and unanswered.
  const finishFirstEntry = () => {
    finishEntry();
    setWelcomePending(true);
  };
  if (firstEntry && hello) {
    return (
      <section className="game-first guest avatar-page">
        <h1 className="h1">{t("game.first.hello.title")}</h1>
        <p className="hint">{t("profileCard.text")}</p>
        <ProfileEditor />
        <div className="rsvp-actions">
          <button type="button" className="btn" onClick={finishFirstEntry}>
            {t("game.first.hello.go")}
          </button>
        </div>
      </section>
    );
  }
  if (firstEntry) {
    return (
      <section className="game-first guest avatar-page">
        <h1 className="h1">{t("avatar.title")}</h1>
        <AvatarEditor
          continueLabel={t("game.first.continue")}
          onContinue={() => {
            // A guest says hello next; staff and admins have no profile and go on.
            if (isVip) setHello(true);
            else finishFirstEntry();
          }}
        />
      </section>
    );
  }

  return (
    <div className="game-page">
      <div className="game-window guest">
        <GameBar
          sound={sound}
          onSound={toggleSound}
          // The Info button opens the welcome dialogue again, whenever no page, minigame or confirmation is in front
          // (GAME-57). It takes the place of an open NPC or guest dialogue, which does not come back, and of an open
          // discovery log, which counts as closed (GAME-59).
          {...(welcome === null
            ? {}
            : {
                onInfo: () => {
                  if (overlay !== undefined || minigame !== undefined || confirm !== undefined)
                    return;
                  setGuestDialogue(undefined);
                  if (logOpen) closeDiscoveries();
                  setDialogue(welcome);
                },
              })}
          onDiscoveries={openDiscoveries}
          discoveriesNew={
            !logOpen &&
            (discoveries.log?.entries ?? []).some((entry) => isNewEntry(entry, discoveries.readAt))
          }
          reminder={reminderShown(rsvpState)}
          onReminder={() => {
            openPage(RSVP_PAGE, t("nav.rsvp"));
          }}
        />
        <div className="game-stage">
          {minigame === undefined && (
            <Suspense fallback={<GameLoading />}>
              <GameCanvas
                paused={overlay !== undefined || shownDialogue !== undefined || logOpen}
                onProgress={discoveries.refresh}
                // A page over the game silences it; a dialogue does not (decided 2026-12-01).
                sound={{ on: sound, hushed: overlay !== undefined }}
                onEntered={() => {
                  setEntered(true);
                }}
                // The card of an unlocked achievement leads to the profile's section "Erfolge" (ACH-04).
                onOpenAchievements={() => {
                  setOverlay({
                    action: PROFILE_ACTION,
                    label: t("nav.profile"),
                    section: ACHIEVEMENTS_SECTION,
                  });
                }}
                talkingGuest={guestDialogue?.id}
                onGuestTalk={setGuestDialogue}
                holdPlayer={confirm !== undefined}
                unlockedBefore={minigameUnlocks}
                onActivate={(activation, minigameStart) => {
                  // A minigame asks first (MG-24); a tap while the box is open does nothing.
                  if (minigameStart !== undefined) {
                    if (confirm === undefined) setConfirm(minigameStart);
                    return;
                  }
                  // A dialogue is not a page: its box stands over the game, which waits (CNT-02).
                  if (activation.action.kind === "dialog") {
                    setDialogue(activation.action.dialogId);
                    return;
                  }
                  setOverlay({
                    action: activation.action,
                    ...(activation.label === undefined ? {} : { label: activation.label }),
                  });
                }}
              />
            </Suspense>
          )}
          {confirm !== undefined && (
            <MinigameConfirm
              game={confirm.game}
              onPlay={(game) => {
                playMinigame(game, confirm.place);
              }}
              onCancel={() => {
                setConfirm(undefined);
              }}
            />
          )}
          {guestDialogue !== undefined && shownDialogue === undefined && (
            <GuestDialogue
              guest={guestDialogue}
              onClose={() => {
                setGuestDialogue(undefined);
              }}
            />
          )}
          {logOpen && overlay === undefined && (
            <DiscoveryLog
              discoveries={discoveries.log}
              failed={discoveries.failed}
              readAt={readBefore === undefined ? discoveries.readAt : readBefore.at}
              onClose={closeDiscoveries}
            />
          )}
          {shownDialogue !== undefined && (
            <DialogueBox
              id={shownDialogue}
              onClose={() => {
                setDialogue(undefined);
                setWelcomePending(false);
              }}
            />
          )}
        </div>
      </div>
      {minigame !== undefined && (
        <MinigameOverlay game={minigame.game} backend={minigame.backend} onClose={closeMinigame} />
      )}
      {overlay && <GameOverlay overlay={overlay} onClose={closeOverlay} onLeave={leaveOverlay} />}
    </div>
  );
}
