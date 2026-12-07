// ai.js — teammate and opponent brains: formation shape, pressing, passing.
// One job: decide where every non-controlled player runs and what they do
// with the ball.

import { PITCH, FORMATIONS, BASE_SPEED, SPRINT_SPEED, distance } from './config.js';
import { movePlayerToward, movePlayer } from './physics.js';
import { staminaSpeedMult } from './stamina.js';
import { isRoaring } from './crowd.js';

// Home spot of a player from their formation (mirrored for the away side).
export function formationSpot(player, formationKey, attackingRight) {
  const formation = FORMATIONS[formationKey];
  if (player.role === 'GK') {
    return {
      x: attackingRight ? PITCH.x + 26 : PITCH.x + PITCH.w - 26,
      y: PITCH.y + PITCH.h / 2,
    };
  }
  const spot = formation.spots[player.spotIndex] || formation.spots[0];
  const fx = attackingRight ? spot.x : 1 - spot.x;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + spot.y * PITCH.h };
}

function effectiveSpeed(player, crowd, sprinting) {
  let speed = (sprinting ? SPRINT_SPEED : BASE_SPEED) * staminaSpeedMult(player);
  if (crowd && isRoaring(crowd) && player.side === 'home') speed *= 1.1;
  return speed;
}

// Pick the best pass target: most forward teammate in the pass direction.
export function choosePassTarget(passer, teammates, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer || mate.role === 'GK') continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const alignment = (dx * dirX + dy * dirY) / d;
    const forward = passer.side === 'home' ? dx : -dx;
    const score = alignment * 2 + forward / 300 - d / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Teammates without the ball: hold shape, or offer a passing lane near the ball.
export function updateTeammates(players, ball, formationKey, attackingRight, crowd, dt) {
  for (const player of players) {
    if (ball.owner === player) continue;
    const spot = formationSpot(player, formationKey, attackingRight);
    let tx = spot.x;
    let ty = spot.y;
    if (ball.owner && ball.owner.side === player.side) {
      // Push up and spread out while our team has the ball.
      const push = attackingRight ? 40 : -40;
      tx += push;
      ty += (player.y < PITCH.y + PITCH.h / 2 ? -18 : 18);
    } else if (!ball.owner) {
      // Loose ball: nearest outfield player chases it.
      const chaser = nearestOutfield(players, ball);
      if (chaser === player) {
        tx = ball.x;
        ty = ball.y;
      }
    }
    const speed = effectiveSpeed(player, crowd, false);
    movePlayerToward(player, tx, ty, speed * 0.75, dt);
  }
}

// Opponents: press the ball carrier, hold shape otherwise, shoot when close.
export function updateOpponents(players, ball, formationKey, attackingRight, crowd, dt, onShoot) {
  for (const player of players) {
    if (ball.owner === player) {
      aiDecideWithBall(player, ball, onShoot, dt);
      continue;
    }
    const spot = formationSpot(player, formationKey, attackingRight);
    let tx = spot.x;
    let ty = spot.y;
    if (ball.owner && ball.owner.side !== player.side) {
      const chaser = nearestOutfield(players, ball);
      const second = secondNearestOutfield(players, ball);
      if (chaser === player) {
        tx = ball.owner.x;
        ty = ball.owner.y;
      } else if (second === player) {
        // Second presser cuts the passing lane.
        tx = ball.owner.x + (attackingRight ? 60 : -60);
        ty = ball.owner.y;
      }
    } else if (!ball.owner) {
      const chaser = nearestOutfield(players, ball);
      if (chaser === player) {
        tx = ball.x;
        ty = ball.y;
      }
    }
    const sprinting = ball.owner && ball.owner.side !== player.side && nearestOutfield(players, ball) === player;
    const speed = effectiveSpeed(player, crowd, sprinting);
    movePlayerToward(player, tx, ty, speed * (sprinting ? 1 : 0.75), dt);
  }
}

function nearestOutfield(players, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.role === 'GK') continue;
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function secondNearestOutfield(players, ball) {
  const sorted = players
    .filter((p) => p.role !== 'GK')
    .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
  return sorted[1] || null;
}

// Goalkeeper shuffles along the goal line, tracking the ball.
export function updateGoalkeeper(keeper, ball, attackingRight, dt) {
  const goalX = attackingRight ? PITCH.x + 22 : PITCH.x + PITCH.w - 22;
  const targetY = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.35;
  const clampedY = Math.max(
    PITCH.y + PITCH.h / 2 - 70,
    Math.min(PITCH.y + PITCH.h / 2 + 70, targetY),
  );
  movePlayerToward(keeper, goalX, clampedY, BASE_SPEED * 0.9, dt);
}

// AI with the ball: dribble toward goal, shoot in range, pass when pressed.
export function aiDecideWithBall(player, ball, onShoot, dt) {
  const goalX = player.side === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  const distToGoal = distance(player.x, player.y, goalX, goalY);
  player.aiTimer = (player.aiTimer || 0) - dt;
  if (distToGoal < 240 && player.aiTimer <= 0) {
    player.aiTimer = 1.2 + Math.random() * 0.8;
    onShoot(player);
    return;
  }
  if (player.aiTimer <= 0 && Math.random() < 0.02) {
    player.aiTimer = 1.5;
    player.aiPass = true;
    return;
  }
  const dx = goalX - player.x;
  const dy = goalY - player.y;
  const d = Math.hypot(dx, dy) || 1;
  // Drift slightly off the straight line so runs look human.
  const wobble = Math.sin(Date.now() / 700 + player.number * 2) * 0.25;
  movePlayer(player, dx / d, dy / d + wobble * 0.3, BASE_SPEED * 0.85, dt);
}
