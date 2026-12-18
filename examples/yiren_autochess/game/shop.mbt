///|
fn card_cost_index(unit_id : Int32) -> Int32 {
  unit_def(unit_id).cost - 1
}

///|
fn return_unsold_cards(run : YirenRun) -> Unit {
  for slot in run.shop {
    if !slot.sold && slot.unit_id >= 0 {
      let index = card_cost_index(slot.unit_id)
      if index >= 0 && index < run.pool.length() {
        run.pool[index] = run.pool[index] + 1
      }
    }
  }
}

///|
fn pick_cost(run : YirenRun) -> Int32 {
  let odds = shop_odds(run.level)
  let mut total = 0
  for index in 0..<5 {
    if run.pool[index] > 0 {
      total = total + odds[index]
    }
  }
  if total <= 0 {
    return -1
  }
  let roll = run.rng.int_range(0, total)
  let mut cursor = 0
  for index in 0..<5 {
    if run.pool[index] <= 0 || odds[index] == 0 {
      continue
    }
    cursor = cursor + odds[index]
    if roll < cursor {
      return index
    }
  }
  -1
}

///|
fn pick_unit_of_cost(run : YirenRun, cost_index : Int32) -> Int32 {
  let candidates : Array[Int32] = []
  for def in unit_table {
    if !def.boss_only && def.cost - 1 == cost_index && run.pool[cost_index] > 0 {
      candidates.push(def.id)
    }
  }
  if candidates.length() == 0 {
    -1
  } else {
    candidates[run.rng.int_range(0, candidates.length())]
  }
}

///|
fn roll_shop_card(run : YirenRun) -> ShopSlot {
  for _ in 0..<12 {
    let cost_index = pick_cost(run)
    if cost_index < 0 {
      return { unit_id: -1, sold: true, }
    }
    let unit_id = pick_unit_of_cost(run, cost_index)
    if unit_id >= 0 {
      run.pool[cost_index] = run.pool[cost_index] - 1
      return { unit_id, sold: false, }
    }
    run.pool[cost_index] = 0
  }
  { unit_id: -1, sold: true, }
}

///|
fn refresh_shop_with_message(
  run : YirenRun,
  free : Bool,
  message : String,
) -> Bool {
  if !free && run.gold < 2 {
    run.bump("炁币不足，刷新需要 2")
    return false
  }
  return_unsold_cards(run)
  if !free {
    run.gold = run.gold - 2
  }
  let next : Array[ShopSlot] = []
  for _ in 0..<SHOP_SIZE {
    next.push(roll_shop_card(run))
  }
  run.shop = next
  run.selection = NoneSelected
  run.bump(message)
  true
}

///|
pub fn refresh_shop(run : YirenRun, free : Bool) -> Bool {
  let ok = refresh_shop_with_message(
    run,
    free,
    if free {
      "回合开始，商店免费刷新"
    } else {
      "花费 2 炁币刷新商店"
    },
  )
  if ok && !free {
    run.push_sound(Reroll)
  }
  ok
}

///|
pub fn buy_shop_slot(run : YirenRun, index : Int32) -> Bool {
  if run.screen != Planning || run.phase != Prepare {
    return false
  }
  if index < 0 || index >= run.shop.length() {
    return false
  }
  let slot = run.shop[index]
  if slot.sold || slot.unit_id < 0 {
    run.bump("这张牌已经买下了")
    return false
  }
  if !run.has_bench_room() {
    run.bump("备战席已满，先出售或上阵一个棋子")
    return false
  }
  let def = unit_def(slot.unit_id)
  if run.gold < def.cost {
    run.bump("炁币不足，需要 \{def.cost}")
    return false
  }
  run.gold = run.gold - def.cost
  let unit = run.make_unit(slot.unit_id)
  run.bench.push(unit)
  run.shop[index] = { unit_id: slot.unit_id, sold: true, }
  run.selection = NoneSelected
  run.push_log("买入 \{def.name}")
  ignore(resolve_merges(run))
  run.bump("买入 \{def.name}")
  run.push_sound(Buy)
  true
}

///|
pub fn has_free_reroll(run : YirenRun) -> Bool {
  if run.round_free_reroll_used {
    return false
  }
  for augment in run.augments {
    if augment_def(augment).kind == TongtianTalisman {
      return true
    }
  }
  false
}

///|
pub fn refresh_cost(run : YirenRun) -> Int32 {
  if has_free_reroll(run) {
    0
  } else {
    2
  }
}

///|
pub fn reroll_shop(run : YirenRun) -> Bool {
  if run.screen != Planning || run.phase != Prepare {
    return false
  }
  if refresh_cost(run) == 0 {
    run.round_free_reroll_used = true
    let ok = refresh_shop_with_message(
      run, true, "通天箓：本回合首次刷新免费",
    )
    if ok {
      run.push_sound(Reroll)
    }
    ok
  } else {
    refresh_shop(run, false)
  }
}

