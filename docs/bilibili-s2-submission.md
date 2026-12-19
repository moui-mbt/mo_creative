# Bilibili AI创造公开赛 S2：Mo Creative

本页是提交、录制与独占检查清单，不是平台已审核证明。当前仓库已通过本地
MoonBit 测试、wasm-gc 构建和 zip 约束验证；**浏览器 smoke 由本次 PR 新增的
CI `browser-smoke` job 在 GitHub Actions 中对构建后的 Showcase 真实执行**。
**B站 Toy 尚未上传，B站预览页和视频也尚未验证**。上传、预览、发布和视频
首发均由 owner 完成。

## 产品与版本说明

- 产品名：**Mo Creative**
- 版本：`0.1.2`（首个 GitHub 公开版本）；`0.1.3`（2026-12-12 发布到 mooncakes 的 audio 早期快照，无 tag 或 GitHub Release）；`0.1.4`（2026-12-18 发布，包含十三个入口；annotated tag `v0.1.4`、GitHub Release 与 mooncakes 版本均已公开）
- 开源仓库：`https://github.com/moui-mbt/mo_creative`
- 在线 Showcase：`https://moui-mbt.github.io/mo_creative/`
- 仓库形态：独立 MoonBit 项目，`wasm-gc` + Canvas2D，无外部运行时依赖
- S2 本次作品（仍保留四游戏提交材料）：
  - **Moon Runner**：单指月球无尽跑酷；
  - **Star Merge**：4×4 合成/2048-like 拼图；
  - **Meteor Break**：打砖块/breakout arcade；
  - **Moon Snake**：网格贪吃蛇/survival classic
- P0.1 产品更新新增的非游戏 creative sketches：
  - **Generative Orbit**：种子驱动的 p5 生成式轨道动画；
  - **Particle Type**：指针交互的 p5 粒子文字
- P2.1/P3.1/P3.2/P3.3/P3.4 新增的非游戏 host 能力示例：
  - **Host Frame Player**：程序化 host RGBA 帧与浏览器导出；
  - **Video Player**：浏览器 `<video>` 解码本地 WebM；
  - **Image Playground**：浏览器 PNG 解码 + MoonBit 图片滤镜；
  - **Typography Playground**：浏览器 `measureText` + MoonBit 文本布局；
  - **Audio Reactive Visualizer**（`0.1.3` 快照首次加入，`0.1.4` 继续提供）：浏览器 Web Audio 生成并分析声音，或解码仓库内自生成的 WAV 夹具循环，MoonBit 接收数值特征做状态与 p5 绘制
- P3.5 新增的可选 creative 示例（`0.1.4`）：
  - **P5 Playground**：四个可切换的 p5 sketch，展示 image、offscreen graphics 与 tint；
- P3.6 新增的可选可玩示例（`0.1.4`）：
  - **Platformer Lab**：120 Hz 平台跳跃运动内核，展示 coyote time、jump buffer、逐轴 swept AABB 与可变跳跃高度
- `0.1.4` 的运行时整理（不影响已发布入口 URL）：
  - 十三个 Toy 共用 `examples/browser_canvas/runtime.js` 与
    `moon_game_canvas` Canvas2D host；游戏 `toy.js` 只导入 runtime，不再复制
    Canvas host 或按键/滑动方向逻辑；输入语义与拖动阈值在 MoonBit 中测试。

四个游戏共用根包的通用 creative core：固定步长、种子随机、AABB/圆碰撞、
输入事件、粒子、相机和统一的 `examples/browser_canvas` 浏览器 host；各游戏
的规则、关卡与计分位于自己的
`examples/<game>/game` 包。两个 creative sketch 只依赖 p5 绘制层与通用宿主
能力，展示 `noise`、颜色、变换、粒子和 sketch 生命周期。P2.1 新增的 frame
player 同样只依赖 p5 与浏览器 host；P3.1 新增的 video player 由浏览器
`<video>` 解码本地 WebM，MoonBit 仍只绘制 RGBA 帧；P3.2 的 image
playground 由浏览器解码 PNG，P3.3 的 typography playground 由浏览器
Canvas2D `measureText` 提供度量，P3.4 的 audio visualizer 由浏览器 Web Audio
生成并分析声音。四游戏、两个既有 creative sketch、五个 host 示例、
P5 Playground 与 Platformer Lab 共十三个示例都有独立 Toy 页面和
`package-toy.mjs`；四游戏继续作为 S2 提交材料，audio visualizer 与
Platformer Lab 是 `0.1.4` 的可选补充，不替代四游戏材料。

