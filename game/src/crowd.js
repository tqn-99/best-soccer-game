// crowd.js — the "12TH MAN" crowd meter and the stands around the pitch.
// One job: track crowd excitement and animate the crowd dots.

import { PITCH, CROWD_GOAL, CROWD_LOSE_BALL, ROARING_ABOVE, clamp } from './config.js';

const CROWD_COLORS = ['#ffd166', '#ef476f', '#8ecae6', '#ffffff', '#ff9f1c', '#90be6d', '#f3722c'];

export function createCrowd() {
  const dots = [];
  // Top and bottom stands.
  for (let x = 14; x < 950; x += 13) {
    for (const y of [62, 76, 574, 588]) {
      dots.push(makeDot(x, y));
    }
  }
  // Left and right stands.
  for (let y = 110; y < 550; y += 13) {
    for (const x of [12, 26, 934, 948]) {
      dots.push(makeDot(x, y));
    }
  }
  return {
    meter: 45,
    dots,
    goalFlash: 0, // seconds left of the post-goal crowd eruption
    excitement: 0,
  };
}

function makeDot(x, y) {
  return {
    x: x + (Math.random() * 6 - 3),
    y,
    color: CROWD_COLORS[Math.floor(Math.random() * CROWD_COLORS.length)],
    phase: Math.random() * Math.PI * 2,
    jump: 0,
  };
}

export function isRoaring(crowd) {
  return crowd.meter >= ROARING_ABOVE;
}

export function crowdBoostLabel(crowd) {
  return isRoaring(crowd) ? 'ROARING +10% SPEED' : '12TH MAN';
}

export function addCrowd(crowd, points) {
  crowd.meter = clamp(crowd.meter + points, 0, 100);
}

export function crowdCheersGoal(crowd) {
  addCrowd(crowd, CROWD_GOAL);
  crowd.goalFlash = 3;
  crowd.excitement = 1;
}

export function crowdLosesBall(crowd) {
  addCrowd(crowd, -CROWD_LOSE_BALL);
}

// Crowd dots bounce harder when the meter is high or a goal just went in.
export function updateCrowd(crowd, dt, time) {
  if (crowd.goalFlash > 0) crowd.goalFlash -= dt;
  // The crowd drifts back toward a neutral 45 when nothing happens.
  crowd.meter += (45 - crowd.meter) * dt * 0.01;
  crowd.excitement += ((crowd.goalFlash > 0 ? 1 : crowd.meter / 140) - crowd.excitement) * dt * 2;
  for (const dot of crowd.dots) {
    const bounce = crowd.excitement * (6 + 4 * Math.sin(time * 9 + dot.phase));
    dot.jump = Math.max(0, bounce);
  }
}

export function crowdDotsInArea(crowd, x0, y0, x1, y1) {
  return crowd.dots.filter((d) => d.x >= x0 && d.x <= x1 && d.y >= y0 && d.y <= y1);
}

export { PITCH };
