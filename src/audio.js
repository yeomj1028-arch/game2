// WebAudio 효과음 + 배경음악
import { storeJSON, store } from './core.js';

const SFX_FILES = ['hit0', 'hit1', 'hit2', 'kill0', 'kill1', 'hurt', 'boss', 'hammer', 'ice', 'clang', 'swing', 'swing2', 'throw', 'bow', 'axe',
  'coin', 'chest', 'chestopen', 'whoosh', 'gem', 'levelup', 'evolve', 'select', 'click', 'gameover', 'heal'];
export const settings = Object.assign({ master: .8, music: .5, sfx: .7 }, storeJSON('vol', {}));
let ac = null, sfxGain, buffers = {}, lastPlay = {}, voices = 0;
const music = { el: null, cur: null };

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  sfxGain = ac.createGain(); sfxGain.connect(ac.destination); applyVolume();
  for (const n of SFX_FILES) fetch(`assets/sfx/${n}.ogg`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(buf => buffers[n] = buf).catch(() => {});
}
export function applyVolume() {
  if (sfxGain) sfxGain.gain.value = settings.master * settings.sfx;
  if (music.el) music.el.volume = Math.min(1, settings.master * settings.music);
  store('vol', settings);
}

// name, { vol, rate, gap(최소 간격 초) }
export function sfx(name, { vol = 1, rate = 1, gap = .05, jitter = .08 } = {}) {
  if (!ac || !buffers[name] || voices > 20) return;
  const now = ac.currentTime; if (now - (lastPlay[name] || 0) < gap) return; lastPlay[name] = now;
  const s = ac.createBufferSource(); s.buffer = buffers[name]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
  const g = ac.createGain(); g.gain.value = vol; s.connect(g); g.connect(sfxGain);
  voices++; s.onended = () => voices--; s.start();
}
// 합성음: 천둥 / 폭발
export function noiseBoom({ dur = .5, freq = 600, vol = .6, gap = .08 } = {}) {
  if (!ac) return; const now = ac.currentTime; if (now - (lastPlay['_boom' + freq] || 0) < gap) return; lastPlay['_boom' + freq] = now;
  const len = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const s = ac.createBufferSource(); s.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 3, now); f.frequency.exponentialRampToValueAtTime(freq / 3, now + dur);
  const g = ac.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(sfxGain); s.start();
}

export function playMusic(track) {
  if (music.cur === track) return; music.cur = track;
  if (music.el) { const old = music.el; fadeOut(old); }
  if (!track) { music.el = null; return; }
  const el = new Audio(`assets/music/${track}.mp3`); el.loop = true; el.volume = 0;
  el.play().catch(() => {}); music.el = el;
  const target = () => Math.min(1, settings.master * settings.music);
  let v = 0; const iv = setInterval(() => { v = Math.min(target(), v + .05); el.volume = v; if (v >= target() || music.el !== el) clearInterval(iv); }, 60);
}
function fadeOut(el) { const iv = setInterval(() => { el.volume = Math.max(0, el.volume - .05); if (el.volume <= 0) { el.pause(); clearInterval(iv); } }, 60); }
export function pauseMusic(p) { if (music.el) p ? music.el.pause() : music.el.play().catch(() => {}); }
