// Sunset Strikers - ball physics, possession, tackles, passes and shots.

// Horizontal speed of the ball.
function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// While carried, the ball sits 36px in front of the carrier: along his
// velocity direction, or below him when he stands still.
function dribbleBall(world) {
  const c = world.carrier;
  if (!c) return;
  const sp = Math.hypot(c.vx, c.vy);
  let fx = 0;
  let fy = 36;
  if (sp > 0.3) {
    fx = (c.vx / sp) * 36;
    fy = (c.vy / sp) * 36;
  }
  world.ball.x = c.x + fx;
  world.ball.y = c.y + fy;
  world.ball.z = 0;
  world.ball.vx = c.vx;
  world.ball.vy = c.vy;
  world.ball.vz = 0;
}

// A free ball integrates, slows with friction, and arcs through the air.
// A fire ball ignores friction until it cools below speed 6.
// The pitch has no walls: the ball can leave it on every side.
function updateFreeBall(world) {
  const b = world.ball;
  b.x += b.vx;
  b.y += b.vy;
  if (b.fire) {
    if (ballSpeed(b) < 6) b.fire = false;
  } else {
    b.vx *= BALL_FRICTION;
    b.vy *= BALL_FRICTION;
    if (Math.abs(b.vx) < 0.05) b.vx = 0;
    if (Math.abs(b.vy) < 0.05) b.vy = 0;
  }
  if (b.z > 0 || b.vz > 0) {
    b.z += b.vz;
    b.vz -= BALL_GRAVITY;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = 0;
    }
  }
}

// Returns the scoring team key when a free ball crosses a goal line inside
// the posts and under the bar. A carried ball can never score.
function checkGoal(world) {
  if (world.carrier) return null;
  const b = world.ball;
  if (b.z >= GOAL_BAR_Z) return null;
  if (b.y < GOAL_TOP || b.y > GOAL_BOTTOM) return null;
  if (b.x < PITCH.x - 4) return world.dirHome < 0 ? 'home' : 'away';
  if (b.x > PITCH.x + PITCH.w + 4) return world.dirHome > 0 ? 'home' : 'away';
  return null;
}

// Decides the set piece when a free ball leaves the pitch, using the last
// team that touched it. Returns null while play continues.
function checkOutOfBounds(world) {
  if (world.carrier || world.setPiece) return null;
  const b = world.ball;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const other = world.lastTouch === 'home' ? 'away' : 'home';
  if (b.y < top - 2 || b.y > bottom + 2) {
    return {
      type: 'throw', team: other,
      x: Math.max(left + 30, Math.min(right - 30, b.x)),
      y: b.y < PITCH_CY ? top + 6 : bottom - 6,
      taker: null
    };
  }
  if (b.x < left - BALL_R || b.x > right + BALL_R) {
    const isLeft = b.x < PITCH_CX;
    const goalX = isLeft ? left : right;
    const attacking = attackGoalX(world, 'home') === goalX ? 'home' : 'away';
    const defending = attacking === 'home' ? 'away' : 'home';
    if (world.lastTouch === defending) {
      return {
        type: 'corner', team: attacking,
        x: goalX + (isLeft ? 8 : -8),
        y: b.y < PITCH_CY ? top + 8 : bottom - 8,
        taker: null
      };
    }
    return {
      type: 'goalkick', team: defending,
      x: goalX + (isLeft ? 120 : -120),
      y: GOAL_CY,
      taker: null
    };
  }
  return null;
}

// Parks the ball on the set piece spot and picks the taker.
function beginSetPiece(world, out) {
  world.setPiece = out;
  world.setTimer = SET_PIECE_FRAMES;
  world.ball.x = out.x;
  world.ball.y = out.y;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.fire = false;
  world.passTarget = null;
  if (world.carrier) {
    world.carrier.hasBall = false;
    world.carrier = null;
  }
  out.taker = out.type === 'goalkick'
    ? goalkeeperOf(world, out.team)
    : nearestOutfielder(world, out.team, out.x, out.y, []);
  if (out.type === 'throw') soundClick();
  else soundWhistle(1);
}

// During the setup pause the taker walks to the ball.
function updateSetPiece(world) {
  const sp = world.setPiece;
  if (!sp || !sp.taker) return;
  moveToward(sp.taker, sp.x, sp.y, 3.4);
  clampToPitch(sp.taker, 4);
}

