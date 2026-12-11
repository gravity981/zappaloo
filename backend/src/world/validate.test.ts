import { gunzipSync, gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { WORLD_LIMITS } from "@zappaloo/shared";
import { buildArchive, encodePng } from "../packages/build.ts";
import { buildTestWorld, silentMp3, testWorldFiles } from "./build.ts";
import { checkWorldPackage } from "./validate.ts";
import type { WorldFinding } from "./findings.ts";

type Json = Record<string, unknown>;
type Files = Record<string, Buffer>;

const json = (value: unknown): Buffer => Buffer.from(JSON.stringify(value));
const MB = 1024 * 1024;

/** A world package that passes every rule; each test changes one part of it. */
const world = (): Files => testWorldFiles();
const archive = (files: Files): Buffer => buildArchive(files);

function read(files: Files, path: string): Json {
  return JSON.parse((files[path] ?? Buffer.alloc(0)).toString("utf8")) as Json;
}

/** Changes one JSON file of the package in place. */
function edit(files: Files, path: string, change: (value: Json) => void): Files {
  const value = read(files, path);
  change(value);
  files[path] = json(value);
  return files;
}

/** Every object of a map's object layers, groups included. */
function allObjects(layers: Json[]): Json[] {
  return layers.flatMap((layer) => {
    if (layer.type === "group") return allObjects(layer.layers as Json[]);
    return (layer.objects as Json[] | undefined) ?? [];
  });
}

/** The layers of a map, groups included, in the order of the file. */
function allLayers(layers: Json[]): Json[] {
  return layers.flatMap((layer) => {
    if (layer.type === "group") return allLayers(layer.layers as Json[]);
    return [layer];
  });
}

/** The layer of a map with a name, groups included. */
function layerNamed(map: Json, name: string): Json {
  const found = allLayers(map.layers as Json[]).find((layer) => layer.name === name);
  if (found === undefined) throw new Error(`no layer ${name}`);
  return found;
}

/** The tileset of a map with a name. */
function tilesetNamed(map: Json, name: string): Json {
  const found = (map.tilesets as Json[]).find((set) => set.name === name);
  if (found === undefined) throw new Error(`no tileset ${name}`);
  return found;
}

/** The tileset of a map at an index, in the order of the file. */
function tilesetAt(map: Json, index: number): Json {
  const found = (map.tilesets as Json[])[index];
  if (found === undefined) throw new Error(`no tileset ${String(index)}`);
  return found;
}

/** The tile of a collection tileset at an index. */
function tileAt(set: Json, index: number): Json {
  const found = (set.tiles as Json[])[index];
  if (found === undefined) throw new Error(`no tile ${String(index)}`);
  return found;
}

/** The first object of a map with a type, any object layer. */
function objectOfType(map: Json, type: string): Json {
  const found = allObjects(map.layers as Json[]).find((object) => object.type === type);
  if (found === undefined) throw new Error(`no object of type ${type}`);
  return found;
}

/** The object of a map with a name (any object layer). */
function objectNamed(map: Json, name: string): Json {
  const found = allObjects(map.layers as Json[]).find((object) => object.name === name);
  if (found === undefined) throw new Error(`no object ${name}`);
  return found;
}

/** Sets the map property `name`. */
function setMapName(map: Json, name: unknown): void {
  map.properties = [{ name: "name", type: "string", value: name }];
}

/** Sets a custom property of an object, replacing its value or adding it. */
function setProperty(object: Json, name: string, value: unknown, type = "string"): void {
  const properties = (object.properties ?? []) as Json[];
  const found = properties.find((property) => property.name === name);
  if (found) {
    found.value = value;
    found.type = type;
  } else properties.push({ name, type, value });
  object.properties = properties;
}

function removeProperty(object: Json, name: string): void {
  object.properties = ((object.properties ?? []) as Json[]).filter(
    (property) => property.name !== name,
  );
}

/** The codes of the findings of one severity. */
function codes(findings: WorldFinding[], severity: WorldFinding["severity"] = "error"): string[] {
  return findings.filter((finding) => finding.severity === severity).map((finding) => finding.code);
}

/** Checks the package and expects it refused with the given error code. */
function expectRefused(files: Files, code: string): WorldFinding[] {
  const result = checkWorldPackage(archive(files));
  expect(result.ok).toBe(false);
  expect(codes(result.findings)).toContain(code);
  return result.findings;
}

/** Checks the package and expects it accepted with no error (warnings are allowed). */
function expectAccepted(files: Files): WorldFinding[] {
  const result = checkWorldPackage(archive(files));
  expect(codes(result.findings), JSON.stringify(result.findings)).toEqual([]);
  expect(result.ok).toBe(true);
  return result.findings;
}

/** Sets the type byte of the first entry of a tar archive and recomputes its checksum. */
function withEntryType(gzipped: Buffer, type: string): Buffer {
  const tar = gunzipSync(gzipped);
  const header = tar.subarray(0, 512);
  header.write(type, 156, 1, "latin1");
  header.fill(0x20, 148, 156);
  let sum = 0;
  for (const byte of header) sum += byte;
  header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148, 8, "latin1");
  return gzipSync(tar);
}

/** The test world's figure `wedding-guest`, with its metadata edited. */
function editMetadata(files: Files, figure: string, change: (metadata: Json) => void): Files {
  return edit(files, `avatar/${figure}/metadata.json`, (metadata) => {
    change((metadata.states as Json[])[0] ?? {});
  });
}

describe("the test world", () => {
  it("[MAP-06] the generated test world passes every rule without a finding", () => {
    const result = checkWorldPackage(buildTestWorld());
    expect(result.ok).toBe(true);
    expect(result.findings).toEqual([]);
    if (result.ok) expect(result.package.mapIds.sort()).toEqual(["garten", "kirche", "saal"]);
  });

  it("[MAP-06][MAP-16] the package has its door scene and its figures", () => {
    const result = checkWorldPackage(buildTestWorld());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.package.door?.sheet.frames).toBe(4);
    expect(result.package.door?.glimpse).toBe(true);
    expect(result.package.figures.map((figure) => figure.id)).toEqual([
      "wedding-guest",
      "male-guest",
      "kid",
      "crew",
      "pastor",
      "herold",
      "hund",
    ]);
    // Kind and tier are both mandatory (7.3): the three tiers, the tier of the NPCs and all kinds are in the test world.
    expect(result.package.figures.map((figure) => figure.tier)).toEqual([
      "tier1",
      "tier1",
      "tier1",
      "tier2",
      "tier3",
      "npc",
      "npc",
    ]);
    expect(result.package.figures.map((figure) => figure.type)).toEqual([
      "female",
      "male",
      "child",
      "other",
      "male",
      "other",
      "other",
    ]);
    expect(result.package.manifest.startMap).toBe("kirche");
    expect(result.package.manifest.tileWidth).toBe(64);
    expect(result.package.manifest.tileHeight).toBe(32);
  });
});

describe("the archive and the layout (MAP-16)", () => {
  it("[MAP-16] refuses an archive of more than 40 MB", () => {
    const result = checkWorldPackage(Buffer.alloc(WORLD_LIMITS.archiveBytes + 1));
    expect(codes(result.findings)).toEqual(["archive_too_large"]);
  });

  it("[MAP-16] refuses an archive that unpacks to more than 100 MB", () => {
    const files = world();
    for (let index = 0; index < 21; index++) {
      files[`tilesets/filler-${String(index)}.png`] = Buffer.alloc(5 * MB);
    }
    expectRefused(files, "unpacked_too_large");
  });

  it("[MAP-16] refuses an archive with more than 3000 files and folders", () => {
    const files = world();
    for (let index = 0; index < 3001; index++) {
      files[`tilesets/many-${String(index)}.png`] = Buffer.from("x");
    }
    expectRefused(files, "too_many_files");
  });

  it("[MAP-16] refuses a link in the archive", () => {
    const refused = checkWorldPackage(withEntryType(archive(world()), "2"));
    expect(codes(refused.findings)).toContain("entry_type");
  });

  it("[MAP-16] refuses a path with .. or an absolute path", () => {
    const files = world();
    files["../escape.json"] = json({});
    expectRefused(files, "entry_path");
  });

  it("[MAP-16] refuses a file the layout does not name", () => {
    const files = world();
    files["notes.txt"] = Buffer.from("hello");
    expectRefused(files, "file_not_in_layout");
  });

  it("[MAP-16] refuses a Tiled tileset file, which the package does not take", () => {
    const files = world();
    files["tilesets/boden.tsx"] = Buffer.from("<tileset/>");
    expectRefused(files, "file_not_in_layout");
  });

  it("[MAP-16] refuses a package without its manifest", () => {
    const files = world();
    delete files["manifest.json"];
    expectRefused(files, "file_missing");
  });

  it("[MAP-16] refuses a package without any map", () => {
    const files = world();
    const withoutMaps = Object.fromEntries(
      Object.entries(files).filter(([path]) => !path.startsWith("maps/")),
    );
    expectRefused(withoutMaps, "file_missing");
  });

  it("[MAP-16] refuses a JSON file that is not valid JSON", () => {
    const files = world();
    files["avatar/figures.json"] = Buffer.from("{");
    expectRefused(files, "json_invalid");
  });

  it("[MAP-16] refuses a JSON file of more than 5 MB", () => {
    const files = world();
    files["door/door.json"] = Buffer.alloc(WORLD_LIMITS.jsonBytes + 1, 0x20);
    expectRefused(files, "json_too_large");
  });

  it("[MAP-16] refuses a PNG file of more than 8 MB", () => {
    const files = world();
    files["tilesets/boden.png"] = Buffer.concat([
      encodePng(16, 16, [0, 0, 0]),
      Buffer.alloc(WORLD_LIMITS.imageBytes + 1),
    ]);
    expectRefused(files, "file_too_large");
  });

  it("[MAP-16] refuses a file that is not a PNG where a PNG belongs", () => {
    const files = world();
    files["tilesets/boden.png"] = Buffer.from("not a picture");
    expectRefused(files, "image_not_png");
  });

  it("[MAP-16] refuses a PNG of more than 4096 pixels a side", () => {
    const files = world();
    files["tilesets/boden.png"] = encodePng(WORLD_LIMITS.imageSide + 1, 1, [0, 0, 0]);
    expectRefused(files, "image_size");
  });
});

describe("the manifest (MAP-06, MAP-16)", () => {
  it("[MAP-16] refuses a format version the platform does not read", () => {
    const files = edit(world(), "manifest.json", (m) => {
      m.formatVersion = 1;
    });
    expectRefused(files, "format_version");
  });

  it("[MAP-06] refuses a manifest with the old field tileSize", () => {
    const files = edit(world(), "manifest.json", (m) => {
      delete m.tileWidth;
      delete m.tileHeight;
      m.tileSize = 64;
    });
    expectRefused(files, "json_field");
  });

  it("[MAP-06] refuses a manifest with an unknown field", () => {
    const files = edit(world(), "manifest.json", (m) => {
      m.extra = true;
    });
    expectRefused(files, "json_field");
  });

  it("[MAP-06] refuses a kind that is not zappaloo-world", () => {
    const files = edit(world(), "manifest.json", (m) => {
      m.kind = "zappaloo-theme";
    });
    expectRefused(files, "json_field");
  });

  it("[MAP-06] refuses a tile width outside 8–128", () => {
    const files = edit(world(), "manifest.json", (m) => {
      m.tileWidth = 4;
    });
    expectRefused(files, "json_field");
  });

  it("[MAP-06] refuses a start map that is not in the package", () => {
    const files = edit(world(), "manifest.json", (m) => {
      m.startMap = "nirgendwo";
    });
    expectRefused(files, "map_reference");
  });

  it("[MAP-06] accepts $schema, which only names the schema for editors", () => {
    const files = edit(world(), "manifest.json", (m) => {
      m.$schema = "https://example.org/world-manifest.v4.schema.json";
    });
    expectAccepted(files);
  });
});

