// Jaringan: Firebase yang sama dengan Rebut Wilayah. ?mock = uji beberapa tab tanpa internet.
const FB_CONFIG = {
  apiKey: "AIzaSyDDwK1zBI5_AXInad1sGK8KJZhZT_a5xpE",
  authDomain: "rebut-wilayah.firebaseapp.com",
  databaseURL: "https://rebut-wilayah-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "rebut-wilayah",
  storageBucket: "rebut-wilayah.firebasestorage.app",
  messagingSenderId: "488962731384",
  appId: "1:488962731384:web:16de904cce290bfb926c8d"
};
const FB_VER = '10.12.2';
export function rid(n) { return Array.from(crypto.getRandomValues(new Uint8Array(n)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''); }
export const MOCK = new URLSearchParams(location.search).has('mock');
function firebaseNet() {
  let M, db, off = 0;
  return {
    async init() {
      const A = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`);
      M = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-database.js`);
      db = M.getDatabase(A.initializeApp(FB_CONFIG));
      M.onValue(M.ref(db, '.info/serverTimeOffset'), s => { off = s.val() || 0; });
    },
    now: () => Date.now() + off,
    async get(p) { const s = await M.get(M.ref(db, p)); return s.exists() ? s.val() : null; },
    set: (p, v) => M.set(M.ref(db, p), v),
    update: (p, o) => M.update(M.ref(db, p), o),
    remove: p => M.remove(M.ref(db, p)),
    push: (p, v) => M.push(M.ref(db, p), v),
    on: (p, cb) => M.onValue(M.ref(db, p), s => cb(s.val())),
    onChild(p, h) {
      const r = M.ref(db, p), u = [];
      if (h.added) u.push(M.onChildAdded(r, s => h.added(s.key, s.val())));
      if (h.changed) u.push(M.onChildChanged(r, s => h.changed(s.key, s.val())));
      if (h.removed) u.push(M.onChildRemoved(r, s => h.removed(s.key)));
      return () => u.forEach(f => f());
    },
    onDisconnect(p, v) { const d = M.onDisconnect(M.ref(db, p)); return v === null ? d.remove() : d.set(v); }
  };
}
// Local test network: tabs of one browser share state through BroadcastChannel (open with ?mock).
function mockNet() {
  let store = {}; const vl = [], cl = []; const bc = new BroadcastChannel('rl-mock'); let got = false; const dc = [];
  const parts = p => p.split('/').filter(Boolean);
  const clone = v => v == null ? null : JSON.parse(JSON.stringify(v));
  const getAt = ps => { let o = store; for (const k of ps) { if (o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : o; };
  const related = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return false; return true; };
  function setAt(ps, v) {
    if (!ps.length) { store = v || {}; return; }
    let o = store;
    for (let i = 0; i < ps.length - 1; i++) { if (o[ps[i]] == null || typeof o[ps[i]] !== 'object') o[ps[i]] = {}; o = o[ps[i]]; }
    const k = ps[ps.length - 1];
    if (v == null) delete o[k]; else o[k] = clone(v);
  }
  function apply(path, v, local) {
    const ps = parts(path);
    const before = cl.filter(l => related(l.ps, ps)).map(l => ({ l, old: clone(getAt(l.ps)) || {} }));
    setAt(ps, v);
    vl.forEach(l => { if (related(l.ps, ps)) l.cb(clone(getAt(l.ps))); });
    before.forEach(({ l, old }) => {
      const now = getAt(l.ps) || {};
      Object.keys(now).forEach(k => { if (!(k in old)) l.h.added && l.h.added(k, clone(now[k])); else if (JSON.stringify(old[k]) !== JSON.stringify(now[k])) l.h.changed && l.h.changed(k, clone(now[k])); });
      Object.keys(old).forEach(k => { if (!(k in now)) l.h.removed && l.h.removed(k); });
    });
    if (local) bc.postMessage({ t: 'set', path, v });
  }
  bc.onmessage = e => {
    const m = e.data;
    if (m.t === 'set') apply(m.path, m.v, false);
    else if (m.t === 'hello') { if (Object.keys(store).length) bc.postMessage({ t: 'state', store }); }
    else if (m.t === 'state' && !got) { got = true; store = m.store; }
  };
  window.addEventListener('pagehide', () => dc.forEach(([p, v]) => apply(p, v, true)));
  return {
    async init() { bc.postMessage({ t: 'hello' }); await new Promise(r => setTimeout(r, 400)); got = true; },
    now: () => Date.now(),
    async get(p) { return clone(getAt(parts(p))); },
    async set(p, v) { apply(p, v, true); },
    async update(p, o) { Object.keys(o).forEach(k => apply(p + '/' + k, o[k], true)); },
    async remove(p) { apply(p, null, true); },
    async push(p, v) { apply(p + '/' + Date.now().toString(36) + rid(4), v, true); },
    on(p, cb) { const l = { ps: parts(p), cb }; vl.push(l); setTimeout(() => cb(clone(getAt(l.ps))), 0); return () => vl.splice(vl.indexOf(l), 1); },
    onChild(p, h) { const l = { ps: parts(p), h }; cl.push(l); setTimeout(() => { const o = getAt(l.ps) || {}; Object.keys(o).forEach(k => h.added && h.added(k, clone(o[k]))); }, 0); return () => cl.splice(cl.indexOf(l), 1); },
    onDisconnect(p, v) { dc.push([p, v]); return Promise.resolve(); }
  };
}
export const NET = MOCK ? mockNet() : firebaseNet();
