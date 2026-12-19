///|
fn any_top_hit(_run : YirenRun, x : Double, y : Double) -> HitTarget {
  if top_speed_rect().contains(x, y) {
    SpeedButton
  } else if top_help_rect().contains(x, y) {
    HelpButton
  } else if top_mute_rect().contains(x, y) {
    MuteButton
  } else {
    Nothing
  }
}

///|
pub fn hit_test(run : YirenRun, x : Double, y : Double) -> HitTarget {
  match run.screen {
    Title => {
      let top = any_top_hit(run, x, y)
      if top != Nothing {
        top
      } else if title_start_rect().contains(x, y) {
        StartButton
      } else if title_help_rect().contains(x, y) {
        HelpButton
      } else {
        let mut hit = Nothing
        for index in 0..<difficulty_count() {
          if title_difficulty_rect(index).contains(x, y) {
            hit = DifficultyHit(index)
          }
        }
        hit
      }
    }
    Help =>
      if help_close_rect().contains(x, y) {
        CloseHelpButton
      } else if help_prev_rect().contains(x, y) {
        HelpPrevButton
      } else if help_next_rect().contains(x, y) {
        HelpNextButton
      } else {
        Nothing
      }
    Planning => {
      if top_scout_rect().contains(x, y) {
        return ScoutButton
      }
      let top = any_top_hit(run, x, y)
      if top != Nothing {
        return top
      }
      if refresh_rect().contains(x, y) {
        return RefreshButton
      }
      if buy_xp_rect().contains(x, y) {
        return BuyXpButton
      }
      if shop_lock_rect().contains(x, y) {
        return LockShopButton
      }
      if auto_deploy_rect().contains(x, y) {
        return AutoDeployButton
      }
      if fight_rect().contains(x, y) {
        return FightButton
      }
      if sell_rect().contains(x, y) {
        return SellButton
      }
      for index in 0..<SHOP_SIZE {
        if shop_rect(index).contains(x, y) {
          return ShopHit(index)
        }
      }
      for index in 0..<BENCH_SIZE {
        if bench_rect(index).contains(x, y) {
          return BenchHit(index)
        }
      }
      for index in 0..<MAX_ITEMS {
        if index < run.items.length() && item_rect(index).contains(x, y) {
          return ItemHit(index)
        }
      }
      let board = board_hit(x, y)
      if board >= 0 {
        return BoardHit(board)
      }
      Nothing
    }
    Combat => {
      let top = any_top_hit(run, x, y)
      if top != Nothing {
        return top
      }
      if run.time_stop_active || !run.time_stop_used {
        if time_stop_rect().contains(x, y) {
          return TimeStopButton
        }
      }
      let board = board_hit(x, y)
      if board >= 0 {
        return BoardHit(board)
      }
      Nothing
    }
    Result =>
      if continue_rect().contains(x, y) {
        ContinueButton
      } else {
        any_top_hit(run, x, y)
      }
    Augment => {
      for index in 0..<run.augment_choices.length() {
        if augment_rect(index).contains(x, y) {
          return AugmentHit(index)
        }
      }
      any_top_hit(run, x, y)
    }
    ItemDraft => {
      for index in 0..<run.item_choices.length() {
        if item_draft_rect(index).contains(x, y) {
          return ItemDraftHit(index)
        }
      }
      any_top_hit(run, x, y)
    }
    Contract => {
      for index in 0..<run.contract_choice_count() {
        if contract_rect(index).contains(x, y) {
          return ContractHit(index)
        }
      }
      any_top_hit(run, x, y)
    }
    Scout =>
      if scout_close_rect().contains(x, y) {
        ScoutCloseButton
      } else {
        Nothing
      }
    GameOver | Victory =>
      if restart_rect().contains(x, y) {
        RestartButton
      } else if back_title_rect().contains(x, y) {
        BackTitleButton
      } else {
        any_top_hit(run, x, y)
      }
  }
}

///|
fn find_board_index(run : YirenRun, uid : Int32) -> Int32 {
  for index in 0..<run.board.length() {
    if run.board[index].uid == uid {
      return index
    }
  }
  -1
}

///|
fn find_bench_index(run : YirenRun, uid : Int32) -> Int32 {
  for index in 0..<run.bench.length() {
    if run.bench[index].uid == uid {
      return index
    }
  }
  -1
}

