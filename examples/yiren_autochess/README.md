# Yiren Autochess / 异人棋局 · 一人之下

A single-player, 12-round autochess vertical slice built for the fourteenth
Mo Creative showcase entry. Buy units, merge stars, collect synergies, equip
items, choose augments, and fight deterministic auto-battles against PvE,
named PvP, and boss lineups. Between-round 异人委托 events add run-defining
economy tradeoffs. One run is intended to take 8–12 minutes.

> **Fan-made prototype.** This is a non-commercial fan work. Character names
> and world elements come from *The Outcast* / 《一人之下》; copyright belongs
> to the original author and rights holders. This project is not affiliated
> with or endorsed by them. It ships no original artwork, audio, fonts, or
> other assets. Every frame is drawn procedurally by MoonBit + p5.

## Play it

From the repository root:

```sh
npm ci
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npm run serve
```

Open `http://127.0.0.1:8080/games/yiren-autochess/index.html`. The page must be
served over HTTP because `app.wasm` is loaded with `fetch`; opening the file
with `file://` does not work. The showcase entry is
`_site/games/yiren-autochess/`, and its stable id is `yiren-autochess`.

To package only this Toy:

```sh
node examples/yiren_autochess/package-toy.mjs
```

The zip and size report are written under `artifacts/`.

## Controls

| Input | Action |
|---|---|
| `Enter` | Start a run, continue from a result, restart after victory/defeat, or accept the first contract choice |
| `1`–`5` | Buy the matching shop card; `1`–`3` also pick an augment, item draft, or contract |
| `R` | Refresh the shop for 2 qi coins |
| `L` | Lock or unlock the current shop for the next round |
| `E` | Buy 4 XP for 4 qi coins |
| `A` | Deterministic auto-deploy from bench and board |
| `Space` | Start the fight from planning, continue from a result, or accept the first contract choice |
| `S` | Open or close the planning-only enemy scouting overlay |
| `Q` | Arm the once-per-battle time stop |
| `F` | Cycle combat speed 1× → 2× → 4× |
| `X` | Sell the selected unit |
| `D` | Cycle 入门 → 修行 → 绝境 on the title screen (or click a difficulty chip) |
| `Esc` | Clear selection, close scouting/help, or return to the title from victory/defeat |
| `H` | Open or close the five-page help |

Pointer play supports click-to-select and click-to-place plus drag-and-drop
from bench to board or between board cells. A drag starts after an 8 px
threshold, so taps and small jitters keep the click path intact. During time
stop, press `Q`, click one of your units, then click an empty legal cell or
another non-enemy-occupied cell to move or swap. All hit testing happens in
MoonBit; JavaScript only forwards raw pointer coordinates.

Phones and short landscape windows replace the keyboard hint with a
screen-aware command deck. Its 42 px buttons cover start/continue/restart,
refresh, XP, shop lock, auto-deploy, fight, sell, scouting, time stop, speed,
help, and mute. Each button sends a semantic command id to MoonBit's
`runtime_command`; the shared runtime only filters buttons by the published
screen and never mirrors game rules.

The page adds a `data-fullscreen-toggle` button (wired by the shared runtime)
and a portrait rotate hint. The button hides itself when the Fullscreen API is
unavailable; landscape short-height CSS trims page chrome around the canvas.

## Difficulty

The title screen offers three tiers; the choice persists across reloads and
applies only at the combat layer, so unit and boss content stay authored:

| Tier | Starting HP | Enemy stat scale | Intent |
|---|---:|---:|---|
| 入门 | 45 | 88% | Learn shops, merges, and positioning |
| 修行 | 40 | 100% | The baseline balance target |
| 绝境 | 35 | 112% | Tight economy and combat checks |

After victory or defeat the end panel adds 返回标题 (`Esc`), so a run can end
and the next tier can be chosen without reloading. `Enter`/`Space` still starts
a fresh run immediately at the same tier.

## Run structure

