// 화면 UI: 타이틀 / 캐릭터 선택 / 레벨업 / 보물상자 / 일시정지 / 결과
import { G, fmt } from './core.js';
import { CHARACTERS, WEAPONS, EVOS, PASSIVES, WEAPON_MAX } from './data.js';
import { FR, IMG, anim } from './assets.js';
import { newGame, buildOptions, applyOpt, resume, hooks, records, isUnlocked, hasWeapon } from './game.js';
import { makeIcon, weaponIcon } from './render.js';
import { initAudio, sfx, settings, applyVolume, pauseMusic, playMusic } from './audio.js';

const overlay = document.getElementById('overlay'), panel = document.getElementById('panel');
const CORNERS = '<span class="c tl"></span><span class="c tr"></span><span class="c bl"></span><span class="c br"></span>';
export const previews = []; // 애니메이션 미리보기 캔버스
let lastChar = 'knight';

function show(html, cls = '') { previews.length = 0; panel.innerHTML = CORNERS + html; overlay.className = cls; panel.scrollTop = 0; }
export function hide() { previews.length = 0; overlay.className = 'hidden'; G.panelKeys = null; }
const iconURL = (key, w) => (w ? weaponIcon(w, 64) : makeIcon(key, 64)).toDataURL();

// 메뉴 공통: 카드 선택 (↑↓←→ / Enter / 숫자)
function menu(els, onPick, { cols = 1, numbers = true, start = 0 } = {}) {
  let sel = start; const mark = () => els.forEach((el, i) => el.classList.toggle('sel', i === sel)); mark();
  els.forEach((el, i) => { el.onclick = () => { sfx('click'); onPick(i); }; el.onmouseenter = () => { if (sel !== i) { sel = i; mark(); sfx('select', { vol: .3 }); } }; });
  G.panelKeys = e => {
    const k = e.key.toLowerCase(), n = parseInt(e.key), mv = d => { sel = (sel + d + els.length) % els.length; mark(); sfx('select', { vol: .3 }); };
    if (numbers && n >= 1 && n <= els.length) { sfx('click'); onPick(n - 1); }
    else if (k === 'arrowdown' || k === 's') mv(cols); else if (k === 'arrowup' || k === 'w') mv(-cols);
    else if (k === 'arrowright' || k === 'd') mv(1); else if (k === 'arrowleft' || k === 'a') mv(-1);
    else if (k === 'enter' || k === ' ') { sfx('click'); onPick(sel); }
  };
}

// ---------------- 타이틀 ----------------
export function titleScreen() {
  G.S = null; playMusic(null);
  const r = records();
  show(`<div class="eng small">A ROGUELIKE OF ENDLESS NIGHT</div>
    <div class="title">NIGHT SURVIVOR</div><div class="ko">밤의 생존자</div><div class="divider"></div>
    <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> 이동 · 공격은 자동</p>
    <p>보석을 모아 레벨업하고, 보물상자로 무기를 진화시켜 끝없는 밤을 버텨내세요.</p>
    <p class="small"><kbd>ESC</kbd> 일시정지 · 모바일은 드래그로 이동</p>
    ${r.best ? `<p class="gold">최고 기록 ${fmt(r.best)} · 누적 처치 ${r.kills} · 누적 금화 ${r.gold}</p>` : ''}
    <button class="btn" id="go">BEGIN</button>`);
  const go = () => { initAudio(); sfx('click'); charSelect(); };
  document.getElementById('go').onclick = go;
  G.panelKeys = e => { if (e.key === 'Enter' || e.key === ' ') go(); };
}

