# Mo Creative

MoonBit 写的 2D 创意编程套件：内置 p5 风格绘制层，并附带四个可直接在
浏览器试玩的短局。仓库是独立 MoonBit 项目：根包提供渲染无关的模拟与
数学核心，`p5/` 是仓库内的 p5 风格绘制子集，`sketch/` 是绘制适配层，
`examples/` 放四个游戏示例与独立 Toy 打包入口。

四个游戏既是可玩的短局，也是把绘制、固定步长、碰撞、种子关卡和输入
原语落到具体玩法的示例。

## 四个小游戏

| 游戏 | 玩法 | 操作 |
|---|---|---|
| **Moon Runner** | 单指月球无尽跑酷，晶体连击、障碍、速度递增 | 点击 / Space 跳跃，再点或长按冲刺，P 暂停，R 重开 |
| **Star Merge** | 4×4 星核合成，计分、合并、失败重开 | 方向键 / WASD / 滑动，R 重开 |
| **Meteor Break** | 挡板、陨石、砖块、生命与波次 | 拖动 / A D 移动，点击 / Space 发球，R 重开 |
| **Moon Snake** | 网格贪吃蛇，食物成长、碰撞与重开 | 方向键 / WASD / 滑动，R 重开 |

四个游戏共用固定步长、种子随机、AABB/圆碰撞、粒子、相机和
Canvas2D Toy 桥；差别只在各自的核心模拟与绘制层。

## Showcase

线上页面：**https://moui-mbt.github.io/mo_creative/**

页面内嵌 Moon Runner，并为 Star Merge、Meteor Break、Moon Snake
提供独立试玩入口。每个游戏同时保持可独立打包为 B站 Toy；showcase
本身是网页演示，不是 Toy 上传页。

本地构建与预览：

```sh
node scripts/build-showcase.mjs
python3 -m http.server 8080 --directory _site
```

打开 `http://127.0.0.1:8080/`。`_site/` 由脚本生成并已 gitignore。
构建脚本会打包全部四个 Toy、复制到 `_site/games/<id>/`、写入
`games.json`，并验证入口大小、相对路径与 50 MiB 总包限制。

## 快速开始

```moonbit nocheck
import {
  "moui-mbt/mo_creative" @game,
}

let game = @game.Game::new(config=@game.GameConfig::new(seed=0xB11B))
game.handle(@game.Press)
for _ in 0..<240 {
  game.update(1.0 / 60.0)
}
println(game.score().score())
```

API 参考见 [`README.mbt.md`](README.mbt.md)：固定步长、场景/实体、
相机/视差、输入映射、碰撞、粒子、计分与 p5 绘制层。

## 引擎边界

引擎负责模拟，不负责平台宿主：

- 固定步长与 delta 循环辅助；
- 场景实体、transform、相机与 parallax 数学；
- AABB 和圆碰撞；
- host-neutral 的 pointer/touch/keyboard 输入映射；
- 种子关卡、score/combo 与粒子；
- headless p5 `Recorder` 测试路径。

引擎根包只依赖 MoonBit 标准数学。p5 风格绘制子集已内置为仓库里的
`p5/` 子包（`moui-mbt/mo_creative/p5`）；`sketch/`、共享 Canvas2D
Toy 桥 `examples/toy_canvas/` 和每个 Toy 的 composition root 都从
该子包导入。仓库是自包含的独立 MoonBit 项目，没有外部 MoUI-family
依赖，也没有 ECS、编辑器、音频管线、后端、WebGPU 要求、网络 API 或
平台包。

## 测试

```sh
moon check
moon test --target native
moon test --target wasm-gc
moon test sketch --target native
moon test sketch --target wasm-gc

moon test examples/star_merge/game --target native
moon test examples/star_merge/game --target wasm-gc
moon test examples/meteor_break/game --target native
moon test examples/meteor_break/game --target wasm-gc
moon test examples/moon_snake/game --target native
moon test examples/moon_snake/game --target wasm-gc
```

核心测试覆盖碰撞、状态迁移、输入映射、score/combo、种子生成和
多帧 headless smoke。Toy 的 `toy_wasm` 是 foreign library，由打包
步骤做 wasm-gc release 构建与浏览器 smoke。

## 打包 Toy

每个示例都有自己的打包脚本：

```sh
node examples/moon_runner/package-toy.mjs
node examples/star_merge/package-toy.mjs
node examples/meteor_break/package-toy.mjs
node examples/moon_snake/package-toy.mjs
```

产物位于 `artifacts/<game>-toy.zip`，同时写出
`artifacts/<game>-toy-package.json`。每个 zip 的 `index.html` 在根目录，
资源全部使用 `./` 相对路径，只包含 HTML、CSS、JS、SVG favicon 和
`app.wasm`。

本地试玩一个 Toy：

```sh
cd artifacts/star-merge-toy
python3 -m http.server 8080
```

打开 `http://127.0.0.1:8080/`。B站 Toy 上传与视频录制仍由 owner
完成；此仓库不声明 Toy 已上传或视频已验证。提交说明、分镜与独占
检查见 [`docs/bilibili-s2-submission.md`](docs/bilibili-s2-submission.md)。

## 目录

```text
*.mbt                 引擎
p5/                    仓库内 p5 风格绘制子集
sketch/               p5 绘制与 headless 驱动
examples/moon_runner/ Moon Runner 核心 + Toy
examples/star_merge/  Star Merge 核心 + Toy
examples/meteor_break/ Meteor Break 核心 + Toy
examples/moon_snake/  Moon Snake 核心 + Toy
showcase/             GitHub Pages 静态页
scripts/              build-showcase.mjs 与 Toy 打包公共库
```

## License

Apache-2.0。见 `LICENSE`。内置 p5 子集的来源与许可见
`p5/THIRD_PARTY.md`。