///|
fn begin_drag(
  run : YirenRun,
  target : HitTarget,
  x : Double,
  y : Double,
) -> Unit {
  if run.screen != Planning {
    return
  }
  match target {
    BenchHit(index) =>
      match run.bench_unit(index) {
        Some(unit) =>
          run.drag = {
            active: true,
            uid: unit.uid,
            source: DragBench,
            start_x: x,
            start_y: y,
            x,
            y,
            moved: false,
          }
        None => ()
      }
    BoardHit(pos) =>
      match run.unit_at(pos) {
        Some(unit) =>
          run.drag = {
            active: true,
            uid: unit.uid,
            source: DragBoard,
            start_x: x,
            start_y: y,
            x,
            y,
            moved: false,
          }
        None => ()
      }
    _ => ()
  }
}

///|
fn finish_drag(run : YirenRun, x : Double, y : Double) -> Bool {
  if !run.drag.active {
    return false
  }
  let drag = run.drag
  run.drag = empty_drag()
  if !drag.moved {
    return false
  }
  let pos = board_hit(x, y)
  if pos < 0 {
    run.selection = NoneSelected
    run.state_version = run.state_version + 1
    return false
  }
  let moved = if drag.source == DragBench {
    let bench_index = find_bench_index(run, drag.uid)
    if bench_index >= 0 {
      deploy_from_bench(run, bench_index, pos)
    } else {
      false
    }
  } else {
    move_on_board(run, drag.uid, pos)
  }
  if moved {
    run.push_sound(Click)
  } else {
    run.selection = NoneSelected
  }
  run.state_version = run.state_version + 1
  moved
}

///|
fn deploy_from_bench(run : YirenRun, bench_index : Int32, pos : Int32) -> Bool {
  if bench_index < 0 || bench_index >= run.bench.length() {
    return false
  }
  if pos_row(pos) < 2 {
    run.bump("己方棋子只能布置在下方两行")
    return false
  }
  let unit = run.bench[bench_index]
  let occupant_uid = match run.unit_at(pos) {
    None => -1
    Some(occupant) => occupant.uid
  }
  if occupant_uid >= 0 {
    // A click-to-place swap: the selected bench unit takes the cell and the
    // displaced board unit returns to the now-free bench slot.
    let occupant_index = find_board_index(run, occupant_uid)
    if occupant_index < 0 {
      return false
    }
    let occupant = run.board[occupant_index]
    run.bench[bench_index] = {
      uid: occupant.uid,
      unit_id: occupant.unit_id,
      star: occupant.star,
      pos: -1,
      items: occupant.items.copy(),
    }
    run.board[occupant_index] = {
      uid: unit.uid,
      unit_id: unit.unit_id,
      star: unit.star,
      pos,
      items: unit.items.copy(),
    }
  } else {
    if run.board.length() >= run.deploy_cap() {
      run.bump("上阵已满，先下阵或升级")
      return false
    }
    ignore(run.bench.remove(bench_index))
    run.board.push({
      uid: unit.uid,
      unit_id: unit.unit_id,
      star: unit.star,
      pos,
      items: unit.items.copy(),
    })
  }
  run.selection = NoneSelected
  run.state_version = run.state_version + 1
  true
}

///|
fn move_on_board(run : YirenRun, uid : Int32, pos : Int32) -> Bool {
  let index = find_board_index(run, uid)
  if index < 0 {
    return false
  }
  if pos_row(pos) < 2 {
    run.bump("己方棋子只能布置在下方两行")
    return false
  }
  let occupant_uid = match run.unit_at(pos) {
    None => -1
    Some(occupant) => occupant.uid
  }
  if occupant_uid >= 0 && occupant_uid != uid {
    let occupant_index = find_board_index(run, occupant_uid)
    if occupant_index < 0 {
      return false
    }
    let swap = run.board[index].pos
    run.board[index].pos = run.board[occupant_index].pos
    run.board[occupant_index].pos = swap
  } else {
    run.board[index].pos = pos
  }
  run.selection = NoneSelected
  run.state_version = run.state_version + 1
  true
}

///|
fn click_board(run : YirenRun, pos : Int32) -> Bool {
  if run.screen == Combat {
    if run.time_stop_active {
      return time_stop_click(run, pos)
    }
    return false
  }
  if run.screen != Planning {
    return false
  }
  let occupant_uid = match run.unit_at(pos) {
    None => -1
    Some(unit) => unit.uid
  }
  match run.selection {
    ItemSelected(item_index) =>
      if occupant_uid >= 0 {
        equip_item(run, item_index, occupant_uid)
      } else {
        run.bump("点击己方棋子装备法器")
        false
      }
    BenchSelected(bench_index) => deploy_from_bench(run, bench_index, pos)
    BoardSelected(board_index) =>
      if board_index >= 0 && board_index < run.board.length() {
        move_on_board(run, run.board[board_index].uid, pos)
      } else {
        false
      }
    _ =>
      if occupant_uid >= 0 {
        let index = find_board_index(run, occupant_uid)
        if index >= 0 {
          run.selection = BoardSelected(index)
          run.state_version = run.state_version + 1
          true
        } else {
          false
        }
      } else {
        clear_selection(run)
        run.state_version = run.state_version + 1
        false
      }
  }
}

