// The world package, format version 4 (sw-architecture.md 14.4, MAP-20, MAP-33). Declarative: the layout, the limits and
// the rules of the format. The validator checks packages against it, and the document `world-v4.md` is
// generated from it by `npm run schemas`. The platform reads this version only (epic 6.3, MAP-31): format version 2
// was dropped in v4.0.0, and the change history below keeps what led to the version.
import { WORLD_FLYER_SOUND_RADIUS, WORLD_LIMITS, WORLD_PNG_NAME_PATTERN } from "../world.ts";
import type { WorldFindingCode } from "./codes.ts";
import type { LayoutEntry, PackageDefinition, RuleDefinition } from "./definition.ts";

const MB = 1024 * 1024;
const megabytes = (bytes: number): string => `${String(bytes / MB)} MB`;
const range = (min: number, max: number): string => `${String(min)} to ${String(max)}`;

const FLYER_RULES: RuleDefinition<WorldFindingCode>[] = [
  {
    id: "flyer.metadata",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-20", "GAME-32"],
    text: "Everything that flies through the world is a flyer: a subfolder `ambient/flyers/<name>/`, optional (without a flyer nothing flies through the world). An animated flyer has a `metadata.json`, a PixelLab metadata file like a figure's: its first state names the canvas (`character.size`), the standing pose of the four directions and the animation `flying` for `east` and `west`; `south` and `north` may be there too. A flyer without `metadata.json` is a still flyer (`flyer.still`).",
    codes: ["flyer_metadata"],
  },
  {
    id: "flyer.path",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-20", "GAME-32"],
    text: "An animated or a still flyer may have a `flyer.json` with the optional fields `path`, `level` or `grid`, `radius` (a number of tiles) and `volume` (a number from 0 to 1), the last two as in `flyer.sound`; no other field. A flyer without it, or without `path`, flies `level`, as before: straight across the view. `grid` makes the flight follow the grid axis of the map that runs downward in the flight's direction, at the slope `tileHeight / tileWidth` of the map's grid (`east`: to the right and down, `west`: to the left and down), which is the direction a flyer drawn from above at 45° points in. The horizontal speed is the same for both.",
    codes: ["flyer_path"],
  },
  {
    id: "flyer.frames",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-20", "GAME-32"],
    text: `Every frame the metadata of an animated flyer lists is a PNG in its folder of exactly the canvas size, with a side of ${range(WORLD_LIMITS.figureFrameSide.min, WORLD_LIMITS.figureFrameSide.max)} pixels, named as the frames of a figure; each direction of the animation has the same number of frames, ${range(WORLD_LIMITS.flyFrames.min, WORLD_LIMITS.flyFrames.max)}. The frames are played at 8 frames per second. The name of a flyer's folder has letters, digits, \`.\`, \`_\` and \`-\` only.`,
    codes: ["flyer_frame"],
  },
  {
    id: "flyer.still",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-20", "GAME-32"],
    text: `A still flyer has, for each direction it flies, either a picture (\`east.png\`, \`west.png\`) or a folder of frames (\`east/\`, \`west/\` with \`0.png\`, \`1.png\`, … numbered from 0 without a gap, ${range(WORLD_LIMITS.stillFlyerFrames.min, WORLD_LIMITS.stillFlyerFrames.max)} frames, played at 8 frames per second in a loop), never both for one direction, and no metadata. The flyer flies only the directions it has a picture or frames for, so a banner's text is never mirrored. A picture need not be square: it is at most ${String(WORLD_LIMITS.stillFlyer.width)} × ${String(WORLD_LIMITS.stillFlyer.height)} pixels, and all pictures and frames of one flyer are the same size.`,
    codes: ["flyer_still"],
  },
];

