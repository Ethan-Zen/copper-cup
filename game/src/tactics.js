// What each of the ten players wants to do this step. The side with the ball shapes a move —
// carry it, offer a lane, run beyond — and the side without it presses the carrier, covers the
// pass and marks goal-side. Every choice is a pure function of the state, so a seed replays.
import { BALL, PITCH, PLAYER, TEAMS } from './config.js';
import { angleDelta, angleOf, clamp, len, segmentDistance } from './math.js';
import { playBall, strikeBall, slideTackle } from './players.js';

/** The point a club attacks: its opponent's goal mouth centre. */
export const goalMouth = (teamIndex) => ({
  x: TEAMS[teamIndex].attack > 0 ? PITCH.right : PITCH.left,
  y: PITCH.cy,
});

/** The point a club defends. */
export const ownMouth = (teamIndex) => ({
  x: TEAMS[teamIndex].attack > 0 ? PITCH.left : PITCH.right,
  y: PITCH.cy,
});

/** Where a role stands when the ball is on the centre spot. */
function slotPoint(teamIndex, role) {
  const shape = { GK: [0.05, 0.5], LB: [0.28, 0.17], RB: [0.28, 0.83], CM: [0.44, 0.5], ST: [0.6, 0.5] }[role] ?? [0.5, 0.5];
  const attack = TEAMS[teamIndex].attack;
  const fx = attack > 0 ? shape[0] : 1 - shape[0];
  return { x: PITCH.left + fx * (PITCH.right - PITCH.left), y: PITCH.top + shape[1] * (PITCH.bottom - PITCH.top) };
}

/** The nearest opponent to a point, which is who a player has to beat. */
export function nearestOpponent(state, teamIndex, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const other of state.players) {
    if (other.team === teamIndex) continue;
    const d = len(other.x - x, other.y - y);
    if (d < bestDistance) {
      bestDistance = d;
      best = other;
    }
  }
  return { player: best, distance: bestDistance };
}

/** Whether an opponent stands in the lane from (ax, ay) to (bx, by), and how badly. */
export function lanePressure(state, teamIndex, ax, ay, bx, by) {
  let worst = Infinity;
  for (const other of state.players) {
    if (other.team === teamIndex) continue;
    const near = segmentDistance(other.x, other.y, ax, ay, bx, by);
    if (near.t < 0.06 || near.t > 0.96) continue;
    worst = Math.min(worst, near.distance);
  }
  return worst;
}

/**
 * The best teammate to give the ball to: forward is worth more than sideways, a clear lane more
 * than a crowded one, and a short pass more than a long one unless it breaks the last line.
 */
export function choosePass(state, passer) {
  const goal = goalMouth(passer.team);
  const attack = TEAMS[passer.team].attack;
  const pressure = nearestOpponent(state, passer.team, passer.x, passer.y).distance;
  let best = null;
  for (const mate of state.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    if (mate.isKeeper && passer.x > PITCH.cx - attack * 60) continue;
    const distance = len(mate.x - passer.x, mate.y - passer.y);
    if (distance < 40 || distance > 520) continue;
    const progress = (mate.x - passer.x) * attack;
    const lane = lanePressure(state, passer.team, passer.x, passer.y, mate.x, mate.y);
    const matePressure = nearestOpponent(state, mate.team, mate.x, mate.y).distance;
    const toGoal = len(goal.x - mate.x, goal.y - mate.y);
    let score = progress * 0.9 + Math.min(matePressure, 150) * 1.15 + Math.min(lane, 120) * 1.5;
    score -= Math.max(0, distance - 240) * 0.35;
    score -= Math.max(0, 120 - distance) * 0.9;
    score -= toGoal * 0.12;
    if (lane < 26) score -= 220;
    if (pressure < 34 && progress < 12) score -= 40;
    if (best === null || score > best.score) best = { mate, score, distance, lane };
  }
  return best;
}

/** The aim a shooter picks: the half of the goal the keeper has left open, narrowed by distance. */
export function chooseShot(state, shooter) {
  const mouth = goalMouth(shooter.team);
  const keeper = state.players.find((p) => p.team !== shooter.team && p.isKeeper);
  const distance = len(mouth.x - shooter.x, mouth.y - shooter.y);
  const openSide = keeper && Math.abs(keeper.y - mouth.y) > 6 ? (keeper.y < mouth.y ? 1 : -1) : 1;
  const aimY = clamp(mouth.y + openSide * (PITCH.goalHalf - 22), PITCH.cy - PITCH.goalHalf + 12, PITCH.cy + PITCH.goalHalf - 12);
  const power = clamp(0.45 + distance / 620 + (1 - shooter.stamina) * 0.12, 0.4, 1);
  return { aimY, power, distance };
}

/** Whether a shot at this angle has bodies in it. */
function shotLaneClear(state, shooter) {
  const mouth = goalMouth(shooter.team);
  const lane = lanePressure(state, shooter.team, shooter.x, shooter.y, mouth.x, mouth.y);
  return lane > 16;
}

