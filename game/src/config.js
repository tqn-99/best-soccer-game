// config.js — every tunable number, team and formation of PASS TO REST.
// One job: hold the game's constants so no other file hard-codes them.

export const CANVAS_W = 960;
export const CANVAS_H = 640;

// Layout: scoreboard bar, stands, pitch, stands, footer hint bar.
export const HUD_H = 52;
export const PITCH = { x: 40, y: 88, w: 880, h: 470 };
export const GOAL_MOUTH_H = 132;
export const GOAL_DEPTH = 20;

// A full 90-minute match compressed into this many real seconds.
export const MATCH_REAL_SECONDS = 180;
export const MINUTES_PER_SECOND = 90 / MATCH_REAL_SECONDS;

// Movement (pixels per second).
export const BASE_SPEED = 150;
export const SPRINT_SPEED = 215;
export const TIRED_SPEED_MULT = 0.6;
export const ROARING_SPEED_MULT = 1.1;

// Stamina rules (points per second).
export const STAMINA_DRAIN_PER_SECOND = 15;
export const STAMINA_RECOVER_PER_SECOND = 8;
export const TIRED_BELOW = 30;

// Crowd ("12TH MAN") rules.
export const CROWD_GOOD_PASS = 2;
export const CROWD_SHOT_ON_TARGET = 5;
export const CROWD_GOAL = 20;
export const CROWD_LOSE_BALL = 1;
export const ROARING_ABOVE = 70;

// Ball.
export const BALL_FRICTION = 0.62;
export const PASS_SPEED = 460;
export const SHOT_SPEED = 640;
export const BALL_MAX_SPEED = 720;

// Four original teams — invented names and kits, no real club is copied.
export const TEAMS = [
  { id: 'harbour', name: 'Harbour Lights', short: 'HAR', color: '#17b8c4', trim: '#ffffff', dark: '#0a6b74' },
  { id: 'ember', name: 'Ember Rovers', short: 'EMB', color: '#ff7a1a', trim: '#1c1c1c', dark: '#8a3d00' },
  { id: 'northpine', name: 'Northpine Wolves', short: 'NOR', color: '#8e44ad', trim: '#ffffff', dark: '#4a1d6b' },
  { id: 'coral', name: 'Coral Suns', short: 'COR', color: '#ff4d6d', trim: '#ffe14d', dark: '#8f1d33' },
];

// 5v5 formations. Each lists the four outfield home spots as fractions of the
// pitch (x from own goal, y across); the goalkeeper is added separately.
export const FORMATIONS = {
  '4-3-3': {
    label: '4-3-3 Attack',
    blurb: 'Wide forwards, one holding defender. Chase the wings.',
    spots: [
      { x: 0.16, y: 0.5, role: 'DF' },
      { x: 0.4, y: 0.2, role: 'LW' },
      { x: 0.4, y: 0.8, role: 'RW' },
      { x: 0.66, y: 0.5, role: 'ST' },
    ],
  },
  '4-4-2': {
    label: '4-4-2 Balanced',
    blurb: 'Two banks, two strikers. Solid shape, quick counters.',
    spots: [
      { x: 0.15, y: 0.3, role: 'DF' },
      { x: 0.15, y: 0.7, role: 'DF' },
      { x: 0.44, y: 0.5, role: 'MF' },
      { x: 0.66, y: 0.5, role: 'ST' },
    ],
  },
  '3-5-2': {
    label: '3-5-2 Control',
    blurb: 'Packed midfield, pass through the middle to rest.',
    spots: [
      { x: 0.17, y: 0.5, role: 'DF' },
      { x: 0.4, y: 0.24, role: 'CM' },
      { x: 0.4, y: 0.76, role: 'CM' },
      { x: 0.62, y: 0.5, role: 'ST' },
    ],
  },
};

export const FORMATION_KEYS = Object.keys(FORMATIONS);

// Named set-piece calls offered at every kickoff and corner.
export const SET_PIECE_CALLS = [
  { id: 'near-post', label: 'NEAR-POST FLICK', blurb: 'Striker darts to the near post' },
  { id: 'edge-of-box', label: 'EDGE-OF-BOX', blurb: 'Midfielder lurks for the cut-back' },
  { id: 'short-switch', label: 'SHORT & SWITCH', blurb: 'Short pass, then switch the wing' },
];

export function teamById(id) {
  return TEAMS.find((t) => t.id === id) || TEAMS[0];
}

export function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
