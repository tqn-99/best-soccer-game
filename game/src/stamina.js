// stamina.js — the STAMINA system, the game's named mechanic.
// One job: drain, recover and read every player's stamina bar.

import {
  STAMINA_DRAIN_PER_SECOND,
  STAMINA_RECOVER_PER_SECOND,
  TIRED_BELOW,
  TIRED_SPEED_MULT,
  clamp,
} from './config.js';

export function isTired(player) {
  return player.stamina < TIRED_BELOW;
}

// Sprinting while moving drains stamina; standing or jogging recovers it.
// Returns the points drained this step (for the match statistics).
export function updateStamina(player, dt, sprinting) {
  if (sprinting && player.moving) {
    const drained = STAMINA_DRAIN_PER_SECOND * dt;
    player.stamina = clamp(player.stamina - drained, 0, 100);
    player.staminaUsed = (player.staminaUsed || 0) + drained;
    return drained;
  }
  player.stamina = clamp(player.stamina + STAMINA_RECOVER_PER_SECOND * dt, 0, 100);
  return 0;
}

// Effective speed multiplier for a player: tired legs are slow legs.
export function staminaSpeedMult(player) {
  return isTired(player) ? TIRED_SPEED_MULT : 1;
}

export function staminaBarColor(player) {
  if (isTired(player)) return '#ff3b30';
  if (player.stamina < 60) return '#ffb340';
  return '#37d67a';
}

export function teamStaminaAverage(players) {
  if (!players.length) return 100;
  const sum = players.reduce((total, p) => total + p.stamina, 0);
  return Math.round(sum / players.length);
}

export function totalStaminaUsed(players) {
  return Math.round(players.reduce((total, p) => total + (p.staminaUsed || 0), 0));
}
