// Sunset Strikers - all drawing. The pitch sits low so the sunset sky
// and stands band (HUD_H..HUD_H+STAND_H, about 25% of the screen) stays
// visible in every scene. A gentle broadcast zoom follows the ball, but
// only inside the field layer; HUD, menus and banners are never zoomed.

// --- Perspective projection -------------------------------------------
var CAM_EXP = 1.75;

function halfScaleAt(s) { return 0.82 + 0.18 * s; }
function figureScaleAt(s) { return 0.8 + 0.38 * s; }

function project(x, y) {
  var s = (y - PITCH.y) / PITCH.h;
  return {
    x: CANVAS_W / 2 + (x - PITCH_CX) * halfScaleAt(s),
    y: VIEW_TOP + Math.pow(s, CAM_EXP) * (VIEW_BOTTOM - VIEW_TOP),
    s: s
  };
}

// Path helpers: the *Path functions only build paths in pitch space.
function viewLinePath(ctx, x1, y1, x2, y2) {
  var a = project(x1, y1), b = project(x2, y2);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
}
function viewPolyPath(ctx, pts) {
  ctx.beginPath();
  for (var i = 0; i < pts.length; i++) {
    var p = project(pts[i][0], pts[i][1]);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}
function disc(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
}
function seg(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function clampNum(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

// --- Precomputed scenery (deterministic) -------------------------------
var CROWD_DOTS = (function () {
  var rng = mulberry32(20261207), dots = [];
  for (var i = 0; i < 280; i++) {
    dots.push({
      x: rng() * CANVAS_W,
      y: 168 + rng() * 28,
      c: CROWD_COLORS[Math.floor(rng() * 10) % 10],
      ph: rng() * 6.283
    });
  }
  return dots;
})();
var HOUSES = (function () {
  var rng = mulberry32(99), houses = [], x = 0;
  while (x < CANVAS_W) {
    var w = 44 + rng() * 46;
    houses.push({ x: x, w: w, h: 16 + rng() * 18, rh: 6 + rng() * 6 });
    x += w + 2 + rng() * 8;
  }
  return houses;
})();

// --- Sky, stands, boards, pitch, goals ---------------------------------
function drawStands(ctx, world) {
  var grad = ctx.createLinearGradient(0, HUD_H, 0, HUD_H + STAND_H);
  grad.addColorStop(0, '#2e1a5e');
  grad.addColorStop(0.55, '#8e3b6e');
  grad.addColorStop(1, '#ff8c42');
  ctx.fillStyle = grad;
  ctx.fillRect(0, HUD_H, CANVAS_W, STAND_H);

  // Sun, low over the rooftops.
  ctx.fillStyle = 'rgba(255,180,80,0.25)';
  disc(ctx, 1052, 108, 46);
  ctx.fillStyle = '#ffd98a';
  disc(ctx, 1052, 108, 20);

  // Village rooftop silhouettes along the bottom of the band.
  ctx.fillStyle = '#241430';
  for (var i = 0; i < HOUSES.length; i++) {
    var h = HOUSES[i], base = HUD_H + STAND_H;
    ctx.fillRect(h.x, base - h.h, h.w, h.h);
    ctx.beginPath();
    ctx.moveTo(h.x - 2, base - h.h);
    ctx.lineTo(h.x + h.w / 2, base - h.h - h.rh);
    ctx.lineTo(h.x + h.w + 2, base - h.h);
    ctx.closePath(); ctx.fill();
  }
  // A small dome with a minaret near x 300.
  ctx.fillRect(288, 180, 48, 20);
  ctx.beginPath(); ctx.arc(312, 180, 12, Math.PI, 0); ctx.fill();
  ctx.fillRect(335.5, 170, 3, 30);
  disc(ctx, 337, 167, 2.5);

  // Floodlights.
  var poles = [118, 1162];
  for (var j = 0; j < poles.length; j++) {
    var px = poles[j];
    ctx.strokeStyle = '#1c1030'; ctx.lineWidth = 3;
    seg(ctx, px, 200, px, 70);
    ctx.fillStyle = 'rgba(255,240,180,0.18)';
    disc(ctx, px, 66, 18);
    ctx.strokeStyle = '#1c1030'; ctx.lineWidth = 2;
    seg(ctx, px - 16, 66, px + 16, 66);
    ctx.fillStyle = '#fff6c9';
    disc(ctx, px - 12, 66, 2.4); disc(ctx, px - 4, 66, 2.4);
    disc(ctx, px + 4, 66, 2.4); disc(ctx, px + 12, 66, 2.4);
  }

  // Crowd in the lower strip, bouncing while a goal is celebrated.
  for (var k = 0; k < CROWD_DOTS.length; k++) {
    var d = CROWD_DOTS[k];
    var bounce = world.state === 'goal' ? Math.abs(Math.sin(world.crowdPhase * 6 + d.ph)) * 3 : 0;
    ctx.fillStyle = d.c;
    disc(ctx, d.x, d.y - bounce, 1.7);
  }

  // Stand label pill.
  roundRect(ctx, 8, 179, 108, 20, 10);
  ctx.fillStyle = 'rgba(16,10,32,0.55)'; ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 11px Arial'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(HOME_TEAM.short + ' STAND', 16, 189);
}

function drawBoards(ctx, world) {
  var w = CANVAS_W / 3;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (var i = 0; i < 3; i++) {
    var x = i * w;
    ctx.fillStyle = '#14263f';
    ctx.fillRect(x, PITCH.y - 24, w, 24);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x, PITCH.y - 24, w, 3);
    ctx.font = 'bold 15px Arial';
    ctx.fillText('SUNSET STRIKERS', x + w / 2, PITCH.y - 12);
  }
}

function drawPitch(ctx, world) {
  var i, pts;
  for (i = 0; i < 12; i++) {
    var x0 = PITCH.x + i * PITCH.w / 12, x1 = PITCH.x + (i + 1) * PITCH.w / 12;
    viewPolyPath(ctx, [[x0, PITCH.y], [x1, PITCH.y], [x1, PITCH.y + PITCH.h], [x0, PITCH.y + PITCH.h]]);
    ctx.fillStyle = i % 2 ? '#358f35' : '#3da33d';
    ctx.fill();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  viewPolyPath(ctx, [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x + PITCH.w, PITCH.y + PITCH.h], [PITCH.x, PITCH.y + PITCH.h]]);
  ctx.stroke();
  viewLinePath(ctx, PITCH_CX, PITCH.y, PITCH_CX, PITCH.y + PITCH.h);
  ctx.stroke();

  pts = [];
  for (i = 0; i <= 44; i++) {
    var a = i / 44 * 6.2832;
    pts.push([PITCH_CX + Math.cos(a) * 78, PITCH_CY + Math.sin(a) * 78]);
  }
  viewPolyPath(ctx, pts);
  ctx.stroke();
  var c = project(PITCH_CX, PITCH_CY);
  ctx.fillStyle = '#ffffff';
  disc(ctx, c.x, c.y, 3);

  // Penalty and six-yard boxes at both ends.
  ctx.lineWidth = 2;
  viewPolyPath(ctx, [[PITCH.x, GOAL_CY - 146], [PITCH.x + 168, GOAL_CY - 146], [PITCH.x + 168, GOAL_CY + 146], [PITCH.x, GOAL_CY + 146]]);
  ctx.stroke();
  viewPolyPath(ctx, [[PITCH.x + PITCH.w, GOAL_CY - 146], [PITCH.x + PITCH.w - 168, GOAL_CY - 146], [PITCH.x + PITCH.w - 168, GOAL_CY + 146], [PITCH.x + PITCH.w, GOAL_CY + 146]]);
  ctx.stroke();
  viewPolyPath(ctx, [[PITCH.x, GOAL_CY - 71], [PITCH.x + 64, GOAL_CY - 71], [PITCH.x + 64, GOAL_CY + 71], [PITCH.x, GOAL_CY + 71]]);
  ctx.stroke();
  viewPolyPath(ctx, [[PITCH.x + PITCH.w, GOAL_CY - 71], [PITCH.x + PITCH.w - 64, GOAL_CY - 71], [PITCH.x + PITCH.w - 64, GOAL_CY + 71], [PITCH.x + PITCH.w, GOAL_CY + 71]]);
  ctx.stroke();

  var sp1 = project(PITCH.x + 100, GOAL_CY), sp2 = project(PITCH.x + PITCH.w - 100, GOAL_CY);
  disc(ctx, sp1.x, sp1.y, 3);
  disc(ctx, sp2.x, sp2.y, 3);

  // Corner arcs.
  var corners = [
    [PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, Math.PI * 1.5]
  ];
  for (i = 0; i < 4; i++) {
    pts = [];
    for (var j = 0; j <= 8; j++) {
      var ca = corners[i][2] + j / 8 * Math.PI / 2;
      pts.push([corners[i][0] + Math.cos(ca) * 15, corners[i][1] + Math.sin(ca) * 15]);
    }
    ctx.beginPath();
    for (var q = 0; q < pts.length; q++) {
      var pp = project(pts[q][0], pts[q][1]);
      if (q === 0) ctx.moveTo(pp.x, pp.y); else ctx.lineTo(pp.x, pp.y);
    }
    ctx.stroke();
  }

  // Warm dusk light over the grass.
  var grad = ctx.createLinearGradient(0, VIEW_TOP, 0, VIEW_BOTTOM);
  grad.addColorStop(0, 'rgba(255,140,50,0.10)');
  grad.addColorStop(1, 'rgba(30,0,60,0.12)');
  viewPolyPath(ctx, [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x + PITCH.w, PITCH.y + PITCH.h], [PITCH.x, PITCH.y + PITCH.h]]);
  ctx.fillStyle = grad;
  ctx.fill();
}

function drawGoals(ctx, world) {
  var sides = [-1, 1];
  for (var i = 0; i < 2; i++) {
    var side = sides[i];
    var lineX = side < 0 ? PITCH.x : PITCH.x + PITCH.w;
    var outerX = lineX + side * GOAL_DEPTH;
    var nT = project(lineX, GOAL_TOP), nB = project(lineX, GOAL_BOTTOM);
    var fT = project(outerX, GOAL_TOP + 14), fB = project(outerX, GOAL_BOTTOM - 14);
    fT.y -= 30; fB.y -= 30;

    ctx.beginPath();
    ctx.moveTo(nT.x, nT.y); ctx.lineTo(fT.x, fT.y); ctx.lineTo(fB.x, fB.y); ctx.lineTo(nB.x, nB.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
    var t;
    for (t = 0.33; t < 1; t += 0.33) {
      seg(ctx, nT.x + (fT.x - nT.x) * t, nT.y + (fT.y - nT.y) * t, nB.x + (fB.x - nB.x) * t, nB.y + (fB.y - nB.y) * t);
      seg(ctx, nT.x + (nB.x - nT.x) * t, nT.y + (nB.y - nT.y) * t, fT.x + (fB.x - fT.x) * t, fT.y + (fB.y - fT.y) * t);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(nT.x, nT.y); ctx.lineTo(fT.x, fT.y); ctx.lineTo(fB.x, fB.y); ctx.lineTo(nB.x, nB.y);
    ctx.closePath(); ctx.stroke();
    // The post on the goal line, with caps.
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    seg(ctx, nT.x, nT.y, nB.x, nB.y);
    ctx.fillStyle = '#ffffff';
    disc(ctx, nT.x, nT.y, 3);
    disc(ctx, nB.x, nB.y, 3);
  }

  // Big net bulge while the ball sits in the net after a goal.
  if (world.state === 'goal') {
    var ball = world.ball;
    var inLeft = ball.x < PITCH.x + GOAL_DEPTH + 20 && ball.x > PITCH.x - GOAL_DEPTH - 16;
    var inRight = ball.x > PITCH.x + PITCH.w - GOAL_DEPTH - 20 && ball.x < PITCH.x + PITCH.w + GOAL_DEPTH + 16;
    var inY = ball.y > GOAL_TOP - 12 && ball.y < GOAL_BOTTOM + 12;
    if ((inLeft || inRight) && inY) {
      var bp = project(ball.x, ball.y);
      var push = inLeft ? -18 : 18;
      var ex = bp.x + push, ey = bp.y;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(ex, ey, 26, 38, 0, 0, 6.2832); ctx.stroke();
      var lineX2 = inLeft ? PITCH.x : PITCH.x + PITCH.w;
      for (var s2 = 0; s2 <= 5; s2++) {
        var tt = s2 / 5;
        var gp = project(lineX2, GOAL_TOP + tt * (GOAL_BOTTOM - GOAL_TOP));
        seg(ctx, gp.x, gp.y, ex + push * 0.4, ey + (tt - 0.5) * 44);
      }
    }
  }
}

// --- Figures -------------------------------------------------------------
function kitFor(world, p) {
  if (p === world.players[0]) return GK_KIT.home;
  if (p === world.players[4]) return GK_KIT.away;
  return p.team === 'away' ? AWAY_TEAM : HOME_TEAM;
}

// Chibi figure in unit space, scaled by f. Running players stride with
// swinging arms; armsUp overrides the arms for celebrations.
function drawFigure(ctx, x, y, f, kit, p, frame, armsUp) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, f);
  ctx.lineCap = 'round';
  var fx = p.vx > 0.4 ? 1.6 : p.vx < -0.4 ? -1.6 : 0;
  var isGk = (kit === GK_KIT.home || kit === GK_KIT.away);
  var handFill = isGk ? '#ffffff' : '#f2c79b';
  var handR = isGk ? 3.6 : 2.6;
  var speed = Math.hypot(p.vx || 0, p.vy || 0);
  var running = (p.stamina !== undefined) && speed > 1.2 && !(p.slideT > 0) && !(p.diveT > 0);
  var stride = running ? Math.sin(frame * 0.35 + p.number * 1.7) * 8 : 0;
  var swing = running ? 0 : Math.sin(frame * 0.15 + p.number * 1.7) * 1.2;

  var lf, rf;
  if (running) { lf = { x: -4 + stride, y: 15 }; rf = { x: 4 - stride, y: 15 }; }
  else { lf = { x: -4 + swing, y: 14 }; rf = { x: 4 - swing, y: 14 }; }
  ctx.strokeStyle = '#26262b'; ctx.lineWidth = 4.5;
  seg(ctx, -4, 2, lf.x, lf.y);
  seg(ctx, 4, 2, rf.x, rf.y);
  ctx.fillStyle = '#17171b';
  roundRect(ctx, lf.x - 3.5, lf.y - 2, 7, 4, 2); ctx.fill();
  roundRect(ctx, rf.x - 3.5, rf.y - 2, 7, 4, 2); ctx.fill();

  var lh, rh;
  if (armsUp) { lh = { x: -13, y: -16 }; rh = { x: 13, y: -16 }; }
  else if (running) {
    lh = { x: -10 - stride * 0.6, y: 2 + (stride > 0 ? 2 : -1) };
    rh = { x: 10 + stride * 0.6, y: 2 + (stride > 0 ? -1 : 2) };
  } else { lh = { x: -11, y: 5 + swing * 0.5 }; rh = { x: 11, y: 5 - swing * 0.5 }; }
  ctx.strokeStyle = kit.color; ctx.lineWidth = 4;
  seg(ctx, -8, -6, lh.x, lh.y);
  seg(ctx, 8, -6, rh.x, rh.y);

  ctx.fillStyle = kit.dark;
  ctx.fillRect(-8, 0, 16, 7);
  roundRect(ctx, -9, -9, 18, 12, 5);
  ctx.fillStyle = kit.color; ctx.fill();
  ctx.strokeStyle = kit.dark; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), 0, -3);

  ctx.fillStyle = handFill;
  disc(ctx, lh.x, lh.y, handR);
  disc(ctx, rh.x, rh.y, handR);

  ctx.fillStyle = HAIR_COLORS[p.number % HAIR_COLORS.length];
  disc(ctx, fx, -18.5, 10);
  ctx.fillStyle = '#f2c79b';
  disc(ctx, fx, -15.9, 8.8);
  ctx.fillStyle = '#26262b';
  disc(ctx, fx - 3, -15.6, 1.15);
  disc(ctx, fx + 3, -15.6, 1.15);
  ctx.restore();
}

