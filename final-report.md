# Mo Creative 全量审计与 P0/P1 优化报告

- 仓库：`moui-mbt/mo_creative`
- 审计基线：`origin/main` = `0a818d15d706bf441411922a2884550d04c05ed2`
  （`perf: eliminate hot-path allocations in particles and p5 images (#15)`）
- 工作分支：`wzzc-dev/mo-creative-audit-p0-p1`
- 审计与验证日期：2026-12-13
- 环境：Linux `x86_64`，MoonBit `0.1.20261126`，`moonc v1.0.0-rc1+3c0520448`，
  Node.js `v26.13.0`，npm `11.20.0`，Playwright `1.66.0`（本地 headless Chromium）
- 说明：本报告把“实际运行/测量得到的事实”和“建议”分开写。没有运行的 profile
  或内存测量不会作为改进结论使用。

## 1. 现有架构评估

### 1.1 包与依赖方向

| 包/目录 | 责任 | 实际依赖 |
| --- | --- | --- |
| 根 `moui-mbt/mo_creative` | 数学、几何、时间步进、RNG、粒子、相机、输入归一化 | 仅 MoonBit core `math`；测试使用 core `bench` |
| `p5/` | p5 风格颜色、路径、变换、Surface、Image、文本布局、Sketch、Recorder、离屏 Graphics | 仅 MoonBit core `math`；不依赖根包 |
| `sketch/` | host-facing `FrameClock` | 根包 `FixedStep` |
| `motion/` | 固定 tick 平台跳跃运动内核 | 根包 |
| `examples/toy_canvas/` | 共享 Canvas2D `Surface` host adapter | `p5/` |
| `examples/*/game`、`examples/*/sketch` | 游戏规则、创意 sketch、p5 绘制 | 根包、`p5/`、`sketch/`、`motion/` |
| `examples/*/toy_wasm` | wasm-gc Toy 组合根，调用 host extern | 对应 game/sketch；大多数还依赖 `toy_canvas` |
| `showcase/`、`scripts/` | 静态展示页、Toy 打包、浏览器 smoke/perf/a11y | Node 工具链 |

依赖方向总体是单向的：

```text
moonbitlang/core
      |
      +--> root (creative core)
      |       |
      |       +--> sketch/FrameClock
      |       +--> motion/
      |       +--> examples/*/game|sketch
      |
      +--> p5/  (independent of root)
               |
               +--> examples/toy_canvas
               +--> examples/*/sketch

examples/*/toy_wasm --> game/sketch + p5 + (usually) toy_canvas
scripts/ + showcase/ --> package all 13 Toys --> _site
```

根包没有 import `examples/`、`p5/`、`sketch/` 或 `motion/`，媒体解码、Web Audio、
文件访问和 Canvas2D 绘制留在 `examples/creative_canvas/`、各 Toy host 和浏览器
运行时。这一边界是成熟的，本次没有改变模块依赖方向。

### 1.2 数据流与 host 边界

创意示例的主路径是：

```text
browser fetch/decode/createImageBitmap/Web Audio/measureText
  -> 归一化的 RGBA、FFT 数值或文本度量
  -> wasm-gc Toy ABI / p5.Image / p5.layout_text
  -> MoonBit 规则、滤镜、布局或 p5 Sketch
  -> ToyCanvasSurface / Runtime canvasImports
  -> Canvas2D 绘制与浏览器导出
```

游戏示例的主路径是：

```text
pointer/keyboard event
  -> examples/creative_canvas/runtime.js 或各 Toy JS
  -> toy_pointer_* / toy_tick
  -> examples/*/game + sketch
  -> p5 Surface 指令
  -> Canvas2D
```

共享 Canvas2D ABI 使用 `moon_game_canvas` import module；图像上传以 32 字节为
一个 chunk，每个 chunk 携带 8 个小端 32 位字。`Image::to_rgba` 产生 RGBA8，
MoonBit host 将字节打包为 words，JS 端写入 `ImageData`，再由 `draw_image`
缩放到 canvas。`toy_canvas/host.mbt` 与 `examples/creative_canvas/runtime.js`
是这条路径的主要适配层。

Moon Runner 是例外：`examples/moon_runner/toy_wasm/host.mbt` 保留了另一份
Canvas2D host，使用历史 import module 名 `moon_runner_canvas`，因此没有复用
`examples/toy_canvas/`。这是当前架构最明显的重复实现，详见 P2 发现。

### 1.3 Toy ABI、资源与打包流

- 13 个 Toy 由 `scripts/package-all-toys.mjs` 逐个调用各自的
  `package-toy.mjs`；包内是 `index.html`、样式、`toy.js`、可选 runtime/asset
  以及 `app.wasm`。
- `scripts/package-toy-lib.mjs` 校验 zip 根目录的 `index.html`、相对资源路径、
  无 iframe/外链/`node_modules`/source map、扩展名白名单、index 小于 1 MiB、
  unpacked/zip 小于 50 MiB，并生成 package report 与 SHA-256。
