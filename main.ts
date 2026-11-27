// Sky Courier — the hand-in program (Node 22, standard library only).
//
// The game itself is the game/ folder beside this file: plain static files a desktop
// browser opens offline (game/index.html and its ES modules, no library, no network).
// This program copies game/ and screenshots/ into the output directory and writes
// dossier.json there with make.fun's vendored library — the exact bytes the scorer
// rebuilds and compares. In the grader the output is /output; anywhere else,
// MAKEFUN_OUTPUT_DIR names it:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Play the game locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });

mkdirSync(join(outDir, 'screenshots'), { recursive: true });
const shotsDir = join(repoDir, 'screenshots');
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });
}

// The caps are the scorer's own: they only shape the dossier's text budget and refuse
// shapes the gate would refuse anyway (over 4 screenshots or one over 256 KiB, over
// 993 entries or 48 MiB under game/, a game path over 1000 bytes).
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
