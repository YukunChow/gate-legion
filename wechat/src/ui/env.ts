// 屏幕尺寸和安全区。右上角的胶囊按钮由微信固定显示，所有界面都要避开它
const win = wx.getWindowInfo(), cap = wx.getMenuButtonBoundingClientRect?.();
export const W = win.windowWidth, H = win.windowHeight;
/** 内容列：平板和折叠屏上居中，不铺满 */
export const CW = Math.min(W, 460), OX = (W - CW) / 2;
const st = Math.max(win.safeArea?.top ?? 0, win.statusBarHeight ?? 0, 10), ok = !!cap && cap.width > 0;
export const CAP = ok ? { l: cap.left, t: cap.top, b: cap.bottom, m: (cap.top + cap.bottom) / 2 } : { l: W - 97, t: st + 4, b: st + 36, m: st + 20 };
/** 底部留白 */
export const SB = Math.max(14, H - (win.safeArea?.bottom ?? H) + 2);
/** 内容列里顶栏能用到的右边界 */
export const TR = Math.min(OX + CW - 14, CAP.l - 10);
/** 矮屏（老款 iPhone、部分安卓） */
export const LOW = H < 700;
/** 更矮的屏幕：结算页要再省一行 */
export const TINY = H < 600;
