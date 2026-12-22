// 线上运维：报错日志、事件上报、版本更新
import { CONFIG } from './config'; import { useTrack } from '../../src/services'; import { VERSION } from '../../src/data';
const text = (e: unknown) => e instanceof Error ? `${e.message}\n${(e.stack ?? '').slice(0, 600)}` : typeof e === 'object' ? JSON.stringify(e).slice(0, 600) : String(e);
export function initOps(ask: (d: { title: string; text: string; ok: string; no?: string }) => Promise<boolean>, idle: () => boolean) {
  if (CONFIG.log && wx.getRealtimeLogManager) { const log = wx.getRealtimeLogManager(), raw = console.error.bind(console); let n = 0; const put = (e: unknown[]) => { if (n++ < 20) log.error(VERSION, ...e.map(text)); }; console.error = (...a: unknown[]) => { raw(...a); put(a); }; wx.onError?.(e => put([e.message])); wx.onUnhandledRejection?.(e => put([(e as unknown as { reason: unknown }).reason])); }
  if (CONFIG.report && wx.reportEvent) useTrack((name, data) => wx.reportEvent(name, data));
  // 新版本下载好以后问一声再重启；正在打仗就等回到基地再问
  const up = wx.getUpdateManager?.(); up?.onUpdateReady(() => { pending = () => { void ask({ title: '新版本已就绪', text: '重启后就能玩到新内容，进度不会丢。', ok: '马上更新', no: '下次再说' }).then(y => { if (y) up.applyUpdate(); }); }; if (idle()) askUpdate(); }); up?.onUpdateFailed(() => console.warn('新版本下载失败，下次启动再试'));
}
let pending: (() => void) | null = null;
/** 回到基地时调用：有新版本就提示 */
export const askUpdate = () => { const f = pending; pending = null; f?.(); };
