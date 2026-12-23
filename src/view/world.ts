import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glb, tex } from './assets';
import { RW } from '../data';
const TL = 16.8;
interface ZoneCfg { fog: number; near: number; far: number; sun: number; sunI: number; hemi: [number, number, number]; env: number; tint: number; expo: number; sat: number; deep: number; mode: number; emit: number; towers: string; base: number; rot: number }
export const ZCFG: Record<number, ZoneCfg> = {
  1: { fog: 0xbcd6ee, near: 46, far: 235, sun: 0xfff0d8, sunI: 3.3, hemi: [0xcfe6ff, 0x5f7488, 0.75], env: 0.62, tint: 0xffffff, expo: 1.0, sat: 1.12, deep: 0x0d5f86, mode: 0, emit: 0.55, towers: 'cityD', base: -46, rot: 2.6 },
  2: { fog: 0xd98a58, near: 40, far: 215, sun: 0xffc08a, sunI: 3.4, hemi: [0xffc7a0, 0x8a3a20, 0.8], env: 0.6, tint: 0xfff4ea, expo: 1.02, sat: 1.1, deep: 0x2a0d08, mode: 1, emit: 2.2, towers: 'cliff', base: -40, rot: 3.6 },
  3: { fog: 0x2a2752, near: 34, far: 215, sun: 0xa9c4ff, sunI: 2.3, hemi: [0x8a86ff, 0x3a1c55, 1.0], env: 0.9, tint: 0xf4f0ff, expo: 1.14, sat: 1.16, deep: 0x090a1c, mode: 2, emit: 1.05, towers: 'cityN', base: -46, rot: 4.4 },
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), T = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const hash = (n: number) => { let x = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d); x ^= x >>> 15; x = Math.imul(x, 0x85ebca6b); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

