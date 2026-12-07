// The laws of this match: two halves of the clock, kickoffs, goals, throw-ins, corners and goal
// kicks, who owns the ball at any moment, and the bookkeeping the scoreboard and the full-time
// card read (possession, shots, passes, saves).
import { BALL, FORMATION, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { angleOf, clamp, len } from './math.js';
import { ballInGoal, createBall, placeBall, stepBall } from './ball.js';
import {
  canControl,
  createSquad,
  keeperCanCatch,
  keeperDistribute,
  keeperHoldSeconds,
  placeSquad,
  playBall,
  separatePlayers,
  slideTackle,
  stepPlayer,
  strikeBall,
} from './players.js';
import { choosePass, goalMouth, planTeam } from './tactics.js';

const emptyStats = () => ({ possession: 0, shots: 0, passes: 0, tackles: 0, saves: 0, goals: 0 });
const nearestTo = (players, x, y, teamIndex) => {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (teamIndex !== undefined && player.team !== teamIndex) continue;
    const d = len(player.x - x, player.y - y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
};

/** A fresh match: two squads in their shape, the ball on the spot, the clock at zero. */
export function createMatch(rng, humanTeam = 0) {
  const players = [...createSquad(0, rng), ...createSquad(1, rng)];
  for (const player of players) player.holdsBall = false;
  const state = {
    rng,
    players,
    ball: createBall(),
    humanTeam,
    controlled: null,
    half: 1,
    elapsed: 0,
    phase: 'kickoff',
    phaseTimer: MATCH.kickoffSeconds,
    score: [0, 0],
    stats: [emptyStats(), emptyStats()],
    kickoffTeam: 0,
    fx: {
      time: 0,
      flash: 0,
      celebrate: 0,
      shake: 0,
      netRipple: null,
      tackleFlash: null,
      passFlash: null,
      shotFlash: null,
      banner: null,
    },
    log: [],
    lastShot: null,
    message: '',
  };
  startKickoff(state, 0);
  return state;
}

/** Both squads back to their shape, the ball with the club that kicks off. */
export function startKickoff(state, teamIndex) {
  placeSquad(state.players.filter((p) => p.team === 0), 0, FORMATION);
  placeSquad(state.players.filter((p) => p.team === 1), 1, FORMATION);
  const attack = TEAMS[teamIndex].attack;
  const taker = nearestTo(
    state.players,
    PITCH.cx - attack * 40,
    PITCH.cy,
    teamIndex,
  );
  if (taker) {
    taker.x = PITCH.cx - attack * 26;
    taker.y = PITCH.cy + 4;
    taker.facing = attack > 0 ? 0 : Math.PI;
    placeBall(state.ball, taker.x + attack * PLAYER.touchDistance, taker.y, teamIndex);
    state.ball.owner = taker;
    taker.holdsBall = true;
  } else {
    placeBall(state.ball, PITCH.cx, PITCH.cy, teamIndex);
  }
  state.kickoffTeam = teamIndex;
  state.phase = 'kickoff';
  state.phaseTimer = MATCH.kickoffSeconds;
  state.fx.netRipple = null;
}

/** The minute on the scoreboard, 0 to 90 across the two halves. */
export const shownMinute = (state) => clamp((state.elapsed / MATCH.halfSeconds) * MATCH.halfMinutes, 0, 90);

/** Seconds left in the half being played, for the added-time board. */
export const halfProgress = (state) => clamp((state.elapsed % MATCH.halfSeconds) / MATCH.halfSeconds, 0, 1);

function giveBallTo(state, teamIndex, x, y) {
  const taker = nearestTo(state.players, x, y, teamIndex);
  if (!taker) return;
  const inward = taker.isKeeper ? 0 : 12;
  taker.x = clamp(x + (x < PITCH.cx ? inward : -inward), PITCH.left + 20, PITCH.right - 20);
  taker.y = clamp(y + (y < PITCH.cy ? inward : -inward), PITCH.top + 20, PITCH.bottom - 20);
  taker.vx = 0;
  taker.vy = 0;
  taker.kickCooldown = 0.12;
  placeBall(state.ball, taker.x, taker.y, teamIndex);
  state.ball.owner = taker;
  taker.holdsBall = true;
  state.fx.passFlash = null;
}

function restartThrowIn(state, teamIndex) {
  const y = clamp(state.ball.y, PITCH.top + 24, PITCH.bottom - 24);
  const x = clamp(state.ball.x, PITCH.left + 40, PITCH.right - 40);
  giveBallTo(state, teamIndex, x, y < PITCH.cy ? PITCH.top + MATCH.throwInset : PITCH.bottom - MATCH.throwInset);
  state.log.push({ type: 'throw-in', team: teamIndex, t: state.elapsed });
}

function restartCorner(state, teamIndex, side) {
  const y = state.ball.y < PITCH.cy ? PITCH.top + 10 : PITCH.bottom - 10;
  giveBallTo(state, teamIndex, side > 0 ? PITCH.right - 10 : PITCH.left + 10, y);
  state.log.push({ type: 'corner', team: teamIndex, t: state.elapsed });
}

function restartGoalKick(state, teamIndex) {
  const own = goalMouth(1 - teamIndex);
  const attack = TEAMS[teamIndex].attack;
  giveBallTo(state, teamIndex, own.x + attack * (PITCH.sixDepth + 14), PITCH.cy + (state.rng.next() < 0.5 ? -40 : 40));
  state.log.push({ type: 'goal-kick', team: teamIndex, t: state.elapsed });
}

/** A goal: the score, the net, the crowd, and a short celebration before the kickoff. */
function scoreGoal(state, teamIndex, x, y) {
  state.score[teamIndex] += 1;
  state.stats[teamIndex].goals += 1;
  state.phase = 'goal';
  state.phaseTimer = MATCH.goalSeconds;
  state.kickoffTeam = 1 - teamIndex;
  state.fx.flash = 1;
  state.fx.celebrate = 1;
  state.fx.shake = 1;
  state.fx.netRipple = { x, y, age: 0, side: TEAMS[teamIndex].attack };
  state.fx.banner = { text: 'GOAL', sub: TEAMS[teamIndex].name, team: teamIndex, age: 0, minute: Math.floor(shownMinute(state)) };
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.log.push({ type: 'goal', team: teamIndex, t: state.elapsed });
}

/** Who has the ball, dribbling, keeping, or the scramble for a loose one. */
function resolveBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    const owner = ball.owner;
    const reachX = owner.x + Math.cos(owner.facing) * PLAYER.touchDistance;
    const reachY = owner.y + Math.sin(owner.facing) * PLAYER.touchDistance;
    ball.x += (reachX - ball.x) * 0.6;
    ball.y += (reachY - ball.y) * 0.6;
    ball.z = 0;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.lastTeam = owner.team;
    if (owner.isKeeper) {
      owner.hold += dt;
      if (owner.hold > keeperHoldSeconds) keeperDistribute(state, owner, state.rng);
      return;
    }
    // A lunging opponent takes it away: the tackle that earns its place on the pitch.
    for (const other of state.players) {
      if (other.team === owner.team || other.tackleTimer <= 0) continue;
      if (len(other.x - ball.x, other.y - ball.y) > PLAYER.tackleReach) continue;
      owner.holdsBall = false;
      other.holdsBall = true;
      other.hold = 0;
      ball.owner = other;
      ball.lock = 0.12;
      ball.lockPlayer = owner;
      state.fx.tackleFlash = { x: ball.x, y: ball.y, age: 0, team: other.team };
      state.log.push({ type: 'tackle', team: other.team, t: state.elapsed });
      return;
    }
    return;
  }

  let winner = null;
  let winnerDistance = Infinity;
  let winnerIsCatch = false;
  for (const player of state.players) {
    const reach = player.isKeeper ? keeperCanCatch(player, ball) : canControl(player, ball);
    if (!reach) continue;
    const d = len(player.x - ball.x, player.y - ball.y);
    if (d < winnerDistance) {
      winnerDistance = d;
      winner = player;
      winnerIsCatch = player.isKeeper && Math.hypot(ball.vx, ball.vy) > 320;
    }
  }
  if (!winner) return;
  const arriving = Math.hypot(ball.vx, ball.vy);
  const countSave = () => {
    // One save per shot, however many times the ball comes back off the keeper.
    if (state.lastShot && !state.lastShot.saved && state.lastShot.team !== winner.team) {
      state.lastShot.saved = true;
      state.stats[winner.team].saves += 1;
    }
  };
  if (winner.isKeeper && (arriving > 560 || state.ball.z > 18) && state.rng.next() < 0.5) {
    // A shot too hot to hold: the keeper pushes it away, and the rebound is live.
    const away = angleOf(ball.x - winner.x, ball.y - winner.y) + state.rng.range(-0.9, 0.9);
    state.fx.tackleFlash = { x: ball.x, y: ball.y, age: 0, team: winner.team };
    state.ball.vx = Math.cos(away) * 260;
    state.ball.vy = Math.sin(away) * 260;
    state.ball.lock = 0.16;
    state.ball.lockPlayer = winner;
    countSave();
    state.log.push({ type: 'parry', team: winner.team, t: state.elapsed });
    return;
  }
  if (winner.isKeeper && arriving > 420 && state.elapsed - (state.lastShot?.t ?? -9) < 1.2) countSave();
  winner.holdsBall = true;
  winner.hold = 0;
  winner.kickCooldown = Math.max(winner.kickCooldown, 0.05);
  ball.owner = winner;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  ball.lastTeam = winner.team;
}

