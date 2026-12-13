# UX Mocks

[zappaloo-mocks.html](zappaloo-mocks.html) is a clickable mid-fi prototype of the guest website, the game world and the admin area (decided 2026-11-10). Open it in a browser; it needs no build and no server (fonts load from Google Fonts). The UI texts are German like the app; names and places are made-up sample data, and the pixel art is placeholder only.

## How to use the mocks

- **Frontend steps follow the mocks.** A step that builds a screen shown here uses its layout, flow and texts as the starting point. Each screen lists the requirement IDs it covers.
- The requirements in [sw-architecture.md](../sw-architecture.md) still decide. Where a mock and a requirement disagree, the requirement wins, and the mock is fixed in the same step.
- A UX change found during implementation is proposed first, then applied to the mock and, if it touches a requirement, to the spec.
- The mocks are deliberately neutral. The website theme (colours and fonts) comes with the theme package (sw-architecture.md 19.7, stage 4), and the pixel style of the game UI with the world package (stage 5).
- In the prototype: **Phone / Desktop** switches the device, the dashed **State** chips switch a screen's states, and buttons inside a mock lead to the next screen. The game world, avatar editor, upload composer, invitation code boxes, moderation and waiting page are interactive.

## Screens

| Area | Screens |
|---|---|
| Release 1: invitation and RSVP | Enter invitation code, redeem and create account, login, forgot password, set password (setup and reset link), confirm email address, page not found, unexpected error, privacy notice, waiting page, RSVP (attendance, food and allergies, companions and song, summary), profile |
| Game world | First entry (avatar, say hello), game world, page overlay over the game, table finder |
| Website | Start, programme, content page, more, where do I sit, upload, upload confirmation, gallery with photo viewer, keepsake page, minigames (formerly games and rankings), treasure found |
| Developer tools | Theme package editor (development only, epic 5.2) |
| Admin | Event setup, overview, invitations, accounts and roles, RSVP overview, seating plan, content editor, game world (objects and portals, maps and import), settings, moderation, event screen |

## UX decisions (2026-11-10)

The decisions behind the mocks, by question number in the prototype's "Questions & decisions" page. Decisions that change requirements are also written into sw-architecture.md (IDs in brackets).