describe("the maps: format and layers (MAP-02, MAP-06)", () => {
  it("[MAP-06] refuses a map id that is not 1–40 characters of a–z, 0–9 and -", () => {
    const files = world();
    files["maps/Big_Map.json"] = files["maps/saal.json"] ?? Buffer.alloc(0);
    expectRefused(files, "map_id");
  });

  it("[MAP-06] accepts a map name of 1–60 characters, and a map without a name", () => {
    expectAccepted(
      edit(world(), "maps/saal.json", (m) => {
        setMapName(m, "Saal, 60 Zeichen");
      }),
    );
    const unnamed = edit(world(), "maps/saal.json", (m) => {
      m.properties = [];
    });
    expectAccepted(unnamed);
  });

  it("[MAP-06] refuses a map name of more than 60 characters", () => {
    expectRefused(
      edit(world(), "maps/saal.json", (m) => {
        setMapName(m, "x".repeat(61));
      }),
      "map_property",
    );
  });

  it("[MAP-06] refuses a map that is not valid JSON", () => {
    const files = world();
    files["maps/saal.json"] = Buffer.from("{");
    expectRefused(files, "json_invalid");
  });

  it("[MAP-06] refuses a map that is not isometric", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      m.orientation = "orthogonal";
    });
    expectRefused(files, "map_format");
  });

  it("[MAP-06] refuses an infinite map", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      m.infinite = true;
    });
    expectRefused(files, "map_format");
  });

  it.each([
    ["renderorder", (m: Json) => (m.renderorder = "left-down")],
    ["parallax origin", (m: Json) => (m.parallaxoriginx = 12)],
  ])("[MAP-06][GAME-20] refuses unsupported map %s", (_setting, change) => {
    const files = edit(world(), "maps/saal.json", change);
    expectRefused(files, "map_format");
  });

  it.each([
    ["x", (layer: Json) => (layer.x = 1)],
    ["y", (layer: Json) => (layer.y = 1)],
    ["offsetx", (layer: Json) => (layer.offsetx = 1)],
    ["offsety", (layer: Json) => (layer.offsety = 1)],
    ["opacity", (layer: Json) => (layer.opacity = 0.5)],
    ["tintcolor", (layer: Json) => (layer.tintcolor = "#ff0000")],
    ["parallaxx", (layer: Json) => (layer.parallaxx = 0.5)],
    ["parallaxy", (layer: Json) => (layer.parallaxy = 0.5)],
    ["blendmode", (layer: Json) => (layer.blendmode = "multiply")],
    ["repeatx", (layer: Json) => (layer.repeatx = true)],
  ])("[MAP-06][GAME-20] refuses non-default layer %s", (_setting, change) => {
    const files = edit(world(), "maps/kirche.json", (m) => change(layerNamed(m, "boden")));
    expectRefused(files, "map_layer");
  });

  it("[MAP-06][GAME-20] refuses a hidden group because visibility is inherited", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const group = (m.layers as Json[]).find((layer) => layer.type === "group");
      if (group === undefined) throw new Error("no group layer");
      group.visible = false;
    });
    expectRefused(files, "map_layer");
  });

  it("[MAP-06][GAME-20] refuses index draw order on an object layer", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const layer = allLayers(m.layers as Json[]).find((item) => item.type === "objectgroup");
      if (layer === undefined) throw new Error("no object layer");
      layer.draworder = "index";
    });
    expectRefused(files, "map_layer");
  });

  it("[MAP-06][GAME-20] refuses an individually hidden map object", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      objectNamed(m, "altar").visible = false;
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06][GAME-20] refuses unsupported tile-object alignment", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      tilesetNamed(m, "gebaeude").objectalignment = "center";
    });
    expectRefused(files, "map_tileset");
  });

  it.each(["bottom", undefined])(
    "[MAP-06][GAME-20] accepts bottom objectalignment %s and a zero tile offset",
    (alignment) => {
      const files = edit(world(), "maps/kirche.json", (m) => {
        const tileset = tilesetNamed(m, "gebaeude");
        if (alignment === undefined) delete tileset.objectalignment;
        else tileset.objectalignment = alignment;
        tileset.tileoffset = { x: 0, y: 0 };
      });
      expectAccepted(files);
    },
  );

  it("[MAP-06][GAME-20] refuses bottom-left alignment for tile objects", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      tilesetNamed(m, "gebaeude").objectalignment = "bottomleft";
    });
    expectRefused(files, "map_tileset");
  });

  it("[MAP-06][GAME-20] refuses non-zero tileset offsets", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      tilesetNamed(m, "gebaeude").tileoffset = { x: 7.5, y: -3 };
    });
    expectRefused(files, "map_tileset");
  });

  it("[MAP-06][GAME-20] refuses scaled tile objects", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      objectNamed(m, "altar").width = 32;
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06][GAME-20] refuses flipped or rotated tiles in a tile layer", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const layer = layerNamed(m, "boden");
      if (Array.isArray(layer.data)) {
        layer.data[0] = 0x80000001;
      } else if (typeof layer.data === "string") {
        const data = Buffer.from(layer.data, "base64");
        data.writeUInt32LE(0x80000001);
        layer.data = data.toString("base64");
      } else {
        throw new Error("the layer has no tile data");
      }
    });
    expectRefused(files, "map_layer");
  });

  it("[MAP-06] refuses tiles that are not of the package's tile size", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      m.tilewidth = 32;
    });
    expectRefused(files, "map_format");
  });

  it("[MAP-06] refuses a map larger than 200 × 200 tiles", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      m.width = 201;
    });
    expectRefused(files, "map_format");
  });

  it("[MAP-06] refuses an image layer", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      (m.layers as Json[]).push({
        type: "imagelayer",
        name: "bild",
        id: 99,
        visible: true,
        image: "x.png",
      });
    });
    expectRefused(files, "map_layer");
  });

  it("[MAP-06] reads group layers recursively, in the order of the file", () => {
    const result = checkWorldPackage(buildTestWorld());
    expect(result.ok).toBe(true);
    const kirche = read(testWorldFiles(), "maps/kirche.json");
    expect((kirche.layers as Json[]).some((layer) => layer.type === "group")).toBe(true);
  });

  it("[MAP-06] refuses a group that holds an image layer", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const group = (m.layers as Json[]).find((layer) => layer.name === "Terrain");
      if (group === undefined) throw new Error("no group Terrain");
      (group.layers as Json[]).push({ type: "imagelayer", name: "bild", id: 99, visible: true });
    });
    expectRefused(files, "map_layer");
  });

  it("[MAP-06] refuses compressed tile data", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      const layer = layerNamed(m, "boden");
      layer.compression = "zlib";
    });
    expectRefused(files, "map_layer");
  });

  it("[MAP-06] refuses a map without a tile layer besides collision", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      m.layers = (m.layers as Json[]).filter((layer) => layer.name !== "boden");
    });
    expectRefused(files, "map_layer");
  });

  it("[MAP-06] refuses a layer that does not hold the tiles of the map", () => {
    const files = edit(world(), "maps/garten.json", (m) => {
      const layer = layerNamed(m, "boden");
      layer.data = [1, 2, 3];
    });
    expectRefused(files, "map_layer");
  });

  it("[MAP-06] refuses a Base64 layer that is not whole tile ids", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      const layer = layerNamed(m, "boden");
      layer.data = Buffer.alloc(3).toString("base64");
    });
    expectRefused(files, "map_layer");
  });

  it("[MAP-06] refuses a tile id that no tileset holds", () => {
    const files = edit(world(), "maps/garten.json", (m) => {
      const layer = layerNamed(m, "boden");
      (layer.data as number[])[0] = 999;
    });
    expectRefused(files, "map_tiles");
  });
});

describe("the maps: tilesets (MAP-02, MAP-06)", () => {
  it("[MAP-06] refuses an external tileset", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      (m.tilesets as Json[])[0] = {
        firstgid: 1,
        name: "boden",
        source: "boden.tsx",
        tilewidth: 64,
        tileheight: 32,
      };
    });
    expectRefused(files, "map_tileset");
  });

  it("[MAP-06] refuses an image that is not in tilesets/", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      tilesetAt(m, 0).image = "boden.png";
    });
    expectRefused(files, "map_tileset");
  });

  it("[MAP-06] refuses a tileset image that is missing from the package", () => {
    const files = world();
    delete files["tilesets/dekor.png"];
    expectRefused(files, "map_tileset");
  });

  it("[MAP-06] refuses a sheet image that is not a whole number of tiles", () => {
    const files = world();
    files["tilesets/dekor.png"] = encodePng(70, 32, [0, 0, 0]);
    expectRefused(files, "map_tileset");
  });

  it("[MAP-06] refuses a tileset whose tiles are not of the package's tile size", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      tilesetAt(m, 0).tilewidth = 32;
    });
    expectRefused(files, "map_tileset");
  });

  it("[MAP-32] accepts the cliff of tall tiles of the test world", () => {
    const garten = read(world(), "maps/garten.json");
    const cliff = (garten.tilesets as Json[]).find((tileset) => tileset.name === "fels");
    expect(cliff?.tileheight).toBe(96);
    expectAccepted(world());
  });

  describe("the layer property cloudbank", () => {
    const setBank = (files: Files, layer: string, value: unknown): Files =>
      edit(files, "maps/garten.json", (m) => {
        const target = layerNamed(m, layer);
        // The other properties stay (the roles of MAP-37).
        target.properties = [
          ...((target.properties as Json[] | undefined) ?? []).filter(
            (item) => item.name !== "cloudbank",
          ),
          { name: "cloudbank", type: "string", value },
        ];
      });

    it("[MAP-35] accepts foot and top on tile layers (the test world has both)", () => {
      const garten = read(world(), "maps/garten.json");
      expect(layerNamed(garten, "fels").properties).toContainEqual({
        name: "cloudbank",
        type: "string",
        value: "foot",
      });
      expect(layerNamed(garten, "fels-hinten").properties).toContainEqual({
        name: "cloudbank",
        type: "string",
        value: "top",
      });
      expectAccepted(world());
      expectAccepted(setBank(world(), "boden", "top"));
    });

    it("[MAP-35] accepts clear on a tile layer, drawn or hidden", () => {
      expectAccepted(setBank(world(), "boden", "clear"));
      const hidden = edit(setBank(world(), "boden", "clear"), "maps/garten.json", (m) => {
        layerNamed(m, "boden").visible = false;
      });
      expectAccepted(hidden);
    });

    it("[MAP-35] accepts a layer without the property", () => {
      const files = edit(world(), "maps/garten.json", (m) => {
        layerNamed(m, "fels").properties = [{ name: "role", type: "string", value: "face" }];
      });
      expectAccepted(files);
    });

    it("[MAP-37] refuses foot on a face layer: a front cliff does not stand on a level (W2)", () => {
      const findings = expectRefused(setBank(world(), "fels-hinten", "foot"), "map_layer");
      expect(findings.find((finding) => finding.code === "map_layer")?.object).toBe("fels-hinten");
    });

    it.each([["middle"], [true], [1], [""]])("[MAP-35] refuses the value %j", (value) => {
      const findings = expectRefused(setBank(world(), "fels", value), "map_layer");
      expect(findings.find((finding) => finding.code === "map_layer")?.object).toBe("fels");
    });

    it.each([["Gameplay"], ["collision"]])(
      "[MAP-35] warns that the property is unused on the layer %s",
      (layer) => {
        const result = checkWorldPackage(archive(setBank(world(), layer, "foot")));
        expect(result.ok).toBe(true);
        expect(
          result.findings.filter((finding) => finding.code === "property_unknown"),
        ).toMatchObject([{ severity: "warning", object: layer }]);
      },
    );
  });

  describe("the layer property role (MAP-37)", () => {
    const setRole = (files: Files, layer: string, value: unknown): Files =>
      edit(files, "maps/garten.json", (m) => {
        const target = layerNamed(m, layer);
        target.properties = [
          ...((target.properties as Json[] | undefined) ?? []).filter(
            (item) => item.name !== "role",
          ),
          { name: "role", type: "string", value },
        ];
      });

    it("[MAP-37] accepts the walking layer and the face layers of the test world, and a map without roles", () => {
      const garten = read(world(), "maps/garten.json");
      expect(layerNamed(garten, "boden").properties).toContainEqual({
        name: "role",
        type: "string",
        value: "ground",
      });
      expect(layerNamed(garten, "fels-hinten").properties).toContainEqual({
        name: "role",
        type: "string",
        value: "face",
      });
      expectAccepted(world());
    });

    it("[MAP-37] refuses a role that is neither ground nor face", () => {
      const findings = expectRefused(setRole(world(), "fels", "rim"), "map_layer");
      expect(findings.find((finding) => finding.code === "map_layer")?.object).toBe("fels");
    });

    it("[MAP-37] refuses a face layer before the walking layer", () => {
      const files = edit(world(), "maps/garten.json", (m) => {
        const layers = m.layers as { name: string }[];
        const from = layers.findIndex((layer) => layer.name === "fels-hinten");
        const [layer] = layers.splice(from, 1);
        // Before the walking layer (and its object layer).
        layers.unshift(layer as { name: string });
      });
      const findings = expectRefused(files, "map_layer");
      expect(findings.find((finding) => finding.code === "map_layer")?.detail).toContain(
        "before the walking layer",
      );
    });

    it("[MAP-37] refuses a face layer on a map without a walking layer", () => {
      const files = edit(world(), "maps/garten.json", (m) => {
        layerNamed(m, "boden").properties = [];
      });
      const findings = expectRefused(files, "map_layer");
      expect(findings.map((finding) => finding.object).sort()).toEqual(["fels-hinten"]);
    });

    it("[MAP-37] refuses a face layer with no object layer after it", () => {
      const files = edit(world(), "maps/garten.json", (m) => {
        m.layers = (m.layers as { type: string; name: string }[]).filter(
          (layer, index, all) =>
            layer.type !== "objectgroup" || index < all.findIndex((l) => l.name === "fels"),
        );
      });
      const findings = expectRefused(files, "map_layer");
      expect(findings.some((finding) => finding.detail.includes("no object layer follows"))).toBe(
        true,
      );
    });

    it.each([["Gameplay"], ["collision"]])(
      "[MAP-37] warns that the property is unused on the layer %s",
      (layer) => {
        const result = checkWorldPackage(archive(setRole(world(), layer, "face")));
        expect(result.ok).toBe(true);
        expect(
          result.findings.filter((finding) => finding.code === "property_unknown"),
        ).toMatchObject([{ severity: "warning", object: layer }]);
      },
    );

    it("[MAP-37] warns that the role of a group layer is unused, like a misplaced cloudbank", () => {
      const files = edit(world(), "maps/garten.json", (m) => {
        (m.layers as Json[]).push({
          type: "group",
          id: 90,
          name: "Gruppe",
          visible: true,
          opacity: 1,
          x: 0,
          y: 0,
          layers: [],
          properties: [{ name: "role", type: "string", value: "ground" }],
        });
      });
      const result = checkWorldPackage(archive(files));
      expect(result.ok).toBe(true);
      expect(
        result.findings.filter((finding) => finding.code === "property_unknown"),
      ).toMatchObject([{ severity: "warning", object: "Gruppe" }]);
    });
  });

  it("[MAP-32] accepts a sheet tile of one to eight times the world's tile height", () => {
    for (const rows of [1, 2, 4, 8]) {
      const files = world();
      files["tilesets/fels.png"] = encodePng(128, rows * 32, [0, 0, 0]);
      const edited = edit(files, "maps/garten.json", (m) => {
        const cliff = tilesetNamed(m, "fels");
        cliff.tileheight = rows * 32;
        cliff.imageheight = rows * 32;
      });
      expectAccepted(edited);
    }
  });

  it("[MAP-32] refuses a sheet tile that is not a whole multiple of the tile height, or higher than eight tiles", () => {
    for (const height of [40, 48, 288]) {
      const files = world();
      files["tilesets/fels.png"] = encodePng(128, height, [0, 0, 0]);
      const edited = edit(files, "maps/garten.json", (m) => {
        const cliff = tilesetNamed(m, "fels");
        cliff.tileheight = height;
        cliff.imageheight = height;
      });
      expectRefused(edited, "map_tileset");
    }
  });

  it("[MAP-32] refuses a sheet tile that is wider than the world's tile", () => {
    const files = world();
    files["tilesets/fels.png"] = encodePng(256, 96, [0, 0, 0]);
    const edited = edit(files, "maps/garten.json", (m) => {
      const cliff = tilesetNamed(m, "fels");
      cliff.tilewidth = 128;
      cliff.imagewidth = 256;
    });
    expectRefused(edited, "map_tileset");
  });

  it("[MAP-06] refuses overlapping tile ids of two tilesets", () => {
    const files = edit(world(), "maps/garten.json", (m) => {
      tilesetAt(m, 1).firstgid = 2;
    });
    expectRefused(files, "map_tileset");
  });

  it("[MAP-06] refuses an image-collection tile whose image is not in tilesets/", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const collection = tilesetNamed(m, "gebaeude");
      tileAt(collection, 0).image = "haus.png";
    });
    expectRefused(files, "map_tileset");
  });

  it("[MAP-06] refuses an image-collection tile whose declared size is not its PNG", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const collection = tilesetNamed(m, "gebaeude");
      tileAt(collection, 0).imagewidth = 64;
    });
    expectRefused(files, "map_tileset");
  });

  it("[MAP-06] accepts an image collection with gaps in its tile ids", () => {
    expectAccepted(world());
  });

  it("[MAP-06][MAP-16] accepts a sheet tileset whose tiles carry properties from Tiled", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      tilesetAt(m, 0).tiles = [
        { id: 1, properties: [{ name: "kind", type: "string", value: "wand" }] },
      ];
    });
    expectAccepted(files);
  });

  it("[MAP-06][MAP-16] refuses a guide on a tile of a sheet tileset", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      tilesetAt(m, 0).tiles = [
        {
          id: 1,
          objectgroup: {
            type: "objectgroup",
            name: "",
            draworder: "index",
            objects: [{ id: 1, name: "collision", x: 0, y: 0, width: 16, height: 16 }],
          },
        },
      ];
    });
    expectRefused(files, "map_guide");
  });

  it("[MAP-06][MAP-16] refuses an image-collection tile without its declared image size", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      delete tileAt(tilesetNamed(m, "gebaeude"), 0).imagewidth;
    });
    expectRefused(files, "map_tileset");
  });
});

