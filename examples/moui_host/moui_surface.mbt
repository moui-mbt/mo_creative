///|
/// Example-side adapter from the renderer-neutral `p5.Surface` protocol to
/// MoUI `PaintContext` draw commands. The p5 package stays draw-only; MoUI
/// command construction lives here.
priv struct SaveState {
  matrix : @p5.Matrix
  blend : @p5.BlendMode
  smoothing : Bool
  clip_depth : Int32
}

///|
pub struct MoUISurface {
  priv mut ctx : @common.PaintContext?
  priv mut text_system : @core.TextSystem?
  priv mut bounds : @core.Rect
  priv mut matrix : @p5.Matrix
  priv mut blend : @p5.BlendMode
  priv mut smoothing : Bool
  priv stack : Array[SaveState]
  priv mut clip_depth : Int32
  priv diagnostics : Array[String]
}

///|
pub fn MoUISurface::new() -> MoUISurface {
  {
    ctx: None,
    text_system: None,
    bounds: @core.Rect::new(x=0.0, y=0.0, width=0.0, height=0.0),
    matrix: @p5.Matrix::identity(),
    blend: @p5.BlendMode::Blend,
    smoothing: true,
    stack: [],
    clip_depth: 0,
    diagnostics: [],
  }
}

///|
pub fn MoUISurface::bind_frame(
  self : MoUISurface,
  ctx : @common.PaintContext,
) -> Unit {
  self.ctx = Some(ctx)
  self.matrix = @p5.Matrix::identity()
  self.blend = @p5.BlendMode::Blend
  self.smoothing = true
  self.stack.clear()
  self.clip_depth = 0
}

///|
pub fn MoUISurface::bind_text_system(
  self : MoUISurface,
  text_system : @core.TextSystem,
) -> Unit {
  self.text_system = Some(text_system)
}

///|
pub fn MoUISurface::set_frame_bounds(
  self : MoUISurface,
  bounds : @core.Rect,
) -> Unit {
  self.bounds = @core.Rect::new(
    x=finite_or_zero(bounds.origin.x),
    y=finite_or_zero(bounds.origin.y),
    width=finite_or_zero(bounds.size.width).max(0.0),
    height=finite_or_zero(bounds.size.height).max(0.0),
  )
}

///|
pub fn MoUISurface::diagnostics(self : MoUISurface) -> Array[String] {
  self.diagnostics.copy()
}

///|
pub fn MoUISurface::clear_diagnostics(self : MoUISurface) -> Unit {
  self.diagnostics.clear()
}

///|
pub fn MoUISurface::commands(self : MoUISurface) -> Array[@core.DrawCommand] {
  match self.ctx {
    Some(ctx) => ctx.commands.copy()
    None => []
  }
}

///|
pub fn MoUISurface::command_count(self : MoUISurface) -> Int32 {
  match self.ctx {
    Some(ctx) => ctx.commands.length()
    None => 0
  }
}

///|
fn finite_or_zero(value : Double) -> Double {
  if value.is_finite() {
    value
  } else {
    0.0
  }
}

///|
fn finite_or(value : Double, fallback : Double) -> Double {
  if value.is_finite() {
    value
  } else {
    fallback
  }
}

///|
fn clamp_unit(value : Double) -> Double {
  if value.is_nan() {
    0.0
  } else if value > 1.0 {
    1.0
  } else if value < 0.0 {
    0.0
  } else {
    value
  }
}

///|
fn core_color(color : @p5.Color) -> @core.Color {
  @core.Color::rgba(
    r=clamp_unit(color.r),
    g=clamp_unit(color.g),
    b=clamp_unit(color.b),
    a=clamp_unit(color.a),
  )
}

///|
fn sanitize_matrix(matrix : @p5.Matrix) -> @p5.Matrix {
  {
    a: finite_or_zero(matrix.a),
    b: finite_or_zero(matrix.b),
    c: finite_or_zero(matrix.c),
    d: finite_or_zero(matrix.d),
    tx: finite_or_zero(matrix.tx),
    ty: finite_or_zero(matrix.ty),
  }
}

///|
fn core_transform(matrix : @p5.Matrix) -> @core.Transform2D {
  let matrix = sanitize_matrix(matrix)
  {
    a: matrix.a,
    b: matrix.b,
    c: matrix.c,
    d: matrix.d,
    tx: matrix.tx,
    ty: matrix.ty,
  }
}