// Hands the ball to the taker and resumes open play.
function executeSetPiece(world) {
  const sp = world.setPiece;
  if (!sp || !sp.taker) return;
  world.setPiece = null;
  world.setTimer = 0;
  const taker = sp.taker;
  if (taker.role !== 'GK') clampToPitch(taker, 6);
  taker.x = sp.x;
  taker.y = sp.y;
  world.ball.x = sp.x;
  world.ball.y = sp.y;
  setCarrier(world, taker);
}

// Gives possession to a player and zeroes the ball.
function setCarrier(world, player) {
  if (world.carrier) world.carrier.hasBall = false;
  world.carrier = player;
  player.hasBall = true;
  player.kickTimer = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.z = 0;
  world.ball.fire = false;
  world.passTarget = null;
  world.lastTouch = player.team;
  if (player.team === 'home' && player.role !== 'GK') {
    world.controlled = player;
  }
}

// Lets a nearby player pick up a free ball. Nobody can catch a fire ball.
// Keepers deflect shots faster than 15 instead of catching them, and the
// intended pass receiver gets a magnet catch with a wider gate.
function checkPossession(world) {
  if (world.carrier || world.ball.fire) return;
  const b = world.ball;
  const speed = ballSpeed(b);
  for (const p of world.players) {
    if (p === world.noCatch && world.frame < world.noCatchUntil) continue;
    const isGK = p.role === 'GK';
    if (b.z > (isGK ? 52 : 24)) continue;
    let reach = PLAYER_R + BALL_R + (isGK ? -6 : 4);
    let gate = isGK ? Infinity : 8.5;
    if (p === world.passTarget) {
      gate = 12;
      reach += 10;
    }
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d > reach) continue;
    if (isGK && speed > 15) {
      // Too hot to catch: parry it back the way it came.
      b.vx = -b.vx * 0.45;
      b.vy = b.vy * 0.3 + (Math.random() * 2 - 1) * 4;
      b.x = p.x + (b.x < p.x ? -1 : 1) * (reach + 2);
      world.lastTouch = p.team;
      return;
    }
    if (speed >= gate) continue;
    setCarrier(world, p);
    return;
  }
}

// Standing tackles: sustained contact shakes the ball loose. A carrier who
// is charging a shot cannot be stripped.
function checkTackles(world) {
  if (world.charging) return;
  const c = world.carrier;
  if (!c) return;
  for (const p of world.players) {
    if (p.team === c.team) continue;
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d < PLAYER_R + BALL_R + 3) {
      if (p.role === 'GK' && Math.abs(dx) > 60) {
        p.tackleCount = 0;
        continue;
      }
      p.tackleCount++;
      if (p.tackleCount >= TACKLE_FRAMES) {
        p.tackleCount = 0;
        c.hasBall = false;
        world.carrier = null;
        world.lastTouch = p.team;
        world.noCatch = c;
        world.noCatchUntil = world.frame + 10;
        // The ball pops out on the far side of the carrier from the tackler.
        const len = d > 0.001 ? d : 1;
        world.ball.vx = -(dx / len) * 4.5;
        world.ball.vy = -(dy / len) * 4.5;
        world.ball.x = c.x - (dx / len) * 36;
        world.ball.y = c.y - (dy / len) * 36;
        return;
      }
    } else {
      p.tackleCount = 0;
    }
  }
}

// Passes to the teammate best aligned with the requested direction.
// Keeper distributions only go to the attacking side. The pass is paced by
// distance so short passes arrive under control.
function tryPass(world, dirX, dirY) {
  const passer = world.carrier;
  if (!passer) return false;
  const len = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / len;
  const ny = dirY / len;
  let mates = world.players.filter(p => p.team === passer.team && p !== passer);
  if (passer.role === 'GK') {
    const dir = attackDirOf(world, passer.team);
    const forward = mates.filter(p => Math.sign(p.x - passer.x) === dir);
    if (forward.length > 0) {
      mates = forward;
    } else {
      let farthest = mates[0];
      for (const m of mates) {
        if ((m.x - passer.x) * dir > (farthest.x - passer.x) * dir) farthest = m;
      }
      mates = [farthest];
    }
  }
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - passer.x;
    const dy = m.y - passer.y;
    const dist = Math.hypot(dx, dy) || 1;
    const align = (dx / dist) * nx + (dy / dist) * ny;
    const score = align * 2 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  if (!best) return false;
  world.passTarget = best;
  passer.hasBall = false;
  world.carrier = null;
  world.lastTouch = passer.team;
  world.noCatch = passer;
  world.noCatchUntil = world.frame + 10;
  const leadX = best.x + best.vx * 6;
  const leadY = best.y + best.vy * 6;
  const dx = leadX - world.ball.x;
  const dy = leadY - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.max(6.5, Math.min(PASS_SPEED, 4.5 + dist * 0.04));
  world.ball.vx = (dx / dist) * speed;
  world.ball.vy = (dy / dist) * speed;
  world.ball.z = 0;
  world.ball.vz = 0;
  soundPass();
  return true;
}

