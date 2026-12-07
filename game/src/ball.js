// The ball: where it is, how fast, how high, and who has it at their feet. Air and turf are
// separate regimes here, because a pass that skids and a shot that rises are the two things a
// player reads before anything else on the screen.
import { BALL, PITCH } from './config.js';
import { clamp } from './math.js';

/** A still ball on the centre spot, with the short history its trail is drawn from. */
export function createBall() {
  return {
    x: PITCH.cx,
    y: PITCH.cy,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    owner: null,
    /** Seconds left in which this player may not take the ball back after kicking it. */
    lock: 0,
    lockPlayer: null,
    /** The side that last touched it, for throw-ins and goal kicks. */
    lastTeam: 0,
    trail: [],
  };
}

export const ballSpeed = (ball) => Math.hypot(ball.vx, ball.vy);

export function placeBall(ball, x, y, team = 0) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lock = 0;
  ball.lockPlayer = null;
  ball.lastTeam = team;
  ball.trail.length = 0;
}

/** Send the ball away from `from` at `angle`, `speed` px/s, lifted to `lift` px/s of climb. */
export function kickBall(ball, from, angle, speed, lift) {
  ball.x = from.x + Math.cos(angle) * (from.r ?? 0);
  ball.y = from.y + Math.sin(angle) * (from.r ?? 0);
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 0);
  ball.owner = null;
  ball.lock = 0.19;
  ball.lockPlayer = from;
  ball.lastTeam = from.team;
  ball.trail.length = 0;
}

/**
 * One fixed step of the ball. While it is off the ground gravity owns it and the turf only
 * catches it on the way down; on the ground, roll friction slows it and it comes to rest.
 */
export function stepBall(ball, dt) {
  const speed = ballSpeed(ball);
  const airborne = ball.z > 0.5 || ball.vz > 0.5;

  if (airborne) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    const drag = 1 - BALL.drag * dt;
    ball.vx *= drag;
    ball.vy *= drag;
    if (ball.z <= 0) {
      ball.z = 0;
      if (-ball.vz > BALL.settle) {
        ball.vz = -ball.vz * BALL.bounce;
      } else {
        ball.vz = 0;
      }
    }
  } else {
    ball.z = 0;
    ball.vz = 0;
    const roll = Math.max(0, 1 - BALL.roll * dt * (1 + speed / 900));
    ball.vx *= roll;
    ball.vy *= roll;
    if (speed < 8) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += (Math.hypot(ball.vx, ball.vy) * dt) / (BALL.radius * 0.9);

  if (ball.lock > 0) ball.lock = Math.max(0, ball.lock - dt);

  // The trail keeps the last third of a second of a ball moving fast enough to blur.
  const moved = Math.hypot(ball.vx, ball.vy) > 300 || ball.z > 18;
  for (let i = ball.trail.length - 1; i >= 0; i -= 1) {
    ball.trail[i].age += dt;
    if (ball.trail[i].age > 0.34) ball.trail.splice(i, 1);
  }
  if (moved) ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, age: 0 });
  if (ball.trail.length > 18) ball.trail.splice(0, ball.trail.length - 18);
}

/** Whether the ball has crossed the goal line between the posts, below the bar. */
export function ballInGoal(ball) {
  if (ball.z > BALL.barHeight) return null;
  const inMouth = ball.y > PITCH.cy - PITCH.goalHalf && ball.y < PITCH.cy + PITCH.goalHalf;
  if (!inMouth) return null;
  if (ball.x < PITCH.left) return 1;
  if (ball.x > PITCH.right) return 0;
  return null;
}

/** Keeps a loose ball inside the world's edges once a restart has put it back in play. */
export function clampToField(ball) {
  ball.x = clamp(ball.x, PITCH.left - 4, PITCH.right + 4);
  ball.y = clamp(ball.y, PITCH.top - 4, PITCH.bottom + 4);
}
