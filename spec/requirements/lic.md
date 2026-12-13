# LIC – Copyright and license notice

[All requirements](README.md) · Architecture and decisions: [sw-architecture.md](../sw-architecture.md), [19.6 Footer: Copyright and License Notice (decided 2026-11-11, stage 3.5)](../sw-architecture.md#196-footer-copyright-and-license-notice-decided-2026-11-11-stage-35)

| ID | Requirement | Prio |
|---|---|---|
| LIC-01 | Under "Datenschutz · Version", every page with the footer shows the copyright line, the fixed AGPL-3.0 sentence and the links "Quellcode" and "Lizenz", also without sign-in and while the platform is closed. | Must |
| LIC-02 | The admin edits the copyright line in Einstellungen (plain text, 1–120 characters; empty hides it; reset restores the default `© <year> <event name>`); each change is audited without the text. | Must |
| LIC-03 | "Quellcode" links to the repository address configured by the operator (`SOURCE_URL`); "Lizenz" opens the public page `/license` with the full AGPL-3.0 text from the image. | Must |