///|
fn click_bench(run : YirenRun, index : Int32) -> Bool {
  if run.screen != Planning || index < 0 || index >= run.bench.length() {
    return false
  }
  match run.selection {
    ItemSelected(item_index) => {
      let uid = run.bench[index].uid
      equip_item(run, item_index, uid)
    }
    _ => {
      run.selection = BenchSelected(index)
      run.state_version = run.state_version + 1
      true
    }
  }
}

///|
fn click_item(run : YirenRun, index : Int32) -> Bool {
  if run.screen != Planning || index < 0 || index >= run.items.length() {
    return false
  }
  match run.selection {
    ItemSelected(selected) =>
      if selected == index {
        run.selection = NoneSelected
      } else {
        run.selection = ItemSelected(index)
      }
    _ => run.selection = ItemSelected(index)
  }
  run.state_version = run.state_version + 1
  true
}

///|
pub fn apply_hit(run : YirenRun, target : HitTarget) -> Bool {
  match target {
    Nothing => false
    StartButton => start_game(run)
    HelpButton => {
      open_help(run)
      true
    }
    CloseHelpButton => {
      close_help(run)
      true
    }
    HelpPrevButton => {
      help_page(run, -1)
      true
    }
    HelpNextButton => {
      help_page(run, 1)
      true
    }
    ScoutButton => {
      open_scout(run)
      true
    }
    ScoutCloseButton => {
      close_scout(run)
      true
    }
    RefreshButton => reroll_shop(run)
    BuyXpButton => buy_xp(run)
    LockShopButton => toggle_shop_lock(run)
    AutoDeployButton => {
      ignore(auto_deploy(run))
      true
    }
    FightButton => begin_fight(run)
    ContinueButton => proceed_result(run)
    RestartButton => {
      run.restart()
      true
    }
    SpeedButton => {
      cycle_speed(run)
      true
    }
    MuteButton => {
      toggle_mute(run)
      true
    }
    SellButton => sell_selected(run)
    TimeStopButton => activate_time_stop(run)
    BackTitleButton => back_to_title(run)
    DifficultyHit(index) => run.choose_difficulty(difficulty_from_id(index))
    ShopHit(index) => buy_shop_slot(run, index)
    BenchHit(index) => click_bench(run, index)
    BoardHit(pos) => click_board(run, pos)
    ItemHit(index) => click_item(run, index)
    AugmentHit(index) => choose_augment(run, index)
    ItemDraftHit(index) => choose_item_draft(run, index)
    ContractHit(index) => choose_contract(run, index)
  }
}

///|
pub fn pointer_move(run : YirenRun, x : Double, y : Double) -> Unit {
  let target = hit_test(run, x, y)
  if run.drag.active {
    let dx = x - run.drag.start_x
    let dy = y - run.drag.start_y
    run.drag.x = x
    run.drag.y = y
    if !run.drag.moved && dx * dx + dy * dy >= 64.0 {
      run.drag.moved = true
    }
    run.hover = target
    run.state_version = run.state_version + 1
  } else if run.hover != target {
    run.hover = target
    run.state_version = run.state_version + 1
  }
}

///|
pub fn pointer_cancel(run : YirenRun) -> Unit {
  if run.hover != Nothing || run.pressed != Nothing || run.drag.active {
    run.hover = Nothing
    run.pressed = Nothing
    run.drag = empty_drag()
    run.state_version = run.state_version + 1
  }
}

///|
pub fn pointer_down(run : YirenRun, x : Double, y : Double) -> Bool {
  let target = hit_test(run, x, y)
  run.hover = target
  run.pressed = target
  let consumed = apply_hit(run, target)
  begin_drag(run, target, x, y)
  if !consumed {
    run.state_version = run.state_version + 1
  }
  consumed
}

///|
pub fn pointer_release(run : YirenRun) -> Unit {
  pointer_release_at(run, -1.0, -1.0)
}

///|
pub fn pointer_release_at(run : YirenRun, x : Double, y : Double) -> Unit {
  ignore(finish_drag(run, x, y))
  if run.pressed != Nothing {
    run.pressed = Nothing
    run.state_version = run.state_version + 1
  }
}

