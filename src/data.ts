// ============ 数值与内容配置：武器 / 敌人 / 技能 / 天赋 / 关卡 ============
export const RW = 4.2;            // 路面半宽
export const PLAY_X = 3.5;        // 队长可到达的横向范围
export const RUN = 7.2;           // 行军速度 m/s
export const RANGE = 28;          // 子弹射程
export const SPAWN_AHEAD = 74;
/** 没有养成时的开局兵力 */
export const BASE_MEN = 5;

export type WeaponId = 'rifle' | 'scatter' | 'rail' | 'grenade' | 'arc';
export interface Weapon {
  id: WeaponId; name: string; tag: string; desc: string; color: number; css: string;
  rate: number; dmg: number; shots: number; spread: number; speed: number; pierce: number; splash: number; chain: number; kb: number; size: number; len: number; range: number; sfx: string;
  /** 战场上升到 Lv.3 / Lv.5 解锁的特效：[名字, 说明] */
  up: [[string, string], [string, string]];
}
export const WEAPONS: Record<WeaponId, Weapon> = {
  rifle:   { id: 'rifle',   name: '风暴步枪', tag: '高速连射', desc: '射速最快、弹道稳定，什么局面都好用。', color: 0xffa42e, css: '#ffa42e', rate: 5.2, dmg: 3.1, shots: 1, spread: 0.02, speed: 54, pierce: 0, splash: 0, chain: 0, kb: 1.6, size: 0.17, len: 1.7, range: RANGE, sfx: 'rifle', up: [['穿甲弹', '每 3 发有 1 发穿甲弹，贯穿 4 个敌人'], ['穿甲弹链', '穿甲弹变成每 2 发 1 发']] },
  scatter: { id: 'scatter', name: '裂甲霰弹', tag: '近身重击', desc: '射程短、弹幕窄，正对着贴近了打，单发伤害最高。', color: 0xff7424, css: '#ff7a2a', rate: 2.3, dmg: 1.9, shots: 5, spread: 0.03, speed: 46, pierce: 0, splash: 0, chain: 0, kb: 4.2, size: 0.15, len: 1.5, range: 17, sfx: 'scatter', up: [['贴脸重创', '离得越近越疼，伤害最多 +60%'], ['碎甲弹丸', '每颗弹丸多穿 1 个敌人']] },
  rail:    { id: 'rail',    name: '贯星磁轨', tag: '贯穿整列', desc: '一发洞穿一整列，敌人排得越密越赚。', color: 0x4fe0ff, css: '#4fe0ff', rate: 2.1, dmg: 5.9, shots: 1, spread: 0.0, speed: 88, pierce: 7, splash: 0, chain: 0, kb: 2.6, size: 0.17, len: 4.6, range: RANGE, sfx: 'rail', up: [['裂爆', '每贯穿 3 个敌人炸开一次'], ['连环裂爆', '每贯穿 2 个就炸，范围更大']] },
  grenade: { id: 'grenade', name: '震荡榴弹', tag: '范围爆破', desc: '落点爆炸，把成片的虫群掀上天。', color: 0xffd23a, css: '#ffd23a', rate: 1.55, dmg: 6, shots: 1, spread: 0.05, speed: 36, pierce: 0, splash: 1.9, chain: 0, kb: 6, size: 0.3, len: 1.3, range: RANGE, sfx: 'grenade', up: [['子母弹', '爆炸后再弹出 3 颗小榴弹'], ['集束弹', '小榴弹增加到 5 颗']] },
  arc:     { id: 'arc',     name: '雷链电枪', tag: '连锁弹射', desc: '命中后电弧在敌群里接连跳跃。', color: 0xb07bff, css: '#b98aff', rate: 2.9, dmg: 3.6, shots: 1, spread: 0.02, speed: 60, pierce: 0, splash: 0, chain: 3, kb: 1.4, size: 0.18, len: 2.2, range: RANGE, sfx: 'arc', up: [['麻痹', '电弧跳中的敌人定住 0.4 秒'], ['雷暴', '电弧多跳 3 个目标']] },
};
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

