///|
/// Browser-facing state publishing. The rules package owns the serialized
/// state; the host only writes it to the game-state key and never derives or
/// changes gameplay from it.

///|
fn json_escape(text : String) -> String {
  // All state strings come from the bundled content tables, which contain no
  // control characters or quotes. Keeping this hook explicit makes it easy to
  // harden if future content becomes user-authored.
  text
}

///|
fn json_string(value : String) -> String {
  "\"" + json_escape(value) + "\""
}

///|
fn json_bool(value : Bool) -> String {
  if value {
    "true"
  } else {
    "false"
  }
}

///|
fn json_nullable_int(value : Int32) -> String {
  if value < 0 {
    "null"
  } else {
    value.to_string()
  }
}

///|
fn json_shop(run : YirenRun) -> String {
  let parts : Array[String] = []
  for slot in run.shop {
    if slot.unit_id < 0 || slot.sold {
      continue
    }
    let def = unit_def(slot.unit_id)
    let fields : Array[String] = [
      "\"id\":" + json_string("u" + def.id.to_string()),
      "\"name\":" + json_string(def.name),
      "\"cost\":" + def.cost.to_string(),
      "\"star\":1",
      "\"faction\":" + json_string(faction_name(def.faction)),
      "\"role\":" + json_string(role_name(def.role)),
      "\"element\":" + json_string(element_name(faction_element(def.faction))),
    ]
    parts.push("{" + fields.join(",") + "}")
  }
  "[" + parts.join(",") + "]"
}

///|
fn json_synergies(run : YirenRun) -> String {
  let statuses = synergy_statuses(run.board)
  let parts : Array[String] = []
  for status in statuses {
    if status.count <= 0 {
      continue
    }
    let fields : Array[String] = [
      "\"name\":" + json_string(status.label),
      "\"count\":" + status.count.to_string(),
      "\"tier\":" + status.tier.to_string(),
      "\"next\":" + status.next_count.to_string(),
      "\"maxTier\":" + status.max_tier.to_string(),
    ]
    parts.push("{" + fields.join(",") + "}")
  }
  "[" + parts.join(",") + "]"
}

///|
fn json_combat(run : YirenRun) -> String {
  match run.combat {
    None =>
      "{\"tick\":0,\"seconds\":0,\"playerAlive\":0,\"enemyAlive\":0,\"winner\":null}"
    Some(state) => {
      let snapshot = state.snapshot()
      let fields : Array[String] = [
        "\"tick\":" + snapshot.tick.to_string(),
        "\"seconds\":" + snapshot.seconds.to_string(),
        "\"playerAlive\":" + snapshot.player_alive.to_string(),
        "\"enemyAlive\":" + snapshot.enemy_alive.to_string(),
        "\"winner\":" + json_nullable_int(snapshot.winner),
        "\"timeStop\":" + json_bool(run.time_stop_active),
        "\"timeStopUsed\":" + json_bool(run.time_stop_used),
      ]
      "{" + fields.join(",") + "}"
    }
  }
}

///|
fn json_result(run : YirenRun) -> String {
  match run.result {
    None => "null"
    Some(result) => {
      let fields : Array[String] = [
        "\"win\":" + json_bool(result.win),
        "\"draw\":" + json_bool(result.draw),
        "\"damage\":" + result.damage.to_string(),
        "\"reward\":" +
        (result.base_reward + result.interest + result.streak_reward).to_string(),
        "\"playerAlive\":" + result.player_alive.to_string(),
        "\"enemyAlive\":" + result.enemy_alive.to_string(),
        "\"mvp\":" + json_string(result.mvp_name),
        "\"seconds\":" + result.seconds.to_string(),
      ]
      "{" + fields.join(",") + "}"
    }
  }
}

///|
fn json_int_array(values : Array[Int32]) -> String {
  let parts : Array[String] = []
  for value in values {
    parts.push(value.to_string())
  }
  "[" + parts.join(",") + "]"
}

///|
pub fn state_json(run : YirenRun) -> String {
  let fields : Array[String] = [
    "\"screen\":" + json_string(run.screen_name()),
    "\"difficulty\":" + json_string(difficulty_name(run.difficulty)),
    "\"difficultyId\":" + difficulty_id(run.difficulty).to_string(),
    "\"maxHp\":" + run.max_hp().to_string(),
    "\"tierBestRound\":" + run.tier_best_round(run.difficulty).to_string(),
    "\"tierBestHp\":" + run.tier_best_hp(run.difficulty).to_string(),
    "\"tierRuns\":" + run.tier_runs(run.difficulty).to_string(),
    "\"tierWins\":" + run.tier_wins(run.difficulty).to_string(),
    "\"achievements\":" + run.achievements.to_string(),
    "\"achievementCount\":" + run.achievement_total().to_string(),
    "\"round\":" + run.round.to_string(),
    "\"phase\":" + json_string(run.phase_name()),
    "\"hp\":" + run.hp.to_string(),
    "\"gold\":" + run.gold.to_string(),
    "\"shopLocked\":" + json_bool(run.shop_locked),
    "\"level\":" + run.level.to_string(),
    "\"xp\":" + run.xp.to_string(),
    "\"streak\":" + run.streak.to_string(),
    "\"shop\":" + json_shop(run),
    "\"bench\":" + run.bench.length().to_string(),
    "\"board\":" + run.board.length().to_string(),
    "\"deployCap\":" + run.deploy_cap().to_string(),
    "\"items\":" + run.items.length().to_string(),
    "\"itemIds\":" + json_int_array(run.items),
    "\"itemChoices\":" + json_int_array(run.item_choices),
    "\"augments\":" + json_int_array(run.augments),
    "\"augmentChoices\":" + json_int_array(run.augment_choices),
    "\"pendingContract\":" + json_bool(run.pending_contract),
    "\"contractId\":" + json_nullable_int(run.contract_id),
    "\"synergies\":" + json_synergies(run),
    "\"combat\":" + json_combat(run),
    "\"result\":" + json_result(run),
    "\"speed\":" + run.speed.to_string(),
    "\"muted\":" + json_bool(run.muted),
    "\"reducedMotion\":" + json_bool(run.reduced_motion),
    "\"opponent\":" + json_string(opponent_def(run.round).name),
    "\"seed\":" + run.seed.to_string(),
    "\"stateVersion\":" + run.state_version.to_string(),
  ]
  "{" + fields.join(",") + "}"
}
