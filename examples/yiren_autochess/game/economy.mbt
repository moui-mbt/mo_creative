///|
pub const MAX_LEVEL : Int32 = 7

///|
pub const MAX_HP : Int32 = 40

///|
pub const MAX_ITEMS : Int32 = 10

///|
pub const MAX_ITEM_SLOTS : Int32 = 3

///|
pub const BENCH_SIZE : Int32 = 9

///|
pub const SHOP_SIZE : Int32 = 5

///|
pub fn xp_needed(level : Int32) -> Int32 {
  match level {
    3 => 2
    4 => 6
    5 => 12
    6 => 20
    _ => 0
  }
}

///|
pub fn shop_odds(level : Int32) -> Array[Int32] {
  match level {
    3 => [55, 30, 15, 0, 0]
    4 => [45, 30, 20, 5, 0]
    5 => [35, 30, 24, 11, 0]
    6 => [25, 28, 30, 17, 0]
    7 => [18, 22, 30, 24, 6]
    _ => [100, 0, 0, 0, 0]
  }
}

///|
pub fn pool_size(cost_index : Int32) -> Int32 {
  match cost_index {
    0 => 30
    1 => 25
    2 => 20
    3 => 15
    4 => 10
    _ => 0
  }
}

///|
pub fn interest_for(gold : Int32, cap : Int32) -> Int32 {
  (gold.max(0) / 10).min(cap.max(0))
}

///|
pub fn streak_reward_for(streak : Int32) -> Int32 {
  let count = streak.abs()
  if count >= 3 {
    2
  } else if count == 2 {
    1
  } else {
    0
  }
}

///|
pub fn add_xp(run : YirenRun, amount : Int32) -> Unit {
  if amount <= 0 || run.level >= MAX_LEVEL {
    return
  }
  run.xp = run.xp + amount
  while run.level < MAX_LEVEL && run.xp >= xp_needed(run.level) {
    run.xp = run.xp - xp_needed(run.level)
    run.level = run.level + 1
    run.push_log("升到 \{run.level} 级，上阵上限 +1")
    run.announcement = "等级提升到 \{run.level} 级"
    run.announce_dirty = true
  }
  if run.level >= MAX_LEVEL {
    run.xp = 0
  }
  run.state_version = run.state_version + 1
}

///|
pub fn buy_xp(run : YirenRun) -> Bool {
  if run.screen != Planning || run.phase != Prepare {
    return false
  }
  if run.level >= MAX_LEVEL {
    run.bump("已到 7 级上限")
    return false
  }
  if run.gold < 4 {
    run.bump("炁币不足，买 XP 需要 4")
    return false
  }
  run.gold = run.gold - 4
  add_xp(run, 4)
  run.bump("花费 4 炁币购买 4 XP")
  run.push_sound(Buy)
  true
}

///|
pub fn interest_cap(run : YirenRun) -> Int32 {
  let mut cap = 5
  for augment in run.augments {
    if augment_def(augment).kind == InterestCap {
      cap = cap + augment_def(augment).value.to_int()
    }
  }
  cap
}

///|
pub fn round_income(run : YirenRun, win : Bool) -> (Int32, Int32, Int32, Int32) {
  let interest = interest_for(run.gold, interest_cap(run))
  let streak_bonus = streak_reward_for(run.streak)
  let victory_bonus = if win { 1 } else { 0 }
  let mods = combat_mods(run.board)
  let mut augment_gold = 0
  for augment in run.augments {
    let def = augment_def(augment)
    if def.kind == GoldBonus {
      augment_gold = augment_gold + def.value.to_int()
    }
  }
  let extra_gold = augment_gold + mods.gold_per_round
  let base = 5 + extra_gold
  (base, interest, streak_bonus, victory_bonus)
}

///|
pub fn update_streak(run : YirenRun, win : Bool, draw : Bool) -> Unit {
  if draw {
    return
  }
  if win {
    if run.streak >= 0 {
      run.streak = run.streak + 1
    } else {
      run.streak = 1
    }
  } else if run.streak <= 0 {
    run.streak = run.streak - 1
  } else {
    run.streak = -1
  }
}
