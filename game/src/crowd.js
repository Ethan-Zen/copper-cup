// The stands: four sides of seated spectators, drawn head by head from a seeded draw, so the
// same crowd is in the same seats every visit. They rise and fall with the match's excitement —
// quietly through a build-up, all of them up when the ball crosses the line.
import { PALETTE, PITCH, VIEW } from './config.js';

/** The crowd's coats: mostly dark, with a share of each club's colours in among them. */
const COATS = [
  { colour: '#161f28', share: 0.26 },
  { colour: '#1c2732', share: 0.22 },
  { colour: '#232f3b', share: 0.16 },
  { colour: '#131a22', share: 0.12 },
  { colour: '#2c3945', share: 0.08 },
  { colour: '#8f5c3a', share: 0.07 },
  { colour: '#2f6a6c', share: 0.06 },
  { colour: '#5d6b76', share: 0.03 },
];

/** One head: where it sits, how wide, its coat and the phase its bob is off by. */
function head(rng, x, y, scale, colour) {
  let coat = colour;
  if (coat === undefined) {
    let roll = rng.next();
    coat = COATS[COATS.length - 1].colour;
    for (const entry of COATS) {
      roll -= entry.share;
      if (roll <= 0) {
        coat = entry.colour;
        break;
      }
    }
  }
  return { x, y, r: (1.9 + rng.next() * 0.9) * scale, colour: coat, phase: rng.next() * Math.PI * 2 };
}

/** The block of away fans in one corner and home fans in the other: where the noise comes from. */
function blockColour(rng, x) {
  const home = x < 300;
  const away = x > 980;
  if (home || away) {
    if (rng.next() < 0.42) return home ? '#b4652f' : '#1b6f72';
  }
  return undefined;
}

/** Every seat in the house, laid out along the four sides of the pitch. */
export function buildCrowd(rng) {
  const heads = [];
  const rows = [
    { y: 20, scale: 0.92 },
    { y: 42, scale: 0.96 },
    { y: 64, scale: 1 },
    { y: 88, scale: 1.04 },
  ];
  for (const row of rows) {
    for (let x = 10; x < VIEW.width - 8; x += 5.1 + rng.next() * 1.2) {
      heads.push(head(rng, x, row.y + rng.next() * 2, row.scale, blockColour(rng, x)));
    }
  }
  for (let row = 0; row < 2; row += 1) {
    const y = PITCH.bottom + 24 + row * 19;
    if (y > VIEW.height - 6) break;
    for (let x = 10; x < VIEW.width - 8; x += 5.3 + rng.next() * 1.2) {
      heads.push(head(rng, x, y + rng.next() * 2, 0.98 + row * 0.04, blockColour(rng, x)));
    }
  }
  for (const side of ['left', 'right']) {
    for (let column = 0; column < 2; column += 1) {
      const x = side === 'left' ? 16 + column * 20 : VIEW.width - 16 - column * 20;
      for (let y = PITCH.top + 10; y < PITCH.bottom - 4; y += 7.4 + rng.next() * 1.4) {
        heads.push(head(rng, x + (rng.next() - 0.5) * 4, y, 0.98, blockColour(rng, x)));
      }
    }
  }
  return {
    heads,
    flags: [
      { x: 208, y: 22, colour: '#c9723a', phase: 0.4 },
      { x: 372, y: 20, colour: '#1f7d80', phase: 2.1 },
      { x: 908, y: 21, colour: '#1f7d80', phase: 1.2 },
      { x: 1066, y: 20, colour: '#c9723a', phase: 3.4 },
    ],
  };
}