function drawSeatedFigure(ctx, x, y, f, kit, p) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, f);
  roundRect(ctx, -8, -6, 16, 11, 5);
  ctx.fillStyle = kit.color; ctx.fill();
  ctx.strokeStyle = kit.dark; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 7px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), 0, 0);
  ctx.fillStyle = HAIR_COLORS[p.number % HAIR_COLORS.length];
  disc(ctx, 0, -12.5, 8);
  ctx.fillStyle = '#f2c79b';
  disc(ctx, 0, -10.2, 6.8);
  ctx.fillStyle = '#26262b';
  disc(ctx, -2.4, -10.2, 0.9);
  disc(ctx, 2.4, -10.2, 0.9);
  ctx.restore();
}

function drawBench(ctx, x, y, teamObj, numbers) {
  roundRect(ctx, x, y, 150, 18, 9);
  ctx.fillStyle = teamObj.color; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(teamObj.short, x + 75, y + 9);
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(x + 4, y + 24, 142, 8);
  for (var i = 0; i < 3; i++) {
    drawSeatedFigure(ctx, x + 28 + i * 47, y + 21, 0.85, teamObj, { vx: 0, number: numbers[i] });
  }
}

function drawBenches(ctx, world) {
  drawBench(ctx, 96, BENCH_Y, HOME_TEAM, [5, 7, 11]);
  drawBench(ctx, 1034, BENCH_Y, AWAY_TEAM, [3, 8, 12]);
}

