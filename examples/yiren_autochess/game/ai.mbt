///|
/// Generates a deterministic opponent lineup. The generator only reads the
/// round, seed, and its own faction preference; it never inspects the player's
/// board, so it cannot counter-pick.

///|
pub fn enemy_cost_cap(round : Int32) -> Int32 {
  match round {
    1 => 1
    2 | 3 | 4 => 2
    5 | 6 | 7 => 3
    8 | 9 | 10 | 11 => 4
    _ => 5
  }
}

///|
pub fn enemy_gold_budget(round : Int32) -> Int32 {
  match round {
    1 => 2
    2 => 6
    3 => 8
    4 => 8
    5 => 15
    6 => 15
    7 => 15
    8 => 24
    9 => 24
    10 => 28
    11 => 28
    _ => 30
  }
}

///|
fn ai_candidates(opponent : OpponentDef, max_cost : Int32) -> Array[Int32] {
  let preferred : Array[Int32] = []
  for faction in opponent.factions {
    for id in faction_units(faction) {
      if unit_def(id).cost <= max_cost && !preferred.contains(id) {
        preferred.push(id)
      }
    }
  }
  let all : Array[Int32] = []
  for def in unit_table {
    if !def.boss_only && def.cost <= max_cost && !preferred.contains(def.id) {
      all.push(def.id)
    }
  }
  let ordered : Array[Int32] = []
  for id in preferred {
    ordered.push(id)
  }
  for id in all {
    ordered.push(id)
  }
  ordered
}

///|
fn pick_enemy_position(
  rng : @engine.Rng,
  role : Role,
  used : Array[Int32],
) -> Int32 {
  let front_row = 1
  let back_row = 0
  let preferred_row = if role == Melee || role == Guardian {
    front_row
  } else {
    back_row
  }
  let first = preferred_row * BOARD_COLS
  let second = (if preferred_row == front_row { back_row } else { front_row }) *
    BOARD_COLS
  let preferred_cells : Array[Int32] = []
  let fallback_cells : Array[Int32] = []
  for column in 0..<BOARD_COLS {
    preferred_cells.push(first + column)
    fallback_cells.push(second + column)
  }
  for cell in preferred_cells {
    if !used.contains(cell) {
      return cell
    }
  }
  for cell in fallback_cells {
    if !used.contains(cell) {
      return cell
    }
  }
  let all_cells : Array[Int32] = []
  for cell in 0..<14 {
    if !used.contains(cell) {
      all_cells.push(cell)
    }
  }
  if all_cells.length() == 0 {
    rng.int_range(0, 14)
  } else {
    all_cells[rng.int_range(0, all_cells.length())]
  }
}

///|
pub fn generate_enemy(round : Int32, seed : UInt32) -> Array[OwnedUnit] {
  let opponent = opponent_def(round)
  let mixed = round.to_int().reinterpret_as_uint() * 7919U
  let rng = @engine.Rng::new(seed ^ mixed)
  let cost_cap = enemy_cost_cap(round)
  let candidates = ai_candidates(opponent, cost_cap)
  let count = opponent.unit_count.max(1).min(7)
  let units : Array[OwnedUnit] = []
  let used_pos : Array[Int32] = []
  let used_ids : Array[Int32] = []
  let boss_round = opponent.kind == Boss
  let gold_budget = enemy_gold_budget(round)
  let mut gold_spent = 0
  let mut uid = 1000
  if boss_round {
    let pos = pick_enemy_position(rng, Mage, used_pos)
    used_pos.push(pos)
    units.push({ uid, unit_id: boss_def.id, star: 2, pos, items: [0, 1, 5], })
    used_ids.push(boss_def.id)
    gold_spent = gold_spent + unit_def(boss_def.id).cost
    uid = uid + 1
  }
  while units.length() < count {
    let index = units.length()
    let mut unit_id = -1
    if boss_round && index < 5 {
      // The boss lineup leans into Tianshi identities before filling.
      let tianshi_pool = [7, 12, 16, 27]
      for candidate in tianshi_pool {
        if !used_ids.contains(candidate) {
          unit_id = candidate
          break
        }
      }
    }
    if unit_id < 0 {
      let remaining = gold_budget - gold_spent
      let mut attempts = 0
      while unit_id < 0 && attempts < candidates.length() {
        let candidate = candidates[rng.int_range(0, candidates.length())]
        let duplicate_ok = !used_ids.contains(candidate) ||
          used_ids.length() >= candidates.length()
        if unit_def(candidate).cost <= remaining && duplicate_ok {
          unit_id = candidate
        }
        attempts = attempts + 1
      }
      if unit_id < 0 {
        let mut cheapest = -1
        let mut cheapest_cost = 999
        for candidate in candidates {
          let cost = unit_def(candidate).cost
          if cost <= remaining && cost < cheapest_cost {
            cheapest = candidate
            cheapest_cost = cost
          }
        }
        if cheapest >= 0 {
          unit_id = cheapest
        }
      }
    }
    if unit_id < 0 {
      // Afford a deterministic one-cost fill rather than reaching for an
      // unaffordable late-game unit.
      unit_id = unit_table[0].id
    }
    let def = unit_def(unit_id)
    gold_spent = gold_spent + def.cost
    let star = if def.id == boss_def.id {
      2
    } else if round >= 10 && index % 4 == 0 {
      2
    } else if round >= 8 && index % 5 == 0 {
      2
    } else {
      1
    }
    let items : Array[Int32] = []
    if boss_round && index <= 2 {
      items.push(rng.int_range(0, item_count()))
      if index == 0 {
        items.push(rng.int_range(0, item_count()))
        items.push(rng.int_range(0, item_count()))
      }
    } else if round >= 10 && index < 2 {
      items.push(rng.int_range(0, item_count()))
    } else if round >= 8 && index == 0 {
      items.push(rng.int_range(0, item_count()))
    } else if round >= 5 && index == 0 {
      items.push(rng.int_range(0, item_count()))
    }
    let pos = pick_enemy_position(rng, def.role, used_pos)
    used_pos.push(pos)
    used_ids.push(unit_id)
    units.push({ uid, unit_id, star, pos, items, })
    uid = uid + 1
  }
  units
}

///|
pub fn enemy_budget(round : Int32) -> Int32 {
  opponent_def(round).unit_count
}
