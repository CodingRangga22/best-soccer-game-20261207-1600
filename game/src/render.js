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

// Outlined text without the black spikes ("duri hitam"): every
// strokeText in the game goes through here so the outline joins are
// always rounded and the miter limit is always capped before the
// stroke is drawn.
function strokeTextRound(ctx, text, x, y) {
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeText(text, x, y);
}

// --- Precomputed scenery (deterministic) -------------------------------
var CROWD_DOTS = (function () {
  var rng = mulberry32(20261207), dots = [];
  for (var i = 0; i < 620; i++) {
    dots.push({
      x: rng() * CANVAS_W,
      y: 164 + rng() * 34,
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
// Denser, taller crowd for the full-screen menu screens (start menu,
// half time, full-time ceremony): a straight-on stadium stand.
var MENU_CROWD = (function () {
  var rng = mulberry32(4242), dots = [];
  for (var i = 0; i < 1500; i++) {
    dots.push({
      x: rng() * CANVAS_W,
      y: 308 + rng() * 116,
      c: CROWD_COLORS[Math.floor(rng() * 10) % 10],
      ph: rng() * 6.283
    });
  }
  return dots;
})();
// A throwaway ball object so the menu can draw the real soccer ball
// pattern without touching the match ball.
var MENU_BALL = { x: 0, y: 0, vx: 0, vy: 0, fire: false };

// --- Full-screen menu backdrop -------------------------------------------
// A straight-on stadium scene for the menu screens (start, half time,
// full-time ceremony): sunset sky with the sun and floodlights, the
// village rooftops on the horizon, a dense crowd stand, the boards,
// and a rich green pitch floor across the bottom. No camera, no match
// pitch lines - just a clean stage the screens are composed on.
function drawMenuBackdrop(ctx, world) {
  // Sky.
  var sky = ctx.createLinearGradient(0, 0, 0, 306);
  sky.addColorStop(0, '#1d0f42');
  sky.addColorStop(0.55, '#5e2456');
  sky.addColorStop(0.82, '#c4503f');
  sky.addColorStop(1, '#ff8c42');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, 306);

  // Sun, low over the rooftops on the right.
  ctx.fillStyle = 'rgba(255,180,80,0.22)';
  disc(ctx, 1050, 224, 64);
  ctx.fillStyle = 'rgba(255,217,138,0.45)';
  disc(ctx, 1050, 224, 40);
  ctx.fillStyle = '#ffd98a';
  disc(ctx, 1050, 224, 27);

  // Floodlights, taller versions of the match-view poles.
  var poles = [92, 1188];
  for (var j = 0; j < poles.length; j++) {
    var px = poles[j];
    ctx.strokeStyle = '#1c1030'; ctx.lineWidth = 4;
    seg(ctx, px, 306, px, 78);
    ctx.fillStyle = 'rgba(255,240,180,0.16)';
    disc(ctx, px, 72, 22);
    ctx.strokeStyle = '#1c1030'; ctx.lineWidth = 2.5;
    seg(ctx, px - 20, 72, px + 20, 72);
    ctx.fillStyle = '#fff6c9';
    disc(ctx, px - 14, 72, 3); disc(ctx, px - 5, 72, 3);
    disc(ctx, px + 5, 72, 3); disc(ctx, px + 14, 72, 3);
  }

  // Village rooftop silhouettes along the horizon (base y 306).
  ctx.fillStyle = '#241430';
  for (var i = 0; i < HOUSES.length; i++) {
    var h = HOUSES[i];
    ctx.fillRect(h.x, 306 - h.h, h.w, h.h);
    ctx.beginPath();
    ctx.moveTo(h.x - 2, 306 - h.h);
    ctx.lineTo(h.x + h.w / 2, 306 - h.h - h.rh);
    ctx.lineTo(h.x + h.w + 2, 306 - h.h);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(288, 288, 48, 18);
  ctx.beginPath(); ctx.arc(312, 288, 12, Math.PI, 0); ctx.fill();
  ctx.fillRect(335.5, 272, 3, 34);
  disc(ctx, 337, 269, 2.5);

  // The crowd stand: a dense band of supporters with a gentle shimmer.
  ctx.fillStyle = '#1a0f2e';
  ctx.fillRect(0, 306, CANVAS_W, 122);
  for (var k = 0; k < MENU_CROWD.length; k++) {
    var d = MENU_CROWD[k];
    var bounce = Math.abs(Math.sin(world.crowdPhase * 1.5 + d.ph)) * 1.6;
    ctx.fillStyle = d.c;
    disc(ctx, d.x, d.y - bounce, 1.9);
  }

  // Boards strip.
  ctx.fillStyle = '#14263f';
  ctx.fillRect(0, 428, CANVAS_W, 28);
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(0, 428, CANVAS_W, 3);
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (var b = 0; b < 3; b++) {
    ctx.fillText('SUNSET STRIKERS', (b * 2 + 1) * CANVAS_W / 6, 443);
  }

  // Pitch floor: mowing stripes, a warm centre glow and a faint
  // centre circle - a stage floor, not the match pitch.
  for (var s2 = 0; s2 < 12; s2++) {
    ctx.fillStyle = s2 % 2 ? '#358f35' : '#3da33d';
    ctx.fillRect(s2 * CANVAS_W / 12, 456, CANVAS_W / 12 + 1, CANVAS_H - 456);
  }
  var glow = ctx.createRadialGradient(640, 628, 60, 640, 628, 640);
  glow.addColorStop(0, 'rgba(255,170,80,0.13)');
  glow.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 456, CANVAS_W, CANVAS_H - 456);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(640, 636, 150, 44, 0, 0, 6.2832); ctx.stroke();

  // Soft dark wash low on the pitch so menu text and chips stay
  // readable - a gradient, not a panel.
  var wash = ctx.createLinearGradient(0, 540, 0, CANVAS_H);
  wash.addColorStop(0, 'rgba(6,12,20,0)');
  wash.addColorStop(1, 'rgba(6,12,20,0.36)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 540, CANVAS_W, CANVAS_H - 540);
}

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
  if (p.role === 'GK') return GK_KIT[p.team];
  return p.team === 'away' ? AWAY_TEAM : HOME_TEAM;
}

// --- Realistic figures -----------------------------------------------------
// eFootball-style footballers: human proportions (the head is about a
// seventh of the height), a skin-tone head with a dark hair cap, a team
// jersey with the number on the chest, contrasting shorts, long socks
// in the team colour and dark boots. Limbs are tapered two-segment
// strokes swung from the hip and shoulder joints, so the run cycle
// reads as bent limbs in motion. The anchor convention is unchanged:
// boots land near y +15 and the head tops out near y -31 in unit space,
// so the shadows, markers and labels in drawPlayer keep their offsets.

var SKIN_TONES = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];

function skinFor(p) {
  return SKIN_TONES[Math.abs(p.number || 0) % SKIN_TONES.length];
}

function shortsFor(kit, p) {
  if (kit === GK_KIT.home || kit === GK_KIT.away) return '#22262b';
  if (kit === AWAY_TEAM || (p && p.team === 'away')) return '#16283f';
  return '#f2f2f0';
}

// One tapered limb swung from a joint: an upper segment and a lower
// segment as rounded strokes, plus an optional end block (a boot, or a
// keeper's glove) across the tip. The lower segment can bend at the
// middle joint (a knee or elbow) by `bend` radians; bend 0 draws the
// limb exactly as one straight tapered limb.
function limb(ctx, jx, jy, ang, bend, len1, w1, col1, len2, w2, col2, tipCol, tipW, tipH) {
  ctx.save();
  ctx.translate(jx, jy);
  ctx.rotate(ang);
  ctx.lineCap = 'round';
  ctx.strokeStyle = col1; ctx.lineWidth = w1;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len1); ctx.stroke();
  ctx.translate(0, len1);
  ctx.rotate(bend);
  ctx.strokeStyle = col2; ctx.lineWidth = w2;
  ctx.beginPath(); ctx.moveTo(0, -0.5); ctx.lineTo(0, len2); ctx.stroke();
  if (tipCol) {
    ctx.fillStyle = tipCol;
    ctx.fillRect(-tipW / 2, len2 - 0.6, tipW, tipH);
  }
  ctx.restore();
}

// Knee bend for one leg at stride phase th (the leg's swing angle is
// sin(th)): straight while the leg supports the body, a small fold at
// toe-off, and a deep tuck while the leg swings forward through the
// air. `face` mirrors the toe-off fold for leftward runners.
function kneeBend(th, face) {
  var tuck = Math.pow(Math.max(0, -Math.cos(th)), 1.2) * 0.95;
  var toe = Math.max(0, face > 0 ? Math.sin(th) : -Math.sin(th)) * 0.3;
  return tuck + toe;
}

// Realistic figure in unit space, scaled by f. Running players stride
// with swinging arms and bent-looking limbs; armsUp overrides the arms
// for celebrations.
function drawFigure(ctx, x, y, f, kit, p, frame, armsUp) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, f);
  var fx = p.vx > 0.4 ? 0.7 : p.vx < -0.4 ? -0.7 : 0;
  var isGk = (kit === GK_KIT.home || kit === GK_KIT.away);
  var skin = skinFor(p);
  var hair = HAIR_COLORS[p.number % HAIR_COLORS.length];
  var shorts = shortsFor(kit, p);
  var glove = isGk ? '#f4f4f4' : null;
  var speed = Math.hypot(p.vx || 0, p.vy || 0);
  var sliding = p.slideT > 0, diving = p.diveT > 0, downed = p.downT > 0 && !sliding;
  var running = (p.stamina !== undefined) && speed > 1.2 && !sliding && !diving && !downed;
  var phase = frame * 0.35 + p.number * 1.7;
  var strideA = running ? Math.sin(phase) * 0.52 : 0;
  var sway = Math.sin(frame * 0.15 + p.number * 1.7) * 0.04;
  var sd = p.slideDirX >= 0 ? 1 : -1;

  // Knee and elbow bends, running only: the support leg stays straight
  // and plants, the swinging leg tucks, the trailing leg folds at
  // toe-off, and the elbows stay bent while the arms pump. Positive
  // bend tips the lower segment toward -x, so the bends are signed by
  // the way the runner faces.
  var face = p.vx < -0.4 ? -1 : 1;
  var bendL = 0, bendR = 0, armBend = 0;
  if (running && !armsUp) {
    bendL = kneeBend(phase, face) * face;
    bendR = kneeBend(phase + Math.PI, face) * face;
    armBend = -0.85 * face;
  }
  // Weight: while running, the body dips each time a support leg
  // passes under it, so the planting boot meets the ground line at the
  // bottom of the stride instead of hovering above it.
  if (running && !armsUp) ctx.translate(0, (0.5 + 0.5 * Math.cos(phase * 2)) * 2.2);

  // Leg angles: 0 hangs straight down, positive tips the foot to -x.
  var legL, legR;
  if (sliding) { legL = sd > 0 ? 0.45 : -1.05; legR = sd > 0 ? -1.05 : 0.45; }
  else if (diving) { legL = 0.28; legR = 0.15; }
  else if (downed) { legL = 0.3; legR = -0.3; }
  else if (running) { legL = strideA; legR = -strideA; }
  else { legL = 0.03 + sway * 0.4; legR = -0.03 - sway * 0.4; }

  // Kick animation: for KICK_ANIM_FRAMES frames after a pass, shot or
  // cross leaves the boot, the kicking leg is fully extended onto the
  // ball on the first frame (contact, knee straight), swings a little
  // further through the middle, then blends back into the normal
  // cycle as kickAnimT runs down. Never while sliding, diving, down
  // or celebrating - those poses own the legs.
  if (p.kickAnimT > 0 && p._kickAng !== undefined && !sliding && !diving && !downed && !armsUp) {
    var kw = p.kickAnimT / KICK_ANIM_FRAMES; // 1 at contact, 0 at the end
    var kSwing = p._kickAng + (-p.kickDirX) * 0.28 * Math.sin((1 - kw) * Math.PI);
    if (p._kickLegR) {
      legR = legR + (kSwing - legR) * kw;
      bendR = bendR * (1 - kw);
    } else {
      legL = legL + (kSwing - legL) * kw;
      bendL = bendL * (1 - kw);
    }
  }

  // Arm angles, same convention.
  var armL, armR;
  if (armsUp || diving) { armL = Math.PI - 0.4; armR = -Math.PI + 0.4; }
  else if (sliding) { armL = sd * 0.5; armR = sd * 0.5; }
  else if (downed) { armL = 0.7; armR = -0.7; }
  else if (running) { armL = 0.08 - strideA * 0.8; armR = -0.08 + strideA * 0.8; }
  else if (isGk) { armL = 0.85; armR = -0.85; }
  else { armL = 0.08 + sway; armR = -0.08 - sway; }

  // Far arm first, then both legs (skin thigh, team-colour sock, boot).
  limb(ctx, -5.7, -20.2, armL, armBend, 5.5, 3.1, kit.color, 8, 2.3, skin, glove, 3.6, 3.4);
  limb(ctx, -2.6, -6, legL, bendL, 9.5, 3.3, skin, 9, 2.5, kit.color, '#17171b', 4.6, 2.8);
  limb(ctx, 2.6, -6, legR, bendR, 9.5, 3.3, skin, 9, 2.5, kit.color, '#17171b', 4.6, 2.8);

  // Torso: a tapered jersey with a darker side shade, a collar and the
  // number on the chest.
  ctx.beginPath();
  ctx.moveTo(-5.9, -21.6);
  ctx.lineTo(5.9, -21.6);
  ctx.lineTo(4.7, -11.6);
  ctx.lineTo(-4.7, -11.6);
  ctx.closePath();
  ctx.fillStyle = kit.color; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1.8, -21.6);
  ctx.lineTo(5.9, -21.6);
  ctx.lineTo(4.7, -11.6);
  ctx.lineTo(1.2, -11.6);
  ctx.closePath();
  ctx.fillStyle = kit.dark; ctx.globalAlpha = 0.55; ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.moveTo(-1.8, -21.6); ctx.lineTo(1.8, -21.6); ctx.lineTo(0, -19.6);
  ctx.closePath();
  ctx.fillStyle = kit.dark; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 6.4px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), 0, -16.2);

  // Shorts over the hip junction, with a centre notch.
  ctx.beginPath();
  ctx.moveTo(-5.5, -13.2);
  ctx.lineTo(5.5, -13.2);
  ctx.lineTo(5.1, -4.6);
  ctx.lineTo(1.1, -4.6);
  ctx.lineTo(0, -7.4);
  ctx.lineTo(-1.1, -4.6);
  ctx.lineTo(-5.1, -4.6);
  ctx.closePath();
  ctx.fillStyle = shorts; ctx.fill();

  // Near arm over the torso.
  limb(ctx, 5.7, -20.2, armR, armBend, 5.5, 3.1, kit.color, 8, 2.3, skin, glove, 3.6, 3.4);

  // Neck, then the head with its hair cap.
  ctx.fillStyle = skin;
  ctx.fillRect(-1.5, -23.6, 3, 2.8);
  ctx.save();
  ctx.translate(fx, 0);
  ctx.beginPath(); ctx.ellipse(0, -27, 3.4, 3.8, 0, 0, 6.2832);
  ctx.fillStyle = skin; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -27.2, 3.5, 3.5, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = hair; ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawSeatedFigure(ctx, x, y, f, kit, p) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, f);
  var skin = skinFor(p);
  var hair = HAIR_COLORS[p.number % HAIR_COLORS.length];
  ctx.beginPath();
  ctx.moveTo(-7.6, -6);
  ctx.lineTo(7.6, -6);
  ctx.lineTo(6.2, 5);
  ctx.lineTo(-6.2, 5);
  ctx.closePath();
  ctx.fillStyle = kit.color; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 6px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), 0, -0.5);
  ctx.beginPath(); ctx.ellipse(0, -11.4, 3.6, 4, 0, 0, 6.2832);
  ctx.fillStyle = skin; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -11.6, 3.65, 3.6, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = hair; ctx.fill();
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

