// 平台层（网页版）：读资源、解压、画布、音频上下文。微信版在 wechat/src/platform.ts，打包时按同名接口替换
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
const BASE = import.meta.env.BASE_URL + 'assets/';
const texLoader = new THREE.TextureLoader(), gltf = new GLTFLoader();

export const plat = {
  /** 数字字体的字体族名 */
  num: '"GL Num"',
  /** 平台自带的震动，参数是优先级 0–5；网页版没有，走 navigator.vibrate */
  buzz: null as ((prio: number) => void) | null,
  dpr: () => window.devicePixelRatio || 1,
  /** 自动画质从哪一档起步：2 高、1 中、0 省电 */
  tier: 2,
  canvas(w: number, h: number): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; },
  texture: (name: string): Promise<THREE.Texture> => texLoader.loadAsync(`${BASE}tex/${name}.webp`),
  glb: (name: string): Promise<GLTF> => gltf.loadAsync(`${BASE}models/${name}.glb`),
  /** path 相对 assets 目录 */
  async read(path: string): Promise<ArrayBuffer> { const r = await fetch(BASE + path); if (!r.ok) throw new Error(`${path} ${r.status}`); return r.arrayBuffer(); },
  async gunzip(b: ArrayBuffer): Promise<ArrayBuffer> {
    if ('DecompressionStream' in window) return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const { gunzipSync } = await import('three/addons/libs/fflate.module.js'); return gunzipSync(new Uint8Array(b)).slice().buffer as ArrayBuffer;
  },
  audioContext(): AudioContext | null { const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; return C ? new C() : null; },
};
