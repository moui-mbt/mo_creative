# Host Frame Player

一个不使用视频解码器的非游戏示例：浏览器 host 逐帧生成渐变、等离子或轨道
图案的 RGBA8 像素，通过 wasm 边界送入 MoonBit；MoonBit 用 `p5.Image` 和
`Surface.draw_image` 绘制到 960×540 Canvas。

页面明确标注 **“host-supplied frames, no built-in decoder”**。这里没有
PNG/JPEG/WebM 解码器，也没有在 MoonBit 内编码媒体。

## 运行

```sh
node examples/frame_player/package-toy.mjs
cd artifacts/frame-player-toy
python3 -m http.server 8080
```

打开 `http://127.0.0.1:8080/`。页面必须通过 HTTP 加载 `app.wasm`，不能直接
使用 `file://` 打开。

## 控件

- 播放/暂停；
- 速度 0.25×–3×；
- 图案：Gradient / Plasma / Orbit；
- host 帧尺寸：160×90、240×135、320×180，Canvas 始终按 16:9 缩放；
- PNG 快照下载；
- WebM 录制开始/停止并下载。

WebM 使用 Canvas2D 的 `captureStream` + `MediaRecorder`。如果浏览器缺少
`MediaRecorder`、`captureStream` 或受支持的 WebM MIME 类型，按钮会禁用并在
状态行给出具体原因，不会静默失败。

`visibilitychange` hidden 与 `pagehide` 会暂停 host 帧上传和 `runtime_tick`，
并重置 `lastFrameNow`/`lastUploadMs`，使返回可见后的首帧推进 0 时间而不是
250 ms 的隐藏间隔上限。隐藏期间如果 WebM 正在录制，会通过既有清理路径
dispose 录制器、结束 capture track、清除 `webmRecording`，把按钮恢复为
`录制 WebM` 及其基于能力检测的 disabled 状态，并设置 `exportInterrupted`；
只有确实打断录制时才显示 `页面隐藏或卸载，WebM 录制已中止`
（`data-state="limited"`）。隐藏不会切换 MoonBit 的 `playing`，也不会修改
`resumeAfterMotion`，因此用户暂停与 reduced-motion 暂停意图都会保留。
`visibilitychange` visible 会清除 visibility 挂起、重置计时、刷新导出控件、
保留一次中止提示后清除 `exportInterrupted`，且只在播放意图仍为 active 且未被
reduced motion 暂停时恢复帧更新；用户暂停的播放器保持暂停。`pagehide` 会设置
`pageHideSuspended`，不会覆盖或重复 hidden visibility 已记录的中止状态；
persisted `pageshow` 会清除 `pageHideSuspended`、刷新可见性、host 帧计时与
导出控件，保留一次中止提示，并允许用全新的录制器与 capture stream 重新录制。
空闲状态隐藏/恢复不会残留中止提示，并恢复能力摘要。重新开始录制会清除
`exportInterrupted`，随后正常停止仍下载 `host-frame-player.webm`。

额外的 example-local 生命周期诊断对象位于
`window.__framePlayerLifecycle`：`visibilityHidden`、`pageHideSuspended`、
`lifecycleHidden`、`exportInterrupted`、`playing`，在生命周期、导出打断或
播放意图变化时刷新。共享运行时状态字符串 `window.__framePlayerState` 保持不变。

## Host frame 契约

- RGBA8，每像素四字节，行优先排列；
- `width * height * 4` 必须等于字节长度；
- `Image::from_rgba` 会复制输入，最大 64 MiB；
- `p5.Image` 的 `get_pixel` / `set_pixel` 越界时抛出
  `ImageError::OutOfBounds`；
- MoonBit 侧不拥有解码器；host 可以替换成相机、video、worker 或程序化生成器。

浏览器通过 `runtime_frame_begin`、`runtime_frame_chunk`、`runtime_frame_end`
上传帧；`runtime_frame_chunk` 每次携带 32 字节（8 个小端 word），完整 chunk
走上传快路径，尾部不足 32 字节或负/越界偏移仍走保护回退（见下文）。细节见
[`docs/video.md`](../../docs/video.md)。

