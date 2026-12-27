// Model 3D dari kode: jet pemain, jet musuh, balon jawaban, misil.
import * as THREE from '../vendor/three.min.js';
const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// kumpulan segitiga per bahan, supaya satu jet cuma beberapa draw call
class Bag {
  constructor() { this.p = []; this.n = []; this.u = []; }
  add(geo, mat4, uvf) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (mat4) g.applyMatrix4(mat4);
    const p = g.attributes.position.array, n = g.attributes.normal.array, flip = mat4 && mat4.determinant() < 0;
    const push = i => { this.p.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); this.n.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); const uv = uvf ? uvf(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]) : [p[i * 3] / 15 + .5, p[i * 3 + 2] / 19.5 + .5]; this.u.push(uv[0], uv[1]); };
    for (let i = 0; i < p.length / 3; i += 3) { push(i); if (flip) { push(i + 2); push(i + 1); } else { push(i + 1); push(i + 2); } }
    return this;
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); return g; }
}
// badan dari irisan: [z, lebar, tinggi, yTengah, kotak(2=elips..5=kotak), xTengah]
function loft(secs, n = 28) {
  const p = [], id = []; secs.forEach(([z, w, h, y = 0, e = 2, x = 0]) => { for (let i = 0; i <= n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a); p.push(x + Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * w, y + Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * h, z); } });
  for (let k = 0; k < secs.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; id.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals();
  const N = g.attributes.normal.array; for (let k = 0; k < secs.length; k++) { const a = k * (n + 1) * 3, b = a + n * 3; for (let q = 0; q < 3; q++) N[a + q] = N[b + q] = (N[a + q] + N[b + q]) / 2; } return g;
}
// sayap: kontur dari pangkal ke ujung, tiap titik [x, y, zDepan, zBelakang, tebal]
function wing(st) {
  const prof = [[0, 0], [.12, .75], [.42, 1], [.75, .55], [1, 0]], p = [], id = [], m = prof.length * 2 - 2;
  st.forEach(([x, y, a, b, t]) => { for (let i = 0; i < prof.length; i++) p.push(x, y + prof[i][1] * t, a + (b - a) * prof[i][0]); for (let i = prof.length - 2; i > 0; i--) p.push(x, y - prof[i][1] * t * .7, a + (b - a) * prof[i][0]); });
  for (let k = 0; k < st.length - 1; k++) for (let i = 0; i < m; i++) { const a = k * m + i, b = k * m + (i + 1) % m, c = a + m, d = b + m; id.push(a, b, c, b, d, c); }
  const e = (st.length - 1) * m; for (let i = 1; i < m - 1; i++) id.push(e, e + i, e + i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); const h = g.toNonIndexed(); h.computeVertexNormals(); return h;
}
const mir = m => new THREE.Matrix4().makeScale(-1, 1, 1).multiply(m || new THREE.Matrix4());

