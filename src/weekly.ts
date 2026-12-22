// ============ 本周战区：每周一张固定地图，所有人同样的兵力和武器，限时比分 ============
import { BASE_MEN, endlessSegment, type Ev, type Level } from './data'; import type { Meta } from './sim';
const WEEK = 7 * 864e5, EPOCH = Date.UTC(2026, 0, 5) - 8 * 36e5; // 北京时间 2026-01-05（周一）0 点
export const LIMIT = 180;
/** 第几周；周一 0 点（北京时间）换图 */
export const weekNo = (t = Date.now()) => Math.floor((t - EPOCH) / WEEK);
export const weekEnds = (t = Date.now()) => EPOCH + (weekNo(t) + 1) * WEEK - t;
/** 地图种子：用 tools/week-seeds.ts 从 1288 张里筛出的 52 张，够用一年。中位分：新手 2.8 万、普通 4.1 万、高手 10 万。改了玩法数值要重新筛 */
const SEEDS = [1733, 2193, 1710, 1826, 1930, 2142, 2032, 1745, 1575, 1956, 2044, 2216, 1292, 1667, 1335, 2071, 1062, 1714, 1969, 1322, 1179, 1702, 1314, 2084, 1824, 1379, 1040, 1386, 1098, 2160, 1109, 1816, 1273, 2015, 1357, 2106, 1266, 1134, 1441, 1948, 1832, 1725, 1917, 2021, 1438, 1856, 1491, 1921, 1639, 1041, 1695, 1542];
/** 三段的难度系数 */
export const HARD = [0.95, 1, 1.1];
export const weekMeta = (): Meta => ({ men: BASE_MEN, atk: 1, rate: 1, charge: 0, armor: 0, energy: 0, weapon: 'rifle', skill: 'strike', skl: 0 });
export function weekLevel(no: number, seed = SEEDS[((no % SEEDS.length) + SEEDS.length) % SEEDS.length], hard = HARD): Level {
  const ev: Ev[] = []; let d = 0, e: Parameters<typeof endlessSegment>[2] = { n: BASE_MEN, atk: 1, rate: 1, shots: 1, rng: 1 };
  hard.forEach((h, i) => { const s = endlessSegment(i, d, e, seed, h); ev.push(...s.events); d = s.end; e = s.est; });
  const zone = ((no % 3) + 3) % 3 + 1, boss = ev.find(x => x.t === 'boss')!; return { stage: 0, zone, name: '本周战区', length: d, events: ev, boss: boss.t === 'boss' ? boss.id : 'siege', endless: true, seed, limit: LIMIT };
}
