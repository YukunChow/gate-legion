// ============ 本地存档 ============
import { TALENTS, WEAPONS, SKILL_IDS, BASE_MEN, type SkillId, type WeaponId } from './data';
import type { Meta } from './sim';
export interface Save { v: 1; coins: number; tal: Record<string, number>; owned: WeaponId[]; weapon: WeaponId; skill: SkillId; /** 技能等级，0 起 */ skl: Record<SkillId, number>; stage: number; stars: Record<number, number>; best: { score: number; kills: number; bosses: number; time: number } | null; total: { kills: number; runs: number }; set: { sfx: number; music: number; vib: boolean; q: number }; seen: boolean; /** 见过哪些怪（初次遇到时弹一次介绍） */ met: string[]; claimed: string[]; /** 今天的进度，跨天清零 */ day: Day; /** 体力：剩几点、什么时候回满（毫秒时间戳，满的时候是 0） */ sta: { n: number; t: number }; /** 每一关没打过时最远到哪：1 以内是路程，超过 1 的部分是首领掉了多少血 */ far: Record<number, number>; /** 还没结算的这一局。被系统杀掉也不会白打，下次进来补上 */ run: Tally | null }
/** 一局的战果，结算只看这些 */
export interface Tally { stage: number; endless: boolean; kills: number; bosses: number; score: number; loot: number; bounty: number; men: number; maxMen: number; time: number; far: number }
export interface Day { d: string; kills: number; runs: number; bosses: number; /** 领过的每日任务 */ got: string[] }
/** 北京时间的日期，ago 是几天前 */
export const dayOf = (ago = 0) => new Date(Date.now() + 8 * 36e5 - ago * 864e5).toISOString().slice(0, 10);
const newDay = (): Day => ({ d: dayOf(), kills: 0, runs: 0, bosses: 0, got: [] });
/** 体力上限；从用掉第一点开始计时，过这么久一次回满 */
export const STA_MAX = 3, STA_MS = 5 * 36e5;
const KEY = 'gate-legion-v1';
const fresh = (): Save => ({ v: 1, coins: 0, tal: Object.fromEntries(TALENTS.map(t => [t.id, 0])), owned: ['rifle'], weapon: 'rifle', skill: 'strike', skl: Object.fromEntries(SKILL_IDS.map(s => [s, 0])) as Record<SkillId, number>, stage: 1, stars: {}, best: null, total: { kills: 0, runs: 0 }, set: { sfx: 0.8, music: 0.55, vib: true, q: -1 }, seen: false, met: [], claimed: [], day: newDay(), sta: { n: STA_MAX, t: 0 }, far: {}, run: null });
export let save: Save = fresh();
try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.v === 1) { const f = fresh(); save = { ...f, ...j, tal: { ...f.tal, ...j.tal }, skl: { ...f.skl, ...j.skl }, set: { ...f.set, ...j.set }, total: { ...f.total, ...j.total }, day: { ...f.day, ...j.day } }; if (save.sta.n >= STA_MAX) save.sta = { n: STA_MAX, t: 0 }; save.owned = save.owned.filter(w => w in WEAPONS); if (!save.owned.includes(save.weapon)) save.weapon = 'rifle'; } } catch { /* 隐私模式或损坏的存档：用新档 */ }
/** 跨天清零，打开界面和结算前调用 */
export const rollDay = () => { if (save.day.d !== dayOf()) save.day = newDay(); };
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 无法写入时仅本次有效 */ } }
/** 清除存档；设置和体力留着，免得清一次就回满 */
export function wipe() { const { set, sta } = save; save = { ...fresh(), set, sta }; persist(); }
export const metaOf = (s: Save): Meta => ({ men: BASE_MEN + s.tal.squad, atk: 1 + s.tal.atk * 0.08, rate: 1 + s.tal.rate * 0.04, charge: s.tal.charge * 0.15, armor: s.tal.armor * 0.05, energy: s.tal.energy * 0.1, weapon: s.weapon, skill: s.skill, skl: s.skl[s.skill] });
