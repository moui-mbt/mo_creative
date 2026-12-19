///|
using @game {
  type AbilityKind,
  type ItemKind,
  type OwnedUnit,
  type Rect,
  type ResultInfo,
  type Role,
  type YirenRun,
  add_unit_for_test,
  add_xp,
  apply_hit,
  augment_def,
  augment_count,
  auto_deploy,
  auto_deploy_rect,
  begin_fight,
  bench_rect,
  board_center,
  board_hit,
  buy_shop_slot,
  buy_xp,
  buy_xp_rect,
  buyable_unit_count,
  back_title_rect,
  back_to_title,
  choose_augment,
  choose_contract,
  choose_item_draft,
  combat_mods,
  command_action,
  contract_count,
  contract_def,
  create_combat,
  damage_unit,
  difficulty_count,
  difficulty_from_id,
  difficulty_id,
  difficulty_name,
  difficulty_next,
  difficulty_start_hp,
  difficulty_tagline,
  enemy_budget,
  enemy_cost_cap,
  enemy_gold_budget,
  element_for_pos,
  element_name,
  equip_item,
  faction_ids,
  faction_count,
  faction_element,
  faction_name,
  fight_rect,
  generate_enemy,
  has_free_reroll,
  help_close_rect,
  help_next_rect,
  help_prev_rect,
  hit_test,
  interest_cap,
  interest_for,
  is_wonder_augment,
  is_refined_item,
  item_def,
  item_count,
  item_emblem_faction,
  item_rect,
  key_action,
  next_round,
  opponent_count,
  opponent_def,
  pool_size,
  pos_row,
  pointer_down,
  pointer_move,
  pointer_release_at,
  proceed_result,
  refresh_rect,
  refresh_cost,
  refresh_shop,
  refined_item_id,
  restart_rect,
  reroll_shop,
  resolve_merges,
  role_ids,
  role_name,
  round_income,
  sell_refund,
  sell_selected,
  shop_odds,
  shop_rect,
  scout_close_rect,
  start_game,
  state_json,
  step_combat,
  step_combat_state,
  streak_reward_for,
  synergy_statuses,
  time_stop_move,
  title_help_rect,
  title_difficulty_rect,
  title_start_rect,
  toggle_shop_lock,
  top_help_rect,
  top_mute_rect,
  top_scout_rect,
  top_speed_rect,
  unit_def,
  unit_defs,
  unit_on_home_cell,
  update_streak,
  xp_needed,
}

///|
fn fresh_run(seed : UInt32) -> YirenRun {
  let run = YirenRun::new(seed~)
  ignore(start_game(run))
  run
}

///|
fn combat_index(state : @game.CombatState, team : Int32) -> Int32 {
  let mut found = -1
  for index in 0..<state.units.length() {
    if found < 0 && state.units[index].team == team && state.units[index].alive {
      found = index
    }
  }
  found
}

///|
fn dummy_enemy(items : Array[Int32]) -> Array[OwnedUnit] {
  [{ uid: 500, unit_id: 10, star: 1, pos: 27, items, }]
}

///|
fn result_info(round : Int32, win : Bool) -> ResultInfo {
  {
    round,
    win,
    draw: false,
    damage: if win {
      0
    } else {
      4
    },
    base_reward: if win {
      6
    } else {
      5
    },
    interest: 0,
    streak_reward: 0,
    win_reward: if win {
      1
    } else {
      0
    },
    player_alive: if win {
      2
    } else {
      0
    },
    enemy_alive: if win {
      0
    } else {
      2
    },
    total_damage: 120.0,
    mvp_name: "徐三",
    seconds: 4.0,
    opponent_name: opponent_def(round).name,
    top_damage: [],
  }
}

///|
test "content contract keeps the requested roster and boss" {
  assert_eq(buyable_unit_count(), 40)
  assert_eq(faction_ids().length(), 5)
  assert_eq(role_ids().length(), 5)
  assert_eq(item_count(), 23)
  assert_eq(augment_count(), 38)
  assert_eq(opponent_count(), 12)
  assert_eq(unit_def(40).name, "张之维")
  assert_true(unit_def(40).boss_only)
  assert_eq(unit_def(32).name, "柳妍妍")
  assert_eq(unit_def(39).name, "田晋中")
  assert_eq(unit_def(24).name, "诸葛萌")
  assert_eq(unit_def(10).name, "冯宝宝")
  assert_eq(unit_def(15).name, "王也")
  assert_eq(faction_name(@game.Nadutong), "哪都通")
  assert_eq(role_name(@game.Assassin), "刺客")
  assert_eq(element_name(faction_element(@game.Nadutong)), "金")
  assert_eq(element_for_pos(1), @game.Wood)
  assert_true(unit_on_home_cell(10, 25))
  let abilities : Array[AbilityKind] = []
  for def in unit_defs() {
    if !abilities.contains(def.ability) {
      abilities.push(def.ability)
    }
  }
  assert_true(abilities.length() >= 6)
}

///|
test "difficulty tiers set starting hp and survive restart" {
  assert_eq(difficulty_count(), 3)
  assert_eq(difficulty_id(@game.Initiate), 0)
  assert_eq(difficulty_id(@game.Adept), 1)
  assert_eq(difficulty_id(@game.Nightmare), 2)
  assert_eq(difficulty_from_id(0), @game.Initiate)
  assert_eq(difficulty_from_id(9), @game.Adept)
  assert_eq(difficulty_name(@game.Initiate), "入门")
  assert_eq(difficulty_name(@game.Nightmare), "绝境")
  assert_eq(difficulty_tagline(@game.Nightmare), "命 35 · 敌 112%")
  assert_eq(difficulty_start_hp(@game.Initiate), 45)
  assert_eq(difficulty_start_hp(@game.Nightmare), 35)
  assert_eq(difficulty_next(@game.Initiate), @game.Adept)
  assert_eq(difficulty_next(@game.Nightmare), @game.Initiate)
  let run = YirenRun::new(seed=77U)
  assert_eq(run.difficulty(), @game.Adept)
  assert_eq(run.max_hp(), 40)
  assert_true(run.choose_difficulty(@game.Nightmare))
  assert_eq(run.max_hp(), 35)
  assert_eq(run.hp(), 35)
  assert_true(run.take_difficulty_dirty())
  assert_true(!run.take_difficulty_dirty())
  ignore(start_game(run))
  assert_eq(run.hp(), 35)
  run.restart()
  assert_eq(run.difficulty(), @game.Nightmare)
  assert_eq(run.hp(), 35)
  assert_eq(run.max_hp(), 35)
}

///|
test "difficulty selection is title-only and hit-testable" {
  let run = YirenRun::new(seed=78U)
  let rect = title_difficulty_rect(0)
  assert_eq(
    hit_test(run, rect.x + rect.w / 2.0, rect.y + rect.h / 2.0),
    @game.DifficultyHit(0),
  )
  assert_true(apply_hit(run, @game.DifficultyHit(0)))
  assert_eq(run.difficulty(), @game.Initiate)
  assert_true(key_action(run, 68, true))
  assert_eq(run.difficulty(), @game.Adept)
  ignore(start_game(run))
  assert_true(!apply_hit(run, @game.DifficultyHit(2)))
  assert_eq(run.difficulty(), @game.Adept)
  assert_true(!run.choose_difficulty(@game.Nightmare))
  assert_true(!run.cycle_difficulty())
}

///|
test "difficulty scales enemy combat stats at the combat layer" {
  let enemy = dummy_enemy([])
  let run = YirenRun::new(seed=79U)
  let standard = create_combat(run, [], enemy, 1, 79U)
  assert_true(run.choose_difficulty(@game.Initiate))
  let easy = create_combat(run, [], enemy, 1, 79U)
  assert_true(run.choose_difficulty(@game.Nightmare))
  let hard = create_combat(run, [], enemy, 1, 79U)
  assert_true(easy.units[0].max_hp < standard.units[0].max_hp)
  assert_true(standard.units[0].max_hp < hard.units[0].max_hp)
  assert_true(easy.units[0].ad < standard.units[0].ad)
  assert_true(standard.units[0].ad < hard.units[0].ad)
  assert_eq(unit_def(40).name, "张之维")
  assert_true(unit_def(40).boss_only)
}