/** A carrier's decision: strike if the goal is close and open, pass if pressed, else carry it. */
function carrierDecision(state, carrier, rng) {
  const goal = goalMouth(carrier.team);
  const distance = len(goal.x - carrier.x, goal.y - carrier.y);
  const pressure = nearestOpponent(state, carrier.team, carrier.x, carrier.y).distance;

  // A striker strikes from range, not from the goal line: the shot has to travel to be a shot.
  if (distance > 110 && distance < 320 && (distance < 180 || shotLaneClear(state, carrier))) {
    const shot = chooseShot(state, carrier);
    // From range the ball wanders: the error grows with the distance it has to travel.
    const spread = BALL.shotSpread * (1 + distance / 240) * (2 - carrier.skill) * (1 + (1 - carrier.stamina) * 0.6);
    const error = rng.bell(spread) * 1.6;
    strikeBall(state, carrier, angleOf(goal.x - carrier.x, shot.aimY - carrier.y), shot.power, error);
    return 'shot';
  }

  const option = choosePass(state, carrier);
  const wantsOut = pressure < 64 || (option !== null && option.score > 130);
  if (!option && pressure < 46) {
    // Nothing on: a clearance up the line is what a pressed defender does.
    const hoof = { x: carrier.x + TEAMS[carrier.team].attack * 320, y: PITCH.cy + (carrier.y - PITCH.cy) * 0.5 };
    playBall(state, carrier, hoof.x, hoof.y, rng.bell(0.14), true);
    return 'clear';
  }
  if (option && wantsOut) {
    const error = rng.bell(BALL.passSpread * (2 - carrier.skill) * (1 + (1 - carrier.stamina) * 0.8));
    playBall(state, carrier, option.mate.x + option.mate.vx * 0.18, option.mate.y + option.mate.vy * 0.18, error, option.lane < 40);
    state.stats[carrier.team].passes += 1;
    return 'pass';
  }
  return 'carry';
}

/** Where a carrier runs with it: at the goal, but around whoever is in the way. */
function carryPoint(state, carrier) {
  const goal = goalMouth(carrier.team);
  const attack = TEAMS[carrier.team].attack;
  const threat = nearestOpponent(state, carrier.team, carrier.x, carrier.y).player;
  let aimY = goal.y + (carrier.y - goal.y) * 0.32;
  if (threat) {
    const gap = threat.y - carrier.y;
    if (Math.abs(gap) < 46) aimY = carrier.y + (gap > 0 ? -130 : 130);
  }
  return { x: goal.x - attack * 168, y: clamp(aimY, PITCH.top + 60, PITCH.bottom - 60) };
}

/** A defender's stance: chase the ball, cover the pass, or mark the nearest attacker. */
function defendTarget(state, player, ball, chaser, cover) {
  const own = ownMouth(player.team);
  if (player === chaser) {
    const lead = { x: ball.x + ball.vx * 0.22, y: ball.y + ball.vy * 0.22 };
    if (ball.z > 30) return { x: ball.x, y: ball.y, sprint: true };
    return { x: lead.x, y: lead.y, sprint: true };
  }
  if (player === cover) {
    const laneMix = 0.34;
    return {
      x: ball.x + (own.x - ball.x) * laneMix,
      y: ball.y + (own.y - ball.y) * laneMix,
      sprint: ball.owner !== null,
    };
  }
  const slot0 = slotPoint(player.team, player.role);
  const mark = nearestOpponent(state, player.team, player.x, player.y).player;
  if (mark && len(mark.x - player.x, mark.y - player.y) < 170) {
    const goalSide = { x: mark.x - TEAMS[player.team].attack * 26, y: mark.y + (player.y - mark.y) * 0.2 };
    return {
      x: slot0.x * 0.4 + goalSide.x * 0.6,
      y: (slot0.y * 0.45 + goalSide.y * 0.55),
      sprint: false,
    };
  }
  const slot = slotPoint(player.team, player.role);
  return {
    x: slot.x + (ball.x - PITCH.cx) * 0.26,
    y: slot.y + (ball.y - PITCH.cy) * 0.24,
    sprint: false,
  };
}

/** The keeper: on the line, off its line for a loose ball, and across for a shot on target. */
function keeperTarget(state, keeper, ball) {
  const own = ownMouth(keeper.team);
  const attack = TEAMS[keeper.team].attack;
  const lineX = own.x + attack * 18;
  const closing = (ball.x - lineX) * attack * -1 > 0 && ball.vx * attack < -30;
  // Where the ball would cross the goal line at the speed it is going: the keeper's real target.
  let aimY = ball.y * 0.72 + PITCH.cy * 0.28;
  if (closing && Math.abs(ball.vx) > 60) {
    const flight = Math.min(1.4, Math.abs((lineX - ball.x) / ball.vx));
    aimY = ball.y + ball.vy * flight;
  }
  const loose = ball.owner === null && len(ball.x - own.x, ball.y - own.y) < 128 && ball.z < 30;
  return {
    x: clamp(loose ? own.x + attack * 34 : lineX, PITCH.left + 24, PITCH.right - 24),
    y: clamp(aimY, PITCH.cy - PITCH.goalHalf + 6, PITCH.cy + PITCH.goalHalf - 6),
    sprint: closing || loose,
    dive: clamp((aimY - keeper.y) / 30, -1, 1),
  };
}

