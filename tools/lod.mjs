// 给士兵和怪物做一份简化网格，“省电”画质用。只存一份新的三角形索引，顶点、动画、贴图都共用原来的
// 用法：node tools/lod.mjs。重复跑会覆盖旧的，不会越减越少
import { readFile, writeFile, readdir } from 'node:fs/promises'; import { gunzipSync, gzipSync } from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { MeshoptSimplifier as S } from 'meshoptimizer';
const DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'public/assets/models'), KEEP = { trooper: 0.45, heavy: 0.45, bomber: 0.6, drone: 0.5 }; await S.ready; // 离镜头近的和圆球形的多留一些，其余 0.33
const half = h => { const e = (h >> 10) & 31, f = h & 1023, s = h & 0x8000 ? -1 : 1; return e ? s * (1 + f / 1024) * 2 ** (e - 15) : s * f * 2 ** -24; };
for (const f of (await readdir(DIR)).filter(f => f.endsWith('.vat'))) {
  const file = path.join(DIR, f), raw = await readFile(file), z = raw[0] === 0x1f && raw[1] === 0x8b, b = Uint8Array.from(z ? gunzipSync(raw) : raw).buffer, n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(Buffer.from(b, 4, n).toString()), px = h.w * h.h * 4;
  const o1 = 4 + n, uv = new Float32Array(b, o1, h.verts * 2), o2 = o1 + uv.byteLength, idx = new Uint32Array(b, o2, h.tris * 3), o3 = o2 + idx.byteLength, P = new Uint16Array(b, o3, px), o4 = o3 + P.byteLength, N = new Uint8Array(b, o4, px), end = o4 + px;
  const pos = new Float32Array(h.verts * 3), at = new Float32Array(h.verts * 5); for (let i = 0; i < h.verts; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = half(P[i * 4 + k]); at[i * 5 + k] = N[i * 4 + k] / 127.5 - 1; } at[i * 5 + 3] = uv[i * 2]; at[i * 5 + 4] = uv[i * 2 + 1]; }
  const [lod, err] = S.simplifyWithAttributes(new Uint32Array(idx), pos, 3, at, 5, [0.3, 0.3, 0.3, 3, 3], null, Math.floor(h.tris * (KEEP[f.slice(0, -4)] ?? 0.33)) * 3, 0.2, ['Permissive']);
  h.lod = lod.length / 3; let js = Buffer.from(JSON.stringify(h)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]); const len = Buffer.alloc(4); len.writeUInt32LE(js.length);
  const out = Buffer.concat([len, js, Buffer.from(b, o1, end - o1), Buffer.from(lod.buffer, lod.byteOffset, lod.byteLength)]), w = z ? gzipSync(out, { level: 9 }) : out; await writeFile(file, w);
  console.log(f.padEnd(14), `${h.tris} → ${h.lod} 面，${new Set(idx).size} → ${new Set(lod).size} 顶点，误差 ${err.toFixed(3)}，${raw.length >> 10}K → ${w.length >> 10}K`);
}
