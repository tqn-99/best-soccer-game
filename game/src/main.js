// main.js — wiring: game loop, player control, pass / shoot / tackle.
// One job: run the match — read input, update the world, draw the frame.

import { CANVAS_W, CANVAS_H, PITCH, PASS_SPEED, SHOT_SPEED, BASE_SPEED, SPRINT_SPEED, TEAMS, FORMATION_KEYS, SET_PIECE_CALLS, CROWD_GOOD_PASS, CROWD_SHOT_ON_TARGET, distance } from './config.js';
import { createInput, moveVector, isSprinting, wasPressed, endFrameInput } from './input.js';
import { updateBall, movePlayer, movePlayerToward, ballSpeed } from './physics.js';
import { updateStamina, staminaSpeedMult, isTired, totalStaminaUsed } from './stamina.js';
import { updateCrowd, addCrowd, crowdCheersGoal, crowdLosesBall, isRoaring } from './crowd.js';
import { updateTeammates, updateOpponents, updateGoalkeeper, choosePassTarget, formationSpot, aiDecideWithBall } from './ai.js';
import { createMatch, placeTeamsForKickoff, startKickoff, applySetPieceCall, scoreGoal, endMatch, resetMatch, isFullTime, matchMinute } from './match.js';
import { drawGame } from './render.js';
import { createSoundEngine } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const params = new URLSearchParams(window.location.search);
const input = createInput(canvas);
const sound = createSoundEngine();

const game = {
  match: null,
  controlled: null,
  time: 0,
  auto: params.get('auto') === '1',
  fast: params.get('fast') === '1',
  shotMode: params.get('shot') || null,
  menu: { homeTeamId: 'harbour', formation: '4-3-3' },
  tackleCooldown: 0,
  passCooldown: 0,
  shootCooldown: 0,
  autoTimer: 0,
  statusEl: document.getElementById('status'),
};

function newMatch() {
  // Opponent: a different team, random formation.
  const awayPool = TEAMS.filter((t) => t.id !== game.menu.homeTeamId);
  const awayTeam = awayPool[Math.floor(Math.random() * awayPool.length)];
  const awayFormation = FORMATION_KEYS[Math.floor(Math.random() * FORMATION_KEYS.length)];
  game.match = createMatch(game.menu.homeTeamId, awayTeam.id, game.menu.formation, awayFormation);
  game.controlled = game.match.home[3];
  setStatus('Pick your team and formation, then kick off.');
}

function setStatus(text) {
  if (game.statusEl) game.statusEl.textContent = text;
  window.__gameStatus = text;
}

// ---- player actions -------------------------------------------------------

