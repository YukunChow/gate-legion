import { Stage } from './view/stage'; import { Game } from './game'; import { UI } from './ui'; import { save } from './store'; import { recover, pts, fmt } from './progress'; import { useAds } from './services'; import { audio } from './audio'; import { vib } from './haptics'; import { PLAY_X } from './data'; import { botX } from './bot';
const app = document.getElementById('app')!, cv = document.getElementById('gl') as HTMLCanvasElement, pad = document.getElementById('pad')!, P = new URLSearchParams(location.search), dev = import.meta.env.DEV;
const fail = (m: string) => { const t = document.getElementById('ldt'); if (t) { t.textContent = m; t.classList.add('err'); } };
(async () => {
  audio.vol(save.set.sfx, save.set.music); audio.fetch(); vib.on = save.set.vib; const bar = document.getElementById('ldb')!;
  await Promise.all(['900 40px "GL Num"', '700 40px "GL Num"'].map(f => document.fonts.load(f, '0123')));
  let stage: Stage; try { stage = new Stage(cv); } catch { fail('这台设备的浏览器不支持 WebGL2，换用系统自带的新版浏览器试试'); return; }
  const fit = () => { if (app.clientWidth !== stage.W || app.clientHeight !== stage.H) stage.resize(app.clientWidth, app.clientHeight); }; fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250));
  try { await stage.load(p => { bar.style.width = p * 100 + '%'; }); } catch (e) { console.error(e); fail('资源加载失败，检查网络后刷新重试'); return; }
  const ui = new UI(app), g = new Game(stage, ui); ui.g = g; g.setQuality(Number(P.get('q') ?? save.set.q)); requestAnimationFrame(g.loop);
  // ---- 手机切后台太久会收走显卡资源：先存战果再暂停，自己恢复不了就请玩家重新载入
  let back = 0; stage.onLost = on => { clearTimeout(back); if (on) { ui.hide(); back = window.setTimeout(() => void ui.ask({ title: '画面中断了', text: '手机收回了显卡资源，重新载入就好。\n进度和战果都已保存。', ok: '重新载入' }).then(() => location.reload()), 3000); } };
  // ---- 接广告或统计：写一个 AdProvider / 上报函数，在这里 useAds(…) / useTrack(…) 登记，接口见 services.ts
  // ---- 输入：相对拖动，手指放哪都行
  let id = -1, lx = 0; const sens = () => PLAY_X * 2 / (app.clientWidth * 0.6);
  pad.addEventListener('pointerdown', e => { audio.unlock(); if (id >= 0) return; id = e.pointerId; lx = e.clientX; try { pad.setPointerCapture(id); } catch { /* 合成事件没有指针可捕获 */ } }); pad.addEventListener('pointermove', e => { if (e.pointerId !== id) return; g.steer((e.clientX - lx) * sens()); lx = e.clientX; }); const up = (e: PointerEvent) => { if (e.pointerId === id) id = -1; }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  for (const ev of ['touchend', 'pointerup', 'keydown']) addEventListener(ev, () => audio.unlock(), { passive: true });
  for (const ev of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(ev, e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!(e.target as HTMLElement).closest('.list,input')) e.preventDefault(); }, { passive: false });
  const keys = new Set<string>(); addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'Space' && g.mode === 'play') { e.preventDefault(); g.skill(); } if (e.code === 'Escape' && g.mode === 'play') { g.pause(true); ui.show('pause'); } }); addEventListener('keyup', e => keys.delete(e.code)); setInterval(() => { const d = +(keys.has('ArrowRight') || keys.has('KeyD')) - +(keys.has('ArrowLeft') || keys.has('KeyA')); if (d) g.steer(d * 0.16); }, 16);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ui.hide(); audio.suspend(true); } else audio.suspend(false); });
  // ---- 开发调试：?go=关卡|endless &t=快进秒数 &bot=1 &lv=养成等级 &scr=界面 &sta=体力 &ads=1 模拟广告
  if (dev && P.size) { if (P.get('ads')) useAds({ ready: true, reward: async spot => confirm(`模拟广告（${spot}）：确定 = 看完，取消 = 中途关掉`) }); if (P.get('sta')) save.sta = { n: Number(P.get('sta')), t: Date.now() + 4.2 * 36e5 }; Object.assign(window, { g, stage, ui, save, audio, __bot: botX }); if (P.get('w')) save.weapon = P.get('w') as 'rifle'; if (P.get('skill')) save.skill = P.get('skill') as 'strike'; if (P.get('lv')) for (const k in save.tal) save.tal[k] = Number(P.get('lv')); if (P.get('unlock')) { save.stage = Number(P.get('unlock')); save.coins = 5200; save.owned = ['rifle', 'scatter', 'rail']; for (let i = 1; i < save.stage; i++) save.stars[i] = 1 + i % 3; } }
  const go = dev && P.get('go'); if (go) { await g.start(go === 'endless' ? 'endless' : Number(go)); ui.enter(); g.bot = P.get('bot') !== '0'; if (P.get('t')) g.warp(Number(P.get('t'))); } else { ui.show((dev && P.get('scr')) || 'title'); const r = recover(); if (r) { ui.show('title'); void ui.ask({ title: '上一局已结算', text: `游戏中途关闭了，战果都还在。\n${r.t.endless ? `无尽得分 ${pts(r.t.score)}，` : ''}金币 +${fmt(r.coin)}`, ok: '收下' }); } }
  (window as unknown as { ready: boolean }).ready = true;
})();
