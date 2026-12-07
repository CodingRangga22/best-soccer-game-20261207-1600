// Sunset Strikers - game loop, input handling, menus, and state machine.

let canvas = null;
let ctx = null;
let world = null;
let lastTime = 0;
let shotName = null;

// Moves the human-controlled Senja player. Sliding and downed players
// ignore normal input: a slide homes in on the carrier, a downed player
// stays on the ground until his timer runs out.
function moveControlled(dt) {
  if (!world || world.state !== 'play') return;
  const p = world.controlled;
  if (!p) return;
  if (p.slideT > 0) {
    const c = world.carrier;
    if (c && c.team === 'away') {
      // Steer the slide toward where the carrier is heading.
      let dx = c.x + c.vx * 3 - p.x;
      let dy = c.y + c.vy * 3 - p.y;
      const dl = Math.hypot(dx, dy);
      if (dl > 0.001) {
        dx /= dl;
        dy /= dl;
        let bx = p.slideDirX * 0.75 + dx * 0.25;
        let by = p.slideDirY * 0.75 + dy * 0.25;
        const bl = Math.hypot(bx, by);
        if (bl > 0.001) {
          p.slideDirX = bx / bl;
          p.slideDirY = by / bl;
        }
      }
    }
    p.slideT--;
    p.vx = p.slideDirX * 11;
    p.vy = p.slideDirY * 11;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToPitch(p, PLAYER_R);
    if (p.hasBall) dribbleBall(world);
    return;
  }
  if (p.downT > 0) {
    p.downT--;
    p.vx = 0;
    p.vy = 0;
    return;
  }
  const dir = moveDirection();
  const moving = dir.x !== 0 || dir.y !== 0;
  world.humanActive = moving || !!Input.keys.KeyX || keyPressed('Space') || Input.clicked;
  const sprinting = sprintHeld() && moving && p.stamina > 1 && !world.charging;
  let speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
  if (world.charging) speed *= 0.45;
  if (sprinting) {
    p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
  } else if (!world.charging && !world.ball.fire) {
    // No recovery while charging a shot, and none while a fire ball is
    // live: the special move's stamina cost lasts until the shot resolves.
    p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * dt);
  }
  p.vx = dir.x * speed;
  p.vy = dir.y * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToPitch(p, PLAYER_R);
  if (p.hasBall) dribbleBall(world);
}

// Control follows the ball: the carrier when Senja has it, otherwise the
// Senja outfielder nearest the ball, with hysteresis so it does not flicker.
// Control never switches away from a player who is sliding or down.
function updateControl() {
  const current = world.controlled;
  if (current && (current.slideT > 0 || current.downT > 0)) return;
  const carrier = world.carrier;
  if (carrier && carrier.team === 'home' && carrier.role !== 'GK') {
    world.controlled = carrier;
    return;
  }
  const best = nearestOutfielder(world, 'home', world.ball.x, world.ball.y, []);
  if (!best || best === current) return;
  if (!current || current.role === 'GK') {
    world.controlled = best;
    return;
  }
  const dBest = Math.hypot(best.x - world.ball.x, best.y - world.ball.y);
  const dCur = Math.hypot(current.x - world.ball.x, current.y - world.ball.y);
  if (dBest < 0.8 * dCur) world.controlled = best;
}

// Player actions: SPACE passes (or slides on defense), X charges a shot,
// a click passes toward the click point.
function handleActions(dt) {
  if (world.state !== 'play') return;
  const carrier = world.carrier;
  if (!carrier || carrier.team !== 'home') {
    if (carrier && carrier.team === 'away' && keyPressed('Space')) {
      trySlideTackle(world);
    }
    world.charging = false;
    world.charge = 0;
    return;
  }
  if (Input.keys.KeyX) {
    world.charging = true;
    world.charge = Math.min(1, world.charge + dt / CHARGE_FRAMES);
    return;
  }
  if (world.charging) {
    const power = 0.55 + world.charge * 0.9;
    const wasFull = world.charge >= 0.9;
    world.charging = false;
    world.charge = 0;
    const gx = attackGoalX(world, 'home');
    const distGoal = Math.hypot(gx - carrier.x, GOAL_CY - carrier.y);
    if (wasFull && carrier.stamina >= 90 && distGoal > 280) {
      // The BLAZING STRIKE: freeze the game and showcase the shooter.
      world.moveFx = { timer: 60, name: carrier.name, power: power };
    } else {
      tryShoot(world, power);
    }
    return;
  }
  if (keyPressed('Space')) {
    const dir = moveDirection();
    if (dir.x !== 0 || dir.y !== 0) tryPass(world, dir.x, dir.y);
    else tryPass(world, world.dirHome, 0);
    return;
  }
  if (Input.clicked) {
    Input.clicked = false;
    const dx = Input.clickX - world.ball.x;
    const dy = Input.clickY - world.ball.y;
    if (Math.hypot(dx, dy) > 30) tryPass(world, dx, dy);
  }
}

