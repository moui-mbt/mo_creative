///|
/// Renderer-neutral path builder. Every backend receives the same verbs; the
/// MoUI adapter converts them to `DrawCommand::DrawPath`.

///|
#derive(Eq)
pub(all) enum PathCmd {
  MoveTo(Double, Double)
  LineTo(Double, Double)
  QuadTo(Double, Double, Double, Double)
  CubicTo(Double, Double, Double, Double, Double, Double)
  Close
}

///|
pub(all) struct Path {
  commands : Array[PathCmd]
}

///|
/// How `arc` connects its endpoints.
#derive(Eq)
pub(all) enum ArcMode {
  Open
  Chord
  Pie
}

///|
/// The anchor mode used by `rect` and `ellipse`.
#derive(Eq)
pub(all) enum ShapeMode {
  Corner
  Corners
  Center
  Radius
}

///|
pub fn Path::new() -> Path {
  { commands: [], }
}

///|
pub fn Path::commands(self : Path) -> Array[PathCmd] {
  self.commands
}

///|
pub fn Path::copy(self : Path) -> Path {
  { commands: self.commands.copy(), }
}

///|
pub fn Path::move_to(self : Path, x : Double, y : Double) -> Unit {
  self.commands.push(MoveTo(finite_or_zero(x), finite_or_zero(y)))
}

///|
pub fn Path::line_to(self : Path, x : Double, y : Double) -> Unit {
  self.commands.push(LineTo(finite_or_zero(x), finite_or_zero(y)))
}

///|
pub fn Path::quad_to(
  self : Path,
  cx : Double,
  cy : Double,
  x : Double,
  y : Double,
) -> Unit {
  self.commands.push(
    QuadTo(
      finite_or_zero(cx),
      finite_or_zero(cy),
      finite_or_zero(x),
      finite_or_zero(y),
    ),
  )
}

///|
pub fn Path::cubic_to(
  self : Path,
  c1x : Double,
  c1y : Double,
  c2x : Double,
  c2y : Double,
  x : Double,
  y : Double,
) -> Unit {
  self.commands.push(
    CubicTo(
      finite_or_zero(c1x),
      finite_or_zero(c1y),
      finite_or_zero(c2x),
      finite_or_zero(c2y),
      finite_or_zero(x),
      finite_or_zero(y),
    ),
  )
}

///|
pub fn Path::close(self : Path) -> Unit {
  self.commands.push(Close)
}

///|
pub fn Path::is_empty_path(self : Path) -> Bool {
  self.commands.is_empty()
}

///|
pub fn Path::polygon(self : Path, points : ArrayView[(Double, Double)]) -> Unit {
  if points.length() == 0 {
    return
  }
  self.move_to(points[0].0, points[0].1)
  for index in 1..<points.length() {
    self.line_to(points[index].0, points[index].1)
  }
  self.close()
}

///|
fn kappa() -> Double {
  0.5522847498307936
}

///|
/// Appends an axis-aligned ellipse as four cubic segments.
pub fn Path::ellipse_at(
  self : Path,
  cx : Double,
  cy : Double,
  rx : Double,
  ry : Double,
) -> Unit {
  let cx = finite_or_zero(cx)
  let cy = finite_or_zero(cy)
  let rx = finite_or_zero(rx)
  let ry = finite_or_zero(ry)
  let k = kappa()
  let x_plus_rx = safe_add(cx, rx)
  let x_minus_rx = safe_sub(cx, rx)
  let y_plus_ry = safe_add(cy, ry)
  let y_minus_ry = safe_sub(cy, ry)
  let rx_k = safe_mul(rx, k)
  let ry_k = safe_mul(ry, k)
  self.move_to(x_plus_rx, cy)
  self.cubic_to(
    x_plus_rx,
    safe_add(cy, ry_k),
    safe_add(cx, rx_k),
    y_plus_ry,
    cx,
    y_plus_ry,
  )
  self.cubic_to(
    safe_sub(cx, rx_k),
    y_plus_ry,
    x_minus_rx,
    safe_add(cy, ry_k),
    x_minus_rx,
    cy,
  )
  self.cubic_to(
    x_minus_rx,
    safe_sub(cy, ry_k),
    safe_sub(cx, rx_k),
    y_minus_ry,
    cx,
    y_minus_ry,
  )
  self.cubic_to(
    safe_add(cx, rx_k),
    y_minus_ry,
    x_plus_rx,
    safe_sub(cy, ry_k),
    x_plus_rx,
    cy,
  )
  self.close()
}