///|
pub fn key_action(run : YirenRun, code : Int32, down : Bool) -> Bool {
  if !down {
    return code == 13 ||
      code == 27 ||
      code == 32 ||
      (code >= 49 && code <= 53) ||
      [65, 68, 69, 70, 72, 76, 81, 82, 83, 88].contains(code)
  }
  match code {
    13 => {
      if run.screen == Title {
        ignore(start_game(run))
      } else if run.screen == Result {
        ignore(proceed_result(run))
      } else if run.screen == GameOver || run.screen == Victory {
        run.restart()
      } else if run.screen == Augment {
        ignore(choose_augment(run, 0))
      } else if run.screen == ItemDraft {
        ignore(choose_item_draft(run, 0))
      } else if run.screen == Contract {
        ignore(choose_contract(run, 0))
      } else if run.screen == Planning {
        ignore(begin_fight(run))
      } else if run.screen == Help {
        close_help(run)
      }
      true
    }
    27 => {
      if run.screen == Help {
        close_help(run)
      } else if run.screen == Scout {
        close_scout(run)
      } else if run.screen == GameOver || run.screen == Victory {
        ignore(back_to_title(run))
      } else if run.time_stop_active {
        run.time_stop_active = false
        run.time_stop_source = -1
        run.bump("取消时停")
      } else {
        clear_selection(run)
        run.state_version = run.state_version + 1
      }
      true
    }
    32 => {
      if run.screen == Planning {
        ignore(begin_fight(run))
      } else if run.screen == Result {
        ignore(proceed_result(run))
      } else if run.screen == Augment {
        ignore(choose_augment(run, 0))
      } else if run.screen == ItemDraft {
        ignore(choose_item_draft(run, 0))
      } else if run.screen == Contract {
        ignore(choose_contract(run, 0))
      } else if run.screen == Title {
        ignore(start_game(run))
      } else if run.screen == GameOver || run.screen == Victory {
        run.restart()
      }
      true
    }
    49 | 50 | 51 | 52 | 53 => {
      if run.screen == Planning {
        ignore(buy_shop_slot(run, code - 49))
      } else if run.screen == Augment {
        ignore(choose_augment(run, code - 49))
      } else if run.screen == ItemDraft {
        ignore(choose_item_draft(run, code - 49))
      } else if run.screen == Contract {
        ignore(choose_contract(run, code - 49))
      }
      true
    }
    82 => {
      if run.screen == Planning {
        ignore(reroll_shop(run))
      }
      true
    }
    69 => {
      if run.screen == Planning {
        ignore(buy_xp(run))
      }
      true
    }
    76 => {
      if run.screen == Planning {
        ignore(toggle_shop_lock(run))
      }
      true
    }
    65 => {
      if run.screen == Planning {
        ignore(auto_deploy(run))
      }
      true
    }
    81 => {
      if run.screen == Combat {
        ignore(activate_time_stop(run))
      }
      true
    }
    70 => {
      cycle_speed(run)
      true
    }
    88 => {
      if run.screen == Planning {
        ignore(sell_selected(run))
      }
      true
    }
    72 => {
      if run.screen == Help {
        close_help(run)
      } else {
        open_help(run)
      }
      true
    }
    68 => {
      if run.screen == Title {
        ignore(run.cycle_difficulty())
      }
      true
    }
    83 => {
      if run.screen == Scout {
        close_scout(run)
      } else if run.screen == Planning {
        open_scout(run)
      }
      true
    }
    _ => false
  }
}

///|
pub fn command_action(run : YirenRun, command : Int32) -> Bool {
  match command {
    0 => apply_hit(run, StartButton)
    1 => apply_hit(run, RefreshButton)
    2 => apply_hit(run, BuyXpButton)
    3 => apply_hit(run, AutoDeployButton)
    4 => apply_hit(run, FightButton)
    5 => apply_hit(run, ContinueButton)
    6 => apply_hit(run, SpeedButton)
    7 =>
      if run.screen == Help {
        apply_hit(run, CloseHelpButton)
      } else {
        apply_hit(run, HelpButton)
      }
    8 => apply_hit(run, TimeStopButton)
    9 => apply_hit(run, RestartButton)
    10 => apply_hit(run, LockShopButton)
    11 => apply_hit(run, SellButton)
    12 => apply_hit(run, MuteButton)
    13 =>
      if run.screen == Scout {
        apply_hit(run, ScoutCloseButton)
      } else {
        apply_hit(run, ScoutButton)
      }
    _ => false
  }
}
