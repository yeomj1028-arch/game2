// 게임 로직: 상태, 이동, 무기, 적, 드랍, 레벨업
import { G, TAU, rand, randi, dist2, pick, shuffle, aimAt, store, storeJSON } from './core.js';
import { CHARACTERS, WEAPONS, WEAPON_MAX, EVOS, PASSIVES, PASSIVE_MAX, SLOT_MAX, ENEMIES, WAVES, BOSSES, SWARMS } from './data.js';
import { collide, solidAt } from './map.js';
import { anim } from './assets.js';
import { sfx, noiseBoom, playMusic } from './audio.js';

export const hooks = { levelUp: null, chest: null, gameOver: null };

// ---------------- 시작 ----------------
export function newGame(charId) {
  const ch = CHARACTERS.find(c => c.id === charId), st = ch.stats;
  const p = { x: 0, y: 0, r: 5, speed: 62 * (st.speed || 1), maxHp: st.maxHp || 100, armor: st.armor || 0, dmgMul: st.dmgMul || 1,
    cdMul: st.cdMul || 1, pickup: 26 * (st.pickup || 1), regen: st.regen || 0, luck: 0, area: 1, knock: st.knock || 1,
    inv: 0, face: 1, dirX: 1, dirY: 0, moving: false, hurtT: 0, vx: 0, vy: 0 };
  p.hp = p.maxHp;
  G.S = { char: ch, p, weapons: [], passives: {}, enemies: [], bullets: [], lobs: [], ebullets: [], zones: [], gems: [], pickups: [],
    texts: [], effects: [], parts: [], xp: 0, lvl: 1, next: 5, pendingLv: 0, time: 0, kills: 0, gold: 0, spawnT: 1, eliteT: 45,
    bossIdx: 0, swarmIdx: 0, shake: 0, banner: null, state: 'play', dmgBy: {}, boss: null, gemChain: 0, gemChainT: 0 };
  addWeapon(ch.weapon);
  G.cam.x = 0; G.cam.y = 0;
  playMusic('battle');
}
export function addWeapon(id) { G.S.weapons.push({ id, lv: 1, t: .3, evo: false }); }
export const hasWeapon = id => G.S.weapons.find(w => w.id === id);

// ---------------- 이펙트 ----------------
export function burst(x, y, n, col, spd = 60, life = .5, size = 1.5, grav = 0) {
  const P = G.S.parts;
  for (let i = 0; i < n && P.length < 900; i++) {
    const a = Math.random() * TAU, v = rand(.3, 1) * spd;
    P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: life * rand(.6, 1), max: life, s: size * rand(.7, 1.3), col, g: grav });
  }
}
function banner(txt, dur = 2.5) { G.S.banner = { txt, t: dur, max: dur }; }

// ---------------- 피해 ----------------
export function hurt(e, base, kx = 0, ky = 0, src) {
  const S = G.S, p = S.p; if (e.dead) return;
  const crit = Math.random() < .05 + p.luck * .5;
  const dmg = Math.max(1, Math.round(base * p.dmgMul * rand(.9, 1.1) * (crit ? 2 : 1)));
  e.hp -= dmg; e.flash = .1;
  const kb = (e.big ? .12 : 1) * p.knock; e.x += kx * kb; e.y += ky * kb;
  if (src) S.dmgBy[src] = (S.dmgBy[src] || 0) + dmg;
  if (S.texts.length < 140) S.texts.push({ x: e.x + rand(-3, 3), y: e.y - e.h * .55, txt: dmg, t: .7, crit });
  burst(e.x, e.y - 2, crit ? 5 : 2, crit ? '#ffd86b' : '#fff3c4', 70, .22, 1);
  sfx('hit' + randi(0, 2), { vol: .3, gap: .045 });
  if (e.hp <= 0) kill(e);
}
function kill(e) {
  const S = G.S, p = S.p; e.dead = true; S.kills++;
  burst(e.x, e.y - 2, e.big ? 45 : 8, e.id === 'skelet' ? '#d8d0c0' : '#9a1c2a', e.big ? 120 : 70, .55, 1.6);
  if (S.parts.length < 900) S.parts.push({ x: e.x, y: e.y - 4, vx: 0, vy: -18, t: .8, max: .8, s: e.r * 1.4, col: '', g: 0, soul: true });
  S.gems.push({ x: e.x, y: e.y, v: e.xp * (e.elite ? 4 : 1), ph: rand(0, TAU) });
  if (e.boss) {
    for (let i = 0; i < 20; i++) S.gems.push({ x: e.x + rand(-24, 24), y: e.y + rand(-24, 24), v: 5, ph: rand(0, TAU) });
    S.pickups.push({ kind: 'chest', x: e.x, y: e.y }); S.shake = 10; noiseBoom({ dur: .9, freq: 300, vol: .6 });
    banner(`${ENEMIES[e.id].name} 처치!`); if (S.boss === e) { S.boss = null; playMusic('battle'); }
  } else if (e.elite) S.pickups.push({ kind: 'chest', x: e.x, y: e.y });
  else {
    const r = Math.random();
    if (r < .035 + p.luck * .1) S.pickups.push({ kind: 'coin', x: e.x + 4, y: e.y, v: 1 });
    else if (r < .042) S.pickups.push({ kind: 'heart', x: e.x, y: e.y });
    else if (r < .0445) S.pickups.push({ kind: 'magnet', x: e.x, y: e.y });
  }
  sfx('kill' + randi(0, 1), { vol: .28, gap: .07 });
}
function damagePlayer(d) {
  const S = G.S, p = S.p; if (p.inv > 0 || S.state !== 'play') return;
  const dmg = Math.max(1, Math.round(d - p.armor));
  p.hp -= dmg; p.inv = .5; p.hurtT = .25; S.shake = Math.max(S.shake, 4);
  burst(p.x, p.y - 6, 10, '#ff4d6d', 80, .45, 1.5); sfx('hurt', { vol: .6, gap: .2 });
}

