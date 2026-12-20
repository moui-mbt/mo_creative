# Platformer Lab

一个把 `motion/` 确定性运动内核真正用起来的可玩平台跳跃示例。它不是又一款
完整的商业游戏，而是一个可检查、可复用的实验室：

- 重力、终端下落速度、可变跳跃高度；
- 逐轴整像素 swept AABB，快速移动不会穿过一格厚的墙；
- 子像素累加，不在帧边界丢掉小数速度；
- 7 tick coyote time 与 7 tick jump buffer；
- 相机跟随、金币、坠落重生和终点传送门。

关卡规则和绘制都在示例包内；根包仍然只有通用 creative core，没有平台跳跃
规则。

## 运行

```sh
node examples/platformer_lab/package-toy.mjs
node scripts/build-showcase.mjs
npm run serve
```

打开 `http://127.0.0.1:8080/games/platformer-lab/index.html`。页面必须通过
HTTP 加载 `app.wasm`，不能直接使用 `file://` 打开。

## 操作

- 移动：`A` / `D` 或左右方向键；
- 跳跃：`Space` / `W` / 上方向键；短按低跳，长按高跳；
- 重开：`R`；通关后轻点画面中间也可重开；
- 触屏：左右三分之一按住移动，中间轻点跳跃；通关后轻点中间重新开始。

收集金币不是通关前置条件，终点传送门始终可用。HUD 中的 COYOTE / BUFFER
条显示内核当前的宽限窗口，方便观察参数和手感。

## 结构

```text
game/       关卡、金币、终点、坠落重生和固定 120 Hz 步进
sketch/     p5 绘制与确定性 Recorder 测试
toy_wasm/   Canvas2D Toy ABI 与输入桥
toy_source/ 无外部依赖的浏览器壳
```

运动内核位于 [`motion/`](../../motion/README.mbt.md)；它只接收
`solid_at(tile_x, tile_y)`，不包含金币、尖刺、终点或重生逻辑。

## 测试

```sh
moon test examples/platformer_lab/game --target native
moon test examples/platformer_lab/game --target wasm-gc
moon test examples/platformer_lab/sketch --target native
moon test examples/platformer_lab/sketch --target wasm-gc
```

测试覆盖关卡的实心/缺口/平台、落地与跳跃弧线、coyote time、jump buffer、
金币与终点状态、重开和确定性回放；绘制测试检查非空且确定性的 p5 输出。
