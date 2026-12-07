// The scenes behind ?shot=cover|strike|goal|full. Each one plays the real laws forward from a
// fresh kickoff with both clubs on the game's own tactics — no posed frame, no painted fixture —
// and stops on the best frame of a match that could be played. The search is two passes over the
// same seeded match: one to find the frame, one to arrive at it, so a seed always gives one shot.
import { MATCH, PITCH, STEP } from './config.js';
import { createMatch, stepMatch } from './match.js';
import { clamp, len } from './math.js';

/** How good a frame is for the cover: a move in flight, both teams spread, a match already played. */
function coverScore(state) {
  if (state.phase !== 'play') return -1;
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  let score = 0;
  if (speed > 360 && speed < 800) score += 3;
  if (ball.z > 3) score += 1;
  if (ball.x > 400 && ball.x < 880) score += 2;
  if (state.score[0] + state.score[1] > 0) score += 2;
  const near = state.players.filter((p) => len(p.x - ball.x, p.y - ball.y) < 180).length;
  if (near >= 2 && near <= 4) score += 2;
  const above = state.players.filter((p) => p.y < PITCH.cy).length;
  const below = state.players.filter((p) => p.y > PITCH.cy).length;
  if (above >= 3 && below >= 3) score += 2;
  // A ball in the open reads at a glance; one under three shirts is lost in them.
  const closest = state.players.reduce((best, p) => Math.min(best, len(p.x - ball.x, p.y - ball.y)), Infinity);
  if (closest > 44 && closest < 168) score += 2.5;
  if (ball.trail.length >= 5) score += 1;
  const left = state.players.filter((p) => p.x < PITCH.cx).length;
  const right = state.players.filter((p) => p.x > PITCH.cx).length;
  if (left >= 3 && right >= 3) score += 2;
  if (ball.trail.length >= 3) score += 1;
  return score;
}

/** How good a frame is for the strike: a ball off the ground, fast, on its way to a goal. */
function strikeScore(state) {
  if (state.phase !== 'play') return -1;
  const ball = state.ball;
  if (ball.z < 18) return -1;
  if (Math.abs(ball.vx) < 420) return -1;
  const goalX = ball.vx > 0 ? PITCH.right : PITCH.left;
  const distance = Math.abs(goalX - ball.x);
  if (distance < 60 || distance > 430) return -1;
  let score = 4;
  if (distance < 300) score += 2;
  if (distance > 110) score += 1;
  if (Math.abs(ball.y - PITCH.cy) < 120) score += 1.5;
  if (ball.z > 20 && ball.z < 70) score += 1.5;
  const defending = goalX === PITCH.right ? 1 : 0;
  const keeper = state.players.find((p) => p.isKeeper && p.team === defending);
  if (keeper) {
    if (Math.abs(keeper.y - ball.y) > 26) score += 1.5;
    if (Math.abs(keeper.dive ?? 0) > 0.3) score += 1.5;
  }
  return score;
}

/** How good a frame is for the goal: the banner up, the net still moving, the crowd on its feet. */
function goalScore(state) {
  if (state.phase !== 'goal' || !state.fx.banner) return -1;
  const age = state.fx.banner.age;
  if (age < 0.3 || age > 1.6) return -1;
  return 6 - Math.abs(age - 0.7) * 2 + (state.fx.netRipple ? 1.5 : 0);
}

const empty = () => -1;

/**
 * The best frame of a seeded match between `from` and `to` seconds: run it once to find the step,
 * then run it again to the same step and hand it back.
 */
function bestFrame(seed, scoreOf, from, to) {
  const first = createMatch(seed(), 0);
  let best = { step: 0, score: -1 };
  const total = Math.round(to / STEP);
  for (let step = 0; step < total; step += 1) {
    stepMatch(first, STEP, null, { demo: true });
    if (step < from / STEP) continue;
    const score = scoreOf(first);
    if (score > best.score) best = { step: step + 1, score };
  }
  if (best.score <= 0) return { state: first, found: false };
  const second = createMatch(seed(), 0);
  for (let step = 0; step < best.step; step += 1) stepMatch(second, STEP, null, { demo: true });
  return { state: second, found: true };
}

/** The scene named, staged on a match drawn from `seed` (a function, so it can be replayed). */
function showControl(state) {
  const owner = state.ball.owner;
  const squad = state.players.filter((p) => p.team === state.humanTeam && !p.isKeeper);
  const outfielder = owner && owner.team === state.humanTeam && !owner.isKeeper;
  const pick = outfielder ? owner : squad.reduce((best, p) => (len(p.x - state.ball.x, p.y - state.ball.y) < len(best.x - state.ball.x, best.y - state.ball.y) ? p : best), squad[0]);
  state.controlled = pick;
}

export function stageShot(name, seed) {
  if (name === 'full') {
    const state = createMatch(seed(), 0);
    // Stoppages keep the clock while the steps run, so the bound is well past ninety minutes.
    for (let i = 0; i < 60 * 400 && state.phase !== 'fulltime'; i += 1) stepMatch(state, STEP, null, { demo: true });
    state.elapsed = MATCH.halfSeconds * 2;
    showControl(state);
    return { state, screen: 'fulltime' };
  }
  if (name === 'goal') {
    const { state } = bestFrame(seed, goalScore, 5, 178);
    showControl(state);
    return { state, screen: 'match' };
  }
  if (name === 'strike') {
    const { state } = bestFrame(seed, strikeScore, 4, 178);
    showControl(state);
    return { state, screen: 'match' };
  }
  const { state } = bestFrame(seed, coverScore, 20, 172);
  showControl(state);
  return { state, screen: 'match' };
}

void empty;