// Registers a goal: score, scorer name, celebration state.
function onGoal(scoringTeam) {
  if (scoringTeam === 'home') world.homeScore++;
  else world.awayScore++;
  world.goalScorer = scoringTeam;
  let scorer = null;
  if (world.lastShooter && world.lastShooter.team === scoringTeam) {
    scorer = world.lastShooter;
  } else {
    scorer = world.players.find(p => p.team === scoringTeam && p.role === 'FW') || null;
  }
  if (scorer) {
    world.scorers.push({ name: scorer.name, team: scoringTeam });
    world.lastScorerName = scorer.name;
  }
  world.ball.fire = false;
  world.state = 'goal';
  world.goalTimer = GOAL_PAUSE_FRAMES;
  world.crowdPhase = 0;
  world.shake = 26;
  world.setPiece = null;
  world.charging = false;
  world.charge = 0;
  if (world.carrier) {
    world.carrier.hasBall = false;
    world.carrier = null;
  }
  soundCheer();
  soundWhistle(1);
}

// Advances the whole game by dt frames (dt = 1 at 60fps).
function update(dt) {
  world.frame++;
  world.shake = Math.max(0, world.shake - 1.4 * dt);
  if (world.showControls) return;
  if (world.paused && world.state === 'play') {
    updatePauseMenu();
    return;
  }
  if (world.moveFx) {
    world.moveFx.timer -= dt;
    if (world.moveFx.timer <= 0) {
      const power = world.moveFx.power;
      world.moveFx = null;
      tryShoot(world, power, true);
    }
    return;
  }
  if (world.state === 'start') {
    updateMenu();
    return;
  }
  if (world.state === 'play') {
    world.humanActive = false;
    world.clock -= dt / 60;
    if (world.clock <= 0) {
      world.clock = 0;
      if (world.carrier) {
        world.carrier.hasBall = false;
        world.carrier = null;
      }
      world.setPiece = null;
      world.charging = false;
      world.charge = 0;
      if (world.half === 1) {
        world.state = 'half';
        world.halfTimer = HALF_PAUSE_FRAMES;
        soundWhistle(2);
      } else {
        world.state = 'end';
        world.winner = finalResult(world);
        soundWhistle(3);
      }
      return;
    }
    if (world.setPiece) {
      world.setTimer -= dt;
      updateSetPiece(world);
      updateAI(world);
      if (world.setTimer <= 0) executeSetPiece(world);
      return;
    }
    // Players who lost control mid-slide still recover where they fell.
    for (const p of world.players) {
      if (p === world.controlled) continue;
      if (p.slideT > 0) p.slideT = Math.max(0, p.slideT - dt);
      else if (p.downT > 0) p.downT = Math.max(0, p.downT - dt);
    }
    moveControlled(dt);
    handleActions(dt);
    checkSlideContact(world);
    updateControl();
    updateAI(world);
    if (world.carrier) dribbleBall(world);
    else updateFreeBall(world);
    const goal = checkGoal(world);
    if (goal) {
      onGoal(goal);
      return;
    }
    const out = checkOutOfBounds(world);
    if (out) {
      beginSetPiece(world, out);
      return;
    }
    checkPossession(world);
    checkTackles(world);
    return;
  }
  if (world.state === 'goal') {
    world.crowdPhase += 0.09 * dt;
    world.goalTimer -= dt;
    if (world.goalTimer <= 0) {
      resetKickoff(world, world.goalScorer === 'home' ? 'away' : 'home');
      world.state = 'play';
    }
    return;
  }
  if (world.state === 'half') {
    world.halfTimer -= dt;
    if (world.halfTimer <= 0) {
      world.half = 2;
      swapSides(world);
      world.clock = world.halfSeconds;
      resetKickoff(world, 'away');
      world.state = 'play';
      soundWhistle(1);
    }
    return;
  }
}

