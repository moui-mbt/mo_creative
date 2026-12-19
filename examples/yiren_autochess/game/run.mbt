///|
fn clear_selection(run : YirenRun) -> Unit {
  run.selection = NoneSelected
}

///|
fn begin_fresh_run(run : YirenRun) -> Unit {
  run.screen = Planning
  run.help_return = Planning
  run.scout_return = Planning
  run.round = 1
  run.phase = Prepare
  run.hp = run.max_hp()
  run.gold = 10
  run.level = 3
  run.xp = 0
  run.streak = 0
  run.bench = []
  run.board = []
  run.enemy_preview = generate_enemy(1, run.seed)
  run.items = []
  run.augments = []
  run.shop = []
  run.pool = [30, 25, 20, 15, 10]
  run.shop_locked = false
  run.round_free_reroll_used = false
  run.selection = NoneSelected
  run.hover = Nothing
  run.pressed = Nothing
  run.result = None
  run.augment_choices = []
  run.pending_augment = false
  run.item_choices = []
  run.pending_item_draft = false
  run.contract_id = -1
  run.pending_contract = false
  run.contracts_seen = []
  run.combat = None
  run.speed = 1
  run.time_stop_active = false
  run.time_stop_used = false
  run.time_stop_source = -1
  run.drag = empty_drag()
  run.record_saved = false
  run.help_page = 0
  run.log = []
  run.history = []
  run.damage_board = []
  run.time = 0.0
  run.last_now_ms = 0.0
  run.has_clock = false
  run.tick_accumulator = 0.0
  run.rng = @engine.Rng::new(run.seed)
  run.event_rng = @engine.Rng::new(run.seed ^ 0x9E3779B9U)
  run.state_version = run.state_version + 1
  ignore(refresh_shop(run, true))
  run.push_log("第 1 回合 · \{opponent_def(1).name}")
  run.announcement = "第 1 回合，对手 \{opponent_def(1).name}。购买棋子后迎战。"
  run.announce_dirty = true
}

///|
pub fn start_game(run : YirenRun) -> Bool {
  if run.screen != Title {
    return false
  }
  begin_fresh_run(run)
  run.push_sound(Start)
  true
}

///|
pub fn YirenRun::start(self : YirenRun) -> Bool {
  start_game(self)
}

///|
pub fn YirenRun::restart(self : YirenRun) -> Unit {
  self.seed = self.seed + 1U
  self.next_uid = 1
  begin_fresh_run(self)
  self.push_sound(Start)
  self.announcement = "新的一局。第 1 回合，对手 \{opponent_def(1).name}。"
  self.announce_dirty = true
}

///|
pub fn back_to_title(run : YirenRun) -> Bool {
  if run.screen != GameOver && run.screen != Victory {
    return false
  }
  run.seed = run.seed + 1U
  run.next_uid = 1
  run.screen = Title
  run.phase = Prepare
  run.hp = run.max_hp()
  run.result = None
  run.combat = None
  run.selection = NoneSelected
  run.drag = empty_drag()
  run.state_version = run.state_version + 1
  run.bump(
    "返回标题。当前难度 \{difficulty_name(run.difficulty)}，按 Enter 开始新局。",
  )
  true
}

///|
pub fn next_round(run : YirenRun) -> Unit {
  if run.round >= 12 {
    run.screen = Victory
    run.phase = Prepare
    run.bump("十二回合全部通过")
    return
  }
  run.round = run.round + 1
  run.screen = Planning
  run.phase = Prepare
  run.result = None
  run.combat = None
  run.augment_choices = []
  run.pending_augment = false
  run.item_choices = []
  run.pending_item_draft = false
  run.contract_id = -1
  run.pending_contract = false
  run.selection = NoneSelected
  run.time_stop_active = false
  run.time_stop_used = false
  run.time_stop_source = -1
  run.drag = empty_drag()
  run.tick_accumulator = 0.0
  run.round_free_reroll_used = false
  if run.shop_locked {
    run.shop_locked = false
    run.bump("商店锁牌生效，保留上一回合的牌面")
  } else {
    ignore(refresh_shop(run, true))
  }
  run.enemy_preview = generate_enemy(run.round, run.seed)
  run.push_log("第 \{run.round} 回合 · \{opponent_def(run.round).name}")
  run.announcement = "第 \{run.round} 回合，对手 \{opponent_def(run.round).name}。"
  run.announce_dirty = true
  run.state_version = run.state_version + 1
}

