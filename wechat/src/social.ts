// 分享、战书、援军、好友榜。规则：奖励只给真正打完一局的人，不因为“点了分享”发奖
import { plat, pic, loadPics } from './platform'; import { Painter, C } from './ui/draw'; import { local, keep, pay, recent, weekNo, AID, AID_MAX } from './local'; import { pts } from '../../src/progress'; import { track } from '../../src/services';
export interface Visit { kind: '' | 'duel' | 'aid' | 'ack'; score: number; from: string; group: boolean }
type Q = Record<string, string | undefined>;
/** 本次从卡片带进来的任务；打完或离开后清空 */
export const visit: Visit = { kind: '', score: 0, from: '', group: false };
let ticket = '';

/** 读启动参数。返回一句要告诉玩家的话（没有就是空串） */
export function enter(o: { query?: Q; shareTicket?: string }): string {
  const q = o.query ?? {}; if (q.m) track('enter', { from: q.m }); if (o.shareTicket) { ticket = o.shareTicket; visit.group = true; } const from = String(q.u ?? '').slice(0, 12);
  if (q.m === 'duel') { if (from === local.uid) return ''; Object.assign(visit, { kind: 'duel', score: Math.max(0, Math.min(99999999, Number(q.s) || 0)), from }); return ''; }
  if (q.m === 'aid') { if (!from || from === local.uid || local.gave.includes(from) || local.gave.length >= AID_MAX) return ''; Object.assign(visit, { kind: 'aid', score: 0, from }); return ''; }
  if (q.m === 'ack' && from === local.uid) { const f = String(q.f ?? '').slice(0, 12); if (!f || f === local.uid) return ''; const d = String(q.d); if (!recent(d)) return '这封回信已经过期，奖励两天内有效'; if (local.got.includes(`${f}@${d}`)) return '这位好友的支援奖励已经领过'; if (local.gotN >= AID_MAX) return `今天的支援奖励已满（${AID_MAX} 位好友）`; local.got.push(`${f}@${d}`); local.gotN++; keep(); pay(AID); return `好友支援成功，金币 +${AID}`; }
  return '';
}
/** 支援方打完一局：自己这份当场到账 */
export function aidDone(): boolean { if (visit.kind !== 'aid') return false; local.gave.push(visit.from); keep(); pay(AID); return true; }
export const clearVisit = () => { visit.kind = ''; visit.from = ''; visit.score = 0; };

// ---- 卡片图，5:4：真实战斗画面打底，字只压在最下面，别挡住闸门和虫潮
/** 战斗画面第一次分享时才读进内存 */
const battle = async (z: number) => { const n = 'battle' + z; if (!pic(n)) await loadPics([n]); return pic(n); };
async function card(z: number, big: string, small: string, note: string): Promise<string> {
  const c = plat.canvas(750, 600), k = c.getContext('2d')!, p = new Painter(k); p.img(await battle(z), 0, 0, 750, 600, false); let g: CanvasGradient = k.createRadialGradient(0, 0, 0, 0, 0, 520); g.addColorStop(0, 'rgba(5,9,18,.8)'); g.addColorStop(1, 'rgba(5,9,18,0)'); k.fillStyle = g; k.fillRect(0, 0, 750, 600); g = k.createLinearGradient(0, small ? 390 : 420, 0, 600); g.addColorStop(0, 'rgba(5,9,18,0)'); g.addColorStop(0.4, 'rgba(5,9,18,.72)'); g.addColorStop(1, 'rgba(5,9,18,.96)'); k.fillStyle = g; k.fillRect(0, 380, 750, 220);
  p.img(pic('logo'), 14, 10, 270, 102); if (small) p.text(small, 375, 442, 27, { a: 'center', c: '#dbe8fa', sh: 'rgba(0,0,0,.6)' }); p.text(big, 375, small ? 500 : 508, small ? 84 : 58, { a: 'center', num: !!small, c: small ? '#fff' : C.or2, sh: 'rgba(0,0,0,.6)', max: 690 }); p.text(note, 375, 567, 30, { a: 'center', c: small ? C.or2 : '#fff', sh: 'rgba(0,0,0,.6)', max: 690 }); return save(c, 750, 600);
}
const save = (c: HTMLCanvasElement, w: number, h: number) => new Promise<string>((ok, no) => (c as unknown as { toTempFilePath(o: object): void }).toTempFilePath({ x: 0, y: 0, width: w, height: h, destWidth: w, destHeight: h, fileType: 'jpg', quality: 0.9, success: (r: { tempFilePath: string }) => ok(r.tempFilePath), fail: no }));
let sending = false;
async function send(title: string, query: string, img: () => Promise<string>) { if (sending) return; sending = true; setTimeout(() => { sending = false; }, 1200); /* 出图要一小会儿，连点只算一次 */ let imageUrl = 'ui/share.jpg'; try { imageUrl = await img(); } catch (e) { console.warn('卡片图生成失败，用默认图', e); } wx.shareAppMessage({ title, query, imageUrl }); track('share', { kind: query.slice(2, query.indexOf('&')) }); }

