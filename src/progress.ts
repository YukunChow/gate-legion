// ============ 局外进度：编号、奖励、战功、购买、结算。网页和微信的界面共用 ============
import { save, persist, rollDay, STA_MAX, STA_MS, type Tally } from './store'; import { track, ads } from './services'; import { TALENTS, talentCost, skillCost, SKILL_MAX, SKILL_UP, SKILLS, WEAPON_PRICE, STAGES, BOSSES, PERKS, type PerkId, FOES, CRAWLER, ANT, BOSS, type Level, type WeaponId, type SkillId } from './data'; import type { Sim } from './sim';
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
export function stamina() { const s = save.sta, now = Date.now(); if (s.n > STA_MAX) s.n = STA_MAX; if (s.n < STA_MAX && now >= s.t) refill(); else if (s.t - now > STA_MS) s.t = now + STA_MS; return s.n; }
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

export const TIPS = ['闸门可以用子弹充能，站到想要的那一侧持续射击，数字会涨。', '红色闸门打到正数就能逆转成增援。', '首领出招前地面会亮红区，先躲开再输出。', '打爆橙色炸药桶，可以连锁清掉半条路。', '能量攒满别留着，虫潮贴脸时放技能最划算。', '兵力就是火力：人越多，弹幕越密，伤害也越高。', '技能可以在军械库升级，升到 Lv.4 会多出新效果。', '捡到任何武器都会升一级，Lv.3 和 Lv.5 各解锁一个特效。', '盾卫只挡正面的子弹，榴弹爆炸和电弧能绕过去，磁轨直接穿透。', '督战之眼一倒，被红线连着的怪会全部瘫痪。', '冲角兽冲锋时会把自己的小怪一起撞飞，让开就好。', '首领战里会空投补给，援兵和强化只能打开一个，另一个会飞走。', '首领战中途会跑过一只掘金虫，打掉它有奖励。'];
/** 需要弹介绍的怪：开局就满地跑的不用 */
export const intro = (k: number) => k !== CRAWLER && k !== ANT && k !== BOSS && !save.met.includes(FOES[k].id);
export const markMet = (k: number) => { save.met.push(FOES[k].id); persist(); };

export const canUpgrade = () => TALENTS.some(t => save.tal[t.id] < t.max && save.coins >= talentCost(t, save.tal[t.id])) || save.skl[save.skill] < SKILL_MAX && save.coins >= skillCost(save.skl[save.skill]), canClaim = () => [...DAILY, ...MERITS].some(m => m.cur() >= m.goal && !isClaimed(m));
/** 花钱 / 领钱操作，成功返回 true 并已存档 */
export function upgrade(id: string) { const t = TALENTS.find(t => t.id === id)!, l = save.tal[id], c = talentCost(t, l); if (l >= t.max || save.coins < c) return false; save.coins -= c; save.tal[id]++; persist(); track('upgrade', { id, lv: save.tal[id] }); return true; }
export function upSkill(id: SkillId) { const l = save.skl[id], c = skillCost(l); if (l >= SKILL_MAX || save.coins < c) return false; save.coins -= c; save.skl[id]++; persist(); track('upgrade', { id, lv: save.skl[id] + 1 }); return true; }
export function buy(id: WeaponId) { if (save.owned.includes(id) || save.coins < WEAPON_PRICE[id]) return false; save.coins -= WEAPON_PRICE[id]; save.owned.push(id); save.weapon = id; persist(); track('buy', { id }); return true; }
export function claim(id: string) { const m = [...DAILY, ...MERITS].find(m => m.id === id)!; if (m.cur() < m.goal || isClaimed(m)) return false; (DAILY.includes(m) ? save.day.got : save.claimed).push(id); save.coins += m.coin; persist(); track('claim', { id }); return true; }

export interface Result { coin: number; star: number; rec: boolean; /** 结算前的无尽最高分、这一关之前最远到哪 */ best: number; far: number }
/** 打到哪了：1 以内是路程，见到首领后加上它掉了多少血 */
export const farOf = (s: Sim, lv: Level) => lv.endless ? 0 : s.boss ? 1 + Math.max(0, Math.min(1, 1 - s.boss.foe.hp / s.boss.foe.max)) : Math.min(0.99, s.progress);
const tally = (s: Sim, lv: Level): Tally => ({ stage: lv.stage, endless: lv.endless, kills: s.kills, bosses: s.bosses, score: s.score, loot: s.loot, bounty: s.bounty, men: s.men, maxMen: s.maxMen, time: s.time, far: farOf(s, lv) });
/** 先记一笔还没结算的战果：切后台、无尽模式击破首领时调用 */
export function snap(s: Sim, lv: Level) { if (s.kills) { save.run = tally(s, lv); persist(); } }
/** 开机时补上局没结算的；没有就返回 null */
export function recover() { const t = save.run; return t ? { ...book(t, false), t } : null; }
/** 一局结束：算星级和金币，更新解锁、纪录和累计数据并存档 */
export const settle = (s: Sim, lv: Level, win: boolean): Result => book(tally(s, lv), win);
function book(t: Tally, win: boolean): Result {
  rollDay(); const d = save.day, star = win ? 1 + +(t.men >= t.maxMen * STAR[0]) + +(t.men >= t.maxMen * STAR[1]) : 0, b = save.best, far = save.far[t.stage] ?? 0; let coin = Math.round(t.kills * 0.12), rec = false;
  save.total.kills += t.kills; save.total.runs++; save.seen = true; d.kills += t.kills; d.runs++; d.bosses += t.bosses; track('end', { mode: t.endless ? 'endless' : 'stage', stage: t.stage, win: +win, sec: Math.round(t.time), men: t.maxMen, kills: t.kills });
  if (t.endless) { coin = Math.round((t.kills * 0.2 + t.bosses * 220) * t.bounty); rec = !b || t.score > b.score; save.best = { score: Math.max(b?.score ?? 0, t.score), kills: Math.max(b?.kills ?? 0, t.kills), bosses: Math.max(b?.bosses ?? 0, t.bosses), time: Math.max(b?.time ?? 0, t.time) }; }
  else if (win) { coin += Math.round(reward(t.stage) * (save.stars[t.stage] ? 0.45 : 1) * (0.8 + star * 0.1)); save.stars[t.stage] = Math.max(save.stars[t.stage] ?? 0, star); delete save.far[t.stage]; if (save.stage === t.stage) save.stage = Math.min(STAGES, t.stage + 1); }
  else if (!save.stars[t.stage]) save.far[t.stage] = Math.max(far, t.far);
  coin += t.loot; save.coins += coin; save.run = null; persist(); return { coin, star, rec, best: b?.score ?? 0, far };
}

