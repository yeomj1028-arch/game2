// 0x72 DungeonTileset II 시트 로더: tile_list 파싱 → 프레임/애니메이션
export const FR = {};          // 이름 → {x,y,w,h}
export const IMG = {};         // sheet, white(피격 플래시), red(엘리트 외곽선), dark(잠금 실루엣)
const animCache = {};

function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('이미지 로드 실패: ' + src)); i.src = src; });
}
function tinted(img, color) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}

export async function loadArt() {
  const [img, txt] = await Promise.all([loadImg('assets/art/sheet.png'), fetch('assets/art/tile_list.txt').then(r => r.text())]);
  for (const line of txt.split(/\r?\n/)) {
    const p = line.trim().split(/\s+/); if (p.length < 5) continue;
    FR[p[0]] = { x: +p[1], y: +p[2], w: +p[3], h: +p[4] };
  }
  IMG.sheet = img; IMG.white = tinted(img, '#ffffff'); IMG.red = tinted(img, '#ff2a3a'); IMG.dark = tinted(img, '#0b0812'); IMG.gold = tinted(img, '#ffd86b');
}

// 'knight_m_run_anim' → [f0..f3]
export function anim(base) {
  if (animCache[base]) return animCache[base];
  const out = [];
  for (let i = 0; i < 12; i++) { const f = FR[`${base}_f${i}`]; if (f) out.push(f); else if (i > 0) break; }
  if (!out.length && FR[base]) out.push(FR[base]);
  return animCache[base] = out;
}

// 프레임을 중심(cx) / 바닥(by) 기준으로 그림
export function drawFrame(ctx, f, cx, by, { flip = false, img = IMG.sheet, scale = 1, alpha = 1 } = {}) {
  if (!f) return;
  const w = f.w * scale, h = f.h * scale;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (flip) { ctx.save(); ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.drawImage(img, f.x, f.y, f.w, f.h, -w / 2, by - h, w, h); ctx.restore(); }
  else ctx.drawImage(img, f.x, f.y, f.w, f.h, cx - w / 2, by - h, w, h);
  if (alpha !== 1) ctx.globalAlpha = 1;
}
// 회전 그리기 (중심 기준)
export function drawRot(ctx, f, x, y, ang, scale = 1, img = IMG.sheet) {
  if (!f) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.drawImage(img, f.x, f.y, f.w, f.h, -f.w * scale / 2, -f.h * scale / 2, f.w * scale, f.h * scale);
  ctx.restore();
}