describe("the objects (MAP-02, MAP-06)", () => {
  it("[MAP-06] refuses a map without its spawn point start", () => {
    const files = edit(world(), "maps/garten.json", (m) => {
      const layer = layerNamed(m, "Gameplay");
      layer.objects = (layer.objects as Json[]).filter((object) => object.name !== "start");
    });
    expectRefused(files, "map_reference");
  });

  it("[MAP-06] refuses an object type that is not known", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      objectNamed(m, "tanzflaeche").type = "bühne";
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] refuses an untyped object that is not a point", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      const layer = layerNamed(m, "Gameplay");
      (layer.objects as Json[]).push({
        id: 900,
        name: "ohne",
        x: 1,
        y: 1,
        width: 8,
        height: 8,
        rotation: 0,
        visible: true,
      });
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] refuses an object of a shape its type does not take", () => {
    // An NPC is a point.
    const files = edit(world(), "maps/kirche.json", (m) => {
      objectNamed(m, "kuester").point = undefined;
      objectNamed(m, "kuester").polygon = [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
        { x: 4, y: 4 },
      ];
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] refuses an ellipse", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      objectNamed(m, "tanzflaeche").ellipse = true;
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] refuses a border that is not a polygon", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const object = objectOfType(m, "border");
      delete object.polygon;
      object.width = 10;
      object.height = 10;
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] accepts collision and border polygons", () => {
    const files = edit(world(), "maps/garten.json", (m) => {
      const layer = layerNamed(m, "Gameplay");
      (layer.objects as Json[]).push({
        id: 901,
        type: "collision",
        name: "",
        x: 200,
        y: 40,
        rotation: 0,
        visible: true,
        polygon: [
          { x: 0, y: 0 },
          { x: 40, y: 0 },
          { x: 20, y: 30 },
        ],
      });
    });
    expectAccepted(files);
  });

  it("[MAP-06] refuses a rotated object", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      objectNamed(m, "altar").rotation = 90;
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] refuses a flipped tile object", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const altar = objectNamed(m, "altar");
      altar.gid = (altar.gid as number) + 0x80000000; // Tiled stores the flip bits as an unsigned value
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] refuses a name that is used twice among the spawn points, portals and clickable objects", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      objectNamed(m, "sprecher").name = "start";
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] refuses a clickable object without a valid name", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      objectNamed(m, "sprecher").name = "Sprecher";
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] refuses a portal that is a rectangle: a portal is a tile object (14.2)", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const portal = objectNamed(m, "zum-garten");
      delete portal.gid;
      portal.width = 64;
      portal.height = 32;
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] a portal needs no trigger polygon: it is clicked like a clickable object (story 6.2c.2)", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const portals = tilesetNamed(m, "portale");
      expect(tileAt(portals, 0).objectgroup).toBeUndefined();
    });
    expectAccepted(files);
  });

  it("[MAP-06] a portal may name an approach point", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "zum-garten"), "approach", "anfahrt", "string");
    });
    expect(codes(expectAccepted(files), "warning")).not.toContain("property_unknown");
  });

  it("[MAP-06] accepts a trigger area that is a rectangle, as well as a polygon", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const portals = tilesetNamed(m, "portale");
      tileAt(portals, 0).objectgroup = {
        type: "objectgroup",
        name: "",
        draworder: "index",
        objects: [{ id: 1, name: "trigger", x: 0, y: 0, width: 64, height: 32 }],
      };
    });
    expectAccepted(files);
  });

  it("[MAP-06] refuses a tile with two trigger polygons", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const portals = tilesetNamed(m, "portale");
      const trigger = (id: number) => ({
        id,
        name: "trigger",
        x: 0,
        y: 0,
        polygon: [
          { x: 0, y: 0 },
          { x: 4, y: 0 },
          { x: 0, y: 4 },
        ],
      });
      tileAt(portals, 0).objectgroup = {
        type: "objectgroup",
        name: "",
        draworder: "index",
        objects: [trigger(1), trigger(2)],
      };
    });
    expectRefused(files, "map_guide");
  });

  it("[MAP-06] refuses a portal without a name", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      objectNamed(m, "zum-garten").name = "";
    });
    expectRefused(files, "map_object");
  });

  it("[MAP-06] a portal's former marker property is not used: a portal's tile is its arrow, so the property is a warning", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "zum-garten"), "marker", 9, "object");
    });
    const findings = expectAccepted(files);
    expect(codes(findings, "warning")).toContain("property_unknown");
  });

  it("[MAP-08] a portal without target is a warning: it does nothing yet, and the package imports", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      const portal = objectNamed(m, "zum-garten");
      removeProperty(portal, "targetMap");
      removeProperty(portal, "targetSpawn");
    });
    const findings = expectAccepted(files);
    expect(codes(findings, "warning")).toContain("portal_no_target");
  });

  it("[MAP-06] refuses a portal with a target map but no target spawn", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      removeProperty(objectNamed(m, "zum-garten"), "targetSpawn");
    });
    expectRefused(files, "map_property");
  });

  it("[MAP-08] refuses a portal whose target map is not in the package", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      setProperty(objectNamed(m, "zum-garten"), "targetMap", "nirgendwo");
    });
    expectRefused(files, "map_reference");
  });

  it("[MAP-06] refuses an approach point that is not a point without a type", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "schild"), "approach", "pastor");
    });
    expectRefused(files, "map_reference");
  });

  it("[MAP-06] refuses an action that is not page, content, dialog or minigame", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "altar"), "action", "tanz");
    });
    expectRefused(files, "map_property");
  });

  it("[MAP-06] refuses an action page without its page", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      removeProperty(objectNamed(m, "altar"), "page");
    });
    expectRefused(files, "map_property");
  });

  it("[MAP-06] refuses a page that is neither built in nor a content page", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "altar"), "page", "einladung");
    });
    expectRefused(files, "map_property");
  });

  it("[MAP-06] accepts a content page as p/<slug>", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "altar"), "page", "p/anreise");
    });
    expectAccepted(files);
  });

  it("[MAP-06] refuses a dialogue action without its contentId", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      removeProperty(objectNamed(m, "pastor"), "contentId");
    });
    expectRefused(files, "map_property");
  });

  it("[MAP-06] refuses a minigame action without its minigameId", () => {
    const files = edit(world(), "maps/garten.json", (m) => {
      removeProperty(objectNamed(m, "spiel"), "minigameId");
    });
    expectRefused(files, "map_property");
  });

  it("[MAP-06] refuses a label of more than 40 characters", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "altar"), "label", "x".repeat(41));
    });
    expectRefused(files, "map_property");
  });

  it("[MAP-06] refuses a hidden flag that is not true or false", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "osterei"), "hidden", "ja");
    });
    expectRefused(files, "map_property");
  });

  it("[MAP-06] a hidden layer still applies its objects: a collision in it counts as collision", () => {
    const files = edit(world(), "maps/garten.json", (m) => {
      // The Gameplay layer is hidden, its wander area and portals still apply; a collision polygon too.
      const layer = layerNamed(m, "Gameplay");
      layer.visible = false;
      (layer.objects as Json[]).push({
        id: 902,
        type: "collision",
        name: "",
        x: 10,
        y: 10,
        rotation: 0,
        visible: true,
        polygon: [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 5, y: 9 },
        ],
      });
      // The tile collision layer is removed, so only the hidden collision object blocks.
      m.layers = (m.layers as Json[]).filter((item) => item.name !== "collision");
    });
    const findings = expectAccepted(files);
    expect(codes(findings, "warning")).not.toContain("map_collision");
  });
});

