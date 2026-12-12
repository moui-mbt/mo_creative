///|
/// Self-playing introduction: hero, three pillars, Surface targets, closing.
/// The sequence loops every 20 seconds and keeps the original fade envelopes.
priv struct IntroState {
  mut start_ms : Double
}

///|
fn IntroState::new() -> IntroState {
  { start_ms: 0.0, }
}

///|
fn intro_fill(
  p : @p5.Sketch,
  r : Double,
  g : Double,
  b : Double,
  a : Double,
) -> Unit {
  p.fill((r, g, b, a.max(0.0).min(1.0) * 255.0))
}

///|
fn intro_stroke(
  p : @p5.Sketch,
  r : Double,
  g : Double,
  b : Double,
  a : Double,
) -> Unit {
  p.stroke((r, g, b, a.max(0.0).min(1.0) * 255.0))
}

///|
fn intro_ease(t : Double) -> Double {
  let t = t.max(0.0).min(1.0)
  let u = 1.0 - t
  1.0 - u * u * u
}

///|
fn intro_envelope(
  t : Double,
  start : Double,
  hold : Double,
  fade : Double,
) -> Double {
  if t < start || t >= start + hold + fade {
    0.0
  } else if t < start + fade {
    intro_ease((t - start) / fade)
  } else if t < start + hold {
    1.0
  } else {
    intro_ease((start + hold + fade - t) / fade)
  }
}

///|
fn intro_dust(
  p : @p5.Sketch,
  width : Double,
  height : Double,
) -> Array[(Double, Double, Double, Double)] {
  p.random_seed(41.0)
  let dust : Array[(Double, Double, Double, Double)] = []
  for _ in 0..<24 {
    dust.push(
      (
        p.random_range(0.0, width),
        p.random_range(0.0, height),
        p.random_range(0.05, 0.32),
        p.random_range(0.0, 6.28),
      ),
    )
  }
  dust
}

///|
fn intro_background(
  p : @p5.Sketch,
  dust : Array[(Double, Double, Double, Double)],
  width : Double,
  height : Double,
  t : Double,
) -> Unit {
  let bands = 10
  let step = height / bands.to_double()
  for i in 0..<bands {
    let k = i.to_double() / (bands - 1).to_double()
    let k = k * k * (3.0 - 2.0 * k)
    p.fill((10.0 - 6.0 * k, 15.0 - 9.0 * k, 30.0 - 19.0 * k))
    p.rect(0.0, i.to_double() * step, width, step + 1.0)
  }
  let cx = width * 0.5
  let cy = height * 0.40 + 26.0 * p.sin(t * 0.0004)
  for i in 0..<4 {
    let k = i.to_double() / 3.0
    let radius = 380.0 - 240.0 * k
    intro_fill(p, 52.0, 92.0, 176.0, 0.018 + 0.030 * k)
    p.circle(cx, cy, radius)
  }
  p.no_stroke()
  for particle in dust {
    let (px, py, speed, phase) = particle
    let x = (px + t * speed * 0.06) % (width + 40.0) - 20.0
    let y = py + 6.0 * p.sin(t * 0.0004 + phase)
    intro_fill(p, 128.0, 158.0, 208.0, 0.05 + 0.04 * p.sin(t * 0.001 + phase))
    p.circle(x, y, 1.6)
  }
}

///|
fn intro_scene_hero(
  p : @p5.Sketch,
  width : Double,
  height : Double,
  t : Double,
  sa : Double,
) -> Unit {
  let cx = width / 2.0
  let cy = height / 2.0 - 26.0
  let word = intro_ease((t - 0.35) / 0.85)
  if word > 0.0 {
    p.text_font("Helvetica Neue")
    p.text_style(@p5.TextStyle::Bold)
    p.text_size(84.0)
    p.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    p.no_stroke()
    intro_fill(p, 236.0, 241.0, 250.0, sa * word)
    p.text("Mo Creative", cx, cy + (1.0 - word) * 26.0)
  }
  let line = intro_ease((t - 1.0) / 0.7)
  if line > 0.0 {
    let w = 132.0 * line
    p.no_stroke()
    intro_fill(p, 91.0, 140.0, 255.0, sa * 0.95)
    p.rect(cx - w / 2.0, cy + 58.0, w, 2.0)
  }
  let sub = intro_ease((t - 1.3) / 0.8)
  if sub > 0.0 {
    p.text_style(@p5.TextStyle::Normal)
    p.text_size(21.0)
    p.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    p.no_stroke()
    intro_fill(p, 150.0, 163.0, 188.0, sa * sub)
    p.text("MoonBit creative coding kit", cx, cy + 96.0 + (1.0 - sub) * 12.0)
  }
  let micro = intro_ease((t - 2.2) / 0.8)
  if micro > 0.0 {
    p.text_size(13.5)
    p.no_stroke()
    intro_fill(p, 96.0, 108.0, 134.0, sa * micro)
    p.text(
      "p5-style drawing  ·  deterministic sketches  ·  host-decoded media",
      cx,
      cy + 168.0,
    )
  }
}