- `scripts/build-showcase.mjs` 把 13 个已打包 Toy 复制到 `_site/`，生成
  `games.json` 与构建报告；`npm run serve` 提供支持 Range 的本地 HTTP。
- 本次没有改动 Toy manifest、showcase URL、打包入口或 13 个入口名称。
- `npm run smoke`、`npm run perf`、`npm run a11y` 都以这 13 个入口为对象。

### 1.4 生命周期与浏览器边界

共享 `runtime.js` 的启动顺序是：读取 canvas 配置 -> 绑定 pointer/keyboard/
resize 事件 -> fetch `app.wasm` -> `WebAssembly.instantiate` -> `_start` ->
ready hooks -> 首帧。`requestAnimationFrame` 循环在 `toy_tick` 中推进；
`prefers-reduced-motion` 会初始化为暂停，播放/暂停按钮可以恢复。DPR 在
resize 时重新配置，最大 DPR 为 2。

视频和 host frame player 有各自的 `pagehide` 清理（暂停视频、取消
`requestVideoFrameCallback`/fallback rAF、释放 WebM recorder）。共享
`runtime.js` 和五个游戏的 `toy_source/toy.js` 没有保存 rAF id，也没有
`pagehide`/`visibilitychange` teardown；详见 P2/P3 发现。页面真正卸载时浏览器
会销毁上下文，因此这里没有被测量到的持续泄漏，但不能在 iframe 复用或测试
teardown 中主动停止循环。

总体评价：项目分层、host 边界、Toy 自包含打包和质量门禁是成熟的；根包仍然
轻量，浏览器媒体能力没有被搬入根包。主要结构债是 Moon Runner 的重复 host、
共享运行时的生命周期清理不完整，以及若干文档与实现漂移（本次已修复其中
两项）。没有发现需要重写架构的 P0 问题。

## 2. 优先级发现（P0-P3）

### P0

没有发现可复现的 P0（数据损坏、崩溃、安全问题或全站不可用）问题。以下最优
先级为 P1。

### P1-1：FixedStep 对非有限配置、非有限 delta 和极端值的污染

- 位置/函数：`fixed_step.mbt:15-69`，`FixedStep::new`、`FixedStep::push`。
- 原因：原实现直接对 `steps_per_second` 做 `max(1.0)`，NaN 会继续传播；
  `+Infinity` delta 进入 `floor().to_int()` 前没有上限保护；累加器变成
  Infinity 后无法恢复，极端有限值还可能触发整数转换溢出。
- 实际影响：host 偶发 NaN/Infinity 时间戳会让 `step_seconds` 或 accumulator
  永久失效；同一帧可能得到垃圾步数，后续动画/物理不再推进。
- 修复（本次已完成）：非有限 rate/frame cap 回退到 60 Hz/100 ms；NaN 和负
  delta 忽略；`+Infinity` 只累计一个被 clamp 的 frame；累加器非有限时重置
  为 0 并返回 0；先用 `max_steps.to_double()` 比较再做 `to_int()`，避免整数
  溢出。
- 风险：低。只改变无效/未定义输入；有限且正常的输入路径保持原有语义。
- 验证：`core_test.mbt:96`、`core_test.mbt:120`；native 与 wasm-gc 均通过。

### P1-2：FrameClock 保存 NaN 时间戳会永久停止时钟

- 位置/函数：`sketch/clock.mbt:34-45`，`FrameClock::advance`。
- 原因：原实现无条件把 `now_ms` 写入 `last_ms`；第一次遇到 NaN 后，
  后续 `now_ms - last_ms` 永远是 NaN，虽然 `FixedStep` 会忽略 NaN，
  但时钟无法自行恢复。
- 实际影响：host 一次异常时间戳就能让 sketch 的 fixed-step advance 永久
  返回 0；这是一个被 `FixedStep` 防护遗漏的边界。
- 修复（本次已完成）：`advance` 对非有限 `now_ms` 直接返回 0，不启动、不
  计数、不覆盖 `last_ms`；之后的合法时间戳仍可正常建立 origin。
- 风险：低。只忽略不可能代表真实时间的 host 输入。
- 验证：`sketch/clock_test.mbt:20`；`sketch` 包 native/wasm-gc 均 2/2。

### P1-3：ParticleSystem 被 NaN/Infinity 污染后无法恢复

- 位置/函数：`particles.mbt:36-140`，`ParticleSystem::emit`、
  `ParticleSystem::update`、`particle_is_finite`。
- 原因：原实现把 `x/y/speed/size/life` 原样写入池，NaN delta 会让
  `life = life - NaN`，之后粒子永远不满足 `life <= 0` 的清除条件；NaN
  坐标也会长期留在池中。
- 实际影响：一次异常输入会让活粒子数量持续增长、粒子不可见但永远不回收；
  `live_count` 与实际可绘制状态不一致，长时间运行会累积无效记录。
- 修复（本次已完成）：emit 对非有限坐标、speed、size、life 使用有限默认值；
  update 忽略 NaN，`+Infinity` 直接清空池；in-place compaction 在写回前丢弃
  非有限记录；极大有限 delta 通过生命值自然过期。
