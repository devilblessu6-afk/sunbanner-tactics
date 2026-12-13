// Sunbanner Tactics — input, UI panels and the turn loop.
// Connects mouse/keyboard to the engine, animates the enemy phase one unit
// at a time so every move is readable, and keeps the side panel (unit card,
// damage forecast, turn order, battle log) in sync with the board.

import { TILE, CLASSES } from './config.js';
import {
  newGame, unitAt, heroes, enemies, reachable, attackTiles, skillTiles,
  forecast, attack, useSkill, moveUnit, enemyPlan, startHeroTurn,
  allHeroesDone, turnOrder, tileAt, log, checkEnd,
} from './engine.js';
import { draw, tickFx } from './render.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);

let g = newGame(0);
let undoStack = null; // {unit, x, y} before the last hero move
let hover = null;

// Screenshot states (?shot=cover|battle|victory) pose the real game so the
// entry screenshots are honest renders of these exact screens.
const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'cover' || shot === 'battle' || shot === 'victory') poseShot(shot);
else select(heroes(g)[0]);

function poseShot(kind) {
  if (kind === 'battle') {
    g = newGame(1);
    g.turn = 4; g.score = 640; g.kills = 2;
    const [knight, archer, mage, cleric] = heroes(g);
    knight.x = 5; knight.y = 3; knight.hp = 19;
    archer.x = 2; archer.y = 1;
    mage.x = 2; mage.y = 5; mage.hp = 14;
    cleric.x = 2; cleric.y = 4;
    const foes = enemies(g);
    foes[0].x = 6; foes[0].y = 1; foes[0].hp = 9;
    foes[2].x = 6; foes[2].y = 3; foes[2].hp = 15;
    foes[3].x = 7; foes[3].y = 4;
    foes[5].hp = 0;
    for (const u of g.units) { u.px = u.x; u.py = u.y; }
    g.floaters.push({ x: 6, y: 3, text: '-8', color: '#fff3b0', life: 0.95 });
    g.floaters.push({ x: 5, y: 2, text: 'SHIELD WALL', color: '#9fd0ff', life: 0.9 });
    knight.guard = 5;
    log(g, "Solene's fireball scorches the enemy line!");
    log(g, 'Bram raises Shield Wall (+5 DEF, allies beside him +2).');
    select(mage);
    g.mode = 'skill';
  } else if (kind === 'victory') {
    g = newGame(2);
    g.turn = 9; g.score = 2480; g.kills = 7;
    const spots = [[5, 3], [4, 1], [4, 5], [3, 4]];
    heroes(g).forEach((h, i) => { h.x = spots[i][0]; h.y = spots[i][1]; h.px = h.x; h.py = h.y; });
    for (const e of enemies(g)) e.hp = 0;
    g.phase = 'campaign';
    log(g, 'The banner flies over the whole valley!');
    select(heroes(g)[0]);
    showBanner('☀️ Campaign Victory!',
      'The Ogre Chief is defeated and the Sun Banner flies over all three maps. Final score: 2,480 · 9 turns · every hero standing. Play again?',
      'Play again ▶', () => restart(0));
  } else {
    // Cover: knight selected, blue move tiles + enemies in view, turn 1.
    const knight = heroes(g)[0];
    select(knight);
    log(g, 'Click a blue tile to move Bram, then strike a red enemy.');
  }
  refresh();
}

function select(unit) {
  g.selected = unit;
  g.mode = unit && unit.moved && !unit.acted ? 'attack' : 'move';
  if (unit) g.cursor = { x: unit.x, y: unit.y };
}