// ---------------- 적 ----------------
const hpScale = t => 1 + t / 90 * .45 + Math.max(0, t - 600) / 60 * .6;
export function spawnEnemy(id, { elite = false, boss = false, x, y } = {}) {
  const S = G.S, p = S.p, d = ENEMIES[id];
  if (x === undefined) { const a = rand(0, TAU), R = Math.hypot(G.W, G.H) / G.Z / 2 + 20; x = p.x + Math.cos(a) * R; y = p.y + Math.sin(a) * R; }
  const m = hpScale(S.time) * (elite ? 6 : 1), frames = d.still ? anim(id + '_anim') : anim(id + '_run_anim'), sc = elite ? 1.35 : 1;
  const e = { id, x, y, vx: 0, vy: 0, r: d.r * sc, spd: d.spd * (1 + S.time / 900) * (elite ? .9 : 1), hp: d.hp * m, maxHp: d.hp * m,
    dmg: d.dmg * (1 + S.time / 600), xp: d.xp, elite, boss, big: !!d.big || elite, flash: 0, hitCd: {}, seed: rand(0, 10),
    frames, scale: sc, h: frames[0].h * sc, ranged: d.ranged, rangedT: d.ranged ? rand(1, d.ranged.cd) : 0, slow: 0, face: 1 };
  S.enemies.push(e); return e;
}
const bossTime = i => i < BOSSES.length ? BOSSES[i].t : BOSSES[BOSSES.length - 1].t + (i - BOSSES.length + 1) * 180;

function nearest(n, maxD = 1e9, from = G.S.p) {
  const md = maxD * maxD, list = [];
  for (const e of G.S.enemies) if (!e.dead) { const d = dist2(from, e); if (d < md) list.push([d, e]); }
  list.sort((a, b) => a[0] - b[0]); return list.slice(0, n).map(x => x[1]);
}
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
function shoot(kind, x, y, a, spd, dmg, pierce, life, src) {
  const b = { kind, x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, spd, dmg, pierce, life, src, r: 3, hit: new Set(), age: 0 };
  G.S.bullets.push(b); return b;
}
function boltPts(x0, y0, x1, y1, disp) {
  let pts = [[x0, y0], [x1, y1]], d = disp;
  for (let it = 0; it < 5; it++) {
    const np = [];
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; np.push(a, [(a[0] + b[0]) / 2 + rand(-d, d), (a[1] + b[1]) / 2 + rand(-d * .25, d * .25)]); }
    np.push(pts[pts.length - 1]); pts = np; d *= .55;
  }
  return pts;
}
function explode(x, y, R, dmg, src) {
  const S = G.S;
  S.effects.push({ kind: 'explosion', x, y, R, t: .45, max: .45 });
  burst(x, y, 26, '#ffb347', 110, .5, 2); burst(x, y, 12, '#ff5a2a', 70, .7, 2.5); burst(x, y, 8, '#5a5060', 40, .9, 3, -20);
  for (const e of S.enemies) if (!e.dead) { const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1; if (d < R + e.r) hurt(e, dmg, dx / d * 10, dy / d * 10, src); }
  S.shake = Math.max(S.shake, 3); noiseBoom({ dur: .45, freq: 380, vol: .5, gap: .1 });
}

