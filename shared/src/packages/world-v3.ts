// The world package, format version 3 (sw-architecture.md 14.4, MAP-20). Version 3 adds to version 2: the bird in
// `ambient/`, the map switches `clouds`, `birds` and `fog` (story 6e), and in the same version the tile animations,
// the NPCs, their polyline paths, the figure tier `npc` and the wave animation (stories 6f and 6g). It drops the
// object type `seat`. The platform reads versions 2 and 3; each package is checked against the rules of its own
// version (decided 2026-11-18). Written as the changes to version 2, so the two cannot drift apart where they agree.
import { WORLD_LIMITS } from "../world.ts";
import type { WorldFindingCode } from "./codes.ts";
import type { LayoutEntry, PackageDefinition, RuleDefinition } from "./definition.ts";
import { worldV2 } from "./world-v2.ts";

const range = (min: number, max: number): string => `${String(min)} to ${String(max)}`;

/** The v2 schema file of a layout entry as its v3 file. */
const forV3 = (entry: LayoutEntry): LayoutEntry =>
  entry.schemaFile === undefined
    ? entry
    : { ...entry, schemaFile: entry.schemaFile.replace(".v2.", ".v3.") };

/** Rules of version 2 whose text changes in version 3, by id. */
const CHANGED: Record<string, Partial<RuleDefinition<WorldFindingCode>>> = {
  "manifest.version": {
    text: "The format version in `manifest.json` is one the platform reads: 2 or 3. A package is checked against the rules of its own version.",
  },
  "map.objects": {
    text: "Objects have one of the types of 14.2 and a shape that type allows. Spawn points, portals and clickable objects have a unique name. An untyped object is a point (an approach point). Ellipses, text and individually hidden objects are refused. Tile objects use their image's natural size and bottom alignment; scaling, rotation and flipping are refused. The type `seat` is not read any more: the seating plan lives in the platform, not in the world. An `npc` is a point and a `path` a polyline of at least 2 points; a `collectible` is a tile object. A `sound` is a point. Their names are unique among the spawn points, portals, clickable objects, NPCs, paths, collectibles and sounds.",
  },
  "map.properties": {
    requirements: ["MAP-06", "MAP-03", "MAP-27"],
    text:
      "The properties of each object type are present and valid: a portal is a tile object that names a map and a spawn point (both or neither) and is clicked like a clickable object, so its tile needs no `trigger` (6.2c.2), and it may name an `approach` point like a clickable object, a clickable object's action comes with its property (`page`, `contentId` or `minigameId`). The map property `name`, if given, is the name the admin area shows: 1–60 characters. The map properties `clouds`, `birds` and `fog`, if given, are booleans: an effect is on unless it is set to `false` (an indoor map turns them off). The optional property `visible` of a collision polygon (an object or a tile guide) is a boolean; `true` makes the game show a marker when the player runs into it (MAP-28). An NPC names a `figure` of the package and may name a `path` of the same map; it takes the optional `label` and the preset `action` properties of a clickable object. A collectible names the `set` it belongs to (an id of `collectibles.json`, mandatory) and takes the optional `label` and `approach` properties of a clickable object but no action: `action`, `page`, `contentId` and `minigameId` are unknown on it (a warning, MAP-25); it may name the MP3 of `audio/` that plays when it is picked up (`sound`) and its `volume` from 0 to 1 (default 1; without `sound` a warning). A sound names its `file`, an MP3 of `audio/`, and its `radius`, " +
      range(WORLD_LIMITS.audio.radius.min, WORLD_LIMITS.audio.radius.max) +
      " tiles measured on the ground (a tile is one step along a tile axis; decimals are allowed), and takes an optional boolean `loop` (default `true`) and an optional `volume` from 0 to 1 (default 1, its loudness at its point); the map property `music`, if given, names an MP3 of `audio/`, and the map property `musicVolume` from 0 to 1 (default 1) sets its loudness; `musicVolume` without `music` is a warning (MAP-27).",
  },
  "map.guides": {
    requirements: ["MAP-02", "MAP-22"],
    text: "The guides in the object group of an image-collection tile are polygons or rectangles named `collision` or `trigger` (a `trigger` is not needed in this version: a portal is clicked; at most one per tile), or one polyline named `occlusion` with at least two points. A guide that is hidden in Tiled applies like a visible one, as the gameplay data of a hidden leaf layer does. The occlusion polyline places a figure behind or in front of the intact tile object at its authored edge; use a foreground tile layer for canopy and other artwork that always covers figures.",
  },
  "map.tileset": {
    text: "Tilesets are embedded. A sheet tileset has the tile width and height of the world and uses one image from `tilesets/`, a whole number of tiles; an image-collection tileset uses one PNG per tile, each from `tilesets/`, of any size, with the size stated in the tileset (the objects of a map, such as buildings or signs, are image collections). The tile ids do not overlap. Non-zero tile offsets are refused. A tileset used by tile objects must use bottom alignment. The animation of an image-collection tile or of a sheet tile is checked by `map.animation`.",
  },
  "property.unknown": {
    requirements: ["MAP-08", "MAP-24"],
    text: "A property that the object type does not use is reported (often a typo). Tile properties are ignored. The map property `cameraZoom` is reported: the camera zoom is fixed at 2 and is not read from the map. The object property `specialAnimation` is read from the object, not from its tile, and is allowed on decorations and collectibles with the values `cloud` and `ring`; on another type or with another value it is reported, and the object stands still.",
  },
  "figure.list": {
    text: "`avatar/figures.json` lists 1 to 100 figures (version 2: 50), each with an id that is unique and 1–40 characters of `a–z`, `0–9` and `-`, an optional label of 1–30 characters, a mandatory `type` (`male`, `female`, `child` or `other`; `other` is a kind of its own), a mandatory `tier` (`tier1`, `tier2`, `tier3` or `npc`, the tier of the figures only NPCs use), an optional `wave` (the name of an animation of its metadata) and the path of its metadata. At least one figure is `tier1`, so that every guest has a figure to choose.",
  },
  "figure.metadata": {
    text: "The metadata of a figure is a PixelLab metadata file: its first state names the canvas (`character.size`) and the frames of the four directions for the standing pose and for the walk, and for the animation the figure names as its `wave`.",
  },
  "figure.frames": {
    text: "Every frame the metadata lists is a PNG in the figure's folder of exactly the canvas size, with a side of 8 to 256 pixels. Each name of the frame's path (folders and file) has letters, digits, `.`, `_` and `-` only and starts with a letter or digit, as the game serves it. The walk, and the wave if the figure has one, have the same number of frames, 1 to 16, in each direction.",
  },
  "figure.unreferenced": {
    text: "Every PNG and metadata file in `avatar/` is named by a figure, through `figures.json` or its metadata; every PNG in `ambient/` is named by the metadata of the bird.",
  },
};

