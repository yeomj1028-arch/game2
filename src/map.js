// 무한 던전 맵: 16x16 타일 청크를 해시로 생성·캐시, 장애물 충돌, 광원
import { FR, IMG, anim, drawFrame } from './assets.js';
import { hash, G } from './core.js';

export const TS = 16, CN = 16, CPX = TS * CN;
const cache = new Map();
const FLOORS = ['floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8'];
const BANNERS = ['wall_banner_red', 'wall_banner_blue', 'wall_banner_green', 'wall_banner_yellow'];

function blit(g, name, x, y) { const f = FR[name]; if (f) g.drawImage(IMG.sheet, f.x, f.y, f.w, f.h, x, y, f.w, f.h); }

function gen(cx, cy) {
  const c = document.createElement('canvas'); c.width = c.height = CPX;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const ch = { canvas: c, solids: [], lights: [], anims: [], tall: [] };
  const H = (s) => hash(cx, cy, s);
  // 바닥
  for (let ty = 0; ty < CN; ty++) for (let tx = 0; tx < CN; tx++) {
    const wx = cx * CN + tx, wy = cy * CN + ty;
    blit(g, hash(wx, wy, 1) < .9 ? 'floor_1' : FLOORS[Math.floor(hash(wx, wy, 2) * FLOORS.length)], tx * TS, ty * TS);
  }
  // 얼룩: 핏자국·이끼
  for (let i = 0; i < 5; i++) if (H(40 + i) < .45) {
    const x = H(50 + i) * CPX, y = H(60 + i) * CPX, blood = H(70 + i) < .5;
    g.fillStyle = blood ? 'rgba(110,14,22,.55)' : 'rgba(60,90,40,.35)';
    for (let k = 0; k < 14; k++) { const a = hash(i, k, cx * 7 + cy) * 6.28, d = hash(k, i, cy * 5 + cx) * 9; g.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 2, 2); }
  }
  const occ = new Set();
  const free = (tx, ty, w, h) => {
    if (tx < 0 || ty < 0 || tx + w > CN || ty + h > CN) return false;
    for (let y = ty - 1; y <= ty + h; y++) for (let x = tx - 1; x <= tx + w; x++) {
      if (occ.has(x + ',' + y)) return false;
      const wx = cx * CN + x, wy = cy * CN + y; if (wx * wx + wy * wy < 64) return false; // 시작 지점 비움
    }
    return true;
  };
  const mark = (tx, ty, w, h) => { for (let y = ty; y < ty + h; y++) for (let x = tx; x < tx + w; x++) occ.add(x + ',' + y); };
  const ox = cx * CPX, oy = cy * CPX;

  // 벽 조각 (윗면 + 벽면), 벽면 장식: 깃발 / 분수 / 횃불
  const nW = Math.floor(H(20) * 3);
  for (let k = 0; k < nW; k++) {
    const len = 3 + Math.floor(H(21 + k) * 4), tx = 1 + Math.floor(H(24 + k) * (CN - len - 2)), ty = 1 + Math.floor(H(27 + k) * (CN - 5));
    if (!free(tx, ty, len, 3)) continue; mark(tx, ty, len, 3);
    for (let i = 0; i < len; i++) {
      const x = (tx + i) * TS, edge = i === 0 ? 'left' : i === len - 1 ? 'right' : 'mid';
      blit(g, 'wall_top_' + edge, x, ty * TS); blit(g, 'wall_' + edge, x, (ty + 1) * TS);
      if (edge !== 'mid') continue;
      const r = hash(cx * 31 + i, cy * 17 + k, 3);
      const wx = ox + x, wy = oy + (ty + 1) * TS;
      if (r < .22) blit(g, BANNERS[Math.floor(r * 18) % 4], x, (ty + 1) * TS);
      else if (r < .34) { const col = r < .28 ? 'red' : 'blue';
        ch.anims.push({ base: `wall_fountain_mid_${col}_anim`, x: wx, y: wy }, { base: `wall_fountain_basin_${col}_anim`, x: wx, y: wy + TS });
        ch.lights.push({ x: wx + 8, y: wy + 12, r: 46, col: col === 'red' ? '255,80,40' : '80,140,255', fl: .15 }); }
      else if (r < .5) { ch.anims.push({ torch: true, x: wx + 8, y: wy + 5 }); ch.lights.push({ x: wx + 8, y: wy + 4, r: 62, col: '255,160,70', fl: .25 }); }
      else if (r < .58) blit(g, r < .54 ? 'wall_hole_1' : 'wall_goo', x, (ty + 1) * TS);
    }
    ch.solids.push({ x: ox + tx * TS, y: oy + ty * TS, w: len * TS, h: 2 * TS });
  }
  // 기둥
  const nC = Math.floor(H(30) * 3);
  for (let k = 0; k < nC; k++) {
    const tx = 1 + Math.floor(H(31 + k) * (CN - 2)), ty = 1 + Math.floor(H(34 + k) * (CN - 4));
    if (!free(tx, ty, 1, 3)) continue; mark(tx, ty, 1, 3);
    ch.tall.push({ name: 'column', x: ox + tx * TS + 8, y: oy + (ty + 3) * TS });
    ch.solids.push({ x: ox + tx * TS + 1, y: oy + (ty + 2) * TS + 4, w: 14, h: 12 });
  }
  // 상자
  const nB = Math.floor(H(36) * 3);
  for (let k = 0; k < nB; k++) {
    const tx = 1 + Math.floor(H(37 + k) * (CN - 2)), ty = 1 + Math.floor(H(41 + k) * (CN - 3));
    if (!free(tx, ty, 1, 1)) continue; mark(tx, ty, 1, 1);
    ch.tall.push({ name: 'crate', x: ox + tx * TS + 8, y: oy + (ty + 1) * TS });
    ch.solids.push({ x: ox + tx * TS + 1, y: oy + ty * TS + 6, w: 14, h: 10 });
  }
  // 바닥 소품: 해골·구멍·가시·사다리·촛불
  for (let k = 0; k < 7; k++) {
    const tx = Math.floor(H(80 + k) * CN), ty = Math.floor(H(90 + k) * CN), r = H(100 + k);
    if (!free(tx, ty, 1, 1)) continue; mark(tx, ty, 1, 1);
    const x = tx * TS, y = ty * TS;
    if (r < .3) blit(g, 'skull', x, y);
    else if (r < .42) blit(g, 'hole', x, y);
    else if (r < .55) blit(g, 'floor_spikes_anim_f0', x, y);
    else if (r < .6) blit(g, 'floor_ladder', x, y);
    else if (r < .85) { ch.anims.push({ candle: true, x: ox + x + 8, y: oy + y + 12 }); ch.lights.push({ x: ox + x + 8, y: oy + y + 6, r: 34, col: '255,190,110', fl: .3 }); }
  }
  return ch;
}

