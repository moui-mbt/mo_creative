///|
#derive(Eq, Debug)
pub(all) enum Screen {
  Title
  Planning
  Combat
  Result
  Augment
  GameOver
  Victory
  Help
}

///|
#derive(Eq, Debug)
pub(all) enum Phase {
  Prepare
  Fight
}

///|
#derive(Eq, Debug)
pub(all) enum Selection {
  NoneSelected
  ShopSelected(Int32)
  BenchSelected(Int32)
  BoardSelected(Int32)
  ItemSelected(Int32)
  AugmentSelected(Int32)
}

///|
#derive(Eq, Debug)
pub(all) enum HitTarget {
  Nothing
  StartButton
  HelpButton
  CloseHelpButton
  HelpNextButton
  HelpPrevButton
  RefreshButton
  BuyXpButton
  AutoDeployButton
  FightButton
  ContinueButton
  RestartButton
  SpeedButton
  MuteButton
  SellButton
  TimeStopButton
  ShopHit(Int32)
  BenchHit(Int32)
  BoardHit(Int32)
  ItemHit(Int32)
  AugmentHit(Int32)
}

///|
#derive(Eq, Debug)
pub(all) struct OwnedUnit {
  mut uid : Int32
  mut unit_id : Int32
  mut star : Int32
  mut pos : Int32
  mut items : Array[Int32]
}

///|
#derive(Eq, Debug)
pub(all) struct ShopSlot {
  mut unit_id : Int32
  mut sold : Bool
}

///|
#derive(Eq, Debug)
pub(all) struct ResultInfo {
  round : Int32
  win : Bool
  draw : Bool
  damage : Int32
  base_reward : Int32
  interest : Int32
  streak_reward : Int32
  win_reward : Int32
  player_alive : Int32
  enemy_alive : Int32
  total_damage : Double
  mvp_name : String
  seconds : Double
  opponent_name : String
}

///|
pub(all) struct YirenRun {
  mut seed : UInt32
  mut rng : @engine.Rng
  mut screen : Screen
  mut help_return : Screen
  mut round : Int32
  mut phase : Phase
  mut hp : Int32
  mut gold : Int32
  mut level : Int32
  mut xp : Int32
  mut streak : Int32
  mut next_uid : Int32
  mut bench : Array[OwnedUnit]
  mut board : Array[OwnedUnit]
  mut enemy_preview : Array[OwnedUnit]
  mut items : Array[Int32]
  mut augments : Array[Int32]
  mut shop : Array[ShopSlot]
  mut pool : Array[Int32]
  mut selection : Selection
  mut hover : HitTarget
  mut pressed : HitTarget
  mut result : ResultInfo?
  mut augment_choices : Array[Int32]
  mut pending_augment : Bool
  mut combat : CombatState?
  mut speed : Int32
  mut time_stop_active : Bool
  mut time_stop_used : Bool
  mut time_stop_source : Int32
  mut help_page : Int32
  mut muted : Bool
  mut time : Double
  mut last_now_ms : Double
  mut has_clock : Bool
  mut tick_accumulator : Double
  mut state_version : Int32
  mut announcement : String
  mut announce_dirty : Bool
  mut reduced_motion : Bool
  mut log : Array[String]
  mut last_round_start_at : Double
}

///|
pub fn YirenRun::new(seed~ : UInt32 = 424242) -> YirenRun {
  let run : YirenRun = {
    seed,
    rng: @engine.Rng::new(seed),
    screen: Title,
    help_return: Title,
    round: 1,
    phase: Prepare,
    hp: 40,
    gold: 10,
    level: 3,
    xp: 0,
    streak: 0,
    next_uid: 1,
    bench: [],
    board: [],
    enemy_preview: [],
    items: [],
    augments: [],
    shop: [],
    pool: [30, 25, 20, 15, 10],
    selection: NoneSelected,
    hover: Nothing,
    pressed: Nothing,
    result: None,
    augment_choices: [],
    pending_augment: false,
    combat: None,
    speed: 1,
    time_stop_active: false,
    time_stop_used: false,
    time_stop_source: -1,
    help_page: 0,
    muted: true,
    time: 0.0,
    last_now_ms: 0.0,
    has_clock: false,
    tick_accumulator: 0.0,
    state_version: 1,
    announcement: "异人棋局。按 Enter 或点击开始棋局。",
    announce_dirty: true,
    reduced_motion: false,
    log: ["异人棋局 · 一人之下"],
    last_round_start_at: 0.0,
  }
  run
}

///|
pub fn YirenRun::state_version(self : YirenRun) -> Int32 {
  self.state_version
}

///|
pub fn YirenRun::screen(self : YirenRun) -> Screen {
  self.screen
}

///|
pub fn YirenRun::round(self : YirenRun) -> Int32 {
  self.round
}

///|
pub fn YirenRun::phase(self : YirenRun) -> Phase {
  self.phase
}

///|
pub fn YirenRun::hp(self : YirenRun) -> Int32 {
  self.hp
}

///|
pub fn YirenRun::gold(self : YirenRun) -> Int32 {
  self.gold
}

///|
pub fn YirenRun::level(self : YirenRun) -> Int32 {
  self.level
}

///|
pub fn YirenRun::xp(self : YirenRun) -> Int32 {
  self.xp
}

///|
pub fn YirenRun::streak(self : YirenRun) -> Int32 {
  self.streak
}

///|
pub fn YirenRun::seed(self : YirenRun) -> UInt32 {
  self.seed
}

///|
pub fn YirenRun::speed(self : YirenRun) -> Int32 {
  self.speed
}

///|
pub fn YirenRun::selection(self : YirenRun) -> Selection {
  self.selection
}

