// Every number the match depends on, in one place: the fixed 1280x720 view, the pitch's
// geometry, the two clubs' colours, the laws of the match and the tuning of ball and player.
// Nothing below reads the screen's size, so a rule never changes with the window.

export const VIEW = { width: 1280, height: 720 };

/** The match advances in fixed 1/60 s steps, whatever the display does. */
export const STEP = 1 / 60;

/** The playing surface, drawn inside the stands. Lines sit on these edges. */
export const PITCH = {
  left: 96,
  right: 1184,
  top: 112,
  bottom: 648,
  cx: 640,
  cy: 380,
  /** Half the goal mouth, from the centre of the line to a post. */
  goalHalf: 66,
  /** How far the net stands behind the goal line, drawn as a shallow box. */
  goalDepth: 28,
  /** A goal frame is drawn this many pixels above the turf, faked with an offset. */
  frameRise: 16,
  /** Penalty area: depth from the goal line, and half its width. */
  boxDepth: 168,
  boxHalf: 172,
  /** Goal area, nearer the line. */
  sixDepth: 62,
  sixHalf: 96,
  /** The penalty spot, and the radius of the arc that hangs off the area. */
  spotInset: 118,
  arcRadius: 84,
  corner: 16,
};

/** Where a kickoff puts everybody, in pitch fractions from the left goal (x) and top line (y). */
export const FORMATION = [
  { role: 'GK', nx: 0.045, ny: 0.5 },
  { role: 'LB', nx: 0.3, ny: 0.24 },
  { role: 'RB', nx: 0.3, ny: 0.76 },
  { role: 'CM', nx: 0.42, ny: 0.5 },
  { role: 'ST', nx: 0.58, ny: 0.5 },
];

export const PLAYER = {
  radius: 15,
  /** Top speed on the turf, and the extra a sprint buys. */
  run: 176,
  sprint: 246,
  /** How quickly a player reaches its wanted velocity, in px/s². */
  accel: 980,
  turn: 14,
  /** Stamina runs from 0 to 1: a sprint drains it, standing refills it. */
  staminaDrain: 0.145,
  staminaRefill: 0.085,
  /** Below this a player cannot sprint, and asks for the ball less. */
  staminaFloor: 0.16,
  /** A dribbling player loses this share of top speed while the ball is at its feet. */
  dribbleDrag: 0.9,
  /** The ball rides this far in front of the player that owns it. */
  touchDistance: 19,
  controlRadius: 23,
  tackleReach: 30,
  tackleSeconds: 0.34,
};

export const BALL = {
  radius: 12,
  gravity: 900,
  /** Share of the ball's speed kept each second on the turf, and in the air. */
  roll: 0.16,
  drag: 0.42,
  bounce: 0.52,
  /** Below this vertical speed a bounce is over and the ball rolls. */
  settle: 66,
  /** A pass at the shortest and longest range, then the pace added per extra px. */
  passSpeedMin: 400,
  passSpeedMax: 720,
  passLift: 62,
  /** A shot: the pace of a tap, the pace of a full charge, and the rise it gets. */
  shotSpeedMin: 620,
  shotSpeedMax: 990,
  shotLiftMin: 150,
  shotLiftMax: 262,
  /** How far off its aim a pass or a shot may stray, in radians, at full stretch. */
  passSpread: 0.055,
  shotSpread: 0.045,
  /** Above this height the ball is off the ground and no boot can take it. */
  controlHeight: 11,
  /** The height the crossbar is judged at. */
  barHeight: 62,
};

export const MATCH = {
  /** Each half is this many seconds of the clock, and this many real seconds on the pitch. */
  halfMinutes: 45,
  halfSeconds: 90,
  /** Whistles and restarts hold still for this long. */
  kickoffSeconds: 1.1,
  goalSeconds: 2.6,
  halfTimeSeconds: 2.2,
  /** Where a throw-in is taken: this far inside the touchline. */
  throwInset: 6,
  keeperHoldSeconds: 0.7,
};

/** The two clubs: their names, short tags, colours and the look of their strips. */
export const TEAMS = [
  {
    name: 'COPPER KINGS',
    short: 'CKR',
    tag: 'Copper Kings',
    attack: 1,
    kit: { shirt: '#c9723a', shirtDark: '#8e4a20', trim: '#f4e6d2', shorts: '#2b211c', number: '#fbeedd', skin: '#edcea6' },
    keeper: { shirt: '#f2c744', shirtDark: '#b8912c', trim: '#2b211c', shorts: '#2b211c', number: '#2b211c', skin: '#edcea6' },
    badge: { field: '#c9723a', ink: '#2b211c', mark: 'C' },
  },
  {
    name: 'RIVER WANDERERS',
    short: 'RWA',
    tag: 'River Wanderers',
    attack: -1,
    kit: { shirt: '#1f7d80', shirtDark: '#125456', trim: '#e9f4f4', shorts: '#123', number: '#eaf6f6', skin: '#d9ae82' },
    keeper: { shirt: '#e2574c', shirtDark: '#a1362e', trim: '#1b1f22', shorts: '#123', number: '#fff0ee', skin: '#d9ae82' },
    badge: { field: '#1f7d80', ink: '#eaf6f6', mark: 'R' },
  },
];

export const PALETTE = {
  turf: '#1c6b3e',
  turfStripe: '#207845',
  turfEdge: '#14502e',
  chalk: '#f2f6f2',
  chalkSoft: 'rgba(242, 246, 242, 0.82)',
  net: 'rgba(226, 236, 232, 0.5)',
  stand: '#101720',
  standRow: '#16202b',
  board: '#0d1319',
  hudInk: '#f4f7f6',
  hudMuted: '#9aa7b2',
  hudPanel: 'rgba(9, 14, 19, 0.92)',
  copper: '#c9723a',
  teal: '#1f7d80',
  flash: '#ffe9b8',
  night: '#050a0d',
};

export const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
export const FONT_CONDENSED = '"Arial Narrow", "Helvetica Neue", Helvetica, sans-serif';
