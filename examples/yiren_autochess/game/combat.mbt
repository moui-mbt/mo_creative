///|
pub const COMBAT_TICKS_PER_SECOND : Int32 = 30

///|
pub const COMBAT_MAX_TICKS : Int32 = 1350

///|
pub const HOME_ELEMENT_DAMAGE_BONUS : Double = 0.10

///|
pub const HOME_ELEMENT_ENERGY : Double = 10.0

///|
pub const BOARD_COLS : Int32 = 7

///|
pub const BOARD_ROWS : Int32 = 4

///|
pub const BOARD_CELLS : Int32 = 28

///|
#derive(Eq, Debug)
pub(all) enum CombatEventKind {
  Move
  Attack
  Skill
  Damage
  Heal
  Shield
  Stun
  Death
  Result
}

///|
#derive(Eq, Debug)
pub(all) struct CombatEvent {
  tick : Int32
  kind : CombatEventKind
  source_uid : Int32
  target_uid : Int32
  amount : Double
  text : String
}

///|
pub(all) struct CombatUnit {
  uid : Int32
  unit_id : Int32
  name : String
  glyph : String
  team : Int32
  star : Int32
  mut pos : Int32
  initiative : Int32
  mut hp : Double
  max_hp : Double
  mut ad : Double
  ap : Double
  armor : Double
  mr : Double
  attack_speed : Double
  range : Double
  crit : Double
  crit_damage : Double
  mut energy : Double
  mut shield : Double
  lifesteal : Double
  damage_reduction : Double
  low_hp_bonus : Double
  skill_damage_pct : Double
  mut half_hp_shield_pct : Double
  heal_after_cast : Double
  mut act_cooldown : Double
  mut alive : Bool
  mut death_tick : Int32
  mut stun_until : Int32
  mut slow_until : Int32
  mut burn_until : Int32
  mut burn_dps : Double
  mut burn_source_uid : Int32
  mut shield_triggered : Bool
  items : Array[Int32]
  mut damage_dealt : Double
  mut heal_dealt : Double
  mut kills : Int32
  mut last_target : Int32
  home_element : Bool
  mut casts : Int32
  first_cast_refund : Double
  kill_heal_pct : Double
  kill_bonus_pct : Double
  cheat_death : Bool
  mut cheat_death_used : Bool
  cheat_death_heal_pct : Double
  overheal_shield : Double
}

///|
pub(all) struct CombatSnapshot {
  tick : Int32
  seconds : Double
  time_limit_ticks : Int32
  player_alive : Int32
  enemy_alive : Int32
  winner : Int32
  player_damage : Double
  enemy_damage : Double
  mvp_uid : Int32
  seed : UInt32
  units : Array[CombatUnit]
  events : Array[CombatEvent]
}

///|
pub(all) struct CombatState {
  seed : UInt32
  rng : @engine.Rng
  round : Int32
  mut tick : Int32
  mut done : Bool
  mut winner : Int32
  mut player_damage : Double
  mut enemy_damage : Double
  mut mvp_uid : Int32
  units : Array[CombatUnit]
  events : Array[CombatEvent]
}

///|
fn safe_positive(value : Double, fallback : Double) -> Double {
  if value.is_nan() || value.is_inf() {
    fallback
  } else {
    value.max(0.0)
  }
}

///|
fn clamp_damage(value : Double) -> Double {
  if value.is_nan() || value.is_inf() {
    0.0
  } else {
    value.max(0.0).min(100000.0)
  }
}

///|
pub fn pos_row(pos : Int32) -> Int32 {
  pos / BOARD_COLS
}

///|
pub fn pos_col(pos : Int32) -> Int32 {
  pos % BOARD_COLS
}

///|
pub fn pos_valid(pos : Int32) -> Bool {
  pos >= 0 && pos < BOARD_CELLS
}

///|
fn offset_to_axial(pos : Int32) -> (Int32, Int32) {
  let row = pos_row(pos)
  let col = pos_col(pos)
  let q = col - (row - (row & 1)) / 2
  (q, row)
}

///|
pub fn hex_distance(left : Int32, right : Int32) -> Int32 {
  if left == right {
    return 0
  }
  let (q1, r1) = offset_to_axial(left)
  let (q2, r2) = offset_to_axial(right)
  let x1 = q1
  let z1 = r1
  let y1 = -x1 - z1
  let x2 = q2
  let z2 = r2
  let y2 = -x2 - z2
  (x1 - x2).abs().max((y1 - y2).abs()).max((z1 - z2).abs())
}

///|
pub fn hex_neighbors(pos : Int32) -> Array[Int32] {
  let row = pos_row(pos)
  let col = pos_col(pos)
  let odd = row % 2 == 1
  let deltas : Array[(Int32, Int32)] = if odd {
    [(-1, 0), (1, 0), (0, -1), (1, -1), (0, 1), (1, 1)]
  } else {
    [(-1, 0), (1, 0), (-1, -1), (0, -1), (-1, 1), (0, 1)]
  }
  let out : Array[Int32] = []
  for (dc, dr) in deltas {
    let next_col = col + dc
    let next_row = row + dr
    if next_col >= 0 &&
      next_col < BOARD_COLS &&
      next_row >= 0 &&
      next_row < BOARD_ROWS {
      out.push(next_row * BOARD_COLS + next_col)
    }
  }
  out
}

