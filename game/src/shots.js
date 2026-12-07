// Sunset Strikers - adegan tangkapan layar yang deterministik.
// Dipakai lewat ?shot=start|play|goal|end untuk menghasilkan gambar
// penilaian yang sama persis di setiap pemuatan.

// Taruh satu pemain di titik tertentu tanpa gerak dan tanpa bola.
function placeAt(world, idx, x, y) {
  var p = world.players[idx];
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.hasBall = false;
}

// Siapkan satu adegan bernama dari keadaan awal yang bersih.
function applyShot(world, name) {
  world.shotMode = true;
  world.half = 1;
  world.dirHome = 1;
  resetKickoff(world, 'home');
  world.state = 'play';
  world.homeScore = 0;
  world.awayScore = 0;
  world.clock = HALF_SECONDS;
  world.goalTimer = 0;
  world.goalScorer = null;
  world.crowdPhase = 0;

  if (name === 'start') {
    world.state = 'start';
    world.clock = HALF_SECONDS;
    return;
  }

  if (name === 'play') {
    world.homeScore = 1;
    world.awayScore = 0;
    world.clock = 67;
    placeAt(world, 0, 110, 440);
    placeAt(world, 1, 420, 280);
    placeAt(world, 2, 640, 570);
    placeAt(world, 3, 830, 400);
    placeAt(world, 4, 1140, 430);
    placeAt(world, 5, 900, 300);
    placeAt(world, 6, 720, 470);
    placeAt(world, 7, 790, 350);
    var fw = world.players[3];
    fw.hasBall = true;
    world.carrier = fw;
    world.controlled = fw;
    world.ball.x = 852;
    world.ball.y = 422;
    world.ball.z = 0;
    world.ball.vx = 2.4;
    world.ball.vy = 1.1;
    world.ball.vz = 0;
    return;
  }

  if (name === 'goal') {
    world.state = 'goal';
    world.homeScore = 2;
    world.awayScore = 1;
    world.clock = 64;
    world.goalTimer = 90;
    world.goalScorer = 'home';
    world.crowdPhase = 0.9;
    placeAt(world, 0, 130, 460);
    placeAt(world, 1, 520, 300);
    placeAt(world, 2, 740, 560);
    placeAt(world, 3, 980, 430);
    placeAt(world, 4, 1150, 500);
    world.players[4].diveT = 10;
    placeAt(world, 5, 990, 340);
    placeAt(world, 6, 830, 480);
    placeAt(world, 7, 900, 410);
    world.carrier = null;
    world.ball.x = 1212;
    world.ball.y = 430;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    return;
  }

  if (name === 'end') {
    world.state = 'end';
    world.half = 2;
    world.homeScore = 3;
    world.awayScore = 2;
    world.clock = 0;
    world.winner = finalResult(world);
    placeAt(world, 0, 120, 428);
    placeAt(world, 1, 380, 300);
    placeAt(world, 2, 560, 428);
    placeAt(world, 3, 700, 428);
    placeAt(world, 4, 1160, 428);
    placeAt(world, 5, 900, 300);
    placeAt(world, 6, 720, 470);
    placeAt(world, 7, 640, 470);
    world.carrier = null;
    world.ball.x = PITCH_CX;
    world.ball.y = PITCH_CY;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    return;
  }
}
