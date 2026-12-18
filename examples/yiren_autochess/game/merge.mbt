///|
fn remove_uid_from_bench(run : YirenRun, uid : Int32) -> Unit {
  let next : Array[OwnedUnit] = []
  for unit in run.bench {
    if unit.uid != uid {
      next.push(unit)
    }
  }
  run.bench = next
}

///|
fn remove_uid_from_board(run : YirenRun, uid : Int32) -> Unit {
  let next : Array[OwnedUnit] = []
  for unit in run.board {
    if unit.uid != uid {
      next.push(unit)
    }
  }
  run.board = next
}

///|
fn find_merge_candidates(
  run : YirenRun,
  unit_id : Int32,
  star : Int32,
) -> Array[(OwnedUnit, Bool, Int32)] {
  let matches : Array[(OwnedUnit, Bool, Int32)] = []
  for index in 0..<run.board.length() {
    let unit = run.board[index]
    if unit.unit_id == unit_id && unit.star == star {
      matches.push((unit, true, index))
    }
  }
  for index in 0..<run.bench.length() {
    let unit = run.bench[index]
    if unit.unit_id == unit_id && unit.star == star {
      matches.push((unit, false, index))
    }
  }
  matches
}

///|
fn base_priority(entry : (OwnedUnit, Bool, Int32)) -> Int32 {
  let (unit, on_board, _) = entry
  let mut priority = 0
  if on_board {
    priority = priority + 1000
  }
  priority = priority + unit.items.length() * 10
  if unit.pos >= 0 {
    priority = priority + 10
  }
  priority
}

///|
fn pick_merge_base(
  matches : Array[(OwnedUnit, Bool, Int32)],
) -> (OwnedUnit, Bool, Int32) {
  let mut best = matches[0]
  for index in 1..<matches.length() {
    let entry = matches[index]
    let priority = base_priority(entry)
    let best_priority = base_priority(best)
    if priority > best_priority ||
      (priority == best_priority && entry.0.uid < best.0.uid) {
      best = entry
    }
  }
  best
}

///|
pub fn resolve_merges(run : YirenRun) -> Bool {
  let mut merged_any = false
  let mut merged = true
  while merged {
    merged = false
    for def in unit_table {
      for star_offset in 0..<2 {
        let star = star_offset + 1
        if star >= 3 {
          continue
        }
        let matches = find_merge_candidates(run, def.id, star)
        if matches.length() >= 3 {
          let base = pick_merge_base(matches)
          let (base_unit, on_board, _) = base
          let consumed_uids : Array[Int32] = []
          let merged_items = base_unit.items.copy()
          let mut consumed = 0
          for entry in matches {
            let (unit, _, _) = entry
            if unit.uid == base_unit.uid {
              continue
            }
            consumed_uids.push(unit.uid)
            for item in unit.items {
              merged_items.push(item)
            }
            consumed = consumed + 1
            if consumed >= 2 {
              break
            }
          }
          if consumed_uids.length() < 2 {
            continue
          }
          remove_uid_from_bench(run, base_unit.uid)
          remove_uid_from_board(run, base_unit.uid)
          for uid in consumed_uids {
            remove_uid_from_bench(run, uid)
            remove_uid_from_board(run, uid)
          }
          let kept_items : Array[Int32] = []
          for item in merged_items {
            if kept_items.length() < MAX_ITEM_SLOTS {
              kept_items.push(item)
            } else if run.items.length() < MAX_ITEMS {
              run.items.push(item)
            }
          }
          let next_star = (star + 1).min(3)
          let merged_unit : OwnedUnit = {
            uid: base_unit.uid,
            unit_id: base_unit.unit_id,
            star: next_star,
            pos: base_unit.pos,
            items: kept_items,
          }
          if on_board {
            run.board.push(merged_unit)
          } else {
            run.bench.push(merged_unit)
          }
          run.selection = NoneSelected
          run.push_log("\{def.name} 合成为 \{next_star} 星")
          run.state_version = run.state_version + 1
          run.push_sound(Merge)
          merged_any = true
          merged = true
          break
        }
      }
      if merged {
        break
      }
    }
  }
  merged_any
}

///|
pub fn add_unit_for_test(
  run : YirenRun,
  unit_id : Int32,
  star : Int32,
  on_board : Bool,
  pos : Int32,
) -> Int32 {
  let uid = run.next_uid()
  let unit : OwnedUnit = {
    uid,
    unit_id,
    star,
    pos: if on_board {
      pos
    } else {
      -1
    },
    items: [],
  }
  if on_board {
    run.board.push(unit)
  } else {
    run.bench.push(unit)
  }
  uid
}

///|
pub fn unit_power(unit : OwnedUnit) -> Int32 {
  let def = unit_def(unit.unit_id)
  let star_bonus = match unit.star {
    2 => 30
    3 => 70
    _ => 0
  }
  def.cost * 20 + star_bonus + unit.items.length() * 8
}