function drawRadar(ctx, world) {
  roundRect(ctx, 552, 722, 176, 66, 8);
  ctx.fillStyle = 'rgba(8,16,28,0.8)'; ctx.fill();
  ctx.strokeStyle = '#3a5a7d'; ctx.lineWidth = 1; ctx.stroke();
  var ix = 560, iy = 730, iw = 160, ih = 50;
  ctx.strokeStyle = '#5a7a9d';
  ctx.strokeRect(ix, iy, iw, ih);
  seg(ctx, ix + iw / 2, iy, ix + iw / 2, iy + ih);
  for (var i = 0; i < world.players.length; i++) {
    var p = world.players[i];
    ctx.fillStyle = kitFor(world, p).color;
    disc(ctx, ix + (p.x - PITCH.x) / PITCH.w * iw, iy + (p.y - PITCH.y) / PITCH.h * ih, 2.5);
  }
  ctx.fillStyle = '#ffffff';
  disc(ctx, ix + (world.ball.x - PITCH.x) / PITCH.w * iw, iy + (world.ball.y - PITCH.y) / PITCH.h * ih, 2);
}

// --- Players and ball ------------------------------------------------------
function drawPlayer(ctx, world, p) {
  var a = project(p.x, p.y);
  var f = figureScaleAt(a.s) * FIGURE_BOOST;
  var celebrant = world.state === 'goal' && world.lastScorerName && p.name === world.lastScorerName;
  if (celebrant) f *= 1.35;
  var kit = kitFor(world, p);

  // Long dusk shadow, stretched down-left.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(a.x - 7 * f, a.y + 21 * f, 17 * f, 5 * f, 0, 0, 6.2832); ctx.fill();

  if (p === world.controlled && world.state === 'play') {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(a.x, a.y + 21 * f, 17 * f, 6.5 * f, 0, 0, 6.2832); ctx.stroke();
  }

  // Dust kicked up behind a sliding player.
  if (p.slideT > 0) {
    for (var i = 0; i < 4; i++) {
      ctx.fillStyle = 'rgba(198,180,152,' + (0.42 - i * 0.08) + ')';
      disc(ctx, a.x - p.slideDirX * (12 + i * 8) * f, a.y + (15 - i * 2) * f, (4 + i * 2) * f);
    }
  }

  var hopY = celebrant ? -(3 + Math.sin(world.frame * 0.3) * 2) : 0;
  ctx.save();
  ctx.translate(a.x, a.y + hopY);
  var speed = Math.hypot(p.vx, p.vy);
  if (p.diveT > 0) ctx.rotate(p.team === 'home' ? 0.9 : -0.9);
  else if (p.slideT > 0 || p.downT > 0) { ctx.rotate(p.slideDirX >= 0 ? 1.15 : -1.15); ctx.translate(0, 6); }
  else if (speed > 0.5) ctx.rotate(clampNum(p.vx * 0.04, -0.35, 0.35));
  drawFigure(ctx, 0, 0, f, kit, p, world.frame, !!celebrant);
  ctx.restore();

  // Marker, name and charge bar for the controlled player (play only).
  if (p === world.controlled && world.state === 'play') {
    var bob = Math.sin(world.frame * 0.09 + p.number * 1.3) * 2;
    var my = a.y - 42 * f + bob;
    ctx.beginPath();
    ctx.moveTo(a.x - 6 * f, my - 5 * f);
    ctx.lineTo(a.x + 6 * f, my - 5 * f);
    ctx.lineTo(a.x, my + 3 * f);
    ctx.closePath();
    ctx.fillStyle = '#ffd23f'; ctx.fill();
    ctx.strokeStyle = '#111111'; ctx.lineWidth = 1; ctx.stroke();

    var distGoal = Math.hypot(p.x - attackGoalX(world, 'home'), p.y - GOAL_CY);
    var ultiReady = world.charging && world.charge >= 0.9 && p.stamina >= 90 && distGoal > 280;
    ctx.font = 'bold ' + Math.max(11, Math.round(13 * f)) + 'px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#111111'; ctx.lineWidth = 3;
    ctx.strokeText(p.name, a.x, my - 10 * f);
    ctx.fillStyle = ultiReady ? '#ffb020' : '#ffffff';
    ctx.fillText(p.name, a.x, my - 10 * f);

    if (world.charge > 0) {
      var w = 58 * f, bx = a.x - w / 2, by = a.y - 62 * f;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(bx, by, w, 8);
      var frac = clampNum(world.charge, 0, 1);
      ctx.fillStyle = ultiReady ? '#ff7b00' : frac < 0.5 ? '#7be382' : frac < 0.85 ? '#ffd23f' : '#ff5a4d';
      ctx.fillRect(bx, by, w * frac, 8);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, w, 8);
    }
  }
}