///|
fn intro_pillar_icon(
  p : @p5.Sketch,
  kind : Int32,
  icx : Double,
  icy : Double,
  accent : (Double, Double, Double),
  sa : Double,
  t : Double,
) -> Unit {
  match kind {
    0 => {
      // p5-style: an orbit with two satellites.
      p.no_fill()
      intro_stroke(p, accent.0, accent.1, accent.2, sa * 0.85)
      p.stroke_weight(1.4)
      p.circle(icx, icy, 30.0)
      p.no_stroke()
      intro_fill(p, accent.0, accent.1, accent.2, sa)
      p.circle(icx, icy, 9.0)
      let a1 = t * 0.0028
      let a2 = a1 + 2.4
      intro_fill(p, accent.0, accent.1, accent.2, sa * 0.85)
      p.circle(icx + p.cos(a1) * 30.0, icy + p.sin(a1) * 30.0, 5.0)
      intro_fill(p, accent.0, accent.1, accent.2, sa * 0.55)
      p.circle(icx + p.cos(a2) * 30.0, icy + p.sin(a2) * 30.0, 3.5)
    }
    1 => {
      // Pure MoonBit: state -> draw -> frame loop.
      let top = (0.0, -26.0)
      let left = (-25.0, 16.0)
      let right = (25.0, 16.0)
      p.no_fill()
      intro_stroke(p, accent.0, accent.1, accent.2, sa * 0.8)
      p.stroke_weight(1.4)
      p.begin_shape()
      p.vertex(icx + top.0, icy + top.1)
      p.vertex(icx + left.0, icy + left.1)
      p.vertex(icx + right.0, icy + right.1)
      p.end_shape(close=true)
      p.no_stroke()
      intro_fill(p, 210.0, 220.0, 238.0, sa)
      p.text_size(10.0)
      p.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
      p.text("S", icx + top.0, icy + top.1 - 12.0)
      p.text("D", icx + left.0 - 12.0, icy + left.1 + 10.0)
      p.text("F", icx + right.0 + 12.0, icy + right.1 + 10.0)
      let phase = t * 0.0006 % 1.0 * 3.0
      let edge = phase.to_int().min(2)
      let frac = phase - edge.to_double()
      let a = match edge {
        0 => top
        1 => left
        _ => right
      }
      let b = match edge {
        0 => left
        1 => right
        _ => top
      }
      intro_fill(p, accent.0, accent.1, accent.2, sa)
      p.circle(
        icx + a.0 + (b.0 - a.0) * frac,
        icy + a.1 + (b.1 - a.1) * frac,
        5.0,
      )
    }
    _ => {
      // Host boundary: three stacked buffers.
      let offsets = [(-20.0, 2.0), (0.0, -3.0), (20.0, 2.0)]
      for offset in offsets {
        p.no_stroke()
        intro_fill(p, accent.0, accent.1, accent.2, sa * 0.10)
        p.rect(
          icx + offset.0 - 19.0,
          icy + offset.1 - 13.0,
          38.0,
          26.0,
          tl=6.0,
          tr=6.0,
          br=6.0,
          bl=6.0,
        )
        p.no_fill()
        intro_stroke(p, accent.0, accent.1, accent.2, sa * 0.75)
        p.stroke_weight(1.3)
        p.rect(
          icx + offset.0 - 19.0,
          icy + offset.1 - 13.0,
          38.0,
          26.0,
          tl=6.0,
          tr=6.0,
          br=6.0,
          bl=6.0,
        )
      }
    }
  }
}