export const share = {
  init() { wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] } as WechatMinigame.ShowShareMenuOption); wx.updateShareMenu?.({ withShareTicket: true }); wx.onShareAppMessage(() => ({ title: '穿过闸门，集结军团，碾碎虫潮', imageUrl: 'ui/share.jpg' })); wx.onShareTimeline?.(() => ({ title: '万兵过境：穿过闸门，集结军团，碾碎虫潮', imageUrl: 'ui/share.jpg' })); },
  /** 下战书：对方点开直接进无尽模式，打完当场比分；zone 是这一局打到的战区 */
  duel(score: number, zone = 3) { const note = '虫潮没有尽头 · 看谁分高'; return send(score ? `无尽模式我打了 ${pts(score)} 分，谁能超过我？` : '无尽虫潮，来比一局谁撑得更久？', `m=duel&s=${score}&u=${local.uid}`, () => score ? card(zone, pts(score), '无尽模式', note) : card(zone, '无尽模式', '', note)); },
  /** 召集援军：对方打完一局，双方各得金币 */
  aid() { return send(`前线吃紧，来支援一局，你我各得 ${AID} 金币`, `m=aid&u=${local.uid}`, () => card(2, '请求支援', '', `打完一局 · 双方各得 ${AID} 金币`)); },
  /** 回信：发起人打开后领取他那一份 */
  ack(to: string) { return send(`支援完成！打开领取你的 ${AID} 金币`, `m=ack&u=${to}&f=${local.uid}&d=${local.day}`, () => card(1, '支援完成', '', `点开领取 ${AID} 金币`)); },
  /** 战报海报：走微信的图片面板，可发好友、朋友圈或保存 */
  async poster(o: { title: string; sub: string; score: string; label: string; stats: [string, string][]; zone: number }) {
    const w = 750, h = 1200, c = plat.canvas(w, h), k = c.getContext('2d')!, p = new Painter(k); k.fillStyle = C.ink; k.fillRect(0, 0, w, h); p.img(await battle(o.zone), 0, 0, w, 740, false, 0.42); let g: CanvasGradient = k.createLinearGradient(0, 0, 0, 740); g.addColorStop(0, 'rgba(5,9,18,.7)'); g.addColorStop(0.3, 'rgba(5,9,18,0)'); g.addColorStop(0.72, 'rgba(7,11,20,0)'); g.addColorStop(1, C.ink); k.fillStyle = g; k.fillRect(0, 0, w, 742);
    p.img(pic('logo'), 215, 22, 320, 121); p.text(o.title, 375, 700, 46, { a: 'center', c: '#fff', sh: 'rgba(0,0,0,.6)' }); p.text(o.sub, 375, 752, 26, { a: 'center', c: '#c6d4ea' }); p.text(o.score, 375, 838, 128, { a: 'center', num: true, c: C.or2, sh: 'rgba(0,0,0,.6)' }); p.text(o.label, 375, 922, 26, { a: 'center', c: C.mu });
    o.stats.forEach(([n, v], i) => { const x = 40 + (i % 2) * 340, y = 962 + Math.floor(i / 2) * 78; p.shape('cut', x, y, 330, 68, 12, '#121a28'); p.text(n, x + 20, y + 34, 25, { c: C.mu }); p.text(v, x + 310, y + 34, 40, { a: 'right', num: true, c: '#fff' }); });
    p.text('微信搜索小游戏“万兵过境”', 375, 1158, 27, { a: 'center', c: '#c6d4ea' }); const path = await save(c, w, h); wx.showShareImageMenu({ path, fail: () => { /* 用户关掉面板 */ } } as WechatMinigame.ShowShareImageMenuOption);
  },
};