function drawBall(ctx, world) {
  var ball = world.ball;
  var a = project(ball.x, ball.y);
  var f = (0.8 + 0.35 * a.s) * 1.6;
  var groundR = (BALL_R + ball.z * 0.14) * f;
  var cx = a.x, cy = a.y - ball.z * f * 0.8;

  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(a.x - 5 * f, a.y + 13 * f, groundR * 0.95, groundR * 0.34, 0, 0, 6.2832); ctx.fill();

  if (ball.fire) {
    ctx.fillStyle = 'rgba(255,120,0,0.30)';
    disc(ctx, cx, cy, groundR * 2.3);
    // Nine flame tongues trailing back along the line of travel.
    var dl = Math.hypot(ball.vx, ball.vy);
    var dirX = dl > 0.01 ? ball.vx / dl : -1;
    var dirY = dl > 0.01 ? ball.vy / dl : 0;
    var ahead = project(ball.x + dirX * 10, ball.y + dirY * 10);
    var ang = Math.atan2(ahead.y - a.y, ahead.x - a.x);
    for (var i = 0; i < 9; i++) {
      var t = i / 8;
      var dist = 16 + t * 160;
      var base = project(ball.x - dirX * dist, ball.y - dirY * dist);
      var k = f * (1 - t * 0.5);
      var len = 30 * k, wid = 7 * k;
      ctx.save();
      ctx.translate(base.x, base.y);
      ctx.rotate(ang + Math.PI);
      ctx.globalAlpha = 0.9 - t * 0.5;
      ctx.fillStyle = t < 0.33 ? '#fff3b0' : t < 0.66 ? '#ffb020' : '#ff7b00';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.5, -wid, len, 0);
      ctx.quadraticCurveTo(len * 0.5, wid, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.beginPath(); ctx.arc(cx, cy, groundR, 0, 6.2832);
  ctx.fillStyle = ball.fire ? '#fff3b0' : '#ffffff'; ctx.fill();
  ctx.strokeStyle = '#222222'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#222222';
  disc(ctx, cx, cy, groundR * 0.36);
}

function drawConfetti(ctx, world) {
  if (world.state !== 'goal' && world.state !== 'end') return;
  var rng = mulberry32(777);
  for (var i = 0; i < 90; i++) {
    var rx = rng(), ry = rng(), rs = rng(), rc = rng();
    var x = rx * CANVAS_W;
    var y = ((ry * CANVAS_H + world.frame * (1 + rs * 1.6)) % (CANVAS_H + 40)) - 20;
    var size = 4 + rs * 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(world.frame * 0.05 + rx * 6.283);
    ctx.fillStyle = CROWD_COLORS[Math.floor(rc * 10) % 10];
    ctx.fillRect(-size / 2, -size / 4, size, size / 2);
    ctx.restore();
  }
}

// --- HUD, banners, menus ---------------------------------------------------
function formatClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  var m = Math.floor(sec / 60), s = sec % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

function drawScoreboard(ctx, world) {
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '20px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SUNSET STRIKERS', 18, 24);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 11px Arial';
  ctx.fillText(world.state === 'half' ? 'HALF TIME' : 'HALF ' + world.half + ' OF 2', 18, 49);

  roundRect(ctx, 405, 8, 470, 48, 10);
  ctx.fillStyle = '#1c2f47'; ctx.fill();
  ctx.strokeStyle = '#3a5a7d'; ctx.lineWidth = 1; ctx.stroke();
  ctx.font = 'bold 32px Arial';
  ctx.textAlign = 'center';
  ctx.fillStyle = HOME_TEAM.light;
  ctx.fillText(HOME_TEAM.short, 483, 32);
  ctx.fillStyle = AWAY_TEAM.light;
  ctx.fillText(AWAY_TEAM.short, 797, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(world.homeScore + ' - ' + world.awayScore, 640, 32);

  roundRect(ctx, 1130, 8, 132, 48, 10);
  ctx.fillStyle = '#101c2e'; ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 32px "Courier New", monospace';
  ctx.fillText(formatClock(world.clock), 1196, 32);
}

function drawPanel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(10,20,34,0.94)'; ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2; ctx.stroke();
}

function drawControlsPopup(ctx, world) {
  ctx.fillStyle = 'rgba(6,10,18,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawPanel(ctx, 320, 260, 640, 340);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '30px "Arial Black", Arial, sans-serif';
  ctx.fillText('CONTROLS', 640, 302);
  var rows = [
    ['Move', 'WASD / ARROWS'],
    ['Pass, or sliding tackle on defense', 'SPACE'],
    ['Shoot: hold to charge, release', 'X'],
    ['Sprint, drains stamina', 'SHIFT'],
    ['Pass toward the click', 'CLICK'],
    ['Open / close this list', 'H'],
    ['Play again after FULL TIME', 'R']
  ];
  for (var i = 0; i < rows.length; i++) {
    var rowY = 336 + i * 27;
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(rows[i][0], 356, rowY);
    roundRect(ctx, 754, rowY - 13, 170, 26, 7);
    ctx.fillStyle = '#14263f'; ctx.fill();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(rows[i][1], 839, rowY);
  }
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '14px Arial';
  ctx.fillText('Difficulty and match length are set on the start menu - teams swap sides at half time', 640, 537);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('CLICK ANYWHERE TO CLOSE', 640, 565);
}

function drawSetPieceBanner(ctx, world) {
  var sp = world.setPiece;
  if (!sp) return;
  var label = sp.type === 'corner' ? 'CORNER KICK' : (sp.type && sp.type.indexOf('goal') >= 0) ? 'GOAL KICK' : 'THROW-IN';
  var teamObj = sp.team === 'away' ? AWAY_TEAM : HOME_TEAM;
  roundRect(ctx, 450, 700, 380, 36, 18);
  ctx.fillStyle = 'rgba(8,16,28,0.85)'; ctx.fill();
  ctx.strokeStyle = teamObj.color; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label + ' - ' + teamObj.short, 640, 719);
}

