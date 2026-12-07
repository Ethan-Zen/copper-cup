// The ten players: how a player of this game moves (acceleration, turn, stamina), and the three
// things a player does to the ball — passes it, strikes it, or takes it off whoever has it.
import { BALL, MATCH, PITCH, PLAYER, TEAMS } from './config.js';
import { angleOf, clamp, len } from './math.js';
import { kickBall } from './ball.js';

const SQUAD_NUMBERS = [
  [1, 4, 5, 8, 9],
  [1, 3, 6, 7, 10],
];

/** The five players of one club, in their kickoff shape, facing the way they attack. */
export function createSquad(teamIndex, rng) {
  const team = TEAMS[teamIndex];
  const numbers = SQUAD_NUMBERS[teamIndex];
  return [0, 1, 2, 3, 4].map((slot) => {
    const keeper = slot === 0;
    return {
      team: teamIndex,
      role: keeper ? 'GK' : ['LB', 'RB', 'CM', 'ST'][slot - 1],
      number: numbers[slot],
      r: PLAYER.radius,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: team.attack > 0 ? 0 : Math.PI,
      stamina: 1,
      sprinting: false,
      skill: rng.range(0.84, 1),
      tackleTimer: 0,
      kickCooldown: 0,
      hold: 0,
      /** Set by the tactics for this step: where to go and how hard to run. */
      intent: { x: PITCH.cx, y: PITCH.cy, sprint: false, chase: false },
      kit: keeper ? team.keeper : team.kit,
      isKeeper: keeper,
      speedScale: keeper ? 0.95 : 1,
      distanceToBall: 0,
    };
  });
}

/** Where a squad stands for a kickoff: the shape of FORMATION, seen from its own goal. */
export function placeSquad(squad, teamIndex, shape) {
  const team = TEAMS[teamIndex];
  const { left, right, top, bottom } = PITCH;
  for (const player of squad) {
    const slot = shape.find((s) => s.role === player.role) ?? shape[0];
    const fx = team.attack > 0 ? slot.nx : 1 - slot.nx;
    player.x = left + fx * (right - left);
    player.y = top + slot.ny * (bottom - top);
    player.vx = 0;
    player.vy = 0;
    player.facing = team.attack > 0 ? 0 : Math.PI;
    player.stamina = 1;
    player.tackleTimer = 0;
    player.kickCooldown = 0;
    player.hold = 0;
  }
}

/**
 * One fixed step of a player: wants a velocity toward the tactic's target, reaches it at its
 * own acceleration, pays stamina for a sprint, and never leaves the turf.
 */
export function stepPlayer(player, dt) {
  const intent = player.intent;
  player.kickCooldown = Math.max(0, player.kickCooldown - dt);
  player.tackleTimer = Math.max(0, player.tackleTimer - dt);

  const wantsSprint = intent.sprint && player.stamina > PLAYER.staminaFloor;
  const dribbling = player.holdsBall === true;
  // A keeper is a big man: he covers less ground per second than an outfielder.
  const ceiling = (wantsSprint ? PLAYER.sprint : PLAYER.run) * (dribbling ? PLAYER.dribbleDrag : 1) * (player.speedScale ?? 1);
  // A tired player is slower and turns worse: the reason to pass rather than run.
  const fitness = 0.72 + 0.28 * player.stamina;

  const dx = intent.x - player.x;
  const dy = intent.y - player.y;
  const distance = len(dx, dy);
  const arrive = distance < 6 ? 0 : Math.min(1, distance / 34);
  const wantX = distance === 0 ? 0 : (dx / distance) * ceiling * fitness * arrive;
  const wantY = distance === 0 ? 0 : (dy / distance) * ceiling * fitness * arrive;

  const accel = PLAYER.accel * dt * (player.tackleTimer > 0 ? 0.35 : 1);
  player.vx += clamp(wantX - player.vx, -accel, accel);
  player.vy += clamp(wantY - player.vy, -accel, accel);

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  const speed = len(player.vx, player.vy);
  player.sprinting = wantsSprint && speed > PLAYER.run * 0.9;
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(1, player.stamina + PLAYER.staminaRefill * dt * (speed < 30 ? 1.5 : 1));

  if (speed > 22) player.facing = angleOf(player.vx, player.vy);

  const margin = player.r + 2;
  player.x = clamp(player.x, PITCH.left + margin, PITCH.right - margin);
  player.y = clamp(player.y, PITCH.top + margin, PITCH.bottom - margin);
}