// ---------------- 무기 ----------------
const W_UPD = {
  slash(w, dt, p, S) {
    if ((w.t -= dt) > 0) return; const L = w.lv;
    w.t = (w.evo ? .55 : Math.max(.55, 1.35 - L * .08)) * p.cdMul;
    const R = (26 + L * 2.5) * p.area * (w.evo ? 1.5 : 1), dmg = (12 + L * 5) * (w.evo ? 1.7 : 1);
    const near = nearest(1, R + 20, { x: p.x, y: p.y - 6 })[0];   // 가까운 적 방향으로 베기
    const f = near ? Math.atan2(near.y - (p.y - 6), near.x - p.x) : (p.face > 0 ? 0 : Math.PI);
    const dirs = w.evo ? [f, f + Math.PI] : L >= 4 ? [f, f + Math.PI] : [f];
    for (const a of dirs) S.effects.push({ kind: 'slash', x: p.x, y: p.y - 6, a, R, t: .22, max: .22, evo: w.evo });
    for (const e of S.enemies) {
      if (e.dead) continue; const dx = e.x - p.x, dy = e.y - (p.y - 6), d = Math.hypot(dx, dy) || 1; if (d > R + e.r) continue;
      const ang = Math.atan2(dy, dx);
      if (w.evo || dirs.some(a => Math.abs(angDiff(ang, a)) < 1.25)) hurt(e, dmg, dx / d * 6, dy / d * 6, 'slash');
    }
    sfx(w.evo ? 'swing2' : 'swing', { vol: .5 });
  },
  bow(w, dt, p, S) {
    if ((w.t -= dt) > 0) return; const L = w.lv, ox = p.x, oy = p.y - 6, spd = 230;
    const ts = nearest(w.evo ? 1 : 1 + Math.floor(L / 3), 190); if (!ts.length) { w.t = .15; return; }
    w.t = Math.max(.4, 1.25 - L * .09) * p.cdMul * (w.evo ? .7 : 1);
    const dmg = 10 + L * 4, pierce = w.evo ? 999 : 2 + Math.floor(L / 2);
    if (w.evo) { const a0 = aimAt(ox, oy, ts[0], spd); for (let i = -3; i <= 3; i++) shoot('arrow', ox, oy, a0 + i * .12, spd, dmg, pierce, 1.3, 'bow'); }
    else ts.forEach(t => shoot('arrow', ox, oy, aimAt(ox, oy, t, spd), spd, dmg, pierce, 1.3, 'bow'));
    sfx('bow', { vol: .45 });
  },
  missile(w, dt, p, S) {
    if ((w.t -= dt) > 0) return; const L = w.lv, n = w.evo ? 2 : 1 + Math.floor(L / 2);
    const ts = nearest(n, 180); if (!ts.length) { w.t = .15; return; }
    w.t = (w.evo ? .14 : Math.max(.3, 1 - L * .08)) * p.cdMul;
    const ox = p.x + p.face * 6, oy = p.y - 10;
    for (let i = 0; i < n; i++) {
      const t = ts[i % ts.length], a = aimAt(ox, oy, t, 150) + (n > 1 ? (i - (n - 1) / 2) * .3 : 0);
      const b = shoot('missile', ox, oy, a, 150, 8 + L * 4, 1, 2.5, 'missile'); b.target = t;
    }
    sfx('whoosh', { vol: .3, rate: 1.7, gap: .08 });
  },
  axe(w, dt, p, S) {
    if ((w.t -= dt) > 0) return; const L = w.lv;
    w.t = Math.max(.7, 1.8 - L * .1) * p.cdMul;
    const ts = nearest(1 + Math.floor(L / 3), 130);
    for (let i = 0; i < 1 + Math.floor(L / 3); i++) {
      const b = shoot('axe', p.x, p.y - 10, 0, 0, 16 + L * 6, 999, 2.4, 'axe'), t = ts[i % Math.max(1, ts.length)];
      // 체공 시간 Tf 뒤 적의 예상 위치에 떨어지도록 포물선 초기 속도 계산
      const Tf = .9, g = 300; b.g = g; b.rot = 0; b.r = 7;
      if (t) { const tx = t.x + (t.vx || 0) * Tf, ty = t.y + (t.vy || 0) * Tf; b.vx = (tx - b.x) / Tf; b.vy = (ty - b.y - .5 * g * Tf * Tf) / Tf; }
      else { b.vx = rand(-45, 45) + p.face * 28; b.vy = -155; }
    }
    sfx('axe', { vol: .45 });
  },
  hammer(w, dt, p, S) {
    if ((w.t -= dt) > 0) return; const L = w.lv;
    w.t = Math.max(1.2, 3 - L * .18) * p.cdMul;
    const R = (36 + L * 5) * p.area, dmg = 14 + L * 6;
    S.effects.push({ kind: 'shock', x: p.x, y: p.y + 4, R, t: .45, max: .45 }, { kind: 'hammer', x: p.x, y: p.y, t: .3, max: .3, face: p.face });
    for (const e of S.enemies) { if (e.dead) continue; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < R + e.r) hurt(e, dmg, dx / d * 16, dy / d * 16, 'hammer'); }
    burst(p.x, p.y + 4, 16, '#8a7f70', 90, .5, 1.6, 120);
    S.shake = Math.max(S.shake, 3); sfx('hammer', { vol: .7 }); noiseBoom({ dur: .3, freq: 160, vol: .35 });
  },
  orbit(w, dt, p, S) {
    const L = w.lv, n = 1 + Math.ceil(L / 2) + (w.evo ? 3 : 0), R = (24 + L * 2) * p.area * (w.evo ? 1.4 : 1), dmg = (8 + L * 4) * (w.evo ? 1.5 : 1);
    w.ang = (w.ang || 0) + dt * (3 + L * .15) * (w.evo ? 1.4 : 1); w.pos = [];
    for (let i = 0; i < n; i++) {
      const a = w.ang + i * TAU / n, x = p.x + Math.cos(a) * R, y = p.y - 6 + Math.sin(a) * R; w.pos.push({ x, y, a });
      for (const e of S.enemies) {
        if (e.dead || (e.hitCd.orbit || 0) > 0) continue;
        if ((e.x - x) ** 2 + (e.y - y) ** 2 < (e.r + 7) ** 2) { hurt(e, dmg, Math.cos(a) * 8, Math.sin(a) * 8, 'orbit'); e.hitCd.orbit = .45; }
      }
    }
  },
  knife(w, dt, p, S) {
    if ((w.t -= dt) > 0) return; const L = w.lv;
    w.t = (w.evo ? .05 : Math.max(.12, .55 - L * .045)) * p.cdMul;
    const n = w.evo ? 1 : 1 + Math.floor(L / 3), base = Math.atan2(p.dirY, p.dirX);
    for (let i = 0; i < n; i++) {
      const a = base + (w.evo ? rand(-.35, .35) : (i - (n - 1) / 2) * .15);
      shoot('knife', p.x, p.y - 6, a, 270, 6 + L * 3, 1 + Math.floor(L / 4) + (w.evo ? 2 : 0), .9, 'knife');
    }
    sfx('throw', { vol: .22, gap: .09 });
  },
  thunder(w, dt, p, S) {
    if ((w.t -= dt) > 0) return; const L = w.lv;
    w.t = Math.max(.9, 2.6 - L * .2) * p.cdMul;
    const vw = G.W / G.Z / 2, vh = G.H / G.Z / 2;
    const cand = S.enemies.filter(e => !e.dead && Math.abs(e.x - p.x) < vw && Math.abs(e.y - p.y) < vh);
    const n = Math.min(1 + Math.floor(L / 2), cand.length), R = (16 + L * 2) * p.area, dmg = 20 + L * 9;
    for (let i = 0; i < n; i++) {
      const e = cand.splice(Math.floor(Math.random() * cand.length), 1)[0];
      const pts = boltPts(e.x + rand(-20, 20), e.y - vh * 1.5, e.x, e.y, 30), br = [];
      for (let j = 0; j < 2; j++) { const s = pts[Math.floor(rand(5, pts.length - 6))]; br.push(boltPts(s[0], s[1], s[0] + rand(-25, 25), s[1] + rand(12, 35), 10)); }
      S.effects.push({ kind: 'bolt', x: e.x, y: e.y, R, pts, br, t: .35, max: .35 });
      burst(e.x, e.y, 12, '#bcd6ff', 110, .4, 1.5);
      for (const o of S.enemies) if (!o.dead && dist2(o, e) < (R + o.r) ** 2) hurt(o, dmg, 0, 0, 'thunder');
    }
    if (n) { S.shake = Math.max(S.shake, 2); noiseBoom({ dur: .6, freq: 900, vol: .4, gap: .15 }); }
  },
  bomb(w, dt, p, S) {
    if ((w.t -= dt) > 0) return; const L = w.lv;
    w.t = Math.max(1.2, 2.6 - L * .15) * p.cdMul;
    for (let i = 0; i < 1 + Math.floor(L / 4); i++) {
      const pool = nearest(30, 140); let best = null, bs = -1;
      for (let k = 0; k < 8 && pool.length; k++) { const c = pick(pool); let s = 0; for (const o of pool) if (dist2(o, c) < 900) s++; if (s > bs) { bs = s; best = c; } }
      const tx = best ? best.x + (best.vx || 0) * .6 : p.x + rand(-60, 60), ty = best ? best.y + (best.vy || 0) * .6 : p.y + rand(-60, 60);
      S.lobs.push({ kind: 'bomb', sx: p.x, sy: p.y - 8, tx, ty, x: p.x, y: p.y, t: 0, dur: .6, R: (22 + L * 3) * p.area, dmg: 20 + L * 8, src: 'bomb' });
    }
    sfx('whoosh', { vol: .35 });
  },
  holy(w, dt, p, S) {
    if ((w.t -= dt) > 0) return; const L = w.lv;
    w.t = Math.max(1.5, 3 - L * .15) * p.cdMul;
    for (let i = 0; i < 1 + Math.floor(L / 3); i++) {
      const t = pick(nearest(12, 110)); const tx = t ? t.x : p.x + rand(-50, 50), ty = t ? t.y : p.y + rand(-50, 50);
      S.lobs.push({ kind: 'flask', sx: p.x, sy: p.y - 8, tx, ty, x: p.x, y: p.y, t: 0, dur: .5, R: (16 + L * 2) * p.area, dur2: 2 + L * .25, dmg: 4 + L * 2.5, src: 'holy' });
    }
    sfx('whoosh', { vol: .3, rate: 1.3 });
  },
  aura(w, dt, p, S) {
    const L = w.lv; w.R = (22 + L * 4) * p.area; w.pulse = Math.max(0, (w.pulse || 0) - dt * 3);
    if ((w.t -= dt) > 0) return; w.t = .45 * p.cdMul; let hit = false;
    for (const e of S.enemies) if (!e.dead && dist2(p, e) < (w.R + e.r) ** 2) { hurt(e, 3 + L * 2, 0, 0, 'aura'); e.slow = Math.max(e.slow, .3); hit = true; }
    if (hit) w.pulse = 1;
  },
  saw(w, dt, p, S) {
    if ((w.t -= dt) > 0) return; const L = w.lv;
    w.t = Math.max(.8, 2 - L * .12) * p.cdMul;
    const n = 1 + Math.floor(L / 3), t = nearest(1, 200)[0], base = t ? aimAt(p.x, p.y - 6, t, 190) : Math.atan2(p.dirY, p.dirX);
    for (let i = 0; i < n; i++) { const b = shoot('saw', p.x, p.y - 6, base + (i - (n - 1) / 2) * .5, 190, 10 + L * 5, 999, 4, 'saw'); b.rot = 0; b.hits = new Map(); b.r = 6; }
    sfx('swing2', { vol: .3, rate: 1.4 });
  },
};