// The goal banner lives up in the sky band, clear of the action.
function drawGoalBanner(ctx, world) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '108px "Arial Black", Arial, sans-serif';
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 12;
  ctx.strokeText('GOAL!', 640, 148);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('GOAL!', 640, 148);
  var line = world.lastScorerName
    ? world.lastScorerName + ' SCORES!'
    : (world.goalScorer === 'away' ? AWAY_TEAM : HOME_TEAM).name + ' SCORE!';
  ctx.font = 'bold 28px Arial';
  ctx.lineWidth = 6;
  ctx.strokeText(line, 640, 216);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(line, 640, 216);
}

function drawMoveFx(ctx, world) {
  var fx = world.moveFx;
  if (!fx) return;
  ctx.fillStyle = 'rgba(6,10,18,0.45)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  var anchor = world.carrier || world.controlled || world.players[3];
  var pos = project(anchor.x, anchor.y);
  var grad = ctx.createRadialGradient(pos.x, pos.y, 8, pos.x, pos.y, 100);
  grad.addColorStop(0, 'rgba(255,120,0,0.38)');
  grad.addColorStop(1, 'rgba(255,120,0,0)');
  ctx.fillStyle = grad;
  disc(ctx, pos.x, pos.y, 100);
  ctx.fillStyle = '#ffcf5e';
  ctx.globalAlpha = 0.85;
  for (var i = 0; i < 10; i++) {
    var ex = pos.x + Math.sin(i * 2.7 + world.frame * 0.05) * (26 + (i * 31) % 48);
    var ey = pos.y + 16 - ((world.frame * 1.6 + i * 27) % 88);
    disc(ctx, ex, ey, 2.5);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 8;
  ctx.font = '44px "Arial Black", Arial, sans-serif';
  ctx.strokeText(fx.name || '', 640, 300);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(fx.name || '', 640, 300);
  ctx.font = '54px "Arial Black", Arial, sans-serif';
  ctx.strokeText('BLAZING STRIKE!', 640, 368);
  ctx.fillStyle = '#ff7b00';
  ctx.fillText('BLAZING STRIKE!', 640, 368);
  ctx.font = '16px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('an unstoppable fire shot', 640, 404);
}

// --- Start menu --------------------------------------------------------------
function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

function menuLayout() {
  return {
    main: { x: 470, y: 404, w: 340, h: 52 },
    nameHome: { x: 340, y: 492, w: 260, h: 36 },
    nameAway: { x: 680, y: 492, w: 260, h: 36 },
    diff: [
      { x: 394, y: 556, w: 156, h: 34, value: 'mudah', label: 'EASY' },
      { x: 562, y: 556, w: 156, h: 34, value: 'normal', label: 'NORMAL' },
      { x: 730, y: 556, w: 156, h: 34, value: 'sulit', label: 'HARD' }
    ],
    dur: [
      { x: 423, y: 614, w: 210, h: 34, value: 90, label: '2 x 1.5 MIN' },
      { x: 647, y: 614, w: 210, h: 34, value: 180, label: '2 x 3 MIN' }
    ],
    tombol: { x: 520, y: 660, w: 240, h: 34 }
  };
}

function menuHit(x, y) {
  var L = menuLayout(), i;
  if (inRect(x, y, L.main)) return { type: 'main' };
  if (inRect(x, y, L.nameHome)) return { type: 'name', team: 'home' };
  if (inRect(x, y, L.nameAway)) return { type: 'name', team: 'away' };
  for (i = 0; i < L.diff.length; i++) if (inRect(x, y, L.diff[i])) return { type: 'diff', value: L.diff[i].value };
  for (i = 0; i < L.dur.length; i++) if (inRect(x, y, L.dur[i])) return { type: 'dur', value: L.dur[i].value };
  if (inRect(x, y, L.tombol)) return { type: 'tombol' };
  return null;
}

function drawChip(ctx, rect, label, selected, ring) {
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
  ctx.fillStyle = selected ? '#f2c14e' : '#14263f';
  ctx.fill();
  if (!selected) { ctx.strokeStyle = '#3d5a80'; ctx.lineWidth = 1.5; ctx.stroke(); }
  if (ring) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); }
  ctx.fillStyle = selected ? '#14263f' : '#cfe0f2';
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
}

