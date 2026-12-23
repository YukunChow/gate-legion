// ============ 战斗模拟（与渲染、DOM 完全无关，可在 node 里跑平衡测试） ============
import { RW, PLAY_X, RUN, SPAWN_AHEAD, SUPPLY, type PodId, PERKS, PERK_IDS, PERK_MAX, WEAPONS, WEAPON_IDS, FOES, CRAWLER, BLASTER, DRONE, BRUTE, BOSS, ANT, GUARD, MORTAR, BROOD, RAM, EYE, GOLD, SHIELD_HP, BOSSES, SKILLS, RNG_MIN, RNG_MAX, BASE_MEN, rng, endlessSegment, skillStat, type PerkId, type SkillStat, type WeaponId, type Weapon, type Level, type Ev, type GateOp, type SkillId, type BossId, type Form } from './data';

export interface Soldier { x: number; o: number; kind: 0 | 1 | 2; ph: number; recoil: number; fire: number; born: number; tx: number; to: number }
export interface Foe { id: number; k: number; x: number; y: number; z: number; hp: number; max: number; r: number; spd: number; vx: number; kb: number; flash: number; ph: number; dead: boolean; sway: number; next: number;
  /** 特殊怪的动作阶段、计时、次数 */ st: number; t: number; n: number;
  /** 盾牌剩余血量 */ sh: number; /** 被定住的剩余秒数；负数是免疫期 */ stun: number; /** 被督战之眼加持的剩余秒数 */ buf: number;
  /** 躲在哪个盾卫身后，以及相对它的位置 */ lead: Foe | null; ox: number; oy: number; /** 横向目标 */ tx: number; /** 督战之眼连着的怪 */ links: Foe[] }
export interface Bullet { x: number; y: number; vx: number; vy: number; dmg: number; pierce: number; life: number; w: Weapon; tier: number; big: boolean; last: number; gate: number; range: number; /** 弹体粗细：单发越重越粗 */ fat: number; /** 穿甲弹 */ ap: boolean; /** 已经打中几个 */ n: number }
export interface GateSide { op: GateOp; cur: number; acc: number; bump: number; ver: number }
export interface Gate { y: number; s: [GateSide, GateSide]; passed: -1 | 0 | 1; fade: number; sel: -1 | 0 | 1 }
export interface Pod { x: number; y: number; hp: number; max: number; id: PodId; flash: number; dead: boolean; drop: number; /** 首领战的空投：还能停留几秒（0 是一直在）、援兵人数 */ ttl: number; n: number }
export interface Barrel { x: number; y: number; hp: number; dead: boolean; flash: number }
export interface Hazard { t: number; delay: number; kind: 'circle' | 'lane' | 'sweep'; x: number; o: number; r: number; dur: number; x1: number; tick: number; done: boolean; /** 打中时最多损失的兵力比例；0 = 只是预警线，不直接伤人 */ cap: number; /** 谁放的（怪物 id），它死了预警跟着取消 */ src: number }
export interface BossState { foe: Foe; id: BossId; o: number; mode: 'enter' | 'idle' | 'cast' | 'dash' | 'dead'; t: number; move: number; anim: string; animT: number; rage: boolean; shown: number; /** 交战秒数；拖太久会越打越凶 */ age: number }
export interface Meta { men: number; atk: number; rate: number; charge: number; armor: number; energy: number; weapon: WeaponId; skill: SkillId; /** 技能等级，0 起 */ skl: number }
export interface Fx {
  sfx(n: string, v?: number): void; haptic(n: string): void; shake(a: number): void; stop(t: number): void;
  hit(x: number, y: number, z: number, w: Weapon, big: boolean): void; kill(f: Foe, vx: number, vy: number): void; boom(x: number, y: number, r: number, kind?: string): void;
  arc(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void; dmg(x: number, y: number, z: number, v: number, crit: boolean): void;
  men(n: number, x: number, y: number): void; lost(x: number, y: number, n: number): void; toast(s: string, css: string): void; gate(g: Gate, side: number, good: boolean): void; podOpen(p: Pod): void; muzzle(x: number, y: number, w: Weapon, big: boolean): void;
  boss(ev: string, b: BossState): void; skill(id: SkillId, on: boolean): void; gateHit(x: number, y: number, z: number, good: boolean): void;
  /** 怪物事件：meet 初次露面 / plate 盾碎 / launch 开炮 / windup 蓄力 / charge 冲锋 / hatch 孵化 / unlink 督战倒下 / loot 掘金虫被打爆 */
  mon(ev: MonEv, f: Foe): void;
}
export type MonEv = 'meet' | 'plate' | 'launch' | 'windup' | 'charge' | 'hatch' | 'unlink' | 'loot';
export type State = 'idle' | 'play' | 'win' | 'lose';
/** 不和别的怪互相挤开：浮空的、逃跑的、冲锋中的 */
const lone = (f: Foe) => f.k === EYE || f.k === GOLD || f.k === RAM && f.st > 1;
/** 每秒走几个动作循环 */
const PACE: Record<number, number> = { [BRUTE]: 0.8, [DRONE]: 1, [ANT]: 2.6, [GUARD]: 1.1, [MORTAR]: 1.1, [BROOD]: 0.9, [RAM]: 1.3, [EYE]: 0.6, [GOLD]: 2.4 };
const CELL = 1.5, COLS = 9, ROWS = 96, GUNS = [1, 2, 3];

export function compose(n: number): [number, number, number] {
  const mech = Math.min(4, Math.floor(Math.max(0, n - 80) / 60)); let rem = n - mech * 60;
  const heavy = Math.min(8, Math.floor(Math.max(0, rem - 30) / 10)); rem -= heavy * 10;
  return [Math.min(36, rem), heavy, mech];
}

/** 复活补员人数 */
export const reviveMen = (max: number, k = 0.5) => Math.max(BASE_MEN, Math.round(max * k));
export class Sim {
  state: State = 'idle'; lv!: Level; meta!: Meta; r = rng(1);
  time = 0; dist = 0; speed = 0; sx = 0; tx = 0; vx = 0;
  men = 0; atk = 1; rate = 1; rng = 1; shots = 0; weapon: Weapon = WEAPONS.rifle; tier = 1;
  /** 队伍中心与占地：半宽、前沿、后沿。始终收成纵队，最多占不到半条路，走位和选门才有意义 */
  cx = 0; hw = 1; fr = 1; bk = 1; private bps = 1; private per = 3; sk: SkillStat = skillStat('strike', 0);
  soldiers: Soldier[] = []; foes: Foe[] = []; bullets: Bullet[] = []; gates: Gate[] = []; pods: Pod[] = []; barrels: Barrel[] = []; hazards: Hazard[] = [];
  boss: BossState | null = null; ei = 0; events: Ev[] = [];
  energy = 0; skillT = 0; skillY = 0; private skillAcc = 0; shieldPulse = 0;
  kills = 0; score = 0; combo = 0; comboT = 0; bestCombo = 0; maxMen = 0; lostMen = 0; /** 掘金虫掉的金币 */ loot = 0; seg = 0; bosses = 0; segEnd = 0;
  endT = -1; slow = 1; slowT = 0; hitstop = 0; private stopCd = 0; invuln = 0; warn = 0;
  private nid = 1; private met = new Set<number>(); private shotN = 0; private grid = new Int32Array(COLS * ROWS); private gridY = 0; private births: number[][] = []; private booms: { x: number; y: number; r: number; dmg: number; t: number; /** 子母弹：只炸敌人，不伤自己 */ mini?: boolean }[] = [];
  /** 战术模块的等级；offer 不为空时等玩家三选一，战斗暂停在外面控制 */
  perks: Partial<Record<PerkId, number>> = {}; offer: PerkId[] | null = null; private wardT = 0; private levyN = 0;
  constructor(public fx: Fx) {}

