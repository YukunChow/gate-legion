// ============ 出错隔离 ============
// 声音、震动、特效都是附加的：任何一处报错只丢掉它自己，不能让按钮点不动、战斗停住。
// 1.4.0 就是这样被微信审核退回的：安卓上一声点击音效报错，整个界面从此没反应
const seen = new Set<string>();
/** 同样的错误只记一次，免得每帧刷屏 */
export function note(e: unknown) { const s = e instanceof Error ? e.message : String(e); if (seen.size > 40 || seen.has(s)) return; seen.add(s); console.error(e); }
export const safe = <A extends unknown[]>(f: (...a: A) => void) => (...a: A): void => { try { f(...a); } catch (e) { note(e); } };
