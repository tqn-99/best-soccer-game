// match.js — match state: teams, score, clock, stats, set-pieces, full-time.
// One job: own the match and say what phase it is in.

import {
  PITCH, FORMATIONS, FORMATION_KEYS, SET_PIECE_CALLS,
  MINUTES_PER_SECOND, teamById, clamp,
} from './config.js';
import { createBall, resetBallToCentre } from './physics.js';
import { createCrowd } from './crowd.js';

export const PHASES = ['menu', 'setpiece', 'playing', 'goal', 'fulltime'];

export function createPlayer(team, side, index, formationKey) {
  const formation = FORMATIONS[formationKey];
  const isKeeper = index === 0;
  return {
    number: index + 1,
    name: `${team.short} ${index + 1}`,
    role: isKeeper ? 'GK' : formation.spots[index - 1].role,
    spotIndex: index - 1,
    side,
    team,
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    facingX: side === 'home' ? 1 : -1,
    moving: false,
    stamina: 100,
    staminaUsed: 0,
    aiTimer: 0,
    aiPass: false,
  };
}

export function buildTeam(team, side, formationKey) {
  const players = [];
  for (let i = 0; i < 5; i++) players.push(createPlayer(team, side, i, formationKey));
  return players;
}

export function createMatch(homeTeamId, awayTeamId, homeFormation, awayFormation) {
  const homeTeam = teamById(homeTeamId);
  const awayTeam = teamById(awayTeamId);
  const match = {
    homeTeam,
    awayTeam,
    homeFormation,
    awayFormation,
    home: buildTeam(homeTeam, 'home', homeFormation),
    away: buildTeam(awayTeam, 'away', awayFormation),
    ball: createBall(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2),
    crowd: createCrowd(),
    score: [0, 0],
    clockSeconds: 0,
    phase: 'menu',
    phaseTimer: 0,
    goalScorerSide: null,
    lastGoalText: '',
    setPieceCall: null,
    setPieceReason: 'KICKOFF',
    stats: {
      shots: 0, shotsOnTarget: 0, passes: 0, passesCompleted: 0,
      tackles: 0, goals: 0,
    },
    selectedHomeIndex: 3,
    winnerText: '',
    time: 0,
  };
  placeTeamsForKickoff(match, 'home');
  return match;
}

export function placeTeamsForKickoff(match, kickingOffSide) {
  const place = (players, formationKey, attackingRight) => {
    const formation = FORMATIONS[formationKey];
    players.forEach((player, i) => {
      if (player.role === 'GK') {
        player.x = attackingRight ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
        player.y = PITCH.y + PITCH.h / 2;
      } else {
        const spot = formation.spots[player.spotIndex];
        const fx = attackingRight ? spot.x : 1 - spot.x;
        player.x = PITCH.x + fx * PITCH.w;
        player.y = PITCH.y + spot.y * PITCH.h;
      }
      player.stamina = Math.min(100, player.stamina + 12);
    });
  };
  place(match.home, match.homeFormation, true);
  place(match.away, match.awayFormation, false);
  // Striker of the kicking-off side stands on the ball.
  const kickers = kickingOffSide === 'home' ? match.home : match.away;
  const striker = kickers.find((p) => p.role === 'ST') || kickers[3];
  striker.x = PITCH.x + PITCH.w / 2 - (kickingOffSide === 'home' ? 22 : -22);
  striker.y = PITCH.y + PITCH.h / 2;
  resetBallToCentre(match.ball);
  match.ball.owner = striker;
}

export function startKickoff(match, reason) {
  match.setPieceReason = reason || 'KICKOFF';
  match.phase = 'setpiece';
  match.phaseTimer = 0;
  match.setPieceCall = null;
}

export function applySetPieceCall(match, callId) {
  const call = SET_PIECE_CALLS.find((c) => c.id === callId) || SET_PIECE_CALLS[0];
  match.setPieceCall = call;
  // The call shapes the AI runs: near-post pulls the striker up, edge-of-box
  // holds a midfielder back for the cut-back, short & switch spreads wide.
  const runners = match.home.concat(match.away);
  for (const player of runners) {
    if (call.id === 'near-post' && player.role === 'ST') {
      player.y = PITCH.y + PITCH.h / 2 - 90;
    } else if (call.id === 'edge-of-box' && player.role === 'MF') {
      player.x += player.side === 'home' ? -50 : 50;
    } else if (call.id === 'short-switch' && (player.role === 'LW' || player.role === 'RW')) {
      player.y = player.role === 'LW' ? PITCH.y + 60 : PITCH.y + PITCH.h - 60;
    }
  }
  match.phase = 'playing';
  match.phaseTimer = 0;
}

export function scoreGoal(match, scoringSide) {
  if (scoringSide === 'home') match.score[0] += 1;
  else match.score[1] += 1;
  match.stats.goals += 1;
  match.goalScorerSide = scoringSide;
  match.lastGoalText = scoringSide === 'home'
    ? `GOAL! ${match.homeTeam.name} score!`
    : `GOAL! ${match.awayTeam.name} score!`;
  match.phase = 'goal';
  match.phaseTimer = 0;
  match.ball.owner = null;
}

export function matchMinute(match) {
  return Math.min(90, Math.floor(match.clockSeconds * MINUTES_PER_SECOND));
}

export function matchClockText(match) {
  const minute = matchMinute(match);
  const seconds = Math.floor((match.clockSeconds * MINUTES_PER_SECOND - minute) * 60);
  return `${String(minute).padStart(2, '0')}:${String(clamp(seconds, 0, 59)).padStart(2, '0')}`;
}

export function isFullTime(match) {
  return match.clockSeconds * MINUTES_PER_SECOND >= 90;
}

export function endMatch(match) {
  match.phase = 'fulltime';
  match.phaseTimer = 0;
  const [h, a] = match.score;
  match.winnerText = h > a
    ? `${match.homeTeam.name} WIN ${h} - ${a}!`
    : a > h
      ? `${match.awayTeam.name} WIN ${a} - ${h}!`
      : `DRAW ${h} - ${a} — honours shared!`;
}

export function resetMatch(match) {
  match.score = [0, 0];
  match.clockSeconds = 0;
  match.stats = { shots: 0, shotsOnTarget: 0, passes: 0, passesCompleted: 0, tackles: 0, goals: 0 };
  match.home.forEach((p) => { p.stamina = 100; p.staminaUsed = 0; });
  match.away.forEach((p) => { p.stamina = 100; p.staminaUsed = 0; });
  match.crowd.meter = 45;
  placeTeamsForKickoff(match, 'home');
  startKickoff(match, 'KICKOFF');
}

export function formationLabel(key) {
  return (FORMATIONS[key] || FORMATIONS[FORMATION_KEYS[0]]).label;
}