///|
fn core_font(font : @p5.FontSpec) -> @core.FontSpec {
  let size = finite_or(font.size, 14.0).max(0.0)
  let leading = finite_or_zero(font.leading)
  let spacing = finite_or_zero(font.letter_spacing)
  @core.FontSpec::new(
    families=@core.FontFamilyStack::named(font.family),
    size~,
    weight=font.weight,
    style=if font.italic {
      @core.FontStyle::Italic
    } else {
      @core.FontStyle::Normal
    },
    line_height=leading,
    letter_spacing=spacing,
  )
}

///|
fn core_blend_mode(mode : @p5.BlendMode) -> @core.BlendMode {
  match mode {
    Blend => @core.BlendMode::SourceOver
    Multiply => @core.BlendMode::Multiply
    Screen => @core.BlendMode::Screen
    Overlay => @core.BlendMode::Overlay
    Darken => @core.BlendMode::Darken
    Lighten => @core.BlendMode::Lighten
    Add => @core.BlendMode::Add
    Difference => @core.BlendMode::Difference
    Exclusion => @core.BlendMode::Exclusion
    HardLight => @core.BlendMode::HardLight
    SoftLight => @core.BlendMode::SoftLight
    Dodge => @core.BlendMode::ColorDodge
    Burn => @core.BlendMode::ColorBurn
  }
}

///|
fn webgpu_blend_uses_alpha_fallback(mode : @p5.BlendMode) -> Bool {
  match mode {
    Blend | Multiply | Screen | Overlay | Darken | Lighten => false
    Add | Difference | Exclusion | HardLight | SoftLight | Dodge | Burn => true
  }
}

///|
fn MoUISurface::add_diagnostic(self : MoUISurface, code : String) -> Unit {
  let mut found = false
  for existing in self.diagnostics {
    if existing == code {
      found = true
    }
  }
  if !found {
    self.diagnostics.push(code)
  }
}

///|
fn is_identity_matrix(matrix : @p5.Matrix) -> Bool {
  matrix.a == 1.0 &&
  matrix.b == 0.0 &&
  matrix.c == 0.0 &&
  matrix.d == 1.0 &&
  matrix.tx == 0.0 &&
  matrix.ty == 0.0
}

///|
fn MoUISurface::emit_paint(
  self : MoUISurface,
  body : (@common.PaintContext) -> Unit,
) -> Unit {
  match self.ctx {
    None => ()
    Some(ctx) => {
      let identity = is_identity_matrix(self.matrix)
      if !identity {
        ctx.commands.push(@core.PushTransform(core_transform(self.matrix)))
      }
      let blended = self.blend != @p5.BlendMode::Blend
      if blended {
        ctx.commands.push(
          @core.PushLayer(
            @core.LayerSpec::new(
              opacity=1.0,
              blend_mode=core_blend_mode(self.blend),
              mask=@core.LayerMask::NoMask,
              offscreen=true,
            ),
          ),
        )
      }
      body(ctx)
      if blended {
        ctx.commands.push(@core.PopLayer)
      }
      if !identity {
        ctx.commands.push(@core.PopTransform)
      }
    }
  }
}

///|
fn to_path_verbs(path : @p5.Path) -> Array[@core.PathVerb] {
  let verbs : Array[@core.PathVerb] = []
  for command in path.commands {
    match command {
      @p5.PathCmd::MoveTo(x, y) =>
        verbs.push(
          @core.PathVerb::MoveTo(
            @core.Point::new(x=finite_or_zero(x), y=finite_or_zero(y)),
          ),
        )
      @p5.PathCmd::LineTo(x, y) =>
        verbs.push(
          @core.PathVerb::LineTo(
            @core.Point::new(x=finite_or_zero(x), y=finite_or_zero(y)),
          ),
        )
      @p5.PathCmd::QuadTo(cx, cy, x, y) =>
        verbs.push(
          @core.PathVerb::QuadTo(
            @core.Point::new(x=finite_or_zero(cx), y=finite_or_zero(cy)),
            @core.Point::new(x=finite_or_zero(x), y=finite_or_zero(y)),
          ),
        )
      @p5.PathCmd::CubicTo(c1x, c1y, c2x, c2y, x, y) =>
        verbs.push(
          @core.PathVerb::CubicTo(
            @core.Point::new(x=finite_or_zero(c1x), y=finite_or_zero(c1y)),
            @core.Point::new(x=finite_or_zero(c2x), y=finite_or_zero(c2y)),
            @core.Point::new(x=finite_or_zero(x), y=finite_or_zero(y)),
          ),
        )
      @p5.PathCmd::Close => verbs.push(@core.PathVerb::Close)
    }
  }
  verbs
}

///|
fn core_stroke_cap(cap : @p5.StrokeCap) -> @core.StrokeCap {
  match cap {
    Round => @core.StrokeCap::Round
    Square => @core.StrokeCap::Square
    Project => @core.StrokeCap::Butt
  }
}

