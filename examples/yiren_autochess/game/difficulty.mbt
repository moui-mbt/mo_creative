///|
/// Difficulty is a run-level modifier: it sets starting HP and scales enemy
/// combat stats. Boss content itself stays at its authored numbers.
#derive(Eq, Debug)
pub(all) enum Difficulty {
  Initiate
  Adept
  Nightmare
}

///|
pub fn difficulty_count() -> Int32 {
  3
}

///|
pub fn difficulty_id(difficulty : Difficulty) -> Int32 {
  match difficulty {
    Initiate => 0
    Adept => 1
    Nightmare => 2
  }
}

///|
pub fn difficulty_from_id(id : Int32) -> Difficulty {
  match id {
    0 => Initiate
    2 => Nightmare
    _ => Adept
  }
}

///|
pub fn difficulty_name(difficulty : Difficulty) -> String {
  match difficulty {
    Initiate => "入门"
    Adept => "修行"
    Nightmare => "绝境"
  }
}

///|
pub fn difficulty_tagline(difficulty : Difficulty) -> String {
  match difficulty {
    Initiate => "命 45 · 敌 88%"
    Adept => "命 40 · 敌 100%"
    Nightmare => "命 35 · 敌 112%"
  }
}

///|
pub fn difficulty_start_hp(difficulty : Difficulty) -> Int32 {
  match difficulty {
    Initiate => 45
    Adept => MAX_HP
    Nightmare => 35
  }
}

///|
pub fn difficulty_enemy_scale(difficulty : Difficulty) -> Double {
  match difficulty {
    Initiate => 0.88
    Adept => 1.0
    Nightmare => 1.12
  }
}

///|
pub fn difficulty_next(difficulty : Difficulty) -> Difficulty {
  difficulty_from_id((difficulty_id(difficulty) + 1) % difficulty_count())
}