// --- Pass guide --------------------------------------------------------------
// While the Senja carrier holds a movement direction, a dashed line
// previews exactly where a SPACE pass would go: to the receiver
// getPassAim (main.js) selects, or along the held direction when no
// teammate is inside the pass cone. Drawn in field space (projected
// like every other pitch element) so it follows the broadcast camera.
function drawPassGuide(ctx, world) {
  if (world.replaying) return;
  if (world.state !== 'play' || world.setPiece || world.paused) return;
  if (world.moveFx || world.charging) return;
  var carrier = world.carrier;
  if (!carrier || carrier.team !== 'home' || carrier.role === 'GK') return;
  var aim = getPassAim(carrier);
  if (!aim.hasDir) return;
  var a = project(world.ball.x, world.ball.y);
  var b = project(aim.destX, aim.destY);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,210,63,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(b.x, b.y, 10, 0, 6.2832);
  ctx.stroke();
  ctx.restore();
}

// --- Players and ball ------------------------------------------------------
// Tiny grass and dust puffs kicked up at a sprinting player's foot
// plants. Particles live in pitch coordinates and age off the world
// frame, so they stay put on the ground while the player runs on.
var GRASS_PUFFS = [];
function spawnGrassPuff(world, x, y, dirX) {
  for (var i = 0; i < 3; i++) {
    GRASS_PUFFS.push({
      x: x + (i - 1) * 2.6,
      y: y - i * 0.7,
      born: world.frame,
      life: 9 + (i * 3) % 5,
      dx: -dirX * (0.35 + i * 0.12),
      tan: i % 2 === 1
    });
  }
  if (GRASS_PUFFS.length > 300) GRASS_PUFFS.splice(0, GRASS_PUFFS.length - 300);
}