///|
/// Appends a rectangle in corner coordinates.
pub fn Path::rect_at(
  self : Path,
  x : Double,
  y : Double,
  width : Double,
  height : Double,
) -> Unit {
  let x = finite_or_zero(x)
  let y = finite_or_zero(y)
  let width = finite_or_zero(width)
  let height = finite_or_zero(height)
  let right = safe_add(x, width)
  let bottom = safe_add(y, height)
  self.move_to(x, y)
  self.line_to(right, y)
  self.line_to(right, bottom)
  self.line_to(x, bottom)
  self.close()
}

///|
/// Appends a rectangle with independent corner radii.
pub fn Path::rounded_rect_at(
  self : Path,
  x : Double,
  y : Double,
  width : Double,
  height : Double,
  tl : Double,
  tr : Double,
  br : Double,
  bl : Double,
) -> Unit {
  let x = finite_or_zero(x)
  let y = finite_or_zero(y)
  let width = finite_or_zero(width)
  let height = finite_or_zero(height)
  let tl = finite_or_zero(tl)
  let tr = finite_or_zero(tr)
  let br = finite_or_zero(br)
  let bl = finite_or_zero(bl)
  let maximum = width.min(height) / 2.0
  let tl = constrain(tl, 0.0, maximum)
  let tr = constrain(tr, 0.0, maximum)
  let br = constrain(br, 0.0, maximum)
  let bl = constrain(bl, 0.0, maximum)
  let k = kappa()
  let right = safe_add(x, width)
  let bottom = safe_add(y, height)
  let x_tl = safe_add(x, tl)
  let x_right_minus_tr = safe_sub(right, tr)
  let x_right_minus_br = safe_sub(right, br)
  let x_bl = safe_add(x, bl)
  let y_tl = safe_add(y, tl)
  let y_bottom_minus_br = safe_sub(bottom, br)
  let y_bottom_minus_bl = safe_sub(bottom, bl)
  self.move_to(x_tl, y)
  self.line_to(x_right_minus_tr, y)
  if tr > 0.0 {
    self.cubic_to(
      safe_add(x_right_minus_tr, safe_mul(tr, k)),
      y,
      right,
      safe_sub(y_tl, safe_mul(tr, k)),
      right,
      y_tl,
    )
  }
  self.line_to(right, y_bottom_minus_br)
  if br > 0.0 {
    self.cubic_to(
      right,
      safe_add(y_bottom_minus_br, safe_mul(br, k)),
      safe_add(x_right_minus_br, safe_mul(br, k)),
      bottom,
      x_right_minus_br,
      bottom,
    )
  }
  self.line_to(x_bl, bottom)
  if bl > 0.0 {
    self.cubic_to(
      safe_sub(x_bl, safe_mul(bl, k)),
      bottom,
      x,
      safe_add(y_bottom_minus_bl, safe_mul(bl, k)),
      x,
      y_bottom_minus_bl,
    )
  }
  self.line_to(x, y_tl)
  if tl > 0.0 {
    self.cubic_to(
      x,
      safe_sub(y_tl, safe_mul(tl, k)),
      safe_sub(x_tl, safe_mul(tl, k)),
      y,
      x_tl,
      y,
    )
  }
  self.close()
}