describe("tile guides: collision, trigger and occlusion (MAP-02, GAME-19)", () => {
  it("[MAP-02][MAP-06] refuses a guide of a tile that is not a collision or trigger shape", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const collection = tilesetNamed(m, "gebaeude");
      tileAt(collection, 0).objectgroup = {
        type: "objectgroup",
        name: "",
        objects: [
          {
            id: 1,
            name: "licht",
            x: 0,
            y: 0,
            polyline: [
              { x: 0, y: 0 },
              { x: 5, y: 5 },
            ],
          },
        ],
      };
    });
    expectRefused(files, "map_guide");
  });

  const hiddenCollisionGuide = (m: Json): void => {
    tileAt(tilesetNamed(m, "gebaeude"), 0).objectgroup = {
      type: "objectgroup",
      name: "",
      objects: [
        {
          id: 1,
          name: "collision",
          x: 0,
          y: 0,
          visible: false,
          polygon: [
            { x: 0, y: 0 },
            { x: 8, y: 0 },
            { x: 0, y: 8 },
          ],
        },
      ],
    };
  };

  it("[MAP-22] accepts a tile guide that is hidden in Tiled", () => {
    expectAccepted(edit(world(), "maps/kirche.json", hiddenCollisionGuide));
  });

  it("[MAP-02][GAME-19] accepts image-local occlusion polylines", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const collection = tilesetNamed(m, "gebaeude");
      const tile = tileAt(collection, 0);
      tile.objectgroup = {
        type: "objectgroup",
        name: "",
        objects: [
          {
            id: 3,
            name: "occlusion",
            x: 0,
            y: 0,
            polyline: [
              { x: 0, y: 0 },
              { x: 5, y: 5 },
            ],
          },
        ],
      };
    });
    expectAccepted(files);
  });

  it("[MAP-02][MAP-06][GAME-19] refuses multiple occlusion lines on one tile", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const collection = tilesetNamed(m, "gebaeude");
      tileAt(collection, 0).objectgroup = {
        type: "objectgroup",
        name: "",
        objects: [3, 4].map((id) => ({
          id,
          name: "occlusion",
          x: 0,
          y: 0,
          polyline: [
            { x: 0, y: 0 },
            { x: 5, y: 5 },
          ],
        })),
      };
    });
    expectRefused(files, "map_guide");
  });

  it("[MAP-02][MAP-06][GAME-19] refuses occlusion guides with fewer than two points", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const collection = tilesetNamed(m, "gebaeude");
      tileAt(collection, 0).objectgroup = {
        type: "objectgroup",
        name: "",
        objects: [
          {
            id: 3,
            name: "occlusion",
            x: 0,
            y: 0,
            polyline: [{ x: 0, y: 0 }],
          },
        ],
      };
    });
    expectRefused(files, "map_guide");
  });

  it("[MAP-02][MAP-06] a placed tile with a collision guide makes the map collide, without any other collision", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      m.layers = (m.layers as Json[]).filter((item) => item.name !== "collision");
      const groups = (m.layers as Json[]).filter((item) => item.type === "group");
      for (const group of groups) {
        group.layers = (group.layers as Json[]).map((item) =>
          item.type === "objectgroup"
            ? {
                ...item,
                objects: (item.objects as Json[]).filter(
                  (object) => object.type !== "collision" && object.type !== "border",
                ),
              }
            : item,
        );
      }
    });
    const findings = expectAccepted(files);
    expect(codes(findings, "warning")).not.toContain("map_collision");
  });
});

describe("warnings (MAP-08): listed, the package is still accepted", () => {
  it("[MAP-06] a property the type does not use is a warning", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "altar"), "contentID", "anreise");
    });
    const findings = expectAccepted(files);
    expect(codes(findings, "warning")).toContain("property_unknown");
  });

  it("[MAP-06] the camera zoom is fixed at 2: a cameraZoom on a map is a warning and not read", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      m.properties = [
        ...((m.properties as Json[] | undefined) ?? []),
        { name: "cameraZoom", type: "float", value: 3 },
      ];
    });
    const findings = expectAccepted(files);
    expect(findings.some((finding) => finding.detail.includes("fixed at 2"))).toBe(true);
  });

  it("[MAP-06] a map property such as programItem is a warning", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      m.properties = [
        ...((m.properties as Json[] | undefined) ?? []),
        { name: "programItem", type: "string", value: "x" },
      ];
    });
    const findings = expectAccepted(files);
    expect(codes(findings, "warning")).toContain("property_unknown");
  });

  it("[MAP-06] a map without collisions is a warning", () => {
    const files = edit(world(), "maps/garten.json", (m) => {
      m.layers = (m.layers as Json[]).filter((layer) => layer.name !== "collision");
      const objects = layerNamed(m, "Gameplay");
      objects.objects = (objects.objects as Json[]).filter(
        (object) =>
          object.type !== "wander" && object.type !== "collision" && object.type !== "border",
      );
    });
    const findings = expectAccepted(files);
    expect(codes(findings, "warning")).toContain("map_collision");
  });

  it("[MAP-08] a PNG in tilesets/ that no map uses is a warning", () => {
    const files = world();
    files["tilesets/unused.png"] = encodePng(64, 32, [0, 0, 0]);
    const findings = expectAccepted(files);
    expect(codes(findings, "warning")).toContain("tileset_unused");
  });
});

describe("the figures (AVA-01, AVA-02, MAP-16)", () => {
  it("[MAP-06] refuses a package without avatar/figures.json", () => {
    const files = world();
    delete files["avatar/figures.json"];
    expectRefused(files, "file_missing");
  });

  it("[MAP-06] refuses figures.json with an unknown field", () => {
    const files = edit(world(), "avatar/figures.json", (f) => {
      f.extra = true;
    });
    expectRefused(files, "json_field");
  });

  it("[MAP-06] refuses two figures with the same id", () => {
    const files = edit(world(), "avatar/figures.json", (f) => {
      (f.figures as Json[])[1] = { id: "wedding-guest", metadata: "male-guest/metadata.json" };
    });
    expectRefused(files, "figure_list");
  });

  const manyFigures = (count: number) => (f: Json) => {
    f.figures = Array.from({ length: count }, (_, index) => ({
      id: `figur-${String(index)}`,
      type: "other",
      tier: index === 0 ? "tier1" : "npc",
      metadata: "male-guest/metadata.json",
    }));
  };

  it("[MAP-22] version 3 accepts 100 figures and refuses 101", () => {
    const hundred = edit(world(), "avatar/figures.json", manyFigures(100));
    expect(codes(checkWorldPackage(archive(hundred)).findings)).not.toContain("figure_list");
    expectRefused(edit(world(), "avatar/figures.json", manyFigures(101)), "figure_list");
  });

  it("[AVA-01][MAP-06] refuses a figure without a tier", () => {
    const files = edit(world(), "avatar/figures.json", (f) => {
      const [first] = f.figures as Json[];
      if (first) delete first.tier;
    });
    expectRefused(files, "figure_list");
  });

  it("[AVA-01][MAP-06] refuses a figure without a kind: other is a kind of its own", () => {
    const files = edit(world(), "avatar/figures.json", (f) => {
      const [first] = f.figures as Json[];
      if (first) delete first.type;
    });
    expectRefused(files, "figure_list");
  });

  it("[AVA-01][MAP-06] refuses a tier or a kind that the format does not know", () => {
    for (const change of [{ tier: "tier4" }, { type: "robot" }]) {
      const files = edit(world(), "avatar/figures.json", (f) => {
        const figures = f.figures as Json[];
        figures[0] = { ...figures[0], ...change };
      });
      expectRefused(files, "figure_list");
    }
  });

  it("[AVA-01][MAP-06] refuses a world without a tier1 figure: the guests would have none to choose", () => {
    const files = edit(world(), "avatar/figures.json", (f) => {
      for (const figure of f.figures as Json[]) figure.tier = "tier2";
    });
    expectRefused(files, "figure_list");
  });

  it("[MAP-06] refuses a world without any figure", () => {
    const files = edit(world(), "avatar/figures.json", (f) => {
      f.figures = [];
    });
    expectRefused(files, "figure_list");
  });

  it("[MAP-06] refuses a figure id that is not 1–40 characters of a–z, 0–9 and -", () => {
    const files = edit(world(), "avatar/figures.json", (f) => {
      (f.figures as Json[])[0] = { id: "Gast Erika", metadata: "wedding-guest/metadata.json" };
    });
    expectRefused(files, "figure_list");
  });

  it("[MAP-06] refuses a figure label of more than 30 characters", () => {
    const files = edit(world(), "avatar/figures.json", (f) => {
      (f.figures as Json[])[0] = {
        id: "gast",
        label: "x".repeat(31),
        metadata: "wedding-guest/metadata.json",
      };
    });
    expectRefused(files, "figure_list");
  });

  it("[MAP-06] a figure without a label is accepted", () => {
    expectAccepted(world());
  });

  it("[MAP-06] refuses a figure whose metadata is missing", () => {
    const files = world();
    delete files["avatar/male-guest/metadata.json"];
    expectRefused(files, "file_missing");
  });

  it("[MAP-06] refuses metadata that is not a PixelLab metadata file", () => {
    const files = world();
    files["avatar/male-guest/metadata.json"] = json({ group_id: "x" });
    expectRefused(files, "figure_metadata");
  });

  it("[MAP-06] the metadata's other fields are ignored, which is the exception to the unknown-field rule", () => {
    const files = editMetadata(world(), "male-guest", (state) => {
      state.prompt = "frei";
      state.anything = { an: "other" };
    });
    expectAccepted(files);
  });

  it("[MAP-06] refuses a frame that is missing", () => {
    const files = world();
    delete files["avatar/male-guest/Idle/rotations/east.png"];
    expectRefused(files, "file_missing");
  });

  it("[MAP-06] refuses a frame that is not the size of the canvas", () => {
    const files = world();
    files["avatar/male-guest/Idle/rotations/east.png"] = encodePng(32, 32, [0, 0, 0]);
    expectRefused(files, "figure_frame");
  });

  it("[MAP-06] refuses a walk whose directions do not have the same number of frames", () => {
    const files = editMetadata(world(), "male-guest", (state) => {
      const walking = ((state.frames as Json).animations as Json).walking as Json;
      walking.north = (walking.north as string[]).slice(1);
    });
    expectRefused(files, "figure_frame");
  });

  it("[MAP-06] refuses a walk of more than 16 frames", () => {
    const files = editMetadata(world(), "male-guest", (state) => {
      const walking = ((state.frames as Json).animations as Json).walking as Json;
      for (const direction of ["south", "west", "east", "north"]) {
        walking[direction] = Array.from({ length: 17 }, () => (walking[direction] as string[])[0]);
      }
    });
    expectRefused(files, "figure_frame");
  });

  it("[MAP-06] refuses a canvas larger than 256 pixels a side", () => {
    const files = editMetadata(world(), "male-guest", (state) => {
      (state.character as Json).size = { width: 300, height: 300 };
    });
    expectRefused(files, "figure_frame");
  });

  it("[MAP-06] refuses a frame outside the figure's folder", () => {
    const files = editMetadata(world(), "male-guest", (state) => {
      ((state.frames as Json).rotations as Json).south =
        "../wedding-guest/Idle/rotations/south.png";
    });
    expectRefused(files, "figure_frame");
  });

  it("[MAP-06][MAP-16] refuses a frame whose name has a space", () => {
    const files = editMetadata(world(), "wedding-guest", (state) => {
      ((state.frames as Json).rotations as Json).south = "Idle/rotations/frame 0.png";
    });
    files["avatar/wedding-guest/Idle/rotations/frame 0.png"] = encodePng(16, 16, [0, 0, 0]);
    expectRefused(files, "figure_frame");
  });

  it("[MAP-06][MAP-16] refuses a frame that is not a PNG", () => {
    const files = editMetadata(world(), "wedding-guest", (state) => {
      ((state.frames as Json).rotations as Json).south = "Idle/rotations/metadata.json";
    });
    files["avatar/wedding-guest/Idle/rotations/metadata.json"] = json({});
    expectRefused(files, "figure_frame");
  });

  it("[MAP-16] refuses a PNG in avatar/ that no figure names", () => {
    const files = world();
    files["avatar/male-guest/Idle/extra.png"] = encodePng(16, 16, [0, 0, 0]);
    expectRefused(files, "file_unreferenced");
  });

  it("[MAP-16] refuses a metadata file that no figure names", () => {
    const files = world();
    files["avatar/spare/metadata.json"] = json({});
    expectRefused(files, "file_unreferenced");
  });
});

describe("the door scene (10.4, 14.4)", () => {
  it("[MAP-06] refuses a door without its sprite sheet", () => {
    const files = world();
    delete files["door/door.png"];
    expectRefused(files, "file_missing");
  });

  it("[ACS-12] refuses a door sheet that does not hold the frames it names", () => {
    const files = world();
    files["door/door.png"] = encodePng(100, 32, [0, 0, 0]);
    expectRefused(files, "door_sheet");
  });

  it("[MAP-06] refuses a door.json with an unknown key", () => {
    const files = edit(world(), "door/door.json", (d) => {
      d.extra = 1;
    });
    expectRefused(files, "json_field");
  });

  it("[MAP-06] a package without the door folder has no door scene and no finding", () => {
    const files = world();
    const withoutDoor = Object.fromEntries(
      Object.entries(files).filter(([path]) => !path.startsWith("door/")),
    );
    const result = checkWorldPackage(archive(withoutDoor));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.package.door).toBeUndefined();
  });
});

describe("references between the maps (MAP-08)", () => {
  it("[MAP-06] a portal to a spawn point of another map of the package is accepted", () => {
    expectAccepted(world());
  });

  it("[MAP-06] a portal to a spawn point that the target map does not have is an error", () => {
    const files = edit(world(), "maps/saal.json", (m) => {
      setProperty(objectNamed(m, "zum-garten"), "targetSpawn", "eingang");
    });
    expectRefused(files, "map_reference");
  });
});