// ---- 好友榜：数据只能在开放数据域里读，主程序只管传指令和摆放位置
type Style = { width: string; height: string; left: string; top: string }; type Shared = { width: number; height: number; style?: Style };
let ctx: { canvas: Shared; postMessage(m: object): void } | null = null, agreed = false;
const later = (v: string) => v.split('.').map(Number), atLeast = (a: string, b: string) => { const x = later(a), y = later(b); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return true; };
export const rank = {
  /** 在屏画布模式从基础库 3.6.6 开始支持 */
  ok: atLeast(wx.getAppBaseInfo?.().SDKVersion ?? '0', '3.6.6') && !!wx.getOpenDataContext,
  get agreed() { return agreed; }, get group() { return !!ticket; },
  async check() { agreed = await new Promise<boolean>(r => wx.getPrivacySetting ? wx.getPrivacySetting({ success: s => r(!s.needAuthorization), fail: () => r(false) }) : r(false)); return agreed; },
  /** 征求隐私同意；拒绝不影响其他玩法 */
  ask() { return new Promise<boolean>(r => { const no = () => r(false); if (!wx.requirePrivacyAuthorize) { void wx.showToast({ title: '更新微信后就能看好友榜', icon: 'none' }); no(); return; } wx.requirePrivacyAuthorize({ success: () => { agreed = true; r(true); }, fail: e => { if (!/deny|disagree|not authorized/i.test(e.errMsg ?? '') && (e as { errno?: number }).errno !== 104) void wx.showToast({ title: '暂时打不开，稍后再试', icon: 'none' }); no(); } }); }); },
  /** 上传本周无尽最高分（同意过隐私指引才会调用） */
  upload(score: number) { if (!agreed || score <= 0) return; local.rank = true; keep(); wx.setUserCloudStorage({ KVDataList: [{ key: 'endless', value: JSON.stringify({ wxgame: { score, update_time: Math.floor(Date.now() / 1000) }, no: weekNo() }) }], fail: e => console.warn('成绩上传失败', e.errMsg) }); },
  show(x: number, y: number, w: number, h: number, tab: 'friend' | 'group') {
    if (!rank.ok) return; ctx ??= (wx.getOpenDataContext as unknown as (o: object) => typeof ctx)({ sharedCanvasMode: 'screenCanvas' }); const s = Math.min(3, plat.dpr()), c = ctx!.canvas; c.width = Math.round(w * s); c.height = Math.round(h * s); if (c.style) Object.assign(c.style, { width: w + 'px', height: h + 'px', left: x + 'px', top: y + 'px' }); ctx!.postMessage({ cmd: 'show', tab, x, y, w, h, s, no: weekNo(), ticket, best: local.top.best });
  },
  hide() { if (!ctx) return; if (ctx.canvas.style) Object.assign(ctx.canvas.style, { width: '1px', height: '1px', left: '-10px', top: '-10px' }); ctx.postMessage({ cmd: 'hide' }); },
};
