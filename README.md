# Mo Creative

[![CI](https://github.com/moui-mbt/mo_creative/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/moui-mbt/mo_creative/actions/workflows/ci.yml)
[![Pages](https://github.com/moui-mbt/mo_creative/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/moui-mbt/mo_creative/actions/workflows/pages.yml)

**Mo Creative** 是一个 MoonBit 写的 creative coding kit：根包提供与具体游戏无关的
数学、几何、时间步进、确定性随机、粒子、相机和输入事件；`p5/` 提供 p5 风格的
颜色、变换、路径、文字与 sketch 生命周期。仓库里的四款游戏是 examples，不是
套件的全部，产品第一眼先展示两个**非游戏 creative sketches**。

在线 Showcase：**https://moui-mbt.github.io/mo_creative/**

**文档：** [API](docs/api.md) · [安装](docs/install.md) ·
[兼容策略](docs/compatibility.md) · [贡献](CONTRIBUTING.md) ·
[路线图](docs/roadmap.md) · [发布手册](docs/release.md) ·
[0.2 迁移](docs/migration-0.2.md) · [变更记录](CHANGELOG.md)

## Gallery

### Creative sketches / 创意示例

| Generative Orbit | Particle Type |
|---|---|
| ![Generative Orbit 生成式轨道](docs/images/generative-orbit.png) | ![Particle Type 粒子文字](docs/images/particle-type.png) |
| 种子驱动的 noise 轨道、HSB 色相与逐帧变换 | 指针排斥粒子文字，弹簧力重新聚合 |

### Playable examples / 可玩示例

| Moon Runner | Star Merge |
|---|---|
| ![Moon Runner](docs/images/moon-runner.png) | ![Star Merge](docs/images/star-merge.png) |
| 单指月球跑酷，固定步长与种子关卡 | 4×4 星核合成，计分与重开 |

| Meteor Break | Moon Snake |
|---|---|
| ![Meteor Break](docs/images/meteor-break.png) | ![Moon Snake](docs/images/moon-snake.png) |
| 挡板、陨石、砖块、生命与波次 | 网格贪吃蛇，食物成长与碰撞 |

截图由 `npm run smoke:screenshots` 从构建后的 `_site/` 自动生成，写入
`docs/images/`，不是手工放置的封面图。

## 分层

- **根包 `moui-mbt/mo_creative`**：通用 creative core，只提供 `Aabb`、`Circle`、
  `Vec2`、数学/插值、`Camera`、`FixedStep`、确定性 `Rng`、
  `ParticleSystem`、`InputEvent` 与按键/指针归一化。这里没有 `Game`、
  `Player`、关卡、计分或 Moon Runner 规则。
- **`p5/`**：仓库内的 p5 风格绘制子集，覆盖颜色解析/模式、数学、路径、变换、
  surface、文本、`Image` 句柄、`Sketch` 生命周期和 headless `Recorder`。
- **`sketch/`**：宿主侧通用 fixed-step `FrameClock`，不含具体游戏或 paint 代码。
- **`examples/`**：两个 creative sketch、四款可玩示例，以及各自的 Toy 宿主。
  Moon Runner 的规则在 `examples/moon_runner/game/`，p5 paint 在
  `examples/moon_runner/sketch/`。
- **`showcase/`**：GitHub Pages 静态页；构建时把六个 Toy 复制进 `_site/`。

依赖方向是单向的：根包只依赖 MoonBit core；`p5/` 不依赖根包；
`sketch/` 依赖根包；examples 可依赖根包、`p5/` 和 `sketch/` 的通用部分。
根包不 import `examples/`、`p5/` 或 `sketch/`。

## 快速开始

环境要求：

- MoonBit CLI；版本固定在 `.moonbit-toolchain`；
- Node.js 20+，用于 showcase、Toy 打包和 Playwright smoke；
- Python 3，仅用于本地静态文件服务器。

> **发布状态：** `0.2.0` 已合入 `main`，但还没有 tag、GitHub release 或
> mooncakes 发布。当前请从本仓库或本地 workspace 使用；`moon add` 是发布后
> 命令，不能当作现在可用的安装方式。详见 [`docs/install.md`](docs/install.md)。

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
python3 -m http.server 8080 --directory _site
```

打开 `http://127.0.0.1:8080/`。页面必须通过 HTTP 加载 `app.wasm`，不能直接
用 `file://` 打开。浏览器 smoke 与截图：

```sh
npx playwright install chromium
npm run smoke
npm run smoke:screenshots
```

`npm run smoke` 用 Playwright Chromium 检查首页、两个 creative sketch 和
四款游戏示例；`npm run smoke:screenshots` 会同时刷新 README 使用的
`docs/images/*.png`。

## 版本与迁移

`0.2.0` 是 breaking release：根包从 Moon Runner 专用 API 收敛为通用 creative
core。`Game`、`Player`、`LevelGenerator`、`ScoreState`、`GameConfig`、
`GamePhase`、`Obstacle`、`Crystal`、`Chunk`、`ObstacleKind`、
`InputCode`/`InputAction` 均不再位于根包。

- Moon Runner 规则与 `Runner` 驱动：`examples/moon_runner/game`；
- Moon Runner p5 paint：`examples/moon_runner/sketch`；
- 粒子 `ParticleKind::Crystal` 改名为通用的 `ParticleKind::Glow`；
- 根包输入改为 `InputEvent`/`key_event`/`pointer_event`/`normalize_key`，
  游戏再把它映射成自己的语义动作。

完整符号映射、最小 sketch 与 Moon Runner 迁移示例见
[`docs/migration-0.2.md`](docs/migration-0.2.md)。0.2.0 不提供旧根包符号的
兼容别名。版本与弃用政策见 [`docs/compatibility.md`](docs/compatibility.md)，
历史变更见 [`CHANGELOG.md`](CHANGELOG.md)。

## 支持的 target

| Package | Targets |
|---|---|
| 根包、`p5/`、`sketch/` | `native`、`wasm-gc`、`wasm` |
| 两个 creative sketch 核心 | `native`、`wasm-gc`、`wasm` |
| `examples/moon_runner/game` 与 `examples/moon_runner/sketch` | `native`、`wasm-gc`、`wasm` |
| 其余三款游戏核心 | `native`、`wasm-gc`、`wasm` |
| `examples/toy_canvas/` 与六个 `toy_wasm/` | `wasm-gc` |

CI 在 native 与 wasm-gc 下显式测试根包、`p5/`、`sketch/`、Moon Runner 的
game/sketch、其余三款游戏和两个 creative sketch；Toy 仅做 wasm-gc 构建与打包。

## 示例

### Creative sketches

| 示例 | 内容 | p5 API |
|---|---|---|
| [`generative_orbit`](examples/generative_orbit) | 84 个粒子沿种子流场旋转，逐帧改变轨道与颜色 | `noise`、`Random`、HSB、`push/pop`、`translate/rotate` |
| [`particle_type`](examples/particle_type) | “MO” 粒子文字，指针推开、弹簧回位 | `setup/draw`、`frame`、pointer 输入、`dist`、`constrain` |

两者都没有计分、关卡、胜负或 Moon Runner 类型，只依赖 `p5`、根包通用能力与
宿主 surface。各自带 Toy 入口、打包脚本和 native/wasm-gc 测试。

### Playable examples

| 示例 | 玩法 | 操作 |
|---|---|---|
| **Moon Runner** | 单指月球无尽跑酷，晶体连击、障碍、速度递增 | 点击 / Space 跳跃，再点或长按冲刺，P 暂停，R 重开 |
| **Star Merge** | 4×4 星核合成，计分、合并、失败重开 | 方向键 / WASD / 滑动，R 重开 |
| **Meteor Break** | 挡板、陨石、砖块、生命与波次 | 拖动 / A D 移动，点击 / Space 发球，R 重开 |
| **Moon Snake** | 网格贪吃蛇，食物成长、碰撞与重开 | 方向键 / WASD / 滑动，R 重开 |

四款游戏复用根包的固定步长、种子随机、AABB/圆碰撞、粒子、相机和
Canvas2D Toy 桥，但各自拥有独立的规则包；它们仍是 examples，不定义套件的
public API。

## 架构与目录

```text
moon.mod                      MoonBit module 0.2.0
*.mbt                         根包：通用数学、几何、Camera、FixedStep、Rng、粒子、输入
p5/                           p5 风格颜色、数学、路径、surface、Sketch、Recorder
sketch/                       通用 host 侧 FrameClock
examples/creative_canvas/     两个 creative sketch 共用的 Canvas2D Toy 宿主
examples/generative_orbit/    非游戏生成式轨道 sketch + Toy
examples/particle_type/       非游戏粒子文字 sketch + Toy
examples/toy_canvas/          四款游戏共享的 Canvas2D Surface
examples/moon_runner/game/    Moon Runner 规则、关卡、计分、输入映射、Runner
examples/moon_runner/sketch/  Moon Runner p5 paint
examples/moon_runner/toy_wasm/ Moon Runner Toy composition root
examples/star_merge/          Star Merge 规则 + Toy
examples/meteor_break/        Meteor Break 规则 + Toy
examples/moon_snake/          Moon Snake 规则 + Toy
showcase/                     Pages 首页、creative sketches 与 game 入口
scripts/                      打包、Showcase 构建、Playwright smoke、截图
docs/                         迁移文档、提交文档、自动生成截图
```

## Showcase 与 Toy

![Mo Creative Showcase](docs/images/showcase.png)

`node scripts/build-showcase.mjs` 会先打包六个 Toy，然后复制到：

- `_site/sketches/generative-orbit/`
- `_site/sketches/particle-type/`
- `_site/games/moon-runner/`
- `_site/games/star-merge/`
- `_site/games/meteor-break/`
- `_site/games/moon-snake/`

同时写入 `_site/games.json`，其中保留全部旧游戏入口并包含 `sketches` 数组。
构建脚本校验 HTML/CSS/JS 相对路径、包大小和缺失资源；浏览器 smoke 再检查真实
页面加载、canvas 尺寸、非空白像素和未捕获异常。

每个示例也可独立打包：

```sh
node examples/generative_orbit/package-toy.mjs
node examples/particle_type/package-toy.mjs
node examples/moon_runner/package-toy.mjs
node examples/star_merge/package-toy.mjs
node examples/meteor_break/package-toy.mjs
node examples/moon_snake/package-toy.mjs
```

产物位于 `artifacts/<id>-toy.zip`，并写出对应的 package JSON 报告。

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

npm ci
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npm run smoke
```

根包测试覆盖几何/碰撞、数学插值、`Vec2`、`Camera`、`FixedStep`、确定性
`Rng`、粒子发射/更新/复现和输入事件归一化。`p5/` 测试覆盖颜色解析/模式与
插值、路径/变换、`Sketch` 生命周期、`Recorder` 与 `NullSurface`；Moon Runner
规则测试随 `examples/moon_runner/game` 移动，paint smoke 位于
`examples/moon_runner/sketch`。

CI 结构：

- `quality`：格式、`moon check`、全包 native/wasm-gc 测试、Toy 打包、Showcase；
- `browser-smoke`：Playwright Chromium 检查首页、两个 creative sketch、四款游戏；
- `platform-matrix`：Ubuntu 与 macOS 跑 check、native 测试与打包；
- `windows`：Windows 上执行 `moon check` 与全部 Toy 的 wasm-gc 编译/打包，
  结果写入 job summary；native 测试由 Ubuntu/macOS 覆盖。

## 社区与支持

- [贡献指南](CONTRIBUTING.md)：开发环境、目录结构、本地检查、如何新增
  sketch/游戏/Toy，以及 PR 规则。
- [行为准则](CODE_OF_CONDUCT.md)：采用 Contributor Covenant 2.1，并给出
  可用的举报方式。
- [路线图](docs/roadmap.md)：已完成的 P0.1/P0.2 与后续候选方向，不承诺日期。
- [发布手册](docs/release.md)：0.2.0 的 tag、GitHub draft release、
  mooncakes 前置条件和失败处理；正式动作由 owner 执行。
- [API 指南](docs/api.md)、[安装说明](docs/install.md) 和
  [兼容策略](docs/compatibility.md) 提供公开入口与版本规则。
- Bug 与功能建议请使用 GitHub issue 模板；不要在公开 issue 中粘贴敏感信息。

## Current limitations / 当前限制

- **没有视频解码或视频播放**；当前不支持读取视频文件、逐帧解码或播放。
- 没有音频、资源加载器或图片解码；`Image` 只有 `new` / `copy` / `width` /
  `height`，没有像素访问、过滤器或 `loadImage`。
- 没有 WebGPU、后端切换或平台窗口 API；surface 由宿主提供。
- 浏览器 smoke 只覆盖 CI 中的 Chromium；macOS 覆盖 native 测试，Windows
  覆盖 `moon check` 与 wasm-gc Toy 打包，native 测试由 Ubuntu/macOS 覆盖。
- 根包有意不提供通用游戏框架；Moon Runner 的规则是 example，不在 core public
  API 中。
- B站 Toy 上传、预览、视频首发与独占状态仍由 owner 完成，仓库不声明已完成。

未来视频路线可以是宿主解码并提供帧，再通过 `Surface.draw_image` 绘制或导出，
而不是在 MoonBit 核心内做解码器；该能力目前尚未实现。

## License

Apache-2.0。见 [`LICENSE`](LICENSE)。内置 p5 子集的来源与许可见
[`p5/THIRD_PARTY.md`](p5/THIRD_PARTY.md)。
