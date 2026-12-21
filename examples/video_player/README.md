# Video Player

一个不使用 MoonBit 解码器的真实视频播放示例：隐藏的 `<video>` 元素加载本地
VP9 WebM，浏览器负责加载、解码、播放时钟与 seek；每帧通过 Canvas2D
`drawImage(video, ...)` 采样为 320×180 RGBA8，再经 wasm 边界送入 MoonBit。
MoonBit 只用 `p5.Image` 与 `Surface.draw_image` 绘制到 960×540 canvas。

页面明确标注 **“browser `<video>` decode → RGBA frames → p5.Image”**。
MoonBit 不读取或解码 WebM，也不包含内置 codec。

## 运行

```sh
node examples/video_player/package-toy.mjs
node scripts/build-showcase.mjs
npm run serve
```

打开 `http://127.0.0.1:8080/demos/video-player/index.html`。也可以直接进入
`artifacts/video-player-toy/` 并用支持 HTTP byte range 的静态服务器打开；
页面不能通过 `file://` 加载 `app.wasm`。

> WebM seek 依赖 HTTP `Range` 请求。仓库的 `npm run serve` 支持
> `Accept-Ranges: bytes` 与 `206 Partial Content`；Python 的
> `http.server` 不支持，所以用它本地预览时进度滑杆可能只能回到 0。

## 控件与行为

- 播放/暂停（按钮，或 canvas 聚焦时 Space/P）；
- 进度滑杆（方向键调整，浏览器负责 seek）；
- `loop` 开关；
- PNG 快照下载；
- WebM 录制开始/停止并下载。

自动播放被浏览器阻止时，页面显示 **播放视频** 入口；不会静默留下空白
canvas。加载或解码失败时，页面按 `MediaError` 给出 codec、文件或网络说明。
页面读取并监听 `prefers-reduced-motion: reduce`。在 reduce 下默认暂停并保留
第一帧静态画面，用户可显式播放。播放中偏好切换到 reduce 时，Toy 会暂停源
`<video>`、取消 `requestVideoFrameCallback` 链、显示 reduced-motion 门禁与
limited 状态并冻结帧上传、性能样本、共享 `runtime_tick` 与媒体时钟；用户
显式播放后允许继续并隐藏门禁。清除偏好时只自动恢复因偏好而暂停的播放，用户
主动暂停的视频保持暂停；播放中清除偏好不会中断播放。

页面隐藏（`visibilitychange` hidden）或触发 `pagehide` 时，若视频正在播放，
Toy 会记录恢复意图并暂停 `<video>`，取消 `requestVideoFrameCallback` 链，
停止帧上传与共享 `runtime_tick`；用户主动暂停的视频保持暂停且不会在可见后
自动恢复。`pagehide` 还会 dispose 正在使用的 WebM 录制器并中止未完成录制。
`visibilitychange` 回到可见或持久化的 `pageshow` 只恢复此前正在播放的视频，
重新注册帧回调，不重新加载媒体或重置进度；用户暂停的视频保持暂停。状态行
区分 `正在播放`、`已暂停 paused` 与 `已挂起（页面隐藏 hidden）`，快速隐藏/显示
切换与偏好变化共用 promise 队列串行处理。隐藏期间切换到 reduce 会把生命周期
恢复意图转为 `motionPaused`/`resumeAfterMotion`，重新可见时仍按偏好保持暂停，
清除偏好后再恢复此前活跃的播放。诊断字段
`window.__videoPlayerState` 增加 `motionPaused`、`resumeAfterMotion` 与
`reducedMotion`。

PNG/WebM 导出复用
[`examples/creative_canvas/export-tools.js`](../creative_canvas/export-tools.js)。
若浏览器缺少 `MediaRecorder`、`captureStream` 或支持的 WebM MIME 类型，
导出按钮会禁用并在状态行说明原因。

## Host 解码契约

- `<video muted playsinline loop preload="auto">` 加载
  [`assets/sample.webm`](assets/sample.webm)；
- 优先使用 `requestVideoFrameCallback`，不支持时退化为节流到约 30 fps 的
  `requestAnimationFrame`；