function nearestHomeOutfieldToBall() {
  const ball = game.match.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of game.match.home) {
    if (p.role === 'GK') continue;
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function tryPass(player) {
  const match = game.match;
  if (game.passCooldown > 0 || match.ball.owner !== player) return;
  const dir = moveVector(input) || { x: player.facingX, y: 0 };
  const target = choosePassTarget(player, match.home, dir.x, dir.y);
  if (!target) return;
  game.passCooldown = 0.45;
  match.stats.passes += 1;
  match.ball.owner = null;
  match.ball.passTarget = target;
  const dx = target.x - match.ball.x;
  const dy = target.y - match.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  match.ball.vx = (dx / d) * PASS_SPEED;
  match.ball.vy = (dy / d) * PASS_SPEED;
  match.ball.vz = 0;
  match.ball.wasShot = false;
  sound.kick(0.8);
  setStatus(`Pass to #${target.number} — rest while the ball travels.`);
}

function doShoot(match, player) {
  const goalX = player.side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2 + (Math.random() * 60 - 30);
  const dx = goalX - match.ball.x;
  const dy = goalY - match.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  match.stats.shots += 1;
  match.ball.owner = null;
  match.ball.passTarget = null;
  match.ball.vx = (dx / d) * SHOT_SPEED;
  match.ball.vy = (dy / d) * SHOT_SPEED;
  match.ball.vz = 160 + Math.random() * 90; // the shot rises
  match.ball.wasShot = true;
  match.ball.saveChecked = false;
  sound.kick(1);
}

function tryShoot(player) {
  const match = game.match;
  if (game.shootCooldown > 0 || match.ball.owner !== player) return;
  game.shootCooldown = 0.8;
  doShoot(match, player);
  setStatus('Shot! Rising toward goal…');
}

function tryTackle(player) {
  const match = game.match;
  if (game.tackleCooldown > 0) return;
  const carrier = match.ball.owner;
  if (!carrier || carrier.side === 'home') return;
  if (distance(player.x, player.y, carrier.x, carrier.y) > 46) return;
  game.tackleCooldown = 0.9;
  match.stats.tackles += 1;
  // A tackle wins the ball cleanly about two times in three.
  if (Math.random() < 0.66) {
    match.ball.owner = player;
    match.ball.vx = 0;
    match.ball.vy = 0;
    crowdLosesBall(match.crowd);
    setStatus('Tackle won! Pass to rest, sprint to press.');
    sound.kick(0.6);
  }
}

// Automatic tackle when the controlled player runs into the carrier.
function autoTackle(player) {
  const carrier = game.match.ball.owner;
  if (!carrier || carrier.side === 'home') return;
  if (distance(player.x, player.y, carrier.x, carrier.y) < 26) tryTackle(player);
}

// ---- per-frame update -----------------------------------------------------

function updateControlledPlayer(dt) {
  const match = game.match;
  const player = game.controlled;
  if (!player) return;
  const dir = moveVector(input);
  const sprinting = isSprinting(input) && !!dir;
  const speed = (sprinting ? SPRINT_SPEED : BASE_SPEED) * staminaSpeedMult(player) * (isRoaring(match.crowd) ? 1.1 : 1);
  if (dir) movePlayer(player, dir.x, dir.y, speed, dt);
  updateStamina(player, dt, sprinting);
  if (wasPressed(input, 'Space')) tryPass(player);
  if (wasPressed(input, 'Enter')) tryShoot(player);
  if (wasPressed(input, 'KeyT')) tryTackle(player);
  autoTackle(player);
}

function updateAutoPlayer(dt) {
  // Demo / auto-play: the "player" is driven by the same AI as the opponents.
  const match = game.match;
  const player = game.controlled;
  if (!player) return;
  game.autoTimer -= dt;
  const ball = match.ball;
  if (ball.owner === player) {
    // Dribble upfield, then pass or shoot like the AI does.
    const goalX = PITCH.x + PITCH.w;
    const goalY = PITCH.y + PITCH.h / 2;
    const distToGoal = distance(player.x, player.y, goalX, goalY);
    if (distToGoal < 260 && game.shootCooldown <= 0) {
      tryShoot(player);
    } else if (game.autoTimer <= 0) {
      game.autoTimer = 1.6 + Math.random();
      if (Math.random() < 0.55) tryPass(player);
    }
    const dx = goalX - player.x;
    const dy = goalY - player.y;
    const d = Math.hypot(dx, dy) || 1;
    movePlayer(player, dx / d, dy / d, BASE_SPEED * 0.85, dt);
    updateStamina(player, dt, false);
  } else if (ball.owner && ball.owner.side === 'home') {
    const spot = formationSpot(player, match.homeFormation, true);
    movePlayerToward(player, spot.x, spot.y, BASE_SPEED * 0.7, dt);
    updateStamina(player, dt, false);
  } else {
    // Chase a loose ball — sprint only for the last stretch, so stamina lasts.
    const distToBall = distance(player.x, player.y, ball.x, ball.y);
    movePlayerToward(player, ball.x, ball.y, BASE_SPEED, dt);
    updateStamina(player, dt, distToBall < 160);
    autoTackle(player);
  }
}

function updatePlaying(dt) {
  const match = game.match;
  match.clockSeconds += dt * (game.fast ? 3 : 1);
  match.time += dt;
  game.tackleCooldown = Math.max(0, game.tackleCooldown - dt);
  game.passCooldown = Math.max(0, game.passCooldown - dt);
  game.shootCooldown = Math.max(0, game.shootCooldown - dt);

  // Switch control to the home outfield player nearest the ball.
  if (!game.auto) {
    const next = nearestHomeOutfieldToBall();
    if (next && next !== game.controlled) game.controlled = next;
  }

  if (game.auto) updateAutoPlayer(dt);
  else updateControlledPlayer(dt);

  // The home ball carrier (when it is not the controlled player) is driven by
  // the same AI brain as the opponents — otherwise they would stand still.
  if (match.ball.owner && match.ball.owner.side === 'home' && match.ball.owner !== game.controlled) {
    aiDecideWithBall(match.ball.owner, match.ball, (shooter) => doShoot(match, shooter), dt);
  }

  // AI for the rest of the home team, the away team and both keepers.
  updateTeammates(match.home.filter((p) => p !== game.controlled), match.ball, match.homeFormation, true, match.crowd, dt);
  updateOpponents(match.away, match.ball, match.awayFormation, false, match.crowd, dt, (shooter) => {
    doShoot(match, shooter);
  });
  updateGoalkeeper(match.home[0], match.ball, true, dt);
  updateGoalkeeper(match.away[0], match.ball, false, dt);

  // AI pass requests (teammates and opponents who decided to pass).
  for (const player of match.home.concat(match.away)) {
    if (player.aiPass && match.ball.owner === player) {
      player.aiPass = false;
      const mates = player.side === 'home' ? match.home : match.away;
      const target = choosePassTarget(player, mates, player.facingX, 0);
      if (target) {
        match.stats.passes += 1;
        match.ball.owner = null;
        match.ball.passTarget = target;
        const dx = target.x - match.ball.x;
        const dy = target.y - match.ball.y;
        const d = Math.hypot(dx, dy) || 1;
        match.ball.vx = (dx / d) * PASS_SPEED;
        match.ball.vy = (dy / d) * PASS_SPEED;
        sound.kick(0.7);
      }
    }
  }

  // Stamina for everyone else recovers while they jog.
  for (const player of match.home.concat(match.away)) {
    if (player !== game.controlled) updateStamina(player, dt, false);
  }

  // Pressing tackles: a defender right on the carrier can win the ball.
  const carrier = match.ball.owner;
  if (carrier) {
    for (const defender of match.home.concat(match.away)) {
      if (defender === carrier || defender.role === 'GK' || defender.side === carrier.side) continue;
      if (distance(defender.x, defender.y, carrier.x, carrier.y) < 24 && Math.random() < dt * 0.9) {
        match.ball.owner = defender;
        match.ball.vx = 0;
        match.ball.vy = 0;
        match.stats.tackles += 1;
        if (carrier.side === 'home') crowdLosesBall(match.crowd);
        if (defender.side === 'home') addCrowd(match.crowd, 1); // winning it back lifts the crowd
        break;
      }
    }
  }

  // Ball pickup: a player arriving at a slow loose ball takes possession
  // (this is also how interceptions happen — a defender in the passing lane
  // wins a ball that has lost its pace).
  if (!match.ball.owner && ballSpeed(match.ball) < 220) {
    let bestPickup = null;
    let bestPickupD = 22;
    for (const candidate of match.home.concat(match.away)) {
      const d = distance(candidate.x, candidate.y, match.ball.x, match.ball.y);
      if (d < bestPickupD) {
        bestPickupD = d;
        bestPickup = candidate;
      }
    }
    if (bestPickup) {
      match.ball.owner = bestPickup;
      match.ball.vx = 0;
      match.ball.vy = 0;
      match.ball.vz = 0;
      match.ball.passTarget = null;
      if (bestPickup.side === 'home') game.controlled = bestPickup;
    }
  }

  // Keeper save: a fast ball near the keeper's gloves can be parried away.
  // One dice roll per shot — the keeper does not get a save every frame.
  for (const keeper of [match.home[0], match.away[0]]) {
    const goalLineX = keeper.side === 'home' ? PITCH.x : PITCH.x + PITCH.w;
    const movingTowardGoal = keeper.side === 'home' ? match.ball.vx < 0 : match.ball.vx > 0;
    if (
      !match.ball.owner && !match.ball.saveChecked && movingTowardGoal &&
      Math.abs(match.ball.x - goalLineX) < 60 &&
      distance(keeper.x, keeper.y, match.ball.x, match.ball.y) < 34
    ) {
      match.ball.saveChecked = true;
      if (Math.random() < 0.35) {
        match.ball.vx = -match.ball.vx * 0.5;
        match.ball.vy = (Math.random() * 2 - 1) * 220;
        match.ball.vz = 120;
        match.ball.wasShot = false;
        setStatus('Saved by the keeper!');
        sound.kick(0.7);
      }
    }
  }

  // Ball flight, pass completion, goals.
  const result = updateBall(match.ball, dt);
  const ball = match.ball;
  if (ball.passTarget && !ball.owner) {
    const target = ball.passTarget;
    if (distance(ball.x, ball.y, target.x, target.y) < 26 || ballSpeed(ball) < 40) {
      ball.owner = target;
      ball.passTarget = null;
      ball.vx = 0;
      ball.vy = 0;
      match.stats.passesCompleted += 1;
      addCrowd(match.crowd, CROWD_GOOD_PASS);
      if (target.side === 'home') game.controlled = target;
    }
  }
  // A shot that reaches the goal line inside the mouth is on target.
  if (ball.wasShot && (ball.x < PITCH.x + 30 || ball.x > PITCH.x + PITCH.w - 30)) {
    addCrowd(match.crowd, CROWD_SHOT_ON_TARGET);
    match.stats.shotsOnTarget += 1;
    ball.wasShot = false;
  }
  if (result === 'home-goal' || result === 'away-goal') {
    const side = result === 'home-goal' ? 'home' : 'away';
    scoreGoal(match, side);
    crowdCheersGoal(match.crowd);
    sound.cheer();
    sound.whistle(false);
    setStatus(`${match.lastGoalText} — crowd +20!`);
  }

  updateCrowd(match.crowd, dt, game.time);

  if (isFullTime(match)) {
    match.stats.staminaUsed = totalStaminaUsed(match.home.concat(match.away));
    endMatch(match);
    sound.whistle(true);
    setStatus(`Full-time: ${match.winnerText}`);
  }
}

// ---- menus ----------------------------------------------------------------

function handleMenuClick() {
  if (!input.clicked) return;
  const { x, y } = { x: input.clickX, y: input.clickY };
  // Team cards.
  TEAMS.forEach((team, i) => {
    const cardX = 60 + i * 220;
    if (x >= cardX && x <= cardX + 200 && y >= 224 && y <= 298) {
      game.menu.homeTeamId = team.id;
      newMatch();
      sound.click();
    }
  });
  // Formation buttons.
  FORMATION_KEYS.forEach((key, i) => {
    const bx = 180 + i * 210;
    if (x >= bx && x <= bx + 190 && y >= 346 && y <= 402) {
      game.menu.formation = key;
      newMatch();
      sound.click();
    }
  });
  // Start button.
  if (x >= CANVAS_W / 2 - 150 && x <= CANVAS_W / 2 + 150 && y >= 430 && y <= 484) {
    startKickoff(game.match, 'KICKOFF');
    sound.whistle(false);
    setStatus('Kick-off! Pass to rest, sprint to press.');
  }
}

function handleSetPieceKeys() {
  if (wasPressed(input, 'Digit1')) applySetPieceCall(game.match, SET_PIECE_CALLS[0].id);
  if (wasPressed(input, 'Digit2')) applySetPieceCall(game.match, SET_PIECE_CALLS[1].id);
  if (wasPressed(input, 'Digit3')) applySetPieceCall(game.match, SET_PIECE_CALLS[2].id);
  if (input.clicked) {
    const { x, y } = { x: input.clickX, y: input.clickY };
    SET_PIECE_CALLS.forEach((call, i) => {
      const bx = (CANVAS_W - 620) / 2 + 20 + i * 200;
      if (x >= bx && x <= bx + 180 && y >= 272 && y <= 350) {
        applySetPieceCall(game.match, call.id);
        sound.click();
      }
    });
  }
}

// ---- screenshot staging ---------------------------------------------------
// ?shot=cover|pass|goal|fulltime renders a real game state for screenshots.

function stageShot(mode) {
  const match = game.match;
  match.phase = 'playing';
  const setClock = (minute) => { match.clockSeconds = minute / (90 / 180); };
  if (mode === 'cover') {
    match.score = [1, 0];
    setClock(23);
    placeTeamsForKickoff(match, 'home');
    match.ball.owner = match.home[3];
    match.home[1].stamina = 42;
    match.home[2].stamina = 24; // one TIRED player, visible in the cover
    match.home[3].stamina = 71;
    match.crowd.meter = 64;
    setStatus('Kick-off! Pass to rest, sprint to press.');
  } else if (mode === 'pass') {
    match.score = [1, 1];
    setClock(57);
    placeTeamsForKickoff(match, 'home');
    const passer = match.home[2];
    const target = match.home[3];
    passer.x = PITCH.x + 300;
    passer.y = PITCH.y + 180;
    target.x = PITCH.x + 560;
    target.y = PITCH.y + 300;
    match.ball.x = PITCH.x + 420;
    match.ball.y = PITCH.y + 235;
    match.ball.vx = 380;
    match.ball.vy = 160;
    match.ball.owner = null;
    match.ball.passTarget = target;
    match.ball.trail = [
      { x: PITCH.x + 310, y: PITCH.y + 185, z: 0 },
      { x: PITCH.x + 350, y: PITCH.y + 205, z: 0 },
      { x: PITCH.x + 390, y: PITCH.y + 222, z: 0 },
    ];
    game.controlled = target;
    match.home[1].stamina = 58;
    passer.stamina = 36;
    target.stamina = 82;
    match.crowd.meter = 73; // ROARING
    setStatus('Pass to #4 — rest while the ball travels.');
  } else if (mode === 'goal') {
    match.score = [2, 1];
    setClock(68);
    match.phase = 'goal';
    match.goalScorerSide = 'home';
    match.lastGoalText = 'GOAL! Harbour Lights score!';
    match.ball.x = PITCH.x + PITCH.w - 30;
    match.ball.y = PITCH.y + PITCH.h / 2;
    match.ball.owner = null;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.crowd.meter = 96;
    match.crowd.goalFlash = 3;
    match.crowd.excitement = 1;
    game.controlled = match.home[3];
    setStatus('GOAL! Harbour Lights score! — crowd +20!');
  } else if (mode === 'fulltime') {
    match.score = [3, 2];
    setClock(90);
    match.stats = { shots: 11, shotsOnTarget: 6, passes: 34, passesCompleted: 29, tackles: 7, goals: 5 };
    match.stats.staminaUsed = 612;
    match.crowd.meter = 88;
    endMatch(match);
    game.controlled = match.home[3];
    setStatus('Full-time: Harbour Lights WIN 3 - 2!');
  }
  match.phaseTimer = 0;
}

// ---- main loop ------------------------------------------------------------

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  game.time += dt;
  const match = game.match;

  if (match.phase === 'menu') {
    if (wasPressed(input, 'Enter')) {
      startKickoff(match, 'KICKOFF');
      sound.whistle(false);
    }
    handleMenuClick();
  } else if (match.phase === 'setpiece') {
    handleSetPieceKeys();
    // Auto-play picks a call by itself after a second.
    if (game.auto) {
      match.phaseTimer += dt;
      if (match.phaseTimer > 1) applySetPieceCall(match, SET_PIECE_CALLS[Math.floor(Math.random() * 3)].id);
    }
  } else if (match.phase === 'playing') {
    if (!game.shotMode) updatePlaying(dt);
  } else if (match.phase === 'goal') {
    match.phaseTimer += dt;
    updateCrowd(match.crowd, dt, game.time);
    if (!game.shotMode && match.phaseTimer > 2.5) {
      placeTeamsForKickoff(match, match.goalScorerSide === 'home' ? 'away' : 'home');
      startKickoff(match, 'KICKOFF');
    }
  } else if (match.phase === 'fulltime') {
    if (wasPressed(input, 'KeyR')) {
      resetMatch(match);
      setStatus('Kick-off! Pass to rest, sprint to press.');
    }
  }

  if (wasPressed(input, 'KeyM')) {
    const muted = sound.toggleMute();
    setStatus(muted ? 'Sound muted.' : 'Sound on.');
  }

  drawGame(ctx, game);
  endFrameInput(input);
  requestAnimationFrame(frame);
}

newMatch();
if (game.shotMode) stageShot(game.shotMode);
if (game.auto && !game.shotMode) {
  // Auto-play starts straight into the match for playtesting.
  startKickoff(game.match, 'KICKOFF');
  applySetPieceCall(game.match, 'edge-of-box');
  setStatus('Auto-play demo: watch the AI shape a move.');
}
window.__game = game;
requestAnimationFrame(frame);
