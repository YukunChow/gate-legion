// ============ 外部服务的统一入口：广告和数据统计 ============
// 玩法和界面只认这里。接新渠道时写一个 AdProvider（或一个上报函数）再登记，其他文件都不用动。
// 微信版的实现在 wechat/src/ads.ts 和 wechat/src/ops.ts，开关和 ID 在 wechat/src/config.ts；网页版在 src/main.ts 里登记。

/** 激励视频出现的位置：复活、金币翻倍、补给箱、开局满能量、武器试用。统计报表用同样的名字 */
export type Spot = 'revive' | 'double' | 'crate' | 'boost' | 'trial';
export interface AdProvider {
  /** 手上有能播的广告。为 false 时，界面不显示任何广告按钮 */ readonly ready: boolean;
  /** 播一条激励视频。完整看完返回 true；中途关掉、没有填充都返回 false */ reward(spot: Spot): Promise<boolean>;
  /** 插屏，只在“结算 → 回基地”时调用一次，频次由实现方控制 */ inter(): void;
}
export type Track = 'enter' | 'start' | 'end' | 'upgrade' | 'buy' | 'claim' | 'share' | 'ad_show' | 'ad_done' | 'ad_quit';
type Data = Record<string, string | number>;
let ad: AdProvider | null = null, sink: ((name: Track, data: Data) => void) | null = null;
export const useAds = (p: AdProvider) => { ad = p; }, useTrack = (f: (name: Track, data: Data) => void) => { sink = f; };
/** 上报一条事件。没登记上报函数时什么都不做；上报出错不影响游戏 */
export const track = (name: Track, data: Data = {}) => { try { sink?.(name, data); } catch { /* 统计不能影响玩 */ } };
export const ads = {
  get ready() { return !!ad?.ready; },
  async play(spot: Spot): Promise<boolean> { if (!ad?.ready) return false; track('ad_show', { spot }); const ok = await ad.reward(spot).catch(() => false); track(ok ? 'ad_done' : 'ad_quit', { spot }); return ok; },
  inter() { ad?.inter(); },
};