///|
fn intro_pillar_card(
  p : @p5.Sketch,
  x : Double,
  y : Double,
  w : Double,
  h : Double,
  accent : (Double, Double, Double),
  number : String,
  title : String,
  desc : String,
  icon : Int32,
  sa : Double,
  t : Double,
) -> Unit {
  p.no_stroke()
  intro_fill(p, 14.0, 22.0, 40.0, sa * 0.94)
  p.rect(x, y, w, h, tl=18.0, tr=18.0, br=18.0, bl=18.0)
  p.no_fill()
  intro_stroke(p, accent.0, accent.1, accent.2, sa * 0.40)
  p.stroke_weight(1.2)
  p.rect(x, y, w, h, tl=18.0, tr=18.0, br=18.0, bl=18.0)
  p.no_stroke()
  p.fill((accent.0, accent.1, accent.2))
  p.rect(x + 20.0, y + 20.0, 26.0, 3.0)
  intro_fill(p, 104.0, 116.0, 142.0, sa)
  p.text_size(12.0)
  p.text_align(@p5.HAlign::Right, vertical=@p5.VAlign::Top)
  p.text(number, x + w - 20.0, y + 18.0)
  intro_pillar_icon(p, icon, x + w / 2.0, y + 92.0, accent, sa, t)
  p.no_stroke()
  p.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Baseline)
  p.text_style(@p5.TextStyle::Bold)
  p.text_size(19.0)
  intro_fill(p, 226.0, 233.0, 245.0, sa)
  p.text(title, x + 20.0, y + h - 52.0)
  p.text_style(@p5.TextStyle::Normal)
  p.text_size(12.5)
  intro_fill(p, 118.0, 130.0, 156.0, sa)
  p.text(desc, x + 20.0, y + h - 26.0)
}

///|
fn intro_scene_pillars(
  p : @p5.Sketch,
  width : Double,
  t : Double,
  sa : Double,
) -> Unit {
  let cx = width / 2.0
  let head = intro_ease((t - 5.25) / 0.6)
  if head > 0.0 {
    p.no_stroke()
    p.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Baseline)
    p.text_style(@p5.TextStyle::Bold)
    p.text_size(26.0)
    intro_fill(p, 230.0, 236.0, 247.0, sa * head)
    p.text("Three ideas, one kit", cx, 118.0)
  }
  let cards = [
    (
      "01",
      "p5-style",
      "shapes, images, graphics buffers",
      0,
      (56.0, 189.0, 248.0),
    ),
    (
      "02",
      "Pure MoonBit",
      "draw state and layout stay deterministic",
      1,
      (167.0, 139.0, 250.0),
    ),
    (
      "03",
      "Host-decoded",
      "the browser decodes images and video",
      2,
      (251.0, 191.0, 36.0),
    ),
  ]
  let w = 248.0
  let gap = 26.0
  let total = w * 3.0 + gap * 2.0
  let left = cx - total / 2.0
  for index, card in cards {
    let shown = intro_ease((t - 5.4 - index.to_double() * 0.16) / 0.6)
    if shown > 0.0 {
      let rise = (1.0 - shown) * 34.0
      intro_pillar_card(
        p,
        left + index.to_double() * (w + gap),
        230.0 + rise,
        w,
        190.0,
        card.4,
        card.0,
        card.1,
        card.2,
        card.3,
        sa * shown,
        t,
      )
    }
  }
}

///|
fn intro_scene_targets(
  p : @p5.Sketch,
  width : Double,
  t : Double,
  sa : Double,
) -> Unit {
  let cx = width / 2.0
  let head = intro_ease((t - 10.15) / 0.6)
  if head > 0.0 {
    p.no_stroke()
    p.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Baseline)
    p.text_style(@p5.TextStyle::Bold)
    p.text_size(28.0)
    intro_fill(p, 230.0, 236.0, 247.0, sa * head)
    p.text("One sketch. Every Surface.", cx, 112.0)
  }
  let sub = intro_ease((t - 10.4) / 0.6)
  if sub > 0.0 {
    p.no_stroke()
    p.text_style(@p5.TextStyle::Normal)
    p.text_size(15.0)
    p.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Baseline)
    intro_fill(p, 120.0, 133.0, 160.0, sa * sub)
    p.text("Same draw calls, recorder or Canvas2D", cx, 146.0)
  }
  let rows = [
    [
      ("Recorder", (200.0, 214.0, 230.0)),
      ("Canvas2D", (91.0, 140.0, 255.0)),
      ("Toy ABI", (106.0, 184.0, 255.0)),
      ("wasm-gc", (250.0, 190.0, 80.0)),
    ],
    [
      ("native tests", (196.0, 166.0, 255.0)),
      ("host RGBA", (126.0, 220.0, 152.0)),
    ],
  ]
  let chip_w = 168.0
  let chip_h = 50.0
  let chip_gap = 14.0
  p.text_size(15.0)
  p.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
  for row_index, row in rows {
    let row_width = row.length().to_double() * chip_w +
      (row.length().to_double() - 1.0) * chip_gap
    let left = cx - row_width / 2.0
    let y = 305.0 + row_index.to_double() * 66.0
    for chip_index, chip in row {
      let order = row_index * 4 + chip_index
      let shown = intro_ease((t - 10.4 - order.to_double() * 0.09) / 0.45)
      if shown > 0.0 {
        let x = left + chip_index.to_double() * (chip_w + chip_gap)
        let accent = chip.1
        p.push()
        p.translate(x + chip_w / 2.0, y)
        p.scale(0.92 + 0.08 * shown)
        p.no_stroke()
        intro_fill(p, 13.0, 20.0, 35.0, sa * shown * 0.92)
        p.rect(
          -chip_w / 2.0,
          -chip_h / 2.0,
          chip_w,
          chip_h,
          tl=25.0,
          tr=25.0,
          br=25.0,
          bl=25.0,
        )
        p.no_fill()
        intro_stroke(p, accent.0, accent.1, accent.2, 0.38 * sa * shown)
        p.stroke_weight(1.2)
        p.rect(
          -chip_w / 2.0,
          -chip_h / 2.0,
          chip_w,
          chip_h,
          tl=25.0,
          tr=25.0,
          br=25.0,
          bl=25.0,
        )
        p.no_stroke()
        intro_fill(p, 226.0, 233.0, 245.0, sa * shown)
        p.text(chip.0, 0.0, 0.0)
        p.pop()
      }
    }
  }
}

