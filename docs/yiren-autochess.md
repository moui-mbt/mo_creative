# Yiren Autochess / 异人棋局 · 一人之下

`examples/yiren_autochess` is the fourteenth Mo Creative showcase entry: a
playable, single-player autochess vertical slice built with a pure MoonBit
rules package and a p5 Canvas2D presentation layer. It is a fan-made,
non-commercial prototype, not an official *The Outcast* / 《一人之下》 product.

## Showcase entry

- Example: `examples/yiren_autochess`
- Toy id / slug: `yiren-autochess`
- Built path: `_site/games/yiren-autochess/index.html`
- Page title: `异人棋局 · 一人之下 | Mo Creative`
- Logical resolution: 1280×720
- State keys: lifecycle `__yirenLifecycleState`, game state
  `__yirenAutochessState`

The existing thirteen entries keep their URLs, ids, titles, state keys, and
default behavior. The new entry is added to packaging, the showcase manifest,
browser smoke, performance/accessibility harnesses, CI, and the README gallery.

## Player path

The title screen is an attract-mode ink painting: layered mountains, moon,
clouds, drifting talismans, a cinnabar seal, and six breathing unit silhouettes.
It also shows the active tier's career record, achievement progress, and three
difficulty chips. `开始棋局`
starts round 1. Planning exposes
the shop, bench, board, synergy rail, item rail, and actions; bench and board
units support click-to-place, drag-and-drop, and deterministic auto-deploy.
`迎战` starts the deterministic battle in a Canvas2D battle theater with
depth-scaled actors, a perspective stage, and event-driven projectiles; the
host also starts an adaptive procedural score on the first gesture. On touch
screens, a screen-aware command deck replaces the desktop hint row with
full-size controls. During planning, an enemy-scouting overlay exposes the
opponent's complete lineup, items, and synergy tiers without changing the run.
Results show the opponent, damage,
rewards, streak, combat summary, and that fight's top-three damage leaders;
rounds 2/5/8/11 add a three-choice augment, while rounds 3/7/11 add a
three-choice item draft. After rounds 1/4/9, a 异人委托 event offers a paid
job, a cautious alternative, and a true decline before the next round starts.
The round-5 and round-11 augment screens mix one unowned 八奇技 into the three
choices, making those two rewards the run's main build-defining moments.
Round 12 is the boss. Victory and defeat both show a full run recap and offer
a new run immediately, or 返回标题 to change the difficulty.

The run is 12 rounds:

| Round | Opponent | Type | Intent |
|---|---|---|---|
| 1 | 异人暴动 · 傀儡 | PvE | Buy, deploy, fight |
| 2 | 异人暴动 · 傀儡 | PvE | Merge/synergy; augment |
| 3 | 全性 · 沈冲 | PvP | Named lineup; item draft |
| 4 | 天下会 · 风星潼 | PvP | Backline/economy |
| 5 | 武侯派 · 诸葛青 | PvP | Spell burst; random item + augment |
| 6 | 天师府 · 张灵玉 | PvP | Tanks/shields |
| 7 | 秘藏守卫 · 傀儡 | PvE | Item draft and recovery |
| 8 | 全性 · 夏禾 | PvP | Assassin dive; augment |
| 9 | 天下会 · 风正豪 | PvP | Frontline; item |
| 10 | 武侯派 · 王也 | PvP | Time stop/positioning |
| 11 | 八奇技守卫 · 傀儡 | PvE | Item draft + bonus item + augment |
| 12 | 天师府 · 张之维 | Boss | Final exam |

After the result screen for rounds 1, 4, and 9, the run opens a 异人委托
screen. The same seed always draws the same event from an event-only RNG, and
events do not repeat until the six-event pool is exhausted. Each event has
three choices: a high-tempo job with an HP or gold cost, a lower-risk
alternative, and `婉拒这单` (decline), which changes nothing. The event resolves
before any item draft or augment queued for that round.

## Controls and touch deck

Keyboard: `Enter` starts/continues/restarts; `1–5` buys or picks a draft;
`R` refreshes, `L` locks the shop, `E` buys XP, `A` auto-deploys, `Space`
fights, `Q` arms time stop, `F` cycles speed, `X` sells, `Esc` clears or closes
help, and `H` opens/closes the five-page help. `D` cycles difficulty on the
title screen;
`Esc` returns to the title from victory/defeat. `S` opens and closes enemy
scouting from planning; `Esc` also closes it. On a 异人委托, `1–3` picks a
choice and `Enter`/`Space` accepts the first (risky) option.

