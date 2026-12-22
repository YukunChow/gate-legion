# Gate Legion

手机优先的网页射击游戏：带队走位、选闸门扩军，顶住上千只机械虫潮，击破关底首领。

**在线试玩：<https://gatelegion.earth-ol.com>**（建议用手机竖屏打开）

<p>
  <img src="docs/title.webp" width="250" alt="标题界面">
  <img src="docs/gates.webp" width="250" alt="双红门：两边都是减益">
  <img src="docs/boss.webp" width="250" alt="首领战">
</p>

## 玩法

- 左右拖动带队走位，自动开火。地面亮哪边，就进哪扇门。
- 蓝门、绿门是增益（兵力、火力、射速、射程、弹道），红门是减益，集火可以打回正数；有的门好处和代价绑在一起。
- 打掉补给舱换武器：步枪、霰弹、磁轨、榴弹、电枪。
- 击杀攒能量，手动释放技能：炮艇空袭、相位护盾、军团过载。
- 3 个战区共 15 关，另有无尽模式；局外可以升级、买武器、领成就。

## 开发

```bash
npm install
npm run dev      # http://localhost:5173，同一 Wi-Fi 的手机也能访问
npm run build    # 类型检查并打包到 dist/
```

技术栈：TypeScript、three.js、Vite，没有后端，存档在浏览器本地。

| 目录 | 内容 |
| --- | --- |
| `src/sim.ts` | 战斗模拟，与渲染和 DOM 无关 |
| `src/data.ts` | 武器、敌人、闸门、关卡和难度数值 |
| `src/view/` | 渲染：实例化人群（顶点动画贴图）、特效、后期、场景 |
| `src/game.ts` `src/ui.ts` | 主循环与自动画质、界面 |
| `tools/balance.ts` | 平衡测试，用模拟玩家跑全部关卡 |
| `tools/blender/` | 模型、贴图、封面的生成脚本（原始素材需自行下载） |

开发模式支持调试参数，例如 `?go=5&lv=2&t=40`：第 5 关、2 级养成、快进到 40 秒。

平衡测试：

```bash
npx esbuild tools/balance.ts --bundle --platform=node --format=esm --outfile=.work/bal.mjs
node .work/bal.mjs stage     # 还可以用 weapon、endless、eseeds
```

## 部署

`npm run deploy` 会打包并发布到 Cloudflare。部署到自己的账号前，先改 `wrangler.jsonc` 里的项目名和域名。

## 素材

第三方模型、音效、音乐和字体的来源与协议见 [CREDITS.md](CREDITS.md)。
