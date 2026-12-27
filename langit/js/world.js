// Dunia Rebut Langit: lembah sungai sepanjang 14,4 km yang berulang, langit, awan, air, pohon.
// Semua dibuat dari rumus. Koordinat jalur: s = jarak maju, u = geser kanan/kiri dari tengah sungai, y = tinggi.
import * as THREE from '../vendor/three.min.js';

export const L = 14400;              // panjang lembah sebelum berulang
const DS = 8, NS = L / DS, CROWS = 60, CLEN = CROWS * DS, NC = L / CLEN;
const NU = 141, HALF = (NU - 1) / 2, UA = 270, UB = 1130, UMAX = UA + UB;
const TAU = Math.PI * 2;

/* ---------- noise ---------- */
const PERM = new Uint8Array(512);
{ let a = 20261227; const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
export function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const GX = new Float32Array(256), GY = new Float32Array(256);
for (let i = 0; i < 256; i++) { GX[i] = Math.cos(i / 256 * TAU); GY[i] = Math.sin(i / 256 * TAU); }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
// perlin 2D, berulang tiap py di sumbu y (dan px di x kalau diisi)
function pn(x, y, py, px) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  let x0 = xi, x1 = xi + 1; if (px) { x0 = ((x0 % px) + px) % px; x1 = ((x1 % px) + px) % px; }
  const y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
  const X0 = x0 & 255, X1 = x1 & 255, Y0 = PERM[y0 & 255] + (y0 >> 8), Y1 = PERM[y1 & 255] + (y1 >> 8);
  const h = (X, Y, a, b) => { const g = PERM[(X + Y) & 511 & 255]; return GX[g] * a + GY[g] * b; };
  const u = fade(xf), v = fade(yf);
  const a = h(X0, Y0, xf, yf), b = h(X1, Y0, xf - 1, yf), c = h(X0, Y1, xf, yf - 1), d = h(X1, Y1, xf - 1, yf - 1);
  return (a + (b - a) * u + ((c + (d - c) * u) - (a + (b - a) * u)) * v) * 1.5;
}
// noise dalam meter: cell = ukuran bentuk, off = pembeda
const nz = (u, s, cell, off) => { const p = Math.round(L / cell), f = p / L; return pn(u * f + off * 17.3, s * f, p); };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- jalur sungai ---------- */
const K1 = TAU * 5 / L, K2 = TAU * 11 / L, K3 = TAU * 2 / L;
export const cx = s => 165 * Math.sin(K1 * s) + 28 * Math.sin(K2 * s + 1.7) + 120 * Math.sin(K3 * s + .6);
export const cxd = s => 165 * K1 * Math.cos(K1 * s) + 28 * K2 * Math.cos(K2 * s + 1.7) + 120 * K3 * Math.cos(K3 * s + .6);
export const wrapS = s => ((s % L) + L) % L;
const uOf = p => Math.sign(p) * (UA * Math.abs(p) + UB * Math.abs(p) ** 3);
const PLUT = new Float32Array(1025);
for (let i = 0, p = 0; i <= 1024; i++) { const u = i / 1024 * UMAX; for (let k = 0; k < 8; k++) p -= (UA * p + UB * p * p * p - u) / (UA + 3 * UB * p * p); PLUT[i] = p; }
const pOf = u => { const a = Math.min(1023.999, Math.abs(u) / UMAX * 1024), i = a | 0, p = PLUT[i] + (PLUT[i + 1] - PLUT[i]) * (a - i); return u < 0 ? -p : p; };

const halfW = s => 104 + 16 * nz(3.1, s, 700, 1) + 8 * nz(7.7, s, 260, 2);
let _hs = 0;
function height(u, s) {
  const d = Math.abs(u), side = u < 0 ? 5 : 9, w = halfW(s);
  _hs = 0;
  if (d < w - 30) return -1 - 15 * ss(0, 60, w - d);
  const wq = ss(0, 50, d - w + 12);
  const warp = (nz(u, s, 150, 11) * 34 + nz(u, s, 52, 12) * 13) * wq;
  const t = d - w + warp;
  if (t < 0) return -1 - 15 * ss(0, 60, -t) + .0;
  const Hs = ss(-.22, .3, nz(side, s, 1050, side)); _hs = Hs;
  const rough = nz(u, s, 40, 21) * .55 + nz(u, s, 19, 22) * .28;
  let h = ss(0, 26, t) * 4 + t * .015;
  // tebing dua tingkat, muka tebing dipecah alur tegak
  const flute = nz(u * .35, s, 30, 31) * 11 + nz(u * .3, s, 74, 32) * 20;
  const tc = t + flute;
  const top = 92 + 95 * (nz(side * 3, s, 620, side + 40) * .5 + .5);
  h += Hs * top * (ss(20, 52, tc) * .62 + ss(66, 92, tc) * .38);
  h += Hs * 85 * ss(150, 235, tc + nz(u, s, 210, 33) * 60);
  // dataran rendah: sawah terasering
  const low = 1 - Hs;
  if (low > 0) {
    let r = 48 * ss(24, 520, t) + nz(u, s, 300, 51) * 16 * ss(30, 160, t) + nz(u, s, 120, 52) * 5 * ss(30, 90, t);
    r = Math.max(0, r); const q = 4.2, f = r / q, k = Math.floor(f), fr = f - k;
    h += low * mix(r, q * (k + ss(.72, 1, fr)), .92);
  }
  // punggung gunung
  const m = ss(230, 1050, t);
  if (m > 0) { const a = 1 - Math.abs(nz(u, s, 900, 61)), b = 1 - Math.abs(nz(u, s, 420, 62)), c = 1 - Math.abs(nz(u, s, 190, 63)); h += m * (90 + 430 * (a * a * .62 + b * b * a * .3 + c * c * b * .14)) * (.55 + .45 * Hs); }
  h += rough * (3 + 13 * Hs) * ss(14, 60, t);
  return h;
}

const H = new Float32Array(NS * NU), LOW = new Uint8Array(NS * NU);
export function groundAt(u, s) {
  const p = (pOf(Math.max(-UMAX + 1, Math.min(UMAX - 1, u))) + 1) * HALF, i = Math.min(NU - 2, p | 0), fu = p - i;
  const q = wrapS(s) / DS, j = q | 0, fs = q - j, a = (j % NS) * NU, b = ((j + 1) % NS) * NU;
  return (H[a + i] * (1 - fu) + H[a + i + 1] * fu) * (1 - fs) + (H[b + i] * (1 - fu) + H[b + i + 1] * fu) * fs;
}
const groundW = (x, s) => groundAt(x - cx(s), s); // x dunia