///|
pub fn toggle_shop_lock(run : YirenRun) -> Bool {
  if run.screen != Planning || run.phase != Prepare {
    return false
  }
  run.shop_locked = !run.shop_locked
  run.bump(
    if run.shop_locked {
      "商店已锁定：下一回合保留这五张牌"
    } else {
      "已解锁商店"
    },
  )
  true
}

///|
pub fn sell_refund(cost : Int32, star : Int32) -> Int32 {
  match star {
    1 => cost
    2 => cost * 3
    _ => cost * 9
  }
}

///|
pub fn sell_selected(run : YirenRun) -> Bool {
  if run.screen != Planning || run.phase != Prepare {
    return false
  }
  let selected = run.selected_unit()
  match selected {
    None => {
      run.bump("先选中一个棋子再出售")
      false
    }
    Some(unit) => {
      let def = unit_def(unit.unit_id)
      let refund = sell_refund(def.cost, unit.star)
      let items = unit.items.copy()
      let next_bench : Array[OwnedUnit] = []
      for candidate in run.bench {
        if candidate.uid != unit.uid {
          next_bench.push(candidate)
        }
      }
      let next_board : Array[OwnedUnit] = []
      for candidate in run.board {
        if candidate.uid != unit.uid {
          next_board.push(candidate)
        }
      }
      run.bench = next_bench
      run.board = next_board
      run.gold = run.gold + refund
      while items.length() > 0 && run.items.length() < MAX_ITEMS {
        run.items.push(items.remove(0))
      }
      run.selection = NoneSelected
      run.push_log("出售 \{def.name}，返还 \{refund} 炁币")
      run.bump("出售 \{def.name}，返还 \{refund}")
      run.state_version = run.state_version + 1
      run.push_sound(Buy)
      true
    }
  }
}

///|
pub fn grant_item(run : YirenRun) -> Int32? {
  if run.items.length() >= MAX_ITEMS {
    run.push_log("法器栏已满，法器留给下一局")
    return None
  }
  let id = run.rng.int_range(0, item_count())
  run.items.push(id)
  run.push_log("获得法器 \{item_def(id).name}")
  Some(id)
}

///|
pub fn grant_items(run : YirenRun, count : Int32) -> Unit {
  for _ in 0..<count {
    ignore(grant_item(run))
  }
}

///|
pub fn equip_item(run : YirenRun, item_index : Int32, uid : Int32) -> Bool {
  if run.screen != Planning || run.phase != Prepare {
    return false
  }
  if item_index < 0 || item_index >= run.items.length() {
    return false
  }
  let item_id = run.items[item_index]
  let mut target_bench = -1
  let mut target_board = -1
  for index in 0..<run.bench.length() {
    if run.bench[index].uid == uid {
      target_bench = index
    }
  }
  for index in 0..<run.board.length() {
    if run.board[index].uid == uid {
      target_board = index
    }
  }
  if target_bench < 0 && target_board < 0 {
    run.bump("点击一个己方棋子装备法器")
    return false
  }
  let unit = if target_board >= 0 {
    run.board[target_board]
  } else {
    run.bench[target_bench]
  }
  let base = base_item_id(item_id)
  let mut duplicate_index = -1
  if !is_refined_item(item_id) && item_def(base).kind != Emblem {
    for index in 0..<unit.items.length() {
      if !is_refined_item(unit.items[index]) &&
        base_item_id(unit.items[index]) == base {
        duplicate_index = index
      }
    }
  }
  if duplicate_index >= 0 {
    let next_items = unit.items.copy()
    ignore(next_items.remove(duplicate_index))
    let refined = refined_item_id(base)
    next_items.push(refined)
    let next_unit = {
      uid: unit.uid,
      unit_id: unit.unit_id,
      star: unit.star,
      pos: unit.pos,
      items: next_items,
    }
    if target_board >= 0 {
      run.board[target_board] = next_unit
    } else {
      run.bench[target_bench] = next_unit
    }
    ignore(run.items.remove(item_index))
    run.selection = NoneSelected
    run.push_log(
      "以两件 \{item_def(base).name} 精炼出 \{item_def(refined).name}",
    )
    run.bump("法器精炼：\{item_def(refined).name}")
    run.push_sound(Merge)
    run.state_version = run.state_version + 1
    return true
  }
  if unit.items.length() >= MAX_ITEM_SLOTS {
    run.bump("\{unit_def(unit.unit_id).name} 已有 3 件法器")
    return false
  }
  let next_items = unit.items.copy()
  next_items.push(item_id)
  let next_unit = {
    uid: unit.uid,
    unit_id: unit.unit_id,
    star: unit.star,
    pos: unit.pos,
    items: next_items,
  }
  if target_board >= 0 {
    run.board[target_board] = next_unit
  } else {
    run.bench[target_bench] = next_unit
  }
  ignore(run.items.remove(item_index))
  run.selection = NoneSelected
  run.push_log(
    "把 \{item_def(item_id).name} 装到 \{unit_def(unit.unit_id).name}",
  )
  run.bump("装备 \{item_def(item_id).name}")
  run.state_version = run.state_version + 1
  true
}
