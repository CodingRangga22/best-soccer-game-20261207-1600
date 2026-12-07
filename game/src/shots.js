// Deterministic screenshot scenes via ?shot=start|play|goal|end.

function placeAt(world, idx, x, y) {
  var p = world.players[idx];
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.hasBall = false;
}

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
    world.homeScore = 1;
    world.awayScore = 0;
    world.clock = 67;
    world.scorers = [{ name: world.players[3].name, team: 'home' }];

    placeAt(world, 0, 110, 490);
    placeAt(world, 1, 420, 354);
    placeAt(world, 2, 640, 601);
    placeAt(world, 3, 872, 472);
    placeAt(world, 4, 1150, 516);
    world.players[4].diveT = 8;
    placeAt(world, 5, 1025, 359);
    placeAt(world, 6, 720, 516);
    placeAt(world, 7, 948, 404);
    world.players[7].slideT = 8;
    world.players[7].slideDirX = -1;

    world.players[2].vx = 2.2;
    world.players[3].vx = 2.6;
    world.players[5].vx = -1.8;
    world.players[6].vx = -2.4;

    world.players[3].stamina = 0;
    world.controlled = world.players[3];
    world.carrier = null;
    world.charging = false;
    world.charge = 0;

    world.ball.fire = true;
    world.ball.x = 985;
    world.ball.y = 463;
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

    placeAt(world, 0, 130, 507);
    placeAt(world, 1, 520, 371);
    placeAt(world, 2, 740, 592);
    placeAt(world, 3, 980, 482);
    placeAt(world, 4, 1150, 541);
    world.players[4].diveT = 10;
    placeAt(world, 5, 1035, 388);
    placeAt(world, 6, 830, 524);
    placeAt(world, 7, 900, 465);

    world.carrier = null;
    world.ball.x = 1212;
    world.ball.y = 482;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.ball.fire = false;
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

    placeAt(world, 0, 120, 480);
    placeAt(world, 1, 380, 371);
    placeAt(world, 2, 450, 560);
    placeAt(world, 3, 800, 430);
    placeAt(world, 4, 1160, 480);
    placeAt(world, 5, 900, 371);
    placeAt(world, 6, 520, 640);
    placeAt(world, 7, 900, 560);

    world.carrier = null;
    world.ball.x = PITCH_CX;
    world.ball.y = PITCH_CY;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
  }
}

function applyShotFromLocation(world) {
  var search = window.location.search || '';
  var match = /[?&]shot=(start|play|goal|end)(?:&|$)/.exec(search);
  if (match) applyShot(world, match[1]);
}
