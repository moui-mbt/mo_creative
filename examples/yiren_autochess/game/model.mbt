///|
#derive(Eq, Debug)
pub(all) enum Screen {
  Title
  Planning
  Combat
  Result
  Augment
  ItemDraft
  Contract
  Scout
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
  ScoutButton
  ScoutCloseButton
  RefreshButton
  BuyXpButton
  LockShopButton
  AutoDeployButton
  FightButton
  ContinueButton
  RestartButton
  SpeedButton
  MuteButton
  SellButton
  TimeStopButton
  BackTitleButton
  DifficultyHit(Int32)
  ShopHit(Int32)
  BenchHit(Int32)
  BoardHit(Int32)
  ItemHit(Int32)
  AugmentHit(Int32)
  ItemDraftHit(Int32)
  ContractHit(Int32)
}

///|
#derive(Eq, Debug)
pub(all) enum SoundEvent {
  Click
  Buy
  Merge
  Fight
  Win
  Lose
  Augment
  TimeStop
  Start
  Reroll
  Error
}

///|
pub fn sound_id(event : SoundEvent) -> Int32 {
  match event {
    Click => 0
    Buy => 1
    Merge => 2
    Fight => 3
    Win => 4
    Lose => 5
    Augment => 6
    TimeStop => 7
    Start => 8
    Reroll => 9
    Error => 10
  }
}

///|
#derive(Eq, Debug)
pub(all) enum DragSource {
  DragNone
  DragBench
  DragBoard
}

///|
#derive(Eq, Debug)
pub(all) struct DragState {
  mut active : Bool
  mut uid : Int32
  mut source : DragSource
  mut start_x : Double
  mut start_y : Double
  mut x : Double
  mut y : Double
  mut moved : Bool
}

