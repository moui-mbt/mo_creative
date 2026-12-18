///|
/// Data-driven content for the Yiren Autochess vertical slice. Rules and
/// presentation both read these tables; no game rule is duplicated in JS.

///|
#derive(Eq, Debug)
pub(all) enum Faction {
  Nadutong
  Quanxing
  Tianshi
  Wuhou
  Tianxiahui
}

///|
/// The five board elements double as faction identities. A unit standing on
/// its faction's element cell gains the home-cell bonus in combat.
#derive(Eq, Debug)
pub(all) enum Element {
  Metal
  Wood
  Water
  Fire
  Earth
}

///|
#derive(Eq, Debug)
pub(all) enum Role {
  Melee
  Ranged
  Mage
  Assassin
  Guardian
}

///|
#derive(Eq, Debug)
pub(all) enum AbilityKind {
  Bolt
  Blast
  Dash
  Barrier
  Heal
  Beam
  Control
  Execute
  Storm
  TeamWard
}

///|
#derive(Eq, Debug)
pub(all) enum TargetKind {
  Nearest
  LowestHp
  Self
  Team
  Front
}

///|
#derive(Eq, Debug)
pub(all) struct UnitDef {
  id : Int32
  name : String
  glyph : String
  cost : Int32
  faction : Faction
  role : Role
  ability : AbilityKind
  target : TargetKind
  hp : Double
  ad : Double
  ap : Double
  armor : Double
  mr : Double
  attack_speed : Double
  range : Double
  crit : Double
  crit_damage : Double
  start_energy : Double
  skill_power : Double
  skill_radius : Double
  skill_duration : Double
  ability_text : String
  boss_only : Bool
}

///|
fn unit(
  id : Int32,
  name : String,
  glyph : String,
  cost : Int32,
  faction : Faction,
  role : Role,
  ability : AbilityKind,
  target : TargetKind,
  hp : Double,
  ad : Double,
  ap : Double,
  armor : Double,
  mr : Double,
  attack_speed : Double,
  range : Double,
  skill_power : Double,
  skill_radius : Double,
  skill_duration : Double,
  ability_text : String,
) -> UnitDef {
  {
    id,
    name,
    glyph,
    cost,
    faction,
    role,
    ability,
    target,
    hp,
    ad,
    ap,
    armor,
    mr,
    attack_speed,
    range,
    crit: 0.05,
    crit_damage: 1.5,
    start_energy: 0.0,
    skill_power,
    skill_radius,
    skill_duration,
    ability_text,
    boss_only: false,
  }
}

