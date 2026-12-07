// Sunset Strikers - all canvas drawing: broadcast perspective pitch,
// chibi players, HUD, menus, banners, and overlays.

// The render uses a slightly stronger depth exponent than the config
// default so the far half of the pitch compresses harder on screen.
const CAM_EXP = 1.75;

// Projects a world point to screen space. t is the depth fraction down the
// pitch; s is the eased depth used for the trapezoid taper and scaling.
function project(wx, wy) {
  const t = (wy - PITCH.y) / PITCH.h;
  const s = Math.pow(Math.max(0, Math.min(1, t)), CAM_EXP);
  const y = VIEW_TOP + (VIEW_BOTTOM - VIEW_TOP) * s;
  const halfW = (PITCH.w / 2) * halfScaleAt(s);
  const nx = (wx - PITCH_CX) / (PITCH.w / 2);
  return { x: PITCH_CX + nx * halfW, y: y, s: s };
}

function depthS(wy) {
  const t = (wy - PITCH.y) / PITCH.h;
  return Math.pow(Math.max(0, Math.min(1, t)), CAM_EXP);
}

function halfScaleAt(s) {
  return 0.82 + 0.18 * s;
}

function figureScaleAt(s) {
  return 0.76 + 0.38 * s;
}

// Strokes a polyline through projected world points.
function viewLine(ctx, pts) {
  ctx.beginPath();
  pts.forEach((pt, i) => {
    const a = project(pt[0], pt[1]);
    if (i === 0) ctx.moveTo(a.x, a.y);
    else ctx.lineTo(a.x, a.y);
  });
  ctx.stroke();
}

// Fills and/or strokes a polygon through projected world points.
function viewPoly(ctx, pts, fill, stroke, lw) {
  ctx.beginPath();
  pts.forEach((pt, i) => {
    const a = project(pt[0], pt[1]);
    if (i === 0) ctx.moveTo(a.x, a.y);
    else ctx.lineTo(a.x, a.y);
  });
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

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The crowd is generated once from a fixed seed so it never flickers
// between frames.
const CROWD = (() => {
  const rand = mulberry32(20261207);
  const dots = [];
  for (let i = 0; i < 260; i++) {
    dots.push({
      x: rand() * CANVAS_W,
      y: HUD_H + 5 + rand() * (STAND_H - 10),
      r: 1.8 + rand() * 1.5,
      color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
      phase: rand() * Math.PI * 2
    });
  }
  return dots;
})();

function drawStands(ctx, world) {
  ctx.fillStyle = '#274b2f';
  ctx.fillRect(0, HUD_H, CANVAS_W, STAND_H);
  ctx.fillStyle = '#1d3a24';
  ctx.fillRect(0, HUD_H + STAND_H - 8, CANVAS_W, 8);
  const bouncing = world.state === 'goal';
  for (const d of CROWD) {
    const dy = bouncing ? Math.sin(world.frame * 0.3 + d.phase) * 2 : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y + dy, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  const label = HOME_TEAM.short + ' STAND';
  ctx.font = 'bold 13px Verdana';
  const w = label.length * 8 + 18;
  const cy = HUD_H + STAND_H / 2;
  ctx.fillStyle = 'rgba(8,16,28,0.65)';
  roundRect(ctx, 8, cy - 11, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 17, cy);
}

function drawBoards(ctx) {
  const top = project(PITCH.x, PITCH.y);
  const topR = project(PITCH.x + PITCH.w, PITCH.y);
  const bandY = top.y - 38;
  const totalW = topR.x - top.x;
  const gap = 10;
  const bw = (totalW - gap * 2) / 3;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    const x = top.x + i * (bw + gap);
    ctx.fillStyle = '#14263f';
    ctx.fillRect(x, bandY, bw, 30);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x, bandY + 26, bw, 4);
    ctx.font = 'bold 19px Verdana';
    ctx.fillText('SUNSET STRIKERS', x + bw / 2, bandY + 14);
  }
}