**产品/版本更新说明**：`0.1.2` 是 Mo Creative 的首个 GitHub 公开版本，包含
四个可玩短局和统一 Showcase。后续更新继续沿用同一产品与合集，不因每次
补丁新建作品；该版本采用通用 creative core，Moon Runner 规则与 paint
下沉到 `examples/moon_runner/`，四游戏与两个既有 sketch 的六个
Showcase/Toy URL 保持不变；P2.1 另增 frame player，P3.1 再增 video player，
P3.2/P3.3 再增 image playground 与 typography playground，形成第十个入口；
`0.1.3` 的 mooncakes 快照只增加 P3.4 audio-reactive visualizer，形成
第十一个入口；`0.1.4` 再增 P3.5 P5 Playground 与 P3.6 Platformer
Lab，形成第十三个入口。`0.1.4` 已于 2026-12-18 发布：annotated tag
`v0.1.4`、GitHub Release 与 mooncakes 版本均已公开；B站 Toy 上传、预览与
视频发布仍由 owner 完成，不以本页或仓库版本号代替平台证据。

AI story 只描述**产品由 AI agents 参与开发**。Toy 内没有 LLM、生成式 AI
API、聊天或假装成模型的功能；Moon Runner 的 attract mode 是本地程序化
autopilot，应明确称为 procedural demo。

## Showcase 与 Toy 的关系

- `https://moui-mbt.github.io/mo_creative/` 是 GitHub Pages **网页演示**，
  先展示 Generative Orbit、Particle Type、Host Frame Player、Video Player、
  Image Playground、Typography Playground、Audio Reactive Visualizer 与
  P5 Playground 八个非游戏示例，再内嵌 Moon Runner 并提供另外四个游戏的入口。
- Showcase 不是 B站 Toy 上传页，也不是 Toy 的 zip 本身；它不依赖 CDN、
  后端或运行外部服务。
- 四个 S2 游戏仍是独立的 Toy：
  `artifacts/moon-runner-toy.zip`、`star-merge-toy.zip`、
  `meteor-break-toy.zip`、`moon-snake-toy.zip`；Platformer Lab 作为
  `0.1.4` 可选补充打包为 `platformer-lab-toy.zip`。
- 两个既有 creative sketch、frame player、video player、image playground、
  typography playground 与 audio visualizer 也可独立打包：
  `artifacts/generative-orbit-toy.zip`、`particle-type-toy.zip`、
  `frame-player-toy.zip`、`video-player-toy.zip`、`image-playground-toy.zip`、
  `typography-playground-toy.zip`、`audio-reactive-visualizer-toy.zip`、
  `p5-playground-toy.zip`；
  它们不是 S2 四游戏提交材料的替代品。
- 在线 Showcase 可播放不代表 B站 Toy 已上传；两者必须分开记录证据。

## 标题与标签建议

标题候选（前三条保留 S2 四游戏口径，后两条用于 P0.1 之后的 creative coding
产品介绍）：

1. `Mo Creative：四个小游戏，一拇指就能玩`
2. `我用 MoonBit 写了四个月球小游戏，浏览器直接玩`
3. `Mo Creative｜B站 S2 可玩 Toy 四连发`
4. `Mo Creative：用 MoonBit 画生成式轨道与粒子文字`
5. `不只是游戏：Mo Creative 的 MoonBit creative coding kit`

简介开头建议：

