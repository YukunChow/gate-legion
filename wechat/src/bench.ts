// 真机性能测试版（node wechat/build.mjs --bench）：先自检大批量实例化绘制，再用自动驾驶跑三档画质，最后可以自己玩一局
import { screen, tick, performance } from './shim';
import * as THREE from 'three'; import { Stage } from '../../src/view/stage'; import type { Crowd } from '../../src/view/crowd'; import { Game, type Hud } from '../../src/game'; import { audio } from '../../src/audio'; import { save } from '../../src/store'; import { PLAY_X } from '../../src/data';
import { loadFont, loadErrors, pack, packProgress } from './platform'; import { Overlay, Layer } from './layer';
declare const GameGlobal: Record<string, any>; declare const __BUILD__: string;

const win = wx.getWindowInfo(), W = win.windowWidth, H = win.windowHeight, top = Math.max(win.safeArea?.top ?? 0, win.statusBarHeight ?? 0, 20), dev = wx.getDeviceInfo(), app = wx.getAppBaseInfo();
const F = (px: number, b = 0) => `${b ? 'bold ' : ''}${px}px sans-serif`, sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const errors: string[] = [], note = (s: unknown) => { const m = s instanceof Error ? s.message : typeof s === 'string' ? s : JSON.stringify(s); if (errors.length < 12 && !errors.includes(m)) errors.push(m.slice(0, 160)); console.error('[测试]', m); };
wx.onError(e => note(e.message ?? e)); wx.onUnhandledRejection?.(e => note((e as any).reason?.message ?? (e as any).reason)); let memWarn = 0; wx.onMemoryWarning(() => { memWarn++; });
wx.setKeepScreenOn({ keepScreenOn: true });

interface Run { q: number; fps: number; low: number; cpu: number; worst: number; slow: number; foes: number; peak: number; calls: number; tris: number; px: string }
interface Grid { name: string; n: number; frames: number; bad: number; lost: number; ghost: number }
const R = { env: [] as string[], load: '', grids: [] as Grid[], runs: [] as Run[] };