///|
fn faction_break_bonus(faction : Faction, count : Int32) -> Int32 {
  let maximum = if faction == Wuhou { 3 } else { 4 }
  if count >= maximum {
    0
  } else if count == 3 {
    4200
  } else if count == 2 {
    3300
  } else if count == 1 {
    2400
  } else {
    0
  }
}

///|
fn role_break_bonus(count : Int32) -> Int32 {
  if count >= 3 {
    0
  } else if count == 2 {
    3000
  } else if count == 1 {
    2100
  } else {
    0
  }
}

///|
fn has_same_unit_id(unit : OwnedUnit, units : Array[OwnedUnit]) -> Bool {
  for candidate in units {
    if candidate.unit_id == unit.unit_id {
      return true
    }
  }
  false
}

///|
fn deploy_score(unit : OwnedUnit, selected : Array[OwnedUnit]) -> Int32 {
  let def = unit_def(unit.unit_id)
  let mut score = unit_power(unit) * 100
  if !has_same_unit_id(unit, selected) {
    let faction_seen = faction_count(selected, def.faction)
    let role_seen = role_count(selected, def.role)
    score = score + faction_seen * 260 + role_seen * 220
    score = score + faction_break_bonus(def.faction, faction_seen)
    score = score + role_break_bonus(role_seen)
  }
  score
}

///|
fn candidate_better(
  left : OwnedUnit,
  right : OwnedUnit,
  selected : Array[OwnedUnit],
) -> Bool {
  let left_score = deploy_score(left, selected)
  let right_score = deploy_score(right, selected)
  if left_score != right_score {
    return left_score > right_score
  }
  let left_power = unit_power(left)
  let right_power = unit_power(right)
  if left_power != right_power {
    return left_power > right_power
  }
  if left.unit_id != right.unit_id {
    return left.unit_id < right.unit_id
  }
  left.uid < right.uid
}

///|
pub fn auto_deploy(run : YirenRun) -> Int32 {
  if run.screen != Planning || run.phase != Prepare {
    return 0
  }
  let cap = run.deploy_cap()
  let pool : Array[OwnedUnit] = []
  for unit in run.board {
    pool.push(unit)
  }
  for unit in run.bench {
    pool.push(unit)
  }
  // Deterministic greedy fill: unit power first, then completing faction and
  // role thresholds. Duplicate ids do not gain synergy score because synergies
  // count distinct units. Ties fall back to unit id and uid.
  let selected_indices : Array[Int32] = []
  let selected : Array[OwnedUnit] = []
  while selected.length() < cap && selected.length() < pool.length() {
    let mut best_index = -1
    for index in 0..<pool.length() {
      if selected_indices.contains(index) {
        continue
      }
      if best_index < 0 ||
        candidate_better(pool[index], pool[best_index], selected) {
        best_index = index
      }
    }
    if best_index < 0 {
      break
    }
    selected_indices.push(best_index)
    selected.push(pool[best_index])
  }
  let front_cells = [14, 15, 16, 17, 18, 19, 20]
  let back_cells = [21, 22, 23, 24, 25, 26, 27]
  let used_front : Array[Int32] = []
  let used_back : Array[Int32] = []
  let deployed : Array[OwnedUnit] = []
  let bench_overflow : Array[OwnedUnit] = []
  for unit in selected {
    let def = unit_def(unit.unit_id)
    let role_prefers_front = def.role == Melee ||
      def.role == Guardian ||
      def.role == Assassin
    let mut pick = -1
    let first_list = if role_prefers_front { front_cells } else { back_cells }
    let second_list = if role_prefers_front { back_cells } else { front_cells }
    for cell in first_list {
      if pick < 0 && !used_front.contains(cell) && !used_back.contains(cell) {
        pick = cell
      }
    }
    if pick < 0 {
      for cell in second_list {
        if pick < 0 && !used_front.contains(cell) && !used_back.contains(cell) {
          pick = cell
        }
      }
    }
    if pick < 0 {
      bench_overflow.push({
        uid: unit.uid,
        unit_id: unit.unit_id,
        star: unit.star,
        pos: -1,
        items: unit.items.copy(),
      })
    } else {
      if role_prefers_front {
        used_front.push(pick)
      } else {
        used_back.push(pick)
      }
      deployed.push({
        uid: unit.uid,
        unit_id: unit.unit_id,
        star: unit.star,
        pos: pick,
        items: unit.items.copy(),
      })
    }
  }
  for index in 0..<pool.length() {
    if !selected_indices.contains(index) {
      let unit = pool[index]
      bench_overflow.push({
        uid: unit.uid,
        unit_id: unit.unit_id,
        star: unit.star,
        pos: -1,
        items: unit.items.copy(),
      })
    }
  }
  run.board = deployed
  run.bench = bench_overflow
  run.selection = NoneSelected
  run.push_log(
    "一键布阵：按战力与羁绊贪心填入 \{run.board.length()} 人",
  )
  run.bump("已布阵 \{run.board.length()} 人")
  run.state_version = run.state_version + 1
  run.board.length()
}
