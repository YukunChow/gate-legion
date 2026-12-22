// 画布绘制工具：切角装甲板、按钮、卡片、图标、文字。配色和网页版 styles.css 一致
import { I } from '../../../src/icons'; import { plat } from '../platform'; import type { K } from '../layer';
export const C = { or: '#ff7a1a', or2: '#ffb02e', cy: '#4fd8ff', rd: '#ff4336', ink: '#070b14', p1: '#121a28', p2: '#1b2638', ln: '#33445f', tx: '#eaf1fb', mu: '#8fa3c0', ok: '#6fe39a' };
export type Pt = [number, number];
export type Shape = 'cut' | 'para' | 'tl' | 'br' | 'hex' | 'rect';
export interface Hot { x: number; y: number; w: number; h: number; act: string; poly: Pt[]; dis?: boolean; slide?: (v: number, end: boolean) => void }
export interface T { c?: string; b?: boolean; a?: 'left' | 'center' | 'right'; num?: boolean; it?: boolean; ls?: number; max?: number; sh?: string }
export type Pic = HTMLImageElement;

export const poly = (s: Shape, x: number, y: number, w: number, h: number, c: number): Pt[] => {
  const r = x + w, b = y + h; switch (s) {
    case 'cut': return [[x + c, y], [r, y], [r, b - c], [r - c, b], [x, b], [x, y + c]]; case 'para': return [[x + c, y], [r, y], [r - c, b], [x, b]]; case 'tl': return [[x + c, y], [r, y], [r, b], [x, b]]; case 'br': return [[x, y], [r, y], [r - c, b], [x, b]];
    case 'hex': return [[x + w * 0.25, y], [x + w * 0.75, y], [r, y + h / 2], [x + w * 0.75, b], [x + w * 0.25, b], [x, y + h / 2]]; default: return [[x, y], [r, y], [r, b], [x, b]];
  }
};
export const trace = (k: K, p: Pt[]) => { k.beginPath(); p.forEach(([x, y], i) => i ? k.lineTo(x, y) : k.moveTo(x, y)); k.closePath(); };
export const grad = (k: K, x0: number, y0: number, x1: number, y1: number, ...s: [number, string][]) => { const g = k.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of s) g.addColorStop(o, c); return g; };

// ---- 图标：直接解析 src/icons.ts 里的 SVG，两个版本共用一套图标
type Cmd = [string, ...number[]]; interface Prim { d: Cmd[]; fill: string; line: boolean }
const lib: Record<string, Prim[]> = {};
function path(d: string): Cmd[] {
  const out: Cmd[] = [], tk = d.match(/[a-zA-Z]|-?\d*\.?\d+/g) ?? []; let i = 0, c = '', x = 0, y = 0, sx = 0, sy = 0; const n = () => Number(tk[i++]);
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) c = tk[i++]; const r = c === c.toLowerCase(), ox = r ? x : 0, oy = r ? y : 0;
    switch (c.toUpperCase()) {
      case 'M': x = ox + n(); y = oy + n(); sx = x; sy = y; out.push(['M', x, y]); c = r ? 'l' : 'L'; break; case 'L': x = ox + n(); y = oy + n(); out.push(['L', x, y]); break; case 'H': x = ox + n(); out.push(['L', x, y]); break; case 'V': y = oy + n(); out.push(['L', x, y]); break;
      case 'C': { const q = [n(), n(), n(), n(), n(), n()].map((v, j) => v + (j % 2 ? oy : ox)); x = q[4]; y = q[5]; out.push(['C', ...q]); break; } case 'Z': out.push(['Z']); x = sx; y = sy; break; default: throw new Error('图标里有没处理的指令：' + c);
    }
  }
  return out;
}
function prims(name: string): Prim[] {
  return lib[name] ??= [...I[name].matchAll(/<(path|circle)\b([^>]*)>/g)].map(([, tag, at]) => { const g = (k: string) => new RegExp(`\\b${k}="([^"]*)"`).exec(at)?.[1]; if (tag === 'circle') { const [x, y, r] = ['cx', 'cy', 'r'].map(k => Number(g(k))); return { d: [['O', x, y, r]] as Cmd[], fill: '', line: true }; } const f = g('fill') ?? ''; return { d: path(g('d')!), fill: f, line: !f }; });
}
export function icon(k: K, name: string, cx: number, cy: number, s: number, c = '#fff') {
  k.save(); k.translate(cx - s / 2, cy - s / 2); k.scale(s / 24, s / 24); k.lineWidth = 2; k.lineCap = 'square'; k.lineJoin = 'miter'; k.strokeStyle = c;
  for (const p of prims(name)) { k.beginPath(); for (const q of p.d) { const a = q.slice(1) as number[]; if (q[0] === 'M') k.moveTo(a[0], a[1]); else if (q[0] === 'L') k.lineTo(a[0], a[1]); else if (q[0] === 'C') k.bezierCurveTo(a[0], a[1], a[2], a[3], a[4], a[5]); else if (q[0] === 'O') k.arc(a[0], a[1], a[2], 0, 6.2832); else k.closePath(); } if (p.line) k.stroke(); else { k.fillStyle = p.fill === 'currentColor' ? c : p.fill; k.fill(); } }
  k.restore();
}
I.ad = '<svg><path d="M3 5h18v14H3z"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></svg>'; I.share = '<svg><path d="M4 13v7h16v-7M12 15V4M7 8l5-5 5 5"/></svg>'; I.flag = '<svg><path d="M5 22V3"/><path d="M6 3h14l-4 5 4 5H6z" fill="currentColor"/></svg>'; I.box = '<svg><path d="M3 9l3-5h12l3 5v11H3zM3 9h18"/><path d="M10 8h4v6h-4z" fill="currentColor"/></svg>'; I.save = '<svg><path d="M12 3v11M7 10l5 5 5-5M4 20h16"/></svg>'; I.clock = '<svg><circle cx="12" cy="12" r="9"/><path d="M12 7v6h4"/></svg>';

