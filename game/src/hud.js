// Everything painted over the pitch: the scoreboard and its clock, the possession bar, the
// controlled player's stamina and shot power, the goal banner, and the cards that open and close
// the match. Each panel is placed from the 1280x720 view, never from the window.
import { FONT, FONT_CONDENSED, PALETTE, PITCH, TEAMS, VIEW } from './config.js';
import { clamp } from './math.js';
import { halfProgress, shownMinute } from './match.js';

/** Text with the letters spaced out by hand: letterSpacing on a canvas is not everywhere yet. */
function spaced(ctx, text, x, y, spacing, align = 'center') {
  const widths = [...text].map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((sum, w) => sum + w, 0) + spacing * (text.length - 1);
  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const previous = ctx.textAlign;
  ctx.textAlign = 'left';
  [...text].forEach((ch, i) => {
    ctx.fillText(ch, cursor, y);
    cursor += widths[i] + spacing;
  });
  ctx.textAlign = previous;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** A club's shield: the mark on it, the trim around it, the colour behind. */
function badge(ctx, team, x, y, size, scale = 1) {
  const w = size * scale;
  const h = size * 1.16 * scale;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h * 0.58);
  ctx.quadraticCurveTo(x + w / 2, y + h * 0.9, x, y + h);
  ctx.quadraticCurveTo(x - w / 2, y + h * 0.9, x - w / 2, y + h * 0.58);
  ctx.closePath();
  ctx.fillStyle = team.badge.field;
  ctx.fill();
  ctx.lineWidth = 1.6 * scale;
  ctx.strokeStyle = 'rgba(250, 245, 236, 0.92)';
  ctx.stroke();
  ctx.fillStyle = team.badge.ink;
  ctx.font = `700 ${Math.round(size * 0.62 * scale)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(team.badge.mark, x, y + h * 0.44);
  ctx.restore();
}

/** The scoreboard: both clubs, both scores, the clock, the half, and who has had the ball. */
export function drawScoreboard(ctx, state) {
  const x = 276;
  const y = 8;
  const w = 728;
  const h = 72;
  ctx.save();
  ctx.fillStyle = 'rgba(6, 11, 15, 0.94)';
  roundRect(ctx, x, y, w, h, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 238, 234, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(201, 114, 58, 0.85)';
  ctx.fillRect(x + 7, y + 1.5, w - 14, 2);

  const [home, away] = TEAMS;
  const flashTeam = state.phase === 'goal' && state.fx.banner && state.fx.flash > 0.45 ? state.fx.banner.team : -1;

  badge(ctx, home, x + 26, y + 17, 24);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'left';
  spaced(ctx, home.name, x + 44, y + 29, 0.8, 'left');
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `600 8px ${FONT}`;
  spaced(ctx, 'HOME', x + 44, y + 44, 1.4, 'left');
  ctx.font = `700 32px ${FONT_CONDENSED}`;
  ctx.fillStyle = flashTeam === 0 ? PALETTE.flash : PALETTE.hudInk;
  ctx.textAlign = 'right';
  ctx.fillText(String(state.score[0]), x + 196, y + 41);

  badge(ctx, away, x + w - 26, y + 17, 24);
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'right';
  spaced(ctx, away.name, x + w - 44, y + 29, 0.8, 'right');
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `600 8px ${FONT}`;
  spaced(ctx, 'AWAY', x + w - 44, y + 44, 1.4, 'right');
  ctx.font = `700 32px ${FONT_CONDENSED}`;
  ctx.fillStyle = flashTeam === 1 ? PALETTE.flash : PALETTE.hudInk;
  ctx.textAlign = 'left';
  ctx.fillText(String(state.score[1]), x + w - 196, y + 41);

  const midX = x + w / 2;
  const minute = Math.floor(shownMinute(state));
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = `700 22px ${FONT_CONDENSED}`;
  ctx.fillText(`${String(minute).padStart(2, '0')}'`, midX, y + 35);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `700 8px ${FONT}`;
  spaced(ctx, state.half === 1 ? 'FIRST HALF' : 'SECOND HALF', midX, y + 49, 1.6);
  const barW = 92;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(midX - barW / 2, y + 56, barW, 3);
  ctx.fillStyle = PALETTE.copper;
  ctx.fillRect(midX - barW / 2, y + 56, barW * halfProgress(state), 3);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(midX - 0.5, y + 54.5, 1, 6);

  const total = state.stats[0].possession + state.stats[1].possession;
  const share = total > 0 ? state.stats[0].possession / total : 0.5;
  ctx.fillStyle = TEAMS[0].kit.shirt;
  ctx.fillRect(x + 6, y + h - 5, (w - 12) * share, 3);
  ctx.fillStyle = TEAMS[1].kit.shirt;
  ctx.fillRect(x + 6 + (w - 12) * share, y + h - 5, (w - 12) * (1 - share), 3);
  ctx.restore();
}