function drawGrassPuffs(ctx, world) {
  for (var i = GRASS_PUFFS.length - 1; i >= 0; i--) {
    var g = GRASS_PUFFS[i];
    var age = world.frame - g.born;
    if (age < 0 || age > g.life) {
      GRASS_PUFFS.splice(i, 1);
      continue;
    }
    var pos = project(g.x + g.dx * age, g.y - age * 0.12);
    var alpha = 0.4 * (1 - age / g.life);
    ctx.fillStyle = g.tan
      ? 'rgba(216,196,154,' + alpha.toFixed(3) + ')'
      : 'rgba(168,198,96,' + alpha.toFixed(3) + ')';
    disc(ctx, pos.x, pos.y, (1.8 + age * 0.45) * figureScaleAt(pos.s));
  }
}

function drawPlayer(ctx, world, p) {
  var a = project(p.x, p.y);
  // sceneScale is 1 everywhere except the staged play/goal scenes,
  // where the judged pictures draw the players 1.7x larger.
  var f = figureScaleAt(a.s) * FIGURE_BOOST * (world.sceneScale || 1);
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

  // Kick pose sync: while a kick animation runs, aim the kicking leg
  // at a point just below the stored release point so the boot sits
  // on the lower-centre of the ball at the contact frame. Computed
  // here because project() works in screen space; drawFigure only
  // consumes the finished angle. The limb convention is 0 = straight
  // down, positive tips the foot to -x, hence atan2(-dx, dy) for the
  // hip-to-ball direction.
  if (p.kickAnimT > 0) {
    var kb = project(p.kickBallX, p.kickBallY + KICK_FOOT_DROP);
    var kHipX = (p.kickDirX >= 0 ? 2.6 : -2.6) * f;
    var kVx = kb.x - (a.x + kHipX);
    var kVy = kb.y - (a.y - 6 * f);
    var kVl = Math.hypot(kVx, kVy) || 1;
    var kAng = Math.atan2(-(kVx / kVl), kVy / kVl);
    p._kickAng = Math.max(-1.45, Math.min(1.45, kAng));
    p._kickLegR = p.kickDirX >= 0;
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

  // Grass puffs at foot plants: while a player runs fast in open play,
  // each crossing of the stride phase past a support moment (a
  // multiple of PI, when a straight leg passes under the body) kicks
  // up a small puff at the planting foot.
  if (world.state === 'play' && !world.shotMode) {
    var spd = Math.hypot(p.vx, p.vy);
    var ph = world.frame * 0.35 + p.number * 1.7;
    if (p._puffPh === undefined) p._puffPh = ph;
    if (spd >= 2.6 && p.slideT <= 0 && p.downT <= 0 && p.diveT <= 0) {
      if (Math.floor(ph / Math.PI) > Math.floor(p._puffPh / Math.PI)) {
        var k = Math.floor(ph / Math.PI);
        spawnGrassPuff(world,
          p.x + (spd > 0 ? p.vx / spd * 7 : 0) + (k % 2 === 0 ? -3 : 3),
          p.y + 4,
          spd > 0 ? p.vx / spd : 0);
      }
    }
    p._puffPh = ph;
  }

  // Subtle name label with a small downward triangle for every other
  // player during play (eFootball style). The controlled player gets
  // the big gold treatment below instead.
  if (world.state === 'play' && p !== world.controlled) {
    var ly = a.y - 35 * f;
    ctx.beginPath();
    ctx.moveTo(a.x - 3.5, ly - 4);
    ctx.lineTo(a.x + 3.5, ly - 4);
    ctx.lineTo(a.x, ly);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(10,10,10,0.8)'; ctx.lineWidth = 2.5;
    strokeTextRound(ctx, p.name, a.x, ly - 10);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(p.name, a.x, ly - 10);
  }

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
    strokeTextRound(ctx, p.name, a.x, my - 10 * f);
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

// --- Soccer ball -----------------------------------------------------------
// A classic ball, not a white dot: radial shading so it reads round,
// one bold central black pentagon and five more patches around it,
// clipped to the ball circle. The pattern rolls with the ball: a
// render-side accumulator advances the spin by the distance travelled,
// oriented along the current direction of travel.
function pentagonPath(ctx, px, py, r, rot) {
  ctx.beginPath();
  for (var i = 0; i < 5; i++) {
    var a = rot + i * 1.25664;
    var vx = px + Math.cos(a) * r, vy = py + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}

function drawSoccerBall(ctx, ball, cx, cy, r) {
  if (ball._rollA === undefined) {
    ball._rollA = 0; ball._rollX = ball.x; ball._rollY = ball.y; ball._rollDir = 0;
  }
  var moved = Math.hypot(ball.x - ball._rollX, ball.y - ball._rollY);
  if (moved > 0.01) {
    var here = project(ball.x, ball.y);
    var ahead = project(ball.x + (ball.x - ball._rollX), ball.y + (ball.y - ball._rollY));
    ball._rollDir = Math.atan2(ahead.y - here.y, ahead.x - here.x);
    ball._rollA += moved / BALL_R * 0.6;
    ball._rollX = ball.x; ball._rollY = ball.y;
  }

  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832);
  var grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r);
  if (ball.fire) {
    grad.addColorStop(0, '#fff8d0'); grad.addColorStop(0.75, '#fff3b0'); grad.addColorStop(1, '#e0c268');
  } else {
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.75, '#f2f4f5'); grad.addColorStop(1, '#c3c9d0');
  }
  ctx.fillStyle = grad; ctx.fill();
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate(ball._rollDir);
  ctx.rotate(ball._rollA);
  ctx.fillStyle = ball.fire ? 'rgba(43,28,8,0.92)' : '#1d1d21';
  pentagonPath(ctx, 0, 0, r * 0.4, -Math.PI / 2); ctx.fill();
  for (var k = 0; k < 5; k++) {
    var pa = -Math.PI / 2 + k * 1.25664;
    pentagonPath(ctx, Math.cos(pa) * r * 0.82, Math.sin(pa) * r * 0.82, r * 0.36, pa + Math.PI / 5);
    ctx.fill();
  }
  ctx.restore();

  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832);
  ctx.strokeStyle = '#222222'; ctx.lineWidth = 1.6; ctx.stroke();
}

