// Partikel dihitung di GPU: api, asap, percikan, cipratan air, konfeti. Plus jejak uap di ujung sayap.
import * as THREE from '../vendor/three.min.js';
import { U, GLSL } from './world.js';
const MAX = 3600, R = Math.random, rs = () => R() * 2 - 1;
export const SMOKE = 0, FIRE = 1, SPARK = 2, CONF = 3, SPLASH = 4, GLOW = 5;
export class Particles {
  constructor(scene) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = {}; [['aP', 3], ['aV', 3], ['aT', 4], ['aK', 4], ['aC', 4]].forEach(([n, s]) => { const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); this.a[n] = at; });
    for (let i = 0; i < MAX; i++) this.a.aT.array[i * 4] = -999; this.i = 0; this.d0 = MAX; this.d1 = -1; g.instanceCount = MAX;
    this.m = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`uniform float uTime; attribute vec3 aP,aV; attribute vec4 aT,aK,aC; varying vec2 vQ; varying vec4 vC; varying vec4 vK; varying float vA; varying vec3 vW;
      void main(){ float dt=uTime-aT.x, a=dt/aT.y; if(dt<0.||a>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float dr=aK.z; vec3 w=aP+aV*(dr>.01?(1.-exp(-dr*dt))/dr:dt); w.y-=.5*aK.w*dt*dt; if(aK.x==4.) w.y=max(w.y,.1);
        float sz=mix(aT.z,aT.w,1.-pow(1.-a,2.2)); vec4 v=viewMatrix*vec4(w,1.); vec2 q=position.xy;
        if(aK.x==2.){ vec3 vel=aV*exp(-dr*dt); vel.y-=aK.w*dt; vec3 vv=(viewMatrix*vec4(vel,0.)).xyz; vec2 d=normalize(vv.xy+vec2(1e-4)); float l=clamp(length(vv.xy)*.022,1.,12.); v.xy+=(d*q.x*l+vec2(-d.y,d.x)*q.y)*sz; }
        else if(aK.x==3.){ float r=aK.y*60.+dt*(3.+aK.y*7.); v.xy+=mat2(cos(r),-sin(r),sin(r),cos(r))*(q*vec2(1.,.6*cos(dt*9.+aK.y*30.)))*sz; }
        else { float r=aK.y*6.28+dt*(aK.y-.5)*1.1; v.xy+=mat2(cos(r),-sin(r),sin(r),cos(r))*q*sz; }
        vQ=q; vC=aC; vK=aK; vA=a; vW=w; gl_Position=projectionMatrix*v; }`,
      fragmentShader: GLSL + /* glsl */`varying vec2 vQ; varying vec4 vC; varying vec4 vK; varying float vA; varying vec3 vW;
      void main(){ float k=vK.x, r=length(vQ); if(r>1.&&k!=3.) discard; vec3 c; float al=0.; vec3 em=vec3(0.); float near=smoothstep(3.,22.,length(vW-cameraPosition));
        vec2 nu=vQ*.16+vec2(vK.y*7.3,vK.y*3.1); 
        if(k<1.5){ float n=texture(uNoise,nu+vec2(0.,vA*.07)).r*.65+texture(uNoise,nu*2.7).r*.35; float body=1.-r; float d=smoothstep(.0,.55,body*1.35+(n-.5)*1.9-vA*(k<.5?.35:.55)); 
          vec2 g=vec2(texture(uNoise,nu+vec2(.012,0.)).r-texture(uNoise,nu-vec2(.012,0.)).r,texture(uNoise,nu+vec2(0.,.012)).r-texture(uNoise,nu-vec2(0.,.012)).r);
          vec3 Nv=normalize(vec3(vQ-g*5.,.7)); vec3 sv=(viewMatrix*vec4(uSun,0.)).xyz; float li=clamp(dot(Nv,sv)*.5+.5,0.,1.);
          c=vC.rgb*(uSunCol*li*li*.42+uAmbS*.8); al=d*vC.a*(1.-smoothstep(.55,1.,vA))*smoothstep(0.,.06,vA+.03);
          if(k>.5){ float heat=clamp((1.-vA*1.35)*(.55+n*.95)*(1.-r*.45),0.,1.5); em=mix(vec3(.9,.10,.01),mix(vec3(3.6,1.15,.16),vec3(7.,4.2,1.7),smoothstep(.65,1.15,heat)),smoothstep(.22,.7,heat))*smoothstep(.12,.5,heat)*d*1.5; al=d*(1.-smoothstep(.6,1.,vA))*.92; c=vec3(.045,.04,.038)*(uSunCol*li*.6+uAmbS); }
        } else if(k<2.5){ float e=smoothstep(1.,0.,abs(vQ.y))*smoothstep(1.,.2,abs(vQ.x)); em=vC.rgb*e*(1.-vA)*(1.-vA)*vC.a; c=vec3(0.); }
        else if(k<3.5){ c=vC.rgb*(uSunCol*.28+uAmbS*.9); al=1.-smoothstep(.75,1.,vA); em=vC.rgb*.12*al; }
        else if(k<4.5){ float n=texture(uNoise,nu*1.8).g; al=smoothstep(.15,.8,(1.-r)*1.3+(n-.5)*1.5)*vC.a*(1.-vA)*(1.-vA*.3); c=uAmbS*.75+uSunCol*.17; }
        else { em=vC.rgb*pow(1.-r,2.4)*vC.a*(1.-vA)*(1.-vA); c=vec3(0.); }
        if(k>3.5&&k<4.5) near*=smoothstep(14.,60.,length(vW-cameraPosition)); al*=near; em*=mix(.4,1.,near); if(al<.003&&dot(em,vec3(1.))<.003) discard; vec3 f=applyFog(c,vW); gl_FragColor=vec4(f*al+em,al); }` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; scene.add(this.mesh);
  }
  put(k, x, y, z, vx, vy, vz, life, s0, s1, col, a = 1, drag = 1.5, grav = 0, delay = 0) {
    const i = this.i, A = this.a; this.i = (i + 1) % MAX; A.aP.array.set([x, y, z], i * 3); A.aV.array.set([vx, vy, vz], i * 3); A.aT.array.set([U.uTime.value + delay, life, s0, s1], i * 4); A.aK.array.set([k, R(), drag, grav], i * 4); A.aC.array.set([col[0], col[1], col[2], a], i * 4);
    if (i < this.d0) this.d0 = i; if (i > this.d1) this.d1 = i;
  }
  flush() { if (this.d1 < 0) return; for (const n in this.a) { const b = this.a[n]; b.clearUpdateRanges(); b.addUpdateRange(this.d0 * b.itemSize, (this.d1 - this.d0 + 1) * b.itemSize); b.needsUpdate = true; } this.d0 = MAX; this.d1 = -1; }
  shift(dz) { const p = this.a.aP.array; for (let i = 2; i < p.length; i += 3) p[i] += dz; this.d0 = 0; this.d1 = MAX - 1; }
  // vz = kecepatan ikut maju (negatif = searah jet)
  boom(p, vz, k = 1) {
    const { x, y, z } = p; this.put(GLOW, x, y, z, 0, 0, vz, .32, 20 * k, 40 * k, [6, 3.2, 1.3], 1, .2);
    for (let i = 0; i < 16; i++) this.put(FIRE, x + rs() * 3 * k, y + rs() * 3 * k, z + rs() * 3 * k, rs() * 24 * k, rs() * 20 * k + 5, vz + rs() * 22 * k, .75 + R() * .6, 3 * k, (9 + R() * 6) * k, [1, 1, 1], 1, 1.7, -3);
    for (let i = 0; i < 13; i++) this.put(SMOKE, x + rs() * 4 * k, y + rs() * 4 * k, z + rs() * 4 * k, rs() * 17 * k, rs() * 13 * k + 6, vz + rs() * 15 * k, 1.5 + R() * 1.2, 4 * k, (13 + R() * 9) * k, [.20, .18, .165], .62, 1.5, -2, .34);
    for (let i = 0; i < 34; i++) { const a = R() * 6.28, b = R() * 2 - 1, q = Math.sqrt(1 - b * b), v = (35 + R() * 75) * k; this.put(SPARK, x, y, z, Math.cos(a) * q * v, b * v + 12, vz + Math.sin(a) * q * v, .5 + R() * .8, .22 * k, .06, [6, 2.6, .7], 1.6, .9, 26); }
  }
  confetti(p, vz, cols) {
    const { x, y, z } = p; this.put(GLOW, x, y, z, 0, 0, vz, .5, 26, 52, [5, 4, 2], 1, .1);
    for (let i = 0; i < 130; i++) { const a = R() * 6.28, b = R() * 2 - 1, q = Math.sqrt(1 - b * b), v = 14 + R() * 44; this.put(CONF, x + Math.cos(a) * q * 6, y + b * 6, z + Math.sin(a) * q * 6, Math.cos(a) * q * v, b * v + 10, vz + Math.sin(a) * q * v, 1.4 + R() * 1.4, .75 + R() * .6, .55, cols[i % cols.length], 1, 1.3, 9); }
    for (let i = 0; i < 46; i++) { const a = R() * 6.28, b = R() * 2 - 1, q = Math.sqrt(1 - b * b), v = 60 + R() * 40; this.put(SPARK, x, y, z, Math.cos(a) * q * v, b * v, vz + Math.sin(a) * q * v, .8 + R() * .5, .3, .08, [5, 3.4, 1], 1.8, 1.4, 14); }
  }
  splash(p, vz, k = 1) { const { x, z } = p; for (let i = 0; i < 40; i++) { const a = R() * 6.28, r = R(); this.put(SPLASH, x + Math.cos(a) * r * 4 * k, 0, z + Math.sin(a) * r * 4 * k, Math.cos(a) * r * 13 * k, (26 + R() * 34) * k * (1.15 - r * .7), vz * .5 + Math.sin(a) * r * 13 * k, 1.1 + R() * .9, 1.6 * k, (5 + R() * 4) * k, [1, 1, 1], .6, .5, 38); } }
}

