// 진입점: 초기화, 입력, 메인 루프
import { G } from './core.js';
import { loadArt } from './assets.js';
import * as game from './game.js';
const { update } = game;
window.__dbg = { G, game }; // 개발용 디버그 핸들
import { render, resizeRender } from './render.js';
import { titleScreen, togglePause, drawPreviews } from './ui.js';
import { initAudio } from './audio.js';

const cv = document.getElementById('c');
G.cv = cv; G.ctx = cv.getContext('2d');

function resize() {
  G.DPR = Math.min(2, devicePixelRatio || 1); G.W = innerWidth; G.H = innerHeight;
  cv.width = G.W * G.DPR; cv.height = G.H * G.DPR; cv.style.width = G.W + 'px'; cv.style.height = G.H + 'px';
  G.Z = Math.max(2, Math.min(5, Math.round(Math.min(G.W, G.H) / 230)));
  resizeRender();
}
addEventListener('resize', resize); resize();

addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); G.keys[k] = true;
  if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
  initAudio();
  if (G.panelKeys) { G.panelKeys(e); return; }
  if (k === 'escape' || k === 'p') togglePause();
});
addEventListener('keyup', e => { G.keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in G.keys) G.keys[k] = false; if (G.S && G.S.state === 'play') togglePause(); });
const T = G.touch;
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; initAudio(); Object.assign(T, { active: true, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0 }); });
cv.addEventListener('pointermove', e => {
  if (!T.active) return; const dx = e.clientX - T.sx, dy = e.clientY - T.sy, m = Math.hypot(dx, dy);
  if (m > 8) { const s = Math.min(1, m / 50); T.dx = dx / m * s; T.dy = dy / m * s; } else T.dx = T.dy = 0;
});
['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => T.active = false));

G.last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - G.last) / 1000); G.last = now; G.T += dt;
  const S = G.S;
  if (S && S.state === 'play') update(dt);
  else if (S && S.state === 'over') { for (const q of S.parts) { q.t -= dt; q.x += q.vx * dt; q.y += q.vy * dt; } S.parts = S.parts.filter(q => q.t > 0); S.shake = Math.max(0, S.shake - dt * 30); }
  render(); drawPreviews();
  requestAnimationFrame(loop);
}

loadArt().then(() => { document.getElementById('loading').remove(); titleScreen(); requestAnimationFrame(loop); })
  .catch(err => { document.getElementById('loading').textContent = '에셋을 불러오지 못했습니다. 게임실행.bat 으로 실행해 주세요. (' + err.message + ')'; });
