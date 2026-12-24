# 微信小游戏版方案

规则和接口核对于 2026-12-22，均以微信官方文档为准，链接在文末。示意数值来自本项目的平衡测试。

**进度（2026-12-22）**：第一版功能（界面、存档、好友榜、群榜、战书、援军、战报、技能升级、每日任务、广告位、更新提示、报错日志）已写完，在模拟的微信环境里逐项测过；主流程也在微信开发者工具里跑通，没有报错。好友榜、分享、隐私授权要在手机上验证。

## 1. 能做和不能做

| 问题 | 结论 |
| --- | --- |
| 能拿到完整微信好友列表吗 | 不能。只能拿到**也玩过本游戏**的好友（头像、昵称、托管分数），需用户授权 |
| 好友数据能存到自己服务器吗 | 不能。只能在“开放数据域”里画到画布上，主程序读不到；运营规范也禁止收集关系链 |
| 能推荐还没玩的好友吗 | 能，`wx.getPotentialFriendList` 每次最多 5 个 |
| 能做群排行吗 | 能，但只有从该群的分享卡片点进来时才能拿到该群数据 |
| 分享能给奖励吗 | 分享到好友或群可以，条件见第 4 节；分享到朋友圈给奖励违规 |
| 个人能上架并接广告吗 | 能。个人主体不能选文化互动、角色、牌类，本游戏已选“动作游戏”；不能做充值 |
| 帧率 | 平台上限 60（`wx.setPreferredFramesPerSecond` 有效范围 1–60），做不到网页版的 120 |
| 震动 | `wx.vibrateShort` 有轻、中、重三档，iPhone 7 以上和安卓都生效，比网页版好 |

## 2. 目录与共用

```
GateLegion/
  src/                共用：data.ts sim.ts bot.ts game.ts view/*
  src/platform/       新增：读文件、存档、声音、震动、画布，网页和微信各一份实现
  src/ui.ts styles.css 只给网页用
  public/assets/      共用资源的唯一来源
  wechat/
    game.json project.config.json
    src/main.ts       入口
    src/ui/           用画布重画的界面
    src/social.ts     分享、战书、援军
    src/config.ts     运营配置：广告位 ID、统计和日志开关，以后接东西先看这里
    src/ads.ts        广告
    src/ops.ts        报错日志、事件上报、新版本提示
    assets/           标题图和三张战斗画面（分享图用）
    open-data/        排行榜，运行在微信的隔离环境
    build.mjs         打包，并把资源转成微信允许的格式
```

- 玩法、数值、怪物、画面代码共用，改一次两边生效。
- 界面必须重写：小游戏没有网页元素和 CSS。
- 微信允许上传的文件类型不含 `.webp`、`.vat`、`.woff2`，打包时分别转成 jpg/png、`.bin`、`.ttf`。
- 实测体积：主包 1.96 MB，公共资源 4.66，三个战区 1.72 / 1.06 / 1.70，首领 2.83，音乐 3.11，合计 17.05 MB。上限是总包 30 MB、主包 4 MB，所以**资源全放包里，不需要另配下载服务器和已备案域名**。首次进入要下载主包、公共资源和当前战区，约 8 MB，其余在后台下载。
- 打包：`node wechat/build.mjs`，产物在 `wechat/dist`，用微信开发者工具打开这个目录。`--test` 打出的是真机自检版（自己把所有页面和战斗跑一遍），`--bench` 是性能测试版，`--ask` 只测好友榜授权。三种日志都以 `[自检]` 开头，都不能提审。

## 3. 排行：无尽模式

按 2026-12-23 用户的决定，好友榜、群榜、战书和战报都用**无尽模式得分**。原来的“本周战区”（固定地图、同样兵力、限时 3 分钟）已下线，代码在 1.1.0 的提交里可以找回。