describe("format version 3: the bird and the map switches (MAP-20, GAME-32, GAME-34)", () => {
  /** A package without the bird: every file of `ambient/` removed. */
  const withoutFlyers = (): Files =>
    Object.fromEntries(Object.entries(world()).filter(([path]) => !path.startsWith("ambient/")));
  const BIRD_FILE = "ambient/flyers/bird/metadata.json";
  const PLANE = "ambient/flyers/airplane/";

  it("[MAP-20] accepts the test world, which names format version 4", () => {
    expectAccepted(world());
    expect(read(world(), "manifest.json").formatVersion).toBe(4);
  });

  it("[MAP-33] a package of format version 3 is refused, and the finding names the version the platform reads", () => {
    const files = edit(world(), "manifest.json", (m) => {
      m.formatVersion = 3;
    });
    const result = checkWorldPackage(archive(files));
    expect(result.ok).toBe(false);
    const finding = result.findings.find((item) => item.code === "format_version");
    expect(finding?.file).toBe("manifest.json");
    expect(finding?.detail).toContain("format version 3 is not read");
    expect(finding?.detail).toContain("reads version 4 only");
  });

  it("[MAP-20][MAP-33] a version the platform does not read is refused", () => {
    const files = edit(world(), "manifest.json", (m) => {
      m.formatVersion = 5;
    });
    expectRefused(files, "format_version");
  });

  it("[GAME-32] the bird is optional: without it the package is accepted and has none", () => {
    expectAccepted(withoutFlyers());
  });

  it("[GAME-32] the bird's metadata is a PixelLab metadata file, with the flight for east and west", () => {
    const broken = edit(world(), BIRD_FILE, (m) => {
      m.states = [];
    });
    expectRefused(broken, "flyer_metadata");
    const noFlight = edit(world(), BIRD_FILE, (m) => {
      const animations = ((m.states as Json[])[0]?.frames as Json).animations as Json;
      delete animations.flying;
    });
    expectRefused(noFlight, "flyer_metadata");
    const noEast = edit(world(), BIRD_FILE, (m) => {
      const flying = (((m.states as Json[])[0]?.frames as Json).animations as Json).flying as Json;
      delete flying.east;
    });
    expectRefused(noEast, "flyer_metadata");
    const notJson = world();
    notJson[BIRD_FILE] = Buffer.from("{");
    expectRefused(notJson, "json_invalid");
  });

  it("[GAME-32] the bird's frames exist, have the canvas size and each direction has the same number of them", () => {
    const missing = world();
    delete missing["ambient/flyers/bird/Idle/animations/flying/east/frame_000.png"];
    expectRefused(missing, "file_missing");
    const wrongSize = world();
    wrongSize["ambient/flyers/bird/Idle/rotations/south.png"] = encodePng(16, 16, [1, 2, 3]);
    expectRefused(wrongSize, "flyer_frame");
    const unequal = edit(world(), BIRD_FILE, (m) => {
      const flying = (((m.states as Json[])[0]?.frames as Json).animations as Json).flying as Json;
      (flying.east as string[]).pop();
    });
    expectRefused(unequal, "flyer_frame");
    const outside = edit(world(), BIRD_FILE, (m) => {
      ((m.states as Json[])[0]?.frames as Json).rotations = {
        south: "../../../avatar/wedding-guest/metadata.json",
        west: "Idle/rotations/west.png",
        east: "Idle/rotations/east.png",
        north: "Idle/rotations/north.png",
      };
    });
    expectRefused(outside, "flyer_frame");
    const tooBig = edit(world(), BIRD_FILE, (m) => {
      ((m.states as Json[])[0]?.character as Json).size = { width: 300, height: 300 };
    });
    expectRefused(tooBig, "flyer_frame");
  });

  it("[GAME-32] every file of ambient/ belongs to a flyer: the metadata names it, or it is a picture of a still flyer", () => {
    const extra = world();
    extra["ambient/flyers/bird/Idle/extra.png"] = encodePng(8, 8, [1, 2, 3]);
    expectRefused(extra, "file_unreferenced");
    // Frames without the metadata that names them are a still flyer without its pictures.
    const orphan = Object.fromEntries(
      Object.entries(world()).filter(([path]) => path !== BIRD_FILE),
    );
    expectRefused(orphan, "flyer_still");
    // The bird of format version 3 sat in `ambient/flyers/` itself: a file beside the flyers' folders is refused.
    const old = world();
    old["ambient/flyers/metadata.json"] = world()[BIRD_FILE] as Buffer;
    expectRefused(old, "file_not_in_layout");
    // The folder of version 3, `ambient/bird/`, is not read any more: the flyers live in `ambient/flyers/`.
    const renamed = world();
    renamed["ambient/bird/bird/east.png"] = encodePng(8, 8, [1, 2, 3]);
    expectRefused(renamed, "file_not_in_layout");
    const beside = world();
    beside["ambient/cloud.png"] = encodePng(8, 8, [1, 2, 3]);
    expectRefused(beside, "file_not_in_layout");
  });

  it("[GAME-32] the test world has two flyers, the animated bird and a still airplane, and a package may have any number", () => {
    const files = world();
    expect(files[BIRD_FILE]).toBeDefined();
    // The airplane flies to the east with frames of a folder and to the west with a picture, and flies along the grid (6.4o).
    expect(files[`${PLANE}east/0.png`]).toBeDefined();
    expect(files[`${PLANE}west.png`]).toBeDefined();
    expect(files[`${PLANE}flyer.json`]).toBeDefined();
    expectAccepted(files);
    // Only the airplane, or only a second airplane next to the others.
    const onlyPlane = Object.fromEntries(
      Object.entries(files).filter(([path]) => !path.startsWith("ambient/flyers/bird/")),
    );
    expectAccepted(onlyPlane);
    const more = { ...files };
    more["ambient/flyers/banner-two/west.png"] = encodePng(40, 12, [9, 9, 9]);
    expectAccepted(more);
  });

  it("[GAME-32][MAP-27] a flyer may have a sound.mp3: an MP3 of at most 3 MB, in an animated or a still flyer's folder", () => {
    const files = world();
    expect(files[`${PLANE}sound.mp3`]).toBeDefined();
    expectAccepted(files);
    // The bird, an animated flyer, may have one too.
    const bird = world();
    bird["ambient/flyers/bird/sound.mp3"] = silentMp3(1);
    expectAccepted(bird);
    const notMp3 = world();
    notMp3[`${PLANE}sound.mp3`] = encodePng(4, 4, [0, 0, 0]);
    expect(expectRefused(notMp3, "flyer_sound").map((finding) => finding.file)).toContain(
      `${PLANE}sound.mp3`,
    );
    const large = world();
    large[`${PLANE}sound.mp3`] = silentMp3(200);
    expectRefused(large, "flyer_sound");
    const fits = world();
    fits[`${PLANE}sound.mp3`] = silentMp3(180);
    expectAccepted(fits);
    // A sound in a folder that is no flyer's is not part of the layout.
    const beside = world();
    beside["ambient/sound.mp3"] = silentMp3(1);
    expectRefused(beside, "file_not_in_layout");
  });

  it("[GAME-32] a still flyer flies one direction or two: a picture for east, for west or for both", () => {
    const without = (...removed: string[]): Files =>
      Object.fromEntries(Object.entries(world()).filter(([path]) => !removed.includes(path)));
    expectAccepted(without(`${PLANE}west.png`));
    expectAccepted(without(`${PLANE}east/0.png`, `${PLANE}east/1.png`));
    const none = without(`${PLANE}east/0.png`, `${PLANE}east/1.png`, `${PLANE}west.png`);
    none[`${PLANE}notes.png`] = encodePng(8, 8, [1, 2, 3]);
    expectRefused(none, "flyer_still");
  });

  it("[GAME-32] the pictures of a still flyer are at most 256 × 256 pixels, all of one size, and nothing else is in its folder", () => {
    const biggest = world();
    for (const file of ["east/0.png", "east/1.png", "west.png"]) {
      biggest[`${PLANE}${file}`] = encodePng(256, 256, [1, 2, 3]);
    }
    expectAccepted(biggest);
    const tooWide = world();
    for (const file of ["east/0.png", "east/1.png", "west.png"]) {
      tooWide[`${PLANE}${file}`] = encodePng(257, 16, [1, 2, 3]);
    }
    expectRefused(tooWide, "flyer_still");
    const tooHigh = world();
    for (const file of ["east/0.png", "east/1.png", "west.png"]) {
      tooHigh[`${PLANE}${file}`] = encodePng(48, 257, [1, 2, 3]);
    }
    expectRefused(tooHigh, "flyer_still");
    const unequal = world();
    unequal[`${PLANE}west.png`] = encodePng(40, 16, [1, 2, 3]);
    expectRefused(unequal, "flyer_still");
    // A picture that is not `east.png` or `west.png` names no flight.
    const stray = world();
    stray[`${PLANE}north.png`] = encodePng(256, 160, [1, 2, 3]);
    expectRefused(stray, "file_unreferenced");
  });

  it("[GAME-32] a still flyer's direction has frames in a folder: consecutive from 0, one to sixteen, one size, not beside a picture", () => {
    const frame = () => encodePng(256, 160, [1, 2, 3]);
    const many = (count: number): Files => {
      const files = world();
      for (let index = 0; index < count; index++)
        files[`${PLANE}east/${String(index)}.png`] = frame();
      return files;
    };
    expectAccepted(many(1));
    expectAccepted(many(16));
    expectRefused(many(17), "flyer_still");
    // A gap in the numbers (frames 0 and 2), and numbers that do not start at 0.
    const gap = Object.fromEntries(
      Object.entries(world()).filter(([path]) => path !== `${PLANE}east/1.png`),
    );
    gap[`${PLANE}east/2.png`] = frame();
    expectRefused(gap, "flyer_still");
    const late = Object.fromEntries(
      Object.entries(world()).filter(([path]) => path !== `${PLANE}east/0.png`),
    );
    expectRefused(late, "flyer_still");
    // A picture and a folder for one direction.
    const both = world();
    both[`${PLANE}east.png`] = frame();
    expectRefused(both, "flyer_still");
    // Frames of another size than the rest.
    const unequal = world();
    unequal[`${PLANE}east/1.png`] = encodePng(200, 160, [1, 2, 3]);
    expectRefused(unequal, "flyer_still");
    // A frame that is not a number is not a frame, and a folder in the folder is not a flyer's.
    const named = world();
    named[`${PLANE}east/a.png`] = frame();
    expectRefused(named, "file_unreferenced");
    const nested = world();
    nested[`${PLANE}east/0/0.png`] = frame();
    expectRefused(nested, "file_unreferenced");
  });

  it("[GAME-32] an animated or a still flyer may have a flyer.json with the one field path, level or grid", () => {
    const flight = (path: unknown, folder = PLANE): Files => {
      const files = world();
      files[`${folder}flyer.json`] = Buffer.from(JSON.stringify(path));
      return files;
    };
    expectAccepted(flight({ path: "level" }));
    expectAccepted(flight({ path: "grid" }));
    // The animated bird takes it too; a flyer without it flies level.
    expectAccepted(flight({ path: "grid" }, "ambient/flyers/bird/"));
    const without = Object.fromEntries(
      Object.entries(world()).filter(([path]) => path !== `${PLANE}flyer.json`),
    );
    expectAccepted(without);
    expectRefused(flight({ path: "diagonal" }), "flyer_path");
    expectRefused(flight({ path: "grid", angle: 45 }), "flyer_path");
    // Both fields are optional (6.4s): an empty file or one with a radius only is fine, a wrong radius is not.
    expectAccepted(flight({}));
    expectAccepted(flight({ radius: 12 }));
    expectAccepted(flight({ path: "grid", radius: 0.5 + 0.5 }));
    expectAccepted(flight({ radius: 64 }));
    expectAccepted(flight({ volume: 0 }));
    expectAccepted(flight({ path: "grid", radius: 12, volume: 0.8 }));
    expectRefused(flight({ volume: 1.5 }), "flyer_path");
    expectRefused(flight({ volume: -0.1 }), "flyer_path");
    expectRefused(flight({ radius: 0.5 }), "flyer_path");
    expectRefused(flight({ radius: 65 }), "flyer_path");
    expectRefused(flight({ radius: "far" }), "flyer_path");
    const broken = world();
    broken[`${PLANE}flyer.json`] = Buffer.from("{ not json");
    expectRefused(broken, "flyer_path");
    // `$schema` is allowed, as in the other JSON files.
    expectAccepted(flight({ $schema: "x", path: "grid" }));
  });

  it("[GAME-32] the folder of a flyer is named like a file", () => {
    const files = world();
    files["ambient/flyers/my plane/east.png"] = encodePng(48, 16, [1, 2, 3]);
    expectRefused(files, "flyer_frame");
  });

  it("[GAME-34] the map properties clouds and flyers are switches: booleans, no warning, and anything else is refused", () => {
    expectAccepted(world());
    const saal = read(world(), "maps/saal.json");
    const names = (saal.properties as Json[]).map((property) => property.name);
    expect(names).toEqual(expect.arrayContaining(["clouds", "flyers"]));
    expect(names).not.toContain("fog");
    const result = checkWorldPackage(archive(world()));
    expect(result.findings.some((finding) => finding.code === "property_unknown")).toBe(false);
    const text = edit(world(), "maps/garten.json", (m) => {
      (m.properties as Json[]).push({ name: "flyers", type: "string", value: "aus" });
    });
    expectRefused(text, "map_property");
  });

  it("[MAP-20][GAME-34] the old switch fog is an unknown map property: a warning, and it switches nothing (GAME-33 is withdrawn)", () => {
    const old = edit(world(), "maps/garten.json", (m) => {
      (m.properties as Json[]).push({ name: "fog", type: "bool", value: false });
    });
    const result = checkWorldPackage(archive(old));
    expect(result.ok).toBe(true);
    expect(
      result.findings.some(
        (finding) => finding.code === "property_unknown" && finding.file === "maps/garten.json",
      ),
    ).toBe(true);
  });

  it("[GAME-34] the old switch birds is an unknown map property: a warning, and it switches nothing", () => {
    const old = edit(world(), "maps/garten.json", (m) => {
      (m.properties as Json[]).push({ name: "birds", type: "bool", value: false });
    });
    const result = checkWorldPackage(archive(old));
    expect(result.ok).toBe(true);
    expect(
      result.findings.some(
        (finding) => finding.code === "property_unknown" && finding.file === "maps/garten.json",
      ),
    ).toBe(true);
  });

  it("[MAP-20] the type seat is not read (the seating plan lives in the platform)", () => {
    const seat = edit(world(), "maps/saal.json", (m) => {
      const layer = allLayers(m.layers as Json[]).find((item) => item.type === "objectgroup");
      (layer?.objects as Json[]).push({
        id: 900,
        name: "platz",
        type: "seat",
        point: true,
        x: 16,
        y: 16,
        width: 0,
        height: 0,
        rotation: 0,
        visible: true,
        properties: [{ name: "table", type: "string", value: "1" }],
      });
    });
    expectRefused(seat, "map_object");
  });
});