/** The controlled player's stamina and the power wound into a shot: the two meters that matter. */
export function drawMeters(ctx, state, charge) {
  const player = state.controlled;
  const x = 26;
  const y = VIEW.height - 78;
  ctx.save();
  ctx.fillStyle = 'rgba(6, 11, 15, 0.86)';
  roundRect(ctx, x, y, 210, 44, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 238, 234, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (player) {
    ctx.fillStyle = player.kit.shirt;
    ctx.beginPath();
    ctx.arc(x + 24, y + 22, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = player.kit.number;
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), x + 24, y + 22.5);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `700 8px ${FONT}`;
    ctx.textAlign = 'left';
    spaced(ctx, player.role, x + 46, y + 14, 1.4, 'left');
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 46, y + 20, 148, 7);
    const full = clamp(player.stamina, 0, 1);
    ctx.fillStyle = full > 0.34 ? '#67c07a' : '#d76b4a';
    ctx.fillRect(x + 46, y + 20, 148 * full, 7);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `600 8px ${FONT}`;
    spaced(ctx, 'STAMINA', x + 46, y + 36, 1.4, 'left');
  }

  if (charge > 0.01) {
    const cx = PITCH.cx;
    const cy = VIEW.height - 34;
    ctx.fillStyle = 'rgba(6, 11, 15, 0.9)';
    roundRect(ctx, cx - 110, cy - 9, 220, 18, 9);
    ctx.fill();
    ctx.fillStyle = charge > 0.8 ? PALETTE.flash : PALETTE.copper;
    roundRect(ctx, cx - 106, cy - 5, 212 * clamp(charge, 0, 1), 10, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `700 8px ${FONT}`;
    ctx.textAlign = 'center';
    spaced(ctx, 'SHOT POWER', cx, cy + 22, 1.6);
  }
  ctx.restore();
}

/** The line of controls along the bottom, small enough to stay out of the picture. */
export function drawControlHint(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 11, 0.82)';
  ctx.fillRect(0, VIEW.height - 24, VIEW.width, 24);
  ctx.fillStyle = 'rgba(201, 114, 58, 0.5)';
  ctx.fillRect(0, VIEW.height - 24, VIEW.width, 1);
  ctx.fillStyle = 'rgba(226, 236, 232, 0.72)';
  ctx.font = `600 10px ${FONT}`;
  ctx.textAlign = 'center';
  spaced(ctx, 'WASD MOVE   ·   SHIFT SPRINT   ·   SPACE PASS   ·   HOLD CLICK TO STRIKE   ·   E SLIDE', VIEW.width / 2, VIEW.height - 12, 1.7);
  ctx.restore();
}

