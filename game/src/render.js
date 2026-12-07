// Sunset Strikers - all drawing. The pitch is rendered with a perspective
// broadcast projection and a camera that zooms toward the ball, so the
// action reads big on screen. Every effect lives in this normal draw path:
// the sunset sky, long shadows, slide dust, the fire trail, confetti, and
// the goal celebrations all appear in live play, not just in screenshots.

var CAM_EXP = 1.75;
var DISPLAY_FONT = '"Arial Black", Arial, sans-serif';

// Deterministic random source for crowd and confetti placement.
function mulberry32(a) {
  return function () {
    a |= 0;
    a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function clampN(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// --- Perspective projection -------------------------------------------------

function depthS(y) {
  var s = (y - PITCH.y) / PITCH.h;
  return s < 0 ? 0 : s > 1 ? 1 : s;
}

function halfScaleAt(s) {
  return 0.82 + 0.18 * s;
}

function figureScaleAt(s) {
  return 0.8 + 0.35 * s;
}

function project(x, y) {
  var s = depthS(y);
  return {
    x: CANVAS_W / 2 + (x - CANVAS_W / 2) * halfScaleAt(s),
    y: VIEW_TOP + Math.pow(s, CAM_EXP) * (VIEW_BOTTOM - VIEW_TOP),
    s: s
  };
}

// --- Small canvas helpers ---------------------------------------------------

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function roundRectPath(ctx, x, y, w, h, r) {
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

function roundRect(ctx, x, y, w, h, r, fill, stroke, lw) {
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 1.5;
    ctx.stroke();
  }
}

// A polygon through pitch-space points, projected to the screen.
function viewPoly(ctx, pts, fill, stroke, lw) {
  ctx.beginPath();
  for (var i = 0; i < pts.length; i++) {
    var a = project(pts[i][0], pts[i][1]);
    if (i === 0) ctx.moveTo(a.x, a.y);
    else ctx.lineTo(a.x, a.y);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 2;
    ctx.stroke();
  }
}

function viewLine(ctx, x1, y1, x2, y2, color, lw) {
  var a = project(x1, y1);
  var b = project(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw || 2;
  line(ctx, a.x, a.y, b.x, b.y);
}

// --- Sunset sky, stands, boards ----------------------------------------------

var CROWD = [];
(function buildCrowd() {
  var rng = mulberry32(20261207);
  for (var i = 0; i < 420; i++) {
    CROWD.push({
      x: rng() * CANVAS_W,
      y: HUD_H + 30 + rng() * 12,
      c: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length) % CROWD_COLORS.length],
      ph: rng() * 6.28
    });
  }
})();

function drawStands(ctx, world) {
  var top = HUD_H;
  var bottom = HUD_H + STAND_H;
  // Dusk sky gradient: deep purple up top, ember orange at the horizon.
  var grad = ctx.createLinearGradient(0, top, 0, bottom);
  grad.addColorStop(0, '#2e1a5e');
  grad.addColorStop(0.55, '#8e3b6e');
  grad.addColorStop(1, '#ff8c42');
  ctx.fillStyle = grad;
  ctx.fillRect(-240, top, CANVAS_W + 480, STAND_H);
  // The low sun and its glow.
  ctx.fillStyle = 'rgba(255,180,80,0.25)';
  circle(ctx, 1052, top + 30, 30);
  ctx.fillStyle = '#ffd98a';
  circle(ctx, 1052, top + 30, 15);
  // Village rooftop silhouettes along the horizon.
  ctx.fillStyle = '#241430';
  var rng = mulberry32(4242);
  var hx = -10;
  while (hx < CANVAS_W + 20) {
    var hw = 42 + rng() * 52;
    var hh = 12 + rng() * 10;
    ctx.fillRect(hx, bottom - hh, hw, hh);
    ctx.beginPath();
    ctx.moveTo(hx - 3, bottom - hh);
    ctx.lineTo(hx + hw / 2, bottom - hh - 7);
    ctx.lineTo(hx + hw + 3, bottom - hh);
    ctx.closePath();
    ctx.fill();
    hx += hw + 6 + rng() * 22;
  }
  // A small dome with a minaret near x 300.
  ctx.fillRect(282, bottom - 14, 36, 14);
  ctx.beginPath();
  ctx.arc(300, bottom - 14, 10, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(328.5, bottom - 26, 3, 26);
  circle(ctx, 330, bottom - 28, 2.5);
  // Floodlight poles with glowing heads.
  var poles = [118, 1162];
  for (var i = 0; i < poles.length; i++) {
    var px = poles[i];
    ctx.strokeStyle = '#1c1030';
    ctx.lineWidth = 3;
    line(ctx, px, bottom, px, top + 4);
    ctx.fillStyle = 'rgba(255,240,180,0.18)';
    circle(ctx, px, top + 6, 16);
    ctx.fillStyle = '#fff6c9';
    for (var j = 0; j < 4; j++) circle(ctx, px - 9 + j * 6, top + 6, 2.2);
  }
  // The crowd, a dotted strip low in the band, bouncing after a goal.
  var bounce = world.state === 'goal';
  for (var k = 0; k < CROWD.length; k++) {
    var d = CROWD[k];
    var dy = bounce ? Math.sin(world.crowdPhase * 6 + d.ph) * 1.6 : 0;
    ctx.fillStyle = d.c;
    circle(ctx, d.x, d.y + dy, 1.6);
  }
  // Stand label pill.
  roundRect(ctx, 8, top + 26, 96, 17, 8, 'rgba(10,10,20,0.45)', null);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(HOME_TEAM.short + ' STAND', 14, top + 35);
}

function drawBoards(ctx) {
  var y = HUD_H + STAND_H;
  for (var i = 0; i < 3; i++) {
    var x = 125 + i * 350;
    ctx.fillStyle = '#14263f';
    ctx.fillRect(x, y, 330, 24);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x, y + 21, 330, 3);
    ctx.font = 'bold 17px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUNSET STRIKERS', x + 165, y + 11);
  }
}

// --- Pitch --------------------------------------------------------------------

function drawPitch(ctx) {
  var i;
  for (i = 0; i < 12; i++) {
    var x0 = PITCH.x + PITCH.w * i / 12;
    var x1 = PITCH.x + PITCH.w * (i + 1) / 12;
    viewPoly(ctx, [[x0, PITCH.y], [x1, PITCH.y], [x1, PITCH.y + PITCH.h], [x0, PITCH.y + PITCH.h]], i % 2 ? '#358f35' : '#3da33d', null);
  }
  var ink = 'rgba(255,255,255,0.9)';
  viewPoly(ctx, [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x + PITCH.w, PITCH.y + PITCH.h], [PITCH.x, PITCH.y + PITCH.h]], null, ink, 2);
  viewLine(ctx, PITCH_CX, PITCH.y, PITCH_CX, PITCH.y + PITCH.h, ink, 2);
  // Center circle, sampled through the projection.
  var circ = [];
  for (i = 0; i < 48; i++) {
    var ang = i / 48 * Math.PI * 2;
    circ.push([PITCH_CX + Math.cos(ang) * 92, PITCH_CY + Math.sin(ang) * 92]);
  }
  viewPoly(ctx, circ, null, ink, 2);
  var cc = project(PITCH_CX, PITCH_CY);
  ctx.fillStyle = ink;
  circle(ctx, cc.x, cc.y, 3);
  // Penalty and six-yard boxes on both sides.
  var spans = [[148, 168], [236, 64]];
  for (i = 0; i < spans.length; i++) {
    var inset = spans[i][0];
    var depth = spans[i][1];
    viewPoly(ctx, [[PITCH.x, PITCH.y + inset], [PITCH.x + depth, PITCH.y + inset], [PITCH.x + depth, PITCH.y + PITCH.h - inset], [PITCH.x, PITCH.y + PITCH.h - inset]], null, ink, 2);
    viewPoly(ctx, [[PITCH.x + PITCH.w, PITCH.y + inset], [PITCH.x + PITCH.w - depth, PITCH.y + inset], [PITCH.x + PITCH.w - depth, PITCH.y + PITCH.h - inset], [PITCH.x + PITCH.w, PITCH.y + PITCH.h - inset]], null, ink, 2);
  }
  // Penalty spots.
  var sp1 = project(PITCH.x + 118, PITCH_CY);
  var sp2 = project(PITCH.x + PITCH.w - 118, PITCH_CY);
  circle(ctx, sp1.x, sp1.y, 2.5);
  circle(ctx, sp2.x, sp2.y, 2.5);
  // Corner arcs.
  var corners = [[PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2], [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, Math.PI * 1.5]];
  for (i = 0; i < corners.length; i++) {
    var arc = [];
    for (var j = 0; j <= 8; j++) {
      var aa = corners[i][2] + j / 8 * Math.PI / 2;
      arc.push([corners[i][0] + Math.cos(aa) * 18, corners[i][1] + Math.sin(aa) * 18]);
    }
    viewPoly(ctx, arc, null, ink, 2);
  }
  // Warm sunset wash over the grass: ember at the far edge, dusk at the near.
  var wash = ctx.createLinearGradient(0, VIEW_TOP, 0, VIEW_BOTTOM);
  wash.addColorStop(0, 'rgba(255,140,50,0.10)');
  wash.addColorStop(1, 'rgba(30,0,60,0.12)');
  viewPoly(ctx, [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x + PITCH.w, PITCH.y + PITCH.h], [PITCH.x, PITCH.y + PITCH.h]], wash, null);
}