/* ---------- GLSL bersama ---------- */
export const SUN_AZ = .72; // matahari di kanan depan, tetap; hanya tingginya yang berubah
const v3 = (x, y, z) => new THREE.Vector3(x, y, z), rgb = (r, g, b) => new THREE.Vector3(r, g, b);
export const U = {
  uSun: { value: v3(0, 1, 0) }, uSunCol: { value: v3(1, 1, 1) }, uZen: { value: v3(1, 1, 1) }, uHorA: { value: v3(1, 1, 1) }, uHorS: { value: v3(1, 1, 1) },
  uGlow: { value: v3(1, 1, 1) }, uAmbS: { value: v3(1, 1, 1) }, uAmbG: { value: v3(1, 1, 1) }, uFogD: { value: .0004 }, uTime: { value: 0 }, uSunTan: { value: .3 },
  uNoise: { value: null }, uPano: { value: null }, uHt: { value: null }, uJet: { value: new THREE.Vector4(0, 0, 0, 0) },
  uFlP: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uFlC: { value: [v3(0, 0, 0), v3(0, 0, 0), v3(0, 0, 0)] }
};
// urutan suasana: tiap sektor geser ke suasana berikutnya
export const MOODS = [
  { n: 'Pagi keemasan', el: 21, sun: rgb(5.2, 3.55, 2.05), zen: rgb(.10, .235, .50), hA: rgb(.42, .55, .68), hS: rgb(1.10, .80, .52), gl: rgb(1.5, .95, .45), aS: rgb(.40, .53, .72), aG: rgb(.20, .185, .13), fog: .00040, ex: .92 },
  { n: 'Siang cerah', el: 38, sun: rgb(5.6, 4.75, 3.65), zen: rgb(.075, .22, .56), hA: rgb(.46, .62, .78), hS: rgb(.80, .80, .76), gl: rgb(1.1, .95, .7), aS: rgb(.46, .62, .86), aG: rgb(.24, .23, .15), fog: .00033, ex: .84 },
  { n: 'Sore', el: 15, sun: rgb(5.6, 3.1, 1.35), zen: rgb(.105, .19, .42), hA: rgb(.44, .46, .56), hS: rgb(1.45, .78, .36), gl: rgb(1.9, .95, .32), aS: rgb(.38, .43, .60), aG: rgb(.21, .16, .11), fog: .00044, ex: .95 },
  { n: 'Senja', el: 7.5, sun: rgb(5.0, 1.75, .52), zen: rgb(.10, .115, .29), hA: rgb(.27, .29, .46), hS: rgb(1.42, .60, .26), gl: rgb(2.2, .75, .18), aS: rgb(.29, .34, .52), aG: rgb(.15, .11, .10), fog: .00036, ex: 1.08 },
  { n: 'Magrib', el: 3.2, sun: rgb(2.7, .95, .40), zen: rgb(.030, .062, .19), hA: rgb(.085, .13, .27), hS: rgb(.95, .36, .20), gl: rgb(1.7, .42, .12), aS: rgb(.15, .21, .38), aG: rgb(.075, .065, .08), fog: .00034, ex: 1.38 }
];
export let exposure = 1;
export function setMood(x) {
  x = Math.max(0, Math.min(MOODS.length - 1, x)); const i = Math.min(MOODS.length - 2, Math.floor(x)), t = ss(0, 1, x - i), a = MOODS[i], b = MOODS[i + 1];
  const el = mix(a.el, b.el, t) * Math.PI / 180;
  U.uSun.value.set(Math.cos(el) * Math.sin(SUN_AZ), Math.sin(el), -Math.cos(el) * Math.cos(SUN_AZ)); U.uSunTan.value = Math.tan(el);
  const L3 = (u, k) => u.value.lerpVectors(a[k], b[k], t);
  L3(U.uSunCol, 'sun'); L3(U.uZen, 'zen'); L3(U.uHorA, 'hA'); L3(U.uHorS, 'hS'); L3(U.uGlow, 'gl'); L3(U.uAmbS, 'aS'); L3(U.uAmbG, 'aG');
  U.uFogD.value = mix(a.fog, b.fog, t); exposure = mix(a.ex, b.ex, t);
}

export const GLSL = /* glsl */`
uniform vec3 uSun,uSunCol,uZen,uHorA,uHorS,uGlow,uAmbS,uAmbG; uniform float uFogD,uTime,uSunTan;
uniform sampler2D uNoise; uniform vec4 uJet; uniform vec4 uFlP[3]; uniform vec3 uFlC[3];
vec3 skyBase(vec3 d){
  float mu=dot(d,uSun), h=max(d.y,0.);
  float az=pow(clamp(mu*.5+.5,0.,1.),2.6);
  vec3 c=mix(mix(uHorA,uHorS,az),uZen,1.-exp(-h*3.3));
  float m=max(mu,0.);
  return c+uGlow*(.20*pow(m,7.)+.38*pow(m,48.)+.8*pow(m,420.));
}
vec3 skyFog(vec3 d){ float mu=dot(normalize(d.xz),normalize(uSun.xz)); float az=pow(clamp(mu*.5+.5,0.,1.),2.6); vec3 c=mix(mix(uHorA,uHorS,az),uZen,1.-exp(-d.y*3.3)); return c+uGlow*.12*pow(max(mu,0.),6.); }
vec3 applyFog(vec3 c, vec3 wp){
  vec3 v=wp-cameraPosition; float dist=length(v); vec3 d=v/dist;
  float b=1./120., k=clamp(d.y*b*dist,-30.,30.);
  float lo=exp(-max(cameraPosition.y,0.)*b)*dist*(abs(k)<1e-3?1.:(1.-exp(-k))/k);
  float od=uFogD*(dist*.62+min(lo,dist*3.)*.75);
  vec3 tr=exp(-od*vec3(.82,1.,1.28))*(1.-smoothstep(2500.,3250.,dist));
  return c*tr+skyFog(normalize(vec3(d.x,max(d.y,0.)*.5+.035,d.z)))*(1.-tr);
}
float cloudShade(vec3 wp){ float n=texture(uNoise,wp.xz*(6./${L}.)+vec2(uTime*.0012,0.)).r; return mix(.42,1.,smoothstep(.40,.56,n)); }
vec3 flashes(vec3 wp, vec3 n){ vec3 r=vec3(0.); for(int i=0;i<3;i++){ vec3 l=uFlP[i].xyz-wp; float d2=dot(l,l); r+=uFlC[i]*max(dot(n,l)/sqrt(d2)*.7+.3,0.)/(1.+d2/(uFlP[i].w*uFlP[i].w)); } return r; }
float jetShadow(vec3 wp){ vec3 v=uJet.xyz-wp; float t=dot(v,uSun); vec3 q=v-uSun*t; float r=4.+abs(t)*.02; return 1.-.62*exp(-dot(q,q)/(r*r))*step(0.,t); }
`;
const uni = extra => Object.assign({}, U, extra);