const FLYER_SOUND_RULE: RuleDefinition<WorldFindingCode> = {
  id: "flyer.sound",
  scope: "validator",
  severity: "error",
  requirements: ["MAP-20", "GAME-32"],
  text: `A flyer may have a \`sound.mp3\` in its folder: an MP3 as in \`audio/\` (an MPEG audio frame of layer III at its start or right after an ID3v2 tag) of at most ${String(WORLD_LIMITS.audio.fileBytes / 1024 / 1024)} MB. It plays in a loop while the flyer is in flight and fades with the distance on the ground between the flyer and the player, as a \`sound\` object does: full volume at the flyer, falling to silence at the \`radius\` of its \`flyer.json\` (${range(WORLD_LIMITS.audio.radius.min, WORLD_LIMITS.audio.radius.max)} tiles, decimals allowed, default ${String(WORLD_FLYER_SOUND_RADIUS)}), and its loudness at the flyer is the \`volume\` of its \`flyer.json\` (${range(WORLD_LIMITS.audio.volume.min, WORLD_LIMITS.audio.volume.max)}, default 1) times the file's own; nothing plays without sound or with reduced motion. A flyer without \`sound.mp3\` is silent.`,
  codes: ["flyer_sound"],
};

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
    purpose: "The things that pass through the world: the flyers.",
  },
  {
    path: "ambient/flyers/",
    match: /^ambient\/flyers$/,
    kind: "folder",
    required: false,
    many: false,
    purpose:
      "The folder of the flyers, one subfolder per flyer. Every flight picks one flyer at random; without a flyer nothing flies through the world.",
  },
  {
    path: "ambient/flyers/<name>/",
    match: /^ambient\/flyers\/[^/]+(?:\/.+)?$/,
    kind: "folder",
    required: false,
    many: true,
    purpose:
      "The folder of one flyer: animated (a PixelLab metadata file and its frames, in any sub-folders) or still (`east.png` or a folder `east/` of frames, and/or the same for `west`), and optionally a `flyer.json`.",
  },
  {
    path: "ambient/flyers/<name>/metadata.json",
    match: /^ambient\/flyers\/[^/]+\/metadata\.json$/,
    kind: "json",
    required: false,
    many: true,
    purpose:
      "The PixelLab metadata of an animated flyer, unchanged. Only the fields of 14.4 are read; the others are ignored. A flyer without it is a still flyer.",
  },
  {
    path: "ambient/flyers/<name>/flyer.json",
    match: /^ambient\/flyers\/[^/]+\/flyer\.json$/,
    kind: "json",
    required: false,
    many: true,
    purpose:
      'How the flyer flies: `{ "path": "level" }` (the default, straight across the view) or `{ "path": "grid" }` (along the map\'s grid axis that runs downward in its direction), and `{ "radius": 12, "volume": 0.8 }`, how far the flyer\'s `sound.mp3` carries, in tiles (default 10), and how loud it is at the flyer, 0 to 1 (default 1). All fields are optional. Animated and still flyers alike.',
    schemaFile: "world-flyer.v4.schema.json",
  },
  {
    path: "ambient/flyers/<name>/sound.mp3",
    match: /^ambient\/flyers\/[^/]+\/sound\.mp3$/,
    kind: "mp3",
    required: false,
    many: true,
    purpose:
      "The sound of the flyer, played while it is in flight: an MP3 like those of `audio/`. Animated and still flyers alike; a flyer without it is silent.",
  },
  {
    path: "ambient/flyers/<name>/{frame}.png",
    match: /^ambient\/flyers\/[^/]+\/(?:[^/]+\/)*[^/]+\.png$/,
    kind: "png",
    required: false,
    many: true,
    purpose:
      "A picture of a flyer: the standing pose per direction and the flying frames of an animated one, named by its metadata; `east.png` and `west.png`, or the frames `east/<n>.png` and `west/<n>.png`, of a still one, which fly to the east and to the west.",
    sizeNote:
      "the canvas of an animated flyer (`character.size` in its metadata); at most 256 × 256 pixels for a still flyer, all pictures and frames of one flyer the same size",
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
    schemaFile: "world-collectibles.v4.schema.json",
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
    schemaFile: "world-loading-animation.v4.schema.json",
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
  {
    path: "loading/sound.mp3",
    match: /^loading\/sound\.mp3$/,
    kind: "mp3",
    required: false,
    many: false,
    purpose:
      "The sound the game plays once when the white screen of a portal appears (GAME-56), while the guest's sound is on; it has no volume setting (MAP-38).",
    sizeNote: `at most ${String(WORLD_LIMITS.audio.fileBytes / 1024 / 1024)} MB, counted in the ${String(WORLD_LIMITS.audio.totalBytes / 1024 / 1024)} MB of sound`,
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
  {
    id: "loading.sound",
    scope: "validator",
    severity: "error",
    requirements: ["MAP-38", "GAME-56"],
    text: `\`loading/sound.mp3\`, which is optional, is an MP3 as in \`audio/\` of at most ${String(WORLD_LIMITS.audio.fileBytes / 1024 / 1024)} MB; its size counts towards the ${String(WORLD_LIMITS.audio.totalBytes / 1024 / 1024)} MB of sound of \`audio/\` (MAP-27). The game plays it once when the white screen of a portal appears, while sound is on, never on the first entry; it has no volume setting. It is the only file besides the animation, its frames and \`still.png\` that \`loading/\` may hold. A file that is no MP3 or is too large is an error (\`loading_sound\`).`,
    codes: ["loading_sound"],
  },
];
export const worldV4: PackageDefinition<WorldFindingCode> = {
  kind: "zappaloo-world",
  formatVersion: 4,
  title: "World package",
  summary:
    "The game world of an event as one `tar.gz` archive: isometric Tiled maps, their tilesets, the complete figures the guests choose from, the flyers (birds, an airplane with a banner) that now and then fly through the view and, optionally, the door scene of the waiting page. The whole world is imported at once; a new package replaces it.",
  limits: [
    {
      label: "Archive (compressed)",
      value: `at most ${megabytes(WORLD_LIMITS.archiveBytes)}`,
      requirement: "MAP-16",
    },
    {
      label: "Unpacked",
      value: `at most ${megabytes(WORLD_LIMITS.unpackedBytes)}`,
      requirement: "MAP-16",
    },
    {
      label: "Files and folders",
      value: `at most ${String(WORLD_LIMITS.files)}`,
      requirement: "MAP-16",
    },
    {
      label: "JSON file",
      value: `at most ${megabytes(WORLD_LIMITS.jsonBytes)}`,
      requirement: "MAP-16",
    },
    {
      label: "PNG file",
      value: `at most ${megabytes(WORLD_LIMITS.imageBytes)}`,
      requirement: "MAP-16",
    },
    {
      label: "PNG side",
      value: `at most ${String(WORLD_LIMITS.imageSide)} pixels`,
      requirement: "MAP-16",
    },
    {
      label: "Map",
      value: `at most ${String(WORLD_LIMITS.mapSide)} × ${String(WORLD_LIMITS.mapSide)} tiles`,
      requirement: "MAP-06",
    },
    {
      label: "Tile width and height",
      value: `${range(WORLD_LIMITS.tileSide.min, WORLD_LIMITS.tileSide.max)} pixels each`,
      requirement: "MAP-06",
    },
    {
      label: "Figures",
      value: `at most ${String(WORLD_LIMITS.figuresV3)}, at least 1`,
      requirement: "MAP-22",
    },
    {
      label: "Figure frame",
      value: `${range(WORLD_LIMITS.figureFrameSide.min, WORLD_LIMITS.figureFrameSide.max)} pixels a side`,
      requirement: "MAP-06",
    },
    {
      label: "Walk frames per direction",
      value: range(WORLD_LIMITS.walkFrames.min, WORLD_LIMITS.walkFrames.max),
      requirement: "MAP-06",
    },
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
      label: "Frames per direction of a still flyer",
      value: range(WORLD_LIMITS.stillFlyerFrames.min, WORLD_LIMITS.stillFlyerFrames.max),
      requirement: "MAP-20",
    },
    {
      label: "Flying frames per direction",
      value: range(WORLD_LIMITS.flyFrames.min, WORLD_LIMITS.flyFrames.max),
      requirement: "MAP-20",
    },
  ],
  layout: [
    {
      path: "manifest.json",
      match: /^manifest\.json$/,
      kind: "json",
      required: true,
      many: false,
      purpose: "Kind, format version, name, start map and tile size of the world.",
      schemaFile: "world-manifest.v4.schema.json",
    },
    {
      path: "maps",
      match: /^maps$/,
      kind: "folder",
      required: true,
      many: false,
      purpose: "The Tiled maps, one JSON file per map.",
    },
    {
      path: "maps/{id}.json",
      match: /^maps\/[^/]+\.json$/,
      kind: "tiled-map",
      required: true,
      many: true,
      purpose:
        "One map in Tiled JSON, isometric, with embedded tilesets. The file name without `.json` is the map id.",
      schemaFile: "world-map.v4.schema.json",
    },
    {
      path: "tilesets",
      match: /^tilesets$/,
      kind: "folder",
      required: false,
      many: false,
      purpose: "The images of the tilesets.",
    },
    {
      path: "tilesets/{name}.png",
      match: new RegExp(`^tilesets\\/${WORLD_PNG_NAME_PATTERN.source.slice(1, -1)}$`),
      kind: "png",
      required: false,
      many: true,
      purpose:
        "The image of one sheet tileset, or of one tile of an image-collection tileset: whole tiles of the world's tile size.",
    },
    {
      path: "avatar",
      match: /^avatar$/,
      kind: "folder",
      required: true,
      many: false,
      purpose: "The figures a guest can choose.",
    },
    {
      path: "avatar/figures.json",
      match: /^avatar\/figures\.json$/,
      kind: "json",
      required: true,
      many: false,
      purpose: "The list of figures: id, optional label and the path of the metadata of each.",
      schemaFile: "world-figures.v4.schema.json",
    },
    {
      path: "avatar/{figure}/",
      match: /^avatar\/.+$/,
      kind: "folder",
      required: false,
      many: true,
      purpose:
        "The folder of one figure, with its PixelLab metadata and frames, in any sub-folders.",
    },
    {
      path: "avatar/{figure}/metadata.json",
      match: /^avatar\/(?:[^/]+\/)+[^/]+\.json$/,
      kind: "json",
      required: false,
      many: true,
      purpose:
        "The PixelLab metadata of a figure, unchanged. Only the fields of 14.4 are read; the others are ignored.",
    },
    {
      path: "avatar/{figure}/{frame}.png",
      match: /^avatar\/(?:[^/]+\/)+[^/]+\.png$/,
      kind: "png",
      required: false,
      many: true,
      purpose:
        "A frame of a figure: the standing pose per direction and the walk frames, named by the metadata.",
      sizeNote: "the canvas of the figure (`character.size` in its metadata)",
    },
    {
      path: "door",
      match: /^door$/,
      kind: "folder",
      required: false,
      many: false,
      purpose:
        "The door scene of the waiting page. Without it, the platform's built-in scene applies.",
    },
    {
      path: "door/door.json",
      match: /^door\/door\.json$/,
      kind: "json",
      required: false,
      many: false,
      purpose:
        "Frame size, number of frames, frame rate and the gap of the door sheet (10.4). Required together with door.png.",
    },
    {
      path: "door/door.png",
      match: /^door\/door\.png$/,
      kind: "png",
      required: false,
      many: false,
      purpose: "The sprite sheet of the door: the frames side by side.",
      sizeNote: "frames × frame width by frame height, as set in door.json",
    },
    {
      path: "door/door-glimpse.png",
      match: /^door\/door-glimpse\.png$/,
      kind: "png",
      required: false,
      many: false,
      purpose: "The picture shown when a guest taps the gap of the door.",
    },
    ...AMBIENT_LAYOUT,
    ...LOADING_LAYOUT,
    ...COLLECTIBLES_LAYOUT,
    ...AUDIO_LAYOUT,
  ],
  rules: [
    {
      id: "archive.size",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: `The package file is at most ${megabytes(WORLD_LIMITS.archiveBytes)}.`,
      codes: ["archive_too_large"],
    },
    {
      id: "archive.unpacked",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: `Unpacked, the package is at most ${megabytes(WORLD_LIMITS.unpackedBytes)}.`,
      codes: ["unpacked_too_large"],
    },
    {
      id: "archive.format",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: "The package is a gzip-compressed tar archive.",
      codes: ["not_gzip", "not_tar"],
    },
    {
      id: "archive.entries",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: "The archive holds only regular files and folders, with relative paths that contain no `..` and no duplicates.",
      codes: ["entry_type", "entry_path", "entry_duplicate"],
    },
    {
      id: "archive.count",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: `The archive holds at most ${String(WORLD_LIMITS.files)} files and folders.`,
      codes: ["too_many_files"],
    },
    {
      id: "layout.extra",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: "Every file and folder is part of the layout; other files are refused.",
      codes: ["file_not_in_layout"],
    },
    {
      id: "layout.required",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16", "MAP-06"],
      text: "The required files and folders are present, with at least one map.",
      codes: ["file_missing"],
    },
    {
      id: "json.size",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: `Every JSON file is at most ${megabytes(WORLD_LIMITS.jsonBytes)}.`,
      codes: ["json_too_large"],
    },
    {
      id: "json.syntax",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06"],
      text: "Every JSON file is valid JSON.",
      codes: ["json_invalid"],
    },
    {
      id: "json.fields",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06"],
      text: "`manifest.json` and `avatar/figures.json` have exactly the fields of the format version; an unknown field is refused. `$schema` is allowed and names the schema for editors. The PixelLab metadata is the one exception: its unnamed fields are ignored.",
      codes: ["json_field"],
    },
    {
      id: "manifest.version",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: "The format version in `manifest.json` is 4, the only version the platform reads. A package of another version (versions 2 and 3 included) is refused.",
      codes: ["format_version"],
    },
    {
      id: "image.format",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: "Every PNG file is a PNG image.",
      codes: ["image_not_png"],
    },
    {
      id: "image.size",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: `Every PNG file is at most ${megabytes(WORLD_LIMITS.imageBytes)}.`,
      codes: ["file_too_large"],
    },
    {
      id: "image.dimensions",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: `Every PNG is at most ${String(WORLD_LIMITS.imageSide)} × ${String(WORLD_LIMITS.imageSide)} pixels.`,
      codes: ["image_size"],
    },
    {
      id: "map.id",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06"],
      text: "A map id is 1–40 characters of `a–z`, `0–9` and `-`; it is the file name without `.json`.",
      codes: ["map_id"],
    },
    {
      id: "map.format",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06", "MAP-02", "GAME-20"],
      text: "A map is finite and isometric, uses render order right-down and the pinned Tiled rendering subset, and has the tile size of the world and a size within the limits. Unsupported parallax origins and tile transforms are refused.",
      codes: ["map_format"],
    },
    {
      id: "map.layers",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06", "MAP-02", "GAME-20"],
      text: "A map has tile layers, object layers and visible group layers (read recursively, in the order of the file); image layers, hidden groups, non-default offsets, opacity, tint, parallax, blend modes, repetition, non-topdown object draw order and compressed tile data are refused. Leaf layers may be hidden, but their gameplay objects still apply. Author ground tile layers before the depth-sorted `Props` object layer and foreground tile layers after it; or mark the tile layer figures walk on with the layer property `role` = `ground`, and the layers are drawn in the order of the file, as Tiled shows them (MAP-37): each object layer is a sort pass at its place, its objects sorted by their guides; figures are sorted into the first object layer after the walking layer; every tile layer is drawn at its place, over everything before it. A tile layer after the walking layer with `role` = `face` holds the faces of cliffs that stand on a level: its tall tiles are sorted into the pass of the next object layer by the foot of their paint (the lower outline of their opaque pixels, alpha 32 or more), its flat tiles are drawn at its place. An object on another level goes into an object layer at that level's place (on high ground after the high ground's layers, in a gorge before the walking layer). A face is at least as tall as the tallest figure or object at its foot, and the collision keeps figures on the walking layer. A `face` layer before the walking layer, on a map without one, or with no object layer after it, and any `role` other than `ground` and `face`, is an error (`map_layer`); `role` on an object layer, a group layer or the `collision` layer is reported as unknown (`property_unknown`). A map has a tile layer besides `collision`, and every tile layer holds the tiles of the map. A tile layer may carry the property `cloudbank` with the value `foot` (a layer of front cliffs: clouds lie along the foot of its tiles) or `top` (a layer of rear cliffs: clouds lie along their top), at the outline of the painted cliff, or `clear` (a layer whose tiles keep their cells free of clouds, for ground or a cliff in front of a cliff with a bank; it may be hidden) (format version 4, MAP-35, GAME-54); another value is an error, and the property on an object layer, a group layer or the `collision` layer is reported as unknown (`property_unknown`).",
      codes: ["map_layer"],
    },
    {
      id: "map.tilesets",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06", "MAP-02", "GAME-20"],
      text: "Tilesets are embedded. A sheet tileset has the tile width of the world and a tile height that is a whole multiple of the world's, up to 8 times (a tall tile is vertical terrain, such as a cliff, drawn bottom-aligned on its grid cell like Tiled draws it), and uses one image from `tilesets/`, a whole number of tiles; an image-collection tileset uses one PNG per tile, each from `tilesets/`, of any size, with the size stated in the tileset (the objects of a map, such as buildings or signs, are image collections). The tile ids do not overlap. Non-zero tile offsets are refused. A tileset used by tile objects must use bottom alignment. The animation of an image-collection tile or of a sheet tile is checked by `map.animation`.",
      codes: ["map_tileset"],
    },
    {
      id: "map.tiles",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06"],
      text: "Every tile id of a map belongs to one of its tilesets.",
      codes: ["map_tiles"],
    },
    {
      id: "map.objects",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06", "MAP-02", "GAME-20"],
      text: "Objects have one of the types of 14.2 and a shape that type allows. Spawn points, portals and clickable objects have a unique name. An untyped object is a point (an approach point). Ellipses, text and individually hidden objects are refused. Tile objects use their image's natural size and bottom alignment; scaling, rotation and flipping are refused. The type `seat` is not read any more: the seating plan lives in the platform, not in the world. An `npc` is a point and a `path` a polyline of at least 2 points; a `collectible` is a tile object. A `sound` is a point. Their names are unique among the spawn points, portals, clickable objects, NPCs, paths, collectibles and sounds.",
      codes: ["map_object"],
    },
    {
      id: "map.guides",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-02", "MAP-22"],
      text: "The guides in the object group of an image-collection tile are polygons or rectangles named `collision` or `trigger` (a `trigger` is not needed in this version: a portal is clicked; at most one per tile), or one polyline named `occlusion` with at least two points. A guide that is hidden in Tiled applies like a visible one, as the gameplay data of a hidden leaf layer does. The occlusion polyline places a figure behind or in front of the intact tile object at its authored edge; use a foreground tile layer for canopy and other artwork that always covers figures.",
      codes: ["map_guide"],
    },
    {
      id: "map.properties",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06", "MAP-03", "MAP-27"],
      text:
        "The properties of each object type are present and valid: a portal is a tile object that names a map and a spawn point (both or neither) and is clicked like a clickable object, so its tile needs no `trigger` (6.2c.2), and it may name an `approach` point like a clickable object, a clickable object's action comes with its property (`page`, `contentId` or `minigameId`). The map property `name`, if given, is the name the admin area shows: 1–60 characters. The map properties `clouds` and `flyers`, if given, are booleans: an effect is on unless it is set to `false` (an indoor map turns them off); `fog` is not defined in format version 4 and is reported as an unknown map property. The optional property `visible` of a collision polygon (an object or a tile guide) or of a `border` object is a boolean; `true` makes the game show a marker when the player is near it (MAP-28, MAP-36). An NPC names a `figure` of the package and may name a `path` of the same map; it takes the optional `label` and the preset `action` properties of a clickable object. A collectible names the `set` it belongs to (an id of `collectibles.json`, mandatory) and takes the optional `label` and `approach` properties of a clickable object but no action: `action`, `page`, `contentId` and `minigameId` are unknown on it (a warning, MAP-25); it may name the MP3 of `audio/` that plays when it is picked up (`sound`) and its `volume` from 0 to 1 (default 1; without `sound` a warning). A sound names its `file`, an MP3 of `audio/`, and its `radius`, " +
        range(WORLD_LIMITS.audio.radius.min, WORLD_LIMITS.audio.radius.max) +
        " tiles measured on the ground (a tile is one step along a tile axis; decimals are allowed), and takes an optional boolean `loop` (default `true`) and an optional `volume` from 0 to 1 (default 1, its loudness at its point); the map property `music`, if given, names an MP3 of `audio/`, and the map property `musicVolume` from 0 to 1 (default 1) sets its loudness; `musicVolume` without `music` is a warning (MAP-27).",
      codes: ["map_property"],
    },
    {
      id: "map.references",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06", "MAP-08"],
      text: "Every map has a spawn point named `start`; `approach` names a point of the same map; a portal with a target names a map of the package and one of its spawn points; the start map is in the package.",
      codes: ["map_reference"],
    },
    {
      id: "map.collision",
      scope: "validator",
      severity: "warning",
      requirements: ["MAP-08"],
      text: "A map without collision tiles, collision objects, borders or collision guides is reported, because the guests walk through everything.",
      codes: ["map_collision"],
    },
    {
      id: "portal.target",
      scope: "validator",
      severity: "warning",
      requirements: ["MAP-08"],
      text: "A portal without `targetMap` and `targetSpawn` is reported and does nothing; the package is still accepted, so a world with one map imports.",
      codes: ["portal_no_target"],
    },
    {
      id: "property.unknown",
      scope: "validator",
      severity: "warning",
      requirements: ["MAP-08", "MAP-24"],
      text: "A property that the object type does not use is reported (often a typo). Tile properties are ignored. The map property `cameraZoom` is reported: the camera zoom is fixed at 2 and is not read from the map. The object property `specialAnimation` is read from the object, not from its tile, and is allowed on decorations and collectibles with the values `cloud` and `ring`; on another type or with another value it is reported, and the object stands still.",
      codes: ["property_unknown"],
    },
    {
      id: "tileset.unused",
      scope: "validator",
      severity: "warning",
      requirements: ["MAP-08"],
      text: "A PNG in `tilesets/` that no map uses is reported.",
      codes: ["tileset_unused"],
    },
    {
      id: "figure.list",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16", "AVA-01", "MAP-34"],
      text: `\`avatar/figures.json\` lists 1 to 100 figures, each with an id that is unique and 1–40 characters of \`a–z\`, \`0–9\` and \`-\`, an optional label of 1–30 characters, a mandatory \`type\` (\`male\`, \`female\`, \`child\` or \`other\`; \`other\` is a kind of its own), a mandatory \`tier\` (\`tier1\`, \`tier2\`, \`tier3\` or \`npc\`, the tier of the figures only NPCs use), an optional \`wave\` (the name of an animation of its metadata), an optional \`body\` (\`humanoid\`, the default, or \`quadruped\`: a quadruped's shadow is longer), an optional \`shadow\` (\`offsetX\` and \`offsetY\`, both mandatory in it: whole map pixels from -${WORLD_LIMITS.shadowOffset} to ${WORLD_LIMITS.shadowOffset} that move the shadow from the feet, in every direction alike; without \`shadow\` the shadow lies 3 px left of the feet) and the path of its metadata. An unknown field of \`shadow\` is refused with \`figure_list\`. At least one figure is \`tier1\`, so that every guest has a figure to choose.`,
      codes: ["figure_list"],
    },
    {
      id: "figure.metadata",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16", "AVA-01"],
      text: "The metadata of a figure is a PixelLab metadata file: its first state names the canvas (`character.size`) and the frames of the four directions for the standing pose and for the walk, and for the animation the figure names as its `wave`.",
      codes: ["figure_metadata"],
    },
    {
      id: "figure.frames",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16", "AVA-02"],
      text: "Every frame the metadata lists is a PNG in the figure's folder of exactly the canvas size, with a side of 8 to 256 pixels. Each name of the frame's path (folders and file) has letters, digits, `.`, `_` and `-` only and starts with a letter or digit, as the game serves it. The walk, and the wave if the figure has one, have the same number of frames, 1 to 16, in each direction.",
      codes: ["figure_frame"],
    },
    {
      id: "figure.unreferenced",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-16"],
      text: "Every PNG and metadata file in `avatar/` is named by a figure, through `figures.json` or its metadata; every file in `ambient/` belongs to a flyer: it is named by the flyer's metadata, or it is `flyer.json`, `sound.mp3`, `east.png` or `west.png` or a numbered frame in `east/` or `west/` of a still flyer.",
      codes: ["file_unreferenced"],
    },
    {
      id: "door.sheet",
      scope: "validator",
      severity: "error",
      requirements: ["MAP-06", "ACS-12"],
      text: "The door sheet is exactly frames × frame width wide and frame height high, as `door.json` names it.",
      codes: ["door_sheet"],
    },
    {
      id: "preset.missing",
      scope: "installation",
      severity: "warning",
      requirements: ["MAP-08"],
      text: "At import, a clickable object's preset `page`, `content` or `dialog` that names a missing content page or dialogue is reported. The import is still accepted.",
      codes: ["preset_missing"],
    },
    {
      id: "preset.minigame",
      scope: "installation",
      severity: "warning",
      requirements: ["MAP-08"],
      text: "At import, a preset `minigame` is reported while minigames are not available yet.",
      codes: ["preset_minigame"],
    },
    {
      id: "action.unmatched",
      scope: "installation",
      severity: "warning",
      requirements: ["MAP-15"],
      text: "At import, an action that the admin assigned to a clickable object (by map id and object name) whose object is no longer in the package is kept and reported. It applies again after a rollback or when a later package has the object again. The import is still accepted.",
      codes: ["action_unmatched"],
    },
    {
      id: "atlas.missing",
      scope: "installation",
      severity: "warning",
      requirements: ["MAP-30"],
      text: "While the active world has no atlases (their build at the server's start failed, MAP-30), the admin's view of the world reports it; the game and the figure picker cannot load until they exist. They are built again on the next request for them, at most once a minute, and at the next start. Not a finding of the package.",
      codes: ["atlas_missing"],
    },
    ...FLYER_RULES,
    FLYER_SOUND_RULE,
    ...ANIMATION_RULES,
    ...NPC_RULES,
    ...LOADING_RULES,
    ...COLLECTIBLES_RULES,
    ...AUDIO_RULES,
  ],
  changes: [
    {
      date: "2026-11-14",
      text: "First draft of the format, agreed with the project owner (format version 1); it was never released.",
    },
    {
      date: "2026-11-15",
      text: "Format version 2 replaces version 1: isometric maps, group layers, image-collection tilesets, polygon collisions, borders, occlusion guides and portals as tile objects with a trigger polygon; complete figures with their PixelLab metadata instead of tinted avatar parts; `tileWidth` and `tileHeight` instead of `tileSize`.",
    },
    {
      date: "2026-11-18",
      text: "Format version 3 (epic 6) adds to version 2: the map properties `clouds`, `birds` and `fog` and the bird in `ambient/bird/` (story 6e), tile animations (6f), NPCs with their paths, the figure tier `npc` and the wave animation (6g). It drops the object type `seat`. ",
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
    {
      date: "2026-12-02",
      text: "The platform reads format version 3 only (epic 6.3, MAP-31): version 2 is no longer read, a package of version 2 is refused, and no schema or document of version 2 is attached to a release from v4.0.0 on.",
    },
    {
      date: "2026-12-02",
      text: "Format version 4 (epic 6.4, story 6.4f.1, MAP-33) replaces version 3, which is no longer read: a sheet tileset may have tall tiles, as wide as the world's tile and up to 8 times its height (MAP-32), drawn bottom-aligned on their grid cell. Nothing else changes; a package of version 3 becomes version 4 by its `formatVersion`.",
    },
    {
      date: "2026-12-02",
      text: "Format version 4 gets flyers (epic 6.4, story 6.4f.2, decision 15, MAP-20, GAME-32): the folder `ambient/bird/` becomes `ambient/flyers/` and the bird moves into a subfolder of its own, `ambient/flyers/<name>/`; the folder holds any number of flyers, animated (a PixelLab `metadata.json`, as the bird was) or still (`east.png` and/or `west.png`, at most 256 × 256 pixels, no metadata). Story 6.4o added, before the release and so without a new version number, two optional extensions: a `flyer.json` of a flyer, `{ path: level | grid }` (without it a flyer flies level, as before), and for a still flyer a folder `east/` or `west/` of numbered frames in place of `east.png` or `west.png`, played at 8 frames per second. Every flight picks one flyer and one of its directions at random. `ambient/bird/` is no longer read: rename the folder to `flyers` and move the bird into a subfolder of it. The map property `birds` is renamed `flyers` (a switch like `clouds` and `fog`, on unless `false`); `birds` is an unknown property and is reported (version 4 is not released yet, so the version number stays). Story 6.4q (also before the release) drops the map property `fog` (reported as unknown, like `birds`) and the fog with it, and gives a `border` object the optional boolean property `visible` (MAP-36).",
    },
  ],
};