> Mo Creative 是一个用 MoonBit 写的 creative coding kit，内置 p5 风格绘制层；
> 这次新增 Generative Orbit 与 Particle Type 两个非游戏 sketch，同时保留
> Moon Runner、Star Merge、Meteor Break 和 Moon Snake 四个可玩示例。
> 浏览器打开即玩，每个示例也都能作为独立 Toy 打包。套件与示例由 AI agents
> 协作完成。

Hashtag 候选（选 3–5 个）：`#B站AI创造公开赛#`、`#AI创造公开赛S2#`、
`#MoonBit#`、`#独立游戏#`、`#游戏开发#`、`#Toy#`。不要堆无关标签。

## 一分钟横屏视频分镜

目标：16:9 横屏，`1920x1080` 或 `1280x720`；字幕大、对比高，手机端仍能
看清分数和操作提示。

| 时间 | 画面 | 文案/旁白 |
|---|---|---|
| 0–5 s | 标题页与产品名；可加 Showcase 首屏和月球轨道元素 | “一个 MoonBit 小引擎，四个月球短局。” |
| 5–16 s | Moon Runner：点击开始、跳跃、收集晶体，成功连击 | “点击跳跃，晶体拉高连击，第二次点击冲刺。” |
| 16–24 s | Moon Runner 故意失败、碰撞反馈、Game Over、一次点击重开 | “撞到就结束，重开也只要一次点击。” |
| 24–33 s | Star Merge：滑动或方向键合并，棋盘闪光，分数上升 | “第二局，推平星核，合并成更亮的能量核心。” |
| 33–41 s | Meteor Break：拖动挡板、发球、打碎砖块，生命 HUD | “第三局，拖动挡板，反弹陨石清空轨道。” |
| 41–49 s | Moon Snake：连续转向、吃补给、身体变长、成功得分 | “第四局，身体越长，越难转身。” |
| 49–55 s | Showcase 页面概览；四个入口依次高亮 | “四个短局，共用同一套 MoonBit 引擎。” |
| 55–60 s | 3 秒 Toy/Toy-link 时刻：手机横屏画面、Toy 二维码或链接、产品名 | “B站 Toy 打开即玩，来跑一局。” |

剪辑要点：

- 前 5 秒直接出现产品名，不做长 Logo 动画。
- 四个游戏至少各给一个真实玩法镜头；不要只放静态封面。
- Moon Runner 保留完整的 `fail → restart` 循环。
- Star Merge 必须看到一次实际合并；Meteor Break 必须看到球打中砖块；
  Moon Snake 必须看到转向与成长。
- 保留至少 3 秒手机尺寸下的 Toy 或 Toy 链接画面。
- 结尾的 Toy 链接在发布前替换为真实 URL；未拿到 URL 时用活动页搜索提示，
  不要留假链接。

## “必须录到什么”清单

- [ ] 标题页与产品名（约 2–3 秒）
- [ ] Moon Runner 一次 run、至少一次 dash、一次成功连击
- [ ] Moon Runner 一次失败与一次重开
- [ ] Star Merge 一次真实合并与计分
- [ ] Meteor Break 一次挡板反弹与砖块命中
- [ ] Moon Snake 一次转向、吃补给与成长
- [ ] 3 秒 Toy/Toy-link 时刻，展示手机横屏可玩画面
- [ ] 结尾产品名、真实 Toy 入口和活动 hashtag

## Toy 上传步骤

在仓库根目录打包需要的游戏：

```sh
node examples/moon_runner/package-toy.mjs
node examples/star_merge/package-toy.mjs
node examples/meteor_break/package-toy.mjs
node examples/moon_snake/package-toy.mjs
```

P0.1/P3.x 的非游戏示例可选打包（不替代四游戏 S2 材料）：

```sh
node examples/generative_orbit/package-toy.mjs
node examples/particle_type/package-toy.mjs
node examples/frame_player/package-toy.mjs
node examples/video_player/package-toy.mjs
node examples/image_playground/package-toy.mjs
node examples/typography_playground/package-toy.mjs
node examples/audio_reactive/package-toy.mjs
node examples/platformer_lab/package-toy.mjs
```

