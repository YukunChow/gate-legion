import { Sim } from './sim';
import { BRUTE, BOSS, RW, gateWorth, type GateOp } from './data';
/** 自动驾驶：平衡测试与截图用 */
export function botX(s: Sim, skill = 1): number {
  for (const h of s.hazards) { if (h.kind === 'lane' || h.kind === 'circle') { if (Math.abs(s.sx - h.x) < h.r + 1.6) { const l = h.x - h.r - 1.9, r = h.x + h.r + 1.9; return Math.max(-3.4, Math.min(3.4, r > 3.6 ? l : l < -3.6 ? r : s.sx > h.x ? r : l)); } } else return h.x1 < 0 ? -3.4 : 3.4; }
  const g = s.gates.find(g => g.passed < 0);
  if (g && g.y - s.dist < 30) { const e = { n: s.men, atk: s.atk, rate: s.rate, rng: s.rng, shots: 1 + s.shots }, val = (i: number) => gateWorth(e, { ...g.s[i].op, v: g.s[i].cur || g.s[i].op.v } as GateOp); return (val(0) >= val(1)) === (skill > 0.3) ? -2.1 : 2.1; }
  const p = s.pods[0]; if (p && p.y - s.dist < 40 && p.y - s.dist > 7) return p.x; if (p && p.y - s.dist <= 7) return p.x > 0 ? -2.6 : 2.6;
  let bx = 0, bd = 99; for (const f of s.foes) { if (f.dead) continue; const d = f.y - s.dist - (f.k === BRUTE ? 5 : 0); if (d < bd && d > -1) { bd = d; bx = f.x; } } void BOSS; void RW; return Math.max(-3, Math.min(3, bx * skill));
}