///|
fn unit_index(state : CombatState, uid : Int32) -> Int32 {
  for index in 0..<state.units.length() {
    if state.units[index].uid == uid {
      return index
    }
  }
  -1
}

///|
fn unit_at_pos(state : CombatState, pos : Int32) -> Int32 {
  for index in 0..<state.units.length() {
    let unit = state.units[index]
    if unit.alive && unit.pos == pos {
      return unit.uid
    }
  }
  -1
}

///|
fn alive_count(state : CombatState, team : Int32) -> Int32 {
  let mut count = 0
  for unit in state.units {
    if unit.alive && unit.team == team {
      count = count + 1
    }
  }
  count
}

///|
fn team_hp(state : CombatState, team : Int32) -> (Double, Double) {
  let mut current = 0.0
  let mut maximum = 0.0
  for unit in state.units {
    if unit.team == team {
      maximum = maximum + unit.max_hp
      if unit.alive {
        current = current + unit.hp.max(0.0)
      }
    }
  }
  (current, maximum)
}

///|
fn push_event(
  state : CombatState,
  kind : CombatEventKind,
  source_uid : Int32,
  target_uid : Int32,
  amount : Double,
  text : String,
) -> Unit {
  state.events.push({
    tick: state.tick,
    kind,
    source_uid,
    target_uid,
    amount,
    text,
  })
  while state.events.length() > 96 {
    ignore(state.events.remove(0))
  }
}

///|
fn nearest_enemy(state : CombatState, source_index : Int32) -> Int32 {
  let source = state.units[source_index]
  let mut best = -1
  let mut best_distance = 9999
  for unit in state.units {
    if !unit.alive || unit.team == source.team {
      continue
    }
    let distance = hex_distance(source.pos, unit.pos)
    if distance < best_distance ||
      (distance == best_distance && (best < 0 || unit.uid < best)) {
      best_distance = distance
      best = unit.uid
    }
  }
  best
}

///|
fn lowest_hp_enemy(state : CombatState, source_index : Int32) -> Int32 {
  let source = state.units[source_index]
  let mut best = -1
  let mut best_hp = 1.0e30
  for unit in state.units {
    if !unit.alive || unit.team == source.team {
      continue
    }
    if unit.hp < best_hp ||
      (unit.hp == best_hp && (best < 0 || unit.uid < best)) {
      best_hp = unit.hp
      best = unit.uid
    }
  }
  best
}

///|
fn front_enemy(state : CombatState, source_index : Int32) -> Int32 {
  let source = state.units[source_index]
  let mut best = -1
  let mut best_row = -1
  let mut best_distance = 9999
  for unit in state.units {
    if !unit.alive || unit.team == source.team {
      continue
    }
    let row = pos_row(unit.pos)
    let distance = hex_distance(source.pos, unit.pos)
    if row > best_row || (row == best_row && distance < best_distance) {
      best_row = row
      best_distance = distance
      best = unit.uid
    }
  }
  best
}

///|
fn choose_target(
  state : CombatState,
  source_index : Int32,
  target : TargetKind,
) -> Int32 {
  match target {
    Nearest => nearest_enemy(state, source_index)
    LowestHp => lowest_hp_enemy(state, source_index)
    Front => front_enemy(state, source_index)
    Self => state.units[source_index].uid
    Team => nearest_enemy(state, source_index)
  }
}

///|
fn heal_unit(
  state : CombatState,
  uid : Int32,
  amount : Double,
  source_uid : Int32,
) -> Double {
  let index = unit_index(state, uid)
  if index < 0 {
    return 0.0
  }
  let unit = state.units[index]
  if !unit.alive {
    return 0.0
  }
  let before = unit.hp
  let requested = amount.max(0.0)
  let next = (unit.hp + requested).min(unit.max_hp)
  state.units[index].hp = next
  let actual = (next - before).max(0.0)
  let source_index = unit_index(state, source_uid)
  if source_index >= 0 && actual > 0.0 {
    state.units[source_index].heal_dealt = state.units[source_index].heal_dealt +
      actual
  }
  if actual > 0.0 {
    push_event(state, Heal, source_uid, uid, actual, "回春")
  }
  let overheal = (requested - actual).max(0.0)
  if overheal > 0.0 && unit.overheal_shield > 0.0 {
    add_shield(state, uid, overheal * unit.overheal_shield, source_uid)
  }
  actual
}

///|
fn add_shield(
  state : CombatState,
  uid : Int32,
  amount : Double,
  source_uid : Int32,
) -> Unit {
  let index = unit_index(state, uid)
  if index < 0 {
    return
  }
  let unit = state.units[index]
  if !unit.alive {
    return
  }
  let cap = unit.max_hp * 2.0
  state.units[index].shield = (unit.shield + amount.max(0.0)).min(cap)
  push_event(state, Shield, source_uid, uid, amount, "护盾")
}

///|
fn apply_burn(
  state : CombatState,
  uid : Int32,
  source_uid : Int32,
  duration_ticks : Int32,
  dps : Double,
) -> Unit {
  let index = unit_index(state, uid)
  if index < 0 {
    return
  }
  if state.units[index].alive {
    state.units[index].burn_until = state.tick + duration_ticks.max(1)
    state.units[index].burn_dps = dps.max(0.0)
    state.units[index].burn_source_uid = source_uid
  }
}

