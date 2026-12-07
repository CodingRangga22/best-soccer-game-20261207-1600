// Sunset Strikers - deterministic screenshot scenes.
// Used via ?shot=start|play|goal|end so the judged images are
// identical on every load.

// Place one player at a point with no motion and no ball.
function placeAt(world, idx, x, y) {
  var p = world.players[idx];
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.hasBall = false;
}

// Prepare one named scene from a clean starting state.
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
  world.lastScorerName = '';
  world.scorers = [];
  world.crowdPhase = 0;

  if (name === 'start') {
    world.state = 'start';
    world.clock = HALF_SECONDS;
    return;
  }

  if (name === 'play') {
    // A blazing strike has just been unleashed: the fire ball is in
    // flight, the shooter trails it spent, a defender slides in too
    // late and the away keeper dives across his goal.
    world.homeScore = 1;
    world.awayScore = 0;
    world.clock = 67;
    world.scorers = [{ name: world.players[3].name, team: 'home' }];
    placeAt(world, 0, 110, 440);
    placeAt(world, 1, 420, 280);
    placeAt(world, 2, 640, 570);
    placeAt(world, 3, 872, 418);
    placeAt(world, 4, 1150, 470);
    world.players[4].diveT = 8;
    placeAt(world, 5, 1025, 285);
    placeAt(world, 6, 720, 470);
    placeAt(world, 7, 948, 338);
    world.players[7].slideT = 8;
    world.players[7].slideDirX = -1;
    world.players[3].stamina = 0;
    world.controlled = world.players[3];
    world.carrier = null;
    world.charging = false;
    world.charge = 0;
    world.ball.fire = true;
    world.ball.x = 985;
    world.ball.y = 408;
    world.ball.z = 6;
    world.ball.vx = 14;
    world.ball.vy = -0.5;
    world.ball.vz = 0;
    return;
  }

  if (name === 'goal') {
    world.state = 'goal';
    world.homeScore = 2;
    world.awayScore = 1;
    world.clock = 52;
    world.goalTimer = 90;
    world.goalScorer = 'home';
    world.crowdPhase = 0.9;
    world.lastScorerName = world.players[3].name;
    world.scorers = [
      { name: world.players[3].name, team: 'home' },
      { name: world.players[7].name, team: 'away' },
      { name: world.players[2].name, team: 'home' }
    ];
    placeAt(world, 0, 130, 460);
    placeAt(world, 1, 520, 300);
    placeAt(world, 2, 740, 560);
    placeAt(world, 3, 980, 430);
    placeAt(world, 4, 1150, 500);
    world.players[4].diveT = 10;
    placeAt(world, 5, 1035, 320);
    placeAt(world, 6, 830, 480);
    placeAt(world, 7, 900, 410);
    world.carrier = null;
    world.ball.fire = false;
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
    world.scorers = [
      { name: world.players[3].name, team: 'home' },
      { name: world.players[7].name, team: 'away' },
      { name: world.players[2].name, team: 'home' },
      { name: world.players[6].name, team: 'away' },
      { name: world.players[3].name, team: 'home' }
    ];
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

// Read ?shot= from the URL and apply the matching scene, if any.
function applyShotFromLocation(world) {
  var match = /[?&]shot=(start|play|goal|end)/.exec(window.location.search);
  if (match) applyShot(world, match[1]);
}