function refresh() {
  $('hud-map').textContent = `Map ${g.mapIndex + 1} / 3`;
  $('hud-turn').textContent = g.phase === 'enemy'
    ? `Turn ${g.turn} · Enemy move`
    : `Turn ${g.turn} · Your move`;
  $('hud-enemies').textContent = `Enemies: ${enemies(g).length}`;
  $('hud-score').textContent = `Score: ${g.score.toLocaleString()}`;
  $('map-name').textContent = g.map.name;
  $('objective').textContent = g.map.objective;

  const order = $('order');
  order.innerHTML = '<span>Turn order:</span>';
  for (const u of turnOrder(g)) {
    const chip = document.createElement('span');
    chip.className = `chip ${u.team}` + (u.team === 'hero' && u.acted ? ' done' : '');
    chip.textContent = `${u.name} ${u.hp}♥`;
    order.appendChild(chip);
  }

  const sel = g.selected;
  const card = $('unit-card');
  if (sel && sel.hp > 0) {
    const c = CLASSES[sel.cls];
    const terrain = tileAt(g, sel.x, sel.y);
    card.innerHTML =
      `<div class="name">${sel.name} <span style="font-size:14px;color:#8a6d1a">· ${c.name}${sel.team === 'enemy' ? ' (enemy)' : ''}</span></div>` +
      `<div class="stats"><span>♥ ${sel.hp}/${sel.maxHp}</span><span>⚔️ ATK ${sel.atk}</span>` +
      `<span>🛡️ DEF ${sel.def + terrain.def + (sel.guard || 0)}</span><span>👣 Move ${sel.move}</span>` +
      `<span>🎯 Range ${sel.range[0]}–${sel.range[1]}</span></div>` +
      `<div>Standing on <b>${terrain.name}</b>${terrain.cover ? ` (${terrain.cover}% cover)` : ''}` +
      `${sel.guard ? ' · <b>Shield Wall up</b>' : ''}</div>` +
      (c.skill ? `<div style="margin-top:4px">✨ <b>${c.skill}</b> — ${c.skillText}</div>` : '') +
      (sel.team === 'hero'
        ? `<div style="margin-top:4px;font-weight:800;color:${sel.acted ? '#999' : '#2e7d4f'}">` +
          `${sel.acted ? 'Done for this turn.' : sel.moved ? 'Moved — now attack, use a skill, or Wait.' : 'Ready: click a blue tile to move.'}</div>`
        : '');
  } else {
    card.innerHTML = '<div class="name">No unit selected</div><div>Click a hero (blue ring) to command them, or an enemy to inspect it.</div>';
  }

  // Damage forecast while hovering a targetable enemy.
  const fc = $('forecast');
  const target = hover && unitAt(g, hover.x, hover.y);
  if (sel && sel.team === 'hero' && !sel.acted && target && target.team === 'enemy' &&
      attackTiles(g, sel).some((t) => t.x === target.x && t.y === target.y)) {
    const f = forecast(g, sel, target);
    fc.style.display = 'block';
    fc.textContent = `⚔️ ${sel.name} → ${target.name}: ${f.dmg} damage · ${f.hit}% to hit` +
      (f.kills ? ' · KO!' : '') +
      (f.counter ? ` · counter ${f.counter}${f.counterKills ? ' (fatal!)' : ''}` : ' · no counter');
  } else if (sel && g.mode === 'skill' && sel.cls !== 'knight') {
    fc.style.display = 'block';
    fc.textContent = `✨ ${CLASSES[sel.cls].skill}: ${CLASSES[sel.cls].skillText} Click a highlighted tile.`;
  } else {
    fc.style.display = 'none';
  }

  const heroTurn = g.phase === 'hero' && !g.busy;
  $('btn-attack').disabled = !(heroTurn && sel && sel.team === 'hero' && !sel.acted);
  $('btn-skill').disabled = !(heroTurn && sel && sel.team === 'hero' && !sel.acted && CLASSES[sel.cls].skill);
  $('btn-skill').textContent = sel && CLASSES[sel.cls].skill ? `✨ ${CLASSES[sel.cls].skill}` : '✨ Skill';
  $('btn-wait').disabled = !(heroTurn && sel && sel.team === 'hero' && !sel.acted);
  $('btn-undo').disabled = !(heroTurn && undoStack);
  $('btn-end').disabled = !heroTurn;

  $('log').innerHTML = g.log.map((line) => `<div>${line}</div>`).join('');
}