| Round | Opponent | Type | Teaching / pressure |
|---|---|---|---|
| 1 | 异人暴动 · 傀儡 | PvE | Learn buy, deploy, fight |
| 2 | 异人暴动 · 傀儡 | PvE | Merge and synergy; first augment |
| 3 | 全性 · 沈冲 | PvP | First named lineup; item draft |
| 4 | 天下会 · 风星潼 | PvP | Backline and economy pressure |
| 5 | 武侯派 · 诸葛青 | PvP | Spell burst; random item and augment |
| 6 | 天师府 · 张灵玉 | PvP | Tanks and shields |
| 7 | 秘藏守卫 · 傀儡 | PvE | Item draft and recovery round |
| 8 | 全性 · 夏禾 | PvP | Assassin dives; augment |
| 9 | 天下会 · 风正豪 | PvP | Frontline pressure; random item |
| 10 | 武侯派 · 王也 | PvP | Time-stop and positioning test |
| 11 | 八奇技守卫 · 傀儡 | PvE | Item draft, bonus item, and augment |
| 12 | 天师府 · 张之维 | Boss | Final exam; win the round to win the run |

The player starts with 40 HP, 10 gold, and level 3. A win on round 12 is a
victory regardless of remaining HP. Reaching 0 HP or losing round 12 ends the
run; both end screens offer a new run.

After the result screen for rounds 1, 4, and 9, the run opens a 异人委托
screen. Six data-driven events rotate through an event-only RNG, so the same
seed always presents the same jobs and adding events does not reshuffle shop or
AI randomness. Every event has three choices: a high-tempo job with an HP or
gold cost, a safer alternative, and `婉拒这单`, a true decline that changes
nothing. The event resolves before any item draft or augment queued for that
round.

| Event | Client | Example tradeoffs |
|---|---|---|
| 城南急件 | 哪都通 · 临时委托 | +7 gold / -4 HP; +3 gold; decline |
| 黑市法器 | 全性 · 匿名卖家 | -5 gold / random item; +2 gold / -3 HP; decline |
| 天师问卜 | 天师府 · 老道士 | -3 gold / random item; -4 gold / +6 HP; decline |
| 机关试炼 | 武侯派 · 诸葛门人 | 5 XP / -5 HP; 2 XP; decline |
| 天下会调停 | 天下会 · 风家管事 | +5 gold / +2 HP; +8 gold / -4 HP; decline |
| 旧书残卷 | 八奇技 · 无名旧书摊 | -6 gold / 8 XP; 4 XP; decline |

A choice that would spend more gold than the player has, or grant an item
while the ten-slot rail is full, is rejected with an announcement and the
screen stays open. HP costs can end the run. Accepted choices log their outcome
and clear `pendingContract`/`contractId` before the next round or reward
screen.

## Rules implemented in MoonBit

- **Shop and pool:** five cards, odds by level, finite pools of 30/25/20/15/10
  cards per cost, free refresh at the start of each round, paid refresh for 2
  gold.
- **Shop lock:** `L` or the 锁牌 button keeps the current five slots through the
  next round start and clears the lock automatically; sold slots stay sold.
- **Economy:** 5 base gold, interest `floor(gold / 10)` capped at 5 (augment can
  raise the cap), +1/+2 streak rewards, +1 win reward, +2 XP per round, and
  4 gold for 4 XP.
- **Merging:** three copies of the same id and star merge automatically, with
  deployed/equipped units preferred as the base. Two-star stats are 2× base;
  three-star stats are 3.6×. Excess copied items return to the item rail.
- **Synergies:** five factions at 2/3/4 and five roles at 2/3. Only distinct
  deployed unit ids count; bench copies and extra stars do not add stacks.
- **Home elements:** each board cell is one of the five elements (`pos % 5`);
  a unit standing on its faction's element cell gains +10% damage and +10
  starting energy.
- **Items:** twenty-three 法器 (eighteen stat items plus five faction
  emblems), at most 10 in the rail and 3 per unit. Rounds 3/7/11 offer three
  distinct item choices; rounds 5/9 grant a random item, and round 11 adds one
  random bonus item after the draft. Repeated percentage modifiers add in the
  same multiplier bucket rather than multiplying each other. An emblem makes
  its wearer count toward that faction for synergies but grants no stats; each
  distinct deployed unit id still counts at most once per faction.
- **Refinement:** two identical stat items on one unit automatically fuse into
  a single `·精` artifact with 1.5× stats; refinement works at the three-item
  cap, consumes both copies, and never applies to faction emblems. Base ids
  stay in the rail and draft; refined ids are base + 100.
