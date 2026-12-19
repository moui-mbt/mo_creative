///|
/// HUD, right rail, shop action bar, title poster, and end-state panels.

///|
fn panel_rect(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  w : Double,
  h : Double,
) -> Unit {
  sketch.no_stroke()
  sketch.fill(ink_panel)
  sketch.rect(x, y, w, h, tl=10.0, tr=10.0, br=10.0, bl=10.0)
  sketch.no_fill()
  sketch.stroke(gold.with_alpha(0.20))
  sketch.stroke_weight(1.0)
  sketch.rect(x, y, w, h, tl=10.0, tr=10.0, br=10.0, bl=10.0)
}

///|
fn button(
  sketch : @p5.Sketch,
  rect : @game.Rect,
  label : String,
  hint : String,
  hovered : Bool,
  enabled : Bool,
) -> Unit {
  sketch.no_stroke()
  sketch.fill(
    if hovered && enabled {
      rgba(54.0, 70.0, 66.0, 246.0)
    } else if enabled {
      rgba(24.0, 34.0, 38.0, 236.0)
    } else {
      rgba(16.0, 20.0, 24.0, 220.0)
    },
  )
  sketch.rect(rect.x, rect.y, rect.w, rect.h, tl=7.0, tr=7.0, br=7.0, bl=7.0)
  sketch.no_fill()
  sketch.stroke(
    if enabled {
      gold.with_alpha(if hovered { 0.74 } else { 0.30 })
    } else {
      paper_dim.with_alpha(0.16)
    },
  )
  sketch.stroke_weight(if hovered && enabled { 1.6 } else { 1.0 })
  sketch.rect(rect.x, rect.y, rect.w, rect.h, tl=7.0, tr=7.0, br=7.0, bl=7.0)
  sketch.no_stroke()
  sketch.fill(if enabled { paper } else { paper_dim.with_alpha(0.5) })
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(15.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
  sketch.text(label, rect.x + rect.w / 2.0, rect.y + rect.h * 0.40)
  sketch.fill(if enabled { muted } else { paper_dim.with_alpha(0.4) })
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(12.0)
  sketch.text(hint, rect.x + rect.w / 2.0, rect.y + rect.h * 0.73)
}

///|
fn difficulty_chip(
  sketch : @p5.Sketch,
  rect : @game.Rect,
  difficulty : @game.Difficulty,
  selected : Bool,
  hovered : Bool,
) -> Unit {
  sketch.no_stroke()
  sketch.fill(
    if selected {
      gold.with_alpha(0.18)
    } else if hovered {
      rgba(54.0, 70.0, 66.0, 220.0)
    } else {
      rgba(24.0, 34.0, 38.0, 200.0)
    },
  )
  sketch.rect(rect.x, rect.y, rect.w, rect.h, tl=7.0, tr=7.0, br=7.0, bl=7.0)
  sketch.no_fill()
  sketch.stroke(
    if selected {
      gold.with_alpha(0.86)
    } else {
      gold.with_alpha(if hovered { 0.56 } else { 0.24 })
    },
  )
  sketch.stroke_weight(if selected { 1.6 } else { 1.0 })
  sketch.rect(rect.x, rect.y, rect.w, rect.h, tl=7.0, tr=7.0, br=7.0, bl=7.0)
  sketch.no_stroke()
  sketch.fill(if selected { gold } else { paper })
  sketch.text_style(
    if selected {
      @p5.TextStyle::Bold
    } else {
      @p5.TextStyle::Normal
    },
  )
  sketch.text_size(13.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.text(
    @game.difficulty_name(difficulty),
    rect.x + rect.w / 2.0,
    rect.y + 7.0,
  )
  sketch.fill(if selected { gold.with_alpha(0.78) } else { muted })
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(9.0)
  sketch.text(
    @game.difficulty_tagline(difficulty),
    rect.x + rect.w / 2.0,
    rect.y + 24.0,
  )
}

///|
fn draw_top_bar(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(6.0, 10.0, 14.0, 236.0))
  sketch.rect(0.0, 0.0, 1280.0, 56.0)
  sketch.fill(gold.with_alpha(0.16))
  sketch.rect(0.0, 55.0, 1280.0, 1.0)
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(18.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::VCenter)
  sketch.text("异人棋局", 20.0, 26.0)
  sketch.fill(paper_dim)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(12.0)
  sketch.text("· 一人之下", 92.0, 27.0)
  sketch.fill(gold)
  sketch.text_size(14.0)
  sketch.text("第 \{run.round()} / 12 回合", 178.0, 27.0)
  sketch.fill(if run.phase() == @game.Fight { cinnabar } else { qi })
  sketch.text(
    if run.phase() == @game.Fight {
      "战斗"
    } else {
      "备战"
    },
    300.0,
    27.0,
  )
  sketch.fill(paper_dim)
  sketch.text_size(12.0)
  sketch.text(@game.opponent_def(run.round()).name, 346.0, 27.0)
  let hp_color = if run.hp() <= 12 { blood } else { jade }
  sketch.fill(hp_color)
  sketch.text_size(15.0)
  sketch.text("命 \{run.hp()}", 560.0, 27.0)
  sketch.fill(gold)
  sketch.text("炁 \{run.gold()}", 636.0, 27.0)
  sketch.fill(paper)
  sketch.text("等级 \{run.level()}", 712.0, 27.0)
  sketch.fill(paper_dim)
  sketch.text_size(12.0)
  sketch.text("XP \{run.xp()}/\{@game.xp_needed(run.level())}", 772.0, 28.0)
  sketch.fill(
    if run.streak() > 0 {
      jade
    } else if run.streak() < 0 {
      blood
    } else {
      paper_dim
    },
  )
  let streak_label = if run.streak() > 0 {
    "连胜 \{run.streak()}"
  } else if run.streak() < 0 {
    "连败 \{run.streak().abs()}"
  } else {
    "连胜 0"
  }
  sketch.text(streak_label, 866.0, 28.0)
  sketch.fill(gold)
  sketch.text("速度 \{run.speed()}×", 940.0, 28.0)
  let speed_rect = @game.top_speed_rect()
  let scout_rect = @game.top_scout_rect()
  let help_rect = @game.top_help_rect()
  let mute_rect = @game.top_mute_rect()
  button(
    sketch,
    speed_rect,
    "F",
    "速度",
    run.hover() == @game.SpeedButton,
    true,
  )
  if run.screen() == @game.Planning {
    button(
      sketch,
      scout_rect,
      "侦",
      "敌情",
      run.hover() == @game.ScoutButton,
      true,
    )
  }
  button(
    sketch,
    help_rect,
    "?",
    "玩法",
    run.hover() == @game.HelpButton,
    true,
  )
  button(
    sketch,
    mute_rect,
    if run.muted {
      "静"
    } else {
      "音"
    },
    if run.muted {
      "开声"
    } else {
      "静音"
    },
    run.hover() == @game.MuteButton,
    true,
  )
}

///|
fn draw_opponent_card(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  let opponent = @game.opponent_def(run.round())
  panel_rect(sketch, 790.0, 64.0, 470.0, 128.0)
  sketch.no_stroke()
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(18.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text(opponent.name, 806.0, 78.0)
  sketch.fill(if opponent.kind == @game.Boss { cinnabar } else { gold })
  sketch.text_size(12.0)
  sketch.text(@game.opponent_kind_name(opponent.kind), 806.0, 104.0)
  sketch.fill(qi)
  sketch.text(opponent.trait_text, 882.0, 104.0)
  sketch.fill(paper_dim)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(12.0)
  sketch.text(opponent.flavor, 806.0, 128.0, max_width=436.0)
  sketch.fill(muted)
  sketch.text_size(12.0)
  sketch.text(
    "预算 \{opponent.unit_count} 人 · 基础伤害 \{opponent.base_damage}",
    806.0,
    168.0,
  )
}

///|
fn draw_synergy_panel(
  sketch : @p5.Sketch,
  units : Array[@game.OwnedUnit],
) -> Unit {
  panel_rect(sketch, 790.0, 198.0, 470.0, 204.0)
  sketch.no_stroke()
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(15.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text("羁绊", 806.0, 210.0)
  let statuses = @game.synergy_statuses(units)
  let mut y = 234.0
  let mut active_count = 0
  for status in statuses {
    if status.count > 0 {
      active_count = active_count + 1
      let active = status.tier > 0
      sketch.fill(
        if active {
          if status.faction {
            gold
          } else {
            qi
          }
        } else {
          paper_dim
        },
      )
      sketch.text_size(12.0)
      sketch.text_style(
        if active {
          @p5.TextStyle::Bold
        } else {
          @p5.TextStyle::Normal
        },
      )
      sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
      sketch.text(status.label, 806.0, y)
      sketch.fill(paper)
      sketch.text_style(@p5.TextStyle::Normal)
      sketch.text_size(12.0)
      sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
      let target = if status.next_count > 0 {
        "\{status.count}/\{status.next_count} · 还差 \{status.next_count - status.count}"
      } else {
        "\{status.count} · 已满"
      }
      sketch.text(target, 1258.0, y)
      let effect = if active && status.effects.length() > 0 {
        status.effects.join(" · ")
      } else if status.next_count > 0 {
        "下一档再上 \{status.next_count - status.count} 名不同棋子"
      } else {
        "已激活"
      }
      {
        sketch.fill(muted)
        sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
        sketch.text_size(11.0)
        sketch.text_wrap(@p5.TextWrap::Char)
        sketch.text(effect, 806.0, y + 14.0, max_width=444.0)
      }
      y = y + 31.0
      if y > 388.0 {
        break
      }
    }
  }
  if active_count == 0 {
    sketch.fill(paper_dim)
    sketch.text_size(12.0)
    sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
    sketch.text("上阵不同棋子以激活 2/3/4 件套羁绊", 806.0, 238.0)
  }
  sketch.text_wrap(@p5.TextWrap::Word)
}

///|
fn draw_item_panel(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  panel_rect(sketch, 790.0, 408.0, 470.0, 80.0)
  sketch.no_stroke()
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(14.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text("法器 \{run.item_count()}/10", 800.0, 414.0)
  let items = run.items()
  for index in 0..<@game.MAX_ITEMS {
    let rect = @game.item_rect(index)
    let hover = run.hover() == @game.ItemHit(index)
    let selected = match run.selection() {
      @game.ItemSelected(selected) => selected == index
      _ => false
    }
    sketch.no_stroke()
    sketch.fill(
      if hover || selected {
        rgba(96.0, 218.0, 202, 40.0)
      } else {
        rgba(20.0, 28.0, 34.0, 160.0)
      },
    )
    sketch.rect(rect.x, rect.y, rect.w, rect.h, tl=4.0, tr=4.0, br=4.0, bl=4.0)
    sketch.no_fill()
    sketch.stroke(
      if selected {
        cinnabar.with_alpha(0.9)
      } else {
        gold.with_alpha(0.2)
      },
    )
    sketch.stroke_weight(1.0)
    sketch.rect(rect.x, rect.y, rect.w, rect.h, tl=4.0, tr=4.0, br=4.0, bl=4.0)
    if index < items.length() {
      let def = @game.item_def(items[index])
      sketch.no_stroke()
      sketch.fill(
        match @game.item_emblem_faction(items[index]) {
          Some(faction) => faction_color(faction)
          None => gold
        },
      )
      sketch.text_style(@p5.TextStyle::Bold)
      sketch.text_size(14.0)
      sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
      sketch.text(def.glyph, rect.x + rect.w / 2.0, rect.y + rect.h / 2.0)
    }
  }
  let hovered_item = match run.hover() {
    @game.ItemHit(index) =>
      if index < items.length() {
        Some(index)
      } else {
        None
      }
    _ => None
  }
  match hovered_item {
    Some(index) => {
      let def = @game.item_def(items[index])
      sketch.no_stroke()
      sketch.fill(rgba(8.0, 12.0, 16.0, 238.0))
      sketch.rect(790.0, 494.0, 470.0, 30.0, tl=4.0, tr=4.0, br=4.0, bl=4.0)
      sketch.fill(paper)
      sketch.text_size(12.0)
      sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::VCenter)
      sketch.text("\{def.name} · \{def.description}", 802.0, 509.0)
    }
    None => ()
  }
}

///|
fn draw_log_panel(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  sketch.no_stroke()
  sketch.fill(paper_dim.with_alpha(0.8))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text("棋局纪要", 790.0, 500.0)
  sketch.text_style(@p5.TextStyle::Normal)
  let log = run.log()
  let start = (log.length() - 4).max(0)
  let mut y = 520.0
  for index in start..<log.length() {
    sketch.fill(muted)
    sketch.text_size(12.0)
    sketch.text(log[index], 790.0, y, max_width=468.0)
    y = y + 24.0
  }
}

///|
fn draw_action_bar(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(8.0, 12.0, 17.0, 194.0))
  sketch.rect(1016.0, 602.0, 248.0, 114.0, tl=8.0, tr=8.0, br=8.0, bl=8.0)
  let refresh_cost = @game.refresh_cost(run)
  button(
    sketch,
    @game.refresh_rect(),
    "刷新",
    if refresh_cost == 0 {
      "免费 · R"
    } else {
      "2 炁 · R"
    },
    run.hover() == @game.RefreshButton,
    refresh_cost == 0 || run.gold() >= 2,
  )
  button(
    sketch,
    @game.buy_xp_rect(),
    "买 XP",
    "4 炁 · E",
    run.hover() == @game.BuyXpButton,
    run.gold() >= 4 && run.level() < 7,
  )
  button(
    sketch,
    @game.auto_deploy_rect(),
    "一键布阵",
    "A",
    run.hover() == @game.AutoDeployButton,
    true,
  )
  let has_units = run.board().length() > 0
  button(
    sketch,
    @game.fight_rect(),
    "迎战",
    "Space",
    run.hover() == @game.FightButton,
    has_units,
  )
  button(
    sketch,
    @game.sell_rect(),
    "出售",
    "X",
    run.hover() == @game.SellButton,
    run.selected_unit() is Some(_),
  )
  button(
    sketch,
    @game.shop_lock_rect(),
    if run.shop_locked() {
      "已锁牌"
    } else {
      "锁牌"
    },
    "L",
    run.hover() == @game.LockShopButton,
    true,
  )
}

///|
pub fn draw_hud(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  draw_status_hud(sketch, run)
  draw_action_bar(sketch, run)
}

///|
fn draw_combat_bar(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  state : @game.CombatState,
) -> Unit {
  let snapshot = state.snapshot()
  sketch.no_stroke()
  sketch.fill(rgba(6.0, 10.0, 14.0, 218.0))
  sketch.rect(266.0, 70.0, 350.0, 34.0, tl=6.0, tr=6.0, br=6.0, bl=6.0)
  sketch.fill(if run.time_stop_active() { qi } else { paper })
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(14.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::VCenter)
  sketch.text(
    "第 \{run.round()} 回合 · \{one_decimal(snapshot.seconds)}s / 45s",
    280.0,
    87.0,
  )
  sketch.fill(jade)
  sketch.text("我 \{snapshot.player_alive}", 486.0, 87.0)
  sketch.fill(blood)
  sketch.text("敌 \{snapshot.enemy_alive}", 530.0, 87.0)
  sketch.fill(gold)
  sketch.text("伤 \{snapshot.player_damage.round().to_int()}", 574.0, 87.0)
  button(
    sketch,
    @game.time_stop_rect(),
    "时停 Q",
    if run.time_stop_used() {
      "已用"
    } else {
      "一次"
    },
    run.hover() == @game.TimeStopButton,
    !run.time_stop_used() || run.time_stop_active(),
  )
}

///|
fn record_line(run : @game.YirenRun) -> String {
  let difficulty = run.difficulty()
  let runs = run.tier_runs(difficulty)
  if runs == 0 {
    "本档生涯：暂无记录 · 完成一局后在此留下最佳战绩"
  } else if run.tier_wins(difficulty) == 0 {
    "本档生涯：最高第 \{run.tier_best_round(difficulty)} 回合 · 对局 \{runs} · 尚未通关"
  } else {
    "本档生涯：最高第 \{run.tier_best_round(difficulty)} 回合 · 最佳命数 \{run.tier_best_hp(difficulty)} · 对局 \{runs} · 通关 \{run.tier_wins(difficulty)}"
  }
}

///|
fn draw_damage_line(
  sketch : @p5.Sketch,
  line : @game.DamageLine,
  rank : Int32,
  x : Double,
  y : Double,
  width : Double,
  max_damage : Double,
) -> Unit {
  let ratio = if max_damage > 0.0 {
    (line.amount / max_damage).min(1.0)
  } else {
    0.0
  }
  sketch.no_stroke()
  sketch.fill(gold.with_alpha(0.14))
  sketch.rect(x, y + 14.0, width, 3.0)
  sketch.fill(gold.with_alpha(0.72))
  sketch.rect(x, y + 14.0, width * ratio, 3.0)
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text("\{rank}. \{line.name}", x, y, max_width=width - 58.0)
  sketch.fill(muted)
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  sketch.text(line.amount.round().to_int().to_string(), x + width, y)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
}

///|
pub fn draw_title(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  time : Double,
  reduced : Bool,
) -> Unit {
  draw_background(sketch, time, true, reduced)
  sketch.no_stroke()
  sketch.fill(rgba(8.0, 12.0, 18.0, 110.0))
  sketch.rect(0.0, 0.0, 1280.0, 720.0)
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(18.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text("MO CREATIVE · SHOWCASE 14", 70.0, 64.0)
  sketch.fill(gold)
  sketch.text_size(14.0)
  sketch.text("单机自走棋 · 十二回合", 70.0, 92.0)
  sketch.fill(paper)
  sketch.text_size(84.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::VCenter)
  sketch.text("异人棋局", 66.0, 232.0)
  sketch.fill(cinnabar)
  sketch.text_size(42.0)
  sketch.text("一人之下", 70.0, 296.0)
  sketch.fill(paper_dim)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(18.0)
  sketch.text(
    "Yiren Autochess · a fan-made, non-commercial prototype", 72.0, 338.0,
  )
  sketch.fill(muted)
  sketch.text_size(14.0)
  sketch.text(
    "以炁为棋，以命为注。十二回合，走到老天师面前。", 72.0,
    372.0,
  )
  sketch.fill(gold.with_alpha(0.86))
  sketch.text_size(13.0)
  sketch.text(record_line(run), 72.0, 452.0, max_width=360.0)
  sketch.fill(paper_dim)
  sketch.text_size(12.0)
  sketch.text(
    "成就 \{run.achievement_total()} / \{@game.ACHIEVEMENT_COUNT} · H 查看生涯",
    72.0,
    478.0,
  )
  sketch.fill(muted)
  sketch.text_size(11.0)
  sketch.text("棋局难度 · D 切换", 500.0, 390.0)
  for index in 0..<@game.difficulty_count() {
    let difficulty = @game.difficulty_from_id(index)
    difficulty_chip(
      sketch,
      @game.title_difficulty_rect(index),
      difficulty,
      run.difficulty() == difficulty,
      run.hover() == @game.DifficultyHit(index),
    )
  }
  let hover_start = run.hover() == @game.StartButton
  let hover_help = run.hover() == @game.HelpButton
  button(
    sketch,
    @game.title_start_rect(),
    "开始棋局",
    "Enter",
    hover_start,
    true,
  )
  button(sketch, @game.title_help_rect(), "玩法说明", "H", hover_help, true)
  sketch.fill(paper_dim)
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text("同人原型 · 非商业 · 与权利方无关", 72.0, 636.0)
  sketch.text(
    "角色与世界观来自《一人之下》，版权归原作者与权利方。",
    72.0, 656.0,
  )
  sketch.text(
    "画面全部由 MoonBit + p5 程序化绘制，无原作素材。", 72.0, 676.0,
  )
  let seals = ["三", "四", "陶", "福", "才", "白"]
  let positions : Array[(Double, Double)] = [
    (900.0, 250.0),
    (1030.0, 214.0),
    (1140.0, 312.0),
    (944.0, 386.0),
    (1074.0, 444.0),
    (1180.0, 520.0),
  ]
  for index in 0..<6 {
    let (x, y) = positions[index]
    let bob = if reduced {
      0.0
    } else {
      @cmath.sin(time * 0.8 + index.to_double() * 1.4) * 6.0
    }
    sketch.push()
    sketch.translate(x, y + bob)
    sketch.no_stroke()
    sketch.fill(rgba(8.0, 12.0, 16.0, 170.0))
    sketch.circle(0.0, 0.0, 42.0)
    sketch.no_fill()
    sketch.stroke(gold.with_alpha(0.34))
    sketch.stroke_weight(1.2)
    sketch.circle(0.0, 0.0, 42.0)
    sketch.no_stroke()
    sketch.fill(paper.with_alpha(0.86))
    sketch.text_style(@p5.TextStyle::Bold)
    sketch.text_size(36.0)
    sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    sketch.text(seals[index], 0.0, -3.0)
    sketch.pop()
  }
  // A cinnabar seal is the only saturated accent on the poster.
  sketch.push()
  sketch.translate(318.0, 386.0)
  sketch.rotate(0.06)
  sketch.no_stroke()
  sketch.fill(cinnabar)
  sketch.rect(-44.0, -30.0, 88.0, 60.0, tl=4.0, tr=4.0, br=4.0, bl=4.0)
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(20.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
  sketch.text("异人", 0.0, -7.0)
  sketch.text_size(12.0)
  sketch.text("棋局", 0.0, 14.0)
  sketch.pop()
}

///|
pub fn draw_combat_overlay(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  state : @game.CombatState,
) -> Unit {
  draw_combat_bar(sketch, run, state)
  if run.time_stop_active() {
    sketch.no_stroke()
    sketch.fill(qi.with_alpha(0.16))
    sketch.rect(20.0, 64.0, 750.0, 456.0, tl=10.0, tr=10.0, br=10.0, bl=10.0)
    sketch.fill(qi)
    sketch.text_style(@p5.TextStyle::Bold)
    sketch.text_size(16.0)
    sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    sketch.text(
      "奇门 · 时停：先点己方棋子，再点空格或己方棋子换位",
      395.0, 492.0,
    )
  }
}

///|
fn draw_help_page(sketch : @p5.Sketch, page : Int32) -> Unit {
  let pages : Array[Array[String]] = [
    [
      "商店与炁币", "回合开始免费刷新 5 张牌；手动刷新 2 炁，买 XP 4 炁。",
      "买牌进入 9 格备战席；上阵上限等于等级（3–7）。", "每回合基础 5 炁 + 利息（每 10 炁 +1，上限 5）+ 连胜/连败奖励。",
      "利息在结算时按手头炁币计算，攒 10/20/30 炁是稳妥路线。",
      "按 L 锁牌：下一回合保留这五张牌；再按 L 解锁。", "出售 1/2/3 星分别返还 1×/3×/9× 费用。",
      "等级 XP：4 级 2，5 级 6，6 级 12，7 级 20。",
    ],
    [
      "合成与羁绊", "3 张同 id 同星自动合成下一星，优先保留已上阵/带装备的棋子。",
      "2 星 = 2× 基础属性；3 星 = 3.6× 基础属性。", "只有已上阵的不同棋子计入羁绊；备战席与重复 copie 不计。",
      "阵营 2/3/4 件套，职业 2/3 件套；右侧实时显示下一档差几人。",
      "升星不会额外叠加羁绊；换阵时留意不要拆散关键件套。",
      "棋盘每格有五行；棋子站上本命行格（阵营对应五行）时伤害 +10%、起始能量 +10。",
      "一键布阵按战力贪心填满上阵位，适合快速验证阵容。",
    ],
    [
      "法器与卦象", "法器栏最多 10 件；点法器再点棋子即可装备，每名棋子最多 3 件。",
      "法器覆盖攻击、法强、护甲、攻速、回春、起始能量、暴击、",
      "暴击伤害、吸血与开局护盾；同类百分比在各自乘区相加。",
      "两件同名法器装到同一棋子会自动精炼为「·精」，属性 ×1.5 且仍占一个法器位；纹章不参与精炼。",
      "第 3/7/11 回合后法器三选一；第 5/9 回合随机获得法器，",
      "第 11 回合额外再给 1 件。", "第 2/5/8/11 回合后三选一卦象，效果含经济、生命、能量、",
      "伤害、攻速、暴击、吸血、护盾、上阵位与法器掉落。",
      "第 5/11 回合会混入一门八奇技；奇技是规则级强化，可与普通卦象并存。",
    ],
    [
      "战斗、时停与快捷键", "30 tick/秒固定逻辑；战斗最长 45 秒，时限按剩余总生命判定。",
      "普攻 +10 能量，受伤 +5；100 能量施放技能，技能清空能量。",
      "每场战斗一次奇门·时停：Q 后点己方棋子，再点空格或己方棋子换位。",
      "速度 F 切换 1×/2×/4×；4× 只影响动画与逻辑推进节奏。",
      "快捷键：Enter 开始/继续，1–5 买牌，三选一时 1–3 选择，R 刷新，L 锁牌，E 买 XP，A 一键布阵，",
      "Space 迎战/继续，Q 时停，F 速度，S 侦查，X 出售，Esc 关闭，H 帮助。",
      "S 侦查可看敌方完整阵容、法器与羁绊；对手不会读取你的棋盘。",
      "标题页 D 或点击难度块切换 入门/修行/绝境；结算页 Esc 返回标题。",
    ],
    [
      "生涯与成就", "每档难度独立记录最佳回合、最佳命数与胜场；旧版全局记录首次加载时归入修行。",
      "成就只做记录，不提供战斗加成。完成一局或达成特殊阵容时自动解锁。",
      "初入异人界 · 完成任意一局", "首胜 · 第一次通关十二回合",
      "全胜通关 · 以十二连胜通关", "绝境通关 · 在绝境难度通关",
      "三星异人 · 结算时拥有 3 星棋子", "双奇技 · 同一局拥有两门八奇技",
      "炼器有成 · 结算时拥有·精法器", "残血通关 · 以 5 点或更少命数通关",
      "标题页显示本档生涯与成就总数；结算页会播报新解锁成就。",
    ],
  ]
  let clamped = page.max(0).min(4)
  let lines = pages[clamped]
  sketch.no_stroke()
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(22.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text(lines[0], 140.0, 116.0)
  let mut y = 158.0
  for index in 1..<lines.length() {
    sketch.fill(if index == 1 { gold } else { muted })
    sketch.text_style(
      if index == 1 {
        @p5.TextStyle::Bold
      } else {
        @p5.TextStyle::Normal
      },
    )
    sketch.text_size(14.0)
    sketch.text(lines[index], 140.0, y, max_width=1000.0)
    y = y + 30.0
  }
  sketch.fill(paper_dim)
  sketch.text_size(12.0)
  sketch.text("第 \{clamped + 1} / 5 页", 640.0, 652.0)
}

///|
pub fn draw_help(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(4.0, 7.0, 10.0, 226.0))
  sketch.rect(0.0, 0.0, 1280.0, 720.0)
  panel_rect(sketch, 120.0, 84.0, 1040.0, 590.0)
  draw_help_page(sketch, run.help_page)
  button(
    sketch,
    @game.help_prev_rect(),
    "上一页",
    "←",
    run.hover() == @game.HelpPrevButton,
    run.help_page > 0,
  )
  button(
    sketch,
    @game.help_next_rect(),
    "下一页",
    "→",
    run.hover() == @game.HelpNextButton,
    run.help_page < 4,
  )
  button(
    sketch,
    @game.help_close_rect(),
    "关闭 H",
    "Esc",
    run.hover() == @game.CloseHelpButton,
    true,
  )
}

///|
fn draw_scout_unit_card(
  sketch : @p5.Sketch,
  unit : @game.OwnedUnit,
  x : Double,
  y : Double,
) -> Unit {
  let def = @game.unit_def(unit.unit_id)
  let w = 344.0
  let h = 92.0
  sketch.no_stroke()
  sketch.fill(rgba(18.0, 26.0, 32.0, 238.0))
  sketch.rect(x, y, w, h, tl=8.0, tr=8.0, br=8.0, bl=8.0)
  sketch.no_fill()
  sketch.stroke(faction_color(def.faction).with_alpha(0.34))
  sketch.stroke_weight(1.0)
  sketch.rect(x, y, w, h, tl=8.0, tr=8.0, br=8.0, bl=8.0)
  sketch.no_stroke()
  sketch.fill(faction_color(def.faction).with_alpha(0.16))
  sketch.rect(x + 12.0, y + 12.0, 48.0, 48.0, tl=8.0, tr=8.0, br=8.0, bl=8.0)
  sketch.fill(faction_color(def.faction))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(28.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
  sketch.text(def.glyph, x + 36.0, y + 36.0)
  sketch.fill(paper)
  sketch.text_size(16.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text(def.name, x + 72.0, y + 11.0)
  sketch.fill(gold)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(11.0)
  sketch.text(star_text(unit.star), x + 72.0, y + 33.0)
  sketch.fill(paper_dim)
  sketch.text(
    "\{@game.faction_name(def.faction)} · \{@game.role_name(def.role)} · \{@game.element_name(@game.faction_element(def.faction))}行",
    x + 120.0,
    y + 33.0,
  )
  let item_parts : Array[String] = []
  for item_id in unit.items {
    item_parts.push(@game.item_def(item_id).name)
  }
  sketch.fill(if unit.items.length() > 0 { qi } else { paper_dim })
  sketch.text_size(11.0)
  sketch.text(
    if unit.items.length() > 0 {
      "法器 " + item_parts.join(" · ")
    } else {
      "法器 无"
    },
    x + 72.0,
    y + 58.0,
    max_width=w - 84.0,
  )
  sketch.fill(gold)
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  sketch.text("\{def.cost} 费", x + w - 14.0, y + 12.0)
}

///|
fn draw_scout_synergy_card(
  sketch : @p5.Sketch,
  status : @game.SynergyStatus,
  x : Double,
  y : Double,
) -> Unit {
  let w = 288.0
  sketch.no_stroke()
  sketch.fill(
    if status.tier > 0 {
      rgba(28.0, 38.0, 37.0, 220.0)
    } else {
      rgba(18.0, 24.0, 28.0, 190.0)
    },
  )
  sketch.rect(x, y, w, 52.0, tl=6.0, tr=6.0, br=6.0, bl=6.0)
  sketch.no_fill()
  sketch.stroke(
    if status.tier > 0 {
      if status.faction {
        gold.with_alpha(0.62)
      } else {
        qi.with_alpha(0.62)
      }
    } else {
      paper_dim.with_alpha(0.20)
    },
  )
  sketch.stroke_weight(1.0)
  sketch.rect(x, y, w, 52.0, tl=6.0, tr=6.0, br=6.0, bl=6.0)
  sketch.no_stroke()
  sketch.fill(
    if status.tier > 0 {
      if status.faction {
        gold
      } else {
        qi
      }
    } else {
      paper_dim
    },
  )
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text(status.label, x + 10.0, y + 7.0)
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  sketch.text("\{status.count} 人", x + w - 10.0, y + 7.0)
  sketch.fill(paper_dim)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(10.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text(
    if status.tier > 0 {
      if status.next_count > 0 {
        "已激活 \{status.tier} 档 · 下一档 \{status.next_count} 人"
      } else {
        "已激活 \{status.tier} 档 · 满档"
      }
    } else {
      "未激活 · \{status.next_count} 人激活"
    },
    x + 10.0,
    y + 23.0,
  )
  if status.effects.length() > 0 {
    sketch.fill(paper.with_alpha(0.82))
    sketch.text(status.effects[0], x + 10.0, y + 36.0, max_width=w - 20.0)
  }
}

///|
pub fn draw_scout_overlay(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  let units = run.enemy_preview()
  let opponent = @game.opponent_def(run.round())
  let mut star_total = 0
  let mut item_total = 0
  for unit in units {
    star_total = star_total + unit.star
    item_total = item_total + unit.items.length()
  }
  sketch.no_stroke()
  sketch.fill(rgba(3.0, 6.0, 9.0, 210.0))
  sketch.rect(0.0, 0.0, 1280.0, 720.0)
  panel_rect(sketch, 100.0, 70.0, 1080.0, 580.0)
  sketch.fill(cinnabar)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(25.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text("敌情侦查", 120.0, 86.0)
  sketch.fill(paper)
  sketch.text_size(16.0)
  sketch.text(opponent.name, 120.0, 116.0)
  sketch.fill(gold)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(12.0)
  sketch.text(
    "第 \{run.round()} / 12 回合 · \{@game.opponent_kind_name(opponent.kind)} · \{opponent.trait_text}",
    120.0,
    140.0,
  )
  sketch.fill(paper_dim)
  sketch.text(
    "阵容 \{units.length()} 人 · 总星级 \{star_total} · 法器 \{item_total} 件",
    120.0,
    162.0,
  )
  sketch.text(
    "预算 \{@game.enemy_gold_budget(run.round())} 炁 · 单卡上限 \{@game.enemy_cost_cap(run.round())} 费 · 基础伤害 \{opponent.base_damage}",
    480.0,
    162.0,
  )
  sketch.fill(muted)
  sketch.text_size(11.0)
  sketch.text(opponent.flavor, 120.0, 181.0, max_width=1040.0)
  for index in 0..<units.length() {
    let column = index % 2
    let row = index / 2
    let x = 120.0 + column.to_double() * 356.0
    let y = 194.0 + row.to_double() * 100.0
    draw_scout_unit_card(sketch, units[index], x, y)
  }
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(15.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text("敌方羁绊", 856.0, 202.0)
  sketch.fill(paper_dim)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(10.0)
  sketch.text("只统计不同棋子；纹章计入阵营", 856.0, 220.0)
  let statuses = @game.synergy_statuses(units)
  let mut shown = 0
  for status in statuses {
    if status.count <= 0 || shown >= 6 {
      continue
    }
    draw_scout_synergy_card(
      sketch,
      status,
      840.0,
      234.0 + shown.to_double() * 58.0,
    )
    shown = shown + 1
  }
  if shown == 0 {
    sketch.fill(muted)
    sketch.text_size(12.0)
    sketch.text("暂无上阵羁绊", 856.0, 238.0)
  }
  sketch.fill(muted)
  sketch.text_size(11.0)
  sketch.text(
    "S 关闭 · 对手只按种子与阵营偏好生成，不读取你的棋盘。",
    120.0,
    624.0,
    max_width=900.0,
  )
  button(
    sketch,
    @game.scout_close_rect(),
    "返回",
    "Esc / S",
    run.hover() == @game.ScoutCloseButton,
    true,
  )
}

///|
pub fn draw_end_panel(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  victory : Bool,
  time : Double,
  reduced : Bool,
) -> Unit {
  draw_background(sketch, time, false, reduced)
  sketch.no_stroke()
  sketch.fill(rgba(4.0, 7.0, 10.0, 184.0))
  sketch.rect(0.0, 0.0, 1280.0, 720.0)
  panel_rect(sketch, 300.0, 120.0, 680.0, 470.0)
  sketch.fill(if victory { gold } else { cinnabar })
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(46.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.text(if victory { "通关" } else { "命数耗尽" }, 640.0, 152.0)
  sketch.fill(paper)
  sketch.text_size(22.0)
  sketch.text(
    if victory {
      "你击败了张之维，走完了十二回合。"
    } else {
      "这局止步于第 \{run.round()} 回合。"
    },
    640.0,
    226.0,
  )
  sketch.fill(muted)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(14.0)
  sketch.text(
    "难度 \{@game.difficulty_name(run.difficulty())} · 剩余命数 \{run.hp()} · 炁币 \{run.gold()} · 等级 \{run.level()} · 成就 \{run.achievement_total()}/\{@game.ACHIEVEMENT_COUNT}",
    640.0,
    270.0,
  )
  sketch.fill(gold.with_alpha(0.8))
  sketch.text_size(12.0)
  sketch.text(record_line(run), 640.0, 294.0)
  let history = run.history()
  if history.length() == 0 {
    let tips : Array[String] = if victory {
      ["下一局试试更低等级快刷 3 费核心，或提前做 3 星。"]
    } else {
      ["检查经济、羁绊与站位；第 10 回合记得用时停。"]
    }
    let mut y = 352.0
    for tip in tips {
      sketch.fill(paper_dim)
      sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
      sketch.text("· \{tip}", 380.0, y, max_width=540.0)
      y = y + 30.0
    }
  } else {
    sketch.fill(gold)
    sketch.text_style(@p5.TextStyle::Bold)
    sketch.text_size(12.0)
    sketch.text("本局战绩", 380.0, 320.0)
    let mut wins = 0
    let mut losses = 0
    let mut draws = 0
    let mut best_hit = 0.0
    for record in history {
      if record.draw {
        draws = draws + 1
      } else if record.win {
        wins = wins + 1
      } else {
        losses = losses + 1
      }
      best_hit = best_hit.max(record.total_damage)
    }
    for index in 0..<12 {
      let row = index / 6
      let column = index % 6
      let x = 380.0 + column.to_double() * 44.0
      let y = 338.0 + row.to_double() * 24.0
      let color = if index < history.length() {
        let record = history[index]
        if record.draw {
          qi.with_alpha(0.55)
        } else if record.win {
          jade.with_alpha(0.62)
        } else {
          cinnabar.with_alpha(0.62)
        }
      } else {
        paper.with_alpha(0.08)
      }
      sketch.no_stroke()
      sketch.fill(color)
      sketch.rect(x, y, 34.0, 18.0, tl=3.0, tr=3.0, br=3.0, bl=3.0)
      sketch.fill(if index < history.length() { paper } else { paper_dim })
      sketch.text_style(@p5.TextStyle::Normal)
      sketch.text_size(9.0)
      sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
      sketch.text(
        if index < history.length() {
          history[index].round.to_string()
        } else {
          "·"
        },
        x + 17.0,
        y + 9.0,
      )
    }
    sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
    sketch.fill(paper_dim)
    sketch.text_size(11.0)
    sketch.text("胜 \{wins} · 负 \{losses} · 平 \{draws}", 380.0, 394.0)
    sketch.text(
      "总伤害 \{run.total_player_damage().round().to_int()} · 最高单场 \{best_hit.round().to_int()}",
      380.0,
      412.0,
      max_width=260.0,
    )
    let board = run.damage_board()
    sketch.fill(gold)
    sketch.text_style(@p5.TextStyle::Bold)
    sketch.text_size(12.0)
    sketch.text("本局伤害榜", 650.0, 320.0)
    if board.length() > 0 {
      let limit = board.length().min(4)
      for index in 0..<limit {
        draw_damage_line(
          sketch,
          board[index],
          index + 1,
          650.0,
          336.0 + index.to_double() * 22.0,
          280.0,
          board[0].amount,
        )
      }
    }
    sketch.no_stroke()
    sketch.fill(paper.with_alpha(0.12))
    sketch.rect(380.0, 438.0, 540.0, 1.0)
    sketch.fill(paper_dim)
    sketch.text_style(@p5.TextStyle::Normal)
    sketch.text_size(11.0)
    sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
    let tip = if victory {
      "复盘：想更稳，可在 7 级前攒 30 炁吃满利息。"
    } else if losses > wins {
      "复盘：先补前排与羁绊，再考虑追 3 星。"
    } else {
      "复盘：检查装备是否集中在核心输出上。"
    }
    sketch.text("· \{tip}", 380.0, 450.0, max_width=540.0)
  }
  button(
    sketch,
    @game.restart_rect(),
    "再来一局",
    "Enter / Space",
    run.hover() == @game.RestartButton,
    true,
  )
  button(
    sketch,
    @game.back_title_rect(),
    "返回标题",
    "Esc 换难度",
    run.hover() == @game.BackTitleButton,
    true,
  )
  sketch.fill(paper_dim.with_alpha(0.7))
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Bottom)
  sketch.text("同人原型 · 非商业 · 与权利方无关", 640.0, 664.0)
}

///|
fn draw_selection_panel(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  panel_rect(sketch, 790.0, 494.0, 470.0, 102.0)
  sketch.no_stroke()
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  match run.selection() {
    @game.ItemSelected(index) => {
      let items = run.items()
      if index < items.length() {
        let def = @game.item_def(items[index])
        sketch.fill(gold)
        sketch.text_style(@p5.TextStyle::Bold)
        sketch.text_size(14.0)
        sketch.text("法器 · \{def.name}", 802.0, 500.0)
        sketch.fill(paper)
        sketch.text_style(@p5.TextStyle::Normal)
        sketch.text_size(12.0)
        sketch.text(def.description, 802.0, 522.0, max_width=444.0)
        sketch.fill(muted)
        sketch.text(
          "再点一名备战席或已上阵棋子即可装备；每名棋子最多 3 件。",
          802.0,
          546.0,
          max_width=444.0,
        )
        sketch.fill(paper_dim)
        sketch.text_size(11.0)
        sketch.text("Esc 取消选择", 802.0, 574.0)
      } else {
        sketch.fill(paper_dim)
        sketch.text_size(12.0)
        sketch.text("法器栏为空", 802.0, 504.0)
      }
    }
    _ =>
      match run.selected_unit() {
        None => {
          sketch.fill(paper_dim)
          sketch.text_size(12.0)
          sketch.text(
            "选中备战席或棋盘棋子可查看详情", 802.0, 504.0,
          )
        }
        Some(unit) => {
          let def = @game.unit_def(unit.unit_id)
          sketch.fill(paper)
          sketch.text_style(@p5.TextStyle::Bold)
          sketch.text_size(13.0)
          sketch.text(
            "\{def.name} · \{star_text(unit.star)} · \{@game.faction_name(def.faction)}/\{@game.role_name(def.role)} · \{@game.element_name(@game.faction_element(def.faction))}行",
            802.0,
            500.0,
            max_width=444.0,
          )
          sketch.fill(muted)
          sketch.text_style(@p5.TextStyle::Normal)
          sketch.text_size(11.0)
          let home_text = if unit.pos >= 0 &&
            @game.unit_on_home_cell(unit.unit_id, unit.pos) {
            " · 本命格已生效"
          } else {
            ""
          }
          sketch.text(
            def.ability_text + home_text,
            802.0,
            520.0,
            max_width=444.0,
          )
          let item_text = if unit.items.length() == 0 {
            "未装备法器"
          } else {
            let names : Array[String] = []
            for item_id in unit.items {
              names.push(@game.item_def(item_id).name)
            }
            "法器：\{names.join(" / ")}"
          }
          sketch.fill(if unit.items.length() > 0 { gold } else { paper_dim })
          sketch.text(item_text, 802.0, 542.0, max_width=444.0)
          sketch.fill(paper_dim)
          sketch.text(
            "出售返还 \{@game.sell_refund(def.cost, unit.star)} 炁币 · X 出售",
            802.0,
            564.0,
          )
          sketch.fill(muted)
          sketch.text(
            if unit.pos >= 0 {
              "点空棋盘格可移动；点另一己方棋子可换位"
            } else {
              "点棋盘格上阵"
            },
            802.0,
            582.0,
          )
        }
      }
  }
}

///|
pub fn draw_status_hud(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  draw_top_bar(sketch, run)
  draw_opponent_card(sketch, run)
  draw_synergy_panel(sketch, run.board())
  draw_item_panel(sketch, run)
  let has_selection = match run.selection() {
    @game.NoneSelected => false
    _ => true
  }
  if has_selection {
    draw_selection_panel(sketch, run)
  } else {
    draw_log_panel(sketch, run)
  }
}

///|
pub fn draw_result_banner(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  let result = match run.result() {
    None => return
    Some(result) => result
  }
  sketch.no_stroke()
  sketch.fill(rgba(3.0, 6.0, 9.0, 168.0))
  sketch.rect(0.0, 0.0, 1280.0, 720.0)
  panel_rect(sketch, 340.0, 116.0, 600.0, 452.0)
  let heading = if result.draw {
    "平局"
  } else if result.win {
    "胜利"
  } else {
    "失败"
  }
  sketch.fill(
    if result.win {
      gold
    } else if result.draw {
      qi
    } else {
      cinnabar
    },
  )
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(38.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.text(heading, 640.0, 138.0)
  sketch.fill(paper)
  sketch.text_size(16.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text(
    "第 \{result.round} 回合 · \{result.opponent_name}",
    640.0,
    190.0,
  )
  sketch.fill(if result.damage > 0 { blood } else { jade })
  sketch.text_size(20.0)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text(
    if result.damage > 0 {
      "命数 -\{result.damage}"
    } else {
      "命数未损"
    },
    640.0,
    220.0,
  )
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(14.0)
  let total_reward = result.base_reward + result.interest + result.streak_reward
  sketch.text("炁币收入 +\{total_reward}", 420.0, 264.0)
  sketch.text(
    "基础 \{result.base_reward} · 利息 \{result.interest} · 连击 \{result.streak_reward}",
    420.0,
    286.0,
    max_width=440.0,
  )
  sketch.fill(muted)
  sketch.text_size(12.0)
  sketch.text(
    "存活 我 \{result.player_alive} / 敌 \{result.enemy_alive} · 我方伤害 \{result.total_damage.round().to_int()} · \{one_decimal(result.seconds)}s",
    420.0,
    310.0,
    max_width=440.0,
  )
  sketch.fill(gold)
  sketch.text_size(13.0)
  sketch.text("本场 MVP · \{result.mvp_name}", 420.0, 336.0)
  sketch.fill(paper_dim)
  sketch.text_size(12.0)
  let streak_text = if run.streak() > 0 {
    "当前连胜 \{run.streak()}"
  } else if run.streak() < 0 {
    "当前连败 \{run.streak().abs()}"
  } else {
    "当前连胜 0"
  }
  sketch.text(streak_text, 420.0, 360.0)
  if result.top_damage.length() > 0 {
    sketch.fill(muted)
    sketch.text_size(11.0)
    sketch.text("本场伤害榜", 420.0, 388.0)
    let limit = result.top_damage.length().min(3)
    for index in 0..<limit {
      draw_damage_line(
        sketch,
        result.top_damage[index],
        index + 1,
        420.0,
        406.0 + index.to_double() * 22.0,
        460.0,
        result.top_damage[0].amount,
      )
    }
  }
  button(
    sketch,
    @game.continue_rect(),
    "继续",
    "Enter / Space",
    run.hover() == @game.ContinueButton,
    true,
  )
}

///|
pub fn draw_augment_overlay(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  let choices = run.augment_choices()
  let mut wonder_offer = false
  for choice in choices {
    if @game.is_wonder_augment(choice) {
      wonder_offer = true
    }
  }
  sketch.no_stroke()
  sketch.fill(rgba(3.0, 6.0, 9.0, 196.0))
  sketch.rect(0.0, 0.0, 1280.0, 720.0)
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(30.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.text(
    if wonder_offer {
      "奇技现世 · 三选一"
    } else {
      "卦象三选一"
    },
    640.0,
    180.0,
  )
  sketch.fill(paper_dim)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(13.0)
  sketch.text(
    if wonder_offer {
      "八奇技只现于第 5、11 回合后的三选一；选择一门改写棋局。"
    } else {
      "选择这一路的走向；卦象会进入战斗快照与结算。"
    },
    640.0,
    220.0,
  )
  for index in 0..<choices.length() {
    let def = @game.augment_def(choices[index])
    let wonder = @game.is_wonder_augment(choices[index])
    let rect = @game.augment_rect(index)
    let hover = run.hover() == @game.AugmentHit(index)
    sketch.no_stroke()
    sketch.fill(
      if hover {
        if wonder {
          rgba(70.0, 32.0, 28.0, 250.0)
        } else {
          rgba(48.0, 58.0, 50.0, 248.0)
        }
      } else if wonder {
        rgba(34.0, 20.0, 20.0, 246.0)
      } else {
        rgba(18.0, 24.0, 28.0, 244.0)
      },
    )
    sketch.rect(
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      tl=10.0,
      tr=10.0,
      br=10.0,
      bl=10.0,
    )
    sketch.no_fill()
    sketch.stroke(
      if hover {
        if wonder {
          cinnabar
        } else {
          qi
        }
      } else if wonder {
        cinnabar.with_alpha(0.72)
      } else {
        gold.with_alpha(0.34)
      },
    )
    sketch.stroke_weight(if hover { 2.0 } else { 1.0 })
    sketch.rect(
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      tl=10.0,
      tr=10.0,
      br=10.0,
      bl=10.0,
    )
    sketch.no_stroke()
    sketch.fill(
      if wonder {
        if hover {
          blood
        } else {
          cinnabar
        }
      } else if hover {
        qi
      } else {
        gold
      },
    )
    sketch.text_style(@p5.TextStyle::Bold)
    sketch.text_size(52.0)
    sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    sketch.text(def.glyph, rect.x + rect.w / 2.0, rect.y + 62.0)
    sketch.fill(paper)
    sketch.text_size(22.0)
    sketch.text(def.name, rect.x + rect.w / 2.0, rect.y + 116.0)
    sketch.fill(paper_dim)
    sketch.text_style(@p5.TextStyle::Normal)
    sketch.text_size(13.0)
    sketch.text(
      def.description,
      rect.x + rect.w / 2.0,
      rect.y + 150.0,
      max_width=rect.w - 32.0,
    )
    sketch.fill(muted)
    sketch.text_size(11.0)
    sketch.text(
      if wonder {
        "点击此奇技选择"
      } else {
        "点击此卦象选择"
      },
      rect.x + rect.w / 2.0,
      rect.y + rect.h - 22.0,
    )
    if wonder {
      sketch.no_stroke()
      sketch.fill(cinnabar)
      sketch.rect(
        rect.x + rect.w - 82.0,
        rect.y + 12.0,
        66.0,
        24.0,
        tl=6.0,
        tr=6.0,
        br=6.0,
        bl=6.0,
      )
      sketch.fill(paper)
      sketch.text_size(11.0)
      sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
      sketch.text("八奇技", rect.x + rect.w - 49.0, rect.y + 24.0)
    }
  }
}

///|
pub fn draw_item_draft_overlay(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
) -> Unit {
  let choices = run.item_choices()
  sketch.no_stroke()
  sketch.fill(rgba(3.0, 6.0, 9.0, 196.0))
  sketch.rect(0.0, 0.0, 1280.0, 720.0)
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(30.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.text("法器三选一", 640.0, 180.0)
  sketch.fill(paper_dim)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(13.0)
  sketch.text(
    "选择一件法器收入栏中；同名法器装到同一棋子可精炼，装备给核心棋子。",
    640.0, 220.0,
  )
  for index in 0..<choices.length() {
    let def = @game.item_def(choices[index])
    let rect = @game.item_draft_rect(index)
    let hover = run.hover() == @game.ItemDraftHit(index)
    sketch.no_stroke()
    sketch.fill(
      if hover {
        rgba(52.0, 46.0, 34.0, 248.0)
      } else {
        rgba(18.0, 24.0, 28.0, 244.0)
      },
    )
    sketch.rect(
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      tl=10.0,
      tr=10.0,
      br=10.0,
      bl=10.0,
    )
    sketch.no_fill()
    sketch.stroke(if hover { gold } else { gold.with_alpha(0.34) })
    sketch.stroke_weight(if hover { 2.0 } else { 1.0 })
    sketch.rect(
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      tl=10.0,
      tr=10.0,
      br=10.0,
      bl=10.0,
    )
    sketch.no_stroke()
    let accent = match @game.item_emblem_faction(choices[index]) {
      Some(faction) => faction_color(faction)
      None => if hover { gold } else { cinnabar }
    }
    sketch.fill(accent)
    sketch.text_style(@p5.TextStyle::Bold)
    sketch.text_size(52.0)
    sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    sketch.text(def.glyph, rect.x + rect.w / 2.0, rect.y + 62.0)
    sketch.fill(paper)
    sketch.text_size(22.0)
    sketch.text(def.name, rect.x + rect.w / 2.0, rect.y + 116.0)
    sketch.fill(paper_dim)
    sketch.text_style(@p5.TextStyle::Normal)
    sketch.text_size(13.0)
    sketch.text(
      def.description,
      rect.x + rect.w / 2.0,
      rect.y + 150.0,
      max_width=rect.w - 32.0,
    )
    sketch.fill(muted)
    sketch.text_size(11.0)
    sketch.text(
      "点击法器收入栏",
      rect.x + rect.w / 2.0,
      rect.y + rect.h - 22.0,
    )
  }
}

///|
pub fn draw_contract_overlay(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  let def = @game.contract_def(run.contract())
  sketch.no_stroke()
  sketch.fill(rgba(3.0, 6.0, 9.0, 205.0))
  sketch.rect(0.0, 0.0, 1280.0, 720.0)
  sketch.fill(cinnabar)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(18.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
  sketch.text("异人委托", 640.0, 142.0)
  sketch.fill(paper)
  sketch.text_size(30.0)
  sketch.text(def.title, 640.0, 174.0)
  sketch.fill(gold)
  sketch.text_size(14.0)
  sketch.text(def.client, 640.0, 214.0)
  sketch.fill(paper_dim)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(13.0)
  sketch.text(def.brief, 640.0, 238.0, max_width=760.0)
  for index in 0..<def.choices.length() {
    let choice = def.choices[index]
    let rect = @game.contract_rect(index)
    let hover = run.hover() == @game.ContractHit(index)
    let affordable = choice.gold >= 0 || run.gold + choice.gold >= 0
    let has_room = !choice.item || run.item_count() < @game.MAX_ITEMS
    let enabled = affordable && has_room
    sketch.no_stroke()
    sketch.fill(
      if hover && enabled {
        rgba(52.0, 46.0, 34.0, 248.0)
      } else if enabled {
        rgba(18.0, 24.0, 28.0, 244.0)
      } else {
        rgba(14.0, 17.0, 20.0, 236.0)
      },
    )
    sketch.rect(
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      tl=10.0,
      tr=10.0,
      br=10.0,
      bl=10.0,
    )
    sketch.no_fill()
    sketch.stroke(
      if hover && enabled {
        gold
      } else if enabled {
        gold.with_alpha(0.34)
      } else {
        paper_dim.with_alpha(0.14)
      },
    )
    sketch.stroke_weight(if hover && enabled { 2.0 } else { 1.0 })
    sketch.rect(
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      tl=10.0,
      tr=10.0,
      br=10.0,
      bl=10.0,
    )
    sketch.no_stroke()
    sketch.fill(if enabled { cinnabar } else { paper_dim.with_alpha(0.35) })
    sketch.text_style(@p5.TextStyle::Bold)
    sketch.text_size(16.0)
    sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    sketch.text(
      "委托选项 \{index + 1}",
      rect.x + rect.w / 2.0,
      rect.y + 38.0,
    )
    sketch.fill(if enabled { paper } else { paper_dim.with_alpha(0.45) })
    sketch.text_size(23.0)
    sketch.text(choice.label, rect.x + rect.w / 2.0, rect.y + 86.0)
    sketch.fill(if enabled { paper_dim } else { paper_dim.with_alpha(0.4) })
    sketch.text_style(@p5.TextStyle::Normal)
    sketch.text_size(13.0)
    sketch.text(
      choice.detail,
      rect.x + rect.w / 2.0,
      rect.y + 132.0,
      max_width=rect.w - 34.0,
    )
    sketch.fill(if enabled { muted } else { paper_dim.with_alpha(0.35) })
    sketch.text_size(11.0)
    sketch.text(
      if enabled {
        "点击接受这份委托"
      } else {
        "资源不足"
      },
      rect.x + rect.w / 2.0,
      rect.y + rect.h - 22.0,
    )
  }
}

///|
pub fn draw_combat_log(sketch : @p5.Sketch, state : @game.CombatState) -> Unit {
  sketch.no_stroke()
  sketch.fill(paper_dim.with_alpha(0.8))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text("战况", 790.0, 500.0)
  sketch.text_style(@p5.TextStyle::Normal)
  let lines : Array[String] = []
  let mut index = state.events.length() - 1
  while index >= 0 && lines.length() < 6 {
    let event = state.events[index]
    let line = match event.kind {
      @game.Skill => "施法 · \{event.text}"
      @game.Death => "阵亡 · \{event.text}"
      @game.Stun => if event.text == "迟滞" { "迟滞" } else { "定身" }
      @game.Heal =>
        if event.amount >= 1.0 {
          "回复 +\{event.amount.round().to_int()}"
        } else {
          ""
        }
      @game.Shield =>
        if event.amount >= 1.0 {
          "护盾 +\{event.amount.round().to_int()}"
        } else {
          ""
        }
      @game.Damage =>
        if event.amount >= 36.0 {
          "重击 \{event.amount.round().to_int()}"
        } else {
          ""
        }
      _ => ""
    }
    if line != "" {
      lines.push(line)
    }
    index = index - 1
  }
  let mut y = 520.0
  for line_index in 0..<lines.length() {
    sketch.fill(if line_index == 0 { paper } else { muted })
    sketch.text_size(12.0)
    sketch.text(
      lines[lines.length() - 1 - line_index],
      790.0,
      y,
      max_width=468.0,
    )
    y = y + 20.0
  }
}

///|
pub fn draw_combat_hud(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  state : @game.CombatState,
) -> Unit {
  draw_top_bar(sketch, run)
  draw_opponent_card(sketch, run)
  draw_synergy_panel(sketch, run.board())
  draw_item_panel(sketch, run)
  draw_combat_log(sketch, state)
}
