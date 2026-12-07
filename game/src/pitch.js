// The pitch itself: mown turf in bands, the chalk of every area, the two goals with their nets,
// and the four pools of floodlight that make a night match. Nothing here moves except the net,
// which is what a goal does to it.
import { PALETTE, PITCH, VIEW } from './config.js';

/** The turf, mown in bands across the pitch, with the darker run-off around it. */
export function drawTurf(ctx) {
  ctx.fillStyle = '#14502e';
  ctx.fillRect(0, PITCH.top - 2, VIEW.width, PITCH.bottom - PITCH.top + 4);
  const bands = 10;
  const bandHeight = (PITCH.bottom - PITCH.top) / bands;
  for (let i = 0; i < bands; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#1a663a' : '#237f49';
    ctx.fillRect(PITCH.left - 2, PITCH.top + i * bandHeight, PITCH.right - PITCH.left + 4, bandHeight + 0.5);
  }
  // The shadow the stands throw onto the near edges of the turf.
  const shadeTop = ctx.createLinearGradient(0, PITCH.top - 2, 0, PITCH.top + 26);
  shadeTop.addColorStop(0, 'rgba(2, 8, 6, 0.5)');
  shadeTop.addColorStop(1, 'rgba(2, 8, 6, 0)');
  ctx.fillStyle = shadeTop;
  ctx.fillRect(PITCH.left - 2, PITCH.top - 2, PITCH.right - PITCH.left + 4, 28);
  const shadeBottom = ctx.createLinearGradient(0, PITCH.bottom - 24, 0, PITCH.bottom + 2);
  shadeBottom.addColorStop(0, 'rgba(2, 8, 6, 0)');
  shadeBottom.addColorStop(1, 'rgba(2, 8, 6, 0.38)');
  ctx.fillStyle = shadeBottom;
  ctx.fillRect(PITCH.left - 2, PITCH.bottom - 22, PITCH.right - PITCH.left + 4, 24);

  // The edge of the pitch, cut darker where the turf meets the boards.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.left - 2, PITCH.top - 2, PITCH.right - PITCH.left + 4, PITCH.bottom - PITCH.top + 4);
}

/**
 * The four corner flags: a pole with a pennant flying the club's colours, which is what a real
 * pitch has at its corners and what tells a still frame it is a match rather than a diagram.
 */
export function drawCornerFlags(ctx) {
  const corners = [
    { x: PITCH.left, y: PITCH.top, colour: PALETTE.copper },
    { x: PITCH.right, y: PITCH.top, colour: PALETTE.teal },
    { x: PITCH.left, y: PITCH.bottom, colour: PALETTE.copper },
    { x: PITCH.right, y: PITCH.bottom, colour: PALETTE.teal },
  ];
  for (const corner of corners) {
    ctx.strokeStyle = 'rgba(244, 248, 244, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(corner.x, corner.y);
    ctx.lineTo(corner.x, corner.y - 18);
    ctx.stroke();
    ctx.fillStyle = corner.colour;
    ctx.beginPath();
    ctx.moveTo(corner.x, corner.y - 18);
    ctx.lineTo(corner.x + 14, corner.y - 14);
    ctx.lineTo(corner.x, corner.y - 10);
    ctx.closePath();
    ctx.fill();
  }
}

/** Every line of the laws: touchlines, goal lines, the circle, both areas and their arcs. */
export function drawMarkings(ctx, time) {
  const { left, right, top, bottom, cx, cy, goalHalf, boxDepth, boxHalf, sixDepth, sixHalf, spotInset, arcRadius, corner } = PITCH;
  ctx.strokeStyle = 'rgba(242, 246, 242, 0.9)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  ctx.setLineDash([]);

  ctx.strokeRect(left, top, right - left, bottom - top);

  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, bottom);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(242, 246, 242, 0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
  ctx.fill();

  const spread = Math.acos(Math.min(1, Math.max(-1, (boxDepth - spotInset) / arcRadius)));
  for (const side of [0, 1]) {
    const line = side === 0 ? left : right;
    const dir = side === 0 ? 1 : -1;
    const x0 = Math.min(line, line + dir * boxDepth);
    const x6 = Math.min(line, line + dir * sixDepth);
    ctx.strokeRect(x0, cy - boxHalf, boxDepth, boxHalf * 2);
    ctx.strokeRect(x6, cy - sixHalf, sixDepth, sixHalf * 2);
    ctx.beginPath();
    ctx.arc(line + dir * spotInset, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    // The arc that hangs off the penalty area: only the part outside the box is drawn.
    const base = side === 0 ? 0 : Math.PI;
    ctx.beginPath();
    ctx.arc(line + dir * spotInset, cy, arcRadius, base - spread, base + spread);
    ctx.stroke();
  }

  // The corner arcs, a quarter circle in each corner.
  const corners = [
    [left, top, 0],
    [right, top, Math.PI / 2],
    [right, bottom, Math.PI],
    [left, bottom, (Math.PI * 3) / 2],
  ];
  for (const [x, y, from] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, corner, from, from + Math.PI / 2);
    ctx.stroke();
  }
  void goalHalf;
  void time;
}