/** Anything that ends a passage of play: a goal, the touchline, the goal line. */
function checkLines(state) {
  const ball = state.ball;
  if (ball.owner) return;

  const scoringTeam = ballInGoal(ball);
  if (scoringTeam !== null) {
    scoreGoal(state, scoringTeam, ball.x, ball.y);
    return;
  }

  if (ball.y < PITCH.top - 2 || ball.y > PITCH.bottom + 2) {
    restartThrowIn(state, 1 - ball.lastTeam);
    return;
  }

  const pastLeft = ball.x < PITCH.left - 2;
  const pastRight = ball.x > PITCH.right + 2;
  if (!pastLeft && !pastRight) return;
  const defendingTeam = pastLeft ? 0 : 1;
  const attackingTeam = 1 - defendingTeam;
  const side = pastLeft ? -1 : 1;
  if (ball.lastTeam === defendingTeam) restartCorner(state, attackingTeam, side);
  else restartGoalKick(state, defendingTeam);
}

/** The human's player: whoever has the ball, or the nearest body to a loose one. */
function pickControlled(state) {
  const owner = state.ball.owner;
  if (owner && owner.team === state.humanTeam) return owner;
  const squad = state.players.filter((p) => p.team === state.humanTeam && !p.isKeeper);
  return nearestTo(squad, state.ball.x, state.ball.y);
}

