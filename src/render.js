// 렌더링: 픽셀 월드(확대), 동적 조명, 이펙트, HUD, 아이콘
import { G, TAU, rand, fmt } from './core.js';
import { FR, IMG, anim, drawFrame, drawRot } from './assets.js';
import { drawMap, drawTall } from './map.js';
import { WEAPONS, EVOS, PASSIVES, ENEMIES } from './data.js';

let light, lctx, vignette, glowW;
const glowCache = {};
function glowSprite(col) { // col: 'r,g,b'
  if (glowCache[col]) return glowCache[col];
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(.4, `rgba(${col},.45)`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return glowCache[col] = c;
}
export function resizeRender() {
  const { W, H, DPR } = G;
  light = document.createElement('canvas'); light.width = W * DPR; light.height = H * DPR; lctx = light.getContext('2d');
  vignette = document.createElement('canvas'); vignette.width = W; vignette.height = H;
  const g = vignette.getContext('2d'), gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .62);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.7)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  glowW = glowSprite('255,255,255');
}

// ---------------- 아이콘 ----------------
const iconCache = {};
const PIX = {
  bolt: ['......##', '.....##.', '....##..', '...####.', '..####..', '....##..', '...##...', '..##....', '.##.....'],
  shield: ['.######.', '#yyyyyy#', '#y#yy#y#', '#yyyyyy#', '#y#yy#y#', '.#yyyy#.', '..#yy#..', '...##...'],
  boot: ['..ww....', '..##....', '..##....', '..##....', '..###...', '..#####.', '.######.', '.#######'],
  clover: ['..gg.gg.', '.gGGgGGg', '.gGGgGGg', '..ggGgg.', '.gGGgGGg', '.gGGgGGg', '..gg#gg.', '....#...'],
  rune: ['..####..', '.#....#.', '#..##..#', '#.#..#.#', '#.#..#.#', '#..##..#', '.#....#.', '..####..'],
  aura: ['..yyyy..', '.y....y.', 'y.y..y.y', 'y..yy..y', 'y..yy..y', 'y.y..y.y', '.y....y.', '..yyyy..'],
};
const PIXCOL = { bolt: { '#': '#ffe66b' }, shield: { '#': '#3a4a6a', y: '#9fb3d8' }, boot: { '#': '#8a5a32', w: '#e8e0d0' },
  clover: { g: '#2f8a3a', G: '#6bd36b', '#': '#2f5a2a' }, rune: { '#': '#9b7bff' }, aura: { y: '#ffd86b' } };
export function makeIcon(key, size = 48) {
  const k = key + size; if (iconCache[k]) return iconCache[k];
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const bg = g.createRadialGradient(size / 2, size * .45, 2, size / 2, size / 2, size * .7); bg.addColorStop(0, '#3a2a55'); bg.addColorStop(1, '#0c0814');
  g.fillStyle = bg; g.fillRect(0, 0, size, size);
  if (key[0] === '@') {
    const pat = PIX[key.slice(1)], col = PIXCOL[key.slice(1)], s = Math.floor(size * .7 / 8), o = (size - s * 8) / 2;
    pat.forEach((row, y) => [...row].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(o + x * s, o + y * s, s, s); } }));
  } else {
    const f = FR[key]; if (f) { const fit = Math.min(size * .82 / f.w, size * .82 / f.h), s = fit >= 2 ? Math.floor(fit) : fit; g.drawImage(IMG.sheet, f.x, f.y, f.w, f.h, (size - f.w * s) / 2, (size - f.h * s) / 2, f.w * s, f.h * s); }
  }
  return iconCache[k] = c;
}
export const weaponIcon = (w, size) => makeIcon(w.evo ? EVOS[w.id].icon : WEAPONS[w.id].icon, size);

// ---------------- 그리기 ----------------
function shadow(ctx, x, y, rx) { ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * .38, 0, 0, TAU); ctx.fill(); }

