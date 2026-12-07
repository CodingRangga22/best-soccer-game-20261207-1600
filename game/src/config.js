// Sunset Strikers - shared constants and tuning values.

// Canvas and layout.
var CANVAS_W = 1280;
var CANVAS_H = 800;
var HUD_H = 64;
var STAND_H = 44;

// Pitch geometry (world coordinates).
var PITCH = { x: 48, y: 108, w: 1184, h: 640 };
var PITCH_CX = PITCH.x + PITCH.w / 2;
var PITCH_CY = PITCH.y + PITCH.h / 2;
var BENCH_Y = PITCH.y + PITCH.h + 2;

// Goal geometry.
var GOAL_TOP = 353;
var GOAL_BOTTOM = 503;
var GOAL_CY = (GOAL_TOP + GOAL_BOTTOM) / 2;
var GOAL_DEPTH = 26;
var GOAL_BAR_Z = 55;

// Match timing and sizes.
var HALF_SECONDS = 90;
var HALF_PAUSE_FRAMES = 170;
var PLAYER_R = 25.5;
var BALL_R = 13.5;

// Difficulty presets: AI speed, pressing, shooting range, keeper speeds.
var DIFFICULTY = {
  mudah: { speed: 0.85, press: 0.9, shotRange: 215, awayGk: 5.0, homeGk: 7.0 },
  normal: { speed: 1.0, press: 1.0, shotRange: 250, awayGk: 6.2, homeGk: 6.2 },
  sulit: { speed: 1.15, press: 1.12, shotRange: 275, awayGk: 7.2, homeGk: 5.2 }
};

// Movement, ball, and action tuning.
var SET_PIECE_FRAMES = 75;
var CHARGE_FRAMES = 55;
var WALK_SPEED = 3.1;
var SPRINT_SPEED = 4.7;
var STAMINA_MAX = 100;
var STAMINA_DRAIN = 0.85;
var STAMINA_REGEN = 0.9;
var PASS_SPEED = 11.5;
var SHOT_SPEED = 19;
var BALL_FRICTION = 0.985;
var BALL_GRAVITY = 0.35;
var GOAL_PAUSE_FRAMES = 160;
var TACKLE_FRAMES = 18;

// Teams.
var HOME_TEAM = {
  key: 'home', name: 'SENJA FC', short: 'SENJA',
  color: '#e23b3b', dark: '#8f1d1d', light: '#ff7a6b',
  attackDir: 1, goalX: PITCH.x
};
var AWAY_TEAM = {
  key: 'away', name: 'FAJAR FC', short: 'FAJAR',
  color: '#2f6fe0', dark: '#1c3f8f', light: '#7aa8ff',
  attackDir: -1, goalX: PITCH.x + PITCH.w
};

// Formations: goalkeeper, defender, midfielder, forward.
var HOME_FORMATION = [
  { number: 1, x: 104, y: 428 },
  { number: 2, x: 330, y: 278 },
  { number: 8, x: 520, y: 558 },
  { number: 9, x: 640, y: 428 }
];
var AWAY_FORMATION = [
  { number: 1, x: 1176, y: 428 },
  { number: 4, x: 950, y: 578 },
  { number: 6, x: 770, y: 356 },
  { number: 10, x: 640, y: 498 }
];

// Look and feel.
var HAIR_COLORS = ['#2c1e12', '#4a2f18', '#151312', '#6b4a2a', '#3a3a3a'];
var GK_KIT = {
  home: { color: '#ffd23f', dark: '#7a5c00' },
  away: { color: '#9b5de5', dark: '#4a2572' }
};
var VIEW_TOP = 156;
var VIEW_BOTTOM = 692;
var VIEW_EXP = 1.55;
var MENU_BTN = { x: 1038, y: 10, w: 84, h: 44 };
var PAUSE_BTN = { x: 946, y: 10, w: 84, h: 44 };
var FIGURE_BOOST = 2.4;
var CROWD_COLORS = ['#f2c14e', '#e2703a', '#7fb069', '#4e9dd8', '#e8e8e8', '#c65d7b', '#8e6cc8', '#f28c8c', '#5bc0a8', '#d8b36a'];

// Fictional parody star names, dealt to the players at world creation.
var PLAYER_NAMES = ['MESSY', 'RONALDOW', 'NEYMARL', 'EMBAPPE', 'HAALAN', 'MO SALAH', 'LEWAN', 'BELINGHAM', 'PINICIUS', 'DE BRUINE', 'MODRICH', 'KROS', 'RAMOS', 'HAKIMI', 'NOYER', 'KORTOA'];

// Shared broadcast camera state: render.js writes it, input.js reads it
// to convert clicks back into world coordinates.
var CamState = { fx: 640, fy: 428, z: 1 };
