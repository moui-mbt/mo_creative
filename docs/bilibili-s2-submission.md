# Bilibili AI创造公开赛 S2：MoonBit Game Kit

本页是提交、录制与独占检查清单，不是平台已审核证明。当前仓库已通过本地
MoonBit 测试、wasm-gc 构建、浏览器 smoke 和 zip 约束验证；**B站 Toy 尚未
上传，B站预览页和视频也尚未验证**。上传、预览、发布和视频首发均由 owner
完成。

## 产品与版本说明

- 产品名：**MoonBit Game Kit**
- 版本：`0.1.0`（B站 S2 / Stage 2 四游戏更新）
- 开源仓库：`https://github.com/moui-mbt/moui_game`
- 在线 Showcase：`https://moui-mbt.github.io/moui_game/`
- 仓库形态：独立 MoonBit 项目，`wasm-gc` + Canvas2D，无外部运行时依赖
- 本次作品：
  - **Moon Runner**：单指月球无尽跑酷；
  - **Star Merge**：4×4 合成/2048-like 拼图；
  - **Meteor Break**：打砖块/breakout arcade；
  - **Moon Snake**：网格贪吃蛇/survival classic

四个游戏共用一套渲染无关的小引擎：固定步长、种子随机、AABB/圆碰撞、输入
映射、粒子、相机和 Canvas2D Toy 桥。每个示例都有独立核心测试、Toy 页面和
`package-toy.mjs`，可分别打包上传。

**产品/版本更新说明**：`0.1.0` 是 MoonBit Game Kit 的 B站 S2 首发版本，
包含四个可玩短局和统一 Showcase。后续更新继续沿用同一产品与合集，不因每次
补丁新建作品。

AI story 只描述**产品由 AI agents 参与开发**。Toy 内没有 LLM、生成式 AI
API、聊天或假装成模型的功能；Moon Runner 的 attract mode 是本地程序化
autopilot，应明确称为 procedural demo。

## Showcase 与 Toy 的关系

- `https://moui-mbt.github.io/moui_game/` 是 GitHub Pages **网页演示**，
  内嵌 Moon Runner 并提供另外三个游戏的入口。
- Showcase 不是 B站 Toy 上传页，也不是 Toy 的 zip 本身；它不依赖 CDN、
  后端或运行外部服务。
- 每个游戏仍是独立的 Toy：
  `artifacts/moon-runner-toy.zip`、`star-merge-toy.zip`、
  `meteor-break-toy.zip`、`moon-snake-toy.zip`。
- 在线 Showcase 可播放不代表 B站 Toy 已上传；两者必须分开记录证据。

## 标题与标签建议

标题候选：

1. `MoonBit Game Kit：四个小游戏，一拇指就能玩`
2. `我用 MoonBit 写了四个月球小游戏，浏览器直接玩`
3. `MoonBit Game Kit｜B站 S2 可玩 Toy 四连发`

简介开头建议：

> MoonBit Game Kit 是一个用 MoonBit 写的 2D 小引擎，带 Moon Runner、
> Star Merge、Meteor Break 和 Moon Snake 四个短局。浏览器打开即玩，
> 每个游戏也都能作为独立 Toy 上传。引擎与游戏由 AI agents 协作完成。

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

每个 zip 位于 `artifacts/<game>-toy.zip`，对应 size/hash 报告为
`artifacts/<game>-toy-package.json`。

1. 登录 B站，进入 AI创造公开赛 S2 活动页，选择 Toy/小游戏上传入口。
2. 产品名填 `MoonBit Game Kit`；作品名按本次上传填对应游戏名，例如
   `Moon Runner`、`Star Merge`、`Meteor Break` 或 `Moon Snake`。
3. 上传该游戏的 zip，不要上传仓库、`toy_source/`、`_build/` 或 Showcase
   页面源码目录。
4. 确认预览页从 zip 根目录的 `index.html` 启动，资源路径都指向包内文件。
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
- [ ] 所有画面、字体、音乐、音效和素材有明确来源；当前 Toy 不加音频，
      也不在运行时下载第三方素材。
- [ ] 不在 Toy 内伪造 LLM/模型功能；程序化 autopilot 必须如实描述。
- [ ] 只在 B站活动页上传最终 zip；保留 package 报告以复核同一构建。
- [ ] 发布前再次检查：标题、封面、Toy 入口、二维码、hashtag 指向同一产品。

## 证据边界

- `moon check`、`moon test` 与四个 `package-toy.mjs` 通过，表示**本地代码
  和包约束已通过**。
- GitHub Pages Showcase 在线且 Playwright smoke 通过，表示**网页演示已在
  本次 Chromium 中启动并渲染**，不代表 B站 Toy 上传、预览、转码或审核
  已通过。
- “Toy upload verified”只能由 owner 在 B站后台上传并打开预览页后确认。
- 视频首发、独家状态和获奖后的其他平台下架，也只能由 owner 在发布当天确认。
