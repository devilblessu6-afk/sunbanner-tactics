// Sunbanner Tactics — the rules engine.
// Pure game state and rules: no canvas, no DOM. main.js feeds it clicks,
// render.js draws whatever state it holds, and every rule (movement, combat
// forecast, counterattacks, enemy AI, win/lose) is decided in this file.

import { COLS, ROWS, TERRAIN, CLASSES, MAPS, HERO_NAMES } from './config.js';

let nextId = 1;

export function makeUnit(cls, team, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, team, x, y,
    name: team === 'hero' ? HERO_NAMES[cls] : c.name,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move,
    range: c.range, speed: c.speed,
    moved: false, acted: false, guard: 0, flash: 0, bob: Math.random() * Math.PI * 2,
    px: x, py: y, // pixel-space position (in tiles) for slide animation
  };
}

export function newGame(mapIndex = 0, carry = null) {
  const map = MAPS[mapIndex];
  const units = [];
  for (const [cls, x, y] of map.heroes) {
    const u = makeUnit(cls, 'hero', x, y);
    if (carry && carry[cls]) u.hp = Math.max(1, Math.min(u.maxHp, carry[cls] + 8)); // rest between maps
    units.push(u);
  }
  for (const [cls, x, y] of map.enemies) units.push(makeUnit(cls, 'enemy', x, y));
  return {
    mapIndex, map, units,
    turn: 1, phase: 'hero', // hero | enemy | won | lost | campaign
    selected: null, mode: 'move', // move | attack | skill
    log: [`${map.name} — ${map.objective}`],
    floaters: [], particles: [], shake: 0,
    score: carry && carry.score ? carry.score : 0,
    kills: 0, cursor: { x: 0, y: 3 }, busy: false,
  };
}

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const tileAt = (g, x, y) => TERRAIN[g.map.grid[y][x]];
export const unitAt = (g, x, y) => g.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
export const heroes = (g) => g.units.filter((u) => u.team === 'hero' && u.hp > 0);
export const enemies = (g) => g.units.filter((u) => u.team === 'enemy' && u.hp > 0);
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function log(g, text) {
  g.log.unshift(text);
  g.log = g.log.slice(0, 6);
}

// Dijkstra over terrain costs. Returns a Map of "x,y" -> cost for every tile
// the unit can reach this turn (its own tile costs 0). Occupied tiles block.
export function reachable(g, unit) {
  const seen = new Map([[`${unit.x},${unit.y}`, 0]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const step = tileAt(g, x, y).move;
      if (step >= 99) continue; // river
      const occ = unitAt(g, x, y);
      if (occ && occ.id !== unit.id) continue;
      const cost = cur.cost + step;
      const key = `${x},${y}`;
      if (cost <= unit.move && (seen.get(key) === undefined || cost < seen.get(key))) {
        seen.set(key, cost);
        queue.push({ x, y, cost });
      }
    }
  }
  return seen;
}

// Attack range from a tile, including the hill bonus for ranged units.
export function rangeFrom(g, unit, x = unit.x, y = unit.y) {
  const bonus = unit.range[1] > 1 ? tileAt(g, x, y).rangeBonus : 0;
  return [unit.range[0], unit.range[1] + bonus];
}

export function attackTiles(g, unit, x = unit.x, y = unit.y) {
  const [lo, hi] = rangeFrom(g, unit, x, y);
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= lo && d <= hi) tiles.push({ x: tx, y: ty });
    }
  return tiles;
}

// The combat forecast shown before you commit: damage, hit chance, counter.
export function forecast(g, attacker, defender) {
  const terrain = tileAt(g, defender.x, defender.y);
  let guardBonus = defender.guard || 0;
  // Knight's Shield Wall also covers adjacent allies.
  for (const u of g.units)
    if (u.hp > 0 && u.cls === 'knight' && u.team === defender.team && u.guard > 0 && dist(u, defender) === 1)
      guardBonus += 2;
  const dmg = Math.max(1, attacker.atk - defender.def - terrain.def - guardBonus);
  const hit = Math.max(35, Math.min(100, 92 - terrain.cover + (attacker.speed - defender.speed) * 2));
  const [lo, hi] = rangeFrom(g, defender);
  const d = dist(attacker, defender);
  const counter = d >= lo && d <= hi
    ? Math.max(1, defender.atk - attacker.def - tileAt(g, attacker.x, attacker.y).def - (attacker.guard || 0))
    : 0;
  return { dmg, hit, counter, kills: dmg >= defender.hp, counterKills: counter >= attacker.hp };
}