- 风险：低到中。无效输入语义被明确化；正常粒子的确定性序列由同一 RNG
  顺序产生，现有 seeded regression test 继续通过。
- 验证：`core_test.mbt:200`、`:233`、`:241`；根包 native/wasm-gc 均通过。

### P1-4：640×360 image-playground 每帧重复分配并上传完整 RGBA

- 位置/函数：`examples/toy_canvas/host.mbt:443-499`（`draw_image`、
  `rgba_word`/`rgba_word_or_zero`）与
  `examples/creative_canvas/runtime.js:293-404`（`begin_image`、
  `image_chunk`、`end_image`）。
- 原因：旧 host 每帧调用 `image.to_rgba()` 得到完整 RGBA，再发起 28,800 次
  `image_chunk`；每次 chunk 分配一个 8 元素 JS 数组和一个新 `DataView`；
  `begin_image` 每帧新建 `ImageData`。这是端到端 `image-playground` 的主要
  host 开销。
- 实际影响（测量事实）：本地 640×360 Image Playground 三次 `npm run perf`
  的 before 中位数为 30.00 FPS（27.48/30.51/30.00），after 中位数为
  36.55 FPS（32.58/36.81/36.55），中位数 +21.8%。p95 没有实质改善
  （50.0 ms -> 49.9 ms）；120 帧 JS heap growth 没有下降（16,360 B）。
  后续 full-gate 单次运行测得 32.29 FPS，仍高于所有 before run，但说明
  run-to-run 波动明显。以上不是跨设备承诺。
- 修复（本次已完成）：JS 复用同尺寸 `ImageData` 并在复用前 `.fill(0)` 保持
  “空白透明”语义；缓存一个 `DataView`；完整 chunk 直接写 8 个 word，
  只有末尾 partial chunk 才分配临时数组；MoonBit 对完整 32 字节 chunk
  直接打包，只有 partial chunk 使用零填充 helper。ABI 仍是 32 字节/chunk，
  没有新增 import、manifest 或 URL。
- 风险：中。JS `begin_image` 对非法尺寸从旧的 `Math.max(1, ...)` 宽松处理
  改为返回 0（fail-closed）；正常 `p5.Image` 都是正尺寸，当前 showcase
  不发送非法尺寸。需要关注其他 Toy host 是否依赖旧 clamp 行为。
- 验证：`npm run smoke`、`npm run perf` 13/13 通过；测量日志在
  `/tmp/baseline-perf*.log` 与 `/tmp/perf-final-after-run*.json`。

### P1-5：文本 word-wrap 的候选字符串重建/整体重测量呈超线性（已确认，未在本批修改）

- 位置/函数：`p5/text_layout.mbt:101-160`（`split_chars_by_width`、
  `wrap_char_line`）与 `:166-234`（`wrap_word_line`）。
- 原因：每加一个字符/单词都用
  `current.to_string() + ch.to_string()` 或
  `current + pending_spaces + text` 重建候选，再对完整候选调用
  `measure(candidate)`；接近满宽的长词序列会反复重建并整体测量。
- 实际影响（测量事实）：新的永久 native 基准
  `p5/text_layout_bench_test.mbt` 三次运行中位数：
  900 个 near-full-width words = 5.20 ms，1800 个 = 19.60 ms，
  输入翻倍耗时约 3.77×；char-wrap 的 900/1800/3600 字符分别约
  158.70/308.05/611.24 µs，接近线性。
- 修复建议（未选入本批）：先保留现有逐字符/逐词输出语义，再评估
  shaping-preserving incremental measurement；只有在宿主 measurer 可证明
  可加（或能安全缓存 kerning/ligature 结果）时才做增量宽度缓存。不能只
  用 `measure(prefix) + measure(suffix)` 替代，因为 Canvas2D `measureText`
  可能包含 kerning 和 ligature。
- 风险：高。若直接改布局算法，可能改变 typography playground 的换行、
  对齐和像素输出。
- 验证：`moon bench --target native --release p5/text_layout_bench_test.mbt`；
  现有 `p5/text_layout_test.mbt` 全部通过；优化时必须增加逐字符/逐词
  golden 对照与 benchmark。

### P2-1：RecordingSurface 每个 image op 复制完整图片

- 位置/函数：`p5/graphics.mbt:172-183`，`RecordingSurface::draw_image`。
- 原因：`self.push_op(DrawImage(image.copy(), ...))` 在每次录制时复制整张
  RGBA；录制日志长期保留这份副本。
- 实际影响：对每帧向 `create_graphics` 离屏录制图片的调用，会产生完整的
  像素复制和长期日志增长。当前 showcase 的 P5 Playground badge 只录制
  vector ops，没有触发图片复制，因此本次没有把它当作已测量的性能收益。
- 修复建议：在 `RecordingSurface` 生命周期内共享不可变 image 引用，或
  使用 copy-on-write/显式 release；需要同时定义 replay 期间源图被修改的
  合同。
- 风险：中。会触及 `Graphics`/replay 的所有权语义和现有测试。
- 验证：增加“同一 image 多次 draw_image 的分配/内存”测试与
  `p5/image_bench_test.mbt` 相邻的内存测量；不能只用墙钟阈值。

