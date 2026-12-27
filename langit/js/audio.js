// Semua suara dibuat dari WebAudio, tanpa file.
let A = null, master, sfxBus, musBus, musLP, noiseBuf, eng = null, muted = false, musicOn = true;
export const isMuted = () => muted;
export function initAudio() {
  if (A) { if (A.state !== 'running') A.resume().catch(() => {}); return A; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; A = new C();
  const comp = A.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(A.destination);
  master = A.createGain(); master.gain.value = muted ? 0 : .9; master.connect(comp); sfxBus = A.createGain(); sfxBus.gain.value = .9; sfxBus.connect(master); musLP = A.createBiquadFilter(); musLP.type = 'lowpass'; musLP.frequency.value = 9000; musBus = A.createGain(); musBus.gain.value = .3; musBus.connect(musLP); musLP.connect(master);
  noiseBuf = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noiseBuf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .72 + w * .28; d[i] = w * .5 + b; } return A;
}
export function setMuted(m) { muted = m; if (A) master.gain.setTargetAtTime(m ? 0 : .9, A.currentTime, .05); }
export function setMusic(on) { musicOn = on; if (A) musBus.gain.setTargetAtTime(on ? .3 : 0, A.currentTime, .1); }
const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function tone(f0, f1, dur, type, v, at = 0, bus) { if (!A) return; const t = A.currentTime + at, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); env(g, t, .008, dur, v); o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + dur + .05); }
function noise(dur, v, type, f0, f1, q = 1, pan = 0, at = 0) { if (!A) return; const t = A.currentTime + at, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, .01, dur, v); s.connect(f); f.connect(g); let o = g; if (A.createStereoPanner) { o = A.createStereoPanner(); o.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(o); } o.connect(sfxBus); s.start(t, Math.random()); s.stop(t + dur + .05); }
export const SFX = {
  shoot() { noise(.55, .5, 'bandpass', 2600, 420, .8); tone(420, 90, .3, 'sawtooth', .10); },
  boom(k = 1, pan = 0) { noise(1.5 * k, .95 * k, 'lowpass', 1900, 60, .6, pan); tone(110, 28, .7, 'sine', .75 * k); noise(.12, .4, 'highpass', 2200, 1200, .5, pan); },
  ok(streak = 1) { const b = 523 * Math.pow(2, Math.min(streak - 1, 5) / 12); [1, 1.26, 1.5, 2].forEach((m, i) => tone(b * m, b * m, .28, 'triangle', .26, i * .065)); },
  no() { tone(233, 150, .3, 'square', .10); tone(175, 98, .45, 'square', .10, .14); },
  lock() { tone(1500, 1500, .05, 'square', .035); }, flare() { noise(.7, .4, 'highpass', 900, 3800, .7); },
  alarm(near) { tone(1180, 1180, .07, 'square', .06 + near * .05); }, hurt() { noise(.5, .8, 'lowpass', 1200, 120, 1); tone(90, 40, .4, 'sawtooth', .4); },
  whoosh(pan = 0) { noise(.55, .35, 'bandpass', 500, 1500, .9, pan); }, ask() { tone(660, 660, .1, 'triangle', .2); tone(880, 880, .2, 'triangle', .2, .1); },
  beep() { tone(620, 620, .13, 'square', .09); }, go() { tone(1040, 1040, .5, 'square', .10); tone(1560, 1560, .5, 'triangle', .12); },
  sector() { [392, 523, 659, 784].forEach((f, i) => tone(f, f, .4, 'sawtooth', .06, i * .09)); }, end() { [784, 659, 523, 392].forEach((f, i) => tone(f, f, .45, 'triangle', .2, i * .14)); }, tick() { tone(900, 900, .035, 'square', .04); }
};
export function engine(on, p = .5, bank = 0) {
  if (!A) return; if (on && !eng) { const n = A.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const hp = A.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1900; hp.Q.value = 3; const g = A.createGain(), gh = A.createGain(), o = A.createOscillator(), go = A.createGain(); o.type = 'sawtooth'; o.frequency.value = 58; go.gain.value = .05; gh.gain.value = .02; g.gain.value = .0001; n.connect(lp); lp.connect(g); n.connect(hp); hp.connect(gh); gh.connect(g); const l2 = A.createBiquadFilter(); l2.type = 'lowpass'; l2.frequency.value = 260; o.connect(l2); l2.connect(go); go.connect(g); g.connect(sfxBus); n.start(); o.start(); eng = { n, lp, hp, g, gh, o }; }
  if (!eng) return; const t = A.currentTime; eng.g.gain.setTargetAtTime(on ? .20 + p * .16 : .0001, t, .12); eng.lp.frequency.setTargetAtTime(330 + p * 700 + Math.abs(bank) * 260, t, .1); eng.hp.frequency.setTargetAtTime(1500 + p * 1500, t, .15); eng.gh.gain.setTargetAtTime(.02 + p * .03, t, .1); eng.o.frequency.setTargetAtTime(52 + p * 26, t, .1);
}
/* musik: 116 ketukan per menit, empat akor. tensi 0 = soal (redam), 1 = duel */
const CH = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], hz = m => 440 * Math.pow(2, (m - 69) / 12), SP = 60 / 116 / 4; let step = 0, next = 0, playing = false, tens = 0;
function mus(f, t, d, type, v, lp) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); let x = o; if (lp) { const F = A.createBiquadFilter(); F.type = 'lowpass'; F.frequency.setValueAtTime(lp, t); F.frequency.exponentialRampToValueAtTime(lp * .3, t + d); o.connect(F); x = F; } x.connect(g); g.connect(musBus); o.start(t); o.stop(t + d + .03); }
function hit(t, d, v, f, type = 'highpass') { const s = A.createBufferSource(), F = A.createBiquadFilter(), g = A.createGain(); s.buffer = noiseBuf; F.type = type; F.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(F); F.connect(g); g.connect(musBus); s.start(t, Math.random()); s.stop(t + d + .02); }
function kick(t) { const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .11); g.gain.setValueAtTime(.85, t); g.gain.exponentialRampToValueAtTime(.0001, t + .22); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + .25); }
export function music(on, tension = 0) {
  tens = tension; if (!A || !on || !musicOn) { playing = false; return; } musLP.frequency.setTargetAtTime(tension > .5 ? 9000 : 1500, A.currentTime, .3); if (!playing) { playing = true; next = A.currentTime + .08; step = 0; }
  if (next < A.currentTime - .3) next = A.currentTime + .05;
  while (next < A.currentTime + .22) { const s = step % 16, bar = Math.floor(step / 16) % 4, c = CH[bar], t = next; if (s % 4 === 0) kick(t); if (s === 4 || s === 12) hit(t, .16, .34, 1700, 'bandpass'); if (s % 2 === 0 || tens > .5) hit(t, .035, s % 4 === 2 ? .17 : .08, 7000); if (s % 2 === 0) mus(hz(c[0] - 24 + (s === 14 ? 12 : 0)), t, .2, 'sawtooth', .34, 520); const ar = [0, 2, 1, 3, 2, 1, 3, 2]; if (tens > .3 || s % 2 === 0) mus(hz(c[ar[s % 8]] + 12), t, .16, 'square', .075, 2600); if (s === 0) c.forEach(n => mus(hz(n), t, SP * 16, 'sawtooth', .05, 900)); next += SP; step++; }
}
