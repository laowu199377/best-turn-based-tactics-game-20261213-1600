// Canvas renderer: painted terrain, range overlays that never hide the board,
// hand-drawn vector units with distinct silhouettes per class, and battle effects.
import { COLS, ROWS, TILE } from './data.js';
import { blastTiles, key } from './board.js';
import { tileHash } from './random.js';
import { selected } from './engine.js';

const HERO_MAIN = '#1f7a72', HERO_TRIM = '#f4c95d';
const FOE_MAIN = '#8a3324', FOE_TRIM = '#2b2b33';

function tileRect(ctx, x, y, inset = 0) {
  ctx.fillRect(x * TILE + inset, y * TILE + inset, TILE - inset * 2, TILE - inset * 2);
}

function drawTerrainTile(ctx, glyph, x, y, time) {
  const px = x * TILE, py = y * TILE;
  const h = tileHash(x, y);
  const checker = (x + y) % 2 === 0;
  if (glyph === '~') {
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, '#3d74ad'); g.addColorStop(1, '#2c5686');
    ctx.fillStyle = g; tileRect(ctx, x, y);
    ctx.strokeStyle = 'rgba(200,230,255,.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 20 + Math.sin(time * 1.6 + x * 1.3 + i * 2.1) * 2.5;
      const wx = px + 8 + tileHash(x, y, i + 3) * 26;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 9, wy - 4, wx + 18, wy); ctx.stroke();
    }
    return;
  }
  if (glyph === '^') {
    ctx.fillStyle = checker ? '#8d8578' : '#847c6e'; tileRect(ctx, x, y);
    ctx.fillStyle = '#6e665a';
    ctx.beginPath(); ctx.moveTo(px + 6, py + 58); ctx.lineTo(px + 35, py + 10); ctx.lineTo(px + 64, py + 58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7d7568';
    ctx.beginPath(); ctx.moveTo(px + 35, py + 10); ctx.lineTo(px + 64, py + 58); ctx.lineTo(px + 35, py + 58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath(); ctx.moveTo(px + 27, py + 23); ctx.lineTo(px + 35, py + 10); ctx.lineTo(px + 43, py + 23);
    ctx.lineTo(px + 38, py + 27); ctx.lineTo(px + 35, py + 23); ctx.lineTo(px + 31, py + 27); ctx.closePath(); ctx.fill();
    return;
  }
  // Ground base shared by meadow, road, forest, hill, keep and bridge approaches.
  ctx.fillStyle = checker ? '#7d9c50' : '#75924a';
  if (glyph === 'F') ctx.fillStyle = checker ? '#5d7f42' : '#55763c';
  if (glyph === 'H') ctx.fillStyle = checker ? '#a3a05c' : '#999354';
  tileRect(ctx, x, y);
  // Grass flecks, deterministic per tile.
  ctx.strokeStyle = 'rgba(46,74,32,.45)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const gx = px + 8 + tileHash(x, y, i * 7 + 1) * 54;
    const gy = py + 12 + tileHash(x, y, i * 7 + 2) * 46;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 6); ctx.stroke();
  }
  if (glyph === 'R' || glyph === '=') {
    if (glyph === '=') {
      ctx.fillStyle = '#2c5686'; tileRect(ctx, x, y);
      ctx.fillStyle = '#9a6f3f'; ctx.fillRect(px, py + 8, TILE, TILE - 16);
      ctx.strokeStyle = 'rgba(70,45,20,.7)'; ctx.lineWidth = 2;
      for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(px + i * 17.5, py + 8); ctx.lineTo(px + i * 17.5, py + TILE - 8); ctx.stroke(); }
      ctx.fillStyle = '#7a5527'; ctx.fillRect(px, py + 4, TILE, 6); ctx.fillRect(px, py + TILE - 10, TILE, 6);
    } else {
      ctx.fillStyle = checker ? '#a68d58' : '#9c8552';
      ctx.beginPath(); ctx.ellipse(px + 35, py + 35, 28, 23, h * 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(100,80,42,.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(px + 35, py + 35, 28, 23, h * 0.6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(120,95,55,.5)';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.ellipse(px + 12 + tileHash(x, y, i + 11) * 46, py + 14 + tileHash(x, y, i + 21) * 42, 4, 2.6, h, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (glyph === 'F') {
    const trees = [[22, 26, 1], [47, 20, 0.82], [35, 46, 1.08]];
    for (const [tx, ty, s] of trees) {
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath(); ctx.ellipse(px + tx + 3, py + ty + 15 * s, 13 * s, 4.5 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5a4026'; ctx.fillRect(px + tx - 2.4 * s, py + ty + 4 * s, 4.8 * s, 12 * s);
      for (let layer = 0; layer < 3; layer++) {
        const w = (17 - layer * 4.2) * s, top = py + ty - (24 - layer * 9) * s;
        ctx.fillStyle = ['#2e5a33', '#38693c', '#437a45'][layer];
        ctx.beginPath();
        ctx.moveTo(px + tx - w, top + 17 * s); ctx.lineTo(px + tx, top); ctx.lineTo(px + tx + w, top + 17 * s);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,190,90,.85)';
      ctx.beginPath(); ctx.arc(px + tx + 5 * s, py + ty - 6 * s, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (glyph === 'H') {
    ctx.fillStyle = '#9a8a52';
    ctx.beginPath(); ctx.ellipse(px + 35, py + 48, 28, 16, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ab9a5e';
    ctx.beginPath(); ctx.ellipse(px + 35, py + 46, 20, 11, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,76,40,.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 22, py + 40); ctx.lineTo(px + 30, py + 33); ctx.lineTo(px + 36, py + 38); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,95,50,.65)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px + 35, py + 46, 29, 17, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = '#8f8a7c';
    ctx.beginPath(); ctx.ellipse(px + 16 + h * 34, py + 54, 6, 4, 0.4, 0, Math.PI * 2); ctx.fill();
  }
  if (glyph === 'K') {
    ctx.fillStyle = '#9c968c'; tileRect(ctx, x, y, 3);
    ctx.strokeStyle = 'rgba(80,75,68,.8)'; ctx.lineWidth = 1.6;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + 3, py + i * 16); ctx.lineTo(px + TILE - 3, py + i * 16); ctx.stroke(); }
    ctx.fillStyle = '#7e786e';
    for (const cx of [5, 24, 43]) ctx.fillRect(px + cx, py + 3, 13, 9);
    ctx.strokeStyle = '#5c574e'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(px + 35, py + 30); ctx.lineTo(px + 35, py + 8); ctx.stroke();
    const wave = Math.sin(time * 3 + x) * 2;
    ctx.fillStyle = '#c94f38';
    ctx.beginPath(); ctx.moveTo(px + 35, py + 8); ctx.lineTo(px + 52, py + 12 + wave); ctx.lineTo(px + 35, py + 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4c95d'; ctx.beginPath(); ctx.arc(px + 41, py + 13 + wave * 0.6, 2.4, 0, Math.PI * 2); ctx.fill();
  }
}

function overlayTiles(ctx, tiles, fill, stroke) {
  for (const t of tiles) {
    ctx.fillStyle = fill; tileRect(ctx, t.x, t.y, 1.5);
    ctx.strokeStyle = stroke; ctx.lineWidth = 1.6;
    ctx.strokeRect(t.x * TILE + 1.5, t.y * TILE + 1.5, TILE - 3, TILE - 3);
  }
}

/** One vector figure per class — silhouette first, detail second. (cx, cy) is the feet point. */
function drawFigure(ctx, unit, cx, cy, time) {
  const hero = unit.side === 'hero';
  const main = hero ? HERO_MAIN : FOE_MAIN;
  const trim = hero ? HERO_TRIM : FOE_TRIM;
  const bob = Math.sin(time * 2.4 + unit.id * 1.7) * 1.1;
  const y = cy + bob;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  if (unit.cls === 'hound') {
    ctx.fillStyle = '#4a3a30';
    ctx.beginPath(); ctx.ellipse(cx, y - 13, 19, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 17, y - 19, 9, 7.5, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2c24';
    ctx.beginPath(); ctx.moveTo(cx + 12, y - 25); ctx.lineTo(cx + 15, y - 34); ctx.lineTo(cx + 19, y - 25); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4a3a30'; ctx.lineWidth = 4.5;
    for (const lx of [-13, -6, 8, 14]) { ctx.beginPath(); ctx.moveTo(cx + lx, y - 7); ctx.lineTo(cx + lx, y + 2); ctx.stroke(); }
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - 18, y - 16); ctx.quadraticCurveTo(cx - 27, y - 24, cx - 24, y - 31); ctx.stroke();
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath(); ctx.arc(cx + 20, y - 20, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,122,60,.8)';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx - 8 + i * 8, y - 21 - (i % 2) * 2, 2.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath(); ctx.moveTo(cx + 22, y - 14); ctx.lineTo(cx + 24, y - 9); ctx.lineTo(cx + 19, y - 12); ctx.closePath(); ctx.fill();
    return;
  }

  const big = unit.cls === 'brute' || unit.cls === 'captain';
  const w = big ? 15.5 : 12.5;
  // Cloak / robe body.
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(cx - w, y + 2);
  ctx.quadraticCurveTo(cx - w - 1, y - 26, cx - 7, y - 33);
  ctx.lineTo(cx + 7, y - 33);
  ctx.quadraticCurveTo(cx + w + 1, y - 26, cx + w, y + 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.beginPath(); ctx.moveTo(cx, y - 33); ctx.lineTo(cx + 7, y - 33);
  ctx.quadraticCurveTo(cx + w + 1, y - 26, cx + w, y + 2); ctx.lineTo(cx, y + 2); ctx.closePath(); ctx.fill();
  // Belt and trim.
  ctx.fillStyle = trim; ctx.fillRect(cx - w + 2, y - 15, (w - 2) * 2, 3.4);
  // Head.
  ctx.fillStyle = hero ? '#eec39a' : '#c99a72';
  ctx.beginPath(); ctx.arc(cx, y - 39, 7.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.beginPath(); ctx.arc(cx - 2.6, y - 39.5, 1.15, 0, Math.PI * 2); ctx.arc(cx + 2.6, y - 39.5, 1.15, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = '#d9d9de'; ctx.fillStyle = '#d9d9de';
  switch (unit.cls) {
    case 'knight': {
      ctx.fillStyle = '#b9c0c9';
      ctx.beginPath(); ctx.arc(cx, y - 40, 8.6, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx - 8.6, y - 41, 17.2, 3);
      ctx.fillStyle = '#c94f38';
      ctx.beginPath(); ctx.moveTo(cx, y - 49); ctx.quadraticCurveTo(cx + 9, y - 52, cx + 11, y - 44);
      ctx.quadraticCurveTo(cx + 5, y - 46, cx, y - 44); ctx.closePath(); ctx.fill();
      // Shield with ember sigil.
      ctx.fillStyle = '#2f6f68'; ctx.strokeStyle = HERO_TRIM; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 19, y - 30); ctx.lineTo(cx - 7, y - 30); ctx.lineTo(cx - 7, y - 14);
      ctx.quadraticCurveTo(cx - 13, y - 8, cx - 19, y - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f4c95d'; ctx.beginPath(); ctx.arc(cx - 13, y - 21, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(cx + 12, y - 20); ctx.lineTo(cx + 21, y - 36); ctx.stroke();
      ctx.strokeStyle = '#8a5a14'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx + 9, y - 26); ctx.lineTo(cx + 15, y - 22); ctx.stroke();
      break;
    }
    case 'archer': {
      ctx.fillStyle = '#3d6b35';
      ctx.beginPath(); ctx.arc(cx, y - 40, 9, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(cx + 6, y - 33); ctx.lineTo(cx - 6, y - 33); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx + 15, y - 24, 15, -1.15, 1.15); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,230,.85)'; ctx.lineWidth = 1.3;
      const ex = cx + 15 + Math.cos(1.15) * 15, ey = 15 * Math.sin(1.15);
      ctx.beginPath(); ctx.moveTo(ex, y - 24 - ey); ctx.lineTo(ex, y - 24 + ey); ctx.stroke();
      ctx.strokeStyle = '#d9c9a0'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(cx + 12, y - 24); ctx.lineTo(cx + 30, y - 24); ctx.stroke();
      ctx.fillStyle = '#e8e2d4';
      ctx.beginPath(); ctx.moveTo(cx + 30, y - 24); ctx.lineTo(cx + 24, y - 27.5); ctx.lineTo(cx + 24, y - 20.5); ctx.closePath(); ctx.fill();
      break;
    }
    case 'mage': {
      ctx.fillStyle = '#5a3a7a';
      ctx.beginPath(); ctx.moveTo(cx - 13, y - 42); ctx.lineTo(cx + 13, y - 42); ctx.lineTo(cx + 3, y - 64);
      ctx.quadraticCurveTo(cx - 2, y - 58, cx - 13, y - 42); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4c95d'; ctx.fillRect(cx - 13, y - 44.5, 26, 3.6);
      ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(cx + 15, y + 2); ctx.lineTo(cx + 18, y - 44); ctx.stroke();
      const glow = 0.65 + Math.sin(time * 3.2 + unit.id) * 0.35;
      ctx.fillStyle = `rgba(255,${140 + Math.floor(glow * 60)},60,${glow})`;
      ctx.beginPath(); ctx.arc(cx + 18.5, y - 49, 5.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(cx + 18.5, y - 49, 2.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cleric': {
      ctx.fillStyle = '#e8e2d4';
      ctx.beginPath(); ctx.arc(cx, y - 41, 9, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4c95d';
      ctx.fillRect(cx - 1.6, y - 56, 3.2, 11); ctx.fillRect(cx - 5, y - 52.5, 10, 3.2);
      ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(cx + 14, y - 6); ctx.lineTo(cx + 17, y - 34); ctx.stroke();
      ctx.fillStyle = '#c9ced6'; ctx.beginPath(); ctx.arc(cx + 17.5, y - 38, 5.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4c95d'; ctx.beginPath(); ctx.arc(cx, y - 24, 3.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'scout': {
      ctx.fillStyle = '#274b52';
      ctx.beginPath(); ctx.arc(cx, y - 40, 9.2, Math.PI * 0.9, Math.PI * 2.1); ctx.lineTo(cx + 5, y - 32); ctx.lineTo(cx - 5, y - 32); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c94f38'; ctx.fillRect(cx - 6, y - 34, 12, 3.4);
      ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 12, y - 18); ctx.lineTo(cx - 20, y - 30); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 12, y - 18); ctx.lineTo(cx + 20, y - 30); ctx.stroke();
      break;
    }
    case 'brute': {
      ctx.fillStyle = '#3a3a42';
      ctx.beginPath(); ctx.arc(cx, y - 40, 9.4, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d9d2c2'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(cx - 8, y - 45); ctx.quadraticCurveTo(cx - 16, y - 50, cx - 15, y - 58); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 8, y - 45); ctx.quadraticCurveTo(cx + 16, y - 50, cx + 15, y - 58); ctx.stroke();
      ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx + 14, y - 4); ctx.lineTo(cx + 20, y - 40); ctx.stroke();
      ctx.fillStyle = '#aab2bd';
      ctx.beginPath(); ctx.moveTo(cx + 20, y - 42); ctx.quadraticCurveTo(cx + 34, y - 38, cx + 32, y - 24);
      ctx.quadraticCurveTo(cx + 25, y - 30, cx + 19, y - 30); ctx.closePath(); ctx.fill();
      break;
    }
    case 'pikeman': {
      ctx.fillStyle = '#4a4a55';
      ctx.beginPath(); ctx.moveTo(cx - 8, y - 40); ctx.lineTo(cx + 8, y - 40); ctx.lineTo(cx, y - 54); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5a33'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(cx + 13, y + 3); ctx.lineTo(cx + 13, y - 52); ctx.stroke();
      ctx.fillStyle = '#d7dce4';
      ctx.beginPath(); ctx.moveTo(cx + 13, y - 64); ctx.lineTo(cx + 17.5, y - 50); ctx.lineTo(cx + 8.5, y - 50); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c94f38';
      ctx.beginPath(); ctx.moveTo(cx + 13, y - 50); ctx.lineTo(cx + 24, y - 46); ctx.lineTo(cx + 13, y - 42); ctx.closePath(); ctx.fill();
      break;
    }
    case 'slinger': {
      ctx.fillStyle = '#6b4a2e';
      ctx.beginPath(); ctx.arc(cx, y - 41, 8.8, Math.PI, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 2.4;
      const sw = Math.sin(time * 5 + unit.id * 2) * 6;
      ctx.beginPath(); ctx.moveTo(cx + 11, y - 28); ctx.quadraticCurveTo(cx + 22, y - 40 + sw, cx + 17, y - 50 + sw); ctx.stroke();
      ctx.fillStyle = '#9c968c'; ctx.beginPath(); ctx.arc(cx + 17, y - 50 + sw, 3.6, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'hexer': {
      ctx.fillStyle = '#33203f';
      ctx.beginPath(); ctx.moveTo(cx - 11, y - 38); ctx.quadraticCurveTo(cx, y - 62, cx + 11, y - 38);
      ctx.lineTo(cx + 6, y - 31); ctx.lineTo(cx - 6, y - 31); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#4a3560'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(cx + 14, y + 2); ctx.lineTo(cx + 16, y - 40); ctx.stroke();
      const pulse = 0.6 + Math.sin(time * 4 + unit.id * 3) * 0.4;
      ctx.fillStyle = `rgba(190,120,255,${pulse})`;
      ctx.beginPath(); ctx.arc(cx + 16.5, y - 45, 5.2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'captain': {
      ctx.fillStyle = '#5a1f16';
      ctx.beginPath(); ctx.moveTo(cx - 16, y + 3); ctx.quadraticCurveTo(cx - 20, y - 26, cx - 8, y - 34);
      ctx.lineTo(cx - 2, y - 30); ctx.quadraticCurveTo(cx - 8, y - 12, cx - 6, y + 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2b2b33';
      ctx.beginPath(); ctx.arc(cx, y - 40, 9.2, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4c95d';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(cx + i * 6 - 2.6, y - 47); ctx.lineTo(cx + i * 6, y - 56); ctx.lineTo(cx + i * 6 + 2.6, y - 47); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(cx + 13, y - 18); ctx.lineTo(cx + 24, y - 40); ctx.stroke();
      ctx.fillStyle = '#ff7a3c'; ctx.beginPath(); ctx.arc(cx, y - 22, 3.6, 0, Math.PI * 2); ctx.fill();
      break;
    }
  }
}

function drawUnit(ctx, state, unit, time) {
  if (unit.hp <= 0 && unit.fade <= 0) return;
  const lunge = unit.lungeT > 0 ? Math.sin((0.28 - unit.lungeT) / 0.28 * Math.PI) : 0;
  const cx = (unit.drawX + 0.5 + unit.lungeDx * lunge) * TILE;
  const cy = (unit.drawY + 0.86 + unit.lungeDy * lunge) * TILE;
  ctx.save();
  if (unit.hp <= 0) ctx.globalAlpha = Math.max(0, unit.fade);
  // Ground shadow + side ring.
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 3, 20, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'hero' ? 'rgba(64,224,208,.9)' : 'rgba(255,110,80,.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(cx, cy + 3, 21, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
  if (unit.stance) {
    ctx.strokeStyle = 'rgba(143,227,212,.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy - 26, 27, Math.PI * 0.75, Math.PI * 1.85); ctx.stroke();
  }
  const sel = selected(state);
  if (sel && sel.id === unit.id) {
    const pulse = 0.6 + Math.sin(time * 5) * 0.4;
    ctx.strokeStyle = `rgba(244,201,93,${pulse})`; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(cx, cy + 3, 26, 9.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#f4c95d';
    const ay = cy - 74 + Math.sin(time * 5) * 3;
    ctx.beginPath(); ctx.moveTo(cx - 7, ay); ctx.lineTo(cx + 7, ay); ctx.lineTo(cx, ay + 9); ctx.closePath(); ctx.fill();
  }
  if (unit.acted && unit.side === 'hero' && state.phase === 'player') ctx.filter = 'grayscale(.75) brightness(.72)';
  drawFigure(ctx, unit, cx, cy, time);
  ctx.filter = 'none';
  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash * 2.2) * (unit.hp <= 0 ? Math.max(0, unit.fade) : 1);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(cx, cy - 26, 19, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = unit.hp <= 0 ? Math.max(0, unit.fade) : 1;
  }
  if (unit.hp > 0) {
    // Name plate + HP bar.
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = unit.name;
    const tw = ctx.measureText(label).width + 10;
    ctx.fillStyle = 'rgba(16,10,6,.72)';
    ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy - 68, tw, 15, 4); ctx.fill();
    ctx.fillStyle = unit.side === 'hero' ? '#bff3ec' : '#ffc4b0';
    ctx.fillText(label, cx, cy - 56.5);
    const bw = 44, frac = unit.hp / unit.maxHp;
    ctx.fillStyle = 'rgba(10,6,4,.8)';
    ctx.beginPath(); ctx.roundRect(cx - bw / 2 - 1, cy + 8, bw + 2, 8, 3); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#8ee06a' : frac > 0.25 ? '#f4c95d' : '#e05a3a';
    if (frac > 0) { ctx.beginPath(); ctx.roundRect(cx - bw / 2, cy + 9, bw * frac, 6, 2.5); ctx.fill(); }
    ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 2.4;
    const hpText = `${unit.hp}/${unit.maxHp}`;
    ctx.strokeText(hpText, cx, cy + 15.2); ctx.fillText(hpText, cx, cy + 15.2);
    if (unit.acted && unit.side === 'hero') {
      ctx.font = '800 10px "Segoe UI", sans-serif'; ctx.fillStyle = '#cfd8dc';
      ctx.fillText('✓ DONE', cx, cy - 72);
    }
  }
  ctx.restore();
}

function drawFx(ctx, state) {
  for (const fx of state.fx) {
    const p = fx.t / fx.life;
    if (fx.kind === 'floater') {
      const cx = (fx.x + 0.5) * TILE;
      const cy = (fx.y + 0.5) * TILE - p * 44;
      ctx.save();
      ctx.globalAlpha = p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25;
      ctx.font = `900 ${fx.big ? 27 : 21}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,10,4,.9)';
      ctx.strokeText(fx.text, cx, cy);
      ctx.fillStyle = fx.color; ctx.fillText(fx.text, cx, cy);
      ctx.restore();
    } else if (fx.kind === 'spark') {
      const cx = (fx.x + 0.5 + fx.vx * fx.t) * TILE;
      const cy = (fx.y + 0.45 + fx.vy * fx.t + fx.t * fx.t * 2.2) * TILE;
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = fx.color;
      ctx.beginPath(); ctx.arc(cx, cy, 3.4 * (1 - p) + 1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (fx.kind === 'blast') {
      ctx.save();
      for (const t of fx.tiles) {
        const cx = (t.x + 0.5) * TILE, cy = (t.y + 0.5) * TILE;
        const r = 12 + p * 34;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
        g.addColorStop(0, `rgba(255,240,190,${0.95 * (1 - p)})`);
        g.addColorStop(0.55, `rgba(255,140,50,${0.8 * (1 - p)})`);
        g.addColorStop(1, 'rgba(200,60,20,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }
}

/** Draw the whole board for the current state. `time` is seconds, for water and banners. */
export function drawBoard(ctx, state, time) {
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake * 9;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, state.grid[y][x], x, y, time);
  }
  // Grid lines, subtle enough to read terrain through.
  ctx.strokeStyle = 'rgba(30,42,22,.35)'; ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(x * TILE + 0.5, 0); ctx.lineTo(x * TILE + 0.5, ROWS * TILE); ctx.stroke(); }
  for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * TILE + 0.5); ctx.lineTo(COLS * TILE, y * TILE + 0.5); ctx.stroke(); }

  // Seize marker on the banner tile.
  const map = state.mapIdx === 2 ? { seize: [6, 0] } : null;
  if (map && state.phase !== 'done') {
    const [sx, sy] = map.seize;
    const pulse = 0.55 + Math.sin(time * 4) * 0.45;
    ctx.strokeStyle = `rgba(244,201,93,${pulse})`; ctx.lineWidth = 3.4;
    ctx.strokeRect(sx * TILE + 4, sy * TILE + 4, TILE - 8, TILE - 8);
    ctx.font = '900 12px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9b0'; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.lineWidth = 3;
    ctx.strokeText('★ SEIZE', (sx + 0.5) * TILE, (sy + 1) * TILE - 5);
    ctx.fillText('★ SEIZE', (sx + 0.5) * TILE, (sy + 1) * TILE - 5);
  }

  // Range overlays: attack reach first (under), then movement, then skill targeting.
  if (state.phase === 'player' && !state.busy) {
    overlayTiles(ctx, state.attackTiles, 'rgba(220,70,45,.27)', 'rgba(255,120,90,.8)');
    overlayTiles(ctx, [...state.moveTiles.values()], 'rgba(70,140,255,.30)', 'rgba(140,200,255,.9)');
    overlayTiles(ctx, state.skillTiles, 'rgba(160,90,255,.30)', 'rgba(205,160,255,.95)');
    const unit = selected(state);
    if (unit && state.mode === 'skill' && unit.skill === 'nova' && state.hover) {
      overlayTiles(ctx, blastTiles(state.hover.x, state.hover.y), 'rgba(255,150,40,.5)', 'rgba(255,205,110,.95)');
    }
    // Path preview to the hovered destination.
    if (unit && state.mode === 'move' && state.hover) {
      const dest = state.moveTiles.get(key(state.hover.x, state.hover.y));
      if (dest && dest.path.length) {
        ctx.strokeStyle = 'rgba(255,240,190,.95)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.setLineDash([2, 9]);
        ctx.beginPath();
        ctx.moveTo((unit.x + 0.5) * TILE, (unit.y + 0.5) * TILE);
        for (const step of dest.path) ctx.lineTo((step.x + 0.5) * TILE, (step.y + 0.5) * TILE);
        ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#fff0be';
        ctx.beginPath(); ctx.arc((dest.x + 0.5) * TILE, (dest.y + 0.5) * TILE, 6, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Units sorted by row so southern figures overlap northern ones naturally.
  const sorted = [...state.units].sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) drawUnit(ctx, state, unit, time);

  // Keyboard / hover cursor brackets.
  const cur = state.hover || state.cursor;
  if (cur && state.screen === 'battle') {
    const px = cur.x * TILE, py = cur.y * TILE, L = 15;
    ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (const [ox, oy, dx, dy] of [[3, 3, 1, 1], [TILE - 3, 3, -1, 1], [3, TILE - 3, 1, -1], [TILE - 3, TILE - 3, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox + dx * L, py + oy); ctx.lineTo(px + ox, py + oy); ctx.lineTo(px + ox, py + oy + dy * L);
      ctx.stroke();
    }
  }
  drawFx(ctx, state);
  ctx.restore();
}