///|
fn core_stroke_join(join : @p5.StrokeJoin) -> @core.StrokeJoin {
  match join {
    Miter => @core.StrokeJoin::Miter
    Bevel => @core.StrokeJoin::Bevel
    RoundJoin => @core.StrokeJoin::Round
  }
}

///|
fn sanitize_rect(
  x : Double,
  y : Double,
  width : Double,
  height : Double,
) -> @core.Rect {
  @core.Rect::new(
    x=finite_or_zero(x),
    y=finite_or_zero(y),
    width=finite_or_zero(width).max(0.0),
    height=finite_or_zero(height).max(0.0),
  )
}

///|
fn transform_rect(matrix : @p5.Matrix, rect : @core.Rect) -> @core.Rect {
  let matrix = sanitize_matrix(matrix)
  let xs = [
    rect.origin.x,
    rect.origin.x + rect.size.width,
    rect.origin.x + rect.size.width,
    rect.origin.x,
  ]
  let ys = [
    rect.origin.y,
    rect.origin.y,
    rect.origin.y + rect.size.height,
    rect.origin.y + rect.size.height,
  ]
  let mut min_x = 0.0
  let mut min_y = 0.0
  let mut max_x = 0.0
  let mut max_y = 0.0
  let mut first = true
  for i in 0..<4 {
    let px = finite_or_zero(matrix.a * xs[i] + matrix.c * ys[i] + matrix.tx)
    let py = finite_or_zero(matrix.b * xs[i] + matrix.d * ys[i] + matrix.ty)
    if first {
      min_x = px
      max_x = px
      min_y = py
      max_y = py
      first = false
    } else {
      min_x = min_x.min(px)
      max_x = max_x.max(px)
      min_y = min_y.min(py)
      max_y = max_y.max(py)
    }
  }
  @core.Rect::new(x=min_x, y=min_y, width=max_x - min_x, height=max_y - min_y)
}

///|
fn MoUISurface::fallback_text_system(
  self : MoUISurface,
  diagnostic : String,
) -> @core.TextSystem {
  match self.text_system {
    Some(text_system) => text_system
    None => {
      self.add_diagnostic(diagnostic)
      @core.TextSystem::fallback()
    }
  }
}

///|
fn MoUISurface::measure_text_width(
  self : MoUISurface,
  text : String,
  font : @p5.FontSpec,
) -> Double {
  let text_system = self.fallback_text_system("measure_width_fallback")
  let result = text_system.measure_text(
    @core.TextLayoutInput::new(text~, font=core_font(font)),
  )
  finite_or_zero(result.size.width).max(0.0)
}

///|
fn MoUISurface::resolved_metrics(
  self : MoUISurface,
  font : @p5.FontSpec,
) -> @p5.TextMetrics {
  let text_system = self.fallback_text_system("text_metrics_fallback")
  let core_font = core_font(font)
  let result = text_system.measure_text(
    @core.TextLayoutInput::new(text="Mg", font=core_font),
  )
  let height = finite_or_zero(result.size.height).max(0.0)
  let baseline = finite_or_zero(result.baseline)
  let ascent = baseline.max(0.0).min(height)
  let descent = finite_or_zero(height - baseline).max(0.0)
  let leading = finite_or_zero(font.leading)
  let line_gap = finite_or_zero(leading - height).max(0.0)
  @p5.TextMetrics::new(width=0.0, height~, ascent~, descent~, line_gap~)
}

///|
fn baseline_offset(metrics : @p5.TextMetrics, font : @p5.FontSpec) -> Double {
  let size = finite_or(font.size, 14.0).max(0.0)
  let runtime_offset = (metrics.height + size * 0.72) / 2.0
  finite_or_zero(runtime_offset).max(size)
}

///|
fn MoUISurface::full_frame_clear(self : MoUISurface, rect : @core.Rect) -> Bool {
  let epsilon = 0.01
  let bounds_width = self.bounds.size.width
  let bounds_height = self.bounds.size.height
  if bounds_width <= 0.0 || bounds_height <= 0.0 {
    return false
  }
  let bounds_min_x = self.bounds.origin.x
  let bounds_min_y = self.bounds.origin.y
  rect.origin.x <= bounds_min_x + epsilon &&
  rect.origin.y <= bounds_min_y + epsilon &&
  rect.origin.x + rect.size.width >= bounds_min_x + bounds_width - epsilon &&
  rect.origin.y + rect.size.height >= bounds_min_y + bounds_height - epsilon
}

