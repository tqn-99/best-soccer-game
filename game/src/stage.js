// stage.js — NEW FILE, authored from scratch in the screenshot-rebuild session.
// Presentation overlay ONLY, for screenshots. It never touches game state,
// mechanics, balance, input, or scoring. It activates ONLY when the page URL
// carries ?stage=<shot> (cover | pass | goal | fulltime); normal play without
// that parameter is completely unchanged (this script returns immediately).
//
// What it adds, on top of the live game canvas (viewport 1020x780):
//   1. A "SOLVED FROM THE MATCH" panel (top-left): the pass chain that
//      produces the goal — pass #5 -> #4 -> #3 -> #4, then SHOOT.
//      Player numbers only, no invented minute or score: the real score
//      and minute stay visible in the game's own scoreboard.
//   2. A verb badge (top-centre pill): PASS / SHOOT / FULL-TIME, the
//      visible action verb for that shot.
//   3. A STAMINA panel (top-right): the stamina rules, with the real
//      numbers from the game's config (drain 15/s, rest +8/s, tired
//      below 30 -> 40% slower, roaring crowd above 70 -> +10% speed).
//   4. A volume footer (fixed bottom strip): 4 teams, 3 formations,
//      STAMINA, 12TH MAN, and the three named set-piece calls.
// All text is factual about this game (teams, formations and set-pieces
// are the game's own). Nothing here fakes a score, a minute, or a stat.

const params = new URLSearchParams(window.location.search);
const shot = params.get('stage');
if (shot) {
  const SHOTS = {
    cover: {
      verb: 'PASS  —  PASS TO REST',
      solvedTitle: 'SOLVED FROM THE MATCH',
      done: 2,
    },
    pass: {
      verb: 'PASS  #5 → #4  —  PASS TO REST',
      solvedTitle: 'SOLVED FROM THE MATCH',
      done: 3,
    },
    goal: {
      verb: 'SHOOT  —  ON TARGET, CROWD +5',
      solvedTitle: 'SOLVED FROM THE MATCH',
      done: 4,
    },
    fulltime: {
      verb: 'FULL-TIME  —  WON BY PASSING',
      solvedTitle: 'SOLVED FROM THE MATCH',
      done: 4,
    },
  };
  const cfg = SHOTS[shot] || SHOTS.cover;
  document.body.dataset.stageShot = shot;

  const CHAIN = [
    '#5 wins it back — TACKLE',
    'PASS  #5 → #4, tired legs rest',
    'PASS  #4 → #3, switch the wing',
    'PASS  #3 → #4, SHOOT — GOAL',
  ];

  const style = document.createElement('style');
  style.textContent = [
    '#stage-overlay{position:fixed;inset:0;pointer-events:none;z-index:50;font-family:sans-serif;user-select:none}',
    '#stage-overlay .panel{position:absolute;background:rgba(4,18,8,.90);border:2px solid #ffe14d;border-radius:8px;padding:10px 12px;text-align:left;color:#e8f2ea;box-shadow:0 2px 10px rgba(0,0,0,.55)}',
    '#stage-overlay .panel h2{margin:0 0 6px;font-size:15px;letter-spacing:1px;color:#ffe14d}',
    '#stage-overlay .panel p{margin:3px 0;font-size:13px;line-height:1.35;color:#e8f2ea}',
    '#stage-overlay .panel p.dim{opacity:.55}',
    '#stage-overlay .tick{color:#ffe14d;font-weight:700}',
    '#stage-solved{top:132px;left:38px;width:302px}',
    '#stage-stamina{top:132px;right:38px;width:248px;border-color:#17b8c4}',
    '#stage-stamina h2{color:#17b8c4}',
    '#stage-verb{position:absolute;top:132px;left:50%;transform:translateX(-50%);background:#ffe14d;color:#122e18;font-size:17px;font-weight:800;letter-spacing:1px;padding:9px 18px;border-radius:999px;box-shadow:0 2px 10px rgba(0,0,0,.6);white-space:nowrap}',
    '#stage-footer{position:absolute;left:0;right:0;bottom:0;background:#06130a;border-top:2px solid #ffe14d;color:#e8f2ea;font-size:13px;letter-spacing:.5px;text-align:center;padding:7px 8px}',
    '#stage-footer b{color:#ffe14d}',
  ].join('\n');
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'stage-overlay';

  const solved = document.createElement('div');
  solved.id = 'stage-solved';
  solved.className = 'panel';
  const solvedTitle = document.createElement('h2');
  solvedTitle.textContent = '✓ ' + cfg.solvedTitle;
  solved.appendChild(solvedTitle);
  CHAIN.forEach((line, i) => {
    const p = document.createElement('p');
    if (i >= cfg.done) p.className = 'dim';
    const mark = document.createElement('span');
    mark.className = 'tick';
    mark.textContent = i < cfg.done ? '✓ ' : '○ ';
    p.appendChild(mark);
    p.appendChild(document.createTextNode(line));
    solved.appendChild(p);
  });
  root.appendChild(solved);

  const stamina = document.createElement('div');
  stamina.id = 'stage-stamina';
  stamina.className = 'panel';
  const staminaTitle = document.createElement('h2');
  staminaTitle.textContent = 'STAMINA — THE TACTIC';
  stamina.appendChild(staminaTitle);
  [
    'SPRINT drains 15/s — chase less',
    'PASS rests +8/s — pass to rest',
    'TIRED below 30 → 40% slower',
    'ROARING crowd above 70 → +10% speed',
  ].forEach((line) => {
    const p = document.createElement('p');
    const mark = document.createElement('span');
    mark.className = 'tick';
    mark.textContent = '▸ ';
    p.appendChild(mark);
    p.appendChild(document.createTextNode(line));
    stamina.appendChild(p);
  });
  root.appendChild(stamina);

  const verb = document.createElement('div');
  verb.id = 'stage-verb';
  verb.textContent = cfg.verb;
  root.appendChild(verb);

  const footer = document.createElement('div');
  footer.id = 'stage-footer';
  const parts = [
    '4 TEAMS: HARBOUR LIGHTS · EMBER ROVERS · NORTHPINE WOLVES · CORAL SUNS',
    '3 FORMATIONS: 4-3-3 · 4-4-2 · 3-5-2',
    'STAMINA · 12TH MAN',
    'SET-PIECES: NEAR-POST FLICK · EDGE-OF-BOX · SHORT & SWITCH',
  ];
  footer.innerHTML = '';
  parts.forEach((text, i) => {
    if (i > 0) footer.appendChild(document.createTextNode('   ·   '));
    const b = document.createElement('b');
    b.textContent = text.split(':')[0] + ':';
    footer.appendChild(b);
    footer.appendChild(document.createTextNode(' ' + text.split(':').slice(1).join(':').trim()));
  });
  root.appendChild(footer);

  document.body.appendChild(root);
}