// ---------------- 캐릭터 선택 ----------------
export function charSelect() {
  G.S = null; const r = records();
  const cards = CHARACTERS.map(c => {
    const lock = !isUnlocked(c), best = r.perChar[c.id];
    return `<div class="ccard ${lock ? 'locked' : ''}"><canvas width="96" height="96"></canvas>
      <div class="cn">${c.name}</div>
      <div class="cw"><img src="${iconURL(WEAPONS[c.weapon].icon)}" alt="">${WEAPONS[c.weapon].name}</div>
      <div class="cp">${lock ? '🔒 ' + c.unlock.text : c.perk}</div>
      ${best ? `<div class="cb">최고 ${fmt(best)}</div>` : ''}</div>`;
  }).join('');
  show(`<div class="lvtitle">CHOOSE YOUR HERO</div><div class="sub">함께 밤을 건널 영웅을 선택하세요</div>
    <div class="cgrid">${cards}</div><div class="cdesc" id="cdesc"></div>
    <div class="hint"><kbd>←</kbd><kbd>→</kbd> 선택 · <kbd>Enter</kbd> 시작 · <a href="#" id="back">뒤로</a></div>`, 'wide');
  const els = [...panel.querySelectorAll('.ccard')];
  els.forEach((el, i) => previews.push({ c: el.querySelector('canvas'), sprite: CHARACTERS[i].sprite, locked: !isUnlocked(CHARACTERS[i]), el }));
  const desc = document.getElementById('cdesc');
  const info = i => { const c = CHARACTERS[i]; desc.innerHTML = `<b>${c.name}</b> — ${c.desc}`; };
  els.forEach((el, i) => el.addEventListener('mouseenter', () => info(i)));
  const startIdx = Math.max(0, CHARACTERS.findIndex(c => c.id === lastChar));
  menu(els, i => {
    const c = CHARACTERS[i]; if (!isUnlocked(c)) { sfx('gameover', { vol: .3, rate: 1.5 }); return; }
    lastChar = c.id; hide(); newGame(c.id); G.last = performance.now();
  }, { cols: G.W < 620 ? 2 : 3, numbers: false, start: startIdx });
  info(startIdx);
  const orig = G.panelKeys; let sel = startIdx;
  G.panelKeys = e => { orig(e); const s = els.findIndex(el => el.classList.contains('sel')); if (s !== sel) { sel = s; info(s); } };
  document.getElementById('back').onclick = ev => { ev.preventDefault(); titleScreen(); };
}
export function drawPreviews() {
  for (const pv of previews) {
    const g = pv.c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 96, 96);
    const sel = pv.el.classList.contains('sel'), fr = anim(pv.sprite + (sel && !pv.locked ? '_run_anim' : '_idle_anim')), f = fr[Math.floor(G.T * (sel ? 10 : 6)) % fr.length];
    const s = 3; g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(48, 90, 20, 5, 0, 0, Math.PI * 2); g.fill();
    g.drawImage(pv.locked ? IMG.dark : IMG.sheet, f.x, f.y, f.w, f.h, 48 - f.w * s / 2, 92 - f.h * s, f.w * s, f.h * s);
  }
}

// ---------------- 레벨업 ----------------
const optName = o => o.type === 'w' ? WEAPONS[o.id].name : o.type === 'p' ? PASSIVES[o.id].name : o.type === 'evo' ? EVOS[o.id].name : o.type === 'gold' ? `금화 ${o.v}` : '체력 회복';
function optDesc(o) {
  if (o.type === 'w') {
    const d = WEAPONS[o.id], ev = EVOS[o.id];
    let s = o.isNew ? d.desc : d.up;
    if (ev && o.lv === WEAPON_MAX) s += ` <span class="evo">· 진화 조건: ${PASSIVES[ev.need].name}</span>`;
    return s;
  }
  if (o.type === 'p') { const d = PASSIVES[o.id]; const evo = Object.entries(EVOS).find(([w, e]) => e.need === o.id && hasWeapon(w)); return d.desc + (evo ? ` <span class="evo">· ${WEAPONS[evo[0]].name} 진화 재료</span>` : ''); }
  if (o.type === 'evo') return EVOS[o.id].desc; if (o.type === 'gold') return '금화를 얻는다'; return '체력을 50 회복한다';
}
const optIcon = o => o.type === 'w' ? iconURL(WEAPONS[o.id].icon) : o.type === 'p' ? iconURL(PASSIVES[o.id].icon) : o.type === 'evo' ? iconURL(EVOS[o.id].icon) : o.type === 'gold' ? iconURL('coin_anim_f0') : iconURL('ui_heart_full');
function cardHTML(o, i, num = true) {
  const max = o.type === 'w' ? WEAPON_MAX : o.type === 'p' ? 5 : 0;
  const pips = max ? `<div class="pips">${Array.from({ length: max }, (_, j) => `<i class="${j < o.lv ? 'on' : ''}"></i>`).join('')}</div>` : '';
  const tag = o.type === 'evo' ? '<span class="tag evo">EVOLUTION</span>' : o.isNew ? '<span class="tag">NEW</span>' : max ? ` <span class="key">Lv ${o.lv}</span>` : '';
  return `<div class="card ${o.type === 'evo' ? 'evocard' : ''}"><img src="${optIcon(o)}" alt=""><div><div class="nm">${num ? `<span class="key">${i + 1}</span>` : ''}${optName(o)}${tag}</div><div class="ds">${optDesc(o)}</div>${pips}</div></div>`;
}
hooks.levelUp = () => {
  const S = G.S, n = S.p.luck >= .3 ? 4 : 3;
  let pick = buildOptions().slice(0, n);
  if (!pick.length) pick = [{ type: 'gold', v: 25 }, { type: 'heal' }];
  show(`<div class="lvtitle">LEVEL UP</div><div class="sub">레벨 ${S.lvl} · 새로운 힘을 하나 선택하세요</div>
    <div class="choices">${pick.map((o, i) => cardHTML(o, i)).join('')}</div>
    <div class="hint"><kbd>1</kbd>~<kbd>${pick.length}</kbd> 또는 <kbd>↑</kbd><kbd>↓</kbd> + <kbd>Enter</kbd></div>`);
  menu([...panel.querySelectorAll('.card')], i => { applyOpt(pick[i]); hide(); resume(); G.last = performance.now(); });
};

