// ============ 音频：采样音效 + 音乐，带限流与总线压缩 ============
import { plat } from './platform';
const NAMES = ['rifle', 'scatter', 'rail', 'grenade', 'arc', 'hit1', 'hit2', 'kill1', 'kill2', 'kill3', 'boom', 'boom2', 'bigboom', 'low', 'gate', 'gatebad', 'tick', 'click', 'confirm', 'reward', 'teleport', 'shield', 'thrust', 'alarm', 'weapon', 'laser', 'skill', 'roar', 'lose'];
//            音量  最短间隔(s) 音高抖动
const CFG: Record<string, [number, number, number]> = { rifle: [0.20, 0.085, 0.10], scatter: [0.30, 0.15, 0.08], rail: [0.28, 0.16, 0.06], grenade: [0.34, 0.2, 0.08], arc: [0.26, 0.13, 0.12], hit1: [0.20, 0.05, 0.25], hit2: [0.22, 0.08, 0.15], kill1: [0.42, 0.045, 0.22], kill2: [0.42, 0.045, 0.22], kill3: [0.42, 0.045, 0.22], boom: [0.62, 0.09, 0.2], boom2: [0.62, 0.09, 0.2], bigboom: [1, 0.4, 0.05], low: [0.8, 0.2, 0.1], gate: [0.75, 0.1, 0], gatebad: [0.75, 0.1, 0], tick: [0.3, 0.05, 0.04], reward: [0.6, 0.12, 0], alarm: [0.5, 0.8, 0], roar: [0.85, 0.6, 0.08], laser: [0.7, 0.15, 0.05], thrust: [0.6, 0.5, 0], weapon: [0.7, 0.1, 0] };
// 过长的尾音截短，避免上百次击杀糊成一片
const CUT: Record<string, number> = { rifle: 0.2, hit1: 0.14, hit2: 0.2, kill1: 0.42, kill2: 0.42, kill3: 0.42, scatter: 0.4, rail: 0.45, grenade: 0.5, boom: 0.95, boom2: 0.95, bigboom: 2.8, thrust: 2.4 };
/** 分析响度：返回裁掉前导空白的起点和拉到统一响度所需的增益 */
function measure(b: AudioBuffer): [number, number] {
  const d = b.getChannelData(0), sr = b.sampleRate, n = Math.min(d.length, sr * 20); let pk = 1e-4; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i])); let at = 0; while (at < n && Math.abs(d[at]) < pk * 0.22) at++;
  const w = Math.floor(sr * 0.05); let mx = 1e-9; for (let i = 0; i + w < n; i += w) { let s = 0; for (let j = 0; j < w; j++) s += d[i + j] * d[i + j]; mx = Math.max(mx, s / w); } return [Math.max(0, at / sr - 0.004), Math.min(0.2 / Math.sqrt(mx), 1.6 / pk, 14)];
}
class AudioBus {
  private inf: Record<string, [number, number]> = {};
  ctx: AudioContext | null = null; private out!: GainNode; private mus!: GainNode; private buf: Record<string, AudioBuffer> = {}; private last: Record<string, number> = {}; private live = 0; private cur = ''; private node: { s: AudioBufferSourceNode; g: GainNode } | null = null; private want = ''; /** 解码后的音乐一首有三十多兆，只留正在放的 */ private song: { n: string; b: AudioBuffer } | null = null; sfxV = 0.8; musV = 0.55; private raw: Record<string, Promise<ArrayBuffer>> = {};
  /** 提前下载，等用户第一次触摸后再解码 */
  fetch() { for (const n of NAMES) { const get = () => plat.read(`sfx/${n}.m4a`); (this.raw[n] = get().catch(() => new Promise(r => setTimeout(r, 4000)).then(get))).catch(() => { /* 重下一次还不行就算了 */ }); } }
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume(); return; } const c = this.ctx = plat.audioContext(); if (!c) return;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.14; comp.connect(c.destination); this.out = c.createGain(); this.out.connect(comp); this.mus = c.createGain(); this.mus.connect(comp); this.vol(this.sfxV, this.musV); void c.resume();
    for (const n of NAMES) this.raw[n]?.then(b => c.decodeAudioData(b)).then(b => { this.inf[n] = measure(b); this.buf[n] = b; }).catch(() => { /* 单个音效解码失败不影响游戏 */ }); if (this.want) void this.music(this.want);
  }
  vol(s: number, m: number) { this.sfxV = s; this.musV = m; if (this.ctx) { this.out.gain.setTargetAtTime(s, this.ctx.currentTime, 0.02); this.mus.gain.setTargetAtTime(m * 0.7, this.ctx.currentTime, 0.05); if (this.want && (m > 0) !== !!this.cur) void this.music(this.want); } }
  play(n: string, v = 1, rate = 1) {
    const c = this.ctx; if (!c || c.state !== 'running' || this.sfxV <= 0) return; const key = n; if (n === 'kill') n = 'kill' + (1 + Math.floor(Math.random() * 3)); else if (n === 'boom' && Math.random() < 0.5) n = 'boom2'; const b = this.buf[n]; if (!b) return;
    const k = CFG[n] ?? [0.6, 0.04, 0], t = c.currentTime; if (t - (this.last[key] ?? -9) < k[1]) return; if (this.live > 22 && k[0] < 0.5) return; this.last[key] = t; const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * k[2]); const g = c.createGain(); const [off, nm] = this.inf[n], len = CUT[n], vol = k[0] * v * nm; g.gain.setValueAtTime(vol, t); if (len) { g.gain.setValueAtTime(vol, t + len * 0.55); g.gain.linearRampToValueAtTime(0, t + len); } s.connect(g).connect(this.out); this.live++; s.onended = () => { this.live--; g.disconnect(); }; s.start(0, off); if (len) s.stop(t + len + 0.02);
  }
  async music(n: string) {
    this.want = n; const c = this.ctx; if (this.musV <= 0) n = ''; if (!c || this.cur === n) return; this.cur = n; // 音乐关掉时不解码
    const old = this.node; this.node = null; if (old) { old.g.gain.setTargetAtTime(0, c.currentTime, 0.35); old.s.stop(c.currentTime + 1.6); } if (this.song?.n !== n) this.song = null; if (!n) return;
    try { const k = 'm_' + n, b = this.song?.b ?? await c.decodeAudioData(await plat.read(`music/${n}.m4a`)); this.inf[k] ??= [0, measure(b)[1]]; if (this.cur !== n) return; this.song = { n, b }; const s = c.createBufferSource(); s.buffer = b; s.loop = true; const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(Math.min(1.4, this.inf[k][1] * 1.15), c.currentTime, 0.5); s.connect(g).connect(this.mus); s.start(); this.node = { s, g }; } catch { if (this.cur === n) this.cur = ''; }
  }
  duck(on: boolean) { if (this.ctx) this.mus.gain.setTargetAtTime(this.musV * (on ? 0.25 : 0.7), this.ctx.currentTime, 0.1); }
  suspend(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }
}
export const audio = new AudioBus();