### P2-2：Moon Runner 保留第二份完整 Canvas2D host

- 位置/函数：`examples/moon_runner/toy_wasm/host.mbt:1-645`，对照
  `examples/toy_canvas/host.mbt` 的同名 `ToyCanvasSurface` 实现。
- 原因：两份 host 只有 import module 名不同（`moon_runner_canvas` vs
  `moon_game_canvas`）以及注释/本批 chunk 优化不同；Moon Runner 没有
  import `examples/toy_canvas`。
- 实际影响：任何 host ABI/性能修复都要在两处同步；本批的 MoonBit chunk
  打包优化没有覆盖这份副本。Moon Runner 当前没有 image draw_image 调用，
  所以没有可测量的端到端收益，未在本批重构。
- 修复建议：下一次 host 变更时把 Moon Runner JS 的 import 名迁移到
  `moon_game_canvas`，删除重复 host，复用 `examples/toy_canvas`；需要
  同步更新 `toy_source/toy.js` 和 Toy 打包验证。
- 风险：中。直接触碰 Toy ABI/组合根，需重新打包并跑 13 入口 smoke。
- 验证：`diff` 两文件、`node scripts/package-all-toys.mjs`、`npm run smoke`。

### P2-3：共享运行时和游戏 Toy 的 rAF/事件生命周期清理不完整

- 位置/函数：`examples/creative_canvas/runtime.js:68-82`（`startFrameLoop`）、
  `:579-639`（事件绑定）、`:667-675`（resize/boot）；游戏
  `examples/*/toy_source/toy.js` 中对应循环（例如
  `examples/moon_runner/toy_source/toy.js:561-563`）。
- 原因：`requestAnimationFrame` 的返回值没有保存，页面没有
  `pagehide`/`visibilitychange` 时取消循环；pointer/keyboard/resize 监听器
  也没有对应的 teardown/AbortController。
- 实际影响：正常页面卸载由浏览器销毁上下文，故没有测得持续内存增长；
  但 iframe 复用、嵌入宿主切换或 Playwright teardown 无法主动停止循环，
  可能多执行回调并保留闭包引用。视频/Frame Player 已有 pagehide 清理
  （`examples/video_player/toy_source/toy.js:489-498`、
  `examples/frame_player/toy_source/toy.js:320-322`），共享 runtime 没有。
- 修复建议：保存 rAF id，`pagehide` 时 cancel；使用一个
  `AbortController` 统一绑定/移除输入和 resize 监听；暂停时保留“恢复”
  语义，避免破坏 reduced-motion。
- 风险：低。不会改变可见绘制，但需测试暂停/恢复、iframe 卸载和 resize。
- 验证：Playwright 触发 `pagehide` 后断言不再调用 `toy_tick`；现有
  smoke/a11y 继续通过。

### P2-4：浏览器 ABI 边界缺少直接负向测试

- 位置/函数：`examples/creative_canvas/runtime.js:293-334` 的整数/64 MiB
  校验、`:337-364` 的越界 chunk 校验，以及 `examples/toy_canvas/host.mbt`
  的 partial chunk 零填充。
- 原因：当前验证主要靠 13 个入口的 smoke/perf；没有针对
  `begin_image(0, ...)`、非整数尺寸、超大 byte length、越界 chunk 和
  最终 partial chunk 的直接浏览器断言。
- 实际影响：未来修改 ABI 或 host 时，可能静默破坏 fail-closed 行为；
  本批已经加入代码校验，但没有新增独立 JS 测试框架。
- 修复建议：在现有 Playwright smoke harness 中增加一个小的 host ABI
  负向场景页面或 hook，不另建测试系统。
- 风险：低。只增加测试。
- 验证：浏览器测试中直接断言返回 0/no-op，并确认正常 640×360 上传像素
  不变。

### P3-1：Aabb 对 NaN/负尺寸没有显式合同

- 位置/函数：`collision.mbt:44-49`，`Aabb::overlaps`；构造器
  `collision.mbt:12-18`。
- 原因：`Aabb::new` 不规范化 width/height；`overlaps` 直接使用
  `x/right/y/bottom` 比较。NaN 比较恒为 false，负尺寸会得到反向边界。
- 实际影响：当前示例没有传入 NaN/负尺寸，因此没有测到用户可见回归；
  但调用者可能得到静默 false negative，且合同未在 API 文档中说明。
- 修复建议：明确“尺寸必须非负有限”并在构造时 clamp/拒绝，或提供
  `normalized()` 和 NaN-safe overlap；改公共语义前先加测试。
- 风险：低到中。会改变边界输入行为，需兼容性说明。
- 验证：增加 `aabb` 的 NaN、负宽高、零尺寸、接触边测试（native/wasm-gc）。

### P3-2：ParticleSystem 暴露可变内部数组

- 位置/函数：`particles.mbt:36-38`，`ParticleSystem::particles`。
- 原因：返回 `self.particles`，调用者可以 append、清空或改写任意 particle，
  绕过 RNG/pool 生命周期；新增的 `particle_is_finite` 只能在下一次 update
  清理，不能阻止外部写入。
