# Audio Reactive Visualizer

一个不使用 MoonBit 音频解码器的实时视觉示例。浏览器用 Web Audio 生成
oscillator 与 seeded noise，或通过共享 `asset-loader.js` 的
`loadAudioBuffer`（2 MiB 音频预算）fetch 并用 `decodeAudioData` 解码仓库内
自生成的确定性 WAV 夹具 `assets/sample.wav` 后循环播放；
`AnalyserNode` 从两种信号中提取 RMS、peak、低频/中频/高频、频谱质心与
32 个 FFT bin。数值特征通过 Toy ABI 每帧送入 MoonBit。MoonBit 只负责平滑、
低频瞬态检测、能量历史和 p5 绘制。

页面明确标注 **“web audio fft -> runtime abi, no moonbit decoder”**。这里没有
下载的外部音源、CDN 或 MoonBit codec；唯一的音频文件是自生成的
`assets/sample.wav`，且默认不加载。声音默认关闭，首次点击“启用声音”才创建
`AudioContext`；启用 WAV 时由浏览器 host 负责 `decodeAudioData` 与循环播放。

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
- 音源选择：`Oscillator + seeded noise`（默认）或 `assets/sample.wav loop`；
- 启用声音/静音：首次启用才创建 `AudioContext`；静音会停止 fixture loop
  并清除 synth pattern timer，把主增益降到 0；
- 强度滑杆 `0.25..=2.5`；
- 配色 Aurora / Ember / Ice；
- 声音关闭（包括静音）时选择 WAV 只更新选择状态，不 fetch、不解码；启用或
  恢复声音时执行 `fetch + decodeAudioData + loop`，成功解码的缓冲会缓存，
  切换音源或静音/恢复不会重复 fetch，每次恢复会创建新的循环
  `AudioBufferSourceNode`；
- 页面隐藏（`visibilitychange`）或 `pagehide` 时会清除 synth pattern
  timer、停止 fixture loop，并 suspend 正在运行的 `AudioContext`；重新可见或
  persisted `pageshow` 时，若声音已启用则 resume 上下文、恢复路由与主增益并
  重启缓存的 fixture loop 与 timer（不重复 fetch）；静音状态不会因页面可见性
  自动 resume，下次点击启用时再恢复；
- 未启用声音、Web Audio 不可用或启用解码失败时，使用确定性的 synthetic
  fallback，画面仍会随动画时间推进；已启用后切换 WAV 解码失败时会继续
  oscillator/noise 信号并显示错误状态；夹具错误会记录稳定
  `fixtureErrorCode`（如 `http-error`、`decode-failed`、`too-large`）。

启用声音后，浏览器每帧分析当前信号源并把特征包送入 MoonBit；分析状态行
显示 `Web Audio AnalyserNode` 或 `Web Audio AnalyserNode · assets/sample.wav loop`。
音频按钮不会自动播放；在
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

`window.__audioReactiveInfo` 还暴露音源与夹具诊断：`audioSource`、
`fixtureUrl`、`fixtureState`、`fixtureDecoded`、`fixtureBytes`、
`fixtureErrorCode`、`fixtureSampleRate`、`fixtureChannels`、`fixtureDuration`、
`fixtureLoop`、`fixturePlaying`、`fixtureFetches`、`fixtureError`、上下文采样率
`contextSampleRate`，以及生命周期诊断 `lifecycleHidden`、
`patternTimerActive`、`patternStep`。`fixtureSampleRate` 是解码后的
`AudioBuffer` 采样率，
通常等于 `AudioContext.sampleRate`；WAV 文件本身为 44,100 Hz，浏览器可能在
`decodeAudioData` 时重采样。

完整契约、归一化和 fallback 说明见
[`docs/audio.md`](../../docs/audio.md)；共享加载器预算与错误码见
[`docs/assets.md`](../../docs/assets.md)。

## 音频夹具

`assets/sample.wav` 是自生成的确定性 2.0 秒循环：RIFF/WAVE PCM16 mono、
44,100 Hz、176,444 字节，SHA-256
`24fabde4b1170de0c2e12e5ac54fc381f7b215090e7de304b00ac21d06e8aa82`。
`scripts/generate-audio-asset.mjs` 用固定 LCG seed 生成它，频率为 0.5 Hz 的
整数倍且节拍/八分音符包络对齐 2.0 秒边界。来源、格式、预算、许可证与
重新生成方式见 [`assets/README.md`](assets/README.md)。

## 测试

```sh
moon test examples/audio_reactive/sketch --target native
moon test examples/audio_reactive/sketch --target wasm-gc
```

测试覆盖：`AudioFeatures` 的 clamp、深拷贝与 32-bin 规范化；低频瞬态、
pulse/energy 历史；强度/配色 clamp；空特征下仍产生非空确定性 Recorder
输出；相同特征序列产生相同绘制结果；以及类夹具循环频谱包络下的确定性
绘制。浏览器 smoke 另查 runtime ABI 包计数、32 个 FFT bin、synthetic
fallback、启用前选择夹具不走 fetch/decode、首次启用后真实
`decodeAudioData` + 循环播放的字节/采样率/声道/时长与归一化特征、缓存后
切换与恢复、切回 oscillator/noise 停止 loop、静音停止 loop 并回到
fallback、控件与 Web Audio 启用状态、隐藏页面时 suspend 上下文并冻结 runtime
ticks / audio packets / `patternStep`、重新可见后不重复 fetch 地恢复缓存 loop 与
timer、persisted `pagehide`/`pageshow` 的暂停/恢复一致性、静音状态经隐藏/恢复
仍保持挂起并在显式启用后恢复，以及路由 HTTP 404 / 损坏 WAV 夹具后的错误 UI、
`fixtureErrorCode`、synthetic fallback 与切回 synth 后的恢复。

## 限制

MoonBit 内没有音频解码、MoonBit 侧音频资源加载、麦克风权限处理或原生音频
后端。WAV 夹具由浏览器 host 的共享 `loadAudioBuffer` 获取并用
`decodeAudioData` 解码后循环播放；不支持的格式、损坏文件或缺失资产会返回
明确错误码与错误状态，不会由 MoonBit 尝试解码。浏览器 Web Audio API、
自动播放策略、采样率与设备音频路径因平台而异；该示例只读取分析后的
0..1 数值特征。
