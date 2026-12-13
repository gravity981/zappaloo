# PWA – Installable app

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [19.5 Installable App (PWA, decided 2026-11-11, stage 3.5)](../sw-architecture.md#195-installable-app-pwa-decided-2026-11-11-stage-35)

| ID | Requirement | Prio |
|---|---|---|
| PWA-01 | `GET /manifest.webmanifest` returns a web app manifest built from the event (name, language, `display: "standalone"`, start URL and scope `/`, colours, icons); it is reachable without sign-in and while the platform is closed. | Must |
| PWA-02 | The event's app icons (`icon-192.png`, `icon-512.png`, optional `icon-maskable-512.png`, `apple-touch-icon.png`) are served under `/app-icons/`. They come from the active theme package (19.7), and from the built-in default icon while the default theme applies (reworded 2026-11-13; until stage 4 they are read from `$DATA_DIR/events/event1/icons/`, and a missing or invalid file is replaced by the default icon). | Must |
| PWA-03 | The page head carries the tags iOS and Android need to install the site as an app with its icon and name, and `viewport-fit=cover`. | Must |
| PWA-04 | Opened from the home screen, every page is usable without browser chrome: content stays clear of the safe areas, and each page offers a way back. The header of the website is sticky, so it stays at the top while the page scrolls and never ends up under the status bar (reworded 2026-11-20, story 6.1p, after the header was overlapped by the iPhone's status bar when the game was left). | Must |
| PWA-05 | Guests on a mobile browser see a dismissible hint on how to add the site to the home screen (Android: install button; iOS: Share-menu steps); it never appears in standalone mode. | Should |
| PWA-06 | A running client notices a new release: it compares its own version with the server's when it starts and when it comes back to the foreground, and reloads itself at a safe moment (at once on the website, in the game when no page or dialogue is open). There is still no service worker. A changed home-screen icon is served at once; Android updates it on its own, on iOS the app has to be added to the home screen again (added 2026-11-19, epic 6.1). | Must |
| PWA-07 | While the app is in the background, the game loop, timers, polling and audio stop; leaving the game destroys the game engine and frees its WebGL context (added 2026-11-19, epic 6.1). | Should |
| PWA-08 | The admin sets the app's name on the home screen in Einstellungen ("App-Name", at most 12 characters, the length an iPhone shows without cutting); it is the manifest's `short_name` and the page's `apple-mobile-web-app-title`, also in the page the server sends; empty, the event's name cut to 12 characters applies, as before (added 2026-12-02, epic 6.4). | Should |