// ---------------- 보물상자 ----------------
hooks.chest = rewards => {
  show(`<div class="lvtitle">TREASURE</div><div class="sub">보물 상자를 열었다!</div>
    <canvas id="chestc" width="96" height="96" class="chestc"></canvas>
    <div class="choices" id="rw" style="opacity:0">${rewards.map(o => cardHTML(o, 0, false)).join('')}</div>
    <button class="btn" id="ok" style="opacity:0">CONTINUE</button>`);
  const c = document.getElementById('chestc'), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  const fr = anim('chest_full_open_anim'); let i = 0;
  const draw = () => { const f = fr[Math.min(i, fr.length - 1)]; g.clearRect(0, 0, 96, 96); g.drawImage(IMG.sheet, f.x, f.y, f.w, f.h, 0, 0, 96, 96); };
  draw();
  const iv = setInterval(() => { i++; draw(); if (i >= fr.length) { clearInterval(iv); reveal(); } }, 220);
  const reveal = () => {
    document.getElementById('rw').style.opacity = 1; document.getElementById('ok').style.opacity = 1;
    sfx(rewards.some(r => r.type === 'evo') ? 'evolve' : 'coin', { vol: .7 });
  };
  const done = () => { clearInterval(iv); hide(); resume(); G.last = performance.now(); };
  document.getElementById('ok').onclick = done;
  G.panelKeys = e => { if ((e.key === 'Enter' || e.key === ' ') && i >= fr.length) done(); };
};

// ---------------- 일시정지 ----------------
export function togglePause() {
  const S = G.S; if (!S) return;
  if (S.state === 'play') {
    S.state = 'pause'; pauseMusic(true);
    const icons = [...S.weapons.map(w => `<img src="${iconURL(null, w)}" title="${w.evo ? EVOS[w.id].name : WEAPONS[w.id].name} Lv${w.lv}">`),
      ...Object.keys(S.passives).map(id => `<img src="${iconURL(PASSIVES[id].icon)}" title="${PASSIVES[id].name}">`)].join('');
    const slider = (k, label) => `<label class="vol">${label}<input type="range" min="0" max="1" step="0.05" value="${settings[k]}" data-k="${k}"></label>`;
    show(`<div class="lvtitle">PAUSED</div><div class="sub">${S.char.name} · ${fmt(S.time)} · 레벨 ${S.lvl}</div><div class="build">${icons}</div>
      <div class="divider"></div>${slider('master', '전체 음량')}${slider('music', '배경음악')}${slider('sfx', '효과음')}
      <div class="btnrow"><button class="btn" id="res">RESUME</button><button class="btn ghost" id="quit">포기하기</button></div>`);
    panel.querySelectorAll('input[type=range]').forEach(inp => inp.oninput = () => { settings[inp.dataset.k] = +inp.value; applyVolume(); });
    document.getElementById('res').onclick = togglePause;
    document.getElementById('quit').onclick = () => { G.S.p.hp = 0; G.S.state = 'play'; hide(); pauseMusic(false); };
    G.panelKeys = e => { const k = e.key.toLowerCase(); if (k === 'escape' || k === 'p') togglePause(); };
  } else if (S.state === 'pause') { S.state = 'play'; hide(); pauseMusic(false); G.last = performance.now(); }
}

// ---------------- 결과 ----------------
hooks.gameOver = r => {
  const S = G.S, total = Object.values(S.dmgBy).reduce((a, b) => a + b, 0) || 1;
  const rows = S.weapons.map(w => ({ w, d: S.dmgBy[w.id] || 0 })).sort((a, b) => b.d - a.d)
    .map(({ w, d }) => `<tr><td><img src="${iconURL(null, w)}"></td><td>${w.evo ? EVOS[w.id].name : WEAPONS[w.id].name}</td><td>Lv ${w.lv}</td><td class="num">${d.toLocaleString()}</td><td class="bar"><i style="width:${d / total * 100}%"></i></td></tr>`).join('');
  show(`<div class="lvtitle red">YOU DIED</div><div class="sub">${S.char.name} — 어둠이 당신을 삼켰습니다</div>
    <div class="stats"><div class="stat"><b>${fmt(S.time)}</b><span>생존 시간</span></div><div class="stat"><b>${S.kills}</b><span>처치</span></div>
    <div class="stat"><b>${S.lvl}</b><span>레벨</span></div><div class="stat"><b>${S.gold}</b><span>금화</span></div></div>
    <table class="dmg">${rows}</table>
    <p class="gold">최고 기록 ${fmt(r.best)}</p>
    ${CHARACTERS.filter(c => c.unlock && r.best >= c.unlock.best && Math.floor(S.time) >= c.unlock.best && (r.perChar[c.id] || 0) === 0).map(c => `<p class="unlock">새 영웅 해금: ${c.name}!</p>`).join('')}
    <div class="btnrow"><button class="btn" id="again">RETRY</button><button class="btn ghost" id="chars">영웅 선택</button></div>`, 'over');
  document.getElementById('again').onclick = () => { sfx('click'); hide(); newGame(S.char.id); G.last = performance.now(); };
  document.getElementById('chars').onclick = () => { sfx('click'); charSelect(); };
  G.panelKeys = e => { if (e.key === 'Enter') document.getElementById('again').click(); };
};
