///|
/// Run-wide achievements are stored as one additive bitmask. They never grant
/// combat or economy bonuses; they are persistence and presentation state.
pub const ACHIEVEMENT_COUNT : Int32 = 8

///|
pub fn achievement_name(id : Int32) -> String {
  match id {
    0 => "初入异人界"
    1 => "首胜"
    2 => "全胜通关"
    3 => "绝境通关"
    4 => "三星异人"
    5 => "双奇技"
    6 => "炼器有成"
    7 => "残血通关"
    _ => "未知成就"
  }
}

///|
pub fn achievement_detail(id : Int32) -> String {
  match id {
    0 => "完成任意一局"
    1 => "第一次通关十二回合"
    2 => "以十二连胜通关"
    3 => "在绝境难度通关"
    4 => "在结算时拥有一名 3 星棋子"
    5 => "同一局同时拥有两门八奇技"
    6 => "在结算时拥有一件·精法器"
    7 => "以 5 点或更少命数通关"
    _ => ""
  }
}

///|
pub fn achievement_bit(id : Int32) -> Int32 {
  if id < 0 || id >= ACHIEVEMENT_COUNT {
    0
  } else {
    1 << id
  }
}

///|
pub fn achievement_has(mask : Int32, id : Int32) -> Bool {
  (mask & achievement_bit(id)) != 0
}

///|
pub fn achievement_count_in(mask : Int32) -> Int32 {
  let mut value = mask & 0xFF
  let mut count = 0
  while value != 0 {
    count = count + (value & 1)
    value = value >> 1
  }
  count
}

///|
pub fn achievement_mask_all() -> Int32 {
  (1 << ACHIEVEMENT_COUNT) - 1
}

///|
fn units_have_star_three(run : YirenRun) -> Bool {
  for unit in run.board {
    if unit.star >= 3 {
      return true
    }
  }
  for unit in run.bench {
    if unit.star >= 3 {
      return true
    }
  }
  false
}

///|
fn units_have_refined_item(run : YirenRun) -> Bool {
  for unit in run.board {
    for item in unit.items {
      if is_refined_item(item) {
        return true
      }
    }
  }
  for unit in run.bench {
    for item in unit.items {
      if is_refined_item(item) {
        return true
      }
    }
  }
  false
}

///|
fn wonder_total(run : YirenRun) -> Int32 {
  let mut total = 0
  for augment in run.augments {
    if is_wonder_augment(augment) {
      total = total + 1
    }
  }
  total
}

///|
fn history_is_flawless(run : YirenRun) -> Bool {
  if run.history.length() != 12 {
    return false
  }
  for record in run.history {
    if !record.win || record.draw {
      return false
    }
  }
  true
}

///|
pub fn evaluate_achievements(run : YirenRun) -> Int32 {
  let mut mask = 0
  if run.runs >= 1 {
    mask = mask | achievement_bit(0)
  }
  if run.wins >= 1 {
    mask = mask | achievement_bit(1)
  }
  if run.screen == Victory && history_is_flawless(run) {
    mask = mask | achievement_bit(2)
  }
  if run.screen == Victory && run.difficulty == Nightmare {
    mask = mask | achievement_bit(3)
  }
  if units_have_star_three(run) {
    mask = mask | achievement_bit(4)
  }
  if wonder_total(run) >= 2 {
    mask = mask | achievement_bit(5)
  }
  if units_have_refined_item(run) {
    mask = mask | achievement_bit(6)
  }
  if run.screen == Victory && run.hp <= 5 {
    mask = mask | achievement_bit(7)
  }
  mask
}