///|
pub impl @p5.Surface for MoUISurface with fn set_transform(self, matrix) {
  self.matrix = sanitize_matrix(matrix)
}

///|
pub impl @p5.Surface for MoUISurface with fn save(self) {
  self.stack.push({
    matrix: self.matrix,
    blend: self.blend,
    smoothing: self.smoothing,
    clip_depth: self.clip_depth,
  })
}

///|
pub impl @p5.Surface for MoUISurface with fn restore(self) {
  match self.stack.pop() {
    None => ()
    Some(state) => {
      self.matrix = state.matrix
      self.blend = state.blend
      self.smoothing = state.smoothing
      while self.clip_depth > state.clip_depth {
        match self.ctx {
          Some(ctx) => ctx.commands.push(@core.PopClip)
          None => ()
        }
        self.clip_depth = self.clip_depth - 1
      }
    }
  }
}

///|
pub impl @p5.Surface for MoUISurface with fn fill_path(self, path, color) {
  let verbs = to_path_verbs(path)
  self.emit_paint(fn(ctx) {
    ctx.commands.push(
      @core.DrawPath(
        @core.PathSpec::new(
          verbs~,
          fill=Some(@core.Brush::solid(core_color(color))),
          stroke=None,
          stroke_width=0.0,
        ),
      ),
    )
  })
}

///|
pub impl @p5.Surface for MoUISurface with fn stroke_path(
  self,
  path,
  color,
  width,
  cap,
  join,
) {
  let verbs = to_path_verbs(path)
  let stroke_width = finite_or_zero(width).max(0.0)
  if stroke_width > 0.0 {
    if cap == @p5.StrokeCap::Project {
      self.add_diagnostic("stroke_cap_project_reduced_to_butt")
    }
    self.add_diagnostic("stroke_cap_join_ignored_by_moui_tessellator")
  }
  self.emit_paint(fn(ctx) {
    ctx.commands.push(
      @core.DrawPath(
        @core.PathSpec::new(
          verbs~,
          fill=None,
          stroke=Some(@core.Brush::solid(core_color(color))),
          stroke_width~,
          stroke_cap=Some(core_stroke_cap(cap)),
          stroke_join=Some(core_stroke_join(join)),
        ),
      ),
    )
  })
}

///|
pub impl @p5.Surface for MoUISurface with fn fill_rect(
  self,
  x,
  y,
  width,
  height,
  color,
) {
  let rect = sanitize_rect(x, y, width, height)
  self.emit_paint(fn(ctx) {
    ctx.commands.push(@core.FillRect(rect, core_color(color)))
  })
}

///|
pub impl @p5.Surface for MoUISurface with fn fill_rounded_rect(
  self,
  x,
  y,
  width,
  height,
  radius,
  color,
) {
  let rounded = @core.RoundedRect::new(
    rect=sanitize_rect(x, y, width, height),
    radius=finite_or_zero(radius).max(0.0),
  )
  self.emit_paint(fn(ctx) {
    ctx.commands.push(@core.FillRoundedRect(rounded, core_color(color)))
  })
}

///|
pub impl @p5.Surface for MoUISurface with fn stroke_rounded_rect(
  self,
  x,
  y,
  width,
  height,
  radius,
  color,
  stroke_width,
) {
  let rounded = @core.RoundedRect::new(
    rect=sanitize_rect(x, y, width, height),
    radius=finite_or_zero(radius).max(0.0),
  )
  let stroke_width = finite_or_zero(stroke_width).max(0.0)
  self.emit_paint(fn(ctx) {
    ctx.commands.push(
      @core.StrokeRoundedRect(rounded, core_color(color), stroke_width),
    )
  })
}

///|
pub impl @p5.Surface for MoUISurface with fn clear_rect(
  self,
  x,
  y,
  width,
  height,
) {
  let rect = sanitize_rect(x, y, width, height)
  if !self.full_frame_clear(rect) {
    self.add_diagnostic("clear_rect_scoped_web_limitation")
  }
  match self.ctx {
    Some(ctx) => ctx.commands.push(@core.Clear(@core.Color::transparent()))
    None => ()
  }
}