// --- Goals ----------------------------------------------------------------------

function drawOneGoal(ctx, world, lineX, dir) {
  var backX = lineX + dir * GOAL_DEPTH;
  var ft = project(lineX, GOAL_TOP);
  var fb = project(lineX, GOAL_BOTTOM);
  var bt = project(backX, GOAL_TOP);
  var bb = project(backX, GOAL_BOTTOM);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.moveTo(ft.x, ft.y);
  ctx.lineTo(bt.x, bt.y);
  ctx.lineTo(bb.x, bb.y);
  ctx.lineTo(fb.x, fb.y);
  ctx.closePath();
  ctx.fill();
  // Net strands.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  var i;
  for (i = 1; i < 4; i++) {
    var t = i / 4;
    line(ctx, ft.x + (bt.x - ft.x) * t, ft.y + (bt.y - ft.y) * t, fb.x + (bb.x - fb.x) * t, fb.y + (bb.y - fb.y) * t);
  }
  for (i = 1; i < 4; i++) {
    var u = i / 4;
    line(ctx, ft.x + (fb.x - ft.x) * u, ft.y + (fb.y - ft.y) * u, bt.x + (bb.x - bt.x) * u, bt.y + (bb.y - bt.y) * u);
  }
  // Frame.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ft.x, ft.y);
  ctx.lineTo(bt.x, bt.y);
  ctx.lineTo(bb.x, bb.y);
  ctx.lineTo(fb.x, fb.y);
  ctx.closePath();
  ctx.stroke();
  // Net bulge where a scored ball is sitting in the net.
  var ball = world.ball;
  if (world.state === 'goal') {
    var beyond = dir < 0 ? (ball.x < lineX && ball.x > lineX - GOAL_DEPTH - 12) : (ball.x > lineX && ball.x < lineX + GOAL_DEPTH + 12);
    if (beyond && ball.y > GOAL_TOP - 10 && ball.y < GOAL_BOTTOM + 10) {
      var bp = project(ball.x + (ball.x < PITCH_CX ? -12 : 12), ball.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.5;
      ellipse(ctx, bp.x, bp.y, 13, 20);
      ctx.stroke();
      for (i = 0; i < 3; i++) {
        var gy = GOAL_TOP + (i + 0.5) * (GOAL_BOTTOM - GOAL_TOP) / 3;
        var gp = project(lineX, gy);
        line(ctx, gp.x, gp.y, bp.x, bp.y + (i - 1) * 8);
      }
    }
  }
}

function drawGoals(ctx, world) {
  drawOneGoal(ctx, world, PITCH.x, -1);
  drawOneGoal(ctx, world, PITCH.x + PITCH.w, 1);
}

// --- Figures --------------------------------------------------------------------

function drawFigureUnit(ctx, kit, p, frame, armsUp, isGK) {
  var spd = Math.hypot(p.vx || 0, p.vy || 0);
  var amp = Math.min(1, spd / 4);
  var swing = Math.sin(frame * 0.3 + (p.number || 0) * 1.7) * 4 * amp;
  var fx = (p.vx || 0) > 0.4 ? 1.6 : (p.vx || 0) < -0.4 ? -1.6 : 0;
  ctx.lineCap = 'round';
  // Legs and shoes.
  ctx.strokeStyle = '#26262b';
  ctx.lineWidth = 4.5;
  line(ctx, -3, 2, -3 + swing, 12);
  line(ctx, 3, 2, 3 - swing, 12);
  ctx.fillStyle = '#17171b';
  circle(ctx, -3 + swing, 12.5, 2.6);
  circle(ctx, 3 - swing, 12.5, 2.6);
  // Shorts.
  ctx.fillStyle = kit.dark;
  ctx.fillRect(-8, 0, 16, 7);
  // Arms and hands.
  var handFill = isGK ? '#ffffff' : '#f2c79b';
  var handR = isGK ? 3.6 : 2.6;
  ctx.strokeStyle = kit.color;
  ctx.lineWidth = 5;
  ctx.fillStyle = handFill;
  if (armsUp) {
    line(ctx, -8, -6, -13, -16);
    line(ctx, 8, -6, 13, -16);
    circle(ctx, -13, -16, handR);
    circle(ctx, 13, -16, handR);
  } else {
    line(ctx, -8, -6, -10, 3 - swing * 0.7);
    line(ctx, 8, -6, 10, 3 + swing * 0.7);
    circle(ctx, -10, 3 - swing * 0.7, handR);
    circle(ctx, 10, 3 + swing * 0.7, handR);
  }
  // Body with the shirt number.
  roundRectPath(ctx, -9, -9, 18, 12, 5);
  ctx.fillStyle = kit.color;
  ctx.fill();
  ctx.strokeStyle = kit.dark;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number || 0), 0, -3);
  // Hair and face.
  ctx.fillStyle = HAIR_COLORS[(p.number || 0) % HAIR_COLORS.length];
  circle(ctx, fx, -18.5, 10);
  ctx.fillStyle = '#f2c79b';
  circle(ctx, fx, -15.9, 8.8);
  ctx.fillStyle = '#26262b';
  circle(ctx, fx - 3, -15.6, 1.15);
  circle(ctx, fx + 3, -15.6, 1.15);
}

