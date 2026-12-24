// 微信版打包：代码打成 game.js；资源转成微信允许的格式并按分包摆放。用法：node wechat/build.mjs [--test 真机自检版 | --bench 真机性能剖析版]
import { build } from 'esbuild'; import sharp from 'sharp'; import wawoff from 'wawoff2';
import { mkdir, readFile, writeFile, readdir, stat, copyFile, rm } from 'node:fs/promises'; import { existsSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), SRC = path.join(ROOT, 'public/assets'), OUT = path.resolve(ROOT, process.env.WX_OUT ?? 'wechat/dist'), CACHE = path.join(ROOT, 'wechat/.cache');
const APPID = 'wxe0693cff524745e9', VER = 'v3', MODE = ['test', 'bench', 'ask'].find(m => process.argv.includes('--' + m)) ?? '', ENTRY = MODE ? 'selftest' : 'main'; // 改了转码参数就换 VER，让缓存失效

// ---- 分包：战斗必需的放 core，战区、首领、音乐按需下载
const packOf = f => { const n = path.basename(f).replace(/\.\w+$/, ''); if (f.startsWith('music/')) return 'music'; if (/^(siege|warlord|executioner|overseer)(_\d)?$/.test(n)) return 'boss'; if (/^(road|bridge|sky)1/.test(n) || n.startsWith('cityD')) return 'z1'; if (/^(road|bridge|sky)2/.test(n) || n.startsWith('cliff')) return 'z2'; if (/^(road|bridge|sky)3/.test(n) || n.startsWith('cityN')) return 'z3'; return 'core'; };
const manifest = {}, size = {}, keep = new Set();
async function put(name, file, data) { const p = packOf(name), dst = path.join(OUT, 'pk', p, file); await mkdir(path.dirname(dst), { recursive: true }); await writeFile(dst, data); keep.add(dst); manifest[name] = [p, file]; size[p] = (size[p] ?? 0) + data.length; }