///|
test "back to title keeps the tier and advances the seed" {
  let run = YirenRun::new(seed=80U)
  assert_true(run.choose_difficulty(@game.Initiate))
  ignore(start_game(run))
  assert_eq(run.hp(), 45)
  let seed = run.seed
  assert_true(!back_to_title(run))
  run.screen = @game.Victory
  run.hp = 0
  assert_eq(hit_test(run, 680.0, 510.0), @game.BackTitleButton)
  assert_eq(hit_test(run, 440.0, 510.0), @game.RestartButton)
  assert_true(back_to_title(run))
  assert_eq(run.screen, @game.Title)
  assert_eq(run.seed, seed + 1U)
  assert_eq(run.difficulty(), @game.Initiate)
  assert_eq(run.hp(), 45)
  ignore(start_game(run))
  assert_eq(run.hp(), 45)
  assert_true(!apply_hit(run, @game.BackTitleButton))
}

///|
test "difficulty is published in the additive state fields" {
  let run = YirenRun::new(seed=81U)
  assert_true(run.choose_difficulty(@game.Nightmare))
  let json = state_json(run)
  assert_true(json.contains("\"difficulty\":\"绝境\""))
  assert_true(json.contains("\"difficultyId\":2"))
  assert_true(json.contains("\"maxHp\":35"))
}

///|
test "faction emblems broaden synergy counting once per unit id" {
  let run = fresh_run(99U)
  run.level = 7
  ignore(add_unit_for_test(run, 0, 1, true, 20))
  ignore(add_unit_for_test(run, 4, 1, true, 21))
  ignore(add_unit_for_test(run, 9, 1, true, 22))
  run.board[1].items = [18]
  assert_eq(item_emblem_faction(18), Some(@game.Nadutong))
  assert_eq(item_emblem_faction(22), Some(@game.Tianxiahui))
  assert_eq(item_emblem_faction(17), None)
  assert_eq(faction_count(run.board, @game.Nadutong), 3)
  let statuses = synergy_statuses(run.board)
  let mut nadutong_tier = -1
  for status in statuses {
    if status.label == "哪都通" {
      nadutong_tier = status.tier
    }
  }
  assert_eq(nadutong_tier, 3)
  assert_true(combat_mods(run.board).start_energy >= 20.0)
  ignore(add_unit_for_test(run, 4, 1, true, 23))
  assert_eq(faction_count(run.board, @game.Nadutong), 3)
}

///|
test "home element, new items, and augments reach combat" {
  assert_eq(item_def(10).name, "破煞锥")
  assert_eq(item_def(13).name, "护身符")
  assert_eq(item_def(14).name, "回魂灯")
  assert_eq(item_def(17).name, "风火轮")
  assert_eq(item_def(18).name, "哪都通·工牌")
  assert_eq(item_def(22).name, "天下会·风令")
  assert_eq(augment_def(16).name, "金钟")
  assert_eq(augment_def(21).name, "开源")
  assert_eq(augment_def(22).name, "固元")
  assert_eq(augment_def(29).name, "天工")
  assert_eq(augment_def(30).name, "炁体源流")
  assert_eq(augment_def(31).name, "拘灵遣将")
  assert_eq(augment_def(32).name, "通天箓")
  assert_eq(augment_def(33).name, "风后奇门")
  assert_eq(augment_def(34).name, "双全手")
  assert_eq(augment_def(35).name, "神机百炼")
  assert_eq(augment_def(36).name, "六库仙贼")
  assert_eq(augment_def(37).name, "大罗洞观")
  assert_true(is_wonder_augment(30))
  assert_true(is_wonder_augment(37))
  assert_true(!is_wonder_augment(29))
  assert_true(!is_wonder_augment(38))
  let run = fresh_run(30U)
  run.level = 7
  ignore(add_unit_for_test(run, 10, 1, true, 25))
  ignore(add_unit_for_test(run, 10, 1, true, 24))
  run.board[0].items = [10, 11, 12, 13]
  run.augments = [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]
  assert_eq(run.deploy_cap(), 8)
  let enemy = generate_enemy(1, 30U)
  let state = create_combat(run, run.board.copy(), enemy, 1, 30U)
  let mut home : @game.CombatUnit? = None
  let mut off : @game.CombatUnit? = None
  for unit in state.units {
    if unit.team == 0 && unit.pos == 25 {
      home = Some(unit)
    }
    if unit.team == 0 && unit.pos == 24 {
      off = Some(unit)
    }
  }
  match (home, off) {
    (Some(home_unit), Some(off_unit)) => {
      assert_true(home_unit.home_element)
      assert_true(!off_unit.home_element)
      assert_true(home_unit.ad > off_unit.ad * 1.09)
      assert_true(home_unit.energy >= off_unit.energy + 9.9)
      assert_true(home_unit.crit >= off_unit.crit + 0.19)
      assert_true(home_unit.crit_damage >= off_unit.crit_damage + 0.39)
      assert_true(home_unit.lifesteal >= off_unit.lifesteal + 0.09)
      assert_true(home_unit.shield > off_unit.shield)
    }
    _ => assert_true(false)
  }
}

///|
test "八奇技 appear as rare choices after rounds 5 and 11" {
  let round5 = fresh_run(31U)
  round5.round = 5
  round5.hp = 25
  round5.screen = @game.Result
  round5.result = Some(result_info(5, true))
  round5.pending_augment = true
  round5.pending_contract = false
  round5.pending_item_draft = false
  assert_true(proceed_result(round5))
  assert_eq(round5.screen, @game.Augment)
  let choices5 = round5.augment_choices()
  assert_eq(choices5.length(), 3)
  let mut wonders5 = 0
  for choice in choices5 {
    if is_wonder_augment(choice) {
      wonders5 = wonders5 + 1
    }
  }
  assert_eq(wonders5, 1)
  assert_true(choices5.contains(37))

  let round11 = fresh_run(32U)
  round11.round = 11
  round11.hp = 25
  round11.screen = @game.Result
  round11.result = Some(result_info(11, true))
  round11.pending_augment = true
  round11.pending_contract = false
  round11.pending_item_draft = false
  assert_true(proceed_result(round11))
  assert_eq(round11.screen, @game.Augment)
  let choices11 = round11.augment_choices()
  assert_eq(choices11.length(), 3)
  let mut wonders11 = 0
  for choice in choices11 {
    if is_wonder_augment(choice) {
      wonders11 = wonders11 + 1
    }
  }
  assert_eq(wonders11, 1)
  assert_true(choices11.contains(31))

  let round2 = fresh_run(33U)
  round2.round = 2
  round2.hp = 25
  round2.screen = @game.Result
  round2.result = Some(result_info(2, true))
  round2.pending_augment = true
  round2.pending_contract = false
  round2.pending_item_draft = false
  assert_true(proceed_result(round2))
  let choices2 = round2.augment_choices()
  for choice in choices2 {
    assert_true(!is_wonder_augment(choice))
  }
}

