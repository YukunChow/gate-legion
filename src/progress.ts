// ============ 局外进度：编号、奖励、战功、购买、结算。网页和微信的界面共用 ============
import { save, persist, rollDay, STA_MAX, STA_MS } from './store'; import { track, ads } from './services'; import { TALENTS, talentCost, skillCost, SKILL_MAX, SKILL_UP, WEAPON_PRICE, STAGES, FOES, CRAWLER, ANT, BOSS, type Level, type WeaponId, type SkillId } from './data'; import type { Sim } from './sim';
export const fmt = (n: number) => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e5 ? (n / 1e3).toFixed(0) + 'K' : String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','), /** 得分要比高低，写全位数 */ pts = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','), short = (n: number) => n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : fmt(n), clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export const zoneOf = (s: number) => Math.min(3, Math.floor((s - 1) / 5) + 1), code = (s: number) => `${zoneOf(s)}-${(s - 1) % 5 + 1}`, reward = (s: number) => 260 + s * 60;
export const cleared = () => Object.keys(save.stars).length, starSum = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

export interface Merit { id: string; name: string; goal: number; cur: () => number; coin: number }
export const MERITS: Merit[] = [
  { id: 'k1', name: '累计击毁 2,000 个目标', goal: 2000, cur: () => save.total.kills, coin: 300 }, { id: 'k2', name: '累计击毁 20,000 个目标', goal: 20000, cur: () => save.total.kills, coin: 1500 }, { id: 'k3', name: '累计击毁 100,000 个目标', goal: 1e5, cur: () => save.total.kills, coin: 5000 },
  { id: 'c1', name: '守住天穹大桥（通关 1-5）', goal: 5, cur: cleared, coin: 800 }, { id: 'c2', name: '穿越赤炉裂谷（通关 2-5）', goal: 10, cur: cleared, coin: 1600 }, { id: 'c3', name: '光复霓虹夜都（通关 3-5）', goal: 15, cur: cleared, coin: 3200 },
  { id: 's1', name: '获得 15 颗星', goal: 15, cur: starSum, coin: 900 }, { id: 's2', name: '获得全部 45 颗星', goal: 45, cur: starSum, coin: 4000 }, { id: 'e1', name: '无尽模式击破 2 个首领', goal: 2, cur: () => save.best?.bosses ?? 0, coin: 1000 }, { id: 'e2', name: '无尽模式击破 5 个首领', goal: 5, cur: () => save.best?.bosses ?? 0, coin: 3000 }, { id: 'w1', name: '集齐 5 种武器', goal: 5, cur: () => save.owned.length, coin: 2000 },
];
/** 技能升到下一级的说明：[当前数值, 下一级数值] */
export const skillNext = (id: SkillId) => { const l = save.skl[id], a = SKILL_UP[id].stat(l), b = SKILL_UP[id].stat(l + 1); return [a, l < SKILL_MAX ? b.slice(b.search(/[\d.]+/)) : ''] as const; };
/** 每日任务：和战功一样领奖，跨天清零 */
export const DAILY: Merit[] = [
  { id: 'd1', name: '击毁 2,000 个目标', goal: 2000, cur: () => save.day.kills, coin: 150 }, { id: 'd2', name: '完成 3 局战斗', goal: 3, cur: () => save.day.runs, coin: 150 }, { id: 'd3', name: '击破 2 个首领', goal: 2, cur: () => save.day.bosses, coin: 200 },
  { id: 'd4', name: '完成以上全部任务', goal: 3, cur: () => DAILY.slice(0, 3).filter(m => m.cur() >= m.goal).length, coin: 300 },
];
export const isClaimed = (m: Merit) => (DAILY.includes(m) ? save.day.got : save.claimed).includes(m.id);
/** 能领的、没做完的、领过的 */
export const sorted = (a: Merit[]) => { const w = (m: Merit) => isClaimed(m) ? 2 : m.cur() >= m.goal ? 0 : 1; return [...a].sort((x, y) => w(x) - w(y)); };

// ---- 体力：每开一局用 1 点，闯关和无尽都一样。规则见 store.ts 的 STA_MAX / STA_MS
/** 剩几点。到点了会顺便回满；手机时间被往回调过时，最多只等一轮 */
export function stamina() { const s = save.sta, now = Date.now(); if (s.n < STA_MAX && now >= s.t) refill(); else if (s.t - now > STA_MS) s.t = now + STA_MS; return s.n; }
export function refill() { save.sta = { n: STA_MAX, t: 0 }; persist(); }
/** 开局成功后扣 1 点 */
export function spend() { const n = stamina(), s = save.sta; if (n >= STA_MAX) s.t = Date.now() + STA_MS; s.n = Math.max(0, n - 1); persist(); }
/** 还要多久回满 */
export const staTime = () => { const m = Math.max(1, Math.ceil((save.sta.t - Date.now()) / 6e4)), h = Math.floor(m / 60); return h ? `${h} 小时${m % 60 ? ` ${m % 60} 分` : ''}` : `${m} 分钟`; };
/** 体力说明，两个版本的弹窗共用；ok 为空就是没有可点的。用完时看广告回满，没接广告就直接回满 */
export function staInfo() { const n = stamina(), rule = '每次出击或挑战无尽用 1 点体力。'; return n >= STA_MAX ? { title: '体力已满', text: `${rule}\n用掉第一点后开始计时，${STA_MS / 36e5} 小时后一次回满。`, ok: '' } : n ? { title: `体力 ${n} / ${STA_MAX}`, text: `${rule}\n${staTime()}后回满。`, ok: '' } : { title: '体力用完了', text: `${staTime()}后自动回满。\n${ads.on ? '看一条广告可以立刻回满。' : '也可以现在直接回满。'}`, ok: ads.on ? '看广告回满' : '立刻回满' }; }
/** 体力条右边的小字 */
export const staNote = () => stamina() >= STA_MAX ? '已满' : save.sta.n ? `${staTime()}后回满` : staInfo().ok;
/** 每局最多复活几次，每次都要看一条广告（没接广告时直接给） */
export const reviveMax = (lv: Level) => lv.endless ? 2 : 1;

