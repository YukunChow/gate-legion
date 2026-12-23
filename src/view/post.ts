import * as THREE from 'three';
// 轻量后处理：HDR + MSAA → 双向降采样辉光 → ACES 色调映射 + 暗角 + 分区调色
const V = 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  rt: THREE.WebGLRenderTarget; private lv: THREE.WebGLRenderTarget[] = []; private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private sc = new THREE.Scene(); private q: THREE.Mesh; private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private fin: THREE.ShaderMaterial; hurt = 0; flash = 0;
  constructor(private r: THREE.WebGLRenderer, samples: number) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }); const o = { type: THREE.HalfFloatType, depthBuffer: false }; for (let i = 0; i < 5; i++) this.lv.push(new THREE.WebGLRenderTarget(4, 4, o));
    const base = { vertexShader: V, depthTest: false, depthWrite: false };
    this.down = new THREE.ShaderMaterial({ ...base, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 1 } }, fragmentShader: `uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 u; vec3 S(vec2 o){ return clamp(texture2D(t,u+o*px).rgb,vec3(0.),vec3(9.)); } void main(){ vec3 c=S(vec2(0.))*4.+S(vec2(1.,1.))+S(vec2(-1.,1.))+S(vec2(1.,-1.))+S(vec2(-1.,-1.)); c/=8.; if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th,th+.9,l); } gl_FragColor=vec4(c,1.); }` });
    this.up = new THREE.ShaderMaterial({ ...base, blending: THREE.AdditiveBlending, transparent: true, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 u; vec3 S(float x,float y){ return texture2D(t,u+vec2(x,y)*px).rgb; } void main(){ vec3 c=(S(-2.,0.)+S(2.,0.)+S(0.,2.)+S(0.,-2.)+2.*(S(1.,1.)+S(-1.,1.)+S(1.,-1.)+S(-1.,-1.)))/12.; gl_FragColor=vec4(c*.85,1.); }` });
    this.fin = new THREE.ShaderMaterial({ ...base, uniforms: { t: { value: null }, b: { value: null }, hurt: { value: 0 }, flash: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) }, expo: { value: 1 }, sat: { value: 1.1 } }, fragmentShader: `uniform sampler2D t,b; uniform float hurt,flash,expo,sat; uniform vec3 tint; varying vec2 u;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec3 c=clamp(texture2D(t,u).rgb,vec3(0.),vec3(40.))+texture2D(b,u).rgb*.36; c*=expo*tint; float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c=aces(c*.82); vec2 q=u-.5; float v=dot(q*vec2(1.,.82),q); c*=1.-v*.62; c=mix(c,vec3(.62,.02,.01),clamp(hurt*smoothstep(.12,.42,v),0.,.6)); c+=flash; c=pow(max(c,0.),vec3(1./2.2)); gl_FragColor=vec4(c,1.); }` });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fin); this.q.frustumCulled = false; this.sc.add(this.q);
  }
  /** 换到省电画质时要手动释放：这些画布在高清屏上有两百多兆 */
  dispose() { this.rt.dispose(); for (const l of this.lv) l.dispose(); for (const m of [this.down, this.up, this.fin]) m.dispose(); this.q.geometry.dispose(); }
  grade(tint: number, expo: number, sat: number) { (this.fin.uniforms.tint.value as THREE.Color).setHex(tint, THREE.LinearSRGBColorSpace); this.fin.uniforms.expo.value = expo; this.fin.uniforms.sat.value = sat; }
  size(w: number, h: number) { this.rt.setSize(w, h); let a = w, b = h; for (const l of this.lv) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); l.setSize(a, b); } }
  private pass(m: THREE.ShaderMaterial, src: THREE.Texture, dst: THREE.WebGLRenderTarget | null, sw: number, sh: number, clear = true) { m.uniforms.t.value = src; m.uniforms.px?.value.set(1 / sw, 1 / sh); this.q.material = m; this.r.setRenderTarget(dst); this.r.autoClear = clear; this.r.render(this.sc, this.cam); }
  render(scene: THREE.Scene, cam: THREE.Camera) {
    const r = this.r; r.autoClear = true; r.setRenderTarget(this.rt); r.render(scene, cam); let s: THREE.WebGLRenderTarget = this.rt; const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    this.lv.forEach((l, i) => { this.down.uniforms.th.value = i === 0 ? 1.05 : 0; this.pass(this.down, s.texture, l, s.width, s.height); s = l; }); for (let i = this.lv.length - 1; i > 0; i--) this.pass(this.up, this.lv[i].texture, this.lv[i - 1], this.lv[i].width, this.lv[i].height, false);
    this.fin.uniforms.b.value = this.lv[0].texture; this.fin.uniforms.hurt.value = this.hurt; this.fin.uniforms.flash.value = this.flash; this.pass(this.fin, this.rt.texture, null, 1, 1); r.autoClear = true; r.shadowMap.autoUpdate = sm;
  }
}