/** The dark the crowd sits in: the roof, the back of each stand, and the rows' own shadow. */
export function drawStands(ctx) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, VIEW.width, PITCH.top - 2);
  ctx.fillRect(0, PITCH.bottom + 2, VIEW.width, VIEW.height - PITCH.bottom);
  ctx.fillRect(0, PITCH.top - 2, PITCH.left - 2, PITCH.bottom - PITCH.top + 4);
  ctx.fillRect(PITCH.right + 2, PITCH.top - 2, VIEW.width - PITCH.right, PITCH.bottom - PITCH.top + 4);

  // The tier lines the rows of seats sit on.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (const y of [31, 53, 75, 97]) ctx.fillRect(0, y, VIEW.width, 1);
  for (const y of [PITCH.bottom + 35, PITCH.bottom + 54]) ctx.fillRect(0, y, VIEW.width, 1);
  ctx.fillStyle = 'rgba(170, 200, 205, 0.1)';
  ctx.fillRect(0, 0, VIEW.width, 2);
}

/** The heads, bobbing by the match's excitement (0 to 1) and the clock. */
export function drawCrowd(ctx, crowd, excitement, time) {
  const onFeet = excitement > 0.55;
  const bob = 3.2 * excitement;
  ctx.globalAlpha = 0.95;
  for (const h of crowd.heads) {
    const lift = bob * Math.abs(Math.sin(time * 6.4 + h.phase)) + (onFeet ? 3.5 : 0);
    ctx.fillStyle = h.colour;
    ctx.beginPath();
    ctx.arc(h.x, h.y - lift, h.r, 0, Math.PI * 2);
    ctx.fill();
    if (onFeet) {
      // Up on their feet: two arms and a head that has come off the seat.
      const wave = Math.sin(time * 5.2 + h.phase) * 1.6;
      ctx.fillStyle = 'rgba(226, 214, 190, 0.72)';
      ctx.fillRect(h.x - h.r - 1.6, h.y - lift - 6 + wave, 1.5, 6);
      ctx.fillRect(h.x + h.r + 0.2, h.y - lift - 6 - wave, 1.5, 6);
    }
  }
  ctx.globalAlpha = 1;
  for (const flag of crowd.flags) {
    const wave = Math.sin(time * 3.1 + flag.phase) * 3;
    ctx.fillStyle = flag.colour;
    ctx.fillRect(flag.x, flag.y - 10, 14, 7);
    ctx.strokeStyle = 'rgba(240, 246, 242, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(flag.x, flag.y - 10);
    ctx.lineTo(flag.x + 14, flag.y - 3 + wave * 0.2);
    ctx.stroke();
  }
}

/** The advertising boards along the near touchline: where the clubs' names live. */
export function drawBoards(ctx, time) {
  const strips = ['COPPER CUP', 'NIGHT FINAL', 'COPPER KINGS', 'RIVER WANDERERS', 'FIVE A SIDE', '90 MINUTES'];
  const y = PITCH.bottom + 4;
  const height = 15;
  band(ctx, time, strips, PITCH.top - height - 4, height);
  ctx.fillStyle = PALETTE.board;
  ctx.fillRect(PITCH.left, y, PITCH.right - PITCH.left, height);
  ctx.fillStyle = 'rgba(201, 114, 58, 0.3)';
  ctx.fillRect(PITCH.left, y, PITCH.right - PITCH.left, 1.5);
  band(ctx, time, strips, y, height);
}

/** One strip of scrolling advertising boards, walking its labels along the length of the pitch. */
function band(ctx, time, strips, y, height) {
  const span = PITCH.right - PITCH.left;
  ctx.fillStyle = PALETTE.board;
  ctx.fillRect(PITCH.left, y, span, height);
  ctx.fillStyle = 'rgba(201, 114, 58, 0.28)';
  ctx.fillRect(PITCH.left, y, span, 1.5);
  ctx.font = '700 10px "Arial Narrow", Helvetica, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const step = span / 4.6;
  const drift = ((time * 20) % step) - step;
  for (let i = -1; i < 7; i += 1) {
    const label = strips[(i + 12) % strips.length];
    ctx.fillStyle = i % 2 === 0 ? 'rgba(238, 234, 226, 0.6)' : 'rgba(122, 186, 188, 0.56)';
    const x = PITCH.left + drift + i * step + 12;
    if (x < PITCH.left - 30 || x > PITCH.right - 20) continue;
    ctx.fillText(label, x, y + height / 2 + 0.5);
  }
}