///|
fn apply_stun(
  state : CombatState,
  uid : Int32,
  ticks : Int32,
  source_uid : Int32,
) -> Unit {
  let index = unit_index(state, uid)
  if index < 0 {
    return
  }
  if state.units[index].alive {
    state.units[index].stun_until = state.units[index].stun_until.max(
      state.tick + ticks.max(1),
    )
    push_event(state, Stun, source_uid, uid, ticks.to_double(), "定身")
  }
}

///|
fn apply_slow(
  state : CombatState,
  uid : Int32,
  ticks : Int32,
  source_uid : Int32,
) -> Unit {
  let index = unit_index(state, uid)
  if index < 0 {
    return
  }
  if state.units[index].alive {
    state.units[index].slow_until = state.units[index].slow_until.max(
      state.tick + ticks.max(1),
    )
    push_event(state, Stun, source_uid, uid, ticks.to_double(), "迟滞")
  }
}

///|
fn mark_dead(state : CombatState, uid : Int32, source_uid : Int32) -> Unit {
  let index = unit_index(state, uid)
  if index < 0 {
    return
  }
  if !state.units[index].alive {
    return
  }
  state.units[index].alive = false
  state.units[index].hp = 0.0
  state.units[index].death_tick = state.tick
  state.units[index].shield = 0.0
  state.units[index].energy = 0.0
  let source_index = unit_index(state, source_uid)
  if source_index >= 0 {
    state.units[source_index].kills = state.units[source_index].kills + 1
    let source = state.units[source_index]
    if source.alive && source.kill_bonus_pct > 0.0 {
      state.units[source_index].ad = source.ad * (1.0 + source.kill_bonus_pct)
      if source.kill_heal_pct > 0.0 {
        ignore(
          heal_unit(
            state,
            source_uid,
            source.max_hp * source.kill_heal_pct,
            source_uid,
          ),
        )
      }
      push_event(state, Heal, source_uid, source_uid, 0.0, "拘灵遣将")
    }
  }
  push_event(state, Death, source_uid, uid, 0.0, state.units[index].name)
}

///|
fn resolve_lethal(
  state : CombatState,
  target_index : Int32,
  source_uid : Int32,
) -> Unit {
  let target = state.units[target_index]
  if target.alive &&
    target.cheat_death &&
    !target.cheat_death_used &&
    target.cheat_death_heal_pct > 0.0 {
    state.units[target_index].cheat_death_used = true
    state.units[target_index].hp = target.max_hp * target.cheat_death_heal_pct
    state.units[target_index].burn_until = 0
    state.units[target_index].burn_dps = 0.0
    push_event(state, Heal, target.uid, target.uid, 0.0, "双全手·改命")
  } else {
    mark_dead(state, target.uid, source_uid)
  }
}

///|
pub fn damage_unit(
  state : CombatState,
  source_uid : Int32,
  target_uid : Int32,
  amount : Double,
  physical : Bool,
  can_crit : Bool,
) -> Double {
  let source_index = unit_index(state, source_uid)
  let target_index = unit_index(state, target_uid)
  if source_index < 0 || target_index < 0 {
    return 0.0
  }
  if !state.units[source_index].alive || !state.units[target_index].alive {
    return 0.0
  }
  let source = state.units[source_index]
  let target = state.units[target_index]
  let mut raw = clamp_damage(amount)
  if can_crit && source.crit > 0.0 && state.rng.chance(source.crit.min(1.0)) {
    raw = raw * source.crit_damage.max(1.0)
    push_event(state, Damage, source_uid, target_uid, -1.0, "暴击")
  }
  if source.low_hp_bonus > 0.0 && target.hp / target.max_hp < 0.35 {
    raw = raw * (1.0 + source.low_hp_bonus)
  }
  let armor_factor = if physical {
    100.0 / (100.0 + target.armor.max(0.0))
  } else {
    100.0 / (100.0 + target.mr.max(0.0))
  }
  raw = raw * armor_factor * (1.0 - target.damage_reduction.min(0.8))
  raw = clamp_damage(raw)
  if raw <= 0.0 {
    return 0.0
  }
  let mut absorbed = 0.0
  if state.units[target_index].shield > 0.0 {
    absorbed = raw.min(state.units[target_index].shield)
    state.units[target_index].shield = state.units[target_index].shield -
      absorbed
    push_event(state, Shield, source_uid, target_uid, absorbed, "护盾吸收")
  }
  let actual = (raw - absorbed).max(0.0)
  state.units[target_index].hp = (state.units[target_index].hp - actual).max(
    0.0,
  )
  state.units[target_index].energy = (state.units[target_index].energy + 5.0).min(
    100.0,
  )
  state.units[source_index].damage_dealt = state.units[source_index].damage_dealt +
    actual
  if source.team == 0 {
    state.player_damage = state.player_damage + actual
  } else {
    state.enemy_damage = state.enemy_damage + actual
  }
  if state.units[target_index].half_hp_shield_pct > 0.0 &&
    !state.units[target_index].shield_triggered &&
    state.units[target_index].hp / target.max_hp <= 0.5 {
    state.units[target_index].shield_triggered = true
    add_shield(
      state,
      target_uid,
      target.max_hp * state.units[target_index].half_hp_shield_pct,
      target_uid,
    )
  }
  push_event(state, Damage, source_uid, target_uid, actual, "伤害")
  if source.lifesteal > 0.0 {
    let healed = actual * source.lifesteal
    if healed > 0.0 {
      ignore(heal_unit(state, source_uid, healed, source_uid))
      push_event(state, Heal, source_uid, source_uid, healed, "吸血")
    }
  }
  if state.units[target_index].hp <= 0.0 {
    resolve_lethal(state, target_index, source_uid)
  }
  actual
}