/** The goal banner: the word, the club, and the colour of the side that scored. */
export function drawGoalBanner(ctx, state) {
  const banner = state.fx.banner;
  if (!banner || state.phase !== 'goal') return;
  const team = TEAMS[banner.team];
  const age = banner.age;
  const grow = clamp(age / 0.18, 0, 1);
  const alpha = clamp(1 - (age - 2.1) / 0.6, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(VIEW.width / 2, 214);
  ctx.scale(0.86 + grow * 0.14, 0.86 + grow * 0.14);
  ctx.fillStyle = 'rgba(4, 9, 12, 0.72)';
  roundRect(ctx, -300, -62, 600, 124, 10);
  ctx.fill();
  ctx.fillStyle = team.kit.shirt;
  ctx.fillRect(-300, -62, 600, 4);
  ctx.fillRect(-300, 58, 600, 4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.flash;
  ctx.font = `700 62px ${FONT_CONDENSED}`;
  spaced(ctx, 'GOAL', 0, -6, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 15px ${FONT}`;
  spaced(ctx, `${team.name}   ·   ${banner.minute}'`, 0, 40, 2.6);
  ctx.restore();
}

/** The card that opens the match: the cup, the night, and what the keys do. */
export function drawTitleCard(ctx, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 8, 11, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const pulse = 0.55 + 0.45 * Math.sin(time * 2.2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = PALETTE.flash;
  ctx.font = `700 12px ${FONT}`;
  spaced(ctx, 'COPPER PARK  ·  FLOODLIT  ·  20:45 KICK OFF', VIEW.width / 2, 176, 3.6);

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 92px ${FONT_CONDENSED}`;
  spaced(ctx, 'COPPER CUP', VIEW.width / 2, 250, 8);

  ctx.strokeStyle = 'rgba(201, 114, 58, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 190, 292);
  ctx.lineTo(VIEW.width / 2 + 190, 292);
  ctx.stroke();

  ctx.fillStyle = 'rgba(236, 242, 238, 0.86)';
  ctx.font = `600 17px ${FONT}`;
  spaced(ctx, 'COPPER KINGS  v  RIVER WANDERERS', VIEW.width / 2, 322, 2.4);

  const rows = [
    ['WASD / ARROWS', 'RUN'],
    ['SHIFT', 'SPRINT — IT COSTS STAMINA'],
    ['SPACE', 'PASS TO THE BEST-PLACED TEAMMATE'],
    ['MOUSE', 'AIM, HOLD THE BUTTON, RELEASE TO STRIKE'],
    ['E', 'SLIDE IN TO WIN THE BALL'],
  ];
  ctx.font = `600 12px ${FONT}`;
  rows.forEach(([key, text], i) => {
    const y = 382 + i * 26;
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.copper;
    ctx.fillText(key, VIEW.width / 2 - 16, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(226, 236, 232, 0.8)';
    ctx.fillText(text, VIEW.width / 2 + 10, y);
  });

  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 15px ${FONT}`;
  spaced(ctx, 'PRESS ENTER TO KICK OFF', VIEW.width / 2, 560, 3.4);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(226, 236, 232, 0.5)';
  ctx.font = `600 10px ${FONT}`;
  spaced(ctx, 'TWO HALVES OF 45  ·  TEN PLAYERS  ·  A MATCH THAT ENDS', VIEW.width / 2, 600, 2.2);
  ctx.restore();
}

/** The card that closes it: the score, every number the match kept, and the offer of another. */
export function drawFullTimeCard(ctx, state, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 8, 11, 0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const panelW = 720;
  const panelH = 430;
  const px = (VIEW.width - panelW) / 2;
  const py = (VIEW.height - panelH) / 2;
  // The card sits clear of the grass: a soft shadow under it and a lighter face on top.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  roundRect(ctx, px + 4, py + 8, panelW, panelH, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(14, 23, 29, 0.98)';
  roundRect(ctx, px, py, panelW, panelH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 238, 234, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.copper;
  ctx.fillRect(px + 10, py + 1, panelW - 20, 3);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(226, 236, 232, 0.7)';
  ctx.font = `700 11px ${FONT}`;
  spaced(ctx, 'FULL TIME', VIEW.width / 2, py + 34, 5);

  badge(ctx, TEAMS[0], VIEW.width / 2 - 196, py + 60, 30);
  badge(ctx, TEAMS[1], VIEW.width / 2 + 196, py + 60, 30);

  const won = state.score[0] > state.score[1] ? 0 : state.score[1] > state.score[0] ? 1 : -1;
  ctx.font = `700 64px ${FONT_CONDENSED}`;
  ctx.fillStyle = won === 0 ? PALETTE.flash : '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(String(state.score[0]), VIEW.width / 2 - 64, py + 100);
  ctx.fillStyle = 'rgba(226, 236, 232, 0.5)';
  ctx.textAlign = 'center';
  ctx.font = `700 34px ${FONT_CONDENSED}`;
  ctx.fillText('–', VIEW.width / 2, py + 96);
  ctx.font = `700 64px ${FONT_CONDENSED}`;
  ctx.fillStyle = won === 1 ? PALETTE.flash : '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(String(state.score[1]), VIEW.width / 2 + 64, py + 100);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudInk;
  ctx.font = `700 15px ${FONT}`;
  spaced(ctx, won === -1 ? 'SHARED AT THE WHISTLE' : `${TEAMS[won].name} TAKE THE CUP`, VIEW.width / 2, py + 150, 2.2);

  const total = state.stats[0].possession + state.stats[1].possession;
  const share = total > 0 ? Math.round((state.stats[0].possession / total) * 100) : 50;
  const rows = [
    ['POSSESSION', `${share}%`, `${100 - share}%`],
    ['SHOTS', String(state.stats[0].shots), String(state.stats[1].shots)],
    ['PASSES', String(state.stats[0].passes), String(state.stats[1].passes)],
    ['SLIDES WON', String(state.stats[0].tackles), String(state.stats[1].tackles)],
    ['SAVES', String(state.stats[0].saves), String(state.stats[1].saves)],
  ];
  const tableX = px + 80;
  const tableW = panelW - 160;
  rows.forEach((row, i) => {
    const y = py + 202 + i * 33;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.02)';
    ctx.fillRect(tableX - 14, y - 14, tableW + 28, 28);
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAMS[0].kit.shirt;
    ctx.font = `700 19px ${FONT_CONDENSED}`;
    ctx.fillText(row[1], tableX + 66, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(232, 241, 237, 0.82)';
    ctx.font = `700 11px ${FONT}`;
    spaced(ctx, row[0], tableX + 64 + (tableW - 128) / 2, y, 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAMS[1].kit.shirt;
    ctx.font = `700 19px ${FONT_CONDENSED}`;
    ctx.fillText(row[2], tableX + tableW - 66, y);
  });

  const pulse = 0.55 + 0.45 * Math.sin(time * 2.4);
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 13px ${FONT}`;
  spaced(ctx, 'PRESS R FOR A REMATCH', VIEW.width / 2, py + panelH - 30, 3);
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** The half-time card, held for a couple of seconds between the halves. */
export function drawHalfTimeCard(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(3, 8, 11, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(226, 236, 232, 0.7)';
  ctx.font = `700 11px ${FONT}`;
  spaced(ctx, 'HALF TIME', VIEW.width / 2, 276, 5);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 68px ${FONT_CONDENSED}`;
  ctx.fillText(`${state.score[0]} – ${state.score[1]}`, VIEW.width / 2, 340);
  ctx.fillStyle = 'rgba(226, 236, 232, 0.62)';
  ctx.font = `600 12px ${FONT}`;
  spaced(ctx, 'RIVER WANDERERS KICK OFF THE SECOND HALF', VIEW.width / 2, 396, 2.2);
  ctx.restore();
}
