// "Minispiele" (sw-architecture.md 4.6; MG-09, MG-10, MG-13, WEB-05, GAME-61; UX mock `highscores`): first the entry
// "Erlebniswelt" (the leaderboard of the game world, hidden without quests and sets), then the active
// minigames, each with the leaderboard of the selected variant (the top 10, the guest's own row highlighted and, when
// they are not among them, below a gap), the guest's best, rank and attempts in that variant, and "Jetzt spielen",
// which opens the game full screen without the game world; closing it returns here and reads the rankings again.
// The achievements the game unlocked show their card over the page then (ACH-07, decided 2026-12-11).
// Reached from "Mehr" while the feature "Minispiele" is on and the guest may enter the game world (MAP-19).
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate } from "react-router";
import { minigameRankingsSchema, worldLeaderboardSchema } from "@zappaloo/shared";
import type {
  MinigameBackend,
  MinigameLeaderboard,
  MinigameRankingGame,
  MinigameRankingVariant,
  MinigameRankings,
  UnlockedAchievement,
  WorldLeaderboard,
} from "@zappaloo/shared";
import { apiRequest } from "../app/api.ts";
import { useEvent } from "../app/event.ts";
import { useWorldActive } from "../app/gameEntry.ts";
import { useSession } from "../app/session.ts";
import { SITE_ICON_PATHS } from "../app/siteIconPaths.ts";
import { SiteIcon } from "../app/siteIcons.tsx";
import { useHoldUpdate } from "../app/updateCheck.ts";
import AchievementCard from "../game/AchievementCard.tsx";
import MinigameOverlay from "../game/MinigameOverlay.tsx";
import { minigameApiBase, serverMinigameBackend } from "../game/minigame-backend.ts";
import { ACHIEVEMENTS_SECTION } from "../profile/Achievements.tsx";
import { formatScore, requiredNames } from "./games.ts";

/** The heading of the score's column by the score type; a game of the type `completion` has no leaderboard. */
const COLUMN = {
  points: "games.column.points",
  distance: "games.column.distance",
  time: "games.column.time",
  moves: "games.column.moves",
} as const;

/** The refusals that mean the page is not open to the guest now: back to "Mehr". */
const CLOSED = new Set(["feature_disabled", "world_access_disabled"]);

type Loaded = { kind: "ok"; rankings: MinigameRankings } | { kind: "closed" } | { kind: "failed" };

/** The variant a game shows first: the first unlocked one, else the first. */
function firstVariant(game: MinigameRankingGame): MinigameRankingVariant | undefined {
  return game.variants.find((variant) => variant.unlocked) ?? game.variants[0];
}