/** Keeps two players from standing in the same place: a soft push, so a scrum still reads. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = len(dx, dy);
      const least = a.r + b.r + 4;
      if (distance > least || distance === 0) continue;
      const push = (least - distance) * 0.5;
      const nx = dx / distance;
      const ny = dy / distance;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
    }
  }
}

/** The pace a pass needs to reach `distance` px away and still be moving when it arrives. */
export function passPace(distance) {
  return clamp(distance * 1.55 + 150, BALL.passSpeedMin, BALL.passSpeedMax);
}

/**
 * Play the ball from `player` toward the point (tx, ty): a pass rolls, a chip lifts over a body
 * in the lane. `error` is in radians and comes from the passer's skill, stamina and pressure.
 */
export function playBall(state, player, tx, ty, error, chip = false) {
  const ball = state.ball;
  const angle = angleOf(tx - ball.x, ty - ball.y) + error;
  const distance = len(tx - ball.x, ty - ball.y);
  const pace = passPace(distance) * (chip ? 0.86 : 1);
  kickBall(ball, player, angle, pace, chip ? BALL.passLift * 1.6 : BALL.passLift * 0.35);
  ball.lock = 0.16;
  ball.lockPlayer = player;
  player.kickCooldown = 0.34;
  player.holdsBall = false;
  state.fx.passFlash = { x: ball.x, y: ball.y, age: 0, team: player.team };
  return true;
}

/** Strike at the goal mouth, with the rise that makes it a shot rather than a pass. */
export function strikeBall(state, player, aimAngle, power, error) {
  const ball = state.ball;
  const angle = aimAngle + error;
  const pace = BALL.shotSpeedMin + (BALL.shotSpeedMax - BALL.shotSpeedMin) * clamp(power, 0, 1);
  const lift = BALL.shotLiftMin + (BALL.shotLiftMax - BALL.shotLiftMin) * clamp(power, 0, 1);
  kickBall(ball, player, angle, pace, lift);
  // A struck ball is nobody's for a blink: it leaves the boot before a defender can sit on it.
  ball.lock = 0.12;
  ball.lockPlayer = null;
  player.kickCooldown = 0.4;
  player.holdsBall = false;
  player.stamina = Math.max(0, player.stamina - 0.05 * power);
  state.fx.shotFlash = { x: ball.x, y: ball.y, age: 0, team: player.team, power };
  state.stats[player.team].shots += 1;
  state.lastShot = { team: player.team, t: state.elapsed, power };
  return true;
}

/** A slide: the tackler lunges along its facing for a moment and can win the ball on the way. */
export function slideTackle(state, player) {
  if (player.tackleTimer > 0 || player.kickCooldown > 0 || player.stamina < 0.12) return false;
  player.tackleTimer = PLAYER.tackleSeconds;
  player.stamina = Math.max(0, player.stamina - 0.1);
  player.vx += Math.cos(player.facing) * 190;
  player.vy += Math.sin(player.facing) * 190;
  state.stats[player.team].tackles += 1;
  state.fx.tackleFlash = { x: player.x, y: player.y, age: 0, team: player.team };
  return true;
}

/** Whether `player` is close enough, and the ball low enough, to take it. */
export function canControl(player, ball) {
  if (ball.lock > 0 && (ball.lockPlayer === null || ball.lockPlayer === player)) return false;
  if (ball.z > BALL.controlHeight) return false;
  const reach = PLAYER.controlRadius + (player.isKeeper ? 12 : 0);
  return len(player.x - ball.x, player.y - ball.y) < reach;
}

/** The keeper catching a shot: it covers a band across the mouth, and wider while it dives. */
export function keeperCanCatch(player, ball) {
  if (ball.z > 46) return false;
  const dive = player.dive ?? 0;
  const toward = Math.sign(ball.y - player.y) === Math.sign(dive) ? Math.abs(dive) : 0;
  const along = Math.abs(player.x - ball.x);
  const across = Math.abs(player.y - ball.y);
  return along < PLAYER.controlRadius + 10 && across < 16 + toward * 36;
}

/** A keeper having the ball holds it briefly, then throws it upfield. */
export function keeperDistribute(state, keeper, rng) {
  const teammates = state.players.filter((p) => p.team === keeper.team && !p.isKeeper);
  const target = teammates.reduce((best, p) => {
    const gain = (p.x - keeper.x) * TEAMS[keeper.team].attack;
    return gain > best.gain ? { p, gain } : best;
  }, { p: teammates[0], gain: -Infinity }).p;
  keeper.hold = 0;
  state.ball.owner = null;
  playBall(state, keeper, target.x + rng.range(-24, 24), target.y + rng.range(-24, 24), rng.bell(0.05), true);
  state.stats[keeper.team].passes += 1;
}

export const keeperHoldSeconds = MATCH.keeperHoldSeconds;
