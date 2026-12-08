// FLOODLIGHT CUP — make.fun entry hand-in (Node 22, standard library only).
// Copies static game/ and screenshots/ into /output (or MAKEFUN_OUTPUT_DIR)
// and writes canonical /output/dossier.json via vendor/makefun-game.ts.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function packageEntry(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });

  const shotsDest = join(outputDir, 'screenshots');
  mkdirSync(shotsDest, { recursive: true });
  const shotsSrc = join(repoRoot, 'screenshots');
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, shotsDest, { recursive: true });
  }

  try {
    const dossierBytes = buildDossier(outputDir, SCORER_CAPS);
    writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: buildDossier refused entry (${err.limit ?? 'rule'}): ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

packageEntry();