export default function GamesPage() {
  const { t } = useTranslation();
  const event = useEvent();
  const open = event?.features.minigames === true;
  const world = useWorldActive(open);
  const { csrfToken } = useSession();
  const [loaded, setLoaded] = useState<Loaded>();
  /** The leaderboard of the game world (GAME-61); undefined while unread or when it could not be read. */
  const [worldBoard, setWorldBoard] = useState<WorldLeaderboard>();
  /** Read again after a game closed. */
  const [reads, setReads] = useState(0);
  const [gameId, setGameId] = useState<string>();
  const [playing, setPlaying] = useState<{ game: MinigameRankingGame; backend: MinigameBackend }>();
  /** The cards of the achievements a game unlocked, shown once it is closed (ACH-07). */
  const [cards, setCards] = useState<UnlockedAchievement[]>([]);
  const navigate = useNavigate();
  // A new release waits while a game runs (PWA-06).
  useHoldUpdate(playing !== undefined);

  useEffect(() => {
    if (!open || world !== true) return undefined;
    let cancelled = false;
    void apiRequest("GET", "/api/minigames/rankings").then((result) => {
      if (cancelled) return;
      const parsed = minigameRankingsSchema.safeParse(result.body);
      if (result.ok && parsed.success) {
        setLoaded({ kind: "ok", rankings: parsed.data });
        // The game shown stays shown when the rankings are read again (after a game closed), also when another
        // game was switched on meanwhile; a game that is gone gives way to the first one.
        const { games } = parsed.data;
        setGameId((shown) => (games.some((entry) => entry.id === shown) ? shown : games[0]?.id));
      } else if (result.errorCode !== undefined && CLOSED.has(result.errorCode)) {
        setLoaded({ kind: "closed" });
      } else setLoaded({ kind: "failed" });
    });
    // The entry "Erlebniswelt" is optional: when it cannot be read the page shows the games without it.
    void apiRequest("GET", "/api/world/leaderboard").then((result) => {
      if (cancelled) return;
      const parsed = worldLeaderboardSchema.safeParse(result.body);
      setWorldBoard(result.ok && parsed.success ? parsed.data : undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [open, world, reads]);

  if (event === undefined || (open && world === undefined)) return null;
  if (!open || world === false || loaded?.kind === "closed") return <Navigate to="/mehr" replace />;

  const games = loaded?.kind === "ok" ? loaded.rankings.games : [];
  const game = games.find((entry) => entry.id === gameId) ?? games[0];
  /** "Jetzt spielen": the game full screen; the achievements it unlocks wait for their cards until it closes (ACH-07). */
  const play = (chosen: MinigameRankingGame) => {
    setPlaying({
      game: chosen,
      backend: serverMinigameBackend({
        base: minigameApiBase(chosen.id, "play"),
        csrfToken,
        onUnlocked: (unlocked) => {
          setCards((waiting) => [...waiting, ...unlocked]);
        },
      }),
    });
  };
  return (
    <section className="games">
      <h1 className="h1">{t("games.title")}</h1>
      {worldBoard?.available === true && <WorldEntry board={worldBoard.leaderboard} />}
      {loaded?.kind === "failed" && (
        <p role="alert" className="error">
          {t("games.failed")}
        </p>
      )}
      {loaded?.kind === "ok" && game === undefined && <p className="hint">{t("games.none")}</p>}
      {games.length > 1 && (
        <div className="chips" role="group" aria-label={t("games.chooseGame")}>
          {games.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="chip"
              aria-pressed={entry.id === game?.id}
              onClick={() => {
                setGameId(entry.id);
              }}
            >
              {entry.name}
            </button>
          ))}
        </div>
      )}
      {game !== undefined && (
        <GameRanking
          // A new game starts at its own first variant.
          key={game.id}
          game={game}
          onPlay={() => {
            play(game);
          }}
        />
      )}
      {playing !== undefined && (
        <MinigameOverlay
          game={playing.game}
          backend={playing.backend}
          onClose={() => {
            setPlaying(undefined);
            setReads((count) => count + 1);
          }}
        />
      )}
      {playing === undefined && cards[0] !== undefined && (
        <AchievementCard
          key={cards[0].id}
          achievement={cards[0]}
          onPage
          onClose={() => {
            setCards((waiting) => waiting.slice(1));
          }}
          onOpenAchievements={() => {
            setCards([]);
            void navigate(`/profile#${ACHIEVEMENTS_SECTION}`);
          }}
        />
      )}
    </section>
  );
}

/**
 * The entry "Erlebniswelt" (GAME-61): the leaderboard of the game world in the look of a game's, the guest's own
 * score and the way into the game. The score only: no total and no quests or sets are named.
 */
function WorldEntry({ board }: { board: MinigameLeaderboard }) {
  const { t } = useTranslation();
  const { displayName } = useSession().user ?? { displayName: "" };
  const below = board.me !== null && !board.entries.some((entry) => entry.me) ? board.me : null;
  return (
    <div className="games-grid" data-testid="games-world">
      <section className="card" aria-labelledby="games-world-title">
        <b className="h2" id="games-world-title">
          {t("games.world.title")}
        </b>
        <span className="hint">{t("games.world.text")}</span>
        {board.entries.length === 0 ? (
          <p className="hint">{t("games.world.empty")}</p>
        ) : (
          <div className="scroll">
            <table className="table" data-testid="games-world-leaderboard">
              <thead>
                <tr>
                  <th>{t("games.rank")}</th>
                  <th>{t("games.name")}</th>
                  <th className="num">{t("games.world.column")}</th>
                </tr>
              </thead>
              <tbody>
                {board.entries.map((entry) => (
                  <tr key={entry.rank} className={entry.me ? "me" : undefined}>
                    <td className="num">{entry.rank}</td>
                    <td>{entry.name}</td>
                    <td className="num">{entry.score}</td>
                  </tr>
                ))}
                {below !== null && (
                  <>
                    <tr aria-hidden="true">
                      <td className="num">…</td>
                      <td />
                      <td />
                    </tr>
                    <tr className="me">
                      <td className="num">{below.rank}</td>
                      <td>{displayName}</td>
                      <td className="num">{below.score}</td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <div className="card flat games-own" data-testid="games-world-own">
        <span className="eyebrow">{t("games.world.own")}</span>
        <b className="h2">{t("games.world.ownScore", { score: board.me?.score ?? 0 })}</b>
        <Link className="btn games-play" to="/game" reloadDocument>
          <SiteIcon path={SITE_ICON_PATHS.play} />
          {t("games.world.enter")}
        </Link>
      </div>
    </div>
  );
}

/** One game: its variants, the leaderboard of the selected one and the guest's own card. */
function GameRanking({ game, onPlay }: { game: MinigameRankingGame; onPlay: () => void }) {
  const { t, i18n } = useTranslation();
  const [variantId, setVariantId] = useState(() => firstVariant(game)?.id);
  const variant = game.variants.find((entry) => entry.id === variantId) ?? firstVariant(game);
  if (variant === undefined) return null;
  const ranked = game.scoring.ranking !== "none";
  const score = (value: number) => formatScore(value, game.scoring, i18n.language);
  return (
    <div className="games-grid">
      <section className="card" aria-labelledby={`games-${game.id}`}>
        <b className="h2" id={`games-${game.id}`}>
          {game.name}
        </b>
        <span className="hint">{game.description}</span>
        {game.variantLabel !== null && ranked && (
          <>
            <span className="eyebrow">{game.variantLabel}</span>
            <div className="chips" role="group" aria-label={game.variantLabel}>
              {game.variants.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={entry.unlocked ? "chip" : "chip locked"}
                  aria-pressed={entry.id === variant.id}
                  aria-label={
                    entry.unlocked ? undefined : t("games.lockedChip", { name: entry.name })
                  }
                  onClick={() => {
                    setVariantId(entry.id);
                  }}
                >
                  {!entry.unlocked && <SiteIcon path={SITE_ICON_PATHS.lock} />}
                  {entry.name}
                </button>
              ))}
            </div>
            {!variant.unlocked && (
              <p className="card flat sm games-locked" data-testid="games-locked">
                <SiteIcon path={SITE_ICON_PATHS.lock} />{" "}
                {t("games.locked", { names: requiredNames(game, variant, i18n.language) })}
              </p>
            )}
          </>
        )}
        {ranked ? (
          <Leaderboard game={game} variant={variant} score={score} />
        ) : (
          <Completions game={game} />
        )}
      </section>
      <div className="card flat games-own" data-testid="games-own">
        <span className="eyebrow">{t("games.best")}</span>
        <OwnResult game={game} variant={variant} score={score} />
        <button type="button" className="btn games-play" onClick={onPlay}>
          <SiteIcon path={SITE_ICON_PATHS.play} />
          {t("games.play")}
        </button>
      </div>
    </div>
  );
}

function Leaderboard({
  game,
  variant,
  score,
}: {
  game: MinigameRankingGame;
  variant: MinigameRankingVariant;
  score: (value: number) => string;
}) {
  const { t } = useTranslation();
  const { displayName } = useSession().user ?? { displayName: "" };
  const board = variant.leaderboard;
  if (board === null || board.entries.length === 0) {
    return <p className="hint">{t("games.empty")}</p>;
  }
  // The guest's own row below the top 10, after a gap, when they are not among them (4.6).
  const below = board.me !== null && !board.entries.some((entry) => entry.me) ? board.me : null;
  return (
    <div className="scroll">
      <table className="table" data-testid="games-leaderboard">
        <thead>
          <tr>
            <th>{t("games.rank")}</th>
            <th>{t("games.name")}</th>
            <th className="num">
              {game.scoring.type === "completion" ? "" : t(COLUMN[game.scoring.type])}
            </th>
          </tr>
        </thead>
        <tbody>
          {board.entries.map((entry) => (
            <tr key={entry.rank} className={entry.me ? "me" : undefined}>
              <td className="num">{entry.rank}</td>
              <td>{entry.name}</td>
              <td className="num">{score(entry.score)}</td>
            </tr>
          ))}
          {below !== null && (
            <>
              <tr aria-hidden="true">
                <td className="num">…</td>
                <td />
                <td />
              </tr>
              <tr className="me">
                <td className="num">{below.rank}</td>
                <td>{displayName}</td>
                <td className="num">{score(below.score)}</td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** A game without a ranking: per variant how many completed it and whether the guest did (4.6). */
function Completions({ game }: { game: MinigameRankingGame }) {
  const { t, i18n } = useTranslation();
  if (game.variantLabel === null) {
    const [only] = game.variants;
    return <p className="hint">{t("games.completions", { count: only?.completions ?? 0 })}</p>;
  }
  return (
    <>
      <span className="eyebrow">{game.variantLabel}</span>
      <ul className="list">
        {game.variants.map((variant) => (
          <li key={variant.id} className="li">
            <div className="grow">
              <b>
                {!variant.unlocked && <SiteIcon path={SITE_ICON_PATHS.lock} />}
                {variant.name}
              </b>
              <span className="hint">{t("games.completions", { count: variant.completions })}</span>
              {!variant.unlocked && (
                <span className="hint" data-testid="games-locked">
                  {t("games.locked", { names: requiredNames(game, variant, i18n.language) })}
                </span>
              )}
            </div>
            <span className={variant.completed ? "tag ok" : "tag line"}>
              {t(variant.completed ? "games.completedTag" : "games.notCompletedTag")}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** "Deine Bestleistung": the best, rank and attempts in the selected variant; a game without ranking: completions. */
function OwnResult({
  game,
  variant,
  score,
}: {
  game: MinigameRankingGame;
  variant: MinigameRankingVariant;
  score: (value: number) => string;
}) {
  const { t } = useTranslation();
  if (game.scoring.ranking === "none") {
    const attempts = game.variants.reduce((sum, entry) => sum + entry.attempts, 0);
    const done = game.variants.filter((entry) => entry.completed).length;
    return (
      <>
        <b className="h2">
          {game.variantLabel === null
            ? t(done > 0 ? "games.completedSingle" : "games.notCompletedSingle")
            : t("games.completedOf", { done, count: game.variants.length })}
        </b>
        <span className="hint">{t("games.attempts", { count: attempts })}</span>
      </>
    );
  }
  const me = variant.leaderboard?.me ?? null;
  const attempts =
    game.variantLabel === null
      ? t("games.attempts", { count: variant.attempts })
      : t("games.attemptsIn", { count: variant.attempts, variant: variant.name });
  return (
    <>
      <b className="h2">
        {me === null
          ? t("games.noResult")
          : t("games.bestRank", { score: score(me.score), rank: me.rank })}
      </b>
      <span className="hint">
        {variant.unlocked ? attempts : t("games.stillLocked", { name: variant.name })}
      </span>
    </>
  );
}
