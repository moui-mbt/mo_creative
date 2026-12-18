///|
#derive(Eq, Debug)
pub(all) struct SynergyStatus {
  label : String
  faction : Bool
  count : Int32
  tier : Int32
  next_count : Int32
  max_tier : Int32
  effects : Array[String]
}

///|
#derive(Eq, Debug)
pub(all) struct CombatMods {
  mut hp_pct : Double
  mut armor_flat : Double
  mut mr_flat : Double
  mut attack_pct : Double
  mut ap_pct : Double
  mut attack_speed_pct : Double
  mut crit_bonus : Double
  mut crit_damage_bonus : Double
  mut damage_pct : Double
  mut skill_damage_pct : Double
  mut shield_pct : Double
  mut start_energy : Double
  mut lifesteal : Double
  mut damage_reduction : Double
  mut low_hp_damage_bonus : Double
  mut gold_per_round : Int32
  mut half_hp_shield_pct : Double
}

///|
pub fn empty_mods() -> CombatMods {
  {
    hp_pct: 0.0,
    armor_flat: 0.0,
    mr_flat: 0.0,
    attack_pct: 0.0,
    ap_pct: 0.0,
    attack_speed_pct: 0.0,
    crit_bonus: 0.0,
    crit_damage_bonus: 0.0,
    damage_pct: 0.0,
    skill_damage_pct: 0.0,
    shield_pct: 0.0,
    start_energy: 0.0,
    lifesteal: 0.0,
    damage_reduction: 0.0,
    low_hp_damage_bonus: 0.0,
    gold_per_round: 0,
    half_hp_shield_pct: 0.0,
  }
}

///|
fn unique_unit_ids(units : Array[OwnedUnit]) -> Array[Int32] {
  let ids : Array[Int32] = []
  for unit in units {
    if !ids.contains(unit.unit_id) {
      ids.push(unit.unit_id)
    }
  }
  ids
}

///|
fn unit_counts_as_faction(unit : OwnedUnit, faction : Faction) -> Bool {
  let mut result = unit_def(unit.unit_id).faction == faction
  for item_id in unit.items {
    if !result {
      match item_emblem_faction(item_id) {
        Some(emblem) => result = emblem == faction
        None => ()
      }
    }
  }
  result
}

///|
pub fn faction_count(units : Array[OwnedUnit], faction : Faction) -> Int32 {
  let counted : Array[Int32] = []
  for unit in units {
    if unit_counts_as_faction(unit, faction) && !counted.contains(unit.unit_id) {
      counted.push(unit.unit_id)
    }
  }
  counted.length()
}

///|
pub fn role_count(units : Array[OwnedUnit], role : Role) -> Int32 {
  let mut count = 0
  for id in unique_unit_ids(units) {
    if unit_def(id).role == role {
      count = count + 1
    }
  }
  count
}

///|
fn faction_tier(count : Int32, faction : Faction) -> Int32 {
  if faction == Wuhou {
    if count >= 3 {
      3
    } else if count >= 2 {
      2
    } else {
      0
    }
  } else if count >= 4 {
    4
  } else if count >= 3 {
    3
  } else if count >= 2 {
    2
  } else {
    0
  }
}

///|
fn role_tier(count : Int32) -> Int32 {
  if count >= 3 {
    3
  } else if count >= 2 {
    2
  } else {
    0
  }
}

///|
fn faction_effects(faction : Faction, tier : Int32) -> Array[String] {
  let out : Array[String] = []
  match faction {
    Nadutong =>
      if tier >= 2 {
        out.push(
          if tier >= 4 {
            "护盾 25% · 起始能量 20 · 每回合 +1 炁币"
          } else if tier == 3 {
            "护盾 20% · 起始能量 20"
          } else {
            "开局护盾 10% 最大生命"
          },
        )
      }
    Quanxing =>
      if tier >= 2 {
        out.push(
          if tier >= 4 {
            "攻速 +40% · 吸血 25% · 残血 +20% 伤害"
          } else if tier == 3 {
            "攻速 +30% · 吸血 20%"
          } else {
            "攻速 +15% · 吸血 10%"
          },
        )
      }
    Tianshi =>
      if tier >= 2 {
        out.push(
          if tier >= 4 {
            "护甲/魔抗 +50 · 技能伤害 +15%"
          } else if tier == 3 {
            "护甲/魔抗 +50"
          } else {
            "护甲/魔抗 +25"
          },
        )
      }
    Wuhou =>
      if tier >= 2 {
        out.push(
          if tier >= 3 {
            "起始能量 +40 · 法强 +30%"
          } else {
            "起始能量 +20 · 法强 +15%"
          },
        )
      }
    Tianxiahui =>
      if tier >= 2 {
        out.push(
          if tier >= 4 {
            "减伤 16% · 半血时获得 20% 生命护盾"
          } else if tier == 3 {
            "减伤 16%"
          } else {
            "减伤 8%"
          },
        )
      }
  }
  out
}

///|
fn role_effects(role : Role, tier : Int32) -> Array[String] {
  let out : Array[String] = []
  match role {
    Melee =>
      if tier >= 2 {
        out.push(
          if tier >= 3 {
            "护甲 +30 · 生命 +20%"
          } else {
            "护甲 +15 · 生命 +10%"
          },
        )
      }
    Ranged =>
      if tier >= 2 {
        out.push(
          if tier >= 3 {
            "攻击 +30% · 攻速 +10%"
          } else {
            "攻击 +15%"
          },
        )
      }
    Mage =>
      if tier >= 2 {
        out.push(
          if tier >= 3 {
            "法强 +30% · 起始能量 +20"
          } else {
            "法强 +15%"
          },
        )
      }
    Assassin =>
      if tier >= 2 {
        out.push(
          if tier >= 3 {
            "暴击 +30% · 暴击伤害 +30%"
          } else {
            "暴击 +15%"
          },
        )
      }
    Guardian =>
      if tier >= 2 {
        out.push(
          if tier >= 3 {
            "生命 +20% · 护盾 20%"
          } else {
            "生命 +10% · 护盾 10%"
          },
        )
      }
  }
  out
}