export const CRAWLER = 0, BLASTER = 1, DRONE = 2, BRUTE = 3, BOSS = 4, ANT = 5, GUARD = 6, MORTAR = 7, BROOD = 8, RAM = 9, EYE = 10, GOLD = 11;
/** big：大家伙，中弹不会被打飞，倒下有大爆炸；open：第几关开始出现；tip：初次遇到时的一句话打法 */
export interface FoeStat { id: string; name: string; r: number; h: number; spd: number; hp: number; score: number; mass: number; big?: boolean; open: number; tip: string }
export const FOES: FoeStat[] = [
  { id: 'crawler', name: '猩红爬虫',   r: 0.62, h: 1.1, spd: 3.6, hp: 1,   score: 10,  mass: 1, open: 1, tip: '虫潮主力，成片压上来' },
  { id: 'bomber',  name: '熔核自爆虫', r: 0.62, h: 1.6, spd: 4.2, hp: 1,   score: 20,  mass: 1, open: 1, tip: '在虫群里打爆它，炸翻一片' },
  { id: 'drone',   name: '掠空蜂眼',   r: 0.55, h: 1.6, spd: 5.4, hp: 1.2, score: 25,  mass: 0.8, open: 3, tip: '飞得快，左右摇摆' },
  { id: 'brute',   name: '攻城甲兽',   r: 1.35, h: 2.4, spd: 2.3, hp: 26,  score: 200, mass: 9, big: true, open: 2, tip: '血厚，趁远集火' },
  { id: 'boss',    name: '首领',       r: 2.9,  h: 6,   spd: 0,   hp: 1,   score: 5000, mass: 999, big: true, open: 1, tip: '' },
  { id: 'ant',     name: '碎刃蚁',     r: 0.36, h: 0.6, spd: 5,   hp: 0.4, score: 4,   mass: 0.5, open: 1, tip: '一枪一只，压着打' },
  { id: 'shield',  name: '铁幕盾卫',   r: 1.12, h: 2.3, spd: 3.5, hp: 5,   score: 150, mass: 7, big: true, open: 4, tip: '先打碎盾牌，再清后面的虫群' },
  { id: 'mortar',  name: '迫击行者',   r: 1,    h: 3.4, spd: 4.4, hp: 13,  score: 260, mass: 8, big: true, open: 6, tip: '躲开红圈，对准它打' },
  { id: 'brood',   name: '孵化母虫',   r: 1.3,  h: 2.9, spd: 2.1, hp: 17,  score: 220, mass: 9, big: true, open: 8, tip: '死后涌出一窝蚁，趁远打爆' },
  { id: 'ram',     name: '冲角兽',     r: 1.2,  h: 2.8, spd: 4.2, hp: 16,  score: 260, mass: 9, big: true, open: 11, tip: '地上亮红道，马上让开' },
  { id: 'eye',     name: '督战之眼',   r: 1,    h: 3.4, spd: 5,   hp: 10,  score: 300, mass: 5, big: true, open: 13, tip: '先打它，红线连着的怪全瘫痪' },
  { id: 'gold',    name: '掘金虫',     r: 0.95, h: 1.8, spd: 3.3, hp: 1,   score: 800, mass: 3, big: true, open: 2, tip: '跑掉之前打爆，掉援兵和金币' },
];
/** 盾牌血量是盾卫每点 hp 的多少倍 */
export const SHIELD_HP = 22;
/** 这一关第一次出现的怪；开局就有的不算 */
export const newFoes = (stage: number) => FOES.map((_, k) => k).filter(k => k !== BOSS && FOES[k].open === stage && stage > 1);

export type SkillId = 'strike' | 'aegis' | 'overdrive';
export const SKILLS: Record<SkillId, { id: SkillId; name: string; desc: string; dur: number; css: string }> = {
  strike:    { id: 'strike',    name: '炮艇空袭', desc: '呼叫“赤隼”炮艇从身后掠过，机炮犁平整条路。', dur: 2.6, css: '#ff9a2e' },
  aegis:     { id: 'aegis',     name: '相位护盾', desc: '展开护盾：免疫伤害，撞上来的敌人当场粉碎。', dur: 7, css: '#4fe0ff' },
  overdrive: { id: 'overdrive', name: '军团过载', desc: '全军射速变成三倍，射程变远，子弹贯穿成排目标。', dur: 7, css: '#ff5a8a' },
};
/** 版本号，显示在设置页，发版时改 */
export const VERSION = '1.4.1';
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];