///|
test "wonder augments alter starting stats and resources" {
  let qi = fresh_run(41U)
  qi.level = 7
  ignore(add_unit_for_test(qi, 10, 1, true, 24))
  qi.augments = [30]
  let qi_state = create_combat(qi, qi.board.copy(), dummy_enemy([]), 1, 41U)
  let qi_index = combat_index(qi_state, 0)
  assert_true(qi_index >= 0)
  assert_eq(qi_state.units[qi_index].first_cast_refund, 50.0)
  assert_eq(qi_state.units[qi_index].casts, 0)
  qi_state.units[qi_index].energy = 100.0
  qi_state.units[qi_index].act_cooldown = 0.0
  step_combat_state(qi_state)
  assert_eq(qi_state.units[qi_index].casts, 1)
  assert_true(qi_state.units[qi_index].energy >= 49.9)
  assert_true(qi_state.units[qi_index].energy <= 50.1)

  let base = fresh_run(42U)
  base.level = 7
  ignore(add_unit_for_test(base, 10, 1, true, 24))
  let base_state = create_combat(
    base,
    base.board.copy(),
    dummy_enemy([]),
    1,
    42U,
  )
  let base_index = combat_index(base_state, 0)
  assert_true(!base_state.units[base_index].home_element)

  let wind = fresh_run(42U)
  wind.level = 7
  ignore(add_unit_for_test(wind, 10, 1, true, 24))
  wind.augments = [33]
  let wind_state = create_combat(
    wind,
    wind.board.copy(),
    dummy_enemy([]),
    1,
    42U,
  )
  let wind_index = combat_index(wind_state, 0)
  assert_true(wind_state.units[wind_index].home_element)
  assert_true(
    wind_state.units[wind_index].energy >=
    base_state.units[base_index].energy + 9.9,
  )
  assert_true(
    wind_state.units[wind_index].ad > base_state.units[base_index].ad * 1.09,
  )

  let plain = fresh_run(43U)
  plain.level = 7
  ignore(add_unit_for_test(plain, 10, 1, true, 24))
  plain.board[0].items = [6]
  let plain_state = create_combat(
    plain,
    plain.board.copy(),
    dummy_enemy([]),
    1,
    43U,
  )
  let plain_index = combat_index(plain_state, 0)
  let forge = fresh_run(43U)
  forge.level = 7
  ignore(add_unit_for_test(forge, 10, 1, true, 24))
  forge.board[0].items = [6]
  forge.augments = [35]
  let forge_state = create_combat(
    forge,
    forge.board.copy(),
    dummy_enemy([]),
    1,
    43U,
  )
  let forge_index = combat_index(forge_state, 0)
  assert_true(
    forge_state.units[forge_index].ad > plain_state.units[plain_index].ad * 1.1,
  )

  let store = fresh_run(44U)
  store.level = 7
  ignore(add_unit_for_test(store, 10, 1, true, 24))
  store.board[0].items = [12]
  store.augments = [36]
  let store_state = create_combat(
    store,
    store.board.copy(),
    dummy_enemy([]),
    1,
    44U,
  )
  let store_index = combat_index(store_state, 0)
  let store_enemy = combat_index(store_state, 1)
  assert_true(store_state.units[store_index].lifesteal >= 0.249)
  let store_max_hp = store_state.units[store_index].max_hp
  store_state.units[store_index].hp = store_max_hp - 1.0
  ignore(
    damage_unit(
      store_state,
      store_state.units[store_index].uid,
      store_state.units[store_enemy].uid,
      100.0,
      true,
      false,
    ),
  )
  assert_true(store_state.units[store_index].shield > 0.0)

  let luo_base = fresh_run(45U)
  luo_base.level = 7
  ignore(add_unit_for_test(luo_base, 10, 1, true, 24))
  let luo_base_state = create_combat(
    luo_base,
    luo_base.board.copy(),
    dummy_enemy([5]),
    1,
    45U,
  )
  let luo_base_enemy = combat_index(luo_base_state, 1)
  assert_true(luo_base_state.units[luo_base_enemy].energy >= 34.9)

  let luo = fresh_run(45U)
  luo.level = 7
  ignore(add_unit_for_test(luo, 10, 1, true, 24))
  luo.augments = [37]
  let luo_state = create_combat(luo, luo.board.copy(), dummy_enemy([5]), 1, 45U)
  let luo_enemy = combat_index(luo_state, 1)
  assert_true(luo_state.units[luo_enemy].energy <= 0.1)
}

///|
test "wonder augments trigger on kills, lethal damage, and free rerolls" {
  let spirit = fresh_run(51U)
  spirit.level = 7
  ignore(add_unit_for_test(spirit, 10, 1, true, 24))
  spirit.augments = [31]
  let spirit_state = create_combat(
    spirit,
    spirit.board.copy(),
    dummy_enemy([]),
    1,
    51U,
  )
  let spirit_index = combat_index(spirit_state, 0)
  let spirit_enemy = combat_index(spirit_state, 1)
  spirit_state.units[spirit_index].hp = spirit_state.units[spirit_index].max_hp *
    0.5
  let spirit_ad = spirit_state.units[spirit_index].ad
  spirit_state.units[spirit_enemy].hp = 1.0
  ignore(
    damage_unit(
      spirit_state,
      spirit_state.units[spirit_index].uid,
      spirit_state.units[spirit_enemy].uid,
      100.0,
      true,
      false,
    ),
  )
  assert_true(!spirit_state.units[spirit_enemy].alive)
  assert_true(spirit_state.units[spirit_index].ad > spirit_ad * 1.07)
  assert_true(
    spirit_state.units[spirit_index].hp >
    spirit_state.units[spirit_index].max_hp * 0.6,
  )

  let dual = fresh_run(52U)
  dual.level = 7
  ignore(add_unit_for_test(dual, 10, 1, true, 24))
  dual.augments = [34]
  let dual_state = create_combat(
    dual,
    dual.board.copy(),
    dummy_enemy([]),
    1,
    52U,
  )
  let dual_index = combat_index(dual_state, 0)
  let dual_enemy = combat_index(dual_state, 1)
  dual_state.units[dual_index].hp = 1.0
  ignore(
    damage_unit(
      dual_state,
      dual_state.units[dual_enemy].uid,
      dual_state.units[dual_index].uid,
      9999.0,
      true,
      false,
    ),
  )
  assert_true(dual_state.units[dual_index].alive)
  assert_true(dual_state.units[dual_index].cheat_death_used)
  assert_true(
    dual_state.units[dual_index].hp >=
    dual_state.units[dual_index].max_hp * 0.249,
  )
  ignore(
    damage_unit(
      dual_state,
      dual_state.units[dual_enemy].uid,
      dual_state.units[dual_index].uid,
      9999.0,
      true,
      false,
    ),
  )
  assert_true(!dual_state.units[dual_index].alive)

  let free = fresh_run(53U)
  free.augments = [32]
  let free_gold = free.gold
  assert_true(has_free_reroll(free))
  assert_eq(refresh_cost(free), 0)
  assert_true(reroll_shop(free))
  assert_eq(free.gold, free_gold)
  assert_true(!has_free_reroll(free))
  assert_eq(refresh_cost(free), 2)
  assert_true(reroll_shop(free))
  assert_eq(free.gold, free_gold - 2)
  next_round(free)
  assert_eq(free.round(), 2)
  assert_true(has_free_reroll(free))
  assert_eq(refresh_cost(free), 0)
}

///|
test "shop odds, finite pools, refresh, purchase, and full bench" {
  for level in 3..<=7 {
    let odds = shop_odds(level)
    let mut total = 0
    for value in odds {
      total = total + value
    }
    assert_eq(total, 100)
  }
  assert_eq(pool_size(0), 30)
  assert_eq(pool_size(1), 25)
  assert_eq(pool_size(2), 20)
  assert_eq(pool_size(3), 15)
  assert_eq(pool_size(4), 10)

  let run = fresh_run(7U)
  assert_eq(run.shop().length(), 5)
  let before_pool = run.pool[0] +
    run.pool[1] +
    run.pool[2] +
    run.pool[3] +
    run.pool[4]
  assert_true(before_pool > 0 && before_pool <= 100)
  let card = run.shop[0]
  assert_true(card.unit_id >= 0 && !card.sold)
  let cost = unit_def(card.unit_id).cost
  let gold_before = run.gold
  assert_true(buy_shop_slot(run, 0))
  assert_eq(run.gold, gold_before - cost)
  assert_eq(run.bench().length(), 1)
  assert_true(run.shop[0].sold)

  let full = fresh_run(8U)
  full.gold = 100
  for id in 0..<9 {
    ignore(add_unit_for_test(full, id, 1, false, -1))
  }
  assert_eq(full.bench().length(), 9)
  ignore(refresh_shop(full, true))
  let had_card = full.shop().any(fn(slot) { slot.unit_id >= 0 && !slot.sold })
  if had_card {
    assert_true(!buy_shop_slot(full, 0))
  }

  let empty = fresh_run(9U)
  for index in 0..<empty.shop.length() {
    empty.shop[index].sold = true
  }
  empty.pool = [0, 0, 0, 0, 0]
  assert_true(refresh_shop(empty, true))
  for slot in empty.shop() {
    assert_true(slot.unit_id < 0)
  }
}

///|
test "shop lock preserves cards for exactly one round" {
  let run = fresh_run(41U)
  let before = run.shop()
  assert_true(toggle_shop_lock(run))
  assert_true(run.shop_locked())
  next_round(run)
  assert_true(!run.shop_locked())
  let after = run.shop()
  assert_eq(after.length(), before.length())
  for index in 0..<before.length() {
    assert_eq(after[index].unit_id, before[index].unit_id)
    assert_eq(after[index].sold, before[index].sold)
  }
  next_round(run)
  assert_true(!run.shop_locked())
}