- 实际影响：没有内存安全问题；当前测试正利用它注入 NaN 做回归。长期看
  容易让“活粒子池”不变量被外部代码破坏。
- 修复建议：未来提供只读 view/iterator 或显式 `particles_copy`，同时保留
  迁移期的 `particles`。
- 风险：中。会触及公共 API；本批不选。
- 验证：现有 seeded/compaction 测试；新增外部修改隔离测试。

### P3-3：极端有限 `max_frame_ms` 会保留巨大累计时间

- 位置/函数：`fixed_step.mbt:27-36`、`:54-68`。
- 原因：本批选择把非有限 cap 回退到 100 ms，但对有限 cap 只做
  `max(0.0)`；例如 `max_frame_ms = 1e12` 时，`push` 会正确限制为
  `max_steps` 步，却保留接近 1e12 ms 的 backlog。
- 实际影响：这是病态 host 配置下的行为；正常配置（100 ms）不会出现。
  当前测试明确断言累加器有限，不把它当性能收益或正常语义。
- 修复建议：为 `max_frame_ms` 增加合理上限或文档化“大 cap 只用于特殊
  host”的合同；若改变需同步 API/兼容性说明。
- 风险：中。会改变有意的超大 cap 场景。
- 验证：保留现有 huge-cap 测试，增加合理上限/backlog drain 测试。

### 已修复的文档/质量门槛问题

- `docs/api.md` 原先把 `FrameClock::advance` 写成 `advance(delta_ms)`，
  与实际 `advance(now_ms)` 不一致；已修正并说明非有限时间戳行为。
- `CONTRIBUTING.md` 的包测试矩阵漏掉
  `examples/platformer_lab/game`、`examples/platformer_lab/sketch`、
  `examples/p5_playground/sketch`；已补齐并与 CI 对齐。
- 这两项不需要新 API，也没有降低任何质量阈值。

### 对 PR #15 三个 deferred 发现的结论

| PR #15 发现 | 本次结论 | 证据/处理 |
| --- | --- | --- |
| `draw_image` host RGBA chunk copy 是 image-playground 主要瓶颈 | 确认，且本批消除了部分 host 分配/DataView/数组开销；完整 RGBA export 仍在 | before/after 3 次 `npm run perf`，FPS 中位数 30.00 -> 36.55；ABI 不变 |
| 文本布局可能存在 O(n²) | 确认存在实际超线性路径 | 永久 bench：near-full-width 900/1800 words 中位数 5.20/19.60 ms（3.77×）；未安全实现布局改动 |
| 未做 native allocator/RSS profile | 仍未做，不声称 native memory 改进 | 只测 JS heap；120 帧 heap growth 未下降，RSS/allocator 留作后续 |

另外确认 PR #15 已完成的 `ParticleSystem::update` in-place compaction、
`Image::to_rgba`/`Image::copy` block copy、box blur fused-channel 实现仍在，
本批没有重复修改这些实现；现有测试和 benchmark 继续通过。

### 已排除的假阳性

- `Recorder::take`/`snapshot` 在 `p5/surface.mbt:317-326` 复制日志不是
  泄漏：API 明确返回调用方拥有的快照，`take` 随后清空原日志；复制是
  不可变语义的一部分。
- P5 Playground 的 `create_graphics` badge 当前只录制 vector ops，没有
  image op；因此 `RecordingSurface` 的 image copy 仍是潜在问题，不是
  当前 showcase 的已测热点。

## 3. 选入本 PR 的 3 个任务及选择理由

### 任务 A（P1 correctness）：FixedStep + FrameClock 异常时间防护

- 证据：P1-1、P1-2。
- 预期：修复 NaN/Infinity/huge time 导致的永久失效；正常时序零变化。
- 风险/回滚：低风险；回滚 `fixed_step.mbt`、`sketch/clock.mbt` 及对应测试
  即可恢复旧行为，不涉及 ABI。
- 选择原因：这是跨所有固定步长 sketch/游戏的基础正确性问题，修复小、
  可确定性验证。

### 任务 B（P1 stability）：ParticleSystem 有限状态不变量

- 证据：P1-3。
- 预期：异常输入不再永久污染粒子池；正常 seeded 发射序列保持。
- 风险/回滚：低到中；回滚 `particles.mbt` 与新增回归测试即可。
- 选择原因：粒子是根包公开模块，NaN 污染会造成长期增长和不可恢复的
  视觉状态，收益不依赖浏览器/设备。

### 任务 C（P1 performance）：Toy image upload host 开销

- 证据：P1-4；PR #15 已指出 `draw_image` 是端到端热点。
- 预期：降低每帧 JS 分配/DataView 创建/partial 临时数组开销，提升平均
  FPS；不改变 32-byte Toy ABI。
- 风险/回滚：中；回滚 `examples/creative_canvas/runtime.js` 与
  `examples/toy_canvas/host.mbt`，保留 `p5` 与 Toy 打包即可恢复旧 host。
