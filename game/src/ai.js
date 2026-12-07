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
  if (distGoal < diff.shotRange) {
    tryShoot(world);
  } else if (pressDist < 46) {
    tryPass(world, dir, (GOAL_CY - p.y) * 0.002);
  } else {
    moveToward(p, gx, GOAL_CY + (p.y - GOAL_CY) * 0.55, speed);
  }
  clampToPitch(p, PLAYER_R);
}

// Rekan setim Senja versi MANUAL: tidak ada pengejar, tidak ada
// penekan. Pembawa bola dimainkan manusia, pemain yang sedang
// dikendalikan saat pemain aktif juga dilewati, kiper diatur fungsi
// kiper. Sisanya hanya menjaga titik formasi yang bergeser mengikuti
// bola, dengan lari pendukung gelandang dan penyerang saat Senja
// sedang menguasai bola.
function updateTeammates(world) {
  const ball = world.ball;
  const shift = (ball.x - PITCH_CX) * 0.28;
  const hasBall = teamHasBall(world, 'home');
  const mates = playersOf(world, 'home');
  for (let i = 0; i < mates.length; i++) {
    const p = mates[i];
    if (p.hasBall) continue;
    if (p === world.controlled && world.humanActive) continue;
    if (p.role === 'GK') continue;
    let tx = p.homeX + shift;
    let ty = p.homeY;
    if (hasBall && p.role === 'MF') {
      tx += 130 * world.dirHome;
      ty = p.homeY + (ball.y - PITCH_CY) * 0.25;
    }
    if (hasBall && p.role === 'FW' && world.carrier !== p) {
      if (world.dirHome > 0) {
        tx = Math.min(PITCH.x + PITCH.w - 140, p.homeX + shift + 170);
      } else {
        tx = Math.max(PITCH.x + 140, p.homeX + shift - 170);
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
    const sorted = playersOf(world, 'away').slice();
    sorted.sort(function (a, b) {
      const da = Math.sqrt((a.x - carrier.x) * (a.x - carrier.x) + (a.y - carrier.y) * (a.y - carrier.y));
      const db = Math.sqrt((b.x - carrier.x) * (b.x - carrier.x) + (b.y - carrier.y) * (b.y - carrier.y));
      return da - db;
    });
    if (sorted.length > 0) pressers.push(sorted[0]);
    const nearGoal = Math.abs(carrier.x - attackGoalX(world, 'home')) < 380;
    if (nearGoal && sorted.length > 1 && sorted[1].role !== 'GK') {
      pressers.push(sorted[1]);
    }
  }
  let chaser = null;
  if (!carrier && !world.setPiece) {
    chaser = nearestOutfielder(world, 'away', ball.x, ball.y, []);
  }
  const mates = playersOf(world, 'away');
  for (let i = 0; i < mates.length; i++) {
    const p = mates[i];
    if (p.role === 'GK') continue;
    if (p === carrier) {
      aiPlayCarrier(world, p);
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
    const diveSpeed = key === 'away' ? diff.awayGk : diff.homeGk;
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
      if (heading && ballSpeed > 9 && distGoal < 205 && ball.z < 40) {
        const frames = distGoal / Math.max(1, Math.abs(ball.vx));
        let interceptY = ball.y + ball.vy * frames + (Math.random() * 84 - 42);
        if (interceptY < GOAL_TOP + 10) interceptY = GOAL_TOP + 10;
        if (interceptY > GOAL_BOTTOM - 10) interceptY = GOAL_BOTTOM - 10;
        gk.diveX = goalX + dir * 14;
        gk.diveY = interceptY;
        gk.diveT = 16;
        moveToward(gk, gk.diveX, gk.diveY, diveSpeed);
      } else {
        moveToward(gk, goalX + dir * 30, PITCH_CY + (ball.y - PITCH_CY) * 0.34, 2.4);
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