- 视频帧先绘制到 320×180 的 offscreen Canvas2D，再读取 RGBA8；
- 浏览器通过 `runtime_frame_begin` / `runtime_frame_chunk` /
  `runtime_frame_end` 上传，每 chunk 携带 32 字节（8 个小端 word），由
  RGBA buffer 的 `Uint32Array`
  视图直接读取而非逐字节打包，不足 8 word 的尾帧补零；
- Toy bridge 的 `runtime_frame_chunk` 对完整 32 字节 chunk 只校验一次
  `0 <= offset <= length - 32` 并走 `bridge.buffer.unsafe_set` 快路径；尾部
  不足 32 字节与负/越界偏移仍走逐字节保护回退，不修改 staging buffer；
- `runtime_set_media_time` 传入浏览器媒体时钟；MoonBit 侧 `VideoPlayer` 保存
  最新 `p5.Image`、frame count、媒体时间与 FNV-1a digest；
- 失败时保留旧帧并返回错误码，不崩溃。

完整 ABI、codec/autoplay 边界与导出说明见
[`docs/video.md`](../../docs/video.md)。

## 按需绘制

Toy 通过 `sketch.no_loop()` 停止共享 sketch 循环：`_start` 在初始
`draw_frame(0.0)` 前调用 `sketch.no_loop()`，并把
`surface.begin_frame()` / `surface.end_frame()` 移入传给 `sketch.draw` 的
`draw_scene` 回调包围 `player.draw(s)`；`draw_frame(now_ms)` 只执行
`ignore(sketch.frame(now_ms))`。成功的 `runtime_frame_end` 通过
`sketch.request_redraw(frames=1)` 标记一次待绘制，`uploadDecodedFrame()` 用
同步 `api.runtime_tick(performance.now())` 立即消费请求，覆盖初始首帧、
`seeked`、恢复播放、`requestVideoFrameCallback` 与节流的共享 rAF fallback。
暂停时的直接 `runtime_tick` 调用与空闲共享 tick 不进入 `draw_scene`、不调用
`player.draw` 或触发 host `#game` 的 `drawImage`，直到下一次 upload 提交。
`handleSourceReady()` 只在初始 ready 或播放中上传，跳过暂停状态的后续
`loadeddata`/`canplay` 重新上传，使暂停 seek 在 Chromium 中只产生一次 upload
和一次同步 draw。

reduced-motion 门禁/自动恢复与用户暂停、
`lifecycleHidden`/`lifecyclePaused`/`resumeAfterLifecycle`、WebM/PNG 导出行为、
`runtime_last_frame_error`、`runtime_set_media_time`、`runtime_media_time_ms`、
`runtime_take_play_toggle`、`runtime_frame_count`、
`window.__videoPlayerFrameCount`、`window.__videoPlayerState`、
`window.__videoPlayerPerfStats`、`window.__videoPlayerExportSupport` 以及 Toy
导入/导出名称和签名保持不变。

## 视频资产

`assets/sample.webm` 是仓库自生成的 3.2 秒 VP9 WebM（480×270、30 fps、
无音频、36,176 bytes）。内容为程序化螺旋渐变与文字动画，不含第三方视频、
音乐或图片素材；以 Apache-2.0 随仓库分发。生成脚本：

```sh
node scripts/generate-video-asset.mjs
```

脚本需要本机 FFmpeg 的 `libvpx-vp9` 与 `drawtext`；CI 不依赖 FFmpeg，直接
使用已提交的资产。更多来源与复现说明见
[`assets/README.md`](assets/README.md)。

打包与 showcase 校验会把 `.webm` 作为 video 资产按共享 8 MiB 预算校验，
并记录字节数与 SHA-256 元数据；详见 [`docs/assets.md`](../../docs/assets.md)。
video player 仍通过浏览器 `<video>` 元素加载该资产，而不是走字节 fetch helper。

程序化源动画是确定性的，但 libvpx/Matroska 不保证逐字节稳定：不同
FFmpeg/libvpx 版本可能产生不同的编码决策与 Segment/Track UID。已提交文件
的 SHA-256 是资产标识，不承诺重新生成时字节完全一致。

## 测试

```sh
moon test examples/video_player/sketch --target native
moon test examples/video_player/sketch --target wasm-gc
```

