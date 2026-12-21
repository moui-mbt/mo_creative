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

`pagehide` 会 dispose 正在使用的 WebM 录制器并中止未完成录制，清除录制状态，
把按钮恢复为 `录制 WebM`，并在录制被打断时显示
`页面隐藏或卸载，WebM 录制已中止`（`data-state="limited"`）；persisted
`pageshow` 会恢复导出控件和 host 帧计时，保留中止提示，并允许用全新的录制器
与 capture stream 重新录制。空闲状态下返回则恢复能力摘要状态。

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
smoke 检查 host 标签、播放控件、导出能力检测，以及 14 个 manifest 入口的
HTTP 200、无 pageerror、Canvas 非空白。Frame Player 还会在独立页面中注入伪
VP9 `MediaRecorder`，验证 `pagehide` 中止录制后的按钮、状态、录制器 dispose
与 capture track 结束，persisted `pageshow` 后帧计数恢复并可用新录制器完成
录制下载，以及空闲隐藏/恢复不会残留中止提示。浏览器 smoke 还会在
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
