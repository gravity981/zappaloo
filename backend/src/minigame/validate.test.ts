import { gunzipSync, gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { MINIGAME_LIMITS } from "@zappaloo/shared";
import { buildArchive, encodePng } from "../packages/build.ts";
import {
  buildTestMinigame,
  testMinigameFiles,
  testMinigameManifest,
  withManifest,
} from "./build.ts";
import { checkMinigamePackage, loadsSdkScript } from "./validate.ts";

const check = (files: Record<string, Buffer>) => checkMinigamePackage(buildArchive(files));
const codes = (files: Record<string, Buffer>): string[] =>
  check(files).findings.map((finding) => finding.code);
const manifestWith = (change: Record<string, unknown>) =>
  withManifest((manifest) => ({ ...manifest, ...change }));

// Minimal JPEG and WebP headers: enough for the size, which is all the validator reads.
const jpeg = (width: number, height: number): Buffer =>
  Buffer.from([
    0xff,
    0xd8,
    0xff,
    0xc0,
    0,
    11,
    8,
    height >> 8,
    height & 255,
    width >> 8,
    width & 255,
    1,
    1,
    0x11,
    0,
    0xff,
    0xd9,
  ]);
const webpLossless = (width: number, height: number): Buffer => {
  const bytes = Buffer.alloc(30);
  bytes.write("RIFF", 0, "latin1");
  bytes.write("WEBP", 8, "latin1");
  bytes.write("VP8L", 12, "latin1");
  bytes[20] = 0x2f;
  bytes.writeUInt32LE(((height - 1) << 14) | (width - 1), 21);
  return bytes;
};

describe("the minigame validator accepts a valid package (MG-14, MG-15)", () => {
  it("[MG-14][MG-15] the test package is accepted without findings, nothing is executed", () => {
    const result = checkMinigamePackage(buildTestMinigame());
    expect(result.ok).toBe(true);
    expect(result.findings).toEqual([]);
    if (result.ok) {
      expect(result.package.manifest).toEqual(testMinigameManifest());
      expect([...result.package.files.keys()]).toContain("game/main.js");
    }
  });

  it("[MG-14] a package without thumbnail, variants and optional fields is accepted", () => {
    const files = withManifest((manifest) => {
      const optional = ["presentation", "variants", "variantLabel", "plausibility", "credits"];
      return Object.fromEntries(
        Object.entries(manifest).filter(([key]) => !optional.includes(key)),
      );
    });
    delete files["preview/thumbnail.png"];
    expect(check(files).ok).toBe(true);
  });

  it("[MG-15] sounds, fonts, data, and pictures of the allowed types are accepted, in nested folders", () => {
    const files = testMinigameFiles({
      "game/assets/sounds/start.mp3": Buffer.concat([Buffer.from("ID3"), Buffer.alloc(40)]),
      "game/assets/font.woff2": Buffer.from("wOF2xxxx"),
      "game/assets/level.json": Buffer.from('{"a":1}'),
      "game/assets/a.jpg": jpeg(10, 10),
      "game/assets/b.webp": webpLossless(10, 10),
      "game/assets/c.svg": Buffer.from("<svg/>"),
      "docs/licence.md": Buffer.from("MIT"),
      "docs/credits.txt": Buffer.from("thanks"),
      "game/m.mjs": Buffer.from("export {}"),
    });
    expect(check(files).findings).toEqual([]);
  });
});

describe("the archive and the files (MG-15)", () => {
  it("[MG-15] a file that is not gzip, or gzip without tar, is refused", () => {
    expect(checkMinigamePackage(Buffer.from("hello")).findings.map((f) => f.code)).toEqual([
      "not_gzip",
    ]);
    expect(
      checkMinigamePackage(gzipSync(Buffer.alloc(1024, "not a tar archive "))).findings.map(
        (f) => f.code,
      ),
    ).toEqual(["not_tar"]);
  });

  it("[MG-15] an archive larger than 20 MB is refused before it is read", () => {
    const big = Buffer.alloc(MINIGAME_LIMITS.archiveBytes + 1);
    expect(checkMinigamePackage(big).findings.map((f) => f.code)).toEqual(["archive_too_large"]);
  });

  it("[MG-15] an archive that unpacks to more than 50 MB is refused", () => {
    const bomb = gzipSync(Buffer.alloc(MINIGAME_LIMITS.unpackedBytes + 1024));
    expect(checkMinigamePackage(bomb).findings.map((f) => f.code)).toEqual(["unpacked_too_large"]);
  });

  it("[MG-15] more than 1000 files and folders are refused", () => {
    const files = testMinigameFiles();
    for (let index = 0; index < MINIGAME_LIMITS.files; index++)
      files[`game/f/${String(index)}.txt`] = Buffer.from("x");
    expect(check(files).findings.map((f) => f.code)).toEqual(["too_many_files"]);
  });

  it("[MG-15] a file larger than 10 MB is refused", () => {
    const files = testMinigameFiles({
      "game/big.txt": Buffer.alloc(MINIGAME_LIMITS.fileBytes + 1),
    });
    expect(check(files).findings).toContainEqual(
      expect.objectContaining({ file: "game/big.txt", code: "file_too_large" }),
    );
  });

  it("[MG-15] names with other characters, a leading dot, or in a folder of that kind are refused", () => {
    for (const path of [
      "game/a b.js",
      "game/.hidden.js",
      "game/ä.js",
      "game/.git/x.js",
      "game/a%20b.js",
    ]) {
      expect(codes(testMinigameFiles({ [path]: Buffer.from("x") })), path).toContain("file_name");
    }
  });

  it("[MG-15] names are case-sensitive: two files that differ only in case are two files", () => {
    const files = testMinigameFiles({
      "game/A.js": Buffer.from("a"),
      "game/a.js": Buffer.from("b"),
    });
    expect(check(files).findings).toEqual([]);
  });

  it("[MG-15] a file type that is not allowed is refused, also OGG sound and files without an extension", () => {
    for (const path of ["game/a.ogg", "game/a.exe", "game/a.wasm", "game/a.JS", "game/README"]) {
      expect(codes(testMinigameFiles({ [path]: Buffer.from("x") })), path).toContain("file_type");
    }
  });

  it("[MG-15] a picture or a sound is one by its content: a text file named .png is refused", () => {
    for (const path of ["game/a.png", "game/a.jpg", "game/a.jpeg", "game/a.webp", "game/a.mp3"]) {
      expect(
        check(testMinigameFiles({ [path]: Buffer.from("plain text") })).findings,
        path,
      ).toContainEqual(expect.objectContaining({ file: path, code: "file_content" }));
    }
    // A PNG named .jpg is not a JPEG either.
    expect(codes(testMinigameFiles({ "game/a.jpg": encodePng(4, 4, [0, 0, 0]) }))).toContain(
      "file_content",
    );
  });

  it("[MG-15] a .json file that is not JSON is refused", () => {
    expect(
      check(testMinigameFiles({ "game/data.json": Buffer.from("{oops") })).findings,
    ).toContainEqual(expect.objectContaining({ file: "game/data.json", code: "json_invalid" }));
  });

  it("[MG-15] a link in the archive is refused (only regular files and folders)", () => {
    const archive = buildArchive(testMinigameFiles());
    // Rebuild with the type flag of a symlink in the first file header: patch the gzip payload.
    const tar = gunzipSync(archive);
    const first = tar.indexOf(Buffer.from("ustar\0"));
    const header = first - 257;
    tar[header + 156] = "2".charCodeAt(0);
    let sum = 0;
    for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : (tar[header + i] ?? 0);
    tar.write(`${sum.toString(8).padStart(6, "0")}\0 `, header + 148, 8, "latin1");
    expect(checkMinigamePackage(gzipSync(tar)).findings.map((f) => f.code)).toEqual(["entry_type"]);
  });
});

describe("the manifest (MG-14, MG-25)", () => {
  it("[MG-14] a package without manifest.json is refused", () => {
    const files = testMinigameFiles();
    delete files["manifest.json"];
    expect(check(files).findings).toContainEqual(
      expect.objectContaining({ file: "manifest.json", code: "file_missing" }),
    );
  });

  it("[MG-14] a manifest that is not JSON is refused once", () => {
    const result = check(testMinigameFiles({ "manifest.json": Buffer.from("{") }));
    expect(result.findings.map((finding) => finding.code)).toEqual(["json_invalid"]);
  });

  it("[MG-14] a format version the platform does not read is refused with a finding that names the versions read", () => {
    const result = check(manifestWith({ formatVersion: 2 }));
    expect(result.ok).toBe(false);
    expect(result.findings).toEqual([
      expect.objectContaining({
        file: "manifest.json",
        code: "format_version",
        detail: expect.stringContaining("reads 1") as string,
      }),
    ]);
  });

  it("[MG-14] an SDK version the platform does not serve is refused", () => {
    const result = check(manifestWith({ sdkVersion: 2 }));
    expect(result.findings.map((finding) => finding.code)).toEqual(["sdk_version"]);
  });

  it("[MG-14] a field that is wrong or unknown is refused with its path", () => {
    const wrong = check(manifestWith({ id: "Bad Id", extra: true }));
    expect(wrong.findings).toHaveLength(1);
    expect(wrong.findings[0]).toMatchObject({ code: "json_field" });
    expect(wrong.findings[0]?.detail).toContain("id:");
    expect(wrong.findings[0]?.detail).toContain("extra");
  });

  it("[MG-25] variants that require an unknown variant, themselves or each other are refused", () => {
    const variants = (list: object[]) => manifestWith({ variants: list, variantLabel: "Level" });
    expect(
      check(variants([{ id: "a", name: "A", requires: ["x"] }])).findings[0]?.detail,
    ).toContain("not a variant");
    expect(
      check(
        variants([
          { id: "a", name: "A", requires: ["b"] },
          { id: "b", name: "B", requires: ["a"] },
        ]),
      ).findings[0]?.detail,
    ).toContain("cycle");
  });
});

describe("the entrypoint, the thumbnail and the SDK script (MG-14, MG-15)", () => {
  it("[MG-14][MG-15] an entrypoint that is not in the package, or not an HTML file, is refused", () => {
    const missing = check(manifestWith({ entrypoint: "game/start.html" }));
    expect(missing.findings).toEqual([
      expect.objectContaining({ file: "game/start.html", code: "entrypoint_missing" }),
    ]);
    const notHtml = check(manifestWith({ entrypoint: "game/main.js" }));
    expect(notHtml.findings.map((finding) => finding.code)).toEqual(["entrypoint_missing"]);
  });

  it("[MG-14][MG-15] a thumbnail that is missing or no picture is refused", () => {
    const files = testMinigameFiles();
    delete files["preview/thumbnail.png"];
    expect(check(files).findings.map((finding) => finding.code)).toEqual(["thumbnail_missing"]);
    const text = check(testMinigameFiles({ "preview/thumbnail.png": Buffer.from("x") }));
    expect(text.findings.map((finding) => finding.code).sort()).toEqual([
      "file_content",
      "thumbnail_missing",
    ]);
  });

  it("[MG-14][MG-15] a thumbnail of PNG, JPEG or WebP is accepted up to 512 × 512 and refused above", () => {
    const thumbnail = (path: string, bytes: Buffer) => check(withManifestThumbnail(path, bytes));
    function withManifestThumbnail(path: string, bytes: Buffer) {
      const files = manifestWith({ presentation: { thumbnail: path } });
      delete files["preview/thumbnail.png"];
      files[path] = bytes;
      return files;
    }
    expect(thumbnail("preview/t.png", encodePng(512, 512, [1, 2, 3])).ok).toBe(true);
    expect(thumbnail("preview/t.jpg", jpeg(512, 100)).ok).toBe(true);
    expect(thumbnail("preview/t.webp", webpLossless(300, 512)).ok).toBe(true);
    expect(thumbnail("preview/t.jpeg", jpeg(512, 100)).ok).toBe(true);
    // It is served by its extension: a picture under another file type's name is refused.
    expect(
      thumbnail("preview/t.txt", encodePng(64, 64, [1, 2, 3])).findings.map((f) => f.code),
    ).toContain("thumbnail_missing");
    for (const [path, bytes] of [
      ["preview/t.png", encodePng(513, 100, [1, 2, 3])],
      ["preview/t.jpg", jpeg(100, 600)],
      ["preview/t.webp", webpLossless(1024, 10)],
    ] as const) {
      expect(
        thumbnail(path, bytes).findings.map((finding) => finding.code),
        path,
      ).toEqual(["thumbnail_size"]);
    }
  });

  it("[MG-15] an entrypoint that does not load the SDK is a warning: the package is still accepted", () => {
    const result = check(
      testMinigameFiles({
        "game/index.html": Buffer.from('<html><script src="main.js"></script></html>'),
      }),
    );
    expect(result.ok).toBe(true);
    expect(result.findings).toEqual([
      expect.objectContaining({
        file: "game/index.html",
        code: "sdk_script_missing",
        severity: "warning",
      }),
    ]);
    if (result.ok) expect(result.package.warnings).toHaveLength(1);
  });

  it("[MG-15] the SDK script counts only with the exact address of the manifest's SDK version", () => {
    expect(loadsSdkScript('<script src="/minigame-sdk/1/sdk.js"></script>', 1)).toBe(true);
    expect(loadsSdkScript("<script defer src='/minigame-sdk/1/sdk.js'></script>", 1)).toBe(true);
    expect(loadsSdkScript('<script src="/minigame-sdk/2/sdk.js"></script>', 1)).toBe(false);
    expect(
      loadsSdkScript('<script src="https://cdn.example/minigame-sdk/1/sdk.js"></script>', 1),
    ).toBe(false);
    expect(loadsSdkScript("<!-- /minigame-sdk/1/sdk.js -->", 1)).toBe(false);
  });
});