原生测试用合成 RGBA 帧验证尺寸/长度校验、`draw_image` 像素参数、失败时保留
旧帧、媒体时钟归一化（包括 `NaN` 与 `±Infinity`）与 digest。浏览器 smoke
额外验证 `readyState >= 2`、播放推进 `currentTime` 与 `frameCount`、seek、
loop 与导出控件，并把首帧和播放期间的 capture/upload/commit 平均耗时纳入
25 ms 预算；它还通过相同的 32 位 word 上传序列发送 31×2 合成帧，检查尾部
padding 与 Canvas 像素保持 `(17, 34, 51, 255)`，再发送 24×2 边界帧（192 B，
最后一个 chunk 偏移 160 = `length - 32`）和 `-32`、`-64`、`-1000`、`192`、
`224`、`999999999` 非法偏移，要求各用例 `frame_end` 成功、错误码 0、frame
count 增加 1、整帧像素不匹配数为 0；`wordUpload` 同时记录 `partial` 与
`boundary`。它还通过
`runtime_set_media_time` 直接验证 `Infinity`、`-Infinity`、`NaN` 归一化为
`0`、负值 clamp 为 `0`、有限值保留。smoke 还验证隐藏页面暂停正在播放的视频、
冻结 `frameCount`/`__videoPlayerPerfStats.samples`/runtime ticks，重新可见时
恢复并推进计数且不重新加载源；验证手动暂停显示 `已暂停 paused` 并在隐藏/可见
切换后保持暂停；验证持久化 `pagehide`/`pageshow` 的挂起与恢复、非持久化
`pagehide` 的挂起与冻结，以及生命周期诊断
`lifecycleHidden`/`lifecyclePaused`/`resumeAfterLifecycle` 与零页面错误。
新增的 `videoReducedMotion` 页面探针覆盖播放中切换到 reduce 的冻结（10 帧、
10 samples、18 ticks，`currentTime` 0.4958 保持 280 ms）、reduce 下显式恢复
（13 帧/24 ticks）、播放中清除偏好继续播放（15 帧/30 ticks）、用户暂停后
reduce 与清除偏好保持暂停（19 帧/42 ticks）、自动暂停与自动恢复（23 帧/
49 ticks）、隐藏期间偏好切换的恢复意图交接（24 帧/51 ticks、`currentTime`
1.2604）、重新可见仍暂停及清除后恢复（25 帧/53 ticks），并要求零页面错误。
新增的 fresh-page `results["video-player"].hostFrameOnDemand` 探针在加载前安装
只统计 `this?.canvas?.id === "game"` 的
`CanvasRenderingContext2D.prototype.drawImage` spy，并在 `finally` 恢复与校验
描述符。无偏好 motion 下等待 `readyState >= 2`、初始 frameCount/samples、初始
绘制与非空 canvas（仅当自动播放门禁可见时点击 `#start-playback`），通过
`#play-toggle` 暂停并要求 `video.paused === true`、`__videoPlayerState.paused ===
true`、按钮显示 `播放` 且 `aria-pressed=false`、共享 ticks 停止；180 ms pause
settle 与 400 ms idle window 保持稳定，暂停时以递增时间戳直接调用 exported
`runtime_tick` 8 次后 drawImage calls、samples、frameCount、ticks、hash 与媒体
时钟均不变。通过 `#seek` 输入事件在暂停状态下 seek 到不同的有限目标时间，
要求 `seeked`、一次新 upload/frame、一次同步 draw、像素变化与非空 canvas，
并再等待 400 ms 保持稳定且媒体时钟不动；恢复播放后测量约 600 ms，要求
samples/ticks 前进、`drawImageDelta === samplesDelta` 与至少 6 种 distinct
colors，最后 spy 恢复且 page errors 为空。
perf/a11y 动态覆盖全部 13 个入口。

## 限制

MoonBit 内仍没有视频/图片解码器、音频解码或 MoonBit 侧资源加载、
`loadImage`、内置文本度量或原生导出；浏览器图片/音频 host 使用共享预算
加载器（见 [`docs/assets.md`](../../docs/assets.md)），视频仍由 `<video>`
加载。浏览器 codec 支持与自动播放策略因平台而异。
