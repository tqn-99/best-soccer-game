// render.js — everything the player sees: pitch, stands, players, ball, HUD.
// One job: draw the current match state onto the canvas.

import {
  CANVAS_W, CANVAS_H, HUD_H, PITCH, GOAL_MOUTH_H, GOAL_DEPTH,
  SET_PIECE_CALLS, TEAMS, FORMATIONS, FORMATION_KEYS,
} from './config.js';
import { matchMinute, matchClockText } from './match.js';
import { isTired, staminaBarColor, teamStaminaAverage } from './stamina.js';
import { isRoaring, crowdBoostLabel } from './crowd.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawGame(ctx, game) {
  const { match } = game;
  drawBackground(ctx);
  drawStands(ctx, match.crowd, game.time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, match, game);
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  drawFooter(ctx, match, game);
  if (match.phase === 'menu') drawMenuScreen(ctx, game);
  if (match.phase === 'setpiece') drawSetPieceMenu(ctx, match, game);
  if (match.phase === 'goal') drawGoalBanner(ctx, match);
  if (match.phase === 'fulltime') drawFullTimeScreen(ctx, match);
}

function drawBackground(ctx) {
  ctx.fillStyle = '#0d2b12';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function drawStands(ctx, crowd, time) {
  // Stands: dark surround with a bouncing dot crowd.
  ctx.fillStyle = '#122e18';
  ctx.fillRect(0, HUD_H, CANVAS_W, PITCH.y - HUD_H);
  ctx.fillRect(0, PITCH.y + PITCH.h, CANVAS_W, CANVAS_H - (PITCH.y + PITCH.h));
  ctx.fillRect(0, PITCH.y, PITCH.x, PITCH.h);
  ctx.fillRect(PITCH.x + PITCH.w, PITCH.y, CANVAS_W - (PITCH.x + PITCH.w), PITCH.h);
  for (const dot of crowd.dots) {
    ctx.fillStyle = dot.color;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - dot.jump, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('★ 12TH MAN CROWD', 12, HUD_H + 16);
}

function drawPitch(ctx) {
  // Mowed stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2fae4e' : '#2a9c46';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const left of [true, false]) {
    const bx = left ? PITCH.x : PITCH.x + PITCH.w - 130;
    ctx.strokeRect(bx, PITCH.y + PITCH.h / 2 - 110, 130, 220);
    const sx = left ? PITCH.x : PITCH.x + PITCH.w - 52;
    ctx.strokeRect(sx, PITCH.y + PITCH.h / 2 - 58, 52, 116);
    const px = left ? PITCH.x + 92 : PITCH.x + PITCH.w - 92;
    ctx.beginPath();
    ctx.arc(px, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(left ? PITCH.x + 130 : PITCH.x + PITCH.w - 130, PITCH.y + PITCH.h / 2, 42, left ? -Math.PI / 2 : Math.PI / 2, left ? Math.PI / 2 : Math.PI * 1.5);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [PITCH.x, PITCH.y, 0, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2, 0],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const left of [true, false]) {
    const gx = left ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, cy - GOAL_MOUTH_H / 2, GOAL_DEPTH, GOAL_MOUTH_H);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, cy - GOAL_MOUTH_H / 2, GOAL_DEPTH, GOAL_MOUTH_H);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * GOAL_DEPTH) / 4, cy - GOAL_MOUTH_H / 2);
      ctx.lineTo(gx + (i * GOAL_DEPTH) / 4, cy + GOAL_MOUTH_H / 2);
      ctx.stroke();
    }
  }
}

function drawPlayers(ctx, match, game) {
  const all = match.home.concat(match.away);
  for (const player of all) {
    drawPlayer(ctx, player, match, game);
  }
}

function drawPlayer(ctx, player, match, game) {
  const isControlled = game.controlled === player;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Selection ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: team-coloured disc with trim ring and shirt number.
  ctx.fillStyle = player.team.color;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = player.team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = player.team.trim === '#ffffff' ? '#111111' : '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // Stamina bar under the player — the named mechanic, always visible.
  const barW = 34;
  const barX = player.x - barW / 2;
  const barY = player.y + 20;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(barX - 1, barY - 1, barW + 2, 7);
  ctx.fillStyle = staminaBarColor(player);
  ctx.fillRect(barX, barY, (barW * player.stamina) / 100, 5);
  if (isTired(player)) {
    ctx.fillStyle = '#ff5b4d';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('TIRED', player.x, barY + 15);
  }
  if (player.role === 'GK') {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 9px sans-serif';
    ctx.fillText('GK', player.x, player.y - 24);
  }
}