Pointer and touch support click-to-select, click-to-place, and drag deployment
with an 8 px threshold (so taps remain taps). During time stop, tap one of your
units and then a legal destination.

Phones and short landscape windows show a `[data-command-deck]` toolbar in
place of the keyboard hint. Its 42 px buttons are filtered by the published
screen and dispatch semantic command ids to MoonBit's `runtime_command`; the
rules, economy, and legality checks stay in the game package. The deck covers
start/continue/restart, refresh, XP, shop lock, auto-deploy, fight, sell,
scouting, time stop, speed, help, and sound. Entries without
`data-command-deck` keep their existing page chrome.

## Enemy scouting

The planning top bar has a `侦` button; `S`, the touch deck's `侦查` command,
or the top-bar button opens the `scout` screen. The overlay is
read-only and planning-only: it never advances the round, spends gold, or
rerolls the shop. It shows:

- opponent name, type, trait, flavor, base damage, gold budget, and per-unit
  cost cap;
- every enemy unit's name, star, faction, role, home element, cost, and all
  three equipped 法器;
- active and dormant enemy synergies with count, tier, next threshold, and the
  exact effect text the combat snapshot uses.

Enemy lineups are already generated at round start by `generate_enemy` from
the seed and the opponent's faction preference. The scout reads that same
`enemy_preview`; it does not generate a new lineup or inspect the player's
board. Closing restores planning and publishes the normal state again. The
published state exposes only the additive example-level `scout` screen value;
no new state keys or host ABI are required.

## Economy and flow

- Difficulty: 入门 starts at 45 HP with enemies at 88% of their combat stats;
  修行 is the baseline 40 HP / 100%; 绝境 starts at 35 HP / 112%. The title
  chips and `D` select a tier; the choice is stored in an additive
  `localStorage` integer (slot 4), defaults to 修行, survives restarts, and is
  also published as additive `difficulty`, `difficultyId`, and `maxHp` state.
- Start: 10 gold, level 3, 0 XP; HP comes from the selected tier.
- Levels 3–7; XP to next level: 2, 6, 12, 20. Deploy cap equals level.
- Shop: five cards; free refresh at round start; manual refresh costs 2 gold;
  4 XP costs 4 gold.
- Shop lock: `L`, the 锁牌 button, or `LockShopButton` toggles the lock. The
  next round start keeps the current five slots (sold slots stay sold), then
  clears the lock automatically; manual refresh still works while locked.
- Shop odds (percent by cost 1–5):

| Level | 1-cost | 2-cost | 3-cost | 4-cost | 5-cost |
|---|---:|---:|---:|---:|---:|
| 3 | 55 | 30 | 15 | 0 | 0 |
| 4 | 45 | 30 | 20 | 5 | 0 |
| 5 | 35 | 30 | 24 | 11 | 0 |
| 6 | 25 | 28 | 30 | 17 | 0 |
| 7 | 18 | 22 | 30 | 24 | 6 |

Each cost has a finite single-player pool of 30/25/20/15/10 cards. Pools are
returned on refresh, exhausted costs disappear, and the boss never enters the
shop.

- Income: `5 + interest + streak + win bonus + augment/synergy gold`.
- Interest: `floor(gold / 10)`, normally capped at 5; the 命数 augment raises
  the cap by 2.
- Streak: two consecutive wins/losses give +1, three or more give +2.
- Every round: +2 XP. Combat damage: PvE is lower, PvP/Boss higher; a loss deals
  `max(2, base_damage + surviving_enemies)` and is capped at 14.
- Timeout/draw: remaining total HP percentage decides; a true draw counts as a
  small player loss for 2 HP and does not extend the streak.
