// 小游戏没有网页元素：界面画在 2D 画布上，再当贴图贴到屏幕最上层
import * as THREE from 'three'; import { plat } from './platform';
export type K = CanvasRenderingContext2D;
const UNIT = new THREE.PlaneGeometry(1, 1), mat = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...o });

export class Overlay {
  scene = new THREE.Scene(); cam: THREE.OrthographicCamera; constructor(public r: THREE.WebGLRenderer, public W: number, public H: number) { this.cam = new THREE.OrthographicCamera(0, W, 0, -H, -100, 100); }
  render() { const r = this.r, a = r.autoClear; r.autoClear = false; r.setRenderTarget(null); r.render(this.scene, this.cam); r.autoClear = a; }
  add(m: THREE.Mesh, z: number) { m.renderOrder = z; m.position.z = 0; m.frustumCulled = false; this.scene.add(m); return m; }
}
/** 一块矩形界面，坐标单位是 CSS 像素，左上角为原点。内容变了才重新上传贴图，位移、缩放、透明度都不用重画 */
export class Layer {
  k!: K; mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; private c: HTMLCanvasElement; private t: THREE.CanvasTexture; private pw = 0; private ph = 0;
  /** 可视窗口高度（滚动列表用），0 表示全部显示 */ private vh = 0; private off = 0;
  constructor(o: Overlay, public x: number, public y: number, public w: number, public h: number, z = 0, private s = Math.min(3, plat.dpr())) {
    this.c = plat.canvas(4, 4); this.k = this.c.getContext('2d')!; this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.generateMipmaps = false; this.t.minFilter = THREE.LinearFilter;
    this.mesh = o.add(new THREE.Mesh(UNIT, mat({ map: this.t })), z) as typeof this.mesh; this.pose();
  }
  set visible(v: boolean) { this.mesh.visible = v; } get visible() { return this.mesh.visible; }
  /** 换尺寸：贴图存储大小固定，变了要释放重建 */
  size(w: number, h: number) { this.w = w; this.h = h; return this; }
  draw(f: (k: K) => void) {
    const W = Math.max(1, Math.round(this.w * this.s)), H = Math.max(1, Math.round(this.h * this.s)); if (W !== this.pw || H !== this.ph) { this.c.width = this.pw = W; this.c.height = this.ph = H; this.t.dispose(); }
    this.k.setTransform(this.s, 0, 0, this.s, 0, 0); this.k.clearRect(0, 0, this.w, this.h); f(this.k); this.t.needsUpdate = true; this.pose(); return this;
  }
  /** 位移、缩放、透明度；(ax, ay) 是缩放中心 */
  pose(dx = 0, dy = 0, s = 1, a = 1, ax = 0.5, ay = 0.5) {
    const h = this.vh || this.h, m = this.mesh; m.scale.set(this.w * s, h * s, 1); m.position.set(this.x + dx + this.w * (ax + (0.5 - ax) * s), -(this.y + dy + h * (ay + (0.5 - ay) * s)), 0); m.material.opacity = a;
  }
  tint(c: number) { this.mesh.material.color.setHex(c); }
  /** 只显示从 off 开始、高 vh 的一段 */
  window(off: number, vh: number) { this.vh = Math.min(vh, this.h); this.off = Math.max(0, Math.min(this.h - this.vh, off)); this.t.repeat.set(1, this.vh / this.h); this.t.offset.set(0, 1 - (this.off + this.vh) / this.h); this.pose(); }
  hit(x: number, y: number, pad = 0) { return this.visible && x >= this.x - pad && x <= this.x + this.w + pad && y >= this.y - pad && y <= this.y + (this.vh || this.h) + pad; }
}
/** 纯色矩形，可铺满全屏当遮罩 */
export function quad(o: Overlay, x: number, y: number, w: number, h: number, c: number, a: number, z: number) { const m = o.add(new THREE.Mesh(UNIT, mat({ color: c, opacity: a })), z); m.scale.set(w, h, 1); m.position.set(x + w / 2, -(y + h / 2), 0); return m as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; }
/** 任意多边形高亮，用作按下反馈 */
export class Flash {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; constructor(o: Overlay, z: number) { this.mesh = o.add(new THREE.Mesh(new THREE.BufferGeometry(), mat({ color: 0xffffff, opacity: 0.18 })), z) as typeof this.mesh; this.mesh.visible = false; }
  show(p: [number, number][], a = 0.18) { const v = new Float32Array(p.length * 3); p.forEach(([x, y], i) => { v[i * 3] = x; v[i * 3 + 1] = -y; }); const ix: number[] = []; for (let i = 2; i < p.length; i++) ix.push(0, i - 1, i); const g = this.mesh.geometry; g.dispose(); this.mesh.geometry = new THREE.BufferGeometry(); this.mesh.geometry.setAttribute('position', new THREE.BufferAttribute(v, 3)); this.mesh.geometry.setIndex(ix); this.mesh.material.opacity = a; this.mesh.visible = true; }
  hide() { this.mesh.visible = false; }
}
/** 斜切进度条：只改四个顶点，不重画贴图 */
export class Bar {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private p: THREE.BufferAttribute;
  constructor(o: Overlay, public x: number, public y: number, public w: number, public h: number, z: number, top: number, bot: number, private skew = 0.4, across = false) {
    const g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(12), 3); g.setAttribute('position', this.p); const a = new THREE.Color(top), b = new THREE.Color(bot), c = across ? [a, b, a, b] : [a, a, b, b]; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c.flatMap(q => [q.r, q.g, q.b])), 3)); g.setIndex([0, 2, 1, 1, 2, 3]); this.mesh = o.add(new THREE.Mesh(g, mat({ vertexColors: true })), z) as typeof this.mesh; this.set(1);
  }
  set(v: number, from = 0) { const x0 = this.x + this.w * Math.max(0, Math.min(1, from)), x1 = this.x + this.w * Math.max(0, Math.min(1, v)), k = this.h * this.skew; [x0 + k, -this.y, 0, x1 + k, -this.y, 0, x0, -this.y - this.h, 0, x1, -this.y - this.h, 0].forEach((q, i) => { (this.p.array as Float32Array)[i] = q; }); this.p.needsUpdate = true; }
  colors(top: number, bot: number) { const a = new THREE.Color(top), b = new THREE.Color(bot), c = this.mesh.geometry.getAttribute('color') as THREE.BufferAttribute; [a, a, b, b].forEach((q, i) => c.setXYZ(i, q.r, q.g, q.b)); c.needsUpdate = true; }
  set visible(v: boolean) { this.mesh.visible = v; } get visible() { return this.mesh.visible; }
}
