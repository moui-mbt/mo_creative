# Mo Creative

**Mo Creative** 是一个 MoonBit 写的 creative coding kit：内置 p5 风格绘制层、
确定性随机、变换栈、路径/颜色/文字原语与 sketch 生命周期。仓库里的四款游戏是
可玩示例之一，不是产品全部；第一眼先看到的是两个**非游戏 creative sketches**。

在线 Showcase：**https://moui-mbt.github.io/mo_creative/**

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

## 这是什么

- `p5/`：仓库内的 p5 风格绘制子集，覆盖颜色解析/模式、数学、路径、变换、
  surface、文本、`Image` 句柄、`Sketch` 生命周期和 headless `Recorder`。
- `sketch/`：Moon Runner 的 p5 绘制适配层，同时提供 fixed-step `Runner` 驱动。
- 根包：渲染无关的数学、固定步长、碰撞、种子关卡、计分与粒子核心。
- `examples/`：两个非游戏 creative sketch、四款可玩示例，以及共享 Canvas2D
  Toy 宿主。
- `showcase/`：GitHub Pages 静态页；构建时把六个 Toy 复制进 `_site/`。

## 快速开始

环境要求：

- MoonBit CLI；版本固定在 `.moonbit-toolchain`；
- Node.js 20+，用于 showcase、Toy 打包和 Playwright smoke；
- Python 3，仅用于本地静态文件服务器。

```sh
git clone https://github.com/moui-mbt/mo_creative.git
cd mo_creative
npm ci
moon version --all
moon check
```

最小 p5 sketch（headless，可直接在 native 测试中运行）：

