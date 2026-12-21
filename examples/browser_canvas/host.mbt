///|
/// Minimal Canvas2D surface shared by the Stage 2 example Toys. It is a host
/// adapter only; game rules stay in the core package.
extern "wasm" fn host_begin_frame(width : Double, height : Double) = "moon_game_canvas" "begin_frame"

///|
extern "wasm" fn host_end_frame() = "moon_game_canvas" "end_frame"

///|
extern "wasm" fn host_set_transform(
  a : Double,
  b : Double,
  c : Double,
  d : Double,
  tx : Double,
  ty : Double,
) = "moon_game_canvas" "set_transform"

///|
extern "wasm" fn host_save() = "moon_game_canvas" "save"

///|
extern "wasm" fn host_restore() = "moon_game_canvas" "restore"

///|
extern "wasm" fn host_fill_rect(
  x : Double,
  y : Double,
  width : Double,
  height : Double,
  r : Double,
  g : Double,
  b : Double,
  a : Double,
) = "moon_game_canvas" "fill_rect"

///|
extern "wasm" fn host_fill_rounded_rect(
  x : Double,
  y : Double,
  width : Double,
  height : Double,
  radius : Double,
  r : Double,
  g : Double,
  b : Double,
  a : Double,
) = "moon_game_canvas" "fill_rounded_rect"

///|
extern "wasm" fn host_stroke_rounded_rect(
  x : Double,
  y : Double,
  width : Double,
  height : Double,
  radius : Double,
  stroke_width : Double,
  r : Double,
  g : Double,
  b : Double,
  a : Double,
) = "moon_game_canvas" "stroke_rounded_rect"

///|
extern "wasm" fn host_clear_rect(
  x : Double,
  y : Double,
  width : Double,
  height : Double,
) = "moon_game_canvas" "clear_rect"

///|
extern "wasm" fn host_begin_cached_image(
  width : Int32,
  height : Int32,
  digest_hi : Int32,
  digest_lo : Int32,
) -> Int32 = "moon_game_canvas" "begin_cached_image"

///|
extern "wasm" fn host_image_chunk(
  handle : Int32,
  chunk : Int32,
  w0 : Int32,
  w1 : Int32,
  w2 : Int32,
  w3 : Int32,
  w4 : Int32,
  w5 : Int32,
  w6 : Int32,
  w7 : Int32,
) = "moon_game_canvas" "image_chunk"

///|
extern "wasm" fn host_draw_image(
  handle : Int32,
  x : Double,
  y : Double,
  width : Double,
  height : Double,
  opacity : Double,
  has_tint : Int32,
  tr : Double,
  tg : Double,
  tb : Double,
  ta : Double,
) = "moon_game_canvas" "draw_image"

///|
extern "wasm" fn host_release_image(handle : Int32) = "moon_game_canvas" "release_image"

///|
extern "wasm" fn host_cached_image_ready(handle : Int32) -> Int32 = "moon_game_canvas" "cached_image_ready"

///|
extern "wasm" fn host_commit_cached_image(handle : Int32) = "moon_game_canvas" "commit_cached_image"

///|
extern "wasm" fn host_begin_path() = "moon_game_canvas" "begin_path"

///|
extern "wasm" fn host_path_move_to(x : Double, y : Double) = "moon_game_canvas" "path_move_to"

///|
extern "wasm" fn host_path_line_to(x : Double, y : Double) = "moon_game_canvas" "path_line_to"

///|
extern "wasm" fn host_path_quad_to(
  cx : Double,
  cy : Double,
  x : Double,
  y : Double,
) = "moon_game_canvas" "path_quad_to"

///|
extern "wasm" fn host_path_cubic_to(
  c1x : Double,
  c1y : Double,
  c2x : Double,
  c2y : Double,
  x : Double,
  y : Double,
) = "moon_game_canvas" "path_cubic_to"

///|
extern "wasm" fn host_path_close() = "moon_game_canvas" "path_close"

///|
extern "wasm" fn host_fill_path(r : Double, g : Double, b : Double, a : Double) = "moon_game_canvas" "fill_path"

