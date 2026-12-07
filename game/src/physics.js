// physics.js — ball flight, bounces, goal detection and player movement.
// One job: move things on the pitch and say when the ball crosses the line.

import { PITCH, GOAL_MOUTH_H, BALL_FRICTION, BALL_MAX_SPEED, clamp } from './config.js';

export function createBall(x, y) {
  return {
    x, y, z: 0, vx: 0, vy: 0, vz: 0,
    owner: null, // the player carrying it, or null while it travels
    passTarget: null, // player the pass is aimed at
    wasShot: false,
    saveChecked: false, // the keeper gets one dice roll per shot
    trail: [],
  };
}

export function resetBallToCentre(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.passTarget = null;
  ball.wasShot = false;
  ball.saveChecked = false;
  ball.trail.length = 0;
}

// Move a player by a direction vector at a speed, keeping them on the pitch.
export function movePlayer(player, dx, dy, speed, dt) {
  player.x = clamp(player.x + dx * speed * dt, PITCH.x + 14, PITCH.x + PITCH.w - 14);
  player.y = clamp(player.y + dy * speed * dt, PITCH.y + 14, PITCH.y + PITCH.h - 14);
  player.facingX = dx !== 0 ? Math.sign(dx) : player.facingX;
  player.moving = dx !== 0 || dy !== 0;
}

// Steer a player toward a point; returns true when they arrive.
export function movePlayerToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return true;
  movePlayer(player, dx / d, dy / d, speed, dt);
  return false;
}

function goalMouthTop() {
  return PITCH.y + PITCH.h / 2 - GOAL_MOUTH_H / 2;
}
function goalMouthBottom() {
  return PITCH.y + PITCH.h / 2 + GOAL_MOUTH_H / 2;
}

export function inGoalMouth(y) {
  return y >= goalMouthTop() && y <= goalMouthBottom();
}

// Advance the ball one step. Returns 'home-goal', 'away-goal' or null.
// Arcade rules: the ball bounces off the touchlines and off the goal line
// outside the mouth, and only crosses the line inside the mouth.
export function updateBall(ball, dt) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();

  if (ball.owner) {
    ball.x = ball.owner.x + ball.owner.facingX * 16;
    ball.y = ball.owner.y + 10;
    ball.z = 0;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = -ball.vz * 0.45;
    if (Math.abs(ball.vz) < 30) ball.vz = 0;
  } else {
    ball.vz -= 420 * dt; // gravity pulls a rising shot back down
  }
  const drag = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
  }
  if (Math.abs(ball.vx) < 6) ball.vx = 0;
  if (Math.abs(ball.vy) < 6) ball.vy = 0;

  // Touchlines bounce.
  if (ball.y < PITCH.y + 8) { ball.y = PITCH.y + 8; ball.vy = Math.abs(ball.vy) * 0.6; }
  if (ball.y > PITCH.y + PITCH.h - 8) { ball.y = PITCH.y + PITCH.h - 8; ball.vy = -Math.abs(ball.vy) * 0.6; }

  // Goal lines: inside the mouth it is a goal, outside it bounces.
  if (ball.x < PITCH.x + 8) {
    if (inGoalMouth(ball.y)) return 'away-goal';
    ball.x = PITCH.x + 8;
    ball.vx = Math.abs(ball.vx) * 0.6;
  }
  if (ball.x > PITCH.x + PITCH.w - 8) {
    if (inGoalMouth(ball.y)) return 'home-goal';
    ball.x = PITCH.x + PITCH.w - 8;
    ball.vx = -Math.abs(ball.vx) * 0.6;
  }
  return null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