function drawFigure(ctx, x, y, f, kit, p, frame, armsUp, isGK) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, f);
  drawFigureUnit(ctx, kit, p, frame, armsUp, isGK);
  ctx.restore();
}

function drawSeatedFigure(ctx, x, y, kit, number) {
  ctx.fillStyle = HAIR_COLORS[number % HAIR_COLORS.length];
  circle(ctx, x, y - 8, 5.5);
  ctx.fillStyle = '#f2c79b';
  circle(ctx, x, y - 6.5, 4.6);
  ctx.fillStyle = kit.color;
  roundRect(ctx, x - 6, y - 3, 12, 9, 3, kit.color, null);
  ctx.strokeStyle = '#26262b';
  ctx.lineWidth = 3;
  line(ctx, x - 3, y + 6, x - 3, y + 12);
  line(ctx, x + 3, y + 6, x + 3, y + 12);
}

function drawBench(ctx, teamObj, x, numbers) {
  roundRect(ctx, x, 700, 210, 20, 6, teamObj.color, null);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(teamObj.short, x + 105, 710);
  for (var i = 0; i < 3; i++) {
    drawSeatedFigure(ctx, x + 45 + i * 60, 730, teamObj, numbers[i]);
  }
}

function drawBenches(ctx, world) {
  drawBench(ctx, HOME_TEAM, 120, [5, 6, 7]);
  drawBench(ctx, AWAY_TEAM, 950, [8, 9, 11]);
}