function floater(g, x, y, text, color) {
  g.floaters.push({ x, y, text, color, life: 1 });
}

function burst(g, x, y, color, n = 14) {
  for (let i = 0; i < n; i++)
    g.particles.push({
      x: x + 0.5, y: y + 0.5,
      vx: (Math.random() - 0.5) * 3.2, vy: -Math.random() * 2.6 - 0.4,
      life: 1, color, size: 2 + Math.random() * 4,
    });
}

function damage(g, target, amount, label) {
  target.hp -= amount;
  target.flash = 1;
  floater(g, target.x, target.y, label || `-${amount}`, target.team === 'hero' ? '#ff5a4d' : '#fff3b0');
  burst(g, target.x, target.y, target.team === 'hero' ? '#ff8a7a' : '#ffd94d', 10);
  if (target.hp <= 0) {
    target.hp = 0;
    floater(g, target.x, target.y - 0.4, 'KO!', '#ffffff');
    burst(g, target.x, target.y, '#ffffff', 22);
    log(g, `${target.name} is knocked out!`);
    if (target.team === 'enemy') { g.kills++; g.score += 100 + target.maxHp * 2; }
  }
}

// One attack with hit roll and counterattack. Returns a short result string.
export function attack(g, attacker, defender, rng = Math.random) {
  const f = forecast(g, attacker, defender);
  attacker.acted = true;
  if (rng() * 100 >= f.hit) {
    floater(g, defender.x, defender.y, 'MISS', '#cfe8ff');
    log(g, `${attacker.name} attacks ${defender.name} — missed! (${f.hit}% to hit, ${tileAt(g, defender.x, defender.y).name} cover)`);
    return 'miss';
  }
  log(g, `${attacker.name} hits ${defender.name} for ${f.dmg}.`);
  damage(g, defender, f.dmg);
  g.shake = Math.max(g.shake, 0.25);
  if (defender.hp > 0 && f.counter > 0) {
    log(g, `${defender.name} counterattacks for ${f.counter}.`);
    damage(g, attacker, f.counter);
  }
  checkEnd(g);
  return 'hit';
}

// Hero special skills. target is a tile {x,y}; returns true if it went off.
export function useSkill(g, unit, tx, ty) {
  const cls = unit.cls;
  if (cls === 'knight') {
    unit.guard = 5; unit.acted = true;
    floater(g, unit.x, unit.y, 'SHIELD WALL', '#9fd0ff');
    log(g, `${unit.name} raises Shield Wall (+5 DEF, allies beside him +2).`);
    return true;
  }
  if (cls === 'cleric') {
    const ally = unitAt(g, tx, ty);
    if (!ally || ally.team !== 'hero') return false;
    const healed = Math.min(12, ally.maxHp - ally.hp);
    ally.hp += healed; unit.acted = true;
    floater(g, ally.x, ally.y, `+${healed} HP`, '#7dff9a');
    burst(g, ally.x, ally.y, '#7dff9a', 12);
    log(g, `${unit.name} mends ${ally.name} for ${healed} HP.`);
    return true;
  }
  // Archer Volley / Mage Fireball: splash on and around the target tile.
  const power = cls === 'mage' ? 7 : 5;
  const label = cls === 'mage' ? 'FIREBALL' : 'VOLLEY';
  let hitAny = false;
  for (const e of enemies(g))
    if (Math.abs(e.x - tx) + Math.abs(e.y - ty) <= 1) { damage(g, e, power); hitAny = true; }
  if (!hitAny) return false;
  unit.acted = true;
  floater(g, tx, ty, label, '#ffb347');
  burst(g, tx, ty, cls === 'mage' ? '#ff8c42' : '#ffe08a', 26);
  g.shake = Math.max(g.shake, 0.4);
  log(g, `${unit.name}'s ${label.toLowerCase()} scorches the enemy line!`);
  checkEnd(g);
  return true;
}