function drawNameField(ctx, world, rect, teamObj, teamKey) {
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
  ctx.fillStyle = 'rgba(13,24,40,0.92)';
  ctx.fill();
  var editing = world.editingName === teamKey;
  var focused = (teamKey === 'home' && world.menuFocus === 1) || (teamKey === 'away' && world.menuFocus === 2);
  if (editing) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.5; }
  else if (focused) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; }
  else { ctx.strokeStyle = '#3d5a80'; ctx.lineWidth = 1.5; }
  ctx.stroke();
  ctx.fillStyle = teamObj.light;
  ctx.font = 'bold 17px Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(editing ? world.nameBuffer + '|' : teamObj.name, rect.x + rect.w / 2, rect.y + rect.h / 2);
}

function drawStart(ctx, world) {
  viewPolyPath(ctx, [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x + PITCH.w, PITCH.y + PITCH.h], [PITCH.x, PITCH.y + PITCH.h]]);
  ctx.fillStyle = 'rgba(8,16,28,0.45)';
  ctx.fill();
  drawPanel(ctx, 280, 214, 720, 556);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '46px "Arial Black", Arial, sans-serif';
  ctx.fillText('SUNSET STRIKERS', 640, 262);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px Arial';
  ctx.fillText('Village football at sunset', 640, 292);

  // Two captains face off above the PLAY button.
  drawFigure(ctx, 415, 372, 2.6, HOME_TEAM, { vx: 1, number: world.players[3].number }, world.frame, false);
  drawFigure(ctx, 865, 372, 2.6, AWAY_TEAM, { vx: -1, number: world.players[7].number }, world.frame, false);
  ctx.beginPath(); ctx.arc(640, 388, 14, 0, 6.2832);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.strokeStyle = '#222222'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#222222';
  disc(ctx, 640, 388, 5);

  var L = menuLayout(), i;
  roundRect(ctx, L.main.x, L.main.y, L.main.w, L.main.h, 12);
  ctx.fillStyle = '#f2c14e'; ctx.fill();
  if (world.menuFocus === 0) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); }
  ctx.fillStyle = '#14263f';
  ctx.font = '26px "Arial Black", Arial, sans-serif';
  ctx.fillText('PLAY', 640, L.main.y + L.main.h / 2);

  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 12px Arial';
  ctx.fillText('CLUB NAMES', 640, 478);
  ctx.font = 'bold 10px Arial';
  ctx.fillText('YOUR CLUB', 470, 488);
  ctx.fillText('OPPONENT', 810, 488);
  drawNameField(ctx, world, L.nameHome, HOME_TEAM, 'home');
  drawNameField(ctx, world, L.nameAway, AWAY_TEAM, 'away');
  ctx.fillStyle = '#cfe0f2';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('VS', 640, 511);

  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 12px Arial';
  ctx.fillText('DIFFICULTY', 640, 546);
  for (i = 0; i < L.diff.length; i++) {
    var selD = world.difficulty === L.diff[i].value;
    drawChip(ctx, L.diff[i], L.diff[i].label, selD, world.menuFocus === 3 && selD);
  }
  ctx.fillStyle = '#8fb6dd';
  ctx.fillText('MATCH LENGTH', 640, 604);
  for (i = 0; i < L.dur.length; i++) {
    var selT = world.halfSeconds === L.dur[i].value;
    drawChip(ctx, L.dur[i], L.dur[i].label, selT, world.menuFocus === 4 && selT);
  }
  drawChip(ctx, L.tombol, 'CONTROLS', false, world.menuFocus === 5);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = '12px Arial';
  ctx.fillText('Click an option, or use arrows + ENTER. Click a club name to edit it.', 640, 716);
}