///|
extern "wasm" fn host_stroke_path(
  r : Double,
  g : Double,
  b : Double,
  a : Double,
  width : Double,
  cap : Int32,
  join : Int32,
) = "moon_game_canvas" "stroke_path"

///|
extern "wasm" fn host_clip_path() = "moon_game_canvas" "clip_path"

///|
extern "wasm" fn host_clip_end() = "moon_game_canvas" "clip_end"

///|
extern "wasm" fn host_begin_text() -> Int32 = "moon_game_canvas" "begin_text"

///|
extern "wasm" fn host_text_append(handle : Int32, code_point : Int32) = "moon_game_canvas" "text_append"

///|
extern "wasm" fn host_measure_text(
  handle : Int32,
  font_size : Double,
  font_weight : Int32,
  italic : Int32,
  family_code : Int32,
  letter_spacing : Double,
  field : Int32,
) -> Double = "moon_game_canvas" "measure_text"

///|
extern "wasm" fn host_end_text(handle : Int32) = "moon_game_canvas" "end_text"

///|
extern "wasm" fn host_publish_text(handle : Int32) = "moon_game_canvas" "publish_text"

///|
extern "wasm" fn host_announce_text(handle : Int32) = "moon_game_canvas" "announce_text"

///|
extern "wasm" fn host_prefers_reduced_motion() -> Int32 = "moon_game_canvas" "prefers_reduced_motion"

///|
extern "wasm" fn host_local_date_key() -> Int32 = "moon_game_canvas" "local_date_key"

///|
extern "wasm" fn host_play_sound(kind : Int32) = "moon_game_canvas" "play_sound"

///|
extern "wasm" fn host_storage_get(key : Int32, fallback : Int32) -> Int32 = "moon_game_canvas" "storage_get"

///|
extern "wasm" fn host_storage_set(key : Int32, value : Int32) = "moon_game_canvas" "storage_set"

///|
extern "wasm" fn host_viewport_css_width() -> Double = "moon_game_canvas" "viewport_css_width"

///|
extern "wasm" fn host_viewport_css_height() -> Double = "moon_game_canvas" "viewport_css_height"

///|
extern "wasm" fn host_canvas_css_width() -> Double = "moon_game_canvas" "canvas_css_width"

///|
extern "wasm" fn host_canvas_css_height() -> Double = "moon_game_canvas" "canvas_css_height"

///|
extern "wasm" fn host_coarse_pointer() -> Int32 = "moon_game_canvas" "coarse_pointer"

///|
extern "wasm" fn host_set_logical_size(width : Double, height : Double) = "moon_game_canvas" "set_logical_size"

///|
extern "wasm" fn host_fill_text(
  handle : Int32,
  x : Double,
  y : Double,
  r : Double,
  g : Double,
  b : Double,
  a : Double,
  font_size : Double,
  font_weight : Int32,
  italic : Int32,
  family_code : Int32,
  align_h : Int32,
  align_v : Int32,
  has_stroke : Int32,
  sr : Double,
  sg : Double,
  sb : Double,
  sa : Double,
  stroke_width : Double,
  letter_spacing : Double,
) = "moon_game_canvas" "fill_text"

///|
extern "wasm" fn host_set_blend_mode(mode : Int32) = "moon_game_canvas" "set_blend_mode"

///|
extern "wasm" fn host_set_smoothing(enabled : Int32) = "moon_game_canvas" "set_smoothing"

///|
const LOCAL_DATE_FALLBACK : Int32 = 19700101

///|
/// Pure Gregorian leap-year rule used by the local date sanitizer.
fn is_leap_year(year : Int32) -> Bool {
  year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)
}

///|
/// Pure calendar month length for a Gregorian year. Invalid months return 0.
fn days_in_month(year : Int32, month : Int32) -> Int32 {
  match month {
    2 => if is_leap_year(year) { 29 } else { 28 }
    4 | 6 | 9 | 11 => 30
    1 | 3 | 5 | 7 | 8 | 10 | 12 => 31
    _ => 0
  }
}