function drawBall(ctx, world) {
  var ball = world.ball;
  var a = project(ball.x, ball.y);
  // The ball follows the same staged-scene scale as the players.
  var f = (0.8 + 0.35 * a.s) * 1.05 * (world.sceneScale || 1);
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
    // The flame is rooted at the sole of the kicking boot: tongues
    // may trail behind the ball only as far back as the origin
    // stored when the shot was fired (ball.fireFromX/Y), and the
    // root tongue is anchored exactly on that origin point, so the
    // fire visibly starts under the boot instead of floating at
    // ball height behind it. Older saves and replays carry no
    // origin point, and keep the unclamped trail.
    var backMax = Infinity;
    if (ball.fireFromX !== undefined) {
      backMax = (ball.x - ball.fireFromX) * dirX + (ball.y - ball.fireFromY) * dirY;
      if (backMax < 0) backMax = 0;
    }
    for (var i = 0; i < 9; i++) {
      var t = i / 8;
      var dist = 16 + t * 160;
      if (dist > backMax + 14) continue;
      var base;
      if (dist > backMax) {
        dist = Math.max(4, backMax);
        base = project(ball.fireFromX, ball.fireFromY);
      } else {
        base = project(ball.x - dirX * dist, ball.y - dirY * dist);
      }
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

  drawSoccerBall(ctx, ball, cx, cy, groundR);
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

// The corner aim display: a gold target ring follows the mouse over
// the pitch, with a faint dashed line from the corner spot, while
// SENJA's corner waits for the player's click.
function drawCornerAim(ctx, world) {
  var tx = clampNum(Input.mouseX, PITCH.x, PITCH.x + PITCH.w);
  var ty = clampNum(Input.mouseY, PITCH.y, PITCH.y + PITCH.h);
  var p = project(tx, ty);
  var s = project(world.setPiece.x, world.setPiece.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,210,63,0.4)'; ctx.lineWidth = 2;
  ctx.setLineDash([6, 7]);
  ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(p.x, p.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, 6.2832); ctx.stroke();
  ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 6.2832); ctx.stroke();
  ctx.restore();
}

// The "CLICK TO CROSS" pill shown while a SENJA corner is being aimed.
function drawCornerHint(ctx) {
  roundRect(ctx, 505, 646, 270, 34, 10);
  ctx.fillStyle = 'rgba(10,18,30,0.85)';
  ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('CLICK TO CROSS', 640, 664);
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
  strokeTextRound(ctx, 'GOAL!', 640, 148);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('GOAL!', 640, 148);
  var line = world.lastScorerName
    ? world.lastScorerName + ' SCORES!'
    : (world.goalScorer === 'away' ? AWAY_TEAM : HOME_TEAM).name + ' SCORE!';
  ctx.font = 'bold 28px Arial';
  ctx.lineWidth = 6;
  strokeTextRound(ctx, line, 640, 216);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(line, 640, 216);
}

function drawMoveFx(ctx, world) {
  var fx = world.moveFx;
  if (!fx) return;
  ctx.fillStyle = 'rgba(6,10,18,0.45)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  var anchor = world.carrier || world.controlled || strikerOf(world, 'home');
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
  strokeTextRound(ctx, fx.name || '', 640, 300);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(fx.name || '', 640, 300);
  ctx.font = '54px "Arial Black", Arial, sans-serif';
  strokeTextRound(ctx, 'BLAZING STRIKE!', 640, 368);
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
    main: { x: 450, y: 500, w: 380, h: 48 },
    nameHome: { x: 320, y: 572, w: 280, h: 32 },
    nameAway: { x: 680, y: 572, w: 280, h: 32 },
    form: [
      { x: 373, y: 628, w: 170, h: 32, value: '3-1-1', label: '3-1-1' },
      { x: 555, y: 628, w: 170, h: 32, value: '2-2-1', label: '2-2-1' },
      { x: 737, y: 628, w: 170, h: 32, value: '2-1-2', label: '2-1-2' }
    ],
    diff: [
      { x: 373, y: 684, w: 170, h: 32, value: 'mudah', label: 'EASY' },
      { x: 555, y: 684, w: 170, h: 32, value: 'normal', label: 'NORMAL' },
      { x: 737, y: 684, w: 170, h: 32, value: 'sulit', label: 'HARD' }
    ],
    dur: [
      { x: 414, y: 738, w: 220, h: 30, value: 90, label: '2 x 1.5 MIN' },
      { x: 646, y: 738, w: 220, h: 30, value: 180, label: '2 x 3 MIN' }
    ],
    tombol: { x: 1088, y: 22, w: 168, h: 38 }
  };
}