// ---------------- 레벨업 / 상자 ----------------
export function buildOptions() {
  const S = G.S, o = [];
  for (const id of Object.keys(WEAPONS)) {
    const w = hasWeapon(id);
    if (!w) { if (S.weapons.length < SLOT_MAX) o.push({ type: 'w', id, lv: 1, isNew: true }); }
    else if (w.lv < WEAPON_MAX) o.push({ type: 'w', id, lv: w.lv + 1 });
  }
  const pc = Object.keys(S.passives).length;
  for (const id of Object.keys(PASSIVES)) {
    const lv = S.passives[id] || 0; if (lv === 0 && pc >= SLOT_MAX) continue;
    if (lv < PASSIVE_MAX) o.push({ type: 'p', id, lv: lv + 1, isNew: lv === 0 });
  }
  return shuffle(o);
}
export function applyOpt(o) {
  const S = G.S;
  if (o.type === 'w') { const w = hasWeapon(o.id); if (w) w.lv++; else addWeapon(o.id); }
  else if (o.type === 'p') { S.passives[o.id] = (S.passives[o.id] || 0) + 1; PASSIVES[o.id].apply(S.p); }
  else if (o.type === 'evo') { hasWeapon(o.id).evo = true; }
  else if (o.type === 'gold') S.gold += o.v;
  else if (o.type === 'heal') S.p.hp = Math.min(S.p.maxHp, S.p.hp + 50);
}
function openChest() {
  const S = G.S, p = S.p, rewards = [];
  const evo = S.weapons.find(w => !w.evo && w.lv >= WEAPON_MAX && EVOS[w.id] && S.passives[EVOS[w.id].need]);
  if (evo) rewards.push({ type: 'evo', id: evo.id });
  else {
    const n = Math.random() < .12 + p.luck ? 3 : 1;
    rewards.push(...buildOptions().slice(0, n));
  }
  const gold = randi(10, 30); rewards.push({ type: 'gold', v: gold });
  rewards.forEach(applyOpt);
  S.state = 'chest'; sfx('chestopen', { vol: .7 });
  hooks.chest && hooks.chest(rewards);
}
export function resume() { const S = G.S; S.state = 'play'; if (S.pendingLv > 0) { S.pendingLv--; doLevelUp(); } }
function doLevelUp() { const S = G.S; S.state = 'levelup'; sfx('levelup', { vol: .6 }); hooks.levelUp && hooks.levelUp(); }