describe("format version 3: tile animations (MAP-20, GAME-35)", () => {
  /** The animated tile of the test world's collection `gebaeude`: the fountain, tile 6 (third in the list). */
  const FOUNTAIN = 2;
  const changeFountain = (change: (tile: Json) => void, path = "maps/kirche.json"): Files =>
    edit(world(), path, (m) => {
      change(tileAt(tilesetNamed(m, "gebaeude"), FOUNTAIN));
    });

  it("[GAME-35][MAP-20] accepts the fountain: an image-collection tile with frames of the same tileset", () => {
    const map = read(world(), "maps/garten.json");
    const fountain = tileAt(tilesetNamed(map, "gebaeude"), FOUNTAIN);
    expect((fountain.animation as Json[]).map((frame) => frame.tileid)).toEqual([6, 7, 8]);
    expectAccepted(world());
  });

  it("[GAME-35][MAP-20] refuses an animation without frames or with more than 32", () => {
    const none = changeFountain((tile) => {
      tile.animation = [];
    });
    expectRefused(none, "map_animation");
    const many = changeFountain((tile) => {
      tile.animation = Array.from({ length: 33 }, () => ({ tileid: 6, duration: 100 }));
    });
    expectRefused(many, "map_animation");
  });

  it("[GAME-35][MAP-20] refuses a frame that is no tile with a picture of the tileset", () => {
    const files = changeFountain((tile) => {
      tile.animation = [
        { tileid: 6, duration: 100 },
        { tileid: 99, duration: 100 },
      ];
    });
    const findings = expectRefused(files, "map_animation");
    expect(findings.some((finding) => finding.detail.includes("99"))).toBe(true);
  });

  it("[GAME-35][MAP-20] refuses a frame whose picture has another size than the tile's", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      tileAt(tilesetNamed(m, "gebaeude"), 3).imageheight = 16;
    });
    files["tilesets/gebaeude-brunnen-2.png"] = encodePng(32, 16, [0x7f, 0xb8, 0xee]);
    const findings = expectRefused(files, "map_animation");
    expect(findings.some((finding) => finding.detail.includes("32 x 16"))).toBe(true);
  });

  it("[GAME-35][MAP-20] refuses a frame shorter than 20 or longer than 10 000 milliseconds", () => {
    for (const duration of [10, 10_001]) {
      const files = changeFountain((tile) => {
        tile.animation = [
          { tileid: 6, duration },
          { tileid: 7, duration: 100 },
        ];
      });
      expectRefused(files, "map_animation");
    }
  });
});

describe("format version 3: animated sheet tiles (MAP-23, GAME-45)", () => {
  const changeGround = (change: (tile: Json) => void): Files =>
    edit(world(), "maps/garten.json", (m) => {
      const tile = (tilesetNamed(m, "boden").tiles as Json[])[0];
      if (tile === undefined) throw new Error("no animated ground tile");
      change(tile);
    });

  it("[MAP-23] accepts the animated ground tile of the test world", () => {
    const tile = (tilesetNamed(read(world(), "maps/garten.json"), "boden").tiles as Json[])[0];
    expect((tile?.animation as Json[]).map((frame) => frame.tileid)).toEqual([0, 1, 2]);
    expectAccepted(world());
  });

  it("[MAP-23] refuses an animation without frames or with more than 32", () => {
    expectRefused(
      changeGround((tile) => {
        tile.animation = [];
      }),
      "map_animation",
    );
    expectRefused(
      changeGround((tile) => {
        tile.animation = Array.from({ length: 33 }, () => ({ tileid: 1, duration: 100 }));
      }),
      "map_animation",
    );
  });

  it("[MAP-23] accepts 32 frames", () => {
    expectAccepted(
      changeGround((tile) => {
        tile.animation = Array.from({ length: 32 }, (_, index) => ({
          tileid: index % 16,
          duration: 100,
        }));
      }),
    );
  });

  it("[MAP-23] refuses a frame that is no tile of the sheet", () => {
    const files = changeGround((tile) => {
      tile.animation = [
        { tileid: 1, duration: 100 },
        { tileid: 16, duration: 100 },
      ];
    });
    const findings = expectRefused(files, "map_animation");
    expect(findings.some((finding) => finding.detail.includes("16"))).toBe(true);
  });

  it("[MAP-23] refuses a frame shorter than 20 or longer than 10 000 milliseconds", () => {
    for (const duration of [10, 10_001]) {
      expectRefused(
        changeGround((tile) => {
          tile.animation = [
            { tileid: 0, duration },
            { tileid: 1, duration: 100 },
          ];
        }),
        "map_animation",
      );
    }
  });
});

describe("format version 4: the body and the shadow of a figure (MAP-34)", () => {
  const figureEntry = (figures: Json, index: number): Json => {
    const found = (figures.figures as Json[])[index];
    if (found === undefined) throw new Error(`no figure ${String(index)}`);
    return found;
  };
  const withFigure = (change: (figure: Json) => void) =>
    edit(world(), "avatar/figures.json", (figures) => {
      change(figureEntry(figures, 0));
    });

  it("[MAP-34] accepts the test world's quadruped and its child with a shadow offset, and a figure without the fields", () => {
    const result = checkWorldPackage(buildTestWorld());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const byId = (id: string) => result.package.figures.find((figure) => figure.id === id);
    expect(byId("hund")?.body).toBe("quadruped");
    expect(byId("kid")?.shadow).toEqual({ offsetX: -3, offsetY: 2 });
    expect(byId("wedding-guest")?.body).toBeUndefined();
    expect(byId("wedding-guest")?.shadow).toBeUndefined();
  });

  it("[MAP-34] accepts the humanoid body and the offsets at the limit", () => {
    const files = withFigure((figure) => {
      figure.body = "humanoid";
      figure.shadow = { offsetX: -32, offsetY: 32 };
    });
    expectAccepted(files);
  });

  it("[MAP-34] refuses another body, a missing, fractional or too large offset and an unknown field of shadow", () => {
    const bad: Json[] = [
      { body: "biped" },
      { shadow: { offsetX: 1 } },
      { shadow: { offsetX: 1.5, offsetY: 0 } },
      { shadow: { offsetX: 33, offsetY: 0 } },
      { shadow: { offsetX: 0, offsetY: -33 } },
      { shadow: { offsetX: 0, offsetY: 0, blur: 2 } },
    ];
    for (const change of bad) {
      const files = withFigure((figure) => Object.assign(figure, change));
      expectRefused(files, "figure_list");
    }
  });

  it("[MAP-34] still refuses an unknown field of the figure itself as a field of the file", () => {
    expectRefused(
      withFigure((figure) => {
        figure.colour = "red";
      }),
      "json_field",
    );
  });
});

describe("format version 3: NPCs, paths and the wave (MAP-20, GAME-36)", () => {
  /** The entry of `avatar/figures.json` at an index. */
  const figureEntry = (figures: Json, index: number): Json => {
    const found = (figures.figures as Json[])[index];
    if (found === undefined) throw new Error(`no figure ${String(index)}`);
    return found;
  };
  const setProperty = (object: Json, name: string, value: string | boolean): void => {
    const properties = object.properties as Json[];
    const found = properties.find((item) => item.name === name);
    if (found === undefined) properties.push({ name, type: "string", value });
    else found.value = value;
  };

  it("[GAME-36][MAP-20] accepts the NPCs of the test world: a standing one with a wave and an action, and one on a path", () => {
    const files = world();
    expectAccepted(files);
    const kirche = read(files, "maps/kirche.json");
    expect(objectNamed(kirche, "kuester").type).toBe("npc");
    const garten = read(files, "maps/garten.json");
    expect(objectNamed(garten, "gaertner-runde").type).toBe("path");
  });

  it("[GAME-36][MAP-20] refuses an NPC without a figure or with a figure the package does not have", () => {
    const missing = edit(world(), "maps/kirche.json", (m) => {
      const npc = objectNamed(m, "kuester");
      npc.properties = (npc.properties as Json[]).filter((item) => item.name !== "figure");
    });
    expectRefused(missing, "map_property");
    const unknown = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "kuester"), "figure", "nobody");
    });
    const findings = expectRefused(unknown, "map_property");
    expect(findings.some((finding) => finding.detail.includes("nobody"))).toBe(true);
  });

  it("[GAME-36][MAP-20] an NPC may use a figure of any tier", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "kuester"), "figure", "wedding-guest");
    });
    expectAccepted(files);
  });

  it("[GAME-36][MAP-20] refuses a path that names no path of the map, or that is not a polyline of two points", () => {
    const unknown = edit(world(), "maps/garten.json", (m) => {
      setProperty(objectNamed(m, "gaertner"), "path", "nowhere");
    });
    expectRefused(unknown, "map_reference");
    const short = edit(world(), "maps/garten.json", (m) => {
      const path = objectNamed(m, "gaertner-runde");
      path.polyline = (path.polyline as Json[]).slice(0, 1);
    });
    expectRefused(short, "map_object");
  });

  it("[GAME-36][MAP-20] a path that no NPC names is a warning, and a path must be a polyline", () => {
    const unused = edit(world(), "maps/garten.json", (m) => {
      const npc = objectNamed(m, "gaertner");
      npc.properties = (npc.properties as Json[]).filter((item) => item.name !== "path");
    });
    const result = checkWorldPackage(archive(unused));
    expect(result.ok).toBe(true);
    expect(codes(result.findings, "warning")).toContain("path_unused");
    const polygon = edit(world(), "maps/garten.json", (m) => {
      const path = objectNamed(m, "gaertner-runde");
      path.polygon = path.polyline;
      delete path.polyline;
    });
    expectRefused(polygon, "map_object");
  });

  it("[GAME-36][MAP-20] the names of NPCs and paths are unique among the objects of a map", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      objectNamed(m, "kuester").name = "altar";
    });
    expectRefused(files, "map_object");
  });

  it("[GAME-36][GAME-38][MAP-20] an NPC takes the preset action of a clickable object, checked the same way", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      setProperty(objectNamed(m, "kuester"), "action", "teleport");
    });
    expectRefused(files, "map_property");
  });

  it("[GAME-36][MAP-20] refuses a wave that is no animation of the metadata, or that has other frames per direction", () => {
    const unknown = edit(world(), "avatar/figures.json", (figures) => {
      figureEntry(figures, 5).wave = "dancing";
    });
    expectRefused(unknown, "figure_metadata");
    const uneven = editMetadata(world(), "herold", (state) => {
      const waving = ((state.frames as Json).animations as Json).waving as Json;
      waving.north = (waving.north as string[]).slice(0, 1);
    });
    expectRefused(uneven, "figure_frame");
  });

  it("[GAME-36][MAP-20] refuses a wave frame that is missing or has another size than the canvas", () => {
    const missing = world();
    delete missing["avatar/herold/Idle/animations/waving/south/frame_001.png"];
    expectRefused(missing, "file_missing");
    const wrong = world();
    wrong["avatar/herold/Idle/animations/waving/south/frame_001.png"] = encodePng(8, 8, [0, 0, 0]);
    expectRefused(wrong, "figure_frame");
  });
});

