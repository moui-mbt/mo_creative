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
上传帧；`runtime_frame_chunk` 每次携带 32 字节（8 个小端 word）。细节见
[`docs/video.md`](../../docs/video.md)。

## 图案生成

Gradient 按列/行缓存三角项并用和角公式组合；Plasma 和 Orbit 使用预计算的
4096 项正弦表、2048 步 atan 表与 2048 步轨道颜色表（线性插值并在末端夹紧），
同时用缓存的 `dx²`/`dy²` 与 `Math.sqrt` 替换 `Math.hypot`。列缓存只在帧尺寸
变化时重分配。在 160×90、240×135、320×180 与 8 个时间点的对比中，
Gradient 与旧实现像素完全一致；Plasma 与 Orbit 为近似查表，个别像素最多
相差 1 个通道字节。Toy ABI、导入和 MoonBit 侧绘制路径均未改变。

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
平均总计低于 25 ms，最后恢复 Gradient。

## 限制

没有内置视频/图片解码、原生导出、音频或 MoonBit 侧资源加载；PNG/WebM 只在
浏览器 host 侧可用，WebM 的实际可用性取决于浏览器与运行环境。
