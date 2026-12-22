// 微信广告：没填广告位 ID、没拉到广告时 ready 一直是 false，界面不显示广告按钮；只有完整看完才算数。ID 和频次在 config.ts
import { CONFIG } from './config'; import { local, keep } from './local'; import { audio } from '../../src/audio'; import { useAds } from '../../src/services';
type RV = { show(): Promise<void>; load(): Promise<void>; onLoad(f: () => void): void; onError(f: (e: unknown) => void): void; onClose(f: (r?: { isEnded: boolean }) => void): void };
/** 自动化测试可以塞假的广告位 ID */
declare const GameGlobal: { __ads?: typeof CONFIG.ad }; const id = GameGlobal.__ads ?? CONFIG.ad;
export function initAds() {
  let rv: RV | null = null, ok = false, done: ((v: boolean) => void) | null = null, retry = 0;
  if (id.reward && wx.createRewardedVideoAd) {
    rv = wx.createRewardedVideoAd({ adUnitId: id.reward, disableFallbackSharePage: true } as WechatMinigame.CreateRewardedVideoAdOption) as unknown as RV;
    rv.onLoad(() => { ok = true; retry = 0; }); rv.onError(() => { ok = false; if (retry++ < 4) setTimeout(() => { void rv!.load().catch(() => { /* 稍后再试 */ }); }, 20000 * retry); });
    rv.onClose(r => { const f = done; done = null; audio.suspend(false); f?.(!r || r.isEnded); });
  }
  useAds({
    get ready() { return ok; },
    reward() { if (!rv || done) return Promise.resolve(false); audio.suspend(true); return new Promise(res => { done = res; rv!.show().catch(() => { done = null; ok = false; audio.suspend(false); void rv!.load().catch(() => {}); void wx.showToast({ title: '广告没加载出来，稍后再试', icon: 'none' }); res(false); }); }); },
    inter() { const { skip, gap } = CONFIG.inter; if (!id.inter || !wx.createInterstitialAd || local.games <= skip || Date.now() - local.adAt < gap * 1000) return; const a = wx.createInterstitialAd({ adUnitId: id.inter }); a.show().then(() => { local.adAt = Date.now(); keep(); }).catch(() => { /* 没有填充就不出 */ }); },
  });
}
