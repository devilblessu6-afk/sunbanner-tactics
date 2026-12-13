// Sunbanner Tactics — canvas renderer.
// Draws the bright meadow board, terrain, range overlays that never hide the
// board, distinct unit silhouettes per class, HP bars, floating combat text
// and particles. All art is vector shapes drawn here — no image files.

import { COLS, ROWS, TILE, TERRAIN, CLASSES } from './config.js';
import { tileAt, reachable, attackTiles, skillTiles, unitAt } from './engine.js';

export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

// Deterministic per-tile decoration so the meadow does not shimmer.
function deco(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrain(ctx, g, time) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const ch = g.map.grid[y][x];
      const t = TERRAIN[ch];
      const px = x * TILE, py = y * TILE;
      ctx.fillStyle = (x + y) % 2 === 0 ? t.color : t.alt;
      ctx.fillRect(px, py, TILE, TILE);
      if (ch === '.') {
        // Grass tufts and the odd wildflower.
        ctx.strokeStyle = 'rgba(46,110,40,0.55)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const gx = px + 10 + deco(x, y, i) * (TILE - 20);
          const gy = py + TILE - 8 - deco(x, y, i + 9) * 14;
          ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 9);
          ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 10); ctx.stroke();
        }
        if (deco(x, y, 21) > 0.72) {
          ctx.fillStyle = deco(x, y, 22) > 0.5 ? '#fff6f9' : '#ffe66d';
          const fx = px + 14 + deco(x, y, 23) * 48, fy = py + 14 + deco(x, y, 24) * 44;
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2;
            ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 4, fy + Math.sin(a) * 4, 3.2, 0, 7); ctx.fill();
          }
          ctx.fillStyle = '#ff9f1c';
          ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, 7); ctx.fill();
        }
      } else if (ch === 'F') {
        // Two pine trees per forest tile.
        for (const [ox, oy, s] of [[20, 44, 1], [50, 52, 0.78]]) {
          ctx.fillStyle = '#7a4a21';
          ctx.fillRect(px + ox - 3, py + oy, 6, 12);
          ctx.fillStyle = '#2f7a3d';
          for (let tier = 0; tier < 3; tier++) {
            const w = (30 - tier * 7) * s, top = py + oy - 34 * s + tier * 11 * s;
            ctx.beginPath();
            ctx.moveTo(px + ox - w / 2, top + 16 * s);
            ctx.lineTo(px + ox + w / 2, top + 16 * s);
            ctx.lineTo(px + ox, top);
            ctx.closePath(); ctx.fill();
          }
        }
      } else if (ch === 'H') {
        ctx.fillStyle = '#d9b655';
        ctx.beginPath();
        ctx.moveTo(px + 6, py + TILE - 8);
        ctx.quadraticCurveTo(px + TILE / 2, py + 8, px + TILE - 6, py + TILE - 8);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f7e3a1';
        ctx.beginPath();
        ctx.moveTo(px + TILE / 2 - 13, py + 26);
        ctx.quadraticCurveTo(px + TILE / 2, py + 10, px + TILE / 2 + 13, py + 26);
        ctx.quadraticCurveTo(px + TILE / 2, py + 33, px + TILE / 2 - 13, py + 26);
        ctx.fill();
        ctx.fillStyle = 'rgba(120,85,20,0.8)';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('+1 RANGE', px + TILE / 2, py + TILE - 12);
      } else if (ch === '~') {
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 2; i++) {
          const wy = py + 22 + i * 28 + Math.sin(time * 2 + x + i * 2) * 2;
          ctx.beginPath();
          ctx.moveTo(px + 8, wy);
          ctx.quadraticCurveTo(px + TILE / 2, wy - 7, px + TILE - 8, wy);
          ctx.stroke();
        }
      } else if (ch === '=') {
        ctx.fillStyle = '#a98f5f';
        for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 8 + i * 17, TILE - 8, 5);
        ctx.fillStyle = '#8a744a';
        ctx.fillRect(px + 2, py + 4, 6, TILE - 8);
        ctx.fillRect(px + TILE - 8, py + 4, 6, TILE - 8);
      } else if (ch === 'V') {
        // A little cottage: walls, roof, door.
        ctx.fillStyle = '#fff7e6';
        ctx.fillRect(px + 16, py + 34, 44, 32);
        ctx.fillStyle = '#e4572e';
        ctx.beginPath();
        ctx.moveTo(px + 10, py + 36); ctx.lineTo(px + TILE / 2, py + 12); ctx.lineTo(px + TILE - 10, py + 36);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#7a4a21';
        ctx.fillRect(px + 32, py + 46, 12, 20);
        ctx.fillStyle = '#ffd94d';
        ctx.fillRect(px + 20, py + 42, 8, 8); ctx.fillRect(px + 48, py + 42, 8, 8);
      } else if (ch === 'B') {
        // The Sun Banner itself: pole, golden flag, sun disc.
        ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(px + TILE / 2, py + TILE - 6); ctx.lineTo(px + TILE / 2, py + 8); ctx.stroke();
        const wave = Math.sin(time * 3) * 3;
        ctx.fillStyle = '#ffcf4d';
        ctx.beginPath();
        ctx.moveTo(px + TILE / 2, py + 10);
        ctx.quadraticCurveTo(px + TILE / 2 + 22, py + 8 + wave, px + TILE - 6, py + 18 + wave);
        ctx.quadraticCurveTo(px + TILE / 2 + 20, py + 30 + wave, px + TILE / 2, py + 34);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff8c42';
        ctx.beginPath(); ctx.arc(px + TILE / 2 + 14, py + 21 + wave / 2, 6, 0, 7); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
}

