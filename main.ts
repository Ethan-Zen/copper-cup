// Hand-in for make.fun's "Make the best soccer game" bounty.
//
// The game is game/: plain static files a desktop browser opens with no network at all — one
// HTML page, ES modules under game/src, nothing else. This program copies game/ and
// screenshots/ beside it into the output directory (/output in the grader, MAKEFUN_OUTPUT_DIR
// outside it), then writes dossier.json there with the kit's own buildDossier, so the judge
// reads the screenshots and the source of the game exactly as this repository holds them.
//
//   node main.ts                        # writes ./out/game, ./out/screenshots, ./out/dossier.json
//   MAKEFUN_OUTPUT_DIR=/output node main.ts
//   node tools/serve.mjs                # play it at http://localhost:8080
//   node tools/shoot.mjs                # re-take screenshots/ in headless Chrome

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? join(here, 'out');

// The scorer's caps, from the kit's gate.json: the first shapes the text, the rest refuse an
// entry the scorer would refuse before the judge ever sees it.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every file under `dir`, deepest last, its path relative to `dir`. */
function files(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const path = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) found.push(...files(dir, path));
    else found.push(path);
  }
  return found;
}

/** The hand-in itself: two folders copied, one dossier written, and the numbers reported. */
function handIn(): void {
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

  const page = join(out, 'game', 'index.html');
  if (!existsSync(page)) throw new Error(`no ${page}: game/ must hold the page a browser opens`);
  const script = readFileSync(page, 'utf8');
  if (!script.includes('./src/main.js')) throw new Error('game/index.html no longer loads ./src/main.js');

  const source = files(join(out, 'game'));
  const bytes = source.reduce((sum, path) => sum + statSync(join(out, 'game', path)).size, 0);
  const shots = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.'));
  console.log(`game/ ${source.length} files, ${Math.round(bytes / 1024)} KiB; screenshots ${shots.length}: ${shots.join(', ')}`);

  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  const dossier = statSync(join(out, 'dossier.json')).size;
  console.log(`dossier.json ${Math.round(dossier / 1024)} KiB -> ${out}`);
}

/**
 * Why buildDossier refused, in its terms: it stops at the first refusal, so this walks the same
 * two folders it walks and prints everything over a cap — a count, a size, a long path, a
 * screenshot that is not a whole PNG or JPEG, a page that is not where the game needs it.
 */
function refusals(): string[] {
  const lines: string[] = [];
  const kib = (n: number): string => n.toLocaleString('en-US');
  if (!existsSync(join(here, 'game', 'index.html'))) lines.push('dossier: game/index.html is missing');
  if (!existsSync(join(here, 'screenshots'))) lines.push('dossier: screenshots/ is missing');

  const entries = files(join(here, 'game')).length;
  const total = files(join(here, 'game')).reduce((sum, path) => sum + statSync(join(here, 'game', path)).size, 0);
  const longest = files(join(here, 'game')).sort((a, b) => Buffer.byteLength(b) - Buffer.byteLength(a))[0];
  if (entries > caps.game_max_files!) lines.push(`dossier cap: game/ has ${kib(entries)} files (max ${kib(caps.game_max_files!)})`);
  if (total > caps.game_max_bytes!) lines.push(`dossier cap: game/ is ${kib(total)} bytes (max ${kib(caps.game_max_bytes!)})`);
  if (longest && Buffer.byteLength(longest) > caps.game_path_max_bytes!) lines.push(`dossier cap: game/${longest} is a path over ${kib(caps.game_path_max_bytes!)} bytes`);

  if (existsSync(join(here, 'screenshots'))) {
    const shots = readdirSync(join(here, 'screenshots')).filter((name) => !name.startsWith('.')).sort();
    if (shots.length > caps.screenshots!.max) lines.push(`dossier cap: screenshots/ has ${shots.length} images (max ${caps.screenshots!.max})`);
    for (const name of shots) {
      const size = statSync(join(here, 'screenshots', name)).size;
      if (size > caps.screenshots!.max_bytes) lines.push(`dossier cap: screenshots/${name} is ${kib(size)} bytes (max ${kib(caps.screenshots!.max_bytes)})`);
      const head = readFileSync(join(here, 'screenshots', name)).subarray(0, 8);
      const png = head[0] === 0x89 && head[1] === 0x50;
      const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!png && !jpeg) lines.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return lines;
}

try {
  handIn();
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  const lines = refusals();
  console.error(`main.ts: no dossier.json written — ${lines.length === 0 ? error.message : `${lines.length} reason(s):`}`);
  for (const line of lines) console.error(`  ${line}`);
  console.error(`  (buildDossier stopped at the first it met: ${error.message})`);
  process.exitCode = 1;
}