// Animation frame driver with a capped timestep.
function frame(now) {
  const dtMs = Math.min(50, now - lastTime);
  lastTime = now;
  const dt = dtMs / 16.667;
  update(dt);
  drawWorld(ctx, world);
  clearPressed();
  window.requestAnimationFrame(frame);
}

// --- Pause menu ---

function togglePause() {
  if (world.state !== 'play') return;
  world.paused = !world.paused;
  if (world.paused) world.pauseFocus = 0;
  soundClick();
}

function updatePauseMenu() {
  if (keyPressed('ArrowDown') || keyPressed('KeyS')) {
    world.pauseFocus = (world.pauseFocus + 1) % 3;
    soundClick();
  }
  if (keyPressed('ArrowUp') || keyPressed('KeyW')) {
    world.pauseFocus = (world.pauseFocus + 2) % 3;
    soundClick();
  }
}

function activatePause() {
  if (world.pauseFocus === 0) {
    world.paused = false;
    soundClick();
  } else if (world.pauseFocus === 1) {
    restartGame();
  } else {
    quitToMenu();
  }
}

// Copies a fresh match state over the world, keeping menu choices.
function resetMatchFields(state) {
  const fresh = createWorld();
  world.players = fresh.players;
  world.ball = fresh.ball;
  world.carrier = fresh.carrier;
  world.controlled = fresh.controlled;
  world.homeScore = 0;
  world.awayScore = 0;
  world.half = 1;
  world.dirHome = 1;
  world.halfTimer = 0;
  world.clock = world.halfSeconds;
  world.state = state;
  world.goalTimer = 0;
  world.goalScorer = null;
  world.winner = '';
  world.setPiece = null;
  world.charge = 0;
  world.charging = false;
  world.scorers = [];
  world.lastScorerName = '';
  world.lastShooter = null;
  world.moveFx = null;
  world.paused = false;
  world.editingName = null;
}

function quitToMenu() {
  resetMatchFields('start');
  world.menuFocus = 0;
  world.showControls = false;
  soundClick();
}

function restartGame() {
  ensureAudio();
  resetMatchFields('play');
  soundWhistle(1);
}

// --- Start menu ---

function cycleDifficulty() {
  const order = ['mudah', 'normal', 'sulit'];
  const i = order.indexOf(world.difficulty);
  world.difficulty = order[(i + 1) % order.length];
}

function toggleDuration() {
  world.halfSeconds = world.halfSeconds === 90 ? 180 : 90;
  world.clock = world.halfSeconds;
}

function updateMenu() {
  if (world.editingName) return;
  if (keyPressed('ArrowDown') || keyPressed('KeyS')) {
    world.menuFocus = (world.menuFocus + 1) % 6;
    soundClick();
  }
  if (keyPressed('ArrowUp') || keyPressed('KeyW')) {
    world.menuFocus = (world.menuFocus + 5) % 6;
    soundClick();
  }
  if (keyPressed('ArrowLeft') || keyPressed('ArrowRight') ||
      keyPressed('KeyA') || keyPressed('KeyD')) {
    if (world.menuFocus === 3) {
      cycleDifficulty();
      soundClick();
    } else if (world.menuFocus === 4) {
      toggleDuration();
      soundClick();
    }
  }
}

function activateMenu() {
  if (world.menuFocus === 0) {
    startGame();
  } else if (world.menuFocus === 1) {
    startNameEdit(world, 'home');
  } else if (world.menuFocus === 2) {
    startNameEdit(world, 'away');
  } else if (world.menuFocus === 3) {
    cycleDifficulty();
    soundClick();
  } else if (world.menuFocus === 4) {
    toggleDuration();
    soundClick();
  } else if (world.menuFocus === 5) {
    world.showControls = true;
    soundClick();
  }
}

// --- Club name editing ---

function startNameEdit(w, teamKey) {
  w.editingName = teamKey;
  w.nameBuffer = (teamKey === 'home' ? HOME_TEAM : AWAY_TEAM).name;
  w.menuFocus = teamKey === 'home' ? 1 : 2;
  soundClick();
}

// The short name is the first word when it is 3-8 characters, otherwise the
// first 8 characters of the full name.
function deriveShort(name) {
  const parts = name.split(' ');
  if (parts.length > 1 && parts[0].length >= 3 && parts[0].length <= 8) {
    return parts[0];
  }
  return name.slice(0, 8).trim();
}

