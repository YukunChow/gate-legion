import * as THREE from 'three';
import type { Vat } from './assets';
// 顶点动画贴图 + 实例化：一次 draw call 画出几百个各自带动作的单位
const HEAD = /* glsl */`
uniform highp sampler2D uPos; uniform highp sampler2D uNor; uniform ivec2 uVW;
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; varying vec2 vFx;
vec3 vatP(float f){ int i=int(f+.5)*uVW.x+gl_VertexID; return texelFetch(uPos, ivec2(i%uVW.y,i/uVW.y),0).xyz; }
vec3 vatN(float f){ int i=int(f+.5)*uVW.x+gl_VertexID; return normalize(texelFetch(uNor, ivec2(i%uVW.y,i/uVW.y),0).xyz*2.-1.); }
mat3 eul(vec3 e){ vec3 c=cos(e), s=sin(e); mat3 Y=mat3(c.x,0.,-s.x, 0.,1.,0., s.x,0.,c.x); mat3 X=mat3(1.,0.,0., 0.,c.y,s.y, 0.,-s.y,c.y); mat3 Z=mat3(c.z,s.z,0., -s.z,c.z,0., 0.,0.,1.); return Y*X*Z; }
`;
export interface CrowdOpt { map: THREE.Texture; nrm?: THREE.Texture; orm?: THREE.Texture; emit?: THREE.Texture; emitI?: number; rough?: number; metal?: number; rim: THREE.Color; cast?: boolean; env?: number }
export class Crowd {
  mesh: THREE.Mesh; a: Float32Array; b: Float32Array; c: Float32Array; n = 0; private geo: THREE.InstancedBufferGeometry; private at: THREE.InstancedBufferAttribute[];
  constructor(public vat: Vat, public cap: number, o: CrowdOpt) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.index = vat.geo.index; g.setAttribute('position', vat.geo.attributes.position); g.setAttribute('uv', vat.geo.attributes.uv);
    this.a = new Float32Array(cap * 4); this.b = new Float32Array(cap * 4); this.c = new Float32Array(cap * 4); this.at = [this.a, this.b, this.c].map((x, i) => { const t = new THREE.InstancedBufferAttribute(x, 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + 'ABC'[i], t); return t; });
    const m = new THREE.MeshStandardMaterial({ map: o.map, normalMap: o.nrm ?? null, roughnessMap: o.orm ?? null, metalnessMap: o.orm ?? null, roughness: o.orm ? 1 : o.rough ?? 0.55, metalness: o.orm ? 1 : o.metal ?? 0.35, emissiveMap: o.emit ?? null, emissive: o.emit ? 0xffffff : 0x000000, emissiveIntensity: o.emitI ?? 3, envMapIntensity: o.env ?? 1 });
    const U = { uPos: { value: vat.pos }, uNor: { value: vat.nor }, uVW: { value: new THREE.Vector2(vat.verts, vat.w) }, uRim: { value: o.rim } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', 'mat3 iR=eul(iB.xyz); vec3 objectNormal=iR*vatN(iC.x);').replace('#include <begin_vertex>', 'vec3 transformed=iR*mix(vatP(iC.x),vatP(iC.y),iC.z)*iA.w+iA.xyz; vFx=vec2(iC.w,iB.w);');
      s.fragmentShader = 'varying vec2 vFx; uniform vec3 uRim;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rimF=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6); totalEmissiveRadiance+=uRim*rimF;
        totalEmissiveRadiance+=vec3(1.,.93,.86)*vFx.x*1.15; totalEmissiveRadiance+= vFx.y>0. ? vec3(1.6,.42,.05)*vFx.y*(.25+diffuseColor.r) : vec3(.15,.85,1.5)*(-vFx.y);`);
    };
    m.customProgramCacheKey = () => 'vat' + (o.nrm ? 1 : 0) + (o.orm ? 1 : 0) + (o.emit ? 1 : 0);
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=eul(iB.xyz)*vatP(iC.x)*iA.w+iA.xyz;'); }; d.customProgramCacheKey = () => 'vatd';
    this.mesh = new THREE.Mesh(g, m); this.mesh.customDepthMaterial = d; this.mesh.frustumCulled = false; this.mesh.castShadow = o.cast ?? true; this.mesh.receiveShadow = true;
  }
  /** 换成简化网格。动作按顶点编号从贴图里取，所以只换三角形索引就行 */ detail(low: boolean) { this.geo.index = low ? this.vat.lod : this.vat.geo.index; }
  begin() { this.n = 0; }
  /** phase 0..1；fx: flash 白闪, tint >0 炽热 <0 传送青光 */
  put(x: number, y: number, z: number, scale: number, yaw: number, clip: string, phase: number, flash = 0, tint = 0, pitch = 0, roll = 0) {
    if (this.n >= this.cap) return; const i = this.n++ * 4, c = this.vat.clips[clip] ?? this.vat.clips.run, f = ((phase % 1) + 1) % 1 * c.count, f0 = Math.floor(f);
    this.a[i] = x; this.a[i + 1] = y; this.a[i + 2] = z; this.a[i + 3] = scale; this.b[i] = yaw; this.b[i + 1] = pitch; this.b[i + 2] = roll; this.b[i + 3] = tint; this.c[i] = c.start + f0 % c.count; this.c[i + 1] = c.start + (f0 + 1) % c.count; this.c[i + 2] = f - f0; this.c[i + 3] = flash;
  }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const t of this.at) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * 4); t.needsUpdate = true; } }
}
