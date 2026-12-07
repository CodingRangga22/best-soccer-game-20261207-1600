// World state: player and ball objects plus the small pure helpers that
// describe the match (sides, score line, clock, result, scorer list).

function makePlayer(team, spec, name) {
  return {
    team: team,
    role: spec.role,
    number: spec.number,
    name: name,
    x: spec.x,
    y: spec.y,
    homeX: spec.x,
    homeY: spec.y,
    vx: 0,
    vy: 0,
    stamina: STAMINA_MAX,
    hasBall: false,
    tackleCount: 0,
    kickTimer: 0,
    diveT: 0,
    diveX: 0,
    diveY: 0,
    slideT: 0,
    slideDirX: 0,
    slideDirY: 0,
    downT: 0
  };
}

function createWorld() {
  // Deal the parody names out in a fresh random order, one per player.
  const names = PLAYER_NAMES.slice();
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = names[i];
    names[i] = names[j];
    names[j] = t;
  }
  const players = [];
  HOME_FORMATION.forEach((spec, i) => players.push(makePlayer('home', spec, names[i])));
  AWAY_FORMATION.forEach((spec, i) => players.push(makePlayer('away', spec, names[4 + i])));

  const world = {
    state: 'start',
    homeScore: 0,
    awayScore: 0,
    half: 1,
    dirHome: 1,
    halfTimer: 0,
    clock: HALF_SECONDS,
    ball: { x: PITCH_CX, y: PITCH_CY, z: 0, vx: 0, vy: 0, vz: 0, fire: false },
    players: players,
    carrier: null,
    controlled: null,
    goalTimer: 0,
    goalScorer: null,
    crowdPhase: 0,
    frame: 0,
    message: '',
    winner: '',
    shotMode: false,
    showControls: false,
    difficulty: 'normal',
    halfSeconds: HALF_SECONDS,
    menuFocus: 0,
    humanActive: false,
    lastTouch: 'home',
    noCatch: null,
    noCatchUntil: 0,
    passTarget: null,
    setPiece: null,
    setTimer: 0,
    shake: 0,
    charge: 0,
    charging: false,
    scorers: [],
    lastShooter: null,
    lastScorerName: '',
    moveFx: null,
    paused: false,
    pauseFocus: 0,
    editingName: null,
    nameBuffer: ''
  };
  world.carrier = players[3];
  players[3].hasBall = true;
  world.controlled = players[3];
  return world;
}

function resetKickoff(world, kickoffTeamKey) {
  for (const p of world.players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.tackleCount = 0;
    p.kickTimer = 0;
    p.diveT = 0;
    p.slideT = 0;
    p.downT = 0;
    p.stamina = STAMINA_MAX;
  }
  const kicker = kickoffTeamKey === 'home' ? world.players[3] : world.players[7];
  kicker.x = PITCH_CX;
  kicker.y = PITCH_CY + (kickoffTeamKey === 'home' ? 0 : 70);
  kicker.hasBall = true;
  world.carrier = kicker;
  world.ball.x = kicker.x;
  world.ball.y = kicker.y + 36;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.fire = false;
  world.controlled = kickoffTeamKey === 'home' ? world.players[3] : world.players[2];
  world.lastTouch = kickoffTeamKey;
  world.passTarget = null;
  world.setPiece = null;
  world.setTimer = 0;
  world.charge = 0;
  world.charging = false;
  world.moveFx = null;
}

function attackDirOf(world, key) {
  return key === 'home' ? world.dirHome : -world.dirHome;
}

function attackGoalX(world, key) {
  return attackDirOf(world, key) > 0 ? PITCH.x + PITCH.w : PITCH.x;
}

function ownGoalX(world, key) {
  return attackDirOf(world, key) > 0 ? PITCH.x : PITCH.x + PITCH.w;
}

function swapSides(world) {
  for (const p of world.players) {
    p.homeX = 2 * PITCH_CX - p.homeX;
    p.homeY = 2 * PITCH_CY - p.homeY;
  }
  world.dirHome = -world.dirHome;
}

function playersOf(world, key) {
  return world.players.filter(p => p.team === key);
}

function goalkeeperOf(world, key) {
  return world.players.find(p => p.team === key && p.role === 'GK') || null;
}

function teamHasBall(world, key) {
  return !!world.carrier && world.carrier.team === key;
}

function scoreText(world) {
  return HOME_TEAM.short + ' ' + world.homeScore + ' - ' + world.awayScore + ' ' + AWAY_TEAM.short;
}

function clockText(world) {
  const total = Math.max(0, Math.ceil(world.clock));
  const mm = Math.floor(total / 60);
  const ss = total % 60;
  return (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
}

function finalResult(world) {
  if (world.homeScore > world.awayScore) return HOME_TEAM.name + ' WINS';
  if (world.awayScore > world.homeScore) return AWAY_TEAM.name + ' WINS';
  return 'DRAW';
}

function scorersText(world) {
  if (!world.scorers.length) return 'No goals yet';
  const order = [];
  const counts = {};
  for (const g of world.scorers) {
    if (!(g.name in counts)) {
      counts[g.name] = 0;
      order.push(g.name);
    }
    counts[g.name]++;
  }
  return order.map(n => (counts[n] > 1 ? n + ' x' + counts[n] : n)).join(', ');
}

// Small deterministic random generator, used for stable crowd layouts.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
