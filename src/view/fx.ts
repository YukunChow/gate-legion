import * as THREE from 'three';
// 精灵图集 4x4：0烟 1烟 2火 3火 4焰 5枪口 6电 7星芒 8光点 9冲击圆 10/11焦痕 12迹 13漩涡 14十字光 15环
export const SP = { smoke: 0, smoke2: 1, fire: 2, fire2: 3, flame: 4, muzzle: 5, spark: 6, star: 7, glow: 8, disc: 9, scorch: 10, scorch2: 11, streak: 12, twirl: 13, cross: 14, ring: 15 };
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s0: number; s1: number; rot: number; vr: number; sp: number; r: number; g: number; b: number; a: number; add: number; drag: number; grav: number; world: boolean }
export interface PO { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; life: number; s0: number; s1?: number; rot?: number; vr?: number; sp: number; c: number | [number, number, number]; i?: number; a?: number; add?: number; drag?: number; grav?: number }
const tmp = new THREE.Color();
/** 粒子：预乘 alpha，单次 draw 同时支持叠加发光与普通混合。flat=true 时贴地（焦痕 / 冲击环） */
export class Sprites {
  mesh: THREE.Mesh; private ps: P[] = []; private i = 0; private a: Float32Array; private b: Float32Array; private c: Float32Array; private geo: THREE.InstancedBufferGeometry; private at: THREE.InstancedBufferAttribute[];
  constructor(private cap: number, atlas: THREE.Texture, private flat: boolean) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(cap * 4); this.b = new Float32Array(cap * 4); this.c = new Float32Array(cap * 4); this.at = [this.a, this.b, this.c].map((x, i) => { const t = new THREE.InstancedBufferAttribute(x, 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + 'ABC'[i], t); return t; });
    const m = new THREE.ShaderMaterial({ uniforms: { t: { value: atlas } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: `attribute vec4 iA,iB,iC; varying vec2 vU; varying vec4 vC; varying float vAdd;
        void main(){ float c=cos(iB.x),s=sin(iB.x); vec2 p=mat2(c,s,-s,c)*position.xy*iA.w; vec2 q=position.xy+.5; float k=iB.y; vU=(vec2(mod(k,4.),3.-floor(k/4.))+q)/4.; vC=iC; vAdd=iB.z;
        ${flat ? 'vec4 v=viewMatrix*vec4(iA.xyz+vec3(p.x,0.,-p.y),1.);' : 'vec4 v=viewMatrix*vec4(iA.xyz,1.); v.xy+=p;'} gl_Position=projectionMatrix*v; }`,
      fragmentShader: `uniform sampler2D t; varying vec2 vU; varying vec4 vC; varying float vAdd; void main(){ float m=texture2D(t,vU).r; float a=m*vC.a; if(a<.004) discard; gl_FragColor=vec4(vC.rgb*a,a*(1.-vAdd)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = flat ? 1 : 6;
  }
  add(o: PO) {
    let p = this.ps[this.i]; if (!p) p = this.ps[this.i] = {} as P; this.i = (this.i + 1) % this.cap; if (Array.isArray(o.c)) { p.r = o.c[0]; p.g = o.c[1]; p.b = o.c[2]; } else { tmp.setHex(o.c); p.r = tmp.r; p.g = tmp.g; p.b = tmp.b; } const k = o.i ?? 1; p.r *= k; p.g *= k; p.b *= k;
    p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx ?? 0; p.vy = o.vy ?? 0; p.vz = o.vz ?? 0; p.life = p.max = o.life; p.s0 = o.s0; p.s1 = o.s1 ?? o.s0; p.rot = o.rot ?? 0; p.vr = o.vr ?? 0; p.sp = o.sp; p.a = o.a ?? 1; p.add = o.add ?? 1; p.drag = o.drag ?? 0; p.grav = o.grav ?? 0;
  }
  clear() { for (const p of this.ps) p.life = 0; }
  update(dt: number, scroll: number) {
    let n = 0; const { a, b, c } = this;
    for (const p of this.ps) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) continue; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k - p.grav * dt; p.vz *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt + scroll; p.rot += p.vr * dt; if (!this.flat && p.grav > 0 && p.y < 0.05) { p.y = 0.05; p.vy *= -0.35; }
      const t = 1 - p.life / p.max, e = 1 - (1 - t) * (1 - t), i = n++ * 4; a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; a[i + 3] = p.s0 + (p.s1 - p.s0) * e; b[i] = p.rot; b[i + 1] = p.sp; b[i + 2] = p.add; c[i] = p.r; c[i + 1] = p.g; c[i + 2] = p.b; c[i + 3] = p.a * (this.flat && p.add < 0.5 ? Math.min(1, p.life / p.max * 2.5) : 1 - t * t); }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; for (const t of this.at) { t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; }
  }
}
/** 弹道：沿飞行方向拉伸的发光光束，白芯彩边 */
export class Tracers {
  mesh: THREE.Mesh; n = 0; private a: Float32Array; private b: Float32Array; private c: Float32Array; private geo: THREE.InstancedBufferGeometry; private at: THREE.InstancedBufferAttribute[];
  constructor(private cap: number) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(cap * 4); this.b = new Float32Array(cap * 4); this.c = new Float32Array(cap * 4); this.at = [this.a, this.b, this.c].map((x, i) => { const t = new THREE.InstancedBufferAttribute(x, 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + 'ABC'[i], t); return t; });
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 iA,iB,iC; varying vec2 q; varying vec4 vC; void main(){ q=vec2(position.x*2.,position.y); vC=iC; vec3 h=iA.xyz, t=iB.xyz; vec3 d=normalize(h-t); vec3 e=normalize(cameraPosition-h); vec3 s=normalize(cross(d,e)); vec3 p=mix(t,h,position.y)+s*position.x*iA.w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec2 q; varying vec4 vC; void main(){ float x=clamp(abs(q.x),0.,1.), y=clamp(q.y,0.,1.); float head=smoothstep(1.,.9,y); float t=pow(y,1.5)*head; float core=smoothstep(.34,.0,x)*pow(y,2.2)*head; float halo=pow(1.-x,2.4)*t; vec3 c=vC.rgb*halo*.62+mix(vC.rgb*.5,vec3(1.,.96,.88),.7)*core*1.25; gl_FragColor=vec4(c*vC.a,1.); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  begin() { this.n = 0; }
  put(hx: number, hy: number, hz: number, tx: number, ty: number, tz: number, w: number, r: number, g: number, b: number, al = 1) { if (this.n >= this.cap) return; const i = this.n++ * 4; this.a[i] = hx; this.a[i + 1] = hy; this.a[i + 2] = hz; this.a[i + 3] = w; this.b[i] = tx; this.b[i + 1] = ty; this.b[i + 2] = tz; this.c[i] = r; this.c[i + 1] = g; this.c[i + 2] = b; this.c[i + 3] = al; }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const t of this.at) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4); t.needsUpdate = true; } }
}
/** 伤害数字 */
export class Numbers {
  mesh: THREE.Mesh; private L: { x: number; y: number; z: number; t: number; s: string; big: boolean; vx: number }[] = []; private a: Float32Array; private b: Float32Array; private c: Float32Array; private geo: THREE.InstancedBufferGeometry; private at: THREE.InstancedBufferAttribute[]; private cap = 260;
  constructor() {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const k = cv.getContext('2d')!; k.font = '900 104px "GL Num", "Arial Black", sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.lineJoin = 'round'; '0123456789KM+-x!'.split('').forEach((ch, i) => { k.lineWidth = 16; k.strokeStyle = '#000'; k.strokeText(ch, i * 64 + 32, 68); k.fillStyle = '#fff'; k.fillText(ch, i * 64 + 32, 68); });
    const t = new THREE.CanvasTexture(cv); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(this.cap * 4); this.b = new Float32Array(this.cap * 4); this.c = new Float32Array(this.cap * 4); this.at = [this.a, this.b, this.c].map((x, i) => { const q = new THREE.InstancedBufferAttribute(x, 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + 'ABC'[i], q); return q; });
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { t: { value: t } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: `attribute vec4 iA,iB,iC; varying vec2 u; varying vec4 c; void main(){ u=vec2((iB.y+position.x+.5)/16.,position.y+.5); c=iC; vec4 v=viewMatrix*vec4(iA.xyz,1.); v.xy+=vec2(position.x*.5+iB.x*.40,position.y)*iA.w; gl_Position=projectionMatrix*v; }`, fragmentShader: `uniform sampler2D t; varying vec2 u; varying vec4 c; void main(){ vec4 k=texture2D(t,u); if(k.a<.02) discard; gl_FragColor=vec4(mix(vec3(.05,.03,.02),c.rgb,k.r),k.a*c.a); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
  }
  add(x: number, y: number, z: number, v: number, big: boolean) { const s = v >= 1e6 ? (v / 1e6).toFixed(0) + 'M' : v >= 10000 ? (v / 1000).toFixed(0) + 'K' : String(Math.max(1, Math.round(v))); if (this.L.length > 46) this.L.shift(); this.L.push({ x, y, z, t: 0, s: big ? s + '!' : s, big, vx: (Math.random() - 0.5) * 1.6 }); }
  update(dt: number, scroll: number) {
    let n = 0; this.L = this.L.filter(l => (l.t += dt) < 0.7);
    for (const l of this.L) { l.z += scroll; l.x += l.vx * dt; const p = l.t / 0.7, y = l.y + 1.5 * (1 - (1 - p) * (1 - p)), sc = (l.big ? 0.95 : 0.6) * (p < 0.14 ? 1.9 - p / 0.14 * 0.9 : 1), al = p > 0.65 ? 1 - (p - 0.65) / 0.35 : 1; for (let j = 0; j < l.s.length && n < this.cap; j++) { const i = n++ * 4; this.a[i] = l.x; this.a[i + 1] = y; this.a[i + 2] = l.z; this.a[i + 3] = sc; this.b[i] = j - (l.s.length - 1) / 2; this.b[i + 1] = '0123456789KM+-x!'.indexOf(l.s[j]); this.c[i] = l.big ? 1.5 : 1; this.c[i + 1] = l.big ? 0.62 : 0.96; this.c[i + 2] = l.big ? 0.08 : 0.9; this.c[i + 3] = al; } }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; for (const t of this.at) { t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; }
  }
}
