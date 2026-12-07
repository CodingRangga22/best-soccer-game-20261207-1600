// Sunset Strikers: program penyerahan (entrypoint).
// Menyalin game/ dan screenshots/ dari repo ke direktori output, lalu
// menulis /output/dossier.json dengan buildDossier dari vendor kit.
// Node 22, stdlib saja, tanpa jaringan, deterministik: dua kali jalan
// menulis byte yang sama.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const gameSrc = join(repoRoot, 'game');
const shotsSrc = join(repoRoot, 'screenshots');
const gameDst = join(outDir, 'game');
const shotsDst = join(outDir, 'screenshots');

mkdirSync(outDir, { recursive: true });
rmSync(gameDst, { recursive: true, force: true });
rmSync(shotsDst, { recursive: true, force: true });
cpSync(gameSrc, gameDst, { recursive: true });
cpSync(shotsSrc, shotsDst, { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

writeFileSync(join(outDir, 'dossier.json'), dossier);