每个 zip 位于 `artifacts/<game>-toy.zip`，对应 size/hash 报告为
`artifacts/<game>-toy-package.json`。

1. 登录 B站，进入 AI创造公开赛 S2 活动页，选择 Toy/小游戏上传入口。
2. 产品名填 `Mo Creative`；作品名按本次上传填对应游戏名，例如
   `Moon Runner`、`Star Merge`、`Meteor Break` 或 `Moon Snake`。
3. 上传该游戏的 zip，不要上传仓库、`toy_source/`、`_build/` 或 Showcase
   页面源码目录。
4. 确认预览页从 zip 根目录的 `index.html` 启动，资源路径都指向包内文件。
4b. 合集包含 Typography Playground 时，确认玩家提交文本调用官方
    `checkInputSafety`，且 `rejected` / `unavailable` / `307044` 都不会显示新
    文本；实现与测试见
    [`bilibili-toy-input-safety.md`](bilibili-toy-input-safety.md)。
5. 按对应游戏测试：
   - Moon Runner：点击跳跃、二次点击冲刺、长按冲刺、暂停、重开；
   - Star Merge：方向键/滑动推动、合并、失败重开；
   - Meteor Break：拖动挡板、点击/空格发球、生命耗尽重开；
   - Moon Snake：方向键/滑动转向、吃食物、撞墙重开。
6. 在手机尺寸再预览一次，确认 16:9 canvas 不被裁切、文字可读。
7. 保存真实 Toy URL，填入视频结尾和简介；未拿到 URL 前不要写“已上传”。
8. 记录 Toy URL、上传时间、zip SHA-256 与预览截图，区分“本地包验证”
   和“B站后台预览验证”。

上传页字段可能随活动版本变化；以 B站当前页面为准。若平台对 SVG favicon
有额外限制，可移除 favicon 和 HTML 的 icon link，游戏本体不依赖它。

## 独家与发布检查

- [ ] 视频**首次公开发布在 B站**，发布时间早于其他平台任何公开副本。
- [ ] YouTube、抖音、小红书、X、itch.io 等出现同片时，按活动规则在获奖后
      删除或下架；不要用“其他平台也发了”交叉宣传。
- [ ] **源码可以继续保持开源**；源码公开不等于视频在其他平台首发。
- [ ] 四个 Toy 的发布/预览截图、zip SHA-256 与录制日期留档。
- [ ] 所有画面、字体、音乐、音效和素材有明确来源；四游戏 Toy 不加音频，
      audio visualizer 的 Web Audio 信号可由浏览器自生成，也可解码仓库内
      自生成的确定性 WAV 夹具；不加载外部音频资产，也不在运行时下载
      第三方素材。
- [ ] 不在 Toy 内伪造 LLM/模型功能；程序化 autopilot 必须如实描述。
- [ ] 只在 B站活动页上传最终 zip；保留 package 报告以复核同一构建。
- [ ] 发布前再次检查：标题、封面、Toy 入口、二维码、hashtag 指向同一产品。

## 证据边界

- `moon check`、`moon test` 与十三个 `package-toy.mjs` 通过，表示**本地代码
  和包约束已通过**。
- 本次 PR 的 CI `browser-smoke` job 在 GitHub Actions 的 Chromium 中加载
  构建后的 `_site/`，检查首页 200、无 pageerror、八个非游戏示例与五款游戏
  canvas 尺寸合理且渲染非空白。该证据只表示**网页演示在当前 CI Chromium
  中启动并渲染**，不代表 B站 Toy 上传、预览、转码或审核已通过。
- `node scripts/browser-smoke.mjs`（或 `npm run smoke`）是可复现的本地等价
  检查；`npm run smoke:screenshots` 生成 `docs/images/` 中的真实截图。
- “Toy upload verified”只能由 owner 在 B站后台上传并打开预览页后确认。
- 视频首发、独家状态和获奖后的其他平台下架，也只能由 owner 在发布当天确认。