- 榜单比的是**本周最高分**，每周一 0 点（北京时间）重新排名；历史最高分留在本机，显示在标题页的“无尽”按钮和排行榜页。
- 养成、武器和复活（每局最多 2 次）都算数，所以玩得久的人有优势。模拟的普通玩家得分中位数：没养成约 2.7 万，养成 4 级约 27 万，10 级约 55 万。
- 新玩家要先通关 1-1 才开放无尽；从战书卡片进来的可以直接打。
- 榜单分“好友”和“本群”。点“开启好友榜”时才请求授权，拒绝也能照常玩。
- 榜单由开放数据域直接画在屏幕上（`screenCanvas` 模式），需要基础库 3.6.6 以上；更旧的微信显示“更新微信后就能看到”。
- 可选：后台“微信排行榜配置”里新建一个排行榜，key 填 `endless`，按周刷新。
- 用户可订阅“排行超越提醒”：只需同意一次，之后每天第一次被好友超过时由微信通知。不能用奖励换订阅。
- 全服榜放到第二版：分数由手机上报，容易作假，需要服务器用操作记录重算核对。

## 4. 分享裂变

官方规则：分享到好友或群可以有奖励，但对方要真正参与，奖励要确定且当场到账，规则写清楚，连同发起人不超过 5 人。禁止分享后才能继续、红点或动效暗示分享、分享得抽奖、分享朋友圈得奖励。

| 玩法 | 流程 | 奖励 | 版本 |
| --- | --- | --- | --- |
| 下战书 | 打完无尽后发卡片到好友或群；对方点开直接进无尽，超过时当场提示，打完显示胜负，可回发 | 无，靠胜负心 | 一 |
| 召集援军 | 发邀请卡片；对方进来打完一局立即到账，再点“回信报到”把回执发回来，发起人点开到账 | 双方各 300 金币，每天最多 4 位好友，回执两天内有效 | 一 |
| 群榜 | 卡片发到群里，从卡片进来就看到本群排名 | 无 | 一 |
| 战报海报 | 一张图，含分数，可保存、发好友或朋友圈；正式发布后可以加小程序码 | 无 | 一 |
| 官方擂台赛 | 微信自带的挑战组件，有服务通知和群内实时进度 | 道具礼包 | 二 |
| 官方邀请有礼 | 微信自带的拉新活动，后台配置即可 | 道具礼包 | 二 |

第二版的两个组件通过“礼包系统”发奖，需要服务器接收发货通知；擂台赛还要求微信 8.0.68 以上。

- 分享图都用真实战斗画面：闸门、虫潮和我方军团在同一张图里，文字只压在最下面。默认卡片是 `ui/share.jpg`；战书、支援、回信和战报由手机当场合成。换图时替换 `wechat/assets/battle1.jpg` 到 `battle3.jpg`（5:4），再重新打包。

召集援军原计划用关系链互动数据自动给发起人发奖。核对文档后不可行：`wx.getUserInteractiveStorage` 返回的是加密数据，要用服务器解密。没有服务器时改成“对方回信”，发起人靠回执领奖。以后有了服务器可以改成自动到账。

## 5. 体力和广告

按 2026-12-23 用户的决定，广告只放两处：**体力回满**和**战败复活**。金币翻倍、战前满能量、武器试用、看广告开箱和插屏广告都已删掉，代码在 1.2.0 的提交里可以找回。

### 体力

- 上限 3 点（2026-12-23 用户定，原来是 5 点）。出击、下一关、再次出击、重新开始、无尽、应战、支援好友，每开一局用 1 点；复活不用体力。资源下载失败、没开打成的不扣。
- 从用掉第一点开始计时，5 小时后一次回满。
- 用完后再点开始会弹窗，选回满后直接进入刚才要打的那一局。
- 不做连败兜底：连输时不送兵、不降难度，想接着打就看广告复活或回体力（2026-12-23 用户定）。
- 切后台时会先存下战果。被微信关掉的话，下次打开直接补结算，体力不退。
- 清除存档不会回体力。时间按手机时钟算，把手机时间往后调能提前回满；要防住得有服务器。
- 上限和时长改 `src/store.ts` 的 `STA_MAX` 和 `STA_MS`，规则在 `src/progress.ts`。

### 广告

| 位置 | 用户得到 | 限制 |
| --- | --- | --- |
| 体力用完 | 立刻回满 | 只在 0 点时出现，不限次数 |
| 战败复活 | 补回兵力峰值的 50%，3 秒无敌，清空近身敌人 | 闯关每局 1 次，无尽每局 2 次，每次一条广告 |