function showBanner(title, text, button, onClick) {
  $('banner-title').textContent = title;
  $('banner-text').textContent = text;
  const btn = $('banner-btn');
  btn.textContent = button;
  btn.onclick = () => { $('banner').style.display = 'none'; onClick(); };
  $('banner').style.display = 'flex';
}

function afterAction() {
  checkEnd(g);
  refresh();
  if (g.phase === 'won') {
    sfx.win();
    const carry = { score: g.score };
    for (const h of heroes(g)) carry[h.cls] = h.hp;
    showBanner('🎉 Map Cleared!',
      `${g.map.name} is safe. Score so far: ${g.score.toLocaleString()}. Heroes rest (+8 HP) and march on.`,
      'Next map ▶', () => { g = newGame(g.mapIndex + 1, carry); undoStack = null; select(heroes(g)[0]); refresh(); });
  } else if (g.phase === 'campaign') {
    sfx.win();
    showBanner('☀️ Campaign Victory!',
      `The Sun Banner flies over the whole valley! Final score: ${g.score.toLocaleString()} · ${g.kills} enemies defeated on the last map.`,
      'Play again ▶', () => restart(0));
  } else if (g.phase === 'lost') {
    sfx.lose();
    showBanner('🌧️ The Banner Falls…',
      'Every hero is down. Re-form the line, use forest cover and the hill, and try this map again.',
      'Retry map ↻', () => restart(g.mapIndex));
  }
}

function restart(mapIndex) {
  g = newGame(mapIndex);
  undoStack = null;
  select(heroes(g)[0]);
  refresh();
}

function finishHero(unit) {
  unit.acted = true;
  undoStack = null;
  const next = heroes(g).find((h) => !h.acted);
  if (next) select(next);
  afterAction();
  if (g.phase === 'hero' && allHeroesDone(g)) endTurn();
}

function handleTile(x, y) {
  if (g.phase !== 'hero' || g.busy) return;
  g.cursor = { x, y };
  const clicked = unitAt(g, x, y);
  const sel = g.selected;

  // Skill targeting first.
  if (sel && sel.team === 'hero' && !sel.acted && g.mode === 'skill') {
    if (skillTiles(g, sel).some((t) => t.x === x && t.y === y) && useSkill(g, sel, x, y)) {
      if (sel.cls === 'cleric') sfx.heal();
      else if (sel.cls === 'knight') sfx.guard();
      else sfx.boom();
      finishHero(sel);
      return;
    }
    g.mode = sel.moved ? 'attack' : 'move';
    refresh();
    return;
  }

  // Attack a clicked enemy in range.
  if (sel && sel.team === 'hero' && !sel.acted && clicked && clicked.team === 'enemy' &&
      attackTiles(g, sel).some((t) => t.x === x && t.y === y)) {
    const result = attack(g, sel, clicked);
    if (result === 'hit') sfx.hit(); else sfx.miss();
    finishHero(sel);
    return;
  }

  // Select one of your heroes (or inspect an enemy).
  if (clicked) {
    select(clicked);
    sfx.select();
    refresh();
    return;
  }

  // Move the selected hero onto a reachable blue tile.
  if (sel && sel.team === 'hero' && !sel.moved && !sel.acted &&
      reachable(g, sel).has(`${x},${y}`)) {
    undoStack = { unit: sel, x: sel.x, y: sel.y };
    moveUnit(g, sel, x, y);
    g.mode = 'attack';
    sfx.move();
    refresh();
    return;
  }
  refresh();
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function endTurn() {
  if (g.phase !== 'hero' || g.busy) return;
  g.phase = 'enemy';
  g.busy = true;
  undoStack = null;
  log(g, '— Enemy turn —');
  refresh();
  await wait(450);
  for (const foe of enemies(g).slice()) {
    if (foe.hp <= 0 || heroes(g).length === 0) continue;
    const plan = enemyPlan(g, foe);
    if (plan.x !== foe.x || plan.y !== foe.y) {
      foe.x = plan.x; foe.y = plan.y;
      sfx.move();
      refresh();
      await wait(420); // let the slide animation read clearly
    }
    if (plan.target && plan.target.hp > 0) {
      const result = attack(g, foe, plan.target);
      if (result === 'hit') sfx.hit(); else sfx.miss();
      refresh();
      await wait(520);
    }
    if (g.phase === 'lost') break;
  }
  g.busy = false;
  if (g.phase === 'enemy') {
    startHeroTurn(g);
    sfx.turn();
    select(heroes(g)[0]);
  }
  afterAction();
}

// --- Wiring ---------------------------------------------------------------
canvas.addEventListener('click', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - rect.left) / TILE);
  const y = Math.floor((ev.clientY - rect.top) / TILE);
  handleTile(x, y);
});
canvas.addEventListener('mousemove', (ev) => {
  const rect = canvas.getBoundingClientRect();
  hover = {
    x: Math.floor((ev.clientX - rect.left) / TILE),
    y: Math.floor((ev.clientY - rect.top) / TILE),
  };
  refresh();
});

