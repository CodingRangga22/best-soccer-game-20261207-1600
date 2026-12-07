// Sunset Strikers - shared constants.
// Loaded first; every other script reads these globals.

// Canvas and layout.
const CANVAS_W = 1280;
const CANVAS_H = 800;
const HUD_H = 64;
const STAND_H = 44;

// Pitch rectangle in world coordinates.
const PITCH = { x: 48, y: 108, w: 1184, h: 640 };
const PITCH_CX = PITCH.x + PITCH.w / 2;
const PITCH_CY = PITCH.y + PITCH.h / 2;
const BENCH_Y = PITCH.y + PITCH.h + 2;

// Goal mouth (world y range), depth, and the crossbar height threshold.
const GOAL_TOP = 353;
const GOAL_BOTTOM = 503;
const GOAL_CY = (GOAL_TOP + GOAL_BOTTOM) / 2;
const GOAL_DEPTH = 26;
const GOAL_BAR_Z = 55;

// Match timing and sizes.
const HALF_SECONDS = 90;
const HALF_PAUSE_FRAMES = 170;
const PLAYER_R = 25.5;
const BALL_R = 13.5;

// Difficulty table (internal keys stay Indonesian; labels are English).
const DIFFICULTY = {
  mudah: { speed: 0.85, press: 0.9, shotRange: 215, awayGk: 5.0, homeGk: 7.0 },
  normal: { speed: 1.0, press: 1.0, shotRange: 250, awayGk: 6.2, homeGk: 6.2 },
  sulit: { speed: 1.15, press: 1.12, shotRange: 275, awayGk: 7.2, homeGk: 5.2 }
};

// Frame counts for set pieces and shot charging.
const SET_PIECE_FRAMES = 75;
const CHARGE_FRAMES = 55;

// Movement, stamina, and ball physics.
const WALK_SPEED = 3.1;
const SPRINT_SPEED = 4.7;
const STAMINA_MAX = 100;
const STAMINA_DRAIN = 0.85;
const STAMINA_REGEN = 0.9;
const PASS_SPEED = 11.5;
const SHOT_SPEED = 19;
const BALL_FRICTION = 0.985;
const BALL_GRAVITY = 0.35;
const GOAL_PAUSE_FRAMES = 160;
const TACKLE_FRAMES = 18;

// Teams. name and short are mutable: the start menu name editor rewrites them.
const HOME_TEAM = {
  key: 'home', name: 'SENJA FC', short: 'SENJA',
  color: '#e23b3b', dark: '#8f1d1d', light: '#ff7a6b',
  attackDir: 1, goalX: PITCH.x
};
const AWAY_TEAM = {
  key: 'away', name: 'FAJAR FC', short: 'FAJAR',
  color: '#2f6fe0', dark: '#1c3f8f', light: '#7aa8ff',
  attackDir: -1, goalX: PITCH.x + PITCH.w
};

// Starting formations: role, shirt number, home position.
const HOME_FORMATION = [
  { role: 'GK', number: 1, x: 104, y: 428 },
  { role: 'DF', number: 2, x: 330, y: 278 },
  { role: 'MF', number: 8, x: 520, y: 558 },
  { role: 'FW', number: 9, x: 640, y: 428 }
];
const AWAY_FORMATION = [
  { role: 'GK', number: 1, x: 1176, y: 428 },
  { role: 'DF', number: 4, x: 950, y: 578 },
  { role: 'MF', number: 6, x: 770, y: 356 },
  { role: 'FW', number: 10, x: 640, y: 498 }
];

const HAIR_COLORS = ['#2c1e12', '#4a2f18', '#151312', '#6b4a2a', '#3a3a3a'];

// Goalkeepers wear distinct kits with big white gloves.
const GK_KIT = {
  home: { color: '#ffd23f', dark: '#7a5c00' },
  away: { color: '#9b5de5', dark: '#4a2572' }
};

// Broadcast camera: the far touchline projects to VIEW_TOP, the near one to
// VIEW_BOTTOM, with a depth exponent compressing the far half.
const VIEW_TOP = 156;
const VIEW_BOTTOM = 692;
const VIEW_EXP = 1.55;

// Scoreboard buttons.
const MENU_BTN = { x: 1038, y: 10, w: 84, h: 44 };
const PAUSE_BTN = { x: 946, y: 10, w: 84, h: 44 };

// Chibi figures are drawn larger than the physics radius suggests.
const FIGURE_BOOST = 1.5;

const CROWD_COLORS = ['#f2c14e', '#e2703a', '#7fb069', '#4e9dd8', '#e8e8e8',
  '#c65d7b', '#8e6cc8', '#f28c8c', '#5bc0a8', '#d8b36a'];

// Parody names of famous footballers, dealt randomly each match.
const PLAYER_NAMES = ['MESSY', 'RONALDOW', 'NEYMARL', 'EMBAPPE', 'HAALAN',
  'MO SALAH', 'LEWAN', 'BELINGHAM', 'PINICIUS', 'DE BRUINE', 'MODRICH',
  'KROS', 'RAMOS', 'HAKIMI', 'NOYER', 'KORTOA'];