describe("format version 3: collectibles (MAP-25)", () => {
  const RING_1 = 32;
  /** Edits the object with this Tiled id in the garden of the test world. */
  const changeItem = (change: (object: Json) => void, files = world()): Files =>
    edit(files, "maps/garten.json", (m) => {
      const item = allObjects(m.layers as Json[]).find((object) => object.id === RING_1);
      if (item === undefined) throw new Error("the test world has no item");
      change(item);
    });
  const sets = (files: Files, list: unknown[]): Files => {
    files["collectibles/collectibles.json"] = json({ sets: list });
    return files;
  };
  const SET = { id: "ringe", kind: "items", label: "Ringe", icon: "collectibles/ringe/icon.png" };
  const properties = (item: Json): Json[] => item.properties as Json[];

  it("[MAP-25] the test world's items, set and icon pass without a finding", () => {
    expectAccepted(world());
  });

  it("[MAP-25] a package without collectibles.json and items is fine", () => {
    const files = world();
    delete files["collectibles/collectibles.json"];
    delete files["collectibles/ringe/icon.png"];
    edit(files, "maps/garten.json", (m) => {
      for (const layer of m.layers as Json[]) {
        if (Array.isArray(layer.objects)) {
          layer.objects = (layer.objects as Json[]).filter(
            (object) => object.type !== "collectible",
          );
        }
      }
    });
    expectAccepted(files);
  });

  it("[MAP-25] refuses an item without a set, and one that names a set the file lacks", () => {
    expectRefused(
      changeItem((item) => {
        item.properties = properties(item).filter((property) => property.name !== "set");
      }),
      "map_property",
    );
    expectRefused(
      changeItem((item) => {
        for (const property of properties(item)) {
          if (property.name === "set") property.value = "unbekannt";
        }
      }),
      "map_reference",
    );
  });

  it("[MAP-25] refuses an item that has no set when the package has no sets file at all", () => {
    const files = world();
    delete files["collectibles/collectibles.json"];
    delete files["collectibles/ringe/icon.png"];
    expectRefused(files, "map_reference");
  });

  it("[MAP-25] an item is a tile object with a name unique among the named objects", () => {
    expectRefused(
      changeItem((item) => {
        item.gid = undefined;
        item.point = true;
      }),
      "map_object",
    );
    expectRefused(
      changeItem((item) => {
        item.name = "spiel";
      }),
      "map_object",
    );
  });

  it("[MAP-25] an item takes a label, and its action properties are unknown (a warning)", () => {
    const ok = changeItem((item) => {
      properties(item).push({ name: "label", type: "string", value: "Ring" });
    });
    expectAccepted(ok);
    const withAction = changeItem((item) => {
      properties(item).push(
        { name: "action", type: "string", value: "minigame" },
        { name: "minigameId", type: "string", value: "quiz-01" },
      );
    });
    expect(codes(expectAccepted(withAction), "warning")).toContain("property_unknown");
  });

  it("[MAP-25] refuses a set of the kind stamps, an unknown field and a set listed twice", () => {
    expectRefused(sets(world(), [{ ...SET, kind: "stamps" }]), "collectibles_list");
    expectRefused(sets(world(), [{ ...SET, reward: "gold" }]), "json_field");
    expectRefused(sets(world(), [SET, SET]), "collectibles_list");
    expectRefused(sets(world(), []), "collectibles_list");
    const broken = world();
    broken["collectibles/collectibles.json"] = Buffer.from("{");
    expectRefused(broken, "json_invalid");
  });

  it("[MAP-25] the icon of a set exists and is at most 64 × 64 pixels", () => {
    const missing = world();
    delete missing["collectibles/ringe/icon.png"];
    expectRefused(missing, "collectible_icon");
    const large = world();
    large["collectibles/ringe/icon.png"] = encodePng(65, 16, [1, 2, 3]);
    expectRefused(large, "collectible_icon");
  });

  it("[MAP-25] a set no item names and an icon no set names are warnings", () => {
    const files = sets(world(), [SET, { ...SET, id: "kronen", label: "Kronen" }]);
    files["collectibles/kronen/icon.png"] = encodePng(16, 16, [1, 2, 3]);
    const result = checkWorldPackage(archive(files));
    expect(result.ok).toBe(true);
    const warnings = result.findings.filter((finding) => finding.code === "collectible_unused");
    expect(warnings.map((finding) => finding.file).sort()).toEqual([
      "collectibles/collectibles.json",
      "collectibles/kronen/icon.png",
    ]);
  });

  it("[MAP-25] a special animation is allowed on an item", () => {
    expectAccepted(
      changeItem((item) => {
        properties(item).push({ name: "specialAnimation", type: "string", value: "ring" });
      }),
    );
  });
});

describe("format version 3: special animations (MAP-24, GAME-46)", () => {
  const CLOUD = 30;
  const RING = 31;
  /** Edits the object with this Tiled id in the garden of the test world. */
  const changeObject = (id: number, change: (object: Json) => void, files = world()): Files =>
    edit(files, "maps/garten.json", (m) => {
      const found = allObjects(m.layers as Json[]).find((object) => object.id === id);
      if (found === undefined) throw new Error(`no object ${String(id)}`);
      change(found);
    });
  const warnings = (files: Files): WorldFinding[] =>
    checkWorldPackage(archive(files)).findings.filter((finding) => finding.severity === "warning");

  it("[MAP-24] accepts a cloud and a ring on decorations without a finding", () => {
    const garden = read(world(), "maps/garten.json");
    const specials = allObjects(garden.layers as Json[]).flatMap((object) =>
      ((object.properties ?? []) as Json[])
        .filter((property) => property.name === "specialAnimation")
        .map((property) => property.value),
    );
    expect(specials).toEqual(["cloud", "ring", "ring"]);
    expect(warnings(world()).filter((finding) => finding.code === "property_unknown")).toEqual([]);
    expectAccepted(world());
  });

  it("[MAP-24] warns about an unknown value and still accepts the package", () => {
    const files = changeObject(RING, (object) => {
      setProperty(object, "specialAnimation", "spin");
    });
    const found = warnings(files).filter((finding) => finding.code === "property_unknown");
    expect(found).toHaveLength(1);
    expect(found[0]?.detail).toContain("cloud or ring");
    expectAccepted(files);
  });

  it("[MAP-24] warns about a special animation on another type", () => {
    const files = changeObject(CLOUD, (object) => {
      object.type = "clickable";
      object.name = "schild";
    });
    expect(
      warnings(files).some(
        (finding) =>
          finding.code === "property_unknown" && finding.detail.includes("specialAnimation"),
      ),
    ).toBe(true);
    expectAccepted(files);
  });
});

describe("format version 3: walls that mark a hit (MAP-28, GAME-49)", () => {
  /** The first collision guide of the house tile of the church's collection. */
  const houseGuide = (map: Json): Json => {
    const tile = tileAt(tilesetNamed(map, "gebaeude"), 0);
    const found = ((tile.objectgroup as Json).objects as Json[]).find(
      (guide) => guide.name === "collision",
    );
    if (found === undefined) throw new Error("no collision guide");
    return found;
  };
  const guideVisible = (value: unknown): Files =>
    edit(world(), "maps/kirche.json", (m) => {
      setProperty(houseGuide(m), "visible", value, typeof value === "boolean" ? "bool" : "string");
    });

  it("[MAP-28] accepts visible: true on the collision guide of a tile, as the test world has it", () => {
    const guide = houseGuide(read(world(), "maps/kirche.json"));
    expect((guide.properties as Json[]).map((property) => property.value)).toEqual([true]);
    expectAccepted(world());
  });

  it("[MAP-28] refuses a visible that is not true or false, on a guide and on a collision object", () => {
    expectRefused(guideVisible("yes"), "map_property");
    const object = edit(world(), "maps/kirche.json", (m) => {
      const wall = allObjects(m.layers as Json[]).find((item) => item.type === "collision");
      const target =
        wall ?? allObjects(m.layers as Json[]).find((item) => item.type === "decoration");
      if (target === undefined) throw new Error("no object");
      target.type = "collision";
      delete target.gid;
      target.width = 16;
      target.height = 16;
      setProperty(target, "visible", "yes");
    });
    expectRefused(object, "map_property");
  });

  it("[MAP-28] accepts visible: true on a collision object without a warning", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const target = allObjects(m.layers as Json[]).find((item) => item.type === "decoration");
      if (target === undefined) throw new Error("no object");
      target.type = "collision";
      delete target.gid;
      target.width = 16;
      target.height = 16;
      setProperty(target, "visible", true, "bool");
    });
    expectAccepted(files);
    expect(
      checkWorldPackage(archive(files)).findings.filter((f) => f.code === "property_unknown"),
    ).toEqual([]);
  });
});

describe("format version 4: a marked border (MAP-36, GAME-49)", () => {
  /** The world with the border of a map given the property `visible`. */
  const borderVisible = (file: string, value: unknown): Files =>
    edit(world(), file, (m) => {
      const border = allObjects(m.layers as Json[]).find((item) => item.type === "border");
      if (border === undefined) throw new Error("no border");
      setProperty(border, "visible", value, typeof value === "boolean" ? "bool" : "string");
    });

  it("[MAP-36] the test world's church has a marked border and its garden an unmarked one, both without a warning", () => {
    const has = (file: string): unknown =>
      allObjects(read(world(), file).layers as Json[]).find((item) => item.type === "border")
        ?.properties;
    expect(has("maps/kirche.json")).toEqual([{ name: "visible", type: "bool", value: true }]);
    expect(has("maps/garten.json")).toEqual([]);
    expectAccepted(world());
    expect(
      checkWorldPackage(archive(world())).findings.filter((f) => f.code === "property_unknown"),
    ).toEqual([]);
  });

  it("[MAP-36] accepts visible true and false on a border without a warning", () => {
    for (const value of [true, false]) {
      const files = borderVisible("maps/garten.json", value);
      expectAccepted(files);
      expect(
        checkWorldPackage(archive(files)).findings.filter((f) => f.code === "property_unknown"),
      ).toEqual([]);
    }
  });

  it("[MAP-36] refuses a visible on a border that is not true or false", () => {
    expectRefused(borderVisible("maps/garten.json", "yes"), "map_property");
  });

  it("[MAP-36] on other object types visible stays unknown: a warning", () => {
    const files = edit(world(), "maps/kirche.json", (m) => {
      const spawn = allObjects(m.layers as Json[]).find((item) => item.type === "spawn");
      if (spawn === undefined) throw new Error("no spawn");
      setProperty(spawn, "visible", true, "bool");
    });
    expect(
      checkWorldPackage(archive(files)).findings.some((f) => f.code === "property_unknown"),
    ).toBe(true);
  });
});