export class World {
  root = new THREE.Group(); zone = 0; sun = new THREE.DirectionalLight(); hemi = new THREE.HemisphereLight();
  private road!: THREE.Mesh; private roadM!: THREE.MeshStandardMaterial; private inst: Record<string, THREE.InstancedMesh> = {}; private towers: THREE.InstancedMesh[] = []; private deep!: THREE.Mesh; private deepM: THREE.ShaderMaterial; private cars: THREE.InstancedMesh; private cache = new Map<number, Promise<{ apply(): void; free(): void; relight(): void }>>(); private want = 0; private pm: THREE.PMREMGenerator; private zg: THREE.Group | null = null; time = 0;
  constructor(private scene: THREE.Scene, private r: THREE.WebGLRenderer) {
    this.pm = new THREE.PMREMGenerator(r); scene.add(this.root, this.sun, this.sun.target, this.hemi); this.sun.position.set(-13, 24, 9); this.sun.target.position.set(0, 0, -9); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = -12; c.right = 12; c.top = 30; c.bottom = -24; c.near = 2; c.far = 70; this.sun.shadow.mapSize.set(1536, 2560); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.045;
    this.road = new THREE.Mesh(new THREE.PlaneGeometry(RW * 2, TL * 11), new THREE.MeshStandardMaterial()); this.road.rotation.x = -Math.PI / 2; this.road.position.z = -TL * 11 / 2 + 16; this.road.receiveShadow = true; this.root.add(this.road);
    this.deepM = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, f: { value: new THREE.Color() }, nf: { value: new THREE.Vector2() }, tm: { value: 0 }, sc: { value: 0 }, mode: { value: 0 } }, vertexShader: 'varying vec3 w; varying float d; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; vec4 v=viewMatrix*p; d=-v.z; gl_Position=projectionMatrix*v; }',
      fragmentShader: `varying vec3 w; varying float d; uniform vec3 c,f; uniform vec2 nf; uniform float tm,sc,mode;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),q=fract(p); q=q*q*(3.-2.*q); return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y); } float fb(vec2 p){ return n(p)*.5+n(p*2.1+3.)*.28+n(p*4.3+7.)*.15+n(p*9.1)*.07; }
        void main(){ vec2 p=vec2(w.x,w.z-sc); vec3 col;
          if(mode<.5){ float a=fb(p*.16+vec2(tm*.25,tm*.12)), b=fb(p*.42-vec2(tm*.4,0.)); float g=a*.6+b*.4; col=mix(c*.55,c*1.5,smoothstep(.3,.7,g)); col+=vec3(1.,1.02,1.)*smoothstep(.62,.72,b*.55+a*.5)*.75; }
          else if(mode<1.5){ float a=fb(p*.07+vec2(0.,tm*.03)); float v=1.-abs(fb(p*.13+a*1.5+vec2(tm*.02,0.))*2.-1.); float k=smoothstep(.84,.98,v); col=mix(vec3(.05,.018,.012),vec3(.16,.05,.03),a)+vec3(3.4,.72,.08)*k*k+vec3(.7,.1,.01)*smoothstep(.6,.95,v)*.7; }
          else { vec2 g=abs(fract(p/vec2(22.,26.))-.5); float rd=max(smoothstep(.455,.47,g.x),smoothstep(.46,.475,g.y)); vec2 cell=floor(p/vec2(22.,26.)); vec2 wq=fract(p*.9); float lit=step(.72,h(floor(p*.9)))*step(.25,wq.x)*step(.25,wq.y); vec3 nc=mix(vec3(1.,.15,.6),vec3(.1,.7,1.),h(cell)); col=vec3(.012,.014,.035)+lit*nc*.55*(1.-rd); float tr=step(.8,h(vec2(floor(p.x*.9),floor(p.y*.35+tm*sign(fract(p.x*.25)-.5)*3.)))); col+=rd*(vec3(.05,.05,.10)+tr*vec3(1.5,1.1,.7)*step(.3,fract(p.x*.9))); }
          float q=smoothstep(nf.x,nf.y,d); gl_FragColor=vec4(mix(col,f,q),1.); }` });
    this.deep = new THREE.Mesh(new THREE.PlaneGeometry(520, 420), this.deepM); this.deep.rotation.x = -Math.PI / 2; this.deep.position.set(0, -46, -150); this.root.add(this.deep);
    this.cars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.28, 1.9), new THREE.MeshBasicMaterial({ color: 0xffffff }), 36); this.cars.frustumCulled = false; for (let i = 0; i < 36; i++) this.cars.setColorAt(i, new THREE.Color().setHex(i % 2 ? 0xff5a3a : 0xbfeaff).multiplyScalar(2.4)); this.root.add(this.cars);
  }
  private load(z: number, gentle = false) {
    let p = this.cache.get(z); if (p) return p; const c = ZCFG[z];
    p = (async () => {
      const [bridge, city, col, nrm, orm, em, sky] = await Promise.all([glb('bridge' + z), glb(c.towers), tex(`road${z}_col`, true, true), tex(`road${z}_nrm`, false, true), tex(`road${z}_orm`, false, true), z > 1 ? tex(`road${z}_emit`, true, true) : null, tex('sky' + z)]);
      sky.mapping = THREE.EquirectangularReflectionMapping; let envRT = this.pm.fromEquirectangular(sky); const g = new THREE.Group(), inst: Record<string, THREE.InstancedMesh> = {}; const cnt: Record<string, number> = { rail: 18, lamp: 12, pylon: 4 };
      bridge.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mt = m.material as THREE.MeshStandardMaterial; mt.emissiveIntensity = z === 1 ? 1.6 : 2.6; const n = o.name.replace(/[^a-z]/g, ''); const im = new THREE.InstancedMesh(m.geometry, mt, cnt[n]); im.frustumCulled = false; im.receiveShadow = true; im.castShadow = n !== 'rail'; inst[n] = im; g.add(im); });
      // 斜拉索
      const cg: THREE.BufferGeometry[] = []; for (const s of [-1, 1]) for (const dz of [-23, -16, -9, 9, 16, 23]) { const a = new THREE.Vector3(s * 5.35, 16, 0), b = new THREE.Vector3(s * 4.8, 1, dz), l = a.distanceTo(b); const y = new THREE.CylinderGeometry(0.055, 0.055, l, 5, 1, true); y.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize())); y.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); cg.push(y); }
      const cb = new THREE.InstancedMesh(mergeGeometries(cg), new THREE.MeshStandardMaterial({ color: z === 1 ? 0xe8edf2 : 0x3a3d46, roughness: 0.5, metalness: 0.5 }), 4); cb.frustumCulled = false; inst.cable = cb; g.add(cb);
      const tw: THREE.InstancedMesh[] = []; city.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mt = m.material as THREE.MeshStandardMaterial; mt.emissiveIntensity = c.emit; mt.envMapIntensity = 1.2; const im = new THREE.InstancedMesh(m.geometry, mt, 40); im.frustumCulled = false; tw.push(im); g.add(im); });
      const rm = new THREE.MeshStandardMaterial({ map: col, normalMap: nrm, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, emissiveMap: em, emissive: em ? 0xffffff : 0, emissiveIntensity: z === 3 ? 2.4 : 2.2 }); for (const t of [col, nrm, orm, em]) if (t) { t.repeat.set(1, 11); t.anisotropy = 8; }
      const T = new Set<THREE.Texture>([sky]), G = new Set<THREE.BufferGeometry>(); g.traverse(o => { const m = o as THREE.InstancedMesh; if (!m.isMesh) return; G.add(m.geometry); for (const v of Object.values(m.material)) if (v instanceof THREE.Texture) T.add(v); }); for (const t of [col, nrm, orm, em]) if (t) T.add(t);
      // 战斗中换战区：贴图一帧传一张，免得切换那一刻卡一下
      if (gentle) for (const t of T) { this.r.initTexture(t); await new Promise(r => requestAnimationFrame(r)); }
      const free = () => { for (const t of T) { t.dispose(); (t.source.data as ImageBitmap | null)?.close?.(); } for (const x of G) x.dispose(); g.traverse(o => { if (o instanceof THREE.InstancedMesh) o.dispose(); }); envRT.dispose(); };
      return { free, relight: () => { envRT = this.pm.fromEquirectangular(sky); this.scene.environment = envRT.texture; }, apply: () => { if (this.zg) this.root.remove(this.zg); this.zg = g; this.root.add(g); this.inst = inst; this.towers = tw; this.roadM = rm; this.road.material = rm; this.scene.background = sky; this.scene.backgroundRotation.y = this.scene.environmentRotation.y = c.rot; this.scene.backgroundIntensity = z === 3 ? 0.9 : 1; this.scene.environment = envRT.texture; this.scene.environmentIntensity = c.env; } };
    })(); this.cache.set(z, p); p.catch(() => { if (this.cache.get(z) === p) this.cache.delete(z); }); return p; // 下载失败的不留，重试时重新下
  }
  preload(z: number) { void this.load(z, true).catch(() => { /* 真正要用时会再下一次 */ }); }
  /** 显卡上下文恢复后，环境反光是画出来的，要重画一遍 */
  async relight() { this.pm = new THREE.PMREMGenerator(this.r); (await this.cache.get(this.zone))?.relight(); }
  async set(z: number) {
    this.want = z; const { apply } = await this.load(z); if (this.want !== z) return; const same = this.zone === z; if (!same) { this.zone = z; apply(); } for (const [k, p] of this.cache) if (k !== z) { this.cache.delete(k); void p.then(x => x.free(), () => {}); } if (same) return; // 显存只留当前战区，手机上一个战区就有几十兆
    const c = ZCFG[z]; this.scene.fog = new THREE.Fog(c.fog, c.near, c.far); this.sun.color.setHex(c.sun); this.sun.intensity = c.sunI; this.hemi.color.setHex(c.hemi[0]); this.hemi.groundColor.setHex(c.hemi[1]); this.hemi.intensity = c.hemi[2]; const u = this.deepM.uniforms; u.c.value.setHex(c.deep); u.f.value.setHex(c.fog); u.nf.value.set(c.near + 30, c.far); u.mode.value = c.mode; this.deep.position.y = c.base;
  }
  update(dist: number, dt: number) {
    this.time += dt; if (!this.roadM) return; const off = (dist / TL) % 1; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'] as const) { const t = this.roadM[k]; if (t) t.offset.y = off - 16 / TL; }
    const u = this.deepM.uniforms; u.tm.value = this.time; u.sc.value = dist * 0.9; Q.identity(); S.set(1, 1, 1);
    const put = (im: THREE.InstancedMesh | undefined, step: number, from: number, f: (i: number, z: number, j: number) => void) => { if (!im) return; const i0 = Math.floor(dist / step) + from; for (let j = 0; j < im.count; j++) { const i = i0 + j; f(i, -(i * step - dist), j); } im.instanceMatrix.needsUpdate = true; };
    put(this.inst.rail, 8.4, -1, (_i, z, j) => { M.makeTranslation(0, -0.02, z); this.inst.rail.setMatrixAt(j, M); });
    put(this.inst.lamp, 12.6, 0, (i, z, j) => { if (i % 2) M.makeRotationY(Math.PI).setPosition(0, 0, z); else M.makeTranslation(0, 0, z); this.inst.lamp.setMatrixAt(j, M); });
    for (const k of ['pylon', 'cable']) put(this.inst[k], 58.8, 0, (_i, z, j) => { M.makeTranslation(0, 0, z); this.inst[k].setMatrixAt(j, M); });
    // 两侧城市 / 山岩：三排纵深，真实视差掠过
    const base = ZCFG[this.zone].base, rock = this.zone === 2, cn = this.towers.map(() => 0), N = this.towers.length;
    for (let row = 0; row < 3; row++) { const step = [21, 27, 36][row], i0 = Math.floor((dist * 0.9 - 14) / step), n = Math.ceil(240 / step); for (let j = 0; j < n; j++) for (const s of [-1, 1]) { const i = i0 + j, h1 = hash(i * 7 + row * 131 + (s > 0 ? 57 : 0)), h2 = hash(i * 13 + row * 17 + (s > 0 ? 91 : 3)), h3 = hash(i * 29 + row * 5 + (s > 0 ? 11 : 41)), k = Math.floor(h1 * N) % N, x = s * ([17.5, 36, 62][row] + h2 * [5, 12, 26][row]), sc = (rock ? 1.05 : 0.98) + h3 * 0.42 + row * 0.16; if (cn[k] >= 40) continue; T.set(x, base - 1, -(i * step - dist * 0.9) + (h2 - 0.5) * 8); Q.setFromAxisAngle(UP, rock ? h3 * 6.28 : Math.floor(h3 * 4) * Math.PI / 2); S.set(sc, sc * (0.92 + h2 * 0.45), sc); M.compose(T, Q, S); this.towers[k].setMatrixAt(cn[k]++, M); } }
    this.towers.forEach((t, k) => { t.count = cn[k]; t.instanceMatrix.needsUpdate = true; });
    Q.identity(); S.set(1, 1, 1); for (let i = 0; i < 36; i++) { const s = i % 2 ? 1 : -1, sp = (12 + hash(i) * 14) * (i % 4 < 2 ? 1 : -1), L = 190, z = ((hash(i * 3) * L + this.time * sp + dist) % L + L) % L - L + 12; T.set(s * (9.5 + hash(i * 5) * 7), -9 - hash(i * 7) * 16, z); M.compose(T, Q, S); this.cars.setMatrixAt(i, M); } this.cars.instanceMatrix.needsUpdate = true; this.cars.visible = !rock;
  }
  shadows(q: number) { this.sun.castShadow = q > 0; const s = this.sun.shadow; if (q === 1) s.mapSize.set(1024, 1536); else s.mapSize.set(1536, 2560); s.map?.dispose(); s.map = null; }
}
