// Sunset Strikers: kecerdasan buatan.
//
// Filosofi kendali: Senja (tim pemain) dimainkan SEPENUHNYA manual.
// Pemain yang dikendalikan hanya bergerak dari masukan pemain, dan
// rekan Senja lainnya hanya menjaga posisi formasi yang bergeser
// mengikuti bola. Tidak ada satu pun pemain Senja yang mengejar bola
// lepas atau menekan lawan secara otomatis; bola lepas diambil sendiri
// oleh pemain dengan pemain yang sedang dikendalikan (kendali otomatis
// berpindah ke pemain Senja terdekat bola, diatur di main.js).
//
// Fajar (tim AI) tetap otomatis: pengejar mengambil bola lepas,
// penekan mengejar pembawa bola Senja, dan pembawa bolanya dimainkan
// AI. Kiper kedua tim tetap berperilaku sama: menjaga garis, menukik
// menepis tembakan, dan membagi bola hasil tangkapan.

// Jepit posisi pemain ke dalam lapangan yang menyusut sebesar margin.
function clampToPitch(p, margin) {
  const m = margin || 0;
  if (p.x < PITCH.x + m) p.x = PITCH.x + m;
  if (p.x > PITCH.x + PITCH.w - m) p.x = PITCH.x + PITCH.w - m;
  if (p.y < PITCH.y + m) p.y = PITCH.y + m;
  if (p.y > PITCH.y + PITCH.h - m) p.y = PITCH.y + PITCH.h - m;
}

// Melangkah menuju titik sasaran. Berhenti total bila sudah sangat
// dekat, supaya pemain tidak bergetar di titik tujuannya.
function moveToward(p, tx, ty, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 2) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  const step = Math.min(speed, dist);
  p.vx = (dx / dist) * step;
  p.vy = (dy / dist) * step;
  p.x += p.vx;
  p.y += p.vy;
}