function drawBall(ctx, ball) {
  // A dashed pass lane so a travelling pass reads at a glance.
  if (ball.passTarget) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y);
    ctx.lineTo(ball.passTarget.x, ball.passTarget.y);
    ctx.stroke();
    ctx.restore();
  }
  // Motion trail so the ball reads at speed.
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    ctx.globalAlpha = (i / ball.trail.length) * 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(point.x, point.y - (point.z || 0), 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Shadow on the grass, then the ball above it when it rises.
  const lift = ball.z || 0;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 5, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const radius = 8 + lift * 0.02;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - lift - 1, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, match) {
  ctx.fillStyle = '#101418';
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const home = match.homeTeam;
  const away = match.awayTeam;
  ctx.fillStyle = home.color;
  ctx.fillRect(18, 10, 16, 16);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(home.short, 40, 19);
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(`${match.score[0]}  -  ${match.score[1]}`, CANVAS_W / 2 - 40, 20);
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(away.short, CANVAS_W - 230, 19);
  ctx.fillStyle = away.color;
  ctx.fillRect(CANVAS_W - 224, 10, 16, 16);
  // Clock.
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${matchClockText(match)}'`, CANVAS_W / 2 + 78, 20);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '11px sans-serif';
  ctx.fillText('PASS TO REST', CANVAS_W / 2 + 78, 40);
  // Crowd meter on the right.
  const meterX = CANVAS_W - 205;
  ctx.fillStyle = '#9fb3c8';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`12TH MAN ${Math.round(match.crowd.meter)}${isRoaring(match.crowd) ? ' — ROARING!' : ''}`, meterX, 13);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(meterX, 20, 120, 8);
  ctx.fillStyle = isRoaring(match.crowd) ? '#ff9f1c' : '#37d67a';
  ctx.fillRect(meterX, 20, (120 * match.crowd.meter) / 100, 8);
  // Team stamina average.
  ctx.fillStyle = '#9fb3c8';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(`TEAM STAMINA ${teamStaminaAverage(match.home)}%`, meterX, 42);
}

function drawFooter(ctx, match, game) {
  ctx.fillStyle = '#101418';
  ctx.fillRect(0, CANVAS_H - 40, CANVAS_W, 40);
  const selected = game.controlled;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (selected) {
    ctx.fillText(`YOU: #${selected.number} ${selected.role}  STAMINA ${Math.round(selected.stamina)}${isTired(selected) ? ' — TIRED!' : ''}`, 14, CANVAS_H - 26);
    const barX = 14;
    const barY = CANVAS_H - 16;
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(barX, barY, 220, 7);
    ctx.fillStyle = staminaBarColor(selected);
    ctx.fillRect(barX, barY, (220 * selected.stamina) / 100, 7);
  }
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · SHIFT sprint · SPACE pass · ENTER shoot · T tackle · M mute', CANVAS_W - 14, CANVAS_H - 20);
}

