// ============ 本周战区：每周一张固定地图，所有人同样的兵力和武器，限时比分 ============
import { BASE_MEN, endlessSegment, type Ev, type Level } from './data'; import type { Meta } from './sim';
const WEEK = 7 * 864e5, EPOCH = Date.UTC(2026, 0, 5) - 8 * 36e5; // 北京时间 2026-01-05（周一）0 点
export const LIMIT = 180;
/** 第几周；周一 0 点（北京时间）换图 */
export const weekNo = (t = Date.now()) => Math.floor((t - EPOCH) / WEEK);
export const weekEnds = (t = Date.now()) => EPOCH + (weekNo(t) + 1) * WEEK - t;
/** 地图种子：用 tools/week-seeds.ts 从 1288 张里筛出的 52 张，够用一年。中位分：新手 2.6 万、普通 3.7 万、高手 6.5 万。改了玩法数值要重新筛 */
const SEEDS = [1507, 1752, 2197, 1732, 1895, 1037, 2275, 1815, 1935, 1096, 2076, 1206, 1730, 1464, 1272, 1346, 1864, 1414, 2142, 1426, 1287, 2125, 1060, 1476, 1500, 1850, 1366, 1878, 2259, 1042, 2158, 1433, 2131, 1585, 1631, 1832, 2183, 1587, 1509, 2116, 1386, 1639, 1181, 2112, 1078, 2101, 1187, 2248, 1633, 1215, 1241, 1938];
/** 三段的难度系数 */
export const HARD = [0.95, 1, 1.1];
export const weekMeta = (): Meta => ({ men: BASE_MEN, atk: 1, rate: 1, charge: 0, armor: 0, energy: 0, weapon: 'rifle', skill: 'strike', skl: 0 });
export function weekLevel(no: number, seed = SEEDS[((no % SEEDS.length) + SEEDS.length) % SEEDS.length], hard = HARD): Level {
  const ev: Ev[] = []; let d = 0, e: Parameters<typeof endlessSegment>[2] = { n: BASE_MEN, atk: 1, rate: 1, shots: 1, rng: 1 };
  hard.forEach((h, i) => { const s = endlessSegment(i, d, e, seed, h); ev.push(...s.events); d = s.end; e = s.est; });
  const zone = ((no % 3) + 3) % 3 + 1, boss = ev.find(x => x.t === 'boss')!; return { stage: 0, zone, name: '本周战区', length: d, events: ev, boss: boss.t === 'boss' ? boss.id : 'siege', endless: true, seed, limit: LIMIT };
}