// --- Pause menu ----------------------------------------------------------------
function pauseLayout() {
  return {
    resume: { x: 520, y: 376, w: 240, h: 48 },
    restart: { x: 520, y: 440, w: 240, h: 48 },
    quit: { x: 520, y: 504, w: 240, h: 48 }
  };
}

function pauseHit(x, y) {
  var L = pauseLayout();
  if (inRect(x, y, L.resume)) return { type: 'resume' };
  if (inRect(x, y, L.restart)) return { type: 'restart' };
  if (inRect(x, y, L.quit)) return { type: 'quit' };
  return null;
}

function drawPauseMenu(ctx, world) {
  ctx.fillStyle = 'rgba(6,10,18,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawPanel(ctx, 440, 300, 400, 320);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '40px "Arial Black", Arial, sans-serif';
  ctx.fillText('PAUSED', 640, 352);
  var L = pauseLayout();
  roundRect(ctx, L.resume.x, L.resume.y, L.resume.w, L.resume.h, 12);
  ctx.fillStyle = '#f2c14e'; ctx.fill();
  if (world.pauseFocus === 0) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); }
  ctx.fillStyle = '#14263f';
  ctx.font = 'bold 20px Arial';
  ctx.fillText('START', 640, L.resume.y + L.resume.h / 2);
  var others = [[L.restart, 'RESTART', 1], [L.quit, 'QUIT', 2]];
  for (var i = 0; i < others.length; i++) {
    var r = others[i][0];
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = '#14263f'; ctx.fill();
    ctx.strokeStyle = '#3d5a80'; ctx.lineWidth = 1.5; ctx.stroke();
    if (world.pauseFocus === others[i][2]) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.fillStyle = '#cfe0f2';
    ctx.fillText(others[i][1], 640, r.y + r.h / 2);
  }
  ctx.fillStyle = '#8fb6dd';
  ctx.font = '12px Arial';
  ctx.fillText('Click a button, or use arrows + ENTER. P / ESC resumes.', 640, 596);
}

// --- Half time and full time -----------------------------------------------------
function drawHalfBanner(ctx, world) {
  viewPolyPath(ctx, [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x + PITCH.w, PITCH.y + PITCH.h], [PITCH.x, PITCH.y + PITCH.h]]);
  ctx.fillStyle = 'rgba(8,16,28,0.5)';
  ctx.fill();
  drawPanel(ctx, 340, 300, 600, 230);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '44px "Arial Black", Arial, sans-serif';
  ctx.fillText('HALF TIME', 640, 352);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px Arial';
  ctx.fillText(scoreText(world), 640, 400);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 12px Arial';
  ctx.fillText('GOAL SCORERS', 640, 434);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px Arial';
  ctx.fillText(scorersText(world), 640, 460);
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '15px Arial';
  ctx.fillText(AWAY_TEAM.name + ' kick off the second half. Teams swap sides.', 640, 498);
}

function scorersFor(world, teamKey) {
  var counts = {}, order = [], i;
  for (i = 0; i < world.scorers.length; i++) {
    var s = world.scorers[i];
    if (s.team !== teamKey) continue;
    if (counts[s.name] === undefined) { counts[s.name] = 0; order.push(s.name); }
    counts[s.name]++;
  }
  var parts = [];
  for (i = 0; i < order.length; i++) {
    parts.push(counts[order[i]] > 1 ? order[i] + ' x' + counts[order[i]] : order[i]);
  }
  return parts.length ? parts.join(', ') : 'no goals';
}

