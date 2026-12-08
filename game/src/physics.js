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
      // The restart spot sits clearly inside the field, not on the
      // line: a taker restarting on the line could be stripped with
      // the ball popping straight back out at the same spot, looping
      // the throw-in forever.
      y: b.y < PITCH_CY ? top + 22 : bottom - 22,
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
  world.passFromGK = false;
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
  // The taker held the ball through the whole set-piece setup pause,
  // so credit him that time against the AI decision cooldown: he may
  // pass right away instead of being forced to dribble into trouble.
  taker.possFrames = 40;
  if (sp.type === 'throw') {
    // A throw-in restarts play by immediately playing the ball infield
    // to the best-placed teammate. Nobody is left standing at the line
    // holding the ball, so the restart cannot bounce straight back out
    // and re-trigger the same throw-in.
    tryPass(world, 0, PITCH_CY - taker.y);
  }
}

// Delivers a SENJA corner as a lofted cross toward the aimed point.
// The horizontal velocity compensates for ball friction so the ball
// covers the full distance in T frames, and vz is chosen so gravity
// brings the ball back to the ground at the same frame T: the cross
// arcs up over the box and drops onto the target. While the ball is
// high the possession gates ignore it; as it descends it becomes a
// normal loose ball for everyone to contest.
function deliverCorner(world, tx, ty) {
  const sp = world.setPiece;
  if (!sp) return;
  const taker = sp.taker;
  world.setPiece = null;
  world.setTimer = 0;
  world.cornerAim = null;
  if (taker) {
    taker.x = sp.x;
    taker.y = sp.y;
    clampToPitch(taker, 6);
  }
  const b = world.ball;
  b.x = sp.x;
  b.y = sp.y;
  b.z = 0;
  const dx = tx - sp.x;
  const dy = ty - sp.y;
  const dist = Math.hypot(dx, dy) || 1;
  let T = Math.round(dist / 8);
  if (T < 26) T = 26;
  if (T > 60) T = 60;
  const F = BALL_FRICTION;
  const k = (1 - F) / (1 - Math.pow(F, T));
  b.vx = dx * k;
  b.vy = dy * k;
  b.vz = BALL_GRAVITY * (T - 1) / 2;
  b.fire = false;
  world.carrier = null;
  world.passTarget = null;
  world.passFromGK = false;
  world.lastTouch = 'home';
  if (taker) startKick(world, taker, dx / dist, dy / dist);
  soundKick(0.8);
}

// Gives possession to a player and zeroes the ball.
function setCarrier(world, player) {
  if (world.carrier) world.carrier.hasBall = false;
  world.carrier = player;
  player.hasBall = true;
  player.possFrames = 0;
  player.kickTimer = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.z = 0;
  world.ball.fire = false;
  world.passTarget = null;
  world.passFromGK = false;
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
    // A player on the ground (sliding recovery or tackled stumble)
    // cannot pick the ball up.
    if (p.downT > 0) continue;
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
      // Too hot to catch: parry it back the way it came. Senja's keeper
      // clears it harder and wider so the rebound leaves the goalmouth
      // instead of dropping for a tap-in.
      const clearMul = p.team === 'home' ? 0.7 : 0.45;
      const clearWide = p.team === 'home' ? 7 : 4;
      b.vx = -b.vx * clearMul;
      b.vy = b.vy * 0.3 + (Math.random() * 2 - 1) * clearWide;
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
    // A player on the ground cannot strip the ball either.
    if (p.downT > 0) {
      p.tackleCount = 0;
      continue;
    }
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

// Distance from a point to a line segment, for judging how clear a
// passing lane is.
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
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
  const isGK = passer.role === 'GK';
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - passer.x;
    const dy = m.y - passer.y;
    const dist = Math.hypot(dx, dy) || 1;
    let score;
    if (isGK) {
      // Keeper distribution: pick the OPEN man on a CLEAR lane, not
      // simply the best aligned one. The old alignment-only choice
      // kept feeding the same midfielder while the nearest opponent
      // sprinted straight at the slowing ball and intercepted half
      // of all distributions.
      let openness = Infinity;
      let laneClear = Infinity;
      for (const f of world.players) {
        if (f.team === passer.team || f.role === 'GK') continue;
        const od = Math.hypot(f.x - m.x, f.y - m.y);
        if (od < openness) openness = od;
        const ld = distToSegment(f.x, f.y, passer.x, passer.y, m.x, m.y);
        if (ld < laneClear) laneClear = ld;
      }
      const forwardGain = (m.x - passer.x) * attackDirOf(world, passer.team);
      score = openness * 0.7 + laneClear * 0.9 - dist * 0.5 + forwardGain * 0.15;
    } else {
      const align = (dx / dist) * nx + (dy / dist) * ny;
      score = align * 2 - dist / 900;
    }
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  if (!best) return false;
  world.passTarget = best;
  world.passFromGK = isGK;
  passer.hasBall = false;
  world.carrier = null;
  world.lastTouch = passer.team;
  world.noCatch = passer;
  world.noCatchUntil = world.frame + 10;
  // Lead the receiver by where he will be when the ball arrives. A
  // keeper's long distribution is in flight far longer than the old
  // flat 6-frame lead assumed, so estimate its flight time from the
  // distance and the (friction-decaying) pass speed.
  let leadFrames = 6;
  if (isGK) {
    const rawDist = Math.hypot(best.x - world.ball.x, best.y - world.ball.y) || 1;
    const rawSpeed = Math.max(6.5, Math.min(PASS_SPEED, 4.5 + rawDist * 0.04));
    leadFrames = Math.min(45, rawDist / (rawSpeed * 0.72));
  }
  const leadX = best.x + best.vx * leadFrames;
  const leadY = best.y + best.vy * leadFrames;
  const dx = leadX - world.ball.x;
  const dy = leadY - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.max(6.5, Math.min(PASS_SPEED, 4.5 + dist * 0.04));
  world.ball.vx = (dx / dist) * speed;
  world.ball.vy = (dy / dist) * speed;
  world.ball.z = 0;
  world.ball.vz = 0;
  startKick(world, passer, dx / dist, dy / dist);
  soundPass();
  return true;
}