function drawPlayer(ctx, p, S) {
  const base = S.char.sprite, mv = p.moving;
  let fr = anim(base + (mv ? '_run_anim' : '_idle_anim'));
  let f = fr[Math.floor(G.T * (mv ? 10 : 6)) % fr.length];
  if (p.hurtT > 0 && FR[base + '_hit_anim_f0']) f = FR[base + '_hit_anim_f0'];
  shadow(ctx, p.x, p.y + 6, 6);
  const blink = p.inv > 0 && Math.floor(p.inv * 20) % 2;
  drawFrame(ctx, f, p.x, p.y + 7, { flip: p.face < 0, alpha: blink ? .45 : 1 });
  // 손에 든 시작 무기
  const w = S.weapons[0]; if (w && S.char.id !== 'angel') { const wf = FR[w.evo ? EVOS[w.id].icon : WEAPONS[w.id].icon]; if (wf) drawRot(ctx, wf, p.x + p.face * 6, p.y - 1 + Math.sin(G.T * 6) * .5, p.face * .5, .6); }
}
function drawEnemy(ctx, e) {
  const fr = e.frames, f = fr[Math.floor((G.T + e.seed) * (e.big ? 6 : 9)) % fr.length], by = e.y + e.r + 2, flip = e.face < 0, sc = e.scale;
  shadow(ctx, e.x, by - 1, e.r * 1.1);
  if (e.elite || e.boss) { const img = e.boss ? IMG.gold : IMG.red; for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawFrame(ctx, f, e.x + ox, by + oy, { flip, img, scale: sc }); }
  drawFrame(ctx, f, e.x, by, { flip, scale: sc, img: e.flash > 0 ? IMG.white : IMG.sheet });
}
function drawGem(ctx, g) {
  const y = g.y + Math.sin(G.T * 4 + g.ph) * 1.2, s = g.v >= 20 ? 4 : g.v >= 5 ? 3 : 2.5;
  const [l, m, d] = g.v >= 20 ? ['#ffd0f4', '#ff6bd0', '#a02a80'] : g.v >= 5 ? ['#ffc0c0', '#ff4d5e', '#8a1424'] : g.v >= 2 ? ['#c8ffd8', '#4fe08a', '#167a40'] : ['#d0ecff', '#4fa8ff', '#1a4f99'];
  ctx.fillStyle = m; ctx.beginPath(); ctx.moveTo(g.x, y - s * 1.4); ctx.lineTo(g.x + s, y); ctx.lineTo(g.x, y + s * 1.4); ctx.lineTo(g.x - s, y); ctx.fill();
  ctx.fillStyle = l; ctx.beginPath(); ctx.moveTo(g.x, y - s * 1.4); ctx.lineTo(g.x - s, y); ctx.lineTo(g.x, y); ctx.fill();
  ctx.fillStyle = d; ctx.beginPath(); ctx.moveTo(g.x, y + s * 1.4); ctx.lineTo(g.x + s, y); ctx.lineTo(g.x, y); ctx.fill();
}
function drawPickup(ctx, it) {
  const b = Math.sin(G.T * 3 + it.x) * 1.5;
  if (it.kind === 'heart') { shadow(ctx, it.x, it.y + 5, 4); drawFrame(ctx, FR.ui_heart_full, it.x, it.y + 3 + b); }
  else if (it.kind === 'coin') { const fr = anim('coin_anim'); drawFrame(ctx, fr[Math.floor(G.T * 8 + it.x) % fr.length], it.x, it.y + 3 + b); }
  else if (it.kind === 'magnet') { shadow(ctx, it.x, it.y + 5, 4); ctx.fillStyle = '#d83a3a'; ctx.fillRect(it.x - 4, it.y - 5 + b, 3, 7); ctx.fillRect(it.x + 1, it.y - 5 + b, 3, 7); ctx.fillRect(it.x - 4, it.y - 5 + b, 8, 3); ctx.fillStyle = '#e6ecf7'; ctx.fillRect(it.x - 4, it.y + 1 + b, 3, 2); ctx.fillRect(it.x + 1, it.y + 1 + b, 3, 2); }
  else if (it.kind === 'chest') { shadow(ctx, it.x, it.y + 7, 8); drawFrame(ctx, FR.chest_full_open_anim_f0, it.x, it.y + 8 + b * .5, { scale: 1.2 }); }
}
function drawAura(ctx, x, y, R, pulse, rot) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, .55); ctx.globalCompositeOperation = 'lighter';
  const a = .35 + pulse * .35; ctx.strokeStyle = `rgba(255,215,140,${a})`; ctx.lineWidth = 1;
  ctx.fillStyle = `rgba(255,190,90,${.06 + pulse * .06})`; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, R - 4, 0, TAU); ctx.stroke();
  ctx.rotate(rot);
  for (const o of [0, Math.PI]) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const an = o + i * TAU / 3 - Math.PI / 2; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(an) * (R - 5), Math.sin(an) * (R - 5)); } ctx.closePath(); ctx.stroke(); }
  for (let i = 0; i < 16; i++) { const an = i * TAU / 16; ctx.fillStyle = `rgba(255,225,160,${a})`; ctx.fillRect(Math.cos(an) * (R - 2) - .5, Math.sin(an) * (R - 2) - .5, 1.2, 1.2); }
  ctx.restore();
}
function drawEffect(ctx, f) {
  const a = f.t / f.max, k = 1 - a;
  if (f.kind === 'slash') {
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.globalCompositeOperation = 'lighter';
    const sweep = -1.3 + k * 2.6; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { ctx.strokeStyle = f.evo ? `rgba(255,215,120,${a * (.5 - i * .09)})` : `rgba(230,240,255,${a * (.5 - i * .09)})`; ctx.lineWidth = 5 - i * .8;
      ctx.beginPath(); ctx.arc(0, 0, f.R * (.7 + i * .06), Math.max(-1.3, sweep - 1.1), sweep); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
    const sw = FR[f.evo ? 'weapon_lavish_sword' : 'weapon_knight_sword']; ctx.rotate(sweep); drawRot(ctx, sw, f.R * .45, 0, Math.PI / 2, 1);
    ctx.restore();
  } else if (f.kind === 'shock') {
    ctx.strokeStyle = `rgba(232,216,176,${a})`; ctx.lineWidth = 2 * a + .5; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.R * k, f.R * k * .5, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${a * .5})`; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.R * k * .8, f.R * k * .4, 0, 0, TAU); ctx.stroke();
  } else if (f.kind === 'hammer') {
    drawRot(ctx, FR.weapon_big_hammer, f.x + f.face * 8, f.y - 10, f.face * (-1.4 + k * 2.2), 1);
  } else if (f.kind === 'bolt') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
    const path = pts => { ctx.beginPath(); pts.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1])); ctx.stroke(); };
    for (const [w, c] of [[4, `rgba(90,140,255,${a * .35})`], [2, `rgba(170,205,255,${a * .8})`], [.8, `rgba(255,255,255,${a})`]]) { ctx.lineWidth = w; ctx.strokeStyle = c; path(f.pts); ctx.lineWidth = w * .5; f.br.forEach(path); }
    ctx.strokeStyle = `rgba(200,225,255,${a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.R * (1.2 - a * .6), f.R * (1.2 - a * .6) * .5, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  } else if (f.kind === 'explosion') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,170,60,${a * .5})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.R * (.4 + k * .7), 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(255,240,180,${a * .7})`; ctx.beginPath(); ctx.arc(f.x, f.y, f.R * (.2 + k * .3), 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(255,200,120,${a})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(f.x, f.y, f.R * (.5 + k * .8), 0, TAU); ctx.stroke();
    ctx.restore();
  } else if (f.kind === 'ring') {
    ctx.strokeStyle = `rgba(255,225,140,${a})`; ctx.lineWidth = 2 * a + .5; ctx.beginPath(); ctx.arc(f.x, f.y, k * 60 + 4, 0, TAU); ctx.stroke();
  }
}

// ---------------- 메인 렌더 ----------------
export function render() {
  const { ctx, W, H, DPR, Z } = G, S = G.S;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#07060a'; ctx.fillRect(0, 0, W, H);
  let cx, cy;
  if (!S) { cx = G.T * 14; cy = G.T * 6; }
  else { const sh = S.shake; cx = G.cam.x + rand(-1, 1) * sh / Z; cy = G.cam.y + rand(-1, 1) * sh / Z; }
  cx = Math.round(cx * Z) / Z; cy = Math.round(cy * Z) / Z;
  const k = DPR * Z, tx = Math.round((W / 2 - cx * Z) * DPR), ty = Math.round((H / 2 - cy * Z) * DPR);
  ctx.setTransform(k, 0, 0, k, tx, ty); ctx.imageSmoothingEnabled = false;
  const hw = W / 2 / Z, hh = H / 2 / Z, x0 = cx - hw, y0 = cy - hh, x1 = cx + hw, y1 = cy + hh;
  const out = { lights: [], tall: [] };
  drawMap(ctx, x0 - 16, y0 - 16, x1 + 16, y1 + 56, out);
  const lights = out.lights.filter(l => l.x > x0 - 80 && l.x < x1 + 80 && l.y > y0 - 80 && l.y < y1 + 80);

  if (S) {
    const p = S.p;
    const au = S.weapons.find(w => w.id === 'aura'); if (au) { drawAura(ctx, p.x, p.y + 4, au.R || 26, au.pulse || 0, G.T * .7); lights.push({ x: p.x, y: p.y, r: (au.R || 26) * 1.3, col: '255,200,110', i: .5 }); }
    for (const z of S.zones) {
      const a = Math.min(1, z.t / .4); ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(90,170,255,${.22 * a})`; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.R, z.R * .55, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(190,230,255,${.5 * a})`; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
      lights.push({ x: z.x, y: z.y, r: z.R * 1.8, col: '110,180,255', i: .8 * a });
    }
    for (const g of S.gems) if (g.x > x0 - 8 && g.x < x1 + 8 && g.y > y0 - 8 && g.y < y1 + 8) drawGem(ctx, g);
    for (const it of S.pickups) { drawPickup(ctx, it); if (it.kind === 'chest') lights.push({ x: it.x, y: it.y, r: 40, col: '255,210,100', i: .8 }); }
    // y 정렬
    const list = [];
    for (const e of S.enemies) if (e.x > x0 - 30 && e.x < x1 + 30 && e.y > y0 - 30 && e.y < y1 + 40) list.push({ y: e.y + e.r, e });
    if (S.state !== 'over') list.push({ y: p.y + p.r, p });
    for (const t of out.tall) if (t.x > x0 - 20 && t.x < x1 + 20 && t.y > y0 && t.y < y1 + 60) list.push({ y: t.y - 4, t });
    list.sort((a, b) => a.y - b.y);
    for (const o of list) o.e ? drawEnemy(ctx, o.e) : o.p ? drawPlayer(ctx, p, S) : drawTall(ctx, o.t);
    for (const e of S.enemies) if (e.boss) lights.push({ x: e.x, y: e.y, r: 60, col: '255,60,80', i: .7 });
    // 수호 검
    const ob = S.weapons.find(w => w.id === 'orbit');
    if (ob && ob.pos) for (const o of ob.pos) { drawRot(ctx, FR[ob.evo ? 'weapon_duel_sword' : 'weapon_golden_sword'], o.x, o.y, o.a + Math.PI / 2, 1); lights.push({ x: o.x, y: o.y, r: 16, col: '255,220,120', i: .5 }); }
    // 투사체
    for (const b of S.bullets) {
      const ang = Math.atan2(b.vy, b.vx);
      if (b.kind === 'arrow') drawRot(ctx, FR.weapon_arrow, b.x, b.y, ang + Math.PI / 2, .8);
      else if (b.kind === 'knife') drawRot(ctx, FR[hasEvo(S, 'knife') ? 'weapon_katana' : 'weapon_knife'], b.x, b.y, ang + Math.PI / 2, hasEvo(S, 'knife') ? .6 : 1);
      else if (b.kind === 'axe') drawRot(ctx, FR.weapon_throwing_axe, b.x, b.y, b.rot, 1);
      else if (b.kind === 'saw') drawRot(ctx, FR.weapon_saw_sword, b.x, b.y, b.rot, 1);
      else if (b.kind === 'missile') { ctx.fillStyle = '#e8dcff'; ctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3); ctx.fillStyle = '#9b6bff'; ctx.fillRect(b.x - 2.5, b.y - .5, 5, 1); ctx.fillRect(b.x - .5, b.y - 2.5, 1, 5); lights.push({ x: b.x, y: b.y, r: 22, col: '170,120,255', i: .9 }); }
    }
    for (const l of S.lobs) {
      shadow(ctx, l.sx + (l.tx - l.sx) * Math.min(1, l.t / l.dur), l.sy + 8 + (l.ty - l.sy) * Math.min(1, l.t / l.dur), 3);
      if (l.kind === 'bomb') { const fr = anim('bomb'); drawFrame(ctx, fr[Math.floor(G.T * 10) % fr.length], l.x, l.y + 6); lights.push({ x: l.x, y: l.y, r: 14, col: '255,160,60', i: .6 }); }
      else drawRot(ctx, FR.flask_blue, l.x, l.y, l.t * 12, 1);
    }
    for (const b of S.ebullets) { ctx.fillStyle = b.col; ctx.beginPath(); ctx.arc(b.x, b.y, 2.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(b.x - .5, b.y - .5, 1, 1); lights.push({ x: b.x, y: b.y, r: 18, col: '200,140,255', i: .7 }); }
    for (const f of S.effects) { drawEffect(ctx, f); if (f.kind === 'explosion') lights.push({ x: f.x, y: f.y, r: f.R * 3, col: '255,170,70', i: f.t / f.max * 1.2 }); if (f.kind === 'bolt') lights.push({ x: f.x, y: f.y, r: 110, col: '160,200,255', i: f.t / f.max * 1.4 }); }
    // 파티클
    ctx.globalCompositeOperation = 'lighter';
    for (const q of S.parts) {
      const a = q.t / q.max;
      if (q.soul) { ctx.globalAlpha = a * .5; ctx.drawImage(glowSprite('200,180,255'), q.x - q.s, q.y - q.s, q.s * 2, q.s * 2); }
      else { ctx.globalAlpha = a; ctx.fillStyle = q.col; ctx.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s); }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    lights.push({ x: p.x, y: p.y - 6, r: 130, col: '255,230,200', i: 1, player: true });
  }

  // ---------- 조명 ----------
  const D = DPR;
  lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, light.width, light.height);
  lctx.fillStyle = `rgba(6,4,16,${S ? .66 : .55})`; lctx.fillRect(0, 0, light.width, light.height);
  lctx.globalCompositeOperation = 'destination-out';
  const toS = l => [((l.x - cx) * Z + W / 2) * D, ((l.y - cy) * Z + H / 2) * D, l.r * Z * D];
  for (const l of lights) {
    const [sx, sy, r] = toS(l), fl = l.fl ? 1 - l.fl * (.5 + .5 * Math.sin(G.T * 11 + l.x * 3) * Math.sin(G.T * 7.3 + l.y)) : 1;
    lctx.globalAlpha = Math.min(1, (l.i ?? 1) * fl); lctx.drawImage(glowW, sx - r, sy - r, r * 2, r * 2);
  }
  lctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(light, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) { if (l.player) continue; const [sx, sy, r] = toS(l); ctx.globalAlpha = .22 * Math.min(1, l.i ?? 1); ctx.drawImage(glowSprite(l.col), sx - r * .7, sy - r * .7, r * 1.4, r * 1.4); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(vignette, 0, 0, W, H);

  if (S) {
    const p = S.p, sx = x => (x - cx) * Z + W / 2, sy = y => (y - cy) * Z + H / 2;
    // 데미지 숫자
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const t of S.texts) {
      const a = Math.min(1, t.t * 2.5), age = .7 - t.t, sc = age < .1 ? 1 + (.1 - age) * 5 : 1;
      ctx.font = `800 ${Math.round((t.crit ? 17 : 12) * sc)}px Cinzel,Georgia,serif`; ctx.globalAlpha = a;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(t.txt, sx(t.x), sy(t.y)); ctx.fillStyle = t.crit ? '#ffd86b' : '#fff'; ctx.fillText(t.txt, sx(t.x), sy(t.y));
    }
    ctx.globalAlpha = 1;
    // 체력바
    if (S.state !== 'over') {
      const bw = 34, bx = sx(p.x) - bw / 2, by = sy(p.y + 10);
      ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      const g = ctx.createLinearGradient(0, by, 0, by + 4); g.addColorStop(0, '#ff8a8a'); g.addColorStop(1, '#c4202f');
      ctx.fillStyle = p.hurtT > 0 ? '#fff' : g; ctx.fillRect(bx, by, bw * p.hp / p.maxHp, 4);
    }
    if (p.hp > 0 && p.hp / p.maxHp < .3) {
      const a = (.3 - p.hp / p.maxHp) / .3 * (.5 + .5 * Math.sin(G.T * 6)), g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) * .6);
      g.addColorStop(0, 'rgba(180,0,20,0)'); g.addColorStop(1, `rgba(180,0,20,${a * .55})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    if (p.hurtT > 0) { ctx.fillStyle = `rgba(255,30,50,${p.hurtT * .3})`; ctx.fillRect(0, 0, W, H); }
    if (S.state !== 'over') drawHUD(ctx, S);
  }
}
const hasEvo = (S, id) => S.weapons.some(w => w.id === id && w.evo);

