# Audio Reactive Visualizer

一个不使用 MoonBit 音频解码器的实时视觉示例。浏览器用 Web Audio 生成
oscillator 与 seeded noise，`AnalyserNode` 提取 RMS、peak、低频/中频/高频、
频谱质心与 32 个 FFT bin；数值特征通过 Toy ABI 每帧送入 MoonBit。
MoonBit 只负责平滑、低频瞬态检测、能量历史和 p5 绘制。

页面明确标注 **“web audio fft -> runtime abi, no moonbit decoder”**。这里没有
音频文件、外部音源、CDN 或 MoonBit codec；声音默认关闭，首次点击
“启用声音”才创建 `AudioContext`。

## 运行

```sh
node examples/audio_reactive/package-toy.mjs
node scripts/build-showcase.mjs
npm run serve
```

打开 `http://127.0.0.1:8080/demos/audio-reactive-visualizer/index.html`。
页面必须通过 HTTP 加载 `app.wasm`，不能直接使用 `file://` 打开。

## 控件与行为

- 暂停/继续（按钮，或 canvas 聚焦时 Space/P）；
- 启用声音/静音（Web Audio 自生成信号，不加载音频资产）；
- 强度滑杆 `0.25..=2.5`；
- 配色 Aurora / Ember / Ice；
- 未启用声音或 Web Audio 不可用时，使用确定性的 synthetic fallback，
  画面仍会随动画时间推进。

启用声音后，浏览器每帧分析 oscillator + seeded noise 的混合信号，并把
特征包送入 MoonBit。音频按钮不会自动播放；在
`prefers-reduced-motion: reduce` 下动画默认暂停，用户可显式继续。

## Host ABI

一个特征包由以下调用组成：

```text
runtime_audio_begin(rms, peak, bass, mid, treble, centroid)
runtime_audio_bin(index, value)                    // 0..31，按顺序
runtime_audio_commit() -> 1 | 0
```

`runtime_audio_commit` 只在六个标量已给出、32 个 bin 按顺序到齐且没有被拒绝的
bin 时成功。失败包不会替换上一帧状态。其他导出包括强度/配色设置、特征
读取、beat/pulse/energy 读取、`runtime_audio_packets`、`runtime_audio_fft_bins`、
`runtime_frame_count` 与 `runtime_tick`。Toy 脚本通过共享
`examples/browser_canvas/runtime.js` 启动；Canvas host、rAF、生命周期与原始
键鼠转发都不在 `toy.js` 中。

完整契约、归一化和 fallback 说明见
[`docs/audio.md`](../../docs/audio.md)。

## 测试

```sh
moon test examples/audio_reactive/sketch --target native
moon test examples/audio_reactive/sketch --target wasm-gc
```

测试覆盖：`AudioFeatures` 的 clamp、深拷贝与 32-bin 规范化；低频瞬态、
pulse/energy 历史；强度/配色 clamp；空特征下仍产生非空确定性 Recorder
输出；相同特征序列产生相同绘制结果。浏览器 smoke 另查 runtime ABI 包计数、
32 个 FFT bin、synthetic fallback、控件与 Web Audio 启用状态。

## 限制

MoonBit 内没有音频解码、音频资源加载、麦克风权限处理或原生音频后端。
浏览器 Web Audio API、自动播放策略、采样率与设备音频路径因平台而异；
该示例只读取分析后的 0..1 数值特征。