- 选择原因：有真实 before/after 3 次测量，且不需要 ABI 变更；比直接改
  `draw_image` 的 ABI 或 text layout 语义风险低。

### 未选入本批的候选

- 文本布局增量测量：收益已测到，但安全实现需要 shaping-preserving 设计，
  改动会触及 typography 输出语义；本批把它作为测量/诊断和 roadmap。
- `RecordingSurface` image copy：代码级确定存在，但当前 showcase 未触发
  image-op 频繁录制，缺少端到端测量；不在没有测量时声称性能收益。
- Moon Runner host 去重：维护性收益明确，但会触碰 Toy import 名和打包
  流程，风险大于本批三个任务。

## 4. 变更文件列表

| 文件 | 变更 |
| --- | --- |
| `fixed_step.mbt` | 非有限 rate/cap 回退、delta/accumulator 防护、整数溢出防护 |
| `particles.mbt` | emit 非有限值净化、NaN/Infinity update 策略、compaction 丢弃非有限记录 |
| `sketch/clock.mbt` | 忽略非有限 host 时间戳，避免 `last_ms` 被 NaN 污染 |
| `core_test.mbt` | 新增 FixedStep/Particle 边界回归测试 |
| `sketch/clock_test.mbt` | 新增 FrameClock NaN/Infinity 回归测试 |
| `examples/toy_canvas/host.mbt` | 完整 32-byte chunk 直接打包，partial chunk 保留零填充 |
| `examples/creative_canvas/runtime.js` | ImageData/DataView 复用、尺寸/64 MiB 校验、full-chunk 直接写入 |
| `p5/text_layout_bench_test.mbt` | 新增 opt-in native word/char/near-full-width benchmark |
| `docs/api.md` | FixedStep/Particle 语义、FrameClock 参数/非有限时间戳 |
| `docs/compatibility.md` | 说明本批只影响无效输入，Toy ABI/URL 不变 |
| `docs/performance.md` | image before/after、文本 benchmark、variance、未覆盖项 |
| `docs/typography.md` | 文本布局超线性测量和延后理由 |
| `docs/roadmap.md` | batched image ABI、shaping-preserving layout、native RSS |
| `CHANGELOG.md` | 3 项修复/优化、benchmark、文档修正 |
| `CONTRIBUTING.md` | 补齐 Platformer Lab/P5 Playground 包矩阵 |
| `final-report.md` | 本中文审计与验证报告 |

没有 `pkg.generated.mbti` 变化：公共函数签名和 Toy ABI 均未改变；本次没有
运行 `moon info` 生成新 API 面。

## 5. 关键代码级说明

### 5.1 FixedStep 不变量

`FixedStep::new` 现在把非有限 rate 映射为 `60.0`，非有限 frame cap 映射为
`100.0`；`step_ms = 1000.0 / hz` 因此保持有限且正。`push` 把 NaN/负 delta
变成 0，把 `+Infinity` 变成 `max_frame_ms`，再与 cap 取 min；累加器如果
非有限就重置为 0。步数计算先比较
`available >= max_steps.to_double()`，避免先 `to_int()` 再 clamp 造成溢出。
正常输入的结果与原实现一致。

### 5.2 FrameClock 边界

`FrameClock::advance` 在任何写入 `last_ms` 之前检查 `now_ms.is_finite()`；
非法时间戳不启动 origin、不增加 `frames()`、不改变 `last_ms`。这让
`FixedStep` 的 NaN 防护不会因一个外部时间戳而永久失效。

### 5.3 ParticleSystem 有限状态

`finite_or` 只替换 NaN/Infinity，不改变正常值；emit 的坐标和参数因此始终
可写入池。update 先拒绝 NaN，`+Infinity` 直接 `clear()`；其余有限 delta
沿用原来的生命、重力、drag 和位置公式。写回前增加
`particle_is_finite(particle)`，把 NaN/Infinity 记录从 compaction 中丢弃，
不会增加长期存活记录。

### 5.4 Image host 复用与 chunk 打包

JS `begin_image` 现在：

1. 将尺寸转成 Number，要求正整数；
2. 计算 `width * height * 4`，要求 safe integer 且不超过 64 MiB；
3. 只在同尺寸时复用 `reusableImage`，复用前 `data.fill(0)` 保持新建
   `ImageData` 的全零语义；
4. 缓存 `DataView`，完整 chunk 直接 `setInt32` 8 次，partial chunk 才建立
   临时 words 数组。

MoonBit `draw_image` 对 `base + 32 <= length` 的完整 chunk 使用无边界分支的
`rgba_word`，只对末尾 partial chunk 使用 `rgba_word_or_zero`；这样保留原
零填充行为，同时去掉每 chunk 的闭包和重复边界判断。`host_begin_image`、
`host_image_chunk`、`host_draw_image`、`host_end_image` 的签名和 32-byte
传输格式没有改变。

### 5.5 文本 benchmark

`p5/text_layout_bench_test.mbt` 复用现有 `@bench.T` 框架，固定 measure 为
“字符数 × 8 px”，覆盖 300 words、900/1800/3600 char-wrap、900/1800
near-full-width words。它是 opt-in developer diagnostic，不进入 CI 墙钟
门槛；正常 `moon test` 不把它当行为测试。