///|
fn intro_scene_closing(
  p : @p5.Sketch,
  width : Double,
  height : Double,
  t : Double,
  sa : Double,
) -> Unit {
  let cx = width / 2.0
  let cy = height / 2.0 - 12.0
  let word = intro_ease((t - 15.15) / 0.8)
  if word > 0.0 {
    p.text_font("Helvetica Neue")
    p.text_style(@p5.TextStyle::Bold)
    p.text_size(76.0)
    p.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    p.no_fill()
    intro_stroke(p, 126.0, 166.0, 255.0, sa * word)
    p.stroke_weight(1.3)
    p.text("Mo Creative", cx, cy - 30.0 + (1.0 - word) * 18.0)
  }
  let tagline = intro_ease((t - 15.7) / 0.8)
  if tagline > 0.0 {
    p.no_stroke()
    p.text_style(@p5.TextStyle::Normal)
    p.text_size(24.0)
    p.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::VCenter)
    intro_fill(p, 220.0, 228.0, 242.0, sa * tagline)
    p.text("Draw something. Ship a Toy.", cx, cy + 48.0)
  }
  let url = intro_ease((t - 16.3) / 0.8)
  if url > 0.0 {
    p.text_size(15.0)
    intro_fill(p, 110.0, 122.0, 148.0, sa * url)
    p.text("github.com/moui-mbt/mo_creative", cx, cy + 94.0)
  }
}

///|
fn configure_intro(
  p : @p5.Sketch,
  state : IntroState,
  width : Double,
  height : Double,
) -> Unit {
  let dust = intro_dust(p, width, height)
  p.setup(p => {
    state.start_ms = p.millis()
    p.background((6.0, 9.0, 16.0))
  })
  p.draw(p => {
    // Seconds, looping every 20s.
    let t = (p.millis() - state.start_ms) % 20000.0 / 1000.0
    p.color_mode(@p5.RGB)
    p.no_stroke()
    intro_background(p, dust, width, height, t * 1000.0)
    let s1 = intro_envelope(t, 0.25, 4.55, 0.6)
    if s1 > 0.0 {
      intro_scene_hero(p, width, height, t, s1)
    }
    let s2 = intro_envelope(t, 5.15, 4.35, 0.6)
    if s2 > 0.0 {
      intro_scene_pillars(p, width, t, s2)
    }
    let s3 = intro_envelope(t, 10.0, 4.3, 0.6)
    if s3 > 0.0 {
      intro_scene_targets(p, width, t, s3)
    }
    let s4 = intro_envelope(t, 15.0, 3.6, 0.6)
    if s4 > 0.0 {
      intro_scene_closing(p, width, height, t, s4)
    }
    if t < 0.4 {
      p.no_stroke()
      intro_fill(p, 3.0, 5.0, 10.0, 1.0 - t / 0.4)
      p.rect(0.0, 0.0, width, height)
    }
    if t > 19.2 {
      let k = ((t - 19.2) / 0.8).min(1.0)
      p.no_stroke()
      intro_fill(p, 3.0, 5.0, 10.0, k)
      p.rect(0.0, 0.0, width, height)
    }
  })
}