///|
test "economy thresholds, interest, streak, and round income" {
  assert_eq(xp_needed(3), 2)
  assert_eq(xp_needed(4), 6)
  assert_eq(xp_needed(5), 12)
  assert_eq(xp_needed(6), 20)
  assert_eq(interest_for(0, 5), 0)
  assert_eq(interest_for(9, 5), 0)
  assert_eq(interest_for(10, 5), 1)
  assert_eq(interest_for(49, 5), 4)
  assert_eq(interest_for(50, 5), 5)
  assert_eq(interest_for(99, 7), 7)
  assert_eq(streak_reward_for(0), 0)
  assert_eq(streak_reward_for(2), 1)
  assert_eq(streak_reward_for(3), 2)
  assert_eq(streak_reward_for(-3), 2)

  let run = fresh_run(10U)
  run.gold = 23
  run.streak = 2
  let (base, interest, streak, win_bonus) = round_income(run, true)
  assert_eq(base, 5)
  assert_eq(interest, 2)
  assert_eq(streak, 1)
  assert_eq(win_bonus, 1)

  update_streak(run, true, false)
  assert_eq(run.streak, 3)
  update_streak(run, true, false)
  assert_eq(run.streak, 4)
  update_streak(run, false, false)
  assert_eq(run.streak, -1)
  update_streak(run, false, false)
  assert_eq(run.streak, -2)
  update_streak(run, false, true)
  assert_eq(run.streak, -2)

  run.xp = 0
  run.level = 3
  add_xp(run, 2)
  assert_eq(run.level, 4)
  assert_eq(run.xp, 0)
  add_xp(run, 6)
  assert_eq(run.level, 5)
  add_xp(run, 12)
  assert_eq(run.level, 6)
  add_xp(run, 20)
  assert_eq(run.level, 7)
  assert_eq(run.xp, 0)

  run.augments.push(7)
  assert_eq(interest_cap(run), 7)
  run.augments.push(0)
  let (aug_base, _, _, _) = round_income(run, false)
  assert_eq(aug_base, 7)
}

///|
test "merge keeps a strong base, transfers items, and refunds by star" {
  let run = fresh_run(11U)
  run.gold = 100
  let base_uid = add_unit_for_test(run, 0, 1, true, 20)
  run.items.push(0)
  assert_true(equip_item(run, 0, base_uid))
  ignore(add_unit_for_test(run, 0, 1, false, -1))
  ignore(add_unit_for_test(run, 0, 1, false, -1))
  assert_true(resolve_merges(run))
  assert_eq(run.board().length(), 1)
  assert_eq(run.bench().length(), 0)
  assert_eq(run.board[0].star, 2)
  assert_eq(run.board[0].items.length(), 1)
  assert_eq(sell_refund(unit_def(0).cost, 2), 3)
  run.selection = @game.BoardSelected(0)
  let gold_before = run.gold
  assert_true(sell_selected(run))
  assert_eq(run.gold, gold_before + 3)
  assert_eq(run.board().length(), 0)
  assert_eq(run.items().length(), 1)

  let three = fresh_run(12U)
  for _ in 0..<3 {
    ignore(add_unit_for_test(three, 1, 2, false, -1))
  }
  assert_true(resolve_merges(three))
  assert_eq(three.bench().length(), 1)
  assert_eq(three.bench[0].star, 3)
  assert_eq(sell_refund(unit_def(1).cost, 3), 9)
}

///|
test "two identical stat items refine into one stronger artifact" {
  let run = fresh_run(21U)
  let uid = add_unit_for_test(run, 0, 1, true, 20)
  run.items.push(0)
  assert_true(equip_item(run, 0, uid))
  run.items.push(0)
  assert_true(equip_item(run, 0, uid))
  assert_eq(run.board[0].items.length(), 1)
  assert_eq(run.board[0].items[0], refined_item_id(0))
  assert_true(is_refined_item(run.board[0].items[0]))
  assert_eq(item_def(run.board[0].items[0]).name, "雷纹符·精")
  assert_true(item_def(run.board[0].items[0]).value > item_def(0).value)
  assert_eq(run.items.length(), 0)

  run.items.push(0)
  assert_true(equip_item(run, 0, uid))
  assert_eq(run.board[0].items.length(), 2)
  assert_true(run.board[0].items.contains(0))
}

///|
test "refining works at the item cap and never applies to emblems" {
  let run = fresh_run(22U)
  let uid = add_unit_for_test(run, 0, 1, true, 20)
  run.board[0].items = [0, 1, 2]
  run.items.push(0)
  assert_true(equip_item(run, 0, uid))
  assert_eq(run.board[0].items.length(), 3)
  assert_true(run.board[0].items.contains(refined_item_id(0)))
  assert_true(!run.board[0].items.contains(0))

  let emblem = fresh_run(23U)
  let emblem_uid = add_unit_for_test(emblem, 0, 1, true, 20)
  emblem.board[0].items = [18]
  emblem.items.push(18)
  assert_true(equip_item(emblem, 0, emblem_uid))
  assert_eq(emblem.board[0].items.length(), 2)
  assert_true(!is_refined_item(emblem.board[0].items[1]))
}

///|
test "refined artifacts reach combat stats" {
  let run = fresh_run(24U)
  run.level = 7
  ignore(add_unit_for_test(run, 10, 1, true, 24))
  ignore(add_unit_for_test(run, 10, 1, true, 26))
  run.board[0].items = [0]
  run.board[1].items = [refined_item_id(0)]
  let state = create_combat(run, run.board.copy(), dummy_enemy([]), 1, 24U)
  let mut plain = -1
  let mut refined = -1
  for index in 0..<state.units.length() {
    if state.units[index].team == 0 && state.units[index].pos == 24 {
      plain = index
    }
    if state.units[index].team == 0 && state.units[index].pos == 26 {
      refined = index
    }
  }
  assert_true(plain >= 0 && refined >= 0)
  assert_true(state.units[refined].ad > state.units[plain].ad)
}

///|
test "synergies dedupe, expose thresholds, and reach combat stats" {
  let run = fresh_run(13U)
  ignore(add_unit_for_test(run, 0, 1, true, 14))
  ignore(add_unit_for_test(run, 1, 1, true, 21))
  ignore(add_unit_for_test(run, 9, 1, true, 22))
  ignore(add_unit_for_test(run, 0, 1, false, -1))
  let statuses = synergy_statuses(run.board)
  let mut nadutong_tier = 0
  for status in statuses {
    if status.label == "哪都通" {
      nadutong_tier = status.tier
      assert_eq(status.count, 3)
      assert_eq(status.next_count, 4)
      assert_true(status.effects.length() > 0)
    }
  }
  assert_eq(nadutong_tier, 3)
  let mods = combat_mods(run.board)
  assert_true(mods.shield_pct >= 0.20)
  assert_true(mods.start_energy >= 20.0)

  let enemy : Array[OwnedUnit] = [
    { uid: 900, unit_id: 0, star: 1, pos: 0, items: [], },
    { uid: 901, unit_id: 3, star: 1, pos: 1, items: [], },
  ]
  let state = create_combat(run, run.board.copy(), enemy, 3, 99U)
  let mut shielded = false
  let mut energized = false
  for unit in state.units {
    if unit.team == 0 {
      shielded = shielded || unit.shield > 0.0
      energized = energized || unit.energy >= 20.0
    }
  }
  assert_true(shielded)
  assert_true(energized)

  let wuhou = fresh_run(14U)
  ignore(add_unit_for_test(wuhou, 5, 1, true, 14))
  ignore(add_unit_for_test(wuhou, 13, 1, true, 21))
  ignore(add_unit_for_test(wuhou, 15, 1, true, 22))
  let wuhou_mods = combat_mods(wuhou.board)
  assert_true(wuhou_mods.ap_pct >= 0.29)
  assert_true(wuhou_mods.start_energy >= 40.0)
}

///|
test "combat is deterministic and stays inside finite tick/state bounds" {
  let run = fresh_run(15U)
  ignore(add_unit_for_test(run, 6, 2, true, 14))
  ignore(add_unit_for_test(run, 9, 2, true, 15))
  let enemy = generate_enemy(5, 15U)
  let left = create_combat(run, run.board.copy(), enemy, 5, 123U)
  let right = create_combat(run, run.board.copy(), enemy, 5, 123U)
  for _ in 0..<1400 {
    if !left.done {
      step_combat_state(left)
    }
    if !right.done {
      step_combat_state(right)
    }
  }
  assert_true(left.done && right.done)
  assert_true(left.tick <= @game.COMBAT_MAX_TICKS)
  assert_eq(left.tick, right.tick)
  assert_eq(left.winner, right.winner)
  assert_eq(left.player_damage, right.player_damage)
  for index in 0..<left.units.length() {
    let a = left.units[index]
    let b = right.units[index]
    assert_eq(a.uid, b.uid)
    assert_eq(a.pos, b.pos)
    assert_eq(a.hp, b.hp)
    assert_eq(a.energy, b.energy)
    assert_true(!a.hp.is_nan() && !a.hp.is_inf())
    assert_true(!a.energy.is_nan() && !a.energy.is_inf())
    assert_true(!a.shield.is_nan() && !a.shield.is_inf())
    assert_true(a.hp >= 0.0 && a.energy >= 0.0 && a.energy <= 100.0)
  }
  assert_true(left.mvp_name() != "")
}