- **Scouting:** planning has a read-only `scout` overlay opened by the `侦`
  top-bar button, `S`, or the touch deck. It shows the complete enemy
  lineup with stars, factions, roles, home elements, costs, and equipped items,
  plus every active/dormant synergy's count, tier, next threshold, and effect.
  It reads the round-start `enemy_preview`; opening or closing it never spends
  gold, rerolls the shop, advances the round, or changes AI/combat rolls.
- **异人委托:** after rounds 1/4/9, choose one of two economy/HP/XP/item
  tradeoffs or decline. Choices are validated against gold and item capacity;
  an event can reduce HP to zero and end the run. Events use an isolated RNG
  stream and do not repeat until the six-event pool is exhausted.
- **Augments:** thirty ordinary 卦象 plus eight 八奇技; rounds 2/5/8/11 offer
  three distinct choices. Rounds 5/11 replace one choice with an unowned
  八奇技, and every effect is part of the combat snapshot. When round 11 has
  both a draft and an augment, the item draft is resolved first.
- **八奇技:** 炁体源流 refunds 50 energy after a unit's first cast; 拘灵遣将
  heals and stacks attack on kills; 通天箓 makes each round's first reroll
  free; 风后奇门 treats every cell as home; 双全手 prevents one lethal hit;
  神机百炼 amplifies item stats by 50%; 六库仙贼 adds lifesteal and turns
  overhealing into shields; 大罗洞观 drains 40 starting energy from enemies.
- **Combat:** fixed 30 ticks per second, 1,350 ticks maximum, deterministic
  targeting/pathing/order, energy at 100, physical/magic mitigation, shields,
  stun, slow, burn, lifesteal, critical hits, and at least six data-driven
  ability behaviors.
- **AI:** lineup generation depends only on seed and round. It never reads the
  player's board, so it cannot counter-pick. Round cost caps and gold budgets
  keep early opponents teachable and the boss fully equipped.
- **Flow:** a 12-round state machine covering title, planning, scouting, combat,
  result, augment choice, victory, defeat, help, and restart. A completed run
  updates the active difficulty's career record (best round, best winning HP,
  runs, wins), shown on the title and end screens; legacy global records are
  inherited into 修行 once. Eight persisted achievements record milestones
  without granting bonuses. Each result also shows a top-three damage
  leaderboard; the end screen adds a 12-round win/loss strip, total damage, the
  run-wide damage board, and achievement progress.

## Achievements

Each achievement is one bit in an additive `localStorage` mask. They are
evaluated once when a run completes; new unlocks appear in the run log and the
end-screen announcement.

| Id | Achievement | Condition |
|---:|---|---|
| 0 | 初入异人界 | Complete any run |
| 1 | 首胜 | Win all 12 rounds for the first time |
| 2 | 全胜通关 | Clear with a 12-win history |
| 3 | 绝境通关 | Clear on 绝境 |
| 4 | 三星异人 | Own a 3-star unit on the board or bench at settlement |
| 5 | 双奇技 | Own two 八奇技 in the same run |
| 6 | 炼器有成 | Own a refined `·精` artifact at settlement |
| 7 | 残血通关 | Clear with 5 HP or less |

## Architecture

```text
game/        Pure MoonBit rules, content, economy, shop, merge, synergy,
             combat, AI, run flow, snapshot JSON, input/layout semantics
paint/       p5-only presentation; reads game state and combat snapshots
toy_wasm/    wasm-gc composition root; exports the runtime ABI
toy_source/  HTML/CSS/browser entrypoint; no game rules or hit testing
```

`game/` imports only the root `moui-mbt/mo_creative` package. `paint/` imports
`p5/` and `game/`. `toy_wasm/` imports the browser canvas host, `p5/`, `game/`,
and `paint/`. The browser host publishes the compact state object on
`window.__yirenAutochessState`; the lifecycle key
`window.__yirenLifecycleState` remains `loading`/`running`/`failed`.

The game uses the additive 1280×720 host capabilities
`BrowserCanvasSurface::new_sized`, `publish_state`, `announce`,
`prefers_reduced_motion`, `play_sound`, `storage_int`, and
`set_storage_int`, plus the runtime `data-logical-width`,
`data-logical-height`, `data-max-dpr`, and `data-game-state-key` attributes.
Sound cues are synthesized by the browser host as short WebAudio tones and
noise bursts; MoonBit only emits semantic `SoundEvent` ids. Per-tier career
records use namespaced integers in `localStorage` slots 5–16, achievements use
slot 17, and storage failure degrades to zeroed records. Toys that omit the new
attributes keep the historical 960×540 / DPR 2 behavior.