**现在还没有开通资格，这两处点了直接给，按钮写“立刻回满”“立刻复活”，不提广告。** 有资格以后这样接：

1. 登录小程序后台，“功能 → 流量主”，按提示开通。资格每天更新一次，达标后第二天才能看到。
2. 在“广告位管理”里新建一个“激励式视频”，复制广告位 ID（`adunit-` 开头）。两处共用一个就够，统计时用位置名区分。官方文档没写这一步的细节，以后台页面为准。
3. 把 ID 填进 `wechat/src/config.ts` 的 `ad.reward`，重新打包、上传、提审。按钮会自动变成“看广告回满”“看广告复活”，看完才给。
4. 备案和隐私材料里有“广告”相关的描述，见 [wechat-filing.md](wechat-filing.md)。

微信这边的规则和我们的处理：

- 激励视频的实例全局只有一个，创建时和每次关闭后会自动拉下一条，所以进游戏就创建。
- 播放失败时先 `load()` 再 `show()` 一次，仍失败就提示“稍后再试”，不给奖励。
- 只有完整看完（`isEnded` 为真）才给奖励。
- 每人每天能看的条数有上限（官方没给数字）。手上没有广告时不出现复活按钮；体力弹窗里仍可以点，会再去拉一次。
- 基础库 3.7.7 起，没有合适的广告时默认会放一张分享页代替，已关掉（`disableFallbackSharePage`）。
- 不放横幅广告：会挡住战场。广告按钮不挡主按钮，也不移动位置；诱导误点会被处罚。
- 界面只调用 `src/services.ts`，换广告渠道时只改 `wechat/src/ads.ts`。

### 数值依据

用模拟的普通玩家跑 15 关、每关 24 局（共 360 局）：

| 方案 | 胜率 |
| --- | --- |
| 不复活 | 62% |
| 复活补 30% / 50% / 70% 兵力 | 68% / 70% / 76% |

复活补 50% 时，136 次复活有 29 次翻盘（21%）。

金币：重复通关每局约 250–700，15 关首通合计约 13,000，每日任务一天 800；天赋全满需 65,150，三个技能全满需 15,570，武器全买需 9,000。每 5 小时 5 局，加上每日任务和每天一个 300 金币的补给箱，广告换来的是更多局数，不直接给金币。

### 数据统计

事件都已埋好：开局、结算、升级、购买、领奖、分享、从卡片进入、广告展示和看完。默认不上报。要用时先在后台“数据分析”里建同名事件（名字见 `src/services.ts` 的 `Track`），再把 `wechat/src/config.ts` 的 `report` 改成 `true`，并在隐私保护指引里补上“操作日志”。

### 开通条件

满足一条即可：累计独立访客超过 500，且没有刷量和严重违规记录；或开通游戏圈、产生有效活跃并发 5 篇官方帖。
普通小游戏的广告分成为 50%（来自腾讯广告 2024 年培训材料，以后台为准）。

## 6. 上架流程

微信里的名称是“万兵过境”，个人主体，上架地区为中国大陆。顺序以小程序后台“备案与发布流程指引”页为准（2026-12-22 查看，状态更新到 2026-12-24）。各表单的选项和文案见 [wechat-filing.md](wechat-filing.md)：