///|
fn targets_in_radius(
  state : CombatState,
  center : Int32,
  team : Int32,
  radius : Double,
) -> Array[Int32] {
  let out : Array[Int32] = []
  let radius_tiles = radius.max(0.0).ceil().to_int() + 1
  for unit in state.units {
    if unit.alive &&
      unit.team != team &&
      hex_distance(center, unit.pos) <= radius_tiles {
      out.push(unit.uid)
    }
  }
  out
}

///|
fn allies_in_radius(
  state : CombatState,
  center : Int32,
  team : Int32,
  radius : Double,
) -> Array[Int32] {
  let out : Array[Int32] = []
  let radius_tiles = radius.max(0.0).ceil().to_int() + 1
  for unit in state.units {
    if unit.alive &&
      unit.team == team &&
      hex_distance(center, unit.pos) <= radius_tiles {
      out.push(unit.uid)
    }
  }
  out
}

///|
fn move_cell_toward(
  state : CombatState,
  index : Int32,
  target_pos : Int32,
) -> Bool {
  let unit = state.units[index]
  let candidates = hex_neighbors(unit.pos)
  let mut best_pos = -1
  let mut best_distance = hex_distance(unit.pos, target_pos)
  for candidate in candidates {
    if unit_at_pos(state, candidate) >= 0 {
      continue
    }
    let distance = hex_distance(candidate, target_pos)
    if distance < best_distance {
      best_distance = distance
      best_pos = candidate
    }
  }
  if best_pos >= 0 {
    let from = state.units[index].pos
    state.units[index].pos = best_pos
    push_event(
      state,
      Move,
      unit.uid,
      -1,
      from.to_double(),
      best_pos.to_string(),
    )
    true
  } else {
    false
  }
}

///|
fn cast_ability(state : CombatState, index : Int32) -> Unit {
  let unit = state.units[index]
  let def = unit_def(unit.unit_id)
  let target_uid = choose_target(state, index, def.target)
  let source_uid = unit.uid
  push_event(
    state,
    Skill,
    source_uid,
    target_uid,
    def.skill_power,
    def.name + "·" + def.ability_text,
  )
  let skill_power = safe_positive(def.skill_power + unit.ap * 0.55, 1.0) *
    (1.0 + unit.skill_damage_pct)
  match def.ability {
    Bolt =>
      if target_uid >= 0 {
        ignore(
          damage_unit(state, source_uid, target_uid, skill_power, false, false),
        )
      }
    Blast =>
      if target_uid >= 0 {
        let target_pos = state.units[unit_index(state, target_uid)].pos
        for
          uid in targets_in_radius(
            state,
            target_pos,
            unit.team,
            def.skill_radius,
          ) {
          ignore(damage_unit(state, source_uid, uid, skill_power, false, false))
          apply_burn(state, uid, source_uid, 90, skill_power * 0.08)
        }
      }
    Dash =>
      if target_uid >= 0 {
        let target_index = unit_index(state, target_uid)
        let target_pos = state.units[target_index].pos
        if hex_distance(unit.pos, target_pos) > unit.range.ceil().to_int() {
          ignore(move_cell_toward(state, index, target_pos))
        }
        ignore(
          damage_unit(
            state,
            source_uid,
            target_uid,
            unit.ad * 0.95 + skill_power * 0.35,
            true,
            true,
          ),
        )
      }
    Barrier =>
      for
        uid in allies_in_radius(
          state,
          unit.pos,
          unit.team,
          def.skill_radius.max(1.0),
        ) {
        add_shield(state, uid, skill_power, source_uid)
      }
    Heal => {
      let allies : Array[Int32] = []
      for candidate in state.units {
        if candidate.alive && candidate.team == unit.team {
          allies.push(candidate.uid)
        }
      }
      let mut lowest = -1
      let mut lowest_ratio = 2.0
      for uid in allies {
        let target = state.units[unit_index(state, uid)]
        let ratio = target.hp / target.max_hp
        if ratio < lowest_ratio ||
          (ratio == lowest_ratio && (lowest < 0 || uid < lowest)) {
          lowest_ratio = ratio
          lowest = uid
        }
      }
      if lowest >= 0 {
        ignore(heal_unit(state, lowest, skill_power, source_uid))
      }
    }
    Beam =>
      if target_uid >= 0 {
        let target_index = unit_index(state, target_uid)
        let target_pos = state.units[target_index].pos
        let target_row = pos_row(target_pos)
        for candidate in state.units {
          if candidate.alive &&
            candidate.team != unit.team &&
            pos_row(candidate.pos) == target_row {
            ignore(
              damage_unit(
                state,
                source_uid,
                candidate.uid,
                unit.ad * 0.75 + skill_power * 0.30,
                true,
                true,
              ),
            )
          }
        }
      }
    Control =>
      if target_uid >= 0 {
        let target_index = unit_index(state, target_uid)
        let target_pos = state.units[target_index].pos
        for
          uid in targets_in_radius(
            state,
            target_pos,
            unit.team,
            def.skill_radius,
          ) {
          ignore(damage_unit(state, source_uid, uid, skill_power, false, false))
          apply_stun(state, uid, def.skill_duration.to_int(), source_uid)
          apply_slow(state, uid, def.skill_duration.to_int() * 2, source_uid)
        }
      }
    Execute =>
      if target_uid >= 0 {
        let target_index = unit_index(state, target_uid)
        let target_pos = state.units[target_index].pos
        if hex_distance(unit.pos, target_pos) > unit.range.ceil().to_int() {
          ignore(move_cell_toward(state, index, target_pos))
        }
        let target = state.units[unit_index(state, target_uid)]
        let missing = 1.0 - target.hp / target.max_hp
        let mut amount = unit.ad * 1.35 +
          skill_power * 0.35 +
          missing * unit.ad * 0.85
        if target.hp / target.max_hp < 0.35 {
          amount = amount * 1.30
        }
        ignore(damage_unit(state, source_uid, target_uid, amount, true, true))
      }
    Storm =>
      if target_uid >= 0 {
        let target_index = unit_index(state, target_uid)
        let center = state.units[target_index].pos
        for uid in targets_in_radius(state, center, unit.team, def.skill_radius) {
          ignore(damage_unit(state, source_uid, uid, skill_power, false, false))
        }
      }
    TeamWard =>
      for uid in allies_in_radius(state, unit.pos, unit.team, 7.0) {
        add_shield(state, uid, skill_power, source_uid)
      }
  }
  let source_index = unit_index(state, source_uid)
  if source_index >= 0 && state.units[source_index].alive {
    state.units[source_index].energy = 0.0
    if state.units[source_index].first_cast_refund > 0.0 &&
      state.units[source_index].casts == 0 {
      state.units[source_index].energy = state.units[source_index].first_cast_refund.min(
        100.0,
      )
      push_event(
        state,
        Heal,
        source_uid,
        source_uid,
        0.0,
        "炁体源流·回炁",
      )
    }
    state.units[source_index].casts = state.units[source_index].casts + 1
    if state.units[source_index].heal_after_cast > 0.0 {
      let amount = state.units[source_index].max_hp *
        state.units[source_index].heal_after_cast
      ignore(heal_unit(state, source_uid, amount, source_uid))
    }
  }
}