///|
let unit_table : Array[UnitDef] = [
  unit(
    0,
    "徐三",
    "三",
    1,
    Nadutong,
    Guardian,
    Barrier,
    Self,
    330.0,
    24.0,
    22.0,
    28.0,
    22.0,
    0.65,
    1.0,
    120.0,
    1.0,
    90.0,
    "念力护盾：自身与邻格获得护盾",
  ),
  unit(
    1,
    "徐四",
    "四",
    1,
    Nadutong,
    Ranged,
    Beam,
    Nearest,
    300.0,
    34.0,
    12.0,
    14.0,
    14.0,
    0.72,
    3.0,
    95.0,
    0.0,
    0.0,
    "枪火连射：直线物理弹幕",
  ),
  unit(
    2,
    "苑陶",
    "陶",
    1,
    Quanxing,
    Mage,
    Blast,
    Nearest,
    300.0,
    18.0,
    34.0,
    14.0,
    18.0,
    0.68,
    2.0,
    130.0,
    1.0,
    0.0,
    "机关火：小范围魔法爆裂",
  ),
  unit(
    3,
    "邓有福",
    "福",
    1,
    Tianxiahui,
    Guardian,
    Barrier,
    Self,
    360.0,
    20.0,
    20.0,
    34.0,
    24.0,
    0.62,
    1.0,
    125.0,
    0.0,
    80.0,
    "护身炁：自身护盾",
  ),
  unit(
    4,
    "邓有才",
    "才",
    1,
    Tianxiahui,
    Melee,
    Dash,
    Nearest,
    340.0,
    38.0,
    8.0,
    30.0,
    16.0,
    0.78,
    1.0,
    90.0,
    0.0,
    0.0,
    "蛮冲：突进单体物理",
  ),
  unit(
    5,
    "诸葛白",
    "白",
    1,
    Wuhou,
    Mage,
    Blast,
    LowestHp,
    280.0,
    16.0,
    38.0,
    12.0,
    20.0,
    0.66,
    3.0,
    125.0,
    1.0,
    0.0,
    "白火：追踪残血的小范围魔法",
  ),
  unit(
    6,
    "沈冲",
    "冲",
    2,
    Quanxing,
    Ranged,
    Bolt,
    LowestHp,
    420.0,
    52.0,
    18.0,
    22.0,
    26.0,
    0.82,
    3.0,
    120.0,
    0.0,
    0.0,
    "飞刀：锁定最低生命目标",
  ),
  unit(
    7,
    "卢爷",
    "卢",
    2,
    Tianshi,
    Guardian,
    TeamWard,
    Team,
    500.0,
    28.0,
    28.0,
    44.0,
    44.0,
    0.58,
    1.0,
    140.0,
    0.0,
    70.0,
    "金光壁：团队减伤护盾",
  ),
  unit(
    8,
    "风星潼",
    "星",
    2,
    Tianxiahui,
    Ranged,
    Storm,
    Nearest,
    380.0,
    38.0,
    36.0,
    18.0,
    28.0,
    0.76,
    3.0,
    145.0,
    1.0,
    0.0,
    "通灵：灵体额外伤害",
  ),
  unit(
    9,
    "张楚岚",
    "岚",
    2,
    Nadutong,
    Melee,
    Dash,
    Nearest,
    460.0,
    48.0,
    26.0,
    30.0,
    30.0,
    0.86,
    2.0,
    135.0,
    1.0,
    0.0,
    "迅雷：突进与连锁雷击",
  ),
  unit(
    10,
    "冯宝宝",
    "宝",
    3,
    Nadutong,
    Assassin,
    Execute,
    LowestHp,
    520.0,
    68.0,
    12.0,
    24.0,
    20.0,
    0.94,
    1.0,
    160.0,
    0.0,
    0.0,
    "无相斩：突进处决残血目标",
  ),
  unit(
    11,
    "夏禾",
    "禾",
    3,
    Quanxing,
    Assassin,
    Execute,
    LowestHp,
    500.0,
    60.0,
    30.0,
    22.0,
    28.0,
    0.92,
    2.0,
    155.0,
    0.0,
    0.0,
    "刮骨刀：吸血并削弱攻击",
  ),
  unit(
    12,
    "张灵玉",
    "玉",
    3,
    Tianshi,
    Mage,
    Control,
    Nearest,
    540.0,
    22.0,
    64.0,
    34.0,
    40.0,
    0.68,
    3.0,
    150.0,
    2.0,
    110.0,
    "水脏雷：范围减速与雷伤",
  ),
  unit(
    13,
    "诸葛青",
    "青",
    3,
    Wuhou,
    Ranged,
    Blast,
    LowestHp,
    480.0,
    44.0,
    70.0,
    20.0,
    30.0,
    0.78,
    4.0,
    175.0,
    2.0,
    0.0,
    "炎爆：远距离范围魔法",
  ),
  unit(
    14,
    "风正豪",
    "豪",
    3,
    Tianxiahui,
    Melee,
    Blast,
    Front,
    620.0,
    56.0,
    36.0,
    42.0,
    38.0,
    0.72,
    1.0,
    150.0,
    1.0,
    0.0,
    "拘灵：范围物理与护盾",
  ),
  unit(
    15,
    "王也",
    "也",
    4,
    Wuhou,
    Mage,
    Control,
    Nearest,
    640.0,
    30.0,
    82.0,
    36.0,
    42.0,
    0.70,
    4.0,
    195.0,
    3.0,
    150.0,
    "风后奇门：大范围定身",
  ),
  unit(
    16,
    "张怀义",
    "怀",
    4,
    Tianshi,
    Mage,
    Storm,
    Team,
    600.0,
    30.0,
    90.0,
    34.0,
    46.0,
    0.66,
    4.0,
    210.0,
    4.0,
    0.0,
    "炁体源流：全场魔法",
  ),
  unit(
    17,
    "无根生",
    "无",
    5,
    Quanxing,
    Assassin,
    Execute,
    LowestHp,
    700.0,
    88.0,
    44.0,
    34.0,
    34.0,
    0.96,
    2.0,
    235.0,
    0.0,
    0.0,
    "无名之炁：斩杀与重置",
  ),
  unit(
    18,
    "陈朵",
    "朵",
    5,
    Quanxing,
    Mage,
    Storm,
    Nearest,
    660.0,
    30.0,
    96.0,
    34.0,
    48.0,
    0.70,
    3.0,
    225.0,
    4.0,
    0.0,
    "蛊潮：范围持续魔法",
  ),
  unit(
    19,
    "巴伦",
    "伦",
    5,
    Quanxing,
    Assassin,
    Execute,
    LowestHp,
    700.0,
    92.0,
    20.0,
    38.0,
    32.0,
    0.94,
    2.0,
    220.0,
    0.0,
    0.0,
    "噬命：处决并回复生命",
  ),
  unit(
    20,
    "陆琳",
    "琳",
    5,
    Tianxiahui,
    Guardian,
    TeamWard,
    Team,
    760.0,
    28.0,
    28.0,
    48.0,
    42.0,
    0.66,
    1.0,
    210.0,
    1.0,
    0.0,
    "逆生三重：团队护盾",
  ),
  unit(
    21,
    "王震球",
    "球",
    5,
    Tianxiahui,
    Ranged,
    Control,
    Nearest,
    660.0,
    70.0,
    58.0,
    32.0,
    40.0,
    0.82,
    3.0,
    220.0,
    2.0,
    120.0,
    "毒火：范围定身与伤害",
  ),
  unit(
    22,
    "马仙洪",
    "洪",
    5,
    Quanxing,
    Guardian,
    Barrier,
    Self,
    760.0,
    36.0,
    32.0,
    50.0,
    44.0,
    0.62,
    1.0,
    230.0,
    1.0,
    110.0,
    "神机百炼：护盾与法器",
  ),
  unit(
    23,
    "陆瑾",
    "瑾",
    5,
    Tianshi,
    Guardian,
    TeamWard,
    Team,
    780.0,
    32.0,
    28.0,
    54.0,
    46.0,
    0.60,
    1.0,
    240.0,
    2.0,
    0.0,
    "逆生：团队护盾与减伤",
  ),
  unit(
    24,
    "诸葛萌",
    "萌",
    2,
    Wuhou,
    Mage,
    Blast,
    LowestHp,
    400.0,
    18.0,
    48.0,
    16.0,
    24.0,
    0.70,
    3.0,
    145.0,
    1.0,
    0.0,
    "萌火：追踪残血目标的小范围魔法",
  ),
  unit(
    25,
    "风雅雅",
    "雅",
    2,
    Tianxiahui,
    Ranged,
    Storm,
    Nearest,
    390.0,
    42.0,
    32.0,
    18.0,
    26.0,
    0.80,
    3.0,
    135.0,
    1.0,
    0.0,
    "灵雀：灵体风暴与追击",
  ),
  unit(
    26,
    "吴曼",
    "曼",
    3,
    Quanxing,
    Assassin,
    Execute,
    LowestHp,
    520.0,
    62.0,
    28.0,
    24.0,
    26.0,
    0.92,
    1.0,
    155.0,
    0.0,
    0.0,
    "噬魂：处决残血目标并回能",
  ),
  unit(
    27,
    "贾正亮",
    "亮",
    3,
    Tianshi,
    Ranged,
    Bolt,
    Nearest,
    500.0,
    58.0,
    34.0,
    28.0,
    34.0,
    0.84,
    4.0,
    160.0,
    0.0,
    0.0,
    "飞针：直线物理弹幕",
  ),
  unit(
    28,
    "梁挺",
    "挺",
    4,
    Quanxing,
    Melee,
    Blast,
    Front,
    720.0,
    74.0,
    30.0,
    40.0,
    34.0,
    0.76,
    1.0,
    175.0,
    2.0,
    0.0,
    "铁拳：前方范围物理重击",
  ),
  unit(
    29,
    "张予德",
    "予",
    4,
    Nadutong,
    Melee,
    Execute,
    LowestHp,
    660.0,
    76.0,
    40.0,
    34.0,
    36.0,
    0.88,
    1.0,
    185.0,
    0.0,
    0.0,
    "炁体：突进处决并回复生命",
  ),
  unit(
    30,
    "陈金魁",
    "魁",
    4,
    Wuhou,
    Ranged,
    Blast,
    LowestHp,
    600.0,
    36.0,
    88.0,
    28.0,
    46.0,
    0.72,
    4.0,
    190.0,
    2.0,
    0.0,
    "金魁符：远距离范围术法",
  ),
  unit(
    31,
    "关石花",
    "花",
    4,
    Tianxiahui,
    Mage,
    Storm,
    Team,
    640.0,
    28.0,
    84.0,
    32.0,
    42.0,
    0.68,
    4.0,
    200.0,
    3.0,
    0.0,
    "出马：全场灵契风暴",
  ),
  unit(
    32,
    "柳妍妍",
    "妍",
    1,
    Quanxing,
    Ranged,
    Bolt,
    Nearest,
    310.0,
    32.0,
    16.0,
    14.0,
    16.0,
    0.74,
    3.0,
    100.0,
    0.0,
    0.0,
    "傀儡丝：直线物理牵引",
  ),
  unit(
    33,
    "赵方旭",
    "旭",
    1,
    Nadutong,
    Guardian,
    Barrier,
    Self,
    390.0,
    20.0,
    18.0,
    32.0,
    28.0,
    0.60,
    1.0,
    95.0,
    1.0,
    0.0,
    "董事护身：自身护盾",
  ),
  unit(
    34,
    "风莎燕",
    "莎",
    2,
    Tianxiahui,
    Melee,
    Dash,
    Nearest,
    560.0,
    54.0,
    24.0,
    30.0,
    28.0,
    0.88,
    2.0,
    135.0,
    0.0,
    0.0,
    "风刃突进：突进物理",
  ),
  unit(
    35,
    "徐翔",
    "翔",
    2,
    Nadutong,
    Ranged,
    Bolt,
    LowestHp,
    480.0,
    46.0,
    28.0,
    22.0,
    24.0,
    0.80,
    4.0,
    130.0,
    0.0,
    0.0,
    "追缉令：锁定残血物理",
  ),
  unit(
    36,
    "涂君房",
    "涂",
    3,
    Quanxing,
    Mage,
    Control,
    Nearest,
    540.0,
    22.0,
    64.0,
    32.0,
    36.0,
    0.70,
    3.0,
    150.0,
    2.0,
    110.0,
    "尸魔缠身：范围减速",
  ),
  unit(
    37,
    "王蔼",
    "蔼",
    4,
    Tianxiahui,
    Guardian,
    TeamWard,
    Team,
    720.0,
    30.0,
    30.0,
    46.0,
    40.0,
    0.64,
    1.0,
    190.0,
    1.0,
    0.0,
    "王家护身：团队护盾",
  ),
  unit(
    38,
    "薛幡",
    "幡",
    4,
    Quanxing,
    Guardian,
    Barrier,
    Self,
    700.0,
    38.0,
    28.0,
    44.0,
    38.0,
    0.66,
    1.0,
    180.0,
    2.0,
    0.0,
    "鬼手：护盾并反击",
  ),
  unit(
    39,
    "田晋中",
    "晋",
    5,
    Tianshi,
    Guardian,
    TeamWard,
    Team,
    780.0,
    30.0,
    30.0,
    52.0,
    46.0,
    0.62,
    1.0,
    230.0,
    1.0,
    0.0,
    "天师护法：团队护盾与减伤",
  ),
]

