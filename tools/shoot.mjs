// The screenshots, taken the way the bounty asks for them: the game's own code, rendered in
// desktop Chrome, captured at 1280x720. Serves game/ from a throwaway static server, opens each
// scene of shots.json in headless Chrome, and writes the JPEG into screenshots/ (the first by
// name is the cover). Run it from the repository root: node tools/shoot.mjs
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('..', import.meta.url));
const root = resolve(join(here, 'game'));
const outDir = resolve(join(here, 'screenshots'));
const workDir = resolve(join(here, '.shots'));
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
mkdirSync(outDir, { recursive: true });
mkdirSync(workDir, { recursive: true });

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(root, normalize(pathname)));
  if (file !== root && !file.startsWith(root + sep)) {
    response.writeHead(403).end('forbidden');
    return;
  }
  if (!existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end('not found');
    return;
  }
  response.writeHead(200, {
    'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'content-length': statSync(file).size,
    'cache-control': 'no-store',
  });
  createReadStream(file).pipe(response);
});

const run = (command, args) =>
  new Promise((done, fail) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.on('error', fail);
    child.on('close', (code) => (code === 0 ? done(output) : fail(new Error(`${command} exited ${code}\n${output}`))));
  });

/** JPEG at `quality`, and the file re-encoded lower until it is under the 256 KiB the gate allows. */
async function toJpeg(png, jpg) {
  let quality = 88;
  for (const attempt of [88, 80, 72, 64, 56]) {
    quality = attempt;
    await run('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality), png, '--out', jpg]);
    if (statSync(jpg).size <= 262144) break;
  }
  const size = statSync(jpg).size;
  if (size > 262144) throw new Error(`${jpg} is ${size} bytes even at quality ${quality}`);
  return { size, quality };
}

server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  let failed = 0;
  for (const shot of shots) {
    const png = join(workDir, `${shot.name.replace(/\.[^.]+$/, '')}.png`);
    const jpg = join(outDir, shot.name);
    const url = `http://127.0.0.1:${port}/index.html${shot.query}`;
    try {
      if (existsSync(png)) unlinkSync(png);
      await run(CHROME, [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--window-size=1280,720',
        '--virtual-time-budget=12000',
        `--screenshot=${png}`,
        url,
      ]);
      const { size, quality } = await toJpeg(png, jpg);
      console.log(`${shot.name}  ${size} bytes  (q${quality})  ${shot.query}`);
    } catch (error) {
      failed += 1;
      console.error(`${shot.name} FAILED: ${error.message}`);
    }
  }
  writeFileSync(join(workDir, 'README.txt'), 'Working PNGs of the last capture run: rebuilt by tools/shoot.mjs.\n');
  server.close();
  process.exitCode = failed === 0 ? 0 : 1;
});

process.on('SIGINT', () => {
  server.close();
  process.exit(1);
});

void renameSync;