// Shared release bookkeeping for passes and shots.
function releaseBall(world, shooter) {
  shooter.hasBall = false;
  world.carrier = null;
  world.lastTouch = shooter.team;
  world.noCatch = shooter;
  world.noCatchUntil = world.frame + 10;
}

// Shoots at the far post. A special shot is the BLAZING STRIKE: flat, fast,
// on fire, and it drains the shooter's stamina to zero.
function tryShoot(world, powerMul, special) {
  const shooter = world.carrier;
  if (!shooter) return false;
  world.lastShooter = shooter;
  const goalX = attackGoalX(world, shooter.team);
  const jitter = special
    ? 0
    : (shooter.team === 'home' && world.humanActive)
      ? 0
      : Math.random() * 44 - 22;
  const aimY = Math.max(GOAL_TOP + 8, Math.min(GOAL_BOTTOM - 8,
    GOAL_CY - (shooter.y - PITCH_CY) * 0.45 + jitter));
  releaseBall(world, shooter);
  const dx = goalX - world.ball.x;
  const dy = aimY - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  if (special) {
    const speed = SHOT_SPEED * 1.9;
    world.ball.vx = ux * speed;
    world.ball.vy = uy * speed;
    const flight = Math.max(4, dist / speed);
    world.ball.vz = 6 / flight;
    world.ball.fire = true;
    shooter.stamina = 0;
    soundKick(1);
  } else {
    const power = Math.min(1.3, (0.85 + dist / 1200) * (powerMul || 1));
    const speed = SHOT_SPEED * power;
    world.ball.vx = ux * speed;
    world.ball.vy = uy * speed;
    const flight = Math.max(6, dist / speed);
    world.ball.vz = 30 / flight + 0.175 * flight;
    soundKick(power);
  }
  world.ball.z = 0.5;
  return true;
}

// Starts a sliding tackle by the controlled player toward the carrier.
// The lunge reaches up to 170px and lasts 15 frames.
function trySlideTackle(world) {
  const p = world.controlled;
  const c = world.carrier;
  if (!p || !c || c.team !== 'away') return false;
  if (p.slideT > 0 || p.downT > 0) return false;
  const dx = c.x - p.x;
  const dy = c.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 170 || d < 1) return false;
  const tx = c.x + c.vx * 4 - p.x;
  const ty = c.y + c.vy * 4 - p.y;
  const tl = Math.hypot(tx, ty) || 1;
  p.slideDirX = tx / tl;
  p.slideDirY = ty / tl;
  p.slideT = 15;
  return true;
}

// A sliding player wins the ball on contact with the carrier or with the
// ball itself: it pops loose in the slide direction.
function checkSlideContact(world) {
  const p = world.controlled;
  if (!p || p.slideT <= 0) return;
  const c = world.carrier;
  if (!c || c.team !== 'away') return;
  const dCarrier = Math.hypot(p.x - c.x, p.y - c.y);
  const dBall = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
  if (dCarrier >= PLAYER_R + BALL_R + 8 && dBall >= PLAYER_R + BALL_R + 10) return;
  c.hasBall = false;
  world.carrier = null;
  world.lastTouch = 'home';
  world.noCatch = c;
  world.noCatchUntil = world.frame + 10;
  world.ball.vx = p.slideDirX * 3.5;
  world.ball.vy = p.slideDirY * 3.5;
  world.ball.x = c.x + p.slideDirX * 30;
  world.ball.y = c.y + p.slideDirY * 30;
  world.ball.z = 0;
  world.ball.vz = 0;
  p.slideT = 0;
  p.downT = 8;
  soundKick(0.5);
}