///|
let boss_def : UnitDef = {
  id: 40,
  name: "张之维",
  glyph: "维",
  cost: 5,
  faction: Tianshi,
  role: Mage,
  ability: Storm,
  target: Team,
  hp: 920.0,
  ad: 46.0,
  ap: 112.0,
  armor: 52.0,
  mr: 58.0,
  attack_speed: 0.74,
  range: 4.0,
  crit: 0.08,
  crit_damage: 1.5,
  start_energy: 35.0,
  skill_power: 255.0,
  skill_radius: 5.0,
  skill_duration: 0.0,
  ability_text: "天师度：全场雷法，最终考试",
  boss_only: true,
}

///|
pub fn unit_def(id : Int32) -> UnitDef {
  if id == boss_def.id {
    boss_def
  } else if id >= 0 && id < unit_table.length() {
    unit_table[id]
  } else {
    unit_table[0]
  }
}

///|
pub fn buyable_unit_count() -> Int32 {
  unit_table.length()
}

///|
pub fn unit_defs() -> Array[UnitDef] {
  unit_table.copy()
}

///|
pub fn faction_name(faction : Faction) -> String {
  match faction {
    Nadutong => "哪都通"
    Quanxing => "全性"
    Tianshi => "天师府"
    Wuhou => "武侯派"
    Tianxiahui => "天下会"
  }
}