// 技能等级：l 从 0 起，界面显示 Lv.(l+1)。升到 Lv.4 多一个看得见的新效果
export const SKILL_MAX = 5, SKILL_PERK = 3;
export interface SkillStat { dur: number; /** 空袭单发伤害占全军秒伤的比例 */ dmg: number; r: number; passes: number; /** 护盾结束时的冲击波，占全军秒伤的倍数 */ blast: number; rate: number; pierce: number; /** 过载期间的射程倍率 */ reach: number }
export function skillStat(id: SkillId, l: number): SkillStat {
  const p = l >= SKILL_PERK, o: SkillStat = { dur: SKILLS[id].dur, dmg: 0, r: 0, passes: 1, blast: 0, rate: 1, pierce: 0, reach: 1 };
  if (id === 'strike') { o.dmg = 0.155 * (1 + l * 0.35); o.r = 2.3 + l * 0.12; o.passes = p ? 2 : 1; o.dur *= o.passes; } else if (id === 'aegis') { o.dur += l * 0.4; o.blast = p ? 1.6 : 0; } else { o.dur += l * 0.4; o.rate = 3 + l * 0.2; o.pierce = p ? 12 : 6; o.reach = 1.35; }
  return o;
}
/** 升级说明：数值（当前 → 下一级）和 Lv.4 的新效果 */
export const SKILL_UP: Record<SkillId, { stat: (l: number) => string; perk: string }> = {
  strike:    { stat: l => `空袭伤害 ${100 + l * 35}%`, perk: '炮艇返航，再扫射一轮' },
  aegis:     { stat: l => `护盾持续 ${(7 + l * 0.4).toFixed(1)} 秒`, perk: '护盾结束时放出冲击波' },
  overdrive: { stat: l => `射速倍率 ${(3 + l * 0.2).toFixed(1)}`, perk: '子弹贯穿数从 6 翻倍到 12' },
};
export const skillCost = (l: number) => Math.round(300 * Math.pow(1.65, l) / 10) * 10;

// ---------------------------------------------------------------- 战术模块：只在无尽模式出现，开局和每击破一个首领后三选一，只管这一局
export type PerkId = 'burst' | 'pierce' | 'frenzy' | 'levy' | 'ward' | 'plate' | 'core' | 'hunter' | 'gate' | 'bounty';
export const PERK_MAX = 3;
/** n：1–3 级的数值；desc 用 {} 代入 */
export interface Perk { id: PerkId; name: string; icon: string; css: string; n: [number, number, number]; desc: string }
export const PERKS: Record<PerkId, Perk> = {
  burst:  { id: 'burst',  name: '连锁爆破', icon: 'atk',       css: '#ff7a2a', n: [12, 19, 26], desc: '击毁敌人 {}% 几率爆炸，波及周围' },
  pierce: { id: 'pierce', name: '贯穿弹芯', icon: 'next',      css: '#ffb02e', n: [1, 2, 3],    desc: '每颗子弹多贯穿 {} 个敌人' },
  frenzy: { id: 'frenzy', name: '杀戮狂热', icon: 'rate',      css: '#ff5a8a', n: [24, 42, 60], desc: '连杀越高射速越快，封顶 +{}%' },
  levy:   { id: 'levy',   name: '战地征召', icon: 'squad',     css: '#6fe39a', n: [50, 34, 25], desc: '每击毁 {} 个敌人，补充 1 名士兵' },
  ward:   { id: 'ward',   name: '应急护盾', icon: 'aegis',     css: '#4fe0ff', n: [12, 8, 5],   desc: '每 {} 秒自动挡下一次减员' },
  plate:  { id: 'plate',  name: '反应装甲', icon: 'armor',     css: '#8fb4e6', n: [12, 21, 30], desc: '受击时多 {}% 几率不减员' },
  core:   { id: 'core',   name: '速充核心', icon: 'energy',    css: '#b98aff', n: [35, 70, 110], desc: '技能充能速度 +{}%' },
  hunter: { id: 'hunter', name: '猎首协议', icon: 'skull',     css: '#ff5a4d', n: [30, 55, 80], desc: '对首领和重型怪伤害 +{}%' },
  gate:   { id: 'gate',   name: '闸门超频', icon: 'gate',      css: '#4fd8ff', n: [60, 120, 180], desc: '射击闸门的充能效率 +{}%' },
  bounty: { id: 'bounty', name: '赏金契约', icon: 'coin',      css: '#ffd23a', n: [40, 80, 120], desc: '本局结算金币 +{}%' },
};
export const PERK_IDS = Object.keys(PERKS) as PerkId[];
/** 选下之后的说明；l 是选完后的等级 1–3 */
export const perkDesc = (id: PerkId, l: number) => PERKS[id].desc.replace('{}', String(PERKS[id].n[l - 1]));

export type BossId = 'siege' | 'executioner' | 'overseer' | 'warlord';
export const BOSSES: Record<BossId, { id: BossId; name: string; title: string; scale: number; fly: number; moves: string[]; anim: Record<string, string> }> = {
  siege:       { id: 'siege',       name: '碎城者', title: '攻城甲兽 · 首领', scale: 1,    fly: 0,   moves: ['dash', 'mortar', 'swarm'],  anim: { idle: 'Idle', walk: 'Walk', attack: 'Attack', hit: 'Hit', die: 'TurnOff', cast: 'AttackAuto' } },
  executioner: { id: 'executioner', name: '行刑官', title: '处决机甲 · 首领', scale: 0.92, fly: 0,   moves: ['sweep', 'mortar', 'lanes'], anim: { idle: 'Idle', walk: 'Walk', attack: 'Punch', hit: 'HitRecieve_1', die: 'Death', cast: 'Shoot' } },
  overseer:    { id: 'overseer',    name: '天眼主宰', title: '蜂群中枢 · 首领', scale: 1,  fly: 3.4, moves: ['lanes', 'drones', 'sweep'],  anim: { idle: 'Idle', walk: 'Look', attack: 'Attack', hit: 'Hit', die: 'Hit', cast: 'Charging' } },
  warlord:     { id: 'warlord',     name: '赤潮军阀', title: '战争机甲 · 首领', scale: 0.92, fly: 0, moves: ['mortar', 'dash', 'sweep', 'swarm'], anim: { idle: 'Idle', walk: 'Walk', attack: 'Punch', hit: 'HitRecieve_1', die: 'Death', cast: 'Shoot' } },
};