///|
pub impl @p5.Surface for MoUISurface with fn draw_image(
  self,
  image,
  x,
  y,
  width,
  height,
  opacity,
  tint,
) {
  let x = finite_or_zero(x)
  let y = finite_or_zero(y)
  let width = finite_or_zero(width).max(0.0)
  let height = finite_or_zero(height).max(0.0)
  if width <= 0.0 || height <= 0.0 || image.width() <= 0 || image.height() <= 0 {
    return
  }
  let source_image = match tint {
    None => image
    Some(color) => {
      let rgba = @p5.Rgba::new(
        (clamp_unit(color.r) * 255.0 + 0.5).to_int(),
        (clamp_unit(color.g) * 255.0 + 0.5).to_int(),
        (clamp_unit(color.b) * 255.0 + 0.5).to_int(),
        a=(clamp_unit(color.a) * 255.0 + 0.5).to_int(),
      )
      image.tinted(rgba)
    }
  }
  let pixels = source_image.to_rgba().to_fixedarray()
  match
    @core.RgbaBuffer::from_rgba(
      width=source_image.width(),
      height=source_image.height(),
      pixels~,
    ) {
    None => self.add_diagnostic("image_buffer_rejected")
    Some(buffer) => {
      let encoded = @base64.encode(buffer.to_png_bytes()[:])
      let source = "data:image/png;base64," + encoded
      let frame = sanitize_rect(x, y, width, height)
      let opacity = clamp_unit(opacity)
      self.emit_paint(fn(ctx) {
        ctx.commands.push(
          @core.DrawImage(
            @core.ImageRun::new(
              source,
              frame,
              opacity~,
              fit=@core.ImageFit::Stretch,
            ),
          ),
        )
      })
      self.add_diagnostic("image_source_async_loading")
    }
  }
}

///|
pub impl @p5.Surface for MoUISurface with fn clip_path(self, path) {
  self.add_diagnostic("clip_path_web_bounds_only")
  let (min_x, min_y, width, height) = path.bounds()
  let local_rect = @core.Rect::new(
    x=min_x,
    y=min_y,
    width=finite_or_zero(width).max(0.0),
    height=finite_or_zero(height).max(0.0),
  )
  let clipped = transform_rect(self.matrix, local_rect)
  match self.ctx {
    Some(ctx) => ctx.commands.push(@core.PushClip(clipped))
    None => ()
  }
  self.clip_depth = self.clip_depth + 1
}

///|
pub impl @p5.Surface for MoUISurface with fn clip_end(self) {
  if self.clip_depth > 0 {
    match self.ctx {
      Some(ctx) => ctx.commands.push(@core.PopClip)
      None => ()
    }
    self.clip_depth = self.clip_depth - 1
  }
}

///|
fn text_align(align : @p5.HAlign) -> @core.TextAlign {
  match align {
    Left => @core.TextAlign::TextStart
    HCenter => @core.TextAlign::TextCenter
    Right => @core.TextAlign::TextEnd
  }
}

///|
pub impl @p5.Surface for MoUISurface with fn fill_text(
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
  let metrics = self.resolved_metrics(font)
  let text_width = self.measure_text_width(text, font)
  let x = finite_or_zero(x)
  let y = finite_or_zero(y)
  let frame_x = match align_h {
    Left => x
    HCenter => x - text_width / 2.0
    Right => x - text_width
  }
  let baseline_target = match align_v {
    Baseline => y
    Top => y + metrics.ascent
    VCenter => y - metrics.height / 2.0 + metrics.ascent
    Bottom => y - metrics.height + metrics.ascent
  }
  let offset = baseline_offset(metrics, font)
  let frame = @core.Rect::new(
    x=finite_or_zero(frame_x),
    y=finite_or_zero(baseline_target - offset),
    width=text_width,
    height=metrics.height,
  )
  let stroke_color = match stroke {
    Some(value) => {
      self.add_diagnostic("text_stroke_ignored_by_moui_web")
      Some(core_color(value))
    }
    None => None
  }
  let stroke_width = finite_or_zero(stroke_width).max(0.0)
  self.emit_paint(fn(ctx) {
    ctx.commands.push(
      @core.DrawText(
        @core.TextRun::new(
          text~,
          frame~,
          font=core_font(font),
          color=core_color(color),
          align=text_align(align_h),
          stroke_color~,
          stroke_width~,
        ),
      ),
    )
  })
}

///|
pub impl @p5.Surface for MoUISurface with fn measure_width(self, text, font) {
  self.measure_text_width(text, font)
}

///|
pub impl @p5.Surface for MoUISurface with fn text_metrics(self, font) {
  self.resolved_metrics(font)
}

///|
pub impl @p5.Surface for MoUISurface with fn set_blend_mode(self, mode) {
  self.blend = mode
  if webgpu_blend_uses_alpha_fallback(mode) {
    self.add_diagnostic("blend_mode_webgpu_alpha_fallback")
  }
}

///|
pub impl @p5.Surface for MoUISurface with fn set_smoothing(self, enabled) {
  self.smoothing = enabled
  self.add_diagnostic("smoothing_unsupported_by_moui_draw_commands")
}