function drawOverlays(ctx, g) {
  const sel = g.selected;
  if (sel && sel.hp > 0 && g.phase === 'hero' && !g.busy) {
    if (!sel.moved && g.mode === 'move') {
      for (const key of reachable(g, sel).keys()) {
        const [x, y] = key.split(',').map(Number);
        ctx.fillStyle = 'rgba(70,150,255,0.38)';
        roundRect(ctx, x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6, 10); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    const tiles = g.mode === 'skill' ? skillTiles(g, sel) : attackTiles(g, sel);
    if (!sel.acted && (g.mode !== 'move' || sel.moved)) {
      for (const t of tiles) {
        const occ = unitAt(g, t.x, t.y);
        const relevant = g.mode === 'skill'
          ? true
          : occ && occ.team === 'enemy';
        ctx.fillStyle = relevant ? 'rgba(255,80,60,0.42)' : 'rgba(255,120,90,0.16)';
        roundRect(ctx, t.x * TILE + 5, t.y * TILE + 5, TILE - 10, TILE - 10, 10); ctx.fill();
        if (relevant) { ctx.strokeStyle = '#ff4632'; ctx.lineWidth = 2.5; ctx.stroke(); }
      }
    }
    // Selected unit ring.
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(sel.px * TILE + TILE / 2, sel.py * TILE + TILE / 2 + 8, 27, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Keyboard cursor.
  ctx.strokeStyle = 'rgba(30,60,120,0.9)'; ctx.lineWidth = 3;
  roundRect(ctx, g.cursor.x * TILE + 2, g.cursor.y * TILE + 2, TILE - 4, TILE - 4, 10); ctx.stroke();
}

// One cute vector unit. Silhouette differs per class: shield, bow, wizard hat,
// halo cross, goblin ears, wolf snout, orc tusks, shaman mask, ogre bulk.
function drawUnit(ctx, g, u, time) {
  const c = CLASSES[u.cls];
  const cx = u.px * TILE + TILE / 2;
  const bob = Math.sin(time * 2.4 + u.bob) * 1.6;
  const cy = u.py * TILE + TILE / 2 + 6 + bob;
  const big = u.cls === 'ogre' ? 1.3 : 1;
  const done = u.team === 'hero' && u.acted && g.phase === 'hero';

  // Shadow + team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(cx, u.py * TILE + TILE - 9, 22 * big, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.team === 'hero' ? '#2f7fe0' : '#e03a2f';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(cx, u.py * TILE + TILE - 9, 23 * big, 8, 0, 0, 7); ctx.stroke();

  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  if (u.flash > 0) { ctx.shadowColor = '#ff3b30'; ctx.shadowBlur = 18 * u.flash; }

  // Body (robe / tunic).
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(cx - 16 * big, cy + 20 * big);
  ctx.quadraticCurveTo(cx - 15 * big, cy - 8 * big, cx, cy - 10 * big);
  ctx.quadraticCurveTo(cx + 15 * big, cy - 8 * big, cx + 16 * big, cy + 20 * big);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - 13 * big, cy + 8 * big, 26 * big, 5 * big); // belt / sash

  // Head.
  const skin = u.team === 'hero' ? '#ffd9b3' : (u.cls === 'wolf' ? '#aeb9c6' : '#9ccc65');
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(cx, cy - 17 * big, 11.5 * big, 0, 7); ctx.fill();
  // Eyes.
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(cx - 4 * big, cy - 17 * big, 1.7 * big, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 4 * big, cy - 17 * big, 1.7 * big, 0, 7); ctx.fill();

  // Class headgear / features.
  if (u.cls === 'knight') {
    ctx.fillStyle = '#cfd8e3';
    ctx.beginPath(); ctx.arc(cx, cy - 19 * big, 12.5 * big, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e03a2f';
    ctx.beginPath(); ctx.moveTo(cx, cy - 34 * big); ctx.lineTo(cx + 13 * big, cy - 27 * big); ctx.lineTo(cx, cy - 24 * big); ctx.closePath(); ctx.fill();
    // Shield.
    ctx.fillStyle = '#3a7bd5';
    ctx.beginPath();
    ctx.moveTo(cx + 13, cy - 8); ctx.lineTo(cx + 27, cy - 8); ctx.lineTo(cx + 27, cy + 8);
    ctx.quadraticCurveTo(cx + 20, cy + 20, cx + 13, cy + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(cx + 20, cy + 1, 4, 0, 7); ctx.fill();
  } else if (u.cls === 'archer') {
    ctx.fillStyle = '#2e7d4f';
    ctx.beginPath(); ctx.arc(cx, cy - 20 * big, 12 * big, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 13 * big, cy - 21 * big, 26 * big, 4 * big);
    // Bow.
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx + 20, cy, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + 20 + Math.cos(-1.25) * 15, cy + Math.sin(-1.25) * 15);
    ctx.lineTo(cx + 20 + Math.cos(1.25) * 15, cy + Math.sin(1.25) * 15); ctx.stroke();
  } else if (u.cls === 'mage') {
    ctx.fillStyle = '#6d3fd4';
    ctx.beginPath();
    ctx.moveTo(cx - 15 * big, cy - 22 * big);
    ctx.quadraticCurveTo(cx - 2 * big, cy - 46 * big, cx + 13 * big, cy - 40 * big);
    ctx.quadraticCurveTo(cx + 6 * big, cy - 30 * big, cx + 15 * big, cy - 22 * big);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(cx + 13 * big, cy - 40 * big, 3.4 * big, 0, 7); ctx.fill();
    // Staff orb.
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx + 19, cy + 18); ctx.lineTo(cx + 19, cy - 16); ctx.stroke();
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.arc(cx + 19, cy - 20, 6, 0, 7); ctx.fill();
  } else if (u.cls === 'cleric') {
    ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy - 31 * big, 9 * big, 3.6 * big, 0, 0, 7); ctx.stroke();
    // Cross emblem.
    ctx.fillStyle = '#ffcf4d';
    ctx.fillRect(cx - 2.5, cy - 4, 5, 15);
    ctx.fillRect(cx - 7, cy + 1, 14, 5);
  } else if (u.cls === 'goblin' || u.cls === 'orc' || u.cls === 'ogre') {
    // Pointy ears.
    ctx.fillStyle = skin;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 10 * big, cy - 20 * big);
      ctx.lineTo(cx + s * 21 * big, cy - 27 * big);
      ctx.lineTo(cx + s * 11 * big, cy - 12 * big);
      ctx.closePath(); ctx.fill();
    }
    // Tusks.
    ctx.fillStyle = '#ffffff';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 6 * big, cy - 9 * big);
      ctx.lineTo(cx + s * 8 * big, cy - 15 * big);
      ctx.lineTo(cx + s * 9.5 * big, cy - 9 * big);
      ctx.closePath(); ctx.fill();
    }
    if (u.cls === 'ogre') {
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(cx + 22, cy + 16); ctx.lineTo(cx + 30, cy - 18); ctx.stroke();
      ctx.fillStyle = '#a9713a';
      ctx.beginPath(); ctx.arc(cx + 31, cy - 21, 8, 0, 7); ctx.fill();
    }
  } else if (u.cls === 'wolf') {
    // Ears + snout.
    ctx.fillStyle = '#8d99ae';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 9 * big, cy - 24 * big);
      ctx.lineTo(cx + s * 13 * big, cy - 35 * big);
      ctx.lineTo(cx + s * 3 * big, cy - 27 * big);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#cfd8e3';
    ctx.beginPath(); ctx.ellipse(cx, cy - 11 * big, 6 * big, 4.4 * big, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.arc(cx, cy - 13 * big, 2.2 * big, 0, 7); ctx.fill();
  } else if (u.cls === 'shaman') {
    // Feather mask.
    ctx.fillStyle = '#e4572e';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(cx + i * 6 * big, cy - 31 * big - (2 - Math.abs(i)) * 3, 3 * big, 9 * big, i * 0.28, 0, 7);
      ctx.fill();
    }
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx + 19, cy + 18); ctx.lineTo(cx + 19, cy - 14); ctx.stroke();
    ctx.fillStyle = '#7dff9a';
    ctx.beginPath(); ctx.arc(cx + 19, cy - 18, 5.5, 0, 7); ctx.fill();
  }

  // Guard bubble.
  if (u.guard > 0) {
    ctx.strokeStyle = 'rgba(120,190,255,0.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy - 4, 27 * big, 0, 7); ctx.stroke();
  }
  ctx.restore();

  // Name + HP bar.
  const bw = 46 * big, bx = cx - bw / 2, by = u.py * TILE + 3;
  ctx.fillStyle = 'rgba(20,35,25,0.72)';
  roundRect(ctx, bx - 2, by - 2, bw + 4, 15, 5); ctx.fill();
  ctx.fillStyle = u.hp / u.maxHp > 0.45 ? '#5ee06e' : (u.hp / u.maxHp > 0.22 ? '#ffc94d' : '#ff5a4d');
  roundRect(ctx, bx, by + 7, bw * Math.max(0, u.hp / u.maxHp), 4.5, 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = u.cls === 'wolf' ? 'Wolf' : u.name.split(' ')[0];
  ctx.fillText(`${label} ${u.hp}`, cx, by + 6.5);
}