// ---------------------------------------------------------------- 首领战补给
/** 每场首领战最多三次：先空投二选一，再跑出一只掘金虫，最后再空投一次。越往后给得越少、补给舱越硬 */
export const SUPPLY = { /** 首领出场后第几秒 */ at: [7, 20, 35], /** 补给舱停留几秒，没打开就飞走 */ stay: 9, /** 补给舱离队伍多远、偏离中线多少 */ o: 11, x: 2.75, /** 援兵占兵力峰值的比例，按战区 */ men: [0.2, 0.18, 0.16], /** 补给舱血量，按全军几秒的火力算 */ hp: [1.1, 1.35, 1.6], energy: 70 };
export type PodId = WeaponId | 'men' | 'tier' | 'energy';
/** 补给舱的名字和颜色 */
export const podLook = (id: PodId) => id === 'men' ? { name: '空降增援', css: '#4fc8ff', color: 0x4fc8ff } : id === 'tier' ? { name: '武器升级', css: '#ffb02e', color: 0xffb02e } : id === 'energy' ? { name: '技能充能', css: '#b98aff', color: 0xb98aff } : WEAPONS[id];

export const ZONES = [
  { id: 1, name: '天穹大桥', sub: 'SKYBRIDGE', desc: '跨海城区的唯一通道，虫群先锋已经登桥。' },
  { id: 2, name: '赤炉裂谷', sub: 'EMBER RIFT', desc: '熔岩之上的老矿道，敌军在这里锻造甲兽。' },
  { id: 3, name: '霓虹夜都', sub: 'NEON DISTRICT', desc: '沦陷的不夜城，蜂群中枢就藏在尽头。' },
];
export const STAGES = 15;

// ---------------------------------------------------------------- 局外养成
export interface Talent { id: string; name: string; desc: (l: number) => string; max: number; base: number; icon: string }
export const TALENTS: Talent[] = [
  { id: 'squad',  name: '先遣编制', desc: l => `开局兵力 ${BASE_MEN + l} 人`, max: 10, base: 120, icon: 'squad' },
  { id: 'atk',    name: '弹芯强化', desc: l => `全军伤害 +${l * 8}%`, max: 12, base: 150, icon: 'atk' },
  { id: 'rate',   name: '供弹系统', desc: l => `全军射速 +${l * 4}%`, max: 10, base: 150, icon: 'rate' },
  { id: 'charge', name: '闸门充能', desc: l => `射击闸门的充能效率 +${l * 15}%`, max: 8, base: 180, icon: 'gate' },
  { id: 'armor',  name: '复合装甲', desc: l => `受击时 ${l * 5}% 概率不减员`, max: 8, base: 200, icon: 'armor' },
  { id: 'energy', name: '战术核心', desc: l => `技能充能速度 +${l * 10}%`, max: 8, base: 180, icon: 'energy' },
];
export const talentCost = (t: Talent, l: number) => Math.round(t.base * Math.pow(1.42, l) / 10) * 10;
export const WEAPON_PRICE: Record<WeaponId, number> = { rifle: 0, scatter: 800, rail: 1600, grenade: 2600, arc: 4000 };

// ---------------------------------------------------------------- 关卡脚本
/** 附带代价：选了这扇门，好处和代价一起生效 */
export interface Cost { k: 'atk' | 'rate' | 'range' | 'pct'; v: number }
export type GateOp = (
  | { k: 'men'; v: number } | { k: 'pct'; v: number } | { k: 'mul'; v: number } | { k: 'atk'; v: number } | { k: 'rate'; v: number } | { k: 'range'; v: number }
  | { k: 'shots'; v: number } | { k: 'weapon'; id: WeaponId; v: number } | { k: 'energy'; v: number }) & { cost?: Cost };