/**
 * One goal, drawn as what a goal is from above: a shallow box of netting behind the line, seen
 * into, with a bright frame around it. The back edge is drawn a few pixels shorter than the mouth
 * so the box has a floor, and a scored ball pulls the mesh where it went through.
 */
function drawGoal(ctx, side, ripple) {
  const line = side === 0 ? PITCH.left : PITCH.right;
  const dir = side === 0 ? -1 : 1;
  const back = line + dir * PITCH.goalDepth;
  const y0 = PITCH.cy - PITCH.goalHalf;
  const y1 = PITCH.cy + PITCH.goalHalf;
  const inset = 5;

  const frontTop = y0;
  const frontBottom = y1;
  const backTop = y0 + inset;
  const backBottom = y1 - inset;

  // The floor of the net, dark under the mesh so the white reads at any size.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(line, frontTop);
  ctx.lineTo(back, backTop);
  ctx.lineTo(back, backBottom);
  ctx.lineTo(line, frontBottom);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = 'rgba(9, 21, 16, 0.86)';
  ctx.fillRect(Math.min(line, back) - 2, y0 - 2, PITCH.goalDepth + 4, y1 - y0 + 4);

  const impact = ripple && Math.abs(ripple.x - line) < 70 ? ripple : null;
  const pull = impact ? Math.max(0, 1 - impact.age / 1.5) * 10 : 0;
  ctx.strokeStyle = 'rgba(226, 240, 234, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 7; i += 1) {
    const t = i / 7;
    const x = back + (line - back) * t;
    const top = backTop + (frontTop - backTop) * t;
    const bottom = backBottom + (frontBottom - backBottom) * t;
    const bow = Math.sin(t * Math.PI) * pull;
    ctx.moveTo(x, top + bow);
    ctx.lineTo(x, bottom - bow);
  }
  for (let j = 0; j <= 24; j += 1) {
    const u = j / 24;
    const yBack = backTop + (backBottom - backTop) * u;
    const yFront = frontTop + (frontBottom - frontTop) * u;
    const bow = Math.sin(u * Math.PI) * pull * 0.5;
    ctx.moveTo(back + bow * dir, yBack);
    ctx.lineTo(line - bow * dir, yFront);
  }
  ctx.stroke();
  ctx.restore();

  // The frame: three bright bars, a dark line under each so it stands off the turf, and the posts.
  const bars = [
    [back, backTop, back, backBottom],
    [line, frontTop, back, backTop],
    [line, frontBottom, back, backBottom],
  ];
  ctx.strokeStyle = 'rgba(6, 14, 11, 0.55)';
  ctx.lineWidth = 7;
  for (const [ax, ay, bx, by] of bars) {
    ctx.beginPath();
    ctx.moveTo(ax + 1.5, ay + 2);
    ctx.lineTo(bx + 1.5, by + 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f7faf7';
  ctx.lineWidth = 5;
  for (const [ax, ay, bx, by] of bars) {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }

  for (const y of [frontTop, frontBottom]) {
    ctx.fillStyle = 'rgba(6, 14, 11, 0.6)';
    ctx.beginPath();
    ctx.arc(line + 2 * dir, y + 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(line, y, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The whole frame of both goals, in the order a painter wants: netting, then posts. */
export function drawGoals(ctx, ripple) {
  drawGoal(ctx, 0, ripple);
  drawGoal(ctx, 1, ripple);
}

/** Four floodlights and the dark they leave at the corners: the night the match is played in. */
export function drawLight(ctx) {
  const pools = [
    { x: PITCH.left + 96, y: PITCH.top + 40 },
    { x: PITCH.right - 96, y: PITCH.top + 40 },
    { x: PITCH.left + 96, y: PITCH.bottom - 40 },
    { x: PITCH.right - 96, y: PITCH.bottom - 40 },
  ];
  for (const pool of pools) {
    const light = ctx.createRadialGradient(pool.x, pool.y, 10, pool.x, pool.y, 420);
    light.addColorStop(0, 'rgba(232, 250, 214, 0.18)');
    light.addColorStop(0.55, 'rgba(206, 238, 200, 0.06)');
    light.addColorStop(1, 'rgba(180, 220, 190, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(PITCH.left - 4, PITCH.top - 4, PITCH.right - PITCH.left + 8, PITCH.bottom - PITCH.top + 8);
  }
  const vignette = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 320, PITCH.cx, PITCH.cy, 840);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(2, 8, 6, 0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(PITCH.left - 4, PITCH.top - 4, PITCH.right - PITCH.left + 8, PITCH.bottom - PITCH.top + 8);
}