///|
/// Appends an elliptical arc. Angles are radians and increase clockwise on
/// screen (the canvas convention: positive y points down).
pub fn Path::arc_at(
  self : Path,
  cx : Double,
  cy : Double,
  rx : Double,
  ry : Double,
  start_angle : Double,
  stop_angle : Double,
  mode : ArcMode,
) -> Unit {
  let cx = finite_or_zero(cx)
  let cy = finite_or_zero(cy)
  let rx = finite_or_zero(rx)
  let ry = finite_or_zero(ry)
  let start_angle = finite_or_zero(start_angle)
  let stop_angle = finite_or_zero(stop_angle)
  let raw_delta = stop_angle - start_angle
  let mut delta = if raw_delta.is_finite() { raw_delta } else { TAU }
  if delta < 0.0 {
    delta = delta + TAU
  }
  if delta == 0.0 {
    delta = TAU
  }
  delta = delta.min(TAU)
  let segments = (delta / HALF_PI).ceil().to_int().max(1)
  let step = delta / segments.to_double()
  let point = fn(angle : Double) {
    let cos_angle = finite_or(@cmath.cos(angle), 1.0)
    let sin_angle = finite_or(@cmath.sin(angle), 0.0)
    (
      safe_add(cx, safe_mul(rx, cos_angle)),
      safe_add(cy, safe_mul(ry, sin_angle)),
    )
  }
  let start = point(start_angle)
  self.move_to(start.0, start.1)
  let mut angle = start_angle
  for _ in 0..<segments {
    let next_angle = safe_add(angle, step)
    let p0 = point(angle)
    let p1 = point(next_angle)
    let cos_angle = finite_or(@cmath.cos(angle), 1.0)
    let sin_angle = finite_or(@cmath.sin(angle), 0.0)
    let cos_next = finite_or(@cmath.cos(next_angle), 1.0)
    let sin_next = finite_or(@cmath.sin(next_angle), 0.0)
    let tan_step = finite_or(@cmath.tan(step / 4.0), 1.0)
    let k = safe_mul(4.0 / 3.0, tan_step)
    let c1_x = safe_sub(p0.0, safe_mul(safe_mul(rx, sin_angle), k))
    let c1_y = safe_add(p0.1, safe_mul(safe_mul(ry, cos_angle), k))
    let c2_x = safe_add(p1.0, safe_mul(safe_mul(rx, sin_next), k))
    let c2_y = safe_sub(p1.1, safe_mul(safe_mul(ry, cos_next), k))
    self.cubic_to(c1_x, c1_y, c2_x, c2_y, p1.0, p1.1)
    angle = next_angle
  }
  match mode {
    Open => ()
    Chord => self.close()
    Pie => {
      self.line_to(cx, cy)
      self.close()
    }
  }
}

///|
/// Appends a quadratic/cubic Bézier through one segment.
pub fn Path::bezier_at(
  self : Path,
  x1 : Double,
  y1 : Double,
  x2 : Double,
  y2 : Double,
  x3 : Double,
  y3 : Double,
  x4 : Double,
  y4 : Double,
) -> Unit {
  self.move_to(x1, y1)
  self.cubic_to(x2, y2, x3, y3, x4, y4)
}

///|
/// A conservative bounding box used for rectangular clip approximation.
pub fn Path::bounds(self : Path) -> (Double, Double, Double, Double) {
  let mut min_x = 0.0
  let mut min_y = 0.0
  let mut max_x = 0.0
  let mut max_y = 0.0
  let mut has_point = false
  let update = fn(x : Double, y : Double) {
    let x = finite_or_zero(x)
    let y = finite_or_zero(y)
    if !has_point {
      min_x = x
      min_y = y
      max_x = x
      max_y = y
      has_point = true
    } else {
      min_x = min_x.min(x)
      min_y = min_y.min(y)
      max_x = max_x.max(x)
      max_y = max_y.max(y)
    }
  }
  for command in self.commands {
    match command {
      MoveTo(x, y) | LineTo(x, y) => update(x, y)
      QuadTo(cx, cy, x, y) => {
        update(cx, cy)
        update(x, y)
      }
      CubicTo(c1x, c1y, c2x, c2y, x, y) => {
        update(c1x, c1y)
        update(c2x, c2y)
        update(x, y)
      }
      Close => ()
    }
  }
  (min_x, min_y, saturate_finite(max_x - min_x), saturate_finite(max_y - min_y))
}

///|
pub extend PathCmd with Eq::{not_equal, equal}

///|
pub extend ArcMode with Eq::{not_equal, equal}

///|
pub extend ShapeMode with Eq::{not_equal, equal}