///|
pub fn element_name(element : Element) -> String {
  match element {
    Metal => "金"
    Wood => "木"
    Water => "水"
    Fire => "火"
    Earth => "土"
  }
}

///|
pub fn faction_element(faction : Faction) -> Element {
  match faction {
    Nadutong => Metal
    Quanxing => Fire
    Tianshi => Water
    Wuhou => Earth
    Tianxiahui => Wood
  }
}

///|
pub fn element_for_pos(pos : Int32) -> Element {
  match pos.max(0) % 5 {
    0 => Metal
    1 => Wood
    2 => Water
    3 => Fire
    _ => Earth
  }
}

///|
pub fn unit_element(unit_id : Int32) -> Element {
  faction_element(unit_def(unit_id).faction)
}

///|
pub fn unit_on_home_cell(unit_id : Int32, pos : Int32) -> Bool {
  unit_element(unit_id) == element_for_pos(pos)
}

///|
pub fn role_name(role : Role) -> String {
  match role {
    Melee => "近战"
    Ranged => "远程"
    Mage => "术士"
    Assassin => "刺客"
    Guardian => "守护"
  }
}

///|
pub fn faction_color(faction : Faction) -> (Int32, Int32, Int32) {
  match faction {
    Nadutong => (238, 192, 92)
    Quanxing => (218, 82, 76)
    Tianshi => (92, 190, 238)
    Wuhou => (186, 130, 238)
    Tianxiahui => (94, 204, 148)
  }
}

///|
pub fn faction_ids() -> Array[Faction] {
  [Nadutong, Quanxing, Tianshi, Wuhou, Tianxiahui]
}

///|
pub fn role_ids() -> Array[Role] {
  [Melee, Ranged, Mage, Assassin, Guardian]
}

///|
pub fn faction_units(faction : Faction) -> Array[Int32] {
  let ids : Array[Int32] = []
  for def in unit_table {
    if def.faction == faction {
      ids.push(def.id)
    }
  }
  ids
}

///|
#derive(Eq, Debug)
pub(all) enum ItemKind {
  AttackPct
  ApPct
  ArmorFlat
  SpeedPct
  HealAfterCast
  EnergyFlat
  CritChance
  CritDamage
  Lifesteal
  StartShield
  Emblem
}

///|
#derive(Eq, Debug)
pub(all) struct ItemDef {
  id : Int32
  name : String
  glyph : String
  kind : ItemKind
  value : Double
  description : String
}