///|
fn act_unit(state : CombatState, index : Int32) -> Unit {
  let unit = state.units[index]
  if !unit.alive {
    return
  }
  if state.tick < unit.stun_until {
    return
  }
  if unit.energy >= 100.0 {
    cast_ability(state, index)
    let cooldown = 30.0 / unit.attack_speed.max(0.2)
    state.units[index].act_cooldown = cooldown
    if state.tick < state.units[index].slow_until {
      state.units[index].act_cooldown = cooldown * 1.35
    }
    return
  }
  let target_uid = nearest_enemy(state, index)
  if target_uid < 0 {
    return
  }
  let target_index = unit_index(state, target_uid)
  let target_pos = state.units[target_index].pos
  let distance = hex_distance(unit.pos, target_pos)
  if distance <= unit.range.ceil().to_int() {
    state.units[index].last_target = target_uid
    push_event(state, Attack, unit.uid, target_uid, 0.0, "普攻")
    ignore(damage_unit(state, unit.uid, target_uid, unit.ad, true, true))
    state.units[index].energy = (state.units[index].energy + 10.0).min(100.0)
  } else if !move_cell_toward(state, index, target_pos) {
    state.units[index].last_target = target_uid
  }
  let cooldown = 30.0 / unit.attack_speed.max(0.2)
  state.units[index].act_cooldown = cooldown
  if state.tick < state.units[index].slow_until {
    state.units[index].act_cooldown = cooldown * 1.35
  }
}

///|
fn process_burn(state : CombatState) -> Unit {
  for index in 0..<state.units.length() {
    let unit = state.units[index]
    if unit.alive && state.tick < unit.burn_until && unit.burn_dps > 0.0 {
      let amount = unit.burn_dps / COMBAT_TICKS_PER_SECOND.to_double()
      if amount > 0.0 {
        // Burn is resolved directly so it cannot re-trigger lifesteal, while
        // still crediting the original caster for damage and kills.
        let actual = clamp_damage(
          amount *
          100.0 /
          (100.0 + unit.mr.max(0.0)) *
          (1.0 - unit.damage_reduction.min(0.8)),
        )
        state.units[index].hp = (unit.hp - actual).max(0.0)
        state.units[index].energy = (unit.energy + 5.0).min(100.0)
        let source_index = unit_index(state, unit.burn_source_uid)
        if source_index >= 0 {
          state.units[source_index].damage_dealt = state.units[source_index].damage_dealt +
            actual
          if state.units[source_index].team == 0 {
            state.player_damage = state.player_damage + actual
          } else {
            state.enemy_damage = state.enemy_damage + actual
          }
        }
        push_event(
          state,
          Damage,
          unit.burn_source_uid,
          unit.uid,
          actual,
          "灼烧",
        )
        if state.units[index].hp <= 0.0 {
          resolve_lethal(state, index, unit.burn_source_uid)
        }
      }
    }
  }
}

