// 微信版入口
import { screen, performance } from './shim';
import { Stage } from '../../src/view/stage'; import { Game } from '../../src/game'; import { audio } from '../../src/audio'; import { vib } from '../../src/haptics'; import { save } from '../../src/store'; import { PLAY_X, STAGES } from '../../src/data'; import { safe } from '../../src/safe'; import { zoneOf } from '../../src/progress';
import { loadFont, loadErrors, loadPics, pack, packProgress, restart, REST } from './platform'; import { Overlay } from './layer'; import { UI } from './ui'; import { W, H } from './ui/env'; import { initAds } from './ads'; import { initOps } from './ops'; import { share, rank, enter } from './social'; import { roll, local } from './local';
declare const GameGlobal: Record<string, unknown>;

(async () => {
  let stage: Stage; try { stage = new Stage(screen); } catch (e) { wx.showModal({ title: '无法运行', content: '这台设备的微信不支持 WebGL2，更新微信后再试。', showCancel: false }); throw e; }
  const r = stage.r, ov = new Overlay(r, W, H), clear = () => { r.setRenderTarget(null); r.setClearColor(0x070b14, 1); r.clear(); ov.render(); }; stage.resize(W, H); loadFont(); vib.on = save.set.vib; audio.vol(save.set.sfx, save.set.music);
  await loadPics(['cover', 'logo']); const ui = new UI(ov); let boot = true;

  // ---- 触摸：界面先接，剩下的用来左右带队；相对拖动，手指放哪都行
  let id = -1, lx = 0; const sens = PLAY_X * 2 / (Math.min(W, 460) * 0.6); let g: Game | null = null;
  type Touch = { identifier: number; clientX: number; clientY: number }; type Touches = { touches: readonly Touch[]; changedTouches: readonly Touch[] };
  wx.onTouchStart(safe((e: Touches) => {
    // 系统手势、来电会吞掉抬手事件。上一次按下如果已经不在屏幕上，先作废，否则后面怎么点都没反应
    const now = Array.from(e.changedTouches, t => t.identifier), held = Array.from(e.touches ?? [], t => t.identifier).filter(i => !now.includes(i)); if (!held.includes(id)) id = -1; ui.release(held);
    audio.unlock(); for (const t of e.changedTouches) { if (ui.down(t.identifier, t.clientX, t.clientY)) continue; if (id < 0) { id = t.identifier; lx = t.clientX; } }
  }) as never);
  wx.onTouchMove(safe((e: Touches) => { for (const t of e.changedTouches) if (t.identifier === id) { g?.steer((t.clientX - lx) * sens); lx = t.clientX; } else ui.move(t.identifier, t.clientX, t.clientY); }) as never);
  const up = (c: boolean) => safe((e: Touches) => { audio.unlock(); for (const t of e.changedTouches) if (t.identifier === id) id = -1; else ui.up(t.identifier, t.clientX, t.clientY, c); }); wx.onTouchEnd(up(false) as never); wx.onTouchCancel(up(true) as never);

  // ---- 加载：先下公共资源，战区和首领在标题页后台下
  const zone = zoneOf(Math.min(STAGES, save.stage)), zp = 'z' + zone; let phase = 0, lp = 0; const bootLoop = () => { if (!boot) return; const dl = (packProgress.core ?? 0) * 0.67 + (packProgress[zp] ?? 0) * 0.33; ui.boot(phase ? '正在解析模型' : `正在下载资源 ${Math.round(dl * 100)}%`, phase ? 0.6 + lp * 0.4 : dl * 0.6); if (ui.dirty) { ui.dirty = false; clear(); } setTimeout(bootLoop, 60); }; bootLoop();
  const fail = (e: unknown) => { boot = false; console.error(e); ui.g = { mode: 'menu' } as Game; g = ui.g; ui.boot('资源下载失败，检查网络后重试', 0, true); const idle = () => { ui.step(0.05); if (ui.dirty) { ui.dirty = false; clear(); } setTimeout(idle, 50); }; idle(); };
  try { await Promise.all([pack('core'), pack(zp), loadPics(REST)]); phase = 1; await stage.load(p => { lp = p; }, zone); if (loadErrors.length) throw new Error(loadErrors.join('；')); } catch (e) { fail(e); return; }
  audio.fetch(); boot = false; const game = g = new Game(stage, ui); ui.g = game; game.setQuality(save.set.q);

  // ---- 渲染：战斗时跟着战斗画面走；菜单只在有变化时画
  const frame0 = stage.frame.bind(stage); stage.frame = (s, dt) => { try { frame0(s, dt); } finally { ov.render(); } }; const step = safe((dt: number) => ui.step(dt)), paint = safe(() => { if (ui.overGame) stage.frame(game.sim, 0); else clear(); });
  let last = performance.now(); const loop = (t: number) => { requestAnimationFrame(loop); const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; step(dt); if (game.mode === 'play' && !game.frozen || !ui.dirty) return; ui.dirty = false; paint(); };
  stage.onRedraw = () => ov.render(); requestAnimationFrame(loop); requestAnimationFrame(game.loop);
  // 切后台太久会被收走显卡资源：先存战果再暂停，自己恢复不了就请玩家重开
  let back = 0; stage.onLost = on => { clearTimeout(back); if (on) { ui.hide(); back = setTimeout(() => wx.showModal({ title: '画面中断了', content: '手机收回了显卡资源，重新打开就好。进度和战果都已保存。', showCancel: false, confirmText: '重新打开', success: restart }), 3000) as unknown as number; } else ui.dirty = true; };

  // ---- 微信：分享、隐私、前后台
  share.init(); initAds(); initOps(d => ui.dialog(d), () => ui.scr === 'title'); void rank.check().then(ok => { if (ok) rank.upload(local.top.best); });
  const consent = (resolve: unknown) => {
    const done = resolve as (o: { event: string }) => void; done({ event: 'exposureAuthorization' });
    void ui.dialog({ title: '隐私保护提示', text: '好友榜需要读取“微信朋友关系”，只用来显示也玩过本游戏的好友和分数。请先阅读并同意隐私保护指引。', link: ['《万兵过境隐私保护指引》', () => { wx.openPrivacyContract?.({}); }], ok: '同意', no: '拒绝', on: ok => done({ event: ok ? 'agree' : 'disagree' }) });
  };
  wx.onNeedPrivacyAuthorization?.(consent as never);
  const visitFrom = (o: { query?: Record<string, string | undefined>; shareTicket?: string }) => { roll(); const m = enter(o); if (m) { void wx.showToast({ title: m, icon: 'none', duration: 2500 }); if (ui.scr === 'title') ui.show('title', true); } void ui.greet(); };
  // iPhone 的高性能模式从 iOS 17.5 起，切过后台的声音救不回来，回来时换一条新的
  const os = /^(?:iOS|iPadOS)\s*(\d+)\.?(\d*)/i.exec(wx.getDeviceInfo?.().system ?? ''), mute = !!os && Number(os[1]) + Number(os[2] || 0) / 100 >= 17.05; let away = false;
  wx.onHide(safe(() => { away = true; id = -1; ui.release([]); audio.suspend(true); ui.hide(); })); wx.onShow(safe((o: unknown) => { if (away && mute) audio.rebuild(); else audio.suspend(false); away = false; visitFrom(o as never); }) as never); wx.onAudioInterruptionEnd?.(() => audio.suspend(false)); wx.onMemoryWarning?.(() => { if (stage.quality > 0) stage.setQuality(stage.quality - 1); });
  ui.show('title'); void ui.makeup().then(() => visitFrom(wx.getEnterOptionsSync?.() ?? wx.getLaunchOptionsSync() as never)); ui.preload(); /* 自检脚本先设 __dev 才暴露内部对象，正式包里没有 */ if (GameGlobal.__dev) GameGlobal.__t = { g: game, ui, stage, consent, get save() { return save; }, audio };
})().catch(e => console.error('[启动失败]', e));