// Kick animation length in frames: at the first frame the kicking
// leg is fully extended onto the ball (contact), then it swings
// through and blends back into the normal run/idle cycle.
const KICK_ANIM_FRAMES = 9;
// The boot aims a little below the ball's centre point, so the leg
// angles slightly downward and strikes the lower-centre of the ball.
const KICK_FOOT_DROP = 8;
// A fire shot's flame is rooted at the SOLE of the kicking boot, not
// at the ball's centre: the stored origin sits this far below the
// release point and this far back toward the shooter along the kick
// direction. render.js anchors the trail's root tongue exactly on
// the stored origin, so these offsets are where the fire appears.
const FIRE_SOLE_DROP = 10;
const FIRE_SOLE_BACK = 6;

// Stores the flame origin for a fire shot at the sole of the boot
// that struck the ball. Purely visual, like startKick.
function setFireOrigin(world, ux, uy) {
  world.ball.fireFromX = world.ball.x - ux * FIRE_SOLE_BACK;
  world.ball.fireFromY = world.ball.y - uy * FIRE_SOLE_BACK + FIRE_SOLE_DROP;
}

// Starts the kicker's kick animation at the exact release frame and
// remembers where the ball left the boot, so render.js can aim the
// leg at that point and root the fire trail there. Purely visual:
// it never touches ball speed, direction or timing.
function startKick(world, p, ux, uy) {
  if (!p) return;
  p.kickAnimT = KICK_ANIM_FRAMES;
  p.kickDirX = ux;
  p.kickDirY = uy;
  p.kickBallX = world.ball.x;
  p.kickBallY = world.ball.y;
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
    // The flame trail is rooted at the sole of the boot: render.js
    // anchors its root tongue on this stored origin.
    setFireOrigin(world, ux, uy);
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
  startKick(world, shooter, ux, uy);
  world.ball.z = 0.5;
  return true;
}

// Starts a sliding tackle by the controlled player toward the carrier.
// The lunge reaches up to 205px and lasts 18 frames.
function trySlideTackle(world) {
  const p = world.controlled;
  const c = world.carrier;
  if (!p || !c || c.team !== 'away') return false;
  if (p.slideT > 0 || p.downT > 0) return false;
  const dx = c.x - p.x;
  const dy = c.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 205 || d < 1) return false;
  const tx = c.x + c.vx * 4 - p.x;
  const ty = c.y + c.vy * 4 - p.y;
  const tl = Math.hypot(tx, ty) || 1;
  p.slideDirX = tx / tl;
  p.slideDirY = ty / tl;
  p.slideT = 18;
  return true;
}

// A sliding player wins the ball on contact with the carrier or with the
// ball itself. The ball pops out on the SLIDER's side of the carrier,
// rolling back toward him, and the slider keeps his remaining slide
// momentum so he can run onto it. The tackled carrier stumbles (downT)
// and is barred from re-collecting for about 30 frames: previously the
// ball popped forward past him, the slider stopped dead, and the same
// carrier simply picked his own ball back up ~10 frames later.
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
  world.noCatchUntil = world.frame + 32;
  c.downT = 25;
  c.tackleCount = 0;
  world.ball.vx = -p.slideDirX * 4.2;
  world.ball.vy = -p.slideDirY * 4.2;
  world.ball.x = c.x - p.slideDirX * 30;
  world.ball.y = c.y - p.slideDirY * 30;
  world.ball.z = 0;
  world.ball.vz = 0;
  soundKick(0.5);
}