///|
test "combat handles shield, lifesteal, status, time stop, and boss result" {
  let run = fresh_run(16U)
  ignore(add_unit_for_test(run, 2, 1, true, 14))
  ignore(add_unit_for_test(run, 6, 1, true, 15))
  let enemy : Array[OwnedUnit] = [
    { uid: 800, unit_id: 0, star: 1, pos: 0, items: [], },
  ]
  let state = create_combat(run, run.board.copy(), enemy, 4, 77U)
  let mut source_index = -1
  let mut target_index = -1
  for index in 0..<state.units.length() {
    if state.units[index].team == 0 && source_index < 0 {
      source_index = index
    }
    if state.units[index].team == 1 && target_index < 0 {
      target_index = index
    }
  }
  assert_true(source_index >= 0 && target_index >= 0)
  let source = state.units[source_index]
  let target = state.units[target_index]
  state.units[target_index].shield = 30.0
  state.units[source_index].hp = state.units[source_index].max_hp - 100.0
  let hp_before = state.units[source_index].hp
  let shield_before = state.units[target_index].shield
  ignore(damage_unit(state, source.uid, target.uid, 60.0, true, false))
  assert_true(state.units[target_index].shield < shield_before)
  assert_true(state.units[source_index].hp > hp_before)
  assert_true(state.units[source_index].lifesteal > 0.0)

  let status_run = fresh_run(16U)
  ignore(add_unit_for_test(status_run, 15, 1, true, 14))
  ignore(add_unit_for_test(status_run, 2, 1, true, 15))
  for _ in 0..<3 {
    status_run.board[0].items.push(5)
    status_run.board[1].items.push(5)
  }
  let status_state = create_combat(
    status_run,
    status_run.board.copy(),
    enemy,
    4,
    79U,
  )
  for _ in 0..<80 {
    if !status_state.done {
      step_combat_state(status_state)
    }
  }
  let mut saw_stun = false
  let mut saw_slow = false
  let mut saw_burn = false
  for unit in status_state.units {
    if unit.team == 1 {
      saw_stun = saw_stun || unit.stun_until > status_state.tick
      saw_slow = saw_slow || unit.slow_until > status_state.tick
      saw_burn = saw_burn || unit.burn_until > status_state.tick
      assert_true(!unit.hp.is_nan() && !unit.hp.is_inf())
    }
  }
  assert_true(saw_stun)
  assert_true(saw_slow)
  assert_true(saw_burn)

  let time_state = create_combat(run, run.board.copy(), enemy, 4, 78U)
  let mut player_index = -1
  for index in 0..<time_state.units.length() {
    if time_state.units[index].team == 0 {
      player_index = index
      break
    }
  }
  assert_true(player_index >= 0)
  let from = time_state.units[player_index].pos
  assert_true(time_stop_move(time_state, from, 20))
  assert_eq(time_state.units[player_index].pos, 20)

  let boss = fresh_run(17U)
  boss.round = 12
  for id in 10..<=17 {
    ignore(add_unit_for_test(boss, id, 3, true, 14 + (id - 10)))
  }
  let boss_enemy = generate_enemy(12, 17U)
  let boss_state = create_combat(boss, boss.board.copy(), boss_enemy, 12, 501U)
  for _ in 0..<1400 {
    if !boss_state.done {
      step_combat_state(boss_state)
    }
  }
  assert_true(boss_state.done)
  assert_true(boss_state.winner == 1 || boss_state.winner == 2)
  if boss_state.winner == 1 {
    assert_true(boss_state.mvp_name() != "张之维")
  }
}

///|
test "AI lineups repeat and respect round cost budget" {
  for round in 1..<=12 {
    let a = generate_enemy(round, 2024U)
    let b = generate_enemy(round, 2024U)
    assert_eq(a.length(), b.length())
    assert_eq(a.length(), enemy_budget(round))
    let mut cost = 0
    for index in 0..<a.length() {
      assert_eq(a[index].unit_id, b[index].unit_id)
      assert_eq(a[index].pos, b[index].pos)
      assert_eq(a[index].star, b[index].star)
      assert_true(unit_def(a[index].unit_id).cost <= enemy_cost_cap(round))
      cost = cost + unit_def(a[index].unit_id).cost
    }
    assert_true(cost <= enemy_gold_budget(round))
  }
  let opening = generate_enemy(1, 2024U)
  for unit in opening {
    assert_eq(unit_def(unit.unit_id).cost, 1)
  }
  let boss = generate_enemy(12, 2024U)
  let mut boss_unit : OwnedUnit? = None
  for unit in boss {
    if unit.unit_id == 40 {
      boss_unit = Some(unit)
    }
  }
  match boss_unit {
    None => assert_true(false)
    Some(unit) => {
      assert_eq(unit.star, 2)
      assert_true(unit.items.length() >= 3)
    }
  }
}

///|
test "run flow handles augments, victory, defeat, and restart" {
  let run = fresh_run(18U)
  for _ in 0..<11 {
    next_round(run)
  }
  assert_eq(run.round(), 12)
  run.screen = @game.Result
  run.result = Some(result_info(12, true))
  assert_true(proceed_result(run))
  assert_true(run.screen == @game.Victory)
  run.restart()
  assert_true(run.screen == @game.Planning)
  assert_eq(run.round(), 1)
  assert_true(run.seed > 18U)

  let augment = fresh_run(19U)
  augment.round = 2
  augment.screen = @game.Result
  augment.result = Some(result_info(2, true))
  augment.pending_augment = true
  assert_true(proceed_result(augment))
  assert_true(augment.screen == @game.Augment)
  assert_eq(augment.augment_choices.length(), 3)
  let chosen = augment.augment_choices[0]
  assert_true(choose_augment(augment, 0))
  assert_true(augment.augments.contains(chosen))
  assert_eq(augment.round(), 3)
  assert_true(augment.screen == @game.Planning)

  let defeat = fresh_run(20U)
  defeat.round = 12
  defeat.screen = @game.Result
  defeat.result = Some(result_info(12, false))
  assert_true(proceed_result(defeat))
  assert_true(defeat.screen == @game.GameOver)
}

///|
test "item draft offers distinct items and preserves the round-11 augment" {
  let run = fresh_run(21U)
  run.round = 3
  run.screen = @game.Result
  run.result = Some(result_info(3, true))
  run.pending_item_draft = true
  assert_true(proceed_result(run))
  assert_true(run.screen == @game.ItemDraft)
  let choices = run.item_choices()
  assert_eq(choices.length(), 3)
  assert_true(choices[0] != choices[1])
  assert_true(choices[0] != choices[2])
  assert_true(choices[1] != choices[2])
  let chosen = choices[0]
  assert_true(choose_item_draft(run, 0))
  assert_eq(run.items.length(), 1)
  assert_eq(run.items[0], chosen)
  assert_eq(run.round(), 4)
  assert_true(run.screen == @game.Planning)

  let late = fresh_run(22U)
  late.round = 11
  late.screen = @game.Result
  late.result = Some(result_info(11, true))
  late.pending_item_draft = true
  late.pending_augment = true
  assert_true(proceed_result(late))
  assert_true(late.screen == @game.ItemDraft)
  assert_true(choose_item_draft(late, 0))
  assert_true(late.screen == @game.Augment)
  assert_eq(late.items.length(), 2)
  assert_true(choose_augment(late, 0))
  assert_true(late.screen == @game.Planning)
  assert_eq(late.round(), 12)
}

///|
test "contract events trade resources and advance the run" {
  let run = fresh_run(25U)
  run.round = 1
  run.screen = @game.Result
  run.result = Some(result_info(1, true))
  run.pending_contract = true
  assert_true(proceed_result(run))
  assert_true(run.screen == @game.Contract)
  let id = run.contract()
  assert_true(id >= 0 && id < contract_count())
  assert_eq(run.contract_choice_count(), 3)
  let def = contract_def(id)
  let choice = def.choices[1]
  let gold = run.gold()
  let hp = run.hp()
  assert_true(choose_contract(run, 1))
  assert_eq(run.gold(), gold + choice.gold)
  assert_eq(run.hp(), hp + choice.hp)
  assert_true(run.screen == @game.Planning)
  assert_eq(run.round(), 2)
  assert_true(!run.pending_contract())
  assert_eq(run.contract(), -1)
}

