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
  world.shake = 0;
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
  else if (f === 5) world.showControls = true;
}

function updateStartMenu(uiClick) {
  if (world.editingName) {
    // A click anywhere commits the edit in progress.
    if (uiClick) commitNameEdit();
    return;
  }
  if (keyPressed('ArrowDown')) world.menuFocus = (world.menuFocus + 1) % 6;
  if (keyPressed('ArrowUp')) world.menuFocus = (world.menuFocus + 5) % 6;
  if (world.menuFocus === 3 && (keyPressed('ArrowLeft') || keyPressed('ArrowRight'))) {
    var di = DIFF_KEYS.indexOf(world.difficulty);
    var step = keyPressed('ArrowRight') ? 1 : DIFF_KEYS.length - 1;
    world.difficulty = DIFF_KEYS[(di + step) % DIFF_KEYS.length];
  }
  if (world.menuFocus === 4 && (keyPressed('ArrowLeft') || keyPressed('ArrowRight'))) {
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
    else if (hit.type === 'diff') { world.difficulty = hit.value; world.menuFocus = 3; }
    else if (hit.type === 'dur') { world.halfSeconds = hit.value; world.menuFocus = 4; }
    else if (hit.type === 'tombol') { world.showControls = true; world.menuFocus = 5; }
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

// A pass: the ball is driven at the best-placed teammate for the target
// point, with the pace scaled by distance; physics handles the catch.
function doPass(p, tx, ty) {
  var ball = world.ball;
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
  var gx = receiver ? receiver.x : tx;
  var gy = receiver ? receiver.y : ty;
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
  world.intendedReceiver = receiver;
  sfx('soundPass');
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
      var tx;
      var ty;
      if (dir.x !== 0 || dir.y !== 0) {
        tx = world.ball.x + dir.x * 220;
        ty = world.ball.y + dir.y * 220;
      } else {
        var mate = nearestTeammate(p, true) || nearestTeammate(p, false);
        tx = mate ? mate.x : world.ball.x + 150;
        ty = mate ? mate.y : world.ball.y;
      }
      doPass(p, tx, ty);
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
    } else if (!world.charging && !world.ball.fire) {
      // No recovery while charging a shot or while a fire ball is live.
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
  for (var i = 1; i <= 3; i++) {
    var p = world.players[i];
    var d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return;
  if (!cur || cur.team !== 'home' || cur === world.players[0]) {
    world.controlled = best;
    return;
  }
  var curD = Math.hypot(cur.x - ball.x, cur.y - ball.y);
  if (best !== cur && bestD < curD * 0.8) world.controlled = best;
}

// --- Goals -----------------------------------------------------------------------------

function onGoal(team) {
  if (team === 'home') world.homeScore++;
  else world.awayScore++;
  var scorer = world.lastShooter && world.lastShooter.team === team
    ? world.lastShooter
    : team === 'home' ? world.players[3] : world.players[7];
  world.scorers.push({ name: scorer.name, team: team });
  world.lastScorerName = scorer.name;
  world.goalScorer = team;
  world.state = 'goal';
  world.goalTimer = GOAL_PAUSE_FRAMES;
  world.crowdPhase = 0.9;
  world.shake = 10;
  world.ball.fire = false;
  sfx('soundCheer');
}

// --- State updates ------------------------------------------------------------------------

function updatePlay(dt) {
  world.frame++;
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
    return;
  }
  // The clock runs down; the last ten seconds of a half run six times fast.
  if (world.clock <= 10) world.clock -= dt * 6 / 60;
  else world.clock -= dt / 60;
  if (world.clock <= 0) {
    world.clock = 0;
    if (world.half === 1) {
      world.state = 'half';
      world.halfTimer = HALF_PAUSE_FRAMES;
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
  world.goalTimer -= dt;
  if (world.goalTimer <= 0) {
    resetKickoff(world, world.goalScorer === 'home' ? 'away' : 'home');
    world.state = 'play';
  }
}

function updateHalf(dt) {
  world.crowdPhase += 0.1 * dt;
  world.halfTimer -= dt;
  if (world.halfTimer <= 0) {
    world.half = 2;
    swapSides(world);
    world.clock = world.halfSeconds;
    resetKickoff(world, 'away');
    world.state = 'play';
  }
}

function update(dt) {
  if (keyPressed('KeyH')) world.showControls = !world.showControls;
  var uiClick = pendingUiClick;
  pendingUiClick = null;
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
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 0.7);
  if (world.state === 'start') {
    world.crowdPhase += 0.1 * dt;
    updateStartMenu(uiClick);
  } else if (world.state === 'play') {
    updatePlay(dt);
  } else if (world.state === 'goal') {
    updateGoal(dt);
  } else if (world.state === 'half') {
    updateHalf(dt);
  } else if (world.state === 'end') {
    if (keyPressed('KeyR')) resetMatch();
  }
}

// --- Boot -------------------------------------------------------------------------------------

function loop() {
  update(1);
  drawWorld(ctx, world);
  clearPressed();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
