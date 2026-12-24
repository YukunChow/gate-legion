# Gate Legion

手机优先的网页射击游戏：带队走位、选闸门扩军，顶住上千只机械虫潮，击破关底首领。

**在线试玩：<https://gatelegion.earth-ol.com>**（建议用手机竖屏打开）

<p>
  <img src="docs/title.webp" width="250" alt="标题界面">
  <img src="docs/gates.webp" width="250" alt="双红门：两边都是减益">
  <img src="docs/boss.webp" width="250" alt="首领战：空投补给二选一">
</p>

## 玩法

- 左右拖动带队走位，自动开火。地面亮哪边，就进哪扇门。
- 蓝门、绿门是增益（兵力、火力、射速、射程、弹道），红门是减益，集火可以打回正数；有的门好处和代价绑在一起。
- 打掉补给舱换武器：步枪、霰弹、磁轨、榴弹、电枪。每捡一个升一级，Lv.3 和 Lv.5 各解锁一个专属特效。
- 兵力就是火力：人越多，弹幕越密，火力数字跟着涨。
- 击杀攒能量，手动释放技能：炮艇空袭、相位护盾、军团过载。技能可以升级，到 Lv.4 多一个新效果。
- 3 个战区共 15 关，每关的主要敌情不同。无尽模式每击破一个首领换一个战区，按得分留纪录，微信版的好友榜也用这个分数。
- 无尽模式开局和每击破一个首领，都从三张战术模块里选一张。共 10 种，每种可叠 3 级，只在这一局生效。
- 首领战里会空投两座补给舱，援兵和强化只能打开一个；中途还会跑过一只掘金虫。站在补给前就打不到首领，要自己取舍。
- 每开一局用 1 点体力，上限 3 点，用掉第一点后 5 小时一次回满。战败可以复活：闯关每局 1 次，无尽 2 次。
- 局外可以升级、买武器、做每日任务、领战功。

11 种怪随关卡逐步登场，第一次遇到时会提示打法：

| 首次出现 | 怪物 | 特点 |
| --- | --- | --- |
| 1-1 | 猩红爬虫、碎刃蚁、熔核自爆虫 | 虫潮主力；自爆虫死在怪堆里会炸翻一片 |
| 1-2 | 攻城甲兽、掘金虫 | 甲兽血厚；掘金虫横穿路面，跑掉前打爆给援兵和金币 |
| 1-3 | 掠空蜂眼 | 飞得快，左右摇摆 |
| 1-4 | 铁幕盾卫 | 挡住正面子弹；榴弹、电弧能绕过，磁轨能穿透 |
| 2-1 | 迫击行者 | 远处停下开炮，落点有红圈 |
| 2-3 | 孵化母虫 | 死后涌出一窝蚁 |
| 3-1 | 冲角兽 | 沿红道冲锋，会撞飞自己的小怪 |
| 3-3 | 督战之眼 | 强化被红线连着的怪；它一死，那些怪全部瘫痪 |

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
| `src/services.ts` | 广告和数据统计的统一入口，默认都不接 |
| `src/platform/` | 平台层（读文件、存档、声音、震动），微信版另有一份实现 |
| `wechat/` | 微信小游戏版《万兵过境》，方案见 [docs/wechat-plan.md](docs/wechat-plan.md) |
| `tools/balance.ts` | 平衡测试，用模拟玩家跑全部关卡 |
| `tools/stage-seeds.ts` | 按目标胜率调每关难度 |
| `tools/shrink.mjs` | 把模型里过大的贴图减半，省显存 |
| `tools/lod.mjs` | 给士兵和怪物做简化网格，最低画质用；重新导出 `.vat` 后要再跑一次 |
| `tools/blender/` | 模型、贴图、封面的生成脚本（原始素材需自行下载）；怪物见 `monsters.py` |

开发模式支持调试参数，例如 `?go=5&lv=2&t=40`：第 5 关、2 级养成、快进到 40 秒。

平衡测试：

```bash
npx esbuild tools/balance.ts --bundle --platform=node --format=esm --outfile=.work/bal.mjs
node .work/bal.mjs stage     # 还可以用 weapon、endless、eseeds
```

## 接广告和统计

广告只有两处：体力回满和战败复活（闯关每局 1 次，无尽 2 次）。玩法和界面只调用 `src/services.ts`。没登记广告时这两处点了直接给；写一个 `AdProvider`，在 `src/main.ts` 里用 `useAds()` 登记后，就变成看完广告才给。统计同理，用 `useTrack()` 登记上报函数。

```ts
useAds({ get ready() { return sdk.loaded; }, reward: spot => sdk.playRewarded(spot) });
useTrack((name, data) => sdk.report(name, data));
```

## 部署

`npm run deploy` 会打包并发布到 Cloudflare。部署到自己的账号前，先改 `wrangler.jsonc` 里的项目名和域名。

## 素材

第三方模型、音效、音乐和字体的来源与协议见 [CREDITS.md](CREDITS.md)。