///|
pub fn begin_fight(run : YirenRun) -> Bool {
  if run.screen != Planning || run.phase != Prepare {
    return false
  }
  if run.board.length() == 0 {
    run.bump("至少上阵一个棋子，或按 A 一键布阵")
    return false
  }
  let enemy = generate_enemy(run.round, run.seed)
  let seed = run.seed ^ (run.round.to_int().reinterpret_as_uint() * 104729U)
  let combat = create_combat(run, run.board.copy(), enemy, run.round, seed)
  run.combat = Some(combat)
  run.screen = Combat
  run.phase = Fight
  run.selection = NoneSelected
  run.time_stop_active = false
  run.time_stop_used = false
  run.time_stop_source = -1
  run.tick_accumulator = 0.0
  let opponent = opponent_def(run.round)
  run.push_log("迎战 \{opponent.name} · \{opponent.trait_text}")
  run.announcement = "战斗开始，对手 \{opponent.name}。空格继续，Q 使用时停，F 切换速度。"
  run.announce_dirty = true
  run.state_version = run.state_version + 1
  run.push_sound(Fight)
  true
}

///|
pub fn step_combat(run : YirenRun) -> Unit {
  if run.screen != Combat {
    return
  }
  match run.combat {
    None => ()
    Some(state) => {
      if state.done {
        finish_combat(run)
        return
      }
      step_combat_state(state)
      if state.done {
        finish_combat(run)
      } else {
        run.state_version = run.state_version + 1
      }
    }
  }
}

///|
fn apply_combat_augments(run : YirenRun, win : Bool) -> Unit {
  if win {
    let mut heal = 0
    for augment in run.augments {
      let def = augment_def(augment)
      if def.kind == WinHeal {
        heal = heal + def.value.to_int()
      }
    }
    let healed = (run.max_hp() - run.hp).min(heal)
    run.hp = run.hp + healed
    if healed > 0 {
      run.push_log("卦象·回春：回复 \{healed} 命数")
    }
  }
}

///|
fn sorted_damage(lines : Array[DamageLine]) -> Array[DamageLine] {
  lines.sort_by((left, right) => {
    let by_amount = right.amount.compare(left.amount)
    if by_amount != 0 {
      by_amount
    } else {
      left.unit_id.compare(right.unit_id)
    }
  })
  lines
}

///|
fn combat_damage_lines(snapshot : CombatSnapshot) -> Array[DamageLine] {
  let lines : Array[DamageLine] = []
  for unit in snapshot.units {
    if unit.team == 0 && unit.damage_dealt > 0.0 {
      lines.push({
        unit_id: unit.unit_id,
        name: unit.name,
        amount: unit.damage_dealt,
      })
    }
  }
  sorted_damage(lines)
}

///|
fn record_combat_damage(run : YirenRun, snapshot : CombatSnapshot) -> Unit {
  for unit in snapshot.units {
    if unit.team != 0 || unit.damage_dealt <= 0.0 {
      continue
    }
    let mut found = false
    for index in 0..<run.damage_board.length() {
      if run.damage_board[index].unit_id == unit.unit_id {
        let existing = run.damage_board[index]
        run.damage_board[index] = {
          unit_id: existing.unit_id,
          name: existing.name,
          amount: existing.amount + unit.damage_dealt,
        }
        found = true
        break
      }
    }
    if !found {
      run.damage_board.push({
        unit_id: unit.unit_id,
        name: unit.name,
        amount: unit.damage_dealt,
      })
    }
  }
  ignore(sorted_damage(run.damage_board))
}

///|
fn drop_round_items(run : YirenRun) -> Unit {
  if run.round == 5 || run.round == 9 {
    ignore(grant_item(run))
  }
}