## 6. 实测性能与内存数据

### 6.1 Image Playground（主要性能声明）

- 命令：`npm run perf`（本地 headless Chromium，同一 640×360 Image
  Playground，filter cycling，120 测量帧加 soak）
- Before（3 次）：27.48、30.51、30.00 FPS；中位数 30.00
- After（3 次）：32.58、36.81、36.55 FPS；中位数 36.55
- 中位数变化：`+21.8%`
- p95（3 次 before）：50.1、50.0、50.0 ms；中位数 50.0 ms
- p95（3 次 after）：50.0、33.4、49.9 ms；中位数 49.9 ms（在噪声范围内）
- JS heap growth（120 帧）：before -16,328/16,360/16,360 B，after
  16,360/16,360/16,360 B；没有可报告的下降
- 额外观测：完整 gate 的 `npm run perf` 单次 after 为 32.29 FPS，高于所有
  before run，但低于 3 次 after 中位数；说明平均值有明显 run-to-run 方差

结论：可报告的是平均 FPS 的提升，不报告 p95 提升；不能据此声称减少
native memory 或消除完整 RGBA 导出复制。

### 6.2 文本布局 benchmark（永久 opt-in）

命令：`moon bench --target native --release p5/text_layout_bench_test.mbt`
（3 次；表中为均值中位数，括号为 run range）

| 输入 | 3-run 中位数 |
| --- | ---: |
| 300 words × 5 chars | 97.06 µs (93.68–98.43 µs) |
| 900 chars, char wrap | 158.70 µs (157.48–160.07 µs) |
| 1800 chars, char wrap | 308.05 µs (307.48–310.91 µs) |
| 3600 chars, char wrap | 611.24 µs (595.03–627.25 µs) |
| 900 near-full-width words | 5.20 ms (4.88–5.29 ms) |
| 1800 near-full-width words | 19.60 ms (19.51–20.60 ms) |

near-full-width 输入翻倍耗时约 3.77×，确认超线性；char-wrap 输入接近 2×，
说明不是所有文本路径都同样严重。

### 6.3 当前 native microbenchmark（无 before/after 声明）

命令及本次结果：

- `moon bench --target native --release particles_bench_test.mbt`
  - 128 live × 1000 updates：1.24 ms ± 14.13 µs
  - 12 live × 1000 updates：131.38 µs ± 5.11 µs
- `moon bench --target native --release p5/image_bench_test.mbt`
  - Blur(8) 512×384：9.01 ms
  - Blur(8) 1024×768：43.40 ms
  - `to_rgba` 1024×768：435.53 µs
  - `copy` 1024×768：429.08 µs

这些是当前实现的一次测量，不是与 PR #15 前代码的受控 comparison；因此
不据此声称 particle/image 的额外性能提升。

### 6.4 未测量/不声明

- native allocator/RSS、真实设备内存压力、长时间 native residency：未测。
- wasm linear-memory 长期 retention：未测。
- GPU/driver、真实手机、热节流、多标签页：未测。
- 浏览器 heap 只使用 CDP JS heap after GC；噪声较大，不作为泄漏证明。

## 7. 新增/扩展测试

### 新增回归测试

- `core_test.mbt`：
  - `fixed step sanitizes non-finite configuration and deltas`
  - `fixed step avoids int overflow for huge finite frame caps`
  - `particle system rejects non-finite updates and emission inputs`
  - `particle system expires all particles on huge finite deltas`
  - `particle compaction drops non-finite pooled records`
- `sketch/clock_test.mbt`：
  - `frame clock ignores non-finite host timestamps`

这些测试覆盖 NaN、`+Infinity`/`-Infinity`、零/负 frame cap、极大有限
frame cap、空/边界粒子池和异常 pooled record，不依赖墙钟阈值。

### Benchmark

- `p5/text_layout_bench_test.mbt`：6 个 `@bench` case，保持可重复的
  near-full-width 对比；不新增测试框架，复用 `p5/image_bench_test.mbt` 的
  `@bench.T` 风格。

### 既有测试/浏览器验证

- 根包 native/wasm-gc：191/191。
- `sketch`：native/wasm-gc 2/2；`p5`：native/wasm-gc 79/79。
- 13 个 showcase 的 browser smoke、perf、a11y 全部通过。
- 现有 `p5/text_layout_test.mbt` 未修改并通过，说明本批没有改变文本布局
  语义。

## 8. 质量门禁与精确结果

以下命令均从当前工作树执行；未降低任何阈值。

