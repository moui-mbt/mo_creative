# Mo Creative

[![CI](https://github.com/moui-mbt/mo_creative/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/moui-mbt/mo_creative/actions/workflows/ci.yml)
[![Pages](https://github.com/moui-mbt/mo_creative/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/moui-mbt/mo_creative/actions/workflows/pages.yml)

**Mo Creative** 是一个 MoonBit 写的 creative coding kit：根包提供与具体游戏无关的
数学、几何、时间步进、确定性随机、粒子、相机和输入事件；`p5/` 提供 p5 风格的
颜色、变换、路径、文字与 sketch 生命周期。仓库里的六款游戏是 examples，不是
套件的全部，产品第一眼先展示八个**非游戏 creative 示例**：三个 p5 风格
sketch（两个生成式示例加一个四联 P5 Playground）、一个由 host 提供 RGBA 帧的
frame player、一个由浏览器
`<video>` 解码本地 WebM 的 video player、一个由浏览器解码 PNG 并在
MoonBit 中执行图片滤镜的 image playground，以及一个由浏览器 Canvas2D
`measureText` 提供字体度量、MoonBit 完成换行/对齐/行高的 typography
playground，再加一个由浏览器 Web Audio 生成信号或解码自生成 WAV 夹具并
提取 FFT 特征、MoonBit 完成平滑与状态绘制的 audio-reactive visualizer。
媒体解码、WAV 解码、音频分析、字体选择与导出留在浏览器，MoonBit 接收
RGBA 像素、音频数值特征或文本度量并用 p5 绘制/布局。

在线 Showcase：**https://moui-mbt.github.io/mo_creative/**

**文档：** [API](docs/api.md) · [安装](docs/install.md) ·
[兼容策略](docs/compatibility.md) · [贡献](CONTRIBUTING.md) ·
[路线图](docs/roadmap.md) · [发布手册](docs/release.md) ·
[host 帧与导出](docs/video.md) · [0.1.2 迁移](docs/migration-0.1.2.md) ·
[host 图片与滤镜](docs/image.md) ·
[host 文本度量与布局](docs/typography.md) ·
[host 音频特征与 ABI](docs/audio.md) ·
[host 资源加载与预算](docs/assets.md) ·
[p5 绘制层与迁移](docs/p5.md) ·
[异人棋局设计](docs/yiren-autochess.md) ·
[变更记录](CHANGELOG.md)

## Gallery

### Creative sketches / 创意示例

| Generative Orbit | Particle Type |
|---|---|
| <picture><source srcset="docs/images/generative-orbit.webp" type="image/webp" /><img src="docs/images/generative-orbit.png" alt="Generative Orbit 生成式轨道" /></picture> | <picture><source srcset="docs/images/particle-type.webp" type="image/webp" /><img src="docs/images/particle-type.png" alt="Particle Type 粒子文字" /></picture> |
| 种子驱动的 noise 轨道、HSB 色相与逐帧变换 | 指针排斥粒子文字，弹簧力重新聚合 |

| P5 Playground |
|---|
| <picture><source srcset="docs/images/p5-playground.webp" type="image/webp" /><img src="docs/images/p5-playground.png" alt="P5 Playground" /></picture> |
| 四个可切换的 p5 风格 sketch：Shapes 的指针轨迹与离屏 image/graphics 徽章、Flow 的 300 粒子流场、Bouncing Balls 的重力碰撞与指针斥力、Introduction 的 20 秒循环；浏览器只执行 Canvas2D Surface 指令 |

### Host frames / Host 帧与视频解码

| Host Frame Player | Video Player |
|---|---|
| <picture><source srcset="docs/images/frame-player.webp" type="image/webp" /><img src="docs/images/frame-player.png" alt="Host Frame Player" /></picture> | <picture><source srcset="docs/images/video-player.webp" type="image/webp" /><img src="docs/images/video-player.png" alt="Video Player" /></picture> |
| 浏览器逐帧生成 RGBA，MoonBit 用 `p5.Image` + `Surface.draw_image` 绘制；PNG / WebM 导出在浏览器 host 侧完成 | 浏览器 `<video>` 解码本地 VP9 WebM，取帧为 RGBA 后交给同一 `p5.Image` 绘制路径；支持播放、seek、loop 与导出 |

### Host images / Host 图片解码与滤镜

| Image Playground |
|---|
| <picture><source srcset="docs/images/image-playground.webp" type="image/webp" /><img src="docs/images/image-playground.png" alt="Image Playground" /></picture> |
| 浏览器 `fetch` + `createImageBitmap` 解码自生成 PNG 为 RGBA8，MoonBit `p5.Image` 执行灰度、反相、阈值与盒状模糊；支持重置与 PNG 导出 |

### Host typography / Host 文本度量与布局

| Typography Playground |
|---|
| <picture><source srcset="docs/images/typography-playground.webp" type="image/webp" /><img src="docs/images/typography-playground.png" alt="Typography Playground" /></picture> |
| 浏览器 Canvas2D `measureText` 返回真实字体度量，MoonBit 用 p5 文本 API 换行、对齐、行高与字距布局；浏览器负责系统字体栈绘制与 PNG 导出，标注 `host font metrics, no MoonBit shaping` |

### Host audio / Web Audio 特征与状态

| Audio Reactive Visualizer |
|---|
| <picture><source srcset="docs/images/audio-reactive-visualizer.webp" type="image/webp" /><img src="docs/images/audio-reactive-visualizer.png" alt="Audio Reactive Visualizer" /></picture> |
| 浏览器 Web Audio 生成 oscillator + seeded noise，或 `decodeAudioData` 解码自生成 `assets/sample.wav` 循环；`AnalyserNode` 提取 RMS、peak、频段、频谱质心与 32-bin FFT；MoonBit 只接收 0..1 数值特征，做平滑、低频瞬态检测、能量历史与 p5 绘制，不包含 MoonBit 音频解码器 |

### Playable examples / 可玩示例

| Moon Runner | Star Merge |
|---|---|
| <picture><source srcset="docs/images/moon-runner.webp" type="image/webp" /><img src="docs/images/moon-runner.png" alt="Moon Runner" /></picture> | <picture><source srcset="docs/images/star-merge.webp" type="image/webp" /><img src="docs/images/star-merge.png" alt="Star Merge" /></picture> |
| 单指月球跑酷，固定步长与种子关卡 | 4×4 星核合成，计分与重开 |

| Meteor Break | Moon Snake |
|---|---|
| <picture><source srcset="docs/images/meteor-break.webp" type="image/webp" /><img src="docs/images/meteor-break.png" alt="Meteor Break" /></picture> | <picture><source srcset="docs/images/moon-snake.webp" type="image/webp" /><img src="docs/images/moon-snake.png" alt="Moon Snake" /></picture> |
| 挡板、陨石、砖块、生命与波次 | 网格贪吃蛇，食物成长与碰撞 |

| Platformer Lab |
|---|
| <picture><source srcset="docs/images/platformer-lab.webp" type="image/webp" /><img src="docs/images/platformer-lab.png" alt="Platformer Lab" /></picture> |
| 固定 120 Hz 平台跳跃运动内核：重力、逐轴 swept AABB、coyote time、jump buffer、可变跳跃高度；示例自带金币、坠落重生与终点 |

| Yiren Autochess / 异人棋局 · 一人之下 |
|---|
| <picture><source srcset="docs/images/yiren-autochess.webp" type="image/webp" /><img src="docs/images/yiren-autochess.png" alt="Yiren Autochess 异人棋局" /></picture> |
| 水墨 + 符箓 + 炁光的 12 回合单机自走棋：买棋、合成、羁绊、法器、卦象、奇门时停、自动战斗与张之维 Boss；全部规则在 MoonBit，画面由 p5 程序化绘制 |

截图由 `npm run smoke:screenshots` 从构建后的 `_site/` 自动生成，写入
`docs/images/`，不是手工放置的封面图。Gallery 使用 WebP 优先、PNG 回退；
刷新截图后运行 `npm run images:webp` 同步 WebP siblings 与 showcase 的
640w/960w 响应式海报变体。

## 分层

- **根包 `moui-mbt/mo_creative`**：通用 creative core，只提供 `Aabb`、`Circle`、
  `Vec2`、数学/插值、`Camera`、`FixedStep`、确定性 `Rng`、
  `ParticleSystem`、`InputEvent` 与按键/指针归一化。这里没有 `Game`、
  `Player`、关卡、计分或 Moon Runner 规则。
- **`p5/`**：仓库内的 p5 风格绘制子集，覆盖颜色解析/模式、数学、路径、变换、
  surface、文本、RGBA `Image` 像素访问、sticky tint、离屏 `create_graphics`
  重放、`Sketch` 生命周期和 headless `Recorder`。
- **`sketch/`**：宿主侧通用 fixed-step `FrameClock`，不含具体游戏或 paint 代码。
- **`motion/`**：纯 fixed-tick 平台跳跃运动内核，提供重力、逐轴 swept AABB、
  coyote time、jump buffering 与可变跳跃高度；不含关卡、金币、终点、渲染或输入后端。
- **`examples/`**：三个 creative sketch（Generative Orbit、Particle Type 与
  P5 Playground）、一个 host frame player、一个浏览器
  video player、一个浏览器图片加载 + MoonBit 滤镜 playground、一个浏览器
  text metrics + MoonBit 文本布局 playground、一个浏览器 Web Audio 特征 +
  MoonBit 状态绘制 visualizer、六款可玩示例，以及各自的 Toy 宿主。
  Moon Runner 的规则在 `examples/moon_runner/game/`，p5 paint 在
  `examples/moon_runner/sketch/`。
- **`showcase/`**：GitHub Pages 静态页；构建时把十四个 Toy 复制进 `_site/`。

依赖方向是单向的：根包只依赖 MoonBit core；`p5/` 不依赖根包；
`sketch/` 与 `motion/` 依赖根包；examples 可依赖根包、`p5/`、`sketch/`
和 `motion/` 的通用部分。根包不 import `examples/`、`p5/`、`sketch/` 或 `motion/`。

## 快速开始

环境要求：

- MoonBit CLI；版本固定在 `.moonbit-toolchain`；
- Node.js 22.12+，用于 showcase、Toy 打包、Playwright smoke/axe 和本地
  静态文件服务器。

> **发布状态：** `0.1.4` 是当前版本。仓库版本号是 `0.1.4`；该发布快照包含
> 十三个入口，当前 `main` 新增《异人棋局》作为第十四个入口。annotated tag `v0.1.4` 指向发布提交，
> [GitHub Release](https://github.com/moui-mbt/mo_creative/releases/tag/v0.1.4)
> 已公开，[mooncakes](https://mooncakes.io/moui-mbt/mo_creative) 已列出
> `0.1.4` 且构建成功。`0.1.2` 是首个 GitHub 公开版本，使用 annotated tag
> `v0.1.2` 与 GitHub Release。`0.1.3` 是 2026-12-12 发布到 mooncakes 的
> 早期快照，以 Audio Reactive Visualizer 作为第十一个入口；它没有
> `v0.1.3` tag、GitHub Release、`motion/`、P5 Playground 或 Platformer Lab。
> 详见 [`docs/install.md`](docs/install.md)。

```sh
git clone https://github.com/moui-mbt/mo_creative.git
cd mo_creative
npm ci
moon version --all
moon check
```

最小通用 creative sketch（根包 + p5，headless，可直接放进 native 测试）：

```moonbit
import {
  "moui-mbt/mo_creative" @core,
  "moui-mbt/mo_creative/p5" @p5,
}

let recorder = @p5.Recorder::new()
let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
let clock = @core.FixedStep::new()
let rng = @core.Rng::new(0xB11B)
let camera = @core.Camera::new()

sketch.setup(fn(p) {
  p.background(@p5.Color::rgb(5.0, 8.0, 22.0))
  camera.shake(8.0, 0.5)
})
sketch.draw(fn(p) {
  let steps = clock.push(16.6667)
  for _ in 0..<steps {
    camera.update(clock.step_seconds())
  }
  let offset = camera.offset()
  p.background(@p5.Color::rgb(5.0, 8.0, 22.0))
  p.push()
  p.translate(480.0 + offset.x, 270.0 + offset.y)
  p.fill(@p5.Color::rgb(121.0, 230.0, 255.0))
  p.circle(rng.range(-160.0, 160.0), rng.range(-90.0, 90.0), 28.0)
  p.pop()
})

ignore(sketch.frame(0.0))
ignore(sketch.frame(16.6667))
for event in recorder.snapshot() {
  println(event)
}
```

在浏览器运行构建后的 Showcase：

```sh
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npm run serve
```

打开 `http://127.0.0.1:8080/`。页面必须通过 HTTP 加载 `app.wasm`，不能直接
用 `file://` 打开。`npm run serve` 支持 HTTP byte range，video player 的 seek
可以在本地正常工作；Python 内置 `http.server` 不支持 Range。浏览器 smoke
与截图：

```sh
npx playwright install chromium
npm run smoke
npm run smoke:screenshots
npm run links
```

`npm run smoke` 用 Playwright Chromium 检查首页、八个非游戏示例和六款可玩
示例；`npm run smoke:screenshots` 会同时刷新 README 使用的
`docs/images/*.png`。

## 版本与迁移

`0.1.2` 是首个 GitHub 公开版本，直接采用通用 creative core：根包不再是
Moon Runner 专用 API。`0.1.3` 是只发布到 mooncakes 的 audio 早期快照。
`0.1.4` 在此基础上整合 host audio 示例、通用 p5 能力迁移与
P5 Playground、可复用的平台跳跃运动内核、统一浏览器 runtime 和输入安全
修复，不改变根包的通用边界，也不删除 `0.1.3` 已公开的符号。`Game`、`Player`、
`LevelGenerator`、`ScoreState`、
`GameConfig`、`GamePhase`、`Obstacle`、`Crystal`、`Chunk`、
`ObstacleKind`、`InputCode`/`InputAction` 均不位于根包。

- Moon Runner 规则与 `Runner` 驱动：`examples/moon_runner/game`；
- Moon Runner p5 paint：`examples/moon_runner/sketch`；
- 粒子 `ParticleKind::Crystal` 改名为通用的 `ParticleKind::Glow`；
- 根包输入改为 `InputEvent`/`key_event`/`pointer_event`/`normalize_key`，
  游戏再把它映射成自己的语义动作。

完整符号映射、最小 sketch 与 Moon Runner 迁移示例见
[`docs/migration-0.1.2.md`](docs/migration-0.1.2.md)。`0.1.2` 不提供旧
pre-release 根包符号的兼容别名。版本与弃用政策见
[`docs/compatibility.md`](docs/compatibility.md)，历史变更见
[`CHANGELOG.md`](CHANGELOG.md)。

## 支持的 target

| Package | Targets |
|---|---|
| 根包、`p5/`、`sketch/` | `native`、`wasm-gc`、`wasm` |
| 八个非游戏示例核心（含 frame/video player、image playground、typography playground、audio visualizer 与 P5 Playground） | `native`、`wasm-gc`、`wasm` |
| `examples/moon_runner/game` 与 `examples/moon_runner/sketch` | `native`、`wasm-gc`、`wasm` |
| `motion/` 与 Platformer Lab 的 game/sketch | `native`、`wasm-gc`、`wasm` |
| Yiren Autochess 的 game/paint | `native`、`wasm-gc`、`wasm` |
| 其余四款游戏核心 | `native`、`wasm-gc`、`wasm` |
| `examples/browser_canvas/` 与十四个 `toy_wasm/` | `wasm-gc` |

CI 在 native 与 wasm-gc 下显式测试根包、`p5/`、`sketch/`、Moon Runner 的
game/sketch、`motion/`、Platformer Lab 的 game/sketch、其余四款游戏和八个
非游戏示例；Toy 仅做 wasm-gc 构建与打包。

## 示例

### Creative sketches

| 示例 | 内容 | p5 API |
|---|---|---|
| [`generative_orbit`](examples/generative_orbit) | 84 个粒子沿种子流场旋转，逐帧改变轨道与颜色 | `noise`、`Random`、HSB、`push/pop`、`translate/rotate` |
| [`particle_type`](examples/particle_type) | “MO” 粒子文字，指针推开、弹簧回位 | `setup/draw`、`frame`、pointer 输入、`dist`、`constrain` |
| [`p5_playground`](examples/p5_playground) | 四个可切换的 p5 sketch：Shapes、Flow、Bouncing Balls、Introduction；keyboard/按钮切换与 pointer/wheel 交互 | `create_image`、`Image::get/set/resize/tinted`、`create_graphics`、`tint/no_tint`、`ImageSource`、HSB、样条、文字、noise |
| [`frame_player`](examples/frame_player) | host 逐帧生成 RGBA，`p5.Image` 绘制；播放/暂停、速度、图案、尺寸与导出 | `Image::from_rgba`、`Sketch::image`、`Surface.draw_image` |
| [`video_player`](examples/video_player) | 浏览器 `<video>` 解码本地 VP9 WebM，取帧为 RGBA；播放/暂停、seek、loop 与导出 | `Image::from_rgba`、`Sketch::image`、`Surface.draw_image`、host frame ABI |
| [`image_playground`](examples/image_playground) | 浏览器解码自生成 PNG 为 RGBA8；滤镜选择、强度、重置与 PNG 导出 | `Image::from_rgba`、`Image::filter`/`filter_in_place`、`grayscale`、`invert`、`threshold`、`blur`、`Sketch::image` |
| [`typography_playground`](examples/typography_playground) | 浏览器 `measureText` 提供真实字体度量；文本编辑、字号、对齐、字距、行高、换行宽度与 PNG 导出；B站 Toy 内玩家提交文本经官方 `checkInputSafety` 检测 | `FontSpec`、`TextMetrics`、`Sketch::measure_text`、`Sketch::layout_text`、`Sketch::text` |
| [`audio_reactive`](examples/audio_reactive) | 浏览器 Web Audio 生成 oscillator/noise 或解码自生成 WAV 夹具并分析，上传 RMS/peak/频段/质心/32-bin FFT；MoonBit 平滑、检测低频瞬态并绘制 | `AudioFeatures`、`AudioReactiveVisualizer`、Toy audio feature ABI、p5 路径/圆/文字 |

八者都没有计分、关卡、胜负或 Moon Runner 规则。frame player 的帧由浏览器
host 生成，video player 的帧由浏览器 `<video>` 解码，image playground 的
PNG 由浏览器解码，typography playground 的字体度量由浏览器 Canvas2D
`measureText` 提供且 B站 Toy 文本提交走官方 `checkInputSafety` SDK，
audio visualizer 的音频信号与频谱由浏览器 Web Audio 生成/分析，或由浏览器
`decodeAudioData` 解码自生成 WAV 夹具循环后分析，P5 Playground 的媒体解码
同样留在 host；MoonBit 只接收 RGBA 像素、文本度量或 0..1 音频特征，执行
滤镜、简单行布局与状态映射并绘制，不包含解码器、字体解码、shaping 引擎或
MoonBit 音频解码器。各自带 Toy 入口、打包脚本和 native/wasm-gc 测试。

### Host video/frames + export / Host 视频帧与导出

`p5.Image` 现在是有真实 RGBA8 数据的像素容器。host 可以把已解码/已生成的
帧交给 MoonBit，再由 `Sketch::image` / `Surface.draw_image` 缩放、透明度与
tint 绘制；`to_rgba` 返回独立副本，`copy` 也是深拷贝，`content_digest`
提供可缓存的 64 位像素摘要。

```moonbit
let image = @p5.Image::from_rgba(width, height, rgba_bytes)
let pixel = image.get_pixel(0, 0)
image.set_pixel(1, 0, @p5.Rgba::new(pixel.r, pixel.g, pixel.b, a=128))
sketch.image(image, 0.0, 0.0, width=960.0, height=540.0)
```

本仓库仍不内置解码器。PNG 快照与 WebM 录制由浏览器 host 的
`examples/creative_canvas/export-tools.js` 使用 Canvas2D
`toBlob` / `captureStream` + `MediaRecorder` 完成。video player 则把隐藏
`<video>` 的解码结果经 Canvas2D 采样为 RGBA 帧：

```text
browser <video> decode → drawImage(video) → RGBA8 chunks → p5.Image
```

视频文件加载、codec 支持、自动播放限制与 seek 都在浏览器；MoonBit 不读取
WebM，也没有播放时钟或 codec 句柄。完整的 host 帧、图片、文本、音频与资源
加载/预算边界分别见 [`docs/video.md`](docs/video.md)、
[`docs/image.md`](docs/image.md)、[`docs/typography.md`](docs/typography.md)、
[`docs/audio.md`](docs/audio.md) 与 [`docs/assets.md`](docs/assets.md)。

### Host image + filters / Host 图片解码与滤镜

image playground 使用 `examples/creative_canvas/image-loader.js` 的
`loadImageRgba(url)`：通过 `asset-loader.js` 的共享预算加载器 `fetch` 图片
（默认 8 MiB 压缩预算，保留响应 Content-Type，错误带稳定 `code`），优先用
`createImageBitmap`、必要时回退到 `<img>` + `decode()`，再通过 Canvas2D
`getImageData` 取出 straight RGBA8。像素经 `toy_frame_begin/chunk/end`
上传，MoonBit 用 `p5.Image::from_rgba` 接收并执行 CPU 滤镜：

```moonbit
let gray = image.grayscale()
let inverted = image.invert()
let thresholded = image.threshold(0.5)
let blurred = image.blur(2.0)        // 半径 2 px，边缘 clamp
image.filter_in_place(@p5.Filter::Gray)
```

`filter` / 具名方法返回独立副本，`filter_in_place` 原地修改。灰度使用
BT.601 权重 `0.299/0.587/0.114`；阈值比较 `luma >= level * 255`；盒状模糊
对 RGBA 四通道执行可分离卷积，越界采样 clamp 到边缘像素。参数非法时抛
`ImageError::InvalidFilter`，且不会修改任何像素。MoonBit 仍然**不包含
PNG/JPEG 解码器，也不读取文件或 URL**。详见
[`docs/image.md`](docs/image.md)。

### Playable examples

| 示例 | 玩法 | 操作 |
|---|---|---|
| **Moon Runner** | 单指月球无尽跑酷，晶体连击、障碍、速度递增 | 点击 / Space 跳跃，再点或长按冲刺，P 暂停，R 重开 |
| **Star Merge** | 4×4 星核合成，计分、合并、失败重开 | 方向键 / WASD / 滑动，R 重开 |
| **Meteor Break** | 挡板、陨石、砖块、生命与波次 | 拖动 / A D 移动，点击 / Space 发球，R 重开 |
| **Moon Snake** | 网格贪吃蛇，食物成长、碰撞与重开 | 方向键 / WASD / 滑动，R 重开 |
| **Platformer Lab** | 120 Hz 平台跳跃；金币、坠落重生、终点传送门，HUD 显示 coyote / buffer 窗口 | A / D 或方向键移动，Space / W 跳跃，R 重开，触屏左右移动与中间跳跃 |
| **Yiren Autochess** | 12 回合单机自走棋；商店、合成、羁绊、法器、卦象、时停、Boss 与重开 | Enter 开始/继续，1–5 买牌，A 一键布阵，Space 迎战，Q 时停，F 速度，X 出售，H 帮助 |

六款游戏复用根包的固定步长、种子随机、AABB/圆碰撞、粒子、相机和
Canvas2D Toy 桥，但各自拥有独立的规则包；Platformer Lab 另外复用
`motion/` 的运动内核；Yiren Autochess 的 `game/` 只依赖根包，`paint/`
只消费只读状态。所有 Toy 都从 `examples/browser_canvas/runtime.js`
导入同一套 wasm 加载、Canvas2D import、rAF、生命周期清理与原始键鼠转发；
按键、指针、拖动阈值和暂停等语义留在 MoonBit。它们仍是 examples，不定义
套件的 public API。

## 架构与目录

```text
moon.mod                      MoonBit module 0.1.4
*.mbt                         根包：通用数学、几何、Camera、FixedStep、Rng、粒子、输入
p5/                           p5 风格颜色、数学、路径、surface、Sketch、Recorder
sketch/                       通用 host 侧 FrameClock
motion/                       纯 fixed-tick 平台跳跃运动内核
examples/creative_canvas/     共享浏览器导出与图片解码工具
examples/generative_orbit/    非游戏生成式轨道 sketch + Toy
examples/particle_type/       非游戏粒子文字 sketch + Toy
examples/p5_playground/       四个可切换的 p5 风格 sketch + Toy
examples/frame_player/        host 提供 RGBA 帧的播放器 + PNG/WebM 导出
examples/video_player/        host <video> 解码 WebM 的帧播放器 + PNG/WebM 导出
examples/image_playground/    host 解码 PNG + MoonBit 图片滤镜 + PNG 导出
examples/typography_playground/ host measureText + MoonBit 文本布局 + PNG 导出
examples/audio_reactive/      Web Audio FFT 特征 + MoonBit 状态与 p5 绘制
examples/browser_canvas/      共享 Canvas2D host 与浏览器 runtime.js
examples/moon_runner/game/    Moon Runner 规则、关卡、计分、输入映射、Runner
examples/moon_runner/sketch/  Moon Runner p5 paint
examples/moon_runner/toy_wasm/ Moon Runner Toy composition root
examples/star_merge/          Star Merge 规则 + Toy
examples/meteor_break/        Meteor Break 规则 + Toy
examples/moon_snake/          Moon Snake 规则 + Toy
examples/platformer_lab/      motion/ 消费示例：关卡、金币、终点、120 Hz 步进与 p5 绘制
examples/yiren_autochess/game/  异人棋局规则、经济、商店、合成、羁绊、战斗、AI、流程
examples/yiren_autochess/paint/ 异人棋局 p5 水墨绘制层
examples/yiren_autochess/toy_wasm/ 异人棋局 wasm-gc composition root
showcase/                     Pages 首页、creative sketches 与 game 入口
scripts/                      打包、Showcase 构建、Playwright smoke、截图
docs/                         迁移文档、提交文档、自动生成截图
```

## Showcase 与 Toy

<picture>
  <source srcset="docs/images/showcase.webp" type="image/webp" />
  <img src="docs/images/showcase.png" alt="Mo Creative Showcase" />
</picture>

`node scripts/build-showcase.mjs` 会先打包十四个 Toy，然后复制到：

- `_site/sketches/generative-orbit/`
- `_site/sketches/particle-type/`
- `_site/sketches/p5-playground/`
- `_site/demos/frame-player/`
- `_site/demos/video-player/`
- `_site/demos/image-playground/`
- `_site/demos/typography-playground/`
- `_site/demos/audio-reactive-visualizer/`
- `_site/games/moon-runner/`
- `_site/games/star-merge/`
- `_site/games/meteor-break/`
- `_site/games/moon-snake/`
- `_site/games/platformer-lab/`
- `_site/games/yiren-autochess/`

同时写入 `_site/games.json`，其中保留全部旧游戏入口并新增 platformer-lab；
再新增 yiren-autochess；
`sketches` 数组保留 generative-orbit、particle-type 并新增 p5-playground；
`demos` 数组保留 frame-player、video-player、image-playground、
typography-playground，再新增 audio-reactive-visualizer；原有十三个入口的
URL 保持不变。
构建脚本校验 HTML/CSS/JS 相对路径、包大小和缺失资源；浏览器 smoke 再检查真实
页面加载、canvas 尺寸、非空白像素和未捕获异常。

每个示例也可独立打包：

```sh
node examples/generative_orbit/package-toy.mjs
node examples/particle_type/package-toy.mjs
node examples/p5_playground/package-toy.mjs
node examples/frame_player/package-toy.mjs
node examples/video_player/package-toy.mjs
node examples/image_playground/package-toy.mjs
node examples/typography_playground/package-toy.mjs
node examples/audio_reactive/package-toy.mjs
node examples/moon_runner/package-toy.mjs
node examples/star_merge/package-toy.mjs
node examples/meteor_break/package-toy.mjs
node examples/moon_snake/package-toy.mjs
node examples/platformer_lab/package-toy.mjs
node examples/yiren_autochess/package-toy.mjs
```

产物位于 `artifacts/<id>-toy.zip`，并写出对应的 package JSON 报告；zip 条目
时间戳固定为 `1980-01-01 00:00:00`，重复打包会得到相同的字节与 SHA-256。

## 测试与质量门

```sh
moon fmt --check
moon check
moon doc

moon test --target native
moon test --target wasm-gc
moon test sketch --target native
moon test sketch --target wasm-gc
moon test p5 --target native
moon test p5 --target wasm-gc

moon test examples/moon_runner/game --target native
moon test examples/moon_runner/game --target wasm-gc
moon test examples/moon_runner/sketch --target native
moon test examples/moon_runner/sketch --target wasm-gc
moon test examples/star_merge/game --target native
moon test examples/star_merge/game --target wasm-gc
moon test examples/meteor_break/game --target native
moon test examples/meteor_break/game --target wasm-gc
moon test examples/moon_snake/game --target native
moon test examples/moon_snake/game --target wasm-gc
moon test examples/generative_orbit/sketch --target native
moon test examples/generative_orbit/sketch --target wasm-gc
moon test examples/particle_type/sketch --target native
moon test examples/particle_type/sketch --target wasm-gc
moon test examples/p5_playground/sketch --target native
moon test examples/p5_playground/sketch --target wasm-gc
moon test examples/frame_player/sketch --target native
moon test examples/frame_player/sketch --target wasm-gc
moon test examples/video_player/sketch --target native
moon test examples/video_player/sketch --target wasm-gc
moon test examples/image_playground/sketch --target native
moon test examples/image_playground/sketch --target wasm-gc
moon test examples/typography_playground/sketch --target native
moon test examples/typography_playground/sketch --target wasm-gc
moon test examples/audio_reactive/sketch --target native
moon test examples/audio_reactive/sketch --target wasm-gc
moon test motion --target native
moon test motion --target wasm-gc
moon test examples/platformer_lab/game --target native
moon test examples/platformer_lab/game --target wasm-gc
moon test examples/platformer_lab/sketch --target native
moon test examples/platformer_lab/sketch --target wasm-gc
moon test examples/yiren_autochess/game --target native
moon test examples/yiren_autochess/game --target wasm-gc
moon test examples/yiren_autochess/paint --target native
moon test examples/yiren_autochess/paint --target wasm-gc

npm ci
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npm run smoke
npm run perf
npm run a11y
```

根包测试覆盖几何/碰撞、数学插值、`Vec2`、`Camera`、`FixedStep`、确定性
`Rng`、粒子发射/更新/复现和输入事件归一化。`p5/` 测试覆盖颜色解析/模式与
插值、路径/变换、`Sketch` 生命周期、`Recorder` 与 `NullSurface`；Moon Runner
规则测试随 `examples/moon_runner/game` 移动，paint smoke 位于
`examples/moon_runner/sketch`。新增 soak 覆盖粒子系统的 100k 次更新、Image
的 64 MiB 边界与反复复制/导出、Recorder 的 100k 命令重置，并在 native 与
wasm-gc 下运行。image playground 还覆盖真实 host RGBA 合成帧、滤镜混合、
阈值、模糊边缘、重置与非法参数；typography 覆盖注入 metrics、显式/自动
换行、对齐、行高、字距、空文本、超长词与宽度/高度边界，不使用真实系统
字体宽度做脆弱断言。audio visualizer 覆盖 32-bin 规范化/深拷贝、平滑、
低频瞬态、pulse/energy 历史、控制 clamp、确定性 Recorder 输出与类夹具
循环频谱包络。性能与可访问性门禁的测量方法、CI 地板和已知限制见
[`docs/performance.md`](docs/performance.md) 与
[`docs/accessibility.md`](docs/accessibility.md)。

异人棋局的 12 个 game 测试覆盖商店概率/有限池、经济与连胜、合成与出售、
羁绊去重与战斗修正、固定 tick 确定性、护盾/吸血/状态/时停、AI 预算与
同 seed 复现、12 回合流程、1280×720 命中布局、一键布阵，以及 seed 424242
的确定性 Boss 胜利；paint 的 3 个测试覆盖确定性帧与 reduced-motion 静止。

CI 结构：

- `quality`：格式、`moon check`、全包 native/wasm-gc 测试、Toy 打包、Showcase；
- `browser-smoke`：Playwright Chromium 动态读取 manifest，检查首页、八个
  非游戏示例、六款游戏、frame player 的 host 标签、控件和导出能力检测，
  video player 的 `readyState`、播放推进、seek、loop 与导出控件，以及
  image playground 的 host 解码尺寸、上传帧数、滤镜切换后的像素变化与
  PNG 导出能力，typography playground 的 host `measureText` 传递、文本/
  字号/对齐变化后的画布差异、空文本状态与 PNG 导出控件，并运行
  audio visualizer 的 synthetic fallback、32-bin FFT、用户手势启用
  Web Audio、启用前懒加载 WAV 夹具、`decodeAudioData` 与循环诊断/特征、
  缓存切换、静音与恢复循环、强度/配色与暂停控件、HTTP 404/损坏 WAV 夹具
  失败与 synthetic 恢复，以及共享 `asset-loader.js` 的预算、错误码、
  Content-Length 预检、流式溢出取消与图片压缩预算；随后运行
  `npm run perf`、`npm run a11y` 与 `npm run links`，四类 JSON 报告作为
  `browser-quality-evidence` artifact 上传；
- `platform-matrix`：Ubuntu 与 macOS 跑 check、native 测试与打包；
- `windows`：Windows 上执行 `moon check` 与全部 Toy 的 wasm-gc 编译/打包，
  结果写入 job summary；native 测试由 Ubuntu/macOS 覆盖。

## 社区与支持

- [贡献指南](CONTRIBUTING.md)：开发环境、目录结构、本地检查、如何新增
  sketch/游戏/Toy，以及 PR 规则。
- [行为准则](CODE_OF_CONDUCT.md)：采用 Contributor Covenant 2.1，并给出
  可用的举报方式。
- [路线图](docs/roadmap.md)：已完成的 P0.1/P0.2/P2.1/P2.4/P3.1/P3.2/P3.3/P3.4/P3.5/P3.6/P3.7/P4.1 与后续候选方向，
  不承诺日期。
- [资源加载与预算](docs/assets.md)：浏览器 host 的图片/音频加载器、字节
  预算、稳定错误码与打包资产元数据。
- [黑客松提交说明](docs/hackathon-submission.md)：MoonBit Hackathon 2026
  当前六条验收映射、registry 事实、AI 使用说明与提交前检查。
- [性能质量门](docs/performance.md)：perf smoke、CI 阈值、本地基线与 soak
  覆盖范围。
- [可访问性说明](docs/accessibility.md)：十四个入口的 landmark、键盘路径、
  reduced-motion 行为与已知限制。
- [发布手册](docs/release.md)：0.1.4 的发布记录、验证、失败处理与回滚；
  发布动作由 owner 执行。
- [API 指南](docs/api.md)、[安装说明](docs/install.md) 和
  [兼容策略](docs/compatibility.md) 提供公开入口与版本规则。
- Bug 与功能建议请使用 GitHub issue 模板；不要在公开 issue 中粘贴敏感信息。

## Current limitations / 当前限制

- **MoonBit 内没有内置视频/图片解码器或播放器**，不能读取视频文件、
  PNG/JPEG 或调用 `decode`。video player 示例由浏览器 `<video>` 负责加载、
  codec 解码、播放时钟与 seek；MoonBit 只接收 RGBA 帧并用 p5 绘制。
- PNG/WebM 导出只在浏览器 host 侧实现；原生 target 没有编码器。WebM 依赖
  `MediaRecorder`、`canvas.captureStream` 与受支持的 MIME 类型，不支持时会
  明确报告原因。
- image playground 的 PNG/JPEG 加载与解码由浏览器 host 完成，并通过共享
  `asset-loader.js` 施加 8 MiB 压缩预算（解码后的 RGBA 另有 64 MiB 上限）；
  MoonBit 只接收 RGBA 并执行已实现的滤镜，仍没有 `loadImage` 或文件/URL
  访问。
- audio visualizer 的音频生成、`AudioContext`、FFT 与 0..1 特征提取全在
  浏览器 host；MoonBit 没有音频解码器、MoonBit 侧音频资源加载、麦克风
  处理或原生音频后端。唯一的音频文件是仓库自生成、默认不加载的确定性
  `assets/sample.wav` 夹具，由浏览器通过共享 `loadAudioBuffer`（2 MiB
  预算）`decodeAudioData` 解码；没有 CDN 或外部音源。
- **文本度量不是 MoonBit 内置能力**：typography playground 由浏览器
  Canvas2D `measureText` 提供宽度、ascent、descent 与 line gap，MoonBit
  只做简单行布局。当前不支持字体解码、复杂 shaping（Arabic/Indic 连写）、
  双向文本、字形级 kerning/ligature 或 grapheme-cluster 分段；实际绘制
  仍由宿主字体栈决定，跨浏览器/操作系统断行可能不同。玩家编辑的文本在
  B站 Toy 内提交时经官方 `checkInputSafety` 检测；非 B站 Showcase 使用
  明示的 preview 模式，不冒充平台检测已通过。
- 没有 WebGPU、后端切换或平台窗口 API；surface 由宿主提供。
- 浏览器 smoke 只覆盖 CI 中的 Chromium；macOS 覆盖 native 测试，Windows
  覆盖 `moon check` 与 wasm-gc Toy 打包，native 测试由 Ubuntu/macOS 覆盖。
- `motion/` 只处理轴对齐矩形角色与实心 tile 的固定步进运动；斜坡、单向平台、
  梯子、多角色和连续碰撞体不在当前范围内，Platformer Lab 是内核示例而不是
  完整游戏框架。
- 根包有意不提供通用游戏框架；Moon Runner 的规则是 example，不在 core public
  API 中。
- B站 Toy 上传、预览、视频首发与独占状态仍由 owner 完成，仓库不声明已完成。

五条 host 路线已落地：P2.1 的程序化 host 帧、P3.1 的浏览器 `<video>`
解码帧、P3.2 的浏览器图片解码 + MoonBit 滤镜都进入同一 `p5.Image`
路径，P3.3 的浏览器 `measureText` + MoonBit 文本布局进入 p5 文本路径，
P3.4 的 Web Audio 0..1 特征进入 MoonBit 状态与 p5 绘制路径；导出、
音频生成/分析以及自生成 WAV 夹具的浏览器 `decodeAudioData` 解码留在
浏览器；浏览器 host 的共享资源加载、字节预算与打包资产元数据由 P3.7 的
`asset-loader.js` / `asset-contract.mjs` 契约覆盖，详见
[`docs/assets.md`](docs/assets.md)。仍未实现的是 MoonBit 内的解码/编码、
字体解码与复杂 shaping、原生导出、MoonBit 侧音频解码、MoonBit 侧资源加载
与 `loadImage`。

## License

Apache-2.0。见 [`LICENSE`](LICENSE)。内置 p5 子集的来源与许可见
[`p5/THIRD_PARTY.md`](p5/THIRD_PARTY.md)。
