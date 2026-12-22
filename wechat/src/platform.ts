// 平台层（微信版），接口与 src/platform/index.ts 一致。资源按分包存放，用到时才下载
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
import type { plat as Web } from '../../src/platform';
/** 打包时生成：资源原名 → [分包, 包内文件] */
declare const __MANIFEST__: Record<string, [string, string]>;

const fs = wx.getFileSystemManager(), packs = new Map<string, Promise<void>>();
/** 分包下载进度 0–1 */
export const packProgress: Record<string, number> = {};
export function pack(name: string): Promise<void> {
  let p = packs.get(name); if (p) return p;
  p = new Promise<void>((ok, no) => { const t = wx.loadSubpackage({ name, complete: () => {}, success: () => { packProgress[name] = 1; ok(); }, fail: e => no(new Error(`分包 ${name}：${e.errMsg}`)) }); t?.onProgressUpdate?.(r => { packProgress[name] = r.progress / 100; }); });
  packs.set(name, p); p.catch(() => packs.delete(name)); return p;
}
async function locate(path: string): Promise<string> { const m = __MANIFEST__[path]; if (!m) throw new Error('资源不在包里：' + path); await pack(m[0]); return `pk/${m[0]}/${m[1]}`; }
const readFile = (filePath: string) => new Promise<ArrayBuffer>((ok, no) => fs.readFile({ filePath, success: r => ok(r.data as ArrayBuffer), fail: e => no(new Error(`${filePath}：${e.errMsg}`)) }));
export const image = async (path: string) => { const src = await locate(path); return new Promise<HTMLImageElement>((ok, no) => { const i = wx.createImage() as unknown as HTMLImageElement; i.onload = () => ok(i); i.onerror = () => no(new Error('图片解码失败：' + src)); i.src = src; }); };
const texture = async (path: string) => { const t = new THREE.Texture(await image(path)); t.needsUpdate = true; return t; };

// 模型里的贴图在打包时拆成了独立图片，这里接管读取；three 会吞掉贴图错误，所以要自己记下来
export const loadErrors: string[] = [];
const mgr = new THREE.LoadingManager(); mgr.addHandler(/\.(jpg|png)$/, { load(url: string, ok: (t: THREE.Texture) => void, _p: unknown, no: (e: unknown) => void) { texture(url).then(ok, e => { loadErrors.push(String(e.message ?? e)); no(e); }); } } as unknown as THREE.Loader);
const gltf = new GLTFLoader(mgr);

const win = wx.getWindowInfo(); let numFont = 'sans-serif';
const BUZZ = ['light', 'medium', 'medium', 'heavy', 'heavy', 'heavy'] as const;
export const plat: typeof Web = {
  get num() { return numFont; },
  buzz: prio => { if (prio >= 5) wx.vibrateLong({}); else wx.vibrateShort({ type: BUZZ[prio] ?? 'medium' }); },
  dpr: () => win.pixelRatio,
  canvas(w, h) { const c = wx.createCanvas() as unknown as HTMLCanvasElement; c.width = w; c.height = h; return c; },
  texture: name => texture(`tex/${name}`),
  async glb(name): Promise<GLTF> { const b = await plat.read(`models/${name}.glb`); return new Promise((ok, no) => gltf.parse(b, '', ok, no)); },
  read: async path => readFile(await locate(path)),
  gunzip: async b => { const r = gunzipSync(new Uint8Array(b)); return r.buffer.byteLength === r.byteLength ? r.buffer as ArrayBuffer : r.slice().buffer as ArrayBuffer; },
  audioContext() {
    if (!wx.createWebAudioContext) return null; const c = wx.createWebAudioContext() as unknown as AudioContext, raw = c.decodeAudioData.bind(c) as (b: ArrayBuffer, ok: (x: AudioBuffer) => void, no: (e: unknown) => void) => unknown;
    (c as any).decodeAudioData = (b: ArrayBuffer) => new Promise<AudioBuffer>((ok, no) => { raw(b, ok, no); }); return c;
  },
};
/** 数字字体随主包，启动时注册；失败就用系统字体 */
export function loadFont() { const f = wx.loadFont('font/num.ttf'); if (f) numFont = `"${f}"`; return !!f; }

// ---- 界面图片随主包，开机先读封面和标题，其余随后
const pics: Record<string, HTMLImageElement> = {}, UI_PNG = ['logo', 'bs_siege', 'bs_executioner', 'bs_overseer', 'bs_warlord', 'ic_rifle', 'ic_scatter', 'ic_rail', 'ic_grenade', 'ic_arc', ...['bomber', 'drone', 'brute', 'shield', 'mortar', 'brood', 'ram', 'eye', 'gold'].map(n => 'foe_' + n)];
export const pic = (n: string): HTMLImageElement | undefined => pics[n];
export const loadPics = (names: string[]) => Promise.all(names.map(n => new Promise<void>((ok, no) => { const i = wx.createImage() as unknown as HTMLImageElement; i.onload = () => { pics[n] = i; ok(); }; i.onerror = () => no(new Error('界面图片读取失败：' + n)); i.src = `ui/${n}.${UI_PNG.includes(n) ? 'png' : 'jpg'}`; })));
export const REST = [...UI_PNG.slice(1), 'zone1', 'zone2', 'zone3'];
