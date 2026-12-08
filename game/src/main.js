// Sunset Strikers - game loop, input routing, menus, and match flow.
// Senja (red) is fully manual: the player moves the controlled man with
// WASD or arrows, passes with SPACE or a click, and charges shots with X.
// Fajar (blue) is run by the AI in ai.js; physics.js owns the ball, the
// tackles, possession, goals, and set pieces.

var canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
var ctx = canvas.getContext('2d');
var world = createWorld();
var pendingUiClick = null;

// Menu and popup state, with defaults if the world does not carry them.
if (world.menuFocus === undefined) world.menuFocus = 0;
if (world.pauseFocus === undefined) world.pauseFocus = 0;
if (world.paused === undefined) world.paused = false;
if (world.showControls === undefined) world.showControls = false;
if (world.editingName === undefined) world.editingName = null;
if (world.nameBuffer === undefined) world.nameBuffer = '';
if (world.difficulty === undefined) world.difficulty = 'normal';
if (world.halfSeconds === undefined) world.halfSeconds = HALF_SECONDS;
if (world.formation === undefined) world.formation = '2-2-1';
if (world.shake === undefined) world.shake = 0;

initInput(canvas);

// Raw canvas-pixel clicks for menu routing (field clicks travel through
// Input.clicked, already converted to pitch coordinates by input.js).
canvas.addEventListener('mousedown', function (e) {
  var rect = canvas.getBoundingClientRect();
  pendingUiClick = {
    x: (e.clientX - rect.left) * (CANVAS_W / rect.width),
    y: (e.clientY - rect.top) * (CANVAS_H / rect.height)
  };
});

// Club-name typing: printable characters go straight into the buffer,
// Backspace edits, Enter and Escape commit.
window.addEventListener('keydown', function (e) {
  if (!world.editingName) return;
  if (e.key === 'Enter' || e.key === 'Escape') {
    commitNameEdit();
  } else if (e.key === 'Backspace') {
    world.nameBuffer = (world.nameBuffer || '').slice(0, -1);
  } else if (e.key && e.key.length === 1 && (world.nameBuffer || '').length < 20) {
    world.nameBuffer = (world.nameBuffer || '') + e.key;
  }
});

applyShotFromLocation(world);

// Play a named sound hook from audio.js when one exists.
function sfx(name, arg) {
  var fn = typeof window !== 'undefined' ? window[name] : null;
  if (typeof fn === 'function') fn(arg);
}