// --- Players and ball -------------------------------------------------------------

function playerKit(world, p) {
  if (p === world.players[0] || p === world.players[4]) return GK_KIT[p.team];
  return p.team === 'home' ? HOME_TEAM : AWAY_TEAM;
}

function drawPlayer(ctx, world, p) {
  var a = project(p.x, p.y);
  var f = figureScaleAt(a.s) * FIGURE_BOOST;
  var kit = playerKit(world, p);
  var isGK = p === world.players[0] || p === world.players[4];
  // Long sunset shadow, stretched down and to the left.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ellipse(ctx, a.x - 7 * f, a.y + 21 * f, 17 * f, 5 * f);
  ctx.fill();
  // Dust kicked up by a sliding tackle.
  if (p.slideT > 0) {
    for (var i = 0; i < 4; i++) {
      ctx.fillStyle = 'rgba(198,180,152,' + (0.42 - i * 0.08) + ')';
      circle(ctx, a.x - p.slideDirX * (12 + i * 8) * f, a.y + (15 - i * 2) * f, (4 + i * 2) * f);
    }
  }
  // Gold ring under the controlled player.
  if (p === world.controlled && world.state === 'play') {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ellipse(ctx, a.x, a.y + 16 * f, 17 * f, 6.5 * f);
    ctx.stroke();
  }
  var armsUp = world.state === 'goal' && !!world.lastScorerName && p.name === world.lastScorerName;
  ctx.save();
  ctx.translate(a.x, a.y);
  var rot = 0;
  if (p.diveT > 0) rot = p.team === 'home' ? 0.9 : -0.9;
  else if (p.slideT > 0 || p.downT > 0) rot = p.slideDirX >= 0 ? 1.15 : -1.15;
  else if (Math.hypot(p.vx || 0, p.vy || 0) > 0.5) rot = clampN((p.vx || 0) * 0.04, -0.35, 0.35);
  if (rot) ctx.rotate(rot);
  ctx.scale(f, f);
  if (p.slideT > 0 || p.downT > 0) ctx.translate(0, 6);
  if (armsUp) ctx.translate(0, -(3 + Math.sin(world.frame * 0.3) * 2));
  drawFigureUnit(ctx, kit, p, world.frame, armsUp, isGK);
  ctx.restore();
  // Floating extras for the controlled player.
  if (p === world.controlled && world.state === 'play') {
    var ultiReady = world.charging && world.charge >= 0.9 && p.stamina >= 90 &&
      Math.hypot(attackGoalX(world, 'home') - p.x, GOAL_CY - p.y) > 280;
    var bob = Math.sin(world.frame * 0.09 + p.number * 1.3) * 2;
    var my = a.y - 42 * f + bob;
    ctx.beginPath();
    ctx.moveTo(a.x - 8 * f, my - 7 * f);
    ctx.lineTo(a.x + 8 * f, my - 7 * f);
    ctx.lineTo(a.x, my + 3 * f);
    ctx.closePath();
    ctx.fillStyle = '#ffd23f';
    ctx.fill();
    ctx.strokeStyle = '#7a5c00';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = 'bold ' + Math.max(11, Math.round(13 * f)) + 'px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 3;
    ctx.strokeText(p.name, a.x, my - 10 * f);
    ctx.fillStyle = ultiReady ? '#ffb020' : '#ffffff';
    ctx.fillText(p.name, a.x, my - 10 * f);
    // Stamina bar.
    var sw = 46 * f;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(a.x - sw / 2, a.y + 25 * f, sw, 6);
    var frac = p.stamina / STAMINA_MAX;
    ctx.fillStyle = p.stamina >= 90 ? '#ffd23f' : frac > 0.4 ? '#7be382' : '#ffb020';
    ctx.fillRect(a.x - sw / 2, a.y + 25 * f, sw * frac, 6);
    // Charge bar while the special move is being charged.
    if (world.charge > 0) {
      var cw = 58 * f;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(a.x - cw / 2, a.y - 62 * f, cw, 8);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(a.x - cw / 2, a.y - 62 * f, cw, 8);
      var cf = world.charge;
      ctx.fillStyle = ultiReady ? '#ff7b00' : cf < 0.5 ? '#7be382' : cf < 0.85 ? '#ffd23f' : '#ff5a4d';
      ctx.fillRect(a.x - cw / 2, a.y - 62 * f, cw * cf, 8);
    }
  }
}

