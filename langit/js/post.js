// Efek kamera: motion blur, bloom, berkas cahaya, warna film. Tingkat grafik turun sendiri kalau laptop ngos-ngosan.
import * as THREE from '../vendor/three.min.js';
import { U, exposure } from './world.js';
export const TIERS = {
  tinggi: { n: 'Tinggi', dpr: 1.5, msaa: 4, trees: 1, treeFar: 2500, refl: 14, blur: 8, rays: 1, post: 1 },
  sedang: { n: 'Sedang', dpr: .9, msaa: 2, trees: .55, treeFar: 1700, refl: 8, blur: 5, rays: 1, post: 2 },
  hemat: { n: 'Hemat', dpr: .8, msaa: 0, trees: .3, treeFar: 1300, refl: 5, blur: 0, rays: 0, post: 2 }
};
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export class Post {
  constructor(renderer) {
    this.r = renderer; this.scale = 1; this.sc = new THREE.Scene(); this.cam = new THREE.Camera(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); this.prev = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.inv = new THREE.Matrix4(); this.hasPrev = false; this.hurt = 0; this.boost = 0;
    const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    this.bright = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec3 s=min(textureLod(t,vUv+(vec2(x,y)-.5)*2.*px,0.).rgb,vec3(14.)); c+=s/(1.+max(s.r,max(s.g,s.b))*.12);} c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.9,2.6,l),1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.down = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture(t,vUv).rgb*4.; c+=texture(t,vUv+px*vec2(1.5,1.5)).rgb+texture(t,vUv+px*vec2(-1.5,1.5)).rgb+texture(t,vUv+px*vec2(1.5,-1.5)).rgb+texture(t,vUv-px*1.5).rgb; gl_FragColor=vec4(c/8.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.up = M(`varying vec2 vUv; uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); c+=(texture(t,vUv+px*vec2(1.,1.)).rgb+texture(t,vUv+px*vec2(-1.,1.)).rgb+texture(t,vUv+px*vec2(1.,-1.)).rgb+texture(t,vUv-px).rgb)*2.; c+=texture(t,vUv+px*vec2(2.,0.)).rgb+texture(t,vUv-px*vec2(2.,0.)).rgb+texture(t,vUv+px*vec2(0.,2.)).rgb+texture(t,vUv-px*vec2(0.,2.)).rgb; gl_FragColor=vec4(texture(b,vUv).rgb+c/12.*k,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.fin = M(/* glsl */`varying vec2 vUv; uniform sampler2D t,b,d; uniform mat4 inv,prv; uniform vec3 cam; uniform vec2 px,sun; uniform float ex,time,hurt,sunOn,flash,sat; uniform float bk; uniform int nb,nr;
      vec3 aces(vec3 x){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=A*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(B*x,0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 uv=vUv; vec3 c=texture(t,uv).rgb; 
        if(nb>0){ float z=texture(d,uv).r; vec4 w=inv*vec4(uv*2.-1.,z*2.-1.,1.); w/=w.w; float dist=length(w.xyz-cam); vec4 p=prv*vec4(w.xyz,1.); vec2 v=(uv-(p.xy/p.w*.5+.5))*bk; float l=length(v); v*=min(1.,.045/max(l,1e-5)); float m=smoothstep(30.,60.,dist)*step(.0,p.w); v*=m;
          if(length(v)>px.x*.8){ float j=h(gl_FragCoord.xy+time)-.5; float tot=1.; for(int i=0;i<nb;i++){ vec2 q=uv+v*((float(i)+.5+j)/float(nb)-.5)*1.6; float zq=textureLod(d,q,0.).r; float ok=step(.985,zq); c+=min(textureLod(t,q,0.).rgb,vec3(12.))*ok; tot+=ok; } c/=tot; } }
        vec3 bl=texture(b,uv).rgb; c+=bl*.105;
        if(nr>0&&sunOn>.01){ vec2 dl=(sun-uv)/float(nr)*.75; vec2 q=uv+dl*h(gl_FragCoord.xy); vec3 g=vec3(0.); float k=1.; for(int i=0;i<nr;i++){ g+=textureLod(b,q,0.).rgb*k; k*=.93; q+=dl; } c+=g/float(nr)*.30*sunOn; }
        c*=ex; float vg=length((uv-.5)*vec2(1.05,.95)); c*=1.-smoothstep(.38,.95,vg)*.48;
        c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c=mix(c,c*c*(3.-2.*c),.22); c+=mix(vec3(-.006,.004,.012),vec3(.012,.004,-.010),smoothstep(.1,.8,l));
        c=mix(c,vec3(.85,.08,.05)*(.4+l),hurt*smoothstep(.25,.85,vg)); c=mix(c,vec3(1.,.97,.9),flash);
        c=pow(max(c,0.),vec3(1./2.2)); c+=(h(gl_FragCoord.xy*.7+fract(time)*91.)-.5)*.022; gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, d: { value: null }, inv: { value: this.inv }, prv: { value: this.prev }, cam: { value: new THREE.Vector3() }, px: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector2() }, ex: { value: 1 }, time: { value: 0 }, hurt: { value: 0 }, sunOn: { value: 0 }, flash: { value: 0 }, sat: { value: 1.16 }, bk: { value: .6 }, nb: { value: 8 }, nr: { value: 20 } });
  }
  size(w, h, Q) {
    this.Q = Q; const k = Math.min(window.devicePixelRatio || 1, Q.dpr) * this.scale; const W = Math.max(2, Math.round(w * k)), Hh = Math.max(2, Math.round(h * k)); if (this.W === W && this.H === Hh && this.ms === Q.msaa) return; this.W = W; this.H = Hh; this.ms = Q.msaa; this.free();
    this.r.setPixelRatio(1); this.r.setSize(W, Hh, false); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.a = new THREE.WebGLRenderTarget(W, Hh, Object.assign({ samples: Q.msaa }, o)); this.a.depthTexture = new THREE.DepthTexture(W, Hh, THREE.UnsignedIntType); this.a.texture.generateMipmaps = false;
    this.mips = []; let x = W >> Q.post, y = Hh >> Q.post; /* post = seberapa kecil ukuran awal bloom */ for (let i = 0; i < 7 - Q.post && x > 4 && y > 4; i++) { this.mips.push([new THREE.WebGLRenderTarget(x, y, Object.assign({ depthBuffer: false }, o)), new THREE.WebGLRenderTarget(x, y, Object.assign({ depthBuffer: false }, o))]); x >>= 1; y >>= 1; } this.hasPrev = false;
  }
  free() { if (this.a) { this.a.depthTexture.dispose(); this.a.dispose(); this.mips.forEach(m => m.forEach(t => t.dispose())); } }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, cam, dt) {
    const r = this.r, Q = this.Q; r.setRenderTarget(this.a); r.render(scene, cam);
    const b = this.bright.uniforms; b.t.value = this.a.texture; b.px.value.set(Q.post / this.W, Q.post / this.H); this.pass(this.bright, this.mips[0][0]);
    for (let i = 1; i < this.mips.length; i++) { const s = this.mips[i - 1][0]; this.down.uniforms.t.value = s.texture; this.down.uniforms.px.value.set(1 / s.width, 1 / s.height); this.pass(this.down, this.mips[i][0]); }
    let last = this.mips[this.mips.length - 1][0]; for (let i = this.mips.length - 2; i >= 0; i--) { const u = this.up.uniforms; u.t.value = last.texture; u.b.value = this.mips[i][0].texture; u.px.value.set(1 / last.width, 1 / last.height); this.pass(this.up, this.mips[i][1]); last = this.mips[i][1]; }
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.inv.copy(this.vp).invert();
    const f = this.fin.uniforms, p = SV.copy(U.uSun.value).multiplyScalar(1000).add(cam.position).project(cam), fr = CV.set(0, 0, -1).transformDirection(cam.matrixWorld).dot(U.uSun.value);
    f.sun.value.set(p.x * .5 + .5, p.y * .5 + .5); f.sunOn.value = fr > 0 ? Math.max(0, 1 - Math.max(Math.abs(p.x), Math.abs(p.y)) / 1.9) : 0; f.t.value = this.a.texture; f.b.value = last.texture; f.d.value = this.a.depthTexture; f.cam.value.copy(cam.position); f.px.value.set(1 / this.W, 1 / this.H); f.ex.value = exposure; f.time.value = U.uTime.value; f.hurt.value = this.hurt; f.bk.value = .62 * Math.min(1.4, .0167 / Math.max(.004, dt)); f.nb.value = this.hasPrev ? Q.blur : 0; f.nr.value = Q.rays ? 12 : 0;
    this.pass(this.fin, null); this.prev.copy(this.vp); this.hasPrev = true;
  }
  // kamera pindah titik nol: gambar sebelumnya tidak bisa dibandingkan
  cut() { this.hasPrev = false; }
}
const SV = new THREE.Vector3(), CV = new THREE.Vector3();