| 命令 | 结果 |
| --- | --- |
| `moon fmt --check` | 通过（`Finished. moon: ran 127 tasks`，无格式错误） |
| `moon check` | 通过（`Finished. moon: no work to do`） |
| `moon doc` | 通过（`Finished. moon: ran 1 task`） |
| `moon test --target native` | 191/191 passed |
| `moon test --target wasm-gc` | 191/191 passed |
| `moon test sketch --target native` | 2/2 passed |
| `moon test sketch --target wasm-gc` | 2/2 passed |
| `moon test p5 --target native` | 79/79 passed |
| `moon test p5 --target wasm-gc` | 79/79 passed |
| 17 包 native 包矩阵 | 全部 passed（见 `/tmp/final-pkg-native.log`） |
| 17 包 wasm-gc 包矩阵 | 全部 passed（见 `/tmp/final-pkg-wasm.log`） |
| `npm ci` | 成功，added 5 packages；npm 提示未知 `lockfile` 配置，不阻塞 |
| `node scripts/package-all-toys.mjs` | 13 个 Toy，全部成功 |
| `node scripts/build-showcase.mjs` | 13 entries 构建成功；site 1,132,814 B |
| `npm run smoke` | 13/13 passed |
| `npm run perf` | 13/13 passed；Image Playground 本次 32.29 FPS |
| `npm run a11y` | 13/13 passed；serious/critical=0 |

包矩阵按 `CONTRIBUTING.md` 执行：`sketch`、`p5`、Moon Runner game/sketch、
Star Merge/Meteor Break/Moon Snake game、七个 creative sketch、Platformer
Lab game/sketch、P5 Playground sketch；有意跳过 wasm-only Toy 组合根，
它们由 Toy 打包覆盖。

日志/证据文件：

- `/tmp/final-fmt.log`、`/tmp/final-check.log`、`/tmp/final-doc.log`
- `/tmp/final-test-native.log`、`/tmp/final-test-wasm.log`
- `/tmp/final-pkg-native.log`、`/tmp/final-pkg-wasm.log`
- `/tmp/final-package-toys.log`、`/tmp/final-build-showcase.log`
- `/tmp/final-smoke.log`、`/tmp/final-perf.log`、`/tmp/final-a11y.log`
- `/tmp/baseline-perf*.log`、`/tmp/perf-final-after-run*.json`
- `/tmp/text-layout-bench-final*.log`
- `/tmp/final-particles-bench.log`、`/tmp/final-image-bench.log`

## 9. 未解决问题与诚实 caveat

- 没有做 native allocator/RSS profile；不能说 native 内存或 RSS 有改进。
- 浏览器只测 JS heap，且 after 的 heap growth 没有下降；不能把它当作
  分配数量或泄漏的完整证据。
- Image Playground 的 p95 没有实质改善；平均 FPS 有 run-to-run 波动，
  32.29 FPS 的 full-gate run 低于 3 次 after 中位数。
- `draw_image` 仍会导出完整 RGBA；本批只是减少 host 侧临时对象/重复
  DataView/ImageData 和 MoonBit chunk 打包开销。
- 文本布局 O(n²) 已确认但没有安全实现；直接改会改变 kerning/ligature
  相关布局语义。
- `RecordingSurface` image copy、Moon Runner 重复 host、rAF/事件 teardown、
  Aabb NaN 合同和 ParticleSystem 可变访问器都仍是后续事项。
- 负尺寸/NaN 的 browser ABI 负向场景没有独立自动化测试；目前由代码
  fail-closed 和 smoke/perf 覆盖。
- 当前没有跨设备、移动端、真实 Bilibili 宿主或长时间多标签页测量。

## 10. 建议的下一阶段 roadmap

1. **P1（host ABI）**：设计向后兼容的 batched image upload，消除每帧完整
   `to_rgba` 导出和 28,800 次 chunk 调用；同时为非法尺寸/64 MiB 边界加
   Playwright 负向测试。
2. **P1（text layout）**：实现 shaping-preserving incremental measurement
   prototype，保持现有 word/char wrap golden 输出；用永久 benchmark 比较
   900/1800 near-full-width 输入，确认不再 3.77× 超线性。
3. **P2（ownership）**：为 `RecordingSurface` image 设计不可变引用/
   copy-on-write 和显式释放，测量重复录制图片的内存曲线。
4. **P2（lifecycle）**：保存 rAF id、统一 `pagehide`/`visibilitychange` 与
   AbortController 清理，覆盖共享 runtime 和五个游戏 Toy。
5. **P2（去重）**：把 Moon Runner 迁移到 `examples/toy_canvas` 和
   `moon_game_canvas`，删除重复 host，并重新打包/测试 13 个 Toy。
6. **P3（numerical contracts）**：明确 Aabb/Circle 的 NaN/负尺寸合同；
   为 ParticleSystem 增加只读 view 或 copy accessor；评估合理
   `max_frame_ms` 上限。
7. **P3（observability）**：加入 native allocator/RSS 和 wasm linear-memory
    instrumentation，再把 JS heap 之外的指标纳入 opt-in 诊断；继续把 CI
    frame/memory 阈值当作回归信号，而不是跨设备性能承诺。

## PR 信息

- 分支：`wzzc-dev/mo-creative-audit-p0-p1`
- PR：[#16](https://github.com/moui-mbt/mo_creative/pull/16)
- 基线：`0a818d15d706bf441411922a2884550d04c05ed2`
- 本报告不表示已合并、已发布或已创建 tag。