///|
let item_table : Array[ItemDef] = [
  {
    id: 0,
    name: "雷纹符",
    glyph: "雷",
    kind: AttackPct,
    value: 0.18,
    description: "攻击 +18%",
  },
  {
    id: 1,
    name: "八卦盘",
    glyph: "卦",
    kind: ApPct,
    value: 0.22,
    description: "法强 +22%",
  },
  {
    id: 2,
    name: "护心镜",
    glyph: "镜",
    kind: ArmorFlat,
    value: 35.0,
    description: "护甲 +35",
  },
  {
    id: 3,
    name: "疾风履",
    glyph: "风",
    kind: SpeedPct,
    value: 0.22,
    description: "攻速 +22%",
  },
  {
    id: 4,
    name: "回春囊",
    glyph: "春",
    kind: HealAfterCast,
    value: 0.12,
    description: "施放技能后回复 12% 最大生命",
  },
  {
    id: 5,
    name: "聚炁珠",
    glyph: "炁",
    kind: EnergyFlat,
    value: 35.0,
    description: "起始能量 +35",
  },
  {
    id: 6,
    name: "破军符",
    glyph: "破",
    kind: AttackPct,
    value: 0.30,
    description: "攻击 +30%",
  },
  {
    id: 7,
    name: "玄玉圭",
    glyph: "玄",
    kind: ApPct,
    value: 0.35,
    description: "法强 +35%",
  },
  {
    id: 8,
    name: "金刚罩",
    glyph: "刚",
    kind: ArmorFlat,
    value: 55.0,
    description: "护甲 +55",
  },
  {
    id: 9,
    name: "追风铃",
    glyph: "追",
    kind: SpeedPct,
    value: 0.35,
    description: "攻速 +35%",
  },
  {
    id: 10,
    name: "破煞锥",
    glyph: "煞",
    kind: CritChance,
    value: 0.20,
    description: "暴击 +20%",
  },
  {
    id: 11,
    name: "玄铁令",
    glyph: "铁",
    kind: CritDamage,
    value: 0.40,
    description: "暴击伤害 +40%",
  },
  {
    id: 12,
    name: "血饮袋",
    glyph: "血",
    kind: Lifesteal,
    value: 0.10,
    description: "吸血 +10%",
  },
  {
    id: 13,
    name: "护身符",
    glyph: "身",
    kind: StartShield,
    value: 0.15,
    description: "开局护盾 +15% 最大生命",
  },
  {
    id: 14,
    name: "回魂灯",
    glyph: "魂",
    kind: HealAfterCast,
    value: 0.15,
    description: "施法后回复 15% 最大生命",
  },
  {
    id: 15,
    name: "灵犀角",
    glyph: "犀",
    kind: EnergyFlat,
    value: 30.0,
    description: "起始能量 +30",
  },
  {
    id: 16,
    name: "天雷印",
    glyph: "印",
    kind: ApPct,
    value: 0.28,
    description: "法强 +28%",
  },
  {
    id: 17,
    name: "风火轮",
    glyph: "轮",
    kind: SpeedPct,
    value: 0.30,
    description: "攻速 +30%",
  },
  {
    id: 18,
    name: "哪都通·工牌",
    glyph: "通",
    kind: Emblem,
    value: 0.0,
    description: "视为 哪都通 阵营 · 不提供属性",
  },
  {
    id: 19,
    name: "全性·血符",
    glyph: "性",
    kind: Emblem,
    value: 0.0,
    description: "视为 全性 阵营 · 不提供属性",
  },
  {
    id: 20,
    name: "天师府·法印",
    glyph: "天",
    kind: Emblem,
    value: 0.0,
    description: "视为 天师府 阵营 · 不提供属性",
  },
  {
    id: 21,
    name: "武侯派·机关令",
    glyph: "侯",
    kind: Emblem,
    value: 0.0,
    description: "视为 武侯派 阵营 · 不提供属性",
  },
  {
    id: 22,
    name: "天下会·风令",
    glyph: "风",
    kind: Emblem,
    value: 0.0,
    description: "视为 天下会 阵营 · 不提供属性",
  },
]

///|
pub fn item_def(id : Int32) -> ItemDef {
  let base = base_item_id(id)
  if base >= 0 && base < item_table.length() {
    let def = item_table[base]
    if is_refined_item(id) && def.kind != Emblem {
      {
        id,
        name: def.name + "·精",
        glyph: def.glyph,
        kind: def.kind,
        value: def.value * REFINED_ITEM_MULTIPLIER,
        description: "精炼法器：\{def.description} ×1.5",
      }
    } else {
      def
    }
  } else {
    item_table[0]
  }
}

///|
pub const REFINED_ITEM_OFFSET : Int32 = 100

///|
pub const REFINED_ITEM_MULTIPLIER : Double = 1.5

///|
pub fn refined_item_id(id : Int32) -> Int32 {
  if is_refined_item(id) {
    id
  } else {
    id + REFINED_ITEM_OFFSET
  }
}

///|
pub fn is_refined_item(id : Int32) -> Bool {
  id >= REFINED_ITEM_OFFSET && id < REFINED_ITEM_OFFSET + item_table.length()
}

///|
pub fn base_item_id(id : Int32) -> Int32 {
  if is_refined_item(id) {
    id - REFINED_ITEM_OFFSET
  } else {
    id
  }
}

///|
pub fn item_count() -> Int32 {
  item_table.length()
}

///|
pub fn item_defs() -> Array[ItemDef] {
  item_table.copy()
}

///|
pub fn item_emblem_faction(id : Int32) -> Faction? {
  match base_item_id(id) {
    18 => Some(Nadutong)
    19 => Some(Quanxing)
    20 => Some(Tianshi)
    21 => Some(Wuhou)
    22 => Some(Tianxiahui)
    _ => None
  }
}

///|
#derive(Eq, Debug)
pub(all) enum AugmentKind {
  GoldBonus
  HpPct
  EnergyFlat
  DamagePct
  SpeedPct
  WinHeal
  GrantItems
  InterestCap
  ShieldPct
  CritBonus
  CritDamageBonus
  Lifesteal
  ExtraDeploy
  QiOrigin
  SpiritCommand
  TongtianTalisman
  WindRearGate
  DualHands
  DivineMachine
  SixStorehouse
  GreatLuoObservation
}

///|
#derive(Eq, Debug)
pub(all) struct AugmentDef {
  id : Int32
  name : String
  glyph : String
  kind : AugmentKind
  value : Double
  description : String
}

