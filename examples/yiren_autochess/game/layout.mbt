///|
/// Logical 1280x720 geometry shared by hit testing and painting. Keeping it in
/// the rules package guarantees a click and its visible target cannot drift.

///|
pub const LOGICAL_WIDTH : Double = 1280.0

///|
pub const LOGICAL_HEIGHT : Double = 720.0

///|
pub const BOARD_X : Double = 20.0

///|
pub const BOARD_Y : Double = 64.0

///|
pub const BOARD_W : Double = 750.0

///|
pub const BOARD_H : Double = 456.0

///|
pub const BOARD_HEX_RADIUS : Double = 44.0

///|
#derive(Eq, Debug)
pub(all) struct Rect {
  x : Double
  y : Double
  w : Double
  h : Double
}

///|
pub fn Rect::contains(self : Rect, x : Double, y : Double) -> Bool {
  x >= self.x && x <= self.x + self.w && y >= self.y && y <= self.y + self.h
}

///|
fn rect(x : Double, y : Double, w : Double, h : Double) -> Rect {
  { x, y, w, h, }
}

///|
pub fn board_center(pos : Int32) -> (Double, Double) {
  let row = pos / BOARD_COLS
  let col = pos % BOARD_COLS
  let x = 395.0 +
    (col - 3).to_double() * 76.0 +
    (if row % 2 == 1 { 38.0 } else { 0.0 })
  let y = 204.0 + row.to_double() * 64.0
  (x, y)
}

///|
pub fn board_hit(x : Double, y : Double) -> Int32 {
  let mut best = -1
  let mut best_distance = 2.0
  for pos in 0..<BOARD_CELLS {
    let (cx, cy) = board_center(pos)
    let dx = (x - cx) / 46.0
    let dy = (y - cy) / 33.0
    let distance = dx * dx + dy * dy
    if distance <= 1.0 && distance < best_distance {
      best_distance = distance
      best = pos
    }
  }
  best
}

///|
pub fn shop_rect(index : Int32) -> Rect {
  rect(20.0 + index.to_double() * 200.0, 606.0, 190.0, 100.0)
}

///|
pub fn bench_rect(index : Int32) -> Rect {
  rect(20.0 + index.to_double() * 82.0, 532.0, 78.0, 54.0)
}

///|
pub fn item_rect(index : Int32) -> Rect {
  let column = index % 5
  let row = index / 5
  rect(
    802.0 + column.to_double() * 88.0,
    414.0 + row.to_double() * 38.0,
    80.0,
    32.0,
  )
}

///|
pub fn top_speed_rect() -> Rect {
  rect(1128.0, 14.0, 54.0, 28.0)
}

///|
pub fn top_scout_rect() -> Rect {
  rect(1066.0, 14.0, 52.0, 28.0)
}

///|
pub fn top_help_rect() -> Rect {
  rect(1188.0, 14.0, 44.0, 28.0)
}

///|
pub fn top_mute_rect() -> Rect {
  rect(1238.0, 14.0, 34.0, 28.0)
}

///|
pub fn refresh_rect() -> Rect {
  rect(1020.0, 606.0, 118.0, 44.0)
}

///|
pub fn buy_xp_rect() -> Rect {
  rect(1142.0, 606.0, 118.0, 44.0)
}

///|
pub fn auto_deploy_rect() -> Rect {
  rect(1020.0, 660.0, 118.0, 44.0)
}

///|
pub fn fight_rect() -> Rect {
  rect(1142.0, 660.0, 118.0, 44.0)
}

///|
pub fn sell_rect() -> Rect {
  rect(1128.0, 574.0, 118.0, 32.0)
}

///|
pub fn shop_lock_rect() -> Rect {
  rect(1020.0, 574.0, 100.0, 32.0)
}

///|
pub fn time_stop_rect() -> Rect {
  rect(642.0, 78.0, 112.0, 30.0)
}

///|
pub fn continue_rect() -> Rect {
  rect(540.0, 486.0, 200.0, 44.0)
}

///|
pub fn restart_rect() -> Rect {
  rect(430.0, 500.0, 220.0, 48.0)
}

///|
pub fn back_title_rect() -> Rect {
  rect(670.0, 500.0, 220.0, 48.0)
}

///|
pub fn title_start_rect() -> Rect {
  rect(500.0, 500.0, 280.0, 52.0)
}

///|
pub fn title_help_rect() -> Rect {
  rect(500.0, 562.0, 280.0, 42.0)
}

///|
pub fn title_difficulty_rect(index : Int32) -> Rect {
  rect(500.0 + index.to_double() * 96.0, 418.0, 88.0, 42.0)
}

///|
pub fn augment_rect(index : Int32) -> Rect {
  rect(178.0 + index.to_double() * 320.0, 258.0, 300.0, 214.0)
}

///|
pub fn item_draft_rect(index : Int32) -> Rect {
  augment_rect(index)
}

///|
pub fn contract_rect(index : Int32) -> Rect {
  augment_rect(index)
}

///|
pub fn help_close_rect() -> Rect {
  rect(1080.0, 84.0, 110.0, 36.0)
}

///|
pub fn help_prev_rect() -> Rect {
  rect(360.0, 620.0, 130.0, 40.0)
}

///|
pub fn help_next_rect() -> Rect {
  rect(790.0, 620.0, 130.0, 40.0)
}

///|
pub fn scout_close_rect() -> Rect {
  rect(1070.0, 86.0, 100.0, 34.0)
}