function livery(base, accent, dark, opt = {}) {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'); c.fillStyle = base; c.fillRect(0, 0, S, S);
  const X = x => (x / 15 + .5) * S, Z = z => (z / 19.5 + .5) * S; let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${r() < .5 ? '20,24,30' : '255,255,255'},${.015 + r() * .035})`; c.fillRect(r() * S, r() * S, 20 + r() * 120, 10 + r() * 70); }
  const poly = (col, pts) => { for (const m of [1, -1]) { c.fillStyle = col; c.beginPath(); pts.forEach(([x, z], i) => c[i ? 'lineTo' : 'moveTo'](X(x * m), Z(z))); c.closePath(); c.fill(); } };
  poly(accent, [[7.4, 1.5], [7.4, 6.2], [5.1, 6.2], [4.4, .2]]); poly(dark, [[4.25, .2], [4.95, 6.2], [4.6, 6.2], [3.95, 0]]);
  poly(accent, [[4.6, 5.8], [4.6, 10], [3.1, 10], [2.6, 5.4]]); poly(accent, [[0, -9.7], [1.2, -9.7], [1.2, -7.2], [0, -6.5]]); poly(dark, [[0, -6.5], [1.2, -7.2], [1.2, -6.9], [0, -6.15]]);
  poly(accent, [[1.05, -3], [1.35, -3], [2.1, 5], [1.7, 5]]);
  c.strokeStyle = 'rgba(12,16,22,.42)'; c.lineWidth = 1.6; const line = pts => { for (const m of [1, -1]) { c.beginPath(); pts.forEach(([x, z], i) => c[i ? 'lineTo' : 'moveTo'](X(x * m), Z(z))); c.stroke(); } };
  [-7, -5.4, -3.2, -1.6, .4, 2.2, 3.8, 5.4, 7].forEach(z => line([[0, z], [2.4, z]])); [.55, 1.15, 1.75].forEach(x => line([[x, -6.5], [x, 7.5]]));
  line([[2.2, 3.4], [6.3, 4.4]]); line([[2.2, 1.2], [6.2, 2.9]]); [3.1, 4.2, 5.4].forEach(x => line([[x, -1], [x, 6]])); line([[2.2, 6.4], [4.2, 7.6]]);
  c.fillStyle = 'rgba(12,16,22,.3)'; for (let i = 0; i < 700; i++) { const z = -7 + Math.floor(r() * 9) * 1.75, x = (r() - .5) * 11; c.fillRect(X(x), Z(z) + 5, 1.6, 1.6); }
  const gr = c.createLinearGradient(0, Z(3.5), 0, Z(9)); gr.addColorStop(0, 'rgba(20,16,14,0)'); gr.addColorStop(1, 'rgba(20,16,14,.55)'); c.fillStyle = gr; c.fillRect(X(-1.9), Z(3.5), X(1.9) - X(-1.9), Z(9) - Z(3.5));
  if (opt.num) { c.fillStyle = dark; c.font = '800 58px "Saira Extra Condensed",sans-serif'; c.textAlign = 'center'; for (const m of [1, -1]) { c.save(); c.translate(X(3.15 * m), Z(2.6)); c.fillText(opt.num, 0, 0); c.restore(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t;
}

let GEO = null;
function jetGeo() {
  if (GEO) return GEO; const body = new Bag(), dark = new Bag(), glass = new Bag(), I = new THREE.Matrix4();
  body.add(loft([[-9.6, .02, .02, -.18], [-9.1, .16, .15, -.15], [-8, .40, .37, -.08], [-6.6, .63, .60, .02], [-5.2, .78, .78, .10], [-3.8, .92, .88, .13, 2.2], [-2.2, 1.25, .86, .08, 2.6], [-.4, 1.62, .80, .02, 3], [2, 1.78, .74, 0, 3.2], [4.4, 1.72, .68, 0, 3.2], [6.6, 1.42, .52, 0, 3], [7.9, 1.0, .22, 0, 2.6], [8.3, .7, .06, 0, 2]]));
  // punggung
  body.add(loft([[-3.3, .1, .1, .72], [-2.5, .46, .34, .74], [-.6, .52, .42, .62], [2.2, .42, .34, .52], [5.2, .2, .16, .45], [6, .02, .02, .42]], 18));
  for (const m of [I, mir()]) {
    body.add(loft([[-2.6, .52, .62, -.42, 4.5, 1.46], [-1.2, .60, .70, -.42, 4.2, 1.44], [1.6, .70, .74, -.34, 3.2, 1.28], [4.4, .80, .78, -.20, 2.4, 1.08], [6.6, .82, .80, -.10, 2, .98], [7.7, .74, .74, -.08, 2, .97]], 22), m);
    dark.add(loft([[-2.62, .50, .60, -.42, 4.5, 1.46], [-2.0, .40, .50, -.42, 4.5, 1.44], [-1.2, .02, .02, -.42, 4.5, 1.44]], 16), m);
    // nosel
    dark.add(loft([[7.55, .77, .77, -.08, 2, .97], [8.1, .74, .74, -.08, 2, .97], [8.95, .58, .58, -.08, 2, .97], [8.93, .52, .52, -.08, 2, .97], [8.0, .60, .60, -.08, 2, .97], [7.5, .02, .02, -.08, 2, .97]], 24), m);
    body.add(wing([[.9, .12, -5.6, .5, .05], [1.5, .10, -3.6, 1, .10], [2.0, .06, -1.9, 4.6, .17]]), m);              // strake
    body.add(wing([[1.5, .05, -1.7, 4.7, .20], [2.2, .03, -1.2, 4.6, .17], [6.15, -.12, 2.35, 4.75, .06]]), m);     // sayap
    body.add(wing([[1.35, -.05, 5.9, 8.8, .10], [4.25, -.18, 8.15, 9.75, .03]]), m);                                // ekor datar
    const fin = new THREE.Matrix4().makeTranslation(1.42, .35, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2 - .36));
    body.add(wing([[0, 0, 3.3, 7.3, .11], [3.15, 0, 6.35, 8.15, .035]]), new THREE.Matrix4().multiplyMatrices(m, fin), (x, y, z) => [(Math.sign(x) * (4.3 + y * .75)) / 15 + .5, (y > 2.1 ? 5.4 : 3.1) / 19.5 + .5]);
    dark.add(new THREE.CylinderGeometry(.09, .09, 2.9, 8).rotateX(Math.PI / 2), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(6.22, -.12, 3.2)));
    for (const [x, z] of [[3.3, 1.5], [4.6, 2.3]]) { body.add(loft([[-1.7, .01, .01, 0], [-1.3, .11, .11, 0], [1.4, .11, .11, 0], [1.5, .06, .06, 0]], 10), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(x, -.42, z)), () => [.5, .36]); dark.add(new THREE.BoxGeometry(.06, .34, 1.1), new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().makeTranslation(x, -.22, z))); }
  }
  glass.add(loft([[-6.5, .02, .02, .52], [-6, .26, .20, .60], [-5.1, .46, .46, .68], [-4.1, .53, .58, .74], [-3.1, .48, .50, .76], [-2.3, .32, .28, .78], [-1.9, .04, .04, .78]], 20));
  return GEO = { body: body.geo(), dark: dark.geo(), glass: glass.geo() };
}
const darkMat = new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: .85, roughness: .42 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x1b1206, metalness: 1, roughness: .07, envMapIntensity: 1.7 });
const skins = {};
function skin(key, base, accent, dark, opt) { return skins[key] || (skins[key] = new THREE.MeshStandardMaterial({ map: livery(base, accent, dark, opt), metalness: .3, roughness: .5, envMapIntensity: .8 })); }

const flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uP: { value: 1 } },
  vertexShader: `varying vec2 vU; varying vec3 vN,vV; uniform float uP; void main(){ vU=uv; vec3 p=position; p.z*=(.45+uP*.85); p.xy*=(.85+uP*.18); vec4 m=modelViewMatrix*vec4(p,1.); vN=normalMatrix*normal; vV=-m.xyz; gl_Position=projectionMatrix*m; }`,
  fragmentShader: `varying vec2 vU; varying vec3 vN,vV; uniform float uT,uP; void main(){ float z=clamp(1.-vU.y,0.,.995); float e=abs(dot(normalize(vN+vec3(1e-5)),normalize(vV))); float core=pow(e,1.6); float dia=.62+.38*sin(z*26.-uT*6.)*exp(-z*2.4); float f=pow(1.-z,1.55)*(.88+.12*sin(uT*61.+z*9.)); vec3 c=mix(vec3(1.,.36,.09),vec3(.75,.78,1.5),clamp((1.-z*2.1)*core,0.,1.)); gl_FragColor=vec4(max(c*core*f*dia*(1.6+uP*4.2),0.),1.); }` });
const flameGeo = (() => { const g = new THREE.CylinderGeometry(.50, .09, 5, 18, 8, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, 2.5); return g; })();
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.55)'); g.addColorStop(.45, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
export function glow(color, size, k = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(size); return s; }

export const TEAMC = [['#d8303f', '#5a0f18'], ['#2563d8', '#0e2456'], ['#f0a81a', '#4d3304'], ['#1c9a55', '#083a20']];
export function makeJet(team, enemy) {
  const G = jetGeo(), g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const m = enemy ? skin('foe', '#4a4d52', '#d8371f', '#16181b', { num: '' }) : skin('t' + team, '#a9adb0', TEAMC[team][0], TEAMC[team][1], { num: '0' + (team + 1) });
  inner.add(new THREE.Mesh(G.body, m), new THREE.Mesh(G.dark, darkMat), new THREE.Mesh(G.glass, glassMat));
  const fm = flameMat.clone(), fl = [-1, 1].map(s => { const f = new THREE.Mesh(flameGeo, fm); f.position.set(.97 * s, -.08, 8.75); f.renderOrder = 12; inner.add(f); return f; });
  const gl = [-1, 1].map(s => { const f = glow(enemy ? '#ff5a1e' : '#ff9a4a', 4.4, 1.5); f.position.set(.97 * s, -.08, 9.3); f.renderOrder = 13; inner.add(f); return f; });
  const nl = [glow('#ff2a2a', 1.3, 3), glow('#2aff6a', 1.3, 3)]; nl[0].position.set(-6.25, -.1, 4.5); nl[1].position.set(6.25, -.1, 4.5); inner.add(...nl);
  g.userData = { inner, flame(t, p) { fm.uniforms.uT.value = t; fm.uniforms.uP.value = p; gl.forEach(s => { s.scale.setScalar(2.6 + p * 3.0 + Math.sin(t * 50) * .15); }); const b = (t * 1.1 % 1) < .5 ? 1.5 : .8; nl[0].scale.setScalar(b); nl[1].scale.setScalar(b); } };
  return g;
}

/* ---------- balon udara jawaban ---------- */
export const OPTC = [['#ff7a1a', '#ffe2b8', '#b84400'], ['#12b5b0', '#d5fff6', '#04696b'], ['#8a5cf0', '#ece2ff', '#4a24a8'], ['#f0468f', '#ffdcea', '#a1124f']];
let BG = null;
function balloonGeo() {
  if (BG) return BG; const pts = []; 
  // profil: puncak bulat, meruncing ke bawah
  for (let i = 0; i <= 28; i++) { const t = i / 28, y = 9.2 * Math.cos(t * Math.PI * .94) + 0, rr = 9.2 * Math.sin(t * Math.PI * .94), k = t > .5 ? 1 - Math.pow((t - .5) * 2, 2) * .10 : 1; pts.push(new THREE.Vector2(Math.max(.02, rr * k), y - (t > .5 ? Math.pow((t - .5) * 2, 2) * 4.6 : 0))); }
  const env = new THREE.LatheGeometry(pts.reverse(), 40); env.computeVertexNormals();
  const b = new Bag(); b.add(new THREE.CylinderGeometry(1.35, 1.15, 1.9, 12), new THREE.Matrix4().makeTranslation(0, -18.4, 0), (x, y) => [x * .3, y * .5]); b.add(new THREE.TorusGeometry(1.35, .16, 6, 16).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, -17.4, 0));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, A = V(Math.cos(a) * 1.25, -17.4, Math.sin(a) * 1.25), B = V(Math.cos(a) * 2.3, -13.1, Math.sin(a) * 2.3), d = B.clone().sub(A), m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), V(1, 1, 1)); b.add(new THREE.CylinderGeometry(.05, .05, d.length(), 4), m); }
  return BG = { env, bas: b.geo() };
}
const btex = [];
function balloonTex(i) {
  if (btex[i]) return btex[i]; const [a, b, d] = OPTC[i], W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), n = 16, w = W / n;
  for (let k = 0; k < n; k++) { c.fillStyle = k % 2 ? a : d; c.globalAlpha = 1; c.fillRect(k * w, 0, w + 1, H); }
  c.fillStyle = a; c.fillRect(0, H * .16, W, H * .56);
  // pita bermotif belah ketupat, gaya balon udara Wonosobo
  const band = (y, h, bg, fg) => { c.fillStyle = bg; c.fillRect(0, y, W, h); c.fillStyle = fg; for (let k = 0; k < 32; k++) { const x = (k + .5) * W / 32; c.beginPath(); c.moveTo(x, y + 3); c.lineTo(x + 13, y + h / 2); c.lineTo(x, y + h - 3); c.lineTo(x - 13, y + h / 2); c.fill(); } };
  band(H * .72, 40, d, b); band(H * .12, 34, d, b); c.fillStyle = b; c.fillRect(0, H * .72 - 8, W, 5); c.fillRect(0, H * .72 + 43, W, 5); c.fillRect(0, H * .12 - 8, W, 5); c.fillRect(0, H * .12 + 37, W, 5);
  c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 2; for (let k = 0; k < 32; k++) { c.beginPath(); c.moveTo(k * W / 32, 0); c.lineTo(k * W / 32, H); c.stroke(); }
  const y = H * .47; for (let k = 0; k < 2; k++) { const x = (k + .5) * W / 2; c.fillStyle = b; c.beginPath(); c.ellipse(x, y, 100, 118, 0, 0, 7); c.fill(); c.fillStyle = d; c.save(); c.translate(x, y); c.scale(1.05, 1.15); c.font = '800 190px "Saira Extra Condensed",Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ABCD'[i], 0, 8); c.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; return btex[i] = t;
}
export function makeBalloon(i) {
  const G = balloonGeo(), g = new THREE.Group(), t = balloonTex(i), m = new THREE.MeshStandardMaterial({ map: t, roughness: .62, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .34, side: THREE.DoubleSide });
  const e = new THREE.Mesh(G.env, m); e.rotation.y = Math.PI / 2; const s = new THREE.Mesh(G.bas, new THREE.MeshStandardMaterial({ color: 0x5b3a1e, roughness: .9 })); g.add(e, s); const f = glow('#ffb04a', 5, 2.2); f.position.y = -14.2; g.add(f);
  g.userData = { env: e, mat: m, fire: f }; return g;
}

/* ---------- misil ---------- */
const mBody = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: .4, metalness: .3 }), mFoe = new THREE.MeshStandardMaterial({ color: 0x3a1512, roughness: .5, metalness: .4, emissive: 0x551005 });
const mGeo = (() => { const b = new Bag(); b.add(loft([[-1.9, .01, .01], [-1.5, .16, .16], [1.5, .17, .17], [1.6, .1, .1]], 12)); for (let i = 0; i < 4; i++) b.add(new THREE.BoxGeometry(1.1, .03, .5), new THREE.Matrix4().makeRotationZ(i * Math.PI / 4 * 2 + .78).multiply(new THREE.Matrix4().makeTranslation(0, 0, 1.2))); return b.geo(); })();
export function makeMissile(foe) { const g = new THREE.Group(); g.add(new THREE.Mesh(mGeo, foe ? mFoe : mBody)); const s = glow(foe ? '#ff4420' : '#ffc070', foe ? 6 : 4.4, 3); s.position.z = 2; g.add(s); g.scale.setScalar(foe ? 1.5 : 1.15); return g; }
