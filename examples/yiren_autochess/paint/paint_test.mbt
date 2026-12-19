///|
using @game {type YirenRun, auto_deploy, begin_fight, buy_shop_slot, start_game}

///|
test "title and planning frames are deterministic at 1280x720" {
  let left_recorder = @p5.Recorder::new()
  let left_sketch = @p5.Sketch::new(
    left_recorder as &@p5.Surface,
    1280.0,
    720.0,
  )
  let left_run = YirenRun::new(seed=424242U)
  left_run.set_reduced_motion(true)
  @paint.draw_frame(left_sketch, left_run)
  let left = left_recorder.snapshot()
  assert_true(left.length() > 200)
  assert_true(left.any(event => event.contains("异人棋局")))
  assert_true(left.any(event => event.contains("棋局难度 · D 切换")))
  assert_true(left.any(event => event.contains("入门")))
  assert_true(left.any(event => event.contains("修行")))
  assert_true(left.any(event => event.contains("绝境")))
  assert_true(left.any(event => event.contains("本档生涯")))
  assert_true(left.any(event => event.contains("成就 0 / 8")))

  let right_recorder = @p5.Recorder::new()
  let right_sketch = @p5.Sketch::new(
    right_recorder as &@p5.Surface,
    1280.0,
    720.0,
  )
  let right_run = YirenRun::new(seed=424242U)
  right_run.set_reduced_motion(true)
  @paint.draw_frame(right_sketch, right_run)
  assert_eq(left, right_recorder.snapshot())
}

///|
test "reduced-motion title pixels stay fixed across clock advances" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  let run = YirenRun::new(seed=7U)
  run.set_reduced_motion(true)
  @paint.draw_frame(sketch, run)
  let before = recorder.take()
  run.advance(500.0)
  run.advance(900.0)
  @paint.draw_frame(sketch, run)
  assert_eq(before, recorder.snapshot())
}

///|
test "planning scene paints the shop, bench, and synergy rail" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  let run = YirenRun::new(seed=11U)
  ignore(start_game(run))
  @paint.draw_frame(sketch, run)
  let events = recorder.snapshot()
  assert_true(events.length() > 300)
  assert_true(events.any(event => event.contains("第 1 / 12 回合")))
  assert_true(events.any(event => event.contains("炁 10")))
  assert_true(events.any(event => event.contains("等级 3")))
  assert_true(events.any(event => event.contains("羁绊")))
  assert_true(events.any(event => event.contains("棋局纪要")))
}

///|
test "item draft paints three choosable talismans" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  let run = YirenRun::new(seed=11U)
  ignore(start_game(run))
  run.screen = @game.ItemDraft
  run.item_choices = [0, 1, 2]
  @paint.draw_frame(sketch, run)
  let events = recorder.snapshot()
  assert_true(events.any(event => event.contains("法器三选一")))
  assert_true(events.any(event => event.contains("雷纹符")))
  assert_true(events.any(event => event.contains("八卦盘")))
  assert_true(events.any(event => event.contains("护心镜")))
  assert_true(events.any(event => event.contains("点击法器收入栏")))
}

///|
test "emblem draft paints faction talismans and their descriptions" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  let run = YirenRun::new(seed=11U)
  ignore(start_game(run))
  run.screen = @game.ItemDraft
  run.item_choices = [18, 19, 20]
  @paint.draw_frame(sketch, run)
  let events = recorder.snapshot()
  assert_true(events.any(event => event.contains("哪都通·工牌")))
  assert_true(events.any(event => event.contains("全性·血符")))
  assert_true(events.any(event => event.contains("天师府·法印")))
  assert_true(events.any(event => event.contains("视为 天师府 阵营")))
}

///|
test "wonder augment overlay paints the rare treatment and free reroll" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  let run = YirenRun::new(seed=11U)
  ignore(start_game(run))
  run.screen = @game.Augment
  run.augment_choices = [37, 3, 1]
  @paint.draw_frame(sketch, run)
  let events = recorder.snapshot()
  assert_true(events.any(event => event.contains("奇技现世 · 三选一")))
  assert_true(events.any(event => event.contains("八奇技")))
  assert_true(events.any(event => event.contains("大罗洞观")))
  assert_true(events.any(event => event.contains("点击此奇技选择")))
  assert_true(!events.any(event => event.contains("炁体源流")))

  let free_recorder = @p5.Recorder::new()
  let free_sketch = @p5.Sketch::new(
    free_recorder as &@p5.Surface,
    1280.0,
    720.0,
  )
  let free = YirenRun::new(seed=11U)
  ignore(start_game(free))
  free.augments = [32]
  @paint.draw_frame(free_sketch, free)
  let free_events = free_recorder.snapshot()
  assert_true(free_events.any(event => event.contains("免费 · R")))
}

///|
test "selected refined artifact paints its name and multiplier" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  let run = YirenRun::new(seed=11U)
  ignore(start_game(run))
  run.items.push(@game.refined_item_id(0))
  run.selection = @game.ItemSelected(0)
  @paint.draw_frame(sketch, run)
  let events = recorder.snapshot()
  assert_true(events.any(event => event.contains("雷纹符·精")))
  assert_true(events.any(event => event.contains("精炼法器")))
}

