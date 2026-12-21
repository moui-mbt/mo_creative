///|
/// Horizontal alignment choices exposed by the playground controls.
#derive(Eq, Debug)
pub(all) enum TextAlignKind {
  Left
  Center
  Right
}

///|
pub fn TextAlignKind::from_code(code : Int32) -> TextAlignKind {
  match code {
    1 => Center
    2 => Right
    _ => Left
  }
}

///|
pub fn TextAlignKind::code(self : TextAlignKind) -> Int32 {
  match self {
    Left => 0
    Center => 1
    Right => 2
  }
}

///|
pub fn TextAlignKind::to_p5(self : TextAlignKind) -> @p5.HAlign {
  match self {
    Left => @p5.HAlign::Left
    Center => @p5.HAlign::HCenter
    Right => @p5.HAlign::Right
  }
}

///|
/// A host-measured typography study.
///
/// The browser owns Canvas2D `measureText`, font selection, and glyph drawing.
/// MoonBit only stores parameters, asks the p5 surface for metrics, and performs
/// simple line wrapping and alignment. It contains no font decoder or shaping
/// engine.
pub struct TypographyPlayground {
  priv mut text_ : String
  priv mut font_size_ : Double
  priv mut line_height_ : Double
  priv mut letter_spacing_ : Double
  priv mut wrap_width_ : Double
  priv mut align_ : TextAlignKind
  priv mut family_ : String
  priv mut weight_ : Int32
  priv mut frame_count_ : Int32
  priv mut layout_width_ : Double
  priv mut layout_height_ : Double
  priv mut line_count_ : Int32
  priv mut ascent_ : Double
  priv mut descent_ : Double
  priv mut line_gap_ : Double
  priv mut truncated_ : Bool
}

///|
pub fn TypographyPlayground::new() -> TypographyPlayground {
  {
    text_: "Host font metrics\nmake honest line breaks.\n浏览器提供 measureText，MoonBit 负责换行、对齐与行高。",
    font_size_: 42.0,
    line_height_: 58.0,
    letter_spacing_: 0.0,
    wrap_width_: 680.0,
    align_: Left,
    family_: "sans-serif",
    weight_: 600,
    frame_count_: 0,
    layout_width_: 0.0,
    layout_height_: 0.0,
    line_count_: 0,
    ascent_: 0.0,
    descent_: 0.0,
    line_gap_: 0.0,
    truncated_: false,
  }
}

///|
fn finite_or(value : Double, fallback : Double) -> Double {
  if value.is_nan() || value.is_inf() {
    fallback
  } else {
    value
  }
}

///|
pub fn TypographyPlayground::text(self : TypographyPlayground) -> String {
  self.text_
}

///|
pub fn TypographyPlayground::set_text(
  self : TypographyPlayground,
  text : String,
) -> Unit {
  self.text_ = text
}

///|
pub fn TypographyPlayground::font_size(self : TypographyPlayground) -> Double {
  self.font_size_
}

///|
pub fn TypographyPlayground::set_font_size(
  self : TypographyPlayground,
  size : Double,
) -> Unit {
  self.font_size_ = finite_or(size, 42.0).max(12.0).min(120.0)
  self.line_height_ = self.line_height_.max(self.font_size_)
}

///|
pub fn TypographyPlayground::line_height(self : TypographyPlayground) -> Double {
  self.line_height_
}

///|
pub fn TypographyPlayground::set_line_height(
  self : TypographyPlayground,
  height : Double,
) -> Unit {
  let minimum = self.font_size_.max(12.0)
  self.line_height_ = finite_or(height, minimum).max(minimum).min(180.0)
}

///|
pub fn TypographyPlayground::letter_spacing(
  self : TypographyPlayground,
) -> Double {
  self.letter_spacing_
}

///|
pub fn TypographyPlayground::set_letter_spacing(
  self : TypographyPlayground,
  spacing : Double,
) -> Unit {
  self.letter_spacing_ = finite_or(spacing, 0.0).max(-4.0).min(32.0)
}

///|
pub fn TypographyPlayground::wrap_width(self : TypographyPlayground) -> Double {
  self.wrap_width_
}

///|
pub fn TypographyPlayground::set_wrap_width(
  self : TypographyPlayground,
  width : Double,
) -> Unit {
  self.wrap_width_ = finite_or(width, 680.0).max(80.0).min(816.0)
}

///|
pub fn TypographyPlayground::align(
  self : TypographyPlayground,
) -> TextAlignKind {
  self.align_
}

///|
pub fn TypographyPlayground::set_align(
  self : TypographyPlayground,
  align : TextAlignKind,
) -> Unit {
  self.align_ = align
}

///|
pub fn TypographyPlayground::set_align_code(
  self : TypographyPlayground,
  code : Int32,
) -> Unit {
  self.align_ = TextAlignKind::from_code(code)
}