## 按需绘制

Toy 通过 `sketch.no_loop()` 停止共享 sketch 循环：`_start` 在初始
`draw_frame(0.0)` 前调用 `sketch.no_loop()`，并把
`surface.begin_frame()` / `surface.end_frame()` 移入传给 `sketch.draw` 的
`draw_scene` 回调，回调内保留 `player.advance(s.delta_time)` 与
`player.draw(s)`；`draw_frame(now_ms)` 只执行 `ignore(sketch.frame(now_ms))`。
成功的 `runtime_frame_end` 调用 `sketch.request_redraw(frames=1)` 标记一次待
绘制：30 Hz host 帧上传由随后的共享 runtime tick 完成绘制，`renderHostFrame(true)`
则在初始 ready 帧、图案变化与帧尺寸变化时同步调用
`runtime_tick(performance.now())`，即使播放或共享 motion 已暂停也会立即绘制。
非法尺寸/长度或 `set_frame` 失败保留旧帧、报告既有失败标志/错误，并且不请求
重绘。停稳后，暂停时的直接 `runtime_tick` 调用与空闲共享 tick 仍可计数，但不再
进入 `draw_scene`、调用 `player.draw` 或触发 host `#game` 的 `drawImage`。

`pointer`/`blur` 处理、`runtime_toggle_playing`、`runtime_set_speed`、
`runtime_set_pattern`、`runtime_frame_count`、`runtime_is_playing`、
`runtime_last_frame_ok`、`window.__framePlayerState`、
`window.__framePlayerFrameCount`、`window.__framePlayerPerfStats`、
`window.__framePlayerLifecycle`、导出支持、WebM 中断/恢复、可见性生命周期与
reduced-motion 行为保持不变；Toy 导入/导出名称、签名与 32 字节 host ABI 也未
改变。

## 图案生成

Gradient 按列/行缓存三角项并用和角公式组合；Plasma 和 Orbit 使用预计算的
4096 项正弦表、2048 步 atan 表与 2048 步轨道颜色表（线性插值并在末端夹紧），
同时用缓存的 `dx²`/`dy²` 与 `Math.sqrt` 替换 `Math.hypot`。列缓存只在帧尺寸
变化时重分配。在 160×90、240×135、320×180 与 8 个时间点的对比中，
Gradient 与旧实现像素完全一致；Plasma 与 Orbit 为近似查表，个别像素最多
相差 1 个通道字节。Toy ABI、导入和 MoonBit 侧绘制路径均未改变。

## 上传快路径

三个 Toy bridge（Frame Player、Video Player、Image Playground）的
`runtime_frame_chunk` 会先读取 staging buffer 长度；当
`0 <= offset <= length - 32` 时，只校验一次偏移并调用
`bridge.buffer.unsafe_set` 写入 8 个小端 word，随后直接返回。尾部不足 32 字节
或负/越界偏移继续走带边界检查的 `write_word` / `write_byte` 回退，保持原有
部分尾块与 no-op 语义。共享 Canvas2D host 在 `base + 32 <= length` 时使用
`Bytes::unsafe_read_uint32_le` 读取完整的 MoonBit image chunk，尾块继续使用
`rgba_word_or_zero`；`p5.Image` 的内部 digest 循环改用
`FixedArray::unsafe_get`。32 字节 Toy ABI、导入列表与 MoonBit 绘制路径未变。

受控 320×180 Chromium 微基准中，仅 chunk 上传循环（每帧 7,200 次调用）的
中位数由 0.645 ms 降到 0.410 ms（约 36%），begin + chunks 由 0.620 ms 降到
0.420 ms，cache-miss 整帧由 1.835 ms 降到 1.605 ms。4-way digest unroll 因
`runtime_frame_end` 未改善且共享模块增大约 2.5 KiB 而未采用。

## 测试

```sh
moon test examples/frame_player/sketch --target native
moon test examples/frame_player/sketch --target wasm-gc
```

