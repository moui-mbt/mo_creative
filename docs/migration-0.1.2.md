# Mo Creative 0.1.2 迁移指南（P0.2 重构）

Mo Creative `0.1.2` 是首个公开发布版本，直接采用通用 creative core，因此
与未公开发布的旧根包游戏引擎 API 不兼容。根包 `moui-mbt/mo_creative`
从“Moon Runner 游戏引擎”收敛为通用 creative core；Moon Runner 的规则、
关卡、计分、输入语义与绘制层全部下沉到 `examples/moon_runner/`。

## 根包 API 变化

根包保留并且只保留与具体游戏无关的能力：

- 几何/数学：`Aabb`、`Circle`、`Vec2`、`clamp`、`lerp`、
  `ease_out_cubic`、`smoothstep`、`parallax_offset`；
- 时间：`FixedStep`；
- 确定性随机：`Rng`；
- 粒子：`ParticleSystem`、`Particle`、`ParticleKind`；
- 相机：`Camera`；
- 输入：`InputEvent`、`key_event`、`pointer_event`、`normalize_key`。

以下 Moon Runner 概念不再出现在根包 public surface，也不在根包中定义：
`Game`、`Player`、`LevelGenerator`、`ScoreState`、`GameConfig`、
`GamePhase`、`Obstacle`、`Crystal`、`Chunk`、`ObstacleKind`，以及关卡、
计分、跑酷和 Runner 输入规则。

## 旧符号映射

| 0.1 根包路径 / 符号 | 0.1.2 位置 |
|---|---|
| `moui-mbt/mo_creative.Game` | `moui-mbt/mo_creative/examples/moon_runner/game.Game` |
| `moui-mbt/mo_creative.Player` | `.../examples/moon_runner/game.Player` |
| `moui-mbt/mo_creative.LevelGenerator` | `.../examples/moon_runner/game.LevelGenerator` |
| `moui-mbt/mo_creative.ScoreState` | `.../examples/moon_runner/game.ScoreState` |
| `moui-mbt/mo_creative.GameConfig` | `.../examples/moon_runner/game.GameConfig` |
| `moui-mbt/mo_creative.GamePhase` | `.../examples/moon_runner/game.GamePhase` |
| `moui-mbt/mo_creative.Obstacle` / `ObstacleKind` / `Chunk` | `.../examples/moon_runner/game` |
| `moui-mbt/mo_creative.Crystal` | `.../examples/moon_runner/game.Crystal` |
| `moui-mbt/mo_creative.InputCode` / `InputAction` | 根包 `InputEvent` + `.../examples/moon_runner/game.RunnerAction` |
| `moui-mbt/mo_creative.code_for_key` | 根包 `normalize_key`；Runner 语义用 `.../examples/moon_runner/game.key_action` / `action_for_event` |
| `moui-mbt/mo_creative.code_for_pointer` | 根包 `pointer_event`；Runner 用 `Runner::handle_event` |
| `moui-mbt/mo_creative.ParticleKind::Crystal` | `moui-mbt/mo_creative.ParticleKind::Glow` |
| `moui-mbt/mo_creative/sketch.Runner` | `.../examples/moon_runner/game.Runner` |
| `moui-mbt/mo_creative/sketch.paint` | `.../examples/moon_runner/sketch.paint` |

`moui-mbt/mo_creative/sketch` 现在是通用 host 侧 fixed-step 时钟
`FrameClock`，不再包含 Moon Runner 类型或 paint 函数。

## 写自己的 sketch

通用 sketch 只依赖根包与 `p5`，不需要 `Game` 或任何 Runner 概念：

```moonbit
import {
  "moui-mbt/mo_creative" @core,
  "moui-mbt/mo_creative/p5" @p5,
}

let recorder = @p5.Recorder::new()
let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 960.0, 540.0)
let rng = @core.Rng::new(0xB11B)
let clock = @core.FixedStep::new()
let camera = @core.Camera::new()

sketch.setup(fn(p) {
  p.background(@p5.Color::rgb(5.0, 8.0, 22.0))
  camera.shake(6.0, 0.6)
})

sketch.draw(fn(p) {
  let steps = clock.push(16.6667)
  for _ in 0..<steps {
    camera.update(clock.step_seconds())
  }
  let shake = camera.offset()
  p.background(@p5.Color::rgb(5.0, 8.0, 22.0))
  p.push()
  p.translate(480.0 + shake.x, 270.0 + shake.y)
  p.fill(@p5.Color::rgb(121.0, 230.0, 255.0))
  p.circle(rng.range(-180.0, 180.0), rng.range(-100.0, 100.0), 24.0)
  p.pop()
})

ignore(sketch.frame(0.0))
ignore(sketch.frame(16.6667))
```

如果 sketch 由宿主按真实时钟驱动，也可以用
`moui-mbt/mo_creative/sketch.FrameClock` 获得同样的 fixed-step 累积语义。

## Moon Runner 迁移示例

```moonbit
import {
  "moui-mbt/mo_creative/examples/moon_runner/game" @runner,
  "moui-mbt/mo_creative/examples/moon_runner/sketch" @runner_sketch,
  "moui-mbt/mo_creative/p5" @p5,
}

let surface = @p5.Recorder::new()
let sketch = @p5.Sketch::new(surface as &@p5.Surface, 960.0, 540.0)
let runner = @runner.Runner::new(seed=0xB11B)

runner.handle_key("Space", true)
runner.handle_key("Space", false)
for frame in 0..<240 {
  runner.advance(frame.to_double() * 16.6667)
  @runner_sketch.paint(sketch, runner.game())
}
```

旧的根包输入映射需要拆成两层：

- 根包只负责物理事件归一化，例如
  `@core.key_event(" ", true)` → `@core.KeyDown("Space")`；
- Moon Runner 负责把 `InputEvent` 映射成 `RunnerAction`，例如
  `@runner.action_for_event(@core.pointer_event(true))` → `Some(Press)`。

## 兼容性说明

`0.1.2` 不提供旧根包符号的兼容别名。迁移时请直接更新 import 路径与
输入/粒子名称；编译器会在旧位置报 “not found”，不会静默改变行为。根包仍
不依赖 `examples/` 或 `p5/`，examples 可以依赖根包、`p5` 与 `sketch` 的
通用部分。