///|
test "contract overlay paints the client, brief, and three choices" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  let run = YirenRun::new(seed=11U)
  ignore(start_game(run))
  run.screen = @game.Contract
  run.contract_id = 0
  @paint.draw_frame(sketch, run)
  let events = recorder.snapshot()
  assert_true(events.any(event => event.contains("异人委托")))
  assert_true(events.any(event => event.contains("城南急件")))
  assert_true(events.any(event => event.contains("哪都通 · 临时委托")))
  assert_true(events.any(event => event.contains("接下急件")))
  assert_true(events.any(event => event.contains("只收订金")))
  assert_true(events.any(event => event.contains("点击接受这份委托")))
}

///|
test "combat theater paints depth and the boss stage" {
  let run = YirenRun::new(seed=13U)
  ignore(start_game(run))
  ignore(buy_shop_slot(run, 0))
  ignore(auto_deploy(run))
  run.set_reduced_motion(true)
  assert_true(begin_fight(run))
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  @paint.draw_frame(sketch, run)
  let events = recorder.snapshot()
  assert_true(events.any(event => event.contains("异人棋局 · 战阵")))
  assert_true(events.any(event => event.contains("时停 Q")))

  let boss = YirenRun::new(seed=14U)
  ignore(start_game(boss))
  ignore(buy_shop_slot(boss, 0))
  ignore(auto_deploy(boss))
  boss.round = 12
  boss.set_reduced_motion(true)
  assert_true(begin_fight(boss))
  let boss_recorder = @p5.Recorder::new()
  let boss_sketch = @p5.Sketch::new(
    boss_recorder as &@p5.Surface,
    1280.0,
    720.0,
  )
  @paint.draw_frame(boss_sketch, boss)
  let boss_events = boss_recorder.snapshot()
  assert_true(
    boss_events.any(event => event.contains("天师试炼 · 终局战阵")),
  )
}

///|
test "end panel paints round history and the damage leaderboard" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  let run = YirenRun::new(seed=11U)
  ignore(start_game(run))
  run.screen = @game.Victory
  run.round = 12
  run.hp = 23
  run.history.push({
    round: 11,
    win: true,
    draw: false,
    damage: 0,
    hp_after: 23,
    gold_after: 18,
    player_alive: 2,
    enemy_alive: 0,
    total_damage: 912.0,
    mvp_name: "冯宝宝",
  })
  run.history.push({
    round: 12,
    win: true,
    draw: false,
    damage: 0,
    hp_after: 23,
    gold_after: 24,
    player_alive: 3,
    enemy_alive: 0,
    total_damage: 1240.0,
    mvp_name: "王也",
  })
  run.damage_board.push({ unit_id: 10, name: "冯宝宝", amount: 1820.0, })
  run.damage_board.push({ unit_id: 15, name: "王也", amount: 1332.0, })
  @paint.draw_frame(sketch, run)
  let events = recorder.snapshot()
  assert_true(events.any(event => event.contains("本局战绩")))
  assert_true(events.any(event => event.contains("本局伤害榜")))
  assert_true(events.any(event => event.contains("总伤害 3152")))
  assert_true(events.any(event => event.contains("胜 2 · 负 0 · 平 0")))
  assert_true(events.any(event => event.contains("难度 修行")))
  assert_true(events.any(event => event.contains("成就 0/8")))
  assert_true(events.any(event => event.contains("返回标题")))
}

///|
test "help page five paints career records and achievements" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  let run = YirenRun::new(seed=11U)
  ignore(start_game(run))
  run.screen = @game.Help
  run.help_page = 4
  @paint.draw_frame(sketch, run)
  let events = recorder.snapshot()
  assert_true(events.any(event => event.contains("生涯与成就")))
  assert_true(events.any(event => event.contains("全胜通关")))
  assert_true(events.any(event => event.contains("残血通关")))
  assert_true(events.any(event => event.contains("第 5 / 5 页")))
  assert_true(!events.any(event => event.contains("第 4 / 4 页")))
}

///|
test "scouting overlay paints enemy units, talismans, and synergies" {
  let recorder = @p5.Recorder::new()
  let sketch = @p5.Sketch::new(recorder as &@p5.Surface, 1280.0, 720.0)
  let run = YirenRun::new(seed=11U)
  ignore(start_game(run))
  run.round = 12
  run.enemy_preview = @game.generate_enemy(12, 11U)
  run.screen = @game.Scout
  @paint.draw_frame(sketch, run)
  let events = recorder.snapshot()
  assert_true(events.length() > 300)
  assert_true(events.any(event => event.contains("敌情侦查")))
  assert_true(events.any(event => event.contains("天师府 · 张之维")))
  let units = run.enemy_preview()
  assert_true(units.length() > 0)
  let boss = units[0]
  assert_true(
    events.any(event => event.contains(@game.unit_def(boss.unit_id).name)),
  )
  assert_true(boss.items.length() > 0)
  assert_true(
    events.any(event => event.contains(@game.item_def(boss.items[0]).name)),
  )
  let statuses = @game.synergy_statuses(units)
  let mut active_label = ""
  let mut active_effect = ""
  for status in statuses {
    if status.tier > 0 && status.effects.length() > 0 && active_effect == "" {
      active_label = status.label
      active_effect = status.effects[0]
    }
  }
  assert_true(active_label.length() > 0)
  assert_true(active_effect.length() > 0)
  assert_true(events.any(event => event.contains(active_label)))
  assert_true(events.any(event => event.contains(active_effect)))
  assert_true(events.any(event => event.contains("返回")))
}