describe("format version 3: the loading animation (MAP-29, GAME-50)", () => {
  const ANIMATION = "loading/animation.json";
  const FRAME = "loading/frames/frame-1.png";
  const STILL = "loading/still.png";
  /** A package without one file. */
  const without = (files: Files, path: string): Files =>
    Object.fromEntries(Object.entries(files).filter(([name]) => name !== path));
  /** A package without `loading/`. */
  const withoutLoading = (): Files =>
    Object.fromEntries(Object.entries(world()).filter(([path]) => !path.startsWith("loading/")));
  /** The world with another `animation.json`. */
  const animated = (document: unknown): Files => ({
    ...world(),
    [ANIMATION]: Buffer.from(JSON.stringify(document)),
  });
  const detail = (files: Files, file: string): string | undefined =>
    expectRefused(files, "loading_animation").find((f) => f.file === file)?.detail;

  it("[MAP-29] the loading animation is optional: the test world has it, and a package without it is accepted", () => {
    expect(world()[ANIMATION]).toBeDefined();
    expect(world()[FRAME]).toBeDefined();
    expectAccepted(world());
    expectAccepted(withoutLoading());
    // An animation without a still image is fine too: reduced motion then shows the text alone.
    expectAccepted(without(world(), STILL));
  });

  it("[MAP-29] animation.json lists 1 to 60 frames, each a PNG name and a duration of 20 to 10 000 ms, and nothing else", () => {
    const frame = { file: "frame-1.png", duration: 100 };
    expectAccepted(animated({ frames: [frame] }));
    expectAccepted(animated({ frames: [frame, frame, frame] }));
    expectRefused({ ...world(), [ANIMATION]: Buffer.from("{") }, "json_invalid");
    expectRefused(animated({ frames: [] }), "loading_animation");
    expectRefused(animated({}), "loading_animation");
    expectRefused(animated({ frames: [{ ...frame, duration: 19 }] }), "loading_animation");
    expectRefused(animated({ frames: [{ ...frame, duration: 10_001 }] }), "loading_animation");
    expectRefused(animated({ frames: [{ ...frame, duration: 1.5 }] }), "loading_animation");
    expectRefused(
      animated({ frames: [{ file: "../still.png", duration: 100 }] }),
      "loading_animation",
    );
    expectRefused(
      animated({ frames: [{ file: "frame-1.gif", duration: 100 }] }),
      "loading_animation",
    );
    expectRefused(animated({ frames: [{ ...frame, loop: true }] }), "json_field");
    expectRefused(animated({ frames: [frame], loop: true }), "json_field");
    const many = Array.from({ length: WORLD_LIMITS.loading.frames + 1 }, () => frame);
    expectRefused(animated({ frames: many }), "loading_animation");
    expectAccepted(animated({ frames: many.slice(1) }));
  });

  it("[MAP-29] every frame named exists, and all frames are PNGs of the same size of at most 300 × 300 pixels", () => {
    expect(
      detail(animated({ frames: [{ file: "missing.png", duration: 100 }] }), ANIMATION),
    ).toMatch(/loading\/frames\/missing\.png does not exist/);
    const differs = { ...world(), "loading/frames/frame-2.png": encodePng(20, 16, [1, 2, 3]) };
    expect(detail(differs, "loading/frames/frame-2.png")).toMatch(/one size/);
    const wide = {
      ...world(),
      "loading/frames/frame-1.png": encodePng(301, 16, [1, 2, 3]),
      "loading/frames/frame-2.png": encodePng(301, 16, [1, 2, 3]),
    };
    expect(detail(wide, "loading/frames/frame-1.png")).toMatch(/301 × 16/);
    const biggest = {
      ...world(),
      "loading/frames/frame-1.png": encodePng(300, 300, [1, 2, 3]),
      "loading/frames/frame-2.png": encodePng(300, 300, [1, 2, 3]),
    };
    expectAccepted(biggest);
    expectRefused(
      { ...world(), "loading/frames/frame-1.png": Buffer.from("not a png") },
      "image_not_png",
    );
  });

  it("[MAP-29] all frames together over 300 KB are a warning, over 600 KB an error", () => {
    // Padding after the end of a PNG is part of the file; the size is still read from the header.
    const padded = (bytes: number): Buffer => {
      const png = world()[FRAME] as Buffer;
      return Buffer.concat([png, Buffer.alloc(bytes - png.length)]);
    };
    const warned = checkWorldPackage(archive({ ...world(), [FRAME]: padded(350 * 1024) }));
    expect(warned.ok).toBe(true);
    expect(warned.findings.map((f) => [f.code, f.severity])).toEqual([
      ["loading_animation", "warning"],
    ]);
    expectRefused(
      { ...world(), [FRAME]: padded(WORLD_LIMITS.loading.framesBytes + 1) },
      "loading_animation",
    );
  });

  it("[MAP-29] the still image is a PNG of at most 300 × 300 pixels and 300 KB", () => {
    expectRefused({ ...world(), [STILL]: encodePng(301, 10, [1, 2, 3]) }, "loading_animation");
    expectRefused({ ...world(), [STILL]: Buffer.from("GIF89a") }, "image_not_png");
    expectAccepted({ ...world(), [STILL]: encodePng(300, 300, [1, 2, 3]) });
  });

  it("[MAP-38] loading/sound.mp3 is optional: the test world has it, an MP3 is accepted, a non-MP3 and a file over 3 MB are refused", () => {
    const SOUND = "loading/sound.mp3";
    expect(world()[SOUND]).toBeDefined();
    expectAccepted(without(world(), SOUND));
    expectAccepted(world());
    expectAccepted({ ...world(), [SOUND]: silentMp3(180) });
    expectRefused(
      { ...world(), [SOUND]: Buffer.from("OggS\u0000\u0002not an mp3") },
      "loading_sound",
    );
    const big = silentMp3(200);
    expect(big.length).toBeGreaterThan(3 * 1024 * 1024);
    expectRefused({ ...world(), [SOUND]: big }, "loading_sound");
  });

  it("[MAP-38][MAP-27] the loading sound counts towards the 15 MB of sound", () => {
    const filled = without(world(), "loading/sound.mp3");
    for (let index = 0; index < 8; index++)
      filled[`audio/extra-${String(index)}.mp3`] = silentMp3(110);
    expectAccepted(filled);
    const findings = expectRefused(
      { ...filled, "loading/sound.mp3": silentMp3(110) },
      "audio_file",
    );
    expect(findings.some((finding) => finding.file === "audio/")).toBe(true);
  });

  it("[MAP-38] a different sound file in loading/ is still an error", () => {
    expectRefused({ ...world(), "loading/sound.ogg": Buffer.from("OggS") }, "file_not_in_layout");
    expectRefused({ ...world(), "loading/other.mp3": silentMp3(1) }, "file_not_in_layout");
    expectRefused({ ...world(), "loading/frames/sound.mp3": silentMp3(1) }, "file_not_in_layout");
  });

  it("[MAP-29] a still image without animation.json, and a frame it does not name, are warnings; every other file in loading/ is refused", () => {
    const onlyStill = without(
      without(without(world(), ANIMATION), FRAME),
      "loading/frames/frame-2.png",
    );
    const result = checkWorldPackage(archive(onlyStill));
    expect(result.ok).toBe(true);
    expect(result.findings.map((f) => [f.file, f.code, f.severity])).toEqual([
      [STILL, "loading_unused", "warning"],
    ]);
    const unnamed = checkWorldPackage(
      archive({ ...world(), "loading/frames/extra.png": encodePng(16, 16, [1, 2, 3]) }),
    );
    expect(unnamed.ok).toBe(true);
    expect(unnamed.findings.map((f) => [f.file, f.code, f.severity])).toEqual([
      ["loading/frames/extra.png", "loading_unused", "warning"],
    ]);
    const orphan = checkWorldPackage(
      archive({ ...without(world(), ANIMATION), [STILL]: world()[STILL] as Buffer }),
    );
    expect(orphan.findings.filter((f) => f.code === "loading_unused").length).toBeGreaterThan(0);
    expectRefused({ ...world(), "loading/notes.txt": Buffer.from("x") }, "file_not_in_layout");
    expectRefused(
      { ...world(), "loading/loading.gif": Buffer.from("GIF89a") },
      "file_not_in_layout",
    );
    expectRefused(
      { ...world(), "loading/frames/deep/x.png": encodePng(8, 8, [1, 2, 3]) },
      "file_not_in_layout",
    );
  });
});

describe("the sound of format version 3 (MAP-27)", () => {
  /** Changes the sound `name` of the garden. */
  const changeSound = (name: string, change: (sound: Json) => void): Files =>
    edit(world(), "maps/garten.json", (m) => {
      change(objectNamed(m, name));
    });
  /** Changes the map properties of the garden. */
  const changeGarden = (change: (properties: Json[]) => void): Files =>
    edit(world(), "maps/garten.json", (m) => {
      change(m.properties as Json[]);
    });
  const mapProperty = (properties: Json[], name: string): Json => {
    const found = properties.find((property) => property.name === name);
    if (found === undefined) throw new Error(`no map property ${name}`);
    return found;
  };

  it("[MAP-27] the test world's sounds, music and MP3s pass without a finding", () => {
    expect(checkWorldPackage(archive(world())).findings).toEqual([]);
  });

  it("[MAP-27] a file in audio/ is an MP3: an MPEG layer III frame, also after an ID3v2 tag", () => {
    const files = world();
    const id3 = Buffer.from([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 4, 1, 2, 3, 4]);
    files["audio/brunnen.mp3"] = Buffer.concat([id3, silentMp3(1)]);
    expectAccepted(files);
    const notMp3 = world();
    notMp3["audio/brunnen.mp3"] = Buffer.from("OggS\u0000\u0002not an mp3");
    expect(expectRefused(notMp3, "audio_file").map((finding) => finding.file)).toContain(
      "audio/brunnen.mp3",
    );
    const png = world();
    png["audio/brunnen.mp3"] = encodePng(4, 4, [0, 0, 0]);
    expectRefused(png, "audio_file");
  });

  it("[MAP-27] refuses a file over 3 MB and files over 15 MB together", () => {
    const large = world();
    const big = silentMp3(200);
    large["audio/brunnen.mp3"] = big;
    expect(big.length).toBeGreaterThan(3 * MB);
    // Up to 3 MB is fine.
    const fits = world();
    fits["audio/brunnen.mp3"] = silentMp3(180);
    expect(fits["audio/brunnen.mp3"].length).toBeGreaterThan(2 * MB);
    expectAccepted(fits);
    expectRefused(large, "audio_file");
    const many = world();
    for (let index = 0; index < 9; index++)
      many[`audio/extra-${String(index)}.mp3`] = silentMp3(110);
    const findings = expectRefused(many, "audio_file");
    expect(findings.some((finding) => finding.file === "audio/")).toBe(true);
  });

  it("[MAP-27] only MP3s directly in audio/ are part of the layout", () => {
    const ogg = world();
    ogg["audio/wind.ogg"] = Buffer.from("OggS");
    expectRefused(ogg, "file_not_in_layout");
    const nested = world();
    nested["audio/innen/wind.mp3"] = silentMp3(1);
    expectRefused(nested, "file_not_in_layout");
  });

  it("[MAP-27] an MP3 that no sound and no music names is a warning", () => {
    const files = world();
    files["audio/wind.mp3"] = silentMp3(1);
    const findings = expectAccepted(files);
    expect(findings).toEqual([
      expect.objectContaining({
        file: "audio/wind.mp3",
        code: "audio_unused",
        severity: "warning",
      }),
    ]);
  });

  it("[MAP-27] a sound is a point with a unique name, a file of audio/ and a radius of 1 to 64 tiles", () => {
    expectRefused(
      changeSound("brunnen", (sound) => {
        sound.point = undefined;
        sound.width = 16;
        sound.height = 16;
      }),
      "map_object",
    );
    expectRefused(
      changeSound("brunnen", (sound) => {
        sound.name = "glocke";
      }),
      "map_object",
    );
    expectRefused(
      changeSound("brunnen", (sound) => {
        removeProperty(sound, "file");
      }),
      "map_property",
    );
    expectRefused(
      changeSound("brunnen", (sound) => {
        setProperty(sound, "file", "wind.mp3");
      }),
      "map_reference",
    );
    for (const radius of [0.5, 64.5, "3"]) {
      expectRefused(
        changeSound("brunnen", (sound) => {
          setProperty(sound, "radius", radius, typeof radius === "number" ? "float" : "string");
        }),
        "map_property",
      );
    }
    expectAccepted(
      changeSound("brunnen", (sound) => {
        setProperty(sound, "radius", 2.5, "float");
      }),
    );
  });

  it("[MAP-27] loop is a boolean and volume a number from 0 to 1, both optional", () => {
    expectRefused(
      changeSound("glocke", (sound) => {
        setProperty(sound, "loop", "nein");
      }),
      "map_property",
    );
    for (const volume of [-0.1, 1.5]) {
      expectRefused(
        changeSound("brunnen", (sound) => {
          setProperty(sound, "volume", volume, "float");
        }),
        "map_property",
      );
    }
    expectAccepted(
      changeSound("brunnen", (sound) => {
        removeProperty(sound, "volume");
        setProperty(sound, "volume", 0, "int");
      }),
    );
  });

  it("[MAP-27] the music names an MP3 of audio/; musicVolume is 0 to 1 and a warning without music", () => {
    expectRefused(
      changeGarden((properties) => {
        mapProperty(properties, "music").value = "fehlt.mp3";
      }),
      "map_reference",
    );
    expectRefused(
      changeGarden((properties) => {
        mapProperty(properties, "music").value = "musik.ogg";
      }),
      "map_property",
    );
    expectRefused(
      changeGarden((properties) => {
        mapProperty(properties, "musicVolume").value = 2;
      }),
      "map_property",
    );
    const withoutMusic = edit(world(), "maps/saal.json", (m) => {
      (m.properties as Json[]).push({ name: "musicVolume", type: "float", value: 0.5 });
    });
    expect(codes(expectAccepted(withoutMusic), "warning")).toEqual(["property_unknown"]);
  });

  it("[MAP-27][MAP-25] a collectible may name the MP3 of its pickup and its volume; volume alone is a warning", () => {
    expectRefused(
      changeSound("ring-1", (item) => {
        setProperty(item, "sound", "fehlt.mp3");
      }),
      "map_reference",
    );
    expectRefused(
      changeSound("ring-1", (item) => {
        setProperty(item, "volume", 3, "int");
      }),
      "map_property",
    );
    const alone = changeSound("ring-1", (item) => {
      removeProperty(item, "sound");
    });
    const findings = expectAccepted(alone);
    // Without its sound, the item's volume is unused, and so is the file only it named.
    expect(codes(findings, "warning").sort()).toEqual(["audio_unused", "property_unknown"]);
  });
});