## Determinism and tests

`YirenRun::new(seed=...)` owns all run randomness. The same seed and the same
ordered actions produce the same shops, AI lineups, and combat outcome.
Combat advances only by fixed ticks; `advance(now_ms)` updates presentation time
and the tick accumulator, not rules by wall-clock time.

The deterministic full-run test uses a fixed buying plan and seed `44`; it
chooses the decline option and reaches round 12, defeating 张之维 with 26 HP
remaining. A 79-seed sweep checks that every focused-bot run reaches a terminal
state and that multiple seeds still win. Other fixed seeds are not guaranteed
to win — that is intended for a roguelike, and the result screen shows the
decisions that led there.

Evidence commands:

```sh
moon fmt --check
moon check
moon test examples/yiren_autochess/game --target native
moon test examples/yiren_autochess/game --target wasm-gc
moon test examples/yiren_autochess/paint --target native
moon test examples/yiren_autochess/paint --target wasm-gc
node scripts/package-all-toys.mjs
node scripts/build-showcase.mjs
npm run smoke
npm run smoke:screenshots
npm run perf
npm run a11y
```

`game_test.mbt` covers content contracts, shop odds and pools, shop locking,
economy and streaks, merges and refunds, synergy thresholds and snapshot
effects, home-element bonuses and the expanded item/augment pool, combat
determinism and finite bounds, statuses/time stop/boss outcomes, AI determinism
and budgets, flow/restart, layout hit rectangles, deterministic auto-deploy,
drag deployment, touch command dispatch, sound/mute events, per-tier career
records and legacy inheritance, all eight achievements and mask sanitization,
five-page help navigation, 异人委托 tradeoffs and rejection paths, faction
emblems and duplicate-id counting, duplicate-item refinement and its combat
stats, planning-only scouting, and the seeded full run, including per-round
history, sorted damage aggregation, item drafts, and the round-11 reward queue.
`paint_test.mbt` checks
deterministic 1280×720 frames,
the per-tier career/achievement lines and fifth help page, reduced-motion
stability, the planning HUD, the item-draft and 异人委托
overlays, the scouting overlay with enemy units/items/synergies, the combat
theater and boss stage, the refined-artifact label, and the end-panel recap.

## Screenshot

![Yiren Autochess](../../docs/images/yiren-autochess.png)

The image at `docs/images/yiren-autochess.png` is generated by
`npm run smoke:screenshots` from the built showcase page; it is not a
hand-supplied asset.

## Known gaps

- Audio is fully procedural: short WebAudio cues plus an adaptive drone,
  pentatonic pluck, and combat/boss percussion score synthesized by the host.
  There is no voice, sample asset, music file, or MoonBit audio decoder; the
  in-game mute flag gates both cues and score.
- Click, keyboard, drag placement, and a screen-aware touch command deck are
  implemented. A fully reflowed portrait board, long-press unit details, and a
  drag-cancellation animation remain follow-up work.
- This slice contains 40 purchasable units, 23 items, 30 ordinary augments,
  eight 八奇技, and six 异人委托 events. The intended follow-up expands content
  after balance review.
- Balance is proven for a focused deterministic roster and a 79-seed terminal
  sweep; broad seed-by-seed win-rate tuning and human playtesting remain
  follow-up work.
- Career records are local-only (twelve tier integers plus the achievement
  mask); there is no full save/load, account, network play, leaderboard, or
  commerce.
- The renderer is deliberately Canvas2D. The current battle theater uses
  row-depth scaling, sorted actors, perspective stage lines, and event-driven
  projectiles; `CombatSnapshot` remains renderer-neutral for a future
  `moui_3d`/WebGPU theater, but WebGPU is out of scope for this slice.

## IP statement

This is a fan-made, non-commercial prototype. Character names and world
elements are from *The Outcast* / 《一人之下》 and remain the property of the
original author and rights holders. This project is not affiliated with,
sponsored by, or endorsed by the rights holders. No original images, audio,
fonts, or other licensed assets are included. All visuals are generated at
runtime by MoonBit + p5.
