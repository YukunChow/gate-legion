// ============ 音频：采样音效 + 音乐，带限流与总线压缩 ============
import { plat } from './platform'; import { note, safe } from './safe';
const NAMES = ['rifle', 'scatter', 'rail', 'grenade', 'arc', 'hit1', 'hit2', 'kill1', 'kill2', 'kill3', 'boom', 'boom2', 'bigboom', 'low', 'gate', 'gatebad', 'tick', 'click', 'confirm', 'reward', 'teleport', 'shield', 'thrust', 'alarm', 'weapon', 'laser', 'skill', 'roar', 'lose'];
//            音量  最短间隔(s) 音高抖动
const CFG: Record<string, [number, number, number]> = { rifle: [0.20, 0.085, 0.10], scatter: [0.30, 0.15, 0.08], rail: [0.28, 0.16, 0.06], grenade: [0.34, 0.2, 0.08], arc: [0.26, 0.13, 0.12], hit1: [0.20, 0.05, 0.25], hit2: [0.22, 0.08, 0.15], kill1: [0.42, 0.045, 0.22], kill2: [0.42, 0.045, 0.22], kill3: [0.42, 0.045, 0.22], boom: [0.62, 0.09, 0.2], boom2: [0.62, 0.09, 0.2], bigboom: [1, 0.4, 0.05], low: [0.8, 0.2, 0.1], gate: [0.75, 0.1, 0], gatebad: [0.75, 0.1, 0], tick: [0.3, 0.05, 0.04], reward: [0.6, 0.12, 0], alarm: [0.5, 0.8, 0], roar: [0.85, 0.6, 0.08], laser: [0.7, 0.15, 0.05], thrust: [0.6, 0.5, 0], weapon: [0.7, 0.1, 0] };
// 过长的尾音截短，避免上百次击杀糊成一片
const CUT: Record<string, number> = { rifle: 0.2, hit1: 0.14, hit2: 0.2, kill1: 0.42, kill2: 0.42, kill3: 0.42, scatter: 0.4, rail: 0.45, grenade: 0.5, boom: 0.95, boom2: 0.95, bigboom: 2.8, thrust: 2.4 };
/** 分析响度：返回裁掉前导空白的起点和拉到统一响度所需的增益 */
function measure(b: AudioBuffer): [number, number] {
  let d: Float32Array; try { d = b.getChannelData(0); } catch { return [0, 1]; } const sr = b.sampleRate, n = Math.min(d.length, sr * 20); let pk = 1e-4; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); let at = 0; while (at < n && Math.abs(d[at]) < pk * 0.22) at++;
  const w = Math.floor(sr * 0.05); let mx = 1e-9; for (let i = 0; i + w < n; i += w) { let s = 0; for (let j = 0; j < w; j++) s += d[i + j] * d[i + j]; mx = Math.max(mx, s / w); } return [Math.max(0, at / sr - 0.004), Math.min(0.2 / Math.sqrt(mx), 1.6 / pk, 14)];
}
// 安卓微信的音频接口比浏览器少：connect 没有返回值，不能连着写；AudioParam 文档里只有 value；resume、suspend 不一定返回 Promise
/** 平滑调到某个音量，不支持渐变就直接设 */
const glide = (p: AudioParam, v: number, t: number, k: number) => { if (p.setTargetAtTime) p.setTargetAtTime(v, t, k); else p.value = v; };
const quiet = (r: unknown) => { void Promise.resolve(r).catch(() => { /* 系统不让播时等下次触摸 */ }); };
class AudioBus {
  private inf: Record<string, [number, number]> = {};
  ctx: AudioContext | null = null; private out!: GainNode; private mus!: GainNode; private buf: Record<string, AudioBuffer> = {}; private last: Record<string, number> = {}; /** 正在响的音效各自几点结束 */ private ends: number[] = []; private cur = ''; private node: { s: AudioBufferSourceNode; g: GainNode } | null = null; private want = ''; /** 解码后的音乐一首有三十多兆，只留正在放的 */ private song: { n: string; b: AudioBuffer } | null = null; sfxV = 0.8; musV = 0.55; private raw: Record<string, Promise<ArrayBuffer>> = {}; /** 建不起来就整局静音，不反复试 */ private dead = false;
  /** 提前下载，等用户第一次触摸后再解码 */
  fetch() { for (const n of NAMES) { const get = () => plat.read(`sfx/${n}.m4a`); (this.raw[n] = get().catch(() => new Promise(r => setTimeout(r, 4000)).then(get))).catch(() => { /* 重下一次还不行就算了 */ }); } }
  unlock = safe(() => {
    if (this.ctx) { if (this.ctx.state !== 'running') quiet(this.ctx.resume()); return; } if (this.dead) return; let c: AudioContext;
    try {
      const x = plat.audioContext(); if (!x) { this.dead = true; return; } c = x; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.14; comp.connect(c.destination); this.out = c.createGain(); this.out.connect(comp); this.mus = c.createGain(); this.mus.connect(comp);
    } catch (e) { this.dead = true; throw e; }
    this.ctx = c; this.vol(this.sfxV, this.musV); quiet(c.resume()); setTimeout(() => { if (this.ctx === c && c.state === 'suspended' && !this.off) quiet(c.resume()); }, 2000); // 微信建议创建后过一会儿再唤醒一次
    for (const n of NAMES) this.raw[n]?.then(b => c.decodeAudioData(b)).then(b => { if (this.ctx !== c) return; this.inf[n] = measure(b); this.buf[n] = b; }).catch(() => { /* 单个音效解码失败不影响游戏 */ }); if (this.want) void this.music(this.want);
  });
  vol = safe((s: number, m: number) => { this.sfxV = s; this.musV = m; const c = this.ctx; if (!c) return; glide(this.out.gain, s, c.currentTime, 0.02); glide(this.mus.gain, m * 0.7, c.currentTime, 0.05); if (this.want && (m > 0) !== !!this.cur) void this.music(this.want); });
  play = safe((n: string, v: number = 1, rate: number = 1) => {
    const c = this.ctx; if (!c || c.state !== 'running' || this.sfxV <= 0) return; const key = n; if (n === 'kill') n = 'kill' + (1 + Math.floor(Math.random() * 3)); else if (n === 'boom' && Math.random() < 0.5) n = 'boom2'; const b = this.buf[n]; if (!b) return;
    const k = CFG[n] ?? [0.6, 0.04, 0], t = c.currentTime; if (t - (this.last[key] ?? -9) < k[1]) return; this.ends = this.ends.filter(e => e > t); if (this.ends.length > 22 && k[0] < 0.5) return; this.last[key] = t;
    const s = c.createBufferSource(), g = c.createGain(), r = rate * (1 + (Math.random() - 0.5) * 2 * k[2]), [off, nm] = this.inf[n], len = CUT[n], vol = k[0] * v * nm; s.buffer = b; s.playbackRate.value = r;
    if (len && g.gain.setValueAtTime && g.gain.linearRampToValueAtTime) { g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + len * 0.55); g.gain.linearRampToValueAtTime(0, t + len); } else g.gain.value = vol;
    s.connect(g); g.connect(this.out); s.onended = safe(() => { s.disconnect(); g.disconnect(); }); s.start(0, off); if (len) s.stop(t + len + 0.02); this.ends.push(t + (len || (b.duration - off) / r));
  });
  async music(n: string) {
    this.want = n; const c = this.ctx; if (this.musV <= 0) n = ''; if (!c || this.cur === n) return; this.cur = n; // 音乐关掉时不解码
    const old = this.node; this.node = null; if (old) safe(() => { glide(old.g.gain, 0, c.currentTime, 0.35); old.s.stop(c.currentTime + 1.6); })(); if (this.song?.n !== n) this.song = null; if (!n) return;
    try { const k = 'm_' + n, b = this.song?.b ?? await c.decodeAudioData(await plat.read(`music/${n}.m4a`)); if (this.ctx !== c) return; this.inf[k] ??= [0, measure(b)[1]]; if (this.cur !== n) return; this.song = { n, b }; const s = c.createBufferSource(); s.buffer = b; s.loop = true; const g = c.createGain(); g.gain.value = 0; glide(g.gain, Math.min(1.4, this.inf[k][1] * 1.15), c.currentTime, 0.5); s.connect(g); g.connect(this.mus); s.start(0); this.node = { s, g }; } catch (e) { note(e); if (this.ctx === c && this.cur === n) this.cur = ''; }
  }
  duck = safe((on: boolean) => { if (this.ctx) glide(this.mus.gain, this.musV * (on ? 0.25 : 0.7), this.ctx.currentTime, 0.1); });
  private off = false; suspend = safe((on: boolean) => { this.off = on; if (this.ctx) quiet(on ? this.ctx.suspend() : this.ctx.resume()); });
  /** 整条声音链路重建。iPhone（iOS 17.5 起）的微信高性能模式切过后台后，旧的上下文再也出不了声，只能换新的 */
  rebuild() { const c = this.ctx; this.off = false; if (!c) return; this.ctx = this.node = this.song = null; this.cur = ''; this.buf = {}; this.last = {}; this.ends = []; safe(() => quiet(c.close()))(); this.fetch(); this.unlock(); }
}
export const audio = new AudioBus();