const BIRD_RULES: RuleDefinition<WorldFindingCode>[] = [
  {
    id: "bird.metadata",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-20", "GAME-32"],
    text: "`ambient/bird/metadata.json`, which is optional (without it there are no birds), is a PixelLab metadata file like a figure's: its first state names the canvas (`character.size`), the standing pose of the four directions and the animation `flying` for `east` and `west`; `south` and `north` may be there too.",
    codes: ["bird_metadata"],
  },
  {
    id: "bird.frames",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-20", "GAME-32"],
    text: `Every frame the bird's metadata lists is a PNG in \`ambient/bird/\` of exactly the canvas size, with a side of ${range(WORLD_LIMITS.figureFrameSide.min, WORLD_LIMITS.figureFrameSide.max)} pixels, named as the frames of a figure; each direction of the animation has the same number of frames, ${range(WORLD_LIMITS.flyFrames.min, WORLD_LIMITS.flyFrames.max)}. The frames are played at 8 frames per second.`,
    codes: ["bird_frame"],
  },
];

const NPC_RULES: RuleDefinition<WorldFindingCode>[] = [
  {
    id: "path.unused",
    scope: "validator",
    severity: "warning",
    requirements: ["MAP-20", "GAME-36"],
    text: "A `path` that no NPC of its map names is reported; the package is still accepted.",
    codes: ["path_unused"],
  },
];

const ANIMATION_RULES: RuleDefinition<WorldFindingCode>[] = [
  {
    id: "map.animation",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-20", "MAP-23", "GAME-35", "GAME-45"],
    text: `The animation of an image-collection tile has ${range(WORLD_LIMITS.tileAnimationFrames.min, WORLD_LIMITS.tileAnimationFrames.max)} frames, each the id of a tile of the same tileset with a picture of exactly the size of the animated tile's own picture, and a duration of ${range(WORLD_LIMITS.tileAnimationDuration.min, WORLD_LIMITS.tileAnimationDuration.max)} milliseconds. The animation of a sheet tile has ${range(WORLD_LIMITS.tileAnimationFrames.min, WORLD_LIMITS.tileAnimationFrames.max)} frames, each the id of a tile of the same sheet, and a duration in the same range; the tile layers play it (MAP-23).`,
    codes: ["map_animation"],
  },
];