///|
test "contract choices reject missing gold and grant items" {
  let poor = fresh_run(26U)
  poor.screen = @game.Contract
  poor.contract_id = 1
  poor.pending_contract = true
  poor.gold = 0
  assert_false(choose_contract(poor, 0))
  assert_true(poor.screen == @game.Contract)
  assert_eq(poor.gold(), 0)
  assert_true(choose_contract(poor, 2))
  assert_true(poor.screen == @game.Planning)

  let shopper = fresh_run(27U)
  shopper.screen = @game.Contract
  shopper.contract_id = 1
  shopper.pending_contract = true
  shopper.gold = 10
  assert_true(choose_contract(shopper, 0))
  assert_eq(shopper.gold(), 5)
  assert_eq(shopper.items().length(), 1)
  assert_true(shopper.screen == @game.Planning)
}

///|
test "numeric keys choose augments and items" {
  let augment = fresh_run(23U)
  augment.screen = @game.Augment
  augment.augment_choices = [0, 1, 2]
  let chosen_augment = augment.augment_choices[1]
  assert_true(key_action(augment, 50, true))
  assert_true(augment.augments.contains(chosen_augment))
  assert_true(augment.screen == @game.Planning)
  assert_eq(augment.round(), 2)

  let draft = fresh_run(24U)
  draft.screen = @game.ItemDraft
  draft.item_choices = [0, 1, 2]
  let chosen_item = draft.item_choices[2]
  assert_true(key_action(draft, 51, true))
  assert_eq(draft.items.length(), 1)
  assert_eq(draft.items[0], chosen_item)
  assert_true(draft.screen == @game.Planning)
  assert_eq(draft.round(), 2)
}

///|
test "layout rectangles stay in 1280x720 and do not overlap" {
  let rects : Array[Rect] = [
    shop_rect(0),
    shop_rect(1),
    shop_rect(2),
    shop_rect(3),
    shop_rect(4),
    refresh_rect(),
    buy_xp_rect(),
    auto_deploy_rect(),
    fight_rect(),
    top_speed_rect(),
    top_scout_rect(),
    top_help_rect(),
    top_mute_rect(),
    title_start_rect(),
    title_help_rect(),
    title_difficulty_rect(0),
    title_difficulty_rect(1),
    title_difficulty_rect(2),
    back_title_rect(),
    restart_rect(),
    help_close_rect(),
    help_prev_rect(),
    help_next_rect(),
    scout_close_rect(),
  ]
  for rect in rects {
    assert_true(rect.x >= 0.0 && rect.y >= 0.0)
    assert_true(rect.x + rect.w <= @game.LOGICAL_WIDTH + 0.001)
    assert_true(rect.y + rect.h <= @game.LOGICAL_HEIGHT + 0.001)
  }
  for index in 0..<5 {
    for other in (index + 1)..<5 {
      let a = shop_rect(index)
      let b = shop_rect(other)
      assert_true(a.x + a.w <= b.x || b.x + b.w <= a.x)
    }
  }
  for index in 0..<3 {
    let chip = title_difficulty_rect(index)
    assert_true(chip.x >= 0.0 && chip.y >= 0.0)
    assert_true(chip.x + chip.w <= @game.LOGICAL_WIDTH)
    assert_true(chip.y + chip.h <= title_start_rect().y)
  }
  assert_true(restart_rect().x + restart_rect().w <= back_title_rect().x)
  for index in 0..<9 {
    let rect = bench_rect(index)
    assert_true(rect.x + rect.w <= @game.LOGICAL_WIDTH)
    assert_true(rect.y + rect.h <= @game.LOGICAL_HEIGHT)
  }
  for index in 0..<10 {
    let rect = item_rect(index)
    assert_true(rect.x + rect.w <= @game.LOGICAL_WIDTH)
    assert_true(rect.y + rect.h <= @game.LOGICAL_HEIGHT)
  }
  let board = board_center(20)
  assert_true(board_hit(board.0, board.1) == 20)
  assert_true(board_hit(-100.0, -100.0) == -1)
  let run = fresh_run(21U)
  assert_true(
    hit_test(run, shop_rect(0).x + 2.0, shop_rect(0).y + 2.0) ==
    @game.ShopHit(0),
  )
}

///|
test "auto deploy is deterministic, capped, and strongest first" {
  let run = fresh_run(22U)
  run.level = 3
  ignore(add_unit_for_test(run, 17, 1, false, -1))
  ignore(add_unit_for_test(run, 0, 1, false, -1))
  ignore(add_unit_for_test(run, 1, 1, false, -1))
  ignore(add_unit_for_test(run, 2, 1, false, -1))
  ignore(add_unit_for_test(run, 3, 1, false, -1))
  let first = auto_deploy(run)
  assert_eq(first, 3)
  let first_board = run.board()
  assert_eq(first_board.length(), 3)
  for unit in first_board {
    assert_true(pos_row(unit.pos) >= 2)
  }
  assert_true(first_board[0].unit_id == 17)
  ignore(auto_deploy(run))
  assert_eq(run.board().length(), 3)
  for index in 0..<3 {
    assert_eq(run.board[index].uid, first_board[index].uid)
    assert_eq(run.board[index].pos, first_board[index].pos)
  }
}

///|
fn item_role_score(kind : ItemKind, role : Role) -> Int32 {
  match kind {
    ApPct | EnergyFlat | HealAfterCast =>
      match role {
        Mage => 5
        Ranged => 3
        Melee => 1
        Guardian => 0
        Assassin => 1
      }
    AttackPct | SpeedPct | CritChance | CritDamage | Lifesteal =>
      match role {
        Ranged => 5
        Assassin => 5
        Melee => 4
        Mage => 1
        Guardian => 0
      }
    ArmorFlat | StartShield =>
      match role {
        Guardian => 5
        Melee => 4
        Ranged => 0
        Mage => 0
        Assassin => 0
      }
    Emblem => 0
  }
}

///|
fn best_item_target(run : YirenRun, item_id : Int32) -> Int32 {
  let kind = item_def(item_id).kind
  let mut best_uid = -1
  let mut best_score = -100
  for unit in run.board {
    if unit.items.length() >= @game.MAX_ITEM_SLOTS {
      continue
    }
    let score = item_role_score(kind, unit_def(unit.unit_id).role) * 10 +
      unit.star * 3 -
      unit.items.length()
    if score > best_score {
      best_score = score
      best_uid = unit.uid
    }
  }
  best_uid
}

///|
fn play_full_run(seed : UInt32) -> YirenRun {
  let run = fresh_run(seed)
  let focused_roster : Array[Int32] = [3, 4, 8, 14, 6, 12, 15]
  let mut round_guard = 0
  while run.screen != @game.Victory &&
        run.screen != @game.GameOver &&
        round_guard < 24 {
    round_guard = round_guard + 1
    if run.screen == @game.Planning {
      if run.level < @game.MAX_LEVEL && run.gold >= 10 {
        ignore(buy_xp(run))
      }
      for index in 0..<run.shop.length() {
        let slot = run.shop[index]
        if !slot.sold &&
          slot.unit_id >= 0 &&
          focused_roster.contains(slot.unit_id) &&
          run.gold >= unit_def(slot.unit_id).cost &&
          run.bench.length() < @game.BENCH_SIZE {
          ignore(buy_shop_slot(run, index))
        }
      }
      let mut rerolls = 0
      while run.gold >= 6 && rerolls < 8 {
        rerolls = rerolls + 1
        ignore(reroll_shop(run))
        for index in 0..<run.shop.length() {
          let slot = run.shop[index]
          if !slot.sold &&
            slot.unit_id >= 0 &&
            focused_roster.contains(slot.unit_id) &&
            run.gold >= unit_def(slot.unit_id).cost &&
            run.bench.length() < @game.BENCH_SIZE {
            ignore(buy_shop_slot(run, index))
          }
        }
      }
      if run.bench.length() == 0 {
        for index in 0..<run.shop.length() {
          let slot = run.shop[index]
          if !slot.sold &&
            slot.unit_id >= 0 &&
            run.gold >= unit_def(slot.unit_id).cost {
            ignore(buy_shop_slot(run, index))
            break
          }
        }
      }
      ignore(auto_deploy(run))
      let mut item_index = 0
      while item_index < run.items.length() && run.board.length() > 0 {
        let item_id = run.items[item_index]
        match item_emblem_faction(item_id) {
          Some(_) => item_index = item_index + 1
          None => {
            let target_uid = best_item_target(run, item_id)
            if target_uid < 0 || !equip_item(run, item_index, target_uid) {
              break
            }
          }
        }
      }
      ignore(begin_fight(run))
    }
    let mut battle_guard = 0
    while run.screen == @game.Combat &&
          battle_guard < @game.COMBAT_MAX_TICKS + 8 {
      step_combat(run)
      battle_guard = battle_guard + 1
    }
    if run.screen == @game.Result {
      ignore(proceed_result(run))
    }
    if run.screen == @game.Contract {
      ignore(choose_contract(run, 2))
    }
    if run.screen == @game.ItemDraft {
      let choices = run.item_choices()
      let item_priority = [
        7, 16, 6, 10, 11, 3, 12, 17, 8, 2, 5, 14, 15, 0, 1, 4, 9, 13,
      ]
      let mut choice_index = 0
      let mut found = false
      for wanted in item_priority {
        if !found {
          for index in 0..<choices.length() {
            if choices[index] == wanted {
              choice_index = index
              found = true
            }
          }
        }
      }
      if !found {
        for index in 0..<choices.length() {
          if !found {
            match item_emblem_faction(choices[index]) {
              None => {
                choice_index = index
                found = true
              }
              Some(_) => ()
            }
          }
        }
      }
      ignore(choose_item_draft(run, choice_index))
    }
    if run.screen == @game.Augment {
      let choices = run.augment_choices()
      let priority = [3, 1, 4, 2, 0, 5, 7, 6]
      let mut choice_index = 0
      let mut found = false
      for wanted in priority {
        if !found {
          for index in 0..<choices.length() {
            if choices[index] == wanted {
              choice_index = index
              found = true
            }
          }
        }
      }
      ignore(choose_augment(run, choice_index))
    }
  }
  run
}