function clampN(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// --- Match setup ------------------------------------------------------------------

function resetMatch() {
  world.homeScore = 0;
  world.awayScore = 0;
  world.scorers = [];
  world.half = 1;
  world.dirHome = 1;
  world.clock = world.halfSeconds;
  world.lastScorerName = '';
  world.goalScorer = null;
  world.moveFx = null;
  world.charging = false;
  world.charge = 0;
  world.paused = false;
  world.winner = null;
  world.setPiece = null;
  world.cornerAim = null;
  world.replay = null;
  world.pendingClip = null;
  world.goalClips = [];
  world.replayBuf = [];
  world.halfReel = null;
  world.shake = 0;
  applyFormation(world, world.formation || '2-2-1');
  resetKickoff(world, 'home');
  world.state = 'play';
}

function startMatch() {
  resetMatch();
  sfx('soundWhistle', 1);
}

// --- Club-name editing ---------------------------------------------------------------

function teamObject(team) {
  return team === 'home' ? HOME_TEAM : AWAY_TEAM;
}

function startNameEdit(team) {
  world.editingName = team;
  world.nameBuffer = teamObject(team).name;
  world.menuFocus = team === 'home' ? 1 : 2;
}

function commitNameEdit() {
  if (!world.editingName) return;
  var teamObj = teamObject(world.editingName);
  var name = (world.nameBuffer || '').trim().toUpperCase().slice(0, 14);
  if (name) {
    teamObj.name = name;
    teamObj.short = name.split(' ')[0].slice(0, 7);
  }
  world.editingName = null;
  world.nameBuffer = '';
}

// --- Start menu ------------------------------------------------------------------------

var DIFF_KEYS = ['mudah', 'normal', 'sulit'];

function activateMenuFocus() {
  var f = world.menuFocus;
  if (f === 0) startMatch();
  else if (f === 1) startNameEdit('home');
  else if (f === 2) startNameEdit('away');
  else if (f === 6) world.showControls = true;
}

function updateStartMenu(uiClick) {
  if (world.editingName) {
    // A click anywhere commits the edit in progress.
    if (uiClick) commitNameEdit();
    return;
  }
  if (keyPressed('ArrowDown')) world.menuFocus = (world.menuFocus + 1) % 7;
  if (keyPressed('ArrowUp')) world.menuFocus = (world.menuFocus + 6) % 7;
  if (world.menuFocus === 3 && (keyPressed('ArrowLeft') || keyPressed('ArrowRight'))) {
    var fi = FORMATION_KEYS.indexOf(world.formation || '2-2-1');
    var fstep = keyPressed('ArrowRight') ? 1 : FORMATION_KEYS.length - 1;
    applyFormation(world, FORMATION_KEYS[(fi + fstep) % FORMATION_KEYS.length]);
  }
  if (world.menuFocus === 4 && (keyPressed('ArrowLeft') || keyPressed('ArrowRight'))) {
    var di = DIFF_KEYS.indexOf(world.difficulty);
    var step = keyPressed('ArrowRight') ? 1 : DIFF_KEYS.length - 1;
    world.difficulty = DIFF_KEYS[(di + step) % DIFF_KEYS.length];
  }
  if (world.menuFocus === 5 && (keyPressed('ArrowLeft') || keyPressed('ArrowRight'))) {
    world.halfSeconds = world.halfSeconds === 90 ? 180 : 90;
  }
  if (keyPressed('Enter')) {
    activateMenuFocus();
    return;
  }
  if (uiClick) {
    var hit = menuHit(uiClick.x, uiClick.y);
    if (!hit) return;
    sfx('soundClick');
    if (hit.type === 'main') startMatch();
    else if (hit.type === 'name') startNameEdit(hit.team);
    else if (hit.type === 'form') { applyFormation(world, hit.value); world.menuFocus = 3; }
    else if (hit.type === 'diff') { world.difficulty = hit.value; world.menuFocus = 4; }
    else if (hit.type === 'dur') { world.halfSeconds = hit.value; world.menuFocus = 5; }
    else if (hit.type === 'tombol') { world.showControls = true; world.menuFocus = 6; }
  }
}

// --- Pause menu ---------------------------------------------------------------------------

function activatePauseFocus() {
  var f = world.pauseFocus;
  if (f === 0) world.paused = false;
  else if (f === 1) resetMatch();
  else if (f === 2) { world.paused = false; world.state = 'start'; }
}

function updatePauseMenu(uiClick) {
  if (keyPressed('KeyP') || keyPressed('Escape')) {
    world.paused = false;
    return;
  }
  if (keyPressed('ArrowDown')) world.pauseFocus = (world.pauseFocus + 1) % 3;
  if (keyPressed('ArrowUp')) world.pauseFocus = (world.pauseFocus + 2) % 3;
  if (keyPressed('Enter')) {
    activatePauseFocus();
    return;
  }
  if (uiClick) {
    var hit = pauseHit(uiClick.x, uiClick.y);
    if (!hit) return;
    if (hit.type === 'resume') world.paused = false;
    else if (hit.type === 'restart') resetMatch();
    else if (hit.type === 'quit') { world.paused = false; world.state = 'start'; }
  }
}

// --- Controlled player -----------------------------------------------------------------------

function tickSlideDown(p, dt) {
  if (p.slideT > 0) {
    p.slideT -= dt;
    if (p.slideT <= 0) {
      p.slideT = 0;
      p.downT = 10;
    }
  } else if (p.downT > 0) {
    p.downT = Math.max(0, p.downT - dt);
  }
}

function nearestTeammate(p, forwardOnly) {
  var best = null;
  var bestD = Infinity;
  for (var i = 0; i < world.players.length; i++) {
    var q = world.players[i];
    if (q.team !== 'home' || q === p) continue;
    if (forwardOnly && q.x < p.x - 20) continue;
    var d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best;
}

// The teammate a pass toward the target point (tx, ty) would actually
// go to: the home player nearest that point. This selection is shared
// by doPass (which fires the pass) and by the pass guide line in
// render.js (which previews it), so the two can never disagree.
function selectPassReceiver(p, tx, ty) {
  var receiver = null;
  var bestD = Infinity;
  for (var i = 0; i < world.players.length; i++) {
    var q = world.players[i];
    if (q.team !== 'home' || q === p) continue;
    var d = Math.hypot(q.x - tx, q.y - ty);
    if (d < bestD) {
      bestD = d;
      receiver = q;
    }
  }
  return receiver;
}

// A held direction aims a pass at the point PASS_AIM_DIST ahead of the
// ball. A teammate only becomes that pass's receiver when he is both
// the selected teammate for that aim point and inside the pass cone
// (half-angle PASS_CONE_COS) around the held direction; otherwise the
// pass goes along the held direction itself, PASS_GUIDE_DIST long.
var PASS_AIM_DIST = 220;
var PASS_GUIDE_DIST = 200;
var PASS_CONE_COS = Math.cos(Math.PI / 3);

// The full aim of a directional (held-key) pass by p: the receiver the
// pass would go to and the exact point it would be driven toward.
// Shared by handleActions (which fires the pass) and by the guide
// line in render.js (which draws to this same destination), so the
// line never lies.
function getPassAim(p) {
  var dir = moveDirection();
  var aim = {
    hasDir: dir.x !== 0 || dir.y !== 0,
    dirX: dir.x,
    dirY: dir.y,
    receiver: null,
    destX: world.ball.x,
    destY: world.ball.y
  };
  if (!aim.hasDir) return aim;
  var tx = world.ball.x + dir.x * PASS_AIM_DIST;
  var ty = world.ball.y + dir.y * PASS_AIM_DIST;
  var receiver = selectPassReceiver(p, tx, ty);
  if (receiver) {
    var vx = receiver.x - p.x;
    var vy = receiver.y - p.y;
    var vl = Math.hypot(vx, vy) || 1;
    if ((vx / vl) * dir.x + (vy / vl) * dir.y >= PASS_CONE_COS) {
      aim.receiver = receiver;
      aim.destX = receiver.x;
      aim.destY = receiver.y;
      return aim;
    }
  }
  aim.destX = world.ball.x + dir.x * PASS_GUIDE_DIST;
  aim.destY = world.ball.y + dir.y * PASS_GUIDE_DIST;
  return aim;
}

// Fires a pass toward an exact destination point, with the named
// receiver (or null) as the magnet-catch target. The pace is scaled
// by distance; physics handles the catch.
function firePass(p, receiver, gx, gy) {
  var ball = world.ball;
  var dx = gx - ball.x;
  var dy = gy - ball.y;
  var dist = Math.hypot(dx, dy) || 1;
  var speed = clampN(4.5 + dist * 0.04, 6.5, PASS_SPEED);
  ball.vx = dx / dist * speed;
  ball.vy = dy / dist * speed;
  ball.vz = 0;
  p.hasBall = false;
  world.carrier = null;
  world.passTarget = receiver;
  world.passFromGK = false;
  world.intendedReceiver = receiver;
  startKick(world, p, dx / dist, dy / dist);
  sfx('soundPass');
}

// A pass: the ball is driven at the best-placed teammate for the target
// point, with the pace scaled by distance; physics handles the catch.
function doPass(p, tx, ty) {
  var receiver = selectPassReceiver(p, tx, ty);
  firePass(p, receiver, receiver ? receiver.x : tx, receiver ? receiver.y : ty);
}

// A directional pass (SPACE with a movement key held): exactly the
// pass getPassAim describes, so the guide line never lies.
function doDirectionalPass(p) {
  var aim = getPassAim(p);
  if (aim.receiver) firePass(p, aim.receiver, aim.receiver.x, aim.receiver.y);
  else firePass(p, null, aim.destX, aim.destY);
}

function shootBall(p, speed, fire) {
  var ball = world.ball;
  var goalX = attackGoalX(world, p.team);
  var aimY = GOAL_CY + clampN((GOAL_CY - ball.y) * 0.45, -120, 120);
  var dx = goalX - ball.x;
  var dy = aimY - ball.y;
  var d = Math.hypot(dx, dy) || 1;
  ball.vx = dx / d * speed;
  ball.vy = dy / d * speed;
  ball.vz = 0;
  ball.fire = !!fire;
  if (fire) {
    // The flame trail is rooted at the sole of the boot: render.js
    // anchors its root tongue on this stored origin.
    setFireOrigin(world, dx / d, dy / d);
  }
  startKick(world, p, dx / d, dy / d);
  p.hasBall = false;
  world.carrier = null;
  world.lastShooter = p;
  sfx('soundKick', 1);
}

// Releasing X: a full charge at high stamina from long range becomes the
// BLAZING STRIKE freeze; anything else is a normal power shot.
function releaseShot(p) {
  var charge = world.charge;
  world.charging = false;
  world.charge = 0;
  if (world.carrier !== p) return;
  var goalX = attackGoalX(world, 'home');
  var distGoal = Math.hypot(goalX - p.x, GOAL_CY - p.y);
  if (charge >= 0.9 && p.stamina >= 90 && distGoal > 280) {
    world.moveFx = { timer: 60, name: p.name, power: charge };
    return;
  }
  var pf = Math.min(1.3, (0.85 + distGoal / 1200) * (0.55 + charge * 0.9));
  shootBall(p, SHOT_SPEED * pf, false);
}

// The freeze ends: the fire shot leaves the boot and stamina is spent.
function fireBlazing() {
  var fx = world.moveFx;
  world.moveFx = null;
  var p = world.carrier || world.controlled;
  if (!p) return;
  p.stamina = 0;
  shootBall(p, SHOT_SPEED * 1.9 * (fx ? fx.power : 1), true);
}

function handleActions(p) {
  if (world.charging) {
    if (!Input.keys.KeyX) releaseShot(p);
    return;
  }
  if (keyPressed('Space')) {
    if (world.carrier === p) {
      var dir = moveDirection();
      if (dir.x !== 0 || dir.y !== 0) {
        doDirectionalPass(p);
      } else {
        var mate = nearestTeammate(p, true) || nearestTeammate(p, false);
        doPass(p, mate ? mate.x : world.ball.x + 150, mate ? mate.y : world.ball.y);
      }
    } else if (world.carrier && world.carrier.team === 'away') {
      if (p.slideT <= 0 && p.downT <= 0) trySlideTackle(world);
    }
  }
  if (Input.clicked) {
    Input.clicked = false;
    if (world.carrier === p) doPass(p, Input.clickX, Input.clickY);
  }
}

function moveControlled(dt) {
  var p = world.controlled;
  if (!p) return;
  if (Input.keys.KeyX && world.carrier === p) world.charging = true;
  if (p.slideT > 0 && world.carrier === p) {
    // He won the ball mid-slide: the tackle is complete, so the slide
    // ends standing, with no down time - he can play on immediately.
    p.slideT = 0;
  }
  if (p.slideT > 0) {
    // Homing slide: the direction is re-aimed at the carrier's current
    // position every frame, so the lunge tracks a moving carrier instead
    // of travelling one fixed straight line.
    var c = world.carrier;
    if (c && c.team === 'away') {
      var hx = c.x - p.x;
      var hy = c.y - p.y;
      var hl = Math.hypot(hx, hy);
      if (hl > 1) {
        p.slideDirX = hx / hl;
        p.slideDirY = hy / hl;
      }
    }
    // A sliding player travels along his slide direction, out of control.
    p.vx = p.slideDirX * 12.5;
    p.vy = p.slideDirY * 12.5;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    tickSlideDown(p, dt);
  } else if (p.downT > 0) {
    p.vx = 0;
    p.vy = 0;
    tickSlideDown(p, dt);
  } else {
    var dir = moveDirection();
    var sprint = sprintHeld() && !world.charging;
    var moving = dir.x !== 0 || dir.y !== 0;
    var speed = sprint && p.stamina > 0 ? SPRINT_SPEED : WALK_SPEED;
    p.vx = dir.x * speed;
    p.vy = dir.y * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clampN(p.x, PITCH.x - 6, PITCH.x + PITCH.w + 6);
    p.y = clampN(p.y, PITCH.y - 6, PITCH.y + PITCH.h + 6);
    if (sprint && moving) {
      p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
    } else if (!world.ball.fire) {
      // Recovery continues while charging a shot: a player who
      // sprinted to the ball can still gather the stamina the special
      // move needs during the charge (the ULTI READY indicator lights
      // as he crosses the threshold). No recovery while a fire ball
      // is live.
      p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);
    }
  }
  if (world.charging) {
    world.charge = Math.min(1, world.charge + dt / CHARGE_FRAMES);
  }
  handleActions(p);
}

// Control follows the Senja outfielder nearest the ball, with hysteresis,
// and never leaves a player who is sliding or down.
function updateControl() {
  var cur = world.controlled;
  if (cur && (cur.slideT > 0 || cur.downT > 0)) return;
  var ball = world.ball;
  var best = null;
  var bestD = Infinity;
  for (var i = 0; i < world.players.length; i++) {
    var p = world.players[i];
    if (p.team !== 'home' || p.role === 'GK') continue;
    var d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return;
  if (!cur || cur.team !== 'home' || cur.role === 'GK') {
    world.controlled = best;
    return;
  }
  var curD = Math.hypot(cur.x - ball.x, cur.y - ball.y);
  if (best !== cur && bestD < curD * 0.8) world.controlled = best;
}

// --- Goal replays ------------------------------------------------------------------------
// During play, every frame is stored as one flat array of numbers in
// a ring buffer of about 7 seconds: match display values, the ball,
// and each player's position, velocity and pose timers. When a goal
// is scored, the last ~5 seconds become a clip that the instant
// replay and the half-time highlight reel play back from a cloned
// view world, so the live match state is never touched by playback.
function recordSnapshot(world) {
  if (!world.replayBuf) world.replayBuf = [];
  var buf = world.replayBuf;
  var s = [
    world.frame, world.homeScore, world.awayScore, world.clock,
    world.half, world.dirHome,
    world.carrier ? world.players.indexOf(world.carrier) : -1,
    world.controlled ? world.players.indexOf(world.controlled) : -1,
    world.ball.x, world.ball.y, world.ball.z,
    world.ball.vx, world.ball.vy, world.ball.fire ? 1 : 0
  ];
  for (var i = 0; i < world.players.length; i++) {
    var p = world.players[i];
    s.push(p.x, p.y, p.vx, p.vy, p.slideT, p.downT, p.diveT, p.slideDirX, p.slideDirY);
  }
  buf.push(s);
  if (buf.length > 460) buf.splice(0, buf.length - 460);
}

// A reusable skeleton world that snapshots are poured into for
// rendering: static identity fields come from the live players, the
// dynamic fields are overwritten by every applied snapshot.
function makeReplayView(world) {
  var players = world.players.map(function (p) {
    return {
      team: p.team, role: p.role, number: p.number, name: p.name,
      x: p.x, y: p.y, homeX: p.homeX, homeY: p.homeY, vx: 0, vy: 0,
      stamina: p.stamina, hasBall: false, slideT: 0, slideDirX: 0,
      slideDirY: 0, downT: 0, diveT: 0, diveX: 0, diveY: 0,
      possFrames: 0, tackleCount: 0, kickTimer: 0
    };
  });
  return {
    state: 'play', homeScore: 0, awayScore: 0, half: 1,
    dirHome: world.dirHome, halfTimer: 0, clock: 0,
    ball: { x: PITCH_CX, y: PITCH_CY, z: 0, vx: 0, vy: 0, vz: 0, fire: false },
    players: players, carrier: null, controlled: null,
    goalTimer: 0, goalScorer: null, crowdPhase: 0, frame: 0,
    message: '', winner: '', shotMode: true, showControls: false,
    difficulty: world.difficulty, halfSeconds: world.halfSeconds,
    formation: world.formation, menuFocus: 0, humanActive: false,
    lastTouch: 'home', noCatch: null, noCatchUntil: 0,
    passTarget: null, passFromGK: false, setPiece: null,
    cornerAim: null, setTimer: 0, shake: 0, charge: 0, charging: false,
    scorers: world.scorers, lastShooter: null, lastScorerName: '',
    moveFx: null, paused: false, pauseFocus: 0, editingName: null,
    nameBuffer: '', replaying: true
  };
}

function applySnapshot(world, snap) {
  if (!world.replayView) world.replayView = makeReplayView(world);
  var view = world.replayView;
  view.frame = snap[0];
  view.homeScore = snap[1];
  view.awayScore = snap[2];
  view.clock = snap[3];
  view.half = snap[4];
  view.dirHome = snap[5];
  view.ball.x = snap[8];
  view.ball.y = snap[9];
  view.ball.z = snap[10];
  view.ball.vx = snap[11];
  view.ball.vy = snap[12];
  view.ball.fire = !!snap[13];
  for (var i = 0; i < view.players.length; i++) {
    var o = 14 + i * 9, p = view.players[i];
    p.x = snap[o];
    p.y = snap[o + 1];
    p.vx = snap[o + 2];
    p.vy = snap[o + 3];
    p.slideT = snap[o + 4];
    p.downT = snap[o + 5];
    p.diveT = snap[o + 6];
    p.slideDirX = snap[o + 7];
    p.slideDirY = snap[o + 8];
  }
  view.carrier = snap[6] >= 0 ? view.players[snap[6]] : null;
  view.controlled = snap[7] >= 0 ? view.players[snap[7]] : null;
  view.crowdPhase += 0.12;
  return view;
}

// Advances the instant replay; any key press or click skips the rest
// of it. Playback runs at normal speed, one snapshot per step.
function updateReplay(dt, uiClick) {
  var r = world.replay;
  world.crowdPhase += 0.12 * dt;
  r.idx += dt;
  var frames = r.clip.frames;
  applySnapshot(world, frames[Math.min(r.idx, frames.length - 1)]);
  var skip = !!uiClick || Object.keys(Input.pressed).length > 0;
  if (skip || r.idx >= frames.length) {
    world.replay = null;
    resetKickoff(world, world.goalScorer === 'home' ? 'away' : 'home');
    world.state = 'play';
  }
}

// --- Goals -----------------------------------------------------------------------------

function onGoal(team) {
  if (team === 'home') world.homeScore++;
  else world.awayScore++;
  var scorer = world.lastShooter && world.lastShooter.team === team
    ? world.lastShooter
    : strikerOf(world, team);
  world.scorers.push({ name: scorer.name, team: team });
  world.lastScorerName = scorer.name;
  world.goalScorer = team;
  world.state = 'goal';
  world.goalTimer = GOAL_PAUSE_FRAMES;
  world.crowdPhase = 0.9;
  world.shake = 10;
  world.ball.fire = false;
  // Keep the last ~5 seconds of snapshots as this goal's clip.
  recordSnapshot(world);
  var buf = world.replayBuf || [];
  var clip = {
    frames: buf.slice(Math.max(0, buf.length - 300)),
    scorer: scorer.name, team: team, half: world.half,
    homeScore: world.homeScore, awayScore: world.awayScore
  };
  if (!world.goalClips) world.goalClips = [];
  world.goalClips.push(clip);
  world.pendingClip = clip;
  sfx('soundCheer');
}

// --- State updates ------------------------------------------------------------------------

function updatePlay(dt) {
  world.frame++;
  recordSnapshot(world);
  if (keyPressed('KeyP') || keyPressed('Escape')) {
    world.paused = true;
    world.pauseFocus = 0;
    return;
  }
  if (world.moveFx) {
    // The BLAZING STRIKE freeze: only the timer and the crowd move.
    world.crowdPhase += 0.12 * dt;
    world.moveFx.timer -= dt;
    if (world.moveFx.timer <= 0) fireBlazing();
    return;
  }
  if (world.setPiece) {
    if (world.cornerAim) {
      // A SENJA corner waits for the player's aim instead of the
      // timer: the taker walks to the spot, then the click delivers a
      // lofted cross to the clicked point. After about 8 seconds of
      // aiming with no click, a default cross to the near post is
      // delivered so the game never stalls.
      updateSetPiece(world);
      var sp = world.setPiece;
      var takerHome = sp.taker
        ? Math.hypot(sp.taker.x - sp.x, sp.taker.y - sp.y) < 40
        : false;
      if (takerHome) world.cornerAim.frames += dt;
      if (Input.clicked) {
        Input.clicked = false;
        deliverCorner(world,
          clampN(Input.clickX, PITCH.x, PITCH.x + PITCH.w),
          clampN(Input.clickY, PITCH.y, PITCH.y + PITCH.h));
      } else if (world.cornerAim.frames >= 480) {
        var gx = attackGoalX(world, 'home');
        var nearY = sp.y < PITCH_CY ? GOAL_TOP + 40 : GOAL_BOTTOM - 40;
        deliverCorner(world, gx + (gx > PITCH_CX ? -70 : 70), nearY);
      }
      return;
    }
    // The taker walks to the spot while the countdown runs down.
    updateSetPiece(world);
    world.setTimer -= dt;
    if (world.setTimer <= 0) executeSetPiece(world);
    return;
  }
  moveControlled(dt);
  updateAI(world);
  if (world.carrier) dribbleBall(world);
  else updateFreeBall(world);
  checkPossession(world);
  checkTackles(world);
  checkSlideContact(world);
  for (var i = 0; i < world.players.length; i++) {
    if (world.players[i] !== world.controlled) tickSlideDown(world.players[i], dt);
    if (world.players[i].kickAnimT > 0) {
      world.players[i].kickAnimT = Math.max(0, world.players[i].kickAnimT - dt);
    }
  }
  updateControl();
  // A carried ball can never be a goal; physics judges free balls.
  var scorerTeam = world.carrier ? null : checkGoal(world);
  if (scorerTeam) {
    onGoal(scorerTeam);
    return;
  }
  var oob = checkOutOfBounds(world);
  if (oob) {
    beginSetPiece(world, oob);
    // SENJA corners are aimed with the mouse; every other set piece
    // (including Fajar corners) runs on the normal timer.
    if (oob.type === 'corner' && oob.team === 'home') {
      world.cornerAim = { frames: 0 };
    }
    return;
  }
  // The clock runs down; the last ten seconds of a half run six times fast.
  if (world.clock <= 10) world.clock -= dt * 6 / 60;
  else world.clock -= dt / 60;
  if (world.clock <= 0) {
    world.clock = 0;
    if (world.half === 1) {
      world.state = 'half';
      // The half-time screen plays the first-half goal clips as a
      // highlight reel; the screen stays up long enough to show
      // them, and still continues on its own when they are done.
      var clips1 = (world.goalClips || []).filter(function (c) { return c.half === 1; });
      if (clips1.length) {
        var reelFrames = 0;
        for (var ci = 0; ci < clips1.length; ci++) reelFrames += clips1[ci].frames.length;
        world.halfReel = { clips: clips1, clipIdx: 0, idx: 0 };
        world.halfTimer = Math.max(HALF_PAUSE_FRAMES, Math.min(reelFrames + 180, 2000));
      } else {
        world.halfReel = null;
        world.halfTimer = HALF_PAUSE_FRAMES;
      }
    } else {
      world.state = 'end';
      world.winner = finalResult(world);
    }
    sfx('soundWhistle', 1);
  }
}

function updateGoal(dt) {
  world.frame++;
  world.crowdPhase += 0.15 * dt;
  for (var gi = 0; gi < world.players.length; gi++) {
    if (world.players[gi].kickAnimT > 0) {
      world.players[gi].kickAnimT = Math.max(0, world.players[gi].kickAnimT - dt);
    }
  }
  world.goalTimer -= dt;
  if (world.goalTimer <= 0) {
    // After the celebration, the goal is shown once more as an
    // instant replay; then the kickoff reset happens as usual.
    if (world.pendingClip && world.pendingClip.frames.length > 12) {
      world.replay = { clip: world.pendingClip, idx: 0 };
      world.pendingClip = null;
    } else {
      world.pendingClip = null;
      resetKickoff(world, world.goalScorer === 'home' ? 'away' : 'home');
      world.state = 'play';
    }
  }
}

function startSecondHalf() {
  world.half = 2;
  swapSides(world);
  world.clock = world.halfSeconds;
  world.halfReel = null;
  resetKickoff(world, 'away');
  world.state = 'play';
  sfx('soundWhistle', 1);
}

function updateHalf(dt, uiClick) {
  world.crowdPhase += 0.1 * dt;
  // The first-half goal clips loop behind the half-time screen.
  if (world.halfReel) {
    var reel = world.halfReel;
    var clip = reel.clips[reel.clipIdx];
    reel.idx += dt;
    if (reel.idx >= clip.frames.length) {
      reel.idx = 0;
      reel.clipIdx = (reel.clipIdx + 1) % reel.clips.length;
      clip = reel.clips[reel.clipIdx];
    }
    applySnapshot(world, clip.frames[Math.min(reel.idx, clip.frames.length - 1)]);
  }
  // The SECOND HALF button (or ENTER) starts the half right away;
  // otherwise the screen still continues on its own timer, exactly
  // as half time always has.
  if (uiClick && halfHit(uiClick.x, uiClick.y)) {
    startSecondHalf();
    return;
  }
  if (keyPressed('Enter')) {
    startSecondHalf();
    return;
  }
  world.halfTimer -= dt;
  if (world.halfTimer <= 0) startSecondHalf();
}

function update(dt) {
  if (keyPressed('KeyH')) world.showControls = !world.showControls;
  var uiClick = pendingUiClick;
  pendingUiClick = null;
  if (uiClick && (world.showControls || world.paused || world.state !== 'play')) {
    // A click that drives a menu or a popup is not a field click. The
    // same mousedown also sets Input.clicked in input.js; if that flag
    // leaked through, the kickoff carrier would fire a click-pass on
    // the very first play frame (the PLAY click did exactly that).
    Input.clicked = false;
  }
  if (world.showControls) {
    if (uiClick) world.showControls = false;
    return;
  }
  if (world.shotMode) {
    // Screenshot scenes hold still; only the crowd shimmers.
    world.crowdPhase += 0.12 * dt;
    return;
  }
  if (world.paused) {
    updatePauseMenu(uiClick);
    return;
  }
  if (world.replay) {
    updateReplay(dt, uiClick);
    return;
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 0.7);
  if (world.state === 'start') {
    world.crowdPhase += 0.1 * dt;
    updateStartMenu(uiClick);
  } else if (world.state === 'play') {
    updatePlay(dt);
  } else if (world.state === 'goal') {
    updateGoal(dt);
  } else if (world.state === 'half') {
    updateHalf(dt, uiClick);
  } else if (world.state === 'end') {
    if (keyPressed('KeyR')) resetMatch();
  }
}

// --- Boot -------------------------------------------------------------------------------------

// Fixed timestep: the simulation always advances in 1/60s steps,
// however fast the display refreshes. Previously one update ran per
// requestAnimationFrame, so the whole game ran 2x fast on a 120 Hz
// screen and 2.4x fast at 144 Hz. Elapsed time is accumulated and
// drained in whole steps; the accumulator is capped so a long stall
// (hidden tab, hibernation) cannot trigger a spiral of catch-up steps.
var STEP_MS = 1000 / 60;
var lastStamp = 0;
var stepAcc = 0;
function loop(stamp) {
  requestAnimationFrame(loop);
  if (!lastStamp) lastStamp = stamp;
  var elapsed = stamp - lastStamp;
  lastStamp = stamp;
  if (elapsed > 250) elapsed = 250;
  if (elapsed < 0) elapsed = 0;
  stepAcc += elapsed;
  while (stepAcc >= STEP_MS) {
    update(1);
    // A key press is consumed by exactly one logic step, even when
    // several steps run inside a single display frame.
    clearPressed();
    stepAcc -= STEP_MS;
  }
  drawWorld(ctx, world);
}
requestAnimationFrame(loop);
