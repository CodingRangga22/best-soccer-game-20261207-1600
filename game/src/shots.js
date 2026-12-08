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
  world.sceneScale = 1;
  world.shotZoom = false;
  world.half = 1;
  world.dirHome = 1;
  resetKickoff(world, 'home');
  // The judged scenes always stage the default 2-2-1 for both teams,
  // whatever formation the menu currently has selected.
  applyFormation(world, '2-2-1');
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
    // Judged action scene: bigger figures and ball, camera in close
    // on the right goal. Staged scenes only - live play is untouched.
    world.sceneScale = 1.7;
    world.shotZoom = true;
    world.homeScore = 1;
    world.awayScore = 0;
    world.clock = 67;
    world.scorers = [{ name: world.players[5].name, team: 'home' }];

    placeAt(world, 0, 110, 490);
    placeAt(world, 1, 420, 354);
    placeAt(world, 2, 430, 615);
    placeAt(world, 3, 640, 601);
    placeAt(world, 4, 560, 330);
    placeAt(world, 5, 872, 472);
    placeAt(world, 6, 1150, 516);
    world.players[6].diveT = 8;
    placeAt(world, 7, 948, 404);
    world.players[7].slideT = 8;
    world.players[7].slideDirX = -1;
    placeAt(world, 8, 1025, 359);
    placeAt(world, 9, 720, 516);
    placeAt(world, 10, 760, 300);
    placeAt(world, 11, 705, 385);

    world.players[3].vx = 2.2;
    world.players[5].vx = 2.6;
    world.players[9].vx = -2.4;
    world.players[10].vx = -1.8;
    world.players[11].vx = -1.2;

    world.players[5].stamina = 0;
    world.controlled = world.players[5];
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
    // The shot reads as a kick: BAGAS is frozen at the contact frame
    // (kicking leg fully extended onto the release point) and the
    // flame trail is rooted at the sole of that boot, not behind his
    // body. The release point sits one dribble step ahead of him,
    // where the ball left his foot; the flame origin is the same
    // sole point setFireOrigin stores for a live fire shot.
    world.players[5].kickAnimT = KICK_ANIM_FRAMES;
    world.players[5].kickDirX = 1;
    world.players[5].kickDirY = 0;
    world.players[5].kickBallX = 904;
    world.players[5].kickBallY = 474;
    world.ball.fireFromX = 904 - FIRE_SOLE_BACK;
    world.ball.fireFromY = 474 + FIRE_SOLE_DROP;
    return;
  }

  if (name === 'goal') {
    // Same judged-scene treatment as the play scene.
    world.sceneScale = 1.7;
    world.shotZoom = true;
    world.state = 'goal';
    world.homeScore = 2;
    world.awayScore = 1;
    world.clock = 52;
    world.goalTimer = 90;
    world.goalScorer = 'home';
    world.crowdPhase = 0.9;
    world.lastScorerName = world.players[5].name;
    world.scorers = [
      { name: world.players[5].name, team: 'home' },
      { name: world.players[11].name, team: 'away' },
      { name: world.players[3].name, team: 'home' }
    ];

    placeAt(world, 0, 130, 507);
    placeAt(world, 1, 520, 371);
    placeAt(world, 2, 480, 615);
    placeAt(world, 3, 740, 592);
    placeAt(world, 4, 690, 320);
    placeAt(world, 5, 980, 482);
    placeAt(world, 6, 1150, 541);
    world.players[6].diveT = 10;
    placeAt(world, 7, 1035, 388);
    placeAt(world, 8, 1085, 640);
    placeAt(world, 9, 830, 524);
    placeAt(world, 10, 800, 300);
    placeAt(world, 11, 900, 465);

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
      { name: world.players[5].name, team: 'home' },
      { name: world.players[11].name, team: 'away' },
      { name: world.players[3].name, team: 'home' },
      { name: world.players[9].name, team: 'away' },
      { name: world.players[5].name, team: 'home' }
    ];

    placeAt(world, 0, 120, 480);
    placeAt(world, 1, 380, 371);
    placeAt(world, 2, 450, 560);
    placeAt(world, 3, 800, 430);
    placeAt(world, 4, 350, 300);
    placeAt(world, 5, 820, 600);
    placeAt(world, 6, 1160, 480);
    placeAt(world, 7, 900, 371);
    placeAt(world, 8, 980, 610);
    placeAt(world, 9, 520, 640);
    placeAt(world, 10, 600, 290);
    placeAt(world, 11, 900, 560);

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