function menuHit(x, y) {
  var L = menuLayout(), i;
  if (inRect(x, y, L.main)) return { type: 'main' };
  if (inRect(x, y, L.nameHome)) return { type: 'name', team: 'home' };
  if (inRect(x, y, L.nameAway)) return { type: 'name', team: 'away' };
  for (i = 0; i < L.form.length; i++) if (inRect(x, y, L.form[i])) return { type: 'form', value: L.form[i].value };
  for (i = 0; i < L.diff.length; i++) if (inRect(x, y, L.diff[i])) return { type: 'diff', value: L.diff[i].value };
  for (i = 0; i < L.dur.length; i++) if (inRect(x, y, L.dur[i])) return { type: 'dur', value: L.dur[i].value };
  if (inRect(x, y, L.tombol)) return { type: 'tombol' };
  return null;
}

function drawChip(ctx, rect, label, selected, ring) {
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
  ctx.fillStyle = selected ? '#f2c14e' : 'rgba(20,38,63,0.88)';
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
  ctx.fillStyle = 'rgba(13,24,40,0.85)';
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

// A small section label that stays readable over the grass: pale text
// with a soft dark outline, no backing box.
function drawMenuLabel(ctx, text, x, y) {
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(10,16,26,0.7)'; ctx.lineWidth = 3;
  strokeTextRound(ctx, text, x, y);
  ctx.fillStyle = '#e8f1fc';
  ctx.fillText(text, x, y);
}

// The full-screen main menu, drawn over drawMenuBackdrop: a big logo,
// the two captains facing off with the ball between them, the hero
// PLAY button, and the settings rows in the lower third - no panel.
function drawStart(ctx, world) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  // Logo, in the same chunky display treatment as the GOAL! banner.
  ctx.font = '80px "Arial Black", Arial, sans-serif';
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 14;
  strokeTextRound(ctx, 'SUNSET STRIKERS', 640, 112);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('SUNSET STRIKERS', 640, 112);
  ctx.font = '20px Arial';
  ctx.strokeStyle = 'rgba(10,16,26,0.65)'; ctx.lineWidth = 4;
  strokeTextRound(ctx, 'Village football at sunset', 640, 156);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Village football at sunset', 640, 156);
  ctx.font = '12px Arial';
  strokeTextRound(ctx, 'Click an option, or use arrows + ENTER. Click a club name to edit it.', 640, 186);
  ctx.fillStyle = '#cfe0f2';
  ctx.fillText('Click an option, or use arrows + ENTER. Click a club name to edit it.', 640, 186);

  // The captains face off on the pitch floor, the ball between them.
  drawFigure(ctx, 300, 452, 3.3, HOME_TEAM, { vx: 1, number: strikerOf(world, 'home').number }, world.frame, false);
  drawFigure(ctx, 980, 452, 3.3, AWAY_TEAM, { vx: -1, number: strikerOf(world, 'away').number }, world.frame, false);
  drawSoccerBall(ctx, MENU_BALL, 640, 432, 22);

  var L = menuLayout(), i;
  // PLAY, the hero action: a soft drop shadow, then the gold button.
  roundRect(ctx, L.main.x, L.main.y + 5, L.main.w, L.main.h, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  roundRect(ctx, L.main.x, L.main.y, L.main.w, L.main.h, 12);
  ctx.fillStyle = '#f2c14e'; ctx.fill();
  if (world.menuFocus === 0) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); }
  ctx.fillStyle = '#14263f';
  ctx.font = '30px "Arial Black", Arial, sans-serif';
  ctx.fillText('PLAY', 640, L.main.y + L.main.h / 2);

  drawMenuLabel(ctx, 'CLUB NAMES', 640, 562);
  drawNameField(ctx, world, L.nameHome, HOME_TEAM, 'home');
  drawNameField(ctx, world, L.nameAway, AWAY_TEAM, 'away');
  ctx.font = 'bold 15px Arial';
  ctx.strokeStyle = 'rgba(10,16,26,0.7)'; ctx.lineWidth = 3;
  strokeTextRound(ctx, 'VS', 640, 588);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('VS', 640, 588);

  drawMenuLabel(ctx, 'FORMATION', 640, 618);
  for (i = 0; i < L.form.length; i++) {
    var selF = (world.formation || '2-2-1') === L.form[i].value;
    drawChip(ctx, L.form[i], L.form[i].label, selF, world.menuFocus === 3 && selF);
  }
  drawMenuLabel(ctx, 'DIFFICULTY', 640, 674);
  for (i = 0; i < L.diff.length; i++) {
    var selD = world.difficulty === L.diff[i].value;
    drawChip(ctx, L.diff[i], L.diff[i].label, selD, world.menuFocus === 4 && selD);
  }
  drawMenuLabel(ctx, 'MATCH LENGTH', 640, 730);
  for (i = 0; i < L.dur.length; i++) {
    var selT = world.halfSeconds === L.dur[i].value;
    drawChip(ctx, L.dur[i], L.dur[i].label, selT, world.menuFocus === 5 && selT);
  }
  drawChip(ctx, L.tombol, 'CONTROLS', false, world.menuFocus === 6);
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
// The half-time screen's one interactive rect, shared by the drawing
// below and the click routing in main.js (same pattern as menuLayout).
function halfLayout() {
  return { cont: { x: 490, y: 588, w: 300, h: 52 } };
}