///|
/// Pure `YYYYMMDD` calendar validator and fallback sanitizer.
fn sanitize_local_date_key(key : Int32) -> Int32 {
  if key < 19700101 || key > 99991231 {
    return LOCAL_DATE_FALLBACK
  }
  let year = key / 10000
  let month = key % 10000 / 100
  let day = key % 100
  if year < 1970 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > days_in_month(year, month) {
    return LOCAL_DATE_FALLBACK
  }
  key
}

///|
/// Pure width clamp shared by `new_sized` and `set_logical_size`.
fn clamp_logical_width(value : Double) -> Double {
  if value.is_nan() || value.is_inf() {
    960.0
  } else {
    value.max(320.0).min(1920.0)
  }
}

///|
/// Pure height clamp shared by `new_sized` and `set_logical_size`.
fn clamp_logical_height(value : Double) -> Double {
  if value.is_nan() || value.is_inf() {
    540.0
  } else {
    value.max(240.0).min(1920.0)
  }
}

///|
/// Live browser host measurements. The host measures DOM/CSS layout and owns
/// canvas sizing; profile and hit-testing decisions stay in MoonBit.
#derive(Eq, Debug)
pub(all) struct BrowserViewport {
  css_width : Double
  css_height : Double
  canvas_width : Double
  canvas_height : Double
  coarse_pointer : Bool
  portrait : Bool
}

///|
/// Queries the host's live CSS viewport, CSS canvas rect, and coarse-pointer
/// media query. `portrait` is derived in MoonBit as `css_width < css_height`.
pub fn viewport() -> BrowserViewport {
  let css_width = host_viewport_css_width()
  let css_height = host_viewport_css_height()
  {
    css_width,
    css_height,
    canvas_width: host_canvas_css_width(),
    canvas_height: host_canvas_css_height(),
    coarse_pointer: host_coarse_pointer() != 0,
    portrait: css_width < css_height,
  }
}

///|
/// Ask the host to reconfigure the shared runtime logical size and canvas
/// backing store. Finite values clamp to 320..1920 wide and 240..1920 high;
/// non-finite axes fall back independently to 960 and 540.
pub fn set_logical_size(width : Double, height : Double) -> Unit {
  host_set_logical_size(
    clamp_logical_width(width),
    clamp_logical_height(height),
  )
}

///|
#derive(Eq, Debug)
pub(all) struct BrowserCanvasSurface {
  width : Double
  height : Double
}

///|
pub fn BrowserCanvasSurface::new() -> BrowserCanvasSurface {
  { width: 960.0, height: 540.0, }
}

///|
/// Creates a surface with an explicit logical size. This is an additive host
/// capability; `new()` keeps the historical 960x540 default.
pub fn BrowserCanvasSurface::new_sized(
  width : Double,
  height : Double,
) -> BrowserCanvasSurface {
  { width: clamp_logical_width(width), height: clamp_logical_height(height), }
}

///|
pub fn BrowserCanvasSurface::width(self : BrowserCanvasSurface) -> Double {
  self.width
}

///|
pub fn BrowserCanvasSurface::height(self : BrowserCanvasSurface) -> Double {
  self.height
}

///|
pub fn BrowserCanvasSurface::begin_frame(self : BrowserCanvasSurface) -> Unit {
  host_begin_frame(self.width, self.height)
}

///|
pub fn BrowserCanvasSurface::end_frame(self : BrowserCanvasSurface) -> Unit {
  let _ = self
  host_end_frame()
}

///|
fn upload_text(text : String) -> Int32 {
  let handle = host_begin_text()
  for character in text {
    host_text_append(handle, character.to_int())
  }
  handle
}

///|
/// Keeps the last host text handle alive so candidate measurements that are
/// prefix extensions can append only the new suffix. `host_measure_text`
/// still measures the exact whole candidate with Canvas2D, preserving kerning
/// and ligatures.
priv struct TextMeasureSession {
  mut handle : Int32
  mut text : String
  mut font_size : Double
  mut font_weight : Int32
  mut italic : Int32
  mut family_code : Int32
  mut letter_spacing : Double
  mut width : Double
}

///|
let measure_session : TextMeasureSession = {
  handle: 0,
  text: "",
  font_size: 0.0,
  font_weight: 0,
  italic: 0,
  family_code: 0,
  letter_spacing: 0.0,
  width: 0.0,
}