export type Ev =
  | { d: number; t: 'gate'; a: GateOp; b: GateOp }
  | { d: number; t: 'wave'; form: Form; n: number; hp: number; mix: [number, number]; brutes: number; big?: boolean; /** 混在这波里的特殊怪：[种类, 数量] */ sp?: [number, number][] }
  | { d: number; t: 'ants'; n: number; hp: number; x: number }
  | { d: number; t: 'gold'; hp: number }
  | { d: number; t: 'drones'; n: number; hp: number }
  | { d: number; t: 'pod'; x: number; hp: number; id: WeaponId | 'men' }
  | { d: number; t: 'barrels'; x: number; n: number }
  | { d: number; t: 'boss'; id: BossId; hp: number };
export type Form = 'block' | 'wedge' | 'columns' | 'stream' | 'flanks' | 'tide';
export interface Level { stage: number; zone: number; name: string; length: number; events: Ev[]; boss: BossId; endless: boolean; seed: number }

export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** 单兵基准秒伤：用于估算玩家在某个节点的战力，再反推敌人血量 */
export const BASE_DPS = WEAPONS.rifle.rate * WEAPONS.rifle.dmg;
/** 射程倍率的上下限；对所有武器生效 */
export const RNG_MIN = 0.6, RNG_MAX = 1.9;
interface Est { n: number; atk: number; rate: number; shots: number; w: number; rng: number }
/** 选某扇门之后的战力估算；ch = 过门前把门打高了多少（1 = 全程对准） */
function through(e: Est, g: GateOp, ch = 0.7): Est {
  const t = { ...e }, v = g.v < 0 ? g.v * (1 - ch) : g.v * (1 + 0.4 * ch);
  if (g.k === 'men') t.n = Math.max(1, t.n + v); else if (g.k === 'pct') t.n = Math.max(1, t.n * (1 + v / 100)); else if (g.k === 'mul') t.n *= g.v; else if (g.k === 'atk') t.atk = Math.max(0.5, t.atk + v / 100); else if (g.k === 'rate') t.rate = Math.max(0.5, t.rate + v / 100); else if (g.k === 'range') t.rng = Math.max(RNG_MIN, Math.min(RNG_MAX, t.rng + v / 100)); else if (g.k === 'shots') t.shots += g.v; else if (g.k === 'weapon') t.w = 1.12;
  const c = g.cost; if (c) { if (c.k === 'atk') t.atk = Math.max(0.5, t.atk + c.v / 100); else if (c.k === 'rate') t.rate = Math.max(0.5, t.rate + c.v / 100); else if (c.k === 'range') t.rng = Math.max(RNG_MIN, t.rng + c.v / 100); else t.n *= 1 + c.v / 100; }
  return t;
}
/** 过门后战力是原来的几倍，自动驾驶据此选门 */
export const gateWorth = (e: Omit<Est, 'w'>, g: GateOp) => { const b = { ...e, w: 1 }; return power(through(b, g, 0)) / power(b) + (g.k === 'energy' ? 0.1 : 0); };
/** 射程换算成战力（模拟实测）：变短几乎等比掉战力，变长收益减半 */
const reachPow = (r: number) => r < 1 ? r : Math.sqrt(r);
const power = (e: Est) => e.n * BASE_DPS * e.atk * e.rate * (1 + (e.shots - 1) * 0.62) * e.w * reachPow(e.rng);

const BOSS_ORDER: BossId[] = ['siege', 'executioner', 'siege', 'warlord', 'siege', 'executioner', 'overseer', 'warlord', 'siege', 'executioner', 'overseer', 'executioner', 'warlord', 'siege', 'overseer'];