///|
pub fn YirenRun::hover(self : YirenRun) -> HitTarget {
  self.hover
}

///|
pub fn YirenRun::pressed(self : YirenRun) -> HitTarget {
  self.pressed
}

///|
pub fn YirenRun::result(self : YirenRun) -> ResultInfo? {
  self.result
}

///|
pub fn YirenRun::augment_choices(self : YirenRun) -> Array[Int32] {
  self.augment_choices.copy()
}

///|
pub fn YirenRun::items(self : YirenRun) -> Array[Int32] {
  self.items.copy()
}

///|
pub fn YirenRun::augments(self : YirenRun) -> Array[Int32] {
  self.augments.copy()
}

///|
pub fn YirenRun::bench(self : YirenRun) -> Array[OwnedUnit] {
  self.bench.copy()
}

///|
pub fn YirenRun::board(self : YirenRun) -> Array[OwnedUnit] {
  self.board.copy()
}

///|
pub fn YirenRun::enemy_preview(self : YirenRun) -> Array[OwnedUnit] {
  self.enemy_preview.copy()
}

///|
pub fn YirenRun::shop(self : YirenRun) -> Array[ShopSlot] {
  self.shop.copy()
}

///|
pub fn YirenRun::combat(self : YirenRun) -> CombatState? {
  self.combat
}

///|
pub fn YirenRun::deploy_cap(self : YirenRun) -> Int32 {
  self.level
}

///|
pub fn YirenRun::log(self : YirenRun) -> Array[String] {
  self.log.copy()
}

///|
pub fn YirenRun::muted(self : YirenRun) -> Bool {
  self.muted
}

///|
pub fn YirenRun::time_stop_active(self : YirenRun) -> Bool {
  self.time_stop_active
}

///|
pub fn YirenRun::time_stop_used(self : YirenRun) -> Bool {
  self.time_stop_used
}

///|
pub fn YirenRun::reduced_motion(self : YirenRun) -> Bool {
  self.reduced_motion
}

///|
pub fn YirenRun::set_reduced_motion(self : YirenRun, value : Bool) -> Unit {
  if self.reduced_motion != value {
    self.reduced_motion = value
    self.state_version = self.state_version + 1
  }
}

///|
pub fn YirenRun::set_muted(self : YirenRun, value : Bool) -> Unit {
  if self.muted != value {
    self.muted = value
    self.bump("静音状态已切换")
  }
}

///|
pub fn YirenRun::bump(self : YirenRun, message : String) -> Unit {
  self.state_version = self.state_version + 1
  self.announcement = message
  self.announce_dirty = true
}

///|
pub fn YirenRun::take_announcement(self : YirenRun) -> String {
  if self.announce_dirty {
    self.announce_dirty = false
    self.announcement
  } else {
    ""
  }
}

///|
pub fn YirenRun::push_log(self : YirenRun, line : String) -> Unit {
  self.log.push(line)
  while self.log.length() > 24 {
    ignore(self.log.remove(0))
  }
}

///|
pub fn YirenRun::unit_at(self : YirenRun, pos : Int32) -> OwnedUnit? {
  for unit in self.board {
    if unit.pos == pos {
      return Some(unit)
    }
  }
  None
}

///|
pub fn YirenRun::bench_unit(self : YirenRun, index : Int32) -> OwnedUnit? {
  if index >= 0 && index < self.bench.length() {
    Some(self.bench[index])
  } else {
    None
  }
}

///|
pub fn YirenRun::board_unit(self : YirenRun, index : Int32) -> OwnedUnit? {
  if index >= 0 && index < self.board.length() {
    Some(self.board[index])
  } else {
    None
  }
}

///|
pub fn YirenRun::selected_unit(self : YirenRun) -> OwnedUnit? {
  match self.selection {
    BenchSelected(index) =>
      if index >= 0 && index < self.bench.length() {
        Some(self.bench[index])
      } else {
        None
      }
    BoardSelected(index) =>
      if index >= 0 && index < self.board.length() {
        Some(self.board[index])
      } else {
        None
      }
    _ => None
  }
}

///|
pub fn YirenRun::shop_slot(self : YirenRun, index : Int32) -> ShopSlot? {
  if index >= 0 && index < self.shop.length() {
    Some(self.shop[index])
  } else {
    None
  }
}

///|
pub fn YirenRun::has_board_room(self : YirenRun) -> Bool {
  self.board.length() < self.deploy_cap()
}

///|
pub fn YirenRun::has_bench_room(self : YirenRun) -> Bool {
  self.bench.length() < 9
}

///|
pub fn YirenRun::item_count(self : YirenRun) -> Int32 {
  self.items.length()
}

///|
pub fn YirenRun::next_uid(self : YirenRun) -> Int32 {
  let uid = self.next_uid
  self.next_uid = self.next_uid + 1
  uid
}

///|
pub fn YirenRun::make_unit(self : YirenRun, unit_id : Int32) -> OwnedUnit {
  { uid: self.next_uid(), unit_id, star: 1, pos: -1, items: [], }
}

///|
pub fn YirenRun::is_finished(self : YirenRun) -> Bool {
  self.screen == GameOver || self.screen == Victory
}

///|
pub fn YirenRun::screen_name(self : YirenRun) -> String {
  match self.screen {
    Title => "title"
    Planning => "planning"
    Combat => "combat"
    Result => "result"
    Augment => "augment"
    GameOver => "gameover"
    Victory => "victory"
    Help => "help"
  }
}

///|
pub fn YirenRun::phase_name(self : YirenRun) -> String {
  match self.phase {
    Prepare => "prepare"
    Fight => "fight"
  }
}