export function draw(ctx, g, time) {
  ctx.save();
  if (g.shake > 0) {
    ctx.translate((Math.random() - 0.5) * g.shake * 14, (Math.random() - 0.5) * g.shake * 14);
    g.shake = Math.max(0, g.shake - 0.02);
  }
  drawTerrain(ctx, g, time);
  drawOverlays(ctx, g);
  const sorted = g.units.filter((u) => u.hp > 0).slice().sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, g, u, time);

  // Particles.
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x * TILE, p.y * TILE, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating combat text.
  ctx.textAlign = 'center';
  for (const f of g.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,35,25,0.85)';
    const fx = f.x * TILE + TILE / 2, fy = f.y * TILE + 16 - (1 - f.life) * 34;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// Advance animations one frame (called from the main loop).
export function tickFx(g, dt) {
  for (const u of g.units) {
    u.px += (u.x - u.px) * Math.min(1, dt * 9);
    u.py += (u.y - u.py) * Math.min(1, dt * 9);
    if (Math.abs(u.x - u.px) < 0.01) u.px = u.x;
    if (Math.abs(u.y - u.py) < 0.01) u.py = u.y;
    u.flash = Math.max(0, u.flash - dt * 3);
  }
  for (const p of g.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 5.5 * dt; p.life -= dt * 1.5;
  }
  g.particles = g.particles.filter((p) => p.life > 0);
  for (const f of g.floaters) f.life -= dt * 0.85;
  g.floaters = g.floaters.filter((f) => f.life > 0);
}
