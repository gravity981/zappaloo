# Zappaloo – Software Architecture and Implementation Concept

**Claim:** Tiny world. Big moments.

**Platform description:** A playful digital world for shared experiences and special occasions.

> **How to read this document.** The prose describes the concept and architecture. Binding requirements are listed in a **Requirements** table at the end of each topic section. Requirement IDs follow the scheme `<PREFIX>-<nn>` (see [README.md](README.md)); they are never renumbered or reused. Priorities: **Must** (mandatory for the first production event), **Should** (expected, may be deferred with good reason), **Could** (optional).

---

# Contents

- [1. Project Vision](#1-project-vision)
- [2. Core Concept and User Experience](#2-core-concept-and-user-experience)
  - [2.1 Two Ways In](#21-two-ways-in)
  - [2.2 Connection Between Website and Game World](#22-connection-between-website-and-game-world)
  - [2.3 Where the Value Lies](#23-where-the-value-lies)
- [3. Game World](#3-game-world)
  - [3.1 Top-Down Pixel-Art World](#31-top-down-pixel-art-world)
  - [3.2 Representation of the Real Venues](#32-representation-of-the-real-venues)
  - [3.3 No Real-Time Multiplayer](#33-no-real-time-multiplayer)
  - [3.4 Interactive Objects and NPCs](#34-interactive-objects-and-npcs)
  - [3.5 Entering the Game, Controls and Movement](#35-entering-the-game-controls-and-movement)
  - [3.6 Guest Presence and Seating](#36-guest-presence-and-seating)
  - [3.7 Treasure Hunt](#37-treasure-hunt)
  - [3.8 Requirements](#38-requirements)
  - [3.9 Achievements](#39-achievements)
  - [3.10 Quests](#310-quests)
- [4. Minigames and Central Result Management](#4-minigames-and-central-result-management)
  - [4.1 Minigame Package (format version 1)](#41-minigame-package-format-version-1)
  - [4.2 Running a Minigame](#42-running-a-minigame)
  - [4.3 Platform SDK (version 1)](#43-platform-sdk-version-1)
  - [4.4 Attempts, Results and Tamper Protection](#44-attempts-results-and-tamper-protection)
  - [4.5 Saved Progress (epic 7.1)](#45-saved-progress-epic-71)
  - [4.6 Highscores and Leaderboards (epic 7.1)](#46-highscores-and-leaderboards-epic-71)
  - [4.7 Importer and Overview ("Minispiele")](#47-importer-and-overview-minispiele)
  - [4.8 The Contract for the World Project](#48-the-contract-for-the-world-project)
  - [4.9 Requirements](#49-requirements)
- [5. Classic Website](#5-classic-website)
  - [5.1 Possible Pages and Content](#51-possible-pages-and-content)
  - [5.2 Responsive Design](#52-responsive-design)
  - [5.3 Language](#53-language)
  - [5.4 Event Screen](#54-event-screen)
  - [5.5 Now and Next](#55-now-and-next)
  - [5.6 Start Page (decided 2026-11-13, stage 4)](#56-start-page-decided-2026-11-13-stage-4)
  - [5.7 Requirements](#57-requirements)
- [6. Shared Content and Data Base](#6-shared-content-and-data-base)
  - [6.1 Requirements](#61-requirements)
  - [6.2 Content Model (decided 2026-11-13, stage 4)](#62-content-model-decided-2026-11-13-stage-4)
- [7. User Accounts, Avatars and RSVP](#7-user-accounts-avatars-and-rsvp)
  - [7.1 User Accounts](#71-user-accounts)
  - [7.2 Registration and Invitations](#72-registration-and-invitations)
  - [7.3 Avatar Editor](#73-avatar-editor)
  - [7.4 RSVP](#74-rsvp)
  - [7.5 Requirements](#75-requirements)
- [8. Roles and Permissions](#8-roles-and-permissions)
  - [8.1 VIP](#81-vip)
  - [8.2 Staff](#82-staff)
  - [8.3 Admin](#83-admin)
  - [8.4 Combining and Revoking Roles](#84-combining-and-revoking-roles)
  - [8.5 Platform Administration](#85-platform-administration)
  - [8.6 Requirements](#86-requirements)
- [9. VIP Invitation System](#9-vip-invitation-system)
  - [9.1 Properties of Personal Invitation Codes](#91-properties-of-personal-invitation-codes)
  - [9.2 Redeeming a Code](#92-redeeming-a-code)
  - [9.3 VIP Status After Redemption](#93-vip-status-after-redemption)
  - [9.4 VIP Assignment by an Admin](#94-vip-assignment-by-an-admin)
  - [9.5 Additional Persons](#95-additional-persons)
  - [9.6 Security](#96-security)
  - [9.7 Requirements](#97-requirements)
- [10. Sign-In and Anonymous Access](#10-sign-in-and-anonymous-access)
  - [10.1 Sign-In Required](#101-sign-in-required)
  - [10.2 No Self-Registration](#102-no-self-registration)
  - [10.3 Features That Add Data](#103-features-that-add-data)
  - [10.4 Opening the Platform](#104-opening-the-platform)
- [11. Access Control and Unlock Conditions](#11-access-control-and-unlock-conditions)
  - [11.1 Server-Side Enforcement](#111-server-side-enforcement)
  - [11.2 Requirements (Sections 10 and 11)](#112-requirements-sections-10-and-11)
- [12. Guest Groups](#12-guest-groups)
  - [12.1 Requirements](#121-requirements)
- [13. Contributions and Gallery](#13-contributions-and-gallery)
  - [13.1 QR Code Upload](#131-qr-code-upload)
  - [13.2 Upload Flow](#132-upload-flow)
  - [13.3 Anonymous and Signed-In Upload](#133-anonymous-and-signed-in-upload)
  - [13.4 Photo Security and Processing](#134-photo-security-and-processing)
  - [13.5 Photo Gallery and Publication](#135-photo-gallery-and-publication)
  - [13.6 Keepsakes](#136-keepsakes)
  - [13.7 Moderation](#137-moderation)
  - [13.8 Requirements](#138-requirements)
- [14. Map Editor: Tiled](#14-map-editor-tiled)
  - [14.1 Map Structure](#141-map-structure)
  - [14.2 Object Properties](#142-object-properties)
  - [14.3 Export and Import](#143-export-and-import)
  - [14.4 World Importer](#144-world-importer)
  - [14.5 Guest Access to Erlebniswelt](#145-guest-access-to-erlebniswelt)
  - [14.6 Requirements](#146-requirements)
- [15. Technology Stack](#15-technology-stack)
  - [15.1 Decision: TypeScript for the Backend](#151-decision-typescript-for-the-backend)
- [16. Frontend Architecture](#16-frontend-architecture)
- [17. Backend Architecture](#17-backend-architecture)
  - [17.1 Live Updates](#171-live-updates)
  - [17.2 API](#172-api)
- [18. Database and Data Model](#18-database-and-data-model)
  - [18.1 Event Reference](#181-event-reference)
  - [18.2 Requirements](#182-requirements)
- [19. Reusability and Event Configuration](#19-reusability-and-event-configuration)
  - [19.1 Basic Principle](#191-basic-principle)
  - [19.2 Event Files](#192-event-files)
  - [19.3 Event Data](#193-event-data)
  - [19.4 Configurability](#194-configurability)
  - [19.5 Installable App (PWA, decided 2026-11-11, stage 3.5)](#195-installable-app-pwa-decided-2026-11-11-stage-35)
  - [19.6 Footer: Copyright and License Notice (decided 2026-11-11, stage 3.5)](#196-footer-copyright-and-license-notice-decided-2026-11-11-stage-35)
  - [19.7 Theme Package (decided 2026-11-13, stage 4)](#197-theme-package-decided-2026-11-13-stage-4)
- [20. Installation and Operating Model](#20-installation-and-operating-model)
  - [20.1 Later Multi-Event Extension](#201-later-multi-event-extension)
  - [20.2 Requirements (Sections 19 and 20)](#202-requirements-sections-19-and-20)
- [21. Hosting and Server Infrastructure](#21-hosting-and-server-infrastructure)
  - [21.1 Host Prerequisites](#211-host-prerequisites)
  - [21.2 HTTPS](#212-https)
  - [21.3 Published Ports](#213-published-ports)
- [22. Docker and Deployment](#22-docker-and-deployment)
  - [22.1 Persistent Data](#221-persistent-data)
  - [22.2 Backups](#222-backups)
- [23. GitHub and CI/CD](#23-github-and-cicd)
  - [23.1 Version Scheme](#231-version-scheme)
  - [23.2 Branches and CI](#232-branches-and-ci)
  - [23.3 Release Workflow](#233-release-workflow)
  - [23.4 Environments](#234-environments)
  - [23.5 Deployment](#235-deployment)
  - [23.6 Version Information](#236-version-information)
  - [23.7 Rollback](#237-rollback)
  - [23.8 Command-Line Interface](#238-command-line-interface)
  - [23.9 Requirements (Sections 21–23)](#239-requirements-sections-2123)
- [24. Security and Privacy](#24-security-and-privacy)
  - [24.1 Requirements](#241-requirements)
- [25. Performance, Scaling and Tests](#25-performance-scaling-and-tests)
  - [25.1 Performance Measures](#251-performance-measures)
  - [25.2 Test Areas](#252-test-areas)
  - [25.3 Requirements](#253-requirements)
- [26. Proposed Project Structure](#26-proposed-project-structure)
- [27. Summary of Architecture Decisions](#27-summary-of-architecture-decisions)
- [28. Development Strategy and Order of Work](#28-development-strategy-and-order-of-work)
  - [Release 1 (early): Invitations and RSVP — Stages 1–3.5](#release-1-early-invitations-and-rsvp--stages-135)
  - [Stage 1 – Walking Skeleton and Deployment](#stage-1--walking-skeleton-and-deployment)
  - [Stage 2 – Accounts, Roles and Access](#stage-2--accounts-roles-and-access)
  - [Stage 3 – RSVP and Waiting Page](#stage-3--rsvp-and-waiting-page)
  - [Stage 3.5 – Installable App (completes Release 1)](#stage-35--installable-app-completes-release-1)
  - [Stage 4 – Content and Website](#stage-4--content-and-website)
  - [Stage 5 – Game World and World Importer](#stage-5--game-world-and-world-importer)
  - [Stage 6 – Living World](#stage-6--living-world)
  - [Stage 7 – Minigame Platform](#stage-7--minigame-platform)
  - [Stage 7.1 – Minigame Progress and Highscores](#stage-71--minigame-progress-and-highscores)
  - [Stage 8 – Opening Readiness](#stage-8--opening-readiness)
  - [Stage 9 – Contributions and Event Screen](#stage-9--contributions-and-event-screen)
  - [Stage 10 – Treasure Hunt](#stage-10--treasure-hunt)
  - [Stage 11 – Event Readiness](#stage-11--event-readiness)
  - [Stage 12 – After the Event](#stage-12--after-the-event)
  - [Event Operation and Follow-Up (not a development stage)](#event-operation-and-follow-up-not-a-development-stage)
- [29. Guiding Idea and Core Principles of Zappaloo](#29-guiding-idea-and-core-principles-of-zappaloo)
  - [Zappaloo accompanies an event before, during and after](#zappaloo-accompanies-an-event-before-during-and-after)
  - [One platform, many individual worlds](#one-platform-many-individual-worlds)
  - [Core principles](#core-principles)
- [30. Out of Scope for the First Version](#30-out-of-scope-for-the-first-version)

---

# 1. Project Vision

Zappaloo is a reusable digital event platform that combines an interactive pixel-art game world with a classic event website.

The platform is meant to do more than provide information about a wedding or another private occasion: it accompanies guests and hosts before, during and after the event.

Zappaloo consists of two connected experiences:

1. **Interactive pixel-art game world — the core:** once the hosts have opened the platform, guests land after sign-in in a digital representation of the event venues. They explore it with their own avatar, discover objects, NPCs, minigames and small surprises, and meet the figures of the other guests. A speech bubble with photo, greeting and "How I know the couple" helps them get to know each other.
2. **Classic website — always one click away:** all important information about the event is accessible in a clear, responsive way, also without the game world.

Both parts use the same central data and content base. Information therefore only needs to be maintained once and is available both on the website and in the game world.

Zappaloo serves both sides of an event:

- **Guests** get information, a playful world, help getting to know each other, and a way to share their moments at the event.
- **Hosts** get a guest list they can plan with — RSVP, menus, allergies, seating — and a keepsake book of their guests' messages to take with them.

Zappaloo aims to create an experience that goes beyond an ordinary event website: it informs, connects people, entertains and preserves shared memories.

---

# 2. Core Concept and User Experience

## 2.1 Two Ways In

The platform offers two ways in. **The game world is the core experience:** once the hosts have opened the platform (10.4), guests land in the game world after sign-in. The classic website is one click away and contains all information. Direct links, e.g. upload links or links in emails, open their target page directly.

**Pixel-art game world**
- Top-down perspective.
- Individually customisable avatars.
- Figures of all attending guests walking around.
- Several connected areas.
- Interactive objects, NPCs and information points.
- Minigames and easter eggs.
- Speech bubbles that help guests get to know each other.

**Classic website**
- Responsive layout for desktop, tablet and smartphone.
- Event information.
- Programme and schedule.
- Venues and directions.
- Parking and accommodation.
- FAQ and contact information.
- Snapshots (photos with optional caption), gallery and keepsake page.
- Further event-related content.

The website must remain fully usable for anyone who does not want to use the game world.

## 2.2 Connection Between Website and Game World

The website and the game world are not independent products.

They use the same event data. Information stored for an NPC in the game world, for example, can also appear on a classic information page.

Examples:
- An NPC explains the schedule of the day.
- The same information is available on the website under "Programme".
- A building in the game world represents the actual venue.
- The corresponding website page contains the address, directions and other practical information.
- A minigame stores its results centrally in Zappaloo.
- A highscore list can be shown both in the minigame and on the website.

## 2.3 Where the Value Lies

Guests use the platform most around a few moments. The features are designed around them:

1. **Invitation:** the QR code on the printed card leads to redeeming the invitation and answering the RSVP. This works early, before the world is open; until then, guests see a waiting page (sections 7.4, 9, 10.4).
2. **Before the event:** once the hosts open the world, guests create their avatar and enter it. The world is populated by the figures of all guests who have accepted, walking around. Guests find their table and the programme (section 3.6).
3. **During the event:** guests share snapshots and keepsakes, also without an account. After a quick swipe moderation, snapshots appear on the event screen. They hunt QR codes hidden at the venue, with the ranking on the event screen (sections 3.7, 5.4). The couple quiz is played with an external quiz tool (decided 2026-12-10, section 4).
4. **After the event:** the gallery and the keepsake page keep the memories until shutdown, and the hosts keep the printable keepsake book (sections 13, 24).

---

# 3. Game World

## 3.1 Top-Down Pixel-Art World

The game world is shown in an isometric, top-down perspective (2:1 tiles, decided 2026-11-15).

Guests move their personal avatar through a digital world modelled on the actual event venues.

The environment consists of:
- Paths and squares.
- Buildings and interiors.
- Plants, trees and decorations.
- Furniture and items.
- NPCs and interactive objects.
- Transitions between areas.

The game world should have its own visual character and invite exploration.

## 3.2 Representation of the Real Venues

The digital areas follow the actual sequence of the event.

Example for a wedding:

1. Church
2. Garden for the aperitif
3. Banquet hall for dinner
4. Party area

The areas are connected in a logical order.

The game world can be fully explored before the event. By default it is not automatically locked or unlocked according to the real schedule.

## 3.3 No Real-Time Multiplayer

There is no real-time multiplayer. Guests are rarely online at the same time, and real-time synchronisation is the most expensive part of a game world. Instead, the world comes alive through the figures of all attending guests walking around (see 3.6).

Each player's game runs on its own. The server provides maps, content and data, but no shared game state.

## 3.4 Interactive Objects and NPCs

The game world contains several kinds of interactive objects.

Examples:
- NPCs with dialogues.
- Information signs.
- Buildings with further information.
- Items with easter eggs.
- Transitions to other areas.
- Clickable objects that open website pages or start minigames.

Objects are defined through generic types (decided 2026-11-10):

- `portal`: leads to another map (scene) at a spawn point. Shown as a floating arrow.
- `clickable`: an object the player can activate, e.g. a building, an NPC, a sign or an item. Its action is one of: open a website page as an overlay (e.g. programme, RSVP, upload, table finder, or any content page, which is the same content as on the website), show a dialogue (e.g. an NPC conversation), or start a minigame.
- `decoration`: no interaction.

The world of an event is drawn in Tiled and can consist of several maps (scenes). Objects and portals are placed in Tiled (see section 14). A clickable object's action can be preset in Tiled, and the admin assigns or changes it per map in the admin view "Erlebniswelt" without re-importing the map (MAP-15). Portal targets come only from Tiled.

The game experience is the core of Zappaloo. A clickable object that opens a website page therefore does not leave the game: the page opens as an overlay above the paused game, and closing it returns the player to the same position.

## 3.5 Entering the Game, Controls and Movement

**Entering the game.** Once the platform is open (10.4), the guest lands in the game world after sign-in (see 2.1). Many guests come mainly for practical information, so the game must not get in their way:

- On the first entry into the world, the guest is guided: create the avatar (also for their accompanying persons), optionally add a profile photo and greeting, answer the RSVP in an overlay if not yet done, then play freely.
- A bar with the event's name and a button "Website" is always visible at the top of the game; "Website" returns to the classic website with one click (changed 2026-11-17: Programme, RSVP and Upload are no buttons of the bar any more, but objects of the world, and the RSVP's open state shows on its object). There are no other buttons on top of the game, and the game shows no event-day "now / next" (decided 2026-11-10).
- Everything else is reached through the world itself: clickable objects sparkle along their edges at random, and a shine passes over them now and then. Clicking or tapping one walks the avatar to the object's approach point, and when it arrives the object's action runs, e.g. the church opens the programme, the restaurant the table finder. On desktop, Enter or Space activates the object in front of the avatar. Portals to other maps are shown as floating arrows. Clicking the own avatar opens the profile. At the first entry, the welcome dialogue that the admin picked opens once (GAME-17).
- The game is playable quickly on a phone: the first map loads within 5 seconds over 4G, and other maps load in the background.

**Movement.** Avatars move smoothly in all directions, not tile by tile.

- **Desktop:** arrow keys; pressing two keys moves diagonally. Click-to-move works as on a phone, and holding the mouse button steers the avatar toward the pointer (GAME-52).
- **Smartphone and tablet:** tap-to-move, and a joystick for a long tap or a drag (GAME-53). The client computes a path around the map's collision areas and the avatar walks it. The path is as straight as the map allows (GAME-22). A tap on a blocked point, or on one that cannot be reached, leads to the nearest reachable point nearby, or does nothing (GAME-23). A pulsing marker on the ground shows where the avatar is going (GAME-24), and the object it walks to glows (GAME-25). Objects and portals outside the view are shown by indicators at the edge of the game view that can be tapped like the objects themselves (GAME-26). The details are in the decisions of epic 5.1 (14.4).

Avatars collide with the collision areas of the map. Wandering guest figures (3.6) don't block the player: the avatar passes through them.

## 3.6 Guest Presence and Seating

The world is populated by the figures of all attending guests:

- Every VIP — including accompanying persons — who has accepted the RSVP for at least one program item and has an avatar appears as a figure with a name tag. Guests who haven't answered or have declined don't appear. That is also a reason to answer the RSVP.
- Each figure walks around randomly inside the wander areas of one map. The map is picked at random for each guest and stays the same, so the guests are spread over the maps (decided 2026-11-14: the game world and the program items are not linked). The pick is derived on each device from the guest's id over the maps that have wander areas, not stored (decided 2026-11-18). A figure walks to a random reachable point inside a wander area at a quarter of the player's speed, waits 3–8 s and walks on; its name tag is the white pill of the edge-indicator labels.
- The signed-in user sees their own controllable avatar, not their own figure.
- Figures and name tags are shown only to signed-in users. A guest cannot hide their own figure (decided 2026-11-10).
- Each device only simulates the figures on the current map. Random movement doesn't need to match across devices.

Accompanying persons (see 7.4) have no account, but they do get a figure: their VIP selects or designs its avatar in the avatar editor.

**Getting to know each other.** At weddings, many guests don't know each other. The world helps:

- A VIP can add an optional **profile photo**, an optional one-line **greeting**, e.g. "Hi, nice to meet you!", and an optional **"How I know the couple"**. For "How I know the couple", the VIP picks an option from a list, e.g. "Friends of the bride", and/or writes a free line, e.g. "Flatmate from Bern". The admin defines the list per event, so the platform also works for other occasions. For accompanying persons, the VIP decides explicitly whether to add them.
- When the player comes close to a wandering figure, the figure stops and its **speech bubble** opens automatically. It shows name, profile photo, greeting and "How I know the couple", with the chosen list option as a small badge. Only one speech bubble is visible at a time, of guest figures, NPCs and objects: the nearest figure's (GAME-37; changed 2026-11-19, epic 6.1; the pinned bubble is gone since 2026-12-02, story 6.4h).
- The bubble opens when the player is within 0.8 tile widths of a guest figure (decided 2026-11-18; NPCs 3) and shows the greeting "Hallo 🙂" (in the language of the host) when the guest wrote none and closes when the player walks away. Clicking or tapping the bubble pins it: the figure keeps standing and the bubble stays open until the player closes it with its cross. *Changed 2026-12-02 (epic 6.4, story 6.4h):* a click or tap on the bubble opens a **guest dialogue** instead: the box and place of an NPC dialogue, taller, with a large profile photo, the name, the "How I know the couple" badge and line, and the greeting; the guest's speech bubble disappears while it is open, the figure keeps standing and the player waits, the game is not paused and the sound goes on, and a tap anywhere, Enter, Space or Escape closes it (it has no pages and no cross); the bubble then behaves as usual. A tap on the figure while its bubble is open does the same as a tap on the bubble. There is no pinned bubble and no cross any more; a tap on the bubble of an NPC without an action does nothing. The engine reports the tap to the host (`onGuestTalk`) and the host shows the dialogue and tells the engine (`setGameGuestDialogue`).
- Profile photos and lines are not moderated: only invited VIPs have profiles. As a safety net, the admin can remove any profile photo or line.
- The avatar is not generated from the photo. The photo is only shown in the speech bubble and the table finder.

The admin makes the tables in the Sitzplan (a name and the number of places) and assigns guests to them by drag and drop (no auto-fill, mock decision 32). Only the table counts: where at a table somebody sits is managed outside Zappaloo, and the game world has no seats and no tables of its own. By default, accompanying persons sit at their VIP's table; the admin can place each of them elsewhere. Only persons who attend (RSVP yes for at least one program item) have a place. Guests can look up their table on the website ("Where do I sit?") and in the game world, where a clickable object (for example a table) opens the page `seating`, together with their tablemates' names, profile photos, greetings and "How I know the couple" (only the table, no seat, mock decision 23). The admin decides from when the seating plan is visible; until then guests see a notice with that date, and without a date it stays hidden (decided 2026-11-18, story 6c).

## 3.7 Treasure Hunt

A treasure hunt connects the real venue with the game world:

- The admin creates hunt items: name, hint, collectible graphic, and optionally a game area or content that the item unlocks.
- Each item gets a QR code with a unique, random token. The codes are printed and hidden at the venue.
- A signed-in guest scans a code and collects the item. A guest who isn't signed in signs in first.
- Collected items are shown in the guest's profile and in the game world.
- A ranking (items found, ties broken by the time of the last find) is shown on the website and on the event screen (5.4).
- The hunt can be limited to a time window, e.g. the party evening.

## 3.8 Requirements

| ID | Requirement | Prio |
|---|---|---|
| GAME-01 | The game world is rendered in the browser as a top-down pixel-art world using Phaser. | Must |
| GAME-02 | Avatars move smoothly in all directions and collide with the map's collision tiles, collision shapes, tile guides and borders. The player's logical position is its visible feet; each sprite frame is rendered with a fixed offset of 3 px left and 10 px down from that point. Its elliptical collision footprint is centered 2 px left of the feet, with horizontal radius 0.1 tile widths and vertical radius 0.05 tile widths. Keyboard and tap movement use the same footprint; the camera follows the avatar (reworded 2026-11-17). | Must |
| GAME-03 | The world consists of several maps (areas) that are connected in a logical order via portals. | Must |
| GAME-04 | The whole world can be explored before the event; by default no area is locked or unlocked automatically according to the real schedule. | Must |
| GAME-05 | Map objects are defined through the generic types `portal` (a trigger area that leads to another map at a spawn point), `clickable` (an object the player can activate) and `decoration` (no interaction); their behaviour is determined by type and configuration (14.2, decided 2026-11-10, reworded 2026-11-15). | Must |
| GAME-06 | Activating a clickable object runs its action: open a website page as an overlay (any content page of the website, CNT-03), show a dialogue, or start a minigame; a portal leads to another map at a spawn point. | Must |
| GAME-07 | Controls and display of the game world are suitable for the intended screen sizes (desktop and smartphone). | Must |
| GAME-08 | The world can contain easter eggs (hidden interactive objects with special content). | Could |
| GAME-09 | On desktop, the avatar is controlled with the arrow keys; pressing two keys moves diagonally. | Must |
| GAME-10 | On touch devices, the avatar is controlled by tap-to-move: the client computes a path around the map's collision areas and the avatar walks it. | Must |
| GAME-11 | A website page opened from the game (button bar or clickable object) opens the page as an overlay above the paused game; closing the overlay returns the player to the game at the same position. | Must |
| GAME-12 | Once the platform is open (ACS-10), the user lands in the game world after sign-in; the classic website is reachable with one click from the game; direct links (upload links, links in emails) open their target page directly. | Must |
| GAME-13 | On the first entry into the world, the guest is guided in two steps: choose the figure ("Figur auswählen", also for their accompanying persons), then "Sag hallo" (optionally a profile photo and a greeting; a guest only; only "Los geht's" leads on, there is no "Überspringen", changed 2026-12-11, epic 7.2, story 7.2b, decision 2), then play freely. The first entry has no RSVP step and never opens the RSVP by itself, whatever the guest did: every unanswered guest saw the RSVP right after redeeming (RSVP-24), while the RSVP is open and unanswered the event's name in the game's bar carries the reminder's «!» and opens it (RSVP-27). An object whose action is the RSVP page (the mailbox) still opens it in an overlay (changed 2026-12-08, story 6.5d, UX decisions Q84; before: the RSVP opened in an overlay after the avatar step if it was not answered yet; changed 2026-12-09, story 6.5l: the reminder is on the name for every unanswered guest, not a badge button after "Später"). | Must |
| GAME-14 | The event's name, with its date under it, and one button, Webseite, are always visible over the top of the game: the name in a box at the top left, Webseite in a box at the top right, both rounded rectangles on a translucent dark background, the button with a white border. They float over the world and stay above everything the game draws, loading screens included; the rest of the bar takes no taps. Webseite leaves the game for the classic website. Edge indicators (GAME-26), the labels of objects in sight (GAME-41) and speech bubbles (GAME-37) stay below the boxes. There are no further buttons on top of the game besides Webseite, the speaker button (GAME-48) and the Info button (GAME-57): the programme, the RSVP and the upload are reached through the objects of the world; while the reminder of RSVP-27 shows, the event's name itself is clickable (changed 2026-11-17, epic 5.1; it had buttons for Programme, RSVP, Upload and Website, and a badge on RSVP while it was open; changed 2026-11-20, story 6.1p, at the project owner's request: a full-width bar in the colour of the website header became two floating boxes, with the date). Since 2026-12-01 (story 6.2g) the speaker button of GAME-48 is a square box of the same look. Changed 2026-12-08 (story 6.5d, UX decisions Q78, Q85): the speaker button moved below Webseite and a letter badge button opened the RSVP. Changed 2026-12-09 (story 6.5l, UX decisions Q78, Q85): both are withdrawn; the speaker button is back left of Webseite, as before 6.5d, and while the reminder shows (RSVP-27: the RSVP is open and unanswered, for every unanswered guest) the event's name has a red round «!» at its corner and opens the RSVP in an overlay; it keeps its place, size, font and colours, only a slight outline shows that it can be pressed. Changed 2026-12-11 (epic 7.2, decision 8): the Info button of GAME-57 is a further button, left of Webseite, and the speaker button moved below Webseite; both are square boxes of the same look. To change with story 7.3d (decided 2026-12-13): the button Entdeckungen (GAME-58) is a further button, left of the speaker button; the Info button moves below Webseite, left of Entdeckungen, so the row below Webseite is Info, Entdeckungen, speaker, and Webseite is at least as wide as that row. | Must |
| GAME-15 | Clickable objects sparkle along their edges at random (small sparkles, up to five at a time) and a shine passes over them now and then, and portals are shown as floating arrows above a shadow, so players see what they can use; a portal's arrow is its tile object (decided 2026-11-10, reworded 2026-11-15, 2026-11-16). In format version 3 a portal has no arrow: it sparkles and shines like a clickable object, without floating, bobbing or shadow (story 6.2c.2, 2026-11-30). | Must |
| GAME-16 | Clicking or tapping a clickable object walks the avatar to the object's approach point; when it arrives, the action runs. Walking into a portal's trigger area takes the player through, and tapping a portal walks the player into it (reworded 2026-11-15, 2026-11-16). In format version 3 a portal is taken like a clickable object: only by a click, a tap or Enter/Space, after the walk to its approach point; walking over it does nothing (story 6.2c.2, 2026-11-30). When an object's approach point is blocked or cannot be reached (the default one lies under the object, which may stand against a wall or a rail), the avatar walks to the nearest reachable point beside it, found as for a blocked tap (GAME-23), and the action runs on arrival at that point (changed 2026-11-30, story 6.2c.2, after a train that no tap could reach). **The avatar always walks up to what it uses** (changed 2026-12-11, epic 7, project owner: an action from a tile away broke the immersion): a portal, a clickable object and an NPC alike run their action only when the avatar stands within a few map pixels (`PORTAL_ARRIVAL`) of the point the walk led to, never at once from where it stands; a tap close to the object still walks first. On desktop, Enter or Space picks the object the avatar stands in front of (within one tile width) and walks up to it, then the action runs. A tap means a tile object only on its visible picture: a visible pixel (alpha above 0) within 4 map pixels of the tapped point; a tap on the transparent canvas of its picture walks on the ground; objects drawn as rectangles or polygons keep their shape and a tolerance of 12 pixels. A portal is taken only at its approach point (or at the nearest reachable point when that cannot be reached): a tap, Enter and Space always walk the figure there first, however near it stands, and Enter and Space find a portal by its approach point only (changed 2026-12-01, story 6.2g.1, after a train whose empty canvas took the portal without a walk). | Must |
| GAME-17 | On the first entry, after the guided start (GAME-13), the welcome dialogue that the admin picked in Erlebniswelt opens once, after the loading screens are gone and the flash of the entry (GAME-30) has played, so that the game is not paused behind a white screen; without one, nothing is shown (reworded 2026-11-20, epic 6.1; entry waits for the flash since 2026-11-30, epic 6.2; before: a hint "Tippe auf Dinge, die funkeln"). | Should |
| GAME-18 | ~~Clicking or tapping the player's own avatar opens the profile as an overlay.~~ (withdrawn 2026-11-19, epic 6.1: the profile is reached through the website) | – |
| GAME-19 | In the standard Ground → Props → Foreground stack, static tile objects and figures share a depth band: objects sort by their bottom edge and figures by their feet. An image-collection tile's `occlusion` polyline lets a figure pass behind or in front of that object at its authored front edge, evaluated across a horizontal segment matching the player's collision ellipse and centered 2 px left of the logical feet. The side containing more of the segment decides; a tie favors the figure in front. Overlapping guides determine the figure's depth slot independent of input order; if their constraints conflict, choose the slot that breaks the fewest guides, a guide that would draw the figure behind an object it stands in front of (hiding it) counting double one that would draw it over an object it stands behind, then the one closest to the feet depth, with ties favoring the figure in front Only objects whose picture overlaps the figure on the screen (a box as wide as a tile and as high as a tile above the feet) take part in this; the others cannot hide the figure or be hidden by it (changed 2026-11-17, epic 5.1: a prop in front of a building has a lower depth than the building's lowest edge, and a bush lower on the screen counted as a guide too, so no slot kept the figure in front of the building and the figure was hidden behind it). Foreground tile layers are drawn after Props and cover both (14.1, 14.2, 14.4; revised after local-world review). | Must |
| GAME-20 | The Phaser renderer correctly interprets the supported Tiled map subset in 14.1 and 14.4, including tile-layer positions, tile-object anchors, tileset crops and map bounds. | Must |
| GAME-21 | On a phone (viewport narrower than 720 px) the game fills the whole viewport; on a wider viewport it is a centred window of at most 1280 × 800 pixels (decided 2026-11-17, step 5i). | Must |
| GAME-22 | A tap-to-move path is as straight as the map allows: the avatar walks in straight lines and turns only where an obstacle makes it necessary, without zigzagging along the grid (added 2026-11-17, epic 5.1; the grid is of 8 px cells since 2026-12-01, story 6.2f.1b, so a passage the avatar's footprint fits can be walked, however narrow). | Must |
| GAME-23 | When the tapped point is blocked or cannot be reached from the avatar's position, the target moves to the nearest point that the avatar fits on and can reach; when there is none within 3 tile widths of the tapped point, the tap does nothing (added 2026-11-17, epic 5.1). | Must |
| GAME-24 | The target of a walk started by a click or tap is marked by a circle lying flat on the isometric ground that pulses until the walk ends: at the tapped point (or the point it moved to, GAME-23), at the approach point of a clickable object, or in a portal's trigger area. The marker disappears when the avatar arrives, the walk is stopped or blocked, or the arrow keys take over (added 2026-11-17, epic 5.1; changed 2026-12-03, story 6.4m: the marker also disappears when a held press takes over, GAME-52, GAME-53). | Should |
| GAME-25 | While the avatar walks to a clickable object to activate it, or into a portal, the object or the portal's floating arrow pulses with a glow along its edges until its action runs or the walk ends (added 2026-11-17, portal added the same day, epic 5.1). | Should |
| GAME-26 | Usable objects outside the visible part of the map are shown by indicators at the edges of the game view that point towards them: clickable objects, NPCs and portals with a target, each kind with its own look (all from the Lucide icon set; a portal a location pin; an object or NPC a symbol by its action: an info sign for a page, a speech bubble with dots for a dialogue, a game controller for a minigame, a dashed empty slot without an action ("unassigned"), an NPC without an action of its own the speech bubble; decided 2026-12-11, epic 7) and a label beside it, black text on a white background (the name of the object, or for a portal the name of the map it leads to). Whether a clickable object or NPC gets one depends only on its setting `showIndicator`, on unless the admin turns it off (GAME-41; reworded 2026-11-19, story 6i; before, easter eggs and objects without an action got none); a portal gets one when it has a target and its `showIndicator` is not off (story 6.4n, 2026-12-03). Tapping an indicator does the same as tapping its object; the indicator of a portal keeps its own look (the location pin since 2026-12-11) in format version 3 too, so that portals can be told from clickable objects (added 2026-11-17, epic 5.1; story 6.2c.2, 2026-11-30). | Should |
| GAME-27 | While the camera follows the moving avatar, the view (the ground and the objects of the map) moves as smoothly as the avatar on every supported device (iOS Safari and the installed app on iOS, Android Chrome, desktop browsers), without stutter or jitter (added 2026-11-17, epic 5.1, after the view stuttered on an iPhone 16 Pro). | Must |
| GAME-28 | The player's figure stands on a soft elliptical shadow on the ground, like the shadow of a portal's floating arrow; the shadow lies below the figure and above the ground, and objects in front of the figure cover both (added 2026-11-17, epic 5.1, story 5.1e). The guests' and the NPCs' figures have it too; its shape follows the figure's `body` and its place the figure's `shadow` offset (MAP-34; changed 2026-12-02, story 6.4f.3). | Should |
| GAME-29 | Clickable objects that sparkle (GAME-15) also glow softly along their edges all the time, in the colour of their sparkles, so that they stand out from the scenery; the glow of an object the avatar walks to pulses (GAME-25). Easter eggs (GAME-08) do not glow (added 2026-11-17, epic 5.1, story 5.1e, at the project owner's request). | Should |
| GAME-30 | When a portal is taken, the screen first fades out to white, and only then is the map behind the portal loaded; while it is built, the white screen stays and carries a loading text in a dark pill (the text comes from the app, in the guest's language: one of a pool of playful words for train noises, picked at random and never the same twice in a row, "Tschuff, tschuff"; changed 2026-11-30, story 6.2c.2) and, when the world has one, its loading animation (GAME-50); every map is entered with a white screen flash that fades out (added 2026-11-17, epic 5.1, at the project owner's request; the fade out to white came on 2026-11-20, story 6.1p, at the project owner's request; the grey veil over the white screen was dropped on 2026-11-30, story 6.2c.1, at the project owner's request). | Should |
| GAME-31 | Cloud shadows drift over the map from left to right at random heights; each starts outside the map's boundary and disappears after crossing the other side (added 2026-11-18, epic 6). | Should |
| GAME-32 | Now and then a flock of birds (one sprite, drawn once) flies through the world past the player, above everything, at a fixed place in the world and not fixed to the view. Every flight picks one flyer of the world package at random (the birds, an airplane with a banner, …) and one of the directions it has a picture for; without a flyer there are no birds (added 2026-11-18, epic 6; flyers instead of one bird 2026-12-02, story 6.4f.2; a flyer can fly along the map's grid instead of level, and a still flyer can have frames, 2026-12-03, story 6.4o; a flyer can have a sound that plays while it flies and fades with the distance, 2026-12-06, story 6.4s; a flyer with a sound starts and ends out of earshot, 30 % beyond its radius from the player, 2026-12-08, story 6.5k). | Could |
| GAME-33 | ~~Fog lies along the map's border polygon and covers everything outside it, so the player sees where the world ends. A map without a border has no fog (added 2026-11-18, epic 6).~~ (withdrawn 2026-12-03, story 6.4q: there is no fog any more; the world's edge is a marked border (MAP-36) or cliffs with cloud banks (GAME-54) against the mist background (GAME-55)) | – |
| GAME-34 | Each map can switch clouds and flyers off with map properties (default on). When the device asks for reduced motion, clouds do not move, no flyer is shown and no flyer sound plays (added 2026-11-18, epic 6; changed 2026-12-03, story 6.4q: the switch `fog` is gone with the fog; changed 2026-12-06, story 6.4u: flyers are not shown and no flyer sound plays with reduced motion). | Should |
| GAME-35 | A tile object whose image-collection tile has a Tiled animation plays it, e.g. a fountain, in step with the other objects of that tile; with reduced motion it stands on its first frame (added 2026-11-18, epic 6; format version 3, 14.4). | Should |
| GAME-36 | NPCs are placed in Tiled with a figure and an optional path. They walk their path with the walk animation and wait at every point of the path, stand still without one, and play their wave animation now and then while standing (added 2026-11-18, epic 6; wait at every point, not only its ends, story 6.2c.2, 2026-11-30). | Must |
| GAME-37 | When the player comes within 2 tiles of a clickable object or NPC whose dialogue has a greeting, it shows the greeting in a speech bubble; an NPC stops and turns to the player. Only one speech bubble is visible at a time: of the guest figures, objects and NPCs whose range the player is in, the nearest one's. The bubble of an object or NPC holds the greeting only (no portrait, no name) in a box as small as the text allows, and the label of its figure is hidden while it is open (added 2026-11-18, epic 6; reworded 2026-11-19, story 6.1d; on 2026-11-20, story 6.1f, at the project owner's request: the range is 2 tiles, halved from 4, and the bubble replaces the label instead of standing above it). Changed 2026-12-11 (epic 7.2, decision 10): an open bubble stays with its figure: while the player stands still, it stays until that figure is beyond its close range (1.1 tiles for a guest, 2.25 tiles for the greeting of an object or NPC); while the player walks, or has walked since the bubble opened (also once they stand again; decided 2026-12-11, story 7.2i, so that a short walk to a nearer figure hands the bubble over when the player stops), it moves to another candidate only when that one is nearer by at least half a tile; and an open bubble stays open at least 3 seconds, also when the player walks on or a nearer figure passes. | Should |
| GAME-38 | Tapping an NPC walks the player to it and runs its action like a clickable object. An NPC does not sparkle; it glows only while the player walks to it (added 2026-11-18, epic 6). | Must |
| GAME-39 | Edge indicators also point to NPCs, labelled like objects (GAME-40); an NPC has one unless its `showIndicator` is off (added 2026-11-18, epic 6; reworded story 6i and 2026-11-19, story 6.1c). | Should |
| GAME-40 | An edge indicator and the label of an object or NPC are named by the figure name of its dialogue, otherwise by the title of the page it opens, otherwise by the name of its minigame (decided 2026-12-11, epic 7, story 7d), otherwise by its label or name (added 2026-11-18, epic 6; reworded 2026-11-19, stories 6i and 6.1c). | Should |
| GAME-41 | Once an object, portal or NPC with an edge indicator is in sight, its label sticks to the top of it instead; of labels that would overlap, only the nearest is shown; whether an object or NPC has them depends only on its setting `showIndicator` (on by default; the admin can turn it off) (added 2026-11-18, epic 6; reworded 2026-11-19, story 6i); a portal's label also depends on its `showIndicator`, which the admin can turn off like an object's, and the portal stays clickable with its glow (story 6.4n, 2026-12-03). | Should |
| GAME-42 | When more than two thirds of the player's avatar, a guest figure or an NPC is covered by objects in front of it, the figure shows through them as a flat silhouette (theme colour, about 50 % opacity); if measuring the covered share costs too much on iOS, only when it is covered completely. The target marker (GAME-24) shows as a silhouette as soon as any part of it is covered (added 2026-11-19, epic 6.1). | Should |
| GAME-43 | Until the game is ready, its view is a black canvas of the game's size: first the loading text in white in its middle (the game bar stays visible over it), then, once the game engine loads, a progress bar of the loading and the map build with a short playful text per step, picked at random from a pool built into the app (added 2026-11-19, epic 6.1). | Should |
| GAME-44 | A page or dialogue opened over the game (GAME-11) opens smoothly, at the full frame rate of the device, also on iOS and in the installed app (added 2026-11-19, epic 6.1). | Should |
| GAME-45 | The engine plays the animation of a sheet tile wherever a tile layer uses the tile, in step for all cells and looped from the moment the map is entered; with `prefers-reduced-motion` the tile's own picture stands (added 2026-11-29, epic 6.2). | Should |
| GAME-46 | An object with `specialAnimation` `cloud` bobs smoothly up and down by a couple of pixels and casts no shadow. One with `ring` hovers and bobs like the arrow of a portal over a shadow on the ground, in a glow that breathes with the bob, and sparkles and shines much more than a clickable object does. Both are ordinary tile objects (depth order, guides). With `prefers-reduced-motion` the cloud object stands still, and the ring stays at its hover without sparkles and shines (added 2026-11-29, epic 6.2; corrected 2026-11-30: the first version drifted the cloud like a cloud shadow). | Should |
| GAME-47 | A guest picks up a collectible by walking onto it or by tapping it, which walks the player to it; it then disappears for this guest for good with a pickup animation; a collectible has no action. The animation (decided 2026-11-30, story 6.2e): the item's picture flies to the middle of the screen in 0.6 s while it grows to four times its size, stays there one second after it has arrived, always above everything else in the game, and then bursts into sparkles, which lie around the picture in proportion to the size it has when it bursts, so the burst is as large next to the picture on every device (changed 2026-12-01, story 6.2f.1d); with reduced motion it only fades out in place within 0.2 s. The finds are stored on the server per account, keyed by map id and object name, and survive reloads, devices and new world packages while the key exists. A find the server has not taken yet (offline) is sent again silently, and kept in the browser tab per account until it is stored, so that it is sent when the game opens again, also after a reload, and its item stays gone meanwhile (decided 2026-12-01, story 6.2n). A collectible has no edge indicator, label, sparkle or shine, and the game shows no counter (to change with story 7.3e, decided 2026-12-13: a toast with the set's count, GAME-60); a complete set unlocks an achievement (ACH-03) (added 2026-11-29, epic 6.2; changed 2026-11-30: the reward of a complete set was to come with the treasure hunt of epic 10, and the item's preset action ran after the pickup). | Must |
| GAME-48 | Sound in the game is off until the guest turns it on with a button in the game bar, and the choice is remembered on the device. A `sound` object is heard within its radius, louder the closer the player is, and plays once per entry into its range when it does not loop; the map's `music` loops under the whole map. Sound stops while the app is in the background and while an overlay is open (added 2026-11-29, epic 6.2). Decided 2026-12-01 (story 6.2g): the radius is measured on the ground (14.4, "Sound"); the volume falls linearly from the point to the radius; a page over the game (GAME-11) silences it and an NPC dialogue does not; on a change of map, music of the same file plays on (dipped to 10 % while the portal is taken, back with the flash of the entry), everything else fades out and the new map's sound fades in; only one music track plays at a time; on the iPhone the game obeys the silent switch; a collectible with a `sound` plays it once at its `volume` when it is picked up. | Should |
| GAME-49 | A collision polygon or a `border` that has the property `visible: true` shows a marker when the player is near it, whether or not they touch it: a red line on the ground along the wall's outline around the point nearest to the player, going on round a corner so that both edges show a part, and behind it, on the side of the wall, a red and white diagonal stripe 10 pixels wide. Line and stripe fade out towards the ends of the stretch and towards the back of the stripe. The marker is the stronger the nearer the player is (fully within a quarter tile, from 1.5 tiles away it is gone) and fades as they leave. The bands of the stripe are fixed to the wall and do not move with the player; only the stretch that shows follows them. For a border the player is inside, so the stripe lies outside the polygon. A polygon without the property shows nothing (added 2026-11-30, epic 6.2; changed 2026-12-03, story 6.4q: also for a border; changed 2026-11-30 twice: first shown by nearness instead of on a collision, then with corners, fades, a wider stripe and fixed bands). | Should |
| GAME-50 | While the map behind a portal is loaded and built, the white loading screen of GAME-30 shows the loading animation of the world package (`loading/animation.json` with its PNG frames, MAP-29; endless, no progress value, at its own pixel size and never scaled; the frames are shown by an opacity animation that the browser's compositor runs, so it goes on while the map is built, changed 2026-12-01, story 6.2f.1e) above the loading text from the moment the screen goes up, and the screen stays for at least two seconds even when the map is ready sooner (changed 2026-11-30: a map is built in one block that stops every timer, so a delayed animation could not show itself); with `prefers-reduced-motion` its still image (`loading/still.png`) replaces it, and without the files the veil shows the text alone (added 2026-11-30, story 6.2c.1, at the project owner's request because the maps are getting bigger). | Should |
| GAME-51 | The game draws at most 50 frames per second, and at most 20 while the player stands, to save the battery of a phone and keep it cool; while the player walks, taps, presses a key, picks up an item or enters a map, and for a second after, it draws at the 50. The figures, the atmosphere and the animations move at the same speed at either rate, and a short press of Enter or Space is never lost at the lower rate (added 2026-11-30, story 6.2f.1f, decided by the project owner: first 30 while standing and the device's full rate otherwise, then 20 and 50 because the phone still got warm). | Should |
| GAME-52 | With a mouse, holding the button down on the game steers the avatar: a press released within 250 ms and moved less than 10 px stays a click (GAME-16); held longer or moved further, the avatar walks at its normal speed toward the pointer, in any direction, follows the pointer while it moves and stands while it is within a small dead zone around the figure, until the button is released. A held press steers wherever it started, on an object, an NPC, a collectible or an edge indicator too; it uses the movement and collisions of the arrow keys (GAME-02) (added 2026-12-02, epic 6.4, story 6.4m, decided by the project owner; the timings are confirmed with the mock). | Should |
| GAME-53 | On a touch device, a long tap (300 ms) or a drag (the finger moves more than 10 px) on the game shows a joystick centred where the finger went down; its knob follows the finger within the ring, and the avatar walks at its normal speed in the knob's direction, in any direction, while the knob is outside a small dead zone in the middle. Lifting the finger hides the joystick and stops the avatar; a short tap stays tap-to-move (GAME-10). It steers wherever the finger went down, on an object, an NPC, a collectible or an edge indicator too, and a long tap shows no callout, selection or magnifier (added 2026-12-02, epic 6.4, story 6.4m, decided by the project owner; look, size and timings are confirmed with the mock). | Should |
| GAME-54 | Clouds lie over the ends of cliffs so that the player cannot see where a front cliff ends or how high a rear cliff goes: along the foot of the tiles of a layer marked `cloudbank` = `foot` and along the top of the tiles of a layer marked `top` (MAP-35). The clouds are static and soft, in the mist colour (GAME-55), drawn once and the same with reduced motion (added 2026-12-03, epic 6.4, story 6.4p). Cells of a layer marked `clear` stay free of clouds, so ground or another cliff in front of a cliff with a bank is not covered by its mist (changed 2026-12-06, story 6.4r). | Could |
| GAME-55 | The empty background of every map, beyond its edge and beyond the ends of cliffs, is a light mist colour (223, 230, 233) and there is no fog; the game preview's "artwork only" view keeps its transparent background (added 2026-12-03, epic 6.4, story 6.4q; replaces GAME-33, which is withdrawn when the story is built). | Should |
| GAME-56 | When the world has a loading sound (MAP-38), it plays once when the white screen of a portal appears (GAME-30), only while sound is on (GAME-48); it is not cut off when the new map appears, and it does not play on the first entry of the game (added 2026-12-11, epic 7.2, decision 7). | Should |
| GAME-57 | When the admin picked a welcome dialogue (GAME-17), the game bar has an Info button, a square box with the Lucide icon `info` left of Webseite in the look of GAME-14; it opens the welcome dialogue again, at any time and as often as wanted. Without a welcome dialogue there is no Info button (added 2026-12-11, epic 7.2, decision 8). The dialogue opens in the box of the NPC dialogues and takes the place of an open NPC or guest dialogue, which does not come back; while a page, a minigame or the confirmation before a minigame (MG-24) is in front, a tap on Info does nothing. During the white screen of a portal (GAME-30) it opens above the white screen, and the map change waits until it is closed (story 7.2j). To change with story 7.3d (decided 2026-12-13): the Info button moves below Webseite, left of the button Entdeckungen (GAME-58). | Should |
| GAME-58 | The game bar has a button "Entdeckungen", a square box with the Lucide icon `scroll-text` left of the speaker button (GAME-48) in the look of GAME-14, always shown; the row below Webseite holds Info (GAME-57, when there is a welcome dialogue), Entdeckungen and the speaker button, in this order, aligned right, and Webseite is stretched to the width of that row when it is narrower; it opens the discovery log (GAME-59) over the paused game. When the first entry appears in the guest's log, the button gets a small red round «!» at its corner and shakes briefly every 15 seconds like the RSVP reminder (RSVP-27; not with `prefers-reduced-motion: reduce`) until the guest opens the log for the first time; that the log was opened is stored per account on the server, so the «!» does not come back, also not on another device (added 2026-12-13, epic 7.3). | Should |
| GAME-59 | The discovery log "Entdeckungen" is a panel over the paused game in the box of the NPC dialogues (below the game bar), with a close ×, scrolling when it is long, and lists the quests and collectible sets in which the guest has made progress: a quest with a start (QST-06) once the guest has started it, a quest without a start once a task of its first stage is done, a set once the guest has found an item of it. A quest shows its optional uploaded icon (QST-09), its title, the hint of its current stage (QST-08; none when empty) and a progress bar of its stages done out of all its stages; a set shows its optional uploaded icon (MAP-39, not the set's package icon), its label and a progress bar with "x von y gefunden" (y: all items of the set in the active world package); an entry without an icon shows none. At the bottom the log shows the muted line "Es gibt noch X versteckte Entdeckungen" ("… 1 versteckte Entdeckung"), X being the number of quests and sets that have not appeared in the guest's log yet; it shows while X > 0, also in the empty log, and not once every quest and set has appeared. Open quests come first in the admin's order, then the open sets in the order of `collectibles.json`, then the completed quests and sets with a check mark, a completed quest with "Abgeschlossen" instead of a hint. Without an entry the log says that nothing has been discovered yet. The log follows finds and talks without a reload; a reset (MAP-26, QST-07) that leaves no progress removes the entry again (added 2026-12-13, epic 7.3; replaces "guests see no quest log and no progress" of QST-05). | Should |
| GAME-60 | When the guest picks up a collectible, a toast appears over the game: the set's label as its title, the muted text "Sammelobjekt gefunden" and a badge "x von y gefunden" with the guest's finds of the set after the pickup (y as in GAME-59); it does not pause the game and closes by itself. It appears at the top in the middle below the game bar, stays 3 seconds, comes after the pickup animation (GAME-47) and before the card "Erfolg freigeschaltet" (ACH-04), with `prefers-reduced-motion: reduce` right after the find, and a new find replaces an open toast (decided in the mock, story 7.3a) (added 2026-12-13, epic 7.3; replaces "the game shows no counter" of GAME-47). | Should |
| GAME-61 | The website's page "Minispiele" (WEB-05) has an entry "Erlebniswelt" with a leaderboard of the guests' progress in the game world, in the look of a minigame's leaderboard (MG-10) with the guest's own row highlighted: a guest's score is the number of quests they have completed and of collectible sets they have found completely, one point each; ties go to who reached the score first. The entry comes first on the page, above the games; guests with a score of 0 are not listed; the guest's own score is shown as "Deine abgeschlossenen Entdeckungen: n"; the entry is not shown when the world has no quests and no sets. The page shows the score only, without a total and without the quests and sets themselves, so that it reveals nothing that is still to be found; the discovery log stays in the game (GAME-59) (added 2026-12-13, epic 7.3). | Should |
| MP-01 | ~~Each map is a separate multiplayer room managed by the server.~~ (withdrawn: no multiplayer, see 3.3) | – |
| MP-02 | ~~Players on the same map see the avatars and movements of the other players in that room in near real time.~~ (withdrawn: no multiplayer, see 3.3) | – |
| MP-03 | ~~Passing through a portal moves the player from the current room to the target map's room at the configured target spawn point.~~ (withdrawn: no multiplayer; portals are covered by GAME-06) | – |
| MP-04 | ~~Each client simulates its own avatar's movement; the server validates every position update (speed within the limit, no crossing of collision areas, inside the map) and, if a check fails, keeps the last valid position and sends it back to the client.~~ (withdrawn: no multiplayer, see 3.3) | – |
| MP-05 | ~~The movement of other players is interpolated between server updates so that it appears smooth.~~ (withdrawn: no multiplayer, see 3.3) | – |
| MP-06 | ~~There are no collisions between players; avatars can pass through each other.~~ (withdrawn: no multiplayer, see 3.3) | – |
| PRES-01 | Every VIP (including accompanying persons) who has accepted the RSVP for at least one program item and has an avatar appears in the game world as a figure with a name tag; others don't appear; the signed-in user sees their own avatar instead of their own figure. | Must |
| PRES-02 | Figures walk around randomly inside the wander areas (`type = wander`) of one map per guest, picked at random and kept for that guest, respecting the map's collision areas (reworded 2026-11-14: maps are not linked to program items). | Must |
| PRES-03 | ~~When a guest is online, their static figure is replaced by their live avatar.~~ (withdrawn: no multiplayer, see 3.3) | – |
| PRES-04 | Figures and name tags are shown only to signed-in users (decided 2026-11-10: a guest cannot hide their own figure). Exception since 2026-12-11 (epic 7.2, decision 5): an account with `admin` or `staff` can hide its own figure (PRES-16). | Must |
| PRES-05 | The admin makes the tables of the seating plan (a name and the number of places) and assigns the attending persons to them; the server refuses more persons than places. Only the table counts, not where at a table somebody sits (that is managed outside Zappaloo), and the game world has no seats (reworded 2026-11-18). | Must |
| PRES-06 | A signed-in guest can look up their table on the website ("Where do I sit?") and in the game world, where clickable objects (e.g. the tables) open the same page (`seating`); the admin sets when the seating plan becomes visible, and until then guests see a notice with that date. | Must |
| PRES-07 | Accompanying persons get a figure whose avatar their VIP selects or designs in the avatar editor; they have a place in the seating plan, by default at their VIP's table (the admin can override this), and appear in the table finder. | Must |
| PRES-08 | Each device simulates only the figures on the current map; random movement doesn't need to match across devices. | Should |
| PRES-09 | A VIP can add an optional profile photo and an optional one-line greeting (limited length), also for their accompanying persons; both can be changed or deleted at any time; the photo is checked and processed on the server (reworded 2026-11-18): JPEG, PNG or WebP up to 10 MB, cropped to a square, shrunk to 256 px, re-encoded as WebP without EXIF or GPS data (HEIC comes with the contribution pipeline of epic 9; a phone's browser turns it into JPEG when it is picked); the greeting has at most 80 characters. | Must |
| PRES-10 | When the player comes close to a wandering figure, the figure stops and its speech bubble opens automatically, showing name, profile photo, greeting and "How I know the couple"; only one speech bubble is visible at a time (GAME-37) (reworded 2026-11-19, epic 6.1); the bubble closes when the player walks away; a click or tap on it opens a guest dialogue in the place of an NPC dialogue, with a large profile photo, the name, "How I know the couple" and the greeting, which a tap anywhere closes (changed 2026-12-02, epic 6.4: until then the tap pinned the bubble until its cross was used). Changed 2026-12-11 (epic 7.2, decision 10): among several figures the bubble stays with the figure that has it and stays open at least 3 seconds, as GAME-37 says, so it no longer jumps between figures that walk past. | Must |
| PRES-11 | ~~Profile photos and greetings go through the moderation queue and are visible to others only after approval.~~ (withdrawn: profiles are not moderated, see PRES-14) | – |
| PRES-12 | The table finder shows the guest's tablemates with name, profile photo, greeting and "How I know the couple". | Should |
| PRES-13 | A VIP can add an optional one-line "How I know the couple" (at most 60 characters, decided 2026-11-18), also for their accompanying persons; it is shown in the speech bubble and the table finder and, like the greeting, not moderated. | Should |
| PRES-14 | Profile photos and lines are shown without moderation; the admin can remove any profile photo or line. | Must |
| PRES-15 | For "How I know the couple", a VIP can choose an option from a list in addition to the free line; the admin defines the list per event (wedding default: bride's family, groom's family, friends of the bride, friends of the groom, friends of both, colleagues); the chosen option is shown as a badge in the speech bubble and the table finder. | Should |
| PRES-16 | An account with `admin` or `staff`, with or without `vip`, has a switch "Meine Figur in der Welt zeigen" in its profile, on by default; switched off, the account's own figure is not shown to others in the game world (PRES-01), while its accompanying persons keep theirs and the seating plan, the table finder and the guest list are not affected. The switch is shown only to accounts with `admin` or `staff` and applies only while the account has one of them: an account that loses both appears again, and a stored "off" applies again when it gets one back. Set with `GET` and `PUT /api/profile/figure-visibility` (403 `forbidden` without `admin` and `staff`). (Added 2026-12-11, epic 7.2, decision 5; changed the same day by the project owner: `admin` or `staff`, `vip` does not matter, instead of `admin` and `vip`.) | Should |
| HUNT-01 | The admin can create treasure hunt items (name, hint, collectible graphic) and export each item's QR code for printing. | Should |
| HUNT-02 | Each hunt item's QR code contains a unique, random token that cannot be guessed; scan attempts are rate-limited. | Should |
| HUNT-03 | A signed-in guest who scans a hunt item's QR code collects the item once; a guest who isn't signed in is led through sign-in first. | Should |
| HUNT-04 | Collected items are shown in the guest's profile and in the game world. | Should |
| HUNT-05 | A found hunt item can be used as an access condition that unlocks a game area or content (see ACS-05). | Should |
| HUNT-06 | A treasure hunt ranking (items found, ties broken by the time of the last find) is shown on the website and on the event screen. | Should |
| HUNT-07 | The admin can limit the hunt to a time window; scans outside it are not counted. | Should |

## 3.9 Achievements

Decided 2026-11-30 with the project owner (epic 6.2, story 6.2j). An achievement is a reward a guest unlocks by doing something on the platform. It is separate from the ways of finding things: the collectibles of the game world (MAP-25, GAME-47) and the treasure hunt at the venue (3.7) are two of its sources, not the achievement itself.

- **Triggers.** The platform defines the triggers; each feature brings its own. The first is a complete collectible set (story 6.2j). Later features add theirs, for example a minigame completed for the first time, in one variant, any or all of them (epic 7.1, ACH-07, decided 2026-12-10), one or three treasures of the hunt found (epic 10), or the first snapshot or keepsake uploaded (epic 9). A trigger is a requirement of the feature that brings it.
- **Changed 2026-12-02 (epic 6.4, stories 6.4d.1 – 6.4d.3):** achievements get an editor of their own, the admin page "Erfolge" (ACH-06): each achievement has an icon, title, text, hint and exactly one trigger, for now a complete collectible set or a completed quest (3.10), later more. Nothing is an achievement automatically any more; the sets that are achievements today become achievements of the editor linked to them (by a migration), and the tab "Sammelobjekte" (MAP-26) stays without its card "Erfolge der Sätze". Stories 6.4d.1 – 6.4d.3 reword this section.
- **Collectible sets.** (Reworded by story 6.4d.1, 2026-12-02: a set is an achievement only while one is linked to it, see "Implementation (story 6.4d.1)" below; the text that follows describes the sets as they were until then.) Every set of the active world package is one achievement. Its title and picture default to the set's `label` and `icon` from the package; the admin can change title, text and hint in Erlebniswelt (the package's sets carry no reward, 14.4). A reset of a guest's finds (MAP-26) locks the achievement again. Decided 2026-12-01 (story 6.2j): the text and the hint are empty until the admin writes them; there is no standard hint. An unlock is stored per user account with its time and stays when a new package adds items to the set (the new items can still be found); only a reset of the finds deletes it. A set that a new package no longer has is not listed, and its stored unlock is kept, like the finds (14.4).
- **Profile.** The guest's profile has a section "Erfolge": the unlocked achievements with picture, title, text and date, and the locked ones greyed out with their hint. Achievements are private: only the guest sees their own. The section shows only while the event has at least one achievement and the guest can enter the game world (decided 2026-12-01, story 6.2j); a locked achievement without a hint is greyed out without one.
- **Unlocking in the game.** When the find of the last item of a set unlocks an achievement, a card "Erfolg freigeschaltet" with its picture and title appears after the pickup animation (GAME-47); it closes with a tap and links to the profile section. Decided 2026-12-01 (story 6.2j): the card waits until the pickup animation is over, so that nothing cuts into it: it appears 1 s after the burst starts, when its last sparkle has faded (with reduced motion, when the item's fade has ended). It does not pause the game or silence the sound, like an NPC dialogue; only the player's figure waits until it is closed. Its link opens the profile as a page over the game (one of the game's built-in pages), scrolled to "Erfolge".
- **Implementation (story 6.2j).** The table `achievement_unlocks` (event, user, achievement id, time of the unlock) holds the unlocks; the id of a set's achievement is `collectibles:<set id>`. The table `achievement_texts` (event, achievement id, title, text, hint; a null column is the default) holds the admin's texts. A find (`POST /api/world/collectibles/<map>/<object>`) stores the unlock of every set the guest has completed and has no unlock of yet, with the time of the set's last find, and answers the achievements it unlocked (`{ unlocked: [{ id, title, picture }] }`). `GET /api/achievements` (behind guest access, MAP-19; `403` while it is off) answers `{ achievements: [{ id, title, text, hint, picture, unlockedAt }] }`, empty without a world or without sets; it first unlocks the sets that are complete but have no unlock, so that a set completed by a new package (one that drops the only item the guest had not found) unlocks as well. The picture is the set's icon, served as a file of the world (`/api/world/<import id>/collectibles/…png`, MAP-10). The game tells the app when the pickup animation of a find is over (`onCollectEnd`), and the app shows the card when that and the server's answer are both there (`AchievementCards`), so a find sent again later shows its card when it is stored; while the card is open the engine holds the player (`setGamePlayerHeld`). The profile's section has the id `erfolge`; the overlay opens `/profile#erfolge`.
- **Implementation (story 6.4d.1, ACH-03 changed).** The table `achievements` (event, id, position, title, text, hint, icon bytes and type, trigger kind and target, time of the last change) holds the achievements in the admin's order; the trigger is `collectibles` with a set id for now, and unique, so a set is the trigger of at most one achievement. The picture is kept in the row as uploaded or copied, and served by `GET /api/achievements/<id>/icon?v=<change time>` (behind guest access, immutable cache; the address is the `picture` of the achievement). An achievement made from a set has the id `collectibles:<set id>`, so the stored unlocks stay valid. A find unlocks the achievements linked to the sets it completed, a set without one unlocks nothing; `GET /api/achievements` lists the achievements in their order (the unlocked ones first, as before) and leaves out those whose set the active world does not have; a reset of the finds of a set (MAP-26) locks the achievement linked to it. **The migration** (`0045`) creates the tables `achievements` and `data_steps`; because the sets and their icons are files of the world package, which SQL cannot read, the server runs the **step `set-achievements`** once per event right after the migrations (`WorldService.migrateSetAchievements`, recorded in `data_steps`): every set of the active world becomes an achievement linked to it, with the admin's texts of `achievement_texts` or the set's label, and the set's icon copied. Without an active world nothing was an achievement, and the step only records that it ran. The CLI `migrate` does not run the step; the server does at its next start. `achievement_texts` stays, read only by that step, until a later story drops it.
- **Implementation (story 6.5f, ACH-06 changed).** The columns `trigger_kind` and `trigger_target` of `achievements` are nullable (migration `0049`; the unique index `achievements_trigger` stays, SQLite treats NULLs as distinct, so any number of achievements can have no trigger). The request's `trigger` may be `null`, `GET /api/admin/achievements` answers `trigger` and `triggerLabel` as `null` for such an achievement (`missing` stays false: nothing is missing). The editor offers "– kein Auslöser –" (the default of a new achievement) and marks such an achievement in the list and in the editor with the warning tag "Kein Auslöser" and a hint, as the quest editor marks a talk to an NPC without a dialogue; saving is possible. Guests do not see it (like an achievement whose trigger points to nothing), and nothing unlocks it; unlocks it already has stay stored. Taking the trigger away frees the set or quest for another achievement. *Original text of story 6.4d.2 follows.*
- **Implementation (story 6.4d.2, ACH-06; ACH-05 withdrawn).** The admin page "Erfolge" (`/admin/achievements`, after "Erlebniswelt" in the navigation, admins only) is served by `AchievementService` and the routes `GET` and `POST /api/admin/achievements`, `PUT /api/admin/achievements/order`, `PUT` and `DELETE /api/admin/achievements/<id>`. An achievement has a required icon, a title (1–40 characters), a text (at most 200), a hint (at most 120; blank ones are none) and exactly one trigger, `{ kind: "collectibles", target: <set id> }`; a new one gets a random id and the last position, at most 100. **The icon** travels as Base64 in the JSON body (`icon`; required when an achievement is created and when it has none yet, left out in an update the picture stays): a PNG, checked by its content, of at most 100 KB and 128 × 128 pixels, kept as uploaded (`icon_type` 415, `icon_too_large` 413, `icon_invalid` 422, `achievement_icon_required` 422). `GET` answers the achievements in order, each with `picture`, `trigger`, `triggerLabel` (the set's label, or its id when the world has no such set), `missing` (the trigger points to nothing) and `unlocked` (how many guests), and the triggers on offer: one per set of the active world with `takenBy` (the achievement that has it, or null). A set is the trigger of at most one achievement (`achievement_trigger_taken` 409), and a new or changed trigger must name a set of the active world (`achievement_trigger_not_found` 422); an achievement keeps a trigger the world lacks when it is saved unchanged. A guest does not see one with a missing trigger (ACH-01); it works again when a package has the set back. Changing the trigger keeps the guests' unlocks (they hold the achievement); **deleting an achievement deletes its unlocks**, the set stays and can be linked again, and a new achievement for a set whose items a guest has all found unlocks at the guest's next profile load or find (`#unlockCompleteSets`). The order must name every achievement once. Audit entries `achievement.create`, `achievement.update`, `achievement.delete` and `achievement.order` hold ids only. `PUT /api/admin/world/collectibles/<set>/achievement` and the card "Erfolge der Sätze" are removed; `GET /api/admin/world/collectibles` no longer carries `achievement` and `unlocked` per set. **Decided while building:** the table `achievement_texts` is **not dropped** by this story, as planned: the last release (v3.0.0) holds the admin's texts in it, 6.4d.1 is unreleased, and an installation that updates from v3.0.0 runs the migrations of both stories before the step `set-achievements` reads the texts, so dropping the table would lose them. It is dropped by a later story once a release has run the step.
- **Implementation (story 7.2h, ACH-08, ACH-09; written into the spec by story 7.2j).** The table `world_guests_met` (event, player, guest key `u<user id>` or `c<companion id>`, time of the meeting; migration `0057`) holds the guests a player has met, one row per guest. The guest key has no foreign key, so a guest who is deleted later still counts; the player's rows go with the player's account (cascade, and explicitly when an invited guest deletes their own account). The game reports a meeting with `POST /api/world/guests/<key>/meet` (signed in, with world access) when the player opens a guest dialogue; the server takes only a guest who is a figure for this player at that moment (PRES-01, PRES-16) and not the player's own accompanying person, and refuses anything else with `404 guest_not_found`, which the game drops; other failures are sent again by a third resend queue like the finds and talks (GAME-47, QST-03). The trigger kind `guests` has the number as its target (`"1"` … `"100"`, no leading zeros, default 10; anything else `422 achievement_trigger_not_found`); it is unique like every trigger. A meeting answers `unlocked`, with the time of the meeting that reached the number; guests met before an achievement was made unlock it when the guest's list is loaded (no card), as for minigames (ACH-07). The admin reads the people with their counts at `GET /api/admin/achievements/guests-met` and resets one person with `DELETE /api/admin/achievements/guests-met/<user id>` (admins only; `404 user_not_found` for an account that is not in the event): the meetings and the unlocks of the achievements of the trigger are deleted in one transaction, audited as `achievement.guests_reset` with the account id only.

| ID | Requirement | Prio |
|---|---|---|
| ACH-01 | A guest's profile has a section "Erfolge" that lists every achievement of the event: the unlocked ones with picture, title, text and the date they were unlocked, the locked ones greyed out with their hint; only the guest sees their own achievements (added 2026-11-30, epic 6.2). | Should |
| ACH-02 | An achievement is unlocked by a trigger that the platform defines; each feature adds its own triggers (the first is a complete collectible set, ACH-03), and an unlocked achievement is kept per user account with the time it was unlocked (added 2026-11-30, epic 6.2). | Should |
| ACH-03 | A complete collectible set of the active world package unlocks the achievement linked to it, when the guest has found all items of the set; a set without a linked achievement unlocks nothing; a reset of the guest's finds (MAP-26) locks the linked achievement again (added 2026-11-30, epic 6.2; changed 2026-12-02, story 6.4d.1: it was every set automatically; the link is made in the achievements editor, ACH-06, from story 6.4d.2 on). | Should |
| ACH-04 | When a find in the game unlocks an achievement, a card "Erfolg freigeschaltet" with its picture and title appears after the pickup animation; it closes with a tap and links to the section "Erfolge" of the profile (added 2026-11-30, epic 6.2). | Should |
| ACH-05 | ~~In "Erlebniswelt" the admin can change the title, text and hint of a set's achievement; the defaults are the set's label and icon from the package, with an empty text and hint (changed 2026-12-01, story 6.2j: no standard hint), the changes survive a new world package while the set's id stays, and they are audited (added 2026-11-30, epic 6.2). To be withdrawn by story 6.4d.2 (decided 2026-12-02): the texts move into the achievements editor, ACH-06.~~ (withdrawn 2026-12-02, story 6.4d.2: the texts moved into the achievements editor, ACH-06) | – |
| ACH-06 | The admin manages the achievements on an admin page of their own, "Erfolge" (after "Erlebniswelt" in the admin navigation): creates, orders, edits and deletes them, each with a required uploaded icon (a PNG up to 128 × 128 pixels, kept as uploaded; decided 2026-12-02), title, text, hint and at most one trigger, picked from the triggers the platform offers (a complete collectible set, a completed quest or a minigame completed in a variant, any or all variants (ACH-07), later more; "– kein Auslöser –" is allowed); a set, a quest or a minigame's target is the trigger of at most one achievement; an achievement whose trigger points to nothing, and one without a trigger, is marked ("Auslöser fehlt", "Kein Auslöser") and not shown to guests, and an achievement without a trigger is never unlocked; the guests' profile lists the unlocked achievements first, in the order they were unlocked, then the locked ones in the admin's order; changes are audited (added 2026-12-02, epic 6.4; the order changed 2026-12-06, story 6.4u, as built). (changed 2026-12-08, story 6.5f: the trigger is optional; changed 2026-12-11, story 7.1c: the minigame trigger). | Should |
| ACH-07 | A minigame can be the trigger of an achievement, with one of three targets: a variant completed, any variant completed, or all variants completed (a game without variants has one); it unlocks at the guest's first completion that fulfils the target (an attempt with `completed`, 4.4), also for completions stored before the achievement was made; a removed game, or a variant a new version dropped, is a trigger that points to nothing (added 2026-12-10, epic 7.1). | Should |
| ACH-08 | "Gäste kennengelernt" is a trigger of an achievement, with a number set per achievement in the achievements editor (1 to 100, default 10); several achievements can use it, each with a different number. A guest counts when the player opens their guest dialogue (a tap or click on their speech bubble, PRES-10), once per guest; a bubble that opens by itself does not count. Accompanying persons with a figure of their own count; the player's own accompanying persons do not. The game reports the guest to the server, which stores it per account and counts it only if it is a figure for this player at that moment (PRES-01), otherwise refuses it; a report the server has not taken yet is sent again silently (as QST-03). A guest who is later deleted or no longer appears still counts. The achievement unlocks when the count reaches its number; the card "Erfolg freigeschaltet" (ACH-04) appears when the guest dialogue that reached it is closed. Guests met before the achievement was made count: they unlock it when the profile lists the achievements (no card) or at the next guest dialogue (card), whichever comes first (as ACH-07). The guest sees no progress towards the number, only the hint (added 2026-12-11, epic 7.2, decisions 9 and 11). | Should |
| ACH-09 | On the page "Erfolge" the admin can reset the guests one person has met (ACH-08): after a hold-to-confirm the person's stored guests are deleted and the achievements of the trigger "Gäste kennengelernt" are locked again for them; other achievements stay; the reset is audited with the account id only. Deleting an account deletes the guests it has met (added 2026-12-11, epic 7.2, decision 11). | Should |

## 3.10 Quests

Decided 2026-12-02 with the project owner (epic 6.4). A quest is a series of stages, each with one or more tasks in the game world, for example "find both wedding rings and bring them back to the groom". Its reward is the achievement that the admin links to its completion in the achievements editor (3.9, ACH-06). Quests are defined by the admin in Erlebniswelt, tab "Quests", not in the world package: their tasks name collectibles and NPCs by map id and object name, like the actions of objects and NPCs (MAP-15, MAP-21), so the world format does not change.

- **Tasks.** A task is to pick up a collectible (GAME-47) or to talk to an NPC. A guest talks to an NPC when its dialogue opens in the game, by a tap on the NPC or on its greeting bubble; reading the dialogue to its end is not needed, and the greeting bubble alone does not count.
- **Start.** A quest can start with a talk to a chosen NPC, e.g. the groom. Its collectibles are hidden until the guest has started it: they are not shown and cannot be picked up. The map files stay the same for every guest (shared and cacheable); the server lists the hidden collectibles of the guest's world as hidden, and a find of one is refused (decided in 6.4a, worded 2026-12-06 in 6.4u). When the start talk is stored, they appear silently, also on the map the guest is on. A collectible belongs to at most one quest. A quest without a start is active from the beginning.
- **Stages and order.** A quest has stages in the admin's order, each with one or more tasks; the editor is built like the program items (a card per stage). The tasks of a stage count in any order; a stage is done when all its tasks are done, and the next stage becomes current then; the quest is complete when its last stage is done (decided 2026-12-02). A quest without a start is active from the beginning, its first stage current, and a task done before the quest existed counts. A find counts whenever it was made (a pickup cannot be repeated); a talk counts only when it was made after its stage became current (in the first stage of a quest without a start, any talk), so that one talk never does the tasks of two stages and the start talk is no task of the first stage (decided 2026-12-02). The collectibles of a stage are hidden, as the start's are, until the stage is current.
- **Stages and dialogues.** Per quest a guest is "not started" (only in a quest with a start), in stage 1 … n, or "complete". Per stage the admin can pick, for an NPC, the dialogue it shows instead of its normal action, or the normal action itself, so the groom says something else while the rings are sought and again when they are to be brought back; what is done within a stage changes nothing. A stage has an optional name that only the admin sees. A stage's entry (a dialogue or "normal action") stays until a later stage has another one, also after the quest is complete, so the groom never falls back to "I lost the rings!", and an NPC with an assigned dialogue gets "normal action" at the last stage to show it again (decided 2026-12-02). A quest may have no stage dialogues (e.g. "talk to all the special NPCs"). When several quests have a dialogue for the same NPC, unfinished quests come first, in the order of the tab "Quests", then the completed ones in that order, so that a completed quest does not block a later quest with the same NPC; the first quest in this order whose entry for the NPC is a dialogue decides. An entry "normal action" lets go of the NPC: a later quest's dialogue shows, and only without one does the NPC run its normal action (decided 2026-12-02).
- **Progress is stored and a completed quest stays completed.** The tasks done follow from the guest's finds (GAME-47) and talks (QST-03), which are stored per account. The completion of a quest is stored per account as well, with its time, the moment the quest is complete, like a find: it survives reloads, devices and new world packages while the quest exists, and it stays when the guest's finds of the quest's collectibles are reset in Sammelobjekte (MAP-26) or a new package drops a task's object. A completed quest keeps its stage "complete", so its last stage dialogue stays (QST-04) and its achievement stays unlocked. Only a reset of the quest (QST-07) undoes it (decided 2026-12-02, epic 6.4). The stage a guest has reached is stored per account too, with the moment it became current, whenever a find or a talk moves it on: progress never goes back, also when the guest talks again to an NPC of an earlier stage (decided 2026-12-02; the talks are kept as the time of the first and the last talk only, which alone cannot tell when an earlier stage was done).
- **The quest decides the visibility of its collectibles.** A collectible of a quest with a start is hidden until the guest has started the quest, and a collectible of a later stage until that stage is current, whatever its set or the guest's finds say; a reset of a set's finds does not show it earlier (decided 2026-12-02).
- **What the guest sees.** Only the dialogues and the achievement: there is no quest log and no progress. Changed 2026-12-13 (epic 7.3, with the project owner): the discovery log "Entdeckungen" (GAME-58, GAME-59) shows a quest once the guest has started it (with a start) or done a task of its first stage (without one), with the hint of the current stage (QST-08) and a progress bar of the stages done; the tasks themselves are not listed. The quest's achievement is listed in "Erfolge" like every achievement (ACH-01), locked with its hint until the quest is complete.
- **Implementation (story 6.4b).** The tables `quests` (event, id, position, title, start map and NPC), `quest_stages` (quest, number from 1, optional name), `quest_tasks` (stage, position, kind, map id, object name), `quest_stage_dialogues` (quest, state 0 … n + 1, map id, NPC name, dialogue id or null for "normal action") and `quest_progress` (event, user, quest, completion time, reset time, and since story 6.4c the stage reached and the moment it became current). API (admins): `GET`/`POST /api/admin/world/quests` (the list with the marks of missing objects, the completion counts, and the NPCs, collectibles and dialogues a quest can name; `POST` takes the whole quest and answers its id), `PUT /api/admin/world/quests/order`, `PUT`/`DELETE /api/admin/world/quests/:id`, `GET /api/admin/world/quests/:id/guests` and `DELETE /api/admin/world/quests/:id/guests/:user` (the reset, QST-07). Refusals: `404 quest_not_found`, `404 user_not_found`, `409 quest_collectible_taken`, `422 quest_limit`, `422 quest_object_not_found`, `422 quest_dialogue_not_found`, `422 quest_invalid`. Audited as `quest.create`, `quest.update`, `quest.delete`, `quest.order` and `quest.reset` with ids only.
- **Implementation (story 7.3b).** `quest_stages.hint` (text, null is none; migration `0058_quest_stage_hint`). The stage of the quest request has `hint` (trimmed, at most `QUEST_LIMITS.hint` = 200 characters, plain text; empty or missing is none and stored as null) and the stage of the admin answer has `hint` (string or null). The editor shows a textarea "Hinweis für Gäste" with a counter on each stage card. Audit unchanged (ids only).
- **Implementation (story 6.4d.3, QST-05, QST-07).** The trigger kind `quest` (target: the quest id) joins `collectibles` in the achievements' columns `trigger_kind` and `trigger_target`; the unique index keeps a quest the trigger of at most one achievement, and the editor offers "Quest abgeschlossen: <Quest>" (greyed out when taken). A quest that is deleted leaves its achievement marked and hidden from guests; its unlocks stay. `WorldService` stores the unlock (`#unlockCompletedQuests`) in the same transaction as the find or talk that stored the completion, with the completion's time, and also when the guest's list is loaded (a quest completed before its achievement existed). `POST /api/world/collectibles/…` already answered `unlocked`; `POST /api/world/npcs/…/talk` answers `unlocked` too. The game shows the card of a find after the pickup animation (ACH-04) and the card of a talk once the dialogue is closed: the card shows only over a running game, which the open dialogue pauses. `QuestService.reset` deletes the unlock of the achievement linked to the quest; the achievement of a set whose items the reset deleted stays unlocked (decision 18).
- **Minigames (story 7.1c, ACH-07; decided 2026-12-11 with the project owner).** The trigger kind `minigame` names a game and a target: one of its variants, any variant or all variants (a game without variants: "completed", its one variant). The target is kept as `<game>:variant:<variant id>` (the variant id is empty for a game without variants), `<game>:any` or `<game>:all`; the unique index keeps each of them the trigger of at most one achievement, while the targets of one game are separate triggers. The editor offers one entry per target in its select, like the sets and quests: "Minispiel geschafft: Hochzeitspuzzle (Schwierigkeit: Leicht)", "… (Schwierigkeit: beliebig)", "… (Schwierigkeit: alle)", and "Minispiel geschafft: Rätsel" for a game without variants; every imported game is offered, also a switched-off one. A trigger points to nothing when the game is not imported (removed) or the variant is not among the variants of its current version; a game that is only switched off is no missing trigger: guests see its achievement, locked with its hint. "Any" and "all" count the variants of the current version. **Unlocking:** the server stores the unlock in the transaction of the result that fulfils the target (an attempt with `completed`, 4.4), with the time of the first completion that fulfilled it ("all": the latest of the variants' first completions), and `GET /api/achievements` first unlocks what the stored completions fulfil (completions made before the achievement, or before a new version that dropped the last missing variant). The answer of `POST /api/minigames/<id>/attempts/<attempt>/result` carries `unlocked` (`[{ id, title, picture }]`) beside the SDK's answer; the app keeps it and hands the game only the SDK's fields (MG-02). **The card** "Erfolg freigeschaltet" (ACH-04) appears when the game has closed: in the world once it has loaded again, on the page "Spiele & Ranglisten" over the page; its link opens the profile at "Erfolge". The test play unlocks nothing. A reset of a person's results (MG-26) and a removed game leave the unlocks in place. If the answer to `finish` is lost, the achievement stays unlocked but no card is shown; the profile lists it.
- **Implementation (story 6.4c).** `GET /api/world` is computed per guest: the NPCs' own actions (`actions`) are replaced, for the NPCs with a dialogue of a quest the guest has reached (QST-04), by `{ kind: "dialog", dialogId }`, and `npcs` (figure name, greeting, portrait) follow that action, so the greeting bubble, the label and the edge indicator show the quest's dialogue without the engine knowing about quests; an entry "normal action" adds nothing. A find (`POST /api/world/collectibles/<map>/<object>`) and a talk (`POST /api/world/npcs/<map>/<name>/talk`) answer what they changed in the guest's quests: `shown` (the collectibles shown now) and `npcs` (per NPC whose dialogue changed: `action`, the assignment that applies now, null where the map's preset applies, and `npc`, its texts or null); the find's answer also keeps `unlocked`. The game applies the answer without a reload (`applyQuestChanges` of the engine): shown collectibles appear on the map the player is on without an effect, hidden ones are skipped when a map is built (`LoadedWorld.hidden`, shared by every map of the run), and an NPC reads its texts and action from the world each time, so it is tappable and named by its quest dialogue from then on. The stage reached is stored in `quest_progress.stage` and `stage_at` whenever a find or a talk moves it on (decision 16, QST-02), and the quest reset sets both to null (QST-07). The game preview has no guest and no quest, so it shows every item.
- The details are decided in the stories of epic 6.4.

| ID | Requirement | Prio |
|---|---|---|
| QST-01 | In "Erlebniswelt", tab "Quests", the admin creates, orders, edits and deletes quests: a title, the optional start and its stages, each with one or more tasks (pick up a collectible or talk to an NPC, named by map and object), and per stage the dialogue an NPC shows (the quest's achievement is made in the achievements editor and linked to the quest's completion, ACH-06); quests survive a new world package while the map ids and object names stay, and changes are audited (added 2026-12-02, epic 6.4). | Should |
| QST-02 | A quest has stages in order, each with one or more tasks that count in any order; a stage is done when all its tasks are done and the next becomes current then, and the quest is complete when its last stage is done; a find counts whenever it was made, a talk only when made after its stage became current (in a quest without a start, finds and talks made before the quest was created count for the first stage); the stage reached is stored per account and does not go back, and a completed quest stays completed (3.10) (added 2026-12-02, epic 6.4). | Should |
| QST-03 | When the game opens an NPC's dialogue, the talk is stored on the server per account, keyed by map id and NPC name, and survives reloads, devices and new world packages while the key exists; a talk the server has not taken yet is sent again silently (added 2026-12-02, epic 6.4). | Should |
| QST-04 | An NPC shows the dialogue of the highest stage of a quest, at or below the guest's stage, that has an entry for it, a dialogue or "normal action" (the NPC's action of the Objekte tab; the guest is "not started", in a stage or "complete"), with its greeting bubble and name, also after the quest is complete; of several quests the unfinished ones come first in the admin's order, then the completed ones, and the first whose entry is a dialogue decides; an entry "normal action" lets go of the NPC, and an NPC without a dialogue entry runs its normal action; a find or talk that changes the stage changes the dialogue without a reload (added 2026-12-02, epic 6.4). | Should |
| QST-05 | Completing a quest unlocks the achievement linked to its completion in the achievements editor (ACH-02, ACH-06), if there is one; the card "Erfolg freigeschaltet" (ACH-04) appears after the pickup animation or after the dialogue that completed the quest is closed; guests see no quest log and no progress of a quest (added 2026-12-02, epic 6.4). To change with story 7.3c (decided 2026-12-13): guests see their quests' progress in the discovery log (GAME-59). | Should |
| QST-06 | A quest can start with a talk to a chosen NPC; until the guest has started it, and for a later stage until it is current, its collectibles are not shown and cannot be picked up (the map files keep them for every guest; the server lists them as hidden in the guest's world and refuses a find); when the start talk is stored or the previous stage is done they appear on their maps without an effect, also on the map the guest is on; a collectible belongs to at most one quest (added 2026-12-02, epic 6.4). | Should |
| QST-07 | The admin resets one quest of one guest (in the quest editor, a hold-button, audited with the account id and the quest id only): the guest's finds of the quest's collectibles, the stored stage and the stored completion are deleted, the achievement linked to the quest is locked again, and the time of the reset is stored, so that talks made before it no longer count for this quest, which is then not started again if it has a start and hides again the collectibles of the stages that are not current (QST-06); talks still count for every other quest. A reset of a set's finds (MAP-26) is a separate action and does not reset a quest that is complete; likewise a quest reset does not lock the achievement of a set whose items it deleted (added 2026-12-02, epic 6.4). | Should |
| QST-08 | Each stage of a quest has an optional hint for guests, entered in the quest editor (one per stage, not per task; plain text, at most 200 characters), shown in the discovery log while the stage is current (GAME-59); it is saved and audited with the quest and survives a new world package like the quest (added 2026-12-13, epic 7.3). | Should |
| QST-09 | In the quest editor the admin can upload an optional icon per quest, a PNG up to 128 × 128 pixels kept as uploaded (like an achievement's icon, ACH-06, but a file of its own, not the achievement's); it is shown in the discovery log (GAME-59), and a quest without one shows no icon; it is saved and audited with the quest and survives a new world package like the quest (added 2026-12-13, epic 7.3). | Should |

---

# 4. Minigames and Central Result Management

Minigames are a separate part of Zappaloo. They are small, standalone, single-player games that guests play for fun: a nice addition to the event, not its centre. They do not work in isolation; they report to the central platform, which stores their results and builds the leaderboards.

**Changed 2026-12-10 (refinement of epics 7 and 7.1, with the project owner).** Until then minigames were Phaser scenes that shipped with the platform code, and the first one was to be a couple quiz played at the party. Now:

- **Minigames are packages**, one per game, made in another project (the world project) and imported by the admin, like the world and the theme package. The platform is game-agnostic: the game decides what its objective is and when it is reached; the platform records what the game reports.
- **The couple quiz is not part of the platform.** It is played with an external quiz tool (e.g. Kahoot) at the party. With it went the server-side quiz check (MG-08), the start by QR code (MG-13), the minigame panel of the event screen (SCR-01, SCR-05) and the quiz card of the start page (5.6).
- **Attempts are unlimited.** A guest plays a game as often as they like; the best result counts.
- **The contract for the world project** is the package format (4.1) and the platform SDK (4.3), each with its own version, described by documents and types attached to every release (4.8).
- The first games planned by the world project are a **jigsaw puzzle** and a **2D side-scrolling downhill jump & run**. The format is checked against both (4.1, "Scoring" and "Variants").
- **Games are different, and the format leaves the differences to the manifest:** how a score is read and ranked (`scoring`) and which difficulty levels, levels or stages a game has (`variants`). The platform reads these declarations; it never needs to understand a game's mechanics.

The platform is built in two epics: **epic 7** (format, SDK, import, running, results) and **epic 7.1** (saved progress, leaderboards, the achievement trigger). The SDK of epic 7 already has the methods of epic 7.1 and reports them as not available (capabilities, 4.3), so neither the format version nor the SDK version changes with epic 7.1.

## 4.1 Minigame Package (format version 1)

A minigame is one gzip-compressed tar archive (`tar.gz`). `manifest.json` stands at the root of the archive, without a wrapping folder, as in the world and the theme package. Every other file of the game lies at the root or in folders the maker chooses (changed 2026-12-11, story 7e: the validator never required folders).

```text
manifest.json
game/index.html          # the entrypoint (any path)
game/main.js             # the game, with its engine bundled
game/assets/…            # pictures, sounds, fonts, data
preview/thumbnail.png    # optional
docs/…                   # optional: credits, licences
```

**Manifest.** Exactly these fields; an unknown field is refused, like in the other packages.

```json
{
  "kind": "zappaloo-minigame",
  "formatVersion": 1,
  "id": "puzzle",
  "name": "Hochzeitspuzzle",
  "version": "1.0.0",
  "description": "Setz das Bild des Brautpaars zusammen.",
  "author": "Zappaloo World",
  "entrypoint": "game/index.html",
  "engine": { "name": "phaser", "version": "4.2.1", "runtime": "bundled" },
  "sdkVersion": 1,
  "scoring": { "type": "time", "ranking": "ascending" },
  "plausibility": { "minDurationMs": 20000 },
  "variantLabel": "Schwierigkeit",
  "variants": [
    { "id": "leicht", "name": "Leicht" },
    { "id": "mittel", "name": "Mittel", "plausibility": { "minDurationMs": 60000 } },
    { "id": "schwer", "name": "Schwer", "plausibility": { "minDurationMs": 120000 } }
  ],
  "presentation": { "thumbnail": "preview/thumbnail.png", "orientation": "any" },
  "credits": "Musik: …"
}
```

| Field | Required | Rule |
|---|---|---|
| `kind` | yes | `zappaloo-minigame` |
| `formatVersion` | yes | The version of this package format: `1`. A package of a version the platform does not read is refused, with a finding that names the version read. |
| `id` | yes | The stable identity of the game: 1–40 characters, lower-case letters, digits and `-`, starting with a letter. Clickable objects and NPCs of the world name it in `minigameId` (14.2). A new version of a game keeps its `id`. |
| `name` | yes | The display name, 1–40 characters. |
| `version` | yes | The version of this release of the game, semantic versioning (`MAJOR.MINOR.PATCH`). Independent of the format version and the SDK version. |
| `description` | yes | 1–200 characters. |
| `author` | yes | 1–80 characters. |
| `entrypoint` | yes | The path of the HTML file that starts the game, relative to the root; the file must exist. |
| `engine` | yes | `name`: the engine, 1–40 characters of lower-case letters, digits and `-` (e.g. `phaser`, `plain`); `version`: its version, 1–40 characters, informational; `runtime`: `bundled`, the only value of format version 1. The game brings its engine in the package; the platform provides no engine. A runtime `platform` (an engine served by the platform) may come with a later format version. |
| `sdkVersion` | yes | The major version of the platform SDK the game is written for: `1`. A package that names an SDK version the platform does not serve is refused. |
| `scoring` | yes | How the platform reads and ranks the score of an attempt (see "Scoring"). |
| `plausibility` | no | Bounds the server checks for every result (4.4): `minScore`, `maxScore` (numbers), `minDurationMs` (whole milliseconds). Each is optional. |
| `variants` | no | The game's difficulty levels, levels or stages (see "Variants"): 1–20 entries, each with `id` (1–40 characters, lower-case letters, digits and `-`, starting with a letter, unique in the game), `name` (1–40 characters), optional `plausibility`, whose bounds replace those of the game for this variant, each bound on its own, and optional `requires`, the ids of the variants a guest must have completed before this one is unlocked (see "Variants"). The order of the list is the order in which the platform shows them. |
| `variantLabel` | with `variants` | What the variants are called, 1–20 characters, e.g. `Schwierigkeit`, `Level` or `Etappe`; shown as the heading of the variants on the website and in the admin's list. Required when `variants` is given, refused without it. |
| `presentation` | no | `thumbnail`: the path of a PNG, JPEG or WebP picture of the package, at most 512 × 512 pixels, named with the extension of its format (it is served by its extension; story 7e), shown in the admin's list and on the website's games page; `orientation`: `landscape`, `portrait` or `any` (default `any`). |
| `credits` | no | Credits and licences as plain text, at most 2000 characters. |

**Scoring.** A game has one score, a number, of one of these types:

| `type` | Value of the score | `ranking` | Example |
|---|---|---|---|
| `points` | a whole number ≥ 0 | `descending` | jump & run: points collected |
| `distance` | a number ≥ 0, in the `unit` the manifest names (e.g. `m`) | `descending` | jump & run: metres downhill |
| `time` | whole milliseconds ≥ 0; the platform shows them as m:ss.cc | `ascending` | jigsaw puzzle: time to solve |
| `moves` | a whole number ≥ 0 | `ascending` | jigsaw puzzle: pieces moved |
| `completion` | none (the attempt has no score); an unsolved attempt ends with `completed: false` | `none` | a riddle that is solved or not |

`scoring` has `type`, `ranking` (`descending`: higher is better, `ascending`: lower is better, `none`: no leaderboard) and, for `points` and `distance`, an optional `unit` of 1–10 characters shown after the value. `completion` requires `ranking` `none`, the other types require `ascending` or `descending`. A game of the type `completion` may finish an attempt unsolved (`completed: false`, decided 2026-12-11, story 7e), and the minimum duration does not apply to such a result: giving up quickly is no cheat. Of the planned games, the jigsaw puzzle reports `time` (ascending) and the jump & run `points` or `distance` (descending). `scoring` is the same for all variants of a game.

**Variants** (decided 2026-12-10). A game may have variants: difficulty levels (the jigsaw puzzle: Leicht, Mittel, Schwer), levels or stages (the jump & run). A game without `variants` has exactly one variant, which is not shown.

- **One attempt is one variant.** The game names it in `start({ variant })`; the result's `completed`, its score and the plausibility check belong to that variant.
- **Completion is per variant only.** A game with variants is never "completed" as a whole: the statistics, the website and the SDK show the completion of each variant (e.g. "Schwer: 12 Gäste"). An achievement can target one variant, any variant or all variants (ACH-07).
- **Each variant has its own leaderboard** (4.6): times of an easy and a hard puzzle are not comparable.
- **Stages played in a row** are one attempt each: the jump & run calls `finish` at the end of level 1 and `start({ variant: "level-2" })` for the next. "Completed level 3" is the completion of the variant `level-3`.
- **Unlocking** (decided 2026-12-10). A variant with `requires` is locked for a guest until they have completed every variant it names; a variant without it is always open (the jigsaw's difficulty levels). The validator refuses an id that is not a variant of the game and a cycle. Unlocks are not stored: they follow from the stored completions, so they work without saved progress (from epic 7 on), and a new version with other `requires` applies at once to the completions already stored. `init()` tells the game per variant whether it is unlocked, so it builds its level menu from that; the server refuses `start()` of a locked variant (`locked`). In the mode `test` and in the game preview every variant is open (the preview can simulate locks). What happens inside a variant (checkpoints, a half-solved puzzle) stays the game's business, kept in its saved progress (4.5).

  ```json
  "variantLabel": "Level",
  "variants": [
    { "id": "level-1", "name": "Level 1" },
    { "id": "level-2", "name": "Level 2", "requires": ["level-1"] },
    { "id": "level-3", "name": "Level 3", "requires": ["level-2"] },
    { "id": "bonus", "name": "Bonus", "requires": ["level-1", "level-2", "level-3"] }
  ]
  ```
- **Resuming** (decided 2026-12-10). An attempt stays open when the game is closed, so a half-solved puzzle can be finished another day: `start({ variant, resume: true })` continues the guest's open attempt of that variant (or starts one when there is none). The guest has at most one open attempt per variant; `start()` without `resume` abandons it and starts a new one. The game reports the time it was actually played as its score, and the server's duration runs from the first start to `finish`, so it is never shorter and the plausibility check stays valid. The game keeps the state of the puzzle in its saved progress (4.5).
- A new version of a game may add, remove or reorder variants. The results of a variant that the new version no longer has are kept, hidden, like those of a removed game, and count again when a later version brings the variant back with the same `id`. An attempt of such a variant that is still open is closed as abandoned when the game sends its result, which is refused as `unavailable` (story 7e).

**Files and limits.** The validator (MG-15) refuses a package unless:

- The upload is a gzip-compressed tar archive of at most 20 MB, at most 50 MB unpacked, with at most 1000 files and folders, no file larger than 10 MB.
- It holds only regular files and folders with relative paths: no links, no absolute paths, no `..`. Names consist of letters, digits, `.`, `_` and `-`, do not start with `.`, and are case-sensitive.
- Every file has one of the types `.html`, `.js`, `.mjs`, `.css`, `.json`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.svg`, `.mp3`, `.woff2`, `.txt` and `.md`, and a PNG, JPEG, WebP or MP3 file is one by its content. Sound is MP3 only, because OGG does not play reliably in Safari on iOS.
- `manifest.json` is valid against the format, the `entrypoint` and the `thumbnail` exist.

It warns (and still imports) when the entrypoint does not load the SDK script (`sdk_script_missing`, see 4.3). Nothing of the package is executed during validation.

**Rules a game must follow** (part of the format document):

- It runs in a sandboxed frame without an origin of its own (4.2): no cookies, no `localStorage`, `sessionStorage` or `IndexedDB` (they throw), no pop-ups, no navigation of the page, no `alert`. Progress is kept through the SDK (4.5).
- It loads only files of its own package (relative URLs) and the SDK script; requests to any other address are blocked.
- It is playable with touch on a smartphone and with mouse or keyboard on a computer, and fits any size of the frame (the platform gives it the whole screen).
- It starts its sound only after a tap or click inside the game (iOS allows audio per frame only after a gesture in it).
- It offers its own way to play again and its own close button, which calls `exit()`; the platform has none (decided 2026-12-11, 4.2), except for a game that has not loaded (4.2).
- It loads only what the platform's Content Security Policy allows (4.2, "Isolation"): no `eval`, no other address. The game preview sends the same policy, so a game that breaks it fails there first (story 7e).

## 4.2 Running a Minigame

A minigame is started from its clickable object or NPC in the game world (action `minigame`, 14.2) and, from epic 7.1, from the website's page "Spiele & Ranglisten" (4.6). Only an **active** game can be started (4.7); an object whose minigame is missing or inactive has no action (no indicator, no label, a tap does nothing).

- **Confirmation in the game world** (decided 2026-12-10): a tap on a minigame's object or NPC (or Enter, or the arrival at it) does not start the game at once. A dialogue in the style of the game's boxes shows the game's thumbnail, name and description with the buttons "Spielen" and "Abbrechen"; while it is open the player's figure waits. "Abbrechen", Escape or a tap beside the dialogue closes it and the guest stays in the world, which is untouched. Only "Spielen" tears the world down and opens the game. A game can take a while to load, and a misclick happens quickly in the world. The dialogue asks the server for the active games again (`GET /api/minigames`): the world's list is read when the world loads and may be old by now (story 7e). The game then starts at the address of its current import; a game that was switched off or removed meanwhile is not started, and the dialogue says "Dieses Spiel ist gerade nicht verfügbar."; when the list cannot be read, the game starts as the world knows it. On the website, "Jetzt spielen" starts the game without this dialogue, since the button already says what it does.
- **Full screen.** The game opens in an overlay over the whole screen, in an `iframe` with its entrypoint. The platform has **no close button of its own** (decided 2026-12-11, after the spike on the project owner's iPhone): the game is responsible for one and calls `exit()`; closing then returns to the world (or the page). A game that does not load (its SDK has not greeted the platform within 10 s: a broken package, a stale address) gets the text "Das Spiel lädt nicht." and a button "Zurück", which closes the overlay at once and returns to the world or the page (decided 2026-12-11, story 7e: decision 17 relaxed for this case only; the label was "Zurück zur Welt" until story 7.1b, when games came to start from the website too). A game that has loaded and then hangs leaves no button, so a reload of the page is the way out (it returns to the world, MG-01). When the game's `orientation` does not fit the phone's (e.g. a landscape game on an upright phone), the overlay asks the guest to turn the phone (iOS cannot lock the orientation).
- **The world is torn down** (decided 2026-12-10, as a precaution for the memory of phones): when a minigame starts from the game world, the app remembers the map, the position and the direction of the player and destroys the game world, sound included. When the minigame closes, the world is loaded again (with its loading animation) and the player stands on the same map, at the same position, facing the same way. The position is kept in the tab's `sessionStorage` too, so a reload of the page during a minigame returns there. When the map no longer exists (a new world package was imported meanwhile), the usual entry applies (14.4). The world's state comes from the server as on every load: finds, quests, NPCs, guests.
- **From the website** the game opens the same way, and closing it returns to the page (mock decision 28).
- **Isolation.** The `iframe` has `sandbox="allow-scripts"` and no `allow-same-origin`, so the game runs without an origin: it has no access to the platform's cookies, session, storage, API or page. It talks to the platform only through the SDK (4.3). The game's files are served without sign-in (like the theme's fonts; they hold nothing private) at `/minigames/<id>/<import id>/<path>`, with `Access-Control-Allow-Origin: *` (a frame without an origin loads them cross-origin) and, on the HTML files, a Content Security Policy that allows scripts, styles, pictures, sound, fonts, workers and requests only from the game's own folder, the SDK and `blob:`/`data:` URLs. The headers (decided in story 7c, `backend/src/minigame/headers.ts`; the media types and the policy live in `shared/src/minigame-headers.ts`, which the game preview uses too, story 7e): `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: public, max-age=31536000, immutable` (the import id is in the address) and `Accept-Ranges: bytes` (single byte ranges are answered with 206, because iOS asks for sounds in ranges). The Content Security Policy, on HTML and SVG files, names the game's own folder and the SDK file as absolute addresses of the request's origin, because `'self'` would allow the whole origin, including the API: `default-src 'none'; script-src <own folder> <SDK file> 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src <own folder> 'unsafe-inline'; img-src <own folder> data: blob:; media-src <own folder> data: blob:; font-src <own folder> data:; connect-src <own folder> data: blob:; worker-src <own folder> blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'; sandbox allow-scripts`. Inline scripts and styles are allowed (a frame without an origin gains nothing from them); `eval` is not, WebAssembly is. Only the current import of a game answers; the address of a replaced import and of a removed game gives 404.
- **Pause.** While the app is hidden (another app, the lock screen) the SDK tells the game to pause, and to resume when it is back (4.3). A game that keeps progress saves it on `pause`, because iOS may end a hidden tab without warning.
- **Closing.** When the guest closes the game (or the game calls `exit()`), the SDK sends `closing`; the platform waits until the game's SDK calls of the next 2 seconds are answered (e.g. its last `saveProgress`), at most 5 seconds, and then removes the frame. An open attempt stays open (4.4).

## 4.3 Platform SDK (version 1)

The platform supplies the SDK; a game does not bundle a copy of it. The game's entrypoint loads it with a fixed address:

```html
<script src="/minigame-sdk/1/sdk.js"></script>
```

The game preview serves the same script at the same address, so one package runs unchanged in the platform and in the preview (MG-20). The script is built from the workspace module `shared/src/minigame-sdk/` (no Phaser, no dependency; `scripts/minigame-sdk`): the frontend build writes it to `/minigame-sdk/1/sdk.js` next to the app's files, and the dev servers answer the address. The host side of the protocol (`createMinigameHost`) lives in the same module and is shared by the app and the preview; it takes a `MinigameBackend` (the server in the app, a session in memory in the preview) and does the checks of the frame's requests, the attempt bookkeeping, the retries and the closing wait. The script defines `window.zappaloo`. Its TypeScript types (`zappaloo-minigame-sdk.v1.d.ts`) are attached to every release (4.8).

**Methods** (every method returns a promise; illustrative types, the SDK document is binding):

```typescript
interface ZappalooSdk {
  /** Call once when the game has loaded. */
  init(): Promise<Session>;
  /** Starts an attempt of a variant (required when the manifest has variants), or with resume continues the open one. */
  start(options?: { variant?: string; resume?: boolean }): Promise<{ attemptId: string; resumed: boolean }>;
  /** Ends the current attempt (the one the last start() gave) with its result. */
  finish(result: { completed: boolean; score?: number; data?: unknown }): Promise<FinishResult>;
  /** Replaces the guest's saved progress of this game (≤ 64 KB of JSON). */
  saveProgress(data: unknown): Promise<{ saved: boolean }>;
  /** The leaderboard of a variant (required when the manifest has variants), or null where there is none. */
  getLeaderboard(options?: { variant?: string; limit?: number }): Promise<Leaderboard | null>;
  /** Asks the platform to close the game. */
  exit(): void;
  /** "pause" when the app is hidden, "resume" when it is back, "closing" before the platform removes the game. */
  on(event: "pause" | "resume" | "closing", listener: () => void): void;
}

interface Session {
  sdkVersion: 1;
  mode: "play" | "test" | "preview";
  player: { name: string };
  game: { id: string; version: string };
  /** One entry per variant; a game without variants has one entry with the variant id "". */
  stats: {
    variant: string;
    unlocked: boolean;
    openAttempt: boolean;
    attempts: number;
    best: number | null;
    completed: boolean;
  }[];
  progress: { data: unknown; savedByVersion: string } | null;
  capabilities: { progress: boolean; leaderboard: boolean };
}

interface FinishResult { best: number | null; newBest: boolean; completed: boolean }

interface Leaderboard {
  entries: { rank: number; name: string; score: number; me: boolean }[];
  me: { rank: number; score: number } | null;
}
```

- **Data passed to the game** (MG-02): the player's display name (as on their figure's name tag), the game's id and version, the mode, the guest's own statistics of this game per variant (unlocked, an open attempt to resume, attempts, personal best, completed once), their saved progress and the capabilities. Nothing else: no user or event id, no email, no figure.
- **Attempts.** `start()` gets a server-issued attempt id (4.4); a game with variants names the variant, a game without none (`invalid` otherwise). `finish()` ends it with one result: `completed` (the game's objective was reached), `score` as `scoring` declares (left out for `completion`) and optional game-specific `data` of at most 4 KB of JSON. To play again without leaving the game, it calls `start()` again; an attempt that was started and not finished is then closed as **abandoned** (counted as played, without a result). With `resume: true` the open attempt of the variant is continued instead (4.1, "Resuming"). Completion and score are one call, so a completion cannot be stored without its score or the other way round.
- **Capabilities.** `capabilities.progress` and `capabilities.leaderboard` say whether the platform keeps progress and shows leaderboards. They were `false` in epic 7: `progress` is `true` since story 7.1a, `leaderboard` since story 7.1b, and `leaderboard` is always `false` for a game with `ranking` `none`. While one is `false`, `saveProgress` answers `{ saved: false }`, `getLeaderboard` answers `null` and `progress` is `null`; the game must work without them (the puzzle starts a fresh picture, the jump & run starts at its first stage).
- **Modes.** `play`: a guest plays and everything is stored. `test`: the admin's test play (MG-22): the same calls, nothing is stored, the answers are made up from the call. Its capabilities are those of play, so the game takes the same path: `saveProgress` is checked as in play and answers `{ saved: true }` without keeping anything, and `init` always returns `progress` `null` (decided 2026-12-11, story 7.1a; resuming from saved progress is tried in the game preview, MG-20). `getLeaderboard` answers the event's real leaderboard of the variant, read only: no entry is marked as the player's and `me` is `null`, since a test stores no result (decided 2026-12-11, story 7.1b). `preview`: the game preview's mock host (MG-20).
- **Errors.** A promise rejects with an error whose `code` is one of `no_host` (no platform answered within 10 s of `init`), `offline` (the platform could not reach the server, after retries), `not_started` (`finish` without an open attempt), `invalid` (the result does not match the manifest or the limits), `implausible` (outside the plausibility bounds; the attempt is closed without a result), `locked` (the variant is not unlocked for the guest), `unavailable` (the game was switched off or removed meanwhile, or the platform refuses the call: the feature or the guests' world access is off, the platform is closed or not set up, the session ended; story 7e) and `internal`. The host retries a request that failed for the network three times within about 10 s before it answers `offline`; `finish` is idempotent per attempt, so the game may call it again with the same result after `offline`; so is the test play's `finish` (story 7e).
- **Protocol.** The SDK script and the host (the app around the frame) talk through `postMessage`: on load the SDK sends a greeting to its parent, the host answers with a `MessagePort`, and every call is a request with an id and its answer over that port, each message carrying the protocol version. Every greeting gets a port of its own, the host answers a request on the port it came on and closes none before the end, so a request is not lost when a repeated greeting crosses a welcome on a busy phone (story 7e). The host accepts messages only from its own frame. The SDK document describes the messages; games use the methods, not the messages.
- **Versions.** The SDK has a major version, `sdkVersion` in the manifest. A change that breaks games raises it; the platform then serves the new major version at a new address and keeps the old one as long as it reads packages that name it. New optional methods or fields do not raise it.

## 4.4 Attempts, Results and Tamper Protection

Results are not accepted blindly. Protection is proportionate to a private event and to games that are a pastime (MG-07, MG-08):

- **Attempts.** `start()` asks the server for an attempt (`POST /api/minigames/<id>/attempts`); the server stores it with the guest, the game, the variant, the game's version and the time, and answers its id. A guest has at most one open attempt per game and variant; `start()` without `resume` closes the open one as abandoned, and with `resume` continues it. Closing the game leaves an attempt open; it has no expiry, and the statistics count it as played. The server refuses the start of a variant that is locked for the guest (`locked`, 4.1).
- **Results.** `finish()` sends the result for the attempt. The server accepts it only for an open attempt of the same guest and game, once; it measures the **duration** itself, from the start to the result, and does not take it from the game. It checks the result against the manifest (score type, no score for `completion`, the size of `data`) and the `plausibility` bounds of the attempt's variant (those of the game where the variant has none); a result outside them is refused (`implausible`) and the attempt closed without a result.
- **Checks on every call** (ACS-07): the guest is signed in, belongs to the event, has guest access to the game world (MAP-19), the feature `minigames` is on (CFG-03), the game exists and is active.
- **Storage.** One generic table for every game: an attempt row holds `eventId`, `userId`, `minigameId`, the variant, the game's version, the start, and once finished `score`, `duration`, `completed`, `resultData` and `createdAt` (the time of the result) (MG-05). Abandoned attempts keep their start only. Attempts and saved progress are minigame results in the sense of DATA-02 and SEC-08.
- **First completion.** The first attempt of a guest with `completed` = true in a variant is that variant's completion for that guest; completions are the triggers of the achievements of epic 7.1 (ACH-07). Completions are stored from epic 7 on, so the achievement counts them too.

## 4.5 Saved Progress (epic 7.1)

A game can keep one value per guest: the stage reached, unlocked levels, a half-solved puzzle, settings. A game without an origin has no storage of its own, so the platform keeps it.

- `saveProgress(data)` replaces the guest's progress of this game with `data`, at most 64 KB of JSON (enough for a puzzle of several hundred pieces in each difficulty level; changed 2026-12-10, it was 16 KB). It is one value per game: a game with variants keeps the state of each in it. `init()` returns it with the version of the game that saved it. `null` is a valid value and means "nothing saved": `saveProgress(null)`, or a call without data, stores `null`, and `init` then returns `progress: { data: null, savedByVersion }`. A game that starts over saves `null`.
- Progress is kept when a new version of the game is imported; the game decides whether to read, migrate or ignore what an older version saved (decided 2026-12-10). It is kept, hidden, when the game is removed, and is there again when the same `id` is imported again.
- Progress is not a result: it does not count for leaderboards, and the platform does not read it.
- **Implementation (story 7.1a).** The table `minigame_progress` (event, user, game id, the value as JSON, the version that saved it, the time) holds one row per guest and game; like the attempts it has no foreign key to the game and is deleted with the membership (SEC-08) and with the guest's own account deletion (ACC-12). `PUT /api/minigames/<id>/progress` with `{ data }` replaces it, with the checks of every call (4.4) and the limit checked again by the server (`invalid` above 64 KB, the progress before stays); `GET /api/minigames/<id>/session` returns it. The test play's `PUT /api/admin/minigames/<id>/test/progress` checks the same and stores nothing.

## 4.6 Highscores and Leaderboards (epic 7.1)

Highscores are managed centrally by Zappaloo, not by each game (MG-09).

- **Ranking.** Every variant has its own leaderboard (a game without variants has one). Each guest's best result in the variant counts, by the game's `ranking`: of the attempts with a score, the highest (`descending`) or the lowest (`ascending`); a tie is ranked by the earlier result. A game with `ranking` `none` has no leaderboard; the platform counts who completed each variant.
- **In the game.** `getLeaderboard({ variant })` gives the top entries of the variant (default 10, at most 50) and the guest's own rank and best; `finish()` answers the personal best and whether this was a new one, so the game can show both on its end screen.
- **On the website.** The page "Spiele & Ranglisten" (mock `highscores`; renamed "Minispiele" with story 7.3f, decided 2026-12-13, where it also gets the entry "Erlebniswelt" with the leaderboard of GAME-61) lists the active games; each has its leaderboard (a game with variants one per variant, chosen with chips under its `variantLabel`) with the guest's own row highlighted, the guest's personal best and number of attempts, and "Jetzt spielen", which starts the game full screen without the game world; closing it returns to the page (MG-13, WEB-05).
- There is no leaderboard on the event screen and no information panel in the game world (decided 2026-12-10). Leaderboards are read when they are shown, not live.
- **Who is ranked** (decided 2026-12-11, story 7.1b): every member of the event with a stored result, whatever their role: a guest, a helper, the couple. The admin's test play stores nothing (MG-22), and an admin can reset one person's results in a game (4.7, MG-26), e.g. after trying it in play.
- **The page** (decided 2026-12-11, story 7.1b; mock `highscores`): reached from "Mehr" while the feature `minigames` is on and the guest has access to the game world (MAP-19), like the game itself. With several active games, chips choose the game. The leaderboard shows the top 10 of the selected variant and, below a gap, the guest's own row when they are not among them. The card "Deine Bestleistung" follows the selected variant: the best, the rank and the attempts in it (a game is never ranked as a whole, 4.1). A variant the guest has not unlocked is a greyed chip with a lock; it can still be chosen, and its leaderboard is shown with a line that names what unlocks it. A game with `ranking` `none` shows per variant how many guests completed it and whether the guest did.
- **Implementation (story 7.1b).** The ranking is computed from the attempts when it is read: per member the finished attempts of the variant with a score, the best by the ranking, of equal scores the earlier result; then the members by their best, of equal bests the earlier result. `GET /api/minigames/<id>/leaderboard?variant=&limit=` answers the SDK with `{ leaderboard }` (`null` for `ranking` `none`), the test play's `GET /api/admin/minigames/<id>/test/leaderboard` the same, read only; `GET /api/minigames/rankings` answers the page with every active game and its variants, each with its top 10, the guest's own row, best, rank and attempts, completion, unlock and the number of guests who completed it. All with the checks of every call (4.4).

## 4.7 Importer and Overview ("Minispiele")

The admin page **"Minispiele"** (admins only) is richer than the importers of the world and the theme, because an event has several games:

- **Import.** The admin uploads a package (media type `application/vnd.zappaloo.minigame`, at most 20 MB, like the world package's own type; the theme's `application/gzip` parser has a smaller limit); the validator checks it (MG-15) and lists every finding of a refused package, as for the other packages. A package with a new `id` adds a game, which is **inactive** until the admin switches it on. A package with the `id` of an imported game replaces it (any version, also an older one): its results, progress and switch stay. The files of the replaced version are removed after the database has committed the import.
- **The list** of all imported games, each with its thumbnail, name, id, version, description, author, engine, scoring (type and ranking), its variants under their `variantLabel`, the time of the import and the size of the package, its statistics (guests who played, attempts, and guests who completed each variant), the world's objects and NPCs that name it in `minigameId`, and the warnings of its import.
- **"Aktiv" switch** per game. An inactive game is not on the website's games page, its objects in the world have no action, and the server refuses its start; its results stay and count again when it is switched on.
- **"Testen"** opens a game, also an inactive one, in the same overlay with the real SDK in the mode `test`: nothing is stored (MG-22).
- **Removing** a game removes its package after a confirmation; its results and progress are kept, hidden, and are there again when a package with the same `id` is imported.
- **Resetting a person's results** (decided 2026-12-11, story 7.1b; MG-26): each game's card lists the people who have attempts or saved progress in it; the admin chooses one and holds "Zurücksetzen". It deletes that person's attempts of the game (results, completions, open attempts) and their saved progress of it, so they leave the game's leaderboards and its unlocks start again for them. Other games and the person's achievements stay (an achievement is never taken back). Audited as `minigame.reset` with the game and the person.
- **In "Erlebniswelt"** the admin can now assign the action `minigame` to a clickable object or NPC, with any imported game (14.4, MAP-15); a preset `minigame` whose game is not imported stays a warning (MAP-08).
- Imports, the switch, removals and resets are audited (`minigame.import`, `minigame.enable`, `minigame.disable`, `minigame.remove`, `minigame.reset`) and appear on the card "Zuletzt". Each entry keeps the game's name, so "Zuletzt" names a removed game too (story 7e).
- An upload above 20 MB is refused before it is read (413) with "Das Paket ist grösser als 20 MB."; the world and the theme importers name their own limits the same way (story 7e).

## 4.8 The Contract for the World Project

The minigames are made in the world project. Like the world package (19.7, "Checking a package outside the platform"), every release of the platform attaches the contract as single files, so the world project pins the version it targets:

- **The format document** `minigame-v1.md` (layout, limits, manifest fields, scoring, the rules a game must follow) and the **JSON Schema** `minigame-manifest.v1.schema.json`, both generated from the platform's own definition in `shared/` by `npm run schemas`; a test fails when the committed schema differs from what the platform checks.
- **The SDK document** `minigame-sdk-v1.md` (methods, modes, capabilities, errors, retries, the protocol, the sandbox and the CSP a game lives in) and the **types** `zappaloo-minigame-sdk.v1.d.ts`, both generated by `npm run schemas` into `dist/formats`. The types come from `shared/src/minigame-sdk/types.ts`, which the SDK code is compiled against, so they cannot drift; a test compiles the generated file.
- **`zappaloo validate <file>`** checks a minigame package with the platform's whole validator; it tells minigame, world and theme packages apart by `kind` in `manifest.json`.
- **The game preview** (`game-preview/`) runs a local minigame package (a path that it watches, or an upload) in the same sandboxed frame with the real SDK script and a mock host: it shows the validator's findings and every SDK call with its answer, lets the developer set the player's name and switch the capabilities on and off, and keeps progress and a made-up leaderboard for the session.

The repository builds a small test minigame package for its own tests (`npm run build:test-minigame`); it is not attached to a release.

## 4.9 Requirements

| ID | Requirement | Prio |
|---|---|---|
| MG-01 | A minigame runs full screen in a sandboxed frame over the game world or the website; when it starts from the game world, the world is torn down, and when it closes the world is loaded again with the player on the same map, at the same position and facing the same way, also after a reload of the page during the minigame (changed 2026-12-10, epic 7: minigames were Phaser scenes and the world was paused). | Must |
| MG-02 | Through the SDK the platform passes to a minigame only the player's display name, the game's id and version, the mode, the guest's statistics of this game per variant (attempts, personal best, completed), their saved progress and the capabilities (changed 2026-12-10, epic 7). | Must |
| MG-03 | A minigame reports each attempt through the SDK to the central minigame API: a start, then one result with `completed`, a score as its manifest's `scoring` declares, and optional game-specific data of at most 4 KB of JSON (changed 2026-12-10, epic 7). | Must |
| MG-04 | Minigames never access the database, the platform's API, its cookies or its storage: they run in a frame sandboxed without an origin and talk to the platform only through the SDK (changed 2026-12-10, epic 7). | Must |
| MG-05 | Each result record contains at least `eventId`, `userId`, `minigameId`, `score`, `duration`, `resultData` and `createdAt`; all minigames share one generic storage structure; the duration is measured by the server (changed 2026-12-10: the duration). | Must |
| MG-06 | A guest can play a minigame any number of times and restart it without leaving it (a new start closes an attempt still open as abandoned); an attempt stays open when the game is closed and can be resumed later, at most one open attempt per variant; every attempt is stored and the personal best is derived from them (changed 2026-12-10, epic 7: unlimited attempts, restart, resume). | Must |
| MG-07 | The server rejects a result submission unless the user is authenticated, belongs to the event, may access the minigame, the minigame ID is valid, score/duration/results are plausible, and the submission is allowed for this attempt. | Must |
| MG-08 | Each attempt starts with a server-issued attempt ID and a result is accepted only once, for an open attempt of the same user and game; the server checks the plausibility bounds of the game's manifest (minimum and maximum score, minimum duration) (changed 2026-12-10, epic 7: the couple quiz is not part of the platform, so the server-side quiz check is dropped). | Must |
| MG-09 | Highscores are managed centrally: best results of the event, personal best, current rank, top players per minigame and variant, and number of attempts; every variant has its own leaderboard, each guest's best result in it counts by the game's ranking, and a tie goes to the earlier result (changed 2026-12-10: the ranking rule and the variants). | Must |
| MG-10 | Leaderboards are shown inside a minigame (through the SDK) and on the website's page "Spiele & Ranglisten" (changed 2026-12-10, epic 7.1: not on the event screen, not as a panel in the game world). To change with story 7.3f (decided 2026-12-13): the page is renamed "Minispiele" and also has the leaderboard of the game world (GAME-61). | Should |
| MG-11 | Minigames are imported as packages, one per game, identified by the `id` of their manifest; clickable objects and NPCs reference a minigame by its `minigameId` (changed 2026-12-10, epic 7: minigames shipped with the platform code). | Must |
| MG-12 | On a smartphone a minigame fills the screen, and the overlay asks to turn the phone when the game's orientation does not fit; the format requires games to be playable with touch (changed 2026-12-10, epic 7). | Should |
| MG-13 | A minigame can be started from the website's page "Spiele & Ranglisten" without the game world; closing it returns to the page (changed 2026-12-10, epic 7.1: no start by QR code). To change with story 7.3f (decided 2026-12-13): the page is renamed "Minispiele". | Should |
| MG-14 | A minigame package is a `tar.gz` with `manifest.json` at its root (`kind` `zappaloo-minigame`, a format version, `id`, `name`, `version`, `description`, `author`, `entrypoint`, `engine` with the runtime `bundled`, `sdkVersion`, `scoring`, optional `plausibility`, `variants` with `variantLabel`, `presentation` and `credits`) and the files of the game with its engine; a package of a format or SDK version the platform does not read is refused (added 2026-12-10, epic 7). | Must |
| MG-15 | A validator checks the whole minigame package without executing it (archive, sizes, paths, links, file types and contents, the manifest, the entrypoint and the thumbnail) and refuses an invalid one with all its findings; an entrypoint that does not load the SDK is a warning (added 2026-12-10, epic 7). | Must |
| MG-16 | The format document and the JSON Schema of the manifest, generated from the platform's definition and kept equal to its checks by a test, and the SDK document and its TypeScript types are attached to every release; `zappaloo validate` checks a minigame package (added 2026-12-10, epic 7). | Must |
| MG-17 | The admin imports minigame packages on the page "Minispiele": a new `id` adds a game, a known `id` replaces its version and keeps its results, progress and switch; the page lists every imported game with its metadata, thumbnail, statistics, the world's objects that name it and its import warnings; a game can be removed, its results and progress kept hidden until the same `id` is imported again; imports, switches and removals are audited (added 2026-12-10, epic 7). | Must |
| MG-18 | A minigame's files are served only from its own folder of the imported package, with headers that let a frame without an origin load them, and with a Content Security Policy that allows the game nothing but its own files, the SDK, `blob:` and `data:` (added 2026-12-10, epic 7). | Must |
| MG-19 | The platform serves the SDK version 1 at `/minigame-sdk/1/sdk.js`: `init`, `start`, `finish`, `saveProgress`, `getLeaderboard`, `exit` and the events `pause`, `resume` and `closing` (the platform waits for the game's last calls before it removes the frame), with the modes, capabilities, error codes and retries of 4.3, over a versioned message protocol between the frame and the app (added 2026-12-10, epic 7). | Must |
| MG-20 | The game preview runs a local minigame package (watched for changes) or an uploaded one in the sandboxed frame with the real SDK and a mock host that shows the validator's findings and every SDK call, sets the player's name and the capabilities, and keeps progress and a made-up leaderboard for the session (added 2026-12-10, epic 7). | Should |
| MG-21 | Each imported minigame has an "Aktiv" switch, off for a newly imported game and kept when a new version is imported; an inactive game is not offered on the website, its objects in the world have no action, and the server refuses its start; its results stay (added 2026-12-10, epic 7). | Must |
| MG-22 | The admin can play any imported minigame, also an inactive one, from "Minispiele" in the mode `test`, in which nothing is stored (added 2026-12-10, epic 7). | Should |
| MG-23 | A minigame can save one progress value per guest (at most 64 KB of JSON) and receives it at `init` with the version that saved it; progress is kept when a new version is imported, does not count for leaderboards, and the capability `progress` is on (added 2026-12-10, epic 7.1). | Should |
| MG-24 | Before a minigame starts from the game world, a confirmation dialogue shows the game's thumbnail, name and description with "Spielen" and "Abbrechen"; aborting (also with Escape or a tap beside it) leaves the world untouched, and only "Spielen" tears the world down; the platform's overlay has no close button: the game closes itself with `exit()`, and only a game that has not loaded within 10 s gets "Zurück" (added 2026-12-10, changed 2026-12-11, epic 7: the game provides its own button; story 7e: the way back from a game that does not load; story 7.1b: "Zurück" instead of "Zurück zur Welt", the same from the website). | Must |
| MG-25 | A minigame can declare variants (difficulty levels, levels or stages) with their own plausibility bounds; each attempt belongs to one variant, and completion and the personal best are kept per variant, never for the game as a whole; the results of a variant that a new version drops are kept hidden until a version brings it back; a variant can require other variants to be completed first, which the server enforces and `init` reports (added 2026-12-10, epic 7). | Must |
| MG-26 | On the page "Minispiele" the admin can reset one person's results in one game: after a hold-to-confirm their attempts of the game (results, completions, open attempts) and their saved progress of it are deleted, so they leave its leaderboards; other games and the person's achievements stay; the reset is audited (added 2026-12-11, epic 7.1, story 7.1b). | Should |

---

# 5. Classic Website

The website is a full part of the platform, not just an add-on to the game world.

It must work independently of Phaser and make all important information accessible.

## 5.1 Possible Pages and Content

- Home page.
- Event description.
- Programme and schedule.
- Venues.
- Travel and directions.
- Parking.
- Accommodation.
- FAQ.
- Contact.
- Guest information.
- Upload of snapshots and keepsakes.
- Gallery.
- Keepsakes.
- Highscore and minigame overviews.
- Further event-related pages.

The actual pages and content can differ per event.

## 5.2 Responsive Design

The website must work well on:
- Smartphones.
- Tablets.
- Desktop computers.

Contribution upload is optimised especially for smartphones.

The game world can also be opened in the browser. Its controls and display must suit the intended screen sizes.

## 5.3 Language

The UI is in German. Translation is planned from the start: all UI strings are externalised through an i18n framework, and every content item is stored with a language key (see section 6). Further languages can then be added without code changes.

## 5.4 Event Screen

The event screen is a full-screen page for a projector or TV at the venue. It needs no interaction and rotates between panels:

- **Photo wall:** newly approved snapshots, with their caption if any, appear within seconds of approval. In between, a slideshow of recent snapshots runs. Keepsakes are not shown on the wall.
- ~~**Minigame leaderboards:** e.g. the couple quiz, updated live while guests play.~~ (removed 2026-12-10, refinement of epic 7: the couple quiz is not part of the platform, and the minigames' leaderboards are shown in the games and on the website only, 4.6)
- **Treasure hunt ranking.**

The admin chooses the active panels and the rotation interval. Only approved content appears on the screen (see 13.7).

Per screen link, the admin can choose an upload link. Its QR code then appears in the bottom-right corner for 15 seconds every 2 minutes, over every panel, so guests can join in from the projector without the QR code taking space permanently (decided 2026-11-10).

The screen is opened through a read-only screen link created by the admin. The link grants access to the event screen only and can be revoked. This avoids leaving an admin session open on a venue laptop.

## 5.5 Now and Next

On the event day, guests mostly want to know: what is happening now, and what comes next?

- The activities of the program items are the schedule (changed 2026-11-18, epic 5.3, 7.4.3; until then the program items were). There is no second list. An activity has a name, a start time, an optional end time and a place (6.2), and belongs to one program item. The admin edits them in Einstellungen under their program item, where the RSVP uses the program items (7.4.1).
- On the event day, the website start page shows the current and the next entry, in the event's timezone, in a card at the top of its event-day layout (5.6). The game world shows no "now / next" (decided 2026-11-10).
- The programme shows a guest only the activities of the program items they are invited to, without a line about the others.
- Changes to the schedule by the admin are visible immediately, e.g. when dinner starts later.

## 5.6 Start Page (decided 2026-11-13, stage 4)

The start page has a fixed layout. The hosts edit its content, not its arrangement. Everything they edit on it is in Inhalte, in the editor of the start page (6.2).

- **Before the event day:** the hero image (optional), the welcome text, the countdown card, the RSVP card and the shortcuts. On a wide screen the hero image and the welcome text form the left column and the cards the right one.
- **Hero image.** One of the start page's images (6.2), picked in the editor ("Bild wählen" from its images or a new upload, "Entfernen") with an alt text. It is shown in full width at its own aspect ratio and is not cropped, so a drawn title is not cut off. Without a hero image the welcome text moves up.
- **Countdown card.** It counts the calendar days in the event's time zone from today to the day of the first activity of all program items, the same for every guest whatever they are invited to (changed 2026-11-18, epic 5.3): "Noch 214 Tage", "Noch 1 Tag". Its second line shows the date of that day and the place of that activity. It disappears when the event day starts, and there is no card without activities. The switch "Countdown auf der Startseite zeigen" in the editor of the start page (default on) hides it. It is separate from the countdown of the waiting page (ACS-13).
- **Countdown font.** The number uses the theme's `display` font (19.7). Without one it uses the heading font. The card is calm like the rest of the website and does not take the pixel style of the game world.
- **RSVP card.** The guest's answer with its status and "Ansehen oder ändern".
- **Shortcuts.** At most four buttons: "Programm" and the first three pages visible in "Mehr", in the admin's order. They are not picked separately.
- **On an event day**, every calendar day (in the event's time zone) that has an activity, also each day of a programme over several days (changed 2026-11-18): "now / next" on top (5.5, WEB-07), then the cards of the features that exist (seat, snapshot upload, each with its stage; the quiz card was dropped on 2026-12-10 with the couple quiz, 4), then the shortcuts. The hero image, the welcome text, the countdown and the RSVP card are not shown. The welcome text and the pages stay reachable through "Mehr".
- **"Erlebniswelt betreten"** below the welcome text comes with the game world (stage 5, GAME-12).

## 5.7 Requirements

| ID | Requirement | Prio |
|---|---|---|
| WEB-01 | The website is fully usable without the game world and does not depend on Phaser. | Must |
| WEB-02 | The website has a start page, a programme and a list of all further pages. The hosts create the further pages as content pages, for example event description, venues, travel and directions, parking, accommodation, FAQ, contact and guest information. A fresh installation has no content pages (reworded 2026-11-13). | Must |
| WEB-03 | The set of pages and their content is configurable per event. | Must |
| WEB-04 | The website renders and is usable on smartphones, tablets and desktop computers. | Must |
| WEB-05 | The website offers highscore and minigame overview pages. | Should |
| WEB-06 | The website gives access to contribution upload, the gallery and the keepsake page (see PHO). | Must |
| WEB-07 | The activities of the program items are the schedule (name, start time, optional end time, place; reworded 2026-11-13, optional map removed 2026-11-17, activities instead of program items 2026-11-18); on the event day, the website start page shows the current and the next entry in the event's timezone, and schedule changes are visible immediately; the game world shows no "now / next" (decided 2026-11-10). Added 2026-11-13: the "now" and "next" entries, and the "now" marker in the programme, are shown only to a guest who accepted, i.e. whose RSVP status is "attending" (7.4.1); the other guests see the programme without the "now" marker and no "now / next" card. Open points: see the report of epic 4 (backlog/epics/epic-4-content-website.md). | Should |
| WEB-08 | ~~A schedule entry with a map offers "Go there", which opens that map in the game.~~ (withdrawn 2026-11-14: the game world and the program items are not linked, 14.2) | – |
| WEB-09 | The programme shows a guest only the activities of the program items they are invited to (reworded 2026-11-18). There is no line about the activities it leaves out (changed 2026-11-18, project owner: the earlier line "Du siehst nur die Programmpunkte, zu denen du eingeladen bist." is dropped). | Should |
| WEB-10 | The start page has a fixed layout (5.6). Before the event day it shows an optional hero image, the welcome text, the countdown card, the RSVP card and shortcuts. On every day that has an activity it shows "now / next" (to guests who accepted, WEB-07), the cards of the existing features and the shortcuts. The hosts pick the hero image (uncropped, with an alt text) and edit the welcome text in Inhalte (added 2026-11-13). | Must |
| WEB-11 | Before the event day the start page shows a countdown card with the calendar days to the day of the first activity of all program items (the same for every guest, whatever they are invited to), in the event's time zone, and the date and place of that activity (reworded 2026-11-18). It disappears on the event day and without program items. A switch in the editor of the start page (default on) hides it (added 2026-11-13). | Should |
| WEB-12 | A program item has one or more activities (name, start time, optional end time, place). The programme, "now / next", the "now" marker and the countdown show activities, not program items (added 2026-11-18, epic 5.3). | Must |
| WEB-13 | When something unexpected goes wrong while a page of the app is shown, the app shows a friendly error screen instead of the router's or the browser's own error page: a text without technical words and without blame, a button that reloads the page and a link to the start page. A module of the app that cannot be loaded (typically after a new release) says so and suggests the reload (added 2026-11-20, epic 6.1, UX mock `app-error`). | Should |
| WEB-14 | The error screen has a disclosure "Technische Details", closed in a production build and open on the development server, with an error number, the message, the page (path without query), the time (UTC), the version of the app with its commit, the browser and the stack, and a button that copies them as plain text. They hold no personal data (no name, account, cookie, token or query), and the error is not sent anywhere (added 2026-11-20, epic 6.1; Q70, Q71). | Should |
| WEB-15 | Every button of the website and the admin area (buttons of every kind, chips, tabs, figure tiles, icon buttons) answers a press with a visible pressed state on every device, and a mouse pointer over it with a hover state on devices that have one (no hover state that stays on after a tap on a touch device); a disabled button shows neither; with `prefers-reduced-motion` the feedback changes colour or shade only, without movement (added 2026-12-01, story 6.2m). | Should |
| WEB-16 | A link to the site shared in a messenger (e.g. WhatsApp) shows the event's name as its title and the event's app icon as its picture: the server writes the event's name into `<title>`, `og:title` and the page's other title tags, and the address of the 512-pixel app icon into `og:image`, of every page it sends, without sign-in, before any script runs; no description is sent (added 2026-12-02, epic 6.4). | Should |
| LANG-01 | All UI strings are externalised through an i18n framework; German is the default and initially only UI language. | Must |
| LANG-02 | Every content item (pages, dialogues, NPC texts, information objects) is stored with a language key; initially only German (`de`) is maintained. | Must |
| LANG-03 | The RSVP is called "Anmeldung" in the interface, the emails and the default texts; signing in and out is "Einloggen" / "Ausloggen", so that no word means two things. Texts an admin has edited are not changed (added 2026-11-18, epic 5.4). | Must |
| SCR-01 | A full-screen event screen rotates between the active panels (photo wall, treasure hunt ranking) without user interaction; the admin chooses the panels and the rotation interval (changed 2026-12-10, refinement of epic 7: no minigame leaderboards). | Must |
| SCR-02 | The photo wall shows an approved snapshot (with its caption, if any) within a configurable time after approval (default 10 seconds) and otherwise a slideshow of recent approved snapshots; keepsakes are not shown on the wall. | Must |
| SCR-03 | ~~The admin sets whether photos appear on the photo wall immediately after upload or only after approval.~~ (withdrawn: everything on the screen is moderated, see MOD-01) | – |
| SCR-04 | The event screen is opened through a read-only screen link created by the admin; the link grants access to nothing but the event screen and can be revoked. | Must |
| SCR-05 | ~~Minigame leaderboards on the event screen update live while guests play.~~ (withdrawn 2026-12-10, refinement of epic 7: the couple quiz is played with an external tool, and the minigames have no panel on the event screen, 4.6) | – |
| SCR-06 | ~~The event screen can show approved guestbook entries as a panel.~~ (withdrawn: merged into the wall, see SCR-01, PHO-15) | – |
| SCR-07 | Per screen link, the admin can choose an upload link; the event screen then shows its QR code in the bottom-right corner over every panel for 15 seconds every 2 minutes; without a chosen link no QR code is shown. | Should |

---

# 6. Shared Content and Data Base

Website and game world use the same central event data base.

Content must not have to be maintained twice.

Example content areas:
- Event information.
- Schedule.
- Places and addresses.
- Dialogues.
- NPC texts.
- Information objects.
- FAQ.
- Website pages.
- Photo albums.
- Unlock conditions.

The data is stored in a structured way and served by the backend.

Website pages and other texts are edited in the browser using Markdown with a preview, by admins and by staff with `editWebsiteContent`. Changes are live without a redeployment. Rendered Markdown is sanitised.

A piece of content may be presented differently depending on context. A venue, for example, can appear as an information page on the website and as an interactive building in the game world.

The platform therefore separates:
- Content and data.
- Presentation on the website.
- Presentation in the game world.
- Interaction logic.

## 6.1 Requirements

| ID | Requirement | Prio |
|---|---|---|
| CNT-01 | Website and game world use one central event content base; each piece of content is maintained once. | Must |
| CNT-02 | The content base covers event information, schedule, places/addresses, dialogues, NPC texts, information objects, FAQ, website pages, photo albums and unlock conditions. | Must |
| CNT-03 | Content is separate from its presentation; the same content item can be shown as a website page and referenced from a game-world object (e.g. via `contentId`). | Must |
| CNT-04 | Content is stored in a structured form and served through the backend API. | Must |
| CNT-05 | Admins and staff with `editWebsiteContent` edit website pages and other content texts in the browser using Markdown with a preview; changes are live without a redeployment. | Must |
| CNT-06 | Admins and staff with `editWebsiteContent` upload images (JPEG, PNG, WebP) in the editor and use them in content texts and places. The images are stored on the installation and served to signed-in users only. | Must |
| CNT-07 | Places (name, optional address, optional Google Maps link, optional uploaded map image) are maintained once and referenced by program items and pages. A place shows its map image and the link "In Google Maps öffnen". No map is embedded from another site. | Must |
| CNT-08 | A dialogue can have an optional portrait picture, shown on the left of the dialogue box; the picture is JPEG, PNG or WebP of at most 1 MB and 512 pixels per side, checked by content and kept as uploaded (added 2026-11-18, epic 6; changed 2026-12-02, story 6.4g: it is no longer uploaded per dialogue but kept in the portrait library and picked, CNT-11). | Should |
| CNT-09 | A dialogue has a figure name and an optional greeting (one line of plain text, at most 120 characters); its id is made from the figure name when it is created and is not entered by the admin (added 2026-11-19, epic 6.1). Changed 2026-12-11 (epic 7.2, decision 6): the admin enters the id, the Kennung, and can change it (CNT-12); the figure name only suggests it. | Should |
| CNT-10 | The line of a dialogue types itself out in the dialogue box, about 40 characters per second, with its Markdown formatting. When the whole page is shown, an animated arrow ">" appears beside the page counter. A tap, Enter or Space while a page types shows all of it; the next one goes on. With the system setting "reduce motion" the page is shown at once and the arrow stands still (added 2026-11-20, epic 6.1). | Should |
| CNT-11 | Dialogue portraits are kept once in Erlebniswelt, tab "Porträts" (a name and a picture), and a dialogue picks one of them or none, as pages pick places (CNT-07); a portrait that a dialogue uses cannot be deleted, and the message names the dialogues; changes are audited; a migration moves the portraits of existing dialogues into the list, named after the dialogue's figure name, with identical pictures merged into one portrait (added 2026-12-02, epic 6.4). | Should |
| CNT-12 | The admin gives a dialogue its Kennung: when a dialogue is created, the Kennung field is filled from the figure name as a suggestion and can be changed; afterwards it can be changed in the dialogue editor. It consists of `a–z`, `0–9` and `-` and is unique in the event; a Kennung that is taken or breaks the rules is refused with a message at the field. A changed Kennung follows into the admin's assignments in "Objekte, NPCs & Portale" and into the quest stages, so nothing breaks; the change is audited. An object whose preset in the world package names the old Kennung (`contentId` in Tiled) is listed in "Verwendet von" as before and, after the change, marked like any preset that names a missing dialogue (MAP-08). The list of dialogues shows the Kennung, so several dialogues of one figure can be told apart (added 2026-12-11, epic 7.2, decision 6). | Should |

## 6.2 Content Model (decided 2026-11-13, stage 4)

Everything a guest reads on the website is edited in the admin area "Inhalte" and stored in the database. How this fits with the other ways to shape an event is described in 19.1.1.

- **Pages.** A page has a slug (its address is `/p/<slug>`), a title, a Markdown text per language (LANG-02, only `de` for now), the switch "In «Mehr» sichtbar" and a position in the list. Admins and staff with `editWebsiteContent` create, rename, order and delete pages. There are no drafts. "Veröffentlichen" is live at once (UX decision 33).
- **Page layout (decided 2026-11-18).** The website shows the title of a page as its heading, in the theme's heading font, and the Markdown text below it. Every heading level of the text (`#` to `######`) is a heading in the heading font as well, so a text does not need its own `#` heading for the title and usually starts with `##` or with plain text. The body text uses the body font. The preview in the content editor shows the same: the title of the page, then the text, with the event's theme (19.7).
- **A fresh installation has no pages.** Nothing is seeded. The hosts write the pages they need (WEB-02).
- **Start page.** The welcome block of the start page is a text of the same kind. It is edited in Inhalte, in the first row of the page list, without address, visibility and places. Its editor also holds the hero image (one of its images, with an alt text) and the switch "Countdown auf der Startseite zeigen" (default on). The layout and the cards around the text are fixed (5.6, UX decision 20, changed 2026-11-13).
- **Images** (CNT-06). An image is uploaded in the editor and placed in a text with the usual Markdown image syntax. Accepted are JPEG, PNG and WebP up to 10 MB. The type is checked by the file's content, not by its name. The image is stored as uploaded. Stage 4 does not resize or convert images (the upload pipeline of stage 9 does that for contributions). Images from other sites stay removed from every text (10.4, SEC-05). An image is served at `/api/content/images/<id>` to signed-in users only. An image belongs to one owner: the start page, one page, or one place as its map image (decided 2026-11-13, mock Q62). An image can be deleted. «Entfernen» is refused while the owner’s text still uses it or while it is the hero image of the start page. Deleting a page deletes its images; removing a map image unsets it on the place. Map images are not page images.
- **Places** (CNT-07). A place has a name, an optional address, an optional Google Maps link and an optional map image. The map is an uploaded picture. Nothing is embedded from Google, so reading a page sends no data to Google. The button "In Google Maps öffnen" opens the link in a new tab. Only `https` links to Google Maps are accepted. A program item refers to a place instead of carrying a free text. The existing place texts of the program items become places by a migration. A page can list places. They are shown as cards next to its text. *Proposed 2026-11-13 (step 4b): the accepted Google Maps links are `https` links to `google.com` or `www.google.com` with a path under `/maps`, `maps.google.com`, `maps.app.goo.gl` and `goo.gl` with a path under `/maps`. A place that a program item or a page uses cannot be deleted; the message names the uses. The migration makes one place per distinct program-item place text in each event (same name, no address, no link, no map) and removes the free-text column.*
- **Dialogues and NPC texts** (stage 6, story 6d; moved from stage 5 on 2026-11-17). A dialogue is a content item with a figure name (1–60 characters), a greeting for the speech bubble of the object or NPC that shows it (one line of plain text, at most 120 characters, empty for none; CNT-09), 1–30 lines in Markdown (each up to 500 characters) and an optional portrait (CNT-08, picked from the portrait library, CNT-11) that the guest taps through in the game, and an id, the Kennung (`a–z 0–9 -`, 1–40 characters, unique in the event), that the admin enters: the form suggests it from the figure name (German umlauts spelled out, other characters dropped) until the admin edits it, and the editor can change it later (CNT-12; until 2026-12-11 it was made from the name and never changed); Tiled presets name it as `contentId`. It belongs to the game world and is edited by admins in the admin view "Erlebniswelt", tab "Dialoge", not in Inhalte (14.4, decided 2026-11-14). A game object refers to a dialogue or to a page by `contentId` (CNT-03, 14.2). They are not part of the world package (14.4). *Implementation (story 6d, changed 2026-11-19, story 6.1c):* the table `dialogues` (migration `0032`: event, id, NPC name, lines as JSON, the time of the last change; migration `0035` adds the greeting; its portrait was a BLOB with its media type until migration `0047`, which moved the pictures into the portrait library and left `portrait_id`, below). The portrait is JPEG, PNG or WebP of at most 1 MB and 512 pixels per side, checked by content and kept as uploaded, so pixel art stays crisp. API (admins): `GET`/`POST /api/admin/dialogues`, `GET`/`PUT`/`DELETE /api/admin/dialogues/:id` (`POST` and `PUT` take the figure name, the greeting, the lines, `portraitId` (a portrait of the library or null, `422 portrait_not_found` for one that does not exist) and the Kennung `id` (CNT-12, story 7.2e; optional: `POST` without one makes it from the name, `PUT` without one keeps it; `400 validation_failed` for characters outside `a–z 0–9 -` or more than 40, `409 dialogue_id_taken` for one that is taken); a `PUT` with another `id` renames the dialogue in one transaction: the admin's assignments (`world_object_actions`) and the quest stages (`quest_stage_dialogues`) that name it follow, nothing else refers to it (the welcome flag is on the dialogue, talks and finds are kept by object); no foreign key points at the id, so no migration; Tiled presets are not touched and are marked as missing afterwards (MAP-08); `409 dialogue_in_use` names the objects that show it, by their effective action: the admin's assignment, else the Tiled preset, and the quest stages that show it, each with the quest's id, title and stage, decided 2026-12-02, story 6.4b), for signed-in users with world access: `GET /api/dialogues/:id` (NPC name, lines, the id and the version of the portrait). Audited as `dialogue.create`, `dialogue.update` (both with the id of the portrait picked; a rename is the one `dialogue.update` entry with the new Kennung in `dialogue` and the old one in `previous`) and `dialogue.delete` with ids only (never names or lines). The routes `PUT`/`DELETE /api/admin/dialogues/:id/portrait` and `GET /api/dialogues/:id/portrait` and the audit entry `dialogue.portrait` ended with story 6.4g. *In the game:* an object with the action `dialog` opens the dialogue box at the bottom of the paused game: the portrait on the left (pixel art up to 128 pixels is scaled without smoothing), the NPC's name, one line in Markdown (sanitised as on the website, SEC-05) and "n / m · Tippen für weiter"; a tap anywhere on the game, Enter or Space goes on (not a held key, and not the key or tap that opened it), the last one closes it; its cross and Escape close it at once.
- **Portrait library** (CNT-11, story 6.4g, decided 2026-12-02 with the project owner). The portraits of the dialogues are kept once, as places are (CNT-07), in the admin view "Erlebniswelt", tab "Porträts" (after "Dialoge"). A portrait has a name (1–60 characters) and a picture (the checks of CNT-08); a dialogue picks one or none in its editor and does not upload there (decided 2026-12-02: pick only), so one portrait serves several dialogues and can be reassigned. *Implementation:* the table `portraits` (migration `0047`: autoincrement id, event, name, the picture as a BLOB with its media type, the time of the last change, which is the picture's version) and `dialogues.portrait_id` (null: none). The migration makes one portrait per distinct picture of each event (identical bytes and media type are one picture), named after the figure name of the first dialogue (by id) that has it, points the dialogues to it and drops the dialogues' picture columns. API (admins): `GET /api/admin/portraits` (id, name, version, and the dialogues that use it, `usedBy`), `POST /api/admin/portraits?name=` (the image as the body, `201`), `PUT /api/admin/portraits/:id` (the name), `PUT /api/admin/portraits/:id/picture` (the image as the body; `413 portrait_too_large`, `415 portrait_type`, `422 portrait_invalid`, as the upload), `DELETE /api/admin/portraits/:id` (`409 portrait_in_use` names the dialogues, as for places); for signed-in users with world access: `GET /api/portraits/:id/picture?v=`, kept by the browser for a year since a new picture is a new address (the version). Audited as `portrait.create`, `portrait.update`, `portrait.picture` and `portrait.delete` with ids only (never names). The game reads the portrait's id and version from the dialogue (`GET /api/dialogues/:id`) and `GET /api/world` names its address for NPCs, so a replaced picture shows at the next load of the game.
- **Typing dialogue text** (CNT-10, decided 2026-11-20 with the project owner, epic 6.1 story 6.1o): the Markdown of a page is rendered whole, so the box keeps its final size, then the text of its nodes is cut back and handed out at 40 characters per second (`TypedText`). Formatting is therefore there from the first character; pictures in a line are shown at once. A tap, Enter or Space while a page types completes it (the box says `data-typing`, so a test waits for the end of the typing); the arrow `>` (`.dialogue-next`) takes the place of the hint "Tippen für weiter", which stays in the box as hidden text for screen readers, and bounces sideways with a `transform` animation. The counter "n / m" stays. With `prefers-reduced-motion: reduce` the page is complete at once and the arrow does not move. The box has no cross (changed 2026-11-20: a guest should not be able to skip a dialogue with one tap; Escape still closes it on a keyboard, and the error box, shown when a dialogue cannot be loaded, has a close button). The portrait is centred vertically in the box. The preview of a dialogue in the admin keeps the static box.
- **Program items** are the schedule (5.5). They stay in Einstellungen and are not edited in Inhalte.
- **Outside the content base.** The waiting-page texts, the privacy notice and the footer line stay in Einstellungen with their own storage (UX decision 54). Albums (stage 9) and treasure hunt items (stage 10) are edited with their features; minigames are packages (stage 7, section 4).
- **Access.** Pages carry no access conditions in stage 4. Every signed-in user reads every page once the platform is open. The switch "In «Mehr» sichtbar" only decides whether a page is listed. A hidden page is still reached by its address, for example from a game object. The admin page for manual releases therefore waits for the first feature that stores access conditions, the treasure hunt (HUNT-05, stage 10; decided 2026-11-14).
- **Audit.** Changes of pages, places and images are audited with ids only and appear on the card "Zuletzt" (DATA-05).

---

# 7. User Accounts, Avatars and RSVP

## 7.1 User Accounts

Guests get an account by redeeming their invitation (see 7.2) and sign in.

Planned functions:
- Invitation redemption.
- Login and logout.
- Optional email verification.
- Password reset.
- User profile.
- Management of one's own avatar.
- Event memberships and roles.

Authentication is done on the server through secure sessions.

Passwords are stored only using a suitable password-hashing algorithm.

Since the whole platform requires sign-in (see section 10), sessions stay valid for a long time, so guests rarely need to sign in again.

**Email**

- Emails (verification, password reset, "the door is open", shutdown notice) are sent through an SMTP provider configured per installation. Infomaniak mail is used for the first installation (proof of concept).
- Accounts are created by redeeming an invitation (printed card with QR code) or by an admin, and need no verification. Their email status stays `unverified` until the user verifies it voluntarily from the profile.
- Password reset by email is only offered for verified addresses. Otherwise a mistyped address would let a stranger take over the account. Users without a verified address ask an admin, who can create a one-time password-reset link and hand it over.

Users can delete their own account and their own content at any time.

### 7.1.1 Accounts, Sessions and Links (decided 2026-11-10)

**Accounts.** One account (`users`) is global, not tied to an event; its roles belong to an event membership (`memberships`, role rows `vip`, `staff`, `admin`, combinable; 8, 20.1).
- `username` is the login name: 3–32 characters from `a–z`, `0–9`, `.`, `_`, `-`, stored in lower case, compared case-insensitively, never changed.
- `displayName` (1–100 characters) is the name other guests see; the user can change it, it starts as the username (or the name an admin gave).
- `email` is optional; it is `unverified` until the user verifies it (step 2c).
- The profile holds display name, email and password. Photo, greeting and the other profile items come with their features.
- A new account has no password until its owner sets one through a one-time setup link.

**Passwords** (ACC-06). Hashed with **argon2id** (library `@node-rs/argon2`, parameters m = 19 MiB, t = 2, p = 1, random salt; the hash string carries its parameters). A password has 10–128 characters and must not equal the username, ignoring case (`400 password_is_username`); there are no composition rules. Setting or changing a password ends all other sessions of that user and voids its open setup and reset links.

**Sessions** (ACC-05, ACC-13). Server-side table `sessions`; the browser holds only a random 32-byte token in the cookie `zappaloo_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in staging and prod), signed with `SESSION_SECRET`; the database stores only the SHA-256 of the token. A session lasts 365 days and is renewed on use (at most once a day), so active guests never sign in again; logout deletes it. `SESSION_SECRET` is read from the environment or from `SESSION_SECRET_FILE` (`secrets/session_secret`, 23.5); it has at least 32 characters and is required in staging and prod.

**CSRF** (SEC-01). Every session has a CSRF token, returned by `GET /api/session`; every `POST`, `PUT`, `PATCH` and `DELETE` with a session must send it in the header `X-CSRF-Token`, **except on public routes** (decided 2026-11-11 after a bug found on prod): they do not rely on the session cookie (a link's token or an invitation code in the body is the proof, or nothing is proved), so a guest who is signed in and opens the link of a verification, password or invitation email is not refused with "session expired". Independently, a request with an `Origin` header whose host differs from the `Host` header is refused, on every route. Both failures answer `403 csrf_failed`.

**Rate limiting** (SEC-02). The limits per client address count only failed attempts (decided 2026-11-10): many guests share one address (the venue's Wi-Fi, a mobile network), and only failures help a guesser. Login: at most 20 failed attempts per client address and 5 per account in 15 minutes, whether it is named by username or by email address (ACC-16; a name that matches no account has its own count; a success clears the account's count); setting a password with a link: 10 unknown, used or expired links per client address in 15 minutes; confirming an email address: the same, with its own counter. An exceeded limit answers `429 rate_limited` with `Retry-After`. The counters live in memory (one process). The client address comes from `X-Forwarded-For` only if `TRUST_PROXY=true` (set in the Compose file, where Caddy is the only way in). Invitation redemption has its limits in 9.6.1; uploads get theirs with their feature.

**Sign-in by email** (ACC-16, decided 2026-11-10). The login field takes a username or an email address. An email address signs in only if it is verified, and an address can be verified by one account only: verifying fails with `409 email_taken` if another account has already verified it. An unverified address never signs anyone in, so a typo or someone else's address cannot lock out or impersonate a guest. The email stays optional, also when redeeming an invitation, because some guests (e.g. grandparents) have none.

*Implementation (step 3e):* `POST /api/session` keeps the field name `username`, which holds a username or an address (up to 254 characters). The address is compared in lower case after trimming; usernames never contain `@`, so the two cannot be mixed up. An unknown name, an unverified address and a wrong password all give the same `401 invalid_credentials` after the same hashing work. The limits count failures under the typed name (five per name and 15 minutes, 20 per client address), so an address and a username of one account are counted separately. Uniqueness is checked when the address is verified (`POST /api/email/verify`: `409 email_taken`, the link stays unused and works again once the address is free) and enforced by a unique index on the lower-cased address of verified accounts (`users_verified_email`); unverified addresses may repeat. Changing or removing an address makes it unverified again, so it stops signing in; deleting the account frees it. Sending the verification mail does not check for another account, so nobody can probe whether an address is taken without owning its mailbox.

**Login errors** do not reveal whether a username exists: unknown user and wrong password give the same `401 invalid_credentials`, after the same amount of hashing work.

**One-time links.** A setup link (new account, ACC-14) or reset link (ACC-10, ACC-15) holds a random token, stored only as SHA-256 with its purpose, user, expiry (24 hours) and use; it works once. The URL is `<PUBLIC_URL>/set-password/<token>`; `PUBLIC_URL` (default `http://localhost:5173` in dev and test) is derived from `SITE_ADDRESS` and `HTTPS_PORT` in the Compose file, and only its origin is used, so the default port never appears in a link or on a printed card (`https://example.org:443` gives `https://example.org`). Using a link sets the password and ends the user's sessions. Using a link, changing the password or changing the email address marks all other open setup and reset links of the user as used (decided 2026-11-10), so a link that went to an old address, or was handed over and not needed, cannot take the account over later. The link is checked before the password is hashed. Expired sessions and used or expired links are deleted at startup and once a day, so no address is kept longer than needed.

**Mail** (ACC-11, decided 2026-11-10). Configured per installation by `SMTP_HOST`, `SMTP_PORT` (default 587), `SMTP_USER`, `SMTP_PASSWORD` or `SMTP_PASSWORD_FILE` (`secrets/smtp_password`, which `deploy.sh` passes as a Compose secret, 23.5) and `MAIL_FROM` (required with `SMTP_HOST` in staging and prod; empty values count as unset). A missing `SMTP_PASSWORD_FILE` counts as no password (decided 2026-11-11: newer Docker Compose versions do not mount an empty secret, so staging with Mailpit has no file); any other read error stops the start. In staging and prod `SMTP_USER` without a password stops the start, and `deploy.sh` refuses `SMTP_USER` without `secrets/smtp_password`, so a login never fails silently on every email. Port 465 uses TLS from the start; otherwise STARTTLS, which is required when a login is configured. Without `SMTP_HOST` no email is sent: verification answers `503 mail_unavailable`, and a password-reset request answers as usual without sending. The emails are plain text.

**Email verification** (ACC-09). `POST /api/profile/email/verify` mails a link `<PUBLIC_URL>/verify-email/<token>` to the profile's unverified address (3 per hour and user); the page asks for a click on "Confirm address" and then posts the token to `POST /api/email/verify` (a button, not on opening the page: a mail provider's link scanner, or React running effects twice in development, would otherwise use the link up). The link is a one-time link with purpose `verify` (24 hours, single use) that remembers the address it was sent to and counts only while the profile still has that address. A verify link cannot set a password. Changing or removing the address makes it `unverified` again.

**Password reset by email** (ACC-03). `POST /api/password/forgot` takes a username or an email address and always answers `204`, so it does not reveal which accounts or addresses exist. Only accounts whose address is `verified` get a reset link by email (at most 3 mails per account and hour, counted in memory; links an admin or the CLI hands out do not count; 10 requests per client address in 15 minutes, `429` beyond). The mail is sent without the answer waiting for it. Nobody is signed in, so the link is audited with the actor `anonymous`. The link is the one of 7.1.1 (`/set-password/<token>`).

**Admin reset link** (ACC-10). `POST /api/admin/users/:id/reset-link` (admin role) returns the one-time reset URL and its expiry; audit log entry `link.create`. The admin user-management page comes later; until then the endpoint serves the API.

**Deleting the own account** (ACC-12). `DELETE /api/profile` with the current password deletes the user with membership, roles, sessions and links in one transaction; the audit log keeps only the user id (`user.delete`). Every audit entry holds ids only, never usernames, guest names or addresses, so nothing about a deleted account stays in the log (SEC-04). The last admin of the event cannot delete the account (`409 last_admin`). Deleting one's own contributions is added with the contributions in stage 9; accompanying persons with stage 3.

**Roles, capabilities and groups** (step 2d, decided 2026-11-10). `GET /api/admin/users` lists the accounts of the event with roles, capabilities and groups. `PUT /api/admin/users/:id/roles` replaces the complete set of roles (ROLE-01); roles left in the set stay as they are, so revoking one never touches another (ROLE-09). The last admin of the event keeps the role (`409 last_admin`). `PUT /api/admin/users/:id/capabilities` replaces the capabilities of a staff member (`409 not_staff` otherwise); the fixed list is `editWebsiteContent` and `moderateContributions`; `User.capabilities` shows them, and revoking `staff` clears them, so they do not come back with a later `staff`. The guards `requireRole` and `requireCapability` check exactly: an admin passes neither a `vip`, a `staff` nor a capability check unless they also have it (ROLE-08). Guest groups (`guest_groups`, `guest_group_members`): a name of 1–60 characters, unique per event regardless of case; any member of the event can be in a group, whatever the roles; `GET`/`POST /api/admin/groups`, `PATCH`/`DELETE /api/admin/groups/:id`, `PUT`/`DELETE /api/admin/groups/:id/members/:userId`. Deleting a group or an account removes the memberships. `GroupService.isInGroup` is what the access conditions use (ACS-05, step 2f). All changes go to the audit log. The admin page is Konten & Rollen (8.3, step 2h).

**API.** `GET /api/session` (current user or none, with the CSRF token), `POST /api/session` (login), `DELETE /api/session` (logout), `GET`/`PATCH /api/profile`, `POST /api/profile/password`, `POST /api/password/set` (with a link), `POST /api/admin/users` (admin role of the event: creates an account with roles and its setup link in one transaction and returns the link, ACC-08); roles, capabilities and groups below. Every response carries `Referrer-Policy: same-origin`, and the request log shows invitation codes and link tokens in URLs as `[redacted]` (INV-02).

### 7.1.2 Account States and the Guest List (decided 2026-11-12, stage 3.9)

Finding of the Release 1 pilot (v1.0.2): the hosts organise the event with this app, so every invited person must be on the guest list from the moment the invitation is created, not only once the card is redeemed.

**States** (ACC-17). Every account has exactly one state (`users.status`):
- `inactive`: never activated. No password, cannot sign in, gets no email. An account created for an invitation has no username yet either (`users.username` is nullable, the unique index allows several empty values, and a username, once set, never changes). An inactive account becomes `active` when its owner sets the first password: by redeeming the invitation (the registration form sets username, display name, password and the optional email) or with the setup link of an account an admin created.
- `active`: can sign in.
- `blocked` (ACC-18): set and lifted by an admin in the account panel ("Konto sperren" with a second click, "Entsperren"), only for active accounts. An inactive account is uninvited by revoking its invitation instead. A blocked account cannot sign in. Its sessions end and its open setup and reset links are voided at once. While it is blocked it gets no new link and no mail (decided 2026-11-12, review of stage 3.9): "Passwort vergessen" sends nothing, the admin's link in the account panel is refused (`409 not_active`) and RSVP reminders skip it. A session counts only for an active account, so a session that is left over is refused too. Its roles, groups, RSVP and companions stay and keep counting. At sign-in a blocked account gets the same answer as a wrong password (`401 invalid_credentials`, "Benutzername oder Passwort falsch"), so nobody learns the state (decided 2026-11-12). Unblocking makes it `active` again with its old password. An admin cannot block their own account, and the last admin of the event cannot be blocked (`409 last_admin`). Audited as `user.block` and `user.unblock`.

**An account per invitation** (ACC-17, decided 2026-11-12). Creating an invitation creates its inactive account in the same transaction: display name = guest name, a membership with `vip` (method `invitation_code`, pointing to the invitation), the invitation's program items and its person type (RSVP-13). The invitation references its account (`invitations.user_id`). The invited program items live on the membership only (`invitation_program_items` is dropped), so the invitation list and the account panel show the same list. It is changed in the account panel only. The account appears at once in Konten & Rollen and in Anmeldungen as "ohne Antwort". The admin can answer for it in admin mode (e.g. a guest who answers by phone). Reminder emails never reach it, because it has no address. While an account created for an invitation is inactive, its roles are locked: it keeps exactly `vip`. An inactive account an admin created has no invitation and keeps its roles editable.
- **Names.** `invitations.guest_name` is the admin's record and is printed on the card; `users.display_name` is the name the guest is shown with. While the account is inactive, changing the guest name changes the display name too. From activation on the display name is the guest's (they can change it in the registration form and in the profile). Admin tables show the current display name, and the username is the admin's stable identifier.
- **Regenerating** a code (lost card) creates a new invitation for the same account. The old one becomes `replaced`.
- **Revoking** (INV-20): when the revoked invitation was the account's last open invitation (active or expired) and the account was never activated, the account is deleted with its membership, any RSVP the admin entered, its companions and all its invitations. The button then asks for a second click ("Widerrufen und Gast entfernen"). Otherwise only the code is revoked.
- **Redeeming** activates the account. Marking the code redeemed happens in the same transaction (INV-08).
- **Redeeming while signed in to an account without `vip`** (INV-07, ACC-07): the page asks "Diese Einladung für «Gastname» zu deinem Konto «Benutzername» hinzufügen?" and offers "Nicht du? Ausloggen". Confirming merges in one transaction: the signed-in account gets `vip` (method `invitation_code`, this invitation) and takes over the inactive account's program items, person type, RSVP with companions and guest groups. A guest group both accounts are in stays as it is. The invitation's account reference moves to it, the code is marked redeemed and the inactive account is deleted. The signed-in account keeps its username, password, email and display name. An account without `vip` never has an RSVP (revoking `vip` deletes it), so nothing is overwritten. An account that already has `vip` gets `409 already_vip` and the code is not used. Audited as `invitation.redeem` with the method `merge` and both account ids. *Signed in to an account that already has `vip`* (changed 2026-12-09, story 6.5l, at the project owner's request: the page said only "Dein Konto ist schon eingeladen" and had no way on, which read as if the card's guest already had an account): the page says "Du bist als «Benutzername» eingeloggt, und dein Konto ist schon eingeladen." and offers "Ist das die Einladung einer anderen Person? Ausloggen"; after logging out it shows the card's registration. The page never logs out by itself, so that the merge above stays possible and a shared device does not lose its session unasked.

**Accounts an admin creates** (ACC-20). "Konto anlegen" (ACC-08) and the CLI `create-admin` create an account with a username and a setup link. It is `inactive` until the link is used. When `vip` is ticked, the same form shows the program item chips ("Eingeladen zu"), none selected, and at least one is required (`400 program_items_required`). This replaces UX decision 53. `create-admin --vip` keeps inviting to all program items. The person type starts as adult. The setup link is valid for 24 hours. While the account is inactive, its panel offers "Neuen Einrichtungslink erstellen" (decided 2026-11-12, review of stage 3.9): `POST /api/admin/users/:id/reset-link` answers a setup link for it and a reset link for an active account. An invited guest without a username gets none (`409 not_active`) and registers with the invitation.

**Deleting an account.**
- **By an admin** (ACC-19): "Konto löschen" in the account panel, in any state, with a second click. Deletes the account with membership, roles, sessions, links, RSVP with allergies, companions and all its invitations, whatever their status, in one transaction. Not for one's own account (that is the profile) and not for the last admin (`409 last_admin`). Audited with ids only as `user.admin_delete`.
- **By the guest** (ACC-12): "Konto löschen" in the profile deletes the login and what the guest created: username, password, email, sessions, links, the person's minigame attempts and saved progress (they leave the leaderboards, also when the guest-list entry stays; decided 2026-12-11) and, with their features, profile photo, greeting and contributions. The guest-list entry belongs to the hosts and stays until the shutdown (SEC-08): the account goes back to `inactive` with the guest name of its invitation as display name, its program items, person type, `vip`, groups and RSVP with companions. Other roles are removed, the redeemed invitation stays redeemed. The confirmation step says so. A guest who wants back in asks the hosts, who delete the old entry and create a fresh invitation (the RSVP is answered again). A guest who got `vip` by admin promotion has no invitation. The entry stays the same way and keeps its current display name (decided 2026-11-12). An account without `vip` has no guest-list entry and is deleted completely, as before. The last admin still cannot delete their account (`409 last_admin`). RSVP-09's "if the VIP's account is deleted" means deleting the whole entry (by an admin, or by revoking).
- **Privacy notice:** the default text's section "Löschen" reads: "Du kannst dein Konto jederzeit im Profil löschen. Deine Anmeldung (mit Begleitpersonen und Allergien) bleibt für die Organisation bei den Gastgebern. Wenn du sie auch gelöscht haben willst, schreib ihnen. Nach dem Fest löschen wir alle persönlichen Daten." An event whose notice was edited keeps its text. The admin copies the paragraph in.

**Implementation (step 3.9d).** `users.status` (`inactive` by default; `createUser` sets `active` when it gets a password hash), `users.username` nullable, `invitations.user_id` (no database cascade: the code deletes the invitations of an account first, `deleteUserRows`). A code that was replaced before stage 3.9 has no account and still points to its successor (`replaced_by`). `deleteUserRows` clears that pointer first, so the guest can be deleted or uninvited, and the old code stays for "Aufräumen". `GET /api/admin/invitations` carries `userId` and `removesGuest` per invitation (the second click of INV-20); `POST /api/admin/invitations/:id/revoke` answers the invitation with `guestRemoved`. `GET /api/admin/users` carries `status` and a username that can be null. Roles of an inactive account with an invitation are locked (`409 roles_locked`). An account an admin created is not (it has no invitation). Redeeming is audited as `invitation.redeem` with `method` `register` or `merge` (and `mergedUserId`). The card "Zuletzt" reads it directly (older entries are converted by the migration). A guest's own deletion keeps the entry as described above and writes `user.delete` with `kept: true`. An account without `vip` is deleted with its invitations. `runMigrations` runs with foreign keys off and checks them afterwards, because SQLite makes a column nullable by rebuilding the table, which would otherwise cascade-delete what references `users`. Migration `0010_accounts_per_invitation` also gives every unredeemed invitation its account (the invitation's id travels in the address column for the moment).

**Implementation (step 3.9e).** `POST /api/admin/users/:id/block` and `/unblock` (204; `409 not_active`, `not_blocked`, `own_account`, `last_admin`), `DELETE /api/admin/users/:id` (204; `409 own_account`, `last_admin`), audited as `user.block`, `user.unblock` and `user.admin_delete` with ids only. Blocking sets `users.status`, deletes the sessions and voids the open setup and reset links in one transaction. Sign-in answers a blocked account like a wrong password. `POST /api/admin/users` takes `programItemIds`. With `vip` the list is required (`400 program_items_required`, `404 program_item_not_found`), the CLI is exempt. `POST /api/admin/invitations/cleanup` answers `{ deleted }` and is audited as `invitation.cleanup` with the count. The table filters and searches in the browser. "Zur Einladung" opens Einladungen. Person type in the panel follows with 3.9f.

**Migration of existing data** (prod runs v1.0.2): accounts with a password become `active`, accounts without one `inactive`. Every unredeemed invitation with status `active` (expired ones included) gets its inactive account as above, with the invitation's program items. Redeemed invitations get the account that redeemed them (`memberships.vip_invitation_id`). Revoked and replaced invitations without an account keep none ("Aufräumen" removes them, INV-21). Every account and companion becomes adult (RSVP-13). The companion approval switch is off and pending requests are approved (7.4.2). `deploy.sh` takes the pre-deploy backup.

## 7.2 Registration and Invitations

There is no public self-registration. An account is created only:
- by redeeming a personal invitation (link or code), or
- by an admin.

VIPs can add accompanying persons without an account, e.g. children (see 7.4).

Guests without an account can still contribute through the upload links at the venue (see 10.3, 13.3).

A user may already have an account and redeem an invitation later.

In that case the existing account is used. No second account is created.

## 7.3 Avatar Editor

Every signed-in user can choose their own pixel-art figure. Each user chooses one figure for themselves and one for each approved companion (3.6, 7.4).

The editor offers the figures of the active world package (14.4), decided 2026-11-15 to replace the parts of the former editor:

- First the **kind** of figure: «Mann», «Frau», «Kind» or «Andere» (decided 2026-11-17). Only the kinds for which the user may choose at least one figure get a button. Choosing a kind picks a random figure of that kind at once.
- Then a grid of the figures of that kind that the user may choose, each with its label where it has one; the user can pick another one.
- A walking preview of the chosen figure.
- "Zufällig" (random): draws again, but only within the chosen kind; it is off when the kind has one figure only. Choosing another kind draws a new figure.
- Each person (the user and every approved companion) has a tab and chooses on their own. "Weiter" in the first entry waits until every person has a figure; there is no skip.

**Which figures a user may choose** (decided 2026-11-17): every figure of the package has a `tier`, and the user's roles decide which tiers they may choose from: `tier1` for `vip`, `tier2` for `staff`, `tier3` for `admin`. A user with several roles may choose from the union of their tiers; the tiers are exact, not cumulative, so a staff member without `vip` sees the `tier2` figures only. Accompanying persons always choose from `tier1`. A user whose roles give no figure of the active world (a staff member in a world without `tier2` figures) chooses from `tier1` (decided 2026-11-17, step 5l). The server checks the choice, not only the editor.

A figure is a complete, prepared pixel-art character. There is no skin colour, hairstyle, clothing or template; the figures of the package differ in what they show. The chosen figure is stored with the user's event membership, and for a companion with the companion's record, as `{ "figure": "<id>" }` (AVA-02). If the active world has no such figure, the first figure that the person may choose applies.

Avatars are based on prepared pixel-art graphics. No AI API is required, and avatars are not generated from photos. The figures come with the world package, so they match the style of the maps (14.4, decided 2026-11-13).

## 7.4 RSVP

Every signed-in guest responds to the invitation. The RSVP gives guests a reason to sign in early, and it gives the hosts a guest list they can use.

- The admin defines the program items, e.g. ceremony, aperitif, dinner, party. Each invitation states which program items the guest is invited to. Guests invited to the aperitif only are common.
- A VIP can add **accompanying persons** who get no account of their own, e.g. small children or people without a smartphone. Before saving, the VIP enters the name and person type and answers their RSVP: attendance for the program items the VIP is invited to, menu choice and allergies. The VIP chooses the person's avatar later, when the world opens (3.5).
- If the admin has switched on approval, the admin approves or rejects each added person; otherwise an added person counts right away (7.4.2). An accepted person is added to the event like any VIP — RSVP, figure, seat — but cannot log in. Their VIP manages their data.
- People who should have their own account get a normal invitation from the admin.
- The guest answers once for all invited program items, or yes or no for each program item if the admin has chosen that (7.4.2).
- Every person on the guest list is an adult or a child (7.4.2).
- For each attending person (guest and accompanying persons), the RSVP records the name, a menu choice from the options the admin defines, and allergies or dietary requirements. Allergies and dietary requirements are health data: only admins see them (24).
- Optionally, the RSVP includes a song wish. Messages to the hosts belong in keepsakes (13.6), not in the RSVP.
- Guests can change their RSVP until a deadline set by the admin.
- The admin sees an overview with totals per program item, menu choice and allergies, can export it as CSV, and can send a reminder email to guests who haven't responded.

### 7.4.1 RSVP Details (decided 2026-11-11)

- **Program items** are created in stage 3, in Einstellungen › Anmeldung: name, time, place, and whether the program item has the meal (*changed 2026-11-18, 7.4.3: time and place moved to the activities of a program item*). At most one program item is the meal item (e.g. Dinner). The programme (stage 4) builds on these program items.
- **Invited program items:** an invitation states its program items (set per batch when creating invitations, changed afterwards in the account panel only, UX decision 31 changed 2026-11-12). An account that gets `vip` from an admin (9.4) has no invitation; its account panel shows "Eingeladen zu" chips, and such an account starts invited to all program items. *Changed 2026-11-12 (7.1.2): "Konto anlegen" requires the program items in the form.*
- **Menu:** one list of menu options for everyone, the children's menu included. The menu is asked only for persons who attend the meal item; persons who don't attend it have no menu choice.
- **Form:** a three-step wizard: attendance → food and allergies (one card per attending person) → "Sonstiges" (accompanying persons, song wish and, for the main invitee, the "Anmerkungen" of RSVP-20; the title fits whatever the step holds, changed 2026-12-02, story 6.4i; the remarks in this step since 2026-12-02, story 6.4u); declining every program item skips to the summary. The summary page confirms the answer; there is no confirmation email. *Changed 2026-12-08 (story 6.5c, UX decisions Q79 – Q88):* the wizard's header has no button on any step; step 1 has "Später" on the left of its footer (secondary, like "Zurück"), which leaves without an answer and leads to the start, or closes the game's overlay (nothing is stored; the reminder is story 6.5d). Step 1 is titled "Feierst du mit uns, {name}?" with one help text for both modes; with a deadline it goes on "Die Anmeldung ist bis am {date} möglich."; the game's overlay shows only its first sentence. Steps 2 and 3 have a help text, step 3 also a hint under "Begleitpersonen". The summary is shown once and ends with "Fertig" (no ×, no "Später"): to the start after the first answer (RSVP-24), back to the profile after "Ändern" there, closing the overlay in the game. Afterwards the answer lives in the profile (RSVP-26). The contact information of the hosts is shown under the summary (RSVP-25). *Changed 2026-12-11 (epic 7.2, story 7.2b, decision 2):* the summary has one title for an accepted and a declined answer, "Danke, {name}! Wir haben deine Antwort erhalten." (before: "Deine Antwort ist angekommen." and "Schade, dass du nicht dabei sein kannst, {name}. Danke für deine Antwort!"), and under it "Änderbar bis {date}." for every reader (before: "…, in deinem Profil." for a guest); the date in "Die Anmeldung ist bis am {date} möglich." of step 1 is bold. *Changed 2026-12-09 (story 6.5l, RSVP-28):* with one answer for all program items, step 1 shows the invitation's title in bold next to "Ja" / "Nein" for each person, with the program items muted below it, and the summary shows per person (the guest and each approved accompanying person) the title with the program items muted below it and "Dabei" / "Nicht dabei", instead of the program items one by one; with the switch "Pro Programmpunkt zusagen" on, both stay as they were.
- **Admin changes** (RSVP-04): the Anmeldungen page has a guest table (name, status, program items, menu, song wish, and allergies as an admin-only column); a row opens the same wizard in admin mode, which ignores the deadline. Each admin change is audited.
- **Accompanying persons:** while a request is pending, the VIP can edit or withdraw it. After approval the VIP changes the person's attendance, menu and allergies in the wizard like their own, until the deadline, without a new approval; the name of an approved person is changed by the admin. Approved persons count in the totals, menus and the guest table.
- **Reminder and other emails** go only to verified addresses (7.1.1); the count on the button ("Erinnern (n)") counts guests without an answer who have one.

**Implementation decisions of step 3a** (2026-11-11):

- **Deadline** (RSVP-04): a calendar day set in Einstellungen; guests can answer and change until that day ends in the event's time zone (`rsvp_config.deadline`, `YYYY-MM-DD`). Without a deadline the RSVP stays open. Program item start times are entered and shown in the event's time zone and stored as instants (`shared/src/time.ts`).
- **Menu** (RSVP-03): a person who attends the meal item must choose a menu while menus exist; a person who does not attend it has none (a chosen one is dropped). A guest who declines every program item keeps no menu, allergies or song wish.
- **Invited program items** (RSVP-02): stored per membership (`membership_program_items`); an invitation carries its own list (`invitation_program_items`, all program items by default) and copies it to the account when redeemed (*changed 2026-11-12, 7.1.2: every invitation has its account from the start, and the list lives on the membership only*). The invitation list shows the list as read-only letters, and the account panel changes it (changed 2026-11-12). Admin promotion to `vip` (role change, account created by an admin, CLI `--vip`) invites to all program items that exist then; revoking `vip` clears the list. A program item created later is not added to existing invitations. Deleting a program item also removes the answers for it; deleting a menu option leaves its guests without a menu choice. Removing a program item from a guest's invitation removes their answer for it, whichever way it is changed (account panel, deleting the program item).
- **Answers after the invitation changed** (decided 2026-11-11 after the stage-3 review): a program item added to a guest's invitation after they answered is *not answered yet* for them and their companions: it counts in neither yes nor no, its CSV cell is empty, the summary marks it "Noch offen" and the wizard starts at the attendance step and asks for it. A guest who declined every other program item is "ohne Antwort" again until they answer it (so "Erinnern" reaches them). A guest or companion whose last yes disappears (the program item was deleted or removed from the invitation) goes back to "ohne Antwort": their answer (menu, allergies, song wish) is removed and the wizard asks again. The status rule (`rsvpStatus`) and the menu rule (`menuRequired`) live in `shared/src/rsvp.ts`; answers carry `attendingItemIds` and `declinedItemIds`.
- **Revoking `vip`** (decided 2026-11-11): deletes the guest's RSVP with it: invited program items, answer with allergies, and all accompanying persons (SEC-11: no health data is kept for someone who is no longer a guest). The role chip asks first ("vip entziehen", a second click).
- **Answers** are one row per guest (`rsvp_answers`) and one yes/no per invited program item (`rsvp_attendance`); every invited program item must be answered, once. Only `vip` accounts answer. Companions follow in step 3b.
- **API:** `GET`/`PUT /api/rsvp` (guest); `GET /api/admin/rsvp` (overview), `GET /api/admin/rsvp/export` (CSV, `;` separated, cells that start with `=`, `+`, `-` or `@` are prefixed so spreadsheets do not run them), `POST /api/admin/rsvp/remind` (one round per event every 10 minutes, counted before the first mail, so a double click or a second admin never mails the same guests twice), `GET /api/admin/rsvp/pending` (the count for the navigation badge), `GET`/`PUT /api/admin/rsvp/guests/:id` (admin mode, ignores the deadline); `GET /api/admin/rsvp/config`, `PUT /api/admin/rsvp/deadline`, `POST`/`PATCH`/`DELETE /api/admin/rsvp/program-items[/:id]` and `/menus[/:id]`, `PUT /api/admin/rsvp/per-item` and `PUT /api/admin/rsvp/companion-approval` (both `{ enabled }`; the second answers `{ approved }`, the number of requests it approved), `DELETE /api/admin/rsvp/companions/:id` (the admin removes a person); `PUT /api/admin/users/:id/program-items` (the invitation list shows the program items as read-only letters and has no route of its own). All RSVP routes of guests and the overview are unavailable (404 `feature_disabled`) while the feature `rsvp` is off; the configuration stays editable.
- **Allergies** (SEC-11) are returned only to the guest's own wizard and to admins; they never enter the audit log or the card "Zuletzt". The audit log records `rsvp.answer` / `rsvp.admin_answer` with the guest's id.
- **Accompanying persons** (step 3b, decided 2026-11-11): a guest has at most 10 (pending and approved together; a rejected request does not count). A request carries the name, an optional note and the person's own RSVP for the guest's invited program items (same rules as the guest's: menu for the meal item, allergies only for an attending person). Statuses `pending`, `approved`, `rejected`; the admin decides once. A pending request is changed in the request form or withdrawn; a rejected one stays visible with the tag "abgelehnt" until the guest removes it (and can then ask again); an approved one is changed in wizard steps 1 and 2 (attendance, menu, allergies; the guest's `PUT /api/rsvp` carries `companions`) and only the admin renames it (`PATCH /api/admin/rsvp/companions/:id`). After the RSVP deadline guests can no longer request, change, withdraw or remove; admins can always change attendance (admin mode) and decide. Approved persons count in the totals per program item, the menus and the guest table (under their guest, "↳ name") and the CSV; pending and rejected ones do not. They are invited to the same program items as their guest and lose an answer for a program item that is removed from the guest's invitation. They have no account; the guest's account deletion removes them (`companions`, `companion_attendance`). The navigation entry "Anmeldungen" shows the number of pending requests and Übersicht a tile "Begleitpersonen". Audit actions: `companion.request`, `companion.approve`, `companion.reject`, `companion.withdraw`, `companion.rename` (ids only, in the card "Zuletzt" with the person's name while they exist). Routes: `POST /api/rsvp/companions`, `PUT`/`DELETE /api/rsvp/companions/:id`, `POST /api/admin/rsvp/companions/:id/approve` and `/reject`.
- **Song wish** (RSVP-06, decided 2026-11-11): Einstellungen › Anmeldung has a switch "Songwunsch fragen" (`rsvp_config.song_enabled`, on by default, `PUT /api/admin/rsvp/song`, audited as `rsvp.song`). While it is off the wizard does not ask, the server takes no new wish, the summary, the guest table and the CSV leave the song out, and wishes already given stay stored and come back when it is switched on again.
- **Example data:** `event seed-example` also creates the program items Trauung, Apéro, Dinner (meal) and Party, the menus Fleisch, Vegetarisch, Vegan and Kindermenü, and the deadline 2027-05-01.

### 7.4.2 RSVP Changes from the Release 1 Pilot (decided 2026-11-12, stage 3.9)

- **Program item** (German "Programmpunkt") replaces "event part" ("Teil") everywhere: interface, code, API routes, database tables and this spec. The game world is not linked to program items (14.2; the Tiled map property `programItem` was dropped on 2026-11-14).
  - *Names (decided 2026-11-12, step 3.9b):* fields and variables `programItem`, `programItems`, `programItemId`, `programItemIds`, `invitedProgramItemIds`. Columns `program_item_id`. Error code `program_item_not_found`. Audit actions `rsvp.program_item.create|update|delete`, `user.program_items`, `invitation.program_items` with the detail keys `programItemId` / `programItemIds`. Language keys `programItems…`. The migration `0008_program_items` renames the tables (`event_parts` → `program_items`, `invitation_parts` → `invitation_program_items`, `membership_parts` → `membership_program_items`) and the `part_id` columns, and rewrites the action names and detail keys of existing audit entries, so "Zuletzt" still reads them. The mock screen `rsvp-parts` keeps its id until step 3.9c redraws it.
- **One answer or one per program item** (RSVP-11). Einstellungen › Anmeldung has a switch "Pro Programmpunkt zusagen" (`rsvp_config.per_item`, off by default). While it is off, step 1 of the wizard asks each person once ("Ja" / "Nein") and lists the program items they are invited to. The answer is stored as the same yes or no for every invited program item, so totals per program item, menus (meal item), figures (PRES-01, PRES-02) and the CSV work unchanged. A program item added to an invitation later takes the person's existing answer, so nobody is asked again. The other rules of 7.4.1 (deleted or removed program items) still apply. While the switch is on, the wizard works as in 7.4.1. Switching to one answer keeps every stored answer: a person with at least one yes is shown as "Ja", and the next save sets the same answer for all their program items. Audited as `rsvp.per_item`. Companions follow the same mode as their guest. *Implementation (step 3.9c):* with the switch off the server accepts an answer only if every invited program item has the same yes or no (`400 invalid_attendance` otherwise); `GET /api/rsvp` and `GET /api/admin/rsvp/config` carry `perItem`. A program item added to an invitation (or removed and added again) takes the existing answer of the guest and of each companion who has answered (`fillAnswers` in `rsvp/cleanup.ts`). The wizard shows a person with any yes as "Ja" for all program items.
- **Companion approval as a setting** (RSVP-12). Einstellungen › Anmeldung has a switch "Begleitpersonen bestätigen" (`rsvp_config.companion_approval`, off by default). Off: an added person is `approved` at once and counts right away. There is no pending badge and no tile "Begleitpersonen". On: as in 7.4.1 (pending, approve, reject, edit or withdraw while pending). Switching it off approves all pending requests after a confirmation that names their number. Rejected ones stay rejected. Audited as `rsvp.companion_approval`. The texts say "Begleitperson hinzufügen" instead of "beantragen". Removing (decided 2026-11-12): with approval off, the guest removes an added person until the deadline (`DELETE /api/rsvp/companions/:id`, audited as `companion.withdraw`). In both modes the admin removes an accompanying person in Anmeldungen at any time, with a second click (audited as `companion.remove`). With approval on, the guest can still withdraw only a pending request (RSVP-10). *Implementation (step 3.9c):* `GET /api/rsvp` and the overview carry `companionApproval`, `GET /api/admin/rsvp/pending` carries `{ pendingCount, companionApproval }` (badge and tile show only while it is true), `GET /api/admin/rsvp/config` carries `pendingCount` for the confirmation of switching off. An added person without approval gets the status `approved` and `decided_at` at once and the audit entry `companion.request` (the card "Zuletzt" words it "hinzugefügt"). Migration `0009_rsvp_settings` adds `rsvp_config.per_item` and `companion_approval` (both false) and approves the pending requests.
- **Person type** (RSVP-13). Every person on the guest list has a type: `adult` or `child` (labels "Erwachsen", "Kind", `memberships.person_type`, `companions.person_type`). The admin sets it for guests with an account: per batch when creating invitations (default adult) and in the account panel. The invitation list shows it as one letter (E, K) like the program items and does not change it. The guest neither sees nor changes it. For an accompanying person the VIP must choose it when adding, with chips right under the name field and no default. Afterwards it is changed like the name, by the admin. Audited as `user.person_type` and with the companion's actions.
  - *Implementation (step 3.9f):* `PUT /api/admin/users/:id/person-type` (`{ personType }`) sets the type of a guest. `POST /api/admin/invitations` takes `personType` for the whole batch (adult without it). `POST` and `PUT /api/rsvp/companions` require `personType` (`400` without). `PATCH /api/admin/rsvp/companions/:id` takes `name` and `personType`, at least one. `GET /api/rsvp` carries the guest's own `personType` so the wizard knows whether the menu is required, the page does not show it. The migration `0011_person_types` makes every existing guest and companion an adult.
- **The menu of a child is optional** (RSVP-14, decided 2026-11-12). An adult who attends the meal item must choose a menu. For a child the menu is offered and may stay open. A second click on the chosen menu leaves it open again. Allergies are asked for both (`menuOffered` and `menuRequired` in `shared/src/rsvp.ts`). There is no type baby.
- **Types in the overview** (RSVP-15). Anmeldungen shows the totals split by type, e.g. "42 ja (37 Erwachsene, 5 Kinder)". With one answer for everyone (RSVP-11 off) the overview is a single bar without a program item name and the card is titled "Übersicht", so the text has more room. This bar counts persons, because guests are invited to different program items and no single program item has everyone (decided 2026-11-12, review of stage 3.9): yes for whoever attends at least one program item, no for whoever declined every program item they are invited to (`personTotals` in `GET /api/admin/rsvp`). One person of a type is worded in the singular ("1 erwachsene Person", "1 Kind"). With "Pro Programmpunkt zusagen" on there is one bar per program item. The guest table and the CSV have a column "Typ" right after "Name" (labels Erwachsen, Kind). The allergies column header is only "Allergien" with the lock. A child who left the menu open is not counted in the menu totals.
- **Phones.** The guest tables of Anmeldungen and Konten & Rollen scroll inside their own box. The page itself never moves sideways on a swipe (finding of the pilot on iOS and Android).

### 7.4.3 Program Items and Activities (decided 2026-11-18, epic 5.3)

A program item is what a guest is invited to and answers the RSVP for. Its **activities** are what the programme shows. Invitations can be set up finely without asking an answer for every entry of the schedule: "Fest" can hold Apéro, Dinner and Party with one answer.

- **Program item:** name, meal flag (7.4.1), invitations and answers. It has no time or place of its own. It has at least one activity, and it is ordered by the start of its first activity (in the wizard, the overview, the CSV and the account panel).
- **Activity:** name, start time, optional end time, place (6.2). It belongs to exactly one program item; there are no activities outside a program item.
- **Who sees what:** a guest sees the activities of the program items they are invited to (WEB-09). "Now / next" and the "now" marker are shown to a guest who accepted (WEB-07), from the activities of their invited program items. The countdown counts to the first activity of all program items and is the same for every guest, invited to it or not (5.6, WEB-11). Every calendar day that has an activity is an event day, in a programme over several days as well; a day without an activity is a normal day. The programme has one timeline per day under the day's name and marks past and current activities on every day from the first to the last. An activity without an end time lasts until the next one starts, but not beyond its own day.
- **RSVP wizard:** the RSVP lists the program items by name only, in step 1 (one answer for all, RSVP-11, and per program item) and in the summary; their activities are shown on the programme page only (RSVP-16 withdrawn 2026-12-08, story 6.5c; until then each program item listed its activities with their start times).
- **Admin:** Einstellungen › Anmeldung shows each program item with its activities below it and "Aktivität hinzufügen". Creating a program item asks for its first activity. The last activity of a program item cannot be deleted; the program item is deleted instead (which removes its answers, 7.4.1). Audited as `rsvp.activity.create|update|delete`.
- **Migration:** every existing program item keeps its name, meal flag, invitations and answers, and gets one activity with its former name, time and place. Nobody answers again; the programme looks the same until the admin splits items.
- **Implementation (story 5.3b):** table `activities` (`program_item_id` with `ON DELETE CASCADE`, `name`, `starts_at`, optional `ends_at`, optional `place_id`); `program_items` has no `starts_at`, `ends_at` or `place_id` any more (migration `0024_program_item_activities`). `ProgramItem` in the API is `{ id, name, hasMeal, activities[] }` with the activities by start; `GET /api/admin/rsvp/config` and `GET /api/rsvp` carry it. `POST /api/admin/rsvp/program-items` takes `{ name, hasMeal?, activities }` (an array of `{ name, startsAt, endsAt?, placeId? }` with at least one entry), `PATCH /api/admin/rsvp/program-items/:id` takes `name` and `hasMeal`. `POST /api/admin/rsvp/program-items/:id/activities`, `PATCH` and `DELETE /api/admin/rsvp/activities/:id` manage the activities (`404 activity_not_found`; `409 last_activity` for the last one of a program item; `400 invalid_time`, `404 place_not_found` as before); the audit entries carry `activityId` and `programItemId`. A place in use by an activity cannot be deleted (`place_in_use`). `GET /api/programme` and `GET /api/website` carry activities (`{ id, name, programItemId, startsAt, endsAt, placeName }`); the countdown takes the first activity of all program items, the same for every guest (WEB-11); "now / next" and the "now" marker come from the activities of the guest's own program items (story 5.3d).

### 7.4.4 Children's Menus and RSVP Improvements (decided 2026-11-18, epic 5.4)

- **Two menu lists** (RSVP-19): "Menüs" for adults and "Kindermenüs" in Einstellungen. Each person chooses from the list of their type; the menu is required while that list has entries, and a person whose list is empty is not asked. The update keeps every menu in the adults' list; the admin creates the children's list. A child who chose an adults' menu keeps it until it is chosen again, and the overview marks it "Erwachsenenmenü". Totals and the CSV are per list.
- **"Anmerkungen"** (RSVP-20): one optional field of at most 500 characters for the main invitee, in its own card in step 3 ("Sonstiges", changed 2026-12-02, story 6.4i; until then "Sonstiges/Anmerkungen" next to the allergies in step 2); protected like them (SEC-11).
- **"+Begleitung" and "+Kind"** (RSVP-21) open the same form for an accompanying person with the type preselected.
- **Anmeldungen table** (RSVP-22, RSVP-23): a column "E-Mail" next to the status, in its tag style; the type (E, K), the program items and the menu as short forms with the full names in the tooltip. Program items and menus have an optional "Kürzel" (1–2 characters, default the first letter), used by the invitation list too.
- **Konten & Rollen** (ROLE-11): the roles as read-only letters (V, S, A), changed in the account's panel; the capabilities as letters (I Inhalte, M Moderation).
- **Landing after redeeming** (RSVP-24): an unanswered guest goes to `/rsvp` while the RSVP is open, closed platform or not; "Weiter" after the summary goes to `/`. The guided first entry of the game has no RSVP step (GAME-13, changed 2026-12-08, story 6.5d). "Weiter" after the summary became "Fertig" (2026-12-08, story 6.5c).
- **The reminder** (RSVP-27, decided 2026-12-08, story 6.5d, UX Q76 – Q85): "Später" is the column `memberships.rsvp_later` (per account and event, `false` by default; migration `0051_rsvp_later`, which sets it for every guest with `vip_assignment = 'invitation_code'` and no row in `rsvp_answers`). `PUT /api/rsvp/later` (guests, feature on; 204) sets it for a guest who has not answered and is refused with `rsvp_closed` after the deadline; `PUT /api/rsvp` (the answer) clears it; `GET /api/rsvp` carries it as `later`. The wizard's "Später" (`RsvpPage`) calls it before it leads to the start or closes the overlay; the overlay's × does not. The frontend reads `GET /api/rsvp` again on every page of the website (`Layout`) and whenever the game's overlay closes (`GamePage`); the reminder shows when the RSVP is not closed and not answered (`reminderShown`, the same state `rsvpOpenAndUnanswered` as the start page's card); `later` is no longer read for it (changed 2026-12-09, story 6.5l). On the website `Layout` renders the `site-brand` as a link to `/rsvp` with a `span.rsvp-reminder-dot` «!»; in the game `GameBar` renders the name box as a button that calls `onReminder` (`GamePage` opens the overlay). The shake is a CSS animation of 15 seconds (`rsvp-shake`, class `rsvp-reminder`), off with reduced motion; the outline is a 1 px translucent `box-shadow`, which does not change the size. The first entry of the game has no RSVP step (GAME-13). Not audited, as it is no change an admin looks at. The closed platform's pages show no reminder: the waiting page has its own "Anmeldung".
- **The answer in the profile** (RSVP-26, decided 2026-12-08, UX Q80, Q82, Q83): the profile of a guest has the section "Deine Anmeldung" (`#anmeldung`) with the content of the summary (program items with "Dabei" / "Nicht dabei" or "Noch offen", the persons with their menu, the song wish), the contact information (RSVP-25) and "Ändern" while the RSVP is open: it opens the wizard at step 1 (`/rsvp` with the router state `change`), and its "Fertig" leads back to the section. After the deadline the section is read-only with the hint "Die Frist ist vorbei. Für Änderungen melde dich bei uns." (without contact information: "… melde dich bei den Gastgebern."). A guest who has not answered sees "Jetzt anmelden" instead. `/rsvp` (also the closed platform's "Anmeldung" entry and the waiting page's button) and the start page's "Ansehen oder ändern" lead a guest who has answered to this section, the wizard opens for one who has not (or whose answer lacks a program item added later). *Implementation (story 6.5c):* `RsvpWizard` decides once, on the first load, whether the guest has answered (`whenAnswered`); the profile's `RsvpSection` reads `GET /api/rsvp`.
- **Invitation title** (RSVP-28, decided 2026-12-09, story 6.5l, UX Q89): Einstellungen › Anmeldung has a one-line field "Einladungstitel" (optional, at most 80 characters, `rsvp_config.invitation_title`, empty by default, `PUT /api/admin/rsvp/invitation-title` with `{ invitationTitle }`, admin only, migration `0052_rsvp_invitation_title`). `GET /api/rsvp` and `GET /api/admin/rsvp/config` carry it as `invitationTitle`, as entered (trimmed on save). The fallback is resolved in the frontend (`useInvitationTitle`): an empty title shows the site's name, the event's name the header shows, so the API needs no second source. It appears only without per-item answers (step 1, the summary, the profile section); the form of an accompanying person shows none. Audited as `rsvp.invitation_title`; like `rsvp.contact` the entry says only whether the title is empty, not the text.
- **Contact information** (RSVP-25, decided 2026-12-08, UX Q87): Einstellungen › Anmeldung has a Markdown field "Kontakt nach der Anmeldung" (optional, at most 2000 characters, `rsvp_config.contact`, empty by default, `PUT /api/admin/rsvp/contact`, migration `0050_rsvp_contact`). `GET /api/rsvp` and `GET /api/admin/rsvp/config` carry it as `contact`. Guests see it rendered by the sanitised Markdown renderer (SEC-05) under the summary and in the profile section, also after the deadline; empty shows nothing. Audited as `rsvp.contact`; the entry says only whether the text is empty, never the text.
- **Words** (LANG-03): "Anmeldung" replaces "Rückmeldung" in everything guests and admins read; sign-in becomes "Einloggen" / "Ausloggen". Code names stay. Texts an admin has edited are not changed.

## 7.5 Requirements

| ID | Requirement | Prio |
|---|---|---|
| ACC-01 | Users get an account by redeeming an invitation or from an admin, and can log in and log out. | Must |
| ACC-02 | ~~Self-registered accounts must verify their email address.~~ (withdrawn: no self-registration, see 7.2) | – |
| ACC-03 | Users with a verified email address can reset a forgotten password by email; no reset email is sent to unverified addresses. | Must |
| ACC-04 | Users have a profile they can view and edit. | Must |
| ACC-05 | Authentication uses server-side sessions with secure session cookies. | Must |
| ACC-06 | Passwords are stored only as hashes produced by a suitable password-hashing algorithm. | Must |
| ACC-07 | A user who already has an account and redeems an invitation keeps that account; no second account is created. | Must |
| ACC-08 | An admin can create user accounts. | Must |
| ACC-09 | Accounts created by redeeming an invitation need no email verification; their email status is `unverified` until the user verifies it from the profile. | Must |
| ACC-10 | An admin can create a one-time password-reset link for a user and hand it over. | Must |
| ACC-11 | Emails are sent through an SMTP provider configured per installation (host, port, credentials, sender address); Infomaniak mail is the first provider. | Must |
| ACC-12 | Users can delete their own account and their own contributions at any time. | Must |
| ACC-13 | Sessions stay valid for a long time (until the user logs out or the platform shuts down), so guests rarely need to sign in again. | Should |
| ACC-14 | The CLI command `create-admin USERNAME` (optionally with `--vip`) creates an admin account and prints a one-time setup link, valid for 24 hours, where the new admin sets the password; this is how the first admin of an installation is created (23.8). | Must |
| ACC-15 | The CLI command `reset-password USERNAME` prints a one-time password-reset link for the user, so an admin who is locked out can get back in (23.8). | Must |
| ACC-16 | Users sign in with their username or with a verified email address; an email address can be verified by one account only, and an unverified address never signs anyone in (decided 2026-11-10). | Must |
| ACC-17 | Every account is `active`, `inactive` or `blocked`; creating an invitation creates an inactive account for the invited person (no username, no password, cannot sign in), which is on the guest list and in the RSVP overview right away; redeeming the invitation activates it (decided 2026-11-12, 7.1.2). | Must |
| ACC-18 | An admin can block and unblock an active account; a blocked account cannot sign in, its sessions and open links end, it gets no new link and no email, and its data stays and keeps counting. | Must |
| ACC-19 | An admin can delete an account together with its RSVP, accompanying persons and invitations. | Must |
| ACC-20 | An account an admin creates stays inactive until its setup link is used; when it gets `vip`, the admin chooses its invited program items in the same form. | Must |
| AVA-01 | A signed-in user chooses a complete pixel-art figure for their avatar in the avatar editor, from the figures of the active world package, first by kind (male, female, child, other) and then by figure; the kind and the tier of a figure come from the package, and the roles of the user decide which tiers they may choose; a figure may have a label (reworded 2026-11-15, 2026-11-17). | Must |
| AVA-02 | The avatar configuration (`{ "figure": id }`) is stored with the user or their event membership; a figure that the active world no longer has, or that the person may not choose, falls back to the first figure the person may choose (reworded 2026-11-15, 2026-11-17). | Must |
| AVA-03 | Avatars are chosen from prepared pixel-art figures; no AI API is used (reworded 2026-11-17). | Must |
| AVA-04 | The configured avatar is rendered in the game world as the user's own avatar and, for other users, as the user's wandering figure. | Must |
| AVA-05 | The avatar editor shows the figures of the chosen kind as a grid of pictures that wraps into rows, without names under them; a figure's label is its tooltip on mouse hover (the browser's own `title`) and its accessible name, and the chosen figure's label stands under the walking preview, so a guest on a touch device sees it too; a figure without a label shows no name (added 2026-12-01, story 6.2l). | Should |
| RSVP-01 | Every signed-in guest can submit an RSVP for the program items they are invited to: one answer for all of them, or yes or no for each (RSVP-11). | Must |
| RSVP-02 | The admin defines the program items and, per invitation, which program items the guest is invited to. | Must |
| RSVP-03 | For each attending person (guest and accompanying persons), the RSVP records the name, a menu choice from admin-defined options, and allergies or dietary requirements. | Must |
| RSVP-04 | Guests can change their RSVP until a deadline set by the admin; afterwards only admins can change it. | Must |
| RSVP-05 | The admin sees an RSVP overview with totals per program item, menu choice and allergies, and can export it as CSV. | Must |
| RSVP-06 | The RSVP can include an optional song wish; the admin switches the question on or off in Einstellungen (on by default). | Should |
| RSVP-07 | The admin can send a reminder email to guests who haven't responded. | Should |
| RSVP-08 | A VIP can add an accompanying person who gets no account (e.g. a child or someone without a smartphone); before saving, the VIP enters the name and person type and answers their RSVP (attendance for the program items the VIP is invited to, menu choice, allergies); the avatar is chosen later (PRES-07). | Must |
| RSVP-09 | While approval is on (RSVP-12), the admin approves or rejects each added person; an accepted person is added to the event like any VIP (RSVP, figure, seat) but cannot log in, and their VIP manages their data; if the VIP's account is deleted, their accompanying persons are deleted too. | Must |
| RSVP-10 | While an accompanying person waits for approval, the VIP can edit or withdraw them; an accompanying person can carry an optional note for the admin (e.g. "my daughter, 6"). | Should |
| RSVP-11 | The admin chooses in Einstellungen whether guests answer the RSVP once for all their invited program items (the default) or yes or no per program item; answers are stored per program item either way (decided 2026-11-12, 7.4.2). | Must |
| RSVP-12 | The admin chooses in Einstellungen whether accompanying persons need approval (off by default); without approval an added person counts right away, and switching approval off approves pending requests. | Must |
| RSVP-13 | Every person on the guest list (guest with an account, accompanying person) is an adult or a child. The admin sets the type of guests (default adult), and the VIP chooses it for each accompanying person. | Must |
| RSVP-14 | An adult must choose a menu where one is offered. ~~For a child the menu is optional.~~ A child must choose from the children's menus where one is offered (reworded 2026-11-18, epic 5.4, RSVP-19). | Must |
| RSVP-15 | The RSVP overview splits the totals per program item by person type, and the guest table and the CSV export show the type. | Must |
| RSVP-16 | ~~In the RSVP wizard and its summary, each program item lists its activities with their start times (added 2026-11-18, epic 5.3).~~ (withdrawn 2026-12-08, story 6.5c: the RSVP lists the program items by name only; the programme page keeps the activities) | – |
| RSVP-17 | The admin edits the activities of a program item under it in Einstellungen › Anmeldung. A program item has no time or place of its own, is ordered by its first activity and keeps at least one activity (added 2026-11-18, epic 5.3). | Must |
| RSVP-18 | When activities are introduced, every existing program item keeps its invitations and answers and gets one activity with its former name, time and place; nobody answers again (added 2026-11-18, epic 5.3). | Must |
| RSVP-19 | The admin keeps two menu lists, one for adults and one for children. An adult chooses from the adults' list and a child from the children's list only; each list's menu is required while the list has entries, and a person whose list is empty is not asked (added 2026-11-18, epic 5.4). | Must |
| RSVP-20 | The main invitee can add "Anmerkungen" in step 3, the last step (until 2026-12-02 "Sonstiges/Anmerkungen" next to the allergies in step 2) (optional, at most 500 characters); like the allergies it is shown only to the guest and to admins, in the guest table and the CSV, never in the audit log (SEC-11) (added 2026-11-18, epic 5.4). | Should |
| RSVP-21 | The guest adds an accompanying person with "+Begleitung" or "+Kind"; both open the same form, with the person type preselected and changeable (added 2026-11-18, epic 5.4). | Should |
| RSVP-22 | The guest table of Anmeldungen shows next to the status whether the guest's email address is verified ("bestätigt", "offen", or "–" without an address and for accompanying persons) (added 2026-11-18, epic 5.4). | Should |
| RSVP-23 | The guest table of Anmeldungen shows the type, the program items and the menu as short forms with the full names in a tooltip. Program items and menus have an optional short code of 1–2 characters (default: the first letter), which the invitation list uses too (added 2026-11-18, epic 5.4). | Should |
| RSVP-24 | After redeeming an invitation, a guest who has not answered the RSVP lands on it while it is open, whether the platform is closed or open; after the summary the guest continues to the start (waiting page, game or website) (added 2026-11-18, epic 5.4). | Must |
| RSVP-25 | The admin can enter contact information as Markdown (optional, at most 2000 characters) in Einstellungen › Anmeldung; guests see it, sanitised, under the summary of the RSVP and in the profile section "Deine Anmeldung", also after the deadline; empty shows nothing. Changing it is audited without the text (added 2026-12-08, epic 6.5). | Should |
| RSVP-26 | The profile of a guest has the section "Deine Anmeldung" with the content of the summary and "Ändern" (the wizard from step 1) while the RSVP is open; after the deadline it is read-only with a hint to contact the hosts; a guest who has not answered sees "Jetzt anmelden". `/rsvp` and the start page's "Ansehen oder ändern" lead a guest who has answered to this section; the summary of the wizard is shown once and ends with "Fertig" (added 2026-12-08, epic 6.5). | Must |
| RSVP-27 | A quiet reminder for a guest who has not answered the RSVP (added 2026-12-08, epic 6.5, UX decisions Q76 – Q85): "Später" in the footer of step 1 is stored per account and cleared by the answer; the game overlay's own × stores nothing. While the RSVP is open (before the deadline) and unanswered, for every unanswered guest (feature on, role guest; whether or not they chose "Später"), the event's name in the header of the website (on every page of the open platform) and in the bar of the game (GAME-14) has a small red round badge «!» and is clickable (accessible name "Anmeldung offen"): in the website a link to `/rsvp`, in the game it opens the RSVP in the overlay. It keeps its place, size, font and colours; it must not look like a button, only a slight outline shows that it can be pressed. It shakes briefly every 15 seconds, and not with `prefers-reduced-motion: reduce`. The answer and the deadline remove it (the name is plain text again). Changed 2026-12-09 (story 6.5l, UX decisions Q78, Q85): from 2026-12-08 (story 6.5d) it was a round letter button with a red badge «1» in the top bar, only after "Später", wiggling every 30 seconds; the top bar had no room and the letter misled. The closed platform's waiting page shows nothing (it has "Jetzt anmelden"). "Später" stays stored, for the redeem flow, but no longer decides the reminder. The start page's card "Deine Anmeldung" with the tag "Offen", a line with the deadline and "Jetzt anmelden" shows for every unanswered guest while the RSVP is open, whether or not they chose "Später". A migration marks every guest who redeemed an invitation before it and has not answered as having chosen "Später" (stored only; it no longer changes what the guest sees). | Should |
| RSVP-28 | The admin can enter an invitation title (optional, one line, at most 80 characters) in Einstellungen › Anmeldung (added 2026-12-09, epic 6.5, UX Q89). With one answer for all program items (RSVP-11 off), step 1 shows it in bold next to "Ja" / "Nein" for the guest and each accompanying person, the program items muted below it; an empty title shows the site's name. In this mode the summary and the profile's "Deine Anmeldung" show per person (the guest and each approved accompanying person) the title in bold with the program items muted below it and "Dabei" / "Nicht dabei", instead of the program items one by one. With yes or no per program item nothing changes. | Should |

---

# 8. Roles and Permissions

Role management is deliberately kept simple.

There are exactly three fixed roles:

- `vip`
- `staff`
- `admin`

Roles are per event and can be combined. They are not mutually exclusive.

There is no role editor and no freely definable permissions.

## 8.1 VIP

Every guest is treated as a VIP, so the guest role is called `vip`. There is no separate visitor role.

- Every account created by redeeming an invitation gets `vip`. An admin can also give `vip` directly.
- `vip` grants access to all functions and areas intended for guests, including requesting accompanying persons (section 7.4).
- Areas or content for only some guests use guest groups (section 12), not roles.
- A VIP can additionally be Staff and/or Admin.
- VIP status persists until an administrator explicitly revokes it. A user without `vip` has no access to guest functions.

## 8.2 Staff

Staff is a role of its own.

Staff gets access to designated internal areas, for example staff-only areas in the game world.

Staff does not automatically mean VIP.

Additional, fixed capabilities can be enabled for Staff:

- `editWebsiteContent`: create and edit website content (Markdown).
- `moderateContributions`: review, approve and delete contributions.

These capabilities are defined by the platform. Event administrators can enable or disable them for individual staff members, but cannot create their own permissions.

A "content creator" is therefore not a separate role type but a staff member with `editWebsiteContent` enabled.

## 8.3 Admin

Admin gets the administrative functions for the event.

These include:
- User management.
- Role management.
- Invitation management and accompanying-person requests.
- Event settings, program items and the "How I know the couple" list.
- Content management.
- RSVP overview, reminders and seating plan.
- World management in the world importer.
- Contribution and gallery management, upload links and event screen links.
- Treasure hunt items.
- Management of event features.
- Data export and shutdown.

**The admin area** (`/admin`, step 2h, decided 2026-11-10) follows the admin mocks ([mocks/](mocks/README.md)). It has its own shell: a dark header with "Verwaltung", the platform state (open or closed) and a link back to the website; a side navigation on desktop that becomes a row of scrollable entries on phones. The navigation lists only the pages that exist; each later step adds its page and entry (Anmeldungen, Sitzplan, Inhalte, Erlebniswelt, Moderation). Pages from stage 2:

- **Übersicht** (`/admin`): the platform state, and the switches for snapshot and keepsake uploads. Further status tiles come with their features. The card **Zuletzt** (DATA-05, decided 2026-11-11) lists the latest 5 entries of the audit log that concern guests (RSVP answered or changed, companion requested, approved or rejected, invitations created or redeemed) or settings and content (event settings, program items, texts, website content as these features arrive); logins, sign-outs and role changes are left out. The audit log keeps ids only (7.1.1), so the endpoint `GET /api/admin/activity` (admin role) resolves guest names and program item names when it answers; an entry whose guest was deleted shows no name. Entries are shown with a relative time ("vor 2 Std") and a short German sentence per action; actions that are not on the list never appear. Each step that audits a new listed action adds its sentence.
- **Einladungen** (`/admin/invitations`): batch creation, the print view right after creation, the list with a status filter, regenerate and revoke. From stage 3.9 (7.1.2): the batch also sets the person type. Revoking the last open invitation of a never-activated account removes the guest after a second click (INV-20). "Aufräumen (n)" deletes all revoked and replaced invitations after a second click (INV-21).
- **Konten & Rollen** (`/admin/users`): the accounts with role chips (vip, staff, admin) and their capabilities. A panel per account changes roles, staff capabilities and groups and creates a reset link to hand over. "Konto anlegen" creates an account and shows its setup link. Beside it the guest groups. A panel per group renames or deletes it and adds or removes members. From stage 3.9 (7.1.2, decided 2026-11-12): the table has the columns Benutzername (empty while inactive) | Name (the current display name) | Status (aktiv / inaktiv / gesperrt) | Rollen | Fähigkeiten, filter chips Alle / Aktiv / Inaktiv / Gesperrt with counts and a search over name and username. It scrolls inside its own box on phones. The panel of an inactive account shows the state, a link to its invitation, person type, locked roles, groups and "Eingeladen zu", and no password section. An active account's panel adds the person type and "Konto sperren". A blocked account's panel shows "Entsperren" and no reset link. Every panel ends with "Konto löschen" (ACC-19). The "Eingeladen zu" chips appear for every account with `vip`, whatever its other roles. "Konto anlegen" shows the program item chips when `vip` is ticked (ACC-20).
- **Einstellungen** (`/admin/settings`): one page with sections; in stage 2 the feature switches. Opening the platform (ACS-10, ACS-14) and the other sections come with their steps.

A link shown to hand over (setup or reset) is shown once, with a copy button and its expiry. Every page needs the admin role; others are sent to the start page (the server refuses them anyway). Manual releases (ACS-05) get their page with the first feature that stores access conditions.

Admin does not, however, automatically mean VIP or Staff.

An admin therefore does not automatically get access to VIP or Staff areas of the game world. A technical helper can be an admin without being a guest.

## 8.4 Combining and Revoking Roles

A user can have, for example, the following combinations:

- VIP.
- VIP + Staff.
- VIP + Admin.
- VIP + Staff + Admin.
- Staff (e.g. a helper who is not a guest).
- Admin (e.g. a technical helper).
- Staff + Admin.

Revoking one role must not change the other roles.

If VIP is revoked, existing Staff or Admin rights remain.

## 8.5 Platform Administration

Besides event administration there could be a separate platform administration that manages all events and installations. It is out of scope for the first version, since each installation serves one event (see section 30).

## 8.6 Requirements

| ID | Requirement | Prio |
|---|---|---|
| ROLE-01 | There are exactly three fixed roles — `vip`, `staff`, `admin` — assigned per event and freely combinable; there is no role editor and no custom permission. | Must |
| ROLE-02 | ~~A self-registered user gets the `visitor` role.~~ (withdrawn: no self-registration, see 7.2) | – |
| ROLE-03 | `vip` is the role of every guest: every account created by redeeming an invitation gets it, and it grants access to all guest functions and areas. | Must |
| ROLE-04 | VIP status persists until an admin explicitly revokes it. | Must |
| ROLE-05 | `staff` grants access to staff-only areas and does not imply `vip`. | Must |
| ROLE-06 | An admin can enable or disable the fixed capabilities `editWebsiteContent` (website content) and `moderateContributions` (contributions) per staff member; only staff members with the capability can use the corresponding function. | Must |
| ROLE-07 | `admin` grants all event administration functions, including users, roles, invitations and accompanying-person requests, guest groups, event settings and features, website content, RSVP overview and program items, seating plan, profile removal, maps (map importer), contributions and gallery, upload links, event screen links, treasure hunt, data export and shutdown. | Must |
| ROLE-08 | `admin` does not imply `vip` or `staff`; an admin without those roles has no access to VIP or staff areas. Exception (2026-12-11, epic 7.2, decision 4): the game world counts as admin management too (MAP-19), so an admin without `vip` enters it, also while guest access is off, with a figure of their own, so that hosts can test the world; they never appear to others as a figure (PRES-01). | Must |
| ROLE-09 | Revoking one role leaves all other roles of the user unchanged; a user whose VIP is revoked loses access to guest functions. | Must |
| ROLE-10 | ~~A separate platform administrator, distinct from the event `admin` role, can manage all events and installations.~~ (withdrawn: out of scope, see section 30) | – |
| ROLE-11 | The account table shows the roles and the capabilities as one letter each (V, S, A; I, M) with the full names in a tooltip; roles are changed in the account's panel, not in the table (added 2026-11-18, epic 5.4). | Should |

---

# 9. VIP Invitation System

Every invited guest basically receives a personal VIP invitation code or a personal invitation link.

A code can be redeemed exactly once.

## 9.1 Properties of Personal Invitation Codes

- Each code has a unique, randomly generated token.
- Only a hash of the token is stored in the database.
- Each code belongs to one personal invitation.
- A code can be redeemed only once.
- A code can have an expiry date.
- A code can be revoked by an admin.
- A code can be replaced or regenerated.
- When a code is replaced, the old code becomes invalid.

Invitations are printed, e.g. on cards, with the code and a QR code containing the personal invitation link. Because only the hash is stored, the plain token is available only when the invitation is created or regenerated. Printing uses that output; a lost card is replaced by regenerating the code.

Possible status values:

- `active`
- `redeemed`
- `expired`
- `revoked`
- `replaced`

## 9.2 Redeeming a Code

A code can be redeemed in two ways:

1. A new guest registers and redeems their personal code in the process.
2. An already registered user without `vip` (e.g. a staff-only account) signs in and then redeems the code.

In the second case `vip` is added to the existing account.

Assigning the VIP role and marking the code as redeemed must happen atomically in one database transaction.

This prevents the same code from being redeemed by several users at the same time.

## 9.3 VIP Status After Redemption

The invitation code and VIP status are independent of each other.

After successful redemption, VIP status remains even if:
- the code later expires,
- the code is later revoked,
- the code is replaced.

VIP status is removed only by an explicit administrative revocation.

A redeemed code remains permanently recorded as redeemed and cannot be reused.

## 9.4 VIP Assignment by an Admin

An administrator can give `vip` directly to an existing user who doesn't have it.

No invitation code is needed for this.

This action is recorded in the audit log.

The data must distinguish whether VIP was granted through an invitation code or through direct admin assignment.

Example:

- `assignment_method = invitation_code`
- `assignment_method = admin_promotion`

With a direct admin promotion, no invitation code is created or marked as redeemed.

An existing invitation remains manageable independently.

## 9.5 Additional Persons

VIPs cannot invite people who would get an account of their own. They can request accompanying persons without an account (see 7.4). Anyone who should have their own account gets a normal invitation from the admin.

## 9.6 Security

- Rate limiting for code redemption attempts.
- No storage of plain-text tokens.
- Unique database constraints.
- Logging of administrative actions.
- Server-side validation of all redemptions.

### 9.6.1 Implementation (step 2e, decided 2026-11-10)

- **Code.** 6 random characters from the 32-letter alphabet `A–H J–N P–Z 2–9` (no 0/O, 1/I): 30 bits, e.g. `K7QMX4`, no separator. Input ignores case, dashes and spaces. The link is `<PUBLIC_URL>/invite/<code>`, the QR code on the card holds it. Only the SHA-256 of the normalised code is stored; the plain code is in the response that creates or regenerates the invitation and nowhere else (not in the request log either, 7.1.1). If a new code is already taken, another one is drawn. Six characters are guessable by someone with many addresses (decision record in README.md), so besides the per-address limit there is a global one (decided 2026-11-10): at most 100 failed attempts per hour across all addresses; beyond it every redemption call answers `429` until the hour is over. Only failures count (a code that does not exist, or is redeemed, expired, revoked or replaced), so real guests are not slowed down.
- **Invitation.** Guest name (1–100 characters; suggested as display name at redemption), optional note, optional expiry date (no default expiry: a code stays valid until redeemed, revoked or replaced). Program items per invitation come with step 3a.
- **Status.** Stored: `active`, `redeemed`, `revoked`, `replaced`; `expired` is derived from the expiry date, so nothing has to flip a row. Only an `active` or `expired` code can be regenerated (the old one becomes `replaced`, the new one is a new invitation for the same guest; a new expiry date must be in the future); only an `active` one can be revoked (an expired one is dead already), a revoked one needs a fresh invitation. A redeemed code stays redeemed, also after its account was deleted.
- **Redemption.** `GET /api/invitations/:code` (guest name, or `404 invalid_invitation` / `410 invitation_expired|redeemed|revoked|replaced`); `POST /api/invitations/:code/register` creates the account with `vip` and its password and marks the code redeemed in one transaction; `POST /api/invitations/:code/redeem` does the same for the signed-in user without `vip` (`409 already_vip` otherwise, the code is not consumed). The update that marks the code redeemed only matches `active`, so of any number of concurrent attempts exactly one wins. The password must not equal the username (7.1.1). Failed redemption attempts are limited to 20 per client address in 15 minutes (successful ones do not count: guests share addresses, decided 2026-11-10), and to 100 per hour overall. Both limits use fixed windows kept in memory: around a window boundary up to twice the limit can pass, and a restart resets them.
- **How vip was granted** (INV-11): `memberships.vip_assignment` (`invitation_code` or `admin_promotion`) and `vip_invitation_id`; direct promotion (role change, account created by an admin, CLI `--vip`) records `admin_promotion`, revoking `vip` clears both. The audit log records the method.
- **Admin API.** `GET`/`POST /api/admin/invitations` (batch of up to 200 guests with one expiry), `POST /api/admin/invitations/:id/revoke` and `/regenerate`, `DELETE /api/admin/invitations/:id` (INV-22; `409 not_deletable` otherwise).
- **Frontend.** `/invite` (type the code) and `/invite/:code` (register, or redeem when signed in); `/admin/invitations` creates invitations and prints the cards (name, QR code drawn in the browser, code, link) with the browser's print function.
- **Invitations and accounts from stage 3.9** (decided 2026-11-12): every invitation has its inactive account from the start (`invitations.user_id`). Registering activates that account, redeeming while signed in merges it into the signed-in account, revoking the last open invitation of a never-activated account deletes it, and deleting an account deletes its invitations whatever their status. All details in 7.1.2. "Aufräumen" (INV-21, `POST /api/admin/invitations/cleanup`, audited as `invitation.cleanup` with the number) deletes revoked and replaced invitations. Redeemed ones stay recorded while their account exists (INV-10).

## 9.7 Requirements

| ID | Requirement | Prio |
|---|---|---|
| INV-01 | An admin can create a personal invitation per guest, each with a unique, randomly generated token usable as code or link. | Must |
| INV-02 | Only a hash of the invitation token is stored; plain-text tokens are never persisted. | Must |
| INV-03 | An invitation code can be redeemed exactly once. | Must |
| INV-04 | An invitation code can have an expiry date after which it cannot be redeemed. | Must |
| INV-05 | An admin can revoke a code, and can replace/regenerate it; the replaced code becomes invalid. | Must |
| INV-06 | Each invitation code has exactly one of the statuses `active`, `redeemed`, `expired`, `revoked`, `replaced`. | Must |
| INV-07 | A code can be redeemed either during registration of a new account or by an already signed-in user without `vip`, who then gets `vip`. | Must |
| INV-08 | Assigning VIP and marking the code as redeemed happen atomically in one database transaction; concurrent redemption of the same code by several users is impossible. | Must |
| INV-09 | Once granted, VIP status is independent of the code: later expiry, revocation or replacement of the code does not remove it. | Must |
| INV-10 | A redeemed code stays permanently recorded as redeemed and cannot be reused. | Must |
| INV-11 | An admin can give `vip` directly to a user without a code; the action is audit-logged, the assignment method (`invitation_code` / `admin_promotion`) is recorded, and no code is created or consumed. | Must |
| INV-12 | Code redemption attempts are rate-limited and validated on the server; uniqueness is enforced by database constraints. | Must |
| INV-13 | ~~A valid personal VIP invitation can be redeemed even when `visitorSelfRegistration` is disabled.~~ (withdrawn: no self-registration setting, see 7.2) | – |
| INV-14 | When invitations are created or regenerated, the admin can export them for printing (code plus QR code with the personal invitation link); the plain token is not available afterwards. | Must |
| INV-15 | ~~A signed-in VIP can request an invitation for another person (name, email address, optional message); the request records which VIP made it, and users without the VIP role cannot submit requests.~~ (withdrawn: replaced by accompanying persons without account, see RSVP-08/09) | – |
| INV-16 | ~~The invitation request form is reachable without sign-in, regardless of `anonymousAccess`, and is rate-limited.~~ (withdrawn: only VIPs can request invitations, see INV-15) | – |
| INV-17 | ~~The admin approves or rejects pending invitation requests; on approval the admin sets the invited event parts, and the platform creates a personal invitation and emails its link to the requested address.~~ (withdrawn: replaced by accompanying persons without account, see RSVP-08/09) | – |
| INV-18 | ~~An account created through an emailed invitation link with the same email address gets the email status `verified`.~~ (withdrawn: replaced by accompanying persons without account, see RSVP-08/09) | – |
| INV-19 | ~~A rejected invitation request sends no email and stays in a list of rejected requests.~~ (withdrawn: replaced by accompanying persons without account, see RSVP-08/09) | – |
| INV-20 | Revoking the last open invitation of an account that was never activated deletes that account, after a confirmation (decided 2026-11-12, 7.1.2). | Must |
| INV-21 | The admin can delete all revoked and replaced invitations in one action; redeemed, active and expired invitations stay. | Should |
| INV-22 | An admin can delete a redeemed invitation whose account is gone (the rows kept from before stage 3.9, with an empty `redeemed_by`). The row, with the guest name and note, is removed and the code answers `404 invalid_invitation`; the audit log records `invitation.delete` with the invitation id only. Redeemed invitations with their account, and active, expired, revoked or replaced ones, cannot be deleted (`409 not_deletable`). | Must |

---

# 10. Sign-In and Anonymous Access

## 10.1 Sign-In Required

The whole platform — website and game world — requires sign-in. Every guest has an invitation, so public access adds little value. It would also expose names, places and times of a private event.

Without sign-in, only these pages are reachable:
- Login and password reset.
- Invitation redemption.
- Privacy notice.
- Upload-link pages (see 10.3).
- The event screen, opened through its read-only screen link (see 5.4).

There is no setting for anonymous access.

## 10.2 No Self-Registration

There is no self-registration. Accounts are created only by redeeming an invitation or by an admin (see 7.2). VIPs can request accompanying persons without an account (see 7.4).

## 10.3 Features That Add Data

Contributions are possible without an account, through **upload links**:

- An upload link contains a random, revocable upload token. The admin can give it an expiry date.
- The QR codes at the venue contain upload links.
- An upload token allows only submitting contributions, and grants no other access.
- An anonymous contributor can give an optional name.

Everything uploaded, anonymously or not, is moderated before it appears anywhere (see 13.7).

Submitting contributions is the only function available without an account.

Uploads are closed by default. The admin opens snapshot uploads and keepsake uploads separately, e.g. on the event day, and can close them again. While uploads are closed, upload links and the upload page show a notice instead of the upload form. Nobody can upload anything before the admin opens it.

## 10.4 Opening the Platform

Invitations and RSVP must work early, long before the world and the website are ready. The admin therefore decides when the platform opens for guests:

- **While closed:** after sign-in, guests see the waiting page. They can answer and change the RSVP and manage their accompanying persons, but they can't enter the game world or the website.
- Staff and admins have full access while the platform is closed, so they can prepare content and maps.
- **When the admin opens the platform,** guests land in the game world after sign-in (3.5). The admin can send all guests an email that the door is now open (to verified addresses only, 7.1.1).
- **Closing again** (decided 2026-11-11): the admin can close an open platform again ("Wieder schliessen"); no email is sent.
- **While closed, guests reach** the waiting page, the RSVP wizard, their profile (without the website navigation, with a way back to the waiting page) and the public pages, the privacy notice included. The server enforces this too (ACS-07).

**Implementation decisions of step 3c** (2026-11-11):

- **Server gate** (ACS-10, ACS-07): while the platform is closed, a signed-in user without `staff` or `admin` can call only these routes: `/api/session`, `/api/password/*`, `/api/email/*`, `/api/profile[/*]`, `/api/rsvp[/*]`, `/api/waiting[/*]`, `/api/privacy`, `/api/site`, `/api/event`, `/api/events/ping`, `/api/health`, `/api/version`, `/api/invitations/*` and `/api/admin/*` (which keep their own admin check). An entry matches itself and the routes below it, never a longer name (`/api/profile` does not open `/api/profiles`). Everything else under `/api`, including every route a later feature adds and the live feeds under `/api/events/`, answers `403 platform_closed` until the admin opens the platform; a test walks every registered route. The state is read on every request. Unknown paths stay a plain 404.
- **Front end:** a restricted guest lands on the waiting page at `/` (full screen, no website navigation); `/rsvp` and `/profile` keep the page header with only "Warteseite", "Anmeldung", "Profil" and "Ausloggen"; the game world and the other platform pages send them back to the waiting page.
- **Settings** (`waiting_config`, `GET`/`PATCH /api/admin/waiting`, audited as `waiting.set` with the names of the fields, never the texts): opening date (an instant; entered and shown in the event's time zone), countdown switch (default off), three texts (each can go back to its default). A text has at most 1000 characters. The countdown needs the switch and a date.
- **Placeholders:** `{name}` is the display name; `{waitingCount}` counts the guests who have accepted (at least one program item) and the approved companions who attend, without the viewing guest; `{openingDate}` is the date in the event's language and time zone, or "bald" while none is announced. An unknown `{word}` stays as written. The page data (`GET /api/waiting`) carries the finished text.
- **Door scene** (ACS-12): the built-in scene is drawn in code at a low resolution and scaled without smoothing: a door slightly ajar, warm light, figures that carry a plank, a lantern and a brush behind the gap, light dust; a tap on the door opens the gap wider for 3.5 seconds. With "reduce motion" the figures stand still. An event replaces it with a **sprite sheet** in `$DATA_DIR/events/<eventId>/`: `door.png` (`frames` equally sized frames side by side), `door.json` (`{ "frameWidth", "frameHeight", "frames", "fps", "gap"? }`; sizes 16–2048 px, 1–64 frames, 0.5–30 fps; `gap` is an optional rectangle in fractions of a frame, `{ x, y, width, height }`) and an optional `door-glimpse.png` (one picture) that a tap on the gap shows for 3.5 seconds. The sheet fills the screen like a cover (cropped at the edges), without smoothing. A missing or invalid `door.json`, an unknown key or a missing `door.png` means the built-in scene; a file that fails to load falls back to it on the page. `GET /api/waiting/door` tells which one, `GET /api/waiting/door/sheet` and `/glimpse` serve the files (sign-in required); a version in the answer makes a replaced file load again. From stage 5 on the door scene comes with the world package (14.4, decided 2026-11-13); these files are read until a world package is imported.

**Implementation decisions of step 3d** (2026-11-11):

- **Opening** (ACS-10, ACS-14): the card "Plattform öffnen" in Einstellungen has "Jetzt öffnen" with the choice "E-Mail «Die Tür ist offen» an alle Gäste mit bestätigter Adresse senden (n)" (on while at least one guest can receive it; the count is the number of `vip` accounts with a verified address, staff and admins who are not guests do not count) and, once open, "Wieder schliessen" (no email). `GET /api/admin/platform` (state and count), `POST /api/admin/platform/open` with `{ sendEmail }`, `POST /api/admin/platform/close`; opening an open or closing a closed platform answers `409 already_open` / `already_closed`. The platform is open as soon as the switch is set: a mail that fails does not undo it, the answer counts `sent` and `failed` (the mails are sent one after the other, failures are logged). Without a mail server `sendEmail` answers `503 mail_unavailable` and nothing changes. At most 3 openings with email per admin and hour. The mail has the subject "<event>: Die Tür ist offen" and a link to `/login`. Audit: `platform.open` (with whether mail was chosen), `platform.open_mail` (counts) and `platform.close`; the first and the last are on the card "Zuletzt". The Übersicht tile "Plattform" offers "Öffnen …" while closed. The generic `PATCH /api/admin/event` does not take `platformOpen` (400): the platform opens and closes only here, with the email choice and its own audit entries (decided 2026-11-11). The CLI (`event setting platformOpen on|off`) stays for the operator.
- **Privacy notice** (SEC-09, SEC-11; `privacy_notice`): public `GET /api/privacy` (no sign-in, also while the platform is closed) returns the Markdown with `{eventName}` replaced by the event's name ("dieses Fest" before the setup); the frontend page `/datenschutz` renders it. The admin edits the Markdown (at most 20 000 characters) in Einstellungen › Datenschutz (`GET`/`PUT /api/admin/privacy`, `null` goes back to the default; audited as `privacy.set` without the text). The default text is a German draft (which data is stored, allergies as health data seen only by admins, purposes, who sees what, deletion, contact); it still needs the legal review (24). The link "Datenschutz" is in the footer of every page of the website and the admin area, on the waiting page and on the login page.
- **Markdown** (SEC-05): rendered in the browser with `marked` (GitHub-flavoured) and sanitised with `DOMPurify` (HTML profile; scripts, event handlers and `javascript:` links are removed; links get `rel="noopener noreferrer"`; forms and their fields, `<style>` and `style` attributes are removed, so a text cannot imitate a sign-in or cover the page; images from other sites are removed, so nobody learns who reads the page). Website content (stage 4) uses the same renderer (`frontend/src/app/markdown.ts`).

**The waiting page is a teaser, not a "closed" sign.** It should make guests curious and make them want to come back:

- **Scene:** a full-screen pixel-art scene of a closed door, slightly ajar, with warm light coming through the gap. Behind it, small animated figures are building the world: carrying a table, painting a sign, hanging up lanterns. Tapping the gap shows a slightly bigger glimpse, as a small easter egg. A default scene ships with the platform, and an event can replace it with its own art.
- **Text by RSVP status:** the text speaks to the guest by name and depends on whether they have answered. The admin can edit each text. Placeholders: `{name}`, `{waitingCount}` (number of guests who have accepted), `{openingDate}`.
- **Countdown** (optional, decided 2026-11-11): the admin can announce an opening date, which the `{openingDate}` placeholder shows. A separate switch "Countdown auf der Warteseite zeigen" (default off) decides whether the page also shows a countdown to that date. The countdown disappears when it reaches zero, even if the platform is still closed; the text stays.
- **Editing:** the opening date, the countdown switch and the three texts are edited in Einstellungen (cards "Plattform öffnen" and "Warteseite-Texte"), not in the content editor.
- **Header:** the event name, Profil and Ausloggen; the page also links the privacy notice (SEC-09).
- **Button:** "Answer RSVP" while no answer has been given, otherwise "Change my RSVP".

Default texts (German UI, English for reference):

| RSVP status | Default text (DE) | English |
|---|---|---|
| Not answered | Psst, {name} … hinter dieser Tür entsteht gerade etwas. Bevor sie aufgeht, verrate uns: Bist du dabei? | Psst, {name}… something is being built behind this door. Before it opens, tell us: are you coming? |
| Attending | Danke, {name}, deine Zusage ist angekommen! Hinter dieser Tür wird gerade gehämmert, gemalt und gepflanzt – für dich und {waitingCount} weitere Gäste. Wir sagen dir Bescheid, sobald die Tür aufgeht. | Thanks, {name}, your RSVP has arrived! Behind this door we're hammering, painting and planting — for you and {waitingCount} other guests. We'll let you know as soon as the door opens. |
| Declined | Schade, dass du nicht dabei sein kannst, {name} – danke für deine Antwort! Wenn die Tür aufgeht, darfst du trotzdem einen Blick hineinwerfen. | What a pity you can't make it, {name} — thanks for letting us know! When the door opens, you're still welcome to take a peek. |

---

# 11. Access Control and Unlock Conditions

Not every area and function needs to be accessible to all users.

The platform therefore needs a simple but flexible access system.

Possible conditions (sign-in is always required, see 10.1):

- Specific role required.
- Membership in a specific guest group.
- Time-based unlock.
- Manual release by an admin.
- Related feature enabled.
- Treasure hunt item found.

Conditions are combined with AND by default.

Where alternative ways in are explicitly intended, they can be combined with OR.

Example:

An area requires:
- Membership in the guest group "Best men / bridesmaids".
- Manual release.

Both conditions must be met.

Another area can be released for VIP or Staff as alternatives.

The system must also support combinations such as "time-based unlock AND manual release".

## 11.1 Server-Side Enforcement

Access rights must not be checked only in the frontend.

The backend must check permissions in particular for:

- API calls.
- Loading maps.
- Access to private content.
- Access to protected game areas.
- Contributions and their moderation.
- Minigame starts and result submissions.
- Administrative actions.

Permissions are checked on every request, so a revoked role takes effect immediately. A revoked screen link or upload link also ends open live-update connections.

### 11.1.1 Implementation (step 2f, decided 2026-11-10)

**The page behind a setup or reset link** (step 3h, decided 2026-11-11). `/set-password/:token` first asks `GET /api/password/link/:token` (public): for a link that can still be used it answers `{ purpose: "setup" | "reset", username }`, so the page greets a new account with its username (setup) or says "Neues Passwort festlegen" (reset); an unknown, used or expired link and a verification link answer the same `400 invalid_link`, and the page then says so before anyone types a password. Looking up does not use the link up; dead lookups count against the same limit per client address as setting the password (10 failures in 15 minutes, then `429`). The page has one password field with an eye button and no repeated field (UX decision 57); a password equal to the username is explained. `/verify-email/:token` shows the ready, confirmed, invalid-link and address-taken states of the mock `verify-email`; the 404 page for a signed-in user follows the mock `not-found`.

**Guest pages in the mock style** (step 3g, decided 2026-11-11). The pages a guest sees before the opening follow their UX mocks ([mocks/](mocks/README.md), decisions 57–59): the frames `bare` (brand header, one column; login, enter code, register, forgot password, set password, confirm email, privacy notice, not-set-up page) and `flow` (close button, title, progress, sticky actions; the RSVP) and, for the signed-in pages, a header with the event's name and the account links. One shared stylesheet (`frontend/src/app/ui.css`) carries the tokens and components of the guest pages and the admin area. The brand header of the pages without sign-in shows the event's name, read from the public `GET /api/site` (only `{ name }`, added to the public routes of ACS-09 and to what a guest reaches while the platform is closed). The invitation code is entered in six boxes (typing jumps on, pasting fills all six); the registration form has display name, a username suggested from the guest's name on the invitation, one password field with an eye button (no repeated field) and an optional email (`POST /api/invitations/:code/register` takes `email`; it is stored unverified, so it signs nobody in until it is verified in the profile, ACC-16). The profile shows the account part for Release 1: name and email in a card, the account card with username, address and its verification state, "Passwort ändern" and "Konto löschen" as second steps.

**Sign-in everywhere** (ACS-09, ACS-07). One hook in the auth plugin answers `401 unauthorized` for every request under `/api/` without a valid session unless the route is marked `config: { public: true }`; unknown API paths answer `401` too, so a route added later cannot forget the check. Whether a request is an API request is decided by the route that matched or by the decoded path, never by the raw URL: the router decodes percent-encoded paths (`/%61pi/event` reaches `/api/event`), and the CSRF check (7.1.1) uses the same rule (decided 2026-11-10). The public routes are `GET`/`POST /api/session`, `POST /api/password/forgot`, `POST /api/password/set`, `POST /api/email/verify`, `GET /api/invitations/:code`, `POST /api/invitations/:code/register`, `GET /api/version`, `GET /api/health` and the heartbeat `GET /api/events/ping`; a test pins this list, and later steps add the routes of the privacy notice, the upload links and the event screen to it. `GET /api/event` needs a session. The built frontend (pages, scripts, images) is served to everyone: it holds no event data. In the frontend a guard sends visitors without a session from every page except login, password reset, verification and invitation pages to the login page and back after signing in; the event is loaded only with a session. An API answer `401 unauthorized` (the session ended on another device, after a password change or deletion) signs the user out in the frontend, so the guard shows the login page; a lost connection shows an error instead of leaving a form waiting.

**Conditions** (ACS-05, ACS-06). A condition is JSON, validated with Zod (`accessConditionSchema` in `shared/`): a leaf `{type: "role", role}`, `{type: "group", group}` (by name), `{type: "time", from?, until?}` (at least one), `{type: "release", key}` or `{type: "feature", feature}`, or `{all: [...]}` (AND) and `{any: [...]}` (explicit OR), nested at most 4 levels deep. An empty `all` is true (signed in is enough), an empty `any` is false. The treasure-hunt leaf comes with the hunt (HUNT-05). `AccessService.check(user, condition)` evaluates it against the current state and the `requireAccess(condition)` route guard answers `403 forbidden`; whatever a condition protects (map areas, content, functions) stores it as data. There is no implicit bypass: an admin or staff member passes a condition only if it says so (ROLE-08); the closed-platform rule of step 3c is a separate gate.

**Manual releases** (ACS-05). The table `access_releases` holds the keys an admin has released; a `release` leaf is true while its key is there. `GET /api/admin/releases`, `PUT` and `DELETE /api/admin/releases/:key` (admin role; key 1–60 characters of `a–z 0–9 _ -`; audit log `release.set`, `release.withdraw`). The admin page comes with the first feature that stores access conditions (8.3), the treasure hunt (HUNT-05, stage 10; decided 2026-11-14).

## 11.2 Requirements (Sections 10 and 11)

| ID | Requirement | Prio |
|---|---|---|
| ACS-01 | ~~A single event setting `anonymousAccess` controls anonymous access for both website and game world: when enabled, users who are not signed in can open the website and enter the public game world; when disabled, sign-in is required for both.~~ (withdrawn: no anonymous access, see ACS-09) | – |
| ACS-02 | ~~Private or protected areas and content stay protected regardless of `anonymousAccess`.~~ (withdrawn: no anonymous access, see ACS-09) | – |
| ACS-03 | ~~An event setting `visitorSelfRegistration`, independent of `anonymousAccess`, controls self-registration: when enabled, anyone can register and gets `visitor`; when disabled, new accounts can only be created via a valid invitation or by an admin.~~ (withdrawn: no self-registration, see 10.2) | – |
| ACS-04 | Submitting contributions is the only function available without an account, through upload links (PHO-14). | Must |
| ACS-05 | Areas, content and functions can be protected by the conditions: role required, guest group membership, time-based unlock, manual admin release, related feature enabled, and treasure hunt item found. | Must |
| ACS-06 | Access conditions are combined with AND by default; explicitly defined alternatives can be combined with OR. | Must |
| ACS-07 | Permissions are enforced on the server for API calls, map loading, private content, protected game areas, contribution upload and moderation, minigame start and result submission, and administrative actions. | Must |
| ACS-08 | ~~When a role is revoked, permissions are re-checked on the user's existing connections (e.g. open multiplayer sessions).~~ (withdrawn: no persistent multiplayer connections; permissions are checked per request) | – |
| ACS-09 | Website and game world require sign-in; without sign-in, only login, password reset, invitation redemption, the privacy notice, upload-link pages and the event screen (through its screen link) are reachable. | Must |
| ACS-10 | The admin opens the platform for guests; until then, signed-in users without the `staff` or `admin` role see only the waiting page, where they can answer and change their RSVP and manage accompanying persons; staff and admins have full access. | Must |
| ACS-11 | The waiting page shows a text that depends on the guest's RSVP status (not answered, attending, declined) and addresses the guest by name; the platform ships curiosity-raising default texts, the admin can edit each text, and the placeholders `{name}`, `{waitingCount}` and `{openingDate}` are supported; a button leads to answering or changing the RSVP. | Must |
| ACS-12 | The waiting page shows a full-screen pixel-art scene of a closed door, slightly ajar, with animated figures building the world behind it; tapping the gap shows a bigger glimpse; a default scene ships with the platform and can be replaced per event. | Should |
| ACS-13 | If the admin announces an opening date and switches the countdown on, the waiting page shows a countdown to it, which disappears when it reaches zero (changed 2026-11-11: the countdown is optional, separate from the date). | Could |
| ACS-14 | When opening the platform, the admin can send all guests an email that the platform is now open, with a link to sign in. | Should |

---

# 12. Guest Groups

Besides roles, guest groups can be used for organisation.

Examples:
- Family.
- Friends.
- Best men / bridesmaids.
- Children.
- Team.
- Special guests.

Guest groups are independent of roles.

They can be used, for example, to release certain information or game areas only for a specific group.

Group membership can be managed by an admin.

## 12.1 Requirements

| ID | Requirement | Prio |
|---|---|---|
| GRP-01 | An admin can create guest groups and manage their membership; groups are independent of roles. | Must |
| GRP-02 | Guest group membership can be used as an access condition for content and game areas (see ACS-05). | Must |

---

# 13. Contributions and Gallery

Guests make two kinds of contributions, which serve different purposes:

- **Snapshots** capture the moment: a photo with an optional short caption. They go to the gallery and the photo wall of the event screen (5.4).
- **Keepsakes** last: a photo, a photo with text, or a text for the hosts. They go to the keepsake page and can be exported as a printable keepsake book (13.6).

Both share the upload links, the upload pipeline and the moderation queue (13.7). On the upload page, the guest first adds a photo and/or a text, then taps one of two buttons: **"Upload snapshot"** or **"Upload keepsake"**. "Upload snapshot" is only available when a photo is attached.

Uploads are closed until the admin opens them (10.3).

Zappaloo lets guests contribute easily during the event.

The focus is on particularly simple operation on a smartphone.

## 13.1 QR Code Upload

QR codes can be placed at various venues.

Examples:
- Church.
- Aperitif.
- Dinner.
- Party.
- General upload.

A QR code opens a matching upload page.

Example:

`https://domain.ch/upload/<token>?location=aperitif`

The location is preselected and the snapshot can be assigned to the matching album.

## 13.2 Upload Flow

The intended flow:

1. The guest scans the QR code.
2. The upload page opens in the browser. No sign-in is needed.
3. The guest takes a photo (camera or file picker opens) and/or writes a text.
4. The guest sees a preview.
5. The guest taps "Upload snapshot" or "Upload keepsake". "Upload snapshot" is only available when a photo is attached.
6. The contribution is uploaded.
7. A confirmation is shown.
8. The guest can contribute again right away.

Upload works without a native app.

Important: for security reasons, browsers and operating systems do not allow a QR code to start the camera automatically without user interaction. At least one tap and possibly a permission prompt are necessary.

For camera selection, for example:

`<input type="file" accept="image/*" capture="environment">`

The behaviour must be tested on iOS and Android.

## 13.3 Anonymous and Signed-In Upload

The venue QR codes contain upload links (see 10.3), so guests can upload without an account. An anonymous contributor can enter an optional name, e.g. "Aunt Erika".

If the guest is signed in, the upload is linked to their account.

## 13.4 Photo Security and Processing

The server must:
- Check file types.
- Limit file sizes.
- Validate uploads.
- Convert images where needed.
- Compress images.
- Create previews and thumbnails.
- Limit abusive uploads.
- Allow moderation and deletion.

Image processing (conversion, compression, thumbnails) runs in a background worker queue with limited concurrency, so that photo uploads don't slow down website and game.

Supported formats must include in particular JPEG, PNG and HEIC.

The image files themselves are stored on persistent file storage.

Only metadata is stored in SQLite.

## 13.5 Photo Gallery and Publication

The gallery can be managed per event and album.

Possible functions:
- Group photos by location.
- Review and approve photos.
- Delete photos.
- Publish the gallery fully or partially.
- Publish at a specific time.
- Manual release by an admin.

One possible configuration: snapshots can be uploaded during the event, but the gallery is only released to guests after the event.

This publication must be controllable without redeploying the platform.

The gallery shows snapshots, with their caption if any. During the event, approved snapshots also appear on the wall of the event screen (see 5.4).

## 13.6 Keepsakes

Keepsakes are the lasting part for the hosts, separate from the snapshots of the party:

- A keepsake is a photo, a photo with text, or a text only. Text has a limited length.
- Keepsakes are created signed in, or anonymously through an upload link with an optional name.
- They are moderated like snapshots (13.7).
- Keepsakes have their own page, the keepsake page, with a layout made for text and photos. In the German UI it can be called "Gästebuch". Keepsakes don't appear on the photo wall.
- The admin can export all approved keepsakes as a printable keepsake book (PDF).
- A clickable object in the game world can open the gallery, the keepsake page or the upload page.

## 13.7 Moderation

All contributions — snapshots and keepsakes — go through one moderation queue. Nothing appears on the event screen, in the gallery or on the keepsake page before it is approved. Profile photos and lines are not moderated (3.6).

Moderation must be quick, e.g. from a phone during the party:

- The moderation view shows one item at a time, full-screen.
- **Swipe right** approves, **swipe left** rejects. On desktop, buttons and the arrow keys do the same.
- New items appear without reloading, and a counter shows how many are pending.
- The last decision can be undone.
- Rejected items are hidden everywhere. They stay in a "rejected" list, where a moderator can restore or delete them.

Admins and staff members with `moderateContributions` can moderate.

## 13.8 Requirements

| ID | Requirement | Prio |
|---|---|---|
| PHO-01 | A QR code per location opens the upload page with the location preselected (e.g. `?location=aperitif`), without sign-in; uploaded photos are assigned to the matching album. | Must |
| PHO-02 | The mobile upload flow is: take a photo (camera or file picker) and/or write a text → preview → tap "Upload snapshot" or "Upload keepsake" → confirmation → option to contribute again; "Upload snapshot" is only available when a photo is attached. | Must |
| PHO-03 | Upload works in the mobile browser without a native app, using a file input with camera capture, on current iOS and Android devices. | Must |
| PHO-04 | ~~Anonymous upload is possible using restricted, revocable upload tokens that grant no other access to the platform.~~ (withdrawn: superseded by PHO-14) | – |
| PHO-05 | An upload by a signed-in user is linked to their account; an anonymous upload records the upload token used and the optional name. | Must |
| PHO-06 | The server checks the file type, limits the file size and validates each upload; invalid uploads are rejected. | Must |
| PHO-07 | JPEG, PNG and HEIC are accepted; the server converts where needed, compresses, and creates previews and thumbnails. | Must |
| PHO-08 | Abusive uploads are limited (rate limiting per user, per upload token and per client). | Must |
| PHO-09 | Image files are stored on persistent file storage; only metadata is stored in SQLite. | Must |
| PHO-10 | The gallery is organised per event and album and can group photos by location. | Must |
| PHO-11 | Admins and staff with `moderateContributions` can review, approve and delete contributions. | Must |
| PHO-12 | The gallery can be published fully or partially, at a scheduled time or by manual admin release, without redeploying the platform. | Must |
| PHO-13 | Image processing runs in a background worker queue with limited concurrency so that uploads don't affect the responsiveness of website and game. | Must |
| PHO-14 | Contributions can be submitted without an account through an upload link: it carries a random, revocable upload token with an optional expiry date, allows nothing but submitting contributions, and lets the contributor give an optional name. | Must |
| PHO-15 | There are two kinds of contributions sharing upload links, upload pipeline and moderation queue: snapshots (photo with an optional caption of up to 140 characters), shown in the gallery and on the photo wall; and keepsakes (photo, photo with text, or text only; text of up to 1000 characters), shown on the keepsake page. | Must |
| PHO-16 | Keepsakes have their own page with a layout made for text and photos, separate from the gallery; keepsakes are not shown on the photo wall. | Must |
| PHO-17 | The admin can export all approved keepsakes as a printable keepsake book (PDF), including their photos. | Must |
| PHO-18 | Snapshot uploads and keepsake uploads are closed by default; the admin opens and closes each of them separately; while closed, no upload is accepted (signed in or through upload links), and upload links and the upload page show a notice instead of the upload form. | Must |
| PHO-19 | In the gallery's photo viewer, signed-in guests can download a photo in full resolution. | Should |
| GB-01 | ~~Guests can write a guestbook entry consisting of text and an optional photo, signed in or anonymously through an upload link (PHO-14).~~ (withdrawn: guestbook merged into contributions, see PHO-15) | – |
| GB-02 | ~~A guestbook entry becomes visible only after approval by an admin or a staff member with `moderatePhotos`, who can also delete entries.~~ (withdrawn: guestbook merged into contributions, see PHO-15) | – |
| GB-03 | ~~Reading the guestbook is a website page for signed-in users; it is not integrated into the game world, but a portal can open it.~~ (withdrawn: guestbook merged into contributions, see PHO-15) | – |
| GB-04 | ~~A guestbook photo is validated and processed like a photo upload (PHO-06, PHO-07, PHO-13).~~ (withdrawn: guestbook merged into contributions, see PHO-15) | – |
| MOD-01 | All contributions (snapshots and keepsakes) go through one moderation queue; nothing appears on the event screen, in the gallery or on the keepsake page before approval. | Must |
| MOD-02 | The moderation view shows one item at a time; swiping right approves and swiping left rejects; on desktop, buttons and the arrow keys do the same. | Must |
| MOD-03 | New items appear in the moderation view without reloading, and the number of pending items is shown. | Must |
| MOD-04 | The last moderation decision can be undone. | Should |
| MOD-05 | Rejected items are hidden everywhere and kept in a rejected list, where a moderator can restore or delete them. | Must |

---

# 14. Map Editor: Tiled

The game world maps are created with the external map editor **Tiled**.

Website: https://www.mapeditor.org/

Tiled is a free, cross-platform 2D map editor.

It lets maps be assembled visually from individual tiles.

Examples:
- Grass.
- Paths.
- Trees.
- Flowers.
- Buildings.
- Tables.
- Decorations.
- Interiors.

## 14.1 Map Structure

Maps consist of several layers, for example:

- Background.
- Ground.
- Decoration.
- Objects.
- Foreground.
- Collision areas.

Object layers can also be used. Maps are **isometric** Tiled maps with 2:1 tiles (decided 2026-11-15). Layers may be grouped; the platform reads groups recursively, in the order of the file. A hidden layer is not drawn, but its objects still apply.

The standard visual stack is **Ground → Props → Foreground**: ground tile layers first, a top-down object layer for static tile objects and actors, then foreground/canopy tile layers. The layer name `Props` is only an example: the depth-sorted object layer may have any name, and `collision` is the only layer name with a meaning (decided 2026-11-29, epic 6.2). Phaser 4.2.1 renders supported Tiled tile layers and tile objects natively; Zappaloo sorts tile objects by their bottom edge and figures by their feet. For an irregular object's authored front edge, an image-local `occlusion` polyline adjusts a figure's depth at a point 3 px left of its logical feet, so it can pass behind or in front of the whole object. Foreground tile layers are drawn after Props and cover both. Preserve Tiled's authored layer order; do not split or duplicate source artwork to fake actor-relative depth.

The renderer's supported Tiled settings are deliberately restricted; unsupported non-default rendering settings are refused by the importer instead of being silently ignored (14.4).

They define, for example:
- Spawn points.
- Collisions and borders.
- Portals.
- NPCs.
- Interaction points.
- Protected zones.
- Wander areas.

## 14.2 Object Properties

In Tiled, each object gets a `type` (Tiled's "Class"), a unique name where the type needs one, and its properties. Examples:

- Spawn point: `type = spawn`, name e.g. `entrance`
- Portal to another map: `type = portal` (a tile object, its arrow), `targetMap = dinner`, `targetSpawn = entrance`; its trigger area is the polygon `trigger` of the tile (see below)
- Clickable object: `type = clickable`, unique name e.g. `church`, optional `label` (shown in the prompt, e.g. "Programm"), optional `approach` (name of a point object where the avatar stops; default: below the object's bottom edge), optional preset action `action = page | content | dialog | minigame` (`content` is the page `p/<contentId>`) with `page = programme`, `contentId = npc-pastor` or `minigameId = quiz-01`
- Wander area: `type = wander`, where guest figures walk around
- Border: `type = border`, a closed polygon whose outline blocks the guests in both directions; its inside stays walkable (decided 2026-11-15); the inverse of a wall. Optional boolean property `visible`: `true` marks the outline when the player is near, as for a collision polygon (MAP-36, world format 4, decided 2026-12-03). Beyond it the mist background shows (GAME-55).
- Collision: `type = collision`, a rectangle or polygon that blocks its inside

**Portals** (decided 2026-11-15, changed 2026-11-30, story 6.2c.2, GAME-15, GAME-16, GAME-25). A portal is a tile object with `type = portal`. It needs its name (unique among the spawn points, portals and clickable objects), and `targetMap` and `targetSpawn` (both, or neither: a portal without a target is a warning and does nothing yet, so a world with one map imports). The target stays in Tiled: the admin area shows it read-only. Tile objects use the image's natural size, bottom alignment and zero tileset offset. A portal is clicked like a clickable object: the tile is the portal itself (a train, a door, a gate), not an arrow. It does not float, bob or cast a shadow; it sparkles along its edges and shines now and then like a clickable object (GAME-15), and glows while the player walks to it (GAME-25). A click or tap on a visible pixel of its picture (within 4 map pixels; a tap on the transparent canvas walks on the ground) walks the player to its optional `approach` point (or, without one, as for a clickable object) and takes the portal there; Enter and Space walk there too when the approach point is within one tile width of the player. It is taken only on its approach point (or on the nearest reachable point when that cannot be reached), never from beside its picture (changed 2026-12-01, story 6.2g.1). Walking over the tile does nothing, so the `trigger` guide is not needed; a `trigger` is ignored. Its edge indicator keeps the arrow (GAME-26). Format version 2 had portals that were arrows with a trigger area; the platform no longer reads that format (MAP-31).

**Tile guides**. A tile of an image-collection tileset may carry guides in the tile image's own pixel coordinates:

- a polygon or rectangle named `collision` blocks its inside;
- a polygon or rectangle named `trigger` is the trigger area of a portal (the tile is a portal);
- a polyline named `occlusion` (at least two points) is the object's authored front edge for figure depth sorting.

A guide that is hidden in Tiled applies like a visible one (MAP-22, decided 2026-11-29), as the gameplay data of a hidden leaf layer does. Guides are translated with their tile image; scaling, non-bottom alignment and non-zero tileset offsets are refused. At the figure's x coordinate, the engine interpolates the polyline's y coordinate: feet above the line place the figure behind the object, and feet on or below it place the figure in front. The object itself remains one intact image and keeps its bottom-edge depth. Put canopies that must always cover Props and figures on a foreground tile layer after Props.

Properties on tiles of the tilesets are ignored.

**Map properties.** `name` (1–60 characters) is the name the admin area shows. The properties `clouds` and `flyers` (booleans) switch the cloud shadows and the flyers of the map off when they are `false`; each is on when the property is missing (an indoor map turns them off). `fog` was a switch until format 4 and is now an unknown property (a warning, `property_unknown`, decided 2026-12-03, story 6.4q). `cameraZoom` is fixed at 2 for every map (decided 2026-11-15): a value in the map is not read and is reported as a warning. Other map properties are reported as well.

**Maps are not linked to program items** (decided 2026-11-14). The game world and the schedule are different things. The former map property `programItem` is dropped, each guest's figure walks on one map picked at random (3.6, PRES-02), and the programme has no "Go there" (WEB-08 withdrawn).

The action of a clickable object (decided 2026-11-14):

- `page`: opens a page as a full overlay above the paused game (GAME-11). `page` names a built-in page (`programme`, `rsvp`, `profile`, `seating`; later stages add theirs) or a content page as `p/<slug>`.
- `content`: the content page whose slug is `contentId`. It is the same as `page` with `p/<contentId>` (decided 2026-11-17): a content page opens in the page overlay like every website page, with no reading panel of its own (CNT-03).
- `dialog`: shows the dialogue whose id is `contentId`: an NPC name and lines the guest taps through. Dialogues are content items, edited in "Erlebniswelt" (14.4).
- `minigame`: starts the minigame `minigameId` (stage 7).

Objects with `type = protected` are accepted and have no behaviour yet; locked maps and zones come with the first access conditions on the game world (decided 2026-11-14).

The engine interprets these generic object types and executes the associated behaviour.

## 14.3 Export and Import

The external authoring workflow exports each map as Tiled-compatible JSON. The maps, their tilesets and the other art of the game world are packed into one world package, which the admin imports through the world importer (14.4). No redeployment is needed, so the art can be improved while the platform is running.

Phaser loads this data and interprets the layers, objects and properties.

Tiled is only needed in the external authoring workflow; it is not part of the
running server, development container, preview or CI. The asset-producing
repository exports world packages, and Zappaloo validates those packages.
Zappaloo does not run Tiled exports or rasterizer comparisons.

## 14.4 World Importer

The admin dashboard contains a world importer (decided 2026-11-13, replaces the map importer that imported one map at a time). The whole game world comes as one **world package**, because all its art must match in style. The package holds:

- the maps (Tiled JSON, including portal targets) and their tilesets,
- the objects placed on the maps,
- the door scene of the waiting page (10.4, ACS-12),
- the figures of the avatar editor (7.3).

Dialogues and NPC texts are not in the package. They are content, edited by admins in the admin view "Erlebniswelt" (6.2, 14.4 below). Minigames (packages of their own, section 4), albums and treasure hunt items are separate too.

The importer brings a package into the running platform:

- It shows the active world: name, import time, its maps and the start map. The start map is named in the package.
- It imports a whole package only. A single map, tileset or picture cannot be imported on its own. A new package replaces the whole world.
- It validates the package as a whole: format version, layout, and for every map the format, required layers, referenced tilesets and spawn points. Portals must point to a map and spawn point inside the package. An invalid package is rejected with its findings, and the active world stays unchanged.
- It reports clickable objects whose preset action points to a missing page or minigame as warnings. The import is still allowed, because these are created in the admin area.
- It keeps the previous world package and allows a rollback to it.

The package is a `tar.gz` with a format version, like the theme package (19.7). Like the theme package, which is read in its newest version only (19.7), the platform reads **format version 4** of the world package only (decided 2026-12-02, epic 6.4, MAP-33, release v4.0.0). Version 3, the format of v3.0.0, is refused, and a migration removes an imported world of version 3 (story 6.4f.1); version 2 was dropped the same way by epic 6.3 (MAP-31). A package of version 3 becomes version 4 by its `formatVersion` (and by the layout of the flyers, story 6.4f.2). Until a world package is imported, the built-in door scene applies, and the door files of stage 3 in the data volume are still read (10.4).

**Format version 3** (decided 2026-11-18, epic 6; stories 6e – 6g) added to version 2, which is no longer read (MAP-31): the map properties `clouds`, `birds` and `fog`, the bird in `ambient/bird/` (story 6e), tile animations (6f), NPCs with their polyline paths, the figure tier `npc` and the wave animation (6g). It drops the object type `seat`, because the seating plan lives in the platform. **Version 4** (story 6.4f.1) is version 3 with tall terrain tiles and (story 6.4f.2) flyers in place of the one bird, below; everything this section says was added "in format version 3" was added there and holds in version 4. The layout below is the one of version 4.

**Format version 3, extended before its release** (decided 2026-11-29, epic 6.2). Version 3 had not been released then (the newest release, v2.0.0, read version 2 only), so the additions that the event's world needs go into version 3 instead of a version 4, as the `tier` went into version 2 before its release. They are: up to 100 figures and hidden tile guides (MAP-22), animated sheet tiles (MAP-23), the object property `specialAnimation` (MAP-24), collectibles (MAP-25) and sound (MAP-27). The rules are written into this section by the stories of epic 6.2. Further decisions of the refinement: the layer name `Props` is an example, and `collision` is the only layer name with a meaning; a collectible set carries no reward in the package, because a complete set unlocks an achievement that is defined in the platform (3.9, ACH-03; decided 2026-11-30, it was first planned as an achievement of the treasure hunt of epic 8). Collectibles (story 6.2d) are checked by real rules.

**Layer order and the walking layer** (decided 2026-12-06 with the project owner, MAP-37, decision 24 of epic 6.4, which replaced the first form of the same day, a depth band for every tile after the walking layer): the layer figures walk on is the tile layer with the layer property `role` = `ground`. **The layer order is the draw order**, as Tiled shows it: each object layer with tile objects is a sort pass at its place, its objects sorted among themselves by their guides (GAME-19); figures are sorted into the first object layer after the walking layer; every tile layer is drawn at its place, over everything before it. A tile layer with `role` = `face` holds the faces of cliffs that stand on a level: its tall tiles join the pass of the next object layer and are sorted there, like objects, by the foot of their paint (the lower outline of their opaque pixels, alpha 32 or more, measured once at load); its flat tiles are drawn at its place. Objects on another level are in an object layer at that level's place (on high ground after the high ground's layers, in a gorge before the walking layer). Figures walk on the walking layer only; the world's collision keeps them off high and low ground. A face is at least as tall as the tallest figure or object at its foot. A map without a `role` = `ground` layer keeps the rule of the standard stack. The `top` cloud banks lie over the pass their layer joins and under the layers after it, the `foot` banks stay at −500 000. On a map without a walking layer the `top` banks lie at 999 000, over everything, and the `foot` banks at −500 000 (story 6.4u).

**Format version 4: tall terrain tiles** (decided 2026-12-02 with the project owner, epic 6.4, story 6.4f.1, MAP-32, MAP-33). Version 3 is released (v3.0.0), and a released format version is not extended in place (19.7, "Compatibility of the formats"). The first idea, to keep tall terrain tiles in version 3 as an exception, was dropped: the tall tiles raise the format to version 4, which the platform reads alone (MAP-33; v3.0.0 refuses a version-4 package). A **sheet tileset** may have tiles as wide as the world's tile and a whole multiple of its height, from 1 to **8 times** it (64 × 256 in a 64 × 32 world); wider tiles are refused. The game and the game preview draw a tile taller than the world's tile, of a sheet or of an image collection, bottom-aligned on its grid cell as Tiled does: the picture's bottom is the bottom of its cell, so it reaches up over the cells behind it. There are no height levels: guests do not walk on top of vertical terrain. **Rules for the world maker on a map without a walking layer** (a map with one follows the layer order above; changed 2026-12-06, story 6.4u): tile layers are not sorted with figures, so a cliff in a Ground layer lies under every figure, which is right while guests walk only in front of it; its footprint and top are painted into the `collision` layer. Within one layer the cells are drawn from far to near, so a tall tile covers the cells behind it and a tile in front of it covers its foot, and a layer above covers a layer below. A part that must cover figures, such as the lip of a cliff, goes into a Foreground layer. A sheet tile carries no guides.

**Cloud banks at the ends of cliffs** (decided 2026-12-03 with the project owner, story 6.4p, GAME-54, MAP-35; format version 4, not yet released). A tile layer of the map may carry the Tiled **layer property** `cloudbank` with the value `foot` (the layer holds front cliffs) or `top` (it holds rear cliffs); layer names stay free. The game puts clouds along the outline of the painted cliff: along the two north edges of the cell of a foot tile (the cell's diamond, not its picture: the cliff's face stands on them, changed 2026-12-05 after the first build put the banks on the south edges, a tile height too low) whose neighbour across that edge holds no tile of the layer (the cell above and to the right, the cell above and to the left), and along the two north edges of the top face of a top tile (the top of its picture) whose neighbour across it holds none; a bank so follows the outline and not the inside of the cliff. The clouds are opaque at the hidden end and fade over about one tile width towards the open side. Another value is an error (`map_layer`); the property on an object layer, a group layer or the `collision` layer is reported as unknown (`property_unknown`). **Cells kept free (decided 2026-12-06 with the project owner, story 6.4r):** a tile layer marked `cloudbank` = `clear` keeps the cells that hold one of its tiles free of the mist of the cliffs **behind** them: wherever ground or another cliff lies in front of a cliff with a bank, the world maker puts those tiles in a `clear` layer (usually the ground layers) and the mist does not cover them. The bank is baked in **painter's order** (the order the map is drawn: column + row, near the camera last): each puff comes from a cell of a cliff, and a cleared tile removes only the puffs of cells behind it, so ground under a cliff never cuts the cliff's own mist, and the mist stays where nothing lies in front of the cliff (the void beyond its foot). The cut follows the **diamond of the cell and the drawn pixels of the tile's picture**. The tiles of a `foot` layer clear in the same way, so a front cliff hides the mist of a cliff behind it, also in the same layer; the tiles of a `top` layer clear nothing (their neighbours would show how high a rear cliff goes). A `clear` layer may be hidden in Tiled (a hidden one counts; a drawn one shows its tiles as any layer does). The bank itself lies at depth −500 000, over the ground layers and under every object, figure and foreground layer (changed in 6.4r: a tree or a guest in front of a cliff is not covered). Considered and rejected: a mask that cuts everywhere (ground under the cliff then cuts the cliff's own mist), a bank per layer at that layer's depth (ground in a lower layer is still covered), and an automatic rule from the tiles in front (the base ground also lies under the cliffs). The clouds do not move and the map switch `clouds` does not apply (see Atmosphere).

**Layout, format version 4** (decided 2026-11-15 for format version 2, which replaced format version 1, agreed on 2026-11-14 and never released as a format of its own). Release 1.3.0 still contained the format-1 world: an installation that imported a format-1 world loses it with migration `0021` and imports the world again. The files sit at the root of the archive, without a wrapping folder. The layout, the limits and the rules of this format are declared in `shared/src/packages/world-v4.ts`; the validator checks packages against that declaration, and the Markdown document is generated from it into `dist/formats/` by `npm run schemas`, is build output and is attached to every release (`world-v4.md` only: no document of version 2 or 3 is attached from v4.0.0 on, MAP-31, MAP-33).

```text
world.tar.gz
  manifest.json
  maps/
    <map id>.json              Tiled JSON, isometric, one file per map
  tilesets/
    <name>.png                 a sheet tileset, or one image per tile of an image collection
  avatar/
    figures.json               the figures a guest can choose (7.3)
    <figure>/                  one folder per figure, in any sub-folders
      metadata.json            the PixelLab metadata of the figure, unchanged
      Idle/rotations/*.png     the standing pose, one per direction
      Idle/animations/walking/<direction>/*.png   the walk frames
  ambient/                     format version 3, optional: what passes through the world
    flyers/                    the flyers, one subfolder each (format version 4); without a flyer there are no birds
      <name>/                  an animated flyer (decided 2026-12-02, story 6.4f.2):
        metadata.json          the PixelLab metadata of the flyer, unchanged
        Idle/rotations/*.png   the standing pose, one per direction
        Idle/animations/flying/<direction>/*.png   the flying frames (`east` and `west` needed)
      <name>/                  or a still flyer, with no metadata:
        east.png, west.png     one picture per direction it flies (one or both), at most 256 × 256 px, all of one size
        east/, west/           or, for a direction, a folder of frames 0.png, 1.png, … (1 to 16, played at 8 per second), not both
      <name>/flyer.json        optional, any flyer: { "path": "level" | "grid", "radius": tiles, "volume": 0 to 1 } (all optional; defaults level, 10 and 1), stories 6.4o and 6.4s
      <name>/sound.mp3         optional, any flyer: its sound while it is in flight (an MP3 as in audio/), story 6.4s
  door/                        optional: the door scene of the waiting page
    door.json
    door.png
    door-glimpse.png           optional
  loading/                     format version 3, optional: the loading animation of a map change (MAP-29)
    animation.json             the frames and their durations
    frames/*.png               one PNG per frame, one size, at most 300 × 300 px, 600 KB together
    still.png                  optional: the still image for `prefers-reduced-motion`
```

**`manifest.json`** names the kind of package, its format version, a name the admin recognises it by, the start map and the size of the tiles of all maps:

```json
{ "kind": "zappaloo-world", "formatVersion": 4, "name": "Sommerfest", "startMap": "kirche", "tileWidth": 64, "tileHeight": 32 }
```

| Field | Rule |
|---|---|
| `kind` | `zappaloo-world`. |
| `formatVersion` | The version the platform reads: `4`. As for the theme package (19.7), the version covers the layout and the fields of all JSON files of the package. A change raises it. A package of another version, versions 2 and 3 included, is refused with the finding `format_version`, which names the version the platform reads (decided 2026-12-02, MAP-31, MAP-33; version 2 was read from v3.0.0 until v4.0.0, version 3 is replaced by version 4). |
| `name` | 1–60 characters. |
| `startMap` | The id of a map in `maps/`. |
| `tileWidth`, `tileHeight` | 8–128 pixels each. Every map and every tileset uses them. The prototype uses 64 × 32 (2:1). |

**Maps.** The optional map property `name` (1–60 characters) is the name the admin area shows; without it, the id is shown. A map's id is its file name without `.json`: 1–40 characters of `a–z 0–9 -`. The id is what portals and the admin view "Erlebniswelt" use, so renaming a map file loses its assignments. A map is a Tiled JSON export with these rules:

- `orientation` is `isometric`, the map is not `infinite`, and `tilewidth` and `tileheight` equal `tileWidth` and `tileHeight`. At most 200 × 200 tiles.
- **Tilesets are embedded** in the map (in Tiled: "Embed tilesets" in the export options). A reference to an external tileset (`source`) is refused, because the game cannot load it.
  - A **sheet tileset** has one image in `tilesets/`, a whole number of tiles. Its tiles are as wide as the world's tile and one to 8 times its height (tall terrain tiles, format version 4, MAP-32).
  - An **image-collection tileset** has one PNG per tile in `tilesets/` (its `tiles` list), of any size, for example a building, a sign or a portal arrow. Its tile ids may have gaps. Its tile width and height are not checked against the world (decided 2026-11-16); the size of each image is the size declared in the tileset.
  - Every image is named relative to the map (`../tilesets/<name>.png`), and the margin and spacing of a sheet are allowed.
- **Layers** are tile layers, object layers and group layers. Group layers are read recursively, in the order of the file. Image layers are refused. Tile data is stored as an array (Tiled's layer format "CSV") or as Base64 without compression; compressed data is refused. A **hidden** layer is not drawn, but its objects still apply.
- **Supported rendering subset (decided 2026-11-16, revised 2026-11-17; Tiled 1.12.2 and Phaser 4.2.1 are pinned).** A setting outside this subset is refused with a finding naming the file, layer or object and the unsupported value; it is never accepted and silently rendered differently. The local world preview is a behavior reference only; its source and assets are not reused.
  - Maps use `renderorder = right-down` (or omit it, which has that default). Other render orders are refused.
  - Layers and groups use `x = 0`, `y = 0`, `offsetx = 0`, `offsety = 0`, `opacity = 1`, no `tintcolor`, and `parallaxx = 1`, `parallaxy = 1` (omitted fields have these defaults). Hidden groups are refused. A hidden leaf layer is not drawn, but its gameplay data still applies. Image layers are refused.
  - Object layers use `draworder = topdown` or omit it, which has that default. `draworder = index` and individually hidden objects are refused.
  - Tile objects use their image's natural size, Tiled's isometric `bottom` alignment, and a tileset with zero `tileoffset`. Scaling, other alignments, rotation and flipping are refused. Any non-zero tileset offset is refused.
  - Phaser 4.2.1's native isometric renderer draws supported tile layers and tile objects. The standard composition is ordered Ground tile layers, a top-down Props object layer for depth-sorted tile objects and figures, then Foreground tile layers. Collision and trigger guides remain gameplay data and do not alter artwork rendering.
  - Tile-layer flip/rotation bits and tile-object flip/rotation are refused. Tile-layer animation, blend modes, image layers and other render-affecting Tiled features are not supported. The platform plays the animation of a tile (see "Tile animations" below).
- **Collisions:** every tile of the tile layer named `collision` blocks; the layer itself is not drawn. Collision objects (14.2) and tile guides named `collision` block too. A border blocks its outline (14.2). A map without any of these gets a warning. The engine's ellipse is centered at the player's feet as specified in GAME-02.
- **Drawing order:** preserve authored layer order. In the standard Ground → Props → Foreground composition, Props objects and figures sort by depth (object bottom edge or figure feet); an image-collection tile's `occlusion` polyline places a figure just behind or in front of that intact object at its authored edge. Overlapping guides are resolved as a single figure depth slot: satisfy the most guides, then minimize the change from feet depth, with ties favoring the figure in front. The result is independent of object input order. Later foreground tile layers cover both (GAME-19).
- **Positions** (decided 2026-11-16, following Phaser's isometric tilemaps): in an isometric map, Tiled stores the positions of general objects, polygon points and spawn points scaled by half the tile width on both axes: a position `(x, y)` is the tile `(x ÷ w/2, y ÷ w/2)`, where `w` is the tile width. The game converts a tile to screen pixels with `((column − row) · w/2, (column + row) · h/2)`. The projected tile corner `(0, 0)` is the world origin. A map of `columns × rows` has bounds `x = −(rows − 1) · w/2`, `y = 0`, `width = (columns + rows) · w/2`, `height = (columns + rows) · h/2`; the camera uses these bounds, so it translates world pixels to Tiled's raster origin without separately shifting gameplay coordinates. A tile-layer image's left edge is at the projected cell corner and its bottom edge is at the cell's bottom edge (`y = cellY + h − imageHeight`).

  Tiled 1.12.2 places tile-object anchors with a separate convention: project `(x, y)` as above, then add `w/2` to the horizontal coordinate. The inverse subtracts `w/2` before applying the general inverse. Bottom alignment centers the natural-size image horizontally at its anchor and places its bottom edge there. Collision and trigger guides use the same translation as their tile image. Positions are drawn in whole pixels, so that the view and the objects do not shimmer while the player moves. Terrain tiles are drawn as native Tiled frames.
- **Objects** carry their type in Tiled's field "Class" (saved as `type`, or as `class` by Tiled 1.9). Each object of the types `spawn`, `portal` and `clickable` has a name that is unique among the spawn points, portals and clickable objects of the map, 1–40 characters of `a–z 0–9 -`. Properties are Tiled custom properties.

| Type | Shape | Properties |
|---|---|---|
| `spawn` | Point | – Every map has a spawn point named `start`, where a player enters the map without a portal. |
| `portal` | Tile object whose tile has a `trigger` polygon or rectangle (the trigger area is that shape); in format version 3 a tile object whose tile needs no `trigger` (a `trigger` guide is ignored) | Optional `approach` (as for a clickable object, version 3 only). Name (1–40 characters, unique among spawn points, portals and clickable objects), `targetMap` and `targetSpawn` (a map id of the package and a spawn point of that map; both or neither). Neither target is a warning. |
| `clickable` | Rectangle, polygon, or tile object | Optional `label` (1–40 characters), optional `approach` (name of a point object on the same map), optional preset `action` = `page`, `content`, `dialog` or `minigame` with `page`, `contentId` or `minigameId` (14.2). Optional `hidden` (boolean): an easter egg, which does not sparkle (GAME-08). |
| `decoration` | Rectangle, polygon, point or tile object, usually a tile object | Optional `specialAnimation` = `cloud` or `ring` (format version 3; see "Special animations" below). |
| `collectible` | Tile object (format version 3, story 6.2d) | Name (1–40 characters, unique like the NPC names), `set` (mandatory: the id of a set of `collectibles/collectibles.json`), optional `label` (1–40 characters, not shown in the game), optional `approach`, optional `specialAnimation`, optional `sound` (the name of an MP3 in `audio/`, played when it is picked up) and `volume` (0 to 1, default 1; see "Sound" below). A collectible has no action (decided 2026-11-30: `page`, `contentId` and `minigameId` are unknown properties on it). See "Collectibles" below. |
| `sound` | Point (format version 3, story 6.2g) | Name (1–40 characters, unique like the NPC names), `file` (mandatory: the name of an MP3 in `audio/`, e.g. `bells.mp3`), `radius` (mandatory: 1 to 64 tiles, decimals allowed, measured on the ground), optional `loop` (boolean, default `true`), optional `volume` (0 to 1, default 1). See "Sound" below. |
| `npc` | Point (format version 3, story 6g) | Name (1–40 characters, unique among spawn points, portals, clickable objects and NPCs), `figure` (the id of a figure of the package), optional `label` (1–40 characters), optional `path` (the name of a `path` object of the same map), optional preset `action` with `page`, `contentId` or `minigameId` as for a clickable object. |
| `path` | Polyline of 2 or more points (format version 3, story 6g) | Name (1–40 characters, unique like the NPC names). The route of the NPC that names it. A path no NPC names is a warning. |
| `seat` | Point | `table`: 1–40 characters. Not used any more (decided 2026-11-18: the seating plan lives in Zappaloo, not in the world). The type is refused (`map_object`; story 6e). Format version 2 accepted it and ignored it. |
| `wander` | Rectangle or polygon | – (3.6, stage 6) |
| `border` | Polygon | – The outline blocks, the inside is walkable. |
| `collision` | Rectangle or polygon | Optional `visible` (boolean, format version 3, also on the `collision` guide of a tile): `true` marks a hit, see "Marked walls" below. |
| `protected` | Rectangle | Accepted, no behaviour yet (14.2). |

A point object without a type (for example an `approach` point) is allowed. Other types are refused.

**Collectibles** (decided 2026-11-29 and 2026-11-30, story 6.2d, format version 3 only, MAP-25, GAME-47). The optional file `collectibles/collectibles.json` lists the sets, `{ "sets": [{ "id": "wedding-rings", "kind": "items", "label": "Wedding rings", "icon": "collectibles/wedding-rings/icon.png" }] }`: the `id` is 1–40 characters of `a–z`, `0–9` and `-` and unique, `kind` is `items` (`stamps` is refused), the `label` is 1–30 characters, and the `icon` is the path of a PNG of at most 64 × 64 pixels below `collectibles/`, by convention in the set's own folder `collectibles/<set>/`. A set has no `reward`: a complete set unlocks an achievement in the platform (3.9, ACH-03). Every `collectible` object names a set of the file; a package without the file has no collectibles. A set that no item names and an icon that no set names are warnings. The validator does not check whether an item can be reached; the world maker tests that in the game preview. **Collision** (decided 2026-12-02, story 6.4e): the collision shapes of an item's tile block like those of any tile object and stay in place after the pickup and while a quest hides the item (QST-06); the world maker gives a collectible no collision shapes, or accepts that they remain. The game draws an item like any tile object, without edge indicator, label, sparkle or shine. Walking onto its foot point (within a third of a tile width), or a tap or Enter/Space and the walk to its approach point, picks it up: it disappears. A collectible has no action (decided 2026-11-30; until then its preset action ran after the pickup). The game preview keeps the pickups for the running game only. **Storing the finds** (story 6.2e, GAME-47): the table `world_collectible_finds` (event, user, map id, object name, the set the item belonged to when it was found (since story 6.2j, migration 0039; so that a reset of the set reaches finds of items a newer package dropped, MAP-26), time of the find); `POST /api/world/collectibles/<map>/<object>` stores a find for the signed-in guest (`200` with `{ unlocked }`, the achievements the find unlocked, usually none, story 6.2j; until story 6.2j `204`; repeating it changes nothing and the first time stays; `404` when the active world has no such collectible), and `GET /api/world` lists the guest's finds as `collected` (`map`, `object`); finds of objects that are no longer in the active world are kept and not served. The game removes the item at once and the app sends the find in the background; a find the server did not take is sent again with the next find and every 30 s, without a message to the guest, and a find still waiting when the game closes is lost.

**Special animations** (decided 2026-11-30, story 6.2c, MAP-24, GAME-46). The object property `specialAnimation` has the values `cloud` and `ring` and is allowed on a `decoration` (and on a `collectible`). It is read from the **object**, not from its tile (the properties of tiles are ignored, 14.2); the world project's builder copies it onto each placed object. On another type, with another value, or with a value that is not a string it is a warning (`property_unknown`) and the object stands still; Both values are effects of ordinary tile objects: they keep their depth order, their guides and their size, and nothing about them relates to the sky or to the map's `clouds` switch.
- `cloud`: the object bobs smoothly up and down, 2 pixels each way in a bob of 3 seconds, and casts no shadow.
- `ring`: the object hovers 6 pixels above its place and bobs 4 pixels in a bob of 3 seconds, like the arrow of a portal (GAME-15). Its shadow lies on the ground under it, shrinking and fading as the ring rises. It has a warm glow that breathes with the bob, a sparkle about every 0.13 seconds (up to 16 at a time, larger than the sparkles of a clickable object) and a shine every 1 to 2.5 seconds on the ring's picture; a clickable object sparkles about every 0.3 seconds (up to 5 at a time) and shines every 3 to 7 seconds.
- With `prefers-reduced-motion` the cloud object stands still; the ring stays at its hover with its shadow and glow, and does not sparkle or shine.

**Marked walls** (decided 2026-11-30, story 6.2c, format version 3 only, MAP-28, GAME-49). A collision polygon (an object of the type `collision`, or a `collision` guide of a tile, rectangles included) with the boolean property `visible: true` shows a marker while the player is near it; every other collision blocks silently as before. The engine measures, every frame, the distance from the player's collision centre to each marked polygon's outline. Within 1.5 tile widths the outline is marked on the ground over a stretch of one tile width to each side of the nearest point; the stretch goes on round a corner onto the next edge, so near a corner both edges show a part. The marker is a red line (2 pixels) along the stretch and, behind it on the side of the wall away from the player, a stripe 10 pixels wide of red and white diagonal bands of 5 pixels along the line. Line and stripe fade out towards the ends of the stretch (linearly to nothing) and the stripe fades out towards its back (in five layers). The bands are counted from the start of each edge, so they stay where they are when the player moves; only the stretch that shows moves with the player. The marker's strength (its opacity) is 1 within a quarter tile width and falls linearly to 0 at 1.5 tile widths, so it fades in as the player comes near and out as they leave. It lies above the ground layers and below the objects and figures. Touching is not needed. The property is not a Tiled attribute: `visible` of an object means hidden in Tiled (refused, 14.4); this is a custom property of the same name. The cells of the `collision` tile layer never show a marker. A `border` object with the same property shows the same marker (MAP-36, changed 2026-12-03, story 6.4q, world format 4): the player is inside the border, so the stripe lies outside it.

**Loading animation** (decided 2026-11-30, story 6.2c.1, changed 2026-12-01, story 6.2f.1e; format version 3 only, MAP-29, GAME-50). The world brings the animation that the game shows while the map behind a portal is loaded and built, because it must match the art of the world. It is a PNG for each frame and a JSON with the times, not a GIF: the map is built in one block of the browser's main thread, and a GIF is advanced by that thread, so it stuttered or froze (heavily on the iPhone). Format version 3 was not released, so it changed in place. All files are optional:

| File | Rule |
|---|---|
| `loading/animation.json` | `{ "frames": [ { "file": "frame-01.png", "duration": 120 }, … ] }`: 1 to 60 frames in the order they are shown, endless. `file` is the name of a PNG in `loading/frames/` (letters, digits, `.`, `_`, `-`, ending in `.png`; the same file may be named more than once); `duration` is whole milliseconds, 20 to 10 000. No other fields (`json_field`); a schema violation, a frame that does not exist, or unreadable JSON is an error (`loading_animation`, `json_invalid`). |
| `loading/frames/{frame}.png` | The frames: PNGs of one size, at most 300 × 300 pixels; a different size is an error (`loading_animation`). All named frames together at most 600 KB (error); over 300 KB is a warning (the game loads them before the first portal is taken). A frame that `animation.json` does not name is a warning (`loading_unused`). |
| `loading/still.png` | A PNG of at most 300 × 300 pixels and 300 KB. It is shown instead of the animation when the guest has `prefers-reduced-motion` set. A wrong type or size is an error (`loading_animation`). A still image without `animation.json` is a warning (`loading_unused`). |

The optional `loading/sound.mp3` (fixed name, MAP-38, GAME-56) is an MP3 as in `audio/` of at most 3 MB; it counts towards the 15 MB of sound of MAP-27 and has no volume setting. A file that is no MP3 or is too large is an error (`loading_sound`), and a total over 15 MB one of `audio_file`. The public world names it as `loading.sound` (a boolean), the world file route serves it, and the engine loads it with the sounds of the map and plays it once, at full volume, when the white screen of a portal appears (GAME-30), only while sound is on (GAME-48); it does not belong to the sounds of a map, so the fade at the change of map does not cut it off, and it does not play on the first entry. This is the one extension of format version 4 that is no new version (MAP-38): v4.2.0 and older refuse the file as an unknown file. Every other file in `loading/` is an error (`file_not_in_layout`; also a `loading.gif`). Without `animation.json` the veil of GAME-30 shows the loading text alone; with `prefers-reduced-motion` and without `still.png` it also shows the text alone. The engine shows the frames centred above the loading text at their own pixel size (one pixel of the image is one CSS pixel; never scaled), and preloads them with the world's other files. The frames lie on top of each other, and each frame's opacity is animated with the Web Animations API (`element.animate`; hard steps between 0 and 1 are two keyframes at one offset without an easing, because Safari on the iPhone leaves the compositor for a `steps()` easing (measured on the device, 2026-12-01); the cycle as long as the sum of the durations, endless). An opacity animation runs on the compositor thread, so it goes on while the main thread builds the map. It is on the veil from the moment the veil goes up, and the veil stays for at least two seconds, however quickly the map is ready; the map waits under it, then the veil comes down and the map is entered with its flash as GAME-30 says (decided 2026-11-30; an earlier rule of a one-second delay did not work, because a map is built in one block that stops every timer). The two seconds count only for a veil that has a picture: with no animation, or with `prefers-reduced-motion` and no `still.png`, the veil goes as soon as the map is ready. A change of map in the game preview without a portal has no veil. The game preview (MAP-18) shows it as well. The finding codes are `loading_animation` (an error, and the warning about the size of the frames) and `loading_unused`. The public world (`GET /api/world`) names the frames in order, `loading: { frames: [{ file, duration }], still, sound }` (`file` is the path in the package; `sound` says whether the package has `loading/sound.mp3`, MAP-38), and the world file route serves exactly `animation.json`, the frames, `still.png` and `sound.mp3`. The JSON Schema of `animation.json` is `world-loading-animation.v3.schema.json`.

**Sound** (decided 2026-11-29 and 2026-12-01, story 6.2g, format version 3 only, MAP-27, GAME-48). A world can bring ambient sound and music:

| Part | Rule |
|---|---|
| `audio/{file}.mp3` | The sound files, MP3 only (OGG does not play reliably in Safari on iOS), in the folder `audio/` without sub-folders. A name has letters, digits, `.`, `_` and `-`, starts with a letter or digit and ends in `.mp3` (the world project uses lower case). A file is an MP3 when an MPEG audio frame of layer III stands at its start or right after an ID3v2 tag. At most 3 MB each (changed 2026-12-01 at the project owner's request; it was 2 MB) and 15 MB together. A file that is not an MP3 or exceeds a limit is an error (`audio_file`); an MP3 that no map names is a warning (`audio_unused`). Every other file in `audio/` is an error (`file_not_in_layout`), and so is an `audio/` folder in version 2. |
| object `sound` | A point with a name (unique among the named objects of the map), `file` (the name of an MP3 of `audio/`), `radius`, `loop` and `volume`. A missing or invalid value is an error (`map_property`), a file that is not in `audio/` too (`map_reference`). |
| map property `music` | The name of an MP3 of `audio/` that loops under the whole map. |
| object `collectible` | Optional `sound`, the name of an MP3 of `audio/` that plays once when the item is picked up, and `volume` from 0 to 1 (default 1). A `volume` without `sound` is a warning (`property_unknown`). |
| map property `musicVolume` | The loudness of the music, a number from 0 to 1 (default 1). Without `music` it is a warning (`property_unknown`). |

- **Radius** (decided 2026-12-01; changed the same day at the project owner's request from Tiled's position units to tiles): a **number of tiles** from 1 to 64, decimals allowed (Tiled int or float), measured **on the ground**: one step along a tile axis is one tile, so a radius of 2 reaches two tiles in every direction of walking, whatever the tile size. The engine converts it: it turns the screen offset of the player's feet from the sound's point back into tile steps. The range is a circle on the ground, on screen twice as wide as high. A sound is at full volume at its point and falls linearly to silence at its radius; the distance is that of the player's feet. Music has the same volume everywhere on its map. **Volume** (decided 2026-12-01, at the project owner's request): the world maker sets the loudness in Tiled, not the guest or the admin in Zappaloo: a sound's `volume` is its gain at its point (falling linearly to 0 at the radius) and the map's `musicVolume` the gain of the music, each a number from 0 to 1 (Tiled type float), default 1 (the file's own loudness); a value outside the range is an error (`map_property`). The game has no volume control of its own, only the speaker button.
- **Pickup** (decided 2026-12-01, at the project owner's request): a collectible with a `sound` plays it once at its `volume` when it is picked up, as its picture starts to fly (GAME-47); not by distance, since the player is at the item. Its file is loaded with the map's other files; with sound off or before the file is there nothing plays.
- **Loop:** a looping sound (`loop` `true`, the default) plays all the time and is heard within its range. With `loop: false` the sound starts when the player comes into its range from outside (a player who enters the map within the range counts) and plays once to its end, its volume following the distance; coming into the range again while it still plays does not start it again.
- **Off by default:** sound is off until the guest turns it on with the speaker button in the game bar (mock `game`); the choice is kept on the device (`localStorage`, `zappaloo.game.sound`). Browsers start sound only after a gesture: the tap on the button is one, and when the guest comes back with sound on, it starts at the first tap, click or key in the page. This holds for every way into the game: the links into it load the page anew (story 6.1p), and the landing on `/` and a start from the home screen have no gesture either, so the music starts with the first tap in the world, not when the world shows (decided 2026-12-01 with the project owner, after the question came up in story 6.2g.1: no tap-to-start screen, no hint at the speaker button, the links keep loading the page anew). While sound is off, no audio file is loaded. With sound on, the files the current map names are loaded and decoded when the map is entered or the sound is turned on; the map does not wait for them, and a sound starts when its file is there. The decoded files of the map that was left are released.
- **Silence** (decided 2026-12-01): while a page is open over the game (GAME-11) the sound fades out within 0.3 s and comes back when it is closed; an NPC dialogue does not silence it. While the app is in the background (`document.hidden`) the sound stops (PWA-07) and goes on when it returns. On the iPhone the game obeys the ring/silent switch (the default of Web Audio): with the phone on silent the game is silent, and the button still shows "on".
- **Change of map** (decided 2026-12-01; changed the same day, story 6.2g.2): when a portal is taken, the sounds of the map fade out within 1 s; music that the next map names as well (the same file) plays on without a break but dips to **10 %** of its volume within the white-out (0.35 s), and other music fades out. When the veil comes down, the music comes back to its volume and the new map's sounds and new music fade in, all over the flash of the entry (0.45 s, GAME-30); a change of map without a flash (the preview's map selector) fades them in within 1 s.
- **One music track** (decided 2026-12-01, story 6.2g.2): only one music track plays on the page. The newest game owns it; an older game that is still there does not start music until the newer games are gone. A destroyed game starts no sound any more and its sound fades out over 1 s (`LEAVE_FADE_S`) and stops then, at once when it is silent already (under a page, in the background); changed 2026-12-01 at the project owner's request (story 6.2g.1), because the sound cut off at full volume crackled when the game was left (before, it stopped at once). The page's context rests when the last fade has ended. `destroy()` also wakes a loop that sleeps behind a page (GAME-44), so that Phaser finishes the teardown in its next frame and releases the WebGL context (PWA-07); before, a game left from a page over it was never torn down, and its music played on beside the next game's.
- **Engine:** Web Audio, one `AudioContext` for the page, created when the guest first turns sound on; Phaser's own sound is off. The files are decoded into audio buffers, because Safari's `<audio>` needs byte-range requests, which the world file route does not answer. The world file route serves an MP3 as `audio/mpeg`. The game preview (MAP-18) has its own sound switch (checkbox "Sound", off at each start).

**Object positions** (decided 2026-11-30, GAME-20, GAME-36): Tiled's coordinates of an isometric map's objects convert to the map's pixel space by the isometric projection, and the frame of every object lies half a tile width to the right of the projected tile corner. A tile object has this offset in its anchor (the image is centred on it, `bottom` alignment); points, polylines, polygons and rectangles (spawns, NPCs and their paths, the border, wander areas, approach points, guides drawn as objects) have it too, so that they lie where Tiled shows them against the tile objects and the terrain. Until 2026-11-30 only tile objects had the offset, which put NPCs and their paths half a tile left of where the world maker drew them (found in the event's world).

**Sheet tilesets and image collections** (decided 2026-11-17, step 5l). A tileset with an `image` is a sheet, whether or not Tiled wrote `tiles` into it: per-tile properties, classes and probabilities of a sheet are ignored. Its animation is checked and played (see below; MAP-23). A sheet tile with a guide (`collision`, `trigger` or `occlusion`) is refused (`map_guide`), since the game reads guides only from image-collection tiles. An image-collection tile declares its `imagewidth` and `imageheight`, which must match its PNG.

**Tile animations** (decided 2026-11-18, story 6f). An image-collection tile may carry Tiled's `animation`: 1 to 32 frames, each the id of a tile of the same tileset with a picture, and a duration of 20 to 10 000 ms. Every frame has the size of the animated tile's own picture, so the object does not jump and its guides stay valid; a frame that is missing, has no picture, or has another size is an error (`map_animation`). The guides of the animated tile (collision, trigger, occlusion) apply to the object; the guides of its frames are not read. The engine plays the animation on every tile object of that tile, in step for all of them and from the moment the map is entered, and loops it. With `prefers-reduced-motion` the object stands on the first frame, which is the tile's own picture; sparkles, shine and glow follow the first frame. **Animated sheet tiles** (MAP-23, GAME-45, story 6.2b): a tile of a sheet may carry the same `animation`: 1 to 32 frames, each the id of a tile of the same sheet (from 0 to the last tile of its image; the frames have the size of the sheet's tiles by definition), and a duration of 20 to 10 000 ms; a frame outside the sheet, a missing frame or a wrong duration is an error (`map_animation`). The engine plays it in every cell of every tile layer that uses the tile, in step for all cells (Phaser's tile layers animate from the tileset's `animation` data, started when the layer is made at the map entry), and loops it; with `prefers-reduced-motion` the cells show the tile's own picture. Collision, silhouettes and the foreground cover follow the tile's own picture.

**Figures** (decided 2026-11-15, replaces the avatar parts of format version 1). The avatar editor chooses a complete figure; there are no skin colours, hairstyles or clothing parts.

`avatar/figures.json` lists the figures:

```json
{ "figures": [
  { "id": "wedding-guest", "label": "Gast", "type": "female", "tier": "tier1", "metadata": "wedding-guest/metadata.json" },
  { "id": "male-guest", "type": "male", "tier": "tier1", "metadata": "male-guest/metadata.json" },
  { "id": "pastor", "label": "Pfarrer", "type": "male", "tier": "tier3", "metadata": "pastor/metadata.json" }
] }
```

| Field | Rule |
|---|---|
| `figures` | 1 to 100 figures (MAP-22; 50 until format version 2, decided 2026-11-15). |
| `id` | 1–40 characters of `a–z 0–9 -`, unique. |
| `label` | Optional, 1–30 characters: the name the editor shows. Without it, the editor shows no name. |
| `type` | Required: `male`, `female`, `child` or `other` (decided 2026-11-17; `other` is a kind of its own, not a default). The editor first asks for the kind. A figure without a type refuses the package. |
| `tier` | Required (decided 2026-11-17, a breaking change of format version 2 before its release): `tier1`, `tier2` or `tier3`. `tier1` figures can be chosen by `vip` (every guest), `tier2` by `staff`, `tier3` by `admin`. A figure without a tier refuses the package. |
| `metadata` | The path of the figure's metadata, relative to `avatar/`. |
| `body` | Optional (format version 4, MAP-34): `humanoid` (the default) or `quadruped`. The figure's shadow follows it (GAME-28). |
| `shadow` | Optional (format version 4, MAP-34): `{ "offsetX": n, "offsetY": n }`, whole numbers of map pixels from −32 to 32, added to the feet of the figure as drawn (the centre of its picture's visible feet; the engine measures them on the standing picture of each direction, 4 lowest rows, opacity ≥ 128, changed 2026-12-06) and the same in every direction. Without it the global offset (0, 0: the shadow lies under the drawn feet) applies. Another value, a missing member or an unknown field is refused (`figure_list`). |

**Body and shadow** (decided 2026-12-02, story 6.4f.3, MAP-34, GAME-28). Some figures are four-legged, and accessories (a tail, a big hat) shift a figure's visual centre, so one round shadow at a fixed place does not fit them all. A figure tells its `body` and may move its shadow with `shadow`; the engine draws the shadow ellipse by the body and shifts it by the offset, for the player, the guests and the NPCs. A humanoid keeps the ellipse of GAME-28; a quadruped has a longer one along its body, 0.5 tile widths wide when it faces east or west and 0.32 when it faces south or north (tuned against a figure in the game preview), still 2 : 1. The limits are ±32 map pixels. A `shadow` of `0, 0` puts the shadow right under the feet: it is the same as no `shadow`, since the global offset is 0 (it was −3, 0 until 2026-12-06).

**The NPC figure** (decided 2026-11-18, story 6g) adds to the figure: the tier `npc`, which is used only for NPCs, is never offered in the avatar editor and is chosen by no role or companion; and the optional `wave`, the name of an animation of the figure's PixelLab metadata (e.g. `"waving"`) that an NPC plays now and then while it stands. The wave is checked like the walk: all four directions, each a list of 1 to 16 frames of the same number, every frame a PNG of the canvas size in the figure's folder. An NPC may use any figure of the world, whatever its tier. A package still needs a `tier1` figure for the guests.

The **PixelLab metadata** (`metadata.json`) and its frames are included unchanged. Frame paths inside the metadata are relative to the folder of the metadata. The validator reads only the following fields; all other fields are ignored, which is the one exception to the rule that unknown fields are refused:

- the first entry of `states`;
- its `character.size` (`width`, `height`): the canvas of every frame;
- `frames.rotations` with `south`, `west`, `east` and `north`: the standing pose of each direction;
- `frames.animations.walking` with the same four directions, each a list of frames; the four lists have the same number of frames, 1 to 16;
- in format version 3, the animation a figure names as its `wave`, with the same four directions and the same rule as the walk.

Every listed frame is a PNG of exactly the canvas size, with sides of 8 to 256 pixels, inside the figure's folder. Every PNG and metadata file in `avatar/` is named by a figure.

Game side, not in the package: the standing pose is shown when the figure stands; the walk frames play in the listed order at 8 frames per second; the figure faces the nearest of its four directions on screen. The stored avatar is `{ "figure": "<id>" }` (AVA-02). An id that the active world no longer has, or that the person may not choose (the tier), falls back to the first figure the person may choose; companions choose a figure the same way, always from `tier1`.

**Limits.** At most 3000 files per package (was 500). The other limits stay: 40 MB packed, 100 MB unpacked, 5 MB per JSON file, 8 MB and 4096 × 4096 pixels per PNG.

**Door scene.** `door/door.json` and `door/door.png`, with an optional `door/door-glimpse.png`, in the format of 10.4. Without `door/` the built-in scene applies. The door files of the data volume are no longer read once a world is active.

**The validator** checks the whole package before anything changes. **Errors** refuse the package:

- The upload is a gzip-compressed tar archive of at most 40 MB, at most 100 MB unpacked, with at most 3000 files.
- It contains only regular files and folders, with relative paths inside the layout above. Links, absolute paths, `..` and files the layout does not name (for example Tiled's `.tmx`, `.tsx` or `.tiled-project` files) are refused.
- Every JSON file is valid JSON of at most 5 MB. `manifest.json` and `avatar/figures.json` have exactly the fields above; an unknown field is refused. The PixelLab metadata is checked as described above.
- Every PNG is a PNG of at most 4096 × 4096 pixels and 8 MB.
- Every map follows the map rules above: format, layers, embedded tilesets with existing images, tile ids, the spawn point `start`, unique names, object types and shapes, tile guides, the properties of each type. `approach` names a point object of the same map. `action` is one of the four values and comes with its property; `page` is `programme`, `rsvp`, `profile`, `seating` or `p/<slug>`. A portal names no other object: its trigger area is in its tile.
- Every portal with a target points to a map of the package and a spawn point of that map (MAP-08).
- `startMap` names a map of the package.
- The figures follow the rules above: the list, the metadata, the canvas and every frame, the walk of the same length in all directions, and no file of `avatar/` that no figure names.
- `door/`, when present, follows 10.4: `door.json` valid, `door.png` present, the sheet exactly `frames × frameWidth` wide and `frameHeight` high.

**Warnings** do not refuse the package; the importer lists them with the active world:

- A preset action points to a page, content page or dialogue that does not exist (MAP-08).
- A preset action `minigame`, until minigames exist (stage 7), and later one that points to a missing minigame.
- A property the object type does not know (often a typo, e.g. `contentID`), including the descriptive properties of Tiled's objects (`name`, `category`, `symbol`), which the platform does not read. A map property the platform does not read, such as `programItem` or `previewFormat`, and `cameraZoom` (fixed at 2, see above).
- A portal without a target, which does nothing yet (decided 2026-11-15).
- A PNG in `tilesets/` that no map uses.
- A map without collisions.

The answer lists every finding with its file, the map object where there is one, and the reason. A size budget for the start map (PERF-04) is added in story 8a (moved from 5j on 2026-11-17; numbered 9c until 2026-12-02).

**Checking a package outside the platform** works as for the theme package (19.7): JSON Schemas for `manifest.json`, `avatar/figures.json` and the maps, and `zappaloo validate <file>` for the whole package, without the warnings that depend on an installation's data (decided 2026-11-14).

**Import and rollback.** As for the theme package (19.7): the package is read and validated in memory; a valid package is written to a staging folder in `$DATA_DIR/events/event1/world/`, moved to `<import id>/`, and one database transaction makes it the active world and writes its audit entry (`world.import`). The previous world is kept as the one to roll back to (`world.rollback`, after a second click on a confirmation button that must be held for four seconds, decided 2026-11-18); the world before that is removed. A rollback swaps the active and the previous world. Both entries appear on the card "Zuletzt". Only an admin imports or rolls back. The imported package cannot be downloaded.

**Serving.** `GET /api/world` returns the active world (name, import id as version, start map, tile width and height, maps, the figures) or `null`. The files are served under `/api/world/<import id>/…` (maps, tileset images, avatar images). The version in the path changes with every import, so a new world loads on the next map entry and the files can be cached for a year (MAP-10). All of it needs sign-in, and for guests an open platform (ACS-07, ACS-10).

**Atlases** (decided 2026-12-01, story 6.2k, MAP-30). A world brings its figures as single PNG frames (the event's world: 51 figures, 1,608 frames of 48 × 48 px, 1.45 MB) and most of its tile objects as image-collection tiles (one PNG per tile). Loading each as its own request took minutes in the dev server and made the figure picker wait; drawing each as its own texture splits the GPU's draw batches. The **package does not change**: the platform packs these pictures into atlases when a world is imported, because the best atlas depends on devices and browsers, not on the world's content, and the packing can then change without a new format version.
- **What is packed:** the frames of every figure (every frame of its metadata the game draws: the standing pose, the walk and the wave, in every direction) and of the flyers in shared pages, each figure whole on one page; the images of every image-collection tile of every map in shared pages of their own, so a tile that two maps use is packed once. Figures and tile objects are drawn sorted by depth, so the pictures of one view come from few textures and the GPU draws them in few batches (changed 2026-12-01, story 6.2k.2a: it was one atlas per figure). A page is at most 2048 × 2048 px (safe on every iPhone's WebGL); a picture is packed with 1 px of padding whose pixels repeat its edge, so that a scaled or moved view shows no seams. A picture larger than a page, the images of sheet tilesets, the loading animation, the collectible icons and the sound files stay single files.
- **Where:** the atlases are derived files of the import, in `<import id>/atlas/v<n>/` beside the package's own files (`<n>` is the version of the layout, now 2; a new layout gets a new folder, so that no browser keeps files of the old one from its cache), built after the validation and before the import becomes active (a failed build refuses nothing: the import fails like a failed write). The index `atlas/v<n>/index.json` names each atlas file and, per picture, its package path and its rectangle; it also carries each figure's frame lists, so the game and the figure picker need neither the 51 metadata files nor the single frames. The atlas files and the index are served under `/api/world/<import id>/atlas/…` with the same year-long cache (MAP-10).
- **Imports without atlases** (made before story 6.2k) **or with an older layout:** the server builds the atlases of the active and the previous world when it starts, before it answers requests, replacing those of an older layout; it does nothing when those of the current layout exist. A failed build is logged and does not stop the server, so the rest of the platform keeps working; the build is tried again at the next start (decided 2026-12-01). While the active world has no atlases, the admin's view of the world lists the warning `atlas_missing`, and a request for the missing index builds them (one build at a time; after a failed one, the next request tries again a minute later at most), so the world heals without a restart (decided 2026-12-01, story 6.2n, review finding).
- **A picture that cannot be decoded:** the validator reads a PNG's header only; a picture whose pixels the packer cannot decode refuses the package with the error `image_not_png` naming the file, at the import and in the game preview (decided 2026-12-01, story 6.2n).
- **Game preview:** packs a loaded or changed package the same way, so the engine has one way of loading.
- **Engine:** an atlas frame has the name of the picture's texture key, and the engine draws a picture as the frame of its atlas (figures, NPCs, guests, the bird, collection tiles in the tile layers and as objects, tile animations, alpha masks for taps, silhouettes).

**Browser engine boundary.** The frontend adapter owns authenticated world requests, guest map persistence, React UI and application routes. The reusable `game-engine` workspace owns map preparation, rendering and movement; it receives already-loaded world data, an asset-URL resolver, and host-provided map/spawn/figure selection and persistence callbacks. Production and the development preview use the same preparation path. Preview persistence is omitted so preview choices cannot change a guest's remembered map. The engine has no React or Node archive/validator dependency.

**Decisions of the stage 5 plan review (2026-11-14):**

- **Without an active world,** a signed-in guest of an open platform lands on the website (GAME-12 applies once a world is imported), and the start page offers no "Erlebniswelt betreten".
- **Where a player enters:** the last map is remembered on the device. Otherwise, and when that map no longer exists, the player enters the start map at its spawn point `start`. A portal leads to its `targetSpawn`.
- **Guest access** (14.5, MAP-19): the admin controls it from Erlebniswelt › Welt & Import. It is enabled automatically on the first successful world import. When disabled, guest navigation and world-serving routes are unavailable; the imported world remains in place and admin management stays available.
- **Map loading** (ACS-07): the world is served only to signed-in users of an open platform (staff and admins also while it is closed). There are no locked maps or zones yet.

Next to the importer, the admin view **"Erlebniswelt"** shows one tab per map. It lists the map's clickable objects with their Tiled name, label and preset, and lets the admin assign each one's action: a page as overlay (every content page of the website is one), a dialogue, a minigame, or none. The assignment is stored per map and object name, is live at once and survives a new world package as long as the map and the object keep their names. Portals are listed with their target map and spawn point, which are read-only; only their indicator can be turned off (decided 2026-11-10, confirmed 2026-11-13; story 6.4n, 2026-12-03).

**Dialogues** (decided 2026-11-14) are edited in "Erlebniswelt" too, in its tab "Dialoge", because they belong to the game world. A dialogue has an id (its `contentId`), the name of the NPC and one or more lines in Markdown that the guest taps through. It is stored in the content base (CNT-02) but is not edited in Inhalte. A dialogue cannot be deleted while a clickable object or the stage of a quest shows it; the message names the objects and the quests with their stage, and «Verwendet von» of the dialogue lists both (decided 2026-12-02, mock question 73). Its id can be changed: the assignments in "Erlebniswelt" follow the dialogue, and a hint says that presets in Tiled files that name the old id then point to nothing (a warning, MAP-08).

**Only admins** use "Erlebniswelt": the import, the rollback, the object actions and the dialogues (decided 2026-11-14). Staff with `editWebsiteContent` edit the content in Inhalte, not the game world.

A new world is used the next time a player enters a map. Cached graphics are refreshed, so improved art becomes visible without a redeployment.

**Decisions of step 5b, open** (2026-11-14, for the project owner to confirm; the layout above did not settle them):

- **`$schema`** is allowed in `manifest.json`, `avatar/figures.json` and in the theme's `manifest.json` and `theme.json`. It only names the JSON Schema for editors (19.7); it is not a field and does not change the rules. Without it the strict field rule would refuse the very key the editor check needs.
- **Untyped objects** are points only. An untyped object that is a rectangle, polygon or tile is refused; an untyped point is the approach point of a clickable object.
- **Parts of the avatar** (superseded 2026-11-15 by the figures of format version 2, 14.4): `body`, `outfit` and `hair` have a palette, because their colour is stored; `accessory` has none. A template names options and colours of the active package (for `hair` and `accessory` `null` when the part is optional). A sprite sheet that no option names is an error, so the folder holds only what the package uses.
- **Door sheet:** `door.png` is exactly `frames × frameWidth` wide and `frameHeight` high.
- **Map references:** a portal to a map that is in the package but could not be read is not reported as a missing map; its spawn points are unknown and are not checked.
- **Findings** name the file, the map object where there is one (its name, or its layer), the reason and a code. Errors refuse the package; warnings are an unused property (including a map property such as `programItem`), a map without collisions and a tileset image that no map uses. The warnings that depend on the installation (MAP-08, the presets) come with the import (step 5c).
- **`zappaloo validate <file>`** reads the kind from `manifest.json` and checks a theme or a world package; the text lines are `error:` or `warning:` with file, object, reason and code; the last line says whether the package is accepted. Exit code 0 when accepted (warnings allowed), 1 when refused, and 1 with a message when the file cannot be read.
- **JSON Schemas** are generated from the platform's Zod schemas by `npm run schemas` into `schemas/`, and a test fails on any difference. A release attaches them as single files: the candidate from its build, the promotion unchanged from the candidate's commit.

**Decisions of step 5c, open** (2026-11-14, for the project owner to confirm; the layout above did not settle them):

- **Storage** (columns changed 2026-11-15, migration `0021`: `tile_width` and `tile_height` replace `tile_size`; the column `avatar` holds the figures): the table `world_packages` holds the active and the previous world, one row per role per event (unique), with the name, format version, start map, tile width and height, map ids, avatar definition, door flag and the import's warnings. The files of an import sit in `$DATA_DIR/events/event1/world/<import id>/`, as the package's own layout.
- **Import:** the package is validated as a whole (MAP-06); a refusal answers `422 world_refused` with every finding, and nothing changes. A valid package is staged, moved into place, and the row change and the audit entry `world.import` are one transaction. The world before the previous one is removed afterwards.
- **Upload media type:** `application/vnd.zappaloo.world`, the package's bytes as the body, at most 40 MB. The theme's `application/gzip` parser has a 10 MB limit, so the two packages do not share one.
- **Rollback** (`POST /api/admin/world/rollback`, admins only): swaps the active and the previous world and writes `world.rollback`. Without a previous world it answers `409 no_previous_world`. The rolled-back world keeps its import id, so its files stay reachable.
- **Warnings at import** (MAP-08), which never refuse: a preset action `page` with `p/<slug>`, `content` or `dialog` whose page or dialogue does not exist (`preset_missing`); every preset `minigame` whose game is not imported (`preset_minigame`; since story 7c a game that is imported, active or not, is no longer reported). Dialogues are made by the admin (story 6d, moved from 5g on 2026-11-17); a `dialog` preset whose dialogue does not exist is reported. The warnings are stored with the import and listed in the admin status.
- **Serving:** `GET /api/world` returns the active world (`version` = import id, name, start map, tile width and height, maps, figures) or `null`. The files are served per folder, `/api/world/<import id>/maps/<file>`, `…/tilesets/<file>` and `…/avatar/<file>`, of the active or the previous world only; the door folder and the manifest are not served. Each answer carries a cache of one year, since a new import has a new id. Sign-in and the closed-platform gate apply as for every `/api` route (ACS-07).
- **Door scene:** the waiting page takes the door of the active world (`door/`) when the world has one (ACS-12, 10.4); otherwise the event's files in the data volume are read, as before.
- **Audit:** `world.import` and `world.rollback` appear on the card "Zuletzt".

**Decisions of epic 5.1** (2026-11-17, with the project owner; findings of the prototype world, GAME-22 – GAME-27):

- **Pathfinding** (GAME-22): the grid is made of square cells of 8 px on the screen (the navigation grid), no longer of one cell per tile (changed 2026-12-01, story 6.2f.1b: a tile cell is 36 px along its edge, so a passage the avatar fits, about 13 px wide, held no cell centre and could not be walked; 8 px puts a centre in every passage at least 21 px wide across and 15 px high; chosen by measuring on the event's world, where the search was made quick enough on cell numbers and typed arrays: a cold flood fill of the reachable cells takes 0.4 – 0.8 s on a map of 100 × 100 tiles). A cell is walkable when the avatar fits its centre; a step is passable when a clear line for the footprint, sampled every 2 px, leads from centre to centre. The search takes eight neighbours; a diagonal step costs √2 and is taken only when both cells beside it are free. The path is then smoothed: a waypoint is dropped whenever a clear line for the avatar's footprint leads from the previous kept point to the next one, and the avatar walks straight lines between the remaining points. This holds for taps and for walks to objects.
- **Nearest reachable point** (GAME-23): for a blocked tap or one without a path, the target is the point closest to the tapped point among the points within 3 tile widths that the avatar fits on and that are connected to its cell in the navigation grid: the cell centre, moved towards the tapped point as far as the avatar still fits. A tap on a house therefore leads to the ground in front of it, never to the far side of a wall. A tap on a free point that can be reached leads to that very point: the avatar walks the path of cells and then in a line to the tapped point, and stops there (when that last stretch is blocked it stops at the centre of the last cell). A tap on a clickable object or a portal is unchanged: its target is the approach point or the trigger area. The searches start from where the avatar stands: its own cell and the two rings of cells around it (5 × 5) that have a clear line from its position, because the steps are checked from cell centre to cell centre and the avatar often stops beside an obstacle. A point is moved past a cell centre by at most one cell (8 px). Wandering figures (PRES-02) walk the same grid; their goals lie on every 4th cell in both directions (a 32 px lattice), so they stop about as far apart as before.
- **Target marker** (GAME-24): an ellipse with the tile's 2 : 1 ratio, 0.4 tile widths wide, a thick ring in the glow's light colour (GAME-25) with a dark outline, drawn above the ground layers and below objects and figures, pulsing once per second (scale 0.8 → 1.2, fading out). It shows at the target of every walk started by a click or tap (a free tap, the approach point of a clickable object, a point in a portal's trigger area) and disappears on arrival, when the walk is stopped or blocked (the stuck check), and when the arrow keys take over. Enter or Space (GAME-16) show neither marker nor glow, because the avatar already stands at the object.
- **Silhouettes** (GAME-42, decided 2026-11-19, story 6.1b): what can cover a figure is every tile object of the map (its picture, measured on its opaque pixels, alpha ≥ 32), every face of a terrain level and every tile of a layer drawn after the figure's pass, as the layer order draws them (decision 24 of epic 6.4, changed 2026-12-06, story 6.4u: the foreground layers are gone with the depth band); an object covers a figure whose depth is lower. Each frame the engine lays at most 24 points on the opaque pixels of the figure's current picture (player, guest figures, NPCs) and counts those an object covers; above 2/3 the figure's picture is drawn again in one flat colour at 50 % opacity, above everything that covers the figure's depth, as above, and below the cloud shadows; the map has no fog (GAME-33 is withdrawn). The whole picture is redrawn, so the uncovered third is tinted too. The colour is the event's accent colour (`--a-dark` of the theme), which the page hands to the engine (`silhouetteColor`); without one it is a dark blue. Pixel opacity is read once per frame of a picture into a mask (reading single pixels from a canvas is slow, most of all on a phone). Figures outside the camera view are not measured. The target marker (GAME-24) is measured on 12 points of its ring and shows its own ring as a silhouette as soon as one point is covered. The rule "only when the whole figure is covered" (`SilhouetteRule` `"whole"`) is the fallback if the measuring is too slow on the iPhone; it is checked there with the diagnostics overlay (GAME-27).
- **Glow of clickable objects** (GAME-29, GAME-25): every clickable object that sparkles (not the easter eggs, GAME-08) has a steady soft glow along its edges, in the colour of its sparkles (`#fff3a0`), drawn with Phaser's glow filter like the glow of a portal's arrow (which stays warm, `#ffd36b`). The marker's ring and the pulse of a walk into a portal use the same colour. A glow costs one filter pass per object and frame, so the frame rate on a phone is checked with the diagnostics overlay (GAME-27).
- **Object glow** (GAME-25): a soft light-coloured glow along the edges of the object, or of the portal's floating arrow when the walk leads into a portal, drawn with Phaser's glow filter, swelling and fading once per second until the action runs or the walk ends. The random sparkles (GAME-15) keep running.
- **Edge indicators** (GAME-26): an object counts as outside when its bounds are entirely outside the camera view. The indicator sits on the line from the avatar to the object, 12 px inside the edge of the game view and below the game bar (GAME-14). Portals get a small arrow like their floating arrow, clickable objects a small sparkle; each indicator points at its object. Each has a label beside the icon: black text on a white pill, on the side of the icon with more room in the view, as wide as its text in the label's font (measured by the browser) plus the padding, so that the text stays on one line; only the room the view leaves beside the icon bounds it, and a longer text wraps onto up to three lines at spaces, never inside a word, and only text beyond them is cut off (changed 2026-11-20, story 6.1f, because "Programm" wrapped as "Program" and "m" and the 260 px cap cut names short; before, changed 2026-11-19, story 6.1d, because names of pages and dialogues were cut off at 160 px). The label of an object is its label from the map (the name the page shows when it opens), or its name without one (changed in epic 6, GAME-40: the title of what the object opens; GAME-41: the label sticks to the object once it is in sight); the label of a portal is the name of the map it leads to, so that several portals on a map can be told apart. The word comes from the world, not from the engine or the app. The space of an indicator is its touch area with its label; of two that would overlap, only the nearer is shown. At most 6, the nearest first; of two that would overlap only the nearer one is shown. The touch area is at least 44 × 44 px. They are hidden while an overlay is open (GAME-11), and they are shown on desktop and in the game preview too (same engine, MAP-18). Implementation (story 5.1f): the indicators are HTML buttons over the canvas, not drawn in it, so their touch area is 44 × 44 CSS pixels whatever the pixel ratio of the canvas (GAME-27) and they have an accessible name (the object's label, or its name). The game bar floats over the canvas, which fills the whole game window (story 6.1p; before, the bar was a sibling above the canvas and the canvas started below it). The app passes the bar's height to the engine as the option `topInset`, a function the engine reads each frame (the bottom of the lower box, relative to the top of the game view, plus 8 px; 0 in the game preview, which has no bar). The 12 px of an indicator, the labels of objects in sight (`objectLabelBox`) and the speech bubbles (`placeBubble`) are measured from that line, so none of them passes over the event name or Webseite. The bounds of an object are its picture's, or its shape's when it has no picture; an object counts as outside when they lie entirely outside the camera's view. The game preview cannot assign actions, so it gives every clickable object but an easter egg an indicator (the engine option `indicateAllObjects`); a tap on one there walks to the object and does nothing more. Tapping an indicator taps a point inside the object (for a tile object a visible pixel of its picture near the middle, story 6.2g.1), which does what a tap on the object does (walk to it and run its action, or into the portal). The rules are the pure functions of `indicators.ts`.
- **Entering a map** (GAME-30): the engine loads every image of the world when it starts, so after a portal the scene is built from images it already has; building it can still take a moment on a phone. When the portal is taken the player stops and the camera fades the screen out to white (350 ms of game time, `WHITEOUT_MS`); only when it is white does the scene restart for the new map. A restart throws the camera's fade away, so at that moment a white layer of the game (`whiteout.ts`, `data-testid="map-whiteout"`, like the loading overlay it belongs to the game and not to the scene) takes over, and the veil is put up over it. The new scene takes the veil down when it is ready, starts its flash from white and takes the white layer down two frames later, so that no frame of the bare map shows between the two. The veil is a layer over the canvas with no background of its own, so the white layer shows through; it holds the word for loading in a dark pill and the world's loading animation above it (GAME-50). It is there at full strength at once, because a large map is built in one block that keeps the browser from painting (the portal waits two frames before it restarts the scene, `afterPaint`), and it goes by itself after 20 s should a load fail. The word comes from the host (`texts.loading`; the app: `game.mapLoading`); without one, the veil has no text. Every map is then entered with a white flash of 450 ms (Phaser's camera flash), the first one too. A change of zoom in the game preview restarts the scene but is no entry of a map: no flash.
- **Labels in sight** (GAME-40, GAME-41, story 6i, decided 2026-11-18): an object with an edge indicator that is not outside the view has no indicator but its label, a white pill with black text, as wide as its text in the label's font (measured by the browser) plus the padding, so that the text stays on one line; only a text wider than the view wraps, onto up to three lines (one line of 22 px, 16 px more for each further line; changed 2026-11-20, story 6.1f, because "Programm" wrapped onto two lines and names were limited to 260 px). The label is centred over the top of its picture or shape, 4 px above it, and held inside the view. A portal's label stands above the highest point of its bobbing floating arrow instead (decision 7, story 6.1f: the arrow hovers 6 px and bobs 4 px above its picture; the constants are in `portal-arrow.ts`). Portals and NPCs get one too, a portal's the name of its target map; the label of an object or NPC is hidden while its greeting bubble is open, which takes its place (changed 2026-11-20, story 6.1f; before, the NPC's label stayed above the bubble, changed 2026-11-19, story 6.1d). Of labels that would overlap only the nearest object's shows. The label is only a name: taps go through it, it has no accessible name of its own (the object has), and it is hidden while an overlay is open (GAME-11). The text is the title of the page the object opens (the built-in pages by their names in the navigation, a content page by its title), else the object's `label`, else its name; the app gives the engine the function `titleOf` for this, the game preview has none. Whether an object or NPC has an indicator and a label depends only on its setting `showIndicator` (decided 2026-11-19): on by default, also for an easter egg, an object without an action, an object that shows a dialogue and an NPC without an action, and off only where the admin turned it off. The game preview has no settings, so there every object, NPC and portal has them. The pure rules are in `object-labels.ts`; `object-label-layer.ts` draws them.
- **Atmosphere** (GAME-31 – GAME-34, story 6e, decided 2026-11-18): drawn by the engine per map, in the app and in the game preview. From below: the cloud banks at the ends of cliffs (depth -500 000, over the ground layers and under every object, figure and foreground layer, changed in 6.4r after 1 850 000 as built in 6.4p covered a tree in front of a cliff; baked once into one soft picture per map from puffs whose places depend only on the map id and the cell, at most 600 per map, static, so they stay with reduced motion and the map switch `clouds` does not apply, GAME-54), the cloud shadows over the ground, the objects and the figures (1 700 000) and the birds above it all (1 900 000); the name tags and the HTML layers (bubbles, edge indicators, dialogue box) stay above the canvas.
  - **No fog, mist background** (decided 2026-12-03, story 6.4q, GAME-55; the fog of GAME-33, depth 1 800 000, is gone): beyond a map's edge and beyond the ends of cliffs the camera background shows, the mist colour (223, 230, 233) on every map. It costs nothing at run time (no blending, no raster). The game preview's "artwork only" view keeps its transparent background.
  - **Cloud shadows:** faint, soft, translucent dark shapes (at most 13 % dark, soft edges at every side) squashed to the 2 : 1 of the ground plane, so that they read as lying on the ground and not as a stain on the screen when they pass over buildings. They drift from left to right at 10 to 18 map pixels per second at random heights of the map; each starts outside the map's boundary and is replaced by a new one when it has crossed the other side; there is one per 300 000 square pixels of the map's bounds, at least two and at most 80, spread over the map when it is entered (changed 2026-11-30: one per 1 400 pixels of width left about five over a map of 100 × 100 tiles, and none was ever in view). Three shapes, drawn by the engine.
  - **Flyers:** the flyers of the world (`ambient/flyers/<name>/`, 14.4); every 20 to 60 seconds a flock flies past, to the left or to the right. A flyer may have a `flyer.json` with `{ "path": "level" | "grid" }` (decided 2026-12-03, story 6.4o; without it, or without `path`, `level`, the flight described here): a `grid` flight follows the map's grid axis that runs downward in its direction, at the slope `tileHeight / tileWidth` (`east` to the right and down, `west` to the left and down), at the same horizontal speed, so it is drawn along the line the map's grid runs in; its start height is drawn from the part of the height range that still lets it cross the view's width (the drop over the width is taken off the top, never below the minimum), and it is gone when it has left the view on the far side or below it. A direction of a still flyer may have a folder `east/` or `west/` of frames `0.png`, `1.png`, … (1 to 16, consecutive from 0, all of the picture size, at most 256 × 256 px) in place of the picture, played at 8 frames per second in a loop; a still flyer is otherwise unchanged (no mirroring, nothing with reduced motion). Every flight picks one flyer at random and then one of the directions it has a picture for (decided 2026-12-02, story 6.4f.2): an animated flyer plays the `east` or `west` frames of `flying` at 8 frames per second, a still flyer shows its `east.png` or `west.png` without a frame animation, and a flyer with one direction only never flies the other, so a banner's text is never mirrored. A flyer may have a `sound.mp3` in its folder (decided 2026-12-06, the project owner, story 6.4s; an MP3 as in `audio/`, at most 3 MB, animated and still flyers alike): it plays in a loop while the flyer is in flight, and its gain follows the distance on the ground between the flyer and the player exactly as a `sound` object's does (14.4 "Sound", GAME-48): full volume at the flyer, falling linearly to silence at the `radius` of its `flyer.json` (decided 2026-12-06, the project owner: a number of tiles on the ground, 1 to 64 as for a `sound` object, decimals allowed, default 10), and its loudness at the flyer is the `volume` of its `flyer.json` (0 to 1, default 1, as a `sound` object's), so the sound grows as the flyer comes near and fades as it flies off. **A flyer with a sound flies out of earshot** (decided 2026-12-08, the project owner, story 6.5k; until then it came in at the edge of the view like any flyer and so was heard at once, loud, and cut off when it left the view): its height is drawn from the view as below, the height at which it passes the player, but it starts back along its way, 30 % beyond the `radius` of its sound from the player on the ground (39 tiles for a radius of 30), so its sound starts at silence wherever the player is on the map, and it is gone when it has passed the player and is that far again, measured from where the player is then, so a player who follows it keeps hearing it; the gain follows the distance every frame. A silent flyer keeps the flight along the view described below. When a flight is over in any other way (the map is left) its sound dies away within a second. It goes through the game's sound (the speaker button, the page over the game, the leaving of the game), and with reduced motion nothing flies and so nothing plays (GAME-34). A flyer without `sound.mp3` is silent. The map property `flyers` switches them off (until 2026-12-02, format 4 only: `birds`). The picture of a flyer is a flock already, so it is drawn once, as one sprite. The flock flies through the world, not through the view (changed 2026-11-30): it starts just outside the edge of the view the player sees at that moment, at a random height of it, and flies on at 45 to 70 map pixels per second at a fixed height in map pixels, so the player can walk away from it or after it; it is gone when it has left the view on the other side. There is one flock at a time; without a flyer in the world nothing flies through it.
  - **Switches:** the map properties `clouds` and `flyers` (default on). With `prefers-reduced-motion` the cloud shadows and the flyers are not shown at all; the cloud banks and the background stay.
- **NPCs** (GAME-36, GAME-38, story 6g, decided 2026-11-18): an `npc` object is drawn as a figure with the shadow and the depth of the guest figures, in the app and in the game preview, and does not block the player. On a path it starts at the polyline's first point, walks to the next point, and at every point it reaches, the first and last included, waits 3 to 8 seconds (a new random time each; changed 2026-11-30, story 6.2c.2, before it waited only at the last point) and walks on, turning back at the last point, again and again, at the speed of the guest figures (a quarter of the player's) with the walk animation, facing the way it walks; it follows the polyline point by point and does not search a way around collisions, so the world maker draws the path where it is free. Without a path it stands, facing south. A standing NPC plays its wave once every 8 to 20 seconds, in the direction it faces, if its figure has one; the walk and the wave are not combined. The NPCs are simulated on this device only, like the guest figures. An NPC with an action (preset or assigned) is tappable: a tap on its figure walks the player to it, the NPC stops and waits while the player is on the way, and the action runs on arrival, as for a clickable object (GAME-06); Enter and Space reach it like an object. An NPC does not sparkle or shine; it glows only while the player walks to it (GAME-25). An NPC without an action is not tappable.
- **Figure shadow** (GAME-28, story 5.1e): a black ellipse with the tile's 2 : 1 ratio, 0.26 tile widths wide (a quadruped's: 0.5 facing east or west and 0.32 facing south or north, always 6 px high, MAP-34), at 30 % opacity, centred on the figure's visible feet, measured once per figure and direction on its standing picture (the middle of the lowest 4 rows of pixels with opacity ≥ 128 and the line under the lowest one, as the world project's review tool does; the picture is drawn 3 px left of and 10 px below the logical position; a figure whose pictures are off its feet moves the shadow with its own `shadow` offset, MAP-34; a global 3 px to the left stood in for this until 2026-12-06, which let the shadow lie 3 px right of the feet once the global offset was 0; snapped to the device-pixel grid like the sprite, GAME-27). It has the depth of the figure, a hair below it, so objects in front of the figure cover it and the figure stands over it. The wandering guest figures (3.6) get the same shadow when they are built (epic 6).
- **Smooth view** (GAME-27, story 5.1a): the canvas buffer has the size of the game view times the canvas pixel ratio (CSS size × `devicePixelRatio`, at most 1, so the CSS size) and its CSS size stays the same; the camera zoom is the fixed zoom (2) times that ratio, so the world looks as large on every device. The browser scales the canvas up to the screen without smoothing (`image-rendering: pixelated`, which Phaser sets for `pixelArt`), so the pixel art stays sharp; at a device pixel ratio that is not a whole number, a world pixel can be one screen pixel wider than its neighbour. Changed 2026-11-30 (story 6.2f.1f, decided by the project owner): the most ratio was 3, the device pixel ratio of an iPhone; it is 1 on every device, because the iPhone got warm filling nine times the pixels and the project owner saw no difference at 1. The development switch `&ratio=3` (with `?debug=frames`) draws at the old ratio to compare. Phaser's `Scale.RESIZE` cannot do this (it sizes the canvas in CSS pixels), so the engine sizes the canvas itself from a `ResizeObserver`. The camera does not follow by itself: it is centred each frame on the player's sprite, and the sprite and the camera are snapped to the same device-pixel grid, so the world moves in small, even steps. Sizes in CSS pixels (the game bar, the 12 px and 44 px of the indicators) stay in CSS pixels. A development-only overlay (checkbox "Frame rate and canvas" in the game preview, `?debug=frames` in the preview and on the dev server) shows the pixel ratio, the canvas size, the frame rate and the camera's step; it is not part of a production build (MAP-18). The check on an iPhone 16 Pro (Safari) ran at 60 fps on 2026-11-17.

**Decisions of step 5k** (2026-11-17, with the project owner; guest access to the world):

- **Who is blocked:** "guests" are users who are neither staff nor admin, the rule of the closed platform (ACS-10). Staff and admins always reach the world, so they can look at it while access is off.
- **Storage:** the setting `worldGuestAccess` among the event's settings (a row of `event_settings` of its own, outside `SETTING_NAMES`, so that `/api/event` and the CLI do not carry it; no migration). The first successful import writes it as on; a refused package does not. After that the admin decides, and a new import or a rollback leaves it as it is. An installation that holds a world from before the switch, without the row, counts as on.
- **API:** `GET /api/admin/world` gains `guestAccess`; `PUT /api/admin/world/guest-access` with `{ "enabled": boolean }` (admins, CSRF) answers the same status and writes the audit entry `world.guest_access` (`enabled` only). Turning it back on needs no import.
- **Blocked routes:** while it is off and a world is active, `GET /api/world`, `GET /api/world/<import id>/…`, `GET /api/avatar`, `GET /api/world/guests` and `PUT /api/avatar/:person` answer a guest with `403 world_access_disabled`. Without an active world nothing is hidden, and `GET /api/world` answers `null` as before.
- **Frontend:** an answer other than 200 from `GET /api/world` means "no world" for the page: the start page shows no "Erlebniswelt betreten" and does not lead into the game, the header has no "Erlebniswelt" button, the profile has no card "Figur", and `/game` and `/avatar` lead to the start page. The admin's switch sits on the card "Welt" (UX mock `admin-world`) and exists only with an active world.
- **Staff and the Erlebniswelt** (decided 2026-11-17, step 5l): "Erlebniswelt betreten" also shows on the event-day start page, above the shortcuts. Staff reach the world while guest access is off, like admins.

**Decisions of step 5i** (2026-11-17, with the project owner; entering the game):

- **Landing** (GAME-12): with an active world, `/` leads into the game, once per browser session. The session flag `zappaloo.game.website` is set by "Webseite" in the game bar and by every website page other than the start page, so a direct link followed by "Start" shows the start page. Direct links (`/p/…`, `/rsvp`, `/profile`, `/programme`) are never redirected. Staff and admins land in the game like guests while the platform is open or when they have access. The links into the game ("Erlebniswelt" in the header, "Erlebniswelt betreten") load the page anew (`reloadDocument`) instead of stepping inside it (2026-11-20, story 6.1p): after a step inside the page, iOS Safari kept the website's cream in the areas behind its bars, and after a load they are the game's black. The start page shows "Erlebniswelt betreten" below the welcome text, and on the event day above the shortcuts, while a world is active.
- **First entry** (GAME-13), derived without a new column: the avatar step runs while a person (the user or an approved companion) has no valid chosen figure (`chosen` of `GET /api/avatar`). A guest whose figure no longer exists after a new world is guided again. The RSVP is not part of it (changed 2026-12-08, story 6.5d): the first entry never opens it; while it is open and unanswered the event's name in the bar carries the reminder (RSVP-27; changed 2026-12-09, story 6.5l). Staff and admins get the avatar step only. "Say hello" follows in stage 6.
- **Bar** (GAME-14, story 6.1p): the event's name with its date (the same `GET /api/website` and day format as the header of the website) and Webseite, which leaves the game, in `GameBar`: `position: absolute` over the game window with `pointer-events: none`, so only the Webseite button takes taps, and `z-index: 8`, above the layers the engine puts over the canvas (indicators 4, bubbles 5, loading overlay 6, start screen 7), so the start screen does not cover it after it showed for a moment. The boxes have a 12 px radius, the translucent dark background `rgba(18, 18, 18, 0.45)` with a light blur, and a safe-area top padding. The name is in the heading font, 20 px, and elided when it is long; Webseite is in the body font. Because the heading font is a web font whose ascent and descent differ, the name is trimmed to the capital letters (`text-box: trim-both cap alphabetic` with a padding, where the browser supports it; Safari 18.2, Chrome 133) so that it is centred on an iPhone. Programm and Anmeldung were buttons of the bar until 2026-11-17 (epic 5.1, at the project owner's request after the prototype); they open as page overlays from their objects (GAME-16), and the RSVP does not open by itself on the first entry (GAME-13, changed 2026-12-08). The right side is a row, the speaker button left of Webseite (back to this place on 2026-12-09, story 6.5l; story 6.5d had a column with the speaker button below Webseite). While the reminder shows (RSVP-27) the name box is a `button` (class `rsvp-reminder`) with a red round «!» at its corner, a slight inset outline and a shake every 15 seconds (off with reduced motion); it opens the RSVP in the overlay (a `GamePage` state, read again when an overlay closes). Without it the name is a plain `div`, and only Webseite and the speaker button take taps.
- **Welcome dialogue** (GAME-17, epic 6.1): the admin picks one dialogue in Erlebniswelt › Welt & Import ("Begrüssungsdialog", none by default; the platform ships none). It is the flag `dialogues.welcome` (at most one per event; deleting the dialogue ends the welcome), set with `PUT /api/admin/world/welcome-dialogue` (`{ dialogue: id | null }`, audited as `world.welcome_dialogue`, 422 for an unknown id) and read as `welcomeDialogue` of `GET /api/admin/world` and `GET /api/world`. The game page opens it in the dialogue box (CNT-02) when the guided first entry is done and its RSVP overlay (if any) is closed, so the RSVP comes first. It opens once per first entry: a guest who already has a figure does not see it, and it is not stored on the device. The hint, its `localStorage` key `zappaloo.game.hintSeen` and `GameHint` are gone.
- **Own avatar** (GAME-18, withdrawn 2026-11-19, epic 6.1): a tap on the player's figure used to open the profile overlay; it no longer does anything special (it is a tap on the ground, and the profile is reached through the website).
- **Size** (GAME-21): on a viewport narrower than 720 px the game, with its bar, fills the whole viewport (dynamic viewport, safe areas); from 720 px up it is a centred window of at most 1280 × 800 pixels on a dark backdrop. The camera zoom stays fixed (14.4), so a larger window shows more of the map. The Fullscreen API is not used; the installed app is already without browser bars.
- **Direct links from e-mails** (decided 2026-11-17, step 5l): `/rsvp` is a full-screen page outside the website layout and does not set the website flag. Finishing the RSVP opened from the reminder e-mail (`<url>/rsvp`) therefore leads into the game, like any arrival at `/`.

**Decisions of step 5h** (2026-11-17, with the project owner; the avatar editor):

- **Package:** every figure of `avatar/figures.json` has a mandatory `tier` (`tier1`, `tier2`, `tier3`) and a mandatory `type` (`male`, `female`, `child` or `other`; `other` is a kind of its own, decided 2026-11-17). A package with a figure without a tier or without a type is refused (`figure_list`). Format version 2 is not released yet, so the change is made in it, not in a version 3. A package needs at least one `tier1` figure, so that every guest has a figure to choose (`figure_list`).
- **Who may choose what:** `tier1` for `vip`, `tier2` for `staff`, `tier3` for `admin`; exact, and the union for several roles. Accompanying persons always `tier1`. The server refuses a figure the person may not choose (`403 figure_not_allowed`) or that the world does not have (`422 figure_not_found`).
- **Storage:** the column `avatar_figure` (migration `0023`) on `memberships` and on `companions` holds the figure's id, or null until chosen. A null or no longer valid figure applies as the first figure the person may choose (AVA-02), so a person who never opened the editor still has a figure.
- **API** (signed in): `GET /api/avatar` returns the persons (the user and each approved companion) with their chosen figure, and the figures each may choose (id, label, type; no tier); `PUT /api/avatar/:person` with `{ "figure": "<id>" }` stores the choice, where `:person` is `me` or a companion's id. The world's own files are served as before. `GET /api/world/guests` returns the figures of the attending guests for the game (story 6a, PRES-01): `{ guests: [{ id, name, figure }] }` with `id` `u<user id>` or `c<companion id>`, for every person with an active account and every approved companion who answered yes for at least one program item and chose a figure that the active world still has; the signed-in user's own figure is left out. The server does not pick the map: every device derives it from the id (PRES-02).
- **Editor:** reached at `/avatar` (first entry in 5i, and from the profile); kind, then figure, preview and "Zufällig" as in 7.3 and the mock `onboard-avatar`.
- **Profiles** (story 6b, decided 2026-11-18; PRES-09, PRES-13 – PRES-15): the table `profiles` (migration `0028`) holds one row per person, the guest (`companion_id` null) or an approved companion: greeting, the chosen relation option, the free line and the processed photo itself (a 256 px WebP of a few kilobytes, as a BLOB, so it goes with the account or companion by foreign key and is part of every backup). The table `relation_options` holds the admin's list per event; the six wedding defaults are stored when it is first read, it keeps at least one option, and removing an option clears it from the guests' profiles. The server processes photos with `sharp` (PHO-07's pipeline, which epic 9 reuses): type by content, 10 MB, `limitInputPixels` 50 million, upright by EXIF orientation, square crop, 256 px, WebP quality 82, no metadata.
- **Profile API** (signed in; under `/api/profile`, so it stays open while the platform is closed): `GET /api/profile/people` returns the user and the approved companions with greeting, relation, line and the version of the photo, and the relation list; `PUT /api/profile/people/:person` stores the three text parts (`me` or a companion's id; 80 and 60 characters; an option of the list or none); `PUT`, `GET` and `DELETE /api/profile/people/:person/photo` upload (the image as the body, its type as Content-Type), read and delete the photo of an own person. The admin has `GET` and `PUT /api/admin/profile/relations` (the whole list; an entry with an id keeps it), `GET /api/admin/profiles/:user` (the profiles of a guest and their companions), `GET /api/admin/profiles/:key/photo` and `DELETE /api/admin/profiles/:key/:part` with `part` `photo`, `greeting` or `relationLine` (PRES-14), audited as `profile.remove` and `profile.relations` with ids only. The guest's own profile is deleted with the login (ACC-12); a companion's stays with the entry.
- **Guests in the game** (story 6b2, PRES-10): `GET /api/world/guests` carries, per guest, `greeting`, `badge` (the name of the chosen relation option), `line` and `photo` (the version of the photo, or null); the pictures are served at `GET /api/world/guests/:key/photo?v=` (`u<user id>` or `c<companion id>`), for signed-in users with world access and only for attending guests.
- **Seating plan** (story 6c, decided 2026-11-18; PRES-05 – PRES-07, PRES-12): the table `seating_tables` (migration `0031`) holds the tables the admin made: a name (1–40 characters, unique whatever the case) and the number of places (1–100). The table `seating_assignments` holds the table the admin chose per person key (`u<user id>`, `c<companion id>`) and goes with its table (`ON DELETE CASCADE`); a companion without a row follows the guest's table. `seating_config.visible_from` is the date from which guests see the plan; without it the plan is hidden. Only persons who attend (RSVP yes for at least one program item) have a place: active guests and approved companions. The world is not involved: no seat objects, no map.
- **Seating API:** admin: `GET /api/admin/seating` (the tables with their persons and places, those without a table, the date), `POST /api/admin/seating/tables` and `PUT`/`DELETE /api/admin/seating/tables/:id` (`{ "name", "places" }`; `409 table_duplicate`; fewer places than persons at the table is `409 table_full`; deleting leaves its persons without a table), `PUT /api/admin/seating/assignments/:key` with `{ "table": <id> | null }` (`404 person_not_found`, `404 table_not_found`, `409 table_full`: a table takes as many persons as it has places, the companions who follow the guest included; `null` takes the place away, so a companion follows the guest again), `PUT /api/admin/seating/visibility` with `{ "visibleFrom": <ISO date-time> | null }`; audited as `seating.table.create`, `seating.table.update`, `seating.table.delete`, `seating.assign` and `seating.visibility` with ids and numbers only. Guests: `GET /api/seating` (signed in, not while the platform is closed): `{ visible, visibleFrom, tables }`, where each table of the guest and of their companions carries its name and places, the names of their party at it and the other persons there with name, greeting, badge, line and the version of the photo; `GET /api/seating/photo/:key` serves the photo of a tablemate only.
- **Where the table finder is:** the page `/seating` ("Wo sitze ich?", under Mehr), the built-in page `seating` of the game's clickable objects (the overlay shows the same page), and on the event day a card on the start page. The admin's page `/admin/seating` (Sitzplan) places persons by drag and drop or, on touch screens, by tapping a person and then «Hierher».
- **Where guests edit it:** the card "So sehen dich andere" in the profile (guests with `vip`), and the step "Sag hallo" of the first entry (GAME-13) after the avatar. Texts are stored when a field is left, choices and photos at once. The pictures of other guests, for the speech bubble, are served with story 6b2.
- **Game:** the player's own figure is the chosen one (AVA-04).
- **Fallback** (decided 2026-11-17, step 5l): a user whose roles give no figure of the active world (e.g. a staff member in a world without `tier2` figures) chooses from `tier1`, in the list, in the stored choice and in the check of `PUT`. Every user then has a figure to choose.

**Decisions of step 5f** (2026-11-17, with the project owner; objects, actions and overlays):

- **Assigned actions** (MAP-15): the table `world_object_actions` (migration `0022`) holds, per event, map id and object name, the action the admin assigned, as JSON. A row replaces the preset of the Tiled file; without a row the preset applies; "back to the preset" deletes the row. The rows follow their object by its map id and name, so a new import of the world keeps them. An import keeps the rows whose object the new package lacks and lists each in its warnings (`action_unmatched`); the action applies again after a rollback or when a later package has the object again. A rollback leaves the rows alone, and a row without an object in the active world is neither shown nor served. (Changed 2026-11-17, step 5l: an import no longer removes these rows.)
- **NPC settings** (MAP-21, GAME-37, GAME-39, CNT-09; story 6h, changed 2026-11-19, story 6.1c): an NPC of a map (14.2) is configured like a clickable object, in a card «NPCs» of the tab Objekte, NPCs & Portale with the same columns as the card of the clickable objects (own card since story 6.4n, 2026-12-03; before, the same table, marked "NPC"): its **action** (assigned like an object's, `world_object_actions`, same `PUT /api/admin/world/objects/:map/:object`) and its `showIndicator`. It has no name or short dialog of its own: the table `world_npcs` (migration `0033`) is dropped by migration `0035`, its values included (they are not moved into dialogues). Its **name and greeting come from its dialogue**: the figure name and the greeting (CNT-09). The name shown (the edge indicator and the label, GAME-40) is the figure name of its dialogue, else the title of the page its action opens, else the Tiled `label`, else the object name. `GET /api/admin/world/objects` lists the NPCs of each map (`npcs`) with label, preset, assignment and `showIndicator`; the route `PUT /api/admin/world/npcs/:map/:name` and the audit entry `world.npc` no longer exist. `GET /api/world` carries `npcs` for every NPC whose effective action (the admin's assignment, else the Tiled preset) is a dialogue (map, name, `title` = the figure name, `dialog` = the greeting when it is not empty, and the address of the portrait of the dialogue when it has one) and `dialogues` (id and figure name of every dialogue, which name the objects and NPCs that show one, GAME-40), so a change is live at the next load of the game.
  - **In the game** (GAME-37, changed 2026-11-19, story 6.1d): an NPC, and a clickable object, whose dialogue has a greeting shows it in a **greeting bubble** when the player is within 2 tiles (closing beyond 2.25; changed on 2026-11-20 from 4 and 4.5 at the project owner's request; for an object the distance is that to the nearest point of its picture or shape); the NPC stops and turns to the player. The bubble holds the greeting only: no portrait, no initials, no name (a screen reader still hears the figure name), in a box as small as the text allows (as wide as the text up to the width of a guest's bubble, 214 px, 240 px on a phone, wrapping beyond) with a tail pointing at the top of the figure. While it is open the figure's label is hidden (changed 2026-11-20, story 6.1f: the bubble replaces the label, which 6.1d had kept above it). **Only one speech bubble is visible at a time**, of guests, objects and NPCs together: the nearest figure's is shown, of those whose range the player is in (no bubble is pinned any more, story 6.4h; while a guest dialogue is open no bubble is drawn) (a guest's range is 0.8 tiles, 1.1 to close). A tap on a greeting bubble walks the player to the figure and runs its action, as a tap on the figure does; an NPC without an action does nothing on a tap (the bubble no longer pins, story 6.4h). An NPC whose dialogue has no greeting, or whose action is not a dialogue, has no bubble. `GET /api/world` lists the greetings of objects as `greetings` (map, object, greeting), those of NPCs in `npcs`. The game preview has no dialogues, so it shows no bubbles of objects and NPCs.
  - **The setting `showIndicator`** (GAME-26, GAME-39, GAME-41; story 6i, decided 2026-11-19): it alone decides whether a clickable object or NPC has an edge indicator and a label; a portal has it too (story 6.4n, 2026-12-03): off, it has neither its arrow at the edge nor its label in sight, but stays clickable and keeps its glow and sparkle, and a portal without a target has no indicator anyway. It is on by default; the admin turns it off in the tab Objekte, NPCs & Portale (a checkbox per row, in the cards of the objects, the NPCs and the portals alike), for less important information or surprises. The table `world_hidden_indicators` (migration `0034`) holds the objects, NPCs and portals where it is off, per event, map id and name (the names of portals are unique among the objects, 14.2, so no migration was needed), so the setting survives a new import and is neither shown nor served while the active world lacks the object. `PUT /api/admin/world/objects/:map/:object/indicator` with `{ "showIndicator": true | false }` answers the list of `GET /api/admin/world/objects`, which carries `showIndicator` per object, NPC and portal (`404 object_not_found`); `GET /api/world` carries `indicators` (map, object and `showIndicator`) for the objects, NPCs and portals whose setting the admin changed. The audit entry `world.indicator` names the map and the object (or portal) only.
  - **Edge indicators** (GAME-39): an NPC outside the view has an indicator labelled like an object (GAME-40) (unless its `showIndicator` is off); it follows the NPC, and a tap on it walks to the NPC like a tap on the NPC.
- **Actions** (`worldActionSchema`): `page` (`programme`, `rsvp`, `profile`, `seating` or `p/<slug>`; any content page, and a Tiled preset `content` becomes `p/<contentId>`), `dialog` (a dialogue id), `minigame` and `none`. The admin can assign everything but `minigame`, which only a preset can name (stage 7). The target of an assignment must exist (`422 target_not_found`), the object too (`404 object_not_found`).
- **API** (admins only, CSRF as for every change): `GET /api/admin/world/objects` lists the maps with their clickable objects (label, easter egg, preset, assignment, whether the effective target is missing) and portals (read-only, each with its `showIndicator`), and the pages, content pages and dialogues that can be picked; `PUT /api/admin/world/objects/:map/:object` with `{ "action": … }` or `{ "action": null }` answers the same list. `GET /api/world` carries the assignments (`actions`), so a change is live at the next load of the game, without a new import. The audit entry `world.action` names the map and the object only.
- **Collectible finds** (MAP-26, story 6.2f, decided 2026-11-30): the tab "Sammelobjekte" lists only the guests with at least one find of an item of the active world, the guest with most finds first, with the items found of each set (a full set is marked). `GET /api/admin/world/collectibles` answers `sets` (id, label from `collectibles.json`, number of items) and `guests` (account id, display name, `found` per set id); finds of items no longer in the world are not counted. `DELETE /api/admin/world/collectibles/<user>/<set>` deletes that guest's finds of the set (including those of items gone from the world), answers the same list, and is `404` for an unknown set or an unknown guest (`user_not_found`; nothing is audited then, story 6.4e). The audit entry `world.collectibles_reset` names the guest's account id and the set id only. *Achievements (story 6.2j, changed by story 6.4d.2):* the sets are listed in the order of `collectibles.json` (then sets that only items name, by their id), each with `icon` (the address of its icon, null without one); a reset also deletes the guest's unlock of the achievement linked to the set. The texts, icon and link of an achievement are edited on the admin page "Erfolge" (ACH-06, 3.9); the card "Erfolge der Sätze" and `PUT /api/admin/world/collectibles/<set>/achievement` were removed by story 6.4d.2.
- **Interaction:** a tap within 12 pixels of an object's shape means the object; a tile object counts by the visible pixels of its picture where it is drawn now (alpha above 0, within 4 pixels; the alpha of each picture frame is read once from its texture; a picture that cannot be read counts by its rectangle, story 6.2g.1); the avatar walks to its approach point (default: half a tile height below the bottom edge of its shape) and the action runs on arrival; when something blocks the way, it runs once the avatar stands within one tile width of the object. Enter or Space activates the nearest object whose shape or approach point is within one tile width of the avatar's feet; a portal counts by its approach point only and is taken after the walk there (within 4 pixels of where the walk ends), not beside the object (story 6.2g.1). Keys cancel a walk. An object without a preset or an assignment, or with `none`, does nothing.
- **Sparkle, shine and float** (GAME-15, changed 2026-11-17): small sparkles appear at random points along the visible edge of the clickable tile objects of the map, only on opaque pixels of the object's picture, where Phaser draws it, never on transparent ones, about every 0.15 to 0.45 seconds, at most five at a time. Now and then, every 3 to 7 seconds, a slanted band of light sweeps once over one object that is a tile object; it is painted with the object's picture as the stencil, so it lights only the object's opaque pixels and nothing else. A clickable that is a rectangle or polygon has a shape but no picture of its own: it has neither sparkles nor shine, so a world that wants the effects makes such an object a tile object. Easter eggs (`hidden`) neither sparkle nor shine. A portal's arrow, its tile object, floats smoothly up and down in a repeated movement, like a boat on waves, hovering a few pixels above a shadow (drawn above every prop and foreground layer, so nothing covers the arrow; the shadow keeps the ground's depth) on the ground that shrinks and fades while the arrow rises, and a warm glow around the arrow's own pixels breathes with the float. The effects find the drawn picture of a tile object by its Tiled id, whether Phaser's native renderer or the engine's own tile drawing (maps with group layers) drew it.
- **Overlay** (GAME-11): the page is rendered in the application, not in an `iframe`, in a sheet (phone) or centred panel (wide screen) above the game, which is paused with its keys released. A router cannot sit inside the app's router, so the overlay has its own React root with its own memory router and the session and event it needs; links inside stay in the overlay, the browser's address does not change, the Escape key and the button close it, and closing returns to the same position. A page that leaves to the start page (the RSVP when it is done) closes the overlay.
- **Content pages and dialogues** (decided 2026-11-17): a content page is linked to a clickable object like any page, and opens in the page overlay; there is no separate content action and no reading panel (step 5g is dropped). The action `dialog` came with story 6d (moved from 5g): the dialogue box of the game shows it.
- **The admin's list** (UX mock `admin-world`, variant "objects"): tabs, one chip per map (the start map with ★), a table of Objekt, Aktion (a select that shows the action that applies, named «Seite: <title>», «Dialog: <id>», «– keine –») and Vorgabe aus Tiled (with «fehlt» when its target is missing); picking the preset again removes the assignment. Since story 6.4n (2026-12-03) the tab is named «Objekte, NPCs & Portale» and has three cards per map, each with its count: «Anklickbare Objekte» (the table above), «NPCs» (the same columns) and «Portale» (a table of name, target map and spawn point, read-only, and the checkbox «Hinweis im Spiel»); a card without entries says so in one line.

**Decisions of step 5d.1** (2026-11-15, with the project owner; they replace format version 1):

- **Format version 1 is removed.** The platform read version 2 only; the format-1 layout, its avatar parts and the field `tileSize` are gone from code, schemas and spec. Production has no world, so no world is kept. The migration `0021_world_format_2` deletes the rows of format-1 worlds from the table `world_packages` and replaces the column `tile_size` by `tile_width` and `tile_height`. The column `avatar` keeps its name and stores the figure list. The folders of removed worlds stay in the data volume of a development or staging installation and can be deleted there.
- **Format version 2 is removed (epic 6.3, story 6.3b, decided 2026-12-02, MAP-31).** The migration `0040_world_format_3_only` deletes the rows of the table `world_packages` whose format version is below 3. If an event's active world was deleted and its previous world is a version-3 world, that world becomes the active one; otherwise the event has no world and the door scene applies until a world of version 3 is imported. Everything keyed by map id and object name stays, as with migration `0021`: the actions, the hidden indicators, the collectible finds, the achievement unlocks and the guest-access switch (MAP-19). The folders of deleted worlds stay in the data volume. The release notes of v4.0.0 tell the admin to import a world of version 3.
- **Format version 3 is removed (epic 6.4, story 6.4f.1, decided 2026-12-02, MAP-33).** The migration `0046_world_format_4_only` deletes the rows of the table `world_packages` whose format version is below 4, with the same rule as `0040`: a previous version-4 world becomes the active one, otherwise the event has no world and the door scene applies until a world of version 4 is imported; everything keyed by map id and object name stays. The release notes of v4.0.0 tell the admin to convert the package (the version number) and import it again.
- **Figures:** at most 100 per world (MAP-22; 50 until format version 2, decided 2026-11-15), at least one. The sides of a frame are 8 to 256 pixels, and the walk has 1 to 16 frames per direction (proposed in the step; not yet confirmed with the project owner, to review).
- **`cameraZoom`** is fixed at 2 (decided 2026-11-15). The map property is not read and is reported as a warning.
- **Tile size:** 8 to 128 pixels for each of width and height (proposed in the step, not yet confirmed with the project owner; the prototype uses 64 × 32).
- **Portals** (changed 2026-11-16; format version 3 changed 2026-11-30, story 6.2c.2: a portal is clickable like a clickable object, see 14.2): a portal is a tile object. A portal without a target is a warning, not an error. A portal that is a rectangle, polygon or point is refused. Format version 2 portals had a `trigger` polygon or rectangle on their tile and were arrows; that is no longer read (MAP-31).
- **Names:** portals keep their required name, as the assignments of "Erlebniswelt" are keyed by name. The prototype's unnamed arrow is refused.
- **Serving:** the files of a world are served under `/api/world/<import id>/…` for `maps/`, `tilesets/` and the figures in `avatar/` (the list, the metadata and the frames). The manifest and the door folder are not served.
- **Tests:** the validator has one test per rule, with a broken package each; the test world (`backend/src/world/build.ts`) has three isometric maps, group layers, a sheet and an image-collection tileset with guides, a tile portal with its trigger polygon, a border, and two figures with generated frames. It passes with no finding.
- **The prototype** (the world project's prototype package in the local folder `world/`, not in the repository) is refused by design: its manifest has `tileSize`, and its portal is an unnamed tile object. The other findings are warnings: decorations and clickables with descriptive properties (`name`, `category`, `symbol`), the camera zoom and `previewFormat`. These go back to the world project.

## 14.5 Guest Access to Erlebniswelt

The platform does not ship a template world. An admin controls guest access to the Erlebniswelt with a switch on Erlebniswelt › Welt & Import. Guest access is enabled automatically when the first world package is imported. Turning it off hides guest entry points and blocks direct guest navigation and world-serving API routes, while retaining the active package and keeping admin management available. Turning access back on does not require another import.

## 14.6 Requirements

| ID | Requirement | Prio |
|---|---|---|
| MAP-01 | Maps are drawn in Tiled, exported as JSON and imported at runtime as part of the world package through the admin world importer; Tiled is not part of the running system (reworded 2026-11-13). | Must |
| MAP-02 | The engine supports finite isometric Tiled maps with authored tile, object and group layer order; the standard Ground → Props → Foreground rendering stack; spawn points, collisions, borders, portals, clickable objects (buildings, NPCs, signs, items), protected zones and wander areas; and image-collection tile collision, portal trigger and occlusion guides (revised after local-world review). | Must |
| MAP-03 | The engine interprets the object properties `type`, `label`, `approach`, `action`, `contentId`, `targetMap`, `targetSpawn`, `minigameId`, `page` and `table` and executes the corresponding behaviour (14.2; the map property `programItem` was dropped on 2026-11-14; `cameraZoom` is fixed at 2 and not read, reworded 2026-11-15). | Must |
| MAP-04 | A new or changed world (maps, tilesets, door scene, figures of the avatar editor) can be imported without a redeployment or code change (reworded 2026-11-13 and 2026-11-17). | Must |
| MAP-05 | The world importer shows the active world (name, import time, maps, start map) and lets the admin import a new world package; the start map is named in the package (reworded 2026-11-13). | Must |
| MAP-06 | A world package is validated as a whole (format version, layout, and per map the format, required layers, referenced tilesets, spawn points and portal targets); an invalid package is rejected with its findings and the active world stays unchanged (reworded 2026-11-13). | Must |
| MAP-07 | ~~The admin assigns each portal's target in the level editor: another map at a spawn point, a minigame, or a website page.~~ (withdrawn: portal targets are set as Tiled properties, see MAP-03) | – |
| MAP-08 | On import, clickable objects whose preset action points to a missing page, content page, dialogue or minigame are reported as warnings; the import is still allowed. A portal whose target map or spawn point is missing in the package is an error (MAP-06; reworded 2026-11-13). | Must |
| MAP-09 | The previous world package is kept and the admin can roll back to it (reworded 2026-11-13). | Should |
| MAP-10 | A newly imported world is used the next time a player enters a map; cached graphics are refreshed, so improved art becomes visible without a redeployment. | Must |
| MAP-11 | ~~The server reads each map's collision layer on import and uses it to validate movement (MP-04).~~ (withdrawn: no server-side movement validation without multiplayer) | – |
| MAP-12 | ~~The platform ships a template map set (church, garden, banquet hall, party area) with tilesets, and with spawn points, portals, tables with seats and wander areas already placed.~~ (withdrawn 2026-11-17: no template world will be shipped) | – |
| MAP-13 | ~~Decoration in the template maps is on separate layers, so the look can be changed in Tiled without touching structure, collisions or objects.~~ (withdrawn 2026-11-17: no template world will be shipped) | – |
| MAP-14 | ~~In the world importer, the admin can import the shipped template world instead of an own world package (reworded 2026-11-13).~~ (withdrawn 2026-11-17: no template world will be shipped) | – |
| MAP-15 | In the admin view "Erlebniswelt", each map lists its clickable objects (Tiled name and label) and its portals; the admin assigns each clickable object's action (page as overlay including every content page, dialogue, minigame or none) without re-importing the map; the preset from the Tiled file applies until the admin changes it; portals are shown read-only (decided 2026-11-10; storage and API decided 2026-11-17, see "Decisions of step 5f" in 14.4). | Must |
| MAP-16 | The world package is a `tar.gz` with the format-version-2 layout and the Phaser 4.2.1 / Tiled 1.12.2 rendering contract in 14.4. It holds the whole game world: isometric maps, tilesets, objects, the door scene and the figures of the avatar editor. Only whole packages are imported, and a new package replaces the whole world (reworded 2026-11-17). | Must |
| MAP-17 | The JSON files of the world package (manifest, figures, maps; reworded 2026-11-17) are described by JSON Schemas per format version, committed in the repository, attached to every release and kept equal to the platform's checks by a test. `zappaloo validate` checks a whole world package outside the platform with the platform's validator (added 2026-11-14). | Should |
| MAP-18 | A development-only game preview loads validated world packages and can watch a world package selected by absolute file path, using the same game engine as the production app. Valid changes reload automatically; invalid changes keep the last valid preview. The preview and private world assets are absent from production bundles and images. | Must |
| MAP-19 | An admin can disable guest access to the Erlebniswelt in Erlebniswelt › Welt & Import. Access is enabled automatically when the first world package is imported. When disabled, guest entry points and direct guest navigation are unavailable and guest world-serving routes are blocked; the active world is retained and admin management remains available. Admin management includes entering the game world: an admin, also one without `vip`, enters it while guest access is off (decided 2026-12-11, epic 7.2, decision 4; ROLE-08). | Must |
| MAP-20 | World format version 3 adds NPCs (`npc` objects, polyline paths, the figure tier `npc`, the wave animation), tile animations of image-collection tiles, the map switches `clouds`, `birds` (`flyers` in format version 4) and `fog` (`fog` is dropped again in format version 4, story 6.4q, GAME-33 withdrawn), and one bird in `ambient/` with the file structure of a figure (in format version 4, any number of flyers, MAP-33; story 6.4f.2; each with an optional `flyer.json` for its flight path, and still flyers up to 256 × 256 px with optional frame folders, story 6.4o; an optional `sound.mp3` per flyer, story 6.4s). Format version 2 was read next to it from v3.0.0 until v4.0.0 (added 2026-11-18, epic 6; dropped by MAP-31). | Must |
| MAP-21 | In "Erlebniswelt" the admin configures each NPC of a map like a clickable object: an action on tap, and whether it has an edge indicator and a label. Name and greeting come from its dialogue. The settings are stored per map and NPC name, survive a new world package while the names stay, and are audited (added 2026-11-18, epic 6; reworded 2026-11-19, story 6.1c). | Must |
| MAP-22 | World format version 3 accepts up to 100 figures (50 up to format version 2), and tile guides that are hidden in Tiled, which apply like visible ones (added 2026-11-29, epic 6.2). | Must |
| MAP-23 | World format version 3 accepts Tiled's animation on a sheet tile: 1 to 32 frames, each a tile of the same tileset, 20 to 10 000 ms per frame; the engine plays it (added 2026-11-29, epic 6.2; version 2 ignored it until MAP-31). | Should |
| MAP-24 | World format version 3 accepts the object property `specialAnimation` with the values `cloud` and `ring` on decorations and collectibles; on another type or with an unknown value it is a warning and the object stands still. The property is read from the object, not from its tile. (added 2026-11-29, epic 6.2). | Should |
| MAP-25 | World format version 3 has collectibles: the object type `collectible` (a tile object with a unique name and the `set` it belongs to; no action), the optional file `collectibles/collectibles.json` with the sets (`id`, `kind` `items`, `label`, `icon`, the path of a PNG in the set's folder `collectibles/<set>/`; no reward). The validator checks that every item names an existing set and that every icon exists; a set without an item is a warning, and whether an item can be reached is tested by hand in the game preview (added 2026-11-29, epic 6.2; changed 2026-11-30: file and icons in `collectibles/`, no collision check; no preset action). | Must |
| MAP-26 | In "Erlebniswelt", in the tab "Sammelobjekte", the admin sees the guests with at least one find and the items each found of each set, and can reset a guest's finds of one set (hold-button); resets are audited (added 2026-11-29, epic 6.2; changed 2026-11-30: collectibles have no action, so the admin no longer assigns one; layout decided with the project owner in story 6.2f). | Should |
| MAP-27 | World format version 3 can carry sound: MP3 files in `audio/` (at most 3 MB each (changed 2026-12-01 from 2 MB) and 15 MB in total), `sound` point objects with `file`, `radius` (1 to 64 tiles, measured on the ground; changed 2026-12-01 from 32 to 2048 pixels) and optional `loop` (default `true`), and the map property `music`; a collectible's optional pickup `sound`; a sound's or collectible's optional `volume` and the map's optional `musicVolume`, 0 to 1, set the loudness in Tiled (added 2026-11-29, epic 6.2; volumes added 2026-12-01). The validator checks that every named file is an MP3 of `audio/`, the radius and `loop`, and that a sound has a unique name; an MP3 that no map names is a warning (story 6.2g). | Should |
| MAP-28 | World format version 3 accepts the boolean property `visible` on a collision polygon, both on an object of the type `collision` and on a `collision` guide of a tile; the polygon then shows a marker when the player is near it (GAME-49). A value that is not true or false is an error (`map_property`); without the property, or `false`, nothing is shown (added 2026-11-30, epic 6.2). (Changed 2026-12-03, story 6.4q: a `border` takes the property too, MAP-36.) | Should |
| MAP-29 | World format version 3 can carry a loading animation: the optional `loading/animation.json` (1 to 60 frames, each a PNG name and a duration of 20 to 10 000 ms), the PNG frames in `loading/frames/` (one size, at most 300 × 300 px, 600 KB together) and the optional `loading/still.png` for `prefers-reduced-motion` (at most 300 × 300 px and 300 KB); wrong sizes, missing frames and limits exceeded are errors, frames over 300 KB together, a frame that nothing names and a still image without an animation are warnings; every other file in `loading/` is an error (added 2026-11-30, story 6.2c.1; GIF replaced by PNG frames 2026-12-01, story 6.2f.1e, format 3 is not released). | Should |
| MAP-30 | When a world is imported, the server packs the frames of the figures and of the flyers into shared atlas pages, each figure whole on one page, and the images of the image-collection tiles into shared atlas pages of their own, each page at most 2048 × 2048 px, with an index (14.4, "Atlases"); the package itself does not change. The atlases are served like the other files of the import (MAP-10), imports without atlases get them when the server starts, and the game, the figure picker and the game preview load the atlases instead of the single pictures (added 2026-12-01, story 6.2k; changed the same day, story 6.2k.2a: one atlas per figure became shared pages). | Should |
| MAP-31 | The platform reads world format version 3 only: a package of format version 2 is refused at import, in `zappaloo validate` and in the game preview; a migration removes imported worlds of version 2, after which the door scene applies until a world of version 3 is imported; no JSON Schema or format document of world format version 2 is committed or attached to a release (added 2026-12-02, epic 6.3; the release that contains it is v4.0.0; the version read is 4 since epic 6.4, MAP-33). | Must |
| MAP-32 | World format version 4 accepts sheet tilesets whose tiles are as wide as the world's tile and one to 8 times its height; the game and the game preview draw a tile taller than the world's tile, of a sheet or of an image collection, bottom-aligned on its grid cell as Tiled does, keep it until its picture leaves the view, and place the silhouettes it causes accordingly; there are no height levels (added 2026-12-02, epic 6.4). | Should |
| MAP-33 | The platform reads world format version 4 only: a package of format version 3 (or 2) is refused at import, in `zappaloo validate` and in the game preview, with a finding that names the version read; a migration removes imported worlds of older versions, after which the door scene applies until a world of version 4 is imported; no JSON Schema or format document of an older world format version is committed or attached to a release (added 2026-12-02, epic 6.4; the release that contains it is v4.0.0). | Must |
| MAP-34 | World format version 4 gives a figure of `avatar/figures.json` an optional `body` (`humanoid`, the default, or `quadruped`) and an optional `shadow` (`offsetX`, `offsetY`: whole map pixels, −32 to 32); another value or an unknown field of `shadow` is refused (`figure_list`). The engine draws the figure's shadow by its body, longer and 6 px high for a quadruped, and moves it by the offset, for the player, the guests and the NPCs; without `shadow` the global offset applies (added 2026-12-02, epic 6.4, story 6.4f.3). | Should |
| MAP-35 | World format version 4 gives a tile layer of a map an optional property `cloudbank` (`foot` for a layer of front cliffs, `top` for a layer of rear cliffs); another value is refused, and the property on an object layer or on the `collision` layer is reported as unknown (added 2026-12-03, epic 6.4, story 6.4p; not yet released, so no new format version). A third value, `clear`, marks a layer whose tiles keep their cells free of clouds (changed 2026-12-06, story 6.4r). | Could |
| MAP-36 | World format version 4 gives a `border` object an optional boolean property `visible`; `true` shows the marker of marked walls (MAP-28, GAME-49) while the player is near its outline, with the striped band outside the border; another value is refused. The map property `fog` is no longer defined and is reported as unknown (added 2026-12-03, epic 6.4, story 6.4q; not yet released, so no new format version). | Could |
| MAP-37 | A tile layer of a map may carry the property `role`: `ground` marks the layer figures walk on (the world project already marks its ground layer so), `face` a layer of cliff faces; another value is an error (`map_layer`). **The layers are drawn in the order of the file** (group layers read recursively), as Tiled shows them: every tile layer at its place, over everything before it, and every object layer with tile objects is a **sort pass** at its place, whose objects are sorted by their guides (GAME-19). Figures are sorted into the **first object layer after the walking layer**; a layer or pass after it covers them where it is painted, and shows their silhouette (GAME-42). The tall tiles of a `face` layer after the walking layer are sorted into the pass of the **next object layer**, like objects, by the foot of their paint (the lower outline of their opaque pixels, alpha 32 or more); a figure behind that guide and in front of an object stands between them, which a depth band for all tiles could not give. The flat tiles of a face layer are drawn at its place. A `face` layer before the walking layer, on a map without one or with no object layer after it is an error (`map_layer`). Objects on another level go into an object layer at that level's place (high ground: after its layers; a gorge: before the walking layer), and the world's collision keeps figures on the walking layer. A face is at least as tall as the tallest figure or object at its foot. With several `ground` layers the last one counts; a map without one keeps the rule of GAME-19. The clouds at the top of rear cliffs (`cloudbank` = `top`) lie over the pass their layer joins and under the layers after it (changed 2026-12-06, story 6.4t: the first form of MAP-37 put every tile after the walking layer into one depth band under all objects, which broke where a rim tile overlapped a figure in front of a building, and where a figure stood at the foot of a face). | Should |
| MAP-38 | World format version 4 can carry a sound for the loading screen: the optional `loading/sound.mp3` (fixed name), an MP3 of at most 3 MB that counts towards the 15 MB of sound of MAP-27, with no volume setting; it is the only further file allowed in `loading/` (MAP-29). This is an explicit exception to the rule that a contract change is a new format version: format 4 stays, and v4.2.0 and older refuse a package that has the file as an unknown file in `loading/` (added 2026-12-11, epic 7.2, decision 7). | Should |
| MAP-39 | In "Erlebniswelt", tab "Sammelobjekte", the admin can upload an optional icon per collectible set, a PNG up to 128 × 128 pixels kept as uploaded (not the achievement's icon, and not the set's `icon` of `collectibles.json`, which the discovery log does not use); it is shown in the discovery log (GAME-59), and a set without one shows no icon there; it is kept by the set's id, survives a new world package while the id stays, and the upload and its removal are audited (added 2026-12-13, epic 7.3). | Should |

---

# 15. Technology Stack

The platform is built on a modern TypeScript stack.

| Area | Technology |
|---|---|
| Frontend | React |
| Programming language | TypeScript |
| Build tool | Vite |
| Routing | React Router |
| Game engine | Phaser 4 |
| Map editor | Tiled |
| Backend | Node.js |
| Backend language | TypeScript |
| Live updates | Server-Sent Events (see 17.1) |
| Database | SQLite |
| Web server / reverse proxy | Caddy |
| Containers | Docker Engine |
| Container orchestration | Docker Compose |
| Version control | GitHub |
| CI/CD | GitHub Actions |
| Unit / integration tests | Vitest |
| End-to-end tests | Playwright |
| Operating system | Ubuntu Server |

The concrete version of each library is pinned in the project's package management.

## 15.1 Decision: TypeScript for the Backend

**Context.** The original reason for a Node.js backend was Colyseus for real-time multiplayer, which has been removed (3.3). Python (e.g. FastAPI) and compiled languages (e.g. Go) were therefore reconsidered.

**Decision.** The backend stays TypeScript on Node.js.

**Reasons.**
- **Shared code between game and server:** parsing Tiled maps (Phaser in the browser, import validation on the server), input schemas (SEC-03), contribution and RSVP structures, and minigame result structures with their plausibility profiles are written once in `shared/` and used on both sides.
- **One language and one toolchain** (npm, Vitest, ESLint, Prettier, one CI setup, one devcontainer) for a project with a single developer. The frontend is TypeScript anyway (React, Phaser).
- **The workload suits Node.js:** many small requests, uploads, Server-Sent Events, and image processing with `sharp`.
- **Performance doesn't decide:** about 50 concurrent users (PERF-01) run on any of the options.

**Alternatives considered.**
- *Python (FastAPI):* good libraries (Pillow with HEIC support, WeasyPrint for PDF), but two languages, schemas defined twice or generated, and Tiled parsing written twice.
- *Go:* single small binary and low memory use, but no code sharing with the frontend, and HEIC and PDF support are less convenient. Deployment runs in Docker anyway.
- *Rust, .NET:* no advantage that would justify the effort for this project.

**Decided in stage 1 (2026-11-04):**
- **Backend framework: Fastify.** Schema-based route validation fits SEC-03, good TypeScript support, and its plugin model suits the modular monolith (section 17).
- **Database access: Drizzle ORM on SQLite** (driver `better-sqlite3`). The schema is written in TypeScript; drizzle-kit generates versioned SQL migration files that are reviewed and committed (DATA-04). Of drizzle-kit's schema snapshots (`backend/drizzle/meta/`), only the newest one is kept in the repository (decided 2026-11-13): drizzle-kit compares the schema with the newest snapshot only and the application never reads them, so the older one is deleted whenever a new migration is generated. The SQL files of released migrations are never squashed or changed.
- **Input validation: Zod.** Schemas live in `shared/`, double as TypeScript types, and are used by the backend (Fastify via `fastify-type-provider-zod`, SEC-03), for the event setup (CFG-02) and in frontend forms.
- **i18n: react-i18next** with one JSON message file per language and namespace (LANG-01). Hard-coded UI strings are caught by the ESLint rule `i18next/no-literal-string`.

---

# 16. Frontend Architecture

The frontend is based on React, TypeScript and Vite.

React handles:
- Classic website pages.
- Navigation.
- Login and invitation redemption.
- User profiles and profile photo, greeting and "How I know the couple".
- Avatar editor.
- Dialogues and information windows.
- Admin dashboard.
- Contribution upload and moderation view.
- Gallery and keepsake page.
- Website pages as overlays above the game world.
- RSVP and seating.
- Treasure hunt.
- Event screen.
- World importer.
- Highscore views.
- Other UI elements.

Phaser handles:
- Rendering of the game world.
- Player movement.
- Camera.
- Collisions.
- Animations.
- Rendering of avatars.
- Wandering guest figures.
- Interactions within the game world.
- Running minigame scenes.

React and Phaser are connected through clearly defined interfaces.

Example:

`location:open`

Phaser can emit this event when a player interacts with an information object.

React then renders the corresponding dialogue or information panel.

Further possible events:
- `game:interaction`
- `game:portal`
- `game:minigame:start`
- `game:minigame:end`
- `game:player:update`
- `minigame:result:submitted`

---

# 17. Backend Architecture

The backend is initially built as a modular monolith.

There is one central Node.js server with clearly separated functional modules.

Planned modules:

- `auth`
- `users`
- `events`
- `memberships`
- `roles`
- `invitations`
- `avatars`
- `permissions`
- `features`
- `contributions` (snapshots, keepsakes, upload links)
- `moderation`
- `albums`
- `admin`
- `content`
- `maps`
- `rsvp`
- `seating`
- `treasure-hunt`
- `event-screen`
- `minigames`
- `game-results`
- `mail`
- `jobs` (background worker queue)
- `database`
- `services`
- `api`

The modules are logically separated but initially run inside the same application.

This keeps the architecture clear and allows extension later if needed.

A microservice architecture and Kubernetes are not planned for the first version.

## 17.1 Live Updates

There is no multiplayer server. A few views need live updates from the server: the event screen and the moderation view (the minigame leaderboards are read when shown, not live, since 2026-12-10, 4.6). They receive them through **Server-Sent Events (SSE)**: a one-way stream from server to browser over plain HTTPS, which reconnects automatically. Browsers send data through the normal API.

`GET /api/events/ping` sends a few heartbeat events and ends. It exists so that the deployment test can check that events pass through Caddy one by one, without buffering (OPS-02), before the first real live view is built.

## 17.2 API

The classic website, the game world and the minigames communicate with the backend through defined interfaces.

The API provides, among other things:
- Event data.
- User information.
- Content.
- Permissions.
- Game world information.
- Contribution, album and moderation functions.
- RSVP, seating and profiles.
- Minigame results.
- Highscores.

The API must check authentication and permissions on the server.

---

# 18. Database and Data Model

The first version uses SQLite.

For a single event installation, SQLite is a simple and resource-efficient solution.

The database stores, for example:
- Users.
- Events.
- Memberships.
- Roles.
- Guest groups.
- Invitations.
- Avatar configurations.
- Event settings.
- Access rules.
- Content.
- Photo metadata.
- Album information.
- Contribution texts.
- Profile photos and greetings.
- RSVPs and program items.
- Seating plan.
- Treasure hunt items and finds.
- Map metadata and versions.
- Minigame results.
- Highscores, or the result data needed for them.
- Audit logs.

The actual image files and imported map files (Tiled JSON, tilesets) are not stored in SQLite but on persistent file storage.

## 18.1 Event Reference

The data structure takes an `eventId` into account from the start.

Even though the first version manages only one event installation, this eases later extension.

Event-related records must be unambiguously assignable to one event.

These include in particular:
- Memberships.
- Roles.
- Groups.
- Permissions.
- Content.
- Maps.
- Contributions.
- Albums.
- RSVPs, accompanying persons and seating.
- Minigame results and treasure hunt finds.
- Settings.

## 18.2 Requirements

| ID | Requirement | Prio |
|---|---|---|
| DATA-01 | Application data is stored in SQLite; image files and imported map files are stored on persistent file storage, not in the database. | Must |
| DATA-02 | Every event-related record (memberships, roles, groups, permissions, content, maps, contributions, albums, RSVPs, accompanying persons, seating, minigame results, treasure hunt finds, settings) carries an `eventId`. | Must |
| DATA-03 | Administrative actions are recorded in an audit log (who, what, when). | Must |
| DATA-04 | Database schema changes are applied through versioned migrations that preserve existing data. | Must |
| DATA-05 | The admin overview shows the latest guest-related changes and changes to settings and content, read from the audit log (DATA-03) with names resolved only when displayed; sign-ins and role changes are not listed. | Should |

---

# 19. Reusability and Event Configuration

Zappaloo is developed as a generic platform.

The technical base must not have to be reprogrammed for each wedding.

Instead, the shared platform code is adapted through event-specific content, graphics and configuration.

## 19.1 Basic Principle

There are two levels:

**Platform core**
- Game engine.
- Website system.
- Backend.
- User management.
- Roles and permissions.
- Wandering guest figures.
- Minigame system and all minigames, including their content.
- Contributions and moderation.
- Content management.
- Admin dashboard.

**Event configuration**
- Event name.
- Colours and design.
- Website content.
- Maps.
- Tilesets.
- Avatars and graphics.
- NPCs.
- Dialogues.
- Interactive objects.
- Guest groups.
- Unlock conditions.
- Photo albums.
- Schedule and program items.
- Menu options and the "How I know the couple" list.
- Treasure hunt items.

The platform provides generic functions. The concrete event is shaped through configuration and content.

Event configuration is managed at runtime, in the browser. Nothing is placed on the server by hand (19.1.1).

### 19.1.1 How an Event Is Shaped (decided 2026-11-13)

An event is shaped through four channels. Each thing belongs to exactly one of them.

| Channel | Contains | How it changes |
|---|---|---|
| **Admin area** (database) | Name, time zone, language, feature switches and settings, program items (they are the schedule), menus, RSVP rules, waiting-page texts, privacy notice, footer line, guest groups, invitations. Content (6.2): pages with uploaded images, places, dialogues and NPC texts. The actions of the clickable objects ("Erlebniswelt", 14.4). | Edited in the browser, live at once. |
| **Theme package** (19.7) | App icons, `theme.json` (colours, fonts), font files. | An admin imports a whole package. A validator accepts or refuses it as a whole. The admin can return to the default theme. |
| **World package** (14.4, stage 5) | Maps, tilesets, objects, the door scene, the figures of the avatar editor. | An admin imports a whole package. It replaces the whole world. |
| **Feature data** | Minigames, albums, treasure hunt items. | Managed with their features (stages 7, 9 and 10). Minigames are imported packages (MG-11, changed 2026-12-10). |

- Both packages are `tar.gz` files with a defined layout and a format version. Only whole packages are imported, never single files.
- The two packages are separate because the game world must match in art style across all its parts, and the website theme changes independently of it.
- Copying an event's configuration and content to another installation is out of scope. A new installation is set up in its own admin area and can import the same packages.

## 19.2 Event Files

An installation has no event folder to prepare by hand. The event is created in the admin area (19.3.1). The platform itself writes these folders in the data volume, and the full backup covers them (23.8):

```text
$DATA_DIR/events/event1/
  theme/      the active theme package, unpacked (19.7)
  content/    uploaded content images (6.2)
  world/      the active and the previous world package, unpacked (14.4, stage 5)
```

`theme.json` is no longer a file the operator places (decided 2026-11-13, replaces the rule of 2026-11-11). It comes inside the theme package. The app icons of stage 3.5 in `icons/` and the door files of stage 3 are files the operator placed. The icons are replaced by the theme package (19.5) and the door files by the world package (10.4).

## 19.3 Event Data

The event is a database record with these fields:

| Field | Set | Changeable later |
|---|---|---|
| Name | setup | yes, by the admin |
| Time zone (IANA) | setup | yes, by the admin |
| Default language | setup | yes, by the admin |
| Features (`minigames`, `snapshots`, `gallery`, `keepsakes`, `rsvp`, `treasureHunt`, `eventScreen`) | defaults, all on | yes, by the admin |
| Settings (`platformOpen`, `snapshotUploadsOpen`, `keepsakeUploadsOpen`) | defaults, all off | yes, by the admin |
| RSVP and waiting page (program items, menu options, deadline, opening date, countdown switch, waiting-page texts; stage 3, 7.4.1, 10.4) | none, default texts, countdown off | yes, by the admin |
| Privacy notice (Markdown; stage 3, 24) | German default text | yes, by the admin |
| Footer copyright line (stage 3.5, 19.6) | `© <year> <event name>` | yes, by the admin; empty hides it |

The event has no slug and no configurable id: its `eventId` is the fixed value `event1`, because an installation serves exactly one event (CFG-04).

## 19.3.1 Setup (decided 2026-11-11)

- **Replaces** the former bootstrap from `events/<slug>/` with `EVENT_SLUG` (decided 2026-11-10): neither the variable, the folder nor `event.json` exist any more.
- **Order:** (1) the operator starts a fresh installation; (2) creates the first admin with the CLI (`zappaloo create-admin`, 23.8) and gives the admin the setup link; (3) the admin signs in and completes the event setup in the admin area.
- **Not set up yet:** the first start of a fresh database creates the event record (`eventId` `event1`, features and settings with defaults) without name, time zone and language, so accounts and the CLI have an event to refer to; the setup fills these in. The application starts anyway. Until the setup is complete, an admin sees the setup form as the only content of the admin area, and every other signed-in user sees a neutral "not set up yet" page; sign-in, the setup link and the admin area's setup work. Routes of features that need the event answer `409` with the code `setup_incomplete`. The closed-platform behaviour (ACS-10, ACS-14, stage 3) comes on top once the event is set up.
- **Setup form:** name, time zone, default language, validated like every admin input (a valid IANA time zone, a language the platform ships). Saving (`POST /api/admin/event/setup`, once; a second call answers `409 already_set_up`; audited with the admin as actor) completes the setup. Features and settings start with their defaults (19.3) and are changed in Einstellungen and Übersicht (8.3), as before.
- **Changing later:** name, time zone and default language stay editable in the admin area (`PATCH /api/admin/event` takes them next to `features` and `settings`, and answers `409 setup_incomplete` before the setup; all or nothing; each change audited with the admin as actor, an unchanged value is not). Changing the time zone changes how stored times are displayed, not the stored times.
- **Content and game world** are not part of the setup. They are managed at runtime in their own admin areas: website content and theme (stage 4, 6.2 and 19.7; program items are created with the RSVP in stage 3, 7.4.1), the world and its clickable objects (world importer and "Erlebniswelt", stage 5), guest groups and invitations (stage 2). A fresh installation starts with no pages, the default theme and no world.
- **Dev and test seed:** `zappaloo event seed-example` completes the setup of an empty installation with the example event "Event Muster" (Europe/Zurich, de). It refuses an installation that is already set up. Dev and e2e tests use it; one e2e test runs the real setup from an empty database.
- **Runtime reads:** name, time zone, language, features and settings are read from the database on every request, so a change applies at once, in every process. The operator can also use the CLI (`zappaloo event feature|setting <name> on|off`, 23.8, actor `cli`). `GET /api/event` returns the event with its features and settings and whether the setup is complete; the frontend loads it again whenever the page becomes visible, so a changed value shows up without a reload.
- **Disabled features** (CFG-03): the API answers `404` with the code `feature_disabled` for a disabled feature (a guard every feature route uses), and the frontend hides it (`useFeature`, `FeatureGate`).
- **Audit log** (DATA-03): table `audit_log` with `eventId`, actor (`cli`, `user:<id>`, or `anonymous` for a request without sign-in), action, details (JSON with ids only, 7.1.1) and time.

## 19.4 Configurability

Not every function needs to be freely configurable.

Stable technical mechanics stay in the platform code.

Event-specific content and settings are controlled through data and configuration.

This prevents the platform from becoming unnecessarily complex through too many freely definable options.

## 19.5 Installable App (PWA, decided 2026-11-11, stage 3.5)

Guests can add the site to the home screen of iOS and Android and open it like a native app, without browser bars and with the event's icon. The platform is a Progressive Web App without a service worker.

- **Manifest:** `GET /manifest.webmanifest` is built from the event record: `name` from the event's name, `short_name` from the app name (PWA-08; the event's name cut to 12 letters while none is set; stored as `events.app_name`), `lang` from the default language, `display: "standalone"`, `start_url` and `scope` `/`, `theme_color` and `background_color` (the theme's `accent` and `background` colours, 19.7; the neutral defaults of the shared stylesheet with the default theme) and the icons. It is public: no sign-in, and it answers while the platform is closed (ACS-09, ACS-10). It lives outside `/api`.
- **Icons from stage 4 on** (decided 2026-11-13): the four icons come from the active theme package (19.7), with the same names and sizes. With the default theme the built-in default icon is served. The folder `$DATA_DIR/events/event1/icons/` is no longer read, so an installation that used it imports a theme package with its icons right after the update.
- **Icons until stage 4:** the files sit in `$DATA_DIR/events/event1/icons/` (19.2, covered by the full backup): `icon-192.png` (192×192), `icon-512.png` (512×512), optional `icon-maskable-512.png` (512×512, content inside the central 80 %) and `apple-touch-icon.png` (180×180). They are supplied as finished PNGs; the platform does not resize images. `GET /app-icons/<file>` serves exactly these four names; a file that is missing, not a PNG or of the wrong size is replaced by the built-in default icon, so the install always works.
- **Page head:** `index.html` carries `<link rel="manifest">`, `<link rel="apple-touch-icon" href="/app-icons/apple-touch-icon.png">`, `theme-color`, the iOS tags (`apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, `apple-mobile-web-app-status-bar-style`, kept at `default` on purpose: `black-translucent` let the page, and the game, reach under the status bar, but iOS draws a blur over that area, which the project owner did not want, so the strip of the status bar stays a solid strip above the page (2026-11-20, story 6.1p)) and `viewport-fit=cover`.
- **Standalone layout:** no browser chrome means no address bar and no back button. Every page offers its own way back, and the guest shells, the waiting page with its door scene and the admin area respect the safe areas (`env(safe-area-inset-*)`).
- **Install hint** (UX decision 60, decided 2026-11-11): shown only in a mobile browser (Android, iOS), never in the installed app (display mode `standalone`, or `navigator.standalone` on iOS) and never on a desktop browser. Two places: a slim strip under the top bar of the waiting page, hidden for good with × (kept in the browser's `localStorage`, so it comes back if storage is blocked), and a permanent card "App" in the profile. Both lead to the page `/install` (a flow page, sign-in required, back to the start page where there is nothing to do): on Android a button opens the browser's own install prompt (`beforeinstallprompt`) and without a prompt the steps of the browser menu are shown; on iOS, which has no prompt, three steps of the Share menu. The page also says that the app asks for the password once more, because a home screen app's cookies are stored apart from the browser's. There is no pop-up on the first visit.
- **No service worker:** the app needs a connection and caches nothing, so a new release is never hidden behind a stale cache. Offline support, push notifications and a store listing are out of scope.
- **Update check** (PWA-06, decided 2026-11-19, epic 6.1): an installed app on iOS is suspended in the background and resumed without a reload, so it can run an old release for days. The client therefore compares its build version with `GET /api/version` on start and on `visibilitychange` to visible, and reloads when they differ, once it is safe: at once outside the game, in the game when no overlay or dialogue is open. A service worker was considered and not chosen: it would detect a release too, but the page would still have to reload, and its cache is a source of stale versions. iOS keeps the home-screen icon from the time the app was added; no web technique changes it.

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

## 19.6 Footer: Copyright and License Notice (decided 2026-11-11, stage 3.5)

Below the line "Datenschutz · Version x.y.z" (OPS-08, SEC-09), every page that shows this footer carries a copyright and license notice in three parts:

1. **Copyright line**, centred, small (only slightly stronger than the rest of the block). The admin edits it in Einstellungen (card "Fusszeile"): plain text of 1–120 characters, no Markdown or HTML; saving an empty text hides the line; "Zurücksetzen" goes back to the default `© <year> <event name>` (the current year, the event's name; the line is empty until the event is set up). The admin writes the whole line, so a holder and "All rights reserved." are theirs to add.
2. **License sentence**, fixed and not editable: "This project is free software licensed under the GNU Affero General Public License v3.0 (AGPL-3.0)." (German interface: the same sentence in German, language keys, LANG-01.)
3. **Two links:** "Quellcode" and "Lizenz" (language keys; "Source code" and "License" in English). Quellcode opens the project's repository, the address comes from the operator's setting `SOURCE_URL` (default: the project's GitHub repository), so the source of the running version is offered to every user of the service (AGPL-3.0 §13). Lizenz opens the public page `/license` with the full license text; the `LICENSE` file is baked into the image at build time.

The notice comes with the public `GET /api/site` (`name`, `copyright` or `null`, `sourceUrl`; ACS-09), so it is shown on pages without sign-in and while the platform is closed (`/api/license` and `/api/site` are on the list of routes a guest reaches while it is closed, ACS-10). **Implementation (step 3.5d):** the line is stored in `footer_notice` (one row per event: no row means the default, an empty text hides the line); `GET`/`PUT /api/admin/footer` (admin; `PUT { copyright }` with a text of 0–120 characters, no control characters, trimmed, or `null` for the default) answer `{ copyright, custom, defaultCopyright }`; `GET /api/license` (public) gives `{ text }`, the `LICENSE` file that the image carries next to `backend/`; `SOURCE_URL` (optional, http or https only, so the link can never run a script) is read at startup and defaults to the project's repository `https://github.com/gravity981/zappaloo`; the "Quellcode" link opens in a new tab with `rel="noopener noreferrer"`. The year of the default is the current year in the event's time zone. The text is saved in the database like the privacy notice; every change is audited without the text (like `privacy.set`, SEC-04). The notice appears wherever the version footer appears today (UX decision 61): the public pages, the RSVP, the profile and the admin area. The waiting page, a full-screen scene with only its "Datenschutz" link, does not carry it; guests reach it through their profile. The footer of the game world follows with its own UI (stage 5).

| ID | Requirement | Prio |
|---|---|---|
| LIC-01 | Under "Datenschutz · Version", every page with the footer shows the copyright line, the fixed AGPL-3.0 sentence and the links "Quellcode" and "Lizenz", also without sign-in and while the platform is closed. | Must |
| LIC-02 | The admin edits the copyright line in Einstellungen (plain text, 1–120 characters; empty hides it; reset restores the default `© <year> <event name>`); each change is audited without the text. | Must |
| LIC-03 | "Quellcode" links to the repository address configured by the operator (`SOURCE_URL`); "Lizenz" opens the public page `/license` with the full AGPL-3.0 text from the image. | Must |

## 19.7 Theme Package (decided 2026-11-13, stage 4)

The look of an event outside the game world comes as one file, the theme package. An admin imports it in Einstellungen (card "Design"). It holds the app icons, the colours and the fonts. The pixel style of the game world comes with the world package (14.4).

**What the theme changes.** The website and the guest pages (login, invitation, RSVP, profile, the card on the waiting page), the app icons and the colours of the web app manifest. Soft buttons, chips, tags and the bars (the header of the website and the tab bar of a phone; not the game's boxes, which are translucent dark, GAME-14) take a tint of the accent over the surface, because the theme has no colour of its own for them (THM-17, decided 2026-11-18). The admin area keeps the platform's neutral look, except for the previews of guest content in it (the Markdown preview of the content editor), which show the guest's view with the theme (decided 2026-11-18). The status colours (ok, warning, badge) stay the platform's.

**Layout, format version 2.** The files sit at the root of the archive, without a wrapping folder.

```text
theme.tar.gz
  manifest.json
  theme.json
  icons/
    icon-192.png             192×192
    icon-512.png             512×512
    icon-maskable-512.png    512×512, optional, content inside the central 80 %
    apple-touch-icon.png     180×180
  fonts/                     optional
    <name>.woff2
```

**`manifest.json`** names the kind of package, its format version and a name the admin recognises it by:

```json
{ "kind": "zappaloo-theme", "formatVersion": 2, "name": "Sommerfest" }
```

The format version covers the layout of the package and the fields of `theme.json` together. The layout, the limits and the rules of this format are declared in `shared/src/packages/theme-v2.ts`; the Markdown document is generated from that declaration into `dist/formats/` by `npm run schemas`, is build output and is attached to every release (decided 2026-11-14). The platform lists the format versions it reads, today only `2` (the version 1 of v1.2.0 to v2.0.0 is removed). A package with another version is refused. A change of the layout or of a field raises the version; see «Compatibility of the formats» below for what happens to the older versions.

**`theme.json`**, format version 2:

```json
{
  "colors": {
    "background": "#f4f4f1",
    "surface": "#ffffff",
    "text": "#1f1f1d",
    "muted": "#6a6a64",
    "line": "#d5d5ce",
    "accent": "#2a2a28",
    "onAccent": "#ffffff"
  },
  "fonts": {
    "body": {
      "family": "Lora",
      "files": [
        { "file": "lora-400.woff2", "weight": 400, "style": "normal" },
        { "file": "lora-700.woff2", "weight": 700, "style": "normal" }
      ]
    },
    "heading": {
      "family": "Playfair Display",
      "files": [{ "file": "playfair-700.woff2", "weight": 700, "style": "normal" }]
    },
    "display": {
      "family": "Cormorant",
      "files": [{ "file": "cormorant-600.woff2", "weight": 600, "style": "normal" }]
    }
  }
}
```

| Field | Rule |
|---|---|
| `colors` | Required, with exactly these seven keys. Each value is `#rrggbb`. `background` is the page, `surface` cards and fields, `text` and `muted` the two text colours, `line` borders, `accent` buttons and highlights, `onAccent` the text on them. |
| `fonts` | Optional. `body`, `heading` and `display` are each optional. Without `body` or `heading`, the platform's font is used for it. `display` is for large numbers, today the countdown on the start page (5.6). Without it, the heading font is used (added 2026-11-13). |
| `waiting` | Optional, its own entry next to `colors` (added 2026-11-13). The waiting card of a closed platform (ACS-10): `card` its surface, `text` its text, `button` its button, `onButton` the button's text; each `#rrggbb`. Exactly these four keys. Without it the platform's card colours apply. The waiting page's scene and the status colours stay the platform's. |
| `family` | 1–40 characters: letters, digits, spaces and hyphens. |
| `sizeAdjust` | Optional, per font next to `family` and `files` (added 2026-11-18). An integer percent from 50 to 200; without it, or with 100, the font is used as it is. It becomes `size-adjust` in every `@font-face` rule of the font, so only the imported font is scaled and the layout of the pages does not change. It makes fonts that draw their letters smaller or larger than the platform's look equal. |
| `files` | 1–4 entries per font. `file` is a file name in `fonts/`. `weight` is 100–900 in steps of 100. `style` is `normal` or `italic`. |

**The validator** checks the whole package before anything changes. It refuses the package when one of these rules is broken:

- The upload is a gzip-compressed tar archive of at most 10 MB, and of at most 20 MB unpacked.
- It contains only regular files and folders, with relative paths inside the layout above. Links, absolute paths, `..` and files the layout does not name are refused.
- `manifest.json` and `theme.json` are valid JSON with exactly the fields above. An unknown field is refused. `kind` is `zappaloo-theme`, and `formatVersion` is one the platform reads.
- The three required icons are there. Every icon is a PNG of exactly its size.
- Every font file is a WOFF2 file of at most 2 MB. There are at most 8 font files. Every font file is named in `theme.json`, and every file named there exists.
- `text` on `background`, `text` on `surface` and `onAccent` on `accent` each reach a contrast of 4.5 : 1, so a theme cannot make the pages unreadable. When `waiting` is given, `text` on `card` and `onButton` on `button` reach 4.5 : 1 too.

**Compatibility of the formats (decided 2026-11-18).** Format version 1 of the theme package (v1.2.0 to v2.0.0, with the `waiting` entry and the `display` font added to it on 2026-11-13) is replaced by **format version 2**, which adds `sizeAdjust` (THM-16) to the fonts. A new field breaks the contract, because the platform refuses fields it does not know: a platform of v2.0.0 or older refuses a package of version 2, and a platform of this version refuses a package of version 1. The project owner decided on 2026-11-18 that, for the time being, the theme and the world package formats have **no requirement to stay backwards compatible**, so the platform reads the newest format version only and removes the older one, as it did for the world package (14.4). For the world package the project owner decided later the same day (epic 6) that the platform reads format versions 2 and 3 (14.4, MAP-20), and on 2026-12-02 (epic 6.3) that it reads version 3 only again, in the major release v4.0.0 (MAP-31); the theme package keeps the rule. The same rule applies to every change of a package contract:
- A change of the contract of the theme or the world package that also needs a change of the platform is a potential **major version break**; it is one when the platform code was already released with the older contract (23.1: incompatible theme file format). A release that contains such a change is a MAJOR version: here 3.0.0.
- The format version is raised, the old definition and its JSON Schemas are removed, and the example package, the editor and the tests move to the new version. A theme that is already imported stays active (its colours and fonts are stored in the database) until the admin imports a package of the new version.
- Whoever makes packages for an older platform keeps the version of the packages that this platform reads; the format documents and JSON Schemas of each release say which that is.

The answer to a refused package lists every finding with its file and reason.

**Checking a package outside the platform** (decided 2026-11-14, built in step 5b). Theme and world packages are made in other projects, so their makers can check a package before an admin imports it:

- **JSON Schemas** (draft 2020-12) describe the JSON files of each format version: `theme-manifest.v2.schema.json` and `theme.v2.schema.json` for the theme package; `world-manifest.v3.schema.json`, `world-figures.v3.schema.json`, `world-map.v3.schema.json` (the subset of Tiled JSON that 14.4 accepts), `world-collectibles.v3.schema.json`, `world-flyer.v4.schema.json` (story 6.4o) and `world-loading-animation.v3.schema.json` for the world package; no schema of world format version 2 is attached to a release from v4.0.0 on (MAP-31). They are generated from the platform's own schemas, committed in `schemas/`, and a test fails when a committed file differs from what the platform checks. Every release has them attached as single files, so a project pins the version it targets. A JSON file can name its schema in `$schema` for checks in the editor. A schema checks one JSON file. It does not check the archive, images, fonts, contrast or references between files.
- **`zappaloo validate <file>`** (23.8) runs the platform's whole validator on a package and prints every finding: errors, which refuse the package, and warnings. It tells theme and world packages apart by `manifest.json`. It needs no installation and no data, so it runs from the published image. The warnings that depend on an installation's data (presets that point to a missing page, dialogue or minigame, MAP-08) are only reported at import.

**Import.** Only a whole package is imported. It replaces icons, colours and fonts together. Nothing can be imported or changed on its own. The package is read and validated in memory; nothing is written before it passes. A valid package is written to a staging folder in `$DATA_DIR/events/event1/theme/`, which is then moved to `<import id>/`. One database transaction makes it the active theme and writes its audit entry. The folder of the former theme is removed after that commit; if the removal fails, the folder stays behind and the import still counts as done. If any step before the commit fails, the new files are removed and the active theme stays as it was.

**Default theme.** "Standard-Design verwenden" removes the active package after a second click, on a confirmation button that must be held for four seconds (decided 2026-11-18). The platform's default colours, fonts and icon apply again. The imported package cannot be downloaded.

**Serving.** The public `GET /api/site` carries the active theme (colours, font faces and a version that changes with every import), so the pages without sign-in are themed too. The font files are served under `/theme/fonts/<file>` without sign-in, like the app icons. A new theme shows on the next page load. The card "Design" shows the active theme's name, its format version and the time of the import. Only an admin imports or removes a theme. Both are audited (`theme.import`, `theme.reset`) and appear on the card "Zuletzt". The site carries `theme: null` while the default applies. A font URL carries the import's version as `?v=`, only the files the active theme names are served, and they are cached for a year, since a new import has new URLs.

| ID | Requirement | Prio |
|---|---|---|
| THM-01 | An admin imports a theme package (`tar.gz`) in the admin area. It holds the app icons, `theme.json` (colours, fonts) and the font files, and it sets the look of the website and the guest pages, the app icons and the manifest colours. | Must |
| THM-02 | The layout of the package and the fields of `theme.json` are defined by a format version in `manifest.json`. A package with a format version the platform does not read is refused. | Must |
| THM-03 | A validator checks the whole package (archive, layout, file names, types and sizes, the fields of both JSON files, colours and their contrast, fonts). An invalid package is refused with its findings, and the active theme stays unchanged. | Must |
| THM-04 | A package is applied only as a whole. It replaces icons, colours and fonts together, and nothing can be imported on its own. | Must |
| THM-05 | The admin can return to the platform's default theme. Imports and the return are audited. | Must |
| THM-06 | `theme.json` can name a third font, `display`, used for the countdown on the start page. Without it the heading font is used (added 2026-11-13). | Should |
| THM-07 | The JSON files of the theme package are described by JSON Schemas per format version, committed in the repository, attached to every release and kept equal to the platform's checks by a test. `zappaloo validate` checks a whole theme package outside the platform with the platform's validator (added 2026-11-14). | Should |
| THM-08 | A development-only theme package editor runs in the development environment like the game preview (`APP_ENV=dev`, reachable from this machine only). It is absent from production bundles and images (added 2026-11-18, epic 5.2). | Must |
| THM-09 | In the theme package editor every part of a theme package of the current format version is defined: the name, the seven colours, the optional waiting card colours and the optional body, heading and display fonts with their font files (WOFF2, or OTF and TTF, which the editor converts to WOFF2). The contrast rules of the validator are shown live while the colours are chosen (added 2026-11-18). | Must |
| THM-10 | The editor makes the app icons from one uploaded square image of at least 512 px: it scales it to the four icon sizes and builds the maskable icon with its content inside the central 80 % on a chosen background colour. Each icon can be replaced by an upload of its own (added 2026-11-18). | Must |
| THM-11 | Preview elements in the editor show the theme as the app will show it, with the app's own stylesheets and theme code: the start page with the countdown, a content page, a form with buttons, the waiting card and the app icons on a home screen. They follow every change at once, and the editor rearranges its layout on a narrow screen (added 2026-11-18). | Must |
| THM-12 | The editor exports the theme package with a given name. The package is built and checked with the platform's own code; a package the validator would refuse is not exported, and its findings are shown (added 2026-11-18). | Must |
| THM-13 | An existing theme package can be opened in the editor and changed (added 2026-11-18). | Should |
| THM-14 | The work in the editor survives a reload of the page (added 2026-11-18). | Could |
| THM-15 | From one master colour, the accent, the editor suggests complete palettes for the seven colours of `theme.json` (and, when switched on, the four colours of the waiting card). Each suggestion keeps the master colour as the accent and reaches the validator's contrast in every pair; picking one fills the colours, and later edits stay (added 2026-11-18). | Should |
| THM-16 | A font of the theme can be scaled with `sizeAdjust` (50–200 %, default 100): the field is part of format version 2, the validator checks it, the app applies it as `size-adjust` of the font's `@font-face` rules, and the editor sets it with a live preview (added 2026-11-18). | Should |
| THM-17 | The soft buttons (the «normal» buttons), chips and tags, and the bars of the website and the phone's tab bar take their colour from the theme (the game's boxes do not, GAME-14): a tint of the accent over the surface (about 12 %, lowered until the text on it reaches the contrast of the validator). The theme format gets no new colour for it; without a theme the platform's grey and white stay (added 2026-11-18). | Should |

## 19.7.1 Theme Package Editor (decided 2026-11-18, epic 5.2)

Today a theme package is written by hand. The theme package editor is a standalone web tool that defines, previews and exports one. It is a development tool, like the game preview (MAP-18): it is not part of the app, its production bundles or its image.

- **Setup (THM-08).** A workspace `theme-editor`, started with `APP_ENV=dev npm run dev:theme-editor` on `http://localhost:5176`, bound to `127.0.0.1`. The Vite server refuses to start without `APP_ENV=dev`, and the workspace cannot be built for production. The parts that need Node run in a Vite plugin on the development server.
- **Style.** The editor's controls use the admin styles (`ui.css`: cards, fields, buttons, segments). Its texts are English, because it is a developer tool and not for guests. The screen is in the mocks (`theme-editor`).
- **Layout (THM-11).** On a wide screen the controls sit on the left in cards (Name, Colours, Contrast check, Waiting card, Fonts, Icons, Export) and the preview on the right. The window does not scroll: the header, the buttons and the findings stay at the top, and the two columns scroll on their own (decided 2026-11-18). On a narrow screen the layout is rearranged into the tabs «Edit» and «Preview»; the header with «Open package…», «New theme» and «Export» stays.
- **Colour assistant (THM-15, decided 2026-11-18).** The card Colours starts with the master colour, which is the accent (a picker and a `#rrggbb` field, and «Surprise me» for a random one). Below it, palette cards in the spirit of mycolor.space, but each one a complete mapping onto the colour keys: **Tint** (background and surface as light tints of the master hue), **Neutral** (grey tones), **Warm paper** (cream tones), **Cool** (blue-grey tones), **Soft complement** (tints of the complementary hue), **Analogous** (tints of the neighbouring hues) and **High contrast** (white and black). Each card shows its seven colours and a mark that every pair of the validator passes. The accent stays the master colour and `onAccent` is black or white, whichever reaches more contrast; text, muted and line are derived so that the three pairs of 19.7 reach 4.5 : 1 and `muted` reaches 4.5 : 1 on the background. A dark theme is not offered, because the status colours of the platform are made for light surfaces. Picking a card fills the seven colours (and the waiting card colours when «Own waiting card colours» is on); colours edited afterwards stay as they are, and nothing is recomputed later.
- **Colours (THM-09).** For each of the seven colours a colour picker and a `#rrggbb` field. The waiting card colours sit behind the switch «Own waiting card colours»; off means no `waiting` entry. The five contrast pairs of the validator are shown with their ratio and a pass or fail mark, updated live, with the same contrast function as the validator.
- **Fonts (THM-09, THM-16).** For each of body, heading and display: off, or a family name, a «Size adjust» in percent (50–200, default 100) and 1–4 font files, each with weight and style. «Size adjust» is a slider with a number field and shows its effect in the preview at once. WOFF2, OTF and TTF are accepted. OTF and TTF are converted to WOFF2 on the development server with `woff2-encoder` (MIT, Google's encoder compiled to WebAssembly, pinned; chosen 2026-11-18 over `ttf2woff2`, which compiles a native addon at install time, and checked with an OpenType font with CFF outlines), because the package holds WOFF2 only; the converted file goes through the validator's font check. Family, weight and style are suggested from the font file. At most 8 files in all and 2 MB each after conversion, as in 19.7.
- **Icons (THM-10).** One square image (PNG or JPEG) of at least 512 px is uploaded. The editor scales it to the four icon sizes in the browser and builds the maskable icon with the content inside the central 80 % on a chosen background colour. Each icon can be replaced by a PNG of its own; a wrong size is refused at once.
- **Preview (THM-11).** Sample elements built with the app's own stylesheets (`ui.css`, `waiting.css`) and its own `themeStyle()` and `fontFaceRules()`, not the real page components, so the editor needs no backend and does not break when a page changes: the start page (hero, welcome text, countdown card in the display font), a content page with Markdown, a form with a primary and a secondary button, the waiting card, and the icons on a phone home screen (the maskable icon in a circle and in a rounded square). Uploaded fonts load from object URLs. The preview follows every change at once.
- **Export (THM-12).** A field for the name (the manifest's `name`, 1–60 characters) and a button «Export». The development server builds the package with `backend/src/theme/build.ts` and checks it with `validate.ts`, and the browser downloads `<slug of the name>.tar.gz`. A package the validator would refuse is not exported; its findings are listed with the card each belongs to.
- **Open (THM-13).** An existing package is opened, validated and its fields, icons and fonts filled in. A refused package shows its findings and is not opened. Opening replaces the current draft. The icons of an opened package are icons of their own, because there is no source image to make them from.
- **Draft (THM-14).** The work is kept in the browser (IndexedDB) and survives a reload. «New theme» asks a second click and starts from the platform's default colours.

---

# 20. Installation and Operating Model

The first version uses a separate installation per event.

An event gets:
- Its own domain or subdomain.
- Its own database.
- Its own photos and uploads.
- Its own users and guests.
- Its own content.
- Its own maps and graphics.
- Its own configuration.

In the first version, one installation manages one event.

The codebase is the same for all installations.

## 20.1 Later Multi-Event Extension

Extending to several events within one installation is possible later but not part of the initial scope.

The architecture is already prepared for it:
- `eventId` in relevant data.
- Per-event permissions.
- Per-event content.
- Per-event memberships.
- Clear separation of data.

A later multi-tenant version could run several events within the same installation.

Strict data separation must then be guaranteed.

An event admin may manage only their own event. A platform admin can manage all events.

A global user account could later be assigned to several events, with different roles in each event.

## 20.2 Requirements (Sections 19 and 20)

| ID | Requirement | Prio |
|---|---|---|
| CFG-01 | The platform core is generic; an event is shaped only through configuration and content (name, theme, website content, maps, tilesets, sprites, NPCs, dialogues, objects, guest groups, unlock conditions, albums, schedule). All of it reaches the installation through the admin area, the theme package, the world package or the feature data (19.1.1), never through a code change or a file placed on the server. | Must |
| CFG-02 | A fresh installation starts without event data. The admin completes the setup (name, time zone, default language) in the admin area after the operator created the first admin with the CLI; until then guests see a "not set up yet" page. An invalid input is rejected with a clear error. | Must |
| CFG-03 | The features `minigames`, `snapshots`, `gallery`, `keepsakes`, `rsvp`, `treasureHunt` and `eventScreen` can be enabled or disabled per event; disabled features are unavailable in UI and API. | Must |
| CFG-04 | Each installation serves exactly one event with its own domain, database, uploads, users, content, maps and configuration; all installations share the same codebase. | Must |
| CFG-05 | Event settings (feature toggles, platform open, snapshot uploads open, keepsake uploads open) start with defaults and can be changed by the admin at runtime without a redeployment. | Must |
| CFG-06 | The admin can change the event's name, time zone and default language at any time after the setup; each change is audited. | Must |
| CFG-07 | The CLI command `zappaloo event seed-example` completes the setup of an empty installation with the example event (including example program items, menu options and an RSVP deadline) and refuses an installation that is already set up (dev and test only). | Must |

Multi-event operation in one installation (section 20.1) is out of scope for the first version (see section 30).

---

# 21. Hosting and Server Infrastructure

Hosting is **out of scope** for this project (decided 2026-11-04). The project delivers the application image and the deployment bundle (23.5); the operator provides and runs the host. This section lists what the bundle expects of a host.

## 21.1 Host Prerequisites

- Linux on x86-64 (`linux/amd64`) with Docker Engine and the Compose plugin, and a user that may run `docker`.
- **Prod:** a domain whose DNS record points to the host's public IP address (with dynamic DNS if that address changes), and ports 80 and 443 reachable from the internet, e.g. forwarded by the router. Let's Encrypt needs both.
- **Staging:** reachable in the operator's network; on the same machine as prod it uses other ports, e.g. 8080 and 8443 (23.4).
- The operator is responsible for everything around the host: hardware or virtual machine, network and its isolation, router, firewall, SSH access, DNS and dynamic DNS, operating system updates, and off-site storage of backups (22.2).

Resources depend mainly on the number of concurrent users and photo uploads. About 2 vCPU, 2–4 GB RAM (with swap) and 40 GB disk are a starting point; the load test (PERF-01) checks them on the production host. When the host is reached through a home connection, its upload bandwidth limits how fast photos are served at the event.

## 21.2 HTTPS

Caddy, part of the bundle, is the reverse proxy:
- Receives the HTTP and HTTPS requests and forwards them to the application.
- Obtains and renews certificates automatically: from Let's Encrypt for a public domain (prod), from its local CA for an IP address (staging, 23.4).
- Redirects HTTP to HTTPS, keeping a non-standard port.
- Passes long-lived Server-Sent Events connections through without buffering (17.1).
- Answers requests for any other host name with `421 Misdirected Request`.

## 21.3 Published Ports

The stack publishes only Caddy's HTTP and HTTPS ports, and on staging Mailpit's web UI. The application and the database are reachable only inside the stack.

---

# 22. Docker and Deployment

The application runs with Docker and Docker Compose, installed on the host by the operator (21.1). Docker Compose manages the containers of an environment: the application, Caddy as reverse proxy, and on staging Mailpit.

## 22.1 Persistent Data

Data that must survive a container restart or an update is stored outside the container file system.

This includes:
- SQLite database.
- Photos.
- Uploads.
- Imported maps and tilesets.
- Other persistent files.

This data is mounted through Docker volumes or suitable host directories.

## 22.2 Backups

The project provides the tools and the documentation for backups; scheduling them and storing them off the host are the operator's (decided 2026-11-04):

- `zappaloo backup` makes a consistent copy of the database while the application runs, and `zappaloo restore` puts one back (23.8).
- `deploy.sh` backs up the prod database before every deployment and restores it for a rollback (23.5, 23.7).
- A full backup of an environment and its scripted restore cover the database and the files (photos, uploads, imported maps and tilesets) in the data volume: `zappaloo backup --full` and `zappaloo restore --full` (23.8), one `.tar.gz` archive (decided 2026-11-10).
- The runbook (`infrastructure/deploy/README.md`) documents what to back up: the data volume, the `backups/` folder, `.env`, `secrets/`, and the event configuration.

Backups contain personal data: they are readable only by the operator and are deleted at shutdown together with all other personal data (SEC-08).

---

# 23. GitHub and CI/CD

The source code is managed in the GitHub repository `gravity981/zappaloo`. GitHub Actions builds, tests and releases the application. Images are pushed to the GitHub Container Registry (`ghcr.io/gravity981/zappaloo`).

The application is shipped as **one application image** (backend and built frontend) plus the official Caddy image. Every image contains its version and the commit it was built from, and the backend returns both at `GET /api/version`.

Production data and uploads must never be overwritten or deleted by a deployment. Before larger database changes, backups and suitable migrations are required.

## 23.1 Version Scheme

| Build | Built by | Artifact version (inside the image) | Image tags | Git tag |
|---|---|---|---|---|
| Pull request | `ci.yml` | `<last release>+build.<N>` | – (not pushed) | – |
| Push to `main` | `ci.yml` | `<last release>+build.<N>` | `<last release>_build.<N>`, `main` | – |
| Release candidate | `release-candidate.yml` | `<version>` | `<version>-rc.<M>` | `v<version>-rc.<M>` |
| Release | `promote.yml` (no build) | unchanged: `<version>` | adds `<version>`, `<major>.<minor>`, `<major>` | `v<version>` |
| Local build | `infrastructure/scripts/build-image.sh` | `<last release>+local.<short commit>` | `local` | – |

- `<last release>` is the highest tag `vX.Y.Z` without pre-release suffix reachable from the built commit (`git describe --tags --abbrev=0 --match 'v[0-9]*' --exclude '*-*'`), or `0.0.0` if none exists.
- `<N>` is the run number of `ci.yml` (`github.run_number`), which increases with every run and is never reused.
- Docker tags cannot contain `+`, so image tags use `_` in its place: version `1.1.0+build.57` → image tag `1.1.0_build.57`.
- Build-metadata versions sort equal to the release they are based on (SemVer ignores `+…` for precedence); they identify a build, not a release.
- All candidates of one version (`1.2.0-rc.1`, `1.2.0-rc.2`) contain the same version `1.2.0`. They are told apart by their commit, which every image also contains, and by their image tag and digest in the registry.

| Version step | When |
|---|---|
| MAJOR | Incompatible change: incompatible theme file format, removed features, migrations that need manual steps |
| MINOR | New features, backward-compatible additions |
| PATCH | Bug fixes only |

## 23.2 Branches and CI

- `main` is always releasable. Work happens on short-lived feature branches (one per epic, `feature/epic-<n>-<title>`, see backlog/README.md) and is merged into `main` through pull requests.
- No branch protection on `main` (single developer). CI runs on every pull request and push, and a release candidate is only built from a commit whose CI passed (23.3).
- Workflow **`ci.yml`** runs on every pull request and every push to `main` (layer 3 of the testing layers, test-strategy.md 8.3), and as a **full run** when another workflow calls it with `full` (the nightly run and a release candidate, layer 4):

| Step | Tools |
|---|---|
| Lint and format check | ESLint, Prettier |
| Type check | `tsc --noEmit` (frontend, backend, shared, scripts) |
| Unit, component and integration tests | Vitest |
| End-to-end tests | Playwright. A pull request or a push: in Chromium, the specs that `e2e/relevant.json` maps the changed files to (all of them for shared code or configuration, none for documents) and the tests tagged `@smoke` of the others. A full run: every test in Chromium, WebKit, desktop and mobile viewports |
| Requirement report | `npm run req-report` (section 3 of test-strategy.md); in a full run only, because a pull request does not run every test |
| Migration check | Drizzle migrations apply cleanly to an empty database and to a reference database of the latest release (DATA-04) |
| Determine version | `<last release>+build.<N>` (23.1) |
| Image build | Docker build with version and commit baked in; on `main` also pushed to the registry, after the end-to-end tests passed |

The end-to-end tests run in their own job, in parallel with the other checks, inside Playwright's official container image (`mcr.microsoft.com/playwright:v<version>-noble`, the version of `@playwright/test` in `package.json`). Browsers and their system packages come with the image, so nothing is installed at run time. The image job waits for both jobs.

Workflow **`nightly.yml`** (OPS-20) runs at 02:00 UTC and can be started by hand. A first job compares the commit of `main` with the commit of the last finished nightly run (a run that found nothing new counts) and skips the tests when they are the same, unless started by hand with `force`; the second job is `ci.yml` as a full run. GitHub e-mails a failed scheduled run.
| Image smoke test | Start the image, check `GET /api/version` returns the version determined above |

Images built from `main` are kept for 30 days; release candidates and releases are kept forever. The weekly workflow `cleanup-images.yml` deletes images whose only tags are build tags (`X.Y.Z_build.N`) and that are older than 30 days.

## 23.3 Release Workflow

```mermaid
flowchart LR
    A["main<br/>(CI green)"] -->|"Run 'Release candidate'<br/>input: 1.2.0"| B["build image, version 1.2.0<br/>image tag 1.2.0-rc.1<br/>git tag v1.2.0-rc.1<br/>GitHub pre-release"]
    B -->|deploy to staging,<br/>verify| C{OK?}
    C -->|no: fix on main| A2["main"] -->|"Run 'Release candidate'<br/>input: 1.2.0"| B2["build image, version 1.2.0<br/>image tag 1.2.0-rc.2<br/>git tag v1.2.0-rc.2<br/>GitHub pre-release"]
    B2 --> C
    C -->|"yes: Run 'Promote'<br/>input: v1.2.0-rc.N"| D["no build<br/>tag v1.2.0 on same commit<br/>image tag 1.2.0 added<br/>GitHub release"]
    D -->|deploy.sh prod 1.2.0| E[Production]
```

**Workflow `release-candidate.yml`** – started manually (`workflow_dispatch`) with input `version` (e.g. `1.2.0`):

1. Checks that it runs on `main`, that CI passed for this commit, that `version` is valid SemVer, that it is higher than the latest release, and that `v<version>` does not exist yet.
2. Determines the next candidate number M (one more than the highest existing `v<version>-rc.*` tag, starting at 1).
3. Runs the full test suite, including the end-to-end tests (it calls `ci.yml`).
4. Builds the image with version `<version>` baked in — without the `-rc.M` suffix — and runs the smoke test; prepares the deployment bundle (23.5), the assets and the release notes (23.3.1); then pushes the image with image tag `<version>-rc.M`.
5. Creates a GitHub **pre-release** with the bundle and the notes (`gh release create --target <commit> --prerelease`). This is the last step, and it makes the tag `v<version>-rc.M` on the commit: GitHub creates the tag when it publishes the release, after the assets are uploaded. A run that fails before has made no tag, so the next run takes the same number M (tags `v*` are never moved or deleted, OPS-12, so a tag could not be taken back); the image pushed by the failed run is overwritten by it.

**Workflow `promote.yml`** – started manually with input `candidate` (e.g. `v1.2.0-rc.2`):

1. Checks that the candidate tag and its image exist, that `v1.2.0` does not exist yet, and that there is no newer candidate for the same version (only the latest candidate can be promoted).
2. Creates and pushes the tag `v1.2.0` on the candidate's commit.
3. Adds the image tags `1.2.0`, `1.2` and `1` to the candidate's image without rebuilding it (`docker buildx imagetools create`). The image already contains version `1.2.0`.
4. Creates a GitHub **release** (not a pre-release, marked as latest) with the deployment bundle, built from the candidate's commit, and the release notes (23.3.1), which name the promoted candidate (`v1.2.0-rc.2`, commit).

**Rules**

- Tags matching `v*` are protected by a repository ruleset: only the release workflows can create them; nobody can move or delete them.
- Releases and candidates are immutable. A problem found in `1.2.0-rc.1` is fixed on `main` and released as `1.2.0-rc.2`. A problem found after `1.2.0` is released becomes `1.2.1`.
- Releases are always made from `main`; there are no release branches. Hotfixes follow the same flow with a patch version.
- The product releases in backlog/roadmap.md (Release 1, World pilot, Living-world pilot, Event-ready, After the event) are each shipped as such a release.

### 23.3.1 Release Notes

The notes of every release and pre-release are generated by `node scripts/release/cli.ts notes` (decided 2026-11-10, modelled on the `yap` project) and contain, in this order:

1. A line naming the image and, for a promotion, the promoted candidate and its commit.
2. **What's changed since <previous release>**: one line per commit since the previous release (the highest release below this version; before the first release, every commit), up to the commit the release is built from. Merge commits are skipped, so pull requests and direct commits count alike. Each commit is sorted by the start of its subject:
   - `feat:` / `Add` → **Added**; `fix:` / `Fix` → **Fixed**; Dependabot and `Bump …` → **Dependencies**; `change:` and everything else → **Changed**. An optional scope (`feat(rsvp):`) and the prefixes `step 1f - ` and `change:` are dropped.
   - `chore:`, `docs:`, `test:`, `ci:`, `build:` and a bare `step 1d` are housekeeping and left out.
   - Each line ends with the abbreviated commit hash; the section ends with a link to the comparison with the previous release.
3. **First installation** and **Update** commands, copy-and-paste, for the environment of the release: prod for a release, staging for a candidate (23.5).

Commit subjects are therefore written for the people who use the application (documented in CLAUDE.md).

## 23.4 Environments

| Environment | Runs | Data | Purpose |
|---|---|---|---|
| dev | devcontainer, from source | volume `zappaloo-data-dev` | Development |
| staging | a host in the operator's network, not reachable from the internet; Compose project `zappaloo-staging`, `https://<LAN IP address>` with a certificate from Caddy's local CA; on the same machine as prod on other ports (e.g. 8080/8443) | volume `zappaloo-data-staging`, replaced by a restore of a prod backup (database and files) provided by the operator, deleted after verification | Verify a release candidate, including migrations on real data; real-device tests on the LAN |
| prod | the operator's host (21.1), Compose project `zappaloo`, `https://<domain>` on ports 80/443 | volume `zappaloo-data-prod` | Production |

- Staging and prod use the same Compose file (application and Caddy); only `.env` differs: host name, certificate source, image tag, volume, `APP_ENV` and mail settings. Staging therefore also tests the Caddy configuration.
- Staging is not reachable from the internet. It runs only while a candidate is verified. Afterwards its containers are stopped and its volume, which holds a copy of real guest data, is deleted.
- Staging never sends email to real recipients: its outgoing mail is caught by a Mailpit container in the staging project (Compose profile `mailpit`), whose web UI is reachable on port 8025 of the LAN server.
- Staging uses HTTPS with a certificate from Caddy's internal CA (`tls internal`), since Let's Encrypt cannot reach the LAN. Test devices accept the browser's certificate warning once per device; installing Caddy's root certificate is optional (decided 2026-11-04: simpler than a public certificate via DNS challenge, at the cost of the warning). Because browsers send no server name (SNI) when opening an IP address, Caddy is configured with `default_sni` set to the site address. Requests for any other host name (e.g. a wrong `SITE_ADDRESS`) get `421 Misdirected Request` with a message naming the expected address, instead of Caddy's default empty page. Let's Encrypt itself (OPS-02) is only checked on prod.
- Images are built for `linux/amd64` only (21.1).

## 23.5 Deployment

Each GitHub release and pre-release has a **deployment bundle** attached, one archive `zappaloo-<tag>-deploy.tar.gz` (decided 2026-11-10) with the folder `zappaloo-<tag>-deploy/` holding `compose.yaml`, `deploy.sh` (executable) and `.env.example`. A promotion packs the files of the candidate's commit. The environment's directory is created and updated by unpacking the archive into it with `tar -xz --strip-components=1`; as the bundle has no other files, an update leaves `.env`, `secrets/` and `backups/` alone. The exact commands are in the release notes (23.3.1). The Caddy configuration is part of `compose.yaml` (an inline Compose config), so the bundle needs no further files and no bind-mounted configuration.

On each server, the environment has its own directory with the bundle files and:

- `.env`: `IMAGE_TAG` and `APP_VERSION_SUFFIX` (23.6, maintained by `deploy.sh`), `APP_ENV`, `COMPOSE_PROJECT_NAME`, `DATA_VOLUME`, `SITE_ADDRESS` (`<domain>` for prod, the LAN IP address for staging), `TLS_MODE` (the contact email for Let's Encrypt on prod, `internal` for staging), `HTTP_PORT`/`HTTPS_PORT` (default 80/443), and mail settings with `COMPOSE_PROFILES=mailpit` on staging.
- `backups/`: pre-deploy database backups, a fixed folder in the environment's directory (it can be a symlink to another disk). `deploy.sh` streams backups out of the container and back in for a restore through the Docker CLI, so they belong to the user running `deploy.sh`, have mode 600 (they contain personal data), and the stack needs no bind mount.
- `caddy-data` volume: Caddy's certificates and, on staging, its local CA. It is kept across deployments, so test devices keep trusting the same root certificate.
- `secrets/session_secret`: the secret that signs session cookies, mode 600, created by `deploy.sh` on the first deployment. `deploy.sh` passes it to Compose as an environment-sourced secret, so it is never written to `.env`; the app reads it from `/run/secrets/session_secret`. `secrets/smtp_password` (mode 600, optional): the password of the SMTP login, placed there by the operator; `deploy.sh` passes it the same way, the app reads it from `/run/secrets/smtp_password` (empty without the file), and `deploy.sh` refuses `SMTP_USER` in `.env` without it. Other secrets (backup credentials) are placed in `secrets/` by the operator.
- `ghcr-token` (optional): a read-only registry token (`read:packages`), only needed if the image is private; the user is `GHCR_USER` in `.env`, and `deploy.sh` stops with a clear message if the token exists without it.

`deploy.sh <staging|prod> <image tag>`:

1. Pulls the image. If `ghcr-token` exists, it logs in to `ghcr.io` with it first.
2. Creates the secret file if it does not exist yet. **prod:** creates a consistent backup of the database in `backups/` with the CLI command `backup` (23.8), named with timestamp and the running version. **staging:** replaces the staging data volume with a restore of the latest full backup (OPS-05, OPS-13): the newest `*.tar.gz` in `backups/`, which the operator copies there from the off-site storage (decided 2026-11-10). `--no-restore` keeps the current data. Because the backup holds real guest data, `deploy.sh` refuses to restore it unless the mail is caught (`COMPOSE_PROFILES` contains `mailpit` and `SMTP_HOST=mailpit`). If no full backup exists yet (backups not set up, or no prod release so far), it warns and continues with the existing staging data, or with an empty data volume on the first deployment. Deploying to staging never requires a prod release or a backup.
3. Sets `IMAGE_TAG=<image tag>` and `APP_VERSION_SUFFIX` in `.env` (never `latest`) and runs `docker compose pull` and `docker compose up -d`. Compose does not notice a changed inline config, so `deploy.sh` labels the Caddy container with a fingerprint of `compose.yaml`, `SITE_ADDRESS` and `TLS_MODE`; when it changes, Caddy is recreated with the new configuration.
4. The application applies database migrations on startup (DATA-04); if they fail, it does not start. On an empty data volume, the migrations create a new database.
5. Reads the version from the image label (`docker inspect`) and waits until `GET /api/health` reports healthy with that same version (plus `-rc.N` for a release candidate, 23.6). If not, it stops and prints the rollback command (23.7).

Only release image tags (`X.Y.Z`) can be deployed to prod; staging accepts any image tag. `deploy.sh --no-pull` deploys an image that exists only locally (deployment tests, local builds); `DEPLOY_HEALTH_TIMEOUT` sets how long step 5 waits (default 90 seconds).

`deploy.sh staging --teardown` ends a verification: it stops the staging containers and deletes the staging data volume, after confirmation (`--yes` skips the question). Caddy's volumes stay, so test devices keep trusting the local CA. It refuses to run for prod (decided 2026-11-10).

Deployments are started manually with `deploy.sh` on the host (OPS-07 withdrawn).

## 23.6 Version Information

The version is part of the image and is set exactly once, at build time:

- The build passes the version as build argument `APP_VERSION` and the commit as `APP_COMMIT`. The Dockerfile stores both as environment variables in the image, writes the version to `/app/VERSION`, and sets the OCI labels `org.opencontainers.image.version` (version) and `org.opencontainers.image.revision` (commit).
- The frontend is built inside the same image build and gets the same version compiled in (Vite `define`), so backend and frontend of one image always report the same version.
- The deployment never sets or overrides `APP_VERSION`; the Compose file only selects the image (`image: ghcr.io/gravity981/zappaloo:${IMAGE_TAG}`).
- Only a pre-release suffix can be configured: if the image tag is `<version>-rc.N`, `deploy.sh` writes `APP_VERSION_SUFFIX=rc.N` to `.env` (empty for every other tag), and the backend reports `<version>-rc.N`. A promoted release is deployed with tag `<version>` and reports exactly its version.
- The backend returns version and commit at `GET /api/version` and includes the version in `GET /api/health`. The website footer shows the frontend's compiled-in version, or the server's if that only adds `-rc.N`.
- `docker inspect` shows version and commit from the labels without starting the container.
- Running from source in dev (no image) reports `<last release>+dev`, determined from git at startup.

## 23.7 Rollback

`deploy.sh prod <previous image tag> --restore <backup>` selects the previous image and restores the database backup taken before the failed deployment, with the CLI command `restore` while the application is stopped. Migrations only move forward, so a rollback always goes together with that database backup. Data entered between the deployment and the rollback is lost, which is why the health check runs right after deploying.

## 23.8 Command-Line Interface

The application image contains a command-line interface `zappaloo` for operating tasks. It runs inside the application container of any environment, on the prod host as well as on staging:

```sh
docker compose exec app zappaloo version                          # version and commit
docker compose exec app zappaloo migrate                          # apply pending migrations
docker compose exec -T app zappaloo backup - > backups/<file>.db  # consistent backup while the app runs
docker compose run --rm --no-deps -T app zappaloo restore - --force < backups/<file>.db   # app stopped
docker compose exec -T app zappaloo backup --full - > backups/<file>.tar.gz              # database and files
docker compose run --rm --no-deps -T app zappaloo restore --full - --force < backups/<file>.tar.gz   # app stopped
docker compose exec app zappaloo event show                       # the event with its features and settings
docker compose exec app zappaloo event feature <name> on|off      # feature toggle, audited (CFG-03, CFG-05)
docker compose exec app zappaloo event setting <name> on|off      # platformOpen, snapshotUploadsOpen, keepsakeUploadsOpen
docker compose exec app zappaloo event seed-example               # dev and test: set up an empty installation with the example event
docker compose exec app zappaloo create-admin USERNAME [--vip]    # admin account, prints a setup link
docker compose exec app zappaloo reset-password USERNAME          # prints a one-time reset link
docker run --rm -v "$PWD:/work" ghcr.io/gravity981/zappaloo:<version> zappaloo validate /work/<package>.tar.gz   # check a theme or world package (19.7, 14.4)
```

In dev, the same commands run from source with `npm run cli -- <command>`.

- `backup` uses SQLite's online backup, so the application keeps running. Without `--full` it covers the database only.
- `backup --full` writes one `.tar.gz` archive with a consistent database copy (`zappaloo.db`) and the files directories `uploads/`, `maps/` and `events/` (theme and static graphics, 19.2); `restore --full` replaces the database and the directories with the archive's content, with the same safeguards as `restore` (application stopped, `--force`). It first unpacks the archive next to the data and checks it (only these entries, no links, an intact database); an invalid archive leaves the data untouched (decided 2026-11-10). An archive without `events/` (made before stage 2) leaves the installation's `events/` as it is.
- `backup` and `restore` take a file name inside the container or `-` for standard output and input; with `-` the backup is streamed to or from the host, which is how `deploy.sh` uses them.
- `restore` refuses to run while the application is running and asks for `--force` before it overwrites the database. The restored database is migrated on the next start.
- `create-admin` and `reset-password` never take a password on the command line; they print a one-time link instead, so no password ends up in the shell history.
- Commands print a clear error and exit non-zero on failure, so `deploy.sh` can rely on them.
- `event show`, `event feature` and `event setting` read and change the event's feature toggles and settings in the database; every change is written to the audit log with the actor `cli` (19.3.1). Before the setup is complete they refuse with the message that the event is not set up yet; `event seed-example` sets it up.
- `create-admin USERNAME [--vip]` and `reset-password USERNAME` print the one-time link (7.1.1) with its expiry; both need the event to exist (the application must have been started once) and are written to the audit log with the actor `cli`.
- `validate <file>` checks a theme or world package with the platform's validator and prints every finding with its file and reason; `--json` prints them as JSON. It exits with 0 when the package would be accepted (warnings may be printed) and with 1 when it would be refused. It reads no database and no data folder, so it runs in a plain container of the image, also in the CI of the project that makes the package (decided 2026-11-14, THM-07, MAP-17).
- Each command is built together with its feature: `version` and `migrate` in step 1b, `backup` and `restore` in step 1d, `create-admin` and `reset-password` in step 2b.

## 23.9 Requirements (Sections 21–23)

| ID | Requirement | Prio |
|---|---|---|
| OPS-01 | The application runs with Docker Compose; Caddy is the reverse proxy in front of the application containers. | Must |
| OPS-02 | Deployed with a public domain, the bundle serves all traffic over HTTPS with Let's Encrypt certificates that Caddy obtains and renews automatically, and redirects HTTP to HTTPS; live update connections work through the proxy (21.2). | Must |
| OPS-03 | The stack publishes only Caddy's HTTP and HTTPS ports, and on staging Mailpit's web UI; the application and database ports are never published. Firewall, SSH and network are the operator's (21.1, 21.3). | Must |
| OPS-04 | Persistent data (database, photos, uploads, imported maps and tilesets) lives outside the container file system and survives container restarts, updates and deployments unchanged. | Must |
| OPS-05 | The project provides the tools and documentation to back up and restore an installation: a consistent database backup while running, a full backup and scripted restore of database and files, and a runbook listing everything to back up; scheduling and off-site storage are the operator's (22.2). | Must |
| OPS-06 | On every pull request and every push to `main`, GitHub Actions runs the lint, format, TypeScript and migration checks, the build, all unit, component and integration tests, and, in Chromium, the end-to-end tests that the changed files call for plus a smoke set (layer 3, test-strategy.md 8.3). The requirement report runs in the full runs (OPS-20, OPS-10) (changed 2026-11-20, epic 6.1). | Must |
| OPS-07 | ~~After successful checks, GitHub Actions deploys to the VPS and verifies the deployment status.~~ (withdrawn: hosting is out of scope; deployments stay manual with `deploy.sh`, see 21) | – |
| OPS-08 | Every build carries a version according to the version scheme (23.1), baked into the image once at build time together with the commit (23.6); `GET /api/version` returns both, `GET /api/health` and the website footer show the version, and CI checks the version with a smoke test of the built image. | Must |
| OPS-09 | ~~`main` is protected: changes reach it only through a pull request with a passing CI workflow.~~ (withdrawn: single developer, no branch protection needed; release candidates still require a passing CI run, see OPS-10) | – |
| OPS-10 | A release candidate is built from `main` by a manually started workflow after the full test suite passed, pushed with image tag `<version>-rc.<M>`, tagged `v<version>-rc.<M>` and published as a GitHub pre-release with the deployment bundle (23.3). The tag is made last, by publishing the pre-release, so a run that fails does not use up the candidate number (changed 2026-11-20, epic 6.1). | Must |
| OPS-11 | Only the latest candidate of a version can be promoted to a release; promotion does not rebuild, adds the tag `v<version>` and the image tags `<version>`, `<major>.<minor>`, `<major>`, and creates a GitHub release (23.3). | Must |
| OPS-12 | Tags `v*` can't be moved or deleted (repository tag ruleset); they are created only by the release workflows, which never reuse an existing tag. | Must |
| OPS-13 | A staging environment, not reachable from the internet, verifies release candidates against a restore of a prod backup provided by the operator; it runs only during verification, its data is deleted afterwards, and it never sends email to real recipients (23.4). | Must |
| OPS-14 | Images that only carry build tags are deleted after 30 days; release candidates and releases are kept. | Should |
| OPS-15 | `deploy.sh` deploys a given image tag to staging or prod (prod: release tags only), backs up the prod database before deploying, and reports success only when `GET /api/health` is healthy with the expected version; staging can be deployed without any prod release or backup, starting with an empty database (23.5). | Must |
| OPS-16 | A failed prod deployment can be rolled back to the previous image together with the database backup taken before it (23.7). | Must |
| OPS-17 | The application image contains a command-line interface that runs inside the application container in every environment, with the commands `version` and `migrate` (23.8). | Must |
| OPS-18 | The CLI commands `backup` (consistent database backup while the application runs) and `restore` (only while the application is stopped, confirmed with `--force`) are available and used by `deploy.sh` (23.8). | Must |
| OPS-19 | The notes of every release and pre-release list what changed since the previous release, built from the commit messages (Added, Fixed, Changed, Dependencies; housekeeping left out), and the commands to install and to update the environment from the release's deployment bundle, one `.tar.gz` archive (23.3.1, 23.5). | Must |
| OPS-20 | A scheduled workflow runs every night on `main`, only when `main` has changed since its last run, the full test suite: all unit tests, all end-to-end tests in every browser, the deployment test and the requirement report (layer 4, test-strategy.md 8.4). A release candidate runs the same full suite (added 2026-11-20, epic 6.1). | Should |

---

# 24. Security and Privacy

Security must be considered from the start.

Key measures:

- Secure password hashes.
- Server-side sessions.
- Secure session cookies.
- HTTPS for all public connections.
- CSRF protection where needed.
- Rate limiting.
- Server-side permission checks.
- Input validation.
- Protection against unauthorised file uploads.
- Secure storage of invitation tokens.
- Audit logs for administrative actions.
- Regular backups.
- Restriction of public server ports.

The platform follows the Swiss Federal Act on Data Protection (FADP / revDSG):

- Only personal data needed for operation is stored.
- A privacy notice is reachable from every page, also without sign-in.
- **Privacy notice page** (decided 2026-11-11): public page `/datenschutz`, linked from every page (login, invitation, waiting page, RSVP, website, admin area). The platform ships a German default text (which data is kept and why, allergies as health data, who sees what, deletion at shutdown); the admin edits it as Markdown in Einstellungen.
- Users can delete their own account and content at any time (ACC-12).
- The whole site is excluded from search engines.
- Website content written in Markdown is sanitised before rendering.
- Allergies and dietary requirements are health data, which the FADP treats as particularly sensitive. Only admins see them, the privacy notice names them, and they are deleted at shutdown.

**Shutdown and deletion.** The platform runs only for a limited time after the event. When the admin plans to shut it down:

1. The admin sets a shutdown date.
2. The platform emails all users that they can view the content until that date.
3. The admin can export all contributions for the hosts.
4. On the shutdown date all personal data (accounts, profile photos and greetings, accompanying persons, RSVPs, seating plan, contributions, minigame results, treasure hunt finds, audit logs) is deleted automatically.

The concrete privacy notice and the legal review are required before production use.

## 24.1 Requirements

Measures already covered elsewhere (password hashing ACC-06, sessions ACC-05, HTTPS OPS-02, permission checks ACS-07, token storage INV-02, audit log DATA-03, backups OPS-05, ports OPS-03) are not repeated here.

| ID | Requirement | Prio |
|---|---|---|
| SEC-01 | State-changing requests that rely on cookie authentication are protected against CSRF. | Must |
| SEC-02 | Login, password reset, invitation redemption and contribution upload are rate-limited. | Must |
| SEC-03 | All API inputs are validated on the server against a schema; invalid input is rejected. | Must |
| SEC-04 | Only personal data needed for operation is stored (Swiss FADP / revDSG). | Must |
| SEC-05 | Markdown content is sanitised before rendering; raw HTML and scripts are not executed. | Must |
| SEC-06 | An admin can export all contributions with their metadata (e.g. as a ZIP archive). | Must |
| SEC-07 | An admin can set a shutdown date; the platform then emails all users that the content is available until that date. | Must |
| SEC-08 | On the shutdown date, all personal data (accounts, profile photos and greetings, accompanying persons, RSVPs, seating plan, contributions, minigame results, treasure hunt finds, audit logs) is deleted automatically. | Must |
| SEC-09 | A privacy notice is reachable from every page, also without sign-in. | Must |
| SEC-10 | The whole site is excluded from search engine indexing (`robots.txt` disallowing all, and an `X-Robots-Tag: noindex` header on every response). | Must |
| SEC-11 | Allergies and dietary requirements, and the RSVP's "Anmerkungen" (RSVP-20, added 2026-11-18), are visible only to admins (not to staff or other guests), are named in the privacy notice, and are deleted at shutdown. | Must |
| SEC-12 | Setting a password with a one-time link (the admin's reset link ACC-10, the CLI's ACC-15, the emailed link ACC-03, a setup link ACC-20) clears the account's login lockout of SEC-02, so the guest can log in with the new password at once; the lockout per IP address stays (added 2026-12-11, epic 7.2, decision 3). | Must |

The privacy policy and legal review are an organisational precondition for production use, not a software requirement; they are tracked in [test-strategy.md](test-strategy.md) under "Release checklist".

---

# 25. Performance, Scaling and Tests

The platform is initially designed for a single event with a manageable number of guests.

A load test must be carried out before a production event.

About 50 concurrent users (website and game) is a sensible first test value.

This is not a guaranteed capacity. Actual capacity depends among other things on:
- Number of concurrent users.
- Number of concurrent photo uploads.
- Server resources.

## 25.1 Performance Measures

- Load assets efficiently.
- Compress images.
- Create previews.
- Process images in a background worker queue.
- Avoid unnecessary API calls.
- Optimise database queries.
- Check permissions efficiently on the server.

## 25.2 Test Areas

Before the event the following areas in particular must be tested:

**Website**
- Responsive layout.
- Navigation.
- Content.
- Login and invitation redemption.
- RSVP.

**Game world**
- Guided first sign-in and loading time on phones.
- Movement.
- Collisions.
- Map changes.
- Interactions.
- Wandering figures and speech bubbles.

**Minigames**
- Start and return to the game world.
- Passing user data.
- Submitting results.
- Server-side validation.
- Storing highscores.
- Showing leaderboards.

**User management**
- Invitation codes.
- Accompanying persons.
- VIP assignment.
- Role combinations.
- Role revocation.
- Access control.

**Contributions**
- QR code and upload links.
- Smartphone camera.
- Snapshots and keepsakes.
- Image processing.
- Swipe moderation.
- Gallery release and keepsake book.
- Event screen.

**Infrastructure**
- HTTPS.
- Live updates.
- Container restart.
- Backups.
- Restore.
- Load tests.

How these areas are tested is defined in [test-strategy.md](test-strategy.md).

## 25.3 Requirements

| ID | Requirement | Prio |
|---|---|---|
| PERF-01 | On the production host, the system serves at least 50 concurrent users (website and game) and a burst of concurrent photo uploads at the venue without noticeable slowdown, verified by a load test before the production event. | Must |
| PERF-02 | ~~Only the game state needed by clients is synchronised, per room.~~ (withdrawn: no multiplayer state) | – |
| PERF-03 | Images are delivered as compressed versions and thumbnails rather than originals where possible. | Should |
| PERF-04 | On a current smartphone over 4G, the first map is playable within 5 seconds after sign-in; other maps load in the background. | Must |
| PERF-05 | With 100 guests who accepted the RSVP and have a figure, all of them wandering in the game world, the game stays smooth on the supported phones and the server answers the game's requests of many guests at once within the thresholds decided in the refinement of epic 8 (frame rate, response times), verified by a load test on a test installation before the Opening (added 2026-12-02, epic 8). | Must |

---

# 26. Proposed Project Structure

A possible repository structure:

```text
zappaloo/
  frontend/
    src/
      app/
      pages/
      components/
      game/
      auth/
      admin/
      contributions/
      minigames/
      services/
      styles/

  backend/
    src/
      auth/
      users/
      events/
      memberships/
      roles/
      invitations/
      avatars/
      permissions/
      features/
      contributions/
      moderation/
      albums/
      content/
      minigames/
      game-results/
      admin/
      database/
      services/
      api/

  shared/
    types/
    schemas/
    events/

  # the event's theme and static graphics live in the data volume: $DATA_DIR/events/event1/ (19.2)

  infrastructure/
    docker/
    caddy/
    scripts/
    backups/

  spec/
  docs/
    api/
    conventions/

  docker-compose.yml
  README.md
```

The structure is a proposal and may be adapted during development.

What matters is a clear separation between:
- Frontend.
- Backend.
- Shared types and data structures.
- Event-specific content.
- Infrastructure.
- Specification and documentation.

---

# 27. Summary of Architecture Decisions

| Area | Decision |
|---|---|
| Product | Zappaloo |
| Claim | Tiny world. Big moments. |
| Platform | Interactive pixel-art game world + classic website |
| Access | Browser, no native app |
| Frontend | React + TypeScript + Vite |
| Routing | React Router |
| Game engine | Phaser 4 |
| Map editor | Tiled |
| Backend | Node.js + TypeScript; code shared with the frontend in `shared/` (15.1) |
| Multiplayer | None; attending guests appear as wandering figures |
| Database | SQLite |
| Opening | Invitation and RSVP work early behind a teaser waiting page (door ajar, texts by RSVP status, "door is open" email); the admin opens the platform and, separately, snapshot and keepsake uploads |
| Entry point | Once open, sign-in lands in the game; guided first sign-in; button bar; website one click away |
| Movement | Smooth, all directions; arrow keys on desktop, tap-to-move on touch devices; a held mouse button steers toward the pointer, a long tap or drag on touch shows a joystick |
| Collisions | With the map only |
| Minigames | Imported packages, one per game, run full screen in a sandboxed frame (changed 2026-12-10) |
| Minigame communication | Platform SDK over `postMessage`; the app calls the central minigame API |
| Results | Stored centrally by Zappaloo |
| Highscores | Centrally managed leaderboards |
| Roles | VIP (every guest), Staff, Admin |
| Role model | Three fixed, combinable roles; guest groups for subsets of guests |
| Staff extra rights | Fixed capabilities as toggles |
| VIP invitations | Personal single-use codes; VIPs request accompanying persons without an account |
| VIP assignment | Invitation code or direct admin promotion |
| Access | Sign-in required everywhere, except login, invitation, privacy notice and upload links |
| Self-registration | None; accounts only via invitation or admin |
| Photos | QR code upload, anonymous via upload link or signed in; worker queue for processing |
| Contributions | Compose photo and/or text, then "Upload snapshot" (needs a photo; gallery and photo wall) or "Upload keepsake" (keepsake page and printable keepsake book); shared upload links, pipeline and moderation |
| Moderation | One queue for all contributions; swipe right/left; nothing shown without approval |
| RSVP | Per program item, with accompanying persons (no own account, requested by the VIP), menu and allergies; CSV export |
| Guest presence | Attending guests wander around the maps, one map per guest; speech bubble with name, photo, greeting and "How I know the couple" |
| Treasure hunt | QR codes hidden at the venue unlock collectibles; ranking |
| Event screen | Projector page: photo wall, live leaderboards, hunt ranking; read-only link |
| Maps | Drawn in Tiled incl. portal targets; imported at runtime as one world package via the world importer |
| Website content | Edited in the browser as Markdown; structured schedule with "now / next" on the event day |
| Language | German, i18n from the start, content with language keys |
| Email | SMTP, Infomaniak mail first |
| Privacy | Swiss FADP; shutdown notice, export, then deletion; no search indexing |
| Gallery | Scheduled or manual release |
| Installation | One separate installation per event |
| Reuse | One generic codebase with event configurations |
| Hosting | Out of scope: the operator's host (x86-64 Linux with Docker, section 21); the project ships the image and the deployment bundle |
| Web server | Caddy |
| Containers | Docker Engine + Docker Compose |
| CI/CD | GitHub Actions |
| Tests | Vitest (unit/integration) + Playwright (E2E) |
| Data storage | SQLite and persistent file storage |
| Scaling | Initially one event per installation |

---

# 28. Development Strategy and Order of Work

Implementation proceeds in stages. The system is deployed to staging from the first stage on, so that infrastructure problems (TLS, volumes) show up early. Admin functions are built in each stage together with their topic, not in a separate admin stage.

The concrete steps of each stage are agreed before the stage starts (see CLAUDE.md).

The spec is approved (2026-11-04). The epics (formerly stages), their stories (formerly steps) and their reports are in the [backlog](backlog/README.md), ordered by the [roadmap](backlog/roadmap.md).

## Release 1 (early): Invitations and RSVP — Stages 1–3.5

Invitations and RSVP must work early. Stages 1–3.5 therefore form Release 1, which goes into production with real guest data while the platform is still closed (10.4). Because real personal data is collected from then on, backups, the privacy notice and the protection of health data are part of Release 1.

## Stage 1 – Walking Skeleton and Deployment

- Monorepo with `frontend`, `backend`, `shared`.
- React, TypeScript, Vite; Phaser integrated; Node.js backend.
- SQLite with versioned migrations.
- i18n framework set up.
- Docker Compose with Caddy; deployed to staging with HTTPS.
- GitHub Actions: tests, type checks, builds, requirement report; versioned images in the GitHub Container Registry; release candidates, promotion, `deploy.sh` with rollback, a staging environment on the LAN, and a command-line interface (section 23).
- Off-site backups and restore drill.

Requirements: OPS-01–06, OPS-08–18, DATA-01, DATA-04, LANG-01, SEC-03, SEC-10.

## Stage 2 – Accounts, Roles and Access

- Login, sessions, email via SMTP, verification, password reset.
- Roles `vip`, `staff`, `admin`, staff capabilities, guest groups.
- Invitations with printable export.
- Event settings, access conditions, sign-in everywhere, server-side enforcement.
- Event setup in the admin area instead of an event folder (step 2i).
- Admin pages for users, roles, invitations, groups and settings (step 2h; manual releases come with the first feature that stores access conditions).

Requirements: ACC (except ACC-16), ROLE, INV, ACS (except ACS-04, ACS-10–14), GRP, CFG-02, CFG-03, CFG-05, CFG-06, CFG-07, DATA-02, DATA-03, SEC-01, SEC-02.

## Stage 3 – RSVP and Waiting Page

- RSVP with program items, accompanying persons, deadline, overview, CSV export, reminders.
- Closed platform with teaser waiting page (door scene, texts by RSVP status, optional countdown); admin switch to open it, with "the door is open" email, and to close it again.
- Privacy notice; allergy data visible only to admins.

Requirements: RSVP, ACS-10–14, ACC-16, SEC-05, SEC-09, SEC-11, DATA-05.

## Stage 3.5 – Installable App (completes Release 1)

- Web app manifest and per-event icons in the data volume (19.5).
- Page head tags for iOS and Android, safe areas and a way back on every page for the standalone mode.
- Install hint for guests in the mobile browser.
- Footer with an admin-editable copyright line, the AGPL-3.0 sentence and links to the source and the license text (19.6).
- Device check on iOS and Android, then the Release 1 go-live.

Requirements: PWA, LIC.

## Stage 3.9 – Findings from the Release 1 Pilot

Added 2026-11-12 after running v1.0.2 on prod. Delivered to prod as updates of Release 1.

- Fixes: Anmeldungen moves sideways on phones, "Eingeladen zu" chips missing for new accounts with several roles, "·" between Datenschutz and Version.
- "Program item" (Programmpunkt) instead of "event part" (Teil) everywhere.
- One RSVP answer for all program items (setting), companion approval as a setting, "Begleitperson hinzufügen".
- Account states (active, inactive, blocked), an inactive account per invitation so every invited person is on the guest list; merging on redemption; revoking removes a never-activated guest; admins delete accounts; a guest's own deletion keeps the guest-list entry; invitation cleanup; "Konto anlegen" with program items.
- Person types (adult, child), an optional menu for children, totals by type.

Requirements: ACC-17 – ACC-20, INV-20, INV-21, RSVP-11 – RSVP-15 (RSVP-01, RSVP-08 – RSVP-10 reworded).

## Stage 4 – Content and Website

- Content model with language keys: pages, images, places (6.2).
- Website pages, responsive layout, Markdown editing. The start page with its fixed layout, hero image and countdown card (5.6).
- Program items as the schedule, with "now / next".
- Theme package: app icons, colours and fonts, imported by the admin (19.7).

Requirements: CNT, WEB (except WEB-05, WEB-06, WEB-08), LANG-02, CFG-01, CFG-04, THM. SEC-05 was delivered with the privacy notice in stage 3.

## Stage 5 – Game World and World Importer

- World importer: the whole world as one package (maps, tilesets, objects, door scene, avatar editor figures).
- Smooth movement with map collisions, arrow keys, tap-to-move, and hold to steer (mouse pointer, touch joystick).
- Interactive objects, portals, website overlays, avatars and avatar editor.
- Landing in the game, guided first entry, button bar at the top, clickable objects that sparkle.
- Admin view "Erlebniswelt": actions of the clickable objects per map.

Requirements: GAME, MAP, AVA (except AVA-04). PERF-04 moved to stage 9 (step 9c), now stage 8 (story 8a). WEB-08 was withdrawn on 2026-11-14.

## Stage 6 – Living World

- Wandering figures of attending guests, one map per guest.
- Profile photo, greeting, "How I know the couple" and speech bubble.
- Seating plan and table finder with tablemates.

Requirements: PRES, AVA-04.

**Renumbered on 2026-12-02** (a one-time exception to the rule that numbers are not changed, decided by the project owner; backlog/roadmap.md has the table): the stages after 6.4 follow the order of the releases. Until then stage 7 was the contributions, 8 the minigames with the treasure hunt, 9 the event readiness and 10 the time after the event.

## Stage 7 – Minigame Platform

Refined 2026-12-10 (section 4): minigames are imported packages made by the world project.
- The package format and its validator, the platform SDK with the game preview as harness: the contract for the world project.
- The admin page "Minispiele": import, list, "Aktiv" switch, test play.
- Running a minigame full screen (the world torn down and rebuilt at the player's place), attempts, results and their checks.

## Stage 7.1 – Minigame Progress and Highscores

- Saved progress, leaderboards in the game and on the website's page "Spiele & Ranglisten", the achievement trigger "minigame completed".

The treasure hunt is stage 10 (split on 2026-12-02). The couple quiz is not part of the platform, and the minigames have no leaderboard on the event screen (decided 2026-12-10). With stage 8, the minigames complete the Opening release.

Requirements: MG, WEB-05.

## Stage 8 – Opening Readiness

- Loading time of the game on a throttled 4G profile (moved from stage 5 to the event readiness on 2026-11-17, and to this stage on 2026-12-02).
- Load test of the game with 100 guests who accepted the RSVP and appear as wandering figures, on the phone and on the server.

Completes the Opening release, with which the admin opens the platform to the guests (10.4).

Requirements: PERF-04, PERF-05.

## Stage 9 – Contributions and Event Screen

- QR upload, upload links, admin switches for snapshot and keepsake uploads, worker queue, HEIC handling, albums.
- Snapshots with captions; keepsake page and printable keepsake book.
- Moderation queue with swipe view, gallery release.
- Event screen with photo wall and read-only screen link, and the live leaderboard of the minigames (SCR-05, moved from the minigames on 2026-12-02).

Built after the Opening, for the Event-ready release (decided 2026-12-02).

Requirements: PHO, MOD, ACS-04, SCR-01, SCR-02, SCR-04, SCR-05, SCR-07, WEB-06, PERF-03.

## Stage 10 – Treasure Hunt

- Treasure hunt with QR codes, collectibles and ranking (split from the minigames on 2026-12-02).

Requirements: HUNT.

## Stage 11 – Event Readiness

- Load test on the production host.
- All manual checks of the release checklist (test-strategy.md, section 7).

The loading time moved to stage 8 on 2026-12-02.

Requirements: PERF-01.

## Stage 12 – After the Event

- Export, shutdown notice and deletion. Mandatory: must be ready before the shutdown date.
- Automated deployment (quality of life, can be done earlier if useful).

Requirements: OPS-07, SEC-04, SEC-06–08.

## Event Operation and Follow-Up (not a development stage)

- Finish content and maps for the concrete event.
- Print and distribute invitations (after Release 1 is live).
- Open the platform for guests when world and website are ready.
- Open snapshot and keepsake uploads on the event day.
- Create and place venue QR codes and hide the treasure hunt codes.
- Set up the event screen on the venue projector.
- Run functional tests on smartphones.
- Test minigames and contributions.
- Prepare gallery release.
- After the event, make photos and memories accessible; export the keepsake book; later announce the shutdown, export, and delete.

---

# 29. Guiding Idea and Core Principles of Zappaloo

Zappaloo should be more than an ordinary event website and more than a small browser game.

The platform combines an interactive digital world with a practical information platform. It should bring people together, spark curiosity, create shared experiences and capture memories.

The pixel-art game world is the emotional heart of Zappaloo and the first thing guests see. It invites them to discover the event playfully, to get to know the other guests through their figures and speech bubbles, and to find small surprises.

At the same time Zappaloo remains a full information platform. All important information about the real event must always be easy to find and clearly presented — one click away, whether or not someone uses the game world.

Both worlds belong together and complement each other. The game world makes information tangible, while the classic website provides orientation and overview. Both draw on the same content and data.

## Zappaloo accompanies an event before, during and after

**Before the event**, Zappaloo helps with preparation. Guests redeem their invitation and answer the RSVP early, even before the world is open. Once the hosts open it, guests design their avatar and explore the world. The figures of all attending guests already wander through it, so guests can find out who else is coming and how they know the couple. The hosts get a guest list they can plan with.

**During the event**, Zappaloo becomes a companion at the venue. Guests see what is happening now and next. They share snapshots that appear on the photo wall, hunt QR codes hidden at the venue, play minigames, write keepsakes for the hosts, and find out who sits at their table.

**After the event**, Zappaloo stays open for a while as a place to look back: gallery, keepsakes and highscores remain accessible. Before the platform shuts down, guests are notified. The hosts keep what lasts: the printable keepsake book and the export of all contributions. Then all personal data is deleted.

## One platform, many individual worlds

Zappaloo is technically developed as a reusable platform. Each event, however, gets its own identity.

The design, the game world, the content, the characters, the interactions and the small surprises can be customised individually without redeveloping the technical base each time. Maps are drawn in Tiled and imported while the platform is running.
The same platform can thus become a very personal digital world for a wedding, a birthday, an anniversary or another special occasion.

The platform deliberately balances reusability and individuality: the technical foundations stay stable, while every event's experience can be unique.

## Core principles

1. **Experience rather than mere information:** Zappaloo should not just provide information, but invite people to discover and experience something.

2. **Game and information belong together:** The game world is the core experience and the entry point; the classic website is the complete second way in, one click away. Neither is an isolated add-on.

3. **Getting to know each other:** At events, many guests don't know each other. Zappaloo helps them find common ground — before the event through figures and speech bubbles, at the event through tablemates, the photo wall and shared games.

4. **Easy access:** The platform works directly in the browser, with no app to install. A guided first sign-in and an always-visible button bar make sure that guests who mainly want practical information find it quickly.

5. **Individual design:** Every event gets its own digital identity — from design and maps to content and characters. Minigames come from the platform, and each event chooses which ones to use.

6. **One shared technical foundation:** Website, game world, user management, contributions, content and minigames build on one shared platform and central data base.

7. **Memories that last, data that doesn't:** The platform stays open for a while after the event. What lasts beyond the shutdown is what the hosts take with them — the keepsake book and the export. Personal data is deleted, as promised to the guests.

**Zappaloo turns a special occasion into a small digital world — a world you don't just visit, but experience together.**

*Tiny world. Big moments.*

---

# 30. Out of Scope for the First Version

| Topic | Note |
|---|---|
| Chat | No text or voice chat between players. |
| Platform administration | Each installation serves one event (ROLE-10 withdrawn). |
| Multiple events per installation | Prepared through `eventId`, not implemented (section 20.1). |
| Real-time multiplayer | Attending guests appear as wandering figures instead (3.3, 3.6). |
| Generating avatars from photos | Avatars come from the editor; the profile photo is only shown in the speech bubble (3.6). |
| Accounts requested by VIPs | VIPs request accompanying persons without an account; own accounts come from the admin (7.4). |
| Editing minigames at runtime | Minigames and their content ship with the platform (MG-11). |
| Drawing maps in the browser | Maps are drawn in Tiled and imported (section 14). |
| Public self-registration | Accounts are created only via invitation or by an admin (ACS-03 withdrawn). |
| Native apps | Browser only. |
| Hosting | Server, network, router, firewall, SSH, domain and DNS, off-site backup storage are the operator's; the project ships the image and the deployment bundle (21). |
| Host-controlled live quiz rounds | Guests play minigames individually; there is no host console that steps everyone through questions together. |