const AMBIENT_LAYOUT: LayoutEntry[] = [
  {
    path: "ambient",
    match: /^ambient$/,
    kind: "folder",
    required: false,
    many: false,
    purpose: "The things that pass through the world: the bird.",
  },
  {
    path: "ambient/bird/",
    match: /^ambient\/.+$/,
    kind: "folder",
    required: false,
    many: false,
    purpose: "The folder of the bird, with its PixelLab metadata and frames, in any sub-folders.",
  },
  {
    path: "ambient/bird/metadata.json",
    match: /^ambient\/bird\/metadata\.json$/,
    kind: "json",
    required: false,
    many: false,
    purpose:
      "The PixelLab metadata of the bird, unchanged. Only the fields of 14.4 are read; the others are ignored. Without it there are no birds.",
  },
  {
    path: "ambient/bird/{frame}.png",
    match: /^ambient\/bird\/(?:[^/]+\/)*[^/]+\.png$/,
    kind: "png",
    required: false,
    many: true,
    purpose:
      "A frame of the bird: the standing pose per direction and the flying frames, named by the metadata.",
    sizeNote: "the canvas of the bird (`character.size` in its metadata)",
  },
];

const COLLECTIBLES_LAYOUT: LayoutEntry[] = [
  {
    path: "collectibles/collectibles.json",
    match: /^collectibles\/collectibles\.json$/,
    kind: "json",
    required: false,
    many: false,
    purpose:
      "The sets of collectibles of the world: id, kind `items`, label and the icon of each. A set carries no reward (MAP-25).",
    schemaFile: "world-collectibles.v3.schema.json",
  },
  {
    path: "collectibles/",
    match: /^collectibles(\/.+)?$/,
    kind: "folder",
    required: false,
    many: false,
    purpose: "The collectibles: the sets file, and a folder for each set with its pictures.",
  },
  {
    path: "collectibles/{set}/{icon}.png",
    match: /^collectibles\/(?:[^/]+\/)+[^/]+\.png$/,
    kind: "png",
    required: false,
    many: true,
    purpose:
      "The icon of a collectible set, named by the set's `icon`, in the folder `collectibles/<set>/`.",
    sizeNote: `at most ${String(WORLD_LIMITS.collectibleIconSide)} × ${String(WORLD_LIMITS.collectibleIconSide)} pixels`,
  },
];

const COLLECTIBLES_RULES: RuleDefinition<WorldFindingCode>[] = [
  {
    id: "collectibles.sets",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-25"],
    text: `\`collectibles/collectibles.json\`, which is optional, lists at least one set with an id that is unique and 1–40 characters of \`a–z\`, \`0–9\` and \`-\`, the kind \`items\` (\`stamps\` is not read), a label of 1–${String(WORLD_LIMITS.labelLength)} characters and the \`icon\`, the path of a PNG below \`collectibles/\`, in the set's own folder \`collectibles/<set>/\` by convention. A set has no reward in the package: finding all its items unlocks an achievement of the platform (ACH-03). Every \`collectible\` object names a set of the file; a package without the file has no collectibles.`,
    codes: ["collectibles_list"],
  },
  {
    id: "collectibles.icons",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-25"],
    text: `The icon of a set exists below \`collectibles/\` and is a PNG of at most ${String(WORLD_LIMITS.collectibleIconSide)} × ${String(WORLD_LIMITS.collectibleIconSide)} pixels.`,
    codes: ["collectible_icon"],
  },
  {
    id: "collectibles.unused",
    scope: "validator",
    severity: "warning",
    requirements: ["MAP-25"],
    text: "A set that no collectible names, and an icon that no set names, are reported; the package is still accepted. Whether an item can be reached on its map is not checked: the world maker tests that in the game preview.",
    codes: ["collectible_unused"],
  },
];