///|
fn check_end(state : CombatState) -> Unit {
  if state.done {
    return
  }
  let player = alive_count(state, 0)
  let enemy = alive_count(state, 1)
  if player == 0 && enemy == 0 {
    state.done = true
    state.winner = 0
    push_event(state, Result, -1, -1, 0.0, "同归于尽")
    return
  }
  if enemy == 0 {
    state.done = true
    state.winner = 1
    push_event(state, Result, -1, -1, 0.0, "胜")
    return
  }
  if player == 0 {
    state.done = true
    state.winner = 2
    push_event(state, Result, -1, -1, 0.0, "败")
    return
  }
  if state.tick >= COMBAT_MAX_TICKS {
    let (player_hp, player_max) = team_hp(state, 0)
    let (enemy_hp, enemy_max) = team_hp(state, 1)
    let player_ratio = if player_max > 0.0 {
      player_hp / player_max
    } else {
      0.0
    }
    let enemy_ratio = if enemy_max > 0.0 { enemy_hp / enemy_max } else { 0.0 }
    state.done = true
    if player_ratio > enemy_ratio + 0.0001 {
      state.winner = 1
    } else if (player_ratio - enemy_ratio).abs() <= 0.0001 {
      state.winner = 0
    } else {
      state.winner = 2
    }
    push_event(
      state,
      Result,
      -1,
      -1,
      player_ratio - enemy_ratio,
      "时限判定",
    )
  }
}

///|
fn update_mvp(state : CombatState) -> Unit {
  let mut best = -1
  let mut best_damage = -1.0
  for unit in state.units {
    if unit.damage_dealt > best_damage ||
      (unit.damage_dealt == best_damage && (best < 0 || unit.uid < best)) {
      best_damage = unit.damage_dealt
      best = unit.uid
    }
  }
  state.mvp_uid = best
}

///|
pub fn step_combat_state(state : CombatState) -> Unit {
  if state.done {
    return
  }
  state.tick = state.tick + 1
  process_burn(state)
  for index in 0..<state.units.length() {
    if state.done {
      break
    }
    let unit = state.units[index]
    if !unit.alive {
      continue
    }
    state.units[index].act_cooldown = state.units[index].act_cooldown - 1.0
    if state.units[index].act_cooldown <= 0.0 {
      act_unit(state, index)
    }
    check_end(state)
  }
  check_end(state)
  if state.done {
    update_mvp(state)
  }
}

///|
pub fn CombatState::snapshot(self : CombatState) -> CombatSnapshot {
  {
    tick: self.tick,
    seconds: self.tick.to_double() / COMBAT_TICKS_PER_SECOND.to_double(),
    time_limit_ticks: COMBAT_MAX_TICKS,
    player_alive: alive_count(self, 0),
    enemy_alive: alive_count(self, 1),
    winner: if self.done {
      self.winner
    } else {
      -1
    },
    player_damage: self.player_damage,
    enemy_damage: self.enemy_damage,
    mvp_uid: self.mvp_uid,
    seed: self.seed,
    units: self.units.copy(),
    events: self.events.copy(),
  }
}

///|
pub fn CombatState::winner_label(self : CombatState) -> String {
  if !self.done {
    "战斗中"
  } else {
    match self.winner {
      1 => "胜利"
      2 => "失败"
      _ => "平局"
    }
  }
}

///|
pub fn CombatState::mvp_name(self : CombatState) -> String {
  let preferred_team = if self.done && self.winner == 1 {
    0
  } else if self.done && self.winner == 2 {
    1
  } else {
    -1
  }
  let mut best_name = "—"
  let mut best_damage = -1.0
  for unit in self.units {
    if preferred_team >= 0 && unit.team != preferred_team {
      continue
    }
    if unit.uid == self.mvp_uid || unit.damage_dealt > best_damage {
      best_name = unit.name
      best_damage = unit.damage_dealt
    }
  }
  best_name
}

///|
priv struct ItemMods {
  attack_pct : Double
  ap_pct : Double
  armor : Double
  speed_pct : Double
  energy : Double
  heal_after_cast : Double
  crit_bonus : Double
  crit_damage_bonus : Double
  lifesteal : Double
  shield_pct : Double
}

///|
fn item_mods(unit : OwnedUnit, power : Double) -> ItemMods {
  let mut attack_pct = 0.0
  let mut ap_pct = 0.0
  let mut armor = 0.0
  let mut speed_pct = 0.0
  let mut energy = 0.0
  let mut heal_after_cast = 0.0
  let mut crit_bonus = 0.0
  let mut crit_damage_bonus = 0.0
  let mut lifesteal = 0.0
  let mut shield_pct = 0.0
  for item_id in unit.items {
    let def = item_def(item_id)
    match def.kind {
      AttackPct => attack_pct = attack_pct + def.value * power
      ApPct => ap_pct = ap_pct + def.value * power
      ArmorFlat => armor = armor + def.value * power
      SpeedPct => speed_pct = speed_pct + def.value * power
      HealAfterCast => heal_after_cast = heal_after_cast + def.value * power
      EnergyFlat => energy = energy + def.value * power
      CritChance => crit_bonus = crit_bonus + def.value * power
      CritDamage => crit_damage_bonus = crit_damage_bonus + def.value * power
      Lifesteal => lifesteal = lifesteal + def.value * power
      StartShield => shield_pct = shield_pct + def.value * power
      Emblem => ()
    }
  }
  {
    attack_pct,
    ap_pct,
    armor,
    speed_pct,
    energy,
    heal_after_cast,
    crit_bonus,
    crit_damage_bonus,
    lifesteal,
    shield_pct,
  }
}