const fatal = (m: string) => { note(m); wx.showModal({ title: '测试中断', content: m.slice(0, 300), showCancel: false }); };
(async () => {
  const t0 = performance.now(), stage = new Stage(screen), ov = new Overlay(stage.r, W, H), gl = stage.r.getContext() as WebGL2RenderingContext; stage.resize(W, H);
  const dbg = gl.getExtension('WEBGL_debug_renderer_info'), G = GameGlobal, mode = G.isIOSHighPerformanceModePlus ? '高性能+' : G.isIOSHighPerformanceMode ? '高性能' : '普通';
  R.env = [`${dev.brand} ${dev.model} · ${dev.system}`, `微信 ${app.version} · 基础库 ${app.SDKVersion} · ${mode}模式`, `GPU ${dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)}`, `顶点贴图 ${gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)} · 最大贴图 ${gl.getParameter(gl.MAX_TEXTURE_SIZE)} · 抗锯齿 ${gl.getParameter(gl.MAX_SAMPLES)}x · HDR ${gl.getExtension('EXT_color_buffer_float') ? '全' : gl.getExtension('EXT_color_buffer_half_float') ? '半' : '无'}`];
  const font = loadFont(); if (!font) note('数字字体加载失败，改用系统字体');

  // ---- 加载画面
  const msg = new Layer(ov, 24, H / 2 - 50, W - 48, 100, 5), bar = (s: string, p: number) => msg.draw(k => { k.textAlign = 'center'; k.fillStyle = '#fff'; k.font = F(16, 1); k.fillText(s, msg.w / 2, 30); k.fillStyle = 'rgba(255,255,255,.18)'; k.fillRect(0, 54, msg.w, 6); k.fillStyle = '#35d6ff'; k.fillRect(0, 54, msg.w * p, 6); });
  let boot = true, lp = 0, dl = 0; const spin = () => { if (!boot) return; const ps = ['core', 'z1', 'z2', 'boss'].map(x => packProgress[x] ?? 0); bar(dl ? '正在解析模型和贴图' : '正在下载资源', dl ? lp : ps.reduce((a, b) => a + b, 0) / 4); stage.r.setRenderTarget(null); stage.r.setClearColor(0x070b14, 1); stage.r.clear(); ov.render(); setTimeout(spin, 80); }; spin();
  await Promise.all(['core', 'z1', 'z2', 'boss'].map(pack)); dl = performance.now(); await stage.load(p => { lp = p; }); for (const e of loadErrors) note(e); R.load = `下载 ${((dl - t0) / 1000).toFixed(1)} 秒 · 解析 ${((performance.now() - dl) / 1000).toFixed(1)} 秒`;
  audio.vol(save.set.sfx, save.set.music); audio.fetch();

  // ---- 界面
  let phase: 'test' | 'result' | 'free' = 'test', men = -1; const strip = new Layer(ov, 0, top, W - 100, 44, 3), panel = new Layer(ov, 0, 0, W, H, 6), fire = new Layer(ov, W - 92, H - 150, 76, 76, 4); panel.visible = fire.visible = strip.visible = false;
  const hud: Hud = { meet() {}, pick(ids) { g.take(ids[0]); }, toast() {}, boss() {}, hurt() {}, skill() {}, loading() {}, over() {}, tick(s) { if (phase === 'free') { const e = Math.floor(s.energy / 10); if (e !== men >> 12 || (men & 4095) !== s.men) { men = e << 12 | s.men; line(`兵力 ${s.men}`); fire.draw(k => { k.beginPath(); k.arc(38, 38, 34, 0, 7); k.fillStyle = s.energy >= 100 ? '#ff8a1e' : 'rgba(10,20,34,.7)'; k.fill(); k.lineWidth = 4; k.strokeStyle = '#ffd08a'; k.beginPath(); k.arc(38, 38, 34, -1.57, -1.57 + 6.283 * Math.min(1, s.energy / 100)); k.stroke(); k.fillStyle = '#fff'; k.font = F(16, 1); k.textAlign = 'center'; k.fillText('技能', 38, 44); }); } } else if (s.men < 45) s.addMen(45 - s.men, s.cx, s.dist, true); } };
  /** 顶部提示条 */ const line = (s: string) => strip.draw(k => { k.fillStyle = 'rgba(6,12,22,.72)'; k.fillRect(12, 4, strip.w - 12, 34); k.fillStyle = '#fff'; k.font = F(14, 1); k.fillText(s, 24, 26); });
  const g = new Game(stage, hud); const frame0 = stage.frame.bind(stage); stage.frame = (s, r) => { frame0(s, r); ov.render(); };
  requestAnimationFrame(g.loop);

  // ---- 自检：同一个动作画满网格，每格像素数应当一致；少了就是丢实例，多了就是顶点错乱
  async function grid(name: string, c: Crowd, n: number, clip: string): Promise<Grid> {
    const S = 640, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), rt = new THREE.WebGLRenderTarget(S, S), sc = new THREE.Scene(), old = c.mesh.parent!, cell = 1, cam = new THREE.OrthographicCamera(0, cols * cell, 0, -rows * cell, 0.1, 100); cam.position.y = 50; cam.rotation.x = -Math.PI / 2;
    c.vat.geo.computeBoundingSphere(); const sz = 0.30 / c.vat.geo.boundingSphere!.radius; const l = new THREE.DirectionalLight(0xffffff, 2); l.position.set(0, 9, 0); sc.add(l, c.mesh); const buf = new Uint8Array(S * S * 4), out: Grid = { name, n, frames: 90, bad: 0, lost: 0, ghost: 0 }; const auto = stage.r.shadowMap.autoUpdate; stage.r.shadowMap.autoUpdate = false;
    for (let f = 0; f < out.frames; f++) {
      c.begin(); for (let i = 0; i < n; i++) c.put((i % cols + 0.5) * cell, 0, (Math.floor(i / cols) + 0.5) * cell, sz, 0, clip, f / 30); c.end();
      stage.r.setRenderTarget(rt); stage.r.setClearColor(0, 0); stage.r.clear(); stage.r.render(sc, cam); stage.r.readRenderTargetPixels(rt, 0, 0, S, S, buf); stage.r.setRenderTarget(null); stage.r.setClearColor(0x070b14, 1);
      const cnt = new Uint32Array(cols * rows); for (let y = 0; y < S; y++) { const cy = Math.min(rows - 1, Math.floor((1 - (y + 0.5) / S) * rows)) * cols; for (let x = 0; x < S; x++) if (buf[(y * S + x) * 4 + 3] > 20) cnt[cy + Math.min(cols - 1, Math.floor(x / S * cols))]++; }
      const m = Array.from(cnt.subarray(0, n)).sort((a, b) => a - b)[n >> 1]; let lost = 0, ghost = 0; for (let i = 0; i < n; i++) { if (cnt[i] < m * 0.6 || !m) lost++; else if (cnt[i] > m * 1.6) ghost++; } for (let i = n; i < cnt.length; i++) if (cnt[i] > 0) ghost++;
      if (lost + ghost) out.bad++; out.lost = Math.max(out.lost, lost); out.ghost = Math.max(out.ghost, ghost); if (f % 10 === 0) { stage.r.clear(); bar(`自检绘制：${name} ${n} 个`, f / out.frames); ov.render(); } await new Promise(requestAnimationFrame);
    }
    old.add(c.mesh); rt.dispose(); stage.r.shadowMap.autoUpdate = auto; c.begin(); c.end(); return out;
  }

  // ---- 性能：固定画质，自动驾驶打最密的一段
  async function run(q: number, sec: number): Promise<Run> {
    const meta = save.tal; for (const k in meta) meta[k] = 3; g.setQuality(q); g.bot = true; const NAME = ['低', '中', '高'][q], dts: number[] = []; let cpu = 0, foes = 0, peak = 0, calls = 0, tris = 0;
    const go = async () => { await g.start(10); g.warp(53); }; await go(); await sleep(1200); let on = true; tick.cb = (dt, c) => { if (!on || g.mode !== 'play') return; dts.push(dt); cpu += c; foes += g.sim.foes.length; peak = Math.max(peak, g.sim.foes.length); calls += stage.r.info.render.calls; tris += stage.r.info.render.triangles; };
    const end = performance.now() + sec * 1000; while (performance.now() < end) { line(`${NAME}画质测试中 · 剩 ${Math.ceil((end - performance.now()) / 1000)} 秒`); if (g.mode === 'over') { on = false; await go(); await sleep(800); dts.pop(); on = true; } await sleep(500); }
    tick.cb = null; const n = Math.max(1, dts.length), sum = dts.reduce((a, b) => a + b, 0), s = dts.slice().sort((a, b) => b - a), k = Math.max(1, Math.floor(n / 100)); const cv = stage.r.domElement;
    return { q, fps: 1000 * n / sum, low: 1000 * k / s.slice(0, k).reduce((a, b) => a + b, 0), cpu: cpu / n, worst: s[0] ?? 0, slow: s.filter(x => x > 34).length, foes: foes / n, peak, calls: calls / n, tris: tris / n, px: `${cv.width}×${cv.height}` };
  }

  // ---- 结果
  const report = () => ({ build: __BUILD__, ...R, memWarn, errors }); const btn = { play: [20, H - 84, W / 2 - 28, 50], again: [W / 2 + 8, H - 84, W / 2 - 28, 50] };
  function show() {
    phase = 'result'; g.pause(true); strip.visible = fire.visible = false; panel.visible = true; const ok = R.grids.length > 0 && R.grids.every(x => !x.bad), best = R.runs.find(r => r.fps >= 55 && r.low >= 30);
    panel.draw(k => {
      k.fillStyle = 'rgba(6,11,20,.95)'; k.fillRect(0, 0, W, H); let y = top + 34; const T = (s: string, px = 13, c = '#c7d5e6', b = 0) => { k.font = F(px, b); k.fillStyle = c; let l = ''; for (const ch of s) { if (k.measureText(l + ch).width > W - 40) { k.fillText(l, 20, y); y += px * 1.45; l = ''; } l += ch; } k.fillText(l, 20, y); y += px * 1.55; };
      T('万兵过境 · 真机测试结果', 20, '#fff', 1); y += 4; T(ok ? '✓ 大批量绘制正常，没有丢失或错乱' : '✗ 大批量绘制有问题', 15, ok ? '#4be08a' : '#ff6a5a', 1); for (const x of R.grids) T(`${x.name} ${x.n} 个 × ${x.frames} 帧：异常 ${x.bad} 帧，最多丢 ${x.lost}、错 ${x.ghost}`);
      y += 6; T(best ? `✓ ${['低', '中', '高'][best.q]}画质能稳定流畅运行` : '✗ 三档画质都没稳定到 55 帧', 15, best ? '#4be08a' : '#ffb03a', 1); for (const r of R.runs) { T(`${['低', '中', '高'][r.q]}画质：平均 ${r.fps.toFixed(1)} 帧 · 最慢 1% ${r.low.toFixed(0)} 帧 · 卡顿 ${r.slow} 次`, 14, '#fff', 1); T(`脚本 ${r.cpu.toFixed(1)} 毫秒 · 最长一帧 ${r.worst.toFixed(0)} 毫秒 · 怪平均 ${r.foes.toFixed(0)} 最多 ${r.peak}`, 11, '#8fa3ba'); T(`绘制 ${r.calls.toFixed(0)} 次、${(r.tris / 1e4).toFixed(0)} 万面 · 分辨率 ${r.px}`, 11, '#8fa3ba'); }
      y += 6; for (const s of [...R.env, `${R.load} · 内存警告 ${memWarn} 次 · 版本 ${__BUILD__}`]) T(s, 11, '#8fa3ba'); if (errors.length) { T(`报错 ${errors.length} 条`, 13, '#ff6a5a', 1); for (const e of errors.slice(0, 5)) T(e, 11, '#ff9a8a'); }
      T('请截图这一页发给我，再点“自己玩一局”看看画面有没有闪烁', 12, '#ffd08a'); for (const [r, s, c] of [[btn.play, '自己玩一局', '#1e9bff'], [btn.again, '重新测试', '#26374d']] as const) { k.fillStyle = c; k.fillRect(r[0], r[1], r[2], r[3]); k.fillStyle = '#fff'; k.font = F(16, 1); k.textAlign = 'center'; k.fillText(s, r[0] + r[2] / 2, r[1] + 31); k.textAlign = 'left'; }
    });
    const j = JSON.stringify(report()); console.log('[测试结果]' + j); try { wx.getFileSystemManager().writeFileSync(`${wx.env.USER_DATA_PATH}/bench.json`, j, 'utf8'); } catch { /* 只用于模拟器取结果 */ }
  }
  const idle = () => { if (phase === 'result') { stage.r.setRenderTarget(null); stage.r.clear(); ov.render(); } setTimeout(idle, 100); };
  async function test() {
    phase = 'test'; g.mode = 'menu'; R.grids = []; R.runs = []; panel.visible = fire.visible = strip.visible = false; msg.visible = true; const U = (stage as unknown as { U: Record<string, Crowd> }).U; stage.setQuality(0);
    for (const [n, c, m, clip] of [['爬虫', U.crawler, 480, 'run'], ['士兵', U.trooper, 60, 'run'], ['无人机', U.drone, 90, 'run'], ['重甲兽', U.brute, 22, 'run']] as const) { R.grids.push(await grid(n, c, m, clip)); if (GameGlobal.__quick) break; }
    boot = false; msg.visible = false; strip.visible = true; for (const q of [2, 1, 0]) R.runs.push(await run(q, GameGlobal.__quick ?? 15)); show();
  }
  async function free() { panel.visible = false; phase = 'free'; men = -1; strip.visible = fire.visible = true; g.bot = false; g.setQuality(-1); for (const k in save.tal) save.tal[k] = 1; await g.start(3); }
  const over0 = hud.over; hud.over = w => { over0(w); if (phase === 'free') setTimeout(() => { if (phase === 'free') show(); }, 900); };

  // ---- 触摸：按住左右拖动
  let id = -1, lx = 0; const inb = (r: number[], x: number, y: number) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
  wx.onTouchStart(e => { audio.unlock(); const t = e.changedTouches[0]; if (!t) return; if (phase === 'result') { if (inb(btn.play, t.clientX, t.clientY)) void free().catch(x => fatal(String(x.message ?? x))); else if (inb(btn.again, t.clientX, t.clientY)) void test().catch(x => fatal(String(x.message ?? x))); return; } if (fire.hit(t.clientX, t.clientY)) { g.skill(); return; } if (id < 0) { id = t.identifier; lx = t.clientX; } });
  wx.onTouchMove(e => { for (const t of e.touches) if (t.identifier === id) { g.steer((t.clientX - lx) * PLAY_X * 2 / (W * 0.6)); lx = t.clientX; } }); const up = (e: { changedTouches: { identifier: number }[] }) => { for (const t of e.changedTouches) if (t.identifier === id) id = -1; }; wx.onTouchEnd(up as any); wx.onTouchCancel(up as any);
  wx.onHide(() => { if (phase === 'free') g.pause(true); audio.suspend(true); }); wx.onShow(() => { if (phase === 'free') g.pause(false); audio.suspend(false); });
  G.__t = { g, stage, R, report }; idle(); await test();
})().catch(e => fatal(String(e?.message ?? e)));
