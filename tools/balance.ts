// 平衡测试：npx esbuild tools/balance.ts --bundle --platform=node --format=esm --outfile=/tmp/bal.mjs && node /tmp/bal.mjs stage|weapon|endless|eseeds
import { Sim } from '../src/sim'; import { makeLevel, rng } from '../src/data'; import { botX } from '../src/bot';
const LV = (st: number) => [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5][st - 1];
const fx: any = new Proxy({}, { get: () => () => {} }); const M = (l: number, w: any) => ({ men: 12 + l * 2, atk: 1 + l * .08, rate: 1 + l * .04, charge: l * .15, armor: l * .05, energy: l * .1, weapon: w, skill: 'strike' as const });
/** kind: pro=完美操作 human=0.3秒延迟+手抖+15%选错门+技能慢2秒 idle=站着不动 */
export function run(st: number, l: number, kind: string, w = 'rifle', o: any = {}) {
  const m = M(l, w), s = new Sim(fx), lv = makeLevel(st, m); lv.endless = !!o.endless; if (o.only) for (const e of lv.events) if (e.t === 'pod') e.id = w as any; s.start(lv, m); const r = rng((o.seed ?? 1) * 7919 + st); let t = 0, sk = 0, q: number[] = [], nz = 0, wrong = false, gy = -1, bm = 0, bt = 0, low = 1e9;
  while (s.state === 'play' && t < (o.endless ? 1500 : 220)) {
    let x = 0; if (kind !== 'idle') { x = botX(s, 1); if (kind === 'human') { const g = s.gates.find(g => g.passed < 0 && g.y - s.dist < 30); if (g && g.y !== gy) { gy = g.y; wrong = r() < 0.15; } if (g && wrong) x = -x; if (Math.floor(t * 60) % 20 === 0) nz = (r() - 0.5) * 1.4; q.push(x + (g ? nz * 0.5 : nz)); x = q.length > 18 ? q.shift()! : 0; } }
    s.tx = Math.max(-3.5, Math.min(3.5, x)); if (s.energy >= 100 && (s.foes.length > 40 || s.boss)) { sk += 1 / 60; if (sk > (kind === 'pro' ? 0 : 2)) { s.useSkill(); sk = 0; } } s.update(1 / 60); s.tickEndless(1 / 60); t += 1 / 60; if (s.boss && !bt) { bt = t; bm = s.men; } if (t > 8) low = Math.min(low, s.men);
  }
  return { win: s.state === 'win', t, men: s.men, max: s.maxMen, lost: s.lostMen, k: s.kills, bm, low, bosses: s.bosses, s };
}
const f = (r: any) => `${r.win ? 'W' : 'L'}${r.t.toFixed(0).padStart(3)}s ${r.men}/${r.max} 失${r.lost}`;
const mode = process.argv[2] || 'stage';
if (mode === 'stage') for (let st = 1; st <= 15; st++) { const l = LV(st), H = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => run(st, l, 'human', 'rifle', { seed })), w = H.filter(h => h.win); console.log(String(st).padStart(2), 'lv' + l, '| pro', f(run(st, l, 'pro')).padEnd(24), '| human', w.length + '/8', '剩余中位', H.map(h => Math.round(h.men / h.max * 100)).sort((a, b) => a - b)[4] + '%', 'boss前', H.map(h => h.bm).join(','), '输在', H.filter(h => !h.win).map(h => h.t.toFixed(0)).join(',') || '-', '| lv0', f(run(st, 0, 'human')), '| idle', f(run(st, l, 'idle'))); }
if (mode === 'weapon') for (const w of ['rifle', 'scatter', 'rail', 'grenade', 'arc']) { const R = [2, 3, 5, 7, 9, 12].flatMap(st => [1, 2, 3].map(seed => run(st, LV(st), 'human', w, { seed, only: true }))), I = [2, 3, 5, 7, 9, 12].map(st => run(st, LV(st), 'idle', w, { only: true })); const av = (a: any[], g: (r: any) => number) => (a.reduce((x, y) => x + g(y), 0) / a.length); console.log(w.padEnd(8), '胜', R.filter(r => r.win).length + '/' + R.length, '剩余', (av(R, r => r.men / r.max) * 100).toFixed(0) + '%', '损失/峰值', (av(R, r => r.lost / r.max) * 100).toFixed(0) + '%', '用时', av(R, r => r.t).toFixed(0), '| 站着不动 胜', I.filter(r => r.win).length + '/' + I.length); }
if (mode === 'endless') for (const l of [0, 4, 8]) console.log('endless lv' + l, ['pro', 'human'].map(k => { const r = run(1, l, k, 'rifle', { endless: true }); return `${k} ${r.t.toFixed(0)}s boss${r.bosses} k${r.k}`; }).join(' | '));
if (mode === 'eseeds') for (const l of [0, 2, 4, 6]) console.log('endless lv' + l, [1, 2, 3, 4, 5, 6].map(seed => { const r = run(1, l, 'human', 'rifle', { endless: true, seed }); return r.t.toFixed(0) + 's/' + r.bosses; }).join(' '));