- Victory: win round 12. Defeat: HP reaches 0 or round 12 is lost.
- Career records are stored per difficulty tier; see
  [Career records and achievements](#career-records-and-achievements).

## Career records and achievements

Each difficulty keeps its own career line: best round reached, best winning HP,
runs, and wins. Completing a run updates only the active tier, so 入门's larger
HP pool cannot inflate the 绝境 record. The title and end screens show the
active tier's line; the end screen also shows the total achievement count.

Tier records use the additive `localStorage` slots 5–16 (four integers per
tier, in 入门/修行/绝境 order). Older builds stored one global record in slots
0–3; those legacy slots are still written for inspection, but the first load
with empty tier slots copies the old global record into 修行 once. Storage
failure leaves zeroed records and never affects game rules.

Achievements are one 8-bit mask in slot 17. They are evaluated when a run
completes and only record milestones; they never grant combat, economy, or
shop bonuses. New unlocks are appended to the run log and announced on the end
screen. Help page 5 documents this system.

| Bit | 成就 | 条件 |
|---:|---|---|
| 0 | 初入异人界 | 完成任意一局 |
| 1 | 首胜 | 第一次通关十二回合 |
| 2 | 全胜通关 | 以十二连胜通关 |
| 3 | 绝境通关 | 在绝境难度通关 |
| 4 | 三星异人 | 结算时棋盘或备战席拥有一名 3 星棋子 |
| 5 | 双奇技 | 同一局同时拥有两门八奇技 |
| 6 | 炼器有成 | 结算时拥有一件 `·精` 法器 |
| 7 | 残血通关 | 以 5 点或更少命数通关 |

The browser state publishes the additive example-level keys
`tierBestRound`, `tierBestHp`, `tierRuns`, `tierWins`, `achievements`, and
`achievementCount`. These describe presentation state only; the host ABI and
the existing thirteen entries are unchanged.

## 异人委托 events

Events are data-driven economy decisions, not free rewards. A choice is
rejected when it would spend more gold than the player has or grant an item
while the ten-slot item rail is full; the screen stays open and announces why.
HP costs can end a run, so accepting work is a real risk/reward decision.

| Id | Event | Client | Choices (gold / HP / XP / item) |
|---:|---|---|---|
| 0 | 城南急件 | 哪都通 · 临时委托 | 接下急件: +7 / -4; 只收订金: +3; 婉拒这单: none |
| 1 | 黑市法器 | 全性 · 匿名卖家 | 黑市淘货: -5 / item; 顺走一页: +2 / -3; 婉拒这单: none |
| 2 | 天师问卜 | 天师府 · 老道士 | 求一道符: -3 / item; 捐香火: -4 / +6 HP; 婉拒这单: none |
| 3 | 机关试炼 | 武侯派 · 诸葛门人 | 闯阵: 5 XP / -5 HP; 稳扎稳打: 2 XP; 婉拒这单: none |
| 4 | 天下会调停 | 天下会 · 风家管事 | 出面调停: +5 / +2 HP; 收下谢礼: +8 / -4; 置身事外: none |
| 5 | 旧书残卷 | 八奇技 · 无名旧书摊 | 买下残卷: -6 / 8 XP; 抄录一页: 4 XP; 婉拒这单: none |

The screen publishes `pendingContract` and a nullable `contractId`; accepting
a choice clears both before routing to the next queued reward or the next
round. The event pool is isolated in `YirenRun.event_rng`, so adding events
does not reshuffle shop rolls, AI lineups, or combat.

## Run recap

Every finished fight appends a `RoundRecord` with the round, result, HP loss,
HP/gold after settlement, surviving counts, total damage, and MVP. The result
banner also shows the fight's top three damage dealers with proportional bars.

`YirenRun.damage_board()` aggregates player-unit damage across the whole run by
unit id, sorted by total damage; the end screen renders the top four together
with the 12-round win/loss strip, total damage, and highest single-fight damage.
The recap is presentation state over the deterministic `CombatSnapshot`, so it
does not affect shop, AI, or combat randomness.

## Units

There are 40 purchasable units plus the boss-only 张之维 (id 40). Five factions
and five roles are represented. Unit data, ability data, stats, and text all
live in `game/content.mbt`.

The five factions map to the five board elements: 哪都通 → 金, 全性 → 火,
天师府 → 水, 武侯派 → 土, 天下会 → 木. A cell's element is `pos % 5`, and a
unit deployed on its faction's element cell is on its home element (本命格),
gaining +10% damage and +10 starting energy. Shop cards and the selection panel
show the unit's element row, and the board draws a gold home-cell ring.

| Id | Unit | Cost | Faction | Role | Ability |
|---:|---|---:|---|---|---|
| 0 | 徐三 | 1 | 哪都通 | 守护 | 念力护盾：自身与邻格护盾 |
| 1 | 徐四 | 1 | 哪都通 | 远程 | 枪火连射：直线物理 |
| 2 | 苑陶 | 1 | 全性 | 术士 | 机关火：小范围魔法 |
| 3 | 邓有福 | 1 | 天下会 | 守护 | 护身炁：自身护盾 |
| 4 | 邓有才 | 1 | 天下会 | 近战 | 蛮冲：单体物理突进 |
| 5 | 诸葛白 | 1 | 武侯派 | 术士 | 白火：小范围魔法 |
| 6 | 沈冲 | 2 | 全性 | 远程 | 飞刀：最低 HP 目标 |
| 7 | 卢爷 | 2 | 天师府 | 守护 | 金光壁：团队减伤 |
| 8 | 风星潼 | 2 | 天下会 | 远程 | 通灵：召唤/额外伤害 |
| 9 | 张楚岚 | 2 | 哪都通 | 近战 | 迅雷：突进 + 连锁雷 |
| 10 | 冯宝宝 | 3 | 哪都通 | 刺客 | 无相斩：突进处决 |
| 11 | 夏禾 | 3 | 全性 | 刺客 | 刮骨刀：吸血/削攻 |
| 12 | 张灵玉 | 3 | 天师府 | 术士 | 水脏雷：范围减速 |
| 13 | 诸葛青 | 3 | 武侯派 | 远程 | 炎爆：范围魔法 |
| 14 | 风正豪 | 3 | 天下会 | 近战 | 拘灵：范围物理/护盾 |
| 15 | 王也 | 4 | 武侯派 | 术士 | 风后奇门：大范围控制 |
| 16 | 张怀义 | 4 | 天师府 | 术士 | 炁体源流：全场魔法 |
| 17 | 无根生 | 5 | 全性 | 刺客 | 无名之炁：斩杀/重置 |
| 18 | 陈朵 | 5 | 全性 | 术士 | 蛊潮：范围持续魔法 |
| 19 | 巴伦 | 5 | 全性 | 刺客 | 噬命：处决并回复生命 |
| 20 | 陆琳 | 5 | 天下会 | 守护 | 逆生三重：团队护盾 |
| 21 | 王震球 | 5 | 天下会 | 远程 | 毒火：范围定身与伤害 |
| 22 | 马仙洪 | 5 | 全性 | 守护 | 神机百炼：护盾与法器 |
| 23 | 陆瑾 | 5 | 天师府 | 守护 | 逆生：团队护盾与减伤 |
| 24 | 诸葛萌 | 2 | 武侯派 | 术士 | 萌火：追踪残血目标的小范围魔法 |
| 25 | 风雅雅 | 2 | 天下会 | 远程 | 灵雀：灵体风暴与追击 |
| 26 | 吴曼 | 3 | 全性 | 刺客 | 噬魂：处决残血目标并回能 |
| 27 | 贾正亮 | 3 | 天师府 | 远程 | 飞针：直线物理弹幕 |
| 28 | 梁挺 | 4 | 全性 | 近战 | 铁拳：前方范围物理重击 |
| 29 | 张予德 | 4 | 哪都通 | 近战 | 炁体：突进处决并回复生命 |
| 30 | 陈金魁 | 4 | 武侯派 | 远程 | 金魁符：远距离范围术法 |
| 31 | 关石花 | 4 | 天下会 | 术士 | 出马：全场灵契风暴 |
| 32 | 柳妍妍 | 1 | 全性 | 远程 | 傀儡丝：直线物理牵引 |
| 33 | 赵方旭 | 1 | 哪都通 | 守护 | 董事护身：自身护盾 |
| 34 | 风莎燕 | 2 | 天下会 | 近战 | 风刃突进：突进物理 |
| 35 | 徐翔 | 2 | 哪都通 | 远程 | 追缉令：锁定残血物理 |
| 36 | 涂君房 | 3 | 全性 | 术士 | 尸魔缠身：范围减速 |
| 37 | 王蔼 | 4 | 天下会 | 守护 | 王家护身：团队护盾 |
| 38 | 薛幡 | 4 | 全性 | 守护 | 鬼手：护盾并反击 |
| 39 | 田晋中 | 5 | 天师府 | 守护 | 天师护法：团队护盾与减伤 |
| 40 | 张之维 | — | 天师府 | 术士 | Boss only: 天师度，全场雷法 |

Stars: 1/2/3 use unified 1×, 2×, 3.6× base attributes. Selling refunds
`cost`, `3*cost`, or `9*cost`. Merging prefers a base already deployed or
equipped, carries its items, and returns extra items to the rail. The bench
holds nine units; the item rail holds ten; each unit holds three items.

## Synergies

Only distinct deployed unit ids count. A star-up and a bench copy do not add a
faction/role stack.

Factions (thresholds 2/3/4; 武侯派 only has three members):

| Faction | 2 | 3 | 4 |
|---|---|---|---|
| 哪都通 | 10% max-HP shield | 20% shield + 20 start energy | 25% shield + 20 energy + 1 gold per round |
| 全性 | +15% attack speed, 10% lifesteal | +30% speed, 20% lifesteal | +40% speed, 25% lifesteal, +20% damage to targets below 35% HP |
| 天师府 | +25 armor / +25 MR | +50 / +50 | +50 / +50 and +15% ability damage |
| 武侯派 | +20 start energy, +15% AP | +40 energy, +30% AP | — |
| 天下会 | 8% damage reduction | 16% reduction | 16% reduction + 20% max-HP shield at 50% HP |

Roles (thresholds 2/3):

| Role | 2 | 3 |
|---|---|---|
| 近战 | +15 armor, +10% HP | +30 armor, +20% HP |
| 远程 | +15% AD | +30% AD, +10% attack speed |
| 术士 | +15% AP | +30% AP, +20 start energy |
| 刺客 | +15% crit | +30% crit, +30% crit damage |
| 守护 | +10% HP, 10% shield | +20% HP, 20% shield |

Faction emblems are items: 哪都通·工牌, 全性·血符, 天师府·法印,
武侯派·机关令, and 天下会·风令. An equipped emblem makes that unit count
toward the emblem's faction for synergy thresholds even when its printed
faction differs. Emblems grant no direct stats. A faction still counts each
distinct deployed unit id at most once, so two copies of the same unit or two
emblems of the same faction cannot stack the count. Role synergies continue to
use the unit's printed role.

The right rail shows the active tier, the next threshold, and a short effect
summary. The same computed modifiers are applied in the combat snapshot.

## Items and augments

Items (maximum three per unit; repeated percentage items add in one multiplier
bucket):

| Item | Effect |
|---|---|
| 雷纹符 | +18% attack |
| 八卦盘 | +22% AP |
| 护心镜 | +35 armor |
| 疾风履 | +22% attack speed |
| 回春囊 | Heal 12% max HP after casting |
| 聚炁珠 | +35 start energy |
| 破军符 | +30% attack |
| 玄玉圭 | +35% AP |
| 金刚罩 | +55 armor |
| 追风铃 | +35% attack speed |
| 破煞锥 | +20% crit |
| 玄铁令 | +40% crit damage |
| 血饮袋 | +10% lifesteal |
| 护身符 | +15% max-HP start shield |
| 回魂灯 | Heal 15% max HP after casting |
| 灵犀角 | +30 start energy |
| 天雷印 | +28% AP |
| 风火轮 | +30% attack speed |
| 哪都通·工牌 | Count as 哪都通 for faction synergies |
| 全性·血符 | Count as 全性 for faction synergies |
| 天师府·法印 | Count as 天师府 for faction synergies |
| 武侯派·机关令 | Count as 武侯派 for faction synergies |
| 天下会·风令 | Count as 天下会 for faction synergies |

Two identical stat items equipped on the same unit automatically refine into
one `·精` artifact: it keeps one item slot and applies 1.5× the base stats.
Refining also works when the unit already holds three items, and faction
emblems never refine. Refined ids are encoded as the base id plus 100, so the
combat, snapshot, and paint paths read them through the same `item_def` lookup.
The item rail and draft still contain base items only.

After rounds 3, 7, and 11 the player chooses one of three distinct items; the
chosen item enters the rail, and round 11 adds one random bonus item after the
draft. Rounds 5 and 9 grant one random item. This keeps six items over a
completed run while giving the player agency over the key drops. Augments are
offered after rounds 2, 5, 8, and 11; when both queues meet on round 11, the
item draft is resolved first:

| Augment | Effect |
|---|---|
| 聚财 | +2 gold each round |
| 淬体 | All units +10% max HP |
| 通炁 | All units +25 start energy |
| 杀伐 | All units +12% damage |
| 疾行 | All units +12% attack speed |
| 回春 | Heal 6 HP on a combat win |
| 藏器 | Immediately gain two items |
| 命数 | Interest cap +2 |
| 破军 | All units +18% damage |
| 玄甲 | All units +16% max HP |
| 聚炁 | All units +40 start energy |
| 风雷 | All units +18% attack speed |
| 横财 | +4 gold each round |
| 回天 | Heal 10 HP on a combat win |
| 藏宝 | Immediately gain three items |
| 息壤 | Interest cap +3 |
| 金钟 | All units +15% max-HP start shield |
| 破锋 | All units +20% crit |
| 绝命 | All units +35% crit damage |
| 饮血 | All units +12% lifesteal |
| 广纳 | Deploy cap +1 |
| 开源 | +3 gold each round |
| 固元 | All units +12% max HP |
| 锐金 | All units +10% damage |
| 玄水 | All units +30 start energy |
| 烈火 | All units +20% attack speed |
| 厚土 | All units +10% max-HP start shield |
| 藏锋 | All units +15% crit |
| 嗜血 | All units +8% lifesteal |
| 天工 | Immediately gain two items |

On rounds 5 and 11, one of the three augment choices is replaced by an unowned
八奇技 (eight wonders). The standard augment pool excludes the eight wonder ids,
so a wonder can only be taken from those two rare offers; each wonder can be
owned once, and a run can take at most two. If all eight are already owned, the
screen falls back to three ordinary augments.

| 八奇技 | Effect |
|---|---|
| 炁体源流 | Each allied unit refunds 50 energy after its first cast in a combat |
| 拘灵遣将 | Allied kills heal 15% max HP and permanently add +8% attack, stacking |
| 通天箓 | The first shop reroll in each round is free |
| 风后奇门 | Allied units always count as standing on their home element cell |
| 双全手 | Each allied unit survives its first lethal hit at 25% max HP, once per combat |
| 神机百炼 | All item stat effects are increased by 50% |
| 六库仙贼 | All allied units gain +15% lifesteal; overhealing becomes shield |
| 大罗洞观 | Enemy units start combat with 40 less energy |

Augments are not UI-only: ordinary effects are folded into `CombatMods`, while
the eight wonders also drive per-unit combat state and the reroll cost. The
serialized snapshot includes the owned augment ids, and run tests assert both
the economy and combat paths for every wonder.

## Combat

- Fixed logical rate: 30 ticks/second; maximum 1,350 ticks (45 seconds).
- Units act in stable `(initiative, team, id)` order. Attack range chooses the
  nearest legal target; otherwise deterministic BFS/greedy movement advances one
  cell, and units cannot overlap.
- Energy: +10 on a basic attack, +5 when damaged, reset on cast; 100 casts the
  data-driven ability. Abilities cover single-target, area, dash, shield,
  heal/team buff, beam, control, execute, storm, and team ward categories.
- Damage: physical uses `100 / (100 + armor)`, magic uses the same formula with
  MR, critical hits use 1.5× base (modifiable by synergies), and all damage and
  healing are clamped to finite values. No NaN/Infinity is permitted.
- Statuses: stun, slow, shield, burn, and lifesteal are tick-counted, not
  wall-clock counted. Death releases the cell and fades the token.
- Result: winner, surviving counts, total damage, MVP, and elapsed ticks feed
  the result screen and state JSON. The boss can be won or lost.
- Canvas2D battle theater: units are drawn back-to-front by row with depth
  scaling, longer ground shadows, team rings, and a dedicated boss aura. The
  combat stage adds a vanishing-point floor, drifting embers, projectile arcs,
  impact spokes, and a boss-round red wash with a 天师 seal. Reduced motion
  keeps the static stage but disables moving darts and particles.

### Time stop and speed

Each battle offers one 奇门·时停. `Q` pauses logical combat; click one of your
units, then click an empty legal cell or another non-enemy-occupied cell to move
or swap. Time stop does not consume battle time and cannot be used twice. `F`
cycles 1×/2×/4×; 4× is the accessible and smoke-test fast path.

Planning supports pointer drag-and-drop: dragging a bench unit to a legal board
cell deploys it, and dragging a board unit to another board cell moves or swaps
it. A drag only begins after an 8 px movement threshold, so taps still select
and small jitters do not steal the click path.

### Determinism

`YirenRun::new(seed)` seeds the main `Rng` for the run and a separate
`event_rng` for 异人委托. Shop refreshes, item drafts, random item drops,
augment choices, AI lineups, and combat consume the main stream; contracts use
only the isolated event stream, so adding or choosing an event cannot reshuffle
the rest of the run. Combat is a pure fixed-tick simulation; wall-clock time
only advances presentation animation. The same seed plus the same action
sequence produces the same shop, contract, AI lineup, and combat result.

The renderer-neutral `CombatSnapshot` contains a stable unit order, HP, energy,
statuses, and an event log. Painting reads this snapshot; it does not mutate
rules. The Canvas2D battle theater already consumes it, and a future
`moui_3d`/WebGPU renderer can reuse the same snapshot and event log.

## AI

Four named PvP opponents have faction preferences and flavor text; PvE rounds
use themed lineups; round 12 is a boss lineup. Generators use only the round,
seed, and their own faction preference. They never inspect the player's board,
so they cannot counter-pick.

Round cost caps are 1 for round 1, 2 for rounds 2–4, 3 for 5–7, 4 for 8–11, and
5 for round 12. Gold budgets and unit counts rise by round. The boss has a
complete seven-unit lineup, a two-star 张之维, at least three items, and strong
天师府 identities. Re-running the same seed/round returns the same lineup.

## Performance and accessibility

Target: 60 fps in a normal desktop browser at 1280×720. The simulation uses
fixed logical ticks, the state publisher is coalesced to at most 10 Hz and only
when the state version changes, and paint avoids full-screen blur/filter and
per-frame JSON construction. Particles are capped at 160 and damage numbers at
40. Reduced motion freezes shake and most ambient motion; the title frame is
byte-for-byte stable across clock advances.

The page provides an `h1`, skip link, canvas `aria-label` and description,
visible keyboard hints, `aria-keyshortcuts`, a DOM help section, a polite
`#game-live` region, and `prefers-reduced-motion` handling exposed to MoonBit.
The browser smoke uses the same normal keys as a player: Enter, buy, auto-deploy,
Space, and `F` twice to 4×, plus a bench-to-board pointer drag. It also resizes
to 760×430, verifies that the command deck replaces the hint without
horizontal page overflow, and clicks the deck's refresh command to prove the
round-trip into MoonBit.

Measured performance and accessibility results are recorded in the PR evidence
and in the generated `artifacts/performance-smoke.json` /
`artifacts/a11y-smoke.json` reports. The performance gate was not relaxed for
this entry.

## Presentation and host integration

The browser host synthesizes short WebAudio cues for clicks, purchases, merges,
fights, wins, losses, augments, time stop, start, rerolls, and errors. MoonBit
emits semantic `SoundEvent` ids and never constructs audio nodes or decodes
audio; mute gates the cue queue. The host creates or resumes the `AudioContext`
lazily from a user gesture, and a blocked or unavailable context is silent
rather than an error.

The host also runs an opt-in procedural score for the Yiren page: a detuned
low-pass drone, a slow pentatonic pluck pattern, combat percussion, and a
deeper boss cadence. Intensity follows the published screen/round state and
fades to silence when the in-game mute flag is set. Every note is synthesized
at runtime; there is no music file, sample, or network asset. Other showcase
entries do not set `data-ambient-score` and therefore keep their existing
silent host behavior apart from their own cues.

Drag state lives in `YirenRun` (`DragState` with source, uid, start position,
current position, and a move threshold) so hit testing, legality, and rendering
all use the same MoonBit rules. `pointer_release_at(run, x, y)` finishes a drag;
the older `pointer_release(run)` remains as a cancel-compatible entry point.

Career records use `storage_int` / `set_storage_int` host calls, which map to
small namespaced `localStorage` integers. The host catches storage failures and
returns fallbacks; records are optional presentation state, never game rules.

The shared runtime now exposes a small `bindPageTools()` hook for the Yiren
page: a `data-fullscreen-toggle` button enters or leaves fullscreen and hides
itself when the Fullscreen API is unavailable, while a portrait rotate hint
asks phone players to rotate. Landscape short-height CSS trims page chrome; the
game itself still renders at its 1280×720 logical size. The opt-in
`data-command-deck` toolbar syncs its visible buttons from the published
`screen` field; the shared runtime only forwards command ids and never mirrors
shop, economy, or combat rules.

## Tests

`game` tests cover:

- content contracts (40 buyable units, boss id 40, five factions/roles,
  twenty-three items including five faction emblems, thirty ordinary augments
  plus eight 八奇技, twelve opponents, ability variety);
- difficulty ids/names/taglines, title-only chip hit testing and `D` cycling,
  45/40/35 starting HP, restart persistence, per-tier max HP, enemy combat
  scaling, 返回标题 seed advancement, and the additive published fields;
- shop odds/pools/refresh/purchase/full bench;
- shop lock retaining the current slots for exactly one round;
- interest, streak, XP levels, and round income;
- merge base selection, item transfer, and star refunds;
- synergy dedupe, thresholds, and combat modifiers;
- faction emblems widening synergy counts without double-counting duplicate ids
  or emblems of the same faction;
- home-element detection and the +10% damage/+10 energy bonus, plus the new
  crit, crit-damage, lifesteal, shield, extra-deploy, and gold content;
- fixed-tick determinism, finite state, shields, lifesteal, stun, slow, burn,
  time stop, and boss outcomes;
- AI same-seed repeatability, unit count, cost caps, budgets, and boss gear;
- the 12-round flow, augments, victory, defeat, restart;
- rare 八奇技 offers on rounds 5/11, one-wonder-per-screen, no wonder on other
  augment rounds, and every wonder's combat/economy trigger;
- duplicate-item refinement, its 1.5× combat stats, the three-slot cap path,
  and the emblem exclusion;
- 1280×720 layout rectangles and non-overlap;
- deterministic auto-deploy under the deploy cap, preferring power/synergies;
- drag deployment from bench to a legal board cell;
- planning-only enemy scouting, including hit rectangles, keyboard/command
  parity, state preservation, and the `scout` browser screen value;
- screen-aware touch command dispatch for start, economy, shop lock, deploy,
  fight, sell, scouting, time stop, speed, help, and sound;
- sound-event queueing, mute gating, and the start/buy cues;
- per-tier career records updating once per completed run and staying isolated
  across tiers, including legacy global-record inheritance into 修行;
- all eight achievement conditions, mask sanitization to eight bits, unlock
  logging/announcements, and persistence through the additive browser state;
- five-page help navigation clamping at page 5;
- per-round history and run-wide damage aggregation, including sorted damage
  leaderboards;
- item-draft choices, inventory insertion, distinct offers, numeric-key parity
  for augments and items, and the round-11 item-then-augment queue;
- 异人委托 generation, gold/HP/XP/item tradeoffs, declined events, rejection
  when gold or item capacity is insufficient, and the event-to-next-round flow;
- a 79-seed focused-bot sweep that reaches a terminal state and preserves a
  baseline win rate;
- a deterministic focused buying plan on seed `44` reaching victory over
  张之维 with 26 HP.

`paint` tests cover deterministic 1280×720 title/planning frames,
the three difficulty chips and D hint, the per-tier career and achievement
lines, reduced-motion stability, the
shop/bench/synergy HUD, the item-draft and
异人委托 overlays, the rare 八奇技 augment treatment and free-reroll label, the
refined-artifact label and description, the scouting overlay with enemy
units/items/synergies, the combat theater and boss stage, and the end-panel
recap with its difficulty line and 返回标题 control, plus the fifth help page.

## IP and asset policy

This is a non-commercial fan work. Character names and world elements are from
*The Outcast* / 《一人之下》 and remain the property of the original author and
rights holders. The project is not affiliated with, sponsored by, or endorsed
by them. The repository contains no original images, audio, fonts, or other
licensed assets; all visuals are procedurally drawn by MoonBit + p5. No network
assets are fetched at runtime.

## Future work

This slice deliberately does not connect `moui_3d` or WebGPU. The current
Canvas2D battle theater uses depth scaling, sorted actors, perspective stage
lines, and event-driven projectiles while keeping the renderer-neutral
`CombatSnapshot`. A future WebGPU renderer can map stable unit ids to 3D actors,
replay tick events, and leave Canvas2D as the fallback; that requires a separate
build and compatibility budget, so it is deferred.

Other follow-ups: expand to 48+ units, 26+ items, 38+ augments, and 12+ 异人委托
events; run seed-by-seed and per-difficulty balance with human playtests;
expand achievements beyond the first eight milestones; extend the touch deck
with a fully reflowed portrait board, long-press unit details, and drag-cancel
animation; and add optional voice/sample-based audio only if the IP and asset
policy allows it. The keyboard path and procedural fallback must stay intact.