```moonbit nocheck
import {
  "moui-mbt/mo_creative/p5" @p5,
}

let recorder = @p5.Recorder::new()
let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
sketch.noise_seed(0xB11B)
sketch.setup(fn(p) {
  p.background(@p5.Color::rgb(5.0, 8.0, 22.0))
})
sketch.draw(fn(p) {
  p.translate(480.0, 270.0)
  p.rotate(p.millis() / 1000.0)
  p.fill(@p5.Color::rgb(121.0, 230.0, 255.0))
  p.circle(0.0, 0.0, 120.0)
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

## 支持的 target

| Package | Targets |
|---|---|
| 根包、`p5/`、`sketch/` | `native`、`wasm-gc`、`wasm` |
| 两个 creative sketch 核心 | `native`、`wasm-gc`、`wasm` |
| 四款游戏核心 | `native`、`wasm-gc`、`wasm` |
| `examples/toy_canvas/` 与六个 `toy_wasm/` | `wasm-gc` |

CI 在 native 与 wasm-gc 下显式测试根包、`sketch/`、`p5/`、两个 creative
sketch 和四款游戏核心，Toy 仅做 wasm-gc 构建与打包。

## 示例

### Creative sketches

| 示例 | 内容 | p5 API |
|---|---|---|
| [`generative_orbit`](examples/generative_orbit) | 84 个粒子沿种子流场旋转，逐帧改变轨道与颜色 | `noise`、`Random`、HSB、`push/pop`、`translate/rotate` |
| [`particle_type`](examples/particle_type) | “MO” 粒子文字，指针推开、弹簧回位 | `setup/draw`、`frame`、pointer 输入、`dist`、`constrain` |

两者都没有计分、关卡、胜负或 Moon Runner 类型，只依赖 `p5` 与通用数学/绘制
API。各自带 Toy 入口、打包脚本和 native/wasm-gc 测试。

### Playable examples

| 示例 | 玩法 | 操作 |
|---|---|---|
| **Moon Runner** | 单指月球无尽跑酷，晶体连击、障碍、速度递增 | 点击 / Space 跳跃，再点或长按冲刺，P 暂停，R 重开 |
| **Star Merge** | 4×4 星核合成，计分、合并、失败重开 | 方向键 / WASD / 滑动，R 重开 |
| **Meteor Break** | 挡板、陨石、砖块、生命与波次 | 拖动 / A D 移动，点击 / Space 发球，R 重开 |
| **Moon Snake** | 网格贪吃蛇，食物成长、碰撞与重开 | 方向键 / WASD / 滑动，R 重开 |

四款游戏共用固定步长、种子随机、AABB/圆碰撞、粒子和 Canvas2D Toy 桥；
它们展示绘制层的能力，但仍是示例层，不定义套件的产品身份。

## 架构与目录

```text
p5/                         p5 风格颜色、数学、路径、surface、Sketch、Recorder
sketch/                     Moon Runner 的 p5 paint 层与 fixed-step Runner
*.mbt                       根包：数学、碰撞、关卡、计分、粒子、相机
examples/creative_canvas/   两个 creative sketch 共用的 Canvas2D Toy 宿主
examples/generative_orbit/  非游戏生成式轨道 sketch + Toy
examples/particle_type/     非游戏粒子文字 sketch + Toy
examples/toy_canvas/        四款游戏共享的 Canvas2D Surface
examples/moon_runner/       Moon Runner 示例 + Toy
examples/star_merge/        Star Merge 示例 + Toy
examples/meteor_break/      Meteor Break 示例 + Toy
examples/moon_snake/        Moon Snake 示例 + Toy
showcase/                   Pages 首页、creative sketches 与 game 入口
scripts/                    打包、Showcase 构建、Playwright smoke、截图
docs/                       提交文档、自动生成截图
```

依赖方向是单向的：`p5` 不依赖根包；根包不依赖具体 renderer；`sketch/` 与
Toy composition root 才把模拟、p5 和宿主接起来。

## Showcase 与 Toy

![Mo Creative Showcase](docs/images/showcase.png)

`node scripts/build-showcase.mjs` 会先打包六个 Toy，然后复制到：

- `_site/sketches/generative-orbit/`
- `_site/sketches/particle-type/`
- `_site/games/moon-runner/`
- `_site/games/star-merge/`
- `_site/games/meteor-break/`
- `_site/games/moon-snake/`

同时写入 `_site/games.json`，其中保留全部旧游戏入口并新增 `sketches` 数组。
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

moon test --target native
moon test --target wasm-gc
moon test sketch --target native
moon test sketch --target wasm-gc
moon test p5 --target native
moon test p5 --target wasm-gc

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

`p5/` 测试覆盖颜色解析/模式与插值、`map/lerp/constrain`/角度数学、路径命令与
bounds、变换栈与矩阵、`Sketch` 生命周期/输入/帧计数、`Recorder` 日志和
`NullSurface` 回退。CI 结构：

- `quality`：格式、`moon check`、全包 native/wasm-gc 测试、Toy 打包、Showcase；
- `browser-smoke`：Playwright Chromium 检查首页、两个 creative sketch、四款游戏；
- `platform-matrix`：Ubuntu 与 macOS 跑 check、native 测试与打包；
- `windows`：Windows 上执行 `moon check` 与全部 Toy 的 wasm-gc 编译/打包，
  结果写入 job summary；native 测试由 Ubuntu/macOS 覆盖。

## Current limitations / 当前限制

- **没有视频解码或视频播放**；当前不支持读取视频文件、逐帧解码或播放。
- 没有音频、资源加载器或图片解码；`Image` 只有 `new` / `copy` / `width` /
  `height`，没有像素访问、过滤器或 `loadImage`。
- 没有 WebGPU、后端切换或平台窗口 API；surface 由宿主提供。
- 浏览器 smoke 只覆盖 CI 中的 Chromium；macOS 覆盖 native 测试，Windows
  覆盖 `moon check` 与 wasm-gc Toy 打包，native 测试由 Ubuntu/macOS 覆盖。
- B站 Toy 上传、预览、视频首发与独占状态仍由 owner 完成，仓库不声明已完成。
- 根包仍保留四款游戏共用的 `Game` API；把根包进一步去 Moon Runner 化不在
  本阶段范围。

未来视频路线可以是宿主解码并提供帧，再通过 `Surface.draw_image` 绘制或导出，
而不是在 MoonBit 核心内做解码器；该能力目前尚未实现。

## License

Apache-2.0。见 [`LICENSE`](LICENSE)。内置 p5 子集的来源与许可见
[`p5/THIRD_PARTY.md`](p5/THIRD_PARTY.md)。