///|
let augment_table : Array[AugmentDef] = [
  {
    id: 0,
    name: "聚财",
    glyph: "财",
    kind: GoldBonus,
    value: 2.0,
    description: "每回合额外 +2 炁币",
  },
  {
    id: 1,
    name: "淬体",
    glyph: "体",
    kind: HpPct,
    value: 0.10,
    description: "所有棋子 +10% 最大生命",
  },
  {
    id: 2,
    name: "通炁",
    glyph: "通",
    kind: EnergyFlat,
    value: 25.0,
    description: "所有棋子 +25 起始能量",
  },
  {
    id: 3,
    name: "杀伐",
    glyph: "伐",
    kind: DamagePct,
    value: 0.12,
    description: "所有棋子 +12% 伤害",
  },
  {
    id: 4,
    name: "疾行",
    glyph: "行",
    kind: SpeedPct,
    value: 0.12,
    description: "所有棋子 +12% 攻速",
  },
  {
    id: 5,
    name: "回春",
    glyph: "春",
    kind: WinHeal,
    value: 6.0,
    description: "每次战斗胜利回复 6 命数",
  },
  {
    id: 6,
    name: "藏器",
    glyph: "器",
    kind: GrantItems,
    value: 2.0,
    description: "立刻获得 2 件法器",
  },
  {
    id: 7,
    name: "命数",
    glyph: "命",
    kind: InterestCap,
    value: 2.0,
    description: "利息上限 +2",
  },
  {
    id: 8,
    name: "破军",
    glyph: "破",
    kind: DamagePct,
    value: 0.18,
    description: "所有棋子 +18% 伤害",
  },
  {
    id: 9,
    name: "玄甲",
    glyph: "甲",
    kind: HpPct,
    value: 0.16,
    description: "所有棋子 +16% 最大生命",
  },
  {
    id: 10,
    name: "聚炁",
    glyph: "聚",
    kind: EnergyFlat,
    value: 40.0,
    description: "所有棋子 +40 起始能量",
  },
  {
    id: 11,
    name: "风雷",
    glyph: "雷",
    kind: SpeedPct,
    value: 0.18,
    description: "所有棋子 +18% 攻速",
  },
  {
    id: 12,
    name: "横财",
    glyph: "横",
    kind: GoldBonus,
    value: 4.0,
    description: "每回合额外 +4 炁币",
  },
  {
    id: 13,
    name: "回天",
    glyph: "天",
    kind: WinHeal,
    value: 10.0,
    description: "每次战斗胜利回复 10 命数",
  },
  {
    id: 14,
    name: "藏宝",
    glyph: "宝",
    kind: GrantItems,
    value: 3.0,
    description: "立刻获得 3 件法器",
  },
  {
    id: 15,
    name: "息壤",
    glyph: "息",
    kind: InterestCap,
    value: 3.0,
    description: "利息上限 +3",
  },
  {
    id: 16,
    name: "金钟",
    glyph: "钟",
    kind: ShieldPct,
    value: 0.15,
    description: "所有棋子开局护盾 +15% 最大生命",
  },
  {
    id: 17,
    name: "破锋",
    glyph: "锋",
    kind: CritBonus,
    value: 0.20,
    description: "所有棋子暴击 +20%",
  },
  {
    id: 18,
    name: "绝命",
    glyph: "绝",
    kind: CritDamageBonus,
    value: 0.35,
    description: "所有棋子暴击伤害 +35%",
  },
  {
    id: 19,
    name: "饮血",
    glyph: "饮",
    kind: Lifesteal,
    value: 0.12,
    description: "所有棋子吸血 +12%",
  },
  {
    id: 20,
    name: "广纳",
    glyph: "纳",
    kind: ExtraDeploy,
    value: 1.0,
    description: "上阵上限 +1",
  },
  {
    id: 21,
    name: "开源",
    glyph: "源",
    kind: GoldBonus,
    value: 3.0,
    description: "每回合额外 +3 炁币",
  },
  {
    id: 22,
    name: "固元",
    glyph: "固",
    kind: HpPct,
    value: 0.12,
    description: "所有棋子 +12% 最大生命",
  },
  {
    id: 23,
    name: "锐金",
    glyph: "锐",
    kind: DamagePct,
    value: 0.10,
    description: "所有棋子 +10% 伤害",
  },
  {
    id: 24,
    name: "玄水",
    glyph: "水",
    kind: EnergyFlat,
    value: 30.0,
    description: "所有棋子 +30 起始能量",
  },
  {
    id: 25,
    name: "烈火",
    glyph: "火",
    kind: SpeedPct,
    value: 0.20,
    description: "所有棋子 +20% 攻速",
  },
  {
    id: 26,
    name: "厚土",
    glyph: "土",
    kind: ShieldPct,
    value: 0.10,
    description: "所有棋子开局护盾 +10% 最大生命",
  },
  {
    id: 27,
    name: "藏锋",
    glyph: "锋",
    kind: CritBonus,
    value: 0.15,
    description: "所有棋子暴击 +15%",
  },
  {
    id: 28,
    name: "嗜血",
    glyph: "嗜",
    kind: Lifesteal,
    value: 0.08,
    description: "所有棋子吸血 +8%",
  },
  {
    id: 29,
    name: "天工",
    glyph: "工",
    kind: GrantItems,
    value: 2.0,
    description: "立刻获得 2 件法器",
  },
  {
    id: 30,
    name: "炁体源流",
    glyph: "炁",
    kind: QiOrigin,
    value: 50.0,
    description: "我方棋子每场战斗首次施法后返还 50 能量",
  },
  {
    id: 31,
    name: "拘灵遣将",
    glyph: "灵",
    kind: SpiritCommand,
    value: 0.15,
    description: "我方棋子击杀后回复 15% 生命，并永久 +8% 攻击（可叠加）",
  },
  {
    id: 32,
    name: "通天箓",
    glyph: "箓",
    kind: TongtianTalisman,
    value: 1.0,
    description: "每回合首次刷新商店免费",
  },
  {
    id: 33,
    name: "风后奇门",
    glyph: "门",
    kind: WindRearGate,
    value: 0.0,
    description: "我方棋子无视站位，始终享受本命格加成",
  },
  {
    id: 34,
    name: "双全手",
    glyph: "双",
    kind: DualHands,
    value: 0.25,
    description: "每名我方棋子每场战斗首次致命伤保留 1 命，并回复 25% 生命",
  },
  {
    id: 35,
    name: "神机百炼",
    glyph: "机",
    kind: DivineMachine,
    value: 0.50,
    description: "所有法器的基础属性效果 +50%",
  },
  {
    id: 36,
    name: "六库仙贼",
    glyph: "库",
    kind: SixStorehouse,
    value: 0.15,
    description: "我方全体吸血 +15%，过量治疗转化为护盾",
  },
  {
    id: 37,
    name: "大罗洞观",
    glyph: "观",
    kind: GreatLuoObservation,
    value: 40.0,
    description: "战斗开始时，敌方全体起始能量 -40",
  },
]