function commitNameEdit(w) {
  if (!w.editingName) return;
  const team = w.editingName === 'home' ? HOME_TEAM : AWAY_TEAM;
  const trimmed = w.nameBuffer.trim().replace(/\s+/g, ' ');
  if (trimmed) {
    team.name = trimmed;
    team.short = deriveShort(trimmed);
  }
  w.editingName = null;
  w.nameBuffer = '';
  soundClick();
}

function editNameKey(w, key) {
  if (!w.editingName) return;
  if (key === 'Backspace') {
    w.nameBuffer = w.nameBuffer.slice(0, -1);
  } else if (key === 'Enter' || key === 'Escape') {
    commitNameEdit(w);
  } else if (key.length === 1 && /[a-zA-Z0-9 .'-]/.test(key) && w.nameBuffer.length < 16) {
    w.nameBuffer += key.toUpperCase();
  }
}

function menuClick(mx, my) {
  const hit = menuHit(mx, my);
  if (!hit) return;
  if (hit.type === 'main') {
    world.menuFocus = 0;
    startGame();
  } else if (hit.type === 'name') {
    startNameEdit(world, hit.team);
  } else if (hit.type === 'diff') {
    world.difficulty = hit.value;
    world.menuFocus = 3;
    soundClick();
  } else if (hit.type === 'dur') {
    world.halfSeconds = hit.value;
    world.clock = hit.value;
    world.menuFocus = 4;
    soundClick();
  } else if (hit.type === 'tombol') {
    world.menuFocus = 5;
    world.showControls = true;
    soundClick();
  }
}

function startGame() {
  ensureAudio();
  Input.clicked = false;
  Input.keys = {};
  if (world.state === 'start') {
    world.clock = world.halfSeconds;
    world.state = 'play';
    soundWhistle(1);
    soundClick();
  }
}

// --- Boot and DOM events ---

function init() {
  canvas = document.getElementById('game');
  ctx = canvas.getContext('2d');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  world = createWorld();
  initInput(canvas);
  const shotMatch = /[?&]shot=([a-z]+)/.exec(window.location.search || '');
  shotName = shotMatch ? shotMatch[1] : null;
  if (shotName) {
    applyShot(world, shotName);
    drawWorld(ctx, world);
    document.title = 'Sunset Strikers - ' + shotName;
    return;
  }
  window.addEventListener('keydown', (event) => {
    ensureAudio();
    if (world.editingName) {
      editNameKey(world, event.key);
      return;
    }
    if (event.code === 'KeyH') {
      world.showControls = !world.showControls;
      soundClick();
      return;
    }
    if (event.code === 'Escape' && world.showControls) {
      world.showControls = false;
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (world.state === 'play') togglePause();
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') {
      if (world.showControls) world.showControls = false;
      else if (world.paused) activatePause();
      else if (world.state === 'start') activateMenu();
    }
    if (event.code === 'KeyR' && world.state === 'end') restartGame();
  });
  canvas.addEventListener('mousedown', () => {
    ensureAudio();
    const mx = Input.clickX;
    const my = Input.clickY;
    if (world.editingName) commitNameEdit(world);
    if (mx >= MENU_BTN.x && mx <= MENU_BTN.x + MENU_BTN.w &&
        my >= MENU_BTN.y && my <= MENU_BTN.y + MENU_BTN.h) {
      world.showControls = !world.showControls;
      Input.clicked = false;
      soundClick();
      return;
    }
    if (world.state === 'play' &&
        mx >= PAUSE_BTN.x && mx <= PAUSE_BTN.x + PAUSE_BTN.w &&
        my >= PAUSE_BTN.y && my <= PAUSE_BTN.y + PAUSE_BTN.h) {
      togglePause();
      Input.clicked = false;
      return;
    }
    if (world.showControls) {
      world.showControls = false;
      Input.clicked = false;
      return;
    }
    if (world.paused) {
      const hit = pauseHit(mx, my);
      if (hit) {
        world.pauseFocus = hit.type === 'resume' ? 0 : hit.type === 'restart' ? 1 : 2;
        activatePause();
      }
      Input.clicked = false;
      return;
    }
    if (world.state === 'start') {
      Input.clicked = false;
      menuClick(mx, my);
    }
  });
  window.requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