function dimScreen(ctx, alpha) {
  ctx.fillStyle = `rgba(6,12,8,${alpha})`;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function drawMenuScreen(ctx, game) {
  const { match, menu } = game;
  dimScreen(ctx, 0.72);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('PASS TO REST', CANVAS_W / 2, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('STAMINA FOOTBALL — pass to rest, sprint to press', CANVAS_W / 2, 128);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#cfe3d4';
  ctx.fillText('Sprint drains stamina. Tired players slow down. Pass the ball to let them recover.', CANVAS_W / 2, 152);
  ctx.fillText('Win the crowd (12TH MAN) and your team runs 10% faster. First to full-time wins.', CANVAS_W / 2, 172);
  // Team cards.
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PICK YOUR TEAM  (click a card)', CANVAS_W / 2, 208);
  TEAMS.forEach((team, i) => {
    const x = 60 + i * 220;
    const y = 224;
    const selected = menu.homeTeamId === team.id;
    ctx.fillStyle = selected ? team.color : '#1c2b21';
    roundRect(ctx, x, y, 200, 74, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffe14d' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(team.name, x + 100, y + 26);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#e8f2ea';
    ctx.fillText(`Kit: ${team.color}`, x + 100, y + 50);
  });
  // Formation buttons.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('PICK A FORMATION', CANVAS_W / 2, 330);
  FORMATION_KEYS.forEach((key, i) => {
    const x = 180 + i * 210;
    const y = 346;
    const selected = menu.formation === key;
    ctx.fillStyle = selected ? '#ffe14d' : '#1c2b21';
    roundRect(ctx, x, y, 190, 56, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = selected ? '#111111' : '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(FORMATIONS[key].label, x + 95, y + 22);
    ctx.font = '11px sans-serif';
    ctx.fillText(FORMATIONS[key].blurb, x + 95, y + 42);
  });
  // Start button.
  ctx.fillStyle = '#37d67a';
  roundRect(ctx, CANVAS_W / 2 - 150, 430, 300, 54, 12);
  ctx.fill();
  ctx.fillStyle = '#06210f';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('▶  KICK OFF', CANVAS_W / 2, 458);
  ctx.fillStyle = '#cfe3d4';
  ctx.font = '12px sans-serif';
  ctx.fillText('or press ENTER — 90 minutes in about 3 real minutes', CANVAS_W / 2, 510);
  ctx.fillText(`Opponent: ${match.awayTeam.name} (${FORMATIONS[match.awayFormation].label})`, CANVAS_W / 2, 532);
}

function drawSetPieceMenu(ctx, match, game) {
  dimScreen(ctx, 0.45);
  const boxW = 620;
  const boxH = 190;
  const boxX = (CANVAS_W - boxW) / 2;
  const boxY = 190;
  ctx.fillStyle = '#101418';
  roundRect(ctx, boxX, boxY, boxW, boxH, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffe14d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`SET-PIECE CALL — ${match.setPieceReason}`, CANVAS_W / 2, boxY + 30);
  ctx.fillStyle = '#cfe3d4';
  ctx.font = '13px sans-serif';
  ctx.fillText('Pick a call (click, or press 1 / 2 / 3) — your runners move to it.', CANVAS_W / 2, boxY + 56);
  SET_PIECE_CALLS.forEach((call, i) => {
    const x = boxX + 20 + i * 200;
    const y = boxY + 82;
    ctx.fillStyle = '#1c2b21';
    roundRect(ctx, x, y, 180, 78, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(call.label, x + 90, y + 24);
    ctx.fillStyle = '#cfe3d4';
    ctx.font = '11px sans-serif';
    ctx.fillText(call.blurb, x + 90, y + 48);
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`[${i + 1}]`, x + 90, y + 66);
  });
}

function drawGoalBanner(ctx, match) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6,12,8,0.35)';
  ctx.fillRect(0, 212, CANVAS_W, 128);
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('⚽ GOAL!', CANVAS_W / 2, 256);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(match.lastGoalText, CANVAS_W / 2, 296);
  ctx.fillStyle = '#ff9f1c';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('THE CROWD ERUPTS — 12TH MAN +20', CANVAS_W / 2, 324);
}

function drawFullTimeScreen(ctx, match) {
  dimScreen(ctx, 0.78);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe14d';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('FULL-TIME', CANVAS_W / 2, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(match.winnerText, CANVAS_W / 2, 178);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`${match.homeTeam.name} ${match.score[0]} — ${match.score[1]} ${match.awayTeam.name}`, CANVAS_W / 2, 214);
  // Statistics table.
  const rows = [
    ['Goals', String(match.stats.goals)],
    ['Shots', `${match.stats.shots}  (on target ${match.stats.shotsOnTarget})`],
    ['Passes', `${match.stats.passesCompleted} / ${match.stats.passes} completed`],
    ['Tackles', String(match.stats.tackles)],
    ['Stamina burned', `${match.stats.staminaUsed || 0} pts`],
    ['Crowd (12TH MAN)', `${Math.round(match.crowd.meter)} / 100${isRoaring(match.crowd) ? ' — ROARING' : ''}`],
  ];
  ctx.font = '16px sans-serif';
  rows.forEach((row, i) => {
    const y = 262 + i * 30;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(CANVAS_W / 2 - 220, y - 14, 440, 28);
    ctx.fillStyle = '#cfe3d4';
    ctx.textAlign = 'left';
    ctx.fillText(row[0], CANVAS_W / 2 - 205, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(row[1], CANVAS_W / 2 + 205, y);
  });
  ctx.fillStyle = '#37d67a';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to play again', CANVAS_W / 2, 470);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '13px sans-serif';
  ctx.fillText('PASS TO REST — stamina football. Pass to rest, sprint to press.', CANVAS_W / 2, 500);
}

export { matchMinute };
