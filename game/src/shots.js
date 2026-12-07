// Sunset Strikers - deterministic screenshot scenes, used via
// ?shot=start|play|goal|end so the judged images are identical on every load.

// Places one player at an exact spot, standing still and off the ball.
function placeAt(world, idx, x, y) {
  const p = world.players[idx];
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.hasBall = false;
}

// Builds one frozen scene by name on top of a fresh kickoff world.
function applyShot(world, name) {
  // Common setup shared by every scene.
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
    // The untouched start menu over the kickoff formation.
    world.state = 'start';
    world.clock = HALF_SECONDS;
    return;
  }

  if (name === 'play') {
    // Open play: Senja lead 1-0 and the forward is charging the special
    // move while a Fajar defender slides in on him.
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
    placeAt(world, 7, 884, 380);
    // A Fajar defender mid sliding tackle, sliding left toward the carrier.
    world.players[7].slideT = 8;
    world.players[7].slideDirX = -1;
    const fw = world.players[3];
    fw.hasBall = true;
    fw.stamina = 96;
    world.carrier = fw;
    world.controlled = fw;
    // The special move is fully charged and armed, so the renderer shows
    // the fiery orange charge bar and orange name.
    world.charging = true;
    world.charge = 1;
    world.scorers = [{ name: world.players[3].name, team: 'home' }];
    world.ball.x = 852;
    world.ball.y = 422;
    world.ball.z = 0;
    world.ball.vx = 2.4;
    world.ball.vy = 1.1;
    world.ball.vz = 0;
    return;
  }

  if (name === 'goal') {
    // The goal celebration: Senja have just made it 2-1, the away keeper
    // is still on the ground after his dive and the ball sits in the net.
    world.state = 'goal';
    world.homeScore = 2;
    world.awayScore = 1;
    world.clock = 64;
    world.goalTimer = 90;
    world.goalScorer = 'home';
    world.crowdPhase = 0.9;
    world.lastScorerName = world.players[3].name;
    world.scorers = [
      { name: world.players[3].name, team: 'home' },
      { name: world.players[7].name, team: 'away' },
      { name: world.players[2].name, team: 'home' },
    ];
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
    // Full time: Senja win 3-2 and the result panel takes the screen.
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
      { name: world.players[3].name, team: 'home' },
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