///|
pub fn augment_def(id : Int32) -> AugmentDef {
  if id >= 0 && id < augment_table.length() {
    augment_table[id]
  } else {
    augment_table[0]
  }
}

///|
pub fn augment_count() -> Int32 {
  augment_table.length()
}

///|
pub const WONDER_AUGMENT_START : Int32 = 30

///|
pub const WONDER_AUGMENT_COUNT : Int32 = 8

///|
pub fn is_wonder_augment(id : Int32) -> Bool {
  id >= WONDER_AUGMENT_START && id < WONDER_AUGMENT_START + WONDER_AUGMENT_COUNT
}

///|
pub fn augment_defs() -> Array[AugmentDef] {
  augment_table.copy()
}

///|
/// Between-round 异人委托 events. Every choice is a real economy tradeoff:
/// accepting work buys tempo with 命数, while cautious choices buy small
/// resources without risking the run. Effects are applied in MoonBit only.
#derive(Eq, Debug)
pub(all) struct ContractChoiceDef {
  label : String
  detail : String
  gold : Int32
  hp : Int32
  xp : Int32
  item : Bool
}

///|
pub(all) struct ContractDef {
  id : Int32
  title : String
  client : String
  brief : String
  choices : Array[ContractChoiceDef]
}

///|
fn contract_choice(
  label : String,
  detail : String,
  gold : Int32,
  hp : Int32,
  xp : Int32,
  item : Bool,
) -> ContractChoiceDef {
  { label, detail, gold, hp, xp, item, }
}

///|
let contract_table : Array[ContractDef] = [
  {
    id: 0,
    title: "城南急件",
    client: "哪都通 · 临时委托",
    brief: "旧仓库的纸人又动了，今晚需要一名临时工守到天亮。",
    choices: [
      contract_choice(
        "接下急件", "获得 7 炁币，失去 4 命数", 7, -4, 0, false,
      ),
      contract_choice(
        "只收订金", "获得 3 炁币，不冒这个险", 3, 0, 0, false,
      ),
      contract_choice(
        "婉拒这单", "不接委托，保持当前资源", 0, 0, 0, false,
      ),
    ],
  },
  {
    id: 1,
    title: "黑市法器",
    client: "全性 · 匿名卖家",
    brief: "有人把来路不明的法器摆在馄饨摊后巷，价钱只谈一次。",
    choices: [
      contract_choice(
        "黑市淘货", "失去 5 炁币，获得 1 件随机法器", -5, 0, 0, true,
      ),
      contract_choice(
        "顺走一页", "获得 2 炁币，失去 3 命数", 2, -3, 0, false,
      ),
      contract_choice(
        "婉拒这单", "不碰来路不明的货，保持当前资源", 0, 0, 0,
        false,
      ),
    ],
  },
  {
    id: 2,
    title: "天师问卜",
    client: "天师府 · 老道士",
    brief: "老天师看了你一眼，说你的命格还缺一道镇纸的符。",
    choices: [
      contract_choice(
        "求一道符", "失去 3 炁币，获得 1 件随机法器", -3, 0, 0, true,
      ),
      contract_choice(
        "捐香火", "失去 4 炁币，回复 6 命数", -4, 6, 0, false,
      ),
      contract_choice(
        "婉拒这单", "不求符，保持当前资源", 0, 0, 0, false,
      ),
    ],
  },
  {
    id: 3,
    title: "机关试炼",
    client: "武侯派 · 诸葛门人",
    brief: "新扎的机关傀儡还差一个敢走进去的人，赢了算你的本事。",
    choices: [
      contract_choice(
        "闯阵", "获得 5 经验，失去 5 命数", 0, -5, 5, false,
      ),
      contract_choice(
        "稳扎稳打", "获得 2 经验，毫发无伤", 0, 0, 2, false,
      ),
      contract_choice(
        "婉拒这单", "不接试炼，保持当前资源", 0, 0, 0, false,
      ),
    ],
  },
  {
    id: 4,
    title: "天下会调停",
    client: "天下会 · 风家管事",
    brief: "风家与王家的旧账堵在茶楼门口，缺一个说得上话的人。",
    choices: [
      contract_choice(
        "出面调停", "获得 5 炁币，回复 2 命数", 5, 2, 0, false,
      ),
      contract_choice(
        "收下谢礼", "获得 8 炁币，失去 4 命数", 8, -4, 0, false,
      ),
      contract_choice(
        "置身事外", "不趟浑水，保持当前资源", 0, 0, 0, false,
      ),
    ],
  },
  {
    id: 5,
    title: "旧书残卷",
    client: "八奇技 · 无名旧书摊",
    brief: "风掀开一本旧册，夹页上有一行炁路图，摊主装作没看见。",
    choices: [
      contract_choice(
        "买下残卷", "失去 6 炁币，获得 8 经验", -6, 0, 8, false,
      ),
      contract_choice(
        "抄录一页", "获得 4 经验，不买整本", 0, 0, 4, false,
      ),
      contract_choice(
        "婉拒这单", "不买残卷，保持当前资源", 0, 0, 0, false,
      ),
    ],
  },
]

