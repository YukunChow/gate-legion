// 本周战区选图：三种水平的模拟玩家各打若干局，挑出“水平差距能反映到分数上、新手也能玩满一分钟”的种子
// 用法：npx esbuild tools/week-seeds.ts --bundle --platform=node --format=esm --outfile=/tmp/ws.mjs && node /tmp/ws.mjs <起始种子> <数量> <每档局数>
import { Sim } from '../src/sim'; import { rng } from '../src/data'; import { botX } from '../src/bot'; import { weekLevel, weekMeta, HARD } from '../src/weekly';
const fx: any = new Proxy({}, { get: () => () => {} });
/** wr 选错门的概率，jit 手抖幅度，lag 反应延迟（帧），sk 攒满技能后多久才放 */
const K = { 新手: { wr: .3, jit: 2.2, lag: 26, sk: 4 }, 普通: { wr: .15, jit: 1.4, lag: 18, sk: 2 }, 高手: { wr: .03, jit: .5, lag: 8, sk: .5 } };
function run(map: number, seed: number, o: typeof K['新手']) {
  const s: any = new Sim(fx); s.start(weekLevel(0, map, HARD), weekMeta()); const r = rng(seed * 7919 + 1), q: number[] = []; let t = 0, sk = 0, nz = 0, wrong = false, gy = -1;
  while (s.state === 'play' && t < 260) {
    let x = botX(s, 1); const g = s.gates.find((g: any) => g.passed < 0 && g.y - s.dist < 30); if (g && g.y !== gy) { gy = g.y; wrong = r() < o.wr; } if (g && wrong) x = -x; if (Math.floor(t * 60) % 20 === 0) nz = (r() - 0.5) * o.jit; q.push(x + (g ? nz * 0.5 : nz)); x = q.length > o.lag ? q.shift()! : 0;
    s.tx = Math.max(-3.5, Math.min(3.5, x)); if (s.energy >= 100 && (s.foes.length > 40 || s.boss)) { sk += 1 / 60; if (sk > o.sk) { s.useSkill(); sk = 0; } } s.update(1 / 60); s.tickEndless(1 / 60); t += 1 / 60;
  }
  return { win: s.state === 'win', score: s.score, t };
}
const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1], [from, n, N] = process.argv.slice(2).map(Number);
for (let m = from; m < from + n; m++) { const o = Object.values(K).map(k => { const E = Array.from({ length: N }, (_, i) => run(m, i + 1, k)); return { s: med(E.map(e => e.score)), t: Math.round(med(E.map(e => e.t))), w: E.filter(e => e.win).length / N }; }); console.log(JSON.stringify({ m, o })); }