// Pemain lapangan (bukan kiper) terdekat dari sebuah tim ke satu
// titik. Pemain di daftar exclude dilewati. Null bila tidak ada.
function nearestOutfielder(world, teamKey, x, y, exclude) {
  let best = null;
  let bestDist = Infinity;
  const daftar = playersOf(world, teamKey);
  for (let i = 0; i < daftar.length; i++) {
    const p = daftar[i];
    if (p.role === 'GK') continue;
    if (exclude && exclude.indexOf(p) !== -1) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// Cara AI memainkan pembawa bolanya. Sekarang hanya dipakai Fajar:
// giring ke arah gawang lawan, tembak bila sudah dalam jangkauan,
// umpan bila lawan terdekat sudah rapat, dan lari lebih kencang bila
// ruang di depan terbuka.
function aiPlayCarrier(world, p) {
  const diff = DIFFICULTY[world.difficulty];
  const gx = attackGoalX(world, p.team);
  const distGoal = Math.sqrt((gx - p.x) * (gx - p.x) + (GOAL_CY - p.y) * (GOAL_CY - p.y));
  const dir = attackDirOf(world, p.team);
  const foeKey = p.team === 'home' ? 'away' : 'home';
  const foes = playersOf(world, foeKey);
  let pressDist = Infinity;
  let openAhead = true;
  for (let i = 0; i < foes.length; i++) {
    const f = foes[i];
    if (f.role === 'GK') continue;
    const dx = f.x - p.x;
    const dy = f.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < pressDist) pressDist = d;
    if (dx * dir > 0 && d < 110) openAhead = false;
  }
  const speed = (openAhead ? 3.6 : 2.95) * diff.speed;
  // Tempo rem: pembawa bola Fajar wajib menggiring dulu sebelum boleh
  // melepas bola. Umpan baru boleh setelah 40 frame menguasai bola,
  // tembakan setelah 25 frame, supaya pemain punya waktu menekan dan
  // merebut bola alih-alih kebobolan sekejap setelah kickoff.
  p.possFrames = (p.possFrames || 0) + 1;
  if (distGoal < diff.shotRange && p.possFrames >= 25) {
    tryShoot(world);
  } else if (pressDist < 46 && p.possFrames >= 40) {
    tryPass(world, dir, (GOAL_CY - p.y) * 0.002);
  } else {
    moveToward(p, gx, GOAL_CY + (p.y - GOAL_CY) * 0.55, speed);
  }
  clampToPitch(p, PLAYER_R);
}

// Rekan setim Senja versi MANUAL: tidak ada pengejar, tidak ada
// penekan. Pembawa bola dimainkan manusia, pemain yang sedang
// dikendalikan SELALU dilewati (dia hanya digerakkan oleh input
// pemain di main.js), kiper diatur fungsi kiper. Sisanya hanya
// menjaga titik formasi yang bergeser mengikuti bola, dengan lari
// pendukung gelandang dan penyerang saat Senja sedang menguasai
// bola.
function updateTeammates(world) {
  const ball = world.ball;
  // Senja teammates HOLD their formation: the whole shape leans only
  // subtly toward the ball (a small shift, not a chase), so they read
  // as players keeping their positions while the user plays the game.
  const shift = (ball.x - PITCH_CX) * 0.15;
  const hasBall = teamHasBall(world, 'home');
  const mates = playersOf(world, 'home');
  for (let i = 0; i < mates.length; i++) {
    const p = mates[i];
    if (p.hasBall) continue;
    if (p === world.controlled) continue;
    if (p.role === 'GK') continue;
    if (!world.carrier && world.passFromGK && p === world.passTarget) {
      // The keeper's distribution is on its way to this man: he goes
      // to meet the ball instead of holding his formation spot while
      // an opponent sprints straight at it.
      moveToward(p, ball.x, ball.y, 2.6);
      clampToPitch(p, PLAYER_R);
      continue;
    }
    let tx = p.homeX + shift;
    let ty = p.homeY;
    if (hasBall && p.role === 'MF') {
      tx += 60 * world.dirHome;
      ty = p.homeY + (ball.y - PITCH_CY) * 0.18;
    }
    if (hasBall && p.role === 'FW' && world.carrier !== p) {
      if (world.dirHome > 0) {
        tx = Math.min(PITCH.x + PITCH.w - 140, p.homeX + shift + 80);
      } else {
        tx = Math.max(PITCH.x + 140, p.homeX + shift - 80);
      }
    }
    moveToward(p, tx, ty, 2.6);
    clampToPitch(p, PLAYER_R);
  }
}

// Fajar: pengejar mengambil bola lepas, satu atau dua penekan
// mengejar pembawa bola Senja, pembawa bola dimainkan AI, dan sisanya
// menjaga formasi yang bergeser mengikuti bola. Penekan kedua hanya
// ikut bila pembawa bola sudah dekat gawang Fajar.
function updateOpponents(world) {
  const ball = world.ball;
  const diff = DIFFICULTY[world.difficulty];
  const shift = (ball.x - PITCH_CX) * 0.28;
  const carrier = world.carrier;
  const pressers = [];
  if (carrier && carrier.team === 'home') {
    // Press cap: at most two Fajar outfielders may press the carrier,
    // and only when they are already in his neighbourhood (within
    // ~420px). Everyone else holds his formation spot instead of the
    // whole team converging on the carrier from anywhere on the pitch.
    // The second presser still only joins near Fajar's goal.
    const nearGoal = Math.abs(carrier.x - attackGoalX(world, 'home')) < 380;
    const candidates = [];
    const awayAll = playersOf(world, 'away');
    for (let i = 0; i < awayAll.length; i++) {
      const p = awayAll[i];
      if (p.role === 'GK' || p.downT > 0) continue;
      const d = Math.sqrt((p.x - carrier.x) * (p.x - carrier.x) + (p.y - carrier.y) * (p.y - carrier.y));
      if (d <= 420) candidates.push({ p: p, d: d });
    }
    candidates.sort(function (a, b) { return a.d - b.d; });
    if (candidates.length > 0) pressers.push(candidates[0].p);
    if (nearGoal && candidates.length > 1) pressers.push(candidates[1].p);
  }
  let chaser = null;
  if (!carrier && !world.setPiece) {
    if (world.passFromGK && world.passTarget && world.passTarget.team === 'away') {
      // Fajar's keeper has distributed to this man: he goes to meet
      // his own keeper's pass rather than holding his formation spot.
      chaser = world.passTarget;
    } else {
      // A player who is down (tackled stumble) cannot chase the loose
      // ball; the next man takes over.
      const downed = playersOf(world, 'away').filter(function (p) { return p.downT > 0; });
      chaser = nearestOutfielder(world, 'away', ball.x, ball.y, downed);
    }
  }
  const mates = playersOf(world, 'away');
  for (let i = 0; i < mates.length; i++) {
    const p = mates[i];
    if (p.role === 'GK') continue;
    if (p === carrier) {
      aiPlayCarrier(world, p);
      continue;
    }
    // A downed player stays on the ground until his stumble timer
    // runs out (timers tick in main.js); he does not chase or press.
    if (p.downT > 0) {
      clampToPitch(p, PLAYER_R);
      continue;
    }
    if (p === chaser) {
      moveToward(p, ball.x, ball.y, 3.3 * diff.speed);
      clampToPitch(p, PLAYER_R);
      continue;
    }
    if (pressers.indexOf(p) !== -1) {
      moveToward(p, carrier.x, carrier.y, 2.85 * diff.press);
    } else {
      let tx = p.homeX + shift + 40 * attackDirOf(world, 'away');
      const ty = p.homeY + (ball.y - PITCH_CY) * 0.2;
      if (carrier && carrier.team === 'away' && p.role === 'FW') {
        tx += 150 * attackDirOf(world, 'away');
      }
      moveToward(p, tx, ty, 2.6 * diff.speed);
    }
    clampToPitch(p, PLAYER_R);
  }
}

// Kiper kedua tim: yang memegang bola membaginya setelah jeda singkat,
// yang sedang menukik menyelesaikan tukikannya ke titik simpan, yang
// lain membaca tembakan yang mengarah ke gawangnya dan menukik ke
// titik potong di garis gawang, atau menjaga posisi di depan garis
// mengikuti tinggi bola.
function updateGoalkeepers(world) {
  const ball = world.ball;
  const diff = DIFFICULTY[world.difficulty];
  const keys = ['home', 'away'];
  for (let k = 0; k < keys.length; k++) {
    const key = keys[k];
    const gk = goalkeeperOf(world, key);
    if (!gk) continue;
    const goalX = ownGoalX(world, key);
    const dir = goalX === PITCH.x ? 1 : -1;
    // Senja's keeper gets a reaction bonus: he dives a touch faster
    // than the raw difficulty number so a manual team is not helpless.
    const diveSpeed = (key === 'away' ? diff.awayGk : diff.homeGk) * (key === 'home' ? 1.15 : 1);
    if (gk.hasBall) {
      gk.kickTimer++;
      if (gk.kickTimer > 40) {
        gk.kickTimer = 0;
        tryPass(world, attackDirOf(world, key), (gk.y - PITCH_CY) * 0.002);
      }
    } else if (gk.diveT > 0) {
      gk.diveT--;
      moveToward(gk, gk.diveX, gk.diveY, diveSpeed);
    } else {
      const ballSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
      const heading = goalX === PITCH.x ? ball.vx < -4 : ball.vx > 4;
      const distGoal = Math.abs(ball.x - goalX);
      // Senja's keeper reads shots earlier (longer trigger range) and
      // picks his intercept point far more accurately than Fajar's.
      // He also reacts to slow rollers, not just firm shots, and when a
      // loose ball is close to his goal he rushes out to smother it
      // instead of watching it trickle over the line.
      const diveRange = key === 'home' ? 300 : 205;
      const aimError = key === 'home' ? 12 : 42;
      const speedGate = key === 'home' ? 5 : 9;
      if (key === 'home' && !world.carrier && distGoal < 120 && ball.z < 40) {
        moveToward(gk, ball.x, ball.y, diveSpeed);
      } else if (heading && ballSpeed > speedGate && distGoal < diveRange && ball.z < 40) {
        const frames = distGoal / Math.max(1, Math.abs(ball.vx));
        let interceptY = ball.y + ball.vy * frames + (Math.random() * aimError * 2 - aimError);
        if (interceptY < GOAL_TOP + 10) interceptY = GOAL_TOP + 10;
        if (interceptY > GOAL_BOTTOM - 10) interceptY = GOAL_BOTTOM - 10;
        gk.diveX = goalX + dir * (key === 'home' ? 6 : 14);
        gk.diveY = interceptY;
        gk.diveT = 16;
        moveToward(gk, gk.diveX, gk.diveY, diveSpeed);
      } else {
        const track = key === 'home' ? 0.5 : 0.34;
        const guardSpeed = key === 'home' ? 3.2 : 2.4;
        const guardOff = key === 'home' ? 22 : 30;
        moveToward(gk, goalX + dir * guardOff, PITCH_CY + (ball.y - PITCH_CY) * track, guardSpeed);
      }
    }
    if (gk.x < PITCH.x - 6) gk.x = PITCH.x - 6;
    if (gk.x > PITCH.x + PITCH.w + 6) gk.x = PITCH.x + PITCH.w + 6;
    if (gk.y < GOAL_TOP - 40) gk.y = GOAL_TOP - 40;
    if (gk.y > GOAL_BOTTOM + 40) gk.y = GOAL_BOTTOM + 40;
  }
}

// Satu pintu masuk AI per frame: rekan manual, lawan otomatis, kiper.
function updateAI(world) {
  updateTeammates(world);
  updateOpponents(world);
  updateGoalkeepers(world);
}