const AUDIO_LAYOUT: LayoutEntry[] = [
  {
    path: "audio",
    match: /^audio$/,
    kind: "folder",
    required: false,
    many: false,
    purpose: "The sound files of the world, without sub-folders (MAP-27).",
  },
  {
    path: "audio/{file}.mp3",
    match: /^audio\/[^/]+\.mp3$/,
    kind: "mp3",
    required: false,
    many: true,
    purpose:
      "A sound or a piece of music, named by a `sound` object's `file` or by a map's `music`.",
  },
];

const AUDIO_RULES: RuleDefinition<WorldFindingCode>[] = [
  {
    id: "audio.files",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-27"],
    text: `A file in \`audio/\` is an MP3 (an MPEG audio frame of layer III at its start or right after an ID3v2 tag) with a name of letters, digits, \`.\`, \`_\` and \`-\` that starts with a letter or digit, of at most ${String(WORLD_LIMITS.audio.fileBytes / 1024 / 1024)} MB; the files of \`audio/\` are at most ${String(WORLD_LIMITS.audio.totalBytes / 1024 / 1024)} MB together. OGG is not read: it does not play reliably in Safari on iOS.`,
    codes: ["audio_file"],
  },
  {
    id: "audio.unused",
    scope: "validator",
    severity: "warning",
    requirements: ["MAP-27"],
    text: "An MP3 in `audio/` that no `sound` object, no map's `music` and no collectible's `sound` names is reported; the package is still accepted.",
    codes: ["audio_unused"],
  },
];

const LOADING_LAYOUT: LayoutEntry[] = [
  {
    path: "loading",
    match: /^loading(\/frames)?$/,
    kind: "folder",
    required: false,
    many: false,
    purpose: "The loading animation of a map change (MAP-29).",
  },
  {
    path: "loading/animation.json",
    match: /^loading\/animation\.json$/,
    kind: "json",
    required: false,
    many: false,
    purpose:
      "The endless animation the game shows above the loading text for at least two seconds whenever a portal is taken (GAME-50): the frames in order and the time each is shown. Without it the veil shows the text alone.",
    schemaFile: "world-loading-animation.v3.schema.json",
  },
  {
    path: "loading/frames/{frame}.png",
    match: /^loading\/frames\/[^/]+\.png$/,
    kind: "png",
    required: false,
    many: true,
    purpose:
      "A frame of the loading animation, named by `animation.json`; all frames have the same size.",
    sizeNote: `at most ${String(WORLD_LIMITS.loading.side)} × ${String(WORLD_LIMITS.loading.side)} pixels each, ${String(WORLD_LIMITS.loading.framesBytes / 1024)} KB together`,
  },
  {
    path: "loading/still.png",
    match: /^loading\/still\.png$/,
    kind: "png",
    required: false,
    many: false,
    purpose:
      "The still image shown instead of the animation when the guest has `prefers-reduced-motion` set.",
    sizeNote: `at most ${String(WORLD_LIMITS.loading.side)} × ${String(WORLD_LIMITS.loading.side)} pixels and ${String(WORLD_LIMITS.loading.bytes / 1024)} KB`,
  },
];

const LOADING_RULES: RuleDefinition<WorldFindingCode>[] = [
  {
    id: "loading.animation",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-29", "GAME-50"],
    text: `\`loading/animation.json\`, which is optional, lists 1 to ${String(WORLD_LIMITS.loading.frames)} frames, each the name of a PNG in \`loading/frames/\` and a duration of ${String(WORLD_LIMITS.loading.duration.min)} to ${String(WORLD_LIMITS.loading.duration.max)} ms. Every named frame exists, and all frames are PNGs of the same size of at most ${String(WORLD_LIMITS.loading.side)} × ${String(WORLD_LIMITS.loading.side)} pixels and ${String(WORLD_LIMITS.loading.framesBytes / 1024)} KB together; \`loading/still.png\`, which is optional too, is a PNG of at most the same size and ${String(WORLD_LIMITS.loading.bytes / 1024)} KB. Frames without \`animation.json\`, a missing or unreadable file, or a limit exceeded is an error; frames over ${String(WORLD_LIMITS.loading.warnBytes / 1024)} KB together are a warning.`,
    codes: ["loading_animation"],
  },
  {
    id: "loading.unused",
    scope: "validator",
    severity: "warning",
    requirements: ["MAP-29", "GAME-50"],
    text: "A still image without an animation, and a frame that `animation.json` does not name, are reported: the game shows the still image only in place of the animation.",
    codes: ["loading_unused"],
  },
];

