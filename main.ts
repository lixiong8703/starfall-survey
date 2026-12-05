// Starfall Survey — entry point for the make.fun game bounty.
//
// What this program does, in order:
//   1. sanity-checks the bundled screenshots and the game's page;
//   2. stages game/ and screenshots/ into the output directory;
//   3. builds the dossier over the staged tree and writes dossier.json.
// Any failed check prints one line to stderr and exits 1 before a
// dossier is written. The output directory itself is never removed and
// nothing already inside it is deleted: the grading sandbox mounts it
// read-only at the top level, so the only safe moves are create-and-copy.

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

/** This file lives at the repository root; everything else hangs off it. */
const root = dirname(fileURLToPath(import.meta.url));

/** Where the staged tree and the dossier go. */
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SHOT_MAX_BYTES = 262144;
const SHOT_MAX_WIDTH = 1280;
const SHOT_MIN_HEIGHT = 480;
const PAGE_MAX_BYTES = 1048576;
const DOSSIER_MAX_BYTES = 1572864;

/** Report a failed check and stop, without writing anything further. */
function bail(message: string): never {
  console.error(`starfall: ${message}`);
  process.exit(1);
}

/** Four bytes of `buf` starting at `at`, read as one big-endian unsigned word. */
function word32(buf: Uint8Array, at: number): number {
  return (
    ((buf[at]! << 24) | (buf[at + 1]! << 16) | (buf[at + 2]! << 8) | buf[at + 3]!) >>>
    0
  );
}

/** Two bytes of `buf` starting at `at`, read as one big-endian unsigned half-word. */
function word16(buf: Uint8Array, at: number): number {
  return (buf[at]! << 8) | buf[at + 1]!;
}

/** A PNG's dimensions from its IHDR, or null when the header is not a PNG's. */
function pngSize(buf: Uint8Array): { width: number; height: number } | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24) return null;
  for (let i = 0; i < signature.length; i++) {
    if (buf[i] !== signature[i]) return null;
  }
  return { width: word32(buf, 16), height: word32(buf, 20) };
}

/**
 * A JPEG's dimensions, found by walking its marker segments until a
 * start-of-frame segment turns up, or null when the walk ends first.
 * Standalone markers carry no length; every other segment is skipped by
 * the length it declares for itself.
 */
function jpegSize(buf: Uint8Array): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let at = 2;
  while (at + 1 < buf.length) {
    if (buf[at] !== 0xff) return null;
    let marker = buf[at + 1]!;
    // Padding bytes before a marker repeat the 0xff; step over them.
    while (marker === 0xff && at + 2 < buf.length) {
      at++;
      marker = buf[at + 1]!;
    }
    if (marker === 0x00 || marker === 0xd9 || marker === 0xda) return null;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      at += 2;
      continue;
    }
    if (at + 3 >= buf.length) return null;
    const segmentBytes = word16(buf, at + 2);
    const isFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) {
      if (at + 8 >= buf.length) return null;
      return { width: word16(buf, at + 7), height: word16(buf, at + 5) };
    }
    if (segmentBytes < 2) return null;
    at += 2 + segmentBytes;
  }
  return null;
}

/** An image's dimensions, whichever of PNG or JPEG it turns out to be. */
function imageSize(buf: Uint8Array): { width: number; height: number } | null {
  return pngSize(buf) ?? jpegSize(buf);
}

/** Check the screenshots: count, size, format and dimensions. */
function checkScreenshots(): void {
  const dir = join(root, 'screenshots');
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    bail('screenshots/ is missing');
  }
  const names = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
  if (names.length !== 3 && names.length !== 4) {
    bail(`screenshots/ holds ${names.length} files, expected 3 or 4`);
  }
  for (const name of names) {
    const path = join(dir, name);
    const bytes = statSync(path).size;
    if (bytes > SHOT_MAX_BYTES) {
      bail(`screenshots/${name} is ${bytes} bytes, over the ${SHOT_MAX_BYTES} allowed`);
    }
    const size = imageSize(readFileSync(path));
    if (size === null) {
      bail(`screenshots/${name} is neither a PNG nor a JPEG with readable dimensions`);
    }
    if (size.width > SHOT_MAX_WIDTH) {
      bail(`screenshots/${name} is ${size.width}px wide, over the ${SHOT_MAX_WIDTH} allowed`);
    }
    if (size.height < SHOT_MIN_HEIGHT) {
      bail(`screenshots/${name} is ${size.height}px high, under the ${SHOT_MIN_HEIGHT} required`);
    }
  }
}

/** Check the game's page: present, a plain file, and within its byte cap. */
function checkPage(): void {
  const path = join(root, 'game', 'index.html');
  if (!existsSync(path) || !statSync(path).isFile()) {
    bail('game/index.html is missing');
  }
  const bytes = statSync(path).size;
  if (bytes > PAGE_MAX_BYTES) {
    bail(`game/index.html is ${bytes} bytes, over the ${PAGE_MAX_BYTES} allowed`);
  }
}

function run(): void {
  checkScreenshots();
  checkPage();

  mkdirSync(outDir, { recursive: true });
  cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
  cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    });
  } catch (err) {
    if (err instanceof DossierError) bail(err.message);
    throw err;
  }
  if (dossier.length > DOSSIER_MAX_BYTES) {
    bail(`dossier is ${dossier.length} bytes, over the ${DOSSIER_MAX_BYTES} allowed`);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
}

run();
