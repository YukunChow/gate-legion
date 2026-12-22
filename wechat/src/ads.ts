// 微信广告：只有激励视频，只用在复活和体力回满；完整看完才算数。ID 在 config.ts，没填就不登记，两处都直接给
// 微信的规则：实例全局只有一个；创建和关闭后会自动拉下一条；每人每天能看的条数有上限，看完就拉不到了
import { CONFIG } from './config'; import { audio } from '../../src/audio'; import { useAds } from '../../src/services';
type RV = { show(): Promise<void>; load(): Promise<void>; onLoad(f: () => void): void; onError(f: (e: unknown) => void): void; onClose(f: (r?: { isEnded: boolean }) => void): void };
/** 自动化测试可以塞假的广告位 ID */
declare const GameGlobal: { __ads?: typeof CONFIG.ad }; const id = GameGlobal.__ads ?? CONFIG.ad;
export function initAds() {
  if (!id.reward || !wx.createRewardedVideoAd) return;
  const rv = wx.createRewardedVideoAd({ adUnitId: id.reward, disableFallbackSharePage: true } as WechatMinigame.CreateRewardedVideoAdOption) as unknown as RV; let ok = false, done: ((v: boolean) => void) | null = null, retry = 0;
  rv.onLoad(() => { ok = true; retry = 0; }); rv.onError(() => { ok = false; if (retry++ < 4) setTimeout(() => { void rv.load().catch(() => { /* 稍后再试 */ }); }, 20000 * retry); });
  rv.onClose(r => { const f = done; done = null; audio.suspend(false); f?.(!r || r.isEnded); });
  useAds({
    get ready() { return ok; },
    reward() {
      if (done) return Promise.resolve(false); audio.suspend(true);
      return new Promise(res => { done = res; rv.show().catch(() => rv.load().then(() => rv.show())).catch(() => { done = null; ok = false; audio.suspend(false); void wx.showToast({ title: '广告没加载出来，稍后再试', icon: 'none' }); res(false); }); });
    },
  });
}