///|
priv struct AugmentMods {
  mut hp_pct : Double
  mut energy : Double
  mut damage_pct : Double
  mut speed_pct : Double
  mut shield_pct : Double
  mut crit_bonus : Double
  mut crit_damage_bonus : Double
  mut lifesteal : Double
  mut first_cast_refund : Double
  mut kill_heal_pct : Double
  mut kill_bonus_pct : Double
  mut force_home : Bool
  mut cheat_death : Bool
  mut cheat_death_heal_pct : Double
  mut item_power : Double
  mut overheal_shield : Double
  mut enemy_start_energy_penalty : Double
}

///|
fn empty_augment_mods() -> AugmentMods {
  {
    hp_pct: 0.0,
    energy: 0.0,
    damage_pct: 0.0,
    speed_pct: 0.0,
    shield_pct: 0.0,
    crit_bonus: 0.0,
    crit_damage_bonus: 0.0,
    lifesteal: 0.0,
    first_cast_refund: 0.0,
    kill_heal_pct: 0.0,
    kill_bonus_pct: 0.0,
    force_home: false,
    cheat_death: false,
    cheat_death_heal_pct: 0.0,
    item_power: 0.0,
    overheal_shield: 0.0,
    enemy_start_energy_penalty: 0.0,
  }
}

///|
fn make_combat_unit(
  owned : OwnedUnit,
  team : Int32,
  uid : Int32,
  mods : CombatMods,
  augment : AugmentMods,
  enemy_scale : Double,
  start_energy_penalty : Double,
) -> CombatUnit {
  let def = unit_def(owned.unit_id)
  let star_multiplier = match owned.star {
    2 => 2.0
    3 => 3.6
    _ => 1.0
  }
  let item = item_mods(owned, 1.0 + augment.item_power)
  let on_home = augment.force_home ||
    (owned.pos >= 0 && unit_on_home_cell(owned.unit_id, owned.pos))
  let home_multiplier = if on_home {
    1.0 + HOME_ELEMENT_DAMAGE_BONUS
  } else {
    1.0
  }
  let home_energy = if on_home { HOME_ELEMENT_ENERGY } else { 0.0 }
  let max_hp = safe_positive(
    def.hp *
    star_multiplier *
    (1.0 + mods.hp_pct + augment.hp_pct) *
    enemy_scale,
    1.0,
  )
  let ad = safe_positive(
    def.ad *
    star_multiplier *
    (1.0 + mods.attack_pct + item.attack_pct + augment.damage_pct) *
    home_multiplier *
    enemy_scale,
    1.0,
  )
  let ap = safe_positive(
    def.ap *
    star_multiplier *
    (1.0 + mods.ap_pct + item.ap_pct) *
    home_multiplier *
    enemy_scale,
    0.0,
  )
  let attack_speed = safe_positive(
    def.attack_speed *
    (1.0 + mods.attack_speed_pct + item.speed_pct + augment.speed_pct),
    0.1,
  )
  let mut start_energy = (def.start_energy +
    mods.start_energy +
    item.energy +
    augment.energy +
    home_energy)
    .min(100.0)
    .max(0.0)
  start_energy = (start_energy - start_energy_penalty).max(0.0)
  let shield = max_hp * (mods.shield_pct + item.shield_pct + augment.shield_pct)
  {
    uid,
    unit_id: owned.unit_id,
    name: def.name,
    glyph: def.glyph,
    team,
    star: owned.star,
    pos: owned.pos,
    initiative: owned.pos,
    hp: max_hp,
    max_hp,
    ad,
    ap,
    armor: def.armor + mods.armor_flat + item.armor,
    mr: def.mr + mods.mr_flat + item.armor * 0.5,
    attack_speed,
    range: def.range,
    crit: def.crit + mods.crit_bonus + item.crit_bonus + augment.crit_bonus,
    crit_damage: def.crit_damage +
    mods.crit_damage_bonus +
    item.crit_damage_bonus +
    augment.crit_damage_bonus,
    energy: start_energy,
    shield,
    lifesteal: mods.lifesteal + item.lifesteal + augment.lifesteal,
    damage_reduction: mods.damage_reduction,
    low_hp_bonus: mods.low_hp_damage_bonus,
    skill_damage_pct: mods.skill_damage_pct,
    half_hp_shield_pct: mods.half_hp_shield_pct,
    heal_after_cast: item.heal_after_cast,
    act_cooldown: (30.0 / attack_speed).max(8.0) + (owned.pos % 4).to_double(),
    alive: true,
    death_tick: 0,
    stun_until: 0,
    slow_until: 0,
    burn_until: 0,
    burn_dps: 0.0,
    burn_source_uid: -1,
    shield_triggered: false,
    items: owned.items.copy(),
    damage_dealt: 0.0,
    heal_dealt: 0.0,
    kills: 0,
    last_target: -1,
    home_element: on_home,
    casts: 0,
    first_cast_refund: if team == 0 {
      augment.first_cast_refund
    } else {
      0.0
    },
    kill_heal_pct: if team == 0 {
      augment.kill_heal_pct
    } else {
      0.0
    },
    kill_bonus_pct: if team == 0 {
      augment.kill_bonus_pct
    } else {
      0.0
    },
    cheat_death: team == 0 && augment.cheat_death,
    cheat_death_used: false,
    cheat_death_heal_pct: if team == 0 {
      augment.cheat_death_heal_pct
    } else {
      0.0
    },
    overheal_shield: if team == 0 {
      augment.overheal_shield
    } else {
      0.0
    },
  }
}