  start(lv: Level, meta: Meta) {
    this.lv = lv; this.meta = meta; this.r = rng(lv.seed * 31 + 5); this.state = 'play';
    this.time = 0; this.dist = 0; this.speed = 0; this.sx = this.cx = this.tx = this.vx = 0; this.men = 0; this.atk = meta.atk; this.rate = meta.rate; this.rng = 1; this.shots = 0; this.weapon = WEAPONS[meta.weapon]; this.tier = 1; this.sk = skillStat(meta.skill, meta.skl);
    this.soldiers = []; this.foes = []; this.bullets = []; this.gates = []; this.pods = []; this.barrels = []; this.hazards = []; this.booms = []; this.births = []; this.boss = null; this.ei = 0; this.events = lv.events.slice();
    this.energy = 35; this.skillT = 0; this.kills = this.score = this.combo = this.bestCombo = this.maxMen = this.lostMen = 0; this.comboT = this.loot = this.shotN = 0; this.met.clear(); this.seg = 0; this.bosses = 0; this.segEnd = lv.length;
    this.endT = -1; this.slow = 1; this.slowT = 0; this.hitstop = 0; this.invuln = 0; this.warn = 0; this.pendingClear = 0; this.shieldPulse = 0;
    this.perks = {}; this.offer = null; this.wardT = this.levyN = this.trickT = 0;
    if (lv.endless) { const s = endlessSegment(0, 0, this.est(), lv.seed); this.events = s.events; this.segEnd = s.end; this.segLen = s.end; this.deal(); }
    this.addMen(meta.men, 0, 0, true);
  }
  private segLen = 1;
  /** 战术模块当前的数值，没有就是 0 */
  private pk(id: PerkId) { const l = this.perks[id]; return l ? PERKS[id].n[l - 1] : 0; }
  /** 发三张：已经满级的、对手上武器没用的不发 */
  private deal() {
    const r = rng(this.lv.seed * 131 + this.seg * 17 + 9), pool = PERK_IDS.filter(p => (this.perks[p] ?? 0) < PERK_MAX && !(p === 'pierce' && this.weapon.splash)), out: PerkId[] = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]); this.offer = out.length ? out : null;
  }
  take(id: PerkId) { if (!this.offer?.includes(id)) return false; this.offer = null; this.perks[id] = (this.perks[id] ?? 0) + 1; this.wardT = 0; if (this.time > 1) { this.slow = 0.35; this.slowT = 0.5; } return true; }
  /** 结算金币的倍数 */
  get bounty() { return 1 + this.pk('bounty') / 100; }
  private est() { return { n: Math.max(BASE_MEN, this.men), atk: this.atk, rate: this.rate, rng: this.rng, shots: 1 + this.shots }; }
  get progress() { return this.lv.endless ? Math.max(0, Math.min(1, 1 - (this.segEnd - this.dist) / this.segLen)) : Math.min(1, this.dist / this.lv.length); }
  /** 连杀带来的射速倍率：每 50 连杀加两成上限，250 连杀到顶 */
  private get heat() { return 1 + this.pk('frenzy') / 100 * Math.min(1, this.combo / 250); }
  /** 界面显示的火力：过载和连杀的射速加成也算进去 */
  get firepower() { return this.power * (this.skillT > 0 ? this.sk.rate : 1) * this.heat; }
  /** 全军火力（每秒伤害）：和人数成正比 */
  get power() { return this.men * this.weapon.rate * this.weapon.dmg * this.weapon.shots * this.atk * this.rate * this.tierMul() * (1 + this.shots * 0.62); }
  private tierMul() { return 1 + (this.tier - 1) * 0.2; }

  // ================================================================ 主循环
  update(real: number) {
    if (this.state === 'idle') return;
    if (this.hitstop > 0) { this.hitstop -= real; return; }
    if (this.stopCd > 0) this.stopCd -= real;
    if (this.slowT > 0) { this.slowT -= real; if (this.slowT <= 0) this.slow = 1; }
    const dt = Math.min(real, 0.05) * this.slow, n = Math.max(1, Math.ceil(dt / (1 / 75)));
    for (let i = 0; i < n; i++) this.step(dt / n);
    if (this.endT >= 0) { this.endT -= real; if (this.endT < 0) this.state = this.men > 0 || !this.lv.endless && this.boss?.mode === 'dead' ? 'win' : 'lose'; }
  }
  private step(dt: number) {
    this.time += dt; const live = this.endT < 0;
    // 行军速度：接敌放慢，首领战停下
    let want = 1; let near = 0;
    for (const f of this.foes) if (f.k !== BOSS && f.y - this.dist < 23) near += f.k === ANT ? 0.35 : f.k === GOLD ? 0 : 1;
    if (near > 10) want = Math.max(0.24, 0.7 - near * 0.012); if (this.boss) want = 0; if (!live) want = this.boss ? 0 : 0.35;
    this.speed += (want - this.speed) * Math.min(1, dt * 2.6); this.dist += RUN * this.speed * dt;
    const px = this.sx; this.sx += (this.tx - this.sx) * Math.min(1, dt * 15); this.vx = (this.sx - px) / dt;
    if (live) { this.script(); this.trickle(dt); }
    this.buildGrid(); this.moveSoldiers(dt); if (live) this.fire(dt); this.moveBullets(dt); this.moveFoes(dt); if (this.boss) this.bossAI(dt); this.hazard(dt); this.objects(dt); this.skill(dt);
    for (let i = this.booms.length - 1; i >= 0; i--) { const b = this.booms[i]; b.t -= dt; if (b.t <= 0) { this.booms.splice(i, 1); if (b.mini) { this.fx.boom(b.x, b.y, b.r, 'small'); this.fx.sfx('boom', 0.4); this.area(b.x, b.y, b.r, b.dmg, 4); } else this.explode(b.x, b.y, b.r, b.dmg); } }
    // 孵化放到这里统一生成，免得刚出生就被打死母虫的那一下带走
    for (const [x, y, hp, vx] of this.births) { const e = this.spawn(ANT, x, y, hp); e.vx = vx; e.kb = 4 + this.r() * 11; } this.births.length = 0;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    if (this.invuln > 0) this.invuln -= dt; if (this.wardT > 0) this.wardT -= dt; if (this.warn > 0) this.warn -= dt;
    if (this.foes.length > 40 || this.time % 0.5 < dt) this.foes = this.foes.filter(f => !f.dead); else for (let i = this.foes.length - 1; i >= 0; i--) if (this.foes[i].dead) this.foes.splice(i, 1);
    if (this.men <= 0 && live) { this.endT = 1.5; this.slow = 0.35; this.slowT = 1.2; this.fx.sfx('lose'); this.fx.haptic('fail'); }
  }

  // ================================================================ 脚本
  private script() {
    while (this.ei < this.events.length) {
      const e = this.events[this.ei]; if (e.d > this.dist + (e.t === 'boss' ? 30 : SPAWN_AHEAD)) break; this.ei++;
      if (e.t === 'gate') { const s = (op: GateOp): GateSide => ({ op, cur: op.k === 'weapon' ? 0 : op.v, acc: 0, bump: 0, ver: 0 }); this.gates.push({ y: e.d, s: [s(e.a), s(e.b)], passed: -1, fade: 0, sel: -1 }); }
      else if (e.t === 'wave') this.wave(e.d, e.form, e.n, e.hp, e.mix, e.brutes, !!e.big, e.sp ?? []);
      else if (e.t === 'ants') this.ants(e.x, e.d, e.n, e.hp);
      else if (e.t === 'gold') { const s = this.r() < 0.5 ? -1 : 1, f = this.spawn(GOLD, 0, this.dist + 24, e.hp); f.x = s * (RW + 1.4); f.tx = -s; }
      else if (e.t === 'drones') for (let i = 0; i < e.n; i++) { const f = this.spawn(DRONE, (this.r() - 0.5) * 7.4, e.d + 4 + i * 0.75 + this.r(), e.hp); f.z = 1.5 + this.r() * 0.9; f.sway = this.r() * 6.3; }
      else if (e.t === 'pod') this.pods.push({ x: e.x, y: e.d, hp: e.hp, max: e.hp, id: e.id, flash: 0, dead: false, drop: 1, ttl: 0, n: 0 });
      else if (e.t === 'barrels') for (let i = 0; i < e.n; i++) this.barrels.push({ x: e.x + (i - 1) * 0.95, y: e.d + (i === 1 ? 0.7 : 0), hp: 10, dead: false, flash: 0 });
      else if (e.t === 'boss') this.spawnBoss(e.id, e.d, e.hp);
    }
  }
  /** 散兵：路上永远有东西可打，血量刚好一两枪 */
  private trickT = 0;
  private trickle(dt: number) {
    if ((this.trickT -= dt) > 0) return; this.trickT = 0.5; let n = 0; for (const f of this.foes) if (!f.dead && f.k !== BOSS && f.y - this.dist < 58) n++; const boss = !!this.boss; if (this.boss?.mode === 'dead' || n > (boss ? 5 : 4 + Math.min(10, this.men * 0.3))) return;
    const c = 3 + Math.floor(this.r() * 4 + (boss ? 0 : Math.min(8, this.men / 14))), x = (this.r() - 0.5) * 5.4, hp = Math.max(3, this.per * 0.95); if (!boss && this.r() < 0.35) { this.ants(x, this.dist + 52, c * 2, hp); return; } for (let i = 0; i < c; i++) this.spawn(this.r() < 0.05 ? BLASTER : CRAWLER, x + (this.r() - 0.5) * 4, this.dist + (boss ? 40 : 50) + i * 1.1 + this.r() * 2, hp);
  }
  spawn(k: number, x: number, y: number, hp: number): Foe {
    const s = FOES[k], h = k === BOSS ? hp : hp * s.hp; const f: Foe = { id: this.nid++, k, x: Math.max(-RW + s.r, Math.min(RW - s.r, x)), y, z: 0, hp: h, max: h, r: s.r, spd: s.spd * (0.88 + this.r() * 0.24), vx: 0, kb: 0, flash: 0, ph: this.r(), dead: false, sway: 0, next: -1, st: 0, t: 0, n: 0, sh: k === GUARD ? hp * SHIELD_HP : 0, stun: 0, buf: 0, lead: null, ox: 0, oy: 0, tx: 0, links: [] };
    this.foes.push(f); return f;
  }
  /** 蚁群：一条扭动的密集小虫带 */
  private ants(x: number, y: number, n: number, hp: number) { const a = this.r() * 6; for (let i = 0; i < n; i++) this.spawn(ANT, x + Math.sin(a + i * 0.16) * 1.5 + (this.r() - 0.5) * 2.4, y + i * 0.2 + this.r() * 0.5, hp); }
  private wave(d: number, form: Form, n: number, hp: number, mix: [number, number], brutes: number, big: boolean, sp: [number, number][]) {
    const r = this.r, P: [number, number][] = [], j = () => (r() - 0.5) * 0.34, S = 1.16;
    if (form === 'block') { const c = 6; for (let i = 0; i < n; i++) P.push([(i % c - (c - 1) / 2) * S + j(), Math.floor(i / c) * S + j()]); }
    else if (form === 'wedge') { let row = 0, c = 1, i = 0; while (i < n) { for (let q = 0; q < c && i < n; q++, i++) P.push([(q - (c - 1) / 2) * S + j(), row * S * 0.95 + j()]); row++; c = Math.min(7, c + 1); } }
    else if (form === 'columns') { const L = [-2.7, 0, 2.7]; for (let i = 0; i < n; i++) { const l = L[i % 3], q = Math.floor(i / 3); P.push([l + (q % 2 - 0.5) * S + j(), Math.floor(q / 2) * S + (i % 3 === 1 ? 6 : 0) + j()]); } }
    else if (form === 'stream') for (let i = 0; i < n; i++) { const t = i / n; P.push([Math.sin(t * 9) * 2.5 + (r() - 0.5) * 2.2, t * n * 0.46 + j()]); }
    else if (form === 'flanks') for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, q = Math.floor(i / 2); P.push([s * (1.5 + (q % 3) * 1.05) + j(), Math.floor(q / 3) * S * 1.05 + j()]); }
    else { const c = 7; for (let i = 0; i < n; i++) P.push([(i % c - (c - 1) / 2) * 1.12 + (Math.floor(i / c) % 2) * 0.4 - 0.2 + j(), Math.floor(i / c) * 1.02 + j()]); }
    const depth = P.reduce((m, p) => Math.max(m, p[1]), 0);
    for (let b = 0; b < brutes; b++) { const y = d + depth * (b + 0.6) / (brutes + 0.2), x = ((b * 0.618 + 0.2) % 1 - 0.5) * 5; this.spawn(BRUTE, x, y, hp * 0.5); for (let i = P.length - 1; i >= 0; i--) if (Math.hypot(P[i][0] - x, P[i][1] + d - y) < 1.5) P.splice(i, 1); }
    let gn = 0, g0 = r() < 0.5 ? -1 : 1; const clear = (x: number, y: number, R: number) => { for (let i = P.length - 1; i >= 0; i--) if (Math.hypot(P[i][0] - x, P[i][1] + d - y) < R) P.splice(i, 1); };
    for (const [k, c] of sp) for (let i = 0; i < c; i++) {
      if (k === GUARD) { // 盾卫走在队伍最前，身后跟一串小怪
        const x = g0 * (gn ? 1.9 : 1.5), y = d - 5 - Math.floor(gn / 2) * 9, f = this.spawn(k, x, y, hp); gn++; g0 = -g0;
        for (let q = 0; q < 8 && P.length > 6; q++) { P.pop(); const e = this.spawn(CRAWLER, x, y + 1.7 + Math.floor(q / 2) * 1.05, hp); e.lead = f; e.ox = (q % 2 - 0.5) * 1.15; e.oy = e.y - y; e.x = x + e.ox; }
      } else { const back = k === MORTAR || k === EYE, y = back ? d + Math.min(depth, 14) + 2 + i * 6 : d + depth * (i + 0.45) / (c + 0.2), x = ((r() * 0.5 + i * 0.6) % 1 - 0.5) * 4.6; const f = this.spawn(k, x, y, hp); f.t = i * 1.4; if (!back) clear(x, y, 1.5); }
    }
    for (const p of P) this.spawn(r() < mix[0] ? BLASTER : CRAWLER, p[0], d + p[1], hp);
    if (big) { this.warn = 2.4; this.fx.sfx('alarm'); this.fx.haptic('warn'); }
  }

  // ================================================================ 士兵
  addMen(n: number, x: number, y: number, instant = false) { if (n <= 0) return; this.men += n; this.maxMen = Math.max(this.maxMen, this.men); this.rebuild(instant); if (!instant) this.fx.men(n, x, y); }
  loseMen(n: number, x: number, o: number, src = '') {
    if (this.skillT > 0 && this.meta.skill === 'aegis' || this.invuln > 0 || this.endT >= 0 || n <= 0) return;
    if (this.perks.ward && this.wardT <= 0) { this.wardT = this.pk('ward'); this.shieldPulse = 1; this.fx.boom(this.cx, this.dist + this.fr * 0.5, 2.2, 'shield'); this.fx.sfx('shield'); return; }
    const am = Math.min(0.75, this.meta.armor + this.pk('plate') / 100); let k = 0; for (let i = 0; i < Math.min(n, 40); i++) if (this.r() >= am) k++; n = n > 40 ? Math.round(n * (1 - am)) : k; if (n <= 0) { this.fx.sfx('hit1'); return; }
    this.drop(n, x, o, src);
  }
  /** 实打实地减员：闸门的代价也走这里，护盾、无敌和装甲都挡不住 */
  private drop(n: number, x: number, o: number, src = '') {
    n = Math.min(n, this.men); if (n <= 0) return; this.men -= n; this.lostMen += n; this.rebuild(false); this.fx.lost(x, this.dist + o, Math.min(n, 6)); this.fx.haptic('hurt'); if (src !== 'swarm') this.fx.shake(0.3);
  }
  private rebuild(instant: boolean) {
    const [t, h, m] = compose(this.men), S = this.soldiers, cnt = [0, 0, 0]; const keep: Soldier[] = []; const need = [t, h, m];
    for (const s of S) if (cnt[s.kind] < need[s.kind]) { cnt[s.kind]++; keep.push(s); }
    for (let k = 0; k < 3; k++) for (; cnt[k] < need[k]; cnt[k]++) keep.push({ x: this.sx, o: -1, kind: k as 0, ph: this.r(), recoil: 0, fire: this.r() * 0.3, born: instant ? 1 : -keep.length * 0.004, tx: 0, to: 0 });
    // 队形：窄纵队。机甲开路，重装居前，步兵在后
    keep.sort((a, b) => a.kind - b.kind); const W = 1.75, R = 0.42 * Math.sqrt(t + 0.4), wide = Math.min(1, W / R), deep = R / Math.min(R, W), hr = Math.ceil(h / 4), mr = Math.ceil(m / 2);
    const hd = R * deep, h0 = hd * 0.9 + 0.6, m0 = h0 + hr * 1.0 + 0.5, front = m ? m0 + (mr - 1) * 1.9 + 0.9 : h ? h0 + (hr - 1) + 0.5 : hd + 0.3, back = Math.min(1.1, Math.max(0, front - 3)); let i = 0, hi = 0, mi = 0;
    for (const s of keep) {
      if (s.kind === 0) { const a = i * 2.39996, r = 0.42 * Math.sqrt(i + 0.4); s.tx = Math.cos(a) * r * wide; s.to = Math.sin(a) * r * deep - back; i++; }
      else if (s.kind === 1) { const row = Math.floor(hi / 4), c = Math.min(4, h - row * 4); s.tx = (hi % 4 - (c - 1) / 2) * 0.96; s.to = h0 + row - back; hi++; }
      else { const row = Math.floor(mi / 2), c = Math.min(2, m - row * 2); s.tx = (mi % 2 - (c - 1) / 2) * 2; s.to = m0 + row * 1.9 - back; mi++; }
      if (instant) { s.x = this.sx + s.tx; s.o = s.to; }
    }
    this.hw = Math.max(Math.min(R, W), h ? 1.45 : 0, m > 1 ? 1.6 : 0) + 0.35; this.fr = front - back; this.bk = hd + back + 0.3;
    this.soldiers = keep;
  }
  private moveSoldiers(dt: number) {
    const lim = RW - 0.35, keep = Math.max(0, lim - this.hw * 0.8), cx = this.cx = Math.max(-keep, Math.min(keep, this.sx)), ext = this.hw;
    const sl = Math.min(1, (cx + lim) / ext), sr = Math.min(1, (lim - cx) / ext);
    for (const s of this.soldiers) {
      if (s.born < 1) s.born = Math.min(1, s.born + dt * 2.6); const tx = cx + s.tx * (s.tx < 0 ? sl : sr), k = Math.min(1, dt * 11);
      s.x += (tx - s.x) * k; s.o += (s.to - s.o) * k; s.ph = (s.ph + dt * (0.35 + this.speed * 1.15)) % 1; if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 9);
    }
  }
  private fire(dt: number) {
    const S = this.soldiers, W = this.weapon, od = this.skillT > 0 && this.meta.skill === 'overdrive'; if (!S.length) return;
    const extra = this.shots, fan = W.id === 'scatter', shots = W.shots + (fan ? extra * 2 : extra), eff = fan ? (1 + extra * 0.62) * W.shots / shots : (1 + extra * 0.62) / (1 + extra), reach = W.range * this.rng * (od ? this.sk.reach : 1), rate = W.rate * this.rate * (od ? this.sk.rate : 1) * this.heat, pp = this.pk('pierce');
    // 人越多，枪口越多：步兵一人一枪，重装双管，机甲三管。同屏弹量超标时隔人开火，伤害摊到剩下的子弹上，总火力不变
    let sh = 0; for (const s of S) sh += GUNS[s.kind]; const step = Math.max(1, Math.ceil(sh * rate * shots * reach / W.speed / 460)); if (step > 1) { sh = 0; for (let i = 0; i < S.length; i++) if (i % step === 0) sh += GUNS[S[i].kind]; }
    const per = this.men / sh * W.dmg * this.atk * this.tierMul(), fat = Math.min(1.7, 1 + 0.16 * Math.log2(Math.max(1, per * eff / W.dmg))); this.per = per * eff; this.bps = Math.max(1, sh * rate * shots); let snd = false;
    for (let i = 0; i < S.length; i++) {
      const s = S[i]; if (i % step) continue; if (s.born < 0.9) continue; s.fire -= dt; if (s.fire > 0) continue; s.fire = Math.max(0.01, s.fire + (1 / rate) * (0.9 + this.r() * 0.2)); if (this.bullets.length > 620) continue;
      s.recoil = 1; snd = true; const mx = s.x + (s.kind === 2 ? 0.9 : 0.12), my = this.dist + s.o + (s.kind === 2 ? 1.6 : 1.2); this.fx.muzzle(mx, my, W, s.kind > 0);
      const g = GUNS[s.kind]; for (let q = 0; q < shots * g; q++) {
        const off = q % shots - (shots - 1) / 2, a = fan ? off * W.spread * 5 / shots : 0, x0 = (fan ? 0 : off * 0.26) + (Math.floor(q / shots) - (g - 1) / 2) * 0.42, j = (this.r() - 0.5) * W.spread;
        const ap = W.id === 'rifle' && this.tier >= 3 && ++this.shotN % (this.tier >= 5 ? 2 : 3) === 0;
        this.bullets.push({ x: mx + x0, y: my, vx: Math.sin(a + j) * W.speed, vy: Math.cos(a + j) * W.speed, dmg: per * eff * (ap ? 1.4 : 1), pierce: W.pierce + (od ? this.sk.pierce : 0) + (W.id === 'rail' ? this.tier : this.tier >= 4 ? 1 : 0) + (ap ? 3 : 0) + (fan && this.tier >= 5 ? 1 : 0) + pp, life: reach / W.speed, range: reach, w: W, tier: this.tier, big: s.kind > 0, last: 0, gate: 0, fat: ap ? fat * 1.7 : fat, ap, n: 0 });
      }
    }
    if (snd) this.fx.sfx(W.sfx);
  }

  // ================================================================ 子弹：扫掠碰撞，打到才掉血
  private buildGrid() {
    this.gridY = this.dist - 6; this.grid.fill(-1); const F = this.foes;
    for (let i = 0; i < F.length; i++) { const f = F[i]; f.next = -1; if (f.dead || f.k === BOSS) continue; const c = Math.floor((f.x + COLS * CELL / 2) / CELL), r = Math.floor((f.y - this.gridY) / CELL); if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue; const g = r * COLS + c; f.next = this.grid[g]; this.grid[g] = i; }
  }
  private moveBullets(dt: number) {
    const B = this.bullets, F = this.foes; let w = 0;
    for (let i = 0; i < B.length; i++) {
      const b = B[i], x0 = b.x, y0 = b.y, x1 = b.x += b.vx * dt, y1 = b.y += b.vy * dt; b.life -= dt; let dead = b.life <= 0 || Math.abs(x1) > RW + 0.9;
      for (const g of this.gates) if (g.passed < 0 && y0 <= g.y && y1 >= g.y && b.gate !== g.y) { b.gate = g.y; if (Math.abs(x1) < RW) this.chargeGate(g, x1 < 0 ? 0 : 1, x1); }
      if (!dead) for (const p of this.pods) if (!p.dead && p.drop <= 0 && Math.abs(x1 - p.x) < 1.15 && y1 > p.y - 1 && y0 < p.y + 0.6) { p.hp -= b.dmg; p.flash = 1; dead = true; this.fx.hit(x1, p.y - 1, 1.2, b.w, false); if (p.hp <= 0) this.openPod(p); break; }
      if (!dead) for (const q of this.barrels) if (!q.dead && Math.abs(x1 - q.x) < 0.5 && y1 > q.y - 0.4 && y0 < q.y + 0.4) { q.hp -= 1; q.flash = 1; dead = true; this.fx.hit(x1, q.y - 0.4, 0.8, b.w, false); if (q.hp <= 0) this.popBarrel(q); break; }
      if (!dead && this.boss && this.boss.mode !== 'dead') { const f = this.boss.foe; if (Math.abs(x1 - f.x) < f.r && y1 > f.y - f.r * 0.7 && b.last !== f.id) { this.damage(f, b.dmg, x1, f.y - f.r * 0.75, b); dead = true; } }
      if (!dead) {
        // 找到路径上最近的敌人
        for (let guard = 0; guard < 12; guard++) {
          let best = -1, bt = 9; const ca = Math.max(0, Math.floor((Math.min(x0, x1) - 0.7 + COLS * CELL / 2) / CELL)), cb = Math.min(COLS - 1, Math.floor((Math.max(x0, x1) + 0.7 + COLS * CELL / 2) / CELL)), ra = Math.max(0, Math.floor((y0 - 1.4 - this.gridY) / CELL)), rb = Math.min(ROWS - 1, Math.floor((y1 + 1.4 - this.gridY) / CELL)), dy = y1 - y0 || 1e-4;
          for (let r = ra; r <= rb; r++) for (let c = ca; c <= cb; c++) for (let q = this.grid[r * COLS + c]; q >= 0; q = F[q].next) { const f = F[q]; if (f.dead || f.id === b.last) continue; const t = Math.max(0, Math.min(1, (f.y - y0) / dy)), dx = x0 + (x1 - x0) * t - f.x, ddy = y0 + dy * t - f.y, rr = f.r + b.w.size * 0.5; if (dx * dx + ddy * ddy < rr * rr && t < bt) { bt = t; best = q; } }
          if (best < 0) break; const f = F[best], hx = x0 + (x1 - x0) * bt; b.last = f.id; b.n++; const T = this.tier, gone = b.range - b.life * b.w.speed;
          this.damage(f, b.w.id === 'scatter' && T >= 3 ? b.dmg * (1 + 0.6 * Math.max(0, Math.min(1, (10 - gone) / 5))) : b.dmg, hx, f.y - f.r * 0.7, b);
          if (b.w.id === 'rail' && T >= 3 && b.n % (T >= 5 ? 2 : 3) === 0) { const R = T >= 5 ? 1.9 : 1.4; this.fx.boom(hx, f.y, R, 'rail'); this.area(hx, f.y, R, b.dmg * 0.55, 4, f.id); }
          if (b.w.splash) { const R = b.w.splash * (1 + (this.tier - 1) * 0.08); this.fx.boom(hx, f.y, R * 0.8, 'small'); this.area(hx, f.y, R, b.dmg * 0.8, 5, f.k === GUARD ? 0 : f.id); if (T >= 3) { const m = T >= 5 ? 5 : 3; for (let q = 0; q < m; q++) this.booms.push({ x: hx + (q - (m - 1) / 2) * 1.15 + (this.r() - 0.5) * 0.5, y: f.y + 1 + this.r() * 1.8, r: 1.15, dmg: b.dmg * 0.22, t: 0.12 + q * 0.05, mini: true }); } dead = true; break; }
          if (b.w.chain) { this.chain(f, b.dmg * 0.62, b.w.chain + (T >= 5 ? 4 : T >= 3 ? 1 : 0)); if (b.pierce-- <= 0) { dead = true; break; } continue; }
          if (b.pierce-- <= 0) { dead = true; break; } b.dmg *= 0.9;
        }
      }
      if (!dead) B[w++] = b;
    }
    B.length = w;
  }
  private chain(from: Foe, dmg: number, n: number) {
    let a = from; const seen = new Set([from.id]);
    for (let i = 0; i < n; i++) { let best: Foe | null = null, bd = 9; for (const f of this.foes) { if (f.dead || seen.has(f.id) || f.k === BOSS) continue; const d = (f.x - a.x) ** 2 + (f.y - a.y) ** 2; if (d < bd) { bd = d; best = f; } } if (!best) break; seen.add(best.id); if (this.tier >= 3 && !FOES[best.k].big && best.stun < -1) best.stun = 0.4; this.fx.arc(a.x, a.y, 0.8 + a.z, best.x, best.y, 0.8 + best.z); this.damage(best, dmg, best.x, best.y, null); a = best; dmg *= 0.85; }
  }
  private damage(f: Foe, dmg: number, hx: number, hy: number, b: Bullet | null) {
    if (f.dead) return; const crit = this.r() < 0.08, st = FOES[f.k]; if (crit) dmg *= 2.2; if (f.buf > 0) dmg *= 0.65; if (st.big) dmg *= 1 + this.pk('hunter') / 100;
    // 盾牌只挡正面直射的子弹：爆炸、电弧跳跃不走这里，磁轨直接穿过去，电枪漏一半
    if (b && f.sh > 0) { f.sh -= dmg; this.fx.hit(hx, hy - 0.5, 0.7 + this.r(), b.w, true); this.fx.sfx('hit2'); if (f.flash <= -0.6) f.flash = 1; if (f.sh <= 0) { f.st = 1; this.fx.mon('plate', f); this.fx.sfx('boom'); this.fx.haptic('boom'); this.fx.shake(0.3); this.stop(0.04); f.kb += 7; } dmg *= b.w.id === 'rail' ? 1 : b.w.id === 'arc' ? 0.5 : 0; if (!dmg) return; }
    f.hp -= dmg;
    if (!st.big) { f.flash = 1; f.kb += (b ? b.w.kb : 1) / st.mass; if (b) f.vx += (f.x - hx) * 3; } else { if (f.flash <= -0.6) f.flash = 1; if (f.k !== BOSS) f.kb += (b ? b.w.kb : 1) / st.mass; }
    if (b) this.fx.hit(hx, hy, f.k === BOSS ? 1.4 + this.r() * 4.4 + f.z * 0.5 : 0.75 + f.z, b.w, !!st.big); this.fx.sfx(st.big ? 'hit2' : 'hit1');
    if ((st.big ? this.r() < 0.16 || crit : crit) && !this.gates.some(g => g.passed < 0 && f.y > g.y - 3 && f.y < g.y + 9)) this.fx.dmg(f.x + (this.r() - 0.5) * f.r, f.y, st.h + 0.4, dmg, crit);
    if (f.hp <= 0) this.kill(f, b);
  }
  private kill(f: Foe, b: Bullet | null) {
    if (f.dead) return; f.dead = true; const s = FOES[f.k]; this.kills++; this.combo++; this.comboT = 2.2; this.bestCombo = Math.max(this.bestCombo, this.combo); this.score += Math.round(s.score * (1 + Math.min(3, this.combo * 0.005)));
    if (this.skillT <= 0) this.energy = Math.min(100, this.energy + (s.big ? 6 : f.k === ANT ? 0.3 : 0.72) * (1 + this.meta.energy + this.pk('core') / 100));
    if (f.k === BOSS) { this.bossDown(); return; }
    if (this.perks.levy && this.endT < 0 && ++this.levyN >= this.pk('levy')) { this.levyN = 0; this.addMen(1, this.cx, this.dist + this.fr); }
    if (this.perks.burst && !s.big && this.booms.length < 14 && f.y - this.dist < 44 && this.r() < this.pk('burst') / 100) this.booms.push({ x: f.x, y: f.y, r: 1.75, dmg: Math.max(f.max, this.per) * 0.9, t: 0.05, mini: true });
    const pw = b ? b.w.kb : 5; this.fx.kill(f, (f.x - (b ? b.x : this.sx)) * 1.4 + (this.r() - 0.5) * 3, 3 + pw * 0.9 + this.r() * 3); this.fx.sfx(s.big ? 'boom' : 'kill', f.k === ANT ? 0.55 : 1); this.fx.haptic(s.big ? 'boom' : 'kill');
    if (f.k === BLASTER) this.booms.push({ x: f.x, y: f.y, r: 2.5, dmg: f.max * 3.2, t: 0.06 });
    if (s.big && f.k !== GOLD) { this.booms.push({ x: f.x, y: f.y, r: 2.7, dmg: f.max * 0.12, t: 0.05 }); this.stop(0.045); this.fx.shake(0.4); }
    if (f.k === MORTAR || f.k === RAM) this.hazards = this.hazards.filter(h => h.src !== f.id);
    if (f.k === BROOD) { this.fx.mon('hatch', f); this.fx.sfx('roar', 0.5); for (let i = 0; i < 14; i++) { const a = this.r() * 6.28, p = 0.7; this.births.push([f.x + Math.cos(a) * p, f.y + 0.6 + Math.sin(a) * p, f.max / s.hp, Math.cos(a) * 9]); } }
    if (f.k === EYE) { this.fx.mon('unlink', f); this.fx.sfx('gate'); for (const g of f.links) if (!g.dead) { g.stun = 1.2; g.buf = 0; } f.links = []; }
    if (f.k === GOLD) { const n = Math.max(4, Math.round(this.men * 0.1)), c = 40 + this.lv.stage * 8 + this.seg * 20; this.loot += c; this.fx.mon('loot', f); this.addMen(n, f.x, f.y); this.fx.toast(`援兵 +${n}  金币 +${c}`, '#ffd23a'); this.fx.sfx('reward'); this.fx.haptic('good'); this.stop(0.05); }
    if (this.combo % 50 === 0) this.fx.sfx('reward');
  }
  stop(t: number) { if (this.stopCd <= 0) { this.hitstop = t; this.stopCd = 0.22; this.fx.stop(t); } }
  area(x: number, y: number, R: number, dmg: number, kb: number, skip = 0) { for (const f of this.foes) { if (f.dead || f.id === skip) continue; const d = Math.hypot(f.x - x, f.y - y); if (d < R + f.r * 0.6) { f.kb += kb * (1 - d / (R + 1)) / FOES[f.k].mass; f.vx += (f.x - x) / (d + 0.3) * kb * 0.5 / FOES[f.k].mass; this.damage(f, dmg * (f.k === BOSS ? 0.25 : 1), f.x, f.y, null); } } }
  private explode(x: number, y: number, r: number, dmg: number) { this.fx.boom(x, y, r); this.fx.sfx('boom'); this.fx.haptic('boom'); this.fx.shake(0.22); this.area(x, y, r, dmg, 8); for (const q of this.barrels) if (!q.dead && Math.hypot(q.x - x, q.y - y) < r + 0.6) this.popBarrel(q); if (y - this.dist < this.fr + r * 0.5 && y - this.dist > -this.bk && Math.abs(x - this.cx) < this.hw + r * 0.6) this.loseMen(this.toll(3, 0.025), x, y - this.dist); }
  private popBarrel(q: Barrel) { q.dead = true; this.booms.push({ x: q.x, y: q.y, r: 3.3, dmg: this.power * 0.5, t: 0.08 }); this.stop(0.03); }

  // ================================================================ 敌人
  private moveFoes(dt: number) {
    const F = this.foes, sh = this.skillT > 0 && this.meta.skill === 'aegis', ex = sh ? 1.5 : 0, oc = (this.fr - this.bk) / 2, hd = (this.fr + this.bk) / 2 + ex, hw = this.hw + ex, X = this.cx;
    for (const f of F) {
      if (f.dead) continue; const st = FOES[f.k]; f.flash = Math.max(st.big ? -1 : 0, f.flash - dt * 9); if (f.k === BOSS) continue;
      const o = f.y - this.dist; if (o < 40 && !this.met.has(f.k)) { this.met.add(f.k); this.fx.mon('meet', f); } f.stun -= dt; const held = f.stun > 0; if (!held) f.ph = (f.ph + dt * (PACE[f.k] ?? 1.9) * (f.buf > 0 ? 1.3 : 1)) % 1; if (f.buf > 0) f.buf -= dt;
      if (f.kb > 0.02) { f.y += f.kb * dt; f.kb *= Math.exp(-dt * 7); }
      if (held) f.vx *= Math.exp(-dt * 12); else if (this.special(f, dt, o)) { if (f.dead) continue; } else { f.y -= f.spd * (f.buf > 0 ? 1.25 : 1) * dt; if (o < 17 && !st.big) f.vx += Math.sign(X - f.x) * Math.min(1, Math.abs(X - f.x)) * dt * 6; if (f.k === DRONE) { f.sway += dt * 3; f.vx += Math.cos(f.sway) * dt * 5; if (o < 9) f.z = Math.max(0.9, f.z - dt * 1.4); } }
      f.x += f.vx * dt; f.vx *= Math.exp(-dt * 4); if (f.k === GOLD) continue; f.x = Math.max(-RW + st.r * 0.8, Math.min(RW - st.r * 0.8, f.x));
      // 接触小队
      if (o < oc + hd + st.r + 0.3 && !(f.k === RAM && f.st > 1)) { const dx = (f.x - X) / (hw + st.r * 0.6), dy = (o - oc) / (hd + st.r * 0.6); if (dx * dx + dy * dy < 1) this.contact(f, sh); else if (o < -this.bk - 4) f.dead = true; }
    }
    // 互斥：保持虫群的“肉感”
    for (const f of F) { if (f.dead || f.k === BOSS || lone(f)) continue; const c = Math.floor((f.x + COLS * CELL / 2) / CELL), r = Math.floor((f.y - this.gridY) / CELL); if (r < 0 || r >= ROWS - 1) continue;
      for (let rr = r; rr <= r + 1; rr++) for (let cc = Math.max(0, c - 1); cc <= Math.min(COLS - 1, c + 1); cc++) for (let q = this.grid[rr * COLS + cc]; q >= 0; q = F[q].next) { const g = F[q]; if (g.id <= f.id || g.dead || (f.k === DRONE) !== (g.k === DRONE) || lone(g)) continue; const dx = g.x - f.x, dy = g.y - f.y, m = (f.r + g.r) * 0.86, d2 = dx * dx + dy * dy; if (d2 < m * m && d2 > 1e-5) { const d = Math.sqrt(d2), p = (m - d) * 0.28 / d, mf = FOES[f.k].mass, mg = FOES[g.k].mass, a = mg / (mf + mg), bb = mf / (mf + mg); f.x -= dx * p * a * 2; f.y -= dy * p * a * 2; g.x += dx * p * bb * 2; g.y += dy * p * bb * 2; } } }
  }
  /** 冲锋和炮击只会落在队伍偏的那一侧，另一侧永远留得下一整队人 */
  private side(r: number) { return (this.cx < 0 ? -1 : 1) * Math.min(RW - r * 0.6, Math.max(Math.abs(this.cx), r - 0.15)); }
  /** 停在多远：不超过当前武器够得着的距离 */
  private hold(k: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, this.weapon.range * this.rng * k)); }
  /** 特殊怪的走法；返回 true 表示这一步已经处理，不再往前直走 */
  private special(f: Foe, dt: number, o: number): boolean {
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k), busy = !!this.boss;
    if (f.lead) { const L = f.lead; if (L.dead || L.sh <= 0 || L.stun > 0) f.lead = null; else { f.x = ease(f.x, L.x + f.ox, 5); f.y = ease(f.y, L.y + f.oy, 5) - L.spd * dt * 0.5; return true; } }
    if (f.k === GUARD) { if (f.sh > 0 && o < 26) f.x += Math.max(-1, Math.min(1, this.cx - f.x)) * dt * 0.55; else if (f.sh <= 0) f.y -= dt * 1.6; return false; }
    if (f.k === MORTAR) {
      const h = this.hold(0.78, 12, 21); if (f.st === 0) { if (o > h || busy) return false; f.st = 1; f.tx = f.x; f.t += 1; }
      if (f.st === 1) { if (busy || f.n >= 5) { f.st = 2; return false; } f.y = this.dist + ease(o, h, 2.2); f.x += Math.max(-1.7, Math.min(1.7, (f.tx - f.x) * 2)) * dt; f.t -= dt;
        if (f.t <= 0) { f.t = 3.3; f.n++; f.tx = (this.r() - 0.5) * 5.4; f.flash = 1; this.hazards.push({ t: 0, delay: 1.7, kind: 'circle', x: this.side(1.15), o: (this.fr - this.bk) / 2, r: 1.15, dur: 0, x1: 0, tick: 0, done: false, cap: 0.075, src: f.id }); this.fx.mon('launch', f); this.fx.sfx('grenade'); }
        return true; }
      return false;
    }
    if (f.k === RAM) {
      if (f.st === 0) { if (o > 20 || o < 9 || busy) return false; f.st = 1; f.t = 0; f.tx = this.side(1.05); f.oy = o; this.hazards.push({ t: 0, delay: 1.75, kind: 'lane', x: f.tx, o: 0, r: 1.05, dur: 0, x1: 0, tick: 0, done: false, cap: 0, src: f.id }); this.fx.mon('windup', f); this.fx.sfx('alarm'); this.fx.haptic('warn'); }
      f.t += dt; if (f.st === 1) { f.x = ease(f.x, f.tx, 6); f.oy += dt * 1.2; f.y = this.dist + f.oy; if (f.t > 1.2) { f.st = 2; this.fx.mon('charge', f); this.fx.sfx('thrust'); this.fx.sfx('roar', 0.6); } return true; }
      f.y -= (34 + RUN * this.speed) * dt; f.x = f.tx; const q = f.y - this.dist;
      for (const g of this.foes) if (!g.dead && g !== f && !FOES[g.k].big && Math.abs(g.x - f.x) < 1.5 && Math.abs(g.y - f.y) < 1.7 && g.z < 1.6) { g.vx = (g.x - f.x) * 6; this.kill(g, null); }
      if (!f.n && q < this.fr) { f.n = 1; if (this.skillT > 0 && this.meta.skill === 'aegis' && Math.abs(f.x - this.cx) < this.hw + 1.6) { this.contact(f, true); return true; } this.hurtArea(s => Math.abs(s.x - f.x) < 1.15, f.x, 0, 0.12); this.fx.shake(0.6); this.fx.sfx('boom'); }
      if (q < -this.bk - 9) f.dead = true; return true;
    }
    if (f.k === EYE) {
      f.z = 2.5; f.t += dt; const h = this.hold(0.68, 11, 18.5); if (f.st === 0) { if (o > h) f.y -= f.spd * dt; else { f.st = 1; f.t = 0; } } else if (f.st === 1) { f.y = this.dist + ease(o, h, 1.6); f.x = ease(f.x, Math.sin(f.t * 0.7 + f.id) * 2.4, 1); if (f.t > 15 || busy) f.st = 2; } else { f.y -= f.spd * dt; f.x = ease(f.x, this.cx, 1.2); f.z = Math.max(1.2, f.z - Math.max(0, 9 - o) * 0.2); }
      if ((f.sway -= dt) <= 0) { f.sway = 0.4; f.links = f.links.filter(g => !g.dead && Math.hypot(g.x - f.x, g.y - f.y) < 8); if (f.links.length < 9 && f.st < 2) { const near = this.foes.filter(g => !g.dead && g.k !== GOLD && !FOES[g.k].big && g.k !== ANT && !f.links.includes(g) && Math.hypot(g.x - f.x, g.y - f.y) < 7).sort((a, b) => a.y - b.y); f.links.push(...near.slice(0, 9 - f.links.length)); } for (const g of f.links) g.buf = 0.6; }
      return true;
    }
    if (f.k === GOLD) { f.t += dt; f.y = this.dist + ease(o, this.hold(0.62, 10, this.boss ? 12 : 17), 1.4) + Math.sin(f.t * 5) * dt; f.x += f.tx * f.spd * dt; f.vx = 0; if (f.x * f.tx > RW - 0.7 && f.n < 2) { f.n++; f.tx = -f.tx; } if (Math.abs(f.x) > RW + 1.8) f.dead = true; return true; }
    return false;
  }
  private contact(f: Foe, shield: boolean) {
    if (shield) { this.shieldPulse = 1; this.kill(f, null); this.fx.boom(f.x, f.y, 1.2, 'shield'); return; }
    const o = f.y - this.dist; if (FOES[f.k].big) { this.loseMen(Math.max(3, Math.round(this.men * (f.k === BRUTE || f.k === BROOD ? 0.08 : 0.06))), f.x, o); this.fx.shake(0.6); f.links = []; if (f.k === BROOD) { f.dead = true; this.fx.kill(f, 0, 6); this.fx.boom(f.x, f.y, 2.4); this.fx.sfx('boom'); } else this.kill(f, null); }
    else if (f.k === BLASTER) { f.dead = true; this.fx.boom(f.x, f.y, 2.2); this.fx.sfx('boom'); this.loseMen(this.toll(3, 0.025), f.x, o); } else { if (f.k === ANT && this.r() < 0.6) { /* 小蚂蚁多数只是蹭一下 */ } else if (this.men > 24 || this.r() < 0.35 + this.men * 0.027) this.loseMen(this.toll(1, 0.009), f.x, o, 'swarm'); // 人少时不一定减员，免得开局漏一两只就全灭
      this.fx.kill(f, (this.r() - 0.5) * 6, 5); this.fx.sfx('kill'); f.dead = true; }
  }

  // ================================================================ 闸门 / 补给
  /** 充能按“对准了多少秒”算，与武器射速和弹数无关：红门全程对准约 3 秒可打回正数 */
  private chargeGate(g: Gate, i: 0 | 1, x: number) {
    const s = g.s[i], op = s.op; s.bump = 1; this.fx.gateHit(x, g.y, 0.5 + this.r() * 1.8, s.cur >= 0); if (op.k === 'weapon' || op.k === 'mul' || op.k === 'shots') return;
    const neg = s.cur < 0, base = Math.max(4, Math.abs(op.v)); s.acc += base * (neg ? 0.34 : 0.2) / this.bps * (1 + this.meta.charge + this.pk('gate') / 100); if (s.acc < 1) return;
    const k = Math.floor(s.acc), cap = op.v < 0 ? Math.max(2, Math.round(base * 0.4)) : Math.max(op.v + 3, Math.round(op.v * 1.7)); s.acc -= k; if (s.cur >= cap) return; s.cur = Math.min(cap, s.cur + k); s.ver++;
    if (neg && s.cur >= 0) { this.fx.sfx('gate'); this.fx.toast('闸门逆转!', '#4fe0ff'); this.fx.haptic('good'); } else this.fx.sfx('tick');
  }
  private objects(dt: number) {
    for (const g of this.gates) {
      for (const s of g.s) s.bump = Math.max(0, s.bump - dt * 7);
      if (g.passed < 0 && g.y - this.dist < 34) {
        // 当前对准的门：中线附近留一点迟滞，亮哪边就进哪边；队伍前沿碰到门时结算
        const c = this.cx; if (g.sel < 0) g.sel = c < 0 ? 0 : 1; else if (g.sel === 0 ? c > 0.22 : c < -0.22) { g.sel = g.sel ? 0 : 1; this.fx.sfx('tick'); this.fx.haptic('tap'); }
        if (this.dist + this.fr * 0.8 >= g.y && this.endT < 0) { g.passed = g.sel; this.applyGate(g, g.sel as 0 | 1); }
      }
      if (g.passed >= 0) g.fade = Math.min(1, g.fade + dt * 2.6);
    }
    this.gates = this.gates.filter(g => g.y > this.dist - 14);
    for (const p of this.pods) { if (p.drop > 0 && p.y - this.dist < 52) { p.drop -= dt * 1.9; if (p.drop <= 0) { p.drop = 0; this.fx.boom(p.x, p.y, 1.4, 'land'); this.fx.sfx('low'); this.fx.shake(0.25); } } else if (p.ttl && !p.dead && (p.ttl -= dt) <= 0) this.leave(p); p.flash = Math.max(0, p.flash - dt * 9); if (!p.dead && !p.ttl && p.y - this.dist < this.fr && p.y - this.dist > -this.bk && Math.abs(p.x - this.cx) < this.hw + 0.8) { p.dead = true; this.fx.boom(p.x, p.y, 2); this.fx.sfx('boom'); this.loseMen(Math.max(2, Math.round(this.men * 0.06)), p.x, 1); } }
    this.pods = this.pods.filter(p => !p.dead && p.y > this.dist - 12); for (const b of this.barrels) b.flash = Math.max(0, b.flash - dt * 9); this.barrels = this.barrels.filter(b => !b.dead && b.y > this.dist - 10);
  }
  private applyGate(g: Gate, i: 0 | 1) {
    const s = g.s[i], op = s.op, v = Math.round(s.cur), good = v >= 0, sg = (n: number) => (n < 0 ? '−' : '+') + Math.abs(n), T: string[] = [], x = i ? 2.1 : -2.1;
    const f0 = this.power, cut = (n: number) => this.drop(Math.min(this.men - 1, Math.round(n)), this.cx, 0, 'gate');
    if (op.k === 'men') { if (good) this.addMen(v, x, g.y); else cut(-v); T.push(`兵力 ${sg(v)}`); }
    else if (op.k === 'pct') { if (good) this.addMen(Math.round(this.men * v / 100), x, g.y); else cut(-this.men * v / 100); T.push(`兵力 ${sg(v)}%`); }
    else if (op.k === 'mul') { this.addMen(Math.round(Math.min(400, this.men * (op.v - 1))), x, g.y); T.push(`兵力 ×${op.v}`); }
    else if (op.k === 'atk' || op.k === 'rate' || op.k === 'range') this.stat(op.k, v, T);
    else if (op.k === 'shots') { this.shots = Math.min(3, this.shots + op.v); T.push(`弹道 +${op.v}`); } else if (op.k === 'energy') { this.energy = Math.min(100, this.energy + v); T.push(`能量 +${v}`); } else if (op.k === 'weapon') this.equip(op.id);
    if (op.cost) { if (op.cost.k === 'pct') { cut(-this.men * op.cost.v / 100); T.push(`兵力 ${sg(op.cost.v)}%`); } else this.stat(op.cost.k, op.cost.v, T); }
    if (op.k === 'men' || op.k === 'pct' || op.k === 'mul') { const d = Math.round((this.power / f0 - 1) * 100); if (d) T.push(`火力 ${sg(d)}%`); }
    const txt = T.join('  ');
    this.fx.gate(g, i, good); if (txt) this.fx.toast(txt, good ? '#ffd23a' : '#ff5a4d'); this.fx.sfx(good ? 'gate' : 'gatebad'); this.fx.haptic(good ? 'good' : 'bad');
  }
  private stat(k: 'atk' | 'rate' | 'range', v: number, T: string[]) { if (k === 'atk') this.atk = Math.max(0.5, this.atk + v / 100); else if (k === 'range') this.rng = Math.max(RNG_MIN, Math.min(RNG_MAX, this.rng + v / 100)); else this.rate = Math.max(0.5, Math.min(3.2, this.rate + v / 100)); T.push(`${{ atk: '火力', rate: '射速', range: '射程' }[k]} ${v < 0 ? '−' : '+'}${Math.abs(v)}%`); }
  /** 捡到任何武器都升一级，换枪也不浪费；升到 3 级和 5 级解锁这把枪的特效 */
  equip(id: WeaponId) { const old = this.weapon.id, t0 = this.tier; this.weapon = WEAPONS[id]; this.tier = Math.min(5, this.tier + 1); const w = this.weapon, t = this.tier, up = t >= 5 ? w.up[1] : t >= 3 ? w.up[0] : null, fresh = up && (old !== id || t !== t0 && (t === 3 || t === 5)); this.fx.toast(fresh ? `${w.name} Lv.${t} · ${up[0]}` : old === id ? `${w.name} Lv.${t}` : `换装 ${w.name} Lv.${t}`, w.css); this.fx.sfx('weapon'); this.fx.sfx('reward'); this.fx.haptic('good'); }
  /** 空投没被选中或到点了：起飞离开 */
  private leave(p: Pod) { p.dead = true; this.fx.boom(p.x, p.y, 1.8, 'land'); }
  /** 首领战补给。空投落在路两侧、首领在中间，去打补给就得放掉一段输出 */
  private supply() {
    const i = this.sup++, z = this.lv.endless ? Math.min(2, this.seg >> 1) : this.lv.zone - 1;
    if (i === 1) { const s = this.r() < 0.5 ? -1 : 1, f = this.spawn(GOLD, 0, this.dist + 12, this.power * 1.1); f.x = s * (RW + 1.4); f.tx = -s; return; }
    const n = Math.max(4, Math.round(this.maxMen * SUPPLY.men[z])), hp = this.power * SUPPLY.hp[z], s = this.r() < 0.5 ? -1 : 1, other: PodId = this.tier < 3 || this.tier < 5 && (this.energy > 60 || this.skillT > 0) ? 'tier' : 'energy';
    for (const [id, x] of [['men', s], [other, -s]] as [PodId, number][]) this.pods.push({ x: x * SUPPLY.x, y: this.dist + SUPPLY.o, hp, max: hp, id, flash: 0, dead: false, drop: 1, ttl: SUPPLY.stay, n }); this.fx.toast('空投补给  二选一', '#4fd8ff'); this.fx.sfx('thrust'); this.fx.haptic('tap');
  }
  private sup = 0;
  private openPod(p: Pod) { p.dead = true; this.fx.podOpen(p); this.fx.sfx('boom'); this.fx.shake(0.3); if (p.ttl) for (const q of this.pods) if (!q.dead && q.ttl) this.leave(q);
    if (p.id === 'tier') this.equip(this.weapon.id); else if (p.id === 'energy') { this.energy = Math.min(100, this.energy + SUPPLY.energy); this.fx.toast(`技能充能 +${SUPPLY.energy}%`, '#b98aff'); this.fx.sfx('reward'); this.fx.haptic('good'); }
    else if (p.id === 'men') { const n = p.n || Math.max(5, Math.round(this.men * 0.22)); this.addMen(n, p.x, p.y); this.fx.toast(`空降增援 +${n}`, '#ffd23a'); this.fx.sfx('reward'); } else this.equip(p.id); }

  // ================================================================ 主动技能
  useSkill() { if (this.energy < 100 || this.skillT > 0 || this.state !== 'play' || this.endT >= 0) return false; this.energy = 0; const s = SKILLS[this.meta.skill]; this.skillT = this.sk.dur; this.skillY = -16; this.skillAcc = 0; this.fx.skill(s.id, true); this.fx.haptic('skill'); this.fx.sfx('skill'); return true; }
  private skill(dt: number) {
    if (this.shieldPulse > 0) this.shieldPulse = Math.max(0, this.shieldPulse - dt * 5); if (this.skillT <= 0) return; const id = this.meta.skill; this.skillT -= dt;
    if (id === 'strike') { this.skillY += dt * 30; if (this.skillY > 62 && this.skillT > 1) { this.skillY = -16; this.fx.sfx('thrust'); } this.skillAcc += dt; while (this.skillAcc > 0.045) { this.skillAcc -= 0.045; const o = this.skillY + 7; if (o > 4 && o < 58) { const x = (this.r() - 0.5) * 7.6, y = this.dist + o + this.r() * 3; this.fx.boom(x, y, 1.9, 'strike'); this.area(x, y, this.sk.r, this.power * this.sk.dmg, 7); this.fx.shake(0.16); if (this.r() < 0.4) { this.fx.sfx('boom'); this.fx.haptic('boom'); } } } }
    if (this.skillT <= 0) { this.fx.skill(id, false); if (this.sk.blast) { const y = this.dist + this.fr + 5; this.fx.boom(this.cx, y, 7, 'shield'); this.fx.sfx('bigboom'); this.fx.haptic('boom'); this.fx.shake(0.7); this.area(this.cx, y, 11, this.power * this.sk.blast, 16); } }
  }

  // ================================================================ 首领
  private spawnBoss(id: BossId, y: number, hp: number) { const f = this.spawn(BOSS, 0, this.dist + 44, hp); f.x = 0; f.z = BOSSES[id].fly; this.sup = 0; this.boss = { foe: f, id, o: 44, mode: 'enter', t: 0, move: 0, anim: 'walk', animT: 0, rage: false, shown: hp, age: 0 }; this.fx.boss('enter', this.boss); this.fx.sfx('roar'); this.fx.haptic('warn'); void y; }
  private bossAI(dt: number) {
    const b = this.boss!, f = b.foe, d = BOSSES[b.id]; b.t += dt; b.age += dt; b.shown += (f.hp - b.shown) * Math.min(1, dt * 4); if (b.animT > 0 && (b.animT -= dt) <= 0) b.anim = 'idle'; f.y = this.dist + b.o; if (b.mode === 'dead') return;
    if (!b.rage && f.hp < f.max * 0.45) { b.rage = true; this.fx.boss('rage', b); this.fx.sfx('roar'); this.fx.shake(0.7); }
    const HOLD = 17.5, pods = this.pods.some(p => p.ttl > 0); if (this.men > 0 && this.sup < SUPPLY.at.length && b.age > SUPPLY.at[this.sup] && b.mode !== 'dash' && b.mode !== 'enter' && !pods) this.supply();
    if (b.mode === 'enter') { b.o -= dt * 13; if (b.o <= HOLD) { b.o = HOLD; b.mode = 'idle'; b.t = 0; b.anim = 'attack'; b.animT = 1.1; this.fx.shake(0.8); this.fx.sfx('roar'); this.fx.sfx('low'); } }
    else if (b.mode === 'idle') { f.x += (Math.max(-1.3, Math.min(1.3, this.sx * 0.6)) - f.x) * dt * 0.8; if (b.t > (b.rage ? 1.25 : 1.9) / this.fury) { let mv = d.moves[b.move++ % d.moves.length]; if (mv === 'dash' && pods) mv = d.moves[b.move++ % d.moves.length]; this.cast(b, mv); /* 空投还在时不冲撞，免得补给舱被一起撞没 */ } }
    else if (b.mode === 'cast') { if (b.t > (b.rage ? 1.5 : 2) / Math.min(1.5, this.fury)) { b.mode = 'idle'; b.t = 0; } }
    else if (b.mode === 'dash') { const T = b.t; if (T < 1.05) b.o = HOLD + T * 1.6; else if (T < 1.5) b.o += (2.2 - b.o) * Math.min(1, dt * 11); else { b.o += (HOLD - b.o) * Math.min(1, dt * 2.4); if (T > 3) { b.o = HOLD; b.mode = 'idle'; b.t = 0; } } }
  }
  /** 首领战超过 40 秒后逐渐加压，免得残兵和首领没完没了地耗 */
  private get fury() { return this.boss ? 1 + Math.max(0, this.boss.age - 40) / 30 : 1; }
  private cast(b: BossState, mv: string) {
    b.mode = 'cast'; b.t = 0; b.anim = 'cast'; b.animT = 1.2; const H = this.hazards, f = b.foe, q = b.rage ? 0.85 : 1; this.fx.sfx('alarm');
    const hz = (h: Partial<Hazard>) => H.push({ t: 0, delay: 1.15 * q, kind: 'circle', x: 0, o: 0, r: 1.8, dur: 0, x1: 0, tick: 0, done: false, cap: 0.11, src: 0, ...h });
    if (mv === 'mortar') { const n = b.rage ? 5 : 3; for (let i = 0; i < n; i++) hz({ x: i === 0 ? this.sx : Math.max(-3.2, Math.min(3.2, (this.r() - 0.5) * 7.4)), o: (this.r() - 0.4) * 2.4, r: 1.75, delay: (1.2 + i * 0.16) * q }); }
    else if (mv === 'lanes') { const safe = Math.floor(this.r() * 3); for (let i = 0; i < 3; i++) if (i !== safe) hz({ kind: 'lane', x: (i - 1) * 2.8, r: 1.35, delay: 1.35 * q, dur: 0.5 }); }
    else if (mv === 'sweep') { const s = this.sx > 0 ? 1 : -1; hz({ kind: 'sweep', x: s * 4.4, x1: -s * 1.1, r: 0.75, delay: 1.1 * q, dur: 1.5 }); }
    else if (mv === 'dash') { b.mode = 'dash'; b.anim = 'attack'; b.animT = 1.6; f.x = Math.max(-2, Math.min(2, this.sx)); hz({ kind: 'lane', x: f.x, r: 1.9, delay: 1.2, dur: 0.3 }); }
    else if (mv === 'swarm' || mv === 'drones') { const n = 14 + this.lv.stage + (b.rage ? 8 : 0), hp = Math.max(4, this.power * 0.045); for (let i = 0; i < n; i++) { const e = this.spawn(mv === 'drones' ? DRONE : this.r() < 0.14 ? BLASTER : CRAWLER, (this.r() - 0.5) * 7.6, this.dist + b.o + 3 + this.r() * 9, hp); if (e.k === DRONE) { e.z = 1.7; e.sway = this.r() * 6; } } this.fx.sfx('roar'); }
  }
  private hazard(dt: number) {
    for (const h of this.hazards) {
      h.t += dt; if (h.t < h.delay) continue; const a = h.t - h.delay;
      if (h.kind === 'circle') { h.done = true; this.fx.boom(h.x, this.dist + h.o, h.r * 1.15, 'mortar'); this.fx.sfx('boom'); this.fx.shake(0.4); this.hurtArea(s => Math.hypot(s.x - h.x, s.o - h.o) < h.r, h.x, h.o, h.cap); }
      else if (h.kind === 'lane' && !h.src) { if (!h.tick) { h.tick = 1; this.fx.sfx('laser'); this.fx.shake(0.5); this.hurtArea(s => Math.abs(s.x - h.x) < h.r, h.x, 0, 0.13); } if (a > h.dur) h.done = true; }
      else if (h.src) h.done = true;
      else { const p = Math.min(1, a / h.dur), x = h.x + (h.x1 - h.x) * p; if (h.tick === 0) this.fx.sfx('laser'); if (a > h.tick * 0.16) { h.tick++; this.hurtArea(s => Math.abs(s.x - x) < h.r, x, 0, 0.035); this.fx.shake(0.12); } if (p >= 1) h.done = true; }
    }
    this.hazards = this.hazards.filter(h => !h.done);
  }
  /** 被撞一下掉多少人：人多时按比例算，免得大军团站着不动也没事；无尽模式越往后越疼 */
  private toll(min: number, k: number) { const v = Math.max(min, this.men * k) * (this.lv.endless ? 1 + this.seg * 0.35 : 1); return Math.floor(v) + (this.r() < v % 1 ? 1 : 0); }
  private hurtArea(test: (s: Soldier) => boolean, x: number, o: number, cap: number) { let n = 0; for (const s of this.soldiers) if (test(s)) n++; if (!n) return; const per = this.men / this.soldiers.length; this.loseMen(Math.max(1, Math.round(Math.min(this.men * cap, n * per * 0.55) * this.fury)), x, o); }
  private bossDown() {
    const b = this.boss!; b.mode = 'dead'; b.anim = 'die'; b.animT = 99; this.hazards = []; this.pods = this.pods.filter(p => !p.ttl); this.bosses++; this.slow = 0.28; this.slowT = 1.3; this.fx.boss('die', b); this.fx.sfx('bigboom'); this.fx.haptic('win'); this.fx.shake(1); for (const f of this.foes) if (!f.dead && f.k !== BOSS) this.kill(f, null);
    if (this.lv.endless) { this.seg++; const s = endlessSegment(this.seg, this.dist, this.est(), this.lv.seed); this.events = s.events; this.ei = 0; this.segEnd = s.end; this.segLen = s.end - this.dist; this.pendingClear = 2.2; } else this.endT = 2.8;
  }
  pendingClear = 0;
  /** 阵亡后原地复活一次：按兵力峰值补员，短暂无敌，清掉贴身的敌人 */
  revive(k = 0.5) {
    if (this.state !== 'lose') return; this.state = 'play'; this.endT = -1; this.slow = 1; this.slowT = this.hitstop = 0; this.hazards = []; this.addMen(reviveMen(this.maxMen, k), 0, 0, true); this.invuln = 3; this.combo = 0;
    // 首领战里复活：首领的狂暴退回去，两秒后再来一次空投
    const b = this.boss; if (b && b.mode !== 'dead') { b.age = Math.min(b.age, SUPPLY.at[2] - 2); this.sup = Math.min(this.sup, 2); }
    for (const f of this.foes) if (!f.dead && f.k !== BOSS && f.y - this.dist < 16) { f.dead = true; this.fx.kill(f, (this.r() - 0.5) * 8, 7); } this.fx.boom(this.sx, this.dist + 5, 5); this.fx.shake(0.6); this.fx.sfx('bigboom'); this.fx.haptic('win');
  }
  /** 无尽模式首领倒下后：发一次战术模块，继续前进 */
  tickEndless(real: number) { if (this.pendingClear > 0 && (this.pendingClear -= real) <= 0) { this.boss = null; if (this.men > 0) this.deal(); } }
}
export { WEAPON_IDS };
