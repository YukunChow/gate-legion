// 怪物素材转 webp：monsters.py 跑完后执行 node tools/blender/monsters.mjs <GL_WORK 目录>
import sharp from 'sharp'; import { fileURLToPath } from 'node:url';
const OUT = fileURLToPath(new URL('../../public/assets/', import.meta.url)), S = process.argv[2];
for (const [k, q] of [['col', 84], ['emit', 80], ['orm', 80], ['nrm', 86]]) await sharp(`${S}/tex/kit_${k}.png`).webp({ quality: q, effort: 6 }).toFile(`${OUT}tex/kit_${k}.webp`);
for (const n of ['crawler', 'ant', 'bomber', 'drone', 'brute', 'shield', 'mortar', 'brood', 'ram', 'eye', 'gold']) await sharp(`${S}/out/face_${n}.png`).resize(192).webp({ quality: 84, effort: 6 }).toFile(`${OUT}ui/foe_${n}.webp`);
