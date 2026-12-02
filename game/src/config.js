// MOTHLIGHT — shared tuning: the field, the keeper, the beam and the moth table.
// Everything visual and numeric that more than one module needs lives here, so the
// world, the renderer and the staged scenes all agree on the same numbers.

/** The play field is a fixed 1280x960 stage, scaled to fit the window by the renderer. */
export const FIELD = { width: 1280, height: 960 };

/** The simulation advances in fixed steps of this many seconds. */
export const STEP = 1 / 60;

/** localStorage key for the best score. */
export const BEST_KEY = 'mothlight-best';

/** Wicks (lives) the keeper starts with: lose one each time a moth reaches the flame. */
export const WICKS = 3;

export const KEEPER = {
  width: 54,
  height: 86,
  /** The flame the keeper carries: moths dive at this point, the beam starts here. */
  flameLift: 96,
  flameRadius: 15,
  speed: 600,
  /** How close a moth may pass, centre to centre, to count as a graze. */
  grazeRange: 52,
};

export const BEAM = {
  /** Half-angle of the light cone, in radians. */
  halfAngle: 0.30,
  length: 1150,
  /** Oil burned per second while the beam is lit, and regained per second while it is dark. */
  drain: 0.34,
  regen: 0.55,
  /** Below this oil the beam will not light; an emptied lamp must refill to this before it lights again. */
  relight: 0.35,
};

/** The moth kinds. exposure = seconds in the beam before the moth pops. */
export const MOTHS = {
  pale:   { radius: 17, exposure: 0.22, score: 50,  colour: '#ffe9a8', wing: '#fff6d8' },
  ember:  { radius: 12, exposure: 0.14, score: 80,  colour: '#ff9a3c', wing: '#ffc98a' },
  dusk:   { radius: 15, exposure: 0.26, score: 100, colour: '#b48cff', wing: '#dcc6ff' },
  gilded: { radius: 27, exposure: 0.7,  score: 150, colour: '#ffd94d', wing: '#ffedb0' },
  moon:   { radius: 19, exposure: 0.18, score: 300, colour: '#cfe8ff', wing: '#eef8ff' },
};

/** Score multiplier grows one step per this many streak points of pops and grazes. */
export const STREAK_PER_STEP = 5;
export const MULT_MAX = 8;
/** A moth popped at or below this fraction of the field height pays double (the brink bonus). */
export const BRINK_LINE = 0.72;

/** The palette: deep indigo night, warm amber light, one cold accent. */
export const COLOURS = {
  skyTop: '#0a0e2c',
  skyBottom: '#241447',
  hillFar: '#171233',
  hillNear: '#0d1f1a',
  hedge: '#0a2a1e',
  amber: '#ffb63c',
  amberHot: '#ffe9a8',
  cream: '#fdf3d8',
  dim: '#9d94c8',
  teal: '#2fd8c8',
  danger: '#ff5d47',
};