function drawPitch(ctx) {
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  // Mowing stripes, drawn as projected quads.
  const bands = 12;
  for (let i = 0; i < bands; i++) {
    const x0 = left + (PITCH.w / bands) * i;
    const x1 = left + (PITCH.w / bands) * (i + 1);
    viewPoly(ctx,
      [[x0, top], [x1, top], [x1, bottom], [x0, bottom]],
      i % 2 === 0 ? '#3da33d' : '#358f35', null);
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  // Outline and halfway line.
  viewPoly(ctx, [[left, top], [right, top], [right, bottom], [left, bottom]], null, '#ffffff', 2.5);
  viewLine(ctx, [[PITCH_CX, top], [PITCH_CX, bottom]]);
  // Center circle, sampled so it follows the perspective.
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const p = project(PITCH_CX + Math.cos(a) * 92, PITCH_CY + Math.sin(a) * 92);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  const spot = project(PITCH_CX, PITCH_CY);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(spot.x, spot.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Boxes on both sides.
  for (const side of [0, 1]) {
    const gx = side === 0 ? left : right;
    const inward = side === 0 ? 1 : -1;
    viewPoly(ctx, [
      [gx, top + 148], [gx + inward * 168, top + 148],
      [gx + inward * 168, bottom - 148], [gx, bottom - 148]
    ], null, '#ffffff', 2.5);
    viewPoly(ctx, [
      [gx, top + 236], [gx + inward * 64, top + 236],
      [gx + inward * 64, bottom - 236], [gx, bottom - 236]
    ], null, '#ffffff', 2.5);
    const ps = project(gx + inward * 118, PITCH_CY);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ps.x, ps.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  const corners = [
    [left, top, 0], [right, top, Math.PI / 2],
    [right, bottom, Math.PI], [left, bottom, Math.PI * 1.5]
  ];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = start + (i / 10) * (Math.PI / 2);
      const p = project(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const goalX = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const out = side === 0 ? -1 : 1;
    const ft = project(goalX, GOAL_TOP);
    const fb = project(goalX, GOAL_BOTTOM);
    const bt = { x: ft.x + out * 26, y: ft.y - 8 };
    const bb = { x: fb.x + out * 26, y: fb.y - 8 };
    ctx.beginPath();
    ctx.moveTo(ft.x, ft.y);
    ctx.lineTo(bt.x, bt.y);
    ctx.lineTo(bb.x, bb.y);
    ctx.lineTo(fb.x, fb.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const f = i / 4;
      ctx.beginPath();
      ctx.moveTo(ft.x + (fb.x - ft.x) * f, ft.y + (fb.y - ft.y) * f);
      ctx.lineTo(bt.x + (bb.x - bt.x) * f, bt.y + (bb.y - bt.y) * f);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(ft.x, ft.y);
    ctx.lineTo(bt.x, bt.y);
    ctx.moveTo(fb.x, fb.y);
    ctx.lineTo(bb.x, bb.y);
    ctx.stroke();
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ft.x, ft.y);
    ctx.lineTo(fb.x, fb.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bt.x, bt.y);
    ctx.lineTo(bb.x, bb.y);
    ctx.stroke();
  }
}

// The chibi figure is drawn at the origin in local units; the caller
// translates, scales, and rotates. kit is the shirt colors to use.
function drawFigure(ctx, world, p, kit, isGK) {
  const sp = Math.hypot(p.vx, p.vy);
  const swing = Math.sin(world.frame * 0.3 + p.number * 1.7) * Math.min(1, sp / 3) * 3;
  const fx = p.vx > 0.4 ? 1.6 : p.vx < -0.4 ? -1.6 : 0;
  ctx.lineCap = 'round';
  // Legs and shoes.
  ctx.strokeStyle = '#26262b';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-4, 5);
  ctx.lineTo(-5 + swing, 17);
  ctx.moveTo(4, 5);
  ctx.lineTo(5 - swing, 17);
  ctx.stroke();
  ctx.fillStyle = '#17171b';
  ctx.beginPath();
  ctx.arc(-5 + swing, 17, 2.6, 0, Math.PI * 2);
  ctx.arc(5 - swing, 17, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Shorts.
  ctx.fillStyle = kit.dark;
  ctx.fillRect(-8, 0, 16, 7);
  // Body with the shirt number.
  ctx.fillStyle = kit.color;
  roundRect(ctx, -9, -9, 18, 12, 5);
  ctx.fill();
  ctx.strokeStyle = kit.dark;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px Verdana';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), 0, -3);
  // Arms and hands (keepers get big white gloves).
  ctx.strokeStyle = kit.color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-9, -6);
  ctx.lineTo(-13, 3 + swing * 0.6);
  ctx.moveTo(9, -6);
  ctx.lineTo(13, 3 - swing * 0.6);
  ctx.stroke();
  ctx.fillStyle = isGK ? '#ffffff' : '#f2c79b';
  ctx.beginPath();
  ctx.arc(-13, 3 + swing * 0.6, isGK ? 3.6 : 2.6, 0, Math.PI * 2);
  ctx.arc(13, 3 - swing * 0.6, isGK ? 3.6 : 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Hair, face, eyes.
  ctx.fillStyle = HAIR_COLORS[p.number % HAIR_COLORS.length];
  ctx.beginPath();
  ctx.arc(fx, -18.5, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(fx, -15.9, 8.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#26262b';
  ctx.beginPath();
  ctx.arc(fx - 3, -15.6, 1.15, 0, Math.PI * 2);
  ctx.arc(fx + 3, -15.6, 1.15, 0, Math.PI * 2);
  ctx.fill();
}

// One player: shadow, control markers, figure, and the controlled player's
// name, stamina bar, and charge bar.
function drawPlayer(ctx, world, p) {
  const teamObj = p.team === 'home' ? HOME_TEAM : AWAY_TEAM;
  const isGK = p.role === 'GK';
  const kit = isGK ? GK_KIT[p.team] : teamObj;
  const a = project(p.x, p.y);
  const f = figureScaleAt(a.s) * FIGURE_BOOST;
  const isControlled = p === world.controlled && world.state === 'play';
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(a.x, a.y + 18 * f, 13 * f, 4.5 * f, 0, 0, Math.PI * 2);
  ctx.fill();
  if (isControlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(a.x, a.y + 18 * f, 17 * f, 6.5 * f, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.scale(f, f);
  if (p.diveT > 0) {
    ctx.rotate(p.team === 'home' ? 0.9 : -0.9);
  } else if (p.slideT > 0 || p.downT > 0) {
    ctx.rotate(p.slideDirX >= 0 ? 1.15 : -1.15);
    ctx.translate(0, 6);
  }
  drawFigure(ctx, world, p, kit, isGK);
  ctx.restore();
  if (!isControlled) return;
  // Is the BLAZING STRIKE armed right now?
  const gx = attackGoalX(world, 'home');
  const distGoal = Math.hypot(gx - p.x, GOAL_CY - p.y);
  const ultiReady = world.charging && world.charge >= 0.9 &&
    p.stamina >= 90 && distGoal > 280;
  // Gold triangle marker with a gentle bob.
  const bob = Math.sin(world.frame * 0.09 + p.number * 1.3) * 2;
  const my = a.y - 42 * f + bob;
  ctx.beginPath();
  ctx.moveTo(a.x - 6 * f, my);
  ctx.lineTo(a.x + 6 * f, my);
  ctx.lineTo(a.x, my + 8 * f);
  ctx.closePath();
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.strokeStyle = '#7a5c00';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // The player's parody name floats above the triangle; it turns orange
  // when the special move is ready to unleash.
  ctx.font = 'bold ' + Math.max(11, Math.round(13 * f)) + 'px Verdana';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 3;
  ctx.strokeText(p.name, a.x, my - 10 * f);
  ctx.fillStyle = ultiReady ? '#ffb020' : '#ffffff';
  ctx.fillText(p.name, a.x, my - 10 * f);
  // Stamina bar (gold once it reaches special-move territory).
  const sw = 46 * f;
  const frac = Math.max(0, Math.min(1, p.stamina / STAMINA_MAX));
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(a.x - sw / 2, a.y + 25 * f, sw, 6);
  ctx.fillStyle = p.stamina >= 90 ? '#ffd23f' : frac > 0.4 ? '#7be382' : '#ffb020';
  ctx.fillRect(a.x - sw / 2, a.y + 25 * f, sw * frac, 6);
  // Charge bar while X is held (orange when the special is armed).
  if (world.charge > 0) {
    const cw = 58 * f;
    const cy = a.y - 62 * f;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(a.x - cw / 2, cy, cw, 8);
    ctx.fillStyle = ultiReady ? '#ff7b00'
      : world.charge < 0.5 ? '#7be382'
      : world.charge < 0.85 ? '#ffd23f' : '#ff5a4d';
    ctx.fillRect(a.x - cw / 2, cy, cw * world.charge, 8);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(a.x - cw / 2, cy, cw, 8);
  }
}

// A small seated substitute for the benches.
function drawSeatedFigure(ctx, kit, number) {
  ctx.fillStyle = kit.dark;
  ctx.fillRect(-6, 6, 12, 3);
  ctx.fillStyle = kit.color;
  roundRect(ctx, -6, -2, 12, 9, 4);
  ctx.fill();
  ctx.fillStyle = HAIR_COLORS[number % HAIR_COLORS.length];
  ctx.beginPath();
  ctx.arc(0, -6.5, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(0, -5, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawBench(ctx, teamObj, cx) {
  ctx.fillStyle = teamObj.dark;
  roundRect(ctx, cx - 98, BENCH_Y + 4, 196, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Verdana';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(teamObj.short, cx, BENCH_Y + 14);
  const numbers = [5, 7, 11];
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(cx - 60 + i * 60, BENCH_Y + 34);
    ctx.scale(0.95, 0.95);
    drawSeatedFigure(ctx, teamObj, numbers[i]);
    ctx.restore();
  }
}

function drawBenches(ctx, world) {
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, BENCH_Y + 2);
  ctx.lineTo(CANVAS_W, BENCH_Y + 2);
  ctx.stroke();
  ctx.setLineDash([]);
  drawBench(ctx, HOME_TEAM, 320);
  drawBench(ctx, AWAY_TEAM, 960);
}

// The ball, with a fire trail while a BLAZING STRIKE is flying.
function drawBall(ctx, world) {
  const b = world.ball;
  const a = project(b.x, b.y);
  const f = 0.8 + 0.35 * a.s;
  const groundR = (BALL_R + b.z * 0.14) * f;
  const shadowR = Math.max(3, (BALL_R - b.z * 0.1) * f);
  const centerY = a.y - b.z * f;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(a.x, a.y, shadowR, shadowR * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (b.fire) {
    ctx.fillStyle = 'rgba(255,120,0,0.30)';
    ctx.beginPath();
    ctx.arc(a.x, centerY, groundR * 2.3, 0, Math.PI * 2);
    ctx.fill();
    const sp = ballSpeed(b);
    let dx = -1;
    let dy = 0;
    if (sp > 0.01) {
      dx = b.vx / sp;
      dy = b.vy / sp;
    }
    const flameColors = ['#ffe259', '#ffb020', '#ff7b00'];
    ctx.globalAlpha = 0.85;
    for (let i = 1; i <= 3; i++) {
      ctx.fillStyle = flameColors[i - 1];
      ctx.beginPath();
      ctx.arc(
        a.x - dx * i * groundR * 0.9 + (Math.random() * 6 - 3),
        centerY - dy * i * groundR * 0.9 + (Math.random() * 6 - 3),
        groundR * (1.15 - i * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = b.fire ? '#fff3b0' : '#ffffff';
  ctx.beginPath();
  ctx.arc(a.x, centerY, groundR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(a.x, centerY, groundR * 0.36, 0, Math.PI * 2);
  ctx.fill();
}

// Miniature pitch with live player dots, under the near touchline.
function drawRadar(ctx, world) {
  const x = 552;
  const y = 704;
  ctx.fillStyle = 'rgba(8,16,28,0.72)';
  roundRect(ctx, x, y, 176, 66, 8);
  ctx.fill();
  ctx.strokeStyle = '#3d5a80';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.strokeRect(x + 8, y + 8, 160, 50);
  ctx.beginPath();
  ctx.moveTo(x + 88, y + 8);
  ctx.lineTo(x + 88, y + 58);
  ctx.stroke();
  for (const p of world.players) {
    const teamObj = p.team === 'home' ? HOME_TEAM : AWAY_TEAM;
    ctx.fillStyle = teamObj.light;
    ctx.beginPath();
    ctx.arc(
      x + 8 + ((p.x - PITCH.x) / PITCH.w) * 160,
      y + 8 + ((p.y - PITCH.y) / PITCH.h) * 50,
      3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(
    x + 8 + ((world.ball.x - PITCH.x) / PITCH.w) * 160,
    y + 8 + ((world.ball.y - PITCH.y) / PITCH.h) * 50,
    2.5, 0, Math.PI * 2);
  ctx.fill();
}

// A translucent navy panel with a gold border, used by every menu.
function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,24,40,0.94)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawMenuChip(ctx, rect, label, selected, focused) {
  ctx.fillStyle = selected ? '#f2c14e' : 'rgba(13,24,40,0.92)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  if (focused) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    roundRect(ctx, rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8, 12);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#3d5a80';
    ctx.lineWidth = 1.5;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.stroke();
  }
  ctx.fillStyle = selected ? '#14263f' : '#ffffff';
  ctx.font = 'bold 16px Verdana';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
}

function drawScoreButton(ctx, rect, label, active) {
  ctx.fillStyle = active ? '#3a5a7d' : '#101c2e';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 14px Verdana';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
}

function drawScoreboard(ctx, world) {
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 20px Verdana';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET STRIKERS', 18, HUD_H / 2);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 11px Verdana';
  ctx.fillText(world.state === 'half' ? 'HALF TIME' : 'HALF ' + world.half + ' OF 2',
    18, HUD_H / 2 + 20);
  // Center score pill.
  const pillX = (CANVAS_W - 470) / 2;
  ctx.fillStyle = '#1c2f47';
  roundRect(ctx, pillX, (HUD_H - 48) / 2, 470, 48, 10);
  ctx.fill();
  ctx.strokeStyle = '#3a5a7d';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = 'bold 32px Verdana';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = HOME_TEAM.light;
  ctx.textAlign = 'center';
  ctx.fillText(HOME_TEAM.short, pillX + 78, HUD_H / 2);
  ctx.fillStyle = AWAY_TEAM.light;
  ctx.fillText(AWAY_TEAM.short, pillX + 392, HUD_H / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(world.homeScore + ' - ' + world.awayScore, pillX + 235, HUD_H / 2);
  // Clock box.
  ctx.fillStyle = '#101c2e';
  roundRect(ctx, CANVAS_W - 150, 8, 132, HUD_H - 16, 10);
  ctx.fill();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 32px Courier';
  ctx.textAlign = 'center';
  ctx.fillText(clockText(world), CANVAS_W - 84, HUD_H / 2);
  drawScoreButton(ctx, PAUSE_BTN, 'PAUSE', world.paused);
  drawScoreButton(ctx, MENU_BTN, 'KEYS', world.showControls);
}

function drawHintBar(ctx) {
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(0, CANVAS_H - 24, CANVAS_W, 24);
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '13px Verdana';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / ARROWS move   -   SPACE pass / slide   -   X hold to shoot   -   SHIFT sprint   -   CLICK pass toward click   -   H keys   -   R restart',
    CANVAS_W / 2, CANVAS_H - 12);
}

function drawControlsPopup(ctx) {
  ctx.fillStyle = 'rgba(6,10,18,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawPanel(ctx, 320, 200, 640, 340);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 30px Verdana';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CONTROLS', 640, 242);
  const rows = [
    ['Move', 'WASD / ARROWS'],
    ['Pass, or sliding tackle on defense', 'SPACE'],
    ['Shoot: hold to charge, release', 'X'],
    ['Sprint, drains stamina', 'SHIFT'],
    ['Pass toward the click', 'CLICK'],
    ['Open / close this list', 'H / KEYS'],
    ['Play again after FULL TIME', 'R']
  ];
  rows.forEach((row, i) => {
    const y = 276 + i * 27;
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px Verdana';
    ctx.textAlign = 'left';
    ctx.fillText(row[0], 356, y);
    ctx.fillStyle = '#14263f';
    roundRect(ctx, 754, y - 13, 170, 26, 7);
    ctx.fill();
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.font = 'bold 14px Verdana';
    ctx.textAlign = 'center';
    ctx.fillText(row[1], 839, y);
  });
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '14px Verdana';
  ctx.textAlign = 'center';
  ctx.fillText('Difficulty and match length are set on the start menu - teams swap sides at half time', 640, 477);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 15px Verdana';
  ctx.fillText('CLICK ANYWHERE TO CLOSE', 640, 505);
}

// Start menu geometry, shared by drawing and hit testing.
function menuLayout() {
  return {
    main: { x: 470, y: 262, w: 340, h: 56 },
    nameHome: { x: 356, y: 196, w: 252, h: 44 },
    nameAway: { x: 672, y: 196, w: 252, h: 44 },
    diff: [
      { x: 394, y: 358, w: 156, h: 42, value: 'mudah', label: 'EASY' },
      { x: 562, y: 358, w: 156, h: 42, value: 'normal', label: 'NORMAL' },
      { x: 730, y: 358, w: 156, h: 42, value: 'sulit', label: 'HARD' }
    ],
    dur: [
      { x: 423, y: 434, w: 210, h: 42, value: 90, label: '2 x 1.5 MIN' },
      { x: 647, y: 434, w: 210, h: 42, value: 180, label: '2 x 3 MIN' }
    ],
    tombol: { x: 495, y: 492, w: 290, h: 46 }
  };
}

function rectContains(r, mx, my) {
  return mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
}

function menuHit(mx, my) {
  const L = menuLayout();
  if (rectContains(L.main, mx, my)) return { type: 'main' };
  if (rectContains(L.nameHome, mx, my)) return { type: 'name', team: 'home' };
  if (rectContains(L.nameAway, mx, my)) return { type: 'name', team: 'away' };
  for (const chip of L.diff) {
    if (rectContains(chip, mx, my)) return { type: 'diff', value: chip.value };
  }
  for (const chip of L.dur) {
    if (rectContains(chip, mx, my)) return { type: 'dur', value: chip.value };
  }
  if (rectContains(L.tombol, mx, my)) return { type: 'tombol' };
  return null;
}

function drawNameField(ctx, world, rect, teamObj, teamKey) {
  const editing = world.editingName === teamKey;
  const focusIdx = teamKey === 'home' ? 1 : 2;
  ctx.fillStyle = 'rgba(13,24,40,0.92)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
  ctx.fill();
  if (editing) {
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 2.5;
  } else if (world.menuFocus === focusIdx) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
  } else {
    ctx.strokeStyle = '#3d5a80';
    ctx.lineWidth = 1.5;
  }
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
  ctx.stroke();
  let text = teamObj.name;
  if (editing) {
    text = world.nameBuffer + (Math.floor(world.frame / 30) % 2 === 0 ? '|' : '');
  }
  ctx.fillStyle = teamObj.light;
  ctx.font = 'bold 18px Verdana';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, rect.x + rect.w / 2, rect.y + rect.h / 2);
}

// Darkens the projected pitch behind modal banners.
function dimPitch(ctx, alpha) {
  viewPoly(ctx, [
    [PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h], [PITCH.x, PITCH.y + PITCH.h]
  ], 'rgba(8,16,28,' + alpha + ')', null);
}

function drawStart(ctx, world) {
  dimPitch(ctx, 0.45);
  drawPanel(ctx, 320, 76, 640, 540);
  const L = menuLayout();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 38px Verdana';
  ctx.fillText('SUNSET STRIKERS', 640, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px Verdana';
  ctx.fillText('Village football at sunset', 640, 146);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 13px Verdana';
  ctx.fillText('CLUB NAMES', 640, 172);
  ctx.font = 'bold 10px Verdana';
  ctx.fillText('YOUR CLUB', 482, 190);
  ctx.fillText('OPPONENT', 798, 190);
  drawNameField(ctx, world, L.nameHome, HOME_TEAM, 'home');
  drawNameField(ctx, world, L.nameAway, AWAY_TEAM, 'away');
  ctx.fillStyle = '#cfe0f2';
  ctx.font = 'bold 16px Verdana';
  ctx.fillText('VS', 640, 218);
  // PLAY button.
  ctx.fillStyle = '#f2c14e';
  roundRect(ctx, L.main.x, L.main.y, L.main.w, L.main.h, 12);
  ctx.fill();
  if (world.menuFocus === 0) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    roundRect(ctx, L.main.x - 4, L.main.y - 4, L.main.w + 8, L.main.h + 8, 14);
    ctx.stroke();
  }
  ctx.fillStyle = '#14263f';
  ctx.font = 'bold 26px Verdana';
  ctx.fillText('PLAY', 640, L.main.y + L.main.h / 2);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 13px Verdana';
  ctx.fillText('DIFFICULTY', 640, 348);
  for (const chip of L.diff) {
    const selected = world.difficulty === chip.value;
    drawMenuChip(ctx, chip, chip.label, selected, world.menuFocus === 3 && selected);
  }
  ctx.fillStyle = '#8fb6dd';
  ctx.fillText('MATCH LENGTH', 640, 424);
  for (const chip of L.dur) {
    const selected = world.halfSeconds === chip.value;
    drawMenuChip(ctx, chip, chip.label, selected, world.menuFocus === 4 && selected);
  }
  drawMenuChip(ctx, L.tombol, 'CONTROLS', false, world.menuFocus === 5);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = '12px Verdana';
  ctx.fillText('Click an option, or use arrows + ENTER. Click a club name to edit it.', 640, 580);
}

// Pause menu geometry, shared by drawing and hit testing.
function pauseLayout() {
  return {
    resume: { x: 520, y: 316, w: 240, h: 48 },
    restart: { x: 520, y: 380, w: 240, h: 48 },
    quit: { x: 520, y: 444, w: 240, h: 48 }
  };
}

function pauseHit(mx, my) {
  const L = pauseLayout();
  if (rectContains(L.resume, mx, my)) return { type: 'resume' };
  if (rectContains(L.restart, mx, my)) return { type: 'restart' };
  if (rectContains(L.quit, mx, my)) return { type: 'quit' };
  return null;
}

function drawPauseMenu(ctx, world) {
  ctx.fillStyle = 'rgba(6,10,18,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawPanel(ctx, 440, 240, 400, 320);
  const L = pauseLayout();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 40px Verdana';
  ctx.fillText('PAUSED', 640, 292);
  ctx.fillStyle = '#f2c14e';
  roundRect(ctx, L.resume.x, L.resume.y, L.resume.w, L.resume.h, 12);
  ctx.fill();
  if (world.pauseFocus === 0) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    roundRect(ctx, L.resume.x - 4, L.resume.y - 4, L.resume.w + 8, L.resume.h + 8, 14);
    ctx.stroke();
  }
  ctx.fillStyle = '#14263f';
  ctx.font = 'bold 20px Verdana';
  ctx.fillText('START', 640, L.resume.y + L.resume.h / 2);
  drawMenuChip(ctx, L.restart, 'RESTART', false, world.pauseFocus === 1);
  drawMenuChip(ctx, L.quit, 'QUIT', false, world.pauseFocus === 2);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = '12px Verdana';
  ctx.fillText('Click a button, or use arrows + ENTER. P / ESC resumes.', 640, 536);
}

function drawSetPieceBanner(ctx, world) {
  const labels = { throw: 'THROW-IN', corner: 'CORNER KICK', goalkick: 'GOAL KICK' };
  const sp = world.setPiece;
  const teamObj = sp.team === 'home' ? HOME_TEAM : AWAY_TEAM;
  ctx.fillStyle = 'rgba(8,16,28,0.85)';
  roundRect(ctx, 450, 648, 380, 36, 18);
  ctx.fill();
  ctx.strokeStyle = teamObj.color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Verdana';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labels[sp.type] + ' - ' + teamObj.short, 640, 667);
}

function drawGoalBanner(ctx, world) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 132px Verdana';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 12;
  ctx.strokeText('GOAL!', 640, PITCH_CY - 30);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('GOAL!', 640, PITCH_CY - 30);
  const teamObj = world.goalScorer === 'home' ? HOME_TEAM : AWAY_TEAM;
  const line = world.lastScorerName
    ? world.lastScorerName + ' SCORES!'
    : teamObj.name + ' SCORE!';
  ctx.font = 'bold 30px Verdana';
  ctx.lineWidth = 6;
  ctx.strokeText(line, 640, PITCH_CY + 40);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(line, 640, PITCH_CY + 40);
}

// The special move showcase, shown while the game is frozen.
function drawMoveFx(ctx, world) {
  if (!world.moveFx) return;
  ctx.fillStyle = 'rgba(6,10,18,0.45)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px Verdana';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 8;
  ctx.strokeText(world.moveFx.name, 640, 356);
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(world.moveFx.name, 640, 356);
  ctx.font = 'bold 36px Verdana';
  ctx.lineWidth = 6;
  ctx.strokeText('BLAZING STRIKE!', 640, 410);
  ctx.fillStyle = '#ff7b00';
  ctx.fillText('BLAZING STRIKE!', 640, 410);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px Verdana';
  ctx.fillText('an unstoppable fire shot', 640, 446);
}

function drawHalfBanner(ctx, world) {
  dimPitch(ctx, 0.5);
  drawPanel(ctx, 340, 230, 600, 230);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 44px Verdana';
  ctx.fillText('HALF TIME', 640, 282);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px Verdana';
  ctx.fillText(scoreText(world), 640, 330);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 12px Verdana';
  ctx.fillText('GOAL SCORERS', 640, 364);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px Verdana';
  ctx.fillText(scorersText(world), 640, 390);
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '15px Verdana';
  ctx.fillText(AWAY_TEAM.name + ' kick off the second half. Teams swap sides.', 640, 428);
}

function drawEnd(ctx, world) {
  dimPitch(ctx, 0.5);
  drawPanel(ctx, 290, 200, 700, 400);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 72px Verdana';
  ctx.fillText('FULL TIME', 640, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Verdana';
  ctx.fillText(scoreText(world), 640, 380);
  ctx.fillStyle = '#7be382';
  ctx.font = 'bold 28px Verdana';
  ctx.fillText(finalResult(world), 640, 438);
  ctx.fillStyle = '#8fb6dd';
  ctx.font = 'bold 12px Verdana';
  ctx.fillText('GOAL SCORERS', 640, 472);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px Verdana';
  ctx.fillText(scorersText(world), 640, 496);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 24px Verdana';
  ctx.fillText('PRESS R TO PLAY AGAIN', 640, 548);
}

// Draws the whole scene for the current world state.
function drawWorld(ctx, world) {
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(-20, -20, CANVAS_W + 40, CANVAS_H + 40);
  ctx.save();
  if (world.shake > 0.3) {
    const amp = world.shake * 0.5;
    ctx.translate((Math.random() * 2 - 1) * amp, (Math.random() * 2 - 1) * amp);
  }
  drawStands(ctx, world);
  ctx.fillStyle = '#26502e';
  ctx.fillRect(0, HUD_H + STAND_H, CANVAS_W, CANVAS_H - 24 - HUD_H - STAND_H);
  drawBoards(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  drawBenches(ctx, world);
  for (const p of world.players) drawPlayer(ctx, world, p);
  drawBall(ctx, world);
  drawRadar(ctx, world);
  drawScoreboard(ctx, world);
  drawHintBar(ctx);
  if (world.state === 'play' && world.setPiece) drawSetPieceBanner(ctx, world);
  if (world.state === 'start') drawStart(ctx, world);
  if (world.state === 'goal') drawGoalBanner(ctx, world);
  if (world.state === 'half') drawHalfBanner(ctx, world);
  if (world.state === 'end') drawEnd(ctx, world);
  if (world.moveFx) drawMoveFx(ctx, world);
  if (world.paused && world.state === 'play') drawPauseMenu(ctx, world);
  ctx.restore();
  if (world.showControls) drawControlsPopup(ctx);
}
