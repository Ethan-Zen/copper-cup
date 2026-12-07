// The painter. One frame: the stands and the crowd, the boards, the turf and its chalk, both
// goals, the floodlights, then the ball's trail and shadow, the ten players and the ball itself,
// and finally the scoreboard and the cards that sit over the pitch.
import { BALL, FONT, PALETTE, PITCH, TEAMS, VIEW } from './config.js';
import { clamp, len } from './math.js';
import { drawBoards, drawCrowd, drawStands } from './crowd.js';
import { drawCornerFlags, drawGoals, drawLight, drawMarkings, drawTurf } from './pitch.js';
import { drawControlHint, drawFullTimeCard, drawGoalBanner, drawHalfTimeCard, drawMeters, drawScoreboard, drawTitleCard } from './hud.js';

/** The ball's shadow on the turf: smaller and harder when it is down, wide and faint when it is up. */
function drawBallShadow(ctx, ball) {
  const height = clamp(ball.z, 0, 200);
  const spread = 1 + height / 210;
  ctx.fillStyle = `rgba(0, 0, 0, ${0.3 * (1 - height / 280)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + 6, BALL.radius * spread, BALL.radius * 0.58 * spread, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The ball: a white panel, a dark one turning with the roll, and a highlight that never moves. */
function drawBall(ctx, ball) {
  const rise = ball.z * 0.86;
  const radius = BALL.radius * (1 + clamp(ball.z, 0, 200) / 150);
  const x = ball.x;
  const y = ball.y - rise;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ball.spin);
  ctx.fillStyle = '#f7f8f4';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  // One dark pentagon turns with the roll: the seam every eye reads as a football.
  ctx.fillStyle = 'rgba(34, 40, 38, 0.92)';
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const angle = ball.spin + (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(angle) * radius * 0.33;
    const py = Math.sin(angle) * radius * 0.33;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(-radius * 0.3, -radius * 0.34, radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // A ball in the air carries a soft halo, so it stays findable in a frame full of shirts.
  if (ball.z > 6) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${clamp(ball.z / 90, 0, 0.34)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, radius + 3.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(20, 26, 24, 0.6)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
}

/** The short smear a fast ball leaves: the reason a pass reads as travelling. */
function drawBallTrail(ctx, ball) {
  for (const point of ball.trail) {
    const life = 1 - point.age / 0.34;
    if (life <= 0) continue;
    ctx.fillStyle = `rgba(247, 248, 244, ${0.42 * life * life})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z * 0.86, BALL.radius * 0.78 * life * (1 + point.z / 200), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** One player seen from above: shirt, shoulders, number on the back, and a head leaning forward. */
function drawPlayer(ctx, player, state) {
  const { x, y } = player;
  const r = player.r;
  const kit = player.kit;
  const speed = len(player.vx, player.vy);
  const facing = player.facing;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(x + 3.4, y + 5.6, r * 1.02, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  if (player.sprinting && speed > 60) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 + 0.12 * Math.min(1, speed / 240)})`;
    ctx.lineWidth = 2;
    const back = facing + Math.PI;
    for (let i = 1; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(back) * (r + 4 * i), y + Math.sin(back) * (r + 4 * i));
      ctx.lineTo(x + Math.cos(back) * (r + 9 * i), y + Math.sin(back) * (r + 9 * i));
      ctx.stroke();
    }
  }

  // A slide is a body on the ground: longer along the way it is going.
  if (player.tackleTimer > 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(facing);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(3, 3, r * 1.5, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kit.shorts;
    ctx.beginPath();
    ctx.ellipse(1, 0, r * 1.38, r * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kit.shirt;
    ctx.beginPath();
    ctx.ellipse(-3, 0, r * 0.9, r * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // A keeper going for a shot throws himself across: the body is longer the harder he dives.
  const diving = player.isKeeper && Math.abs(player.dive ?? 0) > 0.32;
  const diveAngle = diving ? Math.atan2(state.ball.y - y, state.ball.x - x) : facing;

  // The shirt: a solid disc with a dark rim, so ten players keep their shape on the grass.
  ctx.fillStyle = 'rgba(6, 14, 11, 0.6)';
  if (diving) {
    ctx.save();
    ctx.translate(x + 0.7, y + 1.1);
    ctx.rotate(diveAngle);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.28, r * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(x + 0.7, y + 1.1, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = kit.shirt;
  if (diving) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(diveAngle);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.24, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.96, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shoulder flashes: two short bars of trim, across the line of the run.
  const shoulder = facing + Math.PI / 2;
  ctx.strokeStyle = kit.trim;
  ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    const sx = x + Math.cos(shoulder) * r * 0.68 * side;
    const sy = y + Math.sin(shoulder) * r * 0.68 * side;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(facing) * 2.6, sy + Math.sin(facing) * 2.6);
    ctx.lineTo(sx - Math.cos(facing) * 2.6, sy - Math.sin(facing) * 2.6);
    ctx.stroke();
  }

  // The number, on the back where a shirt wears it, turning with the player.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(facing + Math.PI / 2);
  ctx.fillStyle = kit.number;
  ctx.font = `700 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = 0.95;
  ctx.fillText(String(player.number), 0, 4.2);
  ctx.globalAlpha = 1;
  ctx.restore();

  // The head: skin in front, hair as a crescent behind it, so the way he looks is legible.
  const hx = x + Math.cos(facing) * r * 0.34;
  const hy = y + Math.sin(facing) * r * 0.34 - 0.8;
  ctx.fillStyle = 'rgba(24, 17, 13, 0.9)';
  ctx.beginPath();
  ctx.arc(hx - Math.cos(facing) * r * 0.1, hy - Math.sin(facing) * r * 0.1, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kit.skin;
  ctx.beginPath();
  ctx.arc(hx + Math.cos(facing) * r * 0.08, hy + Math.sin(facing) * r * 0.08, r * 0.22, 0, Math.PI * 2);
  ctx.fill();

  // The player with the ball wears a ring; the one the keys move wears a brighter one.
  if (state.ball.owner === player) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (state.controlled === player) {
    ctx.strokeStyle = PALETTE.flash;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y, r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.flash;
    ctx.beginPath();
    ctx.moveTo(x, y - r - 13);
    ctx.lineTo(x - 4.5, y - r - 20);
    ctx.lineTo(x + 4.5, y - r - 20);
    ctx.closePath();
    ctx.fill();
  }
}

/** A quick ring where a kick, a slide or a strike happened: the impact a still frame still shows. */
function drawFlash(ctx, flash, colour) {
  if (!flash) return;
  const life = 1 - flash.age / 0.55;
  if (life <= 0) return;
  ctx.strokeStyle = colour.replace('ALPHA', String(0.5 * life));
  ctx.lineWidth = 2.4 * life + 0.6;
  ctx.beginPath();
  ctx.arc(flash.x, flash.y, 10 + (1 - life) * 26, 0, Math.PI * 2);
  ctx.stroke();
}

/** How loud the crowd is: quiet in a build-up, up when the ball is near a goal, all up for a goal. */
function excitementOf(state, ball) {
  if (state.phase === 'goal') return Math.max(0.6, state.fx.celebrate);
  const nearGoal = Math.min(
    Math.hypot(ball.x - PITCH.left, ball.y - PITCH.cy),
    Math.hypot(ball.x - PITCH.right, ball.y - PITCH.cy),
  );
  const tension = clamp(1 - nearGoal / 520, 0, 1);
  return clamp(0.12 + tension * 0.42, 0, 1);
}

/** Draw one frame of a match (or of a card over it) into the renderer's canvas. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let crowd = null;

  return {
    /** The crowd is drawn from a seed, so it is built once, on the first frame. */
    prepare(rng, buildCrowdFn) {
      if (!crowd) crowd = buildCrowdFn(rng);
    },
    draw(state, screen, options = {}) {
      const time = options.time ?? state.fx.time;
      const shake = state.fx.shake;
      ctx.save();
      ctx.fillStyle = PALETTE.night;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      if (shake > 0) {
        ctx.translate(Math.sin(time * 58) * shake * 4, Math.cos(time * 41) * shake * 3);
      }

      drawStands(ctx);
      if (crowd) drawCrowd(ctx, crowd, excitementOf(state, state.ball), time);
      drawBoards(ctx, time);
      drawTurf(ctx);
      drawMarkings(ctx, time);
      drawCornerFlags(ctx);
      drawGoals(ctx, state.fx.netRipple);
      drawLight(ctx);

      drawBallTrail(ctx, state.ball);
      drawBallShadow(ctx, state.ball);

      // Players further up the screen first, so the near ones overlap them the way a crowd does.
      const ordered = [...state.players].sort((a, b) => a.y - b.y);
      for (const player of ordered) drawPlayer(ctx, player, state);

      drawFlash(ctx, state.fx.passFlash, 'rgba(255, 255, 255, ALPHA)');
      drawFlash(ctx, state.fx.tackleFlash, 'rgba(240, 200, 120, ALPHA)');
      drawBall(ctx, state.ball);

      if (state.fx.flash > 0) {
        ctx.fillStyle = `rgba(255, 246, 220, ${0.11 * state.fx.flash})`;
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      }
      ctx.restore();

      drawScoreboard(ctx, state);
      if (screen === 'match') {
        drawMeters(ctx, state, options.charge ?? 0);
        drawControlHint(ctx);
        drawGoalBanner(ctx, state);
        if (state.phase === 'halftime') drawHalfTimeCard(ctx, state);
      }
      if (screen === 'title') drawTitleCard(ctx, time);
      if (screen === 'fulltime') drawFullTimeCard(ctx, state, time);
    },
    toWorld(clientX, clientY) {
      const box = canvas.getBoundingClientRect();
      return {
        x: ((clientX - box.left) / box.width) * VIEW.width,
        y: ((clientY - box.top) / box.height) * VIEW.height,
      };
    },
    clubs: TEAMS,
  };
}