///|
pub fn finish_combat(run : YirenRun) -> Unit {
  if run.screen != Combat {
    return
  }
  let state = match run.combat {
    None => return
    Some(state) => state
  }
  let opponent = opponent_def(run.round)
  let snapshot = state.snapshot()
  let top_damage = combat_damage_lines(snapshot)
  let win = state.done && state.winner == 1
  let draw = state.done && state.winner == 0
  let enemy_alive = snapshot.enemy_alive
  let mut damage = if win {
    0
  } else if draw {
    2
  } else {
    (opponent.base_damage + enemy_alive).max(2).min(14)
  }
  if !state.done {
    damage = 0
  }
  run.hp = (run.hp - damage).max(0)
  update_streak(run, win, draw)
  let (base, interest, streak_bonus, win_bonus) = round_income(run, win)
  let reward = base + interest + streak_bonus + win_bonus
  run.gold = run.gold + reward
  add_xp(run, 2)
  apply_combat_augments(run, win)
  drop_round_items(run)
  run.history.push({
    round: run.round,
    win,
    draw,
    damage,
    hp_after: run.hp,
    gold_after: run.gold,
    player_alive: snapshot.player_alive,
    enemy_alive,
    total_damage: snapshot.player_damage,
    mvp_name: state.mvp_name(),
  })
  record_combat_damage(run, snapshot)
  run.result = Some({
    round: run.round,
    win,
    draw,
    damage,
    base_reward: base + win_bonus,
    interest,
    streak_reward: streak_bonus,
    win_reward: win_bonus,
    player_alive: snapshot.player_alive,
    enemy_alive,
    total_damage: snapshot.player_damage,
    mvp_name: state.mvp_name(),
    seconds: snapshot.seconds,
    opponent_name: opponent.name,
    top_damage,
  })
  run.screen = Result
  run.phase = Prepare
  run.time_stop_active = false
  run.selection = NoneSelected
  run.pending_augment = run.round == 2 ||
    run.round == 5 ||
    run.round == 8 ||
    run.round == 11
  run.pending_item_draft = run.round == 3 || run.round == 7 || run.round == 11
  run.pending_contract = run.round == 1 || run.round == 4 || run.round == 9
  run.item_choices = []
  let label = if win { "胜利" } else if draw { "平局" } else { "失败" }
  run.push_log("\{label}：扣 \{damage} 命数，获得 \{reward} 炁币")
  run.announcement = "\{label}。扣 \{damage} 命数，获得 \{reward} 炁币。"
  run.announce_dirty = true
  run.state_version = run.state_version + 1
  run.push_sound(if win { Win } else { Lose })
}

///|
fn generate_augment_choices(run : YirenRun) -> Unit {
  let pool : Array[Int32] = []
  for index in 0..<augment_count() {
    if !is_wonder_augment(index) && !run.augments.contains(index) {
      pool.push(index)
    }
  }
  let choices : Array[Int32] = []
  while choices.length() < 3 && pool.length() > 0 {
    let index = run.rng.int_range(0, pool.length())
    choices.push(pool.remove(index))
  }
  if run.round == 5 || run.round == 11 {
    let start = run.round * 3 % WONDER_AUGMENT_COUNT
    for offset in 0..<WONDER_AUGMENT_COUNT {
      let id = WONDER_AUGMENT_START + (start + offset) % WONDER_AUGMENT_COUNT
      if !run.augments.contains(id) {
        if choices.length() == 0 {
          choices.push(id)
        } else {
          choices[choices.length() - 1] = id
        }
        break
      }
    }
  }
  run.augment_choices = choices
}

///|
fn generate_item_choices(run : YirenRun) -> Unit {
  let pool : Array[Int32] = []
  for index in 0..<item_count() {
    pool.push(index)
  }
  let choices : Array[Int32] = []
  while choices.length() < 3 && pool.length() > 0 {
    let index = run.rng.int_range(0, pool.length())
    choices.push(pool.remove(index))
  }
  run.item_choices = choices
}

///|
fn generate_contract(run : YirenRun) -> Unit {
  let pool : Array[Int32] = []
  for index in 0..<contract_count() {
    if !run.contracts_seen.contains(index) {
      pool.push(index)
    }
  }
  if pool.length() == 0 {
    for index in 0..<contract_count() {
      pool.push(index)
    }
  }
  let id = pool[run.event_rng.int_range(0, pool.length())]
  run.contracts_seen.push(id)
  run.contract_id = id
}

///|
fn augment_choice_message(run : YirenRun) -> String {
  let mut wonder = false
  for choice in run.augment_choices {
    if is_wonder_augment(choice) {
      wonder = true
    }
  }
  if wonder {
    "奇技现世：八奇技与卦象三选一"
  } else {
    "卦象三选一：选择这一路的走向"
  }
}

///|
fn after_contract(run : YirenRun) -> Unit {
  if run.hp <= 0 {
    run.screen = GameOver
    run.phase = Prepare
    run.bump("命数耗尽")
  } else if run.pending_item_draft {
    generate_item_choices(run)
    run.screen = ItemDraft
    run.phase = Prepare
    run.selection = NoneSelected
    run.bump("法器三选一：选择一件收入法器栏")
  } else if run.pending_augment {
    generate_augment_choices(run)
    run.screen = Augment
    run.phase = Prepare
    run.selection = NoneSelected
    run.bump(augment_choice_message(run))
  } else {
    next_round(run)
  }
}

///|
fn after_item_draft(run : YirenRun) -> Unit {
  if run.pending_augment {
    generate_augment_choices(run)
    run.screen = Augment
    run.phase = Prepare
    run.selection = NoneSelected
    run.bump(augment_choice_message(run))
  } else {
    next_round(run)
  }
}

