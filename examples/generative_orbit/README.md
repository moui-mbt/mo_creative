# Generative Orbit

一个不包含游戏规则的 p5 生成式动画示例。84 个粒子围绕种子驱动的流场旋转，
每帧用 `noise` 调整轨道半径与尺寸，并用颜色、变换栈和逐帧时间推进构图。

## 运行

```sh
node examples/generative_orbit/package-toy.mjs
cd artifacts/generative-orbit-toy
python3 -m http.server 8080
```

打开 `http://127.0.0.1:8080/`。页面必须通过 HTTP 加载 `app.wasm`，不能直接
使用 `file://` 打开。

## p5 API

- `Sketch::noise_seed` / `Sketch::noise`
- `Random::range` 种子随机
- `ColorMode::HSB`、`Sketch::fill`、`Sketch::background`
- `Sketch::push` / `pop`、`translate` / `rotate`
- `ellipse`、`circle`、`rect` 与文字绘制

## 测试

```sh
moon test examples/generative_orbit/sketch --target native
moon test examples/generative_orbit/sketch --target wasm-gc
```

测试断言相同 seed 的粒子快照与 Recorder 输出逐帧一致，并验证状态确实随时间
推进。浏览器 smoke 会检查构建后 canvas 的尺寸与非空白像素。

该目录是可独立打包的 Mo Creative 示例，不是游戏，也不包含计分、关卡或
Moon Runner 规则。