///|
pub fn TypographyPlayground::family(self : TypographyPlayground) -> String {
  self.family_
}

///|
pub fn TypographyPlayground::set_family(
  self : TypographyPlayground,
  family : String,
) -> Unit {
  let normalized = family.trim().to_lower().to_owned()
  self.family_ = if normalized == "monospace" || normalized == "mono" {
    "monospace"
  } else if normalized == "serif" {
    "serif"
  } else {
    "sans-serif"
  }
}

///|
pub fn TypographyPlayground::weight(self : TypographyPlayground) -> Int32 {
  self.weight_
}

///|
pub fn TypographyPlayground::set_weight(
  self : TypographyPlayground,
  weight : Int32,
) -> Unit {
  self.weight_ = if weight >= 700 {
    700
  } else if weight >= 600 {
    600
  } else {
    400
  }
}

///|
pub fn TypographyPlayground::frame_count(self : TypographyPlayground) -> Int32 {
  self.frame_count_
}

///|
pub fn TypographyPlayground::layout_width(
  self : TypographyPlayground,
) -> Double {
  self.layout_width_
}

///|
pub fn TypographyPlayground::layout_height(
  self : TypographyPlayground,
) -> Double {
  self.layout_height_
}

///|
pub fn TypographyPlayground::line_count(self : TypographyPlayground) -> Int32 {
  self.line_count_
}

///|
pub fn TypographyPlayground::ascent(self : TypographyPlayground) -> Double {
  self.ascent_
}

///|
pub fn TypographyPlayground::descent(self : TypographyPlayground) -> Double {
  self.descent_
}

///|
pub fn TypographyPlayground::line_gap(self : TypographyPlayground) -> Double {
  self.line_gap_
}

///|
pub fn TypographyPlayground::truncated(self : TypographyPlayground) -> Bool {
  self.truncated_
}

///|
fn apply_playground_text_style(
  playground : TypographyPlayground,
  sketch : @p5.Sketch,
) -> Unit {
  sketch.text_font(playground.family_, size=playground.font_size_)
  sketch.text_size(playground.font_size_)
  sketch.text_leading(playground.line_height_)
  sketch.text_letter_spacing(playground.letter_spacing_)
  sketch.text_style(
    match playground.weight_ {
      700 => @p5.TextStyle::Bold
      600 => @p5.TextStyle::Bold
      _ => @p5.TextStyle::Normal
    },
  )
  sketch.text_align(playground.align_.to_p5(), vertical=@p5.VAlign::Top)
  sketch.text_wrap(@p5.TextWrap::Word)
}

///|
fn draw_card(
  sketch : @p5.Sketch,
  x : Double,
  y : Double,
  width : Double,
  height : Double,
  radius : Double,
  fill : @p5.Color,
  stroke : @p5.Color,
) -> Unit {
  sketch.fill(fill)
  sketch.stroke(stroke)
  sketch.stroke_weight(1.0)
  sketch.rect(x, y, width, height, tl=radius, tr=radius, br=radius, bl=radius)
}