///|
pub fn proceed_result(run : YirenRun) -> Bool {
  if run.screen != Result {
    return false
  }
  let result = match run.result {
    None => return false
    Some(result) => result
  }
  if run.round == 12 {
    if result.win {
      run.screen = Victory
      run.phase = Prepare
      run.bump("击败张之维，通关异人棋局")
    } else {
      run.screen = GameOver
      run.phase = Prepare
      run.bump("最终考试失败")
    }
    return true
  }
  if run.hp <= 0 {
    run.screen = GameOver
    run.phase = Prepare
    run.bump("命数耗尽")
    return true
  }
  if run.pending_contract {
    generate_contract(run)
    run.screen = Contract
    run.phase = Prepare
    run.selection = NoneSelected
    run.bump("异人委托：\{contract_def(run.contract_id).title}")
    return true
  }
  if run.pending_item_draft {
    generate_item_choices(run)
    run.screen = ItemDraft
    run.phase = Prepare
    run.selection = NoneSelected
    run.bump("法器三选一：选择一件收入法器栏")
    return true
  }
  if run.pending_augment {
    generate_augment_choices(run)
    run.screen = Augment
    run.phase = Prepare
    run.selection = NoneSelected
    run.bump(augment_choice_message(run))
    return true
  }
  next_round(run)
  true
}

///|
pub fn choose_contract(run : YirenRun, choice_index : Int32) -> Bool {
  if run.screen != Contract || run.contract_id < 0 {
    return false
  }
  let def = contract_def(run.contract_id)
  if choice_index < 0 || choice_index >= def.choices.length() {
    return false
  }
  let choice = def.choices[choice_index]
  if choice.gold < 0 && run.gold + choice.gold < 0 {
    run.bump("炁币不足，接不下这份委托")
    return false
  }
  if choice.item && run.items.length() >= MAX_ITEMS {
    run.bump("法器栏已满，无法收下这件法器")
    return false
  }
  run.gold = run.gold + choice.gold
  run.hp = (run.hp + choice.hp).max(0).min(run.max_hp())
  if choice.xp > 0 {
    add_xp(run, choice.xp)
  }
  if choice.item {
    match grant_item(run) {
      None => ()
      Some(id) => run.push_log("委托所得法器 · \{item_def(id).name}")
    }
  }
  let mut outcome = choice.detail
  if run.hp <= 0 {
    outcome = "命数耗尽"
  }
  run.push_log("异人委托 · \{def.title}：\{choice.label}（\{outcome}）")
  run.announcement = "接受委托 \{def.title}：\{choice.label}。\{outcome}。"
  run.announce_dirty = true
  run.contract_id = -1
  run.pending_contract = false
  run.push_sound(Augment)
  after_contract(run)
  run.state_version = run.state_version + 1
  true
}

///|
pub fn choose_item_draft(run : YirenRun, choice_index : Int32) -> Bool {
  if run.screen != ItemDraft {
    return false
  }
  if choice_index < 0 || choice_index >= run.item_choices.length() {
    return false
  }
  let id = run.item_choices[choice_index]
  let def = item_def(id)
  if run.items.length() < MAX_ITEMS {
    run.items.push(id)
    run.push_log("获得法器 \{def.name}")
  } else {
    run.push_log("法器栏已满，\{def.name} 未能收入")
  }
  if run.round == 11 {
    ignore(grant_item(run))
  }
  run.item_choices = []
  run.pending_item_draft = false
  run.announcement = "选择法器 \{def.name}，\{def.description}。"
  run.announce_dirty = true
  run.push_sound(Augment)
  after_item_draft(run)
  run.state_version = run.state_version + 1
  true
}

///|
pub fn choose_augment(run : YirenRun, choice_index : Int32) -> Bool {
  if run.screen != Augment {
    return false
  }
  if choice_index < 0 || choice_index >= run.augment_choices.length() {
    return false
  }
  let id = run.augment_choices[choice_index]
  let def = augment_def(id)
  run.augments.push(id)
  match def.kind {
    GrantItems => grant_items(run, def.value.to_int())
    _ => ()
  }
  run.augment_choices = []
  run.pending_augment = false
  let label = if is_wonder_augment(id) { "奇技" } else { "卦象" }
  run.push_log("\{label} · \{def.name}：\{def.description}")
  run.announcement = "选择\{label} \{def.name}，\{def.description}。"
  run.announce_dirty = true
  run.push_sound(Augment)
  next_round(run)
  run.state_version = run.state_version + 1
  true
}