export class Ribbon { // jejak uap ujung sayap
  constructor(scene, n = 34, col = [1, 1, 1]) {
    this.n = n; this.pts = []; const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 6); this.al = new Float32Array(n * 2); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('al', new THREE.BufferAttribute(this.al, 1).setUsage(THREE.DynamicDrawUsage)); const id = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; id.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(id);
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Vector3(...col) }, uAmbS: U.uAmbS, uSunCol: U.uSunCol }, vertexShader: `attribute float al; varying float vA; void main(){ vA=al; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: `varying float vA; uniform vec3 uC,uAmbS,uSunCol; void main(){ gl_FragColor=vec4(uC*(uAmbS*.9+uSunCol*.25),vA); }` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 15; scene.add(this.mesh);
  }
  push(p, a, cam) { this.pts.unshift({ x: p.x, y: p.y, z: p.z, a }); if (this.pts.length > this.n) this.pts.pop(); const d = V1, c = V2, P = this.pts, N = P.length;
    for (let i = 0; i < this.n; i++) { const q = P[Math.min(i, N - 1)], r = P[Math.min(i + 1, N - 1)], s = P[Math.max(0, Math.min(i, N - 1) - 1)]; d.set(r.x - s.x, r.y - s.y, r.z - s.z); c.set(q.x - cam.x, q.y - cam.y, q.z - cam.z).cross(d).normalize().multiplyScalar(.07 + i * .012); const o = i * 6; this.p[o] = q.x + c.x; this.p[o + 1] = q.y + c.y; this.p[o + 2] = q.z + c.z; this.p[o + 3] = q.x - c.x; this.p[o + 4] = q.y - c.y; this.p[o + 5] = q.z - c.z; this.al[i * 2] = this.al[i * 2 + 1] = i >= N - 1 ? 0 : q.a * (1 - i / this.n) ** 1.5; }
    this.g.attributes.position.needsUpdate = this.g.attributes.al.needsUpdate = true; }
  shift(dz) { this.pts.forEach(p => { p.z += dz; }); } clear() { this.pts.length = 0; this.al.fill(0); this.g.attributes.al.needsUpdate = true; }
}
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
