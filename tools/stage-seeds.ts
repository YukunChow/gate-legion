// 关卡调难度：先按需换地图，再调每关的难度系数，让模拟玩家的胜率落在目标曲线上。改了玩法数值要重跑，把结果填进 data.ts 的 TUNE
// 用法：npx esbuild tools/stage-seeds.ts --bundle --platform=node --format=esm --outfile=/tmp/ss.mjs && node /tmp/ss.mjs none <每关新试几张图，0 = 只调系数> [只调哪几关，逗号分隔]
import { run, LV } from './balance'; import { TUNE } from '../src/data';
/** 模拟的普通玩家在各关的目标胜率（养成等级按进度假定） */
const GOAL = [90, 80, 72, 66, 56, 68, 62, 58, 54, 46, 58, 54, 50, 46, 38];
const n = +(process.argv[3] ?? 0), only = process.argv[4]?.split(',').map(Number);
for (let st = 1; st <= 15; st++) {
  if (only && !only.includes(st)) continue; const l = LV(st), g = GOAL[st - 1], old = TUNE[st][0];
  const rate = (c: number, m: number, N: number, from: number) => { TUNE[st] = [c, m]; let w = 0, early = 0, slow = 0; for (let i = 0; i < N; i++) { const r = run(st, l, 'human', 'rifle', { seed: from + i }); if (r.win) w++; else if (r.t < 32) early++; if (r.t > 175) slow++; } return { w: w / N * 100, bad: (early + slow) / N * 100 }; };
  let best = { c: old, m: 1, w: 0, bad: 0, e: 1e9 };
  for (const c of [old, ...Array.from({ length: n }, (_, i) => 1000 * st + 100 + i)]) {
    let lo = 0.45, hi = 1.9, m = TUNE[st][0] === c ? TUNE[st][1] : 1, r = { w: 0, bad: 0 }; for (let i = 0; i < 6; i++) { r = rate(c, m, 32, 1 + i * 32); if (Math.abs(r.w - g) < 5) break; if (r.w > g) lo = m; else hi = m; m = +((lo + hi) / 2).toFixed(3); }
    r = rate(c, m, 96, 500); const idle = run(st, l, 'idle').win, pro = run(st, l, 'pro').win, e = Math.abs(r.w - g) + r.bad * 0.6 + (idle ? 99 : 0) + (pro ? 0 : 99) + Math.abs(Math.log(m)) * 6; if (e < best.e) best = { c, m, ...r, e };
  }
  TUNE[st] = [best.c, best.m]; console.log(`${st}: [${best.c}, ${best.m}],`, '// 目标', g, '实测', best.w.toFixed(0) + '%', '过早或过慢', best.bad.toFixed(0) + '%', '偏差', best.e.toFixed(0));
}