///|
/// Publishes a compact JSON state object through the host state key. This is
/// additive: Toys that never call it keep the historical `"running"` state.
pub fn publish_state(json : String) -> Unit {
  host_publish_text(upload_text(json))
}

///|
/// Sends a short message to the host live region.
pub fn announce(text : String) -> Unit {
  host_announce_text(upload_text(text))
}

///|
/// Returns 1 when the host reports `prefers-reduced-motion: reduce`.
pub fn prefers_reduced_motion() -> Bool {
  host_prefers_reduced_motion() != 0
}

///|
/// Returns the browser's current local calendar date as a `YYYYMMDD` integer.
/// The host reads local year, month, and day from one fresh `new Date()` call;
/// MoonBit validates the key against year `1970..9999` and Gregorian calendar
/// month/day bounds, including leap years. Invalid, malformed, out-of-range,
/// or host-fallback values return `19700101`. This capability returns a
/// calendar key only; games own daily seed derivation and persistence.
pub fn local_date_key() -> Int32 {
  sanitize_local_date_key(host_local_date_key())
}

///|
/// Plays a short host-synthesized cue. The host owns Web Audio construction;
/// game rules only select a semantic event id.
pub fn play_sound(kind : Int32) -> Unit {
  host_play_sound(kind)
}

///|
/// Reads a small integer from the page's namespaced local storage. The host
/// owns storage and error recovery; game rules receive only the value.
pub fn storage_int(key : Int32, fallback : Int32) -> Int32 {
  host_storage_get(key, fallback)
}

///|
pub fn set_storage_int(key : Int32, value : Int32) -> Unit {
  host_storage_set(key, value)
}

///|
fn emit_path(path : @p5.Path) -> Unit {
  host_begin_path()
  for command in path.commands {
    match command {
      @p5.MoveTo(x, y) => host_path_move_to(x, y)
      @p5.LineTo(x, y) => host_path_line_to(x, y)
      @p5.QuadTo(cx, cy, x, y) => host_path_quad_to(cx, cy, x, y)
      @p5.CubicTo(c1x, c1y, c2x, c2y, x, y) =>
        host_path_cubic_to(c1x, c1y, c2x, c2y, x, y)
      @p5.Close => host_path_close()
    }
  }
}

///|
fn align_h_code(value : @p5.HAlign) -> Int32 {
  match value {
    @p5.HAlign::Left => 0
    @p5.HAlign::HCenter => 1
    @p5.HAlign::Right => 2
  }
}

///|
fn align_v_code(value : @p5.VAlign) -> Int32 {
  match value {
    @p5.VAlign::Top => 0
    @p5.VAlign::VCenter => 1
    @p5.VAlign::Bottom => 2
    @p5.VAlign::Baseline => 3
  }
}

///|
fn family_code(family : String) -> Int32 {
  let normalized = family.trim().to_lower()
  if normalized == "monospace" || normalized == "mono" {
    1
  } else if normalized == "serif" {
    2
  } else {
    0
  }
}

///|
fn cap_code(value : @p5.StrokeCap) -> Int32 {
  match value {
    @p5.StrokeCap::Round => 0
    @p5.StrokeCap::Square => 1
    @p5.StrokeCap::Project => 2
  }
}

///|
fn join_code(value : @p5.StrokeJoin) -> Int32 {
  match value {
    @p5.StrokeJoin::Miter => 0
    @p5.StrokeJoin::Bevel => 1
    @p5.StrokeJoin::RoundJoin => 2
  }
}