$('btn-attack').onclick = () => { g.mode = 'attack'; sfx.select(); refresh(); };
$('btn-skill').onclick = () => {
  const sel = g.selected;
  if (!sel) return;
  if (sel.cls === 'knight') { // Shield Wall needs no target.
    useSkill(g, sel, sel.x, sel.y);
    sfx.guard();
    finishHero(sel);
    return;
  }
  g.mode = 'skill';
  sfx.select();
  refresh();
};
$('btn-wait').onclick = () => { if (g.selected) { log(g, `${g.selected.name} waits.`); finishHero(g.selected); } };
$('btn-undo').onclick = () => {
  if (!undoStack) return;
  const { unit, x, y } = undoStack;
  unit.x = x; unit.y = y; unit.moved = false;
  undoStack = null;
  g.mode = 'move';
  select(unit);
  refresh();
};
$('btn-end').onclick = endTurn;
$('btn-restart').onclick = () => restart(g.mapIndex);
$('btn-sound').onclick = (ev) => {
  ev.target.textContent = sfx.toggleMute() ? '🔇 Sound off' : '🔊 Sound on';
};
$('btn-help').onclick = () => {
  const help = $('help');
  help.style.display = help.style.display === 'none' ? 'block' : 'none';
};

document.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'arrowleft') g.cursor.x = Math.max(0, g.cursor.x - 1);
  else if (k === 'arrowright') g.cursor.x = Math.min(8, g.cursor.x + 1);
  else if (k === 'arrowup') g.cursor.y = Math.max(0, g.cursor.y - 1);
  else if (k === 'arrowdown') g.cursor.y = Math.min(6, g.cursor.y + 1);
  else if (k === 'enter' || k === ' ') { handleTile(g.cursor.x, g.cursor.y); ev.preventDefault(); }
  else if (k === 'tab') {
    ev.preventDefault();
    const ready = heroes(g).filter((h) => !h.acted);
    if (ready.length) {
      const i = ready.indexOf(g.selected);
      select(ready[(i + 1) % ready.length]);
      sfx.select();
    }
  }
  else if (k === 'e') endTurn();
  else if (k === 'escape') { g.mode = g.selected && g.selected.moved ? 'attack' : 'move'; }
  else return;
  refresh();
});

// --- Main loop --------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tickFx(g, dt);
  draw(ctx, g, now / 1000);
  requestAnimationFrame(frame);
}
refresh();
requestAnimationFrame(frame);
