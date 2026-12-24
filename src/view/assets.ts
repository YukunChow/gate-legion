import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { plat } from '../platform';

export interface Clip { start: number; count: number; dur: number }
export interface Vat { verts: number; w: number; clips: Record<string, Clip>; geo: THREE.BufferGeometry; /** 简化网格的索引，“省电”画质用 */ lod: THREE.BufferAttribute; pos: THREE.DataTexture; nor: THREE.DataTexture }

export function tex(name: string, srgb = true, repeat = false): Promise<THREE.Texture> {
  return plat.texture(name).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = true; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; });
}
export const glb = (name: string): Promise<GLTF> => plat.glb(name);

/** 顶点动画文件是预先 gzip 过的；服务器若已自动解压则直接用 */
async function inflate(b: ArrayBuffer): Promise<ArrayBuffer> {
  const h = new Uint8Array(b, 0, 2); return h[0] === 0x1f && h[1] === 0x8b ? plat.gunzip(b) : b;
}
export async function vat(name: string): Promise<Vat> {
  const buf = await inflate(await plat.read(`models/${name}.vat`)); const n = new Uint32Array(buf, 0, 1)[0]; const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  let o = 4 + n; const uv = new Float32Array(buf, o, h.verts * 2); o += uv.byteLength; const idx = new Uint32Array(buf, o, h.tris * 3); o += idx.byteLength;
  const P = new Uint16Array(buf, o, h.w * h.h * 4); o += P.byteLength; const N = new Uint8Array(buf, o, h.w * h.h * 4); o += N.byteLength; const low = h.lod ? new Uint32Array(buf, o, h.lod * 3) : idx; // 浏览器可能还缓存着没有简化网格的旧文件
  const uv2 = uv.slice(); for (let i = 1; i < uv2.length; i += 2) uv2[i] = 1 - uv2[i]; // 导出时按 glTF 约定翻转过，这里贴图 flipY=true
  const pos = new THREE.DataTexture(P, h.w, h.h, THREE.RGBAFormat, THREE.HalfFloatType); pos.needsUpdate = true; const nor = new THREE.DataTexture(N, h.w, h.h, THREE.RGBAFormat, THREE.UnsignedByteType); nor.needsUpdate = true;
  const geo = new THREE.BufferGeometry(); const p0 = new Float32Array(h.verts * 3); for (let i = 0; i < h.verts; i++) for (let k = 0; k < 3; k++) p0[i * 3 + k] = THREE.DataUtils.fromHalfFloat(P[i * 4 + k]);
  geo.setAttribute('position', new THREE.BufferAttribute(p0, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv2, 2)); const ix = (a: Uint32Array) => new THREE.BufferAttribute(h.verts < 65536 ? new Uint16Array(a) : a.slice(), 1); geo.setIndex(ix(idx));
  return { verts: h.verts, w: h.w, clips: h.clips, geo, lod: ix(low), pos, nor };
}