// ---- 图片：webp 不能上传，转 jpg。法线和材质通道不做色度抽样，否则会串色
/** 模型的材质通道和大片纯色的自发光减半：手机屏幕上看不出，显存省一大截。城市的两张源文件已由 tools/shrink.mjs 减过，不再减 */
const half = name => /_(orm|glow)$/.test(name) && !name.startsWith('city');
async function jpg(buf, key, name) {
  const data = /_(nrm|orm)$/.test(name) || /^particles$/.test(name), c = path.join(CACHE, `${VER}_${key}.jpg`); if (existsSync(c)) return readFile(c);
  let im = sharp(buf).removeAlpha(); const mt = await sharp(buf).metadata(); if (half(name) && mt.width >= 1024) im = im.resize(mt.width / 2, mt.height / 2);
  const r = await im.jpeg({ quality: data ? 86 : 80, chromaSubsampling: data ? '4:4:4' : '4:2:0', mozjpeg: true }).toBuffer(); await writeFile(c, r); return r;
}
/** 模型：把内嵌的 webp 贴图拆出来转 jpg，几何和动画原样保留 */
async function glb(name, b) {
  const jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString()), bin = b.subarray(20 + jl + 8), views = j.bufferViews, used = new Set();
  const role = {}; for (const m of j.materials ?? []) { const t = i => { const x = j.textures[i.index]; return x.extensions?.EXT_texture_webp?.source ?? x.source; }; if (m.normalTexture) role[t(m.normalTexture)] = '_nrm'; if (m.pbrMetallicRoughness?.metallicRoughnessTexture) role[t(m.pbrMetallicRoughness.metallicRoughnessTexture)] = '_orm'; if (m.emissiveTexture) role[t(m.emissiveTexture)] = '_glow'; }
  for (const [i, im] of (j.images ?? []).entries()) { const v = views[im.bufferView]; used.add(im.bufferView); const raw = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), f = `${name}_${i}.jpg`; await put(f, f, await jpg(raw, `${name}_${i}_${raw.length}`, name + (role[i] ?? ''))); delete im.bufferView; im.uri = f; im.mimeType = 'image/jpeg'; }
  for (const t of j.textures ?? []) { const s = t.extensions?.EXT_texture_webp?.source; if (s !== undefined) { t.source = s; delete t.extensions; } }
  for (const k of ['extensionsUsed', 'extensionsRequired']) if (j[k]) { j[k] = j[k].filter(e => e !== 'EXT_texture_webp'); if (!j[k].length) delete j[k]; }
  const parts = [], map = {}; let o = 0; j.bufferViews = views.filter((v, i) => { if (used.has(i)) return false; map[i] = Object.keys(map).length; const d = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), pad = (4 - d.length % 4) % 4; parts.push(d, Buffer.alloc(pad)); v.byteOffset = o; o += d.length + pad; return true; });
  for (const a of j.accessors ?? []) { if (a.bufferView !== undefined) a.bufferView = map[a.bufferView]; if (a.sparse) throw new Error('未处理的 sparse accessor：' + name); }
  j.buffers = [{ byteLength: o }]; let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]); const bn = Buffer.concat(parts), h = Buffer.alloc(20), h2 = Buffer.alloc(8);
  h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bn.length, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); h2.writeUInt32LE(bn.length, 0); h2.write('BIN\0', 4); return Buffer.concat([h, js, h2, bn]);
}
await mkdir(CACHE, { recursive: true }); await mkdir(OUT, { recursive: true });
const walk = async d => (await readdir(path.join(SRC, d))).map(f => `${d}/${f}`);
for (const f of await walk('tex')) { const n = path.basename(f, '.webp'), b = await readFile(path.join(SRC, f)); await put(`tex/${n}`, `${n}.jpg`, await jpg(b, `${n}_${b.length}`, n)); }
for (const f of await walk('models')) { const n = path.basename(f), b = await readFile(path.join(SRC, f)); if (n.endsWith('.vat')) await put(f, n.replace('.vat', '.bin'), b); else await put(f, n, await glb(n.replace('.glb', ''), b)); }
for (const d of ['sfx', 'music']) for (const f of await walk(d)) await put(f, path.basename(f), await readFile(path.join(SRC, f)));
for (const p of Object.keys(size)) { const g = path.join(OUT, 'pk', p, 'game.js'); await writeFile(g, '// 分包入口：只装资源，没有代码\n'); keep.add(g); }
await mkdir(path.join(OUT, 'font'), { recursive: true }); await writeFile(path.join(OUT, 'font/num.ttf'), await wawoff.decompress(await readFile(path.join(SRC, 'fonts/SairaCondensedwght900.woff2'))));
for (const p of await readdir(path.join(OUT, 'pk'))) for (const f of await readdir(path.join(OUT, 'pk', p))) { const x = path.join(OUT, 'pk', p, f); if (!keep.has(x)) await rm(x, { recursive: true }); }