export class Painter {
  hots: Hot[] = []; constructor(public k: K, private zero = 0) {}
  font(px: number, o: T = {}) { return `${o.b === false || o.num ? '' : 'bold '}${px}px ${o.num ? plat.num + ',' : ''}sans-serif`; }
  width(s: string, px: number, o: T = {}) { this.k.font = this.font(px, o); return this.k.measureText(s).width + (o.ls ?? 0) * (s.length - 1); }
  /** y 是文字的视觉中线。返回宽度 */
  text(s: string, x: number, y: number, px: number, o: T = {}) {
    const k = this.k; let w = this.width(s, px, o); if (o.max && w > o.max) { px *= o.max / w; k.font = this.font(px, o); w = o.max; } const b = y + px * (o.num ? 0.36 : 0.37), x0 = o.a === 'center' ? x - w / 2 : o.a === 'right' ? x - w : x; k.textAlign = 'left'; k.textBaseline = 'alphabetic';
    const put = (dy: number, c: string) => { k.fillStyle = c; if (o.it) { k.save(); k.transform(1, 0, -0.18, 1, 0.18 * b, 0); } if (o.ls) { let q = x0; for (const ch of s) { k.fillText(ch, q, b + dy); q += k.measureText(ch).width + o.ls; } } else k.fillText(s, x0, b + dy); if (o.it) k.restore(); };
    if (o.sh) put(Math.max(1, px * 0.06), o.sh); put(0, o.c ?? C.tx); return w;
  }
  /** 一行里混排不同字体字号，整体对齐 */
  run(x: number, y: number, a: 'left' | 'center' | 'right', ...p: [string, number, T?][]) { const w = p.map(([s, px, o]) => this.width(s, px, o)), sum = w.reduce((m, v) => m + v, 0); let q = a === 'center' ? x - sum / 2 : a === 'right' ? x - sum : x; p.forEach(([s, px, o], i) => { this.text(s, q, y, px, { ...o, a: 'left' }); q += w[i]; }); return sum; }
  /** 折行：标点不放行首，数字和英文不拆开，最后一行不留孤字 */
  lines(s: string, px: number, w: number, o: T = {}, again = true): string[] {
    this.k.font = this.font(px, o); const out: string[] = [], tk = s.match(/\n|[A-Za-z0-9.,%×+\-/]+|[^\n]/g) ?? []; let l = ''; const end = () => { out.push(l.trimEnd()); l = ''; };
    for (const t of tk) { if (t === '\n') { end(); continue; } if (l && this.k.measureText(l + t).width > w && !'，。、；：！？）”'.includes(t)) end(); if (l || t !== ' ') l += t; } if (l) end(); if (again && out.length > 1 && out[out.length - 1].length < 3 && !s.includes('\n')) return this.lines(s, px, w * 0.88, o, false); return out;
  }
  /** 自动换行，y 是第一行中线，返回占用高度 */
  para(s: string, x: number, y: number, px: number, w: number, o: T = {}, lh = 1.45) { const L = this.lines(s, px, w, o); L.forEach((l, i) => this.text(l, o.a === 'center' ? x + w / 2 : x, y + i * px * lh, px, o)); return L.length * px * lh; }
  shape(s: Shape, x: number, y: number, w: number, h: number, c: number, fill: string | CanvasGradient) { trace(this.k, poly(s, x, y, w, h, c)); this.k.fillStyle = fill; this.k.fill(); }
  v(y0: number, y1: number, ...s: [number, string][]) { return grad(this.k, 0, y0, 0, y1, ...s); }
  hot(s: Shape, x: number, y: number, w: number, h: number, c: number, act: string, dis = false) { const H: Hot = { x, y: y + this.zero, w, h, act, poly: poly(s, x, y + this.zero, w, h, c), dis }; this.hots.push(H); return H; }
  /** 内容图：fit = 完整放入，否则铺满裁切；(ax, ay) 是对齐位置 */
  img(m: Pic | undefined, x: number, y: number, w: number, h: number, fit = true, ax = 0.5, ay = 0.5) { if (!m || !m.width) return; const s = (fit ? Math.min : Math.max)(w / m.width, h / m.height), iw = m.width * s, ih = m.height * s; if (fit) this.k.drawImage(m, x + (w - iw) * ax, y + (h - ih) * ay, iw, ih); else this.k.drawImage(m, (iw - w) * ax / s, (ih - h) * ay / s, w / s, h / s, x, y, w, h); }
  icon(n: string, cx: number, cy: number, s: number, c?: string) { icon(this.k, n, cx, cy, s, c); }