/** Turn the mouse and keys of one player into the same intent the tactics hand out. */
function humanControls(state, input, player) {
  const moveX = input.state.moveX;
  const moveY = input.state.moveY;
  if (moveX !== 0 || moveY !== 0) {
    const scale = 78 / Math.hypot(moveX, moveY);
    player.intent.x = player.x + moveX * scale;
    player.intent.y = player.y + moveY * scale;
  } else {
    player.intent.x = player.x;
    player.intent.y = player.y;
  }
  player.intent.sprint = input.state.sprint;
}

/** A pass, a strike or a slide from the human, once per press. */
function humanActions(state, input, player) {
  const ball = state.ball;
  const hasBall = ball.owner === player;
  if (input.state.tacklePressed && !hasBall) slideTackle(state, player);
  if (!hasBall) return;
  if (input.state.passPressed) {
    const option = choosePass(state, player);
    if (option) {
      playBall(state, player, option.mate.x, option.mate.y, state.rng.bell(BALL.passSpread * 0.5), option.lane < 40);
      state.stats[player.team].passes += 1;
    } else {
      playBall(state, player, player.x + TEAMS[player.team].attack * 260, player.y, 0, false);
      state.stats[player.team].passes += 1;
    }
  }
  if (input.state.shotReleased) {
    const aim = angleOf(input.state.aimX - ball.x, input.state.aimY - ball.y);
    strikeBall(state, player, aim, clamp(input.state.charge + 0.2, 0.2, 1), state.rng.bell(BALL.shotSpread * 0.6));
  }
}

