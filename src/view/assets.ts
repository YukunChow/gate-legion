import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

export interface Clip { start: number; count: number; dur: number }
export interface Vat { verts: number; w: number; clips: Record<string, Clip>; geo: THREE.BufferGeometry; pos: THREE.DataTexture; nor: THREE.DataTexture }
const BASE = import.meta.env.BASE_URL + 'assets/';
const texLoader = new THREE.TextureLoader(), gltf = new GLTFLoader();

export function tex(name: string, srgb = true, repeat = false): Promise<THREE.Texture> {
  return texLoader.loadAsync(`${BASE}tex/${name}.webp`).then(t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = true; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; });
}
export const glb = (name: string): Promise<GLTF> => gltf.loadAsync(`${BASE}models/${name}.glb`);

/** 顶点动画文件是预先 gzip 过的；服务器若已自动解压则直接用 */
async function inflate(b: ArrayBuffer): Promise<ArrayBuffer> {
  const h = new Uint8Array(b, 0, 2); if (h[0] !== 0x1f || h[1] !== 0x8b) return b; if ('DecompressionStream' in window) return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const { gunzipSync } = await import('three/addons/libs/fflate.module.js'); return gunzipSync(new Uint8Array(b)).slice().buffer as ArrayBuffer;
}
export async function vat(name: string): Promise<Vat> {
  const r = await fetch(`${BASE}models/${name}.vat`); if (!r.ok) throw new Error(`${name}.vat ${r.status}`); const buf = await inflate(await r.arrayBuffer()); const n = new Uint32Array(buf, 0, 1)[0]; const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  let o = 4 + n; const uv = new Float32Array(buf, o, h.verts * 2); o += uv.byteLength; const idx = new Uint32Array(buf, o, h.tris * 3); o += idx.byteLength;
  const P = new Uint16Array(buf, o, h.w * h.h * 4); o += P.byteLength; const N = new Uint8Array(buf, o, h.w * h.h * 4);
  const uv2 = uv.slice(); for (let i = 1; i < uv2.length; i += 2) uv2[i] = 1 - uv2[i]; // 导出时按 glTF 约定翻转过，这里贴图 flipY=true
  const pos = new THREE.DataTexture(P, h.w, h.h, THREE.RGBAFormat, THREE.HalfFloatType); pos.needsUpdate = true; const nor = new THREE.DataTexture(N, h.w, h.h, THREE.RGBAFormat, THREE.UnsignedByteType); nor.needsUpdate = true;
  const geo = new THREE.BufferGeometry(); const p0 = new Float32Array(h.verts * 3); for (let i = 0; i < h.verts; i++) for (let k = 0; k < 3; k++) p0[i * 3 + k] = THREE.DataUtils.fromHalfFloat(P[i * 4 + k]);
  geo.setAttribute('position', new THREE.BufferAttribute(p0, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv2, 2)); geo.setIndex(new THREE.BufferAttribute(h.verts < 65536 ? new Uint16Array(idx) : idx.slice(), 1));
  return { verts: h.verts, w: h.w, clips: h.clips, geo, pos, nor };
}
