# P5 Playground

四个可切换的 p5 风格 sketch，共用一个 Toy 入口：Shapes、Flow、Bouncing Balls
与 Introduction。它把原先只在 MoUI `moui_p5` 示例中的绘制练习带进 Mo Creative
的通用 p5 层，不依赖 MoUI、TEA、native host、HTTP loader 或图片 codec。

## 运行

```sh
node examples/p5_playground/package-toy.mjs
cd artifacts/p5-playground-toy
python3 -m http.server 8080
```

打开 `http://127.0.0.1:8080/`。页面必须通过 HTTP 加载 `app.wasm`，不能直接
使用 `file://` 打开。也可以用 `node scripts/build-showcase.mjs` 构建站点后从
`_site/sketches/p5-playground/` 访问。

## 交互

- `1`–`4` 或页面的四个按钮切换 sketch
- `R` 重置当前 sketch，`N` 在 Shapes 中触发一次轨迹爆发
- Flow：拖拽/点击重新播种粒子，鼠标滚轮改变流场速度
- Bouncing Balls：点击或空格加球，按住指针推开小球
- Introduction：20 秒自动循环，展示绘制层、宿主边界与 Surface 目标

## p5 能力

- `Sketch::create_image` 与 `Image::get` / `set` / `load_pixels` /
  `update_pixels` / `resize` / `tinted`
- `Sketch::tint` / `no_tint`，以及传给 `Surface::draw_image` 的 tint
- `Sketch::create_graphics` 离屏记录矢量绘制，并通过 `Sketch::image` 重放
- 生命周期、pointer/keyboard/wheel 输入、HSB、变换栈、样条、文字与噪声

浏览器 host 只执行 Canvas2D Surface 指令；图片/视频解码、字体选择与 PNG 导出
留在 host，MoonBit 不读取文件。

## 测试

```sh
moon test examples/p5_playground/sketch --target native
moon test examples/p5_playground/sketch --target wasm-gc
```

测试覆盖四个 demo 的绘制与切换、Shapes 的轨迹/爆发/重置、Balls 的加球与指针
斥力、Flow 的滚轮速度边界与重播种，以及 image/graphics 徽章的重放路径。