function drawBall(ctx, world) {
  var b = world.ball;
  var a = project(b.x, b.y);
  var f = (0.8 + 0.35 * a.s) * 1.6;
  var groundR = (BALL_R + b.z * 0.14) * f;
  var cy = a.y - b.z * f;
  // Long sunset shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ellipse(ctx, a.x - 6 * f, a.y + 6 * f, groundR, groundR * 0.4);
  ctx.fill();
  if (b.fire) {
    // Glow and a five-flame trail behind the fire shot.
    ctx.fillStyle = 'rgba(255,120,0,0.30)';
    circle(ctx, a.x, cy, groundR * 2.3);
    var sp = Math.hypot(b.vx, b.vy);
    var dx = sp > 0.1 ? b.vx / sp : -1;
    var dy = sp > 0.1 ? b.vy / sp : 0;
    var cols = ['#ffe259', '#ffb020', '#ff7b00'];
    ctx.globalAlpha = 0.85;
    for (var i = 1; i <= 5; i++) {
      ctx.fillStyle = cols[i % 3];
      circle(ctx,
        a.x - dx * i * groundR * 0.75 + Math.sin(i * 12.3 + world.frame) * 3,
        cy - dy * i * groundR * 0.75 + Math.cos(i * 9.1 + world.frame * 0.7) * 3,
        groundR * (1.3 - i * 0.17));
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = b.fire ? '#fff3b0' : '#ffffff';
  circle(ctx, a.x, cy, groundR);
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(a.x, cy, groundR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#222222';
  circle(ctx, a.x, cy, groundR * 0.36);
}

// Confetti rain for goals and the full-time panel.
function drawConfetti(ctx, world) {
  if (world.state !== 'goal' && world.state !== 'end') return;
  var rng = mulberry32(777);
  for (var i = 0; i < 90; i++) {
    var rx = rng();
    var ry = rng();
    var rs = rng();
    var rc = rng();
    var x = rx * CANVAS_W;
    var y = ((ry * CANVAS_H + world.frame * (1 + rs * 1.6)) % (CANVAS_H + 40)) - 20;
    var size = 4 + rs * 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(world.frame * 0.05 + rx * 6.28);
    ctx.fillStyle = CROWD_COLORS[Math.floor(rc * 10) % 10];
    ctx.fillRect(-size / 2, -size / 4, size, size / 2);
    ctx.restore();
  }
}

// --- HUD: scoreboard, radar, banners ----------------------------------------------

function drawRadar(ctx, world) {
  roundRect(ctx, 552, 716, 176, 66, 8, 'rgba(10,18,30,0.8)', '#3a5a7d', 1.5);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(562, 724, 156, 50);
  line(ctx, 640, 724, 640, 774);
  for (var i = 0; i < world.players.length; i++) {
    var p = world.players[i];
    ctx.fillStyle = p.team === 'home' ? HOME_TEAM.light : AWAY_TEAM.light;
    circle(ctx, 562 + (p.x - PITCH.x) / PITCH.w * 156, 724 + (p.y - PITCH.y) / PITCH.h * 50, 2.5);
  }
  ctx.fillStyle = '#ffffff';
  circle(ctx, 562 + (world.ball.x - PITCH.x) / PITCH.w * 156, 724 + (world.ball.y - PITCH.y) / PITCH.h * 50, 2);
}

function scoreTextOf(world) {
  if (typeof scoreText === 'function') return scoreText(world);
  return HOME_TEAM.short + ' ' + world.homeScore + ' - ' + world.awayScore + ' ' + AWAY_TEAM.short;
}

function clockTextOf(world) {
  if (typeof clockText === 'function') return clockText(world);
  var t = Math.max(0, Math.ceil(world.clock));
  var m = Math.floor(t / 60);
  var s = t % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

function drawScoreboard(ctx, world) {
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(-240, 0, CANVAS_W + 480, HUD_H);
  ctx.fillStyle = '#f2c14e';
  ctx.font = '20px ' + DISPLAY_FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET STRIKERS', 18, HUD_H / 2);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 11px Arial';
  ctx.fillText(world.state === 'half' ? 'HALF TIME' : 'HALF ' + world.half + ' OF 2', 18, HUD_H / 2 + 20);
  // Center score pill.
  var pillX = (CANVAS_W - 470) / 2;
  roundRect(ctx, pillX, 8, 470, HUD_H - 16, 10, '#1c2f47', '#3a5a7d', 1.5);
  ctx.font = 'bold 32px Arial';
  ctx.textAlign = 'center';
  ctx.fillStyle = HOME_TEAM.light;
  ctx.fillText(HOME_TEAM.short, pillX + 78, HUD_H / 2);
  ctx.fillStyle = AWAY_TEAM.light;
  ctx.fillText(AWAY_TEAM.short, pillX + 392, HUD_H / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(world.homeScore + ' - ' + world.awayScore, CANVAS_W / 2, HUD_H / 2);
  // Clock box.
  roundRect(ctx, CANVAS_W - 150, 8, 132, HUD_H - 16, 10, '#101c2e', '#f2c14e', 1.5);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 32px Courier';
  ctx.fillText(clockTextOf(world), CANVAS_W - 84, HUD_H / 2);
}

function drawPanel(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 14, 'rgba(13,24,40,0.92)', '#f2c14e', 2);
}

function drawSetPieceBanner(ctx, world) {
  var sp = world.setPiece;
  var kind = sp.kind || sp.type;
  var labels = { throw: 'THROW-IN', corner: 'CORNER KICK', goalkick: 'GOAL KICK' };
  if (!labels[kind]) return;
  var teamObj = sp.team === 'home' ? HOME_TEAM : AWAY_TEAM;
  roundRect(ctx, 450, 648, 380, 36, 18, 'rgba(8,16,28,0.85)', teamObj.color, 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labels[kind] + ' - ' + teamObj.short, 640, 667);
}

// GOAL banner, kept in the upper third so the action stays visible.
function drawGoalBanner(ctx, world) {
  var teamObj = world.goalScorer === 'home' ? HOME_TEAM : AWAY_TEAM;
  ctx.font = '132px ' + DISPLAY_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 12;
  ctx.strokeText('GOAL!', 640, 232);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('GOAL!', 640, 232);
  ctx.font = 'bold 30px Arial';
  ctx.lineWidth = 6;
  var msg = world.lastScorerName ? world.lastScorerName + ' SCORES!' : teamObj.name + ' SCORE!';
  ctx.strokeText(msg, 640, 290);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(msg, 640, 290);
}

// The BLAZING STRIKE freeze frame: fire aura, embers, and a huge move label.
function drawMoveFx(ctx, world) {
  if (!world.moveFx) return;
  ctx.fillStyle = 'rgba(6,10,18,0.45)';
  ctx.fillRect(-240, -240, CANVAS_W + 480, CANVAS_H + 480);
  if (world.carrier) {
    var cp = project(world.carrier.x, world.carrier.y);
    var aura = ctx.createRadialGradient(cp.x, cp.y - 20, 8, cp.x, cp.y - 20, 100);
    aura.addColorStop(0, 'rgba(255,120,0,0.38)');
    aura.addColorStop(1, 'rgba(255,120,0,0)');
    ctx.fillStyle = aura;
    circle(ctx, cp.x, cp.y - 20, 100);
    for (var i = 0; i < 10; i++) {
      ctx.fillStyle = i % 3 ? '#ffb020' : '#ffe259';
      ctx.globalAlpha = 0.8;
      circle(ctx,
        cp.x + Math.sin(i * 2.4 + world.frame * 0.1) * (30 + (i % 4) * 12),
        cp.y - 10 - ((world.frame * 1.5 + i * 23) % 90),
        2 + (i % 3) * 0.7);
    }
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 8;
  ctx.font = '44px ' + DISPLAY_FONT;
  ctx.strokeText(world.moveFx.name, 640, 238);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(world.moveFx.name, 640, 238);
  ctx.font = '54px ' + DISPLAY_FONT;
  ctx.strokeText('BLAZING STRIKE!', 640, 306);
  ctx.fillStyle = '#ff7b00';
  ctx.fillText('BLAZING STRIKE!', 640, 306);
  ctx.font = '16px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('an unstoppable fire shot', 640, 342);
}

// --- Popups and menus -------------------------------------------------------------

function drawControlsPopup(ctx, world) {
  ctx.fillStyle = 'rgba(6,10,18,0.55)';
  ctx.fillRect(-240, -240, CANVAS_W + 480, CANVAS_H + 480);
  drawPanel(ctx, 320, 200, 640, 340);
  ctx.fillStyle = '#f2c14e';
  ctx.font = '30px ' + DISPLAY_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CONTROLS', 640, 242);
  var rows = [
    ['Move', 'WASD / ARROWS'],
    ['Pass, or sliding tackle on defense', 'SPACE'],
    ['Shoot: hold to charge, release', 'X'],
    ['Sprint, drains stamina', 'SHIFT'],
    ['Pass toward the click', 'CLICK'],
    ['Open / close this list', 'H'],
    ['Play again after FULL TIME', 'R']
  ];
  ctx.textBaseline = 'middle';
  for (var i = 0; i < rows.length; i++) {
    var ry = 276 + i * 27;
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(rows[i][0], 356, ry);
    roundRect(ctx, 754, ry - 13, 170, 26, 7, '#14263f', '#f2c14e', 1.5);
    ctx.fillStyle = '#f2c14e';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(rows[i][1], 839, ry);
  }
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '14px Arial';
  ctx.fillText('Difficulty and match length are set on the start menu - teams swap sides at half time', 640, 477);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('CLICK ANYWHERE TO CLOSE', 640, 505);
}

function menuLayout() {
  return {
    main: { x: 470, y: 286, w: 340, h: 58 },
    nameHome: { x: 340, y: 386, w: 260, h: 38 },
    nameAway: { x: 680, y: 386, w: 260, h: 38 },
    diff: [
      { x: 394, y: 460, w: 156, h: 36, value: 'mudah', label: 'EASY' },
      { x: 562, y: 460, w: 156, h: 36, value: 'normal', label: 'NORMAL' },
      { x: 730, y: 460, w: 156, h: 36, value: 'sulit', label: 'HARD' }
    ],
    dur: [
      { x: 423, y: 534, w: 210, h: 36, value: 90, label: '2 x 1.5 MIN' },
      { x: 647, y: 534, w: 210, h: 36, value: 180, label: '2 x 3 MIN' }
    ],
    tombol: { x: 520, y: 586, w: 240, h: 36 }
  };
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function menuHit(x, y) {
  var L = menuLayout();
  if (inRect(x, y, L.main)) return { type: 'main' };
  if (inRect(x, y, L.nameHome)) return { type: 'name', team: 'home' };
  if (inRect(x, y, L.nameAway)) return { type: 'name', team: 'away' };
  var i;
  for (i = 0; i < L.diff.length; i++) if (inRect(x, y, L.diff[i])) return { type: 'diff', value: L.diff[i].value };
  for (i = 0; i < L.dur.length; i++) if (inRect(x, y, L.dur[i])) return { type: 'dur', value: L.dur[i].value };
  if (inRect(x, y, L.tombol)) return { type: 'tombol' };
  return null;
}

function drawNameField(ctx, world, rect, teamObj, teamKey) {
  var editing = world.editingName === teamKey;
  var focused = !editing && world.menuFocus === (teamKey === 'home' ? 1 : 2);
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9, 'rgba(13,24,40,0.92)',
    editing ? '#f2c14e' : focused ? '#ffffff' : '#3d5a80', editing ? 2.5 : focused ? 2 : 1.5);
  ctx.fillStyle = teamObj.light;
  ctx.font = 'bold 17px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  var label = teamObj.name;
  if (editing) label = (world.nameBuffer || '') + (Math.floor(world.crowdPhase * 2) % 2 ? '|' : '');
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
}

function drawChip(ctx, rect, label, selected, focused, font) {
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9, selected ? '#f2c14e' : '#14263f',
    focused ? '#ffffff' : selected ? '#f2c14e' : '#3d5a80', focused ? 2 : 1.5);
  ctx.fillStyle = selected ? '#14263f' : '#cfe0f2';
  ctx.font = font || 'bold 15px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
}

function drawStart(ctx, world) {
  var L = menuLayout();
  // Soft dim over the pitch behind the panel.
  var corners = [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x + PITCH.w, PITCH.y + PITCH.h], [PITCH.x, PITCH.y + PITCH.h]];
  viewPoly(ctx, corners, 'rgba(8,16,28,0.45)', null);
  drawPanel(ctx, 280, 56, 720, 612);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '46px ' + DISPLAY_FONT;
  ctx.fillText('SUNSET STRIKERS', 640, 112);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px Arial';
  ctx.fillText('Village football at sunset', 640, 142);
  // Two big captains face off over the ball.
  drawFigure(ctx, 415, 240, 3.0, HOME_TEAM, { vx: 1, number: world.players[3].number }, world.frame, false, false);
  drawFigure(ctx, 865, 240, 3.0, AWAY_TEAM, { vx: -1, number: world.players[7].number }, world.frame, false, false);
  ctx.fillStyle = '#ffffff';
  circle(ctx, 640, 258, 15);
  ctx.fillStyle = '#222222';
  circle(ctx, 640, 258, 5);
  // The big PLAY button.
  roundRect(ctx, L.main.x, L.main.y, L.main.w, L.main.h, 12, '#f2c14e',
    world.menuFocus === 0 ? '#ffffff' : '#f2c14e', world.menuFocus === 0 ? 2.5 : 1.5);
  ctx.fillStyle = '#14263f';
  ctx.font = '28px ' + DISPLAY_FONT;
  ctx.fillText('PLAY', 640, L.main.y + L.main.h / 2);
  // Club name editors in a slim row.
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 12px Arial';
  ctx.fillText('CLUB NAMES', 640, 372);
  ctx.font = 'bold 10px Arial';
  ctx.fillText('YOUR CLUB', 470, 380);
  ctx.fillText('OPPONENT', 810, 380);
  drawNameField(ctx, world, L.nameHome, HOME_TEAM, 'home');
  drawNameField(ctx, world, L.nameAway, AWAY_TEAM, 'away');
  ctx.fillStyle = '#cfe0f2';
  ctx.font = 'bold 15px Arial';
  ctx.fillText('VS', 640, 405);
  // Difficulty and match length chips.
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 12px Arial';
  ctx.fillText('DIFFICULTY', 640, 450);
  var i;
  for (i = 0; i < L.diff.length; i++) {
    var sel = world.difficulty === L.diff[i].value;
    drawChip(ctx, L.diff[i], L.diff[i].label, sel, world.menuFocus === 3 && sel);
  }
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 12px Arial';
  ctx.fillText('MATCH LENGTH', 640, 524);
  for (i = 0; i < L.dur.length; i++) {
    var selD = world.halfSeconds === L.dur[i].value;
    drawChip(ctx, L.dur[i], L.dur[i].label, selD, world.menuFocus === 4 && selD);
  }
  drawChip(ctx, L.tombol, 'CONTROLS', false, world.menuFocus === 5);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = '12px Arial';
  ctx.fillText('Click an option, or use arrows + ENTER. Click a club name to edit it.', 640, 648);
}

function pauseLayout() {
  return {
    resume: { x: 520, y: 316, w: 240, h: 48 },
    restart: { x: 520, y: 380, w: 240, h: 48 },
    quit: { x: 520, y: 444, w: 240, h: 48 }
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
  ctx.fillRect(-240, -240, CANVAS_W + 480, CANVAS_H + 480);
  drawPanel(ctx, 440, 240, 400, 320);
  var L = pauseLayout();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '40px ' + DISPLAY_FONT;
  ctx.fillText('PAUSED', 640, 292);
  roundRect(ctx, L.resume.x, L.resume.y, L.resume.w, L.resume.h, 12, '#f2c14e',
    world.pauseFocus === 0 ? '#ffffff' : '#f2c14e', world.pauseFocus === 0 ? 2.5 : 1.5);
  ctx.fillStyle = '#14263f';
  ctx.font = 'bold 20px Arial';
  ctx.fillText('START', 640, L.resume.y + L.resume.h / 2);
  drawChip(ctx, L.restart, 'RESTART', false, world.pauseFocus === 1, 'bold 20px Arial');
  drawChip(ctx, L.quit, 'QUIT', false, world.pauseFocus === 2, 'bold 20px Arial');
  ctx.fillStyle = '#8fb6dd';
  ctx.font = '12px Arial';
  ctx.fillText('Click a button, or use arrows + ENTER. P / ESC resumes.', 640, 536);
}

// --- Half-time and full-time panels -------------------------------------------------

function drawHalfBanner(ctx, world) {
  var corners = [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x + PITCH.w, PITCH.y + PITCH.h], [PITCH.x, PITCH.y + PITCH.h]];
  viewPoly(ctx, corners, 'rgba(8,16,28,0.5)', null);
  drawPanel(ctx, 340, 230, 600, 230);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '44px ' + DISPLAY_FONT;
  ctx.fillText('HALF TIME', 640, 282);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px Arial';
  ctx.fillText(scoreTextOf(world), 640, 330);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 12px Arial';
  ctx.fillText('GOAL SCORERS', 640, 364);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px Arial';
  ctx.fillText(scorersText(world), 640, 390);
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '15px Arial';
  ctx.fillText(AWAY_TEAM.name + ' kick off the second half. Teams swap sides.', 640, 428);
}

function drawEnd(ctx, world) {
  var corners = [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x + PITCH.w, PITCH.y + PITCH.h], [PITCH.x, PITCH.y + PITCH.h]];
  viewPoly(ctx, corners, 'rgba(8,16,28,0.5)', null);
  drawPanel(ctx, 290, 150, 700, 470);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '40px ' + DISPLAY_FONT;
  ctx.fillText('FULL TIME', 640, 198);
  ctx.fillStyle = '#ffffff';
  ctx.font = '50px ' + DISPLAY_FONT;
  ctx.fillText(scoreTextOf(world), 640, 254);
  // The winning captain lifts the trophy.
  var winTeam = world.homeScore > world.awayScore ? 'home' : world.awayScore > world.homeScore ? 'away' : 'home';
  var winKit = winTeam === 'home' ? HOME_TEAM : AWAY_TEAM;
  var winNumber = winTeam === 'home' ? world.players[3].number : world.players[7].number;
  drawFigure(ctx, 640, 420, 3.2, winKit, { vx: 0, number: winNumber }, world.frame, true, false);
  // The trophy, drawn after the figure and scaled up so it reads
  // clearly as a golden cup floating above the raised hands.
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(1.8, 1.8);
  ctx.beginPath();
  ctx.moveTo(-17, -16);
  ctx.lineTo(17, -16);
  ctx.lineTo(11, 8);
  ctx.lineTo(-11, 8);
  ctx.closePath();
  ctx.fillStyle = '#f2c14e';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-12, -13, 7, 17);
  ctx.restore();
  ctx.strokeStyle = '#7a5c00';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 3;
  ellipse(ctx, -19, -8, 6, 8);
  ctx.stroke();
  ellipse(ctx, 19, -8, 6, 8);
  ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(-3, 8, 6, 8);
  ctx.fillRect(-11, 16, 22, 6);
  ctx.strokeStyle = '#7a5c00';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-11, 16, 22, 6);
  ctx.restore();
  ctx.fillStyle = '#7be382';
  ctx.font = 'bold 24px Arial';
  ctx.fillText(finalResult(world), 640, 478);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 12px Arial';
  ctx.fillText('GOAL SCORERS', 640, 510);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px Arial';
  ctx.fillText(scorersText(world), 640, 532);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 20px Arial';
  ctx.fillText('PRESS R TO PLAY AGAIN', 640, 580);
}

