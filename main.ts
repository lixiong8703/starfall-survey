// Starfall Survey entrypoint (Node 22, standard library only). Hands the game
// in: copies game/ and screenshots/ beside this file to /output (or
// $MAKEFUN_OUTPUT_DIR), then writes /output/dossier.json with the vendored
// make.fun library. Runs twice with byte-identical output: nothing here
// writes a timestamp or a random value.
//
// Extra checks of our own, before the dossier is written:
//   - exactly 3 or 4 screenshots, each a whole PNG/JPEG under 256 KiB;
//   - every screenshot 1280 wide at most and 480 tall at least (ours are
//     1280x800, read from the image headers, no decoder needed);
//   - game/index.html exists and is under 1 MiB.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_SHOT_BYTES = 262144;

function fail(message) {
  console.error(`starfall-survey main.ts: ${message}`);
  process.exitCode = 1;
}

// PNG: bytes 16-23 hold width/height big-endian. JPEG: scan markers for SOF.
function imageSize(file) {
  const buf = readFileSync(file);
  if (buf[0] === 0x89 && buf[1] === 0x50) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  let off = 2;
  while (off < buf.length - 9) {
    if (buf[off] !== 0xff) { off += 1; continue; }
    const marker = buf[off + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: buf.readUInt16BE(off + 7), height: buf.readUInt16BE(off + 5) };
    }
    off += 2 + buf.readUInt16BE(off + 2);
  }
  return null;
}

function checkShots() {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) fail('screenshots/ is missing');
  if (process.exitCode) return;
  const files = readdirSync(dir).filter((f) => !f.startsWith('.')).sort();
  if (files.length < 3 || files.length > 4) fail(`expected 3-4 screenshots, found ${files.length}`);
  for (const f of files) {
    const path = join(dir, f);
    const size = statSync(path).size;
    if (size > MAX_SHOT_BYTES) fail(`${f} is ${size} bytes, over the 256 KiB cap`);
    const dims = imageSize(path);
    if (!dims) fail(`${f} is not a readable PNG or JPEG`);
    else if (dims.width > 1280 || dims.height < 480) fail(`${f} is ${dims.width}x${dims.height}, outside 1280 max / 480 min`);
  }
}

function checkGame() {
  const index = join(here, 'game', 'index.html');
  if (!existsSync(index)) fail('game/index.html is missing');
  else if (statSync(index).size > 1048576) fail('game/index.html is over 1 MiB');
}

checkShots();
checkGame();
if (process.exitCode) process.exit(process.exitCode);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  if (Buffer.byteLength(dossier) > 1572864) {
    fail(`dossier.json is ${Buffer.byteLength(dossier)} bytes, over the 1.5 MiB cap`);
  } else {
    writeFileSync(join(out, 'dossier.json'), dossier);
  }
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('dossier refused:');
  console.error(err.message);
  process.exitCode = 1;
}
