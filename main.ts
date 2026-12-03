// LETTERFALL — hand-in runner: copies static game + screenshots and builds dossier.json

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const HANDIN_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });

const srcShots = join(repoRoot, 'screenshots');
const dstShots = join(outputDir, 'screenshots');
mkdirSync(dstShots, { recursive: true });
if (existsSync(srcShots)) {
  cpSync(srcShots, dstShots, { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, HANDIN_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`LETTERFALL dossier refused: ${error.message}`);
    process.exit(1);
  }
  throw error;
}
