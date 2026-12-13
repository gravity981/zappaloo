// The outlines of the website frame's icons (UX mock `site`), on a 24-point grid.
export const SITE_ICON_PATHS = {
  home: "M3 11 12 4l9 7v9h-6v-6H9v6H3z",
  /** The speaker of the game bar (GAME-48): with waves while the sound is on, crossed out while it is off. */
  soundOn: "M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11",
  soundOff: "M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5",
  /** The Lucide icon `info` of the game bar's Info button (GAME-57). */
  info: "M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20 M12 16v-4 M12 8h.01",
  /** The Lucide icon `scroll-text` of the game bar's button "Entdeckungen" (GAME-58). */
  scrollText:
    "M15 12h-5 M15 8h-5 M19 17V5a2 2 0 0 0-2-2H4 M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3",
  calendar: "M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4",
  menu: "M4 7h16M4 12h16M4 17h16",
  play: "M7 4l13 8-13 8z",
  /** A variant the guest has not unlocked yet ("Minispiele", story 7.1b). */
  lock: "M5 11h14v10H5z M8 11V8a4 4 0 0 1 8 0v3",
};