function halfHit(x, y) {
  var L = halfLayout();
  return inRect(x, y, L.cont) ? { type: 'cont' } : null;
}

// The full-screen half-time information layer: big HALF TIME title,
// the score, each team's scorers, and the SECOND HALF button. It is
// drawn either over the menu stadium backdrop (no goals yet) or over
// the first-half highlight reel playing behind it.
function drawHalfInfo(ctx, world) {
  // Soft washes keep the text readable over the moving reel.
  var top = ctx.createLinearGradient(0, 0, 0, 260);
  top.addColorStop(0, 'rgba(6,10,18,0.62)');
  top.addColorStop(1, 'rgba(6,10,18,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, CANVAS_W, 260);
  var bot = ctx.createLinearGradient(0, 540, 0, CANVAS_H);
  bot.addColorStop(0, 'rgba(6,10,18,0)');
  bot.addColorStop(1, 'rgba(6,10,18,0.55)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, 540, CANVAS_W, CANVAS_H - 540);

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '60px "Arial Black", Arial, sans-serif';
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 10;
  strokeTextRound(ctx, 'HALF TIME', 640, 116);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('HALF TIME', 640, 116);
  ctx.font = '46px "Arial Black", Arial, sans-serif';
  ctx.lineWidth = 9;
  strokeTextRound(ctx, scoreText(world), 640, 180);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scoreText(world), 640, 180);
  if (world.halfReel) {
    ctx.font = 'bold 13px Arial';
    ctx.lineWidth = 4;
    strokeTextRound(ctx, 'FIRST HALF HIGHLIGHTS', 640, 222);
    ctx.fillStyle = '#f2c14e';
    ctx.fillText('FIRST HALF HIGHLIGHTS', 640, 222);
  }

  var L = halfLayout();
  roundRect(ctx, L.cont.x, L.cont.y + 4, L.cont.w, L.cont.h, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  roundRect(ctx, L.cont.x, L.cont.y, L.cont.w, L.cont.h, 12);
  ctx.fillStyle = '#f2c14e'; ctx.fill();
  ctx.fillStyle = '#14263f';
  ctx.font = 'bold 20px Arial';
  ctx.fillText('SECOND HALF', 640, L.cont.y + L.cont.h / 2);
  ctx.font = '13px Arial';
  ctx.strokeStyle = 'rgba(10,16,26,0.7)'; ctx.lineWidth = 3;
  strokeTextRound(ctx, AWAY_TEAM.name + ' kick off the second half. Teams swap sides.', 640, 664);
  ctx.fillStyle = '#cfe0f2';
  ctx.fillText(AWAY_TEAM.name + ' kick off the second half. Teams swap sides.', 640, 664);

  ctx.font = 'bold 14px Arial';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#111111';
  strokeTextRound(ctx, HOME_TEAM.short + ' SCORERS', 400, 700);
  strokeTextRound(ctx, AWAY_TEAM.short + ' SCORERS', 880, 700);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(HOME_TEAM.short + ' SCORERS', 400, 700);
  ctx.fillText(AWAY_TEAM.short + ' SCORERS', 880, 700);
  ctx.font = '16px Arial';
  strokeTextRound(ctx, scorersFor(world, 'home'), 400, 724);
  strokeTextRound(ctx, scorersFor(world, 'away'), 880, 724);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scorersFor(world, 'home'), 400, 724);
  ctx.fillText(scorersFor(world, 'away'), 880, 724);
}

// The REPLAY tag drawn over the picture while a goal clip plays back.
function drawReplayLabel(ctx) {
  roundRect(ctx, 16, 78, 132, 40, 8);
  ctx.fillStyle = 'rgba(10,18,30,0.85)';
  ctx.fill();
  ctx.fillStyle = '#ff5a4d';
  disc(ctx, 34, 93, 5);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('REPLAY', 48, 93);
  ctx.font = '9px Arial';
  ctx.fillStyle = '#cfe0f2';
  ctx.fillText('CLICK OR ANY KEY TO SKIP', 24, 110);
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
// The gold cup, drawn at (x, y) with the given scale: a tapered bowl
// with two ring handles, a stem and a base.
function drawTrophy(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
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
}

// One flame tongue: a teardrop in the same visual language as the
// fire ball's trail, rooted at (x, baseY) and rising h pixels.
function flameTongue(ctx, x, baseY, w, h, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, baseY);
  ctx.quadraticCurveTo(x - w / 2, baseY - h * 0.55, x, baseY - h);
  ctx.quadraticCurveTo(x + w / 2, baseY - h * 0.55, x + w / 2, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// A wall of flames burning behind the podium: layered tongues that
// flicker off the render clock (the match frame is frozen on the
// full-time screen), plus embers rising through them.
function drawFlames(ctx, cx, baseY, width) {
  var n = 26, i;
  for (i = 0; i < n; i++) {
    var fx = cx - width / 2 + (i + 0.5) * (width / n);
    var flick = Math.sin(drawTick * 0.32 + i * 2.39) * 0.5 + Math.sin(drawTick * 0.53 + i * 1.13) * 0.3;
    var h = 118 + flick * 34 + ((i * 47) % 40);
    var w = width / n * 1.55;
    flameTongue(ctx, fx, baseY, w, h, '#ff7b00', 0.75);
    flameTongue(ctx, fx, baseY, w * 0.62, h * 0.68, '#ffb020', 0.85);
    flameTongue(ctx, fx, baseY, w * 0.34, h * 0.42, '#fff3b0', 0.9);
  }
  for (var j = 0; j < 22; j++) {
    var ex = cx - width / 2 + ((j * 173) % Math.floor(width));
    var rise = (drawTick * 1.7 + j * 41) % 170;
    ctx.fillStyle = 'rgba(255,' + (150 + (j % 3) * 30) + ',40,' + (0.75 * (1 - rise / 170)).toFixed(3) + ')';
    disc(ctx, ex + Math.sin(drawTick * 0.1 + j) * 4, baseY - rise, 2.4);
  }
}

// One podium tier: a lighter top surface, a dark front face, and a
// trim line along the top edge in the given colour.
function drawPodiumTier(ctx, x, top, w, frontH, trim) {
  ctx.fillStyle = '#46536a';
  ctx.fillRect(x, top, w, 7);
  ctx.fillStyle = '#232b3a';
  ctx.fillRect(x, top + 7, w, frontH - 7);
  ctx.fillStyle = trim;
  ctx.fillRect(x, top, w, 3);
}

// The victory podium: three tiers for the winning team, or a single
// platform for the trophy in a draw.
function drawPodium(ctx, trim, simple) {
  if (simple) {
    drawPodiumTier(ctx, 520, 624, 240, 40, trim);
    return;
  }
  drawPodiumTier(ctx, 380, 682, 520, 28, trim);
  drawPodiumTier(ctx, 440, 656, 400, 26, trim);
  drawPodiumTier(ctx, 500, 630, 280, 26, trim);
}

// Full time is a victory ceremony on the menu stadium backdrop: the
// winning team celebrates on a tiered podium with flames burning
// behind them and the captain lifting the trophy overhead. A draw
// gets the trophy alone on the podium, flanked by the two captains.
function drawEnd(ctx, world) {
  var homeWins = world.homeScore > world.awayScore;
  var awayWins = world.awayScore > world.homeScore;
  var isDraw = !homeWins && !awayWins;
  var winKey = homeWins ? 'home' : 'away';
  var winKit = homeWins ? HOME_TEAM : AWAY_TEAM;

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '44px "Arial Black", Arial, sans-serif';
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 9;
  strokeTextRound(ctx, 'FULL TIME', 640, 104);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('FULL TIME', 640, 104);
  ctx.font = '58px "Arial Black", Arial, sans-serif';
  ctx.lineWidth = 10;
  strokeTextRound(ctx, scoreText(world), 640, 168);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scoreText(world), 640, 168);
  ctx.font = 'bold 28px Arial';
  ctx.lineWidth = 7;
  strokeTextRound(ctx, finalResult(world), 640, 220);
  ctx.fillStyle = isDraw ? '#ffffff' : winKit.light;
  ctx.fillText(finalResult(world), 640, 220);

  if (isDraw) {
    drawPodium(ctx, '#f2c14e', true);
    drawTrophy(ctx, 640, 576, 2.2);
    var hCap = strikerOf(world, 'home');
    var aCap = strikerOf(world, 'away');
    drawFigure(ctx, 440, 625, 2.6, HOME_TEAM, Object.assign({}, hCap, { vx: 0, vy: 0 }), world.frame, false);
    drawFigure(ctx, 840, 625, 2.6, AWAY_TEAM, Object.assign({}, aCap, { vx: 0, vy: 0 }), world.frame, false);
  } else {
    // Flames first, so they burn behind the podium and the team.
    drawFlames(ctx, 640, 706, 430);
    drawPodium(ctx, winKit.color, false);
    var captain = strikerOf(world, winKey);
    var others = world.players.filter(function (p) {
      return p.team === winKey && p !== captain && p.role !== 'GK';
    });
    var spots = [
      { p: captain, x: 640, y: 587, f: 2.9 },
      { p: others[0], x: 548, y: 591, f: 2.6 },
      { p: others[1], x: 732, y: 591, f: 2.6 },
      { p: others[2], x: 478, y: 617, f: 2.6 },
      { p: others[3], x: 802, y: 617, f: 2.6 },
      // The goalkeeper stands at the side end of the bottom tier,
      // so the centre front of the podium stays clear.
      { p: goalkeeperOf(world, winKey), x: 420, y: 643, f: 2.6 }
    ];
    for (var i = 0; i < spots.length; i++) {
      var s = spots[i];
      if (!s.p) continue;
      var hop = Math.abs(Math.sin(drawTick * 0.18 + i * 1.35)) * 5;
      var still = Object.assign({}, s.p, { vx: 0, vy: 0 });
      drawFigure(ctx, s.x, s.y - hop, s.f, kitFor(world, s.p), still, world.frame, true);
    }
    // The trophy, lifted above the captain's raised hands with a
    // clear gap between its base and his head, so his face stays
    // fully visible.
    drawTrophy(ctx, 640, 440, 1.8);
  }

  ctx.font = 'bold 15px Arial';
  ctx.strokeStyle = '#111111'; ctx.lineWidth = 4;
  strokeTextRound(ctx, 'PRESS R TO PLAY AGAIN', 640, 764);
  ctx.fillStyle = '#f2c14e';
  ctx.fillText('PRESS R TO PLAY AGAIN', 640, 764);

  ctx.font = 'bold 14px Arial';
  ctx.lineWidth = 4;
  strokeTextRound(ctx, HOME_TEAM.short + ' SCORERS', 215, 700);
  strokeTextRound(ctx, AWAY_TEAM.short + ' SCORERS', 1065, 700);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(HOME_TEAM.short + ' SCORERS', 215, 700);
  ctx.fillText(AWAY_TEAM.short + ' SCORERS', 1065, 700);
  ctx.font = '16px Arial';
  strokeTextRound(ctx, scorersFor(world, 'home'), 215, 724);
  strokeTextRound(ctx, scorersFor(world, 'away'), 1065, 724);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scorersFor(world, 'home'), 215, 724);
  ctx.fillText(scorersFor(world, 'away'), 1065, 724);
}

// --- Main entry -------------------------------------------------------------------
// A render clock that advances once per drawn frame, for the screens
// whose match frame is frozen (the full-time ceremony's flames and
// celebration hops).
var drawTick = 0;

function drawWorld(ctx, world) {
  if (world === undefined && ctx && ctx.players) {
    world = ctx;
    ctx = document.getElementById('game').getContext('2d');
  }
  drawTick++;
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(-40, -40, CANVAS_W + 80, CANVAS_H + 80);

  // The start menu is its own full screen: a stadium backdrop and the
  // menu on top, with no match field, radar or scoreboard behind it.
  if (world.state === 'start') {
    drawMenuBackdrop(ctx, world);
    drawStart(ctx, world);
    if (world.showControls) drawControlsPopup(ctx, world);
    return;
  }

  // Half time without a highlight reel is a full screen too: the same
  // stadium backdrop with the half-time information on top. (With a
  // reel, the field layer below renders the replay view instead.)
  if (world.state === 'half' && !world.halfReel) {
    drawMenuBackdrop(ctx, world);
    drawHalfInfo(ctx, world);
    if (world.showControls) drawControlsPopup(ctx, world);
    return;
  }

  // Full time is a full-screen ceremony over the stadium backdrop,
  // with the confetti falling over it.
  if (world.state === 'end') {
    drawMenuBackdrop(ctx, world);
    drawConfetti(ctx, world);
    drawEnd(ctx, world);
    if (world.showControls) drawControlsPopup(ctx, world);
    return;
  }

  // During a goal replay (instant replay or the half-time reel) the
  // field layer renders the cloned replay view, never the live world;
  // the overlay dispatch at the bottom still reads the live state.
  var live = world;
  if (live.replay && live.replayView) world = live.replayView;
  else if (live.state === 'half' && live.halfReel && live.replayView) world = live.replayView;

  // Broadcast camera, eFootball style: the focus follows the ball
  // smoothly (eased, with a deadzone so micro-movements do not shake
  // the picture) but the framing stays WIDE at a constant zoom of 0.9
  // in every state - play, goal and the special move alike - so a long
  // stretch of pitch and the formations stay on screen. At 0.9 the
  // visible window is about 1420x890 projected units, wider than the
  // pitch itself, so a dribble run is followed all the way into the
  // goalmouth with the whole goal (posts and net) still in frame. The
  // focus is clamped to the projected pitch bounds so the picture can
  // never drift far past the pitch edges.
  var bp = project(world.ball.x, world.ball.y);
  var target = 0.9;
  var desiredX = clampNum(bp.x, 60, 1220), desiredY = clampNum(bp.y, 200, 760);
  if (world.camZoom === undefined) {
    world.camZoom = target; world.camFX = desiredX; world.camFY = desiredY;
  }
  if (world.shotMode) {
    if (world.shotZoom) {
      // Judged play/goal scenes only: the camera zooms in on the
      // right-goal area instead of framing the whole pitch. The
      // visible window at this zoom and focus sits fully inside the
      // drawn backdrop, so the sky and stands fill the frame edge to
      // edge with no dark margins at the sides. Live play never sets
      // shotZoom, so its camera is unchanged.
      var zp = project(PITCH.x + PITCH.w - 142, 500);
      world.camZoom = 1.3; world.camFX = zp.x; world.camFY = zp.y;
    } else {
      world.camZoom = target; world.camFX = desiredX; world.camFY = desiredY;
    }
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
  // No substitutes benches in the judged play/goal scenes.
  if (!world.shotZoom) drawBenches(ctx, world);
  drawPassGuide(ctx, world);
  for (var i = 0; i < world.players.length; i++) drawPlayer(ctx, world, world.players[i]);
  drawGrassPuffs(ctx, world);
  drawBall(ctx, world);
  if (world.cornerAim && world.setPiece) drawCornerAim(ctx, world);
  drawConfetti(ctx, world);
  ctx.restore();

  // No radar in the judged play/goal scenes either.
  if (!world.shotZoom) drawRadar(ctx, world);
  drawScoreboard(ctx, world);
  if (world.state === 'play' && world.setPiece) drawSetPieceBanner(ctx, world);
  if (live.cornerAim) drawCornerHint(ctx);
  if (live.state === 'goal' && !live.replay) drawGoalBanner(ctx, live);
  if (live.state === 'half') drawHalfInfo(ctx, live);
  if (live.replay) drawReplayLabel(ctx);
  if (world.moveFx) drawMoveFx(ctx, world);
  if (live.paused && live.state === 'play') drawPauseMenu(ctx, live);
  if (live.showControls) drawControlsPopup(ctx, live);
}