///|
fn compare_units(left : CombatUnit, right : CombatUnit) -> Bool {
  if left.initiative != right.initiative {
    left.initiative < right.initiative
  } else if left.team != right.team {
    left.team < right.team
  } else {
    left.uid < right.uid
  }
}

///|
fn stable_sort_units(units : Array[CombatUnit]) -> Unit {
  for index in 1..<units.length() {
    let current = units[index]
    let mut cursor = index - 1
    while cursor >= 0 && compare_units(current, units[cursor]) {
      units[cursor + 1] = units[cursor]
      cursor = cursor - 1
    }
    units[cursor + 1] = current
  }
}

///|
fn augment_mods_for(run : YirenRun) -> AugmentMods {
  let mods = empty_augment_mods()
  for augment in run.augments {
    let def = augment_def(augment)
    match def.kind {
      HpPct => mods.hp_pct = mods.hp_pct + def.value
      EnergyFlat => mods.energy = mods.energy + def.value
      DamagePct => mods.damage_pct = mods.damage_pct + def.value
      SpeedPct => mods.speed_pct = mods.speed_pct + def.value
      ShieldPct => mods.shield_pct = mods.shield_pct + def.value
      CritBonus => mods.crit_bonus = mods.crit_bonus + def.value
      CritDamageBonus =>
        mods.crit_damage_bonus = mods.crit_damage_bonus + def.value
      Lifesteal => mods.lifesteal = mods.lifesteal + def.value
      QiOrigin => mods.first_cast_refund = mods.first_cast_refund + def.value
      SpiritCommand =>
        if mods.kill_bonus_pct == 0.0 {
          mods.kill_heal_pct = 0.15
          mods.kill_bonus_pct = 0.08
        }
      WindRearGate => mods.force_home = true
      DualHands =>
        if !mods.cheat_death {
          mods.cheat_death = true
          mods.cheat_death_heal_pct = def.value
        }
      DivineMachine => mods.item_power = mods.item_power + def.value
      SixStorehouse =>
        if mods.overheal_shield == 0.0 {
          mods.lifesteal = mods.lifesteal + 0.15
          mods.overheal_shield = 1.0
        }
      GreatLuoObservation =>
        mods.enemy_start_energy_penalty = mods.enemy_start_energy_penalty +
          def.value
      TongtianTalisman => ()
      _ => ()
    }
  }
  mods
}

///|
pub fn create_combat(
  run : YirenRun,
  player_units : Array[OwnedUnit],
  enemy_units : Array[OwnedUnit],
  round : Int32,
  seed : UInt32,
) -> CombatState {
  let player_mods = combat_mods(player_units)
  let enemy_mods = combat_mods(enemy_units)
  let augment_mods = augment_mods_for(run)
  let units : Array[CombatUnit] = []
  let mut uid = 1
  for owned in player_units {
    if owned.pos >= 0 {
      units.push(
        make_combat_unit(owned, 0, uid, player_mods, augment_mods, 1.0, 0.0),
      )
      uid = uid + 1
    }
  }
  let enemy_scale = (1.0 + round.to_double() * 0.012) *
    difficulty_enemy_scale(run.difficulty)
  let enemy_augment = empty_augment_mods()
  for owned in enemy_units {
    if owned.pos >= 0 {
      units.push(
        make_combat_unit(
          owned,
          1,
          uid,
          enemy_mods,
          enemy_augment,
          enemy_scale,
          augment_mods.enemy_start_energy_penalty,
        ),
      )
      uid = uid + 1
    }
  }
  stable_sort_units(units)
  {
    seed,
    rng: @engine.Rng::new(seed),
    round,
    tick: 0,
    done: false,
    winner: -1,
    player_damage: 0.0,
    enemy_damage: 0.0,
    mvp_uid: -1,
    units,
    events: [],
  }
}

///|
pub fn time_stop_move(
  state : CombatState,
  source_pos : Int32,
  target_pos : Int32,
) -> Bool {
  if state.done || !pos_valid(source_pos) || !pos_valid(target_pos) {
    return false
  }
  if pos_row(source_pos) < 2 || pos_row(target_pos) < 2 {
    return false
  }
  if source_pos == target_pos {
    return false
  }
  let source_uid = unit_at_pos(state, source_pos)
  if source_uid < 0 {
    return false
  }
  let source_index = unit_index(state, source_uid)
  if source_index < 0 || state.units[source_index].team != 0 {
    return false
  }
  let target_uid = unit_at_pos(state, target_pos)
  if target_uid >= 0 {
    let target_index = unit_index(state, target_uid)
    if target_index < 0 || state.units[target_index].team != 0 {
      return false
    }
    let source_old = state.units[source_index].pos
    state.units[source_index].pos = target_pos
    state.units[target_index].pos = source_old
    push_event(
      state,
      Move,
      source_uid,
      target_uid,
      source_old.to_double(),
      "奇门换位",
    )
  } else {
    let old = state.units[source_index].pos
    state.units[source_index].pos = target_pos
    push_event(state, Move, source_uid, -1, old.to_double(), "奇门移步")
  }
  true
}