测试用合成帧验证：尺寸与字节长度校验、像素 digest、`draw_image` 的真实像素
参数、失败时保留旧帧、播放/暂停、有限速度 clamp（`NaN` 与 `±Infinity`
不改变当前速度）、非有限或非正 delta 不推进播放时间，以及图案状态。浏览器
smoke 检查 host 标签、播放控件、导出能力检测，以及 13 个 manifest 入口的
HTTP 200、无 pageerror、Canvas 非空白。Frame Player 还会在独立页面中注入伪
VP9 `MediaRecorder`，验证 `pagehide` 中止录制后的按钮、状态、录制器 dispose
与 capture track 结束，persisted `pageshow` 后帧计数恢复并可用新录制器完成
录制下载，以及空闲隐藏/恢复不会残留中止提示。新的
`results["frame-player"].frameVisibilityLifecycle` 探针也在独立页面运行：在
加载前安装伪 VP9 `MediaRecorder`，并用可恢复描述符的 `document.hidden`/
`document.visibilityState` mock 派发 `visibilitychange`。探针验证 playing →
hidden（8 frames / 8 perf samples / 17 runtime ticks 在 260 ms 内冻结）→
visible（恢复并前进到 9 / 9 / 19）；用户暂停在 hidden 与 visible 后都保持
`播放`、`playing=false` 及 12 / 12 / 26 冻结；录制中的 hidden 会完成一次
stop、结束 capture track、下载数为 0、按钮恢复为 enabled 的 `录制 WebM`，
显示 `已中止`/`limited`，帧计数冻结在 16 / 16 / 36；visible 后恢复并前进到
17 / 17 / 38、保留一次中止提示且清掉陈旧 busy 状态；再次点击创建第二个
全新 recorder 与 capture stream，停止后下载一个 4-byte
`host-frame-player.webm`（`WebM 已下载`/`ready`）；空闲 hide/show 在
21 / 21 / 49 冻结后恢复至 22 / 22 / 51，无新增下载或残留中止提示，并恢复
能力摘要。探针要求 visibility 描述符恢复且 page error 为 0。新增的 fresh-page
`results["frame-player"].hostFrameOnDemand` 探针在加载前安装只统计
`this?.canvas?.id === "game"` 的
`CanvasRenderingContext2D.prototype.drawImage` spy，并在 `finally` 恢复与校验
描述符。无偏好 motion 下等待初始 ready/running、frameCount/sample 与非空
canvas，记录初始绘制；通过 `#play-toggle` 暂停并要求共享 motion 停止，150 ms
settle 后记录快照；暂停时以严格递增时间戳直接调用 exported `runtime_tick` 8
次并等待 400 ms，要求 drawImage 调用、samples、frameCount、ticks、canvas hash
与 distinct colors 不变（idle tick draw delta 0）。暂停时选择图案 `"1"` 与帧
尺寸 `"320x180"` 各要求一次新 upload/frame、一次同步 draw、非空且变化的
canvas，并在随后 400 ms 保持稳定；恢复播放后测量约 600 ms，要求 samples/ticks
前进、`drawImageDelta === samplesDelta`、canvas 变化且至少 6 种 distinct
colors；spy 恢复失败或 page error 使探针失败。浏览器 smoke 还会在
320×180 下依次选择 Gradient、Plasma、Orbit，等待 12 个新采样，断言所选
图案与尺寸、帧数和 runtime ticks 前进，并要求平均生成时间低于 12 ms、
平均总计低于 25 ms，最后恢复 Gradient。chunk 上传探针（记录在
`framePlayer.chunkUpload`）额外验证 31×2 帧（248 B，7 个完整 chunk + 24 B
尾块）、24×2 边界帧（192 B，最后一个 chunk 偏移 160 = `length - 32`），
以及 `-32`、`-64`、`-1000`、`192`、`224`、`999999999` 等非法偏移：每个
用例都必须 `frame_end` 成功、没有非零 frame error（该 bridge 不导出
`runtime_last_frame_error`，smoke 通过 `runtime_last_frame_ok` 校验成功）、
frame count 增加 1，且整帧像素不匹配数为 0。

## 限制

没有内置视频/图片解码、原生导出、音频或 MoonBit 侧资源加载；PNG/WebM 只在
浏览器 host 侧可用，WebM 的实际可用性取决于浏览器与运行环境。