///|
/// Draw one typography frame. Metrics are read from the active surface; the
/// browser surface implements them with Canvas2D `measureText`.
pub fn TypographyPlayground::draw(
  self : TypographyPlayground,
  sketch : @p5.Sketch,
) -> Unit {
  self.frame_count_ = self.frame_count_ + 1
  let background = @p5.Color::rgb(5.0, 10.0, 24.0)
  let panel = @p5.Color::rgb(9.0, 17.0, 34.0)
  let panel_stroke = @p5.Color::rgb(31.0, 67.0, 112.0)
  let cyan = @p5.Color::rgb(120.0, 231.0, 255.0)
  let muted = @p5.Color::rgb(138.0, 160.0, 192.0)
  let amber = @p5.Color::rgb(255.0, 203.0, 112.0)
  sketch.background(background)
  sketch.no_stroke()
  sketch.fill(@p5.Color::rgb(12.0, 22.0, 45.0))
  sketch.rect(0.0, 0.0, 960.0, 118.0)
  sketch.fill(@p5.Color::rgb(20.0, 33.0, 61.0))
  sketch.rect(0.0, 117.0, 960.0, 1.0)
  draw_card(sketch, 44.0, 136.0, 872.0, 286.0, 20.0, panel, panel_stroke)
  draw_card(
    sketch,
    44.0,
    436.0,
    872.0,
    74.0,
    16.0,
    @p5.Color::rgb(8.0, 15.0, 30.0),
    @p5.Color::rgb(28.0, 55.0, 92.0),
  )
  sketch.text_font("monospace", size=15.0)
  sketch.text_size(15.0)
  sketch.text_leading(19.0)
  sketch.text_letter_spacing(1.1)
  sketch.text_style(@p5.TextStyle::Bold)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(cyan)
  sketch.text("HOST FONT METRICS / NO MOONBIT SHAPING", 56.0, 30.0)
  sketch.text_font("sans-serif", size=13.0)
  sketch.text_size(13.0)
  sketch.text_leading(17.0)
  sketch.text_letter_spacing(0.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.fill(muted)
  sketch.text(
    "Canvas2D measureText → p5.TextMetrics → wrap · align · line height · tracking",
    56.0, 58.0,
  )
  sketch.text("HOST-DRAWN GLYPHS / SIMPLE LINE LAYOUT", 56.0, 82.0)
  sketch.text(
    "字体栈由浏览器决定 · 不做 Arabic / Indic shaping 或双向排版",
    620.0, 82.0,
  )
  apply_playground_text_style(self, sketch)
  let wrap_width = self.wrap_width_.max(80.0).min(816.0)
  let anchor_x = match self.align_ {
    Left => 68.0
    Center => 480.0
    Right => 892.0
  }
  sketch.text_letter_spacing(self.letter_spacing_)
  sketch.fill(@p5.Color::rgb(238.0, 246.0, 255.0))
  if self.text_ == "" {
    self.layout_width_ = 0.0
    self.layout_height_ = 0.0
    self.line_count_ = 0
    self.ascent_ = sketch.text_ascent()
    self.descent_ = sketch.text_descent()
    self.line_gap_ = sketch.text_line_gap()
    self.truncated_ = false
    sketch.text_font("sans-serif", size=24.0)
    sketch.text_size(24.0)
    sketch.text_leading(32.0)
    sketch.text_letter_spacing(0.0)
    sketch.text_style(@p5.TextStyle::Normal)
    sketch.text_align(@p5.HAlign::HCenter, vertical=@p5.VAlign::Top)
    sketch.fill(muted)
    sketch.text("空文本 · 输入文字后开始布局", 480.0, 230.0)
    sketch.text_font("monospace", size=13.0)
    sketch.text_size(13.0)
    sketch.text_leading(17.0)
    sketch.text_letter_spacing(0.0)
    sketch.text("EMPTY TEXT / NO LAYOUT LINES", 480.0, 272.0)
  } else {
    let layout = sketch.layout_text(
      self.text_,
      max_width=wrap_width,
      max_height=230.0,
    )
    self.layout_width_ = layout.width
    self.layout_height_ = layout.height
    self.line_count_ = layout.lines.length()
    self.ascent_ = layout.metrics.ascent
    self.descent_ = layout.metrics.descent
    self.line_gap_ = layout.metrics.line_gap
    self.truncated_ = layout.truncated
    sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
    for index, line in layout.lines {
      if line.text == "" {
        continue
      }
      sketch.text(
        line.text,
        anchor_x + line.x,
        164.0 + index.to_double() * layout.line_height,
      )
    }
  }
  sketch.no_stroke()
  sketch.stroke(@p5.Color::rgb(68.0, 115.0, 172.0))
  sketch.stroke_weight(1.0)
  let guide_left = match self.align_ {
    Left => anchor_x
    Center => anchor_x - wrap_width / 2.0
    Right => anchor_x - wrap_width
  }
  sketch.line(guide_left, 154.0, guide_left, 408.0)
  sketch.line(guide_left + wrap_width, 154.0, guide_left + wrap_width, 408.0)
  sketch.no_stroke()
  sketch.text_font("monospace", size=13.0)
  sketch.text_size(13.0)
  sketch.text_leading(18.0)
  sketch.text_letter_spacing(0.0)
  sketch.text_style(@p5.TextStyle::Normal)
  sketch.text_align(@p5.HAlign::Left, vertical=@p5.VAlign::Top)
  sketch.fill(cyan)
  sketch.text(
    "MEASURED \{@p5.round(self.layout_width_, decimals=1)} × \{@p5.round(self.layout_height_, decimals=1)} px  ·  \{self.line_count_} lines",
    58.0,
    450.0,
  )
  sketch.fill(muted)
  sketch.text(
    "ascent \{@p5.round(self.ascent_, decimals=1)} · descent \{@p5.round(self.descent_, decimals=1)} · line gap \{@p5.round(self.line_gap_, decimals=1)}",
    58.0,
    471.0,
  )
  sketch.fill(amber)
  sketch.text(
    "font \{@p5.round(self.font_size_, decimals=0)} / line \{@p5.round(self.line_height_, decimals=0)} / tracking \{@p5.round(self.letter_spacing_, decimals=1)} / wrap \{@p5.round(wrap_width, decimals=0)}",
    58.0,
    491.0,
  )
  if self.truncated_ {
    sketch.text("TRUNCATED BY MAX HEIGHT", 650.0, 450.0)
  }
}