/* ---------- tekstur dari rumus ---------- */
function noiseTex(n = 512) {
  const h = new Float32Array(n * n), f = new Float32Array(n * n), data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 0, amp = .5, c = 4; for (let o = 0; o < 6; o++) { a += amp * pn(x / n * c + o * 5, y / n * c, c, 0 || c); amp *= .5; c *= 2; }
    // x harus ikut berulang: offset bilangan bulat aman karena px
    h[y * n + x] = a * .5 + .5;
    const r1 = 1 - Math.abs(pn(x / n * 16, y / n * 16, 16, 16)), r2 = 1 - Math.abs(pn(x / n * 40, y / n * 40, 40, 40)); f[y * n + x] = r1 * r1 * .6 + r2 * r2 * .4;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, g = k => h[k] * 1.3 + f[k] * .12, xr = y * n + (x + 1) % n, xl = y * n + (x + n - 1) % n, yd = ((y + 1) % n) * n + x, yu = ((y + n - 1) % n) * n + x;
    data[i * 4] = Math.max(0, Math.min(255, h[i] * 255)); data[i * 4 + 1] = Math.max(0, Math.min(255, f[i] * 255));
    data[i * 4 + 2] = Math.max(0, Math.min(255, 127.5 + (g(xl) - g(xr)) * 1400)); data[i * 4 + 3] = Math.max(0, Math.min(255, 127.5 + (g(yu) - g(yd)) * 1400));
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function noise3D(n = 48) { // awan: gumpalan (worley) dicampur noise halus
  const d = new Uint8Array(n * n * n), r = mulberry(77), cells = c => Array.from({ length: c * c * c }, () => [r(), r(), r()]), sets = [[4, cells(4)], [8, cells(8)], [16, cells(16)]];
  const wor = (x, y, z, c, P) => { x *= c; y *= c; z *= c; const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let m = 9;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = P[((zi + k + c) % c) * c * c + ((yi + j + c) % c) * c + (xi + i + c) % c], a = xi + i + p[0] - x, b = yi + j + p[1] - y, e = zi + k + p[2] - z, q = a * a + b * b + e * e; if (q < m) m = q; } return 1 - Math.min(1, Math.sqrt(m)); };
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[(z * n + y) * n + x] = 255 * Math.min(1, wor(x / n, y / n, z / n, 4, sets[0][1]) * .62 + wor(x / n, y / n, z / n, 8, sets[1][1]) * .26 + wor(x / n, y / n, z / n, 16, sets[2][1]) * .13);
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
function treeAtlas() { // 4 sel: kanopi A, kanopi B, kelapa, bambu. RG = arah normal, B = terang, A = bentuk
  const S = 256, cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S; const c = cv.getContext('2d', { willReadFrequently: true }), r = mulberry(5);
  const leaf = (x, y, w, l, a, nx, ny, b) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = `rgb(${Math.round(127 + nx * 120)},${Math.round(127 + ny * 120)},${Math.round(b * 255)})`; c.beginPath(); c.ellipse(l / 2, 0, l / 2, w / 2, 0, 0, 7); c.fill(); c.restore(); };
  for (let k = 0; k < 2; k++) {
    const ox = k * S + S / 2, blobs = Array.from({ length: k ? 9 : 12 }, () => { const a = r() * TAU, d = Math.sqrt(r()) * 62; return [ox + Math.cos(a) * d * 1.15, S * .5 - Math.sin(a) * d * .8, 26 + r() * 26]; }).sort((a, b) => b[1] - a[1]);
    c.fillStyle = 'rgb(127,90,60)'; c.fillRect(ox - 5, S * .6, 10, S * .4);
    blobs.forEach(([bx, by, br]) => { for (let i = 0; i < 230; i++) { const a = r() * TAU, d = Math.sqrt(r()), x = bx + Math.cos(a) * d * br, y = by + Math.sin(a) * d * br, nx = ((x - bx) / br) * .6 + ((x - ox) / 100) * .5, ny = (-(y - by) / br) * .6 + (-(y - S * .5) / 90) * .5; leaf(x, y, 5, 9, r() * TAU, Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny)), .42 + .3 * (-(y - by) / br) + r() * .28); } });
  }
  { const ox = S * 2.5; c.lineCap = 'round'; c.strokeStyle = 'rgb(110,127,120)'; c.lineWidth = 7; c.beginPath(); c.moveTo(ox - 14, S); c.quadraticCurveTo(ox + 16, S * .6, ox, S * .3); c.stroke();
    for (let f = 0; f < 15; f++) { const a0 = -Math.PI / 2 + (f / 14 - .5) * 4.3, len = 78 + r() * 26; for (let i = 0; i < 26; i++) { const t = i / 26, x = ox + Math.cos(a0) * len * t, y = S * .3 + Math.sin(a0) * len * t + t * t * 52; for (const sd of [-1, 1]) leaf(x, y, 3.4, 21 * (1 - t * .6), a0 + sd * (1.05 - t * .3) + t * .8, Math.cos(a0) * .7, -Math.sin(a0) * .6 + .3, .45 + r() * .35 + (Math.sin(a0) < 0 ? .12 : -.12)); } } }
  { const ox = S * 3.5; for (let b = 0; b < 13; b++) { const lean = (b / 12 - .5) * 1.5, h = 150 + r() * 70; c.strokeStyle = 'rgb(120,130,130)'; c.lineWidth = 3; c.beginPath(); c.moveTo(ox + lean * 24, S); c.quadraticCurveTo(ox + lean * 40, S - h * .7, ox + lean * 92, S - h); c.stroke(); for (let i = 0; i < 90; i++) { const t = .25 + r() * .75, x = ox + lean * (24 + 68 * t * t) + (r() - .5) * 30, y = S - h * t + (r() - .5) * 26; leaf(x, y, 3.4, 15, r() * TAU, lean * .7, t * .8 - .2, .4 + r() * .4 + t * .15); } } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.premultiplyAlpha = false; return t;
}

