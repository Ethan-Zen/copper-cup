// Boot and the one loop. The match advances in fixed 1/60 s steps (several in a slow frame, none
// in a fast one) and the renderer paints what is there. Three screens: the card that opens the
// match, the match, and the card that closes it.
//
// ?seed=N fixes every draw the match makes. ?shot=cover|strike|goal|full stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP, VIEW } from './config.js';
import { createRandom } from './math.js';
import { createMatch, stepMatch, shownMinute } from './match.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { buildCrowd } from './crowd.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const shot = params.get('shot');
const demo = params.get('demo') === '1';

// A throw before the first frame would leave a still, silent page: name it in the live region.
window.addEventListener('error', (event) => {
  if (status) status.textContent = `stopped: ${event.message}`;
});

const renderer = createRenderer(canvas);
// The crowd draws from its own seed, so a staged frame does not move because the stands do.
renderer.prepare(createRandom(seed ^ 0x5f3a71), buildCrowd);

function describe(state) {
  if (!status) return;
  const minute = Math.floor(shownMinute(state));
  const shots = state.stats[0].shots + state.stats[1].shots;
  status.textContent =
    `Copper Kings ${state.score[0]}, River Wanderers ${state.score[1]}, ` +
    `${state.half === 1 ? 'first' : 'second'} half, ${minute} minutes, ${shots} shots, ${state.phase}`;
}

/** Paint a staged scene: two frames, then the flag a screenshot waits on. */
function runShot(name) {
  const scene = stageShot(name, () => createRandom(seed));
  describe(scene.state);
  let painted = 0;
  const paint = () => {
    renderer.draw(scene.state, scene.screen, { time: scene.state.fx.time });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
}

/** The interactive match: title card, kickoff, ninety minutes, full time, rematch. */
function runGame() {
  const input = createInput(canvas);
  const renderer2 = renderer;
  let state = createMatch(createRandom(seed), 0);
  let titleState = createMatch(createRandom(seed ^ 0x1b7), 0);
  let screen = demo ? 'match' : 'title';
  let clockTime = 0;
  let accumulator = 0;
  let last = performance.now();

  function startMatch() {
    state = createMatch(createRandom(seed + Math.floor(clockTime * 1000)), 0);
    screen = 'match';
    accumulator = 0;
  }

  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    clockTime += elapsed;
    input.update(elapsed);

    if (screen === 'title') {
      if (input.state.startPressed) startMatch();
    } else if (screen === 'match') {
      accumulator += elapsed;
      let guard = 0;
      while (accumulator >= STEP && guard < 8) {
        stepMatch(state, STEP, input);
        accumulator -= STEP;
        guard += 1;
        input.settle();
      }
      if (state.phase === 'fulltime') screen = 'fulltime';
    } else if (screen === 'fulltime') {
      accumulator += elapsed;
      if (input.state.restartPressed) startMatch();
    }

    const drawingState = screen === 'title' ? titleState : state;
    renderer2.draw(drawingState, screen, {
      time: screen === 'title' ? clockTime : state.fx.time,
      charge: screen === 'match' ? input.state.charge : 0,
    });
    describe(state);
    requestAnimationFrame(frame);
  }

  if (screen === 'title') titleState.fx.time = 0;
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

window.__game = { seed, shot, demo };