///|
pub fn contract_def(id : Int32) -> ContractDef {
  if id >= 0 && id < contract_table.length() {
    contract_table[id]
  } else {
    contract_table[0]
  }
}

///|
pub fn contract_count() -> Int32 {
  contract_table.length()
}

///|
pub fn contract_defs() -> Array[ContractDef] {
  contract_table.copy()
}

///|
#derive(Eq, Debug)
pub(all) enum OpponentKind {
  Pve
  Pvp
  Boss
}

///|
#derive(Eq, Debug)
pub(all) struct OpponentDef {
  round : Int32
  name : String
  kind : OpponentKind
  factions : Array[Faction]
  trait_text : String
  flavor : String
  base_damage : Int32
  unit_count : Int32
}

///|
let opponent_table : Array[OpponentDef] = [
  {
    round: 1,
    name: "异人暴动 · 傀儡",
    kind: Pve,
    factions: [Nadutong],
    trait_text: "散阵傀儡",
    flavor: "旧仓库里的纸人忽然睁了眼。",
    base_damage: 2,
    unit_count: 2,
  },
  {
    round: 2,
    name: "异人暴动 · 傀儡",
    kind: Pve,
    factions: [Quanxing],
    trait_text: "躁动机关",
    flavor: "符线乱颤，火从铁壳里漏出来。",
    base_damage: 2,
    unit_count: 3,
  },
  {
    round: 3,
    name: "全性 · 沈冲",
    kind: Pvp,
    factions: [Quanxing],
    trait_text: "飞刀切后",
    flavor: "他笑着数你的破绽，刀比声音快。",
    base_damage: 4,
    unit_count: 4,
  },
  {
    round: 4,
    name: "天下会 · 风星潼",
    kind: Pvp,
    factions: [Tianxiahui],
    trait_text: "通灵远程",
    flavor: "灵体在灯影里排队，替你数命。",
    base_damage: 4,
    unit_count: 4,
  },
  {
    round: 5,
    name: "武侯派 · 诸葛青",
    kind: Pvp,
    factions: [Wuhou],
    trait_text: "炎爆法阵",
    flavor: "青色的火不烫手，只烧退路。",
    base_damage: 5,
    unit_count: 5,
  },
  {
    round: 6,
    name: "天师府 · 张灵玉",
    kind: Pvp,
    factions: [Tianshi],
    trait_text: "水脏雷壁",
    flavor: "雷在水里走，盾在雷里生。",
    base_damage: 5,
    unit_count: 5,
  },
  {
    round: 7,
    name: "秘藏守卫 · 傀儡",
    kind: Pve,
    factions: [Wuhou, Tianshi],
    trait_text: "藏品反噬",
    flavor: "守藏者的机关还在等一句口令。",
    base_damage: 3,
    unit_count: 5,
  },
  {
    round: 8,
    name: "全性 · 夏禾",
    kind: Pvp,
    factions: [Quanxing],
    trait_text: "刮骨刺后",
    flavor: "她抬手时，你的后排已经空了。",
    base_damage: 6,
    unit_count: 6,
  },
  {
    round: 9,
    name: "天下会 · 风正豪",
    kind: Pvp,
    factions: [Tianxiahui],
    trait_text: "拘灵重前",
    flavor: "灵压落地，前排像被山按住。",
    base_damage: 6,
    unit_count: 6,
  },
  {
    round: 10,
    name: "武侯派 · 王也",
    kind: Pvp,
    factions: [Wuhou],
    trait_text: "风后时停",
    flavor: "他把你的下一步，先走完了。",
    base_damage: 6,
    unit_count: 7,
  },
  {
    round: 11,
    name: "八奇技守卫 · 傀儡",
    kind: Pve,
    factions: [Tianshi, Wuhou, Quanxing],
    trait_text: "八技残阵",
    flavor: "最后一道门，锁着八种不传之技。",
    base_damage: 3,
    unit_count: 7,
  },
  {
    round: 12,
    name: "天师府 · 张之维",
    kind: Boss,
    factions: [Tianshi],
    trait_text: "天师度",
    flavor: "老天师只说一句：再走一步看看。",
    base_damage: 8,
    unit_count: 7,
  },
]

///|
pub fn opponent_def(round : Int32) -> OpponentDef {
  let index = round.max(1).min(12) - 1
  opponent_table[index]
}

///|
pub fn opponent_count() -> Int32 {
  12
}

///|
pub fn opponent_name(round : Int32) -> String {
  opponent_def(round).name
}

///|
pub fn opponent_kind_name(kind : OpponentKind) -> String {
  match kind {
    Pve => "PvE"
    Pvp => "PvP"
    Boss => "Boss"
  }
}

///|
pub fn threshold_text(stage : Int32, faction : Bool) -> String {
  if faction {
    match stage {
      1 => "2 件套"
      2 => "3 件套"
      _ => "4 件套"
    }
  } else if stage >= 3 {
    "3 件套"
  } else {
    "2 件套"
  }
}
