// ============ 手机震动：按优先级合并，避免连续击杀把马达糊成一片 ============
import { plat } from './platform'; import { safe } from './safe';
const P: Record<string, [number, number, number | number[]]> = { // 优先级、最短间隔 ms、波形
  kill: [0, 85, 9], boom: [1, 110, 26], hurt: [2, 160, [34, 26, 34]], good: [3, 0, [16, 34, 28]], bad: [3, 0, [70, 30, 70]], warn: [3, 0, [40, 60, 40, 60, 90]], skill: [4, 0, [24, 20, 60]], win: [5, 0, [50, 40, 50, 40, 160]], fail: [5, 0, [120, 60, 220]], tap: [0, 40, 8],
};
let last = 0, lastP = -1, until = 0; const real = typeof navigator !== 'undefined' && 'vibrate' in navigator, ios = !real && typeof navigator !== 'undefined' && (/iPhone|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const vib = { on: true, ok: real || ios || !!plat.buzz, ios };
// iPhone 没有震动接口；iOS 17.4+ 的 Safari 切换原生开关时会有一次轻触反馈，借它兜底
let sw: HTMLLabelElement | null = null; function tapIOS() { if (!sw) { sw = document.createElement('label'); sw.style.cssText = 'position:fixed;left:-99px;opacity:0;pointer-events:none'; sw.setAttribute('aria-hidden', 'true'); const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; sw.append(i); document.body.append(sw); } sw.click(); }
export const haptic = safe((n: string) => {
  if (!vib.on || !vib.ok) return; const p = P[n]; if (!p) return; const t = performance.now(); if (t < until && p[0] <= lastP) return; if (t - last < p[1]) return;
  last = t; lastP = p[0]; const w = p[2]; until = t + (typeof w === 'number' ? w : w.reduce((a, b) => a + b, 0)); if (plat.buzz) { plat.buzz(p[0]); return; } if (ios) { if (p[0] > 0 || n === 'tap') tapIOS(); return; } navigator.vibrate(w);
});