// ---------------- HUD ----------------
function slot(ctx, x, y, s, icon, lv, evo) {
  ctx.fillStyle = 'rgba(12,8,20,.85)'; ctx.fillRect(x, y, s, s);
  if (icon) ctx.drawImage(icon, x + 1, y + 1, s - 2, s - 2);
  ctx.strokeStyle = evo ? '#ffd86b' : icon ? '#b8862b' : '#3d2f55'; ctx.lineWidth = evo ? 2 : 1; ctx.strokeRect(x + .5, y + .5, s - 1, s - 1);
  if (lv) { ctx.textAlign = 'right'; ctx.font = `800 ${s > 28 ? 11 : 9}px Cinzel,serif`; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; const t = evo ? '★' : lv; ctx.strokeText(t, x + s - 2, y + s - 2); ctx.fillStyle = evo ? '#ffd86b' : '#ffe9a8'; ctx.fillText(t, x + s - 2, y + s - 2); }
}
function drawHUD(ctx, S) {
  const { W, H } = G, p = S.p;
  ctx.fillStyle = '#0c0912'; ctx.fillRect(0, 0, W, 12);
  const pr = Math.min(1, S.xp / S.next), g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#3a5bff'); g.addColorStop(1, '#7ff0ff');
  ctx.fillStyle = g; ctx.fillRect(0, 1, W * pr, 10); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, 1, W * pr, 3);
  ctx.fillStyle = '#b8862b'; ctx.fillRect(0, 12, W, 1);
  // 레벨 배지
  const bx = 32, by = 46;
  ctx.fillStyle = '#120d1a'; ctx.beginPath(); ctx.arc(bx, by, 19, 0, TAU); ctx.fill(); ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#8d7a55'; ctx.font = '600 8px Cinzel,serif'; ctx.fillText('LV', bx, by - 6);
  ctx.fillStyle = '#f3e3b8'; ctx.font = '800 15px Cinzel,Georgia,serif'; ctx.fillText(S.lvl, bx, by + 9);
  let x = 60;
  for (let i = 0; i < 6; i++) { const w = S.weapons[i]; slot(ctx, x, 24, 30, w ? weaponIcon(w, 48) : null, w ? w.lv : 0, w && w.evo); x += 33; }
  x = 60; for (const [id, lv] of Object.entries(S.passives)) { slot(ctx, x, 58, 22, makeIcon(PASSIVES[id].icon, 48), lv); x += 25; }
  // 타이머
  const narrow = W < 620, ty = narrow ? 112 : 46;
  ctx.textAlign = 'center'; ctx.font = '800 26px Cinzel,Georgia,serif'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.6)';
  ctx.strokeText(fmt(S.time), W / 2, ty); ctx.fillStyle = '#f3e7c9'; ctx.fillText(fmt(S.time), W / 2, ty);
  // 처치 / 골드
  ctx.imageSmoothingEnabled = false;
  ctx.textAlign = 'right'; ctx.font = '700 15px Cinzel,Georgia,serif'; ctx.fillStyle = '#f3e3b8';
  ctx.fillText(S.kills, W - 12, 38); let tw = ctx.measureText(String(S.kills)).width; drawIconAt(ctx, FR.skull, W - 34 - tw, 24, 2);
  ctx.fillStyle = '#ffd86b'; ctx.fillText(S.gold, W - 12, 62); tw = ctx.measureText(String(S.gold)).width; drawIconAt(ctx, FR.coin_anim_f0, W - 30 - tw, 50, 2);
  // 보스 체력
  if (S.boss && !S.boss.dead) {
    const bw = Math.min(420, W - 40), x0 = W / 2 - bw / 2, y0 = narrow ? 142 : 76, b = S.boss;
    ctx.textAlign = 'center'; ctx.font = '700 13px "Noto Serif KR",serif'; ctx.fillStyle = '#ff9aae'; ctx.fillText(ENEMIES[b.id].name, W / 2, y0 - 6);
    ctx.fillStyle = '#1a0610'; ctx.fillRect(x0, y0, bw, 8);
    const bg = ctx.createLinearGradient(0, y0, 0, y0 + 8); bg.addColorStop(0, '#ff5a7a'); bg.addColorStop(1, '#8a0a2a');
    ctx.fillStyle = bg; ctx.fillRect(x0, y0, bw * Math.max(0, b.hp / b.maxHp), 8); ctx.strokeStyle = '#b8862b'; ctx.lineWidth = 1; ctx.strokeRect(x0 - .5, y0 - .5, bw + 1, 9);
  }
  if (S.banner) {
    const bn = S.banner, a = Math.min(1, bn.t * 2, (bn.max - bn.t) * 4); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = 'center';
    ctx.font = '900 22px "Noto Serif KR",serif'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(bn.txt, W / 2, H * .28);
    ctx.fillStyle = '#f6dc93'; ctx.fillText(bn.txt, W / 2, H * .28); ctx.globalAlpha = 1;
  }
  const t = G.touch;
  if (t.active) { ctx.strokeStyle = 'rgba(233,196,106,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(t.sx, t.sy, 50, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(233,196,106,.35)'; ctx.beginPath(); ctx.arc(t.sx + t.dx * 50, t.sy + t.dy * 50, 18, 0, TAU); ctx.fill(); }
}
function drawIconAt(ctx, f, x, y, s) { if (f) ctx.drawImage(IMG.sheet, f.x, f.y, f.w, f.h, x, y, f.w * s, f.h * s); }