///|
pub fn YirenRun::advance(self : YirenRun, now_ms : Double) -> Unit {
  if now_ms.is_nan() || now_ms.is_inf() {
    return
  }
  if !self.has_clock {
    self.has_clock = true
    self.last_now_ms = now_ms
    return
  }
  let delta_ms = (now_ms - self.last_now_ms).max(0.0).min(100.0)
  self.last_now_ms = now_ms
  // Reduced motion keeps every presentation clock fixed so repeated frames of
  // the title and result screens are byte-for-byte stable. Logical combat
  // ticks below still advance because they are not wall-clock rules.
  if !self.reduced_motion {
    self.time = self.time + delta_ms / 1000.0
  }
  if self.screen != Combat || self.time_stop_active {
    return
  }
  self.tick_accumulator = self.tick_accumulator +
    delta_ms *
    self.speed.to_double() *
    COMBAT_TICKS_PER_SECOND.to_double() /
    1000.0
  let mut guard_count = 0
  while self.tick_accumulator >= 1.0 &&
        self.screen == Combat &&
        guard_count < 120 {
    self.tick_accumulator = self.tick_accumulator - 1.0
    step_combat(self)
    guard_count = guard_count + 1
  }
}

///|
pub fn YirenRun::step_planning(self : YirenRun, delta_ms : Double) -> Unit {
  if delta_ms.is_nan() || delta_ms.is_inf() {
    return
  }
  self.time = self.time + delta_ms.max(0.0).min(100.0) / 1000.0
}

///|
pub fn cycle_speed(run : YirenRun) -> Unit {
  run.speed = match run.speed {
    1 => 2
    2 => 4
    _ => 1
  }
  run.bump("战斗速度 \{run.speed}×")
  run.push_sound(Click)
}

///|
pub fn activate_time_stop(run : YirenRun) -> Bool {
  if run.screen != Combat || run.time_stop_used {
    run.bump("本场时停已用过")
    return false
  }
  if run.time_stop_active {
    run.time_stop_active = false
    run.time_stop_source = -1
    run.bump("奇门时停取消")
    return true
  }
  run.time_stop_active = true
  run.time_stop_source = -1
  run.bump(
    "奇门时停：点击己方棋子，再点空格或己方棋子换位",
  )
  run.push_sound(TimeStop)
  true
}

///|
pub fn time_stop_click(run : YirenRun, pos : Int32) -> Bool {
  if run.screen != Combat || !run.time_stop_active {
    return false
  }
  let state = match run.combat {
    None => return false
    Some(state) => state
  }
  if run.time_stop_source < 0 {
    let uid = unit_at_pos(state, pos)
    if uid < 0 {
      run.bump("先点击一个己方棋子")
      return false
    }
    let index = unit_index(state, uid)
    if index < 0 || state.units[index].team != 0 {
      run.bump("只能选择己方棋子")
      return false
    }
    run.time_stop_source = pos
    run.bump("已选中己方棋子，再点目标格")
    run.push_sound(Click)
    return true
  }
  let source = run.time_stop_source
  if time_stop_move(state, source, pos) {
    run.time_stop_source = -1
    run.time_stop_active = false
    run.time_stop_used = true
    run.tick_accumulator = 0.0
    run.bump("奇门时停完成，继续战斗")
    run.state_version = run.state_version + 1
    run.push_sound(TimeStop)
    true
  } else {
    run.bump("目标格不可用")
    false
  }
}

///|
pub fn open_help(run : YirenRun) -> Unit {
  if run.screen == Help {
    return
  }
  run.help_return = run.screen
  run.screen = Help
  run.bump("玩法说明")
  run.push_sound(Click)
}

///|
pub fn close_help(run : YirenRun) -> Unit {
  if run.screen != Help {
    return
  }
  run.screen = run.help_return
  run.bump("关闭玩法说明")
  run.push_sound(Click)
}

///|
pub fn open_scout(run : YirenRun) -> Unit {
  if run.screen != Planning {
    return
  }
  run.scout_return = run.screen
  run.screen = Scout
  run.bump("敌情侦查：查看对手阵容、法器与羁绊")
  run.push_sound(Click)
}

///|
pub fn close_scout(run : YirenRun) -> Unit {
  if run.screen != Scout {
    return
  }
  run.screen = run.scout_return
  run.bump("关闭敌情侦查")
  run.push_sound(Click)
}

///|
pub fn help_page(run : YirenRun, delta : Int32) -> Unit {
  if run.screen != Help {
    return
  }
  run.help_page = (run.help_page + delta).max(0).min(4)
  run.bump("玩法说明第 \{run.help_page + 1} 页")
}

///|
pub fn toggle_mute(run : YirenRun) -> Unit {
  run.set_muted(!run.muted)
}