/** The two players closest to the ball of one club: the one that presses and the one that covers. */
function assignDefence(state, teamIndex) {
  const squad = state.players.filter((p) => p.team === teamIndex && !p.isKeeper);
  const ranked = squad
    .map((p) => ({ p, d: len(p.x - state.ball.x, p.y - state.ball.y) }))
    .sort((a, b) => a.d - b.d);
  return { chaser: ranked[0]?.p ?? null, cover: ranked[1]?.p ?? null };
}

/**
 * One club's step: the keeper, the human's player when it controls one, and the rest by role.
 * `human` is null for a club played entirely by this logic.
 */
export function planTeam(state, teamIndex, rng, human) {
  const ball = state.ball;
  const squad = state.players.filter((p) => p.team === teamIndex);
  const { chaser, cover } = assignDefence(state, teamIndex);
  const attack = TEAMS[teamIndex].attack;

  for (const player of squad) {
    // The carrier can strike it partway through this loop, so possession is read per player.
    const carrier = ball.owner;
    const hasBall = carrier !== null && carrier.team === teamIndex;
    const loose = carrier === null;
    if (player.isKeeper) {
      const want = keeperTarget(state, player, ball);
      player.intent.x = want.x;
      player.intent.y = want.y;
      player.intent.sprint = want.sprint;
      player.dive = want.dive;
      continue;
    }

    const isHuman = human !== null && player === human.player;
    if (isHuman) {
      human.steer(player);
      continue;
    }

    if (hasBall && carrier === player) {
      player.intent.sprint = player.stamina > 0.35;
      if (player.kickCooldown <= 0 && state.phase === 'play') {
        player.lastChoice = carrierDecision(state, player, rng);
      }
      const spot = carryPoint(state, player);
      player.intent.x = spot.x;
      player.intent.y = spot.y;
      continue;
    }

    if (hasBall) {
      const slot = slotPoint(teamIndex, player.role);
      const advance = player.role === 'ST' ? 132 : player.role === 'CM' ? 84 : 48;
      const spread = player.y - carrier.y;
      const keep = Math.abs(spread) < 78 ? (spread >= 0 ? 1 : -1) * 74 : 0;
      const pullX = clamp((ball.x - PITCH.cx) * 0.3, -110, 110);
      const pullY = clamp((ball.y - PITCH.cy) * 0.2, -60, 60);
      const target = {
        x: slot.x + pullX + attack * advance,
        y: slot.y * 0.7 + PITCH.cy * 0.3 + pullY + keep,
      };
      player.intent.x = clamp(target.x, PITCH.left + 40, PITCH.right - 40);
      player.intent.y = clamp(target.y, PITCH.top + 28, PITCH.bottom - 28);
      player.intent.sprint = player.stamina > 0.45 && distanceTo(state, player) > 180;
      continue;
    }

    // Without the ball. A loose ball is chased by the two nearest of the club and nobody else, so
    // the rest keep the shape that makes the next pass possible.
    if (loose) {
      if (player === chaser || player === cover) {
        const lead = player === chaser ? 0.26 : 0.12;
        player.intent.x = ball.x + ball.vx * lead;
        player.intent.y = ball.y + ball.vy * lead;
        player.intent.sprint = true;
        continue;
      }
      const slot = slotPoint(teamIndex, player.role);
      player.intent.x = clamp(slot.x + (ball.x - PITCH.cx) * 0.28, PITCH.left + 40, PITCH.right - 40);
      player.intent.y = clamp(slot.y + (ball.y - PITCH.cy) * 0.26, PITCH.top + 28, PITCH.bottom - 28);
      player.intent.sprint = false;
      continue;
    }

    const want = defendTarget(state, player, ball, chaser, cover);
    player.intent.x = want.x;
    player.intent.y = want.y;
    player.intent.sprint = want.sprint && player.stamina > PLAYER.staminaFloor;
    if (carrier && carrier.team !== teamIndex) {
      const gap = len(carrier.x - player.x, carrier.y - player.y);
      if (gap < PLAYER.tackleReach + 4 && player.kickCooldown <= 0 && player.stamina > 0.2 && rng.next() < 0.4 && Math.abs(angleDelta(player.facing, angleOf(carrier.x - player.x, carrier.y - player.y))) < 0.8) {
        slideTackle(state, player);
      }
    }
  }
}

const distanceTo = (state, player) => len(state.ball.x - player.x, state.ball.y - player.y);
