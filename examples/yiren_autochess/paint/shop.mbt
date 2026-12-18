///|
/// Shop cards are talisman slips, not rounded SaaS cards. The cost gem, faction
/// ring, role tag, and ability line all come from the data tables.

///|
let empty_slot : @game.ShopSlot = { unit_id: -1, sold: true, }

///|
fn card_outline(sketch : @p5.Sketch, rect : @game.Rect, inset : Double) -> Unit {
  let x = rect.x + inset
  let y = rect.y + inset
  let w = rect.w - inset * 2.0
  let h = rect.h - inset * 2.0
  let cut = 12.0
  sketch.begin_shape()
  sketch.vertex(x + cut, y)
  sketch.vertex(x + w - cut, y)
  sketch.vertex(x + w, y + cut)
  sketch.vertex(x + w, y + h - cut)
  sketch.vertex(x + w - cut, y + h)
  sketch.vertex(x + cut, y + h)
  sketch.vertex(x, y + h - cut)
  sketch.vertex(x, y + cut)
  sketch.end_shape(close=true)
}

///|
fn draw_cost_gem(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  cost : Int32,
) -> Unit {
  sketch.no_stroke()
  sketch.fill(gold.with_alpha(0.20))
  sketch.circle(x, y, 16.0)
  sketch.fill(gold)
  sketch.circle(x, y, 12.0)
  sketch.fill(rgba(70.0, 46.0, 20.0, 255.0))
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(14.0)
  sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
  sketch.text("\{cost}", x, y + 1.0)
}

///|
fn draw_shop_card(
  sketch : @p5.Sketch,
  run : @game.YirenRun,
  index : Int32,
) -> Unit {
  let rect = @game.shop_rect(index)
  let hover = run.hover() == @game.ShopHit(index)
  let slot = match run.shop_slot(index) {
    None => empty_slot
    Some(slot) => slot
  }
  let def = @game.unit_def(slot.unit_id)
  sketch.no_stroke()
  sketch.fill(rgba(0.0, 0.0, 0.0, 92.0))
  card_outline(sketch, rect, 0.0)
  sketch.fill(rgba(0.0, 0.0, 0.0, 90.0))
  card_outline(sketch, rect, 1.0)
  sketch.fill(
    if hover {
      rgba(44.0, 56.0, 54.0, 248.0)
    } else {
      rgba(22.0, 28.0, 34.0, 244.0)
    },
  )
  card_outline(sketch, rect, 2.0)
  sketch.no_fill()
  sketch.stroke(
    faction_color(def.faction).with_alpha(if hover { 0.72 } else { 0.32 }),
  )
  sketch.stroke_weight(if hover { 1.8 } else { 1.0 })
  card_outline(sketch, rect, 2.0)
  sketch.no_stroke()
  sketch.fill(faction_color(def.faction).with_alpha(0.10))
  sketch.rect(
    rect.x + 6.0,
    rect.y + 8.0,
    3.0,
    rect.h - 16.0,
    tl=1.0,
    tr=1.0,
    br=1.0,
    bl=1.0,
  )
  if slot.sold || slot.unit_id < 0 {
    sketch.fill(rgba(8.0, 10.0, 14.0, 176.0))
    card_outline(sketch, rect, 2.0)
    sketch.no_stroke()
    sketch.fill(paper_dim.with_alpha(0.65))
    sketch.text_style(@p5.TextStyle::Normal)
    sketch.text_size(13.0)
    sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    sketch.text(
      "已购 · 等待刷新",
      rect.x + rect.w / 2.0,
      rect.y + rect.h / 2.0,
    )
    return
  }
  draw_cost_gem(sketch, rect.x + 22.0, rect.y + 22.0, def.cost)
  sketch.no_stroke()
  sketch.fill(paper)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_size(18.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text(def.name, rect.x + 40.0, rect.y + 11.0)
  sketch.fill(paper_dim)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  sketch.text("[\{index + 1}]", rect.x + rect.w - 9.0, rect.y + 8.0)
  sketch.fill(faction_color(def.faction).with_alpha(0.95))
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text_size(12.0)
  sketch.text(@game.faction_name(def.faction), rect.x + 40.0, rect.y + 33.0)
  sketch.fill(muted)
  sketch.text(@game.role_name(def.role), rect.x + 40.0 + 44.0, rect.y + 33.0)
  sketch.fill(faction_color(def.faction).with_alpha(0.95))
  sketch.text(
    "\{@game.element_name(@game.faction_element(def.faction))}行",
    rect.x + 118.0,
    rect.y + 33.0,
  )
  sketch.fill(paper_dim.with_alpha(0.90))
  sketch.text_size(12.0)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.text(def.ability_text, rect.x + 12.0, rect.y + 48.0, max_width=170.0)
  draw_star_pips(sketch, rect.x + rect.w - 20.0, rect.y + rect.h - 14.0, 1, 4.0)
}

///|
pub fn draw_shop(sketch : @p5.Sketch, run : @game.YirenRun) -> Unit {
  sketch.no_stroke()
  sketch.fill(rgba(8.0, 12.0, 17.0, 190.0))
  sketch.rect(16.0, 602.0, 1000.0, 114.0, tl=8.0, tr=8.0, br=8.0, bl=8.0)
  sketch.no_fill()
  sketch.stroke(gold.with_alpha(0.16))
  sketch.stroke_weight(1.0)
  sketch.rect(16.0, 602.0, 1000.0, 114.0, tl=8.0, tr=8.0, br=8.0, bl=8.0)
  for index in 0..<@game.SHOP_SIZE {
    draw_shop_card(sketch, run, index)
  }
}
