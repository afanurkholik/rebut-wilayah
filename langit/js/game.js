// Inti permainan: terbang, soal di balon udara, duel, kamera, dan tingkat grafik otomatis.
import * as THREE from '../vendor/three.min.js';
import { buildWorld, U, setMood, cx, cxd, groundAt, L, MOODS } from './world.js';
import { makeJet, makeBalloon, makeMissile, glow, OPTC, TEAMC } from './models.js';
import { Particles, Ribbon, SMOKE, SPARK, SPLASH, GLOW } from './fx.js';
import { Post, TIERS } from './post.js';
import { SFX, engine, music, initAudio } from './audio.js';

/* ---- angka yang gampang diutak-atik ---- */
export const TUNE = {
  speed: 205,          // m/detik, maju otomatis
  side: 80, climb: 58, // kelincahan kanan-kiri dan naik-turun
  yMin: 9, yMax: 158, uMax: 98,
  flares: 3, flareBack: 9,
  balloonDist: 152, balloonU: [-66, -22, 22, 66],
  point: 100, fast: 50, streak: 10, foe: 15,
  heal: 18, crash: 28, missile: 24, respawn: 2.4
};
export const LEVELS = {
  santai: { n: 'Santai', foes: [1, 1], rate: 34, cd: [5, 7], dodge: 0, d: 'Musuh sedikit, fokus ke soal.' },
  normal: { n: 'Normal', foes: [1, 2], rate: 44, cd: [3.6, 5.2], dodge: .2, d: 'Seimbang antara soal dan duel.' },
  galak: { n: 'Galak', foes: [2, 3], rate: 54, cd: [2.8, 4], dodge: .4, d: 'Banyak misil, siapkan flare.' }
};
const S0 = L, R = Math.random, rs = () => R() * 2 - 1, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), ease = t => 1 - (1 - t) ** 3;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();

export class Game {
  constructor(canvas, ui) { this.cv = canvas; this.ui = ui; this.mode = null; this.input = { x: 0, y: 0, fire: false, flare: false, boost: false }; this.others = new Map(); this.origin = 0; this.T = 0; this.running = false; this.reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }

