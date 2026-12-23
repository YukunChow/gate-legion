// 把模型里 2048 的材质通道和自发光贴图减半到 1024，省显存和下载量。手机屏幕上看不出差别。夜都的窗灯细，保留原尺寸
// 用法：node tools/shrink.mjs [--dry]。重复跑不会再缩
import sharp from 'sharp'; import { readFile, writeFile, readdir } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'public/assets/models'), DRY = process.argv.includes('--dry');
for (const f of (await readdir(DIR)).filter(f => f.endsWith('.glb'))) {
  const b = await readFile(path.join(DIR, f)), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString()), bin = b.subarray(28 + jl), role = {}, src = t => { const x = j.textures[t.index]; return x.extensions?.EXT_texture_webp?.source ?? x.source; };
  for (const m of j.materials ?? []) { if (m.emissiveTexture) role[src(m.emissiveTexture)] = 'glow'; if (m.pbrMetallicRoughness?.metallicRoughnessTexture) role[src(m.pbrMetallicRoughness.metallicRoughnessTexture)] = 'orm'; if (m.normalTexture) role[src(m.normalTexture)] = 'nrm'; if (m.pbrMetallicRoughness?.baseColorTexture) role[src(m.pbrMetallicRoughness.baseColorTexture)] = 'col'; }
  const swap = {}; for (const [i, im] of (j.images ?? []).entries()) {
    const v = j.bufferViews[im.bufferView], raw = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), mt = await sharp(raw).metadata(), cut = mt.width >= 2048 && (role[i] === 'orm' || role[i] === 'glow' && !f.startsWith('cityN'));
    if (DRY || cut) console.log(f.padEnd(18), role[i], `${mt.width}x${mt.height}`, mt.format, cut ? '→ 减半' : ''); if (cut) swap[im.bufferView] = await sharp(raw).resize(mt.width / 2, mt.height / 2).webp({ quality: 86 }).toBuffer();
  }
  if (DRY || !Object.keys(swap).length) continue;
  const parts = []; let o = 0; j.bufferViews.forEach((v, i) => { const d = swap[i] ?? bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), pad = (4 - d.length % 4) % 4; parts.push(d, Buffer.alloc(pad)); v.byteOffset = o; v.byteLength = d.length; o += d.length + pad; }); j.buffers[0].byteLength = o;
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]); const bn = Buffer.concat(parts), h = Buffer.alloc(20), h2 = Buffer.alloc(8);
  h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bn.length, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); h2.writeUInt32LE(bn.length, 0); h2.write('BIN\0', 4);
  const out = Buffer.concat([h, js, h2, bn]); await writeFile(path.join(DIR, f), out); console.log('  ', f, `${b.length >> 10}K → ${out.length >> 10}K`);
}
