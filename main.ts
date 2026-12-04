// Starfall Survey — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with the kit's buildDossier.
// Deterministic: no timestamps, no randomness, same bytes every run.
import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync,
  rmSync, statSync, writeFileSync,
} from 'node:fs';
import type { Dirent } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Named comparator, not an inline closure: directory entries are copied in
// sorted name order, so the output tree — and therefore the dossier built
// from it — is byte-identical on every run. Any future change to the
// traversal order must keep this deterministic property.
function byName(a: Dirent, b: Dirent): number {
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

function copyTree(src, dest) {
  const entries = readdirSync(src, { withFileTypes: true }).sort(byName);
  mkdirSync(dest, { recursive: true });
  for (const entry of entries) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (entry.isDirectory()) {
      copyTree(from, to);
    } else if (entry.isFile()) {
      cpSync(from, to);
    }
  }
}

function main() {
  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  if (!existsSync(gameSrc)) throw new Error('game/ not found in repository');
  if (!existsSync(shotsSrc)) throw new Error('screenshots/ not found in repository');

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  copyTree(gameSrc, join(outDir, 'game'));
  copyTree(shotsSrc, join(outDir, 'screenshots'));

  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  const gameFiles = readdirSync(join(outDir, 'game'), { recursive: true });
  const shotFiles = readdirSync(join(outDir, 'screenshots'));
  console.log(`wrote ${join(outDir, 'dossier.json')} (${dossier.length} bytes)`);
  console.log(`game entries: ${gameFiles.length}, screenshots: ${shotFiles.join(', ')}`);
}

main();
