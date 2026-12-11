# Particle Type

指针交互的 p5 粒子文字示例。粒子从 “MO” 位图目标生成，悬停或拖动指针会把
它们推开，松手后弹簧力让文字重新聚合。没有计分、胜负或关卡。

## 运行

```sh
node examples/particle_type/package-toy.mjs
cd artifacts/particle-type-toy
python3 -m http.server 8080
```

打开 `http://127.0.0.1:8080/`，移动鼠标或在触屏上拖动。

## p5 API

- `Sketch::setup` / `Sketch::draw` / `Sketch::frame` 生命周期
- `Sketch::pointer_move` / `pointer_down` / `pointer_up` 输入状态
- `Random::range`、`dist`、`constrain`
- `ColorMode::HSB`、`push` / `pop`、`translate` / `rotate`
- `circle` 粒子与 `no_stroke` / `fill` 样式

## 测试

```sh
moon test examples/particle_type/sketch --target native
moon test examples/particle_type/sketch --target wasm-gc
```

测试覆盖：相同 seed 的粒子目标一致、指针排斥后粒子确实偏移、弹簧最终回位、
Recorder 输出包含粒子与文字、`Sketch` 生命周期与鼠标状态同步。