export function getChunk(cx, cy) {
  const k = cx + ',' + cy; let ch = cache.get(k);
  if (!ch) { ch = gen(cx, cy); cache.set(k, ch); if (cache.size > 90) cache.delete(cache.keys().next().value); }
  return ch;
}

// 보이는 청크 그리기 → 광원·키 큰 오브젝트 수집
export function drawMap(ctx, x0, y0, x1, y1, out) {
  const c0 = Math.floor(x0 / CPX), c1 = Math.floor(x1 / CPX), r0 = Math.floor(y0 / CPX), r1 = Math.floor(y1 / CPX);
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
    const ch = getChunk(cx, cy);
    ctx.drawImage(ch.canvas, cx * CPX, cy * CPX);
    for (const a of ch.anims) {
      if (a.torch) drawTorch(ctx, a.x, a.y);
      else if (a.candle) drawCandle(ctx, a.x, a.y);
      else { const fr = anim(a.base); const f = fr[Math.floor(G.T * 6) % fr.length]; if (f) ctx.drawImage(IMG.sheet, f.x, f.y, f.w, f.h, a.x, a.y, f.w, f.h); }
    }
    out.lights.push(...ch.lights); out.tall.push(...ch.tall);
  }
}
function drawTorch(ctx, x, y) {
  ctx.fillStyle = '#3b2a1e'; ctx.fillRect(x - 1, y, 2, 6); ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x - 2, y, 4, 2);
  const f = Math.floor(G.T * 10 + x) % 3;
  ctx.fillStyle = '#ff7a1a'; ctx.fillRect(x - 2, y - 4 + (f === 1 ? 1 : 0), 4, 4);
  ctx.fillStyle = '#ffd36b'; ctx.fillRect(x - 1, y - 3 - (f === 2 ? 1 : 0), 2, 3);
  ctx.fillStyle = '#fff6d0'; ctx.fillRect(x - .5, y - 2, 1, 1);
}
function drawCandle(ctx, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - 3, y + 2, 6, 1);
  ctx.fillStyle = '#d9ccb0'; ctx.fillRect(x - 1, y - 4, 3, 6); ctx.fillStyle = '#f2e8d2'; ctx.fillRect(x - 1, y - 4, 1, 6);
  const f = Math.floor(G.T * 8 + y) % 2;
  ctx.fillStyle = '#ffb347'; ctx.fillRect(x - 1 + f * .5, y - 7, 2, 3); ctx.fillStyle = '#fff1b0'; ctx.fillRect(x, y - 6, 1, 1);
}
export function drawTall(ctx, t) { drawFrame(ctx, FR[t.name], t.x, t.y); }

// 원(엔티티)과 장애물 충돌: 밀어내기. 충돌 시 true
export function collide(o, r) {
  const cx = Math.floor(o.x / CPX), cy = Math.floor(o.y / CPX); let hit = false;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const ch = cache.get((cx + i) + ',' + (cy + j)) || ((i | j) === 0 ? getChunk(cx, cy) : null); if (!ch) continue;
    for (const s of ch.solids) {
      const nx = Math.max(s.x, Math.min(o.x, s.x + s.w)), ny = Math.max(s.y, Math.min(o.y, s.y + s.h));
      const dx = o.x - nx, dy = o.y - ny, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue; hit = true;
      if (d2 > 0) { const d = Math.sqrt(d2); o.x = nx + dx / d * r; o.y = ny + dy / d * r; }
      else { // 중심이 안쪽: 가장 가까운 면으로
        const l = o.x - s.x, rr = s.x + s.w - o.x, t = o.y - s.y, b = s.y + s.h - o.y, m = Math.min(l, rr, t, b);
        if (m === l) o.x = s.x - r; else if (m === rr) o.x = s.x + s.w + r; else if (m === t) o.y = s.y - r; else o.y = s.y + s.h + r;
      }
    }
  }
  return hit;
}
export function solidAt(x, y) {
  const ch = cache.get(Math.floor(x / CPX) + ',' + Math.floor(y / CPX)); if (!ch) return false;
  for (const s of ch.solids) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return true;
  return false;
}