///|
test "deterministic full run can defeat the boss" {
  let run = play_full_run(44U)
  assert_eq(run.screen, @game.Victory)
  assert_eq(run.round(), 12)
  assert_eq(run.hp(), 26)
  let history = run.history()
  assert_eq(history.length(), 12)
  assert_eq(history[11].round, 12)
  assert_true(history[11].win)
  assert_true(history[11].hp_after > 0)
  let board = run.damage_board()
  assert_true(board.length() > 0)
  assert_true(board[0].amount > 0.0)
  let mut ordered = true
  for index in 0..<(board.length() - 1) {
    if board[index].amount < board[index + 1].amount {
      ordered = false
    }
  }
  assert_true(ordered)
  assert_true(run.total_player_damage() >= board[0].amount)
}

///|
test "sound cues respect mute and start/buy events" {
  let run = YirenRun::new(seed=7U)
  ignore(start_game(run))
  let opening = run.take_sounds()
  assert_eq(opening.length(), 1)
  assert_eq(opening[0], @game.Start)

  run.set_muted(true)
  ignore(run.take_sounds())
  let before = run.gold()
  let first = run.shop[0]
  if !first.sold &&
    first.unit_id >= 0 &&
    run.gold() >= unit_def(first.unit_id).cost {
    ignore(buy_shop_slot(run, 0))
  }
  assert_true(run.gold() <= before)
  assert_eq(run.take_sounds().length(), 0)

  run.set_muted(false)
  let unmuted = run.take_sounds()
  assert_eq(unmuted.length(), 1)
  assert_eq(unmuted[0], @game.Click)
}

///|
test "dragging a bench unit onto the board deploys it" {
  let run = fresh_run(11U)
  let uid = add_unit_for_test(run, 3, 1, false, -1)
  let bench = bench_rect(0)
  let start_x = bench.x + bench.w / 2.0
  let start_y = bench.y + bench.h / 2.0
  let target = 16
  let (target_x, target_y) = board_center(target)
  ignore(pointer_down(run, start_x, start_y))
  pointer_move(run, target_x, target_y)
  pointer_release_at(run, target_x, target_y)
  assert_eq(run.bench.length(), 0)
  assert_eq(run.board.length(), 1)
  assert_eq(run.board[0].uid, uid)
  assert_eq(run.board[0].pos, target)
}

///|
test "command deck dispatches the same semantic actions as the HUD" {
  let run = YirenRun::new(seed=23U)
  assert_true(command_action(run, 0))
  assert_true(run.screen == @game.Planning)
  let gold = run.gold()
  assert_true(command_action(run, 1))
  assert_true(run.gold() == gold - 2)
  let gold_after_reroll = run.gold()
  assert_true(command_action(run, 2))
  assert_true(run.gold() == gold_after_reroll - 4)
  assert_true(command_action(run, 10))
  assert_true(run.shop_locked())
  assert_true(command_action(run, 10))
  assert_false(run.shop_locked())
  assert_true(command_action(run, 7))
  assert_true(run.screen == @game.Help)
  assert_true(command_action(run, 7))
  assert_true(run.screen == @game.Planning)
  assert_true(command_action(run, 12))
  assert_true(run.muted())
  assert_true(command_action(run, 6))
  assert_true(run.speed() == 2)
  assert_false(command_action(run, 99))
}

///|
test "scouting opens from planning, preserves state, and closes" {
  let run = fresh_run(31U)
  let preview = run.enemy_preview()
  let shop = run.shop()
  let gold = run.gold()
  let hp = run.hp()
  let scout_rect = top_scout_rect()
  assert_eq(
    hit_test(run, scout_rect.x + 4.0, scout_rect.y + 4.0),
    @game.ScoutButton,
  )
  assert_true(command_action(run, 13))
  assert_true(run.screen == @game.Scout)
  assert_eq(run.screen_name(), "scout")
  assert_eq(run.enemy_preview().length(), preview.length())
  assert_eq(run.gold(), gold)
  assert_eq(run.hp(), hp)
  let close_rect = scout_close_rect()
  assert_eq(
    hit_test(run, close_rect.x + 4.0, close_rect.y + 4.0),
    @game.ScoutCloseButton,
  )
  assert_true(key_action(run, 27, true))
  assert_true(run.screen == @game.Planning)
  assert_eq(run.gold(), gold)
  assert_eq(run.shop()[0].unit_id, shop[0].unit_id)
  assert_true(key_action(run, 83, true))
  assert_true(run.screen == @game.Scout)
  assert_true(key_action(run, 83, true))
  assert_true(run.screen == @game.Planning)
}

///|
test "scouting is planning-only" {
  let run = fresh_run(32U)
  ignore(add_unit_for_test(run, 3, 1, true, 16))
  ignore(begin_fight(run))
  assert_true(run.screen == @game.Combat)
  let scout_rect = top_scout_rect()
  assert_eq(
    hit_test(run, scout_rect.x + 4.0, scout_rect.y + 4.0),
    @game.Nothing,
  )
  ignore(command_action(run, 13))
  assert_true(run.screen == @game.Combat)
}

///|
test "records count a completed victory once" {
  let run = fresh_run(2U)
  run.set_records(4, 12, 2, 0)
  run.screen = @game.Victory
  run.round = 12
  run.hp = 31
  assert_true(run.complete_record())
  assert_eq(run.best_round(), 12)
  assert_eq(run.best_hp(), 31)
  assert_eq(run.runs(), 3)
  assert_eq(run.wins(), 1)
  assert_eq(run.tier_best_round(@game.Adept), 12)
  assert_eq(run.tier_best_hp(@game.Adept), 31)
  assert_eq(run.tier_runs(@game.Adept), 1)
  assert_eq(run.tier_wins(@game.Adept), 1)
  assert_eq(run.tier_runs(@game.Initiate), 0)
  assert_true(run.has_achievement(0))
  assert_true(run.has_achievement(1))
  assert_false(run.has_achievement(2))
  assert_eq(run.achievement_total(), 2)
  assert_true(!run.complete_record())
  assert_eq(run.runs(), 3)
}

///|
test "per-tier records update only the active difficulty" {
  let nightmare = fresh_run(54U)
  nightmare.apply_difficulty(@game.Nightmare)
  nightmare.screen = @game.Victory
  nightmare.round = 12
  nightmare.hp = 17
  assert_true(nightmare.complete_record())
  assert_eq(nightmare.tier_best_round(@game.Nightmare), 12)
  assert_eq(nightmare.tier_best_hp(@game.Nightmare), 17)
  assert_eq(nightmare.tier_runs(@game.Nightmare), 1)
  assert_eq(nightmare.tier_wins(@game.Nightmare), 1)
  assert_eq(nightmare.tier_runs(@game.Initiate), 0)
  assert_eq(nightmare.tier_runs(@game.Adept), 0)
  assert_eq(nightmare.tier_best_round(@game.Adept), 0)

  let initiate = fresh_run(55U)
  initiate.apply_difficulty(@game.Initiate)
  initiate.screen = @game.GameOver
  initiate.round = 4
  initiate.hp = 0
  assert_true(initiate.complete_record())
  assert_eq(initiate.tier_best_round(@game.Initiate), 4)
  assert_eq(initiate.tier_best_hp(@game.Initiate), 0)
  assert_eq(initiate.tier_runs(@game.Initiate), 1)
  assert_eq(initiate.tier_wins(@game.Initiate), 0)
  assert_eq(initiate.tier_runs(@game.Nightmare), 0)

  let adept = fresh_run(56U)
  adept.set_tier_records([0, 0, 0, 0, 0, 23, 3, 1, 0, 0, 0, 0])
  adept.screen = @game.Victory
  adept.round = 12
  adept.hp = 18
  assert_true(adept.complete_record())
  assert_eq(adept.tier_best_round(@game.Adept), 12)
  assert_eq(adept.tier_best_hp(@game.Adept), 23)
  assert_eq(adept.tier_runs(@game.Adept), 4)
  assert_eq(adept.tier_wins(@game.Adept), 2)
}