///|
fn empty_drag() -> DragState {
  {
    active: false,
    uid: -1,
    source: DragNone,
    start_x: 0.0,
    start_y: 0.0,
    x: 0.0,
    y: 0.0,
    moved: false,
  }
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
pub(all) struct DamageLine {
  unit_id : Int32
  name : String
  amount : Double
}

///|
#derive(Eq, Debug)
pub(all) struct RoundRecord {
  round : Int32
  win : Bool
  draw : Bool
  damage : Int32
  hp_after : Int32
  gold_after : Int32
  player_alive : Int32
  enemy_alive : Int32
  total_damage : Double
  mvp_name : String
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
  top_damage : Array[DamageLine]
}

///|
pub(all) struct YirenRun {
  mut seed : UInt32
  mut rng : @engine.Rng
  mut event_rng : @engine.Rng
  mut screen : Screen
  mut difficulty : Difficulty
  mut difficulty_dirty : Bool
  mut help_return : Screen
  mut scout_return : Screen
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
  mut shop_locked : Bool
  mut round_free_reroll_used : Bool
  mut selection : Selection
  mut hover : HitTarget
  mut pressed : HitTarget
  mut result : ResultInfo?
  mut augment_choices : Array[Int32]
  mut pending_augment : Bool
  mut item_choices : Array[Int32]
  mut pending_item_draft : Bool
  mut contract_id : Int32
  mut pending_contract : Bool
  mut contracts_seen : Array[Int32]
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
  mut drag : DragState
  mut sounds : Array[SoundEvent]
  mut best_round : Int32
  mut best_hp : Int32
  mut runs : Int32
  mut wins : Int32
  mut tier_records : Array[Int32]
  mut achievements : Int32
  mut record_saved : Bool
  mut log : Array[String]
  mut last_round_start_at : Double
  mut history : Array[RoundRecord]
  mut damage_board : Array[DamageLine]
}

///|
pub fn YirenRun::new(seed~ : UInt32 = 424242) -> YirenRun {
  let run : YirenRun = {
    seed,
    rng: @engine.Rng::new(seed),
    event_rng: @engine.Rng::new(seed ^ 0x9E3779B9U),
    screen: Title,
    difficulty: Adept,
    difficulty_dirty: false,
    help_return: Title,
    scout_return: Planning,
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
    shop_locked: false,
    round_free_reroll_used: false,
    selection: NoneSelected,
    hover: Nothing,
    pressed: Nothing,
    result: None,
    augment_choices: [],
    pending_augment: false,
    item_choices: [],
    pending_item_draft: false,
    contract_id: -1,
    pending_contract: false,
    contracts_seen: [],
    combat: None,
    speed: 1,
    time_stop_active: false,
    time_stop_used: false,
    time_stop_source: -1,
    help_page: 0,
    muted: false,
    time: 0.0,
    last_now_ms: 0.0,
    has_clock: false,
    tick_accumulator: 0.0,
    state_version: 1,
    announcement: "异人棋局。按 Enter 或点击开始棋局。",
    announce_dirty: true,
    reduced_motion: false,
    drag: empty_drag(),
    sounds: [],
    best_round: 0,
    best_hp: 0,
    runs: 0,
    wins: 0,
    tier_records: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    achievements: 0,
    record_saved: false,
    log: ["异人棋局 · 一人之下"],
    last_round_start_at: 0.0,
    history: [],
    damage_board: [],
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
pub fn YirenRun::difficulty(self : YirenRun) -> Difficulty {
  self.difficulty
}

///|
pub fn YirenRun::max_hp(self : YirenRun) -> Int32 {
  difficulty_start_hp(self.difficulty)
}

///|
pub fn YirenRun::difficulty_dirty(self : YirenRun) -> Bool {
  self.difficulty_dirty
}

///|
pub fn YirenRun::take_difficulty_dirty(self : YirenRun) -> Bool {
  let dirty = self.difficulty_dirty
  self.difficulty_dirty = false
  dirty
}

///|
/// Applies a tier without announcing it. Used when loading the persisted
/// preference at startup.
pub fn YirenRun::apply_difficulty(
  self : YirenRun,
  difficulty : Difficulty,
) -> Unit {
  if self.difficulty != difficulty {
    self.difficulty = difficulty
    if self.screen == Title {
      self.hp = difficulty_start_hp(difficulty)
    }
    self.state_version = self.state_version + 1
  }
}

///|
pub fn YirenRun::choose_difficulty(
  self : YirenRun,
  difficulty : Difficulty,
) -> Bool {
  if self.screen != Title {
    return false
  }
  if self.difficulty == difficulty {
    self.bump("难度保持 \{difficulty_name(difficulty)}")
    return true
  }
  self.difficulty = difficulty
  self.difficulty_dirty = true
  self.hp = difficulty_start_hp(difficulty)
  self.bump(
    "难度 \{difficulty_name(difficulty)} · \{difficulty_tagline(difficulty)}",
  )
  self.push_sound(Click)
  true
}

///|
pub fn YirenRun::cycle_difficulty(self : YirenRun) -> Bool {
  if self.screen != Title {
    return false
  }
  self.choose_difficulty(difficulty_next(self.difficulty))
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
pub fn YirenRun::history(self : YirenRun) -> Array[RoundRecord] {
  self.history.copy()
}

///|
pub fn YirenRun::damage_board(self : YirenRun) -> Array[DamageLine] {
  self.damage_board.copy()
}

///|
pub fn YirenRun::total_player_damage(self : YirenRun) -> Double {
  let mut total = 0.0
  for line in self.damage_board {
    total = total + line.amount
  }
  total
}

///|
pub fn YirenRun::augment_choices(self : YirenRun) -> Array[Int32] {
  self.augment_choices.copy()
}

///|
pub fn YirenRun::item_choices(self : YirenRun) -> Array[Int32] {
  self.item_choices.copy()
}

///|
pub fn YirenRun::contract(self : YirenRun) -> Int32 {
  self.contract_id
}

///|
pub fn YirenRun::pending_contract(self : YirenRun) -> Bool {
  self.pending_contract
}

///|
pub fn YirenRun::contract_choice_count(self : YirenRun) -> Int32 {
  if self.contract_id < 0 {
    0
  } else {
    contract_def(self.contract_id).choices.length()
  }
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
pub fn YirenRun::shop_locked(self : YirenRun) -> Bool {
  self.shop_locked
}

///|
pub fn YirenRun::combat(self : YirenRun) -> CombatState? {
  self.combat
}

///|
pub fn YirenRun::deploy_cap(self : YirenRun) -> Int32 {
  let mut cap = self.level
  for augment in self.augments {
    let def = augment_def(augment)
    if def.kind == ExtraDeploy {
      cap = cap + def.value.to_int()
    }
  }
  cap.min(9)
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
pub fn YirenRun::drag(self : YirenRun) -> DragState {
  self.drag
}

///|
pub fn YirenRun::drag_active(self : YirenRun) -> Bool {
  self.drag.active
}

///|
pub fn YirenRun::push_sound(self : YirenRun, event : SoundEvent) -> Unit {
  if self.muted {
    return
  }
  self.sounds.push(event)
  while self.sounds.length() > 12 {
    ignore(self.sounds.remove(0))
  }
}

///|
pub fn YirenRun::take_sounds(self : YirenRun) -> Array[SoundEvent] {
  let events = self.sounds
  self.sounds = []
  events
}

///|
pub fn YirenRun::best_round(self : YirenRun) -> Int32 {
  self.best_round
}

///|
pub fn YirenRun::best_hp(self : YirenRun) -> Int32 {
  self.best_hp
}

///|
pub fn YirenRun::runs(self : YirenRun) -> Int32 {
  self.runs
}

///|
pub fn YirenRun::wins(self : YirenRun) -> Int32 {
  self.wins
}

///|
pub fn YirenRun::set_records(
  self : YirenRun,
  best_round : Int32,
  best_hp : Int32,
  runs : Int32,
  wins : Int32,
) -> Unit {
  self.best_round = best_round
  self.best_hp = best_hp
  self.runs = runs
  self.wins = wins
}

///|
fn tier_offset(difficulty : Difficulty) -> Int32 {
  difficulty_id(difficulty) * 4
}

///|
pub fn YirenRun::tier_record_at(self : YirenRun, index : Int32) -> Int32 {
  if index < 0 || index >= self.tier_records.length() {
    0
  } else {
    self.tier_records[index]
  }
}

///|
pub fn YirenRun::tier_best_round(
  self : YirenRun,
  difficulty : Difficulty,
) -> Int32 {
  self.tier_records[tier_offset(difficulty)]
}

///|
pub fn YirenRun::tier_best_hp(
  self : YirenRun,
  difficulty : Difficulty,
) -> Int32 {
  self.tier_records[tier_offset(difficulty) + 1]
}

///|
pub fn YirenRun::tier_runs(self : YirenRun, difficulty : Difficulty) -> Int32 {
  self.tier_records[tier_offset(difficulty) + 2]
}

///|
pub fn YirenRun::tier_wins(self : YirenRun, difficulty : Difficulty) -> Int32 {
  self.tier_records[tier_offset(difficulty) + 3]
}

///|
pub fn YirenRun::set_tier_records(
  self : YirenRun,
  records : Array[Int32],
) -> Unit {
  for index in 0..<12 {
    self.tier_records[index] = if index < records.length() {
      records[index].max(0)
    } else {
      0
    }
  }
}

///|
pub fn YirenRun::tier_records_all_zero(self : YirenRun) -> Bool {
  for value in self.tier_records {
    if value != 0 {
      return false
    }
  }
  true
}

///|
/// Older builds stored one global record. Treat it as 修行 history the first
/// time per-tier records are loaded.
pub fn YirenRun::inherit_legacy_records(self : YirenRun) -> Bool {
  if !self.tier_records_all_zero() || self.runs == 0 {
    return false
  }
  let offset = tier_offset(Adept)
  self.tier_records[offset] = self.best_round
  self.tier_records[offset + 1] = self.best_hp
  self.tier_records[offset + 2] = self.runs
  self.tier_records[offset + 3] = self.wins
  self.state_version = self.state_version + 1
  true
}

///|
pub fn YirenRun::achievements(self : YirenRun) -> Int32 {
  self.achievements
}

///|
pub fn YirenRun::achievement_total(self : YirenRun) -> Int32 {
  achievement_count_in(self.achievements)
}

///|
pub fn YirenRun::has_achievement(self : YirenRun, id : Int32) -> Bool {
  achievement_has(self.achievements, id)
}

///|
pub fn YirenRun::apply_achievements(self : YirenRun, mask : Int32) -> Unit {
  let sanitized = mask & achievement_mask_all()
  if self.achievements != sanitized {
    self.achievements = sanitized
    self.state_version = self.state_version + 1
  }
}

///|
pub fn YirenRun::complete_record(self : YirenRun) -> Bool {
  if self.record_saved {
    return false
  }
  if self.screen != GameOver && self.screen != Victory {
    return false
  }
  self.record_saved = true
  self.runs = self.runs + 1
  let offset = tier_offset(self.difficulty)
  self.tier_records[offset + 2] = self.tier_records[offset + 2] + 1
  if self.screen == Victory {
    self.wins = self.wins + 1
    self.tier_records[offset + 3] = self.tier_records[offset + 3] + 1
    self.best_round = 12
    self.tier_records[offset] = 12
    if self.hp > self.best_hp {
      self.best_hp = self.hp
    }
    if self.hp > self.tier_records[offset + 1] {
      self.tier_records[offset + 1] = self.hp
    }
  } else if self.round > self.best_round {
    self.best_round = self.round
  }
  if self.round > self.tier_records[offset] {
    self.tier_records[offset] = self.round
  }
  let previous = self.achievements
  let earned = evaluate_achievements(self)
  self.achievements = self.achievements | earned
  let unlocked : Array[String] = []
  for id in 0..<ACHIEVEMENT_COUNT {
    if achievement_has(earned, id) && !achievement_has(previous, id) {
      unlocked.push(achievement_name(id))
      self.push_log("成就解锁 · \{achievement_name(id)}")
    }
  }
  if unlocked.length() > 0 {
    self.bump("成就解锁 · \{unlocked.join("、")}")
  }
  self.state_version = self.state_version + 1
  true
}

///|
pub fn YirenRun::set_muted(self : YirenRun, value : Bool) -> Unit {
  if self.muted != value {
    self.muted = value
    if value {
      self.sounds = []
    } else {
      self.push_sound(Click)
    }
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
pub fn YirenRun::owned_unit(self : YirenRun, uid : Int32) -> OwnedUnit? {
  for unit in self.board {
    if unit.uid == uid {
      return Some(unit)
    }
  }
  for unit in self.bench {
    if unit.uid == uid {
      return Some(unit)
    }
  }
  None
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
    ItemDraft => "itemdraft"
    Contract => "contract"
    Scout => "scout"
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