// ---------------- 메인 업데이트 ----------------
export function update(dt) {
  const S = G.S, p = S.p; S.time += dt;
  // 이동
  const K = G.keys; let dx = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0), dy = (K.s || K.arrowdown ? 1 : 0) - (K.w || K.arrowup ? 1 : 0);
  if (G.touch.active) { dx = G.touch.dx; dy = G.touch.dy; }
  const m = Math.hypot(dx, dy); p.moving = m > .1;
  if (p.moving) {
    const s = Math.max(1, m); dx /= s; dy /= s; p.vx = dx * p.speed; p.vy = dy * p.speed;
    p.x += p.vx * dt; p.y += p.vy * dt; collide(p, p.r);
    if (Math.abs(dx) > .1) p.face = Math.sign(dx); const n = Math.hypot(dx, dy); p.dirX = dx / n; p.dirY = dy / n;
  } else { p.vx = p.vy = 0; }
  p.inv -= dt; p.hurtT -= dt; p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
  G.cam.x += (p.x - G.cam.x) * Math.min(1, dt * 10); G.cam.y += (p.y - G.cam.y) * Math.min(1, dt * 10);

  // 스폰
  const wave = WAVES.filter(w => S.time >= w.t).pop();
  S.spawnT -= dt; const rate = Math.max(.06, .85 - S.time / 160);
  while (S.spawnT <= 0) { const n = 1 + Math.floor(S.time / 50); for (let i = 0; i < n && S.enemies.length < 380; i++) spawnEnemy(pick(wave.pool)); S.spawnT += rate; }
  if ((S.eliteT -= dt) <= 0) { S.eliteT = 75; spawnEnemy(pick(wave.pool), { elite: true }); }
  if (S.time >= bossTime(S.bossIdx)) {
    const id = BOSSES[S.bossIdx % BOSSES.length].id, e = spawnEnemy(id, { boss: true });
    e.hp = e.maxHp = e.maxHp * (1 + Math.floor(S.bossIdx / BOSSES.length) * 1.5);
    S.boss = e; S.bossIdx++; banner(`${ENEMIES[id].name} 출현!`, 3); sfx('boss', { vol: .8 }); playMusic('boss'); S.shake = 8;
  }
  if (S.swarmIdx < SWARMS.length && S.time >= SWARMS[S.swarmIdx]) {
    S.swarmIdx++; banner('포위당했다!'); const R = Math.hypot(G.W, G.H) / G.Z / 2 + 10, id = pick(wave.pool);
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; spawnEnemy(id, { x: p.x + Math.cos(a) * R, y: p.y + Math.sin(a) * R }); }
  }

  for (const w of S.weapons) W_UPD[w.id](w, dt, p, S);

  // 투사체
  for (const b of S.bullets) {
    b.age += dt; b.life -= dt;
    if (b.kind === 'missile') {
      if (!b.target || b.target.dead) b.target = nearest(1, 200, b)[0];
      if (b.target) { const want = aimAt(b.x, b.y, b.target, b.spd), cur = Math.atan2(b.vy, b.vx), d = angDiff(want, cur), turn = Math.max(-9 * dt, Math.min(9 * dt, d)), na = cur + turn;
        b.vx = Math.cos(na) * b.spd; b.vy = Math.sin(na) * b.spd; }
      if (S.parts.length < 900) S.parts.push({ x: b.x, y: b.y, vx: rand(-6, 6), vy: rand(-6, 6), t: .3, max: .3, s: 1.6, col: '#c0a0ff', g: 0 });
    } else if (b.kind === 'saw') {
      if (!b.ret && b.age > .55) b.ret = true;
      if (b.ret) { const a = Math.atan2(p.y - 6 - b.y, p.x - b.x), sp = Math.min(260, 120 + b.age * 120); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; if (dist2(b, p) < 64) b.life = 0; }
      else { b.vx *= Math.pow(.2, dt); b.vy *= Math.pow(.2, dt); }
    }
    if (b.g) b.vy += b.g * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.rot !== undefined) b.rot += dt * (b.kind === 'saw' ? 20 : 12);
    for (const e of S.enemies) {
      if (b.pierce <= 0) break; if (e.dead) continue;
      if (b.hits) { if (S.time - (b.hits.get(e) || -9) < .3) continue; }
      else if (b.hit.has(e)) continue;
      if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < (b.r + e.r) ** 2) {
        const n = Math.hypot(b.vx, b.vy) || 1; hurt(e, b.dmg, b.vx / n * 5, b.vy / n * 5, b.src);
        if (b.hits) b.hits.set(e, S.time); else b.hit.add(e); b.pierce--;
      }
    }
  }
  S.bullets = S.bullets.filter(b => b.life > 0 && b.pierce > 0);
  // 포물선 투척 (폭탄·성수)
  for (const l of S.lobs) {
    l.t += dt; const f = Math.min(1, l.t / l.dur);
    l.x = l.sx + (l.tx - l.sx) * f; l.y = l.sy + (l.ty - l.sy) * f - Math.sin(Math.PI * f) * 30;
    if (f >= 1) {
      l.done = true;
      if (l.kind === 'bomb') explode(l.tx, l.ty, l.R, l.dmg, l.src);
      else { S.zones.push({ x: l.tx, y: l.ty, R: l.R, t: l.dur2, max: l.dur2, tick: 0, dmg: l.dmg, src: l.src }); burst(l.tx, l.ty, 10, '#9fd8ff', 60, .4, 1.5); sfx('ice', { vol: .4 }); }
    }
  }
  S.lobs = S.lobs.filter(l => !l.done);
  for (const z of S.zones) {
    z.t -= dt; z.tick -= dt;
    if (S.parts.length < 900 && Math.random() < .8) { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * z.R; S.parts.push({ x: z.x + Math.cos(a) * r, y: z.y + Math.sin(a) * r * .6, vx: 0, vy: -22, t: .5, max: .5, s: 1.6, col: Math.random() < .5 ? '#7fd0ff' : '#e8f6ff', g: 0 }); }
    if (z.tick <= 0) { z.tick = .3; for (const e of S.enemies) if (!e.dead && dist2(e, z) < (z.R + e.r) ** 2) hurt(e, z.dmg, 0, 0, z.src); }
  }
  S.zones = S.zones.filter(z => z.t > 0);

  // 적
  for (const e of S.enemies) {
    if (e.dead) continue;
    const ex = p.x - e.x, ey = p.y - e.y, d = Math.hypot(ex, ey) || 1;
    let mx = ex / d, my = ey / d; const sp = e.spd * (e.slow > 0 ? .5 : 1); e.slow -= dt;
    if (e.ranged) {
      if (d < e.ranged.range * .75) { mx = -mx * .6; my = -my * .6; } else if (d < e.ranged.range) { mx = my = 0; }
      if ((e.rangedT -= dt) <= 0 && d < e.ranged.range * 1.3) {
        e.rangedT = e.ranged.cd; const a = aimAt(e.x, e.y - 4, p, e.ranged.spd);
        S.ebullets.push({ x: e.x, y: e.y - 4, vx: Math.cos(a) * e.ranged.spd, vy: Math.sin(a) * e.ranged.spd, dmg: e.ranged.dmg, col: e.ranged.col, life: 4 });
      }
    }
    e.vx = mx * sp; e.vy = my * sp; e.x += e.vx * dt; e.y += e.vy * dt;
    if (!e.boss) collide(e, e.r);
    if (Math.abs(ex) > 2) e.face = ex < 0 ? -1 : 1;
    e.flash -= dt; for (const k in e.hitCd) e.hitCd[k] -= dt;
    if (d < p.r + e.r * .8) damagePlayer(e.dmg);
  }
  // 적 밀어내기 (그리드)
  const grid = new Map(), CS = 16;
  for (const e of S.enemies) { if (e.dead) continue; const k = ((e.x / CS) | 0) + ',' + ((e.y / CS) | 0); let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(e); }
  for (const e of S.enemies) {
    if (e.dead) continue; const gx = (e.x / CS) | 0, gy = (e.y / CS) | 0;
    for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) {
      const c = grid.get((gx + ix) + ',' + (gy + iy)); if (!c) continue;
      for (const o of c) { if (o === e) continue; const ddx = e.x - o.x, ddy = e.y - o.y, dd = Math.hypot(ddx, ddy), mn = (e.r + o.r) * .85;
        if (dd > 0 && dd < mn) { const push = (mn - dd) * (o.big && !e.big ? .5 : .25); e.x += ddx / dd * push; e.y += ddy / dd * push; } }
    }
  }
  S.enemies = S.enemies.filter(e => !e.dead && (e.boss || (Math.abs(e.x - p.x) < 600 && Math.abs(e.y - p.y) < 500)));
  // 적 탄환
  for (const b of S.ebullets) {
    b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (solidAt(b.x, b.y)) b.life = 0;
    else if ((b.x - p.x) ** 2 + (b.y - (p.y - 6)) ** 2 < 36) { damagePlayer(b.dmg); b.life = 0; }
  }
  S.ebullets = S.ebullets.filter(b => b.life > 0);

  // 보석 & 아이템
  S.gemChainT -= dt; if (S.gemChainT <= 0) S.gemChain = 0;
  for (const g of S.gems) {
    const d = Math.sqrt(dist2(g, p));
    if (d < p.pickup || g.pull) { g.pull = true; const a = Math.atan2(p.y - g.y, p.x - g.x), sp = Math.max(140, 240 - d); g.x += Math.cos(a) * sp * dt; g.y += Math.sin(a) * sp * dt; }
    if (d < p.r + 4) { g.taken = true; S.xp += g.v; S.gemChain++; S.gemChainT = .4; sfx('gem', { vol: .18, rate: 1 + Math.min(.8, S.gemChain * .03), gap: .03, jitter: 0 }); }
  }
  S.gems = S.gems.filter(g => !g.taken);
  if (S.gems.length > 450) { S.gems.sort((a, b) => dist2(a, p) - dist2(b, p)); const ex = S.gems.splice(350); S.gems[S.gems.length - 1].v += ex.reduce((s, g) => s + g.v, 0); }
  S.pickups = S.pickups.filter(it => {
    const d2 = dist2(it, p);
    if (it.kind === 'coin' && d2 < p.pickup ** 2) { const a = Math.atan2(p.y - it.y, p.x - it.x); it.x += Math.cos(a) * 150 * dt; it.y += Math.sin(a) * 150 * dt; }
    if (d2 > (p.r + 8) ** 2) return true;
    if (it.kind === 'heart') { p.hp = Math.min(p.maxHp, p.hp + 30); burst(p.x, p.y - 6, 14, '#ff6b8a', 60, .6, 1.5); sfx('heal', { vol: .6 }); }
    else if (it.kind === 'magnet') { S.gems.forEach(g => g.pull = true); sfx('levelup', { vol: .4, rate: 1.5 }); }
    else if (it.kind === 'coin') { S.gold += it.v; sfx('coin', { vol: .4, gap: .05 }); }
    else if (it.kind === 'chest') { burst(it.x, it.y, 30, '#ffd86b', 100, .9, 1.6, 80); openChest(); }
    return false;
  });

  for (const q of S.parts) { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * dt; if (!q.soul) { q.vx *= .95; q.vy *= .95; } }
  S.parts = S.parts.filter(q => q.t > 0);
  for (const t of S.texts) { t.t -= dt; t.y -= 14 * dt; } S.texts = S.texts.filter(t => t.t > 0);
  for (const f of S.effects) f.t -= dt; S.effects = S.effects.filter(f => f.t > 0);
  S.shake = Math.max(0, S.shake - dt * 30);
  if (S.banner && (S.banner.t -= dt) <= 0) S.banner = null;

  if (p.hp <= 0) { p.hp = 0; S.state = 'over'; burst(p.x, p.y - 6, 40, '#ff4d6d', 100, 1, 2); finishRun(); return; }
  while (S.xp >= S.next) {
    S.xp -= S.next; S.lvl++; S.next = Math.floor(4 + S.lvl * 3 + S.lvl * S.lvl * .45); S.pendingLv++;
    S.effects.push({ kind: 'ring', x: p.x, y: p.y - 6, t: .6, max: .6 });
  }
  if (S.pendingLv > 0 && S.state === 'play') { S.pendingLv--; burst(p.x, p.y - 6, 30, '#ffe7a0', 110, .8, 1.5); doLevelUp(); }
}

// ---------------- 기록 ----------------
export const records = () => storeJSON('rec', { best: 0, gold: 0, kills: 0, perChar: {} });
function finishRun() {
  const S = G.S, r = records();
  r.best = Math.max(r.best, Math.floor(S.time)); r.gold += S.gold; r.kills += S.kills;
  r.perChar[S.char.id] = Math.max(r.perChar[S.char.id] || 0, Math.floor(S.time));
  store('rec', r); sfx('gameover', { vol: .6 }); playMusic(null);
  setTimeout(() => hooks.gameOver && hooks.gameOver(r), 900);
}
export function isUnlocked(c) { return !c.unlock || records().best >= c.unlock.best; }