/** 每关的 [地图种子, 难度系数, 首领血量系数]。前两个由 tools/stage-seeds.ts 按目标胜率曲线调出来；第三个让首领战时长逐关递增（约 20 → 45 秒） */
export const TUNE: Record<number, [number, number, number?]> = {
  1: [1102, 1], 2: [2119, 1, 1.15], 3: [3110, 0.863, 1.1], 4: [4106, 1.45, 1.1], 5: [5104, 1, 1.3], 6: [6111, 0.897, 1.1], 7: [7102, 1.492, 1.15], 8: [8102, 1.85], 9: [9100, 1.594, 1.1], 10: [10100, 1.393, 1.1], 11: [11117, 1.15, 1.5], 12: [12108, 1.7, 1.3], 13: [13132, 1.55, 0.95], 14: [14103, 2.3, 0.88], 15: [15110, 2.1, 0.84],
};
/** 每关的主要敌情：[地图页提示, 主角怪]。新怪逐关解锁，解锁那关就是主角 */
const THREAT: [string, number][] = [['虫潮主力', ANT], ['攻城甲兽', BRUTE], ['无人机群', DRONE], ['盾卫推进', GUARD], ['全线压境', GUARD], ['炮火封锁', MORTAR], ['自爆虫群', BLASTER], ['母巢孵化', BROOD], ['铁壁甲阵', GUARD], ['全线压境', MORTAR], ['冲角突袭', RAM], ['炮火蚁潮', MORTAR], ['督战虫群', EYE], ['重装突击', RAM], ['全线压境', EYE]];
export const threatOf = (stage: number) => THREAT[(stage - 1) % 15][0];
/** 混进普通波次的特殊怪，按解锁顺序 */
const SPECIAL = [GUARD, MORTAR, BROOD, RAM, EYE];
/** 一只特殊怪相当于多少只爬虫的血，用来分摊整波血量 */
const loadOf = (k: number) => FOES[k].hp * (k === BRUTE ? 0.5 : 1) + (k === GUARD ? SHIELD_HP * 0.6 : 0);
export const bossOf = (stage: number): BossId => BOSS_ORDER[(stage - 1) % BOSS_ORDER.length];
export function makeLevel(stage: number, meta: { men: number; atk: number; rate: number }, seed = TUNE[stage]?.[0] ?? 7 + stage * 131): Level {
  const r = rng(seed), pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const zone = Math.min(3, Math.floor((stage - 1) / 5) + 1), k = stage - 1;
  const ev: Ev[] = []; let d = 34;
  // 难度估算不包含局外养成的全部收益：养成越高越轻松
  const e: Est = { n: BASE_MEN + (meta.men - BASE_MEN) * 0.5, atk: 1 + (meta.atk - 1) * 0.55, rate: 1 + (meta.rate - 1) * 0.55, shots: 1, w: 1, rng: 1 };
  // 关卡基准难度逐关上升；单关内前两波给新兵练手，压力集中在后半段和狂潮
  const diff = (k ? 0.6 + k * 0.05 : 0.42) * (TUNE[stage]?.[1] ?? 1), T: Record<string, number> = { a: 0.24, b: 0.24, c: 0.6, d: 0.92, e: 1.25, f: 1.8, g: 2.2, h: 2.6 };
  const has = (q: number) => stage >= FOES[q].open;
  const wave = (tag: string, form: Form, n: number, sec: number, o: { mix?: [number, number]; brutes?: number; big?: boolean; sp?: [number, number][]; ants?: number } = {}) => {
    const brutes = has(BRUTE) ? o.brutes ?? 0 : 0, sp = (o.sp ?? []).filter(x => x[1] > 0), ants = o.ants ?? 0, units = n + brutes * loadOf(BRUTE) + sp.reduce((a, [q, c]) => a + loadOf(q) * c, 0) + ants * FOES[ANT].hp;
    const hp = Math.max(3, power(e) * sec * diff * T[tag] / units);
    ev.push({ d, t: 'wave', form, n, hp, mix: o.mix ?? [0.04 + k * 0.004, 0], brutes, big: o.big, sp });
    if (ants) ev.push({ d: d + 6, t: 'ants', n: ants, hp, x: (r() - 0.5) * 3 });
  };
  const gate = (a: GateOp, b: GateOp) => {
    const flip = r() < 0.5; ev.push({ d, t: 'gate', a: flip ? b : a, b: flip ? a : b });
    let best = 0, bs: Est = e; // 以较优的一侧推进战力估算
    for (const g of [a, b]) { const t = through(e, g), p = power(t); if (p > best) { best = p; bs = t; } }
    Object.assign(e, bs);
  };
  const men = (f: number) => Math.max(3, Math.round(e.n * f));
  const W = pick(WEAPON_IDS.slice(1)), W2 = pick(WEAPON_IDS.filter(x => x !== W && x !== 'rifle'));

  const hot = THREAT[k % 15][1], all = k % 5 === 4, air = hot === DRONE, form = (...f: Form[]) => pick(f), blast = hot === BLASTER ? 0.1 : 0, beast = hot === BRUTE ? 2 : 0;
  // 特殊怪：lead 是本关主角，每波都有它；side 从已解锁的里面随机挑一种搭配
  const pool = SPECIAL.filter(has), lead = pool.includes(hot) ? hot : pool.length ? pick(pool) : -1, side = () => pick(pool), sp = (...a: [number, number][]) => a.filter(x => pool.includes(x[0])), more = hot === ANT || stage === 12 ? 1.8 : 1, ants = (n: number) => Math.round((n + k) * more);
  const neg = (f: number): GateOp => ({ k: 'men', v: -Math.max(3, Math.round(e.n * f)) });
  gate({ k: 'men', v: 6 }, { k: 'men', v: -2 }); d += 20;
  wave('a', form('block', 'wedge'), k ? 18 + k : 12, 1.7); d += 26;
  // 射程门每关至少出现一次：第 2、5、7 道门轮换
  if (k % 2 === 0 || k % 3 === 2) gate({ k: 'men', v: men(0.7) }, { k: 'range', v: 25 }); else if (k % 3 === 1) gate({ k: 'men', v: men(0.9), cost: { k: 'atk', v: -12 } }, { k: 'rate', v: 15 }); else gate({ k: 'men', v: men(0.7) }, { k: 'rate', v: 18 }); d += 20;
  ev.push({ d: d + 4, t: 'pod', x: r() < 0.5 ? -2.1 : 2.1, hp: power(e) * 1.25, id: W });
  wave('b', form('columns', 'flanks', 'block'), 42 + k * 2, 2.8, { mix: [0.04 + k * 0.004 + blast, 0], ants: ants(16) }); if (air) ev.push({ d: d + 8, t: 'drones', n: 14 + k, hp: Math.max(5, power(e) * 0.8 * diff / 16) }); e.w = 1.15; d += 36;
  if (k % 2) gate({ k: 'mul', v: 2, cost: { k: 'rate', v: -15 } }, { k: 'men', v: men(0.5) }); else gate({ k: 'mul', v: 2 }, { k: 'pct', v: -40 }); d += 24;
  wave('c', form('wedge', 'columns', 'block'), 80 + k * 3, 4.2, { brutes: 1 + (k > 5 ? 1 : 0) + beast, mix: [0.07 + blast, 0], sp: sp([lead, 1]) }); d += 40;
  // 双红门：两边都是减益，挑一边集火打回正数
  if (k) gate(neg(0.35), k % 3 === 2 ? { k: 'range', v: -25 } : k % 2 ? { k: 'rate', v: -20 } : { k: 'atk', v: -22 }); else gate({ k: 'atk', v: 25 }, { k: 'rate', v: -20 }); d += 20;
  if (has(DRONE)) ev.push({ d, t: 'drones', n: (air ? 34 : 22) + k, hp: Math.max(5, power(e) * (air ? 1.7 : 1.2) * diff / (air ? 30 : 20)) }); ev.push({ d: d + 6, t: 'barrels', x: r() < 0.5 ? -1.5 : 1.5, n: 3 });
  wave('d', form('stream', 'columns', 'flanks'), 105 + k * 3, 4.4, { mix: [0.08 + blast, 0], ants: ants(24), sp: k > 4 ? sp([side(), 1]) : [] }); d += 50;
  if (has(GOLD)) ev.push({ d: d + 46, t: 'gold', hp: power(e) * 1.4 });
  if (k % 3 === 2) gate({ k: 'atk', v: 28 }, { k: 'men', v: men(0.45) }); else if (k % 3 === 1) gate({ k: 'range', v: 30 }, { k: 'men', v: men(0.35) }); else gate({ k: 'shots', v: 1, cost: { k: 'atk', v: -15 } }, { k: 'men', v: men(0.35) }); d += 20;
  ev.push({ d: d + 2, t: 'pod', x: r() < 0.5 ? -2.1 : 2.1, hp: power(e) * 1.3, id: k % 3 === 2 ? 'men' : r() < 0.6 ? W : W2 });
  wave('e', form('flanks', 'wedge', 'stream'), 110 + k * 3, 4.4, { brutes: 2 + beast, mix: [0.06 + blast, 0], sp: sp([lead, lead === EYE || k < 6 ? 1 : 2]) }); d += 42;
  if (k % 3 === 0) gate({ k: 'mul', v: 2, cost: { k: k ? 'range' : 'atk', v: -20 } }, { k: 'range', v: 35 }); else gate({ k: 'mul', v: 2, cost: { k: 'atk', v: -20 } }, k % 2 ? { k: 'atk', v: 30 } : { k: 'rate', v: 28 }); d += 26;
  // 狂潮：三波连续的全屏尸海，一波比一波密
  wave('f', 'tide', 130 + k * 5 + (all ? 20 : 0), 6.4, { brutes: 1 + Math.floor(k / 5), mix: [0.075, 0], big: true, ants: ants(36), sp: sp([lead, 1]) }); d += 25;
  wave('g', 'tide', 150 + k * 6 + (all ? 24 : 0), 7.4, { brutes: 2 + Math.floor(k / 5), mix: [0.075, 0], sp: sp([side(), 1], [lead, 1]) }); d += 28;
  wave('h', 'tide', 170 + k * 7, 8.8, { brutes: 3 + Math.floor(k / 4), mix: [0.085, 0], ants: ants(48), sp: sp([lead, lead === EYE || k < 6 ? 1 : 2], [side(), k > 9 ? 1 : 0]) }); d += 44;
  if (k > 3 && k % 2 === 0) gate({ k: 'pct', v: -30 }, { k: 'atk', v: -25 }); else gate({ k: 'men', v: men(0.35) }, { k: 'shots', v: 1, cost: { k: 'pct', v: -20 } }); d += 48;
  const boss = bossOf(stage);
  ev.push({ d, t: 'boss', id: boss, hp: power(e) * (8.5 + k * 0.35) * (0.72 + diff * 0.34) * 1.42 * (TUNE[stage]?.[2] ?? 1) });
  ev.sort((a, b) => a.d - b.d);
  return { stage, zone, name: `${zone}-${(stage - 1) % 5 + 1}`, length: d, events: ev, boss, endless: false, seed };
}