// ---- 界面图片：带透明的转 png，其余转 jpg。开机画面和默认分享图进主包，其余跟着 core 走，主包小了首屏才快
const UI = path.join(OUT, 'ui'), UI2 = path.join(OUT, 'pk/core/ui'); for (const d of [UI, UI2]) { await rm(d, { recursive: true, force: true }); await mkdir(d, { recursive: true }); } let uiSize = 0;
const ui = async (name, img) => { const b = await img.toBuffer(), first = /^(logo|cover|share)\./.test(name); if (first) uiSize += b.length; else size.core += b.length; await writeFile(path.join(first ? UI : UI2, name), b); }, src = f => path.join(SRC, 'ui', f), png = i => i.png({ palette: true, quality: 88, effort: 10 }), jq = i => i.removeAlpha().jpeg({ quality: 82, mozjpeg: true });
await ui('logo.png', png(sharp(path.join(ROOT, 'wechat/assets/logo.png')))); await ui('cover.jpg', jq(sharp(src('cover.webp')))); for (const z of [1, 2, 3]) await ui(`zone${z}.jpg`, jq(sharp(src(`zone${z}.webp`))));
for (const f of await readdir(path.join(SRC, 'ui'))) if (/^(bs|ic|foe)_/.test(f) && !/^foe_(ant|crawler)\./.test(f)) await ui(f.replace('.webp', '.png'), png(sharp(src(f))));
{ // 分享图用真实战斗画面：battle1-3 给战书、支援和战报打底，share 是默认卡片（5:4）
  const bt = z => sharp(path.join(ROOT, `wechat/assets/battle${z}.jpg`)).resize(750, 600); for (const z of [1, 2, 3]) await ui(`battle${z}.jpg`, jq(bt(z)));
  const shade = Buffer.from('<svg width="750" height="600"><defs><radialGradient id="g" cx="0" cy="0" r="1"><stop offset="0" stop-color="#050912" stop-opacity=".8"/><stop offset=".5" stop-color="#050912" stop-opacity="0"/></radialGradient></defs><rect width="750" height="600" fill="url(#g)"/></svg>');
  await ui('share.jpg', jq(sharp(await bt(1).toBuffer()).composite([{ input: shade }, { input: await sharp(path.join(ROOT, 'wechat/assets/logo.png')).resize(300).toBuffer(), left: 14, top: 10 }])));
}

// ---- 代码
const web = path.join(ROOT, 'src/platform/index.ts');
const r = await build({
  entryPoints: [path.join(ROOT, `wechat/src/${ENTRY}.ts`)], bundle: true, outfile: path.join(OUT, 'game.js'), format: 'iife', target: 'es2018', minify: true, legalComments: 'none', charset: 'utf8', metafile: true, banner: { js: '"use strict";' },
  inject: [path.join(ROOT, 'wechat/src/shim.ts')], define: { self: 'GameGlobal', window: 'GameGlobal', __MANIFEST__: JSON.stringify(manifest), __MODE__: JSON.stringify(MODE) },
  plugins: [{ name: 'platform', setup(b) { b.onResolve({ filter: /\/platform$/ }, a => { const p = path.resolve(a.resolveDir, a.path, 'index.ts'); return p === web ? { path: path.join(ROOT, 'wechat/src/platform.ts') } : undefined; }); } }],
});
await build({ entryPoints: [path.join(ROOT, 'wechat/open-data/index.js')], outfile: path.join(OUT, 'open-data/index.js'), target: 'es2018', minify: true, charset: 'utf8' });
await writeFile(path.join(OUT, 'game.json'), JSON.stringify({ deviceOrientation: 'portrait', openDataContext: 'open-data', iOSHighPerformance: true, 'iOSHighPerformance+': true, subpackages: Object.keys(size).map(name => ({ name, root: `pk/${name}/` })) }, null, 2));
await writeFile(path.join(OUT, 'project.config.json'), JSON.stringify({ appid: APPID, projectname: 'gate-legion', compileType: 'game', setting: { es6: false, enhance: false, minified: false, urlCheck: true, postcss: false, uploadWithSourceMap: false }, packOptions: { ignore: [], include: [] } }, null, 2));
const mb = n => (n / 1048576).toFixed(2) + ' MB', js = (await stat(path.join(OUT, 'game.js'))).size, font = (await stat(path.join(OUT, 'font/num.ttf'))).size;
const main = js + font + uiSize;
console.log('主包', mb(main), `（界面图 ${mb(uiSize)}）`, ' 分包', Object.entries(size).map(([k, v]) => `${k} ${mb(v)}`).join('，'), ' 合计', mb(main + Object.values(size).reduce((a, b) => a + b, 0)));
if (main > 4 * 1048576) throw new Error('主包超过 4 MB');