/* ---------- pembuatan dunia ---------- */
export async function buildWorld(scene, renderer, Q, tick) {
  const W = { chunks: [], Q };
  U.uNoise.value = noiseTex(); await tick(.08, 'Mengukir lembah');
  const hs = new Float32Array(NU); for (let i = 0; i < NU; i++) hs[i] = uOf(i / HALF - 1);
  for (let j = 0; j < NS; j++) { const s = j * DS; for (let i = 0; i < NU; i++) { const k = j * NU + i; H[k] = height(hs[i], s); LOW[k] = (1 - _hs) * 255; } if (j % 90 === 89) await tick(.08 + .4 * j / NS, 'Mengukir lembah'); }
  // bayangan tebing: sudut cakrawala ke arah matahari
  const HZ = new Uint8Array(NS * NU), sx = Math.sin(SUN_AZ), sz = Math.cos(SUN_AZ), steps = [16, 34, 58, 90, 135, 200, 300, 450, 680, 980];
  for (let j = 0; j < NS; j++) { const s = j * DS, c = cx(s); for (let i = 0; i < NU; i++) { const k = j * NU + i, h0 = Math.max(0, H[k]) + 1; let m = 0; for (const d of steps) { const a = (groundW(c + hs[i] + sx * d, s + sz * d) - h0) / d; if (a > m) m = a; } HZ[k] = Math.min(255, m * 170); } if (j % 120 === 119) await tick(.48 + .18 * j / NS, 'Menata cahaya'); }

  /* medan */
  const terrMat = new THREE.ShaderMaterial({
    uniforms: uni({}),
    vertexShader: /* glsl */`attribute vec4 nor; attribute vec4 ext; varying vec3 vP,vN; varying vec4 vE; varying float vAO;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=nor.xyz; vAO=nor.w*.5+.5; vE=ext; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL + /* glsl */`
      varying vec3 vP,vN; varying vec4 vE; varying float vAO;
      void main(){
        vec3 N=normalize(vN); vec3 P=vP; float dist=length(P-cameraPosition);
        float K=1./${L}.;
        vec4 a1=texture(uNoise,P.xz*(720.*K)), a2=texture(uNoise,P.xz*(150.*K));
        vec2 wc=abs(N.x)>abs(N.z)?P.zy:P.xy; 
        vec4 w1=texture(uNoise,wc*vec2(620.*K,300.*K)), w2=texture(uNoise,wc*vec2(170.*K,60.*K)), mc=texture(uNoise,P.xz*(24.*K));
        float slope=1.-N.y; float wall=smoothstep(.26,.55,slope+(w1.r-.5)*.25);
        float nd=1.-smoothstep(500.,1800.,dist);
        vec2 dn=mix((a1.ba-.5)*.9+(a2.ba-.5)*.7,(w1.ba-.5)*1.5+(w2.ba-.5)*1.1,wall)*(.35+.65*nd);
        vec3 T=normalize(cross(vec3(0.,1.,.01),N)); vec3 B=cross(N,T);
        N=normalize(N+(T*dn.x+B*dn.y)*mix(.55,1.35,wall));
        // batu: lapisan mendatar + noda air tegak
        float str=sin(P.y*.42+w2.r*9.+mc.r*12.)*.5+.5; float stain=smoothstep(.42,.62,texture(uNoise,wc*vec2(300.*K,26.*K)).r);
        vec3 rock=mix(vec3(.135,.115,.10),vec3(.47,.365,.255),clamp(w1.g*.55+str*.35+w2.r*.5-.28,0.,1.));
        rock=mix(rock,vec3(.42,.36,.29),smoothstep(.55,.72,w2.r)*.55); rock*=mix(1.,.45,stain*.75);
        // lumut dan semak menggantung di tebing
        float moss=smoothstep(.50,.62,w2.g*.35+mc.r*.55+a2.r*.25+(N.y-.35)*.6);
        rock=mix(rock,mix(vec3(.035,.062,.018),vec3(.085,.12,.03),w1.g),moss*.85);
        // hutan
        vec3 forest=mix(vec3(.018,.040,.013),vec3(.062,.098,.026),clamp(a2.r*1.5-.35+a1.g*.35,0.,1.)); forest=mix(forest,vec3(.115,.115,.032),smoothstep(.55,.68,mc.r)*.5);
        // sawah: warna tiap petak beda, tepi petak lebih gelap
        float lvl=floor(P.y/4.2); float hsh=fract(sin(lvl*12.98+floor(mc.r*9.)*7.1)*437.5); 
        vec3 rice=mix(vec3(.10,.17,.028),mix(vec3(.21,.235,.042),vec3(.075,.13,.035),hsh),.65)*(0.75+.5*a1.g); float lowl=vE.y*smoothstep(3.,8.,P.y)*(1.-smoothstep(50.,78.,P.y));
        vec3 flat_=mix(forest,rice,lowl*smoothstep(.02,.35,1.-slope*3.));
        float tf=fract((P.y+(a2.r-.5)*1.2)/4.2), aw=fwidth(P.y/4.2)*1.2; float rim=smoothstep(.10+aw,.0,abs(tf-.5)-.0)*(1.-smoothstep(.25,.7,aw)); float terr=lowl*smoothstep(.0,.03,slope)*(1.-smoothstep(.35,.6,slope));
        flat_=mix(flat_,vec3(.032,.045,.012),rim*terr*.9); flat_=mix(flat_,vec3(.30,.33,.075),smoothstep(.10,.0,abs(tf-.68))*terr*.55*(1.-smoothstep(.25,.7,aw)));
        flat_=mix(flat_,vec3(.05,.06,.022),lowl*smoothstep(.3,.5,slope)*.8);
        vec3 al=mix(flat_,rock,wall*(1.-lowl*.75));
        float sand=(1.-smoothstep(1.6,4.6,P.y+(a2.r-.5)*4.)); al=mix(al,vec3(.40,.325,.215)*(0.8+.4*a1.r),sand*(1.-wall*.6)); al*=mix(1.,.42,1.-smoothstep(-.4,.8,P.y));
        float hz=vE.x*1.5; float sh=smoothstep(-.035,.05,uSunTan-hz)*cloudShade(P)*jetShadow(P);
        float nl=max(dot(N,uSun),0.);
        float ao=vAO*vAO;
        vec3 li=uSunCol*nl*sh+mix(uAmbG,uAmbS,N.y*.5+.5)*ao+uSunCol*.07*sh*ao*max(dot(N,vec3(-uSun.x,.2,-uSun.z)),0.);
        vec3 V=normalize(cameraPosition-P); // tembus cahaya di pucuk hutan
        li+=uSunCol*sh*(1.-wall)*.16*pow(max(dot(-V,uSun),0.),3.);
        vec3 c=al*(li+flashes(P,N));
        float wet=step(.66,hsh)*lowl*(1.-smoothstep(.05,.16,slope))*(1.-rim)*(1.-sand); if(wet>.01){ vec3 r=reflect(-V,normalize(vec3(dn.x*.12,1.,dn.y*.12))); r.y=abs(r.y)+.02; c=mix(c,skyBase(normalize(r))*.8+uSunCol*sh*pow(max(dot(normalize(r),uSun),0.),300.)*2.,wet*(.25+.6*pow(1.-max(V.y,0.),2.))); }
        gl_FragColor=vec4(applyFog(c,P),1.);
      }`
  });
  W.terrMat = terrMat;
  const idx = new Uint32Array(CROWS * (NU - 1) * 6); let q = 0;
  for (let j = 0; j < CROWS; j++) for (let i = 0; i < NU - 1; i++) { const a = j * NU + i, b = a + 1, c = a + NU, d = c + 1; if ((i + j) & 1) { idx[q++] = a; idx[q++] = b; idx[q++] = d; idx[q++] = a; idx[q++] = d; idx[q++] = c; } else { idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; } }
  const index = new THREE.BufferAttribute(idx, 1);

  /* pohon */
  const atlas = treeAtlas(); await tick(.7, 'Menanam hutan');
  const treeMat = new THREE.ShaderMaterial({
    uniforms: uni({ uAt: { value: atlas } }), side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 iP; attribute vec4 iK; varying vec2 vUv,vQ; varying vec3 vP,vR,vU2,vF; varying vec4 vK; uniform float uTime;
      void main(){ vec3 b=(modelMatrix*vec4(iP.xyz,1.)).xyz; vec3 f=cameraPosition-b; f=normalize(f); vec3 r=normalize(vec3(f.z,0.,-f.x)); 
        float palm=step(.45,iK.x)*step(iK.x,.55); vec3 up=mix(normalize(cross(f,r)),vec3(0.,1.,0.),mix(.35,1.,palm)); up=normalize(up);
        float s=iP.w; vec2 q=position.xy; float sway=sin(uTime*1.3+iP.x)*.02*q.y;
        vec3 w=b+(r*(q.x*(iK.y>.5?-1.:1.)+sway)+up*(q.y-.06))*s; vQ=q; vUv=vec2((iK.x*4.+q.x+.5)/4.,q.y); vP=w; vR=r*(iK.y>.5?-1.:1.); vU2=up; vF=f; vK=iK;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: GLSL + /* glsl */`uniform sampler2D uAt; varying vec2 vUv,vQ; varying vec3 vP,vR,vU2,vF; varying vec4 vK;
      void main(){ vec4 t=texture(uAt,vUv); if(t.a<.42) discard; vec2 n=(t.rg-.5)*2.; vec3 N=normalize(vR*n.x+vU2*n.y+vF*.55);
        float g=t.b; vec3 al=mix(vec3(.020,.045,.012),vec3(.105,.155,.032),g*g*1.25); al=mix(al,al*vec3(1.9,1.25,.7),vK.w*.75); 
        float sh=smoothstep(-.035,.05,uSunTan-vK.z*1.5)*cloudShade(vP);
        float ao=mix(.35,1.,smoothstep(0.,.7,vQ.y))*(.45+.75*g);
        vec3 V=-vF; float tr=pow(max(dot(V,uSun),0.),4.)*.5*g;
        vec3 li=uSunCol*sh*(max(dot(N,uSun),0.)*.95+tr)*mix(.4,1.,ao)+mix(uAmbG,uAmbS,N.y*.5+.5)*ao;
        gl_FragColor=vec4(applyFog(al*(li+flashes(vP,N)),vP),1.); }`
  });
  const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);

  const rnd = mulberry(99);
  for (let k = 0; k < NC; k++) {
    const nv = (CROWS + 1) * NU, pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), ext = new Uint8Array(nv * 4);
    let ymax = 0;
    for (let j = 0; j <= CROWS; j++) {
      const J = (k * CROWS + j) % NS, s = (k * CROWS + j) * DS, c = cx(s), Jp = ((J + 1) % NS) * NU, Jm = ((J + NS - 1) % NS) * NU, tilt = cxd(s);
      for (let i = 0; i < NU; i++) {
        const v = j * NU + i, K = J * NU + i, h = H[K]; pos[v * 3] = c + hs[i]; pos[v * 3 + 1] = h; pos[v * 3 + 2] = -j * DS; if (h > ymax) ymax = h;
        const i0 = Math.max(0, i - 1), i1 = Math.min(NU - 1, i + 1), du = (H[J * NU + i1] - H[J * NU + i0]) / (hs[i1] - hs[i0]), dsv = (H[Jp + i] - H[Jm + i]) / (2 * DS) - du * tilt;
        let nx = -du, ny = 1, nzv = dsv; const l = 1 / Math.hypot(nx, ny, nzv);
        const lap = (H[J * NU + i0] + H[J * NU + i1] + H[Jp + i] + H[Jm + i]) * .25 - h, ao = Math.max(-1, Math.min(1, .75 - lap * .11 - (LOW[K] < 80 ? .12 : 0)));
        nor[v * 4] = nx * l * 127; nor[v * 4 + 1] = ny * l * 127; nor[v * 4 + 2] = nzv * l * 127; nor[v * 4 + 3] = ao * 127;
        ext[v * 4] = HZ[K]; ext[v * 4 + 1] = LOW[K];
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('nor', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('ext', new THREE.BufferAttribute(ext, 4, true)); g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(v3(cx((k + .5) * CLEN), ymax / 2, -CLEN / 2), 1560);
    const m = new THREE.Mesh(g, terrMat); m.matrixAutoUpdate = true; scene.add(m);
    // taburan pohon
    const n = 2600, P = [], KK = [];
    for (let t = 0; t < n * 2.2 && P.length < n * 4; t++) {
      const s = (k + rnd()) * CLEN, u = (rnd() < .5 ? -1 : 1) * (95 + Math.pow(rnd(), 1.7) * 760), h = groundAt(u, s); if (h < 2.4) continue;
      const sl = Math.hypot(groundAt(u + 5, s) - groundAt(u - 5, s), groundAt(u, s + 5) - groundAt(u, s - 5)) / 10;
      const cell = Math.round(pOf(u) * HALF + HALF), low = LOW[Math.round(wrapS(s) / DS) % NS * NU + cell] / 255, near = Math.abs(u) - halfW(s) < 60;
      if (sl > 1.25 || (sl > .75 && rnd() < .6)) continue; if (low > .5 && !near && h < 62 && rnd() < .955) continue;
      const beach = h < 9, r = rnd(), type = beach ? (r < .72 ? 2 : r < .85 ? 3 : 0) : low > .5 ? (r < .4 ? 2 : r < .7 ? 3 : 1) : r < .55 ? 0 : r < .93 ? 1 : 3;
      const size = type === 2 ? 15 + rnd() * 8 : type === 3 ? 13 + rnd() * 7 : 13 + rnd() * 13;
      P.push(cx(s) + u, h - .6, -(s - k * CLEN), size); KK.push(type * 63.75, rnd() < .5 ? 0 : 255, HZ[Math.round(wrapS(s) / DS) % NS * NU + cell], Math.pow(rnd(), 3) * 255);
    }
    const tg = new THREE.InstancedBufferGeometry(); tg.index = quad.index; tg.setAttribute('position', quad.attributes.position); tg.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); tg.setAttribute('iK', new THREE.InstancedBufferAttribute(new Uint8Array(KK), 4, true));
    const total = P.length / 4; tg.instanceCount = total; tg.boundingSphere = g.boundingSphere;
    const tm = new THREE.Mesh(tg, treeMat); scene.add(tm);
    W.chunks.push({ m, tm, total }); if (k % 5 === 4) await tick(.72 + .16 * k / NC, 'Menanam hutan');
  }

  /* peta tinggi untuk pantulan air dan garis pantai */
  const HU = 256, HR = 480, tex = new Uint16Array(HU * NS * 2), hf = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < NS; j++) for (let i = 0; i < HU; i++) { const u = (i + .5) / HU * 2 * HR - HR, k = (j * HU + i) * 2, p = (pOf(u) + 1) * HALF, a = p | 0; tex[k] = hf(groundAt(u, j * DS)); tex[k + 1] = hf(HZ[j * NU + a] / 255 * 1.5); }
  const ht = new THREE.DataTexture(tex, HU, NS, THREE.RGFormat, THREE.HalfFloatType); ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.wrapT = THREE.RepeatWrapping; ht.needsUpdate = true; U.uHt.value = ht;
  await tick(.9, 'Mengalirkan sungai');

  /* langit panorama: langit + awan volumetrik, dicicil tiap frame */
  const PW = 1024, PH = 384; W.pano = new THREE.WebGLRenderTarget(PW, PH, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping }); W.pano.texture.generateMipmaps = false; U.uPano.value = W.pano.texture;
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); fsq.frustumCulled = false; const fsS = new THREE.Scene(); fsS.add(fsq); const fsC = new THREE.Camera(); W.fs = { q: fsq, s: fsS, c: fsC };
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: uni({ uN3: { value: noise3D() }, uCov: { value: .47 } }), depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: GLSL.replace(/cameraPosition/g, 'vec3(0.)') + /* glsl */`uniform sampler3D uN3; uniform float uCov; varying vec2 vUv;
      float dens(vec3 p){ float h=(p.y-900.)/1100.; vec3 q=p*.000155+vec3(uTime*.0011,0.,uTime*.0006); float b=textureLod(uN3,q,0.).r; float d=b-mix(uCov,uCov+.22,h*h)-.10*(1.-smoothstep(0.,.12,h)); if(d<=0.) return 0.; d-=(1.-textureLod(uN3,q*4.7,0.).r)*.13; return max(d,0.)*3.4*smoothstep(0.,.08,h)*(1.-smoothstep(.75,1.,h)); }
      void main(){ float a=(vUv.x-.5)*6.2831853, y=vUv.y*vUv.y, c=sqrt(max(0.,1.-y*y)); vec3 d=vec3(sin(a)*c,y,-cos(a)*c);
        vec3 col=skyBase(d); float T=1.; vec3 L=vec3(0.);
        if(d.y>.012){ float t0=900./d.y,t1=2000./d.y; t1=min(t1,t0+9000.); const int N=26; float st=(t1-t0)/float(N); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
          float mu=dot(d,uSun); float ph=mix(.55,1.,0.)*(.32+1.9*pow(max(mu,0.),10.)+.55*pow(max(mu,0.),2.));
          for(int i=0;i<N;i++){ vec3 p=d*(t0+st*(float(i)+j)); float e=dens(p); if(e>.002){ float od=0.; vec3 sd=normalize(uSun+vec3(0.,.12,0.)); for(int k=1;k<=4;k++) od+=dens(p+sd*(70.*float(k*k)*.55)); 
              float lt=exp(-od*1.15)*.85+exp(-od*.28)*.22; float hh=clamp((p.y-900.)/1100.,0.,1.); vec3 S=uSunCol*lt*ph*.62+mix(uAmbG*.9+uHorS*.12,uAmbS*1.25,hh)*.62; float al=1.-exp(-e*st*.0085); L+=T*al*S; T*=1.-al; if(T<.02) break; } }
          float far=exp(-t0*.000055); L=mix(col*(1.-T),L,far); }
        gl_FragColor=vec4(col*T+L,T); }`
  });
  let strip = 0; const STR = 24;
  W.updateSky = full => {
    const rt = W.pano, old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; fsq.material = cloudMat;
    if (full) { rt.scissorTest = false; } else { rt.scissorTest = true; rt.scissor.set(Math.floor(strip * PW / STR), 0, Math.ceil(PW / STR) + 1, PH); strip = (strip + 1) % STR; }
    renderer.setRenderTarget(rt); renderer.render(fsS, fsC); renderer.setRenderTarget(old); renderer.autoClear = ac; rt.scissorTest = false;
  };
  const PANO = /* glsl */`uniform sampler2D uPano; vec4 pano(vec3 d){ return textureLod(uPano,vec2(atan(d.x,-d.z)/6.2831853+.5,sqrt(clamp(d.y,.0004,1.))),0.); }`;
  const domeMat = new THREE.ShaderMaterial({ uniforms: uni({}), side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: GLSL + PANO + /* glsl */`varying vec3 vD; void main(){ vec3 d=normalize(vD); vec4 p=pano(d); float m=dot(d,uSun); vec3 c=p.rgb+uSunCol*(smoothstep(.99955,.99975,m)*9.)*p.a*p.a; if(d.y<0.) c=mix(c,skyBase(normalize(vec3(d.x,.03,d.z))),1.); gl_FragColor=vec4(c,1.); }` });
  W.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), domeMat); W.dome.frustumCulled = false; W.dome.renderOrder = 5; scene.add(W.dome);

  /* gunung api di cakrawala */
  { const g = new THREE.BufferGeometry(), A = 96, R = 26, p = [], id = []; for (let r = 0; r <= R; r++) for (let a = 0; a <= A; a++) { const t = r / R, th = a / A * TAU, rr = 70 + t * 1900, rid = pn(a / A * 22, t * 2.2 + 3, 64, 22) * 90 * t * (1.15 - t) * 2.4 + pn(a / A * 9, 1.5, 64, 9) * 40 * (1 - t); p.push(Math.cos(th) * rr, Math.max(-80, 1180 * Math.pow(1 - t, 1.75) + rid - (r === 0 ? 60 : 0)), Math.sin(th) * rr); if (r < R && a < A) { const i = r * (A + 1) + a; id.push(i, i + 1, i + A + 1, i + 1, i + A + 2, i + A + 1); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals();
    const m = new THREE.ShaderMaterial({ uniforms: uni({}), side: THREE.DoubleSide, vertexShader: `varying vec3 vP,vN; varying float vH; void main(){ vN=normal; vH=position.y; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w*.99995; }`,
      fragmentShader: GLSL + `varying vec3 vP,vN; varying float vH; void main(){ vec3 N=normalize(vN); if(N.y<0.) N=-N; vec3 al=mix(vec3(.03,.05,.03),vec3(.13,.11,.10),smoothstep(350.,900.,vH)); vec3 c=al*(uSunCol*max(dot(N,uSun),0.)+uAmbS*.8); vec3 d=normalize(vP-cameraPosition); float hz=mix(.93,.66,smoothstep(0.,1000.,vH)); gl_FragColor=vec4(mix(c,skyFog(normalize(vec3(d.x,max(d.y,0.)*.6+.03,d.z))),hz),1.); }` });
    W.volcano = new THREE.Mesh(g, m); W.volcano.frustumCulled = false; W.volcano.renderOrder = 4; scene.add(W.volcano);
    // asap tipis di puncak
    const pm = new THREE.ShaderMaterial({ uniforms: uni({}), transparent: true, depthWrite: false, vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w*.9999; }`,
      fragmentShader: GLSL + `varying vec2 vUv; varying vec3 vP; void main(){ vec2 p=vUv; float x=p.x-.18-p.y*p.y*.55; float w=.035+p.y*.20; float n=texture(uNoise,vec2(p.x*.5-uTime*.004,p.y*.45-uTime*.012)).r; float a=smoothstep(w,0.,abs(x)+(n-.5)*.22*p.y)*smoothstep(1.,.5,p.y)*smoothstep(0.,.05,p.y); vec3 d=normalize(vP-cameraPosition); vec3 c=skyBase(vec3(d.x,.1,d.z))*.62+uSunCol*.05*(n+.3); gl_FragColor=vec4(c,a*.62); }` });
    W.plume = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1000), pm); W.plume.frustumCulled = false; W.plume.renderOrder = 6; scene.add(W.plume); }

  /* air */
  const waterMat = new THREE.ShaderMaterial({
    uniforms: uni({ uS0: { value: 0 }, uSteps: { value: 14 } }),
    vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: GLSL + PANO + /* glsl */`uniform sampler2D uHt; uniform float uS0; uniform int uSteps; varying vec3 vP;
      float rcx(float s){ return 165.*sin(${K1}*s)+28.*sin(${K2}*s+1.7)+120.*sin(${K3}*s+.6); }
      vec2 ht(vec3 p){ float s=-p.z; return textureLod(uHt,vec2((p.x-rcx(s))/${2 * HR}.+.5,s/${L}.+.5/${NS}.),0.).rg; }
      void main(){ vec3 P=vP; vec3 V=cameraPosition-P; float dist=length(V); V/=dist; vec2 h0=ht(P); float dep=max(-h0.x,0.);
        float K=1./${L}.; vec2 fl=vec2(0.,uTime);
        vec2 n1=texture(uNoise,P.xz*(1000.*K)+fl*.05).ba-.5, n2=texture(uNoise,P.zx*(380.*K)+fl.yx*.028).ba-.5, n3=texture(uNoise,P.xz*(90.*K)-fl*.007).ba-.5, n4=texture(uNoise,(P.xz+n2*6.)*(2600.*K)+fl.yx*.09).ba-.5;
        float f1=1./(1.+dist*.0055); vec2 n=n1*.42*f1+n2*.34*(.25+.75*f1)+n3*.13+n4*.30*f1*f1;
        vec3 N=normalize(vec3(n.x,1.,n.y)); vec3 R=reflect(-V,N); R.y=abs(R.y)+.008; R=normalize(R);
        // pantulan: rambat sinar di atas peta tinggi
        vec3 refl; float hit=0.; float t=6.; vec3 q; vec2 hh; 
        for(int i=0;i<uSteps;i++){ q=P+R*t; hh=ht(q); if(hh.x>q.y){ hit=1.; break; } t*=1.42; if(q.y>520.) break; }
        vec3 sk=pano(R).rgb;
        if(hit>.5){ float nn=texture(uNoise,q.zy*.012).r; float sl=smoothstep(-.03,.05,uSunTan-hh.y); vec3 al=mix(vec3(.045,.065,.025),vec3(.17,.135,.095),smoothstep(.42,.62,nn)); vec3 c=al*(uSunCol*sl*.36+uAmbS*.75); refl=applyFog(c,P+R*t); refl=mix(refl,sk,smoothstep(300.,480.,t)*.6); } else refl=sk;
        float c1=max(dot(N,V),0.); float F=.02+.98*pow(1.-c1,5.); F=min(F,.80);
        float sh=smoothstep(-.03,.05,uSunTan-h0.y)*mix(.6,1.,cloudShade(P))*jetShadow(P);
        vec3 amb=uAmbS*.75+uSunCol*sh*uSun.y*.75;
        vec3 deep=vec3(.006,.052,.062), shal=vec3(.045,.235,.205); vec3 body=mix(shal,deep,smoothstep(.0,10.,dep))*amb; body=mix(vec3(.30,.255,.17)*amb,body,smoothstep(.0,2.4,dep));
        vec3 Hf=normalize(V+uSun); float nh=max(dot(N,Hf),0.); float gl=pow(nh,mix(900.,170.,smoothstep(0.,900.,dist)))*mix(26.,7.,smoothstep(0.,900.,dist));
        vec3 c=mix(body,refl,F)+uSunCol*gl*sh*.55;
        float fo=texture(uNoise,P.xz*(1500.*K)+fl*.02).g; float foam=smoothstep(1.5,.0,dep+(fo-.5)*2.6+sin(uTime*1.1+P.x*.05)*.25)*.6+smoothstep(.80,.93,fo*(n1.x+.5)*1.75)*.10*f1;
        c=mix(c,(uAmbS*.8+uSunCol*sh*.33)*.85,clamp(foam,0.,1.)); c+=flashes(P,N)*vec3(.10,.11,.10)+flashes(P,normalize(N+R))*F*.35;
        gl_FragColor=vec4(applyFog(c,P),1.); }`
  });
  W.waterMat = waterMat; const wg = new THREE.PlaneGeometry(2600, 3700, 1, 1); wg.rotateX(-Math.PI / 2); W.water = new THREE.Mesh(wg, waterMat); W.water.frustumCulled = false; W.water.renderOrder = 1; scene.add(W.water);

  /* gerbang batu alam: lengkungan raksasa di atas sungai */
  W.arches = [2520, 7340, 11680].map((s0, n) => {
    const NA = 72, NB = 20, p = [], nn = [], ex = [], id = [], rs = groundAt(-125, s0), w = 142;
    const pt = (i, j) => { const a = Math.PI * (i / NA), b = j / NB * TAU, R1 = w, R2 = 212, thick = 24 + 20 * Math.abs(Math.cos(a)) ** 1.5, nx = nz(i * 9 + n * 300, j * 14, 60, 71), n2 = nz(i * 9 + n * 300, j * 14, 24, 72), r = thick * (1 + nx * .5 + n2 * .22), x = Math.cos(a) * (R1 + Math.cos(b) * r), y = Math.sin(a) * (R2 + Math.cos(b) * r * .8) - 12, z = Math.sin(b) * r * 1.15; return [x, y, z]; };
    for (let i = 0; i <= NA; i++) for (let j = 0; j <= NB; j++) { p.push(...pt(i, j)); ex.push(0, 0, 0, 0); if (i < NA && j < NB) { const a = i * (NB + 1) + j; id.push(a, a + 1, a + NB + 1, a + 1, a + NB + 2, a + NB + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); const N = g.attributes.normal.array; // pastikan normal keluar
    let sgn = 0; for (let i = 0; i < p.length; i += 3) { const a = Math.atan2(p[i + 1], p[i]); sgn += N[i + 2] * p[i + 2]; } const f = sgn < 0 ? -1 : 1;
    for (let i = 0; i < N.length; i += 3) nn.push(N[i] * f * 127, N[i + 1] * f * 127, N[i + 2] * f * 127, 60); g.setAttribute('nor', new THREE.BufferAttribute(new Int8Array(nn), 4, true)); g.setAttribute('ext', new THREE.BufferAttribute(new Uint8Array(ex), 4, true));
    const mm = new THREE.ShaderMaterial({ uniforms: terrMat.uniforms, vertexShader: terrMat.vertexShader, fragmentShader: terrMat.fragmentShader, side: THREE.DoubleSide }); const m = new THREE.Mesh(g, mm); m.rotation.y = -Math.atan(cxd(s0)); m.position.x = cx(s0); m.scale.setScalar(1); scene.add(m); return { s: s0, m };
  });

  /* tempat setiap bagian dunia menurut posisi kamera */
  W.place = (camS, origin, camPos, back = 160) => { // back = sejauh apa dunia digambar di belakang kamera
    const base = wrapS(camS);
    for (let k = 0; k < NC; k++) { let rel = k * CLEN - base; if (rel < -CLEN - back) rel += L; else if (rel > L - CLEN - back) rel -= L; const vis = rel < 3300, c = W.chunks[k]; c.m.visible = vis; c.tm.visible = vis && rel < W.Q.treeFar; if (!vis) continue; const z = -(camS + rel - origin); c.m.position.z = z; c.tm.position.z = z; c.tm.geometry.instanceCount = Math.floor(c.total * W.Q.trees * (rel > 1000 ? .6 : 1)); }
    for (const a of W.arches) { let rel = a.s - base; if (rel < -300 - back) rel += L; else if (rel > L - 300 - back) rel -= L; a.m.visible = rel < 3200; a.m.position.z = -(camS + rel - origin); a.rel = rel; }
    W.water.position.set(cx(camS + (back > 999 ? 0 : 1000)), 0, camPos.z - (back > 999 ? 0 : 1550)); W.water.scale.z = back > 999 ? 1.85 : 1; W.volcano.position.set(camPos.x * .97 - 620, -60, camPos.z - 3600); W.plume.position.set(W.volcano.position.x + 480, 1540, W.volcano.position.z);
    W.dome.position.copy(camPos); waterMat.uniforms.uSteps.value = W.Q.refl;
  };
  return W;
}