///|
fn next_faction_threshold(faction : Faction, count : Int32) -> Int32 {
  let maximum = if faction == Wuhou { 3 } else { 4 }
  if count >= maximum {
    0
  } else if count >= 3 {
    maximum
  } else if count >= 2 {
    3
  } else {
    2
  }
}

///|
fn next_role_threshold(count : Int32) -> Int32 {
  if count >= 3 {
    0
  } else if count >= 2 {
    3
  } else {
    2
  }
}

///|
pub fn synergy_statuses(units : Array[OwnedUnit]) -> Array[SynergyStatus] {
  let statuses : Array[SynergyStatus] = []
  for faction in faction_ids() {
    let count = faction_count(units, faction)
    let tier = faction_tier(count, faction)
    statuses.push({
      label: faction_name(faction),
      faction: true,
      count,
      tier,
      next_count: next_faction_threshold(faction, count),
      max_tier: if faction == Wuhou {
        3
      } else {
        4
      },
      effects: faction_effects(faction, tier),
    })
  }
  for role in role_ids() {
    let count = role_count(units, role)
    let tier = role_tier(count)
    statuses.push({
      label: role_name(role),
      faction: false,
      count,
      tier,
      next_count: next_role_threshold(count),
      max_tier: 3,
      effects: role_effects(role, tier),
    })
  }
  statuses
}

///|
pub fn active_synergies(units : Array[OwnedUnit]) -> Array[SynergyStatus] {
  let out : Array[SynergyStatus] = []
  for status in synergy_statuses(units) {
    if status.count > 0 {
      out.push(status)
    }
  }
  out
}

///|
pub fn combat_mods(units : Array[OwnedUnit]) -> CombatMods {
  let mods = empty_mods()
  for faction in faction_ids() {
    let count = faction_count(units, faction)
    let tier = faction_tier(count, faction)
    if tier == 0 {
      continue
    }
    match faction {
      Nadutong => {
        mods.shield_pct = mods.shield_pct +
          (if tier >= 4 { 0.25 } else if tier == 3 { 0.20 } else { 0.10 })
        if tier >= 3 {
          mods.start_energy = mods.start_energy + 20.0
        }
        if tier >= 4 {
          mods.gold_per_round = mods.gold_per_round + 1
        }
      }
      Quanxing => {
        mods.attack_speed_pct = mods.attack_speed_pct +
          (if tier >= 4 { 0.40 } else if tier == 3 { 0.30 } else { 0.15 })
        mods.lifesteal = mods.lifesteal +
          (if tier >= 4 { 0.25 } else if tier == 3 { 0.20 } else { 0.10 })
        if tier >= 4 {
          mods.low_hp_damage_bonus = 0.20
        }
      }
      Tianshi => {
        let value = if tier >= 3 { 50.0 } else { 25.0 }
        mods.armor_flat = mods.armor_flat + value
        mods.mr_flat = mods.mr_flat + value
        if tier >= 4 {
          mods.skill_damage_pct = mods.skill_damage_pct + 0.15
        }
      }
      Wuhou => {
        mods.start_energy = mods.start_energy +
          (if tier >= 3 { 40.0 } else { 20.0 })
        mods.ap_pct = mods.ap_pct + (if tier >= 3 { 0.30 } else { 0.15 })
      }
      Tianxiahui => {
        mods.damage_reduction = mods.damage_reduction +
          (if tier >= 3 { 0.16 } else { 0.08 })
        if tier >= 4 {
          mods.half_hp_shield_pct = 0.20
        }
      }
    }
  }
  for role in role_ids() {
    let count = role_count(units, role)
    let tier = role_tier(count)
    if tier == 0 {
      continue
    }
    match role {
      Melee => {
        mods.armor_flat = mods.armor_flat +
          (if tier >= 3 { 30.0 } else { 15.0 })
        mods.hp_pct = mods.hp_pct + (if tier >= 3 { 0.20 } else { 0.10 })
      }
      Ranged => {
        mods.attack_pct = mods.attack_pct +
          (if tier >= 3 { 0.30 } else { 0.15 })
        if tier >= 3 {
          mods.attack_speed_pct = mods.attack_speed_pct + 0.10
        }
      }
      Mage => {
        mods.ap_pct = mods.ap_pct + (if tier >= 3 { 0.30 } else { 0.15 })
        if tier >= 3 {
          mods.start_energy = mods.start_energy + 20.0
        }
      }
      Assassin => {
        mods.crit_bonus = mods.crit_bonus +
          (if tier >= 3 { 0.30 } else { 0.15 })
        if tier >= 3 {
          mods.crit_damage_bonus = mods.crit_damage_bonus + 0.30
        }
      }
      Guardian => {
        mods.hp_pct = mods.hp_pct + (if tier >= 3 { 0.20 } else { 0.10 })
        mods.shield_pct = mods.shield_pct +
          (if tier >= 3 { 0.20 } else { 0.10 })
      }
    }
  }
  mods.damage_reduction = mods.damage_reduction.min(0.80)
  mods
}