| Q | Topic | Decision |
|---|---|---|
| 1 | Invitation code input | Six separate character boxes; typing jumps to the next box, pasting fills all six. |
| 2, 45 | Email at registration | Offered, optional (some guests, e.g. grandparents, have none); verified later in the profile. |
| 3 | Username | Suggested from the guest name, editable. |
| 4, 44 | Sign-in | Username or verified email address (ACC-16). |
| 5, 6 | Waiting page | Only Profil and Ausloggen besides the RSVP; no programme or venue teaser. |
| 7, 8 | RSVP form | Three-step wizard (attendance → food → companions and song); no "I'm in for everything" shortcut. |
| 9 | Allergy note | "Sieht nur das Organisationsteam" with a lock icon on every person card, companions included. |
| 10, 11 | Companion requests | Pending requests can be edited or withdrawn; optional note for the admin (RSVP-10). |
| 12 | RSVP confirmation | No confirmation email; the summary page only. |
| 13 | Own contributions | "Meine Beiträge" in the profile (ACC-12). |
| 14, 47 | Own figure | Always shown, no switch (PRES-04); since 2026-12-11 (epic 7.2) an account with `admin` or `staff` (with or without `vip`) has the switch «Meine Figur in der Welt zeigen», on by default (see the section for epic 7.2). |
| 15 | Avatar step | Cannot be skipped; "Zufällig" makes it one tap. |
| 16, 41 | Game bar | Bar over the top: the event's name with its date in a box at the top left and "Webseite" in a box at the top right (translucent dark rounded rectangles, floating over the world; decided 2026-11-20, story 6.1p), "Webseite" leaves the game (changed 2026-11-17: Programm, Anmeldung and Hochladen are objects of the world, not buttons). No buttons at the bottom, no event-day "now / next" in the game (GAME-14, WEB-07). Since 2026-12-11 (epic 7.2) the speaker button sits below "Webseite" and an Info button left of it (see the section for epic 7.2). Square speaker button of the same look (decided 2026-12-01, story 6.2g, GAME-48): off by default (crossed-out speaker, "Ton einschalten"), on shows the speaker with waves ("Ton ausschalten"); remembered on the device. |
| 17, 40, 42 | World objects | Clickable objects come from the event's Tiled maps; each map has its own. They sparkle along their edges at random, and a shine passes over them now and then; tapping one walks the avatar there and runs its action. Portals between scenes are floating arrows. The admin assigns each object's action per map in "Erlebniswelt" (GAME-05, GAME-06, GAME-15, GAME-16, MAP-15). |
| 40 | Own avatar | Tapping it does nothing special; the profile is reached through the website (GAME-18 withdrawn 2026-11-19, epic 6.1). |
| 44a | Collectibles | Picked up by walking onto an item or a tap; the item flies to the middle of the screen while it grows to four times its size, stays one second after it arrives, and bursts into sparkles; always above everything. No counter, and no action (changed 2026-11-30: a page or dialogue no longer opens after the burst); a complete set unlocks an achievement, shown as a card (ACH-04, story 6.2j) (GAME-47, decided 2026-11-30, story 6.2e). |
| 44b | Achievements | Profile: a card "Erfolge" with a count ("1 von 3"), unlocked ones first (icon, title, text if any, "freigeschaltet am …"), then the locked ones (icon greyed, "gesperrt", the hint only if the admin wrote one); missing while there is no achievement or no access to the game world. Game: the card "Erfolg freigeschaltet" 1 s after the burst starts, once the pickup animation is over, without pausing the game or silencing the sound (large icon with a golden glow, title, "Zu deinen Erfolgen", "Tippen zum Schliessen"), closed by a tap anywhere; the link opens the profile over the game at "Erfolge"). Erlebniswelt › Sammelobjekte: a form per set (Titel with the set's label as placeholder, Text, Hinweis, Speichern) above the finds (ACH-01, ACH-04, ACH-05, story 6.2j, drawn and decided 2026-12-01; the form card is replaced by the admin page "Erfolge" in story 6.4d.2, row 44c). |
| 44c | Achievements editor | Admin › Erfolge (after Erlebniswelt): list in the admin's order (icon, title, trigger, number of guests, ↑ ↓, "Auslöser fehlt" mark), editor with required icon (PNG up to 128 × 128), Titel, Text, Hinweis and exactly one Auslöser (a set already linked is greyed out), hold-button to delete (ACH-06, story 6.4d.2, drawn and approved 2026-12-02; story 6.5f, 2026-12-08: an achievement may have no trigger, marked «Kein Auslöser», hidden from guests, ACH-06). |
| 43 | Discoverability | The sparkle, plus a welcome dialogue at the first entry that the admin picks in Erlebniswelt › Welt & Import (GAME-17; before epic 6.1 a hint "Tippe auf Dinge, die funkeln"). |
| 18 | Overlay links | Links inside an overlay stay in the overlay. |
| 19 | Website tabs | Start · Programm · Hochladen · Erinnerungen · Mehr (bottom tab bar on phones, top nav on desktop). |
| 20 | Start page | Fixed layout. The hosts edit the hero image, the welcome text and the countdown switch. The cards are fixed (RSVP status, countdown, now / next, shortcuts). Changed 2026-11-13, see "Start page" under stage 4. |
| 21 | Programme | Only the program items the guest is invited to (WEB-09); since 2026-11-18 without a line saying that others are left out. |
| 22 | Content pages | Plain Markdown for every page, FAQ included. |
| 23 | Table finder | The table and tablemates only, no seat. |
| 24 | Text limits | Snapshot caption 140 characters, keepsake text 1000 (PHO-15). |
| 25 | Closed upload kind | The closed button stays visible, disabled, marked "deaktiviert". |
| 26 | Photo download | Download in full resolution from the photo viewer (PHO-19). |
| 27 | Keepsake page | Visible to all signed-in guests. |
| 28 | Minigame from the website | Starts full-screen; closing returns to the page. |
| 29 | Treasure found | Shows the hint of one item not found yet. |
| 30 | Admin on phones | Everything responsive; tables are tuned for desktop. |
| 31 | Invited program items | Set per batch when creating invitations. The invitation list shows them as read-only letters (T A D P). Changed afterwards in the account panel only (changed 2026-11-12). |
| 32 | Seating plan | Drag and drop only, no auto-fill. Persons are chips (unassigned on top, placed in their table card); on touch screens a tap on a person and then «Hierher» does the same. The admin makes the tables (name, places); no seats (changed 2026-11-18, story 6c). |
| 33 | Content editor | One "Veröffentlichen" button, live at once; no drafts. |
| 34 | Settings | One page with sections; the "Wie kennst du das Paar?" list has its own section. |
| 35 | Moderation card | Contributor name, upload time, type and location. |
| 36 | Photo wall | Contributor name under the photo; nothing for anonymous uploads. |
| 37, 46 | Upload QR on the event screen | Not a fixed column: slides in bottom right for 15 s every 2 minutes; the admin picks the upload link per screen link (SCR-07). |
| 38 | Visual theme | The mock style is fine as a base. Website theme: colours and fonts. Pixel style of the game UI: later. |
| 39 | Website style | Calm and classic; pixel accents only in game-related places. |

## UX decisions for the admin area of stage 2 (2026-11-10, step 2h)

| Topic | Decision |
|---|---|
| Admin navigation | Lists only the pages that exist; each later step adds its entry with its page. The mock shows the complete navigation. |
| Account panel | "…" in Konten & Rollen opens a panel per account: roles, staff capabilities (only with staff), groups as chips, and a reset link. "Konto anlegen" and a group (rename, members, delete with a second click) open panels too. Side sheet on desktop, full screen on phones. Variants in the mock's "Accounts, roles & groups" screen. |
| Links to hand over | Setup and reset links are shown once, with a copy button and their expiry. |
| Opening the platform | Stage 2 shows only the state (header, Übersicht); the opening card in Einstellungen comes with steps 3c and 3d. |
| Manual releases | No page until a feature stores access conditions (step 4a or 5b). |
| Invitation expiry | A date, not a time: the code is valid through that day, in the admin's time zone. Invited parts per invitation come with step 3a. |

## UX decisions for the event setup (2026-11-11, step 2i)

| Topic | Decision |
|---|---|
| Setup form (48) | On a fresh installation an admin sees only the setup form in the admin area: name, time zone (a text field with a list of IANA names) and default language (Deutsch only for now). Saving completes the setup and opens the normal admin area; no navigation before. The mock's "Event setup" screen shows it (CFG-02). |
| Not set up yet | Everyone else who signs in sees a neutral "Noch nicht eingerichtet" page with Ausloggen. |
| Change later | Einstellungen has a card "Veranstaltung" at the top with the same three fields and Speichern (CFG-06). |

## UX decisions for stage 3 (2026-11-11, plan review)

Written into sw-architecture.md 7.4.1, 10.4 and 24 as well.

| Q | Topic | Decision |
|---|---|---|
| 49 | Countdown | Optional: a switch "Countdown auf der Warteseite zeigen" in the card "Plattform öffnen", separate from the opening date (which `{openingDate}` shows), default off. The countdown disappears at zero; the text stays (ACS-13). |
| 50 | Admin changes an RSVP | The allergies card in Anmeldungen becomes a guest table (name, status, parts, menu, song wish, allergies as a column only admins see, status filter). "Bearbeiten" opens the RSVP wizard in admin mode, also after the deadline (RSVP-04). |
| 51 | Menu | Tied to the meal program item, which the admin marks among the program items (name, time, place); asked only for persons attending it. One menu list for everyone, children's menu included. |
| 52 | Approved companions | Their VIP changes attendance, menu and allergies in the wizard until the deadline, without a new approval; the name only the admin. Pending requests: edit or withdraw (Q10). |
| 53 | Invited parts without an invitation (superseded 2026-11-12, see stage 3.9) | "Eingeladen zu" chips in the account panel for vip accounts without an invitation; a new account is invited to all parts, and "Konto anlegen" has no chips (decided 2026-11-11: the parts are changed in the account panel afterwards). With an invitation, its parts apply (changed under Einladungen). Revoking vip needs a second click ("vip entziehen"), because the guest's RSVP with allergies and companions is deleted with it. |
| 54 | Waiting-page texts | Edited in Einstellungen only; the content editor has no "Warteseite" page. |
| 55 | Privacy notice | Public page `/datenschutz` (new screen), linked on every page: login, waiting page, RSVP wizard, website "Mehr", admin area. German default text; the admin edits it as Markdown in Einstellungen (SEC-09). |
| 56 | Closing again | Once open, the card "Plattform öffnen" offers "Wieder schliessen", without an email. The "Die Tür ist offen" email and the RSVP reminder go to verified addresses only; their counts count those. |
| 57 | Password fields | The registration and the set-password page have one password field with an eye button and no repeated field (decided 2026-11-11): a typo is visible, and a guest who loses the password gets a new link from the hosts. |
| 58 | Brand on public pages | The header of the pages without sign-in shows the event's name (public `GET /api/site`, only the name); the event has no date setting yet, so the date of the mock's header is left out until the programme exists (stage 4). |
| 59 | Release 1 pages | Every page a guest sees before the opening follows its mock: login, enter code (six boxes), register (username suggested from the guest's name, optional email), forgot password, set password, confirm email, not found, privacy notice, RSVP in the flow frame, profile (account part), waiting page. The three pages without a mock were drawn on 2026-11-11 and confirmed by the project owner the same day (built in step 3h). |
| 60 | Install hint | A slim dismissible strip on the waiting page and a permanent card "App" in the profile; both appear only in a mobile browser, never in the installed app, and there is no pop-up on the first visit (decided 2026-11-11, step 3.5c). The install page is a flow page: Android with the browser's install button, iOS with the three Share-menu steps, and the note that the app asks for the password once more. |
| 61 | Footer notice | Under "Datenschutz · Version" on the pages with the footer (public pages, RSVP, profile, admin area), not on the waiting page: the admin's copyright line (small, only slightly stronger than the rest), a fixed license sentence and the links "Quellcode" and "Lizenz" (translated). Edited in the card "Fusszeile" in Einstellungen; "Lizenz" opens the public page `/license` (decided 2026-11-11, step 3.5d). |

## UX decisions for stage 3.9 (2026-11-12, findings of the Release 1 pilot)

Written into sw-architecture.md 7.1.2, 7.4.2 and 8.3 as well. The screens are drawn into the mock at the start of the step that builds them (epic 3.9, `spec/backlog/epics/epic-3.9-release-1-pilot.md`).

| Topic | Decision |
|---|---|
| Program item | "Programmpunkt" replaces "Teil" in every text. Earlier decisions that say "parts" (21, 31, 50 – 53) mean program items. |
| One answer | With "Pro Programmpunkt zusagen" off (the default), step 1 of the RSVP asks each person once ("Ja" / "Nein") and lists their program items. |
| Quiet pages | The RSVP step with companions and songs has no instructions around the list and the song field. The settings switches have one short sentence. Filter chips, buttons and their hint belong in the card of the table they act on (Einladungen like Konten & Rollen). |
| Plain sentences | Texts use short, full sentences and no semicolons. |
| Adding companions | "Begleitperson hinzufügen" instead of "beantragen". With "Begleitpersonen bestätigen" off (the default) an added person has no status tag and counts right away. The person type is chosen with chips (changed 2026-11-18, epic 5.4: preselected by the button "+Begleitung" or "+Kind", changeable). With approval off the guest removes an added person until the deadline. The admin removes one from the guest table in Anmeldungen (second click). |
| Person type | Chips "Erwachsen" and "Kind" per batch when creating invitations, in the account panel and in the companion form (right under the name, no title). The invitation list shows one letter (E, K) and cannot change it. For a child the menu in step 2 comes from the children's list (changed 2026-11-18, epic 5.4). Anmeldungen shows the totals by type and a column "Typ". |
| Konten & Rollen | Columns Benutzername (empty while inactive) · Name (current display name) · Status (aktiv / inaktiv / gesperrt) · Rollen · Fähigkeiten. Filter chips with counts and a search. No invitation information in the table. |
| Account panel | Inactive with an invitation: state, "Zur Einladung", person type, roles locked, groups, "Eingeladen zu", no password section, "Konto löschen". Inactive and created by an admin: free roles and "Neuen Einrichtungslink erstellen" instead (decided 2026-11-12). Active: as before plus person type, "Konto sperren" and "Konto löschen". Blocked: "Entsperren", no reset link. "Eingeladen zu" appears for every account with vip. |
| Konto anlegen | Ticking vip shows the program item chips, none selected. At least one is required (replaces 53). |
| Einladungen | "Aufräumen (n)" deletes revoked and replaced invitations after a second click. Revoking the last open invitation of a never-activated guest asks "Widerrufen und Gast entfernen". "Löschen" (INV-22, 2026-11-13) sits in the actions column on a redeemed invitation whose account is gone, after a second click "Endgültig löschen". |
| Redeeming while signed in | "Diese Einladung für «Gastname» zu deinem Konto «Benutzername» hinzufügen?" with "Nicht du? Ausloggen". |
| Deleting the own account | The confirmation says that the RSVP with companions and allergies stays with the hosts until after the event. |
| Phones | Wide admin tables scroll inside their own box. The page never moves sideways. |
| Footer | "Datenschutz · Version x.y.z" with a middle dot, as in 19.6. |

## UX decisions for stage 4 (2026-11-13, plan review)

Written into sw-architecture.md 6.2, 19.1.1 and 19.7 as well. The mock screens are changed in the steps that build them ("mock first").

| Topic | Decision |
|---|---|
| Website tabs (replaces 19 for now) | The navigation shows only what exists. Stage 4 has Start, Programm and Mehr. Hochladen and Erinnerungen come with stage 9. The start page cards for seating, quiz and the game world come with their stages. |
| Pages | A fresh installation has no pages. The hosts create them in Inhalte. Pages carry no access conditions in stage 4. |
| Content editor | Inhalte lists the pages, the start page text and the places. It has no "Programm" entry, because the program items are the schedule and stay in Einstellungen › Anmeldung (with an optional end time and a place picked from the places). |
| Images | Uploaded in the editor and placed with the Markdown image syntax (CNT-06). |
| Places and maps | A place card shows the uploaded map picture, the address and "In Google Maps öffnen". No map is embedded (CNT-07). |
| Theme | Card "Design" in Einstellungen: the active theme, the import of a theme package, the findings of a refused package and "Standard-Design verwenden" with a second click on a button held for four seconds (see the hold button, 2026-11-18). No download (THM-01 – THM-06). |
| World | The admin entry "Erlebniswelt" keeps the object actions per map. Its tab "Karten & Import" becomes the world importer for one whole package (stage 5, MAP-16). |
| Start page (decided 2026-11-13, step 4b) | Fixed layout (sw-architecture.md 5.6). Before the event day: hero image, welcome text, then the countdown card, the RSVP card and the shortcuts ("Programm" and the first three pages visible in "Mehr"). On the event day: "now / next", the feature cards, the shortcuts. No hero image, welcome text, countdown or RSVP card that day (WEB-10). "Erlebniswelt betreten" comes with stage 5. |
| Hero image | Picked in the editor of the start page ("Bild wählen" from its images or a new upload, "Entfernen", alt text). Shown in full width, uncropped. Without one the welcome text moves up. |
| Countdown | "Noch 214 Tage", "Noch 1 Tag": calendar days to the day of the first activity of all program items (the same for every guest), with its date and place. Gone on the event day and without program items. The switch "Countdown auf der Startseite zeigen" (default on) is in the editor of the start page, not in Einstellungen. Its number uses the theme's `display` font, or the heading font without one. It is calm like the website, not pixel style (WEB-11, THM-06; replaces the countdown among the pixel accents of decision 39). |

## UX decisions for stage 5 (updated 2026-11-17)

Written into sw-architecture.md 14.2 and 14.4 as well.

| Topic | Decision |
|---|---|
| World importer | Erlebniswelt › "Welt & Import": the active world (name, format, import time, start map, the previous world), "Welt importieren" for a whole package, the findings of a refused package, warnings listed with the active world, "Zurückrollen" with a second click on a button held for four seconds (see the hold button, 2026-11-18), and a guest-access switch (MAP-05, MAP-06, MAP-08, MAP-09, MAP-19). Guest access starts enabled on the first successful import. There is no template-world import and no import of single maps. |
| Collectible finds (decided 2026-11-30, story 6.2f) | Erlebniswelt › "Sammelobjekte": only the guests with at least one find, most finds first, the items found of each set (a full set is marked), and per guest and set a hold-button that resets the finds; audited (MAP-26). |
| Maps and program items | Not linked (Q65): the game world and the schedule are different things. Each guest's figure walks on one map, picked at random. "Hingehen" is removed from the programme and from "now / next" (WEB-08 withdrawn). "Welt & Import" lists the maps; their objects and portals are in the tab "Objekte, NPCs & Portale" (reworded 2026-11-17). |
| Objects | Erlebniswelt › "Objekte, NPCs & Portale": a preset that points to something missing is marked "fehlt". A portal whose given target is missing cannot be imported; a portal without a target is a warning (reworded 2026-11-17). The minigame action is offered from stage 7. |
| Dialogues | A tab "Dialoge" in Erlebniswelt, not in Inhalte, because dialogues belong to the game world (Q63). A dialogue has the figure's name, a greeting for the speech bubble (empty: no bubble) and lines in Markdown, a preview of the dialogue box and "Verwendet von" (CNT-02, CNT-03, CNT-09). Its id (the `contentId` of Tiled presets) was made from the name and read-only (epic 6.1; Q64 withdrawn); since 2026-12-11 (epic 7.2) the admin enters and changes it (see the section for epic 7.2). A dialogue in use cannot be deleted. From story 6.4g the picture is not uploaded per dialogue: the card "Porträt" picks one portrait of the list or none (decided 2026-12-02: pick only, no upload in the editor). |
| Portraits (CNT-11, story 6.4g) | A tab "Porträts" in Erlebniswelt after "Dialoge": a list (picture, name, the dialogues that use it), an editor with the name (1–60 characters) and the picture (CNT-08; "Bild ersetzen" keeps the portrait and its uses), delete by holding the button, as places (CNT-07). A portrait in use cannot be deleted; the message names the dialogues. Audited with ids only. A replaced picture shows at the next load of the game. |
| NPCs in Erlebniswelt | NPCs are rows of a card «NPCs» in the tab Objekte, NPCs & Portale (own card since 2026-12-03, story 6.4n: the mark "NPC" is gone; the tab has three cards per map, «Anklickbare Objekte», «NPCs» and «Portale», each with its count, and a card without entries says so in one line), with the same columns as an object: the action select (live at once), the preset and the checkbox for the indicator and label (MAP-21; changed 2026-11-19, epic 6.1: the card with the name and the short dialog is gone, name and greeting come from the dialogue). The NPC's bubble and edge indicator are described in the notes of the screen `game`. |
| Indicator and label on or off | A checkbox per object, NPC and portal (portals since 2026-12-03, story 6.4n; a portal stays clickable) in a column "Hinweis im Spiel" of the objects table (decided 2026-11-18, GAME-41; NPCs are rows of the same table since 2026-11-19): on by default; off for less important information or surprises. Whether an object or NPC has an indicator and label depends only on this setting (showIndicator), on by default. |
| Who uses Erlebniswelt | Only admins manage the world: import, rollback, guest access, object actions and dialogues. Disabling guest access hides guest entry points and blocks direct guest navigation while leaving the active package and admin management available. |
| Game bar in stage 5 | Programm, Anmeldung, Webseite; since 2026-11-17 only the event's name and Webseite (GAME-14). |
| First entry in stage 5 | The avatar step, then the RSVP overlay while the RSVP is open. "Sag hallo" comes with stage 6 (GAME-13). |
| Without a world or with guest access disabled | Guests land on the website, and no guest navigation to the Erlebniswelt is shown. |

## UX decisions for step 5d.1 (2026-11-15, world format 2)

| Topic | Decision |
|---|---|
| Avatar editor | Two choices (decided 2026-11-17). First the kind of figure: «Mann», «Frau», «Kind» or «Andere», as buttons only for the kinds that the active world has a figure for; the kind of a figure comes from the world package. Choosing a kind picks a random figure of that kind at once. Then the figures of that kind are shown as a grid that wraps into rows, without names under the pictures: a figure's label is its tooltip on mouse hover and its accessible name, and the chosen figure's label stands under the walking preview, on every device (7.3, AVA-01, AVA-05; changed 2026-12-01, story 6.2l: the figures were one row that scrolled sideways, each with its label below), with a walking preview of the chosen one (it bobs between two frames in the mock; the game plays the walk frames), and "Zufällig", which draws again within the kind only. Which figures a person may choose depends on the tier of each figure and the roles of the user (tier1 vip, tier2 staff, tier3 admin, exact, companions tier1; decided 2026-11-17). Each person (the guest and every companion) has a tab and chooses on their own; "Weiter" waits until every person has a figure, and there is no skip. There are no skin, hair, clothing or template choices. A figure without a label shows no name. |
| Game: walking, target and edges | Epic 5.1 (decided 2026-11-17, question 69; the owner confirmed the mock before story 5.1e). **Target marker:** a thick ring in the glow's light colour with a dark outline, lying flat on the ground in the tile's 2 : 1 ratio (0.4 tile widths wide in the game), pulsing once per second (scale 0.8 → 1.2, fading out), above the ground and below objects and figures; it shows for every walk started by a tap and disappears on arrival, stop, a blocked walk and the arrow keys. A tap on a blocked spot moves it to the nearest reachable spot within 3 tiles, or nothing happens. **Glow:** every clickable object glows softly along its edges all the time, in the colour of its sparkles (GAME-29), like the portal's arrow in its warm colour; the object or portal the avatar walks to pulses, swelling and fading once per second, until its action runs. **Edge indicators:** round dark buttons with a white outline, 12 px inside the edge of the game view and below the bar, on the line from the avatar to the object, with a small pointer towards it; Lucide icons since 2026-12-11 (GAME-26): an info sign for a page, a speech bubble with dots for a dialogue, a game controller for a minigame, a dashed empty slot for an object without an action, a white location pin for a portal; a label beside the icon, black text on a white pill, on the side with more room: the name of the connected page for an object, the name of the map it leads to for a portal; at least 44 × 44 px to tap, the label included; at most 6, nearest first, only the nearer of two overlapping ones; hidden while an overlay is open; none for easter eggs and objects without an action. The mock shows them in the state "Objects out of view". |
| Persons | Each tab (the guest, each approved companion) chooses its own figure. |
| Admin card "Welt" | The info line shows the format, the tile size as width × height ("Kachel 64 × 32 Pixel"), the number of figures, the import time and the start map (MAP-05). |
| Refused package | The findings name the file of a figure with its frame, for example `avatar/<figure>/…/south.png: falsches Format (32 × 32 instead of 48 × 48)`. |
| Import text | "Ein Weltpaket (.tar.gz, Format 2) mit isometrischen Karten, Tilesets, Figuren und optional der Tür der Warteseite." |

## UX decisions for the theme package editor (2026-11-18, epic 5.2, story 5.2a)

Written into sw-architecture.md 19.7.1 as well. The screen `theme-editor` (group "Developer tools") is drawn with four states: theme in progress, empty draft, contrast check failing, export refused.

| Topic | Decision |
|---|---|
| Tool, not product | Development only (THM-08). English texts, admin styles of the mocks. The screen has no guest chrome and no link into the app. |
| Wide screen | Controls in cards on the left (Name, Colours, Contrast check, Waiting card, Fonts, Icons, Export), preview on the right. In the editor the two columns scroll on their own under a fixed header (changed 2026-11-18; the mock shows the whole screen as one page). |
| Narrow screen | Tabs «Edit» and «Preview» instead of one long column, so the preview is one tap away and not below a long list of controls. Proposed; the project owner confirms the mock before story 5.2c. |
| Header | «Open package…», «New theme» (second click), «Export», and the line «Draft saved in this browser». |
| Contrast check | Its own card with the five pairs of the validator, ratio and ✓ / ✗, live. A failing pair does not block «Export»; the validator's refusal is shown in the card Export. |
| Findings | Listed in the card Export with the card and field they belong to; nothing is downloaded. |
| Empty draft | The platform's default colours, no fonts, no icons; the Export card says what is missing. |
| Colour assistant (decided 2026-11-18) | Master colour = accent, with «Surprise me». Palette cards, each a complete mapping onto the seven colour keys: Tint, Neutral, Warm paper, Cool, Soft complement, Analogous, High contrast, each with ✓ when all pairs of the validator pass. Picking a card fills the colours (and the waiting card's if on); later edits stay; nothing is recomputed. No dark theme (status colours are for light surfaces). Modelled on mycolor.space (one colour in, many named palettes out), but every palette must fit the theme package's keys (THM-15). |
| Size adjust (decided 2026-11-18) | Per font, in the card Fonts: slider and number field, 50–200 %, default 100; live in the preview; for fonts whose letters look smaller or larger than the others (THM-16). |
| Soft buttons and bars (decided 2026-11-18) | In a theme, soft buttons, chips and tags and the bars (website header, phone tab bar; the game's boxes stay translucent dark, GAME-14) take a tint of the accent over the surface; the active tab is the surface colour. Derived from the seven colours (about 12 %, lowered until the text on it reaches 4.5 : 1), so the theme format has no new key (THM-17). The mocks stay neutral; the editor's mock shows the effect in a «Website bar» and a soft button. |

## UX decisions for epic 5.3 (2026-11-18, story 5.3a)

Written into the epic file (`spec/backlog/epics/epic-5.3-program-items-activities.md`, decisions 1 – 8); the requirements and sw-architecture.md follow in stories 5.3b – 5.3e. Where these rows say "program item" for what the schedule shows, they replace the older decisions 21, 51 and the stage 4 rows "Content editor" and "Countdown". The screens `programme`, `home`, `rsvp-parts` and `admin-settings` are changed; the project owner confirms them before story 5.3c starts.

| Topic | Decision |
|---|---|
| Program item and activity | A program item is what a guest is invited to and answers for: name and meal flag, no time or place. An activity belongs to one program item and has a name, a start, an optional end and a place. The mock's four items: Trauung (Eintreffen, Trauung), Apéro, Dinner (Dinner, Paar-Quiz), Party. |
| Programm page | One timeline row per activity, by start time, only for the program items the guest is invited to. The line "Du siehst die Programmpunkte, zu denen du eingeladen bist" stays. |
| Start page | "Now / next" shows activities. The countdown counts to the first activity of all program items, the same for every guest, with its date and place. Every day that has an activity is an event day. |
| RSVP wizard | Each program item shows its activities in a small line below its name, with start times: "Eintreffen 13:30, Trauung 14:00". Per program item: the activities line below its name. With one answer for all: one line per program item below the yes / no, "Trauung – Eintreffen 13:30, Trauung 14:00". The summary: the same line below each program item's name. |
| Einstellungen › Anmeldung | Each program item is a card with its name, the "Essen" tag, "Bearbeiten" and "Löschen"; its activities are listed inside it, each with "Bearbeiten" and "Löschen", then "Aktivität hinzufügen". The last activity of an item has no active "Löschen", and a hint says to delete the program item instead. "Programmpunkt hinzufügen" asks for the first activity at once. |

## UX decisions of 2026-11-18 (Einstellungen)

| Topic | Decision |
|---|---|
| Order of the cards | Einstellungen shows the cards that are used often first: Veranstaltung, Plattform öffnen, then Anmeldung and Funktionen side by side. The rarely changed cards come last: Design, Warteseite-Texte, Datenschutz and Fusszeile. |
| Erlebniswelt warnings | On "Welt & Import" the warnings of an accepted package come last, below the table of maps. The findings of a refused package stay at the top, because they answer the import. |
| Programme over several days | The programme has one timeline per calendar day, each under its own heading ("Samstag, 12. Juni 2027"), and rows show the time of day only. Every day with an activity is an event day: the start page shows its event-day layout, and the programme marks past and current activities on every day of the event. An activity without an end does not last into the next day. The line "Du siehst nur die Programmpunkte, zu denen du eingeladen bist." is gone. |
| Hold button | «Dialog löschen» in Erlebniswelt › Dialoge, «Löschen» of a table in the seating plan (no second step; a hint says to hold it) and the confirmation of the design reset ("Ja, Standard-Design verwenden") and of the world rollback ("Ja, zurückrollen") must be held for four seconds, with the mouse, a finger or the Enter or Space key. While it is held a darker fill grows across the button like a progress bar; letting go or leaving the button starts over. A plain click does nothing, and no instruction stands next to the button (changed 2026-11-18). The same holds for "Jetzt öffnen" and "Wieder schliessen" of the platform and for "Frist entfernen" and "Erinnern" of the RSVP. The first button ("Standard-Design verwenden", "Zurückrollen") still only asks. |

## UX decisions for epic 5.4 (2026-11-18, story 5.4a)

Written into sw-architecture.md 7.4.4. The screens are drawn into the mock: `rsvp-people`, `rsvp-companion`, `rsvp-done`, `admin-rsvp`, `admin-users`, `admin-settings`, `admin-invitations`, `invite-register`, `waiting`. The project owner confirms them before story 5.4c starts.

| Topic | Decision |
|---|---|
| Menu lists | Einstellungen › Anmeldung has "Menüs" (adults) and "Kindermenüs", each with "Menü hinzufügen" / "Kindermenü hinzufügen", a Kürzel field and "Löschen" per entry. A child's menu in the wizard comes from the children's list and is required while it has entries; without children's menus a child is not asked. |
| Kept choices | A child who chose an adults' menu keeps it. The Anmeldungen table marks it "*", the menu totals list it as "Erwachsenenmenü" under Kinder. |
| Menu totals | Anmeldungen shows the menu totals in two groups, Erwachsene and Kinder. |
| Anmerkungen | One optional text field (500 characters) in its own card in step 3 (moved from step 2 and renamed from "Sonstiges/Anmerkungen", changed 2026-12-02, story 6.4i), below the song wish, with the lock line "Sieht nur das Organisationsteam". Not on the companions' cards. The guest table has it as a second admin-only column next to the allergies. |
| +Begleitung / +Kind | Two small buttons side by side replace "Begleitperson hinzufügen". Both open the same form; the person type chip is preselected (Erwachsen or Kind) and changeable, and the menu field follows it. |
| E-Mail column | Next to the status, same tag style: "bestätigt" (green), "offen" (yellow), "–" (no address, and accompanying persons). |
| Short forms | Typ (E, K), Programmpunkte and Menü in Anmeldungen show one code per entry, full name in the tooltip (`abbr`). The codes are the "Kürzel" of program items and menus in Einstellungen (1–2 characters, default the first letter; shown as an outlined tag on a program item), and the invitation list uses them too. |
| Roles and capabilities | In Konten & Rollen the columns Rollen and Fähigkeiten are read only letters (V, S, A; I, M) with the full name in the tooltip. Roles are changed in the account's panel. |
| Landing | "Konto anlegen" (and "Zu meinem Konto hinzufügen") lead an unanswered guest to the Anmeldung; its "Weiter" (was "Fertig") leads to the start. The waiting page button reads "Jetzt anmelden" / "Anmeldung ändern". |
| Words | "Anmeldung" replaces "Rückmeldung" in all screens; signing in is "Einloggen" / "Ausloggen" (login, waiting page, profile, admin header, texts). |
| Date fields | Dates are written day.month.year (`15.05.2027`) and times in 24 hours (`18:00`), in one text field, not the browser's date input, whose order depends on its locale. A wrong date (`31.02.2027`) is refused when the form is saved. This holds for the RSVP deadline, the invitations' expiry date, the opening date, the date the world becomes visible and the start and end of an activity (decided 2026-11-18; written into the mocks on 2026-11-18). |
| Unexpected error (decided 2026-11-20; Q70, Q71; WEB-13, WEB-14) | One screen for every error nobody planned for, instead of the router's own page "Unexpected Application Error! … Hey developer". Friendly text without technical words and without blame, "Neu laden" as the main action and "Zur Startseite" as the way out. The details are behind a closed disclosure "Technische Details" for everyone: an error number, the message, the page (path without query), the time (UTC), the version with its commit, the browser and the stack, with "Details kopieren" for a plain-text copy; no personal data in it. A module that cannot be loaded (after a release, or in a tab left open for days) says "Ein Teil der App konnte nicht geladen werden" and suggests the reload. On the development server the details are open at once. No automatic report to the operator (no telemetry). Built in story 6.1n. |

## UX decisions for epic 6.2 (2026-12-01, story 6.2m)

| Topic | Decision |
|---|---|
| Hover and pressed feedback (WEB-15) | Every button of the website and the admin area reacts to the pointer and to a press, the navigation links (tab bar, top navigation, admin menu) and the buttons of the waiting page included (decided 2026-12-01); the buttons over the game (game bar, bubbles, cards) and buttons that look like text links stay as they are. A filled button (`.btn`, a chosen chip) gets lighter under the pointer and darker when pressed; a light button (soft, chip, icon button, switch) gets darker; a transparent one (ghost, danger, tabs, navigation) gets a tint of its own text colour, and tabs show the darker text. Figure tiles and swatches darken their border under the pointer. The shades are mixed from the theme's colours, so they follow every event's theme. Hover only on devices that have one (`hover: hover`), pressed on every device; a disabled button shows neither. Pressed also moves a little (buttons 1 px down, chips, icon buttons and tiles shrink slightly); with `prefers-reduced-motion` only the shade changes. The hold button gets the shade but does not move: its growing fill is the feedback, and a move under a resting mouse could count as leaving it, which cancels the hold. Reviewed in the mock by the project owner (2026-12-01). |

## UX decisions for epic 6.4 (2026-12-02, story 6.4b)

| Q | Topic | Decision |
|---|---|---|
| 72 | Limits of the quest editor | At most 20 quests, 10 stages per quest, 20 tasks per stage and 20 NPCs with stage dialogues per quest (the columns of the dialogue table); the editor says so when a limit is reached (QST-01). |
| 73 | A dialogue a quest stage shows | It cannot be deleted, like a dialogue an object shows: the message names the objects and the quests with their stage, and «Verwendet von» of the dialogue lists the quests too (14.4). |
| 74 | Completions of a quest | The admin sees how many guests completed a quest, in the list of quests («von 12 Gästen abgeschlossen») and in the editor's header. |
| 75 | Hold to steer: look and values (story 6.4m, **proposed, to be confirmed by the project owner**) | **Mouse:** a press released within 250 ms and moved less than 10 px is a click; longer or further, the figure walks toward the pointer at its normal speed, no target marker, dead zone 12 px around the figure; release, the pointer leaving the game, cancel or a lost focus stop it. **Touch:** a long tap (300 ms) or a drag (10 px) shows a joystick centred where the finger went down: ring 120 px, knob 48 px, the look of the game boxes (GAME-14: translucent dark `rgba(18,18,18,.45)` with a white 2 px border and blur; the knob a lighter white at 80 %); it fades in and out in 120 ms (not with reduced motion); the knob follows the finger and stays on the ring beyond it; dead zone 12 px of knob travel; a short tap stays tap-to-move. The screen `game` has the states «Steuern mit der Maus» and «Joystick», which play it in a loop; in every state it is live. |

## UX decisions for epic 6.5 (2026-12-08, story 6.5b; Q76 – Q88 decided 2026-12-08)

Screens: RSVP 1 – 3 and the summary, First entry 1 and 2, Game world, Start page and Profile. The mock shows the decided texts (Q79). Decisions 1 – 5 of the epic (`spec/backlog/epics/epic-6.5-feedback-and-fixes.md`) are the basis.

| Q | Topic | Decision or proposal |
|---|---|---|
| 76 | Where «Später» is remembered | **Per account** (decided 2026-12-08): a field on the account, set by «Später» and cleared by the answer, so a second device or a new login does not ask again. The badge (Q78) shows only for a guest who chose «Später», while the RSVP is open and unanswered; the answer and the deadline (Q77) remove it, and a guest who never chose «Später» gets no badge. **Changed 2026-12-09 (story 6.5l, the project owner):** «Später» is still stored, but it no longer decides the reminder: the «!» on the title (Q78) shows for every unanswered guest while the RSVP is open. |
| 77 | Does the reminder disappear after the deadline? | **Yes** (decided 2026-12-08): after the deadline the RSVP is closed (RSVP-04), so the badge and the start-page card are gone. |
| 78 | Where the badge sits | **Changed 2026-12-08** (the proposal was the tab «Mehr»): in the **top bar of the website** (a round letter button with a red badge «1», phone and desktop, on every page) and in the **top bar of the game** (a round button left of the speaker button, with the same badge). A tap opens the RSVP (an overlay in the game). The badge wiggles for a moment every 30 seconds. No badge on «Mehr», no row «Anmeldung» in «Mehr». The game's bar has the event's name, the speaker button and «Webseite» (GAME-14), so the new button is the fourth element there; «Webseite» leaves the game and so does not carry the badge. **Changed 2026-12-09 (story 6.5l, the project owner, after trying it):** the top bar has no room for the button and the letter misleads, so there is **no badge button any more**. The **event's name itself** (the site's title in the website's header and in the game's bar) gets a small red round badge «!» (like the former «1»), shakes briefly every **15** seconds (not with reduced motion, Q81) and is clickable: in the website a link to the RSVP, in the game it opens the overlay. It must not look like a button: it keeps its place, size, font and colours, only a slight outline (1 px, translucent, rounded) shows that it can be pressed. It shows for **every** unanswered guest while the RSVP is open (Q76) and is plain text otherwise; the closed platform's waiting page has none (it has «Jetzt anmelden»). |
| 79 | Titles and help texts | **Decided 2026-12-08 by the project owner:** the texts in the table below («Titles and help texts»), written by the project owner (the proposed variants A and B are dropped). |
| 80 | The summary | **Changed 2026-12-08:** no ×, no «Später»; the button **«Fertig»** leads to the start. The summary is shown **once**, at the end of the RSVP. Afterwards the guest sees the answer in a new section **«Deine Anmeldung»** of the profile (the same content as the summary): «Ändern» opens the wizard at step 1 while the RSVP is open; after the deadline the section is read-only with the hint to contact the hosts. A guest who has not answered sees «Jetzt anmelden». The start page's «Ansehen oder ändern» leads to this section. «Später» is in the footer of step 1 only (Q86). In admin mode (the wizard opened from Anmeldungen) the summary keeps «Ändern» next to «Fertig», as the admin has no profile section for the guest (decided 2026-12-08, the project owner). |
| 81 | Reduced motion | **Decided 2026-12-08:** with prefers-reduced-motion the badge does not wiggle (it stays red and visible). Since 2026-12-09 (story 6.5l) the title with the «!» does not shake. |
| 82 | Where does /rsvp, or the «Anmeldung» entry of the closed platform's navigation, lead for a guest who has answered? | **Decided 2026-12-08:** to the section «Deine Anmeldung» of the profile (as drawn for the start page's link and the waiting page's «Anmeldung ändern»). A guest who has not answered gets the wizard. |
| 83 | Where does «Fertig» lead when the wizard was opened from «Ändern» in the profile? | **Decided 2026-12-08:** back to the profile section. After the very first answer (redeem, waiting page) it leads to the start (RSVP-24). |
| 84 | The RSVP in the game | **Changed 2026-12-08 (wider than the question):** the first entry has **no RSVP step** and never opens the RSVP by itself, whatever the guest did (every unanswered guest saw the wizard after redeeming, RSVP-24). It is always «Wie siehst du aus?» and «Sag hallo», progress 2 steps (GAME-13 changes in story 6.5d). The RSVP overlay stays: the badge in the top bar and an object whose action is the RSVP page (the mailbox) open it, the guest stays in the game, «Später» (footer of step 1) closes it without an answer, and the summary's «Fertig» closes it. The overlay keeps its own × over the page (decided 2026-12-08, the project owner): it closes the overlay from every step, like any page in the game, and stores nothing (it does not count as «Später»); the mock draws it. |
| 85 | The game's top bar on a phone | **Decided 2026-12-08 (differently from the proposal of two lines):** the speaker (mute) button moves to the right, **below «Webseite»**, right-aligned. The badge button takes the place where the speaker button was, left of «Webseite». The event name keeps its one line and style (20 px); in the mock it no longer truncates on a phone. Drawn in every game state. **Changed 2026-12-09 (story 6.5l, the project owner):** both moves are undone. The badge button is gone (Q78) and the speaker button is **back left of «Webseite»**, in one row, as before story 6.5d; the reminder is the «!» on the event's name. |
| 86 | Where «Später» sits | **Decided 2026-12-08:** in the **footer of step 1**, on the left as a secondary button where «Zurück» sits on steps 2 and 3, with «Weiter» on the right; both modes of step 1 and the game's RSVP overlay. **The wizard's header has no button on any step** (no ×, no «Später»). Steps 2 and 3 have only «Zurück» and «Weiter» / «Antwort senden»; a guest who has started goes back to step 1 to leave; the summary has «Fertig». Why: the footer is where the thumb is, an × reads as cancel (as if the answer were lost), and the footer matches «Zurück» on steps 2 and 3. |
| 87 | Contact information after the RSVP | **Decided 2026-12-08:** the admin enters it as Markdown (at most 2000 characters, sanitised like every Markdown, SEC-05) in a new field «Kontakt nach der Anmeldung» of the card «Anmeldung» in the RSVP settings (with the deadline and «Pro Programmpunkt zusagen»). Guests see it under the summary and in the profile section «Deine Anmeldung» (Q80), also after the deadline, where the read-only hint points to it. Empty (the default) shows nothing. A new requirement (RSVP-25), built in story 6.5c. |
| 88 | Where the short text of step 1 is used | **Decided 2026-12-08:** only in the game's RSVP overlay: «Bitte teile uns sobald wie möglich mit, ob du mit uns feiern kannst.» without the deadline line. The website, the RSVP after redeeming and the admin mode show the full text. |
| 89 | The invitation's title next to «Ja» / «Nein» | **Decided 2026-12-09 (story 6.5l):** Einstellungen › Anmeldung has the optional field «Einladungstitel» (one line, at most 80 characters; empty: the site's name). In the global mode (one answer for all program items) step 1 shows the title in bold next to «Ja» / «Nein» for the guest and each accompanying person, the program items muted below it. The summary and the profile's «Deine Anmeldung» show, per person, the title in bold with the program items muted below it and the tag «Dabei» / «Nicht dabei», instead of the program items one by one; the person's name stands above it when companions are listed. The per-item mode is unchanged. |

**The reminder as drawn:** «Später» (a secondary button in the footer of step 1, Q86; the header has no button) leaves the RSVP without an answer and is stored per account (Q76). The first entry has two steps and never opens the RSVP (Q84). **The badge** (website and game, tappable, wiggling every 30 seconds) showed **only for a guest who chose «Später»**, while the RSVP is open and unanswered; the answer and the deadline remove it. **Changed 2026-12-09 (story 6.5l):** the reminder is now the red «!» on the event's name (Q78), shaking every 15 seconds, for **every** unanswered guest while the RSVP is open; «Später» is stored but does not decide it, and the migration's marking changes nothing the guest sees. **The card** «Deine Anmeldung · Offen» on the start page (with «Jetzt anmelden») shows for **every** unanswered guest while the RSVP is open, whether or not they chose «Später»; it is the way in for everyone. Step 1 lists the program items by name only (decision 2). The profile has the section «Deine Anmeldung» (states of «Profile»: default, «Anmeldefrist vorbei»).

**Titles and help texts (Q79, decided 2026-12-08 by the project owner).** German, du-form, Swiss spelling. `{name}` is the guest's first name, `{date}` the deadline in the usual date format («1. Mai 2027»).

| Screen | Title | Help text |
|---|---|---|
| RSVP 1, both modes (one answer for all, and per program item) | **Feierst du mit uns, {name}?** | Full (website, RSVP after redeeming, admin mode): «Bitte teile uns sobald wie möglich mit, ob du mit uns feiern kannst. Das hilft uns bei der Planung.» With a deadline it goes on «Die Anmeldung ist bis am {date} möglich.» (replaces «Du kannst deine Antwort bis … ändern.»). Short (the game's RSVP overlay, Q88): «Bitte teile uns sobald wie möglich mit, ob du mit uns feiern kannst.», no deadline line. |
| RSVP 2 | Essen & Allergien (unchanged) | «Damit wir kulinarisch bestens für dich sorgen können, gib uns bitte deine Präferenzen an.» |
| RSVP 3 | Sonstiges (unchanged) | «Hier ist Platz für alles, was du uns noch mitteilen möchtest.» Under the heading «Begleitpersonen», muted: «Bitte melde zusätzliche Personen an, die dich begleiten und keine eigene Einladung erhalten haben, z. B. Partner/in oder Kind(er).» |
| Summary | (unchanged) | Below the answer: the contact information from the RSVP settings (Q87). |
| First entry 1 (avatar step) | **Figur auswählen** (was «Wie siehst du aus?») | «Wähle die Figur aus, die dich in der Erlebniswelt repräsentiert.» (one text for both stages of the editor; replaces `avatar.hintKind` and `avatar.hintFigure`) |
| First entry 2 | Sag hallo (unchanged) | «Wenn andere Gäste deiner Figur in der Erlebniswelt begegnen, sehen sie eine Sprechblase mit deinem Gruss. Für maximalen Spass, füg doch bitte ein Foto von dir hinzu. Ausserhalb der Festgesellschaft wird das Foto niemand sehen, versprochen. Das gibt den anderen Gästen zudem eine Chance, dich bereits im Vorfeld ein kleines bisschen kennenzulernen.» («Festgesellschaft», not «Hochzeitsgesellschaft», so the text fits other events too, decided 2026-12-08.) |

Texts before epic 6.5: «Bist du dabei, {name}?» with «Sag uns für jeden Programmpunkt, ob du kommst.» / «Sag uns, ob du kommst. Du bist zu allen unten genannten Programmpunkten eingeladen.» (`rsvp.greeting`, `rsvp.intro`, `rsvp.introOnce`); «Sonstiges» without a help text; «Wie siehst du aus?» with «Danach wählen wir gleich eine passende Figur für dich aus.» / «Wähle deine Figur für die Erlebniswelt.»; «Sag hallo» with «Andere Gäste sehen diese Sprechblase, wenn sie deiner Figur in der Erlebniswelt begegnen.» (`profileCard.text`).

## UX decisions for epic 7, story 7c (2026-12-10; proposed, to be confirmed by the project owner)

Screen: admin page «Minispiele» (mock `admin-minigames`).

| Topic | Decision or proposal |
|---|---|
| Where | A page of its own in the admin navigation, after «Erlebniswelt» (admins only), not a tab: an event has several games and the page is richer than the importers of the world and the theme (sw-architecture.md 4.7). |
| Import | One card at the top with «Paket importieren» and the findings of a refused package; the list below stays as it was. A new game is added switched off. |
| Card of a game | Thumbnail, name, id and version, the tag and the switch «Aktiv», the description, the facts of the manifest, the statistics (the guests who played and their attempts, then per variant the guests who completed it, with plural forms; story 7e), the objects of the world that use it and the warnings of the import. |
| Removing | The hold-button «Entfernen», as for every deletion; its hint says that results and progress stay hidden. |
| Testen | «Testen» left of «Entfernen» (story 7d, in the mock since story 7e), with its hint; disabled while the feature «Minispiele» is off. |
| Too large | An upload above 20 MB says «Das Paket ist grösser als 20 MB.» (story 7e; the world and the theme name their own limits). |

## UX decisions for epic 7, story 7d (2026-12-11)

Screen: «Game world», state «Minispiel starten (Bestätigung)» (mock `game`).

| Topic | Decision or proposal |
|---|---|
| The box | The guest dialogue's box at the bottom of the game (white, dark outline, the same width), with the game's thumbnail on the left (160 × 160, a grey square with the first letter when the game has none), the name in bold, the description and the hint «Das Spiel öffnet sich im Vollbild.» On a phone the thumbnail stands above the text. |
| Buttons | «Abbrechen» (light) and «Spielen» (dark), each at least 44 px high, under the text. «Spielen» is the only way to start; a tap on the dialogue's text or on the thumbnail does nothing. |
| Leaving it | «Abbrechen», Escape or a tap beside the box close it; the figure was held and walks on, and the world was never touched. Enter and Space press the button that has the focus; the focus starts on «Spielen». |
| The game behind | It goes on (guests wander, the sound stays), the player's figure waits, as in the guest dialogue; the world is torn down only once «Spielen» is pressed. |
| Tapping the object | The same box opens for the object's label, an NPC's tap and the arrival at it; a second tap while it is open does nothing. |
| A game that is gone (story 7e) | The box asks the server for the game again; a game switched off or removed since the world loaded is not started, and the hint becomes «Dieses Spiel ist gerade nicht verfügbar.»; «Spielen» does nothing more, «Abbrechen» closes. |
| A game that does not load (story 7e) | The platform has no close button over a game; only when the game's SDK has not greeted within 10 s does the overlay show «Das Spiel lädt nicht.» and «Zurück» in its middle (until story 7.1b «Zurück zur Welt»; «Zurück» fits the website's start too). In the mock, «Spielen» shows a stand-in for the running game with the game's own close button. |

## UX decisions for epic 7.1, story 7.1b (2026-12-11)

Screens: «Spiele & Ranglisten» (mock `highscores`, fixed in this story), the start page (mock `home`, the event-day card «Paar-Quiz» removed) and «Minispiele» (mock `admin-minigames`, the reset).

| Topic | Decision |
|---|---|
| Where | «Spiele & Ranglisten» at `/games`, an entry in «Mehr» after «Wo sitze ich?», shown while the feature «Minispiele» is on and the guest may enter the game world (MAP-19). Without them the entry is missing and the address leads to «Mehr». |
| Choosing | With several active games, chips of the games on top; the card of the selected game shows the chips of its variants under its `variantLabel`. A game without variants has no variant chips. |
| Leaderboard | The top 10 of the selected variant, the guest's own row highlighted; when the guest is not among them, a row «…» and then the guest's own row. The column is named by the score type: Zeit, Punkte, Distanz, Züge. Empty: «Noch niemand hat ein Ergebnis.» |
| Locked variant | Greyed chip with a lock, still selectable; under the chips the line «Freigeschaltet, wenn du … geschafft hast.» with the names of the variants it requires; the leaderboard is shown. |
| «Deine Bestleistung» | Follows the selected variant: the best and the rank («1:52.30 · Rang 14»), the attempts in it («4 Versuche in «Mittel»»); without a result «Noch kein Ergebnis». «Jetzt spielen» opens the game full screen, without the confirmation of the game world; closing it returns to the page, which reads the rankings again. |
| Without ranking | A game with ranking `none`: per variant «Geschafft von N Personen» (every member counts, whatever the role) and the tag «Geschafft» or «Noch nicht»; a locked variant is greyed with the lock and the line «Freigeschaltet, wenn du … geschafft hast.»; the card says how many variants the guest completed. |
| Nothing live | No treasure hunt (epic 10), no «live» mark: the page is read when it opens and after a game. |
| No games | «Gerade gibt es keine Spiele. Schau später wieder vorbei.» |
| Reset (admin) | In the card of a game with results: «Ergebnisse zurücksetzen», a select of the people with attempts or saved progress in it and the hold-button «Zurücksetzen», as for every deletion. Achievements stay. |

## UX decisions for epic 7.1, story 7.1c (2026-12-11)

Screens: «Erfolge» (mock `admin-achievements`), «Spiele & Ranglisten» (mock `highscores`) and the game (mock `game`, state «Erfolg freigeschaltet»).

| Topic | Decision |
|---|---|
| Choosing the trigger | The one select of the editor, as for sets and quests: per imported game (also a switched-off one) «Minispiel geschafft: <Spiel> (<variantLabel>: <Variante>)» for each variant, then «… (<variantLabel>: beliebig)» and «… (<variantLabel>: alle)»; a game without variants has the one entry «Minispiel geschafft: <Spiel>». A target already used by another achievement is greyed out with its title, as before. |
| Missing | A removed game or a dropped variant: «Auslöser fehlt», hidden from guests, as for a missing set or quest. A switched-off game is not missing. |
| The card | The card «Erfolg freigeschaltet» of the game, unchanged, when the minigame has closed: in the world after it has loaded again, on «Spiele & Ranglisten» over the dimmed page; its link opens the profile at «Erfolge». |

## UX decisions for epic 7.2, story 7.2a (2026-12-11)

Screens: «Game world» (bar), «Profile» (state «Konto mit admin oder staff»), Erlebniswelt › Dialoge (list, «Dialog bearbeiten», «Neuer Dialog»), «Erfolge» (state «Erfolg bearbeiten: Gäste kennengelernt»), RSVP summary, «Sag hallo».

| Topic | Decision |
|---|---|
| Game bar | Right side: a column, right-aligned. The top row is the Info button (a square box with the Lucide icon `info`, accessible name «Info») left of «Webseite»; the speaker button is below «Webseite». Both square boxes have the look of the speaker button (GAME-14, GAME-48): translucent dark background, white border, 12 px radius. The Info button shows only when the admin picked a welcome dialogue (GAME-17; the mock always shows it) and opens that dialogue again, at any time and as often as wanted, in the dialogue box; a tap, Enter, Space or Escape closes it. |
| Switch «Meine Figur in der Welt zeigen» | A settings row in the card «Figur» of the profile (label, a line of explanation, the switch), on by default, shown only to accounts with `admin` or `staff`, with or without `vip` (changed 2026-12-11 by the project owner; first `admin` and `vip`). Off: other guests do not see the account's own figure; the accompanying persons stay, as do the seating plan, the table finder and the guest list. The card «Figur» is shown only while a world is active, so the switch is too; the switch waits while a save runs, and a setting that cannot be read shows an error in its place (story 7.2j). |
| Dialogue Kennung | «Neuer Dialog» has the field «Kennung» next to the figure's name, filled from the name as a suggestion (`pfarrer-keller`) that follows the name until it is edited by hand. The editor has the same field, editable; hint: only `a–z 0–9 -`, unique; a new Kennung follows into the assignments and the quest stages, a Tiled preset that names the old one then points to nothing, and the change is logged. The page title of the editor shows the figure's name and, as a small tag, the Kennung. |
| Dialogue Kennung, error | State «Neuer Dialog: Kennung vergeben»: a Kennung that is taken (or breaks the rules) is refused on saving; the field is outlined red and the message «Diese Kennung ist schon vergeben.» stands under it instead of the hint (CNT-12; added story 7.2e). |
| Dialogue list | Each row shows the figure's name with the Kennung as a tag beside it, then lines and use, so that several dialogues of one figure can be told apart. |
| RSVP summary | One title for accepted and declined: «Danke, {name}! Wir haben deine Antwort erhalten.»; under it «Änderbar bis {date}.» (no «in deinem Profil»). The mock never had a title for declining. |
| «Sag hallo» | Only «Los geht's»; no «Überspringen» (it did the same). |
| Achievements: «Gäste kennengelernt» | A trigger of its own in the one select, after the sets, quests and minigames; choosing it shows the field «Anzahl Gäste» (1 to 100, default 10) under the select. Several achievements may use the trigger with different numbers. The list shows it as «Gäste kennengelernt: 10». |
| Achievements: «Gäste kennengelernt», guest side (story 7.2h) | The card «Erfolg freigeschaltet» (ACH-04) appears when the guest dialogue that reaches the number is closed (screen «Game world», state «Erfolg nach Gäste-Dialog»). No progress anywhere: a locked achievement shows its hint only (profile, «Gesellig»), decided 2026-12-11 (decision 11). |
| Achievements: reset of the guests met (story 7.2h) | Page «Erfolge», a card «Gäste kennengelernt zurücksetzen» below the list while an achievement uses the trigger: a person picker (with how many guests each has met) and a hold-to-confirm button, as the reset of results on «Minispiele» (MG-26). It locks the achievements «Gäste kennengelernt» again (as QST-07), other achievements stay (ACH-09, decision 11). |

## UX decisions for epic 7.3, story 7.3a (2026-12-13)

Screens: «Game world» (bar; states «Neues in den Entdeckungen: Diamant am Knopf», «Entdeckungen: noch nichts», «Entdeckungen: mit Einträgen», «Sammelobjekt gefunden (Toast)»), «Game world: import & objects» (state «Quests», stage card), «Minispiele» (mock `highscores`, renamed from «Spiele & Ranglisten»; the older sections above still use the old name). The numbers are the decisions of [epic 7.3](../backlog/epics/epic-7.3-discoveries-and-fine-tuning.md).

| Topic | Decision |
|---|---|
| Button «Entdeckungen» (decisions 2, 3) | A square box with the Lucide icon `scroll-text`, accessible name and title «Entdeckungen», in the look of the speaker button (GAME-14, GAME-48), always shown. The right column of the bar now has two rows: Info and «Webseite» on top, below them «Entdeckungen» left of the speaker button. It opens the log; the website has no log. |
| The golden diamond (decision 4) | State «Neues in den Entdeckungen»: the button carries a small golden diamond at its corner (a 10 × 10 px square turned by 45°, gold gradient, dark outline, soft glow; 3 px beyond the top and right edges of the button, confirmed by the project owner) and **does not shake**; in the open log the same diamond stands before the title of every new line (here «Die verlorenen Ringe» and «Muscheln»). Opening the log takes the diamond off the button; closing it marks the lines read, so they show no diamond at the next opening, until the next change. A change is a new entry, a find in a set, a quest's stage moving on, a quest or set completed; not a reset or an edit by the admin. The time the log was last closed is stored per account on the server. **Changed twice on 2026-12-13 by the project owner:** first a red round «!» that shook every 15 seconds like the RSVP reminder, for the very first entry only; then the «!» on every change until the log was opened. |
| Log panel (decisions 5 – 7) | A panel «Entdeckungen» over the paused game in the box of the NPC dialogues (same width, border and shadow), below the game bar so that the buttons stay reachable, with a close × at the top right; the list scrolls when it is long. The × and Escape close it, and so does a tap beside the box; Enter and Space do not, so that they can scroll. Recommended: like the dialogue box, so that phone and desktop work alike. |
| Log, empty | «Noch nichts entdeckt – sieh dich in der Welt um!» with the `scroll-text` icon. |
| Log, entries | Open quests first (the admin’s order), then open sets (the order of `collectibles.json`), then the completed quests and sets with a green check mark. A quest row: its optional icon (see «Icons in the log»), the title, the hint of the current stage (no line when empty), a progress bar of the stages done and «x von y Stufen geschafft». A set row: its optional icon, its label, a bar and «x von y gefunden». A completed quest shows «Abgeschlossen» instead of the hint; completed entries stay. The tasks are not listed. |
| Pickup toast (decision 8) | A box in the look of the game bar: the set’s label in bold, the muted text «Sammelobjekt gefunden» and a white badge «x von y gefunden». **Changed 2026-12-13 (the project owner, after the mock):** it appears at the moment of the pickup in the lower part of the view, in the middle, below the item, whose picture flies to the middle of the screen (GAME-47); when the item bursts, the toast fades out over 1 s, slower than the item, to give time to read, and is gone when the card «Erfolg freigeschaltet» (ACH-04) appears. With reduced motion it appears at the find and disappears after 2.6 s without a fade. A new find replaces an open toast. It does not pause the game and takes no taps. The toast is shown once the server has taken the find (usually during the flight); a find still queued offline shows none, and an answer that comes after the burst shows the toast already fading (review of epic 7.3). (Before: at the top below the bar, 3 seconds, after the pickup animation.) |
| Stage hint (decision 6) | Stage card of the quest editor, under the tasks: the field «Hinweis für Gäste», a text area of 2 rows, plain text, at most 200 characters, optional; help line «Erscheint in den Entdeckungen der Gäste, solange diese Stufe dran ist. Nur Text, höchstens 200 Zeichen. Leer: kein Hinweis.» One per stage, not per task. Recommended. |
| Page «Minispiele» (decision 9) | «Spiele & Ranglisten» is renamed «Minispiele» in the page title and in «Mehr» (the card «Erfolg freigeschaltet» has no link text with the name; it links to the profile). |
| Entry «Erlebniswelt» (decision 10) | First on the page, above the chips and the games: a card with a short text and a leaderboard like a game’s (columns «#», «Name», «Entdeckungen»; the guest’s own row highlighted; guests with score 0 are not listed; a tie goes to who reached the score first), and beside it a card «Dein Stand» with «Deine abgeschlossenen Entdeckungen: n» and the button «In die Erlebniswelt» (opens the game). No total and no names of quests or sets. A world without quests and sets has no entry (state «Ohne Quests und Sets»). Recommended. |

Added after the project owner's review (2026-12-13, decisions 11 and 12):

| Topic | Decision |
|---|---|
| Icons in the log (decision 11) | Optional uploads of the admin, one per quest and one per set; they are not the achievements' pictures and the set's `icon` of `collectibles.json` is not used. An entry without an icon shows none: no placeholder, the text starts at the left edge. This replaces the `scroll-text` icon on quest rows and the set's package icon; `scroll-text` stays only on the game bar button and the picture of the empty log. The mock shows sample icons (compass, flower, crab) that no achievement uses, and quests and sets without one. |
| Hidden discoveries (decision 12) | A muted, small, italic line at the bottom of the panel, below a thin rule, centred and not an entry: «Es gibt noch X versteckte Entdeckungen», «Es gibt noch 1 versteckte Entdeckung» for one. X counts the quests and sets that have not appeared in the log yet; the line shows while X > 0, also in the empty log (state «Entdeckungen: noch nichts»: 7), and is gone once everything has appeared (state «Entdeckungen: alles erschienen», even with entries still open). The website shows no total. |
| Icon upload, quest editor | A card «Icon im Entdeckungen-Log» between «Beginn» and «Stufen»: a 48 px preview (or «kein Bild»), the help «Optional. PNG, höchstens 128 × 128 Pixel. Erscheint bei dieser Quest im Entdeckungen-Log der Gäste; ohne Bild zeigt der Eintrag keins. Nicht das Bild eines Erfolgs.», «Bild hochladen» or «Bild ersetzen», and «Entfernen» when there is one. |
| Icon upload, unsaved quest | A new quest that is not saved yet shows the card too, with the upload disabled and the help «Speichere die Quest zuerst; danach kannst du hier ein Bild hochladen.» (accepted in the review of epic 7.3; the mock shows a saved quest). |
| Icon upload, Sammelobjekte | A card «Icons im Entdeckungen-Log» above the finds table: a row per set (Ringe without an icon, Muscheln with one) with the same buttons; help «Optional, je Set: PNG, höchstens 128 × 128 Pixel. Erscheint beim Set im Entdeckungen-Log der Gäste; ohne Bild zeigt der Eintrag keins. Das Bild des Sets im Weltpaket wird dort nicht verwendet.» |
| Toast | Unchanged: no icon (title, muted text, badge). |

Added after a second remark of the project owner (2026-12-13, decision 13):

| Topic | Decision |
|---|---|
| Game bar, right column | «Webseite» stays on top; below it one row, right-aligned, in this order: Info (only when a welcome dialogue exists), «Entdeckungen», the speaker button (this replaces the two rows of «Button «Entdeckungen»» above and the Info place of story 7.2a). When «Webseite» is narrower than that row it stretches to the row's full width (two or three buttons); when it is wider it keeps its own width. The same in every copy of the bar (all states of «Game world», the loading screen). State «Ohne Willkommensdialog» shows the bar with two buttons below and «Webseite» spanning both. |

## UX decisions for epic 7.4, story 7.4a (2026-12-13)

Screens: «Game world» (states «Entdeckungen: alle Einträge (mit, ohne Fortschritt, abgeschlossen)», «Entdeckungen: Welt ohne Quests und Sets», «Sammelobjekt gefunden (Toast)», «Toast: Set ausgeblendet, Teil einer Quest», «Toast: Set ausgeblendet, ohne Quest»), «Game world: import & objects» (states «Quests» and the quest editor, «Sammelobjekte»). The numbers are the decisions and answers of [epic 7.4](../backlog/epics/epic-7.4-discoveries-feedback.md); they replace the log and toast rows of the section for story 7.3a (stages bar, «versteckte» line, dark fading toast). The numbering of questions (Q…) is not continued: no open question was left.

| Topic | Decision |
|---|---|
| Log, order (decision 6) | Three groups in one list, without headings: entries with progress (open quests in the admin's order, then open sets in the order of `collectibles.json`), entries without progress (same order), completed entries with a green check mark. An entry without progress has no diamond; the diamond rule is unchanged otherwise. |
| Log, quest with progress (decision 3) | Icon (optional), title, the hint of the current stage (no line when empty), a bar of the tasks done of the current stage and, under it, «x von y erledigt» (e.g. «1 von 3 erledigt»); no stage number, no «Stufe» anywhere. A completed quest: «Abgeschlossen» in place of hint and bar text, full green bar, check mark. |
| Log, quest without progress (answer 1) | With a start (QST-06): icon, title, start hint, **no bar and no text line** («Der verschwundene Brautstrauss»). Without a start: icon, title, start hint, bar at 0 and «0 von y erledigt» («Alle Figuren begrüssen»). Both show no line for an empty start hint. |
| Log, set (answer 2) | Icon (optional), title, hint (no line when empty) while the set is not complete, bar and «x von y gefunden», also «0 von y gefunden» before the first find; a complete set shows no hint, a full green bar and a check mark. |
| Log, hidden line (decision 4) | «Es gibt noch X versteckte Entdeckungen» is gone, and with it the state «Entdeckungen: alles erschienen». The empty log («Noch nichts entdeckt – sieh dich in der Welt um!») remains only for a world without quests and sets in the log (state «Entdeckungen: Welt ohne Quests und Sets»). |
| Pickup toast, look (decision 10, answer 5) | A speech-bubble box without a tail: white `#fff`, text `#000`, border 2 px `#222`, radius 12 px, hard shadow `3px 3px 0 rgba(0,0,0,0.25)` and the font of the bubbles (system-ui, 14 px base). Width `min(100% − 24px, 380px)`, padding 14 × 18 px, centred, bottom at 16 % of the view (below the flying item, which is 64 px, at the middle). The title is 21 px bold (the old one was 15 px: about twice the area), the muted line 14 px `#6a6a64`, the badge a dark pill (`#222`, white text 13 px bold, padding 3 × 12 px; it was white on dark). The icon box on the left is 56 × 56 px (radius 12, like the log's icon box, the icon 36 px), shown only when there is an icon; without one the text starts at the left. |
| Pickup toast, content (decision 9) | Set shown in the discoveries: the set's icon, the set's title (MAP-40), «Sammelobjekt gefunden», badge «x von y gefunden». Set left out (MAP-42) with the item part of a quest: the quest's icon and title, badge «x von y erledigt» of the tasks of the stage the find counted for, after the find («y von y erledigt» when the find finished that stage; «Abgeschlossen» when the find completed the quest; GAME-60, review of epic 7.4), no «Sammelobjekt gefunden». Set left out without a quest: the set's title (and icon if it has one), «Sammelobjekt gefunden», no badge. |
| Pickup toast, closing (decision 10, answer 3; changed in the review of epic 7.4) | It shows 5 seconds from when it shows, then fades out over 1 second and is gone. A tap on it closes it at once; it is a button, so Tab reaches it and Enter or Space close it, and Escape closes it while it shows; a new find replaces it. A tap beside it goes to the game; it does not pause the game and does not block walking (in the mock the toast takes the tap itself, the rest of the game keeps working). While the game is paused or a guest dialogue is open it is hidden, and its time runs on. With reduced motion the same, without the fade. The mock does not draw a close mark. (Before the review: at least 3 seconds, then until a tap; a tap in the first 3 seconds did nothing. A guest who did not tap kept the toast, and a waiting card, for good.) |
| Toast and card (answer 4) | The card «Erfolg freigeschaltet» (ACH-04) waits until the toast is gone (by itself, a tap or a new find) and then appears; shown as a note in the mock (state «Erfolg freigeschaltet» is the card itself). |
| Quest editor: «Start-Hinweis» (QST-10) | In the card of the title, under «Titel»: a text area of 2 rows, `maxlength` 200, placeholder «Optional, z. B. Der Bräutigam wirkt bedrückt. Sprich mit ihm.», help «Erscheint in den Entdeckungen der Gäste, solange die Quest noch keinen Fortschritt hat (mit Beginn durch ein Gespräch: bis zum Gespräch). Danach gilt der Hinweis der Stufe. Nur Text, höchstens 200 Zeichen. Leer: kein Hinweis.» Shown for quests with and without a start. The help of «Titel» now says «Gäste sehen den Titel in den Entdeckungen und beim Fund.» (it said guests do not see it, which stopped being true with epic 7.3). |
| Sammelobjekte: set card (MAP-39 – MAP-42) | The one card «Icons im Entdeckungen-Log» becomes one card per set above the finds table, under one help line. A card: the icon box and the title (or the package's label), «Im Weltpaket: {label}», the upload buttons; the field «Titel» (placeholder = the package's label, `maxlength` 60, help «Leer: «{label}» aus dem Weltpaket. Gäste sehen den Titel in den Entdeckungen und beim Fund. Nur Text, höchstens 60 Zeichen.»); the field «Hinweis für Gäste» (2 rows, `maxlength` 200, help «Erscheint in den Entdeckungen der Gäste, solange das Set nicht komplett ist, auch vor dem ersten Fund. Nur Text, höchstens 200 Zeichen. Leer: kein Hinweis.»); a settings row «In den Entdeckungen zeigen» with a switch (on by default) and a line of explanation: on «Das Set erscheint in den Entdeckungen und zählt in der Rangliste «Erlebniswelt».», off «Das Set erscheint nicht in den Entdeckungen und zählt nicht in der Rangliste «Erlebniswelt». Der Fund zeigt den Toast der Quest. Erfolg und Funde unten bleiben. Sinnvoll, wenn die Objekte zu einer Quest gehören.» The mock shows «Ringe» switched off (its items are part of the quest) and «Muscheln» with title, hint and the switch on. Each card has one button «Speichern» under the switch (decision 11): title, hint and switch are saved together; the icon upload and «Entfernen» save at once. The button is disabled while nothing is changed or while saving; «Gespeichert.» and an error line show beside and under it. The switch's accessible name carries the set's title («In den Entdeckungen zeigen: {title}»), so the switches of the cards are told apart. |