export const worldV3: PackageDefinition<WorldFindingCode> = {
  ...worldV2,
  formatVersion: 3,
  summary:
    "The game world of an event as one `tar.gz` archive: isometric Tiled maps, their tilesets, the complete figures the guests choose from, a bird that now and then flies through the view and, optionally, the door scene of the waiting page. The whole world is imported at once; a new package replaces it.",
  limits: [
    ...worldV2.limits.map((limit) =>
      limit.label === "Figures"
        ? {
            ...limit,
            value: `at most ${String(WORLD_LIMITS.figuresV3)}, at least 1`,
            requirement: "MAP-22",
          }
        : limit,
    ),
    {
      label: "Sound files",
      value: `MP3, at most ${String(WORLD_LIMITS.audio.fileBytes / 1024 / 1024)} MB each and ${String(WORLD_LIMITS.audio.totalBytes / 1024 / 1024)} MB together`,
      requirement: "MAP-27",
    },
    {
      label: "Radius of a sound",
      value: `${range(WORLD_LIMITS.audio.radius.min, WORLD_LIMITS.audio.radius.max)} tiles, on the ground`,
      requirement: "MAP-27",
    },
    {
      label: "Flying frames per direction",
      value: range(WORLD_LIMITS.flyFrames.min, WORLD_LIMITS.flyFrames.max),
      requirement: "MAP-20",
    },
  ],
  layout: [
    ...worldV2.layout.map(forV3),
    ...AMBIENT_LAYOUT,
    ...LOADING_LAYOUT,
    ...COLLECTIBLES_LAYOUT,
    ...AUDIO_LAYOUT,
  ],
  rules: [
    ...worldV2.rules.map((rule) => ({ ...rule, ...CHANGED[rule.id] })),
    ...BIRD_RULES,
    ...ANIMATION_RULES,
    ...NPC_RULES,
    ...LOADING_RULES,
    ...COLLECTIBLES_RULES,
    ...AUDIO_RULES,
  ],
  changes: [
    ...worldV2.changes,
    {
      date: "2026-11-18",
      text: "Format version 3 (epic 6) adds to version 2: the map properties `clouds`, `birds` and `fog` and the bird in `ambient/bird/` (story 6e), tile animations (6f), NPCs with their paths, the figure tier `npc` and the wave animation (6g). It drops the object type `seat`. The platform reads versions 2 and 3.",
    },
    {
      date: "2026-11-30",
      text: "Format version 3 gets the optional loading animation `loading/animation.json` with its PNG frames in `loading/frames/` and its still image `loading/still.png` (epic 6.2, stories 6.2c.1 and 6.2f.1e, MAP-29). It first was a GIF; a GIF stalls while the map is built, a PNG strip animated by the compositor does not.",
    },
    {
      date: "2026-11-30",
      text: "Format version 3 gets collectibles: the object type `collectible`, the optional `collectibles/collectibles.json` with the sets and a folder `collectibles/<set>/` for each set with its icon (epic 6.2, story 6.2d, MAP-25).",
    },
    {
      date: "2026-11-30",
      text: "Format version 3 accepts up to 100 figures and applies hidden tile guides like visible ones (epic 6.2, story 6.2a, MAP-22); it checks and plays the animation of a sheet tile (story 6.2b, MAP-23); it has the object property `specialAnimation` (`cloud`, `ring`) on decorations and collectibles (story 6.2c, MAP-24) and the boolean `visible` on collision guides, which marks a wall (MAP-28).",
    },
    {
      date: "2026-11-30",
      text: "In format version 3 a portal needs no `trigger` guide (one that is present is ignored) and may carry `approach`: it is taken by a click or tap after the walk to its approach point (epic 6.2, story 6.2c.2). A collectible has no action: `action`, `page`, `contentId` and `minigameId` on a collectible are unknown properties (story 6.2f).",
    },
    {
      date: "2026-12-01",
      text: "Format version 3 gets sound: MP3 files in `audio/`, the object type `sound` (a point with `file`, `radius` and `loop`) and the map property `music` (epic 6.2, story 6.2g, MAP-27).",
    },
    {
      date: "2026-12-01",
      text: "Sound in format version 3: the `radius` of a `sound` is a number of tiles (1 to 64), a sound and the music have an optional `volume` / `musicVolume` (0 to 1), an MP3 may be up to 3 MB, and a collectible may play a `sound` when it is picked up (epic 6.2, story 6.2g).",
    },
  ],
};