/** 无尽模式：每一段独立生成，段末首领 */
export function endlessSegment(seg: number, startD: number, est: Omit<Est, 'w'>, seed: number): { events: Ev[]; end: number; boss: BossId } {
  const r = rng(seed + seg * 977), pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]; const ev: Ev[] = []; let d = startD + 30;
  const e: Est = { ...est, w: 1.15 }, diff = 0.42 + seg * 1.2 + seg * seg * 0.4 + seg ** 3 * 0.13; const forms: Form[] = ['block', 'wedge', 'columns', 'stream', 'flanks'];
  const p = () => power(e);
  // 特殊怪一段比一段多：第一段只有盾卫，第二段加炮击和母虫，之后全部登场
  const pool = seg ? seg > 1 ? SPECIAL : [GUARD, MORTAR, BROOD] : [GUARD], sp = (c: number): [number, number][] => [[pick(pool), c]], load = (a: [number, number][]) => a.reduce((t, [q, c]) => t + loadOf(q) * c, 0);
  for (let i = 0; i < 4; i++) {
    const men = { k: 'men' as const, v: Math.max(5, Math.round(Math.min(40 + seg * 14, e.n * 0.5))) };
    const red = (): GateOp => pick<GateOp>([{ k: 'pct', v: -35 }, { k: 'rate', v: -20 }, { k: 'atk', v: -25 }, { k: 'range', v: -25 }]);
    const twin = i === 1 && e.n < 60, other = i === 2 ? red() : twin ? { k: 'mul' as const, v: 2, cost: { k: 'atk' as const, v: -15 } } : pick<GateOp>([{ k: 'atk', v: 20 }, { k: 'rate', v: 18 }, { k: 'range', v: 25 }, red(), { k: 'energy', v: 60 }, { k: 'mul', v: e.n < 60 ? 2 : 1.3, cost: { k: 'atk', v: -15 } }, { k: 'shots', v: 1, cost: { k: 'pct', v: -20 } }]);
    if (i === 2) { men.v = -Math.max(3, Math.round(Math.min(90, e.n * 0.35))); }
    const f = r() < 0.5; ev.push({ d, t: 'gate', a: f ? men : other, b: f ? other : men }); if (i !== 2) { e.n = twin ? e.n * 1.8 : e.n + Math.min(60 + seg * 18, Math.max(4, e.n * 0.5)); e.atk += 0.06; } d += 26;
    if (r() < 0.45) ev.push({ d, t: 'pod', x: r() < 0.5 ? -2.1 : 2.1, hp: p() * 1.2, id: pick(WEAPON_IDS) });
    if (r() < 0.4) ev.push({ d: d + 8, t: 'drones', n: 14 + seg * 2, hp: Math.max(5, p() * diff / 16) });
    const n = 46 + seg * 8 + i * 10, br = i + Math.floor(seg / 2), S = i ? sp(1) : [], an = 12 + i * 6, hp = Math.max(seg ? 5 : 2.2, p() * 3 * diff * (seg ? 1 : 0.34 + i * 0.2) / (n + br * 13 + load(S) + an * 0.4)); ev.push({ d, t: 'wave', form: pick(forms), n, hp, mix: [0.08, 0], brutes: br, sp: S }, { d: d + 6, t: 'ants', n: an, hp, x: (r() - 0.5) * 3 }); if (i === 2) ev.push({ d: d + 90, t: 'gold', hp: p() * 1.4 }); d += 46;
  }
  for (let q = 0; q < 3; q++) { const n = Math.min(210, 130 + seg * 8 + q * 20); const S = sp(1 + (seg > 2 ? 1 : 0)), an = 30 + q * 10, hp = Math.max(seg ? 6 : 4, p() * (4.6 + q * 0.7) * diff / (n + 13 * (q + 1) + load(S) + an * 0.4)); ev.push({ d, t: 'wave', form: 'tide', n, hp, mix: [0.08, 0], brutes: q + 1 + Math.floor(seg / 4), big: q === 0, sp: S }, { d: d + 6, t: 'ants', n: an, hp, x: 0 }); d += 27; } d += 26;
  const boss = pick<BossId>(['siege', 'executioner', 'overseer', 'warlord']); ev.push({ d, t: 'boss', id: boss, hp: p() * (8 + seg * 1.2) });
  ev.sort((a, b) => a.d - b.d); return { events: ev, end: d, boss };
}
