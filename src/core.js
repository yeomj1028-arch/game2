// 공용 상태와 유틸리티
export const TAU = Math.PI * 2;
export const G = {
  cv: null, ctx: null, W: 0, H: 0, DPR: 1, Z: 3, T: 0,
  S: null,                 // 현재 판 상태
  cam: { x: 0, y: 0 },
  keys: {}, touch: { active: false, sx: 0, sy: 0, dx: 0, dy: 0 },
  panelKeys: null,
};

export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function store(k, v) {
  try {
    if (v === undefined) return localStorage.getItem('ns3_' + k);
    localStorage.setItem('ns3_' + k, typeof v === 'string' ? v : JSON.stringify(v));
  } catch (e) { return null; }
}
export function storeJSON(k, def) { try { const v = store(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }

// 움직이는 대상을 맞히는 선행 조준: 발사 지점·탄속·대상 속도로 요격 지점 계산
export function aimAt(fx, fy, e, speed) {
  const dx = e.x - fx, dy = e.y - fy, vx = e.vx || 0, vy = e.vy || 0;
  const a = vx * vx + vy * vy - speed * speed, b = 2 * (dx * vx + dy * vy), c = dx * dx + dy * dy;
  let t = 0;
  if (Math.abs(a) < 1e-6) t = b ? -c / b : 0;
  else { const d = b * b - 4 * a * c; if (d >= 0) { const s = Math.sqrt(d), t1 = (-b - s) / (2 * a), t2 = (-b + s) / (2 * a); t = Math.min(t1, t2) > 0 ? Math.min(t1, t2) : Math.max(t1, t2); } }
  if (!(t > 0) || t > 3) t = 0;
  return Math.atan2(dy + vy * t, dx + vx * t);
}