export function skillTiles(g, unit) {
  if (unit.cls === 'knight') return [{ x: unit.x, y: unit.y }];
  if (unit.cls === 'cleric')
    return heroes(g).filter((h) => dist(unit, h) <= 2).map((h) => ({ x: h.x, y: h.y }));
  // Volley / Fireball aim like a long attack.
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++)
    for (let tx = 0; tx < COLS; tx++) {
      const d = Math.abs(tx - unit.x) + Math.abs(ty - unit.y);
      if (d >= 1 && d <= unit.range[1] + tileAt(g, unit.x, unit.y).rangeBonus &&
          tileAt(g, tx, ty).move < 99) tiles.push({ x: tx, y: ty });
    }
  return tiles;
}

export function moveUnit(g, unit, x, y) {
  unit.x = x; unit.y = y; unit.moved = true;
  log(g, `${unit.name} moves to ${tileAt(g, x, y).name}.`);
}

export function checkEnd(g) {
  if (g.phase === 'won' || g.phase === 'lost' || g.phase === 'campaign') return;
  if (enemies(g).length === 0) {
    g.score += 250 + heroes(g).reduce((s, h) => s + h.hp, 0) * 5;
    g.phase = g.mapIndex >= MAPS.length - 1 ? 'campaign' : 'won';
    log(g, g.phase === 'campaign' ? 'The banner flies over the whole valley!' : 'Map cleared! The banner advances.');
  } else if (heroes(g).length === 0) {
    g.phase = 'lost';
    log(g, 'The heroes have fallen... but the banner can rise again.');
  }
}

// --- Enemy AI -------------------------------------------------------------
// Each enemy picks the hero it can hurt most: prefer a tile it can attack
// from this turn, otherwise advance toward the nearest hero, favouring
// defensive terrain. Shamans keep their distance and shoot.
export function enemyPlan(g, unit) {
  const reach = reachable(g, unit);
  let best = null;
  for (const key of reach.keys()) {
    const [x, y] = key.split(',').map(Number);
    const terrain = tileAt(g, x, y);
    for (const hero of heroes(g)) {
      const d = Math.abs(hero.x - x) + Math.abs(hero.y - y);
      const [lo, hi] = rangeFrom(g, unit, x, y);
      if (d >= lo && d <= hi) {
        const f = forecast(g, { ...unit, x, y }, hero);
        let value = f.dmg * (f.hit / 100) + (f.kills ? 40 : 0) - f.counter * 0.6 + terrain.def * 2 + terrain.cover * 0.05;
        if (hero.cls === 'cleric') value += 3; // smart enemies hunt the healer
        if (!best || value > best.value) best = { x, y, target: hero, value };
      }
    }
  }
  if (best) return best;
  // No attack available: close the distance, prefer cover.
  let bestMove = { x: unit.x, y: unit.y, target: null, value: -Infinity };
  for (const key of reach.keys()) {
    const [x, y] = key.split(',').map(Number);
    const nearest = Math.min(...heroes(g).map((h) => Math.abs(h.x - x) + Math.abs(h.y - y)));
    const terrain = tileAt(g, x, y);
    const value = -nearest * 10 + terrain.def * 2 + terrain.cover * 0.05;
    if (value > bestMove.value) bestMove = { x, y, target: null, value };
  }
  return bestMove;
}

export function startHeroTurn(g) {
  g.turn++;
  g.phase = 'hero';
  for (const u of g.units) { u.moved = false; u.acted = false; if (u.team === 'hero') u.guard = 0; }
  log(g, `— Turn ${g.turn}: your move, commander. —`);
}

export function allHeroesDone(g) {
  return heroes(g).every((h) => h.acted);
}

// Turn order ribbon: everyone alive, fastest first.
export function turnOrder(g) {
  return g.units.filter((u) => u.hp > 0).slice().sort((a, b) => b.speed - a.speed);
}