/**
 * One fixed step of the match: the clock, then the ten players' intents, then their feet, then
 * the ball, then whatever the ball just did to the laws.
 */
export function stepMatch(state, dt, input, options = {}) {
  const demo = options.demo === true;
  state.fx.time += dt;
  if (state.fx.flash > 0) state.fx.flash = Math.max(0, state.fx.flash - dt * 0.9);
  if (state.fx.shake > 0) state.fx.shake = Math.max(0, state.fx.shake - dt * 2.4);
  if (state.fx.netRipple) state.fx.netRipple.age += dt;
  for (const key of ['tackleFlash', 'passFlash', 'shotFlash']) {
    const fx = state.fx[key];
    if (fx) {
      fx.age += dt;
      if (fx.age > 0.55) state.fx[key] = null;
    }
  }
  if (state.fx.banner) state.fx.banner.age += dt;

  if (state.phase === 'kickoff') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.phase = 'play';
      state.fx.banner = null;
    }
  } else if (state.phase === 'goal') {
    state.fx.celebrate = Math.max(0.45, state.fx.celebrate - dt * 0.25);
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) startKickoff(state, state.kickoffTeam);
  } else if (state.phase === 'halftime') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.half = 2;
      startKickoff(state, 1);
    }
  }

  if (state.phase === 'play') {
    state.elapsed += dt;
    const team = state.ball.owner ? state.ball.owner.team : 1 - state.ball.lastTeam;
    state.stats[team].possession += dt;
    if (state.elapsed >= MATCH.halfSeconds * 2) {
      state.phase = 'fulltime';
      state.phaseTimer = 0;
      state.log.push({ type: 'fulltime', t: state.elapsed });
    } else if (state.half === 1 && state.elapsed >= MATCH.halfSeconds) {
      state.phase = 'halftime';
      state.phaseTimer = MATCH.halfTimeSeconds;
      state.half = 1;
      state.log.push({ type: 'halftime', t: state.elapsed });
    }
  }

  if (state.phase === 'fulltime') return;

  const human = !demo && input ? pickControlled(state) : null;
  state.controlled = human;
  for (const teamIndex of [0, 1]) {
    const usesHuman = human !== null && human.team === teamIndex;
    planTeam(state, teamIndex, state.rng, usesHuman ? { player: human, steer: (p) => humanControls(state, input, p) } : null);
  }
  if (human) {
    humanControls(state, input, human);
    if (state.phase === 'play') humanActions(state, input, human);
  }

  // While the ball is being put back in play, or a goal is being celebrated, the players keep
  // moving but the ball does not: it is in a hand or in the net.
  const live = state.phase === 'play';
  for (const player of state.players) {
    if (state.phase === 'goal' && state.fx.banner) {
      const scored = state.fx.banner.team;
      if (player.team === scored) {
        const mouth = goalMouth(scored);
        player.intent.x = mouth.x - TEAMS[scored].attack * 120 + (player.number % 3) * 24;
        player.intent.y = clamp(mouth.y + (player.number - 5) * 34, PITCH.top + 40, PITCH.bottom - 40);
      }
    }
    stepPlayer(player, dt);
  }
  separatePlayers(state.players);

  if (live) {
    stepBall(state.ball, dt);
    resolveBall(state, dt);
    checkLines(state);
  }
}

/** Possession as a share of the whole match, 0 to 1, for the scoreboard's bar. */
export function possessionShare(state) {
  const total = state.stats[0].possession + state.stats[1].possession;
  if (total <= 0) return 0.5;
  return state.stats[0].possession / total;
}