  async init(tick, quality) {
    const r = this.r = new THREE.WebGLRenderer({ canvas: this.cv, antialias: false, powerPreference: 'high-performance' }); r.autoClear = true; r.info.autoReset = false; r.toneMapping = THREE.NoToneMapping;
    const gl = r.getContext(), ex = gl.getExtension('WEBGL_debug_renderer_info'); this.gpu = ex ? String(gl.getParameter(ex.UNMASKED_RENDERER_WEBGL)) : '';
    this.setQuality(quality || 'auto', true);
    this.sc = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, .5, 5200);
    try { await Promise.race([Promise.all(['600 40px "Saira Extra Condensed"', '800 40px "Saira Extra Condensed"'].map(f => document.fonts.load(f))), new Promise(q => setTimeout(q, 2500))]); } catch (e) {}
    setMood(.4); this.W = await buildWorld(this.sc, r, this.Q, tick);
    this.post = new Post(r); this.P = new Particles(this.sc); this.sun = new THREE.DirectionalLight(0xffffff, .7); this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, .7); this.sc.add(this.sun, this.sun.target, this.hemi);
    this.pm = new THREE.PMREMGenerator(r); this.envT = -99; this.balls = [0, 1, 2, 3].map(i => { const b = makeBalloon(i); b.visible = false; this.sc.add(b); return b; }); this.rib = [new Ribbon(this.sc), new Ribbon(this.sc)];
    this.mis = []; this.foes = []; this.flames = []; this.jets = {}; this.fl = 0; this.W.updateSky(true); this.resize(); await tick(.95, 'Memanaskan mesin');
    // gambar semua model sekali di balik layar muat, supaya tidak tersendat saat pertama muncul
    { const tmp = [0, 1, 2, 3].map(t => this.jet(t)).concat(this.jet(0, true)), ms = [makeMissile(false), makeMissile(true)]; this.step(.016); const all = tmp.concat(ms, this.balls); ms.forEach(m => this.sc.add(m)); all.forEach((o, i) => { o.visible = true; o.position.copy(this.cam.position).addScaledVector(this.cam.getWorldDirection(new THREE.Vector3()), 60 + i * 5); }); this.draw(.016); this.draw(.016); tmp.forEach(j => this.drop(j)); ms.forEach(m => this.sc.remove(m)); this.balls.forEach(b => { b.visible = false; }); this.skyAll = true; }
    await tick(1, 'Siap terbang');
    this.last = performance.now(); this.ft = []; this.running = true; if (!this.manual) requestAnimationFrame(t => this.loop(t));
  }
  setQuality(q, first) {
    this.qSet = q; let t = q; if (q === 'auto') { const g = this.gpu || ''; t = /swiftshader|llvmpipe|basic render|mali|adreno|powervr/i.test(g) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 700) ? 'hemat' : /nvidia|geforce|rtx|radeon rx|apple m\d|arc/i.test(g) ? 'tinggi' : 'sedang'; }
    this.tier = t; this.Q = Object.assign(this.Q || {}, TIERS[t]); if (!first) { this.post.scale = 1; this.resize(); } this.ft = [];
  }
  // geser gambar ke bawah (bagian dari tinggi layar) supaya balon tidak tertutup soal di HP
  shiftView(k) { const c = this.cam, o = Math.round(k * this.vh); if ((this.vOff || 0) === o && this.vKey === this.vw + 'x' + this.vh) return; this.vOff = o; this.vKey = this.vw + 'x' + this.vh; if (o) c.setViewOffset(this.vw, this.vh, 0, -o, this.vw, this.vh); else c.clearViewOffset(); }
  resize() { const w = Math.max(2, this.cv.clientWidth), h = Math.max(2, this.cv.clientHeight); this.vw = w; this.vh = h; this.cam.aspect = w / h; this.port = w / h < .8; this.post.size(w, h, this.Q); this.cam.updateProjectionMatrix(); }
  jet(team, enemy) { const k = enemy ? 'e' : team, pool = this.jets[k] || (this.jets[k] = []); let j = pool.find(x => !x.userData.used); if (!j) { j = makeJet(team, enemy); this.sc.add(j); pool.push(j); } j.userData.used = true; j.visible = true; return j; }
  drop(j) { if (j) { j.userData.used = false; j.visible = false; } }

  /* ---------- mulai / selesai ---------- */
  // o: { mode:'menu'|'play'|'spec', now():detik sejak mulai, dur, qs, team, lv, gap, qtime }
  start(o) {
    this.stop(); this.o = o; this.mode = o.mode; this.T = o.now ? o.now() : 0; this.over = false; this.frozen = false; this.cut = true;
    if (o.mode === 'play') { this.me = { u: 0, y: 70, vu: 0, vy: 0, lead: 0, boost: 0, arm: 100, fl: TUNE.flares, flT: 0, inv: 2, dead: 0, cd: 0, shake: 0, jet: this.jet(o.team), ax: 0, ay: 0 };
      this.st = { score: 0, ok: 0, ans: 0, kills: 0, streak: 0, best: 0, down: 0 }; this.queue = shuffle(o.qs.map((_, i) => i)); this.phase = 'wait'; this.pt = 0; this.q = null; this.cu = 0; this.cy = 70; }
    if (o.mode === 'menu') { this.menu = [0, 1, 2].map(i => ({ j: this.jet([1, 0, 2][i]), i })); }
    this.shot = null; this.rib.forEach(r => r.clear());
  }
  stop() { this.shiftView(0); if (this.me) this.drop(this.me.jet); this.me = null; (this.menu || []).forEach(m => this.drop(m.j)); this.menu = null; this.others.forEach(x => { this.drop(x.jet); if (x.tag) x.tag.remove(); }); this.others.clear(); (this.foes || []).forEach(f => this.drop(f.jet)); this.foes = []; (this.mis || []).forEach(m => this.sc.remove(m.g)); this.mis = []; this.flames = []; (this.balls || []).forEach(b => { b.visible = false; }); this.q = null; this.mode = null; engine(false); music(false); if (this.post) this.post.hurt = 0; this.ui.labels(null); this.ui.lock(null); this.ui.warn(null); }
  setOther(id, p) { let x = this.others.get(id); if (!p) { if (x) { this.drop(x.jet); if (x.tag) x.tag.remove(); this.others.delete(id); } return; } if (!x) { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; x = { u: p.u || 0, y: p.y || 70, vu: 0, lead: 0, h, slot: this.others.size }; this.others.set(id, x); } Object.assign(x, { n: p.n, t: p.t, tu: p.u, ty: p.y, tl: p.lead || 0, dead: p.dead, on: true }); }
  pop(id) { const x = this.others.get(id); if (x && x.jet && x.jet.visible) this.P.confetti(x.jet.position, -TUNE.speed * .9, [[1, .85, .3], [1, 1, .9]]); }

  at(s, u, y, out) { return out.set(cx(s) + u, y, -(s - this.origin)); }
  flash(p, r, g, b, k = 60) { const i = this.fl = (this.fl + 1) % 3; U.uFlP.value[i].set(p.x, p.y, p.z, k); U.uFlC.value[i].set(r, g, b); }

  /* ---------- putaran utama ---------- */
  loop(now) { if (!this.running) return; const dt = Math.min(.05, Math.max(.001, (now - this.last) / 1000)); const raw = now - this.last; this.last = now; if (!document.hidden) { this.step(dt); this.draw(dt); this.adapt(raw); } requestAnimationFrame(t => this.loop(t)); }
  adapt(ms) { // turunkan grafik kalau di bawah ~52 fps
    if (this.qSet !== 'auto' || ms > 250) return; const f = this.ft; f.push(ms); if (f.length < 100) return; f.sort((a, b) => a - b); const med = f[50]; this.ft = [];
    if (med > 19.2) { if (this.post.scale > .72) { this.post.scale -= med > 36 ? .28 : .1; } else if (this.tier === 'tinggi') { this.tier = 'sedang'; Object.assign(this.Q, TIERS.sedang); this.post.scale = 1; } else if (this.tier === 'sedang') { this.tier = 'hemat'; Object.assign(this.Q, TIERS.hemat); this.post.scale = 1; } else if (this.post.scale > .55) this.post.scale -= .12; else return; this.post.scale = Math.max(.5, this.post.scale); this.resize(); }
  }
  step(dt) {
    if (this.paused) { this.dtf = 0; return; }
    const o = this.o || {}; this.T += dt; if (o.now) { const d = o.now() - this.T; this.T = Math.abs(d) > .4 ? o.now() : this.T + d * Math.min(1, dt * 2); }
    U.uTime.value += dt; if (U.uTime.value > 3000) U.uTime.value = 0; const t = U.uTime.value; this.dtf = dt;
    const s = this.s = S0 + 2300 + TUNE.speed * Math.max(-12, this.T), or = Math.floor((s - 200) / L) * L; if (or !== this.origin) { const dz = or - this.origin; this.origin = or; this.P.shift(dz); this.rib.forEach(r => r.shift(dz)); U.uFlC.value.forEach(c => c.set(0, 0, 0)); this.cut = true; if (this.camS) this.cam.position.z += dz; }
    setMood(this.mode === 'menu' ? .55 : clamp((this.T / (o.dur || 300)) * 4 + (o.mood0 || 0), 0, 4));
    U.uFlC.value.forEach(c => c.multiplyScalar(Math.exp(-dt * 5)));
    if (this.mode === 'play') this.play(dt, t); else if (this.mode === 'spec') this.spec(dt, t); else this.menuCam(dt, t);
    if (this.mode) { this.stepOthers(dt, t); this.stepMissiles(dt, t); }
    this.cam.updateMatrixWorld(); this.P.flush();
  }

  /* ---------- pemain ---------- */
  play(dt, t) {
    const m = this.me, o = this.o, I = this.input, live = !this.over && !m.dead && this.T > -3.2, j = m.jet; const s = this.s + m.lead;
    // kendali
    const ax = live ? clamp(I.x, -1, 1) : 0, ay = live ? clamp(I.y, -1, 1) : 0; m.vu = damp(m.vu, ax * TUNE.side, ax ? 4.6 : 3.2, dt); m.vy = damp(m.vy, ay * TUNE.climb, ay ? 4.6 : 3.4, dt); m.boost = damp(m.boost, live && I.boost ? 1 : 0, 3, dt); m.lead = damp(m.lead, m.boost * 26, 2, dt);
    // dinding: didorong halus ke tengah, menabrak kalau tetap memaksa
    const lim = TUNE.uMax, over = Math.abs(m.u) - (lim - 20); if (over > 0) m.vu -= Math.sign(m.u) * over * 13 * dt * 3;
    m.u = clamp(m.u + m.vu * dt, -lim - 16, lim + 16); m.y = clamp(m.y + m.vy * dt, TUNE.yMin, TUNE.yMax); if (m.y <= TUNE.yMin + .01 && m.vy < 0) m.vy = 0; if (m.y >= TUNE.yMax && m.vy > 0) m.vy = 0;
    const g = Math.max(groundAt(m.u, s), groundAt(m.u, s + 26) - 6); if (m.y < g + 4 && !m.dead) { if (m.inv <= 0 && live) this.damage(TUNE.crash, 'tebing'); m.inv = Math.max(m.inv, 1.2); m.vu = -Math.sign(m.u) * 60; m.y = g + 5; }
    m.inv = Math.max(0, m.inv - dt); m.cd = Math.max(0, m.cd - dt); if (m.fl < TUNE.flares && (m.flT += dt) > TUNE.flareBack) { m.fl++; m.flT = 0; }
    if (m.dead) { m.dead -= dt; if (m.dead <= 0) { m.dead = 0; m.arm = 100; m.inv = 2.5; m.u = 0; m.y = 80; m.vu = m.vy = 0; this.ui.toast('Jet pengganti siap. Lanjut!'); } }
    // posisi jet
    const th = Math.atan(cxd(s)) ; this.at(s, m.u, m.y, j.position); j.rotation.set(m.vy * .0072, -th - m.vu * .0016, 0, 'YXZ'); const bank = -m.vu / TUNE.side * 1.02; j.userData.inner.rotation.z = damp(j.userData.inner.rotation.z, bank, 7, dt); j.userData.inner.position.y = Math.sin(t * 1.7) * .18; j.userData.flame(t, .28 + m.boost * .72); j.visible = !m.dead && !(m.inv > 0 && this.T > 0 && (t * 11 % 1) < .35);
    // jejak dan cipratan
    const hard = Math.min(1, Math.abs(m.vu) / 60) * .5 + m.boost * .25; [-1, 1].forEach((sd, i) => { v1.set(6.2 * sd, -.1, 4.6).applyEuler(j.userData.inner.rotation).applyEuler(j.rotation).add(j.position); this.rib[i].push(v1, m.dead ? 0 : hard, this.cam.position); });
    if (m.y < 20 && !m.dead && g < 0) { const k = 1 - (m.y - 9) / 11; for (let i = 0; i < 3; i++) this.P.put(SPLASH, j.position.x + rs() * 5, 0, j.position.z + 8 + R() * 6, rs() * 9, 6 + R() * 13 * k, -60, .7 + R() * .5, .7, 3.2, [1, 1, 1], .5 * k, .8, 26); }
    if (m.arm < 40 && !m.dead && R() < dt * 26) this.P.put(SMOKE, j.position.x, j.position.y, j.position.z + 8, rs() * 3, 3, -120, .9, 1, 4.5, [.12, .11, .1], .6, 1.4, 0);
    // kamera
    const c = this.cam, sh = this.reduce ? 0 : m.shake; m.shake = Math.max(0, m.shake - dt * 1.9); const cs = s - 31 - m.boost * 5; this.cu = damp(this.cu, m.u * .86, 5.5, dt); this.cy = damp(this.cy, m.y, 7.5, dt);
    c.position.set(cx(cs) + this.cu + rs() * sh * .9, this.cy + 9.5 + rs() * sh * .9, -(cs - this.origin)); const gc = groundAt(this.cu, cs); if (c.position.y < gc + 4) c.position.y = gc + 4; v1.set(cx(s + 95) + this.cu * .95 + m.vu * .06, this.cy * .84 + 13, -(s + 95 - this.origin)); c.up.set(Math.sin(-m.vu * .0011), 1, 0); c.lookAt(v1); const fov = (this.port ? 72 : 57) + m.boost * 9; if (Math.abs(c.fov - fov) > .05) { c.fov = fov; c.updateProjectionMatrix(); }
    if (this.touch) { this.vk = damp(this.vk == null ? .1 : this.vk, clamp((this.hudB || .33) + .10 - (this.port ? .39 : .34), .05, .2), 3, dt); this.shiftView(this.vk); } this.camS = cs; U.uJet.value.set(j.position.x, j.position.y, j.position.z, 1); c.updateMatrixWorld();
    this.post.hurt = damp(this.post.hurt, m.dead ? .8 : m.arm < 30 ? .35 : 0, 2.4, dt);
    // tahap permainan
    if (this.T >= (o.dur || 1e9) && !this.over) { this.over = true; this.clearQ(); this.foes.forEach(f => { f.leave = 1; }); this.ui.end(this.st); }
    if (!this.over && this.T >= 0) this.phases(dt, t);
    this.stepBalls(dt, t); this.stepFoes(dt, t); this.aim(dt); if (live && this.T > 0) { if (I.fire) this.fire(); if (I.flare) { I.flare = false; this.flare(); } }
    engine(!this.over && !m.dead, .35 + m.boost * .65, m.vu / TUNE.side); music(this.T > -4 && !this.over, this.phase === 'duel' ? 1 : .35);
    this.ui.hud(this);
  }
  phases(dt) {
    this.pt += dt; const o = this.o;
    if (this.phase === 'wait') { if (this.pt > 1.2) this.ask(); }
    else if (this.phase === 'ask') { const q = this.q; if (this.pt > 1.1) q.left -= dt; const n = Math.ceil(q.left); if (n <= 5 && n !== q.tk && n > 0) { q.tk = n; SFX.tick(); } if (q.left <= 0) this.answer(-1); }
    else if (this.phase === 'after') { if (this.pt > (this.q && this.q.ok ? 1.5 : 3)) { this.clearQ(); if (o.gap > 0 && o.dur - this.T > 8) { this.phase = 'duel'; this.pt = 0; this.wave(); } else { this.phase = 'wait'; this.pt = .6; } } }
    else if (this.phase === 'duel') { const none = this.foes.every(f => f.leave || f.hp <= 0); if (this.pt > o.gap || (none && this.pt > 1.2)) { this.foes.forEach(f => { f.leave = 1; }); this.phase = 'wait'; this.pt = .2; } }
  }

  /* ---------- soal ---------- */
  ask() {
    if (!this.queue.length) this.queue = shuffle(this.o.qs.map((_, i) => i)); let i = this.queue.shift(); const it = this.o.qs[i], ord = shuffle(it.o.map((_, k) => k)); this.phase = 'ask'; this.pt = 0;
    this.q = { i, it, ord, n: ord.length, left: this.o.qtime || 20, full: this.o.qtime || 20, pick: -1, correct: ord.indexOf(it.c), b: ord.map((_, k) => ({ gone: 0, up: 0 })) };
    SFX.ask(); this.ui.question(this.q);
  }
  slot(k, n) { const U4 = this.port ? [-46, -15.5, 15.5, 46] : TUNE.balloonU; return n === 4 ? [U4[k], k % 2 ? 10 : -9] : n === 3 ? [[-46, 0, 46][k], k % 2 ? 9 : -7] : [[-34, 34][k], 0]; }
  stepBalls(dt, t) {
    const q = this.q; if (!q) return; const D = lerp(980, TUNE.balloonDist, ease(clamp(this.pt / 1.25, 0, 1))), done = this.phase === 'after'; const d = done ? TUNE.balloonDist : D; let L4 = [];
    for (let k = 0; k < q.n; k++) {
      const b = q.b[k], g = this.balls[k], [su, sy] = this.slot(k, q.n); if (done && !b.gone && !(k === q.correct && !q.ok)) b.up += dt * (30 + b.up * 2.4); b.u = su + Math.sin(t * .55 + k * 1.9) * 2.4; b.y = 82 + sy + Math.sin(t * .9 + k * 2.3) * 1.8 + b.up; b.s = this.s + d + (this.port ? 8 : 0); g.visible = !b.gone && b.up < 240;
      this.at(b.s, b.u, b.y, g.position); g.rotation.set(0, Math.atan2(this.cam.position.x - g.position.x, this.cam.position.z - g.position.z), Math.sin(t * .8 + k) * .035); const hot = this.tg && this.tg.k === k && this.tg.type === 'b'; const sc = damp(g.scale.x, (done && k === q.correct ? 1.22 : hot ? 1.13 : 1) * (this.port ? .92 : 1), 9, dt); g.scale.setScalar(sc);
      g.userData.mat.emissiveIntensity = (done && k === q.correct ? .75 : hot ? .5 : .30) + clamp(1.2 - U.uSunCol.value.y / 2.6, 0, .5); g.userData.fire.material.opacity = .7 + Math.sin(t * 20 + k * 9) * .3; v1.copy(g.position); v1.y -= 21 * sc; v1.project(this.cam); L4.push({ k, x: (v1.x * .5 + .5) * this.vw, y: (-v1.y * .5 + .5) * this.vh, on: g.visible && this.pt > (done ? 0 : .75) && b.up < 60 && v1.z < 1, hot, st: done ? (k === q.correct ? 'ok' : k === q.pick ? 'no' : 'dim') : '' });
    }
    this.ui.labels(L4);
  }
  answer(k) {
    const q = this.q, st = this.st, m = this.me; if (!q || this.phase !== 'ask') return; this.phase = 'after'; this.pt = 0; q.pick = k; q.ok = k === q.correct; st.ans++; let gain = 0;
    if (q.ok) { st.ok++; st.streak++; st.best = Math.max(st.best, st.streak); gain = TUNE.point + Math.round(TUNE.fast * clamp(q.left / q.full, 0, 1)) + Math.min(5, st.streak - 1) * TUNE.streak; st.score += gain; m.arm = Math.min(100, m.arm + TUNE.heal); SFX.ok(st.streak); }
    else { st.streak = 0; SFX.no(); this.queue.splice(Math.min(3, this.queue.length), 0, q.i); }
    if (k >= 0) { const b = q.b[k], p = this.balls[k].position; b.gone = 1; const col = OPTC[k].map(h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }); if (q.ok) { this.P.boom(p, -TUNE.speed * .86, .8); this.P.confetti(p, -TUNE.speed * .9, col.concat([[1, .8, .25]])); this.flash(p, 9, 6, 2.5, 80); m.shake = .5; } else { this.P.boom(p, -TUNE.speed * .86, 1.05); this.flash(p, 8, 3, 1, 70); m.shake = .7; this.foeMissile({ s: b.s, u: b.u, y: b.y }, 2.5); } SFX.boom(.8, clamp(b.u / 80, -1, 1)); }
    this.ui.answered(q, gain, st); this.ui.log({ q: q.i, ok: q.ok, ch: k < 0 ? -1 : q.ord[k] });
  }
  clearQ() { this.q = null; this.balls.forEach(b => { b.visible = false; b.scale.setScalar(1); }); this.ui.question(null); this.ui.labels(null); }

  /* ---------- bidik dan tembak ---------- */
  aim() {
    const m = this.me, c = this.cam; let best = null, bd = 9; const ask = this.phase === 'ask' && this.pt > .8; const D = ask ? TUNE.balloonDist : 170; this.at(this.s + D, m.u + m.vu * .34, m.y + m.vy * .34 + 4, v2).project(c); const ax = v2.x * c.aspect, ay = v2.y; this.cross = [(v2.x * .5 + .5) * this.vw, (-v2.y * .5 + .5) * this.vh];
    const test = (p, o, lim) => { v1.copy(p).project(c); if (v1.z > 1) return; let d = Math.hypot(v1.x * c.aspect - ax, (v1.y - ay) * .62); if (this.tg && this.tg.o === o.o) d *= .78; if (d < lim && d < bd) { bd = d; best = o; best.x = (v1.x * .5 + .5) * this.vw; best.y = (-v1.y * .5 + .5) * this.vh; } };
    if (!m.dead && !this.over && this.T > 0) { if (ask) this.q.b.forEach((b, k) => { if (!b.gone) test(this.balls[k].position, { type: 'b', k, o: b }, .62); }); else this.foes.forEach(f => { if (f.hp > 0 && !f.leave && f.D < 330) test(f.jet.position, { type: 'f', o: f }, .30); }); }
    if (best && (!this.tg || this.tg.o !== best.o)) SFX.lock(); this.tg = best; this.ui.lock(best, this.cross, !m.dead && !this.over && this.T > 0);
  }
  tap(x, y) { // sentuh balon langsung (HP)
    if (this.phase !== 'ask' || this.pt < .8) return false; let b = null, bd = 80; this.q.b.forEach((_, k) => { v1.copy(this.balls[k].position); v1.y -= 5; v1.project(this.cam); const d = Math.hypot((v1.x * .5 + .5) * this.vw - x, (-v1.y * .5 + .5) * this.vh - y); if (d < bd) { bd = d; b = k; } }); if (b == null) return false; this.tg = { type: 'b', k: b, o: this.q.b[b] }; this.fire(); return true;
  }
  choose(k) { // sentuh kotak jawaban (HP)
    if (this.phase !== 'ask' || this.pt < .8 || !this.q || k >= this.q.n || !this.me || this.me.dead) return; this.tg = { type: 'b', k, o: this.q.b[k] }; this.me.cd = 0; this.fire();
  }
  fire() {
    const m = this.me; if (m.cd > 0 || m.dead) return; if (this.phase === 'ask' && (this.pt < .8 || this.mis.some(x => x.k != null))) return; m.cd = this.tg ? .5 : .8; const tg = this.tg, side = this.side = -(this.side || 1), g = makeMissile(false); this.sc.add(g); SFX.shoot(); const s0 = { s: this.s + m.lead + 2, u: m.u + side * 4, y: m.y - 1 };
    this.mis.push({ g, t: 0, dur: tg ? (tg.type === 'b' ? .62 : .75) : .9, a: s0, rel: this.s, c: { u: m.u + side * 13 + m.vu * .22, y: m.y + m.vy * .2 + 3 }, tg, k: tg && tg.type === 'b' ? tg.k : null, free: tg ? null : { s: 330, u: m.u + m.vu * .7, y: m.y + m.vy * .7 }, last: null });
    if (tg && tg.type === 'f' && R() < LEVELS[this.o.lv].dodge) { tg.o.dodge = 1; this.mis[this.mis.length - 1].miss = [rs() * 30, 22 + R() * 16]; for (let i = 0; i < 7; i++) this.P.put(SPARK, tg.o.jet.position.x, tg.o.jet.position.y, tg.o.jet.position.z, rs() * 30, -10 - R() * 20, -TUNE.speed + 40, 1.1, .7, .2, [7, 4, 1.4], 2.2, .8, 22); }
  }
  flare() { const m = this.me; if (m.fl <= 0 || m.dead) { this.ui.toast('Flare habis, tunggu terisi.'); return; } m.fl--; SFX.flare(); const p = m.jet.position; for (let i = 0; i < 22; i++) { const a = (i / 21 - .5) * 2.6; this.P.put(SPARK, p.x, p.y - 1, p.z + 5, Math.sin(a) * 46, -8 - R() * 16, -TUNE.speed + 60 + R() * 30, 1.2 + R() * .5, .75, .2, [8, 5, 1.8], 2.6, .9, 24); this.P.put(SMOKE, p.x, p.y - 1, p.z + 5, Math.sin(a) * 40, -6 - R() * 12, -TUNE.speed + 60, 1.6, .5, 4, [.5, .48, .45], .4, 1, 6); } this.flash(p, 5, 3.4, 1.4, 50); let n = 0; this.mis.forEach(x => { if (x.foe && !x.lost) { x.lost = [rs() * 60, -30 - R() * 20]; n++; } }); if (n) { this.ui.toast('Misil terkecoh!'); this.st.score += 5; } }
  foeMissile(from, dur) { const m = this.me; if (!m || m.dead || this.over) return; const g = makeMissile(true); this.sc.add(g); this.mis.push({ foe: 1, g, t: 0, dur: dur || 2.3, a: { s: from.s, u: from.u, y: from.y }, rel: this.s, aim: { u: m.u, y: m.y }, c: { u: from.u * .8 + rs() * 30, y: from.y + 26 }, bp: 0 }); }
  damage(n, why) { const m = this.me; if (m.dead || this.over) return; m.arm -= n; m.shake = 1; m.inv = Math.max(m.inv, .9); this.post.hurt = 1; SFX.hurt(); const p = m.jet.position; for (let i = 0; i < 16; i++) this.P.put(SPARK, p.x, p.y, p.z, rs() * 40, rs() * 30 + 8, -TUNE.speed + rs() * 40, .7, .25, .06, [7, 3, .8], 2, 1, 22); this.ui.hurt(why); if (m.arm <= 0) { m.arm = 0; m.dead = TUNE.respawn; this.st.down++; this.st.streak = 0; this.P.boom(p, -TUNE.speed * .8, .75); this.flash(p, 6, 3, 1.2, 50); SFX.boom(1); this.ui.toast('Jet jatuh! Pilot selamat, jet pengganti datang.'); this.mis.forEach(x => { if (x.foe) x.lost = x.lost || [40, -20]; }); } }

  stepMissiles(dt, t) {
    let warn = 0, wu = 0; for (let i = this.mis.length - 1; i >= 0; i--) {
      const x = this.mis[i], m = this.me; x.t += dt; const k = clamp(x.t / x.dur, 0, 1), base = this.s - x.rel; let es, eu, ey;
      if (x.foe) { if (!m) { this.sc.remove(x.g); this.mis.splice(i, 1); continue; } const rt = LEVELS[this.o.lv].rate * dt; if (!x.lost) { x.aim.u += clamp(m.u - x.aim.u, -rt, rt); x.aim.y += clamp(m.y - x.aim.y, -rt, rt); } else { x.aim.u += x.lost[0] * dt; x.aim.y += x.lost[1] * dt; } es = this.s + m.lead; eu = x.aim.u; ey = x.aim.y; if (!x.lost && !m.dead) { warn = Math.max(warn, .2 + k * .8); wu = x.aim.u - m.u; x.bp += dt; const iv = lerp(.38, .09, k); if (x.bp > iv) { x.bp = 0; SFX.alarm(k); } } }
      else if (x.tg) { const o = x.tg.o; if (x.tg.type === 'b') { es = this.s + TUNE.balloonDist; eu = o.u != null ? o.u : 0; ey = (o.y || 80) - 2; } else { es = this.s + o.D; eu = o.u; ey = o.y; if (x.miss) { eu += x.miss[0] * k; ey += x.miss[1] * k; } } }
      else { es = this.s + x.free.s; eu = x.free.u; ey = x.free.y; }
      const e = x.foe ? k : k * k * (1.6 - .6 * k), a = 1 - e, s = a * a * (x.a.s + base) + 2 * a * e * lerp(x.a.s + base, es, .5) + e * e * es, u = a * a * x.a.u + 2 * a * e * x.c.u + e * e * eu, y = a * a * x.a.y + 2 * a * e * x.c.y + e * e * ey; this.at(s, u, y, v1); if (x.last) { const dx = v1.x - x.last.x, dy = v1.y - x.last.y, dz = v1.z - x.last.z; v2.set(v1.x - dx, v1.y - dy, v1.z - dz + (x.foe ? 0 : 0)); x.g.position.copy(v1); if (x.foe) x.g.lookAt(v2.set(v1.x - (this.cam.position.x - v1.x), v1.y - (this.cam.position.y - v1.y), v1.z - (this.cam.position.z - v1.z))); else x.g.lookAt(v2); const n = Math.min(6, Math.ceil(Math.hypot(dx, dy, dz) / 4)); for (let q = 0; q < n; q++) { const f = q / n; this.P.put(SMOKE, x.last.x + dx * f + rs() * .3, x.last.y + dy * f + rs() * .3, x.last.z + dz * f, rs() * 2, rs() * 2, -TUNE.speed * .55, .75 + R() * .5, .45, x.foe ? 2.6 : 2.1, x.foe ? [.55, .42, .38] : [.95, .93, .9], .55, 1.2, 0); } } x.last = { x: v1.x, y: v1.y, z: v1.z };
      if (k >= 1) { this.sc.remove(x.g); this.mis.splice(i, 1); if (x.foe) { const hit = m && !m.dead && !x.lost && Math.hypot(m.u - eu, m.y - ey) < 7.5; if (hit && m.inv <= 0) { this.P.boom(v1, -TUNE.speed * .8, .6); this.flash(v1, 8, 4, 1.4); SFX.boom(.7); this.damage(TUNE.missile, 'misil'); } else { SFX.whoosh(clamp((eu - (m ? m.u : 0)) / 20, -1, 1)); this.ui.dodge && !x.lost && m && !m.dead && this.ui.dodge(); if (groundAt(eu, s) < 0) this.P.splash(v1, -TUNE.speed * .85, .55); } }
        else if (x.tg && x.tg.type === 'b') this.answer(x.k); else if (x.tg && !x.miss && x.tg.o.hp > 0) this.kill(x.tg.o); else if (x.miss) this.P.boom(v1, -TUNE.speed * .8, .4); }
    } this.ui.warn(warn ? { k: warn, u: wu } : null);
  }

  /* ---------- musuh ---------- */
  wave() { const [a, b] = LEVELS[this.o.lv].foes, n = a + Math.floor(R() * (b - a + 1)); for (let i = 0; i < n; i++) this.foes.push({ jet: this.jet(0, true), D: 1000 + i * 90, tD: 128 + i * 26, u: rs() * 60, y: 85, ph: R() * 6, hp: 1, cd: 1.6 + i * 1.2 + R(), w: .8 + R() * .5, side: i % 2 ? 1 : -1 }); this.ui.toast(n > 1 ? `${n} jet musuh datang!` : 'Jet musuh datang!'); }
  stepFoes(dt, t) {
    for (let i = this.foes.length - 1; i >= 0; i--) { const f = this.foes[i], j = f.jet; if (f.hp <= 0) { f.fall = (f.fall || 0) + dt; f.vy = (f.vy || 0) - 45 * dt; f.y += f.vy * dt; f.D += 6 * dt; f.roll = (f.roll || 0) + dt * 5; this.at(this.s + f.D, f.u, f.y, j.position); j.userData.inner.rotation.z = f.roll; if (R() < dt * 40) this.P.put(SMOKE, j.position.x, j.position.y, j.position.z, rs() * 4, 4, -130, 1.3, 2, 8, [.09, .085, .08], .8, 1.2, 0); if (f.y < Math.max(0, groundAt(f.u, this.s + f.D))) { this.P.boom(j.position, -90, .8); if (groundAt(f.u, this.s + f.D) < 0) this.P.splash(j.position, -90, 1.5); SFX.boom(.6); this.drop(j); this.foes.splice(i, 1); } continue; }
      f.D = f.leave ? f.D + (f.lv = (f.lv || 60) + 260 * dt) * dt : damp(f.D, f.tD, 1.9, dt); const pu = f.u; f.dv = damp(f.dv || 0, f.dodge ? 1 : 0, 3, dt); if (f.dodge && f.dv > .9) f.dodge = 0; f.u = damp(f.u, f.side * 14 + Math.sin(t * f.w + f.ph) * 52, 2.2, dt); f.y = damp(f.y, 86 + Math.sin(t * f.w * 1.3 + f.ph * 2) * 20 + (f.leave ? 60 : 0), 2, dt); j.scale.setScalar(1.55); this.at(this.s + f.D, f.u, f.y, j.position); j.rotation.set(0, -Math.atan(cxd(this.s + f.D)), 0); j.userData.inner.rotation.z = clamp(-(f.u - pu) / dt / 50, -1.2, 1.2); j.userData.flame(t, f.leave ? 1 : .5);
      if (!f.leave && f.D < 230 && (f.cd -= dt) <= 0) { const [a, b] = LEVELS[this.o.lv].cd; f.cd = a + R() * (b - a); this.foeMissile({ s: this.s + f.D, u: f.u, y: f.y }); }
      if (f.leave && f.D > 1500) { this.drop(j); this.foes.splice(i, 1); } }
  }
  kill(f) { f.hp = 0; f.vy = 8; const st = this.st; st.kills++; st.score += TUNE.foe; this.P.boom(f.jet.position, -TUNE.speed * .85, .95); this.flash(f.jet.position, 9, 4.5, 1.6, 80); SFX.boom(1, clamp(f.u / 80, -1, 1)); this.me.shake = .55; this.ui.kill(TUNE.foe); }

  /* ---------- pemain lain ---------- */
  stepOthers(dt, t) {
    const spec = this.mode === 'spec'; let n = 0; this.others.forEach(x => {
      x.u = damp(x.u, x.tu || 0, 4, dt); x.y = damp(x.y, x.ty || 70, 4, dt); x.lead = damp(x.lead, x.tl || 0, 3, dt); const vis = !x.dead && this.T > -9 && (spec || n < 6); if (vis && !x.jet) x.jet = this.jet(x.t || 0); if (!vis) { if (x.jet) { this.drop(x.jet); x.jet = null; } if (x.tag) x.tag.style.display = 'none'; return; } const i = n++;
      // saat main: teman terbang di sisi kiri kanan supaya tidak menutupi balon. saat ditonton guru: formasi lebar
      let u, s, y; if (spec) { s = this.s + ((x.h % 1000) / 1000 - .5) * 150 + x.lead; u = x.u * .95 + ((x.h >> 10) % 100 / 100 - .5) * 24; y = x.y + ((x.h >> 4) % 100 / 100 - .5) * 14; } else { const sd = i % 2 ? 1 : -1; s = this.s + 34 + i * 17 + x.lead * .5; u = sd * (74 + (i >> 1) * 5) + x.u * .22; y = 50 + (i >> 1) * 13 + (x.y - 75) * .4; y = Math.max(y, groundAt(u, s) + 12); }
      const vu = (u - (x.pu == null ? u : x.pu)) / dt; x.pu = u; x.bank = damp(x.bank || 0, clamp(-vu / 60, -1.1, 1.1), 5, dt); this.at(s, u, y, x.jet.position); x.S = s; x.U = u; x.Y = y; x.jet.rotation.set(0, -Math.atan(cxd(s)), 0); x.jet.userData.inner.rotation.z = x.bank; x.jet.userData.flame(t, .4 + x.lead / 60);
      v1.copy(x.jet.position); v1.y += 4.5; const dist = v1.distanceTo(this.cam.position); v1.project(this.cam); if (!x.tag) x.tag = this.ui.tag(x.n, x.t); const on = v1.z < 1 && Math.abs(v1.x) < 1.05 && Math.abs(v1.y) < 1 && dist < (spec ? 330 : 200); x.tag.style.display = on ? '' : 'none'; if (on) { x.tag.style.transform = `translate(${((v1.x * .5 + .5) * this.vw).toFixed(1)}px,${((-v1.y * .5 + .5) * this.vh).toFixed(1)}px) translate(-50%,-100%)`; x.tag.style.opacity = spec ? clamp(1.5 - dist / 260, .25, 1) : .85; }
    });
  }

  /* ---------- kamera tontonan guru dan menu ---------- */
  spec(dt, t) {
    const list = [...this.others.values()].filter(x => x.jet); let sh = this.shot; if (!sh || (sh.t -= dt) <= 0 || (sh.x && !sh.x.jet)) { const x = list[Math.floor(R() * list.length)], k = Math.floor(R() * 4); sh = this.shot = { x, k, t: 7 + R() * 3, sd: R() < .5 ? -1 : 1 }; this.cut = true; this.snap = 1; }
    const x = sh.x, S = x ? x.S : this.s, u = x ? x.U : 0, y = x ? x.Y : 78, k = sh.k, a = t * .1; let cs, cu, cyy, ls, lu, ly; if (k === 0) { cs = S - 34; cu = u * .9 + sh.sd * 5; cyy = y + 10; ls = S + 60; lu = u * .9; ly = y; } else if (k === 1) { cs = S + 44; cu = u + sh.sd * 20; cyy = y + 5; ls = S - 30; lu = u; ly = y - 2; } else if (k === 2) { cs = S - 8; cu = u + sh.sd * (30 + Math.sin(a) * 6); cyy = y + 3; ls = S + 14; lu = u; ly = y; } else { cs = this.s - 125; cu = sh.sd * 30; cyy = 128; ls = this.s + 60; lu = 0; ly = 74; }
    const f = this.snap ? 1 : 1 - Math.exp(-dt * 4), q = this.sp || (this.sp = { cs, cu, cyy, ls, lu, ly }), b = this.s; [['cs', cs - b], ['cu', cu], ['cyy', cyy], ['ls', ls - b], ['lu', lu], ['ly', ly]].forEach(([n, v]) => { q[n] = this.snap ? v : lerp(q[n], v, f); }); this.snap = 0; const C = b + q.cs; q.cu = clamp(q.cu, -100, 100); const gc = Math.max(3, groundAt(q.cu, C) + 5); this.cam.position.set(cx(C) + q.cu, Math.max(gc, q.cyy), -(C - this.origin)); this.cam.up.set(0, 1, 0); this.at(b + q.ls, q.lu, q.ly, v2); this.cam.lookAt(v2); if (this.cam.fov !== 55) { this.cam.fov = 55; this.cam.updateProjectionMatrix(); } this.camS = C; U.uJet.value.w = 0; U.uJet.value.set(0, -999, 0, 0); music(false);
  }
  menuCam(dt, t) {
    const s = this.s; (this.menu || []).forEach(({ j, i }) => { const S = s + [0, -26, 22][i] + Math.sin(t * .3 + i) * 4, u = [16, 44, 52][i] + Math.sin(t * .42 + i * 2) * 7, y = [62, 74, 56][i] + Math.sin(t * .55 + i) * 4; this.at(S, u, y, j.position); j.rotation.set(0, -Math.atan(cxd(S)), 0); j.userData.inner.rotation.z = Math.cos(t * .42 + i * 2) * -.32; j.userData.flame(t, .55); });
    const C = s - 52, cu = this.port ? 24 : -4 + Math.sin(t * .12) * 7; this.cam.position.set(cx(C) + cu, 74 + Math.sin(t * .17) * 6, -(C - this.origin)); this.cam.up.set(0, 1, 0); this.at(s + 70, this.port ? 26 : 4, 60, v2); this.cam.lookAt(v2); if (this.cam.fov !== 50) { this.cam.fov = 50; this.cam.updateProjectionMatrix(); } this.camS = C; const p = this.menu && this.menu[0].j.position; if (p) U.uJet.value.set(p.x, p.y, p.z, 1);
  }

  /* ---------- gambar ---------- */
  draw(dt) {
    const c = U.uSunCol.value, W = this.W; if (this.camS == null) return; this.sun.color.setRGB(c.x, c.y, c.z); this.sun.position.copy(this.cam.position).addScaledVector(U.uSun.value, 100); this.sun.target.position.copy(this.cam.position); this.hemi.color.setRGB(...U.uAmbS.value); this.hemi.groundColor.setRGB(...U.uAmbG.value);
    W.updateSky(this.skyAll); this.skyAll = false; const t = U.uTime.value; if (Math.abs(t - this.envT) > 14) { this.envT = t; const es = new THREE.Scene(); es.add(W.dome); const rt = this.pm.fromScene(es, 0, 1, 100); this.sc.add(W.dome); this.sc.environment = rt.texture; if (this.envRT) this.envRT.dispose(); this.envRT = rt; }
    W.place(this.camS, this.origin, this.cam.position, this.mode === 'spec' ? 2900 : 160); if (this.cut) { this.post.cut(); this.cut = false; } this.r.info.reset(); this.post.render(this.sc, this.cam, dt);
  }
  get mood() { return MOODS[Math.round(clamp(this.T / ((this.o && this.o.dur) || 300) * 4, 0, 4))].n; }
  get kmh() { return Math.round(772 + (this.me ? this.me.boost * 190 + this.me.vy * -.7 + Math.sin(U.uTime.value * 3) * 3 : 0)); }
}