// ---- 差多少：复活页和结算页各说一句最能让人想接着打的话。hot 表示就差一点
/** 二星、三星要求的幸存比例 */
const STAR = [0.35, 0.6]; export interface Gap { text: string; hot: boolean }
const pct = (v: number) => Math.round(v * 100), blood = (v: number) => Math.max(1, Math.ceil(v * 100 - 1e-6));
/** 闯关打到哪了，写在关卡编号后面 */
export const whereOf = (s: Sim) => s.boss ? '首领战' : `推进 ${pct(s.progress)}%`;
/** 倒下的这一刻离目标还有多远；best 是开打前的无尽最高分 */
export function gapNow(s: Sim, lv: Level): Gap {
  const b = s.boss, best = save.best?.score ?? 0, close = lv.endless && best > 0 && s.score > best * 0.7; if (b && b.mode !== 'dead') { const h = blood(b.foe.hp / b.foe.max); if (h <= 40 || !close) return { text: `${BOSSES[b.id].name}${h <= 40 ? '只剩' : '还有'} ${h}% 血`, hot: h <= 40 }; }
  if (lv.endless) return best > s.score ? { text: `离最高分还差 ${pts(best - s.score)}`, hot: close } : best ? { text: `已超过最高分 ${pts(s.score - best)}`, hot: true } : { text: `再走 ${Math.max(1, 100 - pct(s.progress))}% 就能见到首领`, hot: s.progress > 0.6 };
  return { text: `离首领还有 ${Math.max(1, 100 - pct(s.progress))}% 路程`, hot: s.progress > 0.7 };
}
/** 结算页：和自己以前比 */
export function gapPast(s: Sim, lv: Level, r: Result, win: boolean): Gap {
  if (lv.endless) return r.rec ? r.best ? { text: `刷新最高分，多打了 ${pts(s.score - r.best)}`, hot: true } : { text: '第一个无尽纪录', hot: true } : { text: `离最高分 ${pts(r.best)} 还差 ${pts(r.best - s.score)}`, hot: s.score > r.best * 0.7 };
  if (win) { const v = s.men / s.maxMen; return r.star > 2 ? { text: '三星通关', hot: true } : { text: `幸存 ${pct(v)}%，到 ${pct(STAR[r.star - 1])}% 就是${r.star > 1 ? '三' : '两'}星`, hot: STAR[r.star - 1] - v < 0.12 }; }
  const now = farOf(s, lv), at = (v: number) => v >= 1 ? `首领剩 ${blood(2 - v)}% 血` : `推进 ${pct(v)}%`; if (save.stars[lv.stage]) return gapNow(s, lv);
  return !r.far ? gapNow(s, lv) : now > r.far + 0.004 ? { text: `新突破：${at(now)}`, hot: true } : { text: `最远一次：${at(r.far)}`, hot: false };
}
/** 数值强化的短说明 */
const GAIN: Record<string, string> = { squad: '开局兵力', atk: '全军伤害', rate: '全军射速', charge: '闸门充能', armor: '免伤几率', energy: '技能充能' }, num = (t: string) => t.match(/\+?[\d.]+%?/)![0];
/** 结算页上直接能点的一次强化：买得起就给最便宜的，买不起就说还差多少 */
export interface Up { kind: 'up' | 'sup'; id: string; name: string; icon: string; from: string; to: string; lv: number; cost: number; lack: number }
export function nextUp(): Up | null {
  const l = save.skl[save.skill], [a, b] = skillNext(save.skill), L: Up[] = TALENTS.filter(t => save.tal[t.id] < t.max).map(t => { const l = save.tal[t.id], c = talentCost(t, l); return { kind: 'up' as const, id: t.id, name: GAIN[t.id], icon: t.icon, from: num(t.desc(l)), to: num(t.desc(l + 1)), lv: l + 1, cost: c, lack: Math.max(0, c - save.coins) }; });
  if (l < SKILL_MAX) L.push({ kind: 'sup', id: save.skill, name: SKILLS[save.skill].name, icon: save.skill, from: a, to: b, lv: l + 2, cost: skillCost(l), lack: Math.max(0, skillCost(l) - save.coins) });
  return L.sort((x, y) => x.cost - y.cost || (x.id === 'squad' ? -1 : y.id === 'squad' ? 1 : 0))[0] ?? null;
}
/** 本局选过的战术模块 */
export const perksOf = (s: Sim) => (Object.entries(s.perks) as [PerkId, number][]).map(([id, l]) => ({ ...PERKS[id], l }));