// Full time is an open celebration scene: no panel, no dim. The score
// sits in the sky band, the winner lifts the trophy at center pitch,
// and each team's scorers are listed underneath.
function drawEnd(ctx, world) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '42px "Arial Black", Arial, sans-serif';
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 8;
  ctx.strokeText('FULL TIME', 640, 120);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('FULL TIME', 640, 120);
  ctx.font = '58px "Arial Black", Arial, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeText(scoreText(world), 640, 180);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scoreText(world), 640, 180);

  var winTeam = world.homeScore > world.awayScore ? 'home' : world.awayScore > world.homeScore ? 'away' : 'home';
  var kit = winTeam === 'home' ? HOME_TEAM : AWAY_TEAM;
  var number = winTeam === 'home' ? world.players[3].number : world.players[7].number;
  drawFigure(ctx, 640, 505, 4.0, kit, { vx: 0, number: number }, world.frame, true);

  // The trophy, lifted above the winner's raised hands.
  ctx.save();
  ctx.translate(640, 362);
  ctx.scale(2.4, 2.4);
  function cupPath() {
    ctx.beginPath();
    ctx.moveTo(-17, -16); ctx.lineTo(17, -16); ctx.lineTo(11, 8); ctx.lineTo(-11, 8);
    ctx.closePath();
  }
  cupPath();
  ctx.fillStyle = '#f2c14e'; ctx.fill();
  ctx.save();
  cupPath(); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-12, -13, 7, 17);
  ctx.restore();
  cupPath();
  ctx.strokeStyle = '#7a5c00'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(-19, -8, 6, 8, 0, 0, 6.2832); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(19, -8, 6, 8, 0, 0, 6.2832); ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(-3, 8, 6, 8);
  ctx.fillRect(-11, 16, 22, 6);
  ctx.strokeStyle = '#7a5c00'; ctx.lineWidth = 1;
  ctx.strokeRect(-11, 16, 22, 6);
  ctx.restore();

  ctx.font = 'bold 26px Arial';
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 6;
  ctx.strokeText(finalResult(world), 640, 640);
  ctx.fillStyle = '#7be382';
  ctx.fillText(finalResult(world), 640, 640);
  ctx.font = 'bold 16px Arial';
  ctx.lineWidth = 4;
  ctx.strokeText('PRESS R TO PLAY AGAIN', 640, 670);
  ctx.fillStyle = '#f2c14e';
  ctx.fillText('PRESS R TO PLAY AGAIN', 640, 670);

  ctx.font = 'bold 14px Arial';
  ctx.lineWidth = 4;
  ctx.strokeText(HOME_TEAM.short + ' SCORERS', 400, 706);
  ctx.strokeText(AWAY_TEAM.short + ' SCORERS', 880, 706);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(HOME_TEAM.short + ' SCORERS', 400, 706);
  ctx.fillText(AWAY_TEAM.short + ' SCORERS', 880, 706);
  ctx.font = '16px Arial';
  ctx.strokeText(scorersFor(world, 'home'), 400, 728);
  ctx.strokeText(scorersFor(world, 'away'), 880, 728);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scorersFor(world, 'home'), 400, 728);
  ctx.fillText(scorersFor(world, 'away'), 880, 728);
}

// --- Main entry -------------------------------------------------------------------
function drawWorld(ctx, world) {
  if (world === undefined && ctx && ctx.players) {
    world = ctx;
    ctx = document.getElementById('game').getContext('2d');
  }
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(-40, -40, CANVAS_W + 80, CANVAS_H + 80);

  // Broadcast camera: eased, with a deadzone so micro-movements of the
  // ball do not shake the picture; the goal camera never crops the goal.
  var bp = project(world.ball.x, world.ball.y);
  var target = world.moveFx ? 1.22 : world.state === 'play' ? 1.05 : world.state === 'goal' ? 1.12 : 1.0;
  var desiredX = bp.x, desiredY = bp.y;
  if (world.state === 'goal') desiredX = Math.min(bp.x, 1060);
  if (world.camZoom === undefined) {
    world.camZoom = target; world.camFX = desiredX; world.camFY = desiredY;
  }
  if (world.shotMode) {
    world.camZoom = target; world.camFX = desiredX; world.camFY = desiredY;
  } else {
    var dx = desiredX - world.camFX, dy = desiredY - world.camFY;
    if (Math.hypot(dx, dy) >= 26) {
      world.camFX += dx * 0.05;
      world.camFY += dy * 0.05;
    }
    world.camZoom += (target - world.camZoom) * 0.05;
  }
  var fxr = Math.round(world.camFX), fyr = Math.round(world.camFY);
  CamState.fx = fxr; CamState.fy = fyr; CamState.z = world.camZoom;

  ctx.save();
  ctx.translate(fxr, fyr);
  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake * 0.6);
  }
  ctx.scale(world.camZoom, world.camZoom);
  ctx.translate(-fxr, -fyr);
  drawStands(ctx, world);
  ctx.fillStyle = '#26502e';
  ctx.fillRect(-320, HUD_H + STAND_H, CANVAS_W + 640, CANVAS_H);
  drawBoards(ctx, world);
  drawPitch(ctx, world);
  drawGoals(ctx, world);
  drawBenches(ctx, world);
  for (var i = 0; i < world.players.length; i++) drawPlayer(ctx, world, world.players[i]);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  ctx.restore();

  drawRadar(ctx, world);
  drawScoreboard(ctx, world);
  if (world.state === 'play' && world.setPiece) drawSetPieceBanner(ctx, world);
  if (world.state === 'start') drawStart(ctx, world);
  if (world.state === 'goal') drawGoalBanner(ctx, world);
  if (world.state === 'half') drawHalfBanner(ctx, world);
  if (world.state === 'end') drawEnd(ctx, world);
  if (world.moveFx) drawMoveFx(ctx, world);
  if (world.paused && world.state === 'play') drawPauseMenu(ctx, world);
  if (world.showControls) drawControlsPopup(ctx, world);
}