| 顺序 | 事项 | 官方给的时间 | 状态 |
| --- | --- | --- | --- |
| 1 | 名称、简称、头像、介绍、类目（游戏 > 动作游戏） | – | 已完成 |
| 2 | 资质提交，选“不需要开通虚拟支付” | 约 1 个工作日 | 2026-12-23 已通过 |
| 2 | 小游戏备案（平台初审 + 主管部门审核），可与资质提交同时进行 | 平台 1–2 个工作日，主管部门 10–20 个工作日 | 2026-12-23 平台初审通过，**主管部门审核中** |
| 2 | 微信认证（个人），要付审核费，不通过也不退 | 1–3 个工作日 | 2026-12-23 已通过 |
| 3 | 小程序备案，须等上面三项完成。要管理员本人的证件、人脸核验和工信部短信 | 3–10 个工作日 | 未开始，在等小游戏备案 |
| 4 | 适龄提示（16+） | 约 2 个工作日 | 2026-12-23 已通过，加载页展示要等几个小时 |
| 4 | 隐私保护指引 | 未写时长 | 2026-12-23 提交，提示“生成成功”。每次修改都要管理员扫码，扫完尽快提交；隔久了提交会报 System Error，重新扫码即可 |
| 4 | 版本提审，不用等备案（[官方说明](https://developers.weixin.qq.com/minigame/introduction/guide/bbsh.html)） | 1 个自然日 | 1.4.0 在 2026-12-24 被驳回（安卓上点按钮后卡死）；1.4.1 已修复，2026-12-24 重新提交，**审核中** |
| 5 | 发布，须等版本审核和小程序备案都通过 | – | 未开始 |

- **不做微信认证就不能分享、不能被搜到**，排行和裂变都依赖它，所以必须做。
- **备案完成前不要改名或换主体**，否则两个备案都要重来。
- 名称不含英文或“软件”字样，这一条上不需要软件著作权证书。标题图要换成中文“万兵过境”。
- 实名认证和防沉迷由微信平台统一处理，不开虚拟支付的游戏不用自己接入（https://developers.weixin.qq.com/minigame/introduction/guide/zxbsm.html）。
- 小游戏备案的运行方式选“联网”。选“单机”要签承诺函，保证现在和以后都不处理用户信息，而好友榜要用微信朋友关系。
- 备案最慢，可以和开发同时进行。
- 小游戏备案在“主管部门审核中”和“已通过”时都不能重新提交，也不要改任何信息（[官方说明](https://developers.weixin.qq.com/minigame/introduction/guide/nrjs.html)）。官方只写了改名和换主体要更新备案，没写玩法更新怎么办；`wechat-filing.md` 里的替换文案留到被驳回或官方要求时用。
- 隐私保护指引选“处理了用户信息”，第一版只声明一项：微信朋友关系（好友榜和群榜）。海报走 `wx.showShareImageMenu`，由微信自己的面板保存，不需要相册权限。没声明的接口调用会直接报错（112、1025、1026）。
- 后台的“隐私授权弹窗”组件开启后无法关闭，不开；游戏内自己做弹窗（`wx.onNeedPrivacyAuthorization`）。

### 发版前必做

1.4.0 只在 iPhone 上试过就提审，结果安卓第二次点按钮就卡死，被驳回。每次提审前按顺序做：

1. `node wechat/build.mjs`，确认 `grep -c 自检 wechat/dist/game.js` 输出 0。
2. 先用开发者工具打开 `wechat/dist`，再用命令行上传。没打开项目窗口时，工具 10 分钟后会中断上传，却不报错；看到包体积表和 `✔ upload` 才算成功。
3. 后台「小游戏云测试」跑刚上传的版本，机型至少包括：安卓低端机、鸿蒙、最新安卓、iPhone。「自选设备」几乎不用排队，每天 5 次，北京时间零点刷新；「随机」要排一两个小时，还可能只跑成几台，要看实际台数。要求没有 JSError、闪退、黑屏，截图里能看到打起来的画面。
4. 全部通过再提审。

安卓微信和浏览器的主要差别：`AudioNode.connect()` 没有返回值，不能连着写；接口可能不返回 Promise。隐私授权的 `resolve({ event: 'agree' })` 必须在点击事件里当场调用，等一个 Promise 再调用就会失败（报 `click action before resolve is needed`，苹果也一样），所以弹窗用 `Dialog.on` 同步回调。`src/safe.ts` 保证声音、震动、特效出错时不影响点按钮和战斗。

## 7. 开发顺序

1. 真机验证：把战斗画面搬进微信，在一台 iPhone 和一台安卓上跑通。官方文档写明 iOS 高性能模式下大批量实例化绘制可能闪烁或消失，而本游戏的士兵和怪物全靠它，**这一步不过，后面都不做**。
2. 重画界面，接上存档、声音、震动。
3. 无尽排行、好友榜、群榜、下战书、召集援军、海报。
4. 体力和广告位（未开通前直接给）。
5. 体验版试玩、调整、提审。
6. 第二版：服务器、擂台赛、邀请有礼、全服榜、云存档。

### iOS 优化能力取舍

| 能力 | 用不用 | 原因 |
| --- | --- | --- |
| 高性能模式、高性能+ | 用，2026-12-22 已在后台开通，`game.json` 已配置 | 官方对非 Unity / Cocos / Laya 引擎的说法是“充分验证后发布”，所以要真机测 |
| ASTC 压缩贴图 | 不做 | 显存能省，但 ASTC 文件比 jpg 大得多：全部贴图按 6x6 约 47 MB，超过 30 MB 总包上限；只换公共资源也会让首次下载从约 8 MB 变成约 14 MB |
| 降低显存 | 已做 | 材质通道和大片纯色的自发光贴图减半，换战区时释放上一个战区。贴图显存从三个战区都加载后的约 421 MB，降到最多约 205 MB（按尺寸计算） |
| 战区切换不卡 | 已做 | 无尽模式换战区时贴图提前一帧传一张。电脑上测，切换那一帧约 18 毫秒 |
| 温控模式 | 做成设置里的“省电模式”，默认关 | 省电 10–20%，但算力降到约 60%，卡顿会略增；需接官方插件，改动后重启生效 |
| iOS Metal | 用不了 | 只给编译成 WebAssembly 的原生引擎（团结、Cocos C++、UE），本游戏是 JS + three.js |
| WebGPU | 暂不用 | 官方写明 iOS 上还不稳定；着色器要用 WGSL 重写；它主要省绘制提交开销，本游戏每帧只有约 50 次绘制，收益小 |

## 8. 官方来源

- 关系链数据 https://developers.weixin.qq.com/minigame/dev/guide/open-ability/open-data.html
- 开放数据域 https://developers.weixin.qq.com/minigame/dev/guide/open-ability/opendata/basic.html
- 关系链互动数据 https://developers.weixin.qq.com/minigame/dev/guide/open-ability/interactive-data.html
- 定向分享 https://developers.weixin.qq.com/minigame/dev/guide/open-ability/share-to-specific-friend.html
- 关系链互动提醒 https://developers.weixin.qq.com/minigame/dev/guide/open-ability/subscribe-system-message.html
- 擂台赛 https://developers.weixin.qq.com/minigame/dev/guide/open-ability/tournament.html
- 邀请有礼 https://developers.weixin.qq.com/minigame/introduction/commercialization/special-abilities/Invitation_Reward.html
- 礼包系统 https://developers.weixin.qq.com/minigame/dev/guide/open-ability/game-gift.html
- 运营规范（分享见 2.5.1，广告见 3.2.10）https://developers.weixin.qq.com/minigame/product/
- 广告开通条件 https://developers.weixin.qq.com/minigame/dev/guide/open-ability/ad/ad.html
- 激励视频 https://developers.weixin.qq.com/minigame/introduction/commercialization/ad/rewarded-video-ad.html
- 广告分成（2024 培训材料）https://training.tencentads.com/uploads/202406/p3QdnttL_FhMfKa.pdf
- 代码包限制 https://developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html
- 帧率 https://developers.weixin.qq.com/minigame/dev/api/render/frame/wx.setPreferredFramesPerSecond.html
- WebGL2 已知问题 https://developers.weixin.qq.com/minigame/dev/guide/game-engine/unity-webgl-transform/Design/WebGL2.html
- 资质审核 https://developers.weixin.qq.com/minigame/introduction/guide/zzsh-iaa.html
- 备案时长 https://developers.weixin.qq.com/minigame/introduction/guide/xcxba.html
- 类目 https://developers.weixin.qq.com/minigame/introduction/guide/type.html
- 微信认证的权益 https://kf.qq.com/faq/170109quaQbu170109AJnArI.html
- 个人微信认证流程 https://kf.qq.com/faq/231114eyInYR23111463uqeM.html
- 隐私合规 https://developers.weixin.qq.com/minigame/introduction/guide/privacy.html
- 高性能模式 https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-high-performance.html
- 高性能+ https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-high-performance-plus.html
- iOS Metal https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-ios-metal.html
- 温控模式 https://developers.weixin.qq.com/minigame/dev/guide/performance/power-saving-mode.html
- WebGPU https://developers.weixin.qq.com/minigame/dev/guide/performance/WebGPU.html