export const TIPS = ['闸门可以用子弹充能，站到想要的那一侧持续射击，数字会涨。', '红色闸门打到正数就能逆转成增援。', '首领出招前地面会亮红区，先躲开再输出。', '打爆橙色炸药桶，可以连锁清掉半条路。', '能量攒满别留着，虫潮贴脸时放技能最划算。', '兵力就是火力：人越多，弹幕越密，伤害也越高。', '技能可以在军械库升级，升到 Lv.4 会多出新效果。', '捡到任何武器都会升一级，Lv.3 和 Lv.5 各解锁一个特效。', '盾卫只挡正面的子弹，榴弹爆炸和电弧能绕过去，磁轨直接穿透。', '督战之眼一倒，被红线连着的怪会全部瘫痪。', '冲角兽冲锋时会把自己的小怪一起撞飞，让开就好。'];
/** 需要弹介绍的怪：开局就满地跑的不用 */
export const intro = (k: number) => k !== CRAWLER && k !== ANT && k !== BOSS && !save.met.includes(FOES[k].id);
export const markMet = (k: number) => { save.met.push(FOES[k].id); persist(); };

export const canUpgrade = () => TALENTS.some(t => save.tal[t.id] < t.max && save.coins >= talentCost(t, save.tal[t.id])) || save.skl[save.skill] < SKILL_MAX && save.coins >= skillCost(save.skl[save.skill]), canClaim = () => [...DAILY, ...MERITS].some(m => m.cur() >= m.goal && !isClaimed(m));
/** 花钱 / 领钱操作，成功返回 true 并已存档 */
export function upgrade(id: string) { const t = TALENTS.find(t => t.id === id)!, l = save.tal[id], c = talentCost(t, l); if (l >= t.max || save.coins < c) return false; save.coins -= c; save.tal[id]++; persist(); track('upgrade', { id, lv: save.tal[id] }); return true; }
export function upSkill(id: SkillId) { const l = save.skl[id], c = skillCost(l); if (l >= SKILL_MAX || save.coins < c) return false; save.coins -= c; save.skl[id]++; persist(); track('upgrade', { id, lv: save.skl[id] + 1 }); return true; }
export function buy(id: WeaponId) { if (save.owned.includes(id) || save.coins < WEAPON_PRICE[id]) return false; save.coins -= WEAPON_PRICE[id]; save.owned.push(id); save.weapon = id; persist(); track('buy', { id }); return true; }
export function claim(id: string) { const m = [...DAILY, ...MERITS].find(m => m.id === id)!; if (m.cur() < m.goal || isClaimed(m)) return false; (DAILY.includes(m) ? save.day.got : save.claimed).push(id); save.coins += m.coin; persist(); track('claim', { id }); return true; }

export interface Result { coin: number; star: number; rec: boolean }
/** 累计数据和每日进度，每局结算时记一次 */
export function count(s: Sim, lv: Level, win: boolean) { rollDay(); save.total.kills += s.kills; save.total.runs++; save.seen = true; const d = save.day; d.kills += s.kills; d.runs++; d.bosses += s.bosses; track('end', { mode: lv.endless ? 'endless' : 'stage', stage: lv.stage, win: +win, sec: Math.round(s.time), men: s.maxMen, kills: s.kills }); }
/** 一局结束：算星级和金币，更新解锁、纪录和累计数据并存档 */
export function settle(s: Sim, lv: Level, win: boolean): Result {
  const star = win ? 1 + +(s.men >= s.maxMen * 0.35) + +(s.men >= s.maxMen * 0.6) : 0; let coin = Math.round(s.kills * 0.12), rec = false; count(s, lv, win);
  if (lv.endless) { coin = Math.round(s.kills * 0.2 + s.bosses * 220); const b = save.best; rec = !b || s.score > b.score; save.best = { score: Math.max(b?.score ?? 0, s.score), kills: Math.max(b?.kills ?? 0, s.kills), bosses: Math.max(b?.bosses ?? 0, s.bosses), time: Math.max(b?.time ?? 0, s.time) }; }
  else if (win) { coin += Math.round(reward(lv.stage) * (save.stars[lv.stage] ? 0.45 : 1) * (0.8 + star * 0.1)); save.stars[lv.stage] = Math.max(save.stars[lv.stage] ?? 0, star); if (save.stage === lv.stage) save.stage = Math.min(STAGES, lv.stage + 1); }
  coin += s.loot; save.coins += coin; persist(); return { coin, star, rec };
}