  /** 切角按钮。label 画在中间；em 是左侧编号，sub 是右侧小字 */
  btn(kind: 'go' | 'alt' | 'buy' | 'red', x: number, y: number, w: number, h: number, act: string, o: { label?: string; px?: number; icon?: string; ic?: string; em?: string; sub?: string; dis?: boolean; num?: string; dot?: boolean; col?: boolean; small?: string; it?: boolean; ls?: number } = {}) {
    const k = this.k, dis = !!o.dis, c = Math.min(12, h * 0.26);
    const [o0, o1, i0, i1] = dis ? ['#46505f', '#262c36', '#1b2029', '#12161d'] : kind === 'go' ? ['#ffe0a6', '#a83c04', '#ff9a30', '#d34a04'] : kind === 'buy' ? ['#ffd08a', '#c25a0a', '#3a2a18', '#22180d'] : kind === 'red' ? ['#ff8a7d', '#ff8a7d', '#a51f15', '#a51f15'] : ['#5d7396', '#2c3a53', '#223049', '#141d2d'];
    this.shape('cut', x, y, w, h, c, kind === 'go' && !dis ? this.v(y, y + h, [0, o0], [0.45, '#ff8a24'], [1, o1]) : this.v(y, y + h, [0, o0], [1, o1])); trace(k, poly('cut', x + 2, y + 2, w - 4, h - 4, c)); k.fillStyle = kind === 'go' && !dis ? this.v(y, y + h, [0, i0], [0.6, '#f2600c'], [1, i1]) : this.v(y, y + h, [0, i0], [1, i1]); k.fill();
    if (kind === 'go' && !dis) { k.save(); k.clip(); k.fillStyle = 'rgba(255,255,255,.07)'; for (let q = -h; q < w + h; q += 26) { k.beginPath(); k.moveTo(x + q, y + h); k.lineTo(x + q + h * 0.53, y); k.lineTo(x + q + h * 0.53 + 11, y); k.lineTo(x + q + 11, y + h); k.closePath(); k.fill(); } k.restore(); }
    const cx = x + w / 2, cy = y + h / 2, tc = dis ? '#7a8699' : kind === 'buy' ? '#ffd48c' : '#fff', ic = dis ? '#5a6577' : o.ic ?? (kind === 'go' ? '#fff' : C.cy), sh = kind === 'go' && !dis ? 'rgba(110,34,0,.55)' : undefined;
    if (o.col) { const s = !!o.small; if (o.icon) this.icon(o.icon, cx, y + h * (s ? 0.29 : 0.34), 23, ic); this.text(o.label ?? '', cx, y + h * (s ? 0.58 : 0.7), 15, { a: 'center', c: tc }); if (o.small) this.text(o.small, cx, y + h * 0.81, 10.5, { a: 'center', c: dis ? '#6b7789' : C.mu, b: false, max: w - 8 }); }
    else { const px = o.px ?? 18, isz = Math.round(px * 1.15), lab = o.num ?? o.label ?? '', to: T = { c: tc, num: !!o.num, it: o.it, ls: o.ls, sh }, gap = o.icon && lab ? Math.max(5, px * 0.38) : 0, tw = lab ? this.width(lab, px, to) : 0, all = (o.icon ? isz : 0) + gap + tw; let q = cx - all / 2; if (o.icon) { this.icon(o.icon, q + isz / 2, cy, isz, ic); q += isz + gap; } if (lab) this.text(lab, q, cy, px, to); }
    if (o.em) this.text(o.em, x + Math.max(16, h * 0.32), cy, h > 60 ? 26 : 21, { num: true, c: 'rgba(255,255,255,.88)' }); if (o.sub) this.text(o.sub, x + w - 20, cy, 13, { a: 'right', c: dis ? '#7a8699' : '#ffe9d2' });
    if (o.dot) this.dot(x + w - 12, y + 12); return this.hot('cut', x, y, w, h, c, act, dis);
  }
  dot(cx: number, cy: number) { const k = this.k; for (const [r, c] of [[8, '#141d2d'], [6, C.or]] as const) { k.beginPath(); k.moveTo(cx, cy - r); k.lineTo(cx + r, cy); k.lineTo(cx, cy + r); k.lineTo(cx - r, cy); k.closePath(); k.fillStyle = c; k.fill(); } }
  ib(x: number, y: number, s: number, ic: string, act: string, dot = false) { this.shape('cut', x, y, s, s, 10, 'rgba(18,27,43,.86)'); this.icon(ic, x + s / 2, y + s / 2, s * 0.5, C.tx); if (dot) this.dot(x + s - 6, y + 6); this.hot('cut', x, y, s, s, 10, act); }
  /** 卡片底板，css 色条在左侧；on = 选中态 */
  card(x: number, y: number, w: number, h: number, css: string = C.ln, on = false) { const k = this.k; this.shape('cut', x, y, w, h, 12, grad(k, x, y, x + w, y + h, [0, '#1c283b'], [1, '#121a28'])); if (on) { k.globalAlpha = 0.26; this.shape('cut', x, y, w, h, 12, grad(k, x, y, x + w, y + h, [0, css], [0.9, 'rgba(18,26,40,0)'])); k.globalAlpha = 1; } k.fillStyle = css; k.fillRect(x, y + 12, 3, h - 12); }
  hex(n: string, cx: number, cy: number, s: number, c: string) { this.shape('hex', cx - s / 2, cy - s / 2, s, s, 0, '#0b111c'); this.icon(n, cx, cy, s * 0.56, c); }
  bar(x: number, y: number, w: number, h: number, v: number, c0: string = C.or, c1: string = C.or2, bg = 'rgba(10,18,32,.85)', line = '') { const s = h * 0.45; this.shape('para', x, y, w, h, s, bg); if (v > 0) this.shape('para', x, y, Math.max(s * 2, w * Math.min(1, v)), h, s, grad(this.k, x, 0, x + w, 0, [0, c0], [1, c1])); if (line) { trace(this.k, poly('para', x, y, w, h, s)); this.k.strokeStyle = line; this.k.lineWidth = 1; this.k.stroke(); } }
  star(cx: number, cy: number, s: number, on: boolean, c: string = C.or2, off = '#40506b') { this.icon('star', cx, cy, s, on ? c : off); }
  coin(x: number, y: number, n: string, px: number, c: string = C.tx, a: 'left' | 'center' | 'right' = 'left') { const w = this.width(n, px, { num: true }), i = px * 0.95, all = i + px * 0.28 + w, x0 = a === 'center' ? x - all / 2 : a === 'right' ? x - all : x; this.icon('coin', x0 + i / 2, y, i); this.text(n, x0 + i + px * 0.28, y, px, { num: true, c }); return all; }
}