// --- World --------------------------------------------------------------------------

function drawWorld(ctx, world) {
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(-60, -60, CANVAS_W + 120, CANVAS_H + 120);
  // Broadcast camera: zoom eases toward the ball, snapping in shot mode.
  var bp = project(world.ball.x, world.ball.y);
  var target = 1.0;
  if (world.moveFx) target = 1.22;
  else if (world.state === 'goal') target = 1.18;
  else if (world.state === 'play') target = 1.12;
  if (world.shotMode) {
    world.camZoom = target;
    world.camFX = bp.x;
    world.camFY = bp.y;
  } else {
    if (world.camZoom === undefined) {
      world.camZoom = 1;
      world.camFX = 640;
      world.camFY = 428;
    }
    world.camZoom += (target - world.camZoom) * 0.08;
    world.camFX += (bp.x - world.camFX) * 0.08;
    world.camFY += (bp.y - world.camFY) * 0.08;
  }
  CamState.fx = world.camFX;
  CamState.fy = world.camFY;
  CamState.z = world.camZoom;
  // Field layer, under the camera transform (with goal shake).
  ctx.save();
  ctx.translate(world.camFX, world.camFY);
  ctx.scale(world.camZoom, world.camZoom);
  ctx.translate(-world.camFX, -world.camFY);
  if (world.shake > 0.3) {
    var amp = world.shake * 0.5;
    ctx.translate(Math.sin(world.frame * 1.7) * amp, Math.cos(world.frame * 2.3) * amp * 0.6);
  }
  drawStands(ctx, world);
  ctx.fillStyle = '#26502e';
  ctx.fillRect(-240, HUD_H + STAND_H, CANVAS_W + 480, CANVAS_H);
  drawBoards(ctx);
  drawPitch(ctx);
  drawGoals(ctx, world);
  drawBenches(ctx, world);
  for (var i = 0; i < world.players.length; i++) drawPlayer(ctx, world, world.players[i]);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  ctx.restore();
  // Screen-space layer: HUD, banners, menus.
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