///|
fn blend_code(value : @p5.BlendMode) -> Int32 {
  match value {
    @p5.BlendMode::Blend => 0
    @p5.BlendMode::Multiply => 1
    @p5.BlendMode::Screen => 2
    @p5.BlendMode::Overlay => 3
    @p5.BlendMode::Darken => 4
    @p5.BlendMode::Lighten => 5
    @p5.BlendMode::Add => 6
    @p5.BlendMode::Difference => 7
    @p5.BlendMode::Exclusion => 8
    @p5.BlendMode::HardLight => 9
    @p5.BlendMode::SoftLight => 10
    @p5.BlendMode::Dodge => 11
    @p5.BlendMode::Burn => 12
  }
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn set_transform(
  self,
  matrix,
) {
  let _ = self
  host_set_transform(
    matrix.a,
    matrix.b,
    matrix.c,
    matrix.d,
    matrix.tx,
    matrix.ty,
  )
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn save(self) {
  let _ = self
  host_save()
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn restore(self) {
  let _ = self
  host_restore()
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn fill_path(
  self,
  path,
  color,
) {
  let _ = self
  emit_path(path)
  host_fill_path(color.r, color.g, color.b, color.a)
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn stroke_path(
  self,
  path,
  color,
  width,
  cap,
  join,
) {
  let _ = self
  emit_path(path)
  host_stroke_path(
    color.r,
    color.g,
    color.b,
    color.a,
    width,
    cap_code(cap),
    join_code(join),
  )
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn fill_rect(
  self,
  x,
  y,
  width,
  height,
  color,
) {
  let _ = self
  host_fill_rect(x, y, width, height, color.r, color.g, color.b, color.a)
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn fill_rounded_rect(
  self,
  x,
  y,
  width,
  height,
  radius,
  color,
) {
  let _ = self
  host_fill_rounded_rect(
    x,
    y,
    width,
    height,
    radius,
    color.r,
    color.g,
    color.b,
    color.a,
  )
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn stroke_rounded_rect(
  self,
  x,
  y,
  width,
  height,
  radius,
  color,
  stroke_width,
) {
  let _ = self
  host_stroke_rounded_rect(
    x,
    y,
    width,
    height,
    radius,
    stroke_width,
    color.r,
    color.g,
    color.b,
    color.a,
  )
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn clear_rect(
  self,
  x,
  y,
  width,
  height,
) {
  let _ = self
  host_clear_rect(x, y, width, height)
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn draw_image(
  self,
  image,
  x,
  y,
  width,
  height,
  opacity,
  tint,
) {
  let _ = self
  if image.width() <= 0 || image.height() <= 0 {
    return
  }
  let digest = image.content_digest()
  let handle = host_begin_cached_image(
    image.width(),
    image.height(),
    (digest >> 32).to_uint().reinterpret_as_int(),
    digest.to_uint().reinterpret_as_int(),
  )
  if handle == 0 {
    return
  }
  if host_cached_image_ready(handle) == 0 {
    let bytes = image.to_rgba()
    let length = bytes.length()
    let chunks = (length + 31) / 32
    for chunk in 0..<chunks {
      let base = chunk * 32
      if base + 32 <= length {
        host_image_chunk(
          handle,
          chunk,
          rgba_word(bytes, base),
          rgba_word(bytes, base + 4),
          rgba_word(bytes, base + 8),
          rgba_word(bytes, base + 12),
          rgba_word(bytes, base + 16),
          rgba_word(bytes, base + 20),
          rgba_word(bytes, base + 24),
          rgba_word(bytes, base + 28),
        )
      } else {
        host_image_chunk(
          handle,
          chunk,
          rgba_word_or_zero(bytes, base, length),
          rgba_word_or_zero(bytes, base + 4, length),
          rgba_word_or_zero(bytes, base + 8, length),
          rgba_word_or_zero(bytes, base + 12, length),
          rgba_word_or_zero(bytes, base + 16, length),
          rgba_word_or_zero(bytes, base + 20, length),
          rgba_word_or_zero(bytes, base + 24, length),
          rgba_word_or_zero(bytes, base + 28, length),
        )
      }
    }
    host_commit_cached_image(handle)
  }
  let (has_tint, tr, tg, tb, ta) = match tint {
    Some(color) => (1, color.r, color.g, color.b, color.a)
    None => (0, 0.0, 0.0, 0.0, 0.0)
  }
  host_draw_image(
    handle, x, y, width, height, opacity, has_tint, tr, tg, tb, ta,
  )
  host_release_image(handle)
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn clip_path(self, path) {
  let _ = self
  emit_path(path)
  host_clip_path()
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn clip_end(self) {
  let _ = self
  host_clip_end()
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn fill_text(
  self,
  text,
  x,
  y,
  color,
  stroke,
  stroke_width,
  font,
  align_h,
  align_v,
) {
  let _ = self
  let handle = host_begin_text()
  for ch in text {
    host_text_append(handle, ch.to_int())
  }
  let (has_stroke, sr, sg, sb, sa) = match stroke {
    Some(stroke) => (1, stroke.r, stroke.g, stroke.b, stroke.a)
    None => (0, 0.0, 0.0, 0.0, 0.0)
  }
  host_fill_text(
    handle,
    x,
    y,
    color.r,
    color.g,
    color.b,
    color.a,
    font.size,
    font.weight,
    if font.italic {
      1
    } else {
      0
    },
    family_code(font.family),
    align_h_code(align_h),
    align_v_code(align_v),
    has_stroke,
    sr,
    sg,
    sb,
    sa,
    stroke_width,
    font.letter_spacing,
  )
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn measure_width(
  _,
  text,
  font,
) {
  let italic = if font.italic { 1 } else { 0 }
  let family = family_code(font.family)
  let same_font = measure_session.font_size == font.size &&
    measure_session.font_weight == font.weight &&
    measure_session.italic == italic &&
    measure_session.family_code == family &&
    measure_session.letter_spacing == font.letter_spacing
  if same_font &&
    measure_session.handle != 0 &&
    text.length() == measure_session.text.length() &&
    text == measure_session.text {
    return measure_session.width
  }
  let mut handle = measure_session.handle
  if same_font &&
    handle != 0 &&
    text.length() > measure_session.text.length() &&
    text.has_prefix(measure_session.text) {
    let suffix = text[measure_session.text.length():]
    for ch in suffix {
      host_text_append(handle, ch.to_int())
    }
  } else {
    if handle != 0 {
      host_end_text(handle)
    }
    handle = host_begin_text()
    for ch in text {
      host_text_append(handle, ch.to_int())
    }
  }
  let width = host_measure_text(
    handle,
    font.size,
    font.weight,
    italic,
    family,
    font.letter_spacing,
    0,
  )
  measure_session.handle = handle
  measure_session.text = text
  measure_session.font_size = font.size
  measure_session.font_weight = font.weight
  measure_session.italic = italic
  measure_session.family_code = family
  measure_session.letter_spacing = font.letter_spacing
  measure_session.width = width
  width
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn text_metrics(_, font) {
  let handle = host_begin_text()
  host_text_append(handle, 77)
  host_text_append(handle, 103)
  let ascent = host_measure_text(
    handle,
    font.size,
    font.weight,
    if font.italic {
      1
    } else {
      0
    },
    family_code(font.family),
    font.letter_spacing,
    1,
  )
  let descent = host_measure_text(
    handle,
    font.size,
    font.weight,
    if font.italic {
      1
    } else {
      0
    },
    family_code(font.family),
    font.letter_spacing,
    2,
  )
  let line_gap = host_measure_text(
    handle,
    font.size,
    font.weight,
    if font.italic {
      1
    } else {
      0
    },
    family_code(font.family),
    font.letter_spacing,
    3,
  )
  host_end_text(handle)
  @p5.TextMetrics::new(
    width=0.0,
    height=ascent + descent + line_gap,
    ascent~,
    descent~,
    line_gap~,
  )
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn set_blend_mode(self, mode) {
  let _ = self
  host_set_blend_mode(blend_code(mode))
}

///|
pub impl @p5.Surface for BrowserCanvasSurface with fn set_smoothing(
  self,
  enabled,
) {
  let _ = self
  host_set_smoothing(if enabled { 1 } else { 0 })
}

///|
fn rgba_word(bytes : Bytes, offset : Int32) -> Int32 {
  bytes.unsafe_read_uint32_le(offset).reinterpret_as_int()
}

///|
fn rgba_word_or_zero(bytes : Bytes, offset : Int32, length : Int32) -> Int32 {
  let b0 = if offset + 0 < length { bytes[offset + 0].to_int() } else { 0 }
  let b1 = if offset + 1 < length { bytes[offset + 1].to_int() } else { 0 }
  let b2 = if offset + 2 < length { bytes[offset + 2].to_int() } else { 0 }
  let b3 = if offset + 3 < length { bytes[offset + 3].to_int() } else { 0 }
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)
}
