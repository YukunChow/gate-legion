// ============ 战局控制：把模拟、画面、声音、震动和界面接到一起 ============
import { Sim, type Fx, type BossState } from './sim'; import { Stage } from './view/stage'; import { audio } from './audio'; import { haptic } from './haptics'; import { save, metaOf } from './store'; import { botX } from './bot'; import { track } from './services'; import { snap } from './progress'; import { safe } from './safe'; import { plat } from './platform';
import { makeLevel, PLAY_X, BOSSES, ZONES, type Level, type BossId, type SkillId, type PerkId } from './data';
export interface Hud { toast(s: string, css: string): void; boss(ev: string, b: BossState): void; tick(s: Sim, dt: number): void; hurt(): void; skill(id: SkillId, on: boolean): void; over(win: boolean): void; /** 初次遇到某种怪 */ meet(k: number): void; loading(on: boolean): void; /** 无尽模式三选一，选好后调用 Game.take */ pick(ids: PerkId[]): void }
const endlessLevel = (): Level => ({ stage: 6, zone: 1, name: '无尽', length: 420, events: [], boss: 'siege', endless: true, seed: (Date.now() / 1000) | 0 });
export class Game {
  sim: Sim; mode: 'menu' | 'play' | 'pause' | 'pick' | 'over' = 'menu'; bot = false; private lt = 0; private acc = 0; private fr = 0; private auto = true; private settle = 0; /** 第几局：换局后，上一局还没跑完的异步动作作废 */ private run = 0; /** 三选一期间攒着的战区名 */ private say = ''; private warping = false; ms = 0; level: Level | null = null; frozen = false;
  constructor(public stage: Stage, public hud: Hud) {
    const g = this, st = stage, quiet = () => g.warping;
    const fx: Fx = {
      sfx: (n, v) => { if (!quiet()) audio.play(n, v); }, haptic: n => { if (!quiet()) haptic(n); }, shake: a => { if (!quiet()) st.shake(a); }, stop: () => {},
      hit: (x, y, z, w, b) => { if (!quiet()) st.hit(x, y, z, w, b); }, kill: (f, vx, vy) => { if (!quiet()) st.kill(f, vx, vy); }, boom: (x, y, r, k) => { if (!quiet()) st.boom(x, y, r, k); }, arc: (...a) => { if (!quiet()) st.arc(...a); }, dmg: (...a) => { if (!quiet()) st.dmg(...a); },
      men: (n, x, y) => { if (!quiet()) st.men(n, x, y); }, lost: (x, y, n) => { if (!quiet()) { st.lost(x, y, n); g.hud.hurt(); } }, toast: (s, c) => { if (!quiet()) g.hud.toast(s, c); }, gate: (q, s, ok) => { if (!quiet()) st.gate(q, s, ok); }, podOpen: p => { if (!quiet()) st.podOpen(p); }, muzzle: (...a) => { if (!quiet()) st.muzzle(...a); },
      boss: (ev, b) => { if (!quiet() || ev === 'enter') st.bossFx(ev, b); g.hud.boss(ev, b); if (ev === 'enter') void audio.music('boss'); if (ev === 'die') { void audio.music(g.level?.endless ? 'battle' : ''); if (g.level?.endless && !quiet()) { snap(g.sim, g.level); void g.advanceZone(); } } }, skill: (id, on) => { st.skillFx(id, on); g.hud.skill(id, on); if (on && !quiet()) audio.play(id === 'aegis' ? 'shield' : id === 'strike' ? 'thrust' : 'weapon'); }, gateHit: (...a) => { if (!quiet()) st.gateHit(...a); },
      mon: (ev, f) => { if (quiet()) return; if (ev === 'meet') g.hud.meet(f.k); else st.mon(ev, f); },
    };
    for (const k of Object.keys(fx) as (keyof Fx)[]) (fx as unknown as Record<string, (...a: never[]) => void>)[k] = safe(fx[k] as (...a: never[]) => void); // 特效出错不能打断战斗推演
    this.sim = new Sim(fx);
  }
  async start(stageNo: number | 'endless') {
    this.hud.loading(true); this.mode = 'menu'; this.run++; this.say = ''; const meta = metaOf(save), lv = stageNo === 'endless' ? endlessLevel() : makeLevel(stageNo, meta); this.level = lv;
    try {
      await Promise.all([this.stage.setZone(lv.zone), ...(lv.endless ? (Object.keys(BOSSES) as BossId[]) : [lv.boss]).map(b => this.stage.loadBoss(b))]);
      this.stage.reset(); this.sim.start(lv, meta); this.stage.frame(this.sim, 0.001); this.stage.warm(); this.stage.frame(this.sim, 0);
    } catch (e) { this.hud.loading(false); throw e; } // 加载遮罩一定要收掉，它会挡住所有点击
    this.settle = 45; this.lt = performance.now(); this.mode = 'play'; void audio.music('battle'); this.hud.loading(false); track('start', { mode: lv.endless ? 'endless' : 'stage', stage: lv.stage });
  }
  private async advanceZone() {
    const id = this.run, z = this.sim.bosses % 3 + 1; this.stage.world.preload(z); await new Promise(r => setTimeout(r, 2300)); if (id !== this.run || this.mode === 'menu') return;
    try { await this.stage.setZone(z); } catch { return; /* 没下载下来就留在原战区，下个首领之后再试 */ } if (id !== this.run) return;
    this.stage.flash = 0.8; if (this.mode === 'play') this.hud.toast(ZONES[z - 1].name, '#4fd8ff'); else { this.say = ZONES[z - 1].name; this.stage.frame(this.sim, 0); }
  }
  /** 选好一张战术模块，接着打 */
  take(id: PerkId) { if (this.mode !== 'pick' || !this.sim.take(id)) return false; this.lt = performance.now(); this.settle = 30; this.mode = 'play'; if (this.say) this.hud.toast(this.say, '#4fd8ff'); this.say = ''; return true; }
  /** 截图 / 平衡测试：快进到某个时刻 */
  warp(sec: number) { this.warping = true; for (let t = 0; t < sec && this.sim.state === 'play'; t += 1 / 60) { if (this.sim.offer) this.sim.take(this.sim.offer[0]); this.sim.tx = botX(this.sim); if (this.sim.lv.endless) this.sim.tickEndless(1 / 60); this.sim.update(1 / 60); } this.warping = false; }
  setQuality(q: number) { this.auto = q < 0; this.step = 0; this.stage.setRes(1); this.stage.setQuality(q < 0 ? plat.tier : q); }
  /** 看完广告后接着打 */
  revive() { if (this.mode !== 'over' || this.sim.state !== 'lose') return; this.sim.revive(); this.lt = performance.now(); this.settle = 30; this.mode = 'play'; void audio.music(this.sim.boss ? 'boss' : 'battle'); }
  pause(on: boolean) { if (on && this.mode === 'play') { this.mode = 'pause'; audio.duck(true); } else if (!on && this.mode === 'pause') { this.mode = 'play'; this.lt = performance.now(); audio.duck(false); } }
  steer(dx: number) { const s = this.sim; if (this.mode === 'play' && !this.bot) s.tx = Math.max(-PLAY_X, Math.min(PLAY_X, s.tx + dx)); }
  skill() { if (this.mode === 'play') this.sim.useSkill(); }
  /** 屏幕实际刷新率（由帧回调间隔测得）与实时帧率（仅供自动画质和测试读取） */
  hz = 60; fps = 0; private iv: number[] = []; private raf = 0; private fc = 0; private ft = 0;
  private cand = 0;
  /** 只认标准刷新率，且连续两轮一致才采信，避免掉帧抖动把屏幕误判成更高刷新率；战斗中只升不降 */
  private measure(d: number) {
    if (d > 2 && d < 40) this.iv.push(d); if (this.iv.length < 60) return;
    const h = 1000 / this.iv.sort((a, b) => a - b)[18]; this.iv = [];
    const std = [60, 90, 120, 144, 165].find(x => Math.abs(x - h) < x * 0.07) ?? 0;
    if (std && std === this.cand) this.hz = this.mode === 'play' ? Math.max(this.hz, std) : std; this.cand = std;
  }
  loop = (now: number) => {
    requestAnimationFrame(this.loop); this.measure(now - this.raf); this.raf = now;
    const real = Math.max(0, Math.min(0.1, (now - this.lt) / 1000)); this.lt = now; if (this.mode !== 'play' || this.frozen) return; const s = this.sim; if (s.offer) { if (this.bot) s.take(s.offer[0]); else { this.mode = 'pick'; this.hud.pick(s.offer); return; } } this.fc++; if (now - this.ft >= 500) { this.fps = Math.round(this.fc * 1000 / (now - this.ft)); this.fc = 0; this.ft = now; }
    if (this.bot) { s.tx = botX(s); if (s.energy >= 100 && s.foes.length > 30) s.useSkill(); } this.advance(real); this.draw(real); this.perf(real);
    if (s.state === 'win' || s.state === 'lose') { this.mode = 'over'; if (s.lv.endless && this.stage.world.zone !== 1) this.stage.world.preload(1); this.hud.over(s.state === 'win'); } // 提前备好第一战区，再来一局不用等
  };
  /** 推演、画面、界面各管各的：一处报错，其余照常 */
  private advance = safe((dt: number) => { const s = this.sim; if (s.lv.endless) s.tickEndless(dt); s.update(dt); }); private draw = safe((dt: number) => { try { this.stage.frame(this.sim, dt); } finally { this.hud.tick(this.sim, dt); } });
  /** 自动画质：先保 60；高刷屏再用画质、分辨率去换满 120。降完三档仍没有变快（瓶颈不在画面）就还原画质 */
  private step = 0; private base = { ms: 0, q: 2 };
  private perf(dt: number) {
    if (this.settle > 0) { this.settle -= Math.max(1, dt * 60); return; }
    this.acc += dt; if (++this.fr < 75 && this.acc < 1.5) return; // 很卡时不用等满 75 帧，一秒半就降
    this.ms = this.acc / this.fr * 1000; this.acc = this.fr = 0; if (!this.auto) return;
    const st = this.stage, want = Math.min(120, this.hz);
    if (this.ms > 23 && st.quality > 0) { st.setQuality(st.quality - 1); this.settle = 60; return; } if (this.ms > 30 && st.res > 0.8) { st.setRes(0.75); this.settle = 60; return; }
    if (want < 75 || this.step > 3 || this.ms <= 1000 / want * 1.18) return;
    if (this.step === 3) { this.step = 4; if (this.ms > this.base.ms * 0.94) { st.setRes(1); st.setQuality(this.base.q); this.settle = 90; } return; }
    if (!this.step) this.base = { ms: this.ms, q: st.quality };
    this.step++; if (st.quality > 1) st.setQuality(1); else st.setRes(st.res > 0.9 ? 0.88 : 0.78); this.settle = 90;
  }
}
