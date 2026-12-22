// ============ 本地存档 ============
import { TALENTS, WEAPONS, type SkillId, type WeaponId } from './data';
import type { Meta } from './sim';
export interface Save { v: 1; coins: number; tal: Record<string, number>; owned: WeaponId[]; weapon: WeaponId; skill: SkillId; stage: number; stars: Record<number, number>; best: { score: number; kills: number; bosses: number; time: number } | null; total: { kills: number; runs: number }; set: { sfx: number; music: number; vib: boolean; q: number }; seen: boolean; claimed: string[] }
const KEY = 'gate-legion-v1';
const fresh = (): Save => ({ v: 1, coins: 0, tal: Object.fromEntries(TALENTS.map(t => [t.id, 0])), owned: ['rifle'], weapon: 'rifle', skill: 'strike', stage: 1, stars: {}, best: null, total: { kills: 0, runs: 0 }, set: { sfx: 0.8, music: 0.55, vib: true, q: -1 }, seen: false, claimed: [] });
export let save: Save = fresh();
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.v === 1) { const f = fresh(); save = { ...f, ...j, tal: { ...f.tal, ...j.tal }, set: { ...f.set, ...j.set }, total: { ...f.total, ...j.total } }; save.owned = save.owned.filter(w => w in WEAPONS); if (!save.owned.includes(save.weapon)) save.weapon = 'rifle'; } } catch { /* 隐私模式或损坏的存档：用新档 */ }
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 无法写入时仅本次有效 */ } }
export function wipe() { const s = save.set; save = fresh(); save.set = s; persist(); }
export const metaOf = (s: Save): Meta => ({ men: 12 + s.tal.squad * 2, atk: 1 + s.tal.atk * 0.08, rate: 1 + s.tal.rate * 0.04, charge: s.tal.charge * 0.15, armor: s.tal.armor * 0.05, energy: s.tal.energy * 0.1, weapon: s.weapon, skill: s.skill });
