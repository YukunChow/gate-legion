// 微信小游戏里没有的浏览器全局量。打包时由 esbuild 的 inject 按需替换同名的自由变量，已有原生实现的优先用原生
declare const GameGlobal: Record<string, any>;
const G = GameGlobal;

/** 第一个创建的画布就是屏幕画布，必须最先创建 */
export const screen: HTMLCanvasElement = G.canvas ?? (G.canvas = wx.createCanvas());
if (!screen.addEventListener) { (screen as any).addEventListener = () => {}; (screen as any).removeEventListener = () => {}; }

// 真机上 wx.getPerformance().now() 有的返回微秒、有的返回毫秒，启动时对着 Date 校准一次
export const performance: { now(): number } = (() => {
  const p = G.performance ?? (wx.getPerformance ? wx.getPerformance() : null); if (!p) { const t = Date.now(); return { now: () => Date.now() - t }; }
  const d0 = Date.now(), p0 = p.now(); while (Date.now() - d0 < 12) { /* 校准 */ } const k = (p.now() - p0) / (Date.now() - d0) > 50 ? 1e-3 : 1, base = p.now();
  return { now: () => (p.now() - base) * k };
})();

/** 回调统一给毫秒时间戳，和 performance.now() 同一基准；顺带统计脚本耗时供测试读取 */
export const tick = { cpu: 0, at: 0, cb: null as ((dt: number, cpu: number) => void) | null };
export const requestAnimationFrame = (f: (t: number) => void): number => G.requestAnimationFrame(() => {
  const t = performance.now(); f(t); tick.cpu = performance.now() - t; tick.cb?.(t - tick.at, tick.cpu); tick.at = t;
});

class Utf8 {
  decode(b: ArrayBuffer | Uint8Array = new Uint8Array(0)): string {
    const u = b instanceof Uint8Array ? b : new Uint8Array(b); let s = ''; const out: number[] = [];
    for (let i = 0; i < u.length;) {
      const c = u[i++]; let p = c; if (c >= 0xf0) p = (c & 7) << 18 | (u[i++] & 63) << 12 | (u[i++] & 63) << 6 | u[i++] & 63; else if (c >= 0xe0) p = (c & 15) << 12 | (u[i++] & 63) << 6 | u[i++] & 63; else if (c >= 0xc0) p = (c & 31) << 6 | u[i++] & 63;
      if (p > 0xffff) { p -= 0x10000; out.push(0xd800 + (p >> 10), 0xdc00 + (p & 1023)); } else out.push(p); if (out.length > 4096) { s += String.fromCharCode(...out); out.length = 0; }
    }
    return s + String.fromCharCode(...out);
  }
}
export const TextDecoder: any = G.TextDecoder ?? Utf8;

export const localStorage = {
  getItem: (k: string): string | null => { const v = wx.getStorageSync(k); return typeof v === 'string' && v ? v : null; },
  setItem: (k: string, v: string) => { wx.setStorageSync(k, v); },
};

/** three 的加载管理器会构造它；资源都在包里，不需要真的取消 */
export const AbortController: any = G.AbortController ?? class { signal = { aborted: false, addEventListener() {}, removeEventListener() {} }; abort() {} };

/** three 的贴图管理用到；iOS 14.5 以前没有。退化成普通引用：贴图不会自动回收，但能正常玩 */
export const WeakRef: any = G.WeakRef ?? class { constructor(private o: unknown) {} deref() { return this.o; } };
export const FinalizationRegistry: any = G.FinalizationRegistry ?? class { register() {} unregister() {} };