///|
test "legacy global records inherit into the adept tier once" {
  let run = YirenRun::new(seed=57U)
  run.set_records(9, 27, 4, 2)
  assert_true(run.tier_records_all_zero())
  assert_true(run.inherit_legacy_records())
  assert_eq(run.tier_best_round(@game.Adept), 9)
  assert_eq(run.tier_best_hp(@game.Adept), 27)
  assert_eq(run.tier_runs(@game.Adept), 4)
  assert_eq(run.tier_wins(@game.Adept), 2)
  assert_eq(run.tier_runs(@game.Initiate), 0)
  assert_eq(run.tier_runs(@game.Nightmare), 0)
  assert_false(run.inherit_legacy_records())

  let empty = YirenRun::new(seed=58U)
  empty.set_records(9, 27, 0, 0)
  assert_false(empty.inherit_legacy_records())

  let populated = YirenRun::new(seed=59U)
  populated.set_tier_records([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  populated.set_records(9, 27, 4, 2)
  assert_false(populated.inherit_legacy_records())
  assert_eq(populated.tier_best_round(@game.Adept), 0)
}

///|
test "set tier records clamps negatives and pads missing slots" {
  let run = YirenRun::new(seed=60U)
  run.set_tier_records([-5, 3])
  assert_eq(run.tier_record_at(0), 0)
  assert_eq(run.tier_record_at(1), 3)
  assert_eq(run.tier_record_at(11), 0)
  run.set_tier_records([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])
  assert_eq(run.tier_record_at(11), 12)
}

///|
test "achievement evaluation covers career and victory milestones" {
  let run = YirenRun::new(seed=51U)
  assert_eq(@game.evaluate_achievements(run), 0)
  run.runs = 1
  let first_run = @game.evaluate_achievements(run)
  assert_true(@game.achievement_has(first_run, 0))
  assert_false(@game.achievement_has(first_run, 1))
  run.wins = 1
  let first_win = @game.evaluate_achievements(run)
  assert_true(@game.achievement_has(first_win, 1))

  run.screen = @game.GameOver
  run.hp = 3
  assert_false(@game.achievement_has(@game.evaluate_achievements(run), 7))
  run.screen = @game.Victory
  assert_true(@game.achievement_has(@game.evaluate_achievements(run), 7))
  run.hp = 6
  assert_false(@game.achievement_has(@game.evaluate_achievements(run), 7))
  run.difficulty = @game.Nightmare
  assert_true(@game.achievement_has(@game.evaluate_achievements(run), 3))
  run.difficulty = @game.Adept
  assert_false(@game.achievement_has(@game.evaluate_achievements(run), 3))

  for index in 0..<11 {
    run.history.push({
      round: index + 1,
      win: true,
      draw: false,
      damage: 0,
      hp_after: 40,
      gold_after: 0,
      player_alive: 1,
      enemy_alive: 0,
      total_damage: 0.0,
      mvp_name: "test",
    })
  }
  assert_false(@game.achievement_has(@game.evaluate_achievements(run), 2))
  run.history.push({
    round: 12,
    win: true,
    draw: false,
    damage: 0,
    hp_after: 40,
    gold_after: 0,
    player_alive: 1,
    enemy_alive: 0,
    total_damage: 0.0,
    mvp_name: "test",
  })
  assert_true(@game.achievement_has(@game.evaluate_achievements(run), 2))
  run.history[0] = {
    round: 1,
    win: false,
    draw: true,
    damage: 0,
    hp_after: 40,
    gold_after: 0,
    player_alive: 1,
    enemy_alive: 1,
    total_damage: 0.0,
    mvp_name: "test",
  }
  assert_false(@game.achievement_has(@game.evaluate_achievements(run), 2))
}

///|
test "achievement evaluation reads roster, wonders, and refined items" {
  let run = fresh_run(52U)
  assert_eq(@game.evaluate_achievements(run), 0)
  ignore(add_unit_for_test(run, 0, 3, true, 16))
  assert_true(@game.achievement_has(@game.evaluate_achievements(run), 4))
  assert_false(@game.achievement_has(@game.evaluate_achievements(run), 5))
  assert_false(@game.achievement_has(@game.evaluate_achievements(run), 6))
  run.augments = [30, 31]
  assert_true(@game.achievement_has(@game.evaluate_achievements(run), 5))
  run.board[0].items.push(@game.refined_item_id(0))
  assert_true(@game.achievement_has(@game.evaluate_achievements(run), 6))

  let bench = fresh_run(53U)
  ignore(add_unit_for_test(bench, 1, 3, false, -1))
  assert_true(@game.achievement_has(@game.evaluate_achievements(bench), 4))
}

///|
test "achievement masks sanitize to eight bits and count correctly" {
  assert_eq(@game.achievement_bit(-1), 0)
  assert_eq(@game.achievement_bit(8), 0)
  assert_eq(@game.achievement_mask_all(), 255)
  assert_eq(@game.achievement_count_in(0), 0)
  assert_eq(@game.achievement_count_in(0x0F), 4)
  let run = YirenRun::new(seed=54U)
  run.apply_achievements(0x1FF)
  assert_eq(run.achievements(), 255)
  assert_eq(run.achievement_total(), 8)
  assert_true(run.has_achievement(7))
  run.apply_achievements(-1)
  assert_eq(run.achievements(), 255)
  run.apply_achievements(0)
  assert_eq(run.achievement_total(), 0)
}

///|
test "complete_record unlocks all achievements once and announces them" {
  let run = fresh_run(57U)
  run.apply_difficulty(@game.Nightmare)
  run.screen = @game.Victory
  run.round = 12
  run.hp = 5
  for index in 0..<12 {
    run.history.push({
      round: index + 1,
      win: true,
      draw: false,
      damage: 0,
      hp_after: 40,
      gold_after: 0,
      player_alive: 3,
      enemy_alive: 0,
      total_damage: 0.0,
      mvp_name: "test",
    })
  }
  ignore(add_unit_for_test(run, 0, 3, true, 16))
  run.augments = [30, 31]
  run.board[0].items.push(@game.refined_item_id(0))
  assert_eq(run.achievement_total(), 0)
  assert_true(run.complete_record())
  assert_eq(run.achievement_total(), 8)
  for id in 0..<8 {
    assert_true(run.has_achievement(id))
  }
  assert_true(run.take_announcement().contains("成就解锁"))
  assert_false(run.complete_record())
  assert_eq(run.achievement_total(), 8)
  assert_eq(run.tier_runs(@game.Nightmare), 1)
  assert_eq(run.tier_wins(@game.Nightmare), 1)
  assert_eq(run.tier_best_hp(@game.Nightmare), 5)
}

///|
test "help overlay has five pages and clamps navigation" {
  let run = fresh_run(61U)
  assert_true(command_action(run, 7))
  assert_true(run.screen == @game.Help)
  assert_eq(run.help_page, 0)
  ignore(apply_hit(run, @game.HelpNextButton))
  ignore(apply_hit(run, @game.HelpNextButton))
  ignore(apply_hit(run, @game.HelpNextButton))
  assert_eq(run.help_page, 3)
  ignore(apply_hit(run, @game.HelpNextButton))
  assert_eq(run.help_page, 4)
  ignore(apply_hit(run, @game.HelpNextButton))
  assert_eq(run.help_page, 4)
  ignore(apply_hit(run, @game.HelpPrevButton))
  assert_eq(run.help_page, 3)
}

///|
test "seed sweep completes and keeps a baseline win rate" {
  let mut wins = 0
  for seed in 1..<80 {
    let run = play_full_run(seed.reinterpret_as_uint())
    assert_true(run.screen == @game.Victory || run.screen == @game.GameOver)
    if run.screen == @game.Victory {
      wins = wins + 1
    }
  }
  assert_true(wins >= 2)
}
