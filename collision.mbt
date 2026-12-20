///|
/// Axis-aligned rectangle with a top-left origin.
///
/// `Aabb::new` always produces finite, non-negative extents: non-finite
/// coordinates fall back to `0.0`, negative or non-finite widths and heights
/// become `0.0`, and a finite extent whose far edge would overflow is also
/// treated as `0.0` so `right`, `bottom`, and the center helpers stay finite.
/// Geometry methods apply the same normalization to public fields, so invalid
/// field values cannot create reversed bounds. A zero-width or zero-height box
/// has no area and never reports an overlap.
#derive(Eq)
pub(all) struct Aabb {
  x : Double
  y : Double
  width : Double
  height : Double
}

///|
pub fn Aabb::new(
  x : Double,
  y : Double,
  width : Double,
  height : Double,
) -> Aabb {
  let origin_x = finite_coordinate(x)
  let origin_y = finite_coordinate(y)
  {
    x: origin_x,
    y: origin_y,
    width: finite_extent(origin_x, width),
    height: finite_extent(origin_y, height),
  }
}

///|
pub fn Aabb::right(self : Aabb) -> Double {
  let origin_x = finite_coordinate(self.x)
  origin_x + finite_extent(origin_x, self.width)
}

///|
pub fn Aabb::bottom(self : Aabb) -> Double {
  let origin_y = finite_coordinate(self.y)
  origin_y + finite_extent(origin_y, self.height)
}

///|
pub fn Aabb::center_x(self : Aabb) -> Double {
  let origin_x = finite_coordinate(self.x)
  origin_x + finite_extent(origin_x, self.width) / 2.0
}

///|
pub fn Aabb::center_y(self : Aabb) -> Double {
  let origin_y = finite_coordinate(self.y)
  origin_y + finite_extent(origin_y, self.height) / 2.0
}

///|
/// Touching edges do not count as an overlap, so adjacent shapes sharing an
/// edge do not produce false-positive collisions through rounding. A box with
/// zero width or height has no area and never overlaps; invalid field values
/// normalize like `Aabb::new`, so bounds are always finite.
pub fn Aabb::overlaps(self : Aabb, other : Aabb) -> Bool {
  let self_x = finite_coordinate(self.x)
  let self_right = self_x + finite_extent(self_x, self.width)
  let self_y = finite_coordinate(self.y)
  let self_bottom = self_y + finite_extent(self_y, self.height)
  let other_x = finite_coordinate(other.x)
  let other_right = other_x + finite_extent(other_x, other.width)
  let other_y = finite_coordinate(other.y)
  let other_bottom = other_y + finite_extent(other_y, other.height)
  self_x.max(other_x) < self_right.min(other_right) &&
  self_y.max(other_y) < self_bottom.min(other_bottom)
}

///|
/// Circle with finite origin and non-negative finite radius.
///
/// `Circle::new` normalizes non-finite centers to `0.0` and negative or
/// non-finite radii to `0.0`.
#derive(Eq)
pub(all) struct Circle {
  x : Double
  y : Double
  radius : Double
}

///|
pub fn Circle::new(x : Double, y : Double, radius : Double) -> Circle {
  {
    x: finite_coordinate(x),
    y: finite_coordinate(y),
    radius: finite_non_negative(radius),
  }
}

///|
/// True when the circles strictly overlap. A zero-radius circle never
/// overlaps. Fields are normalized when read, and distance uses `@cmath.hypot`
/// so large finite coordinates do not overflow a squared comparison.
pub fn Circle::overlaps(self : Circle, other : Circle) -> Bool {
  let self_x = finite_coordinate(self.x)
  let self_y = finite_coordinate(self.y)
  let self_radius = finite_non_negative(self.radius)
  let other_x = finite_coordinate(other.x)
  let other_y = finite_coordinate(other.y)
  let other_radius = finite_non_negative(other.radius)
  if self_radius == 0.0 || other_radius == 0.0 {
    return false
  }
  @cmath.hypot(self_x - other_x, self_y - other_y) < self_radius + other_radius
}

///|
/// Circle/AABB exact overlap. The closest point on the rectangle to the circle
/// center is used, so corner hits are not falsely accepted. Touching edges do
/// not count; zero-radius circles and zero-extent boxes never overlap; invalid
/// fields normalize like their constructors; and distance uses `@cmath.hypot`.
pub fn Circle::overlaps_aabb(self : Circle, box : Aabb) -> Bool {
  let self_x = finite_coordinate(self.x)
  let self_y = finite_coordinate(self.y)
  let radius = finite_non_negative(self.radius)
  let box_x = finite_coordinate(box.x)
  let box_y = finite_coordinate(box.y)
  let box_width = finite_extent(box_x, box.width)
  let box_height = finite_extent(box_y, box.height)
  if radius == 0.0 || box_width == 0.0 || box_height == 0.0 {
    return false
  }
  let box_right = box_x + box_width
  let box_bottom = box_y + box_height
  let closest_x = self_x.max(box_x).min(box_right)
  let closest_y = self_y.max(box_y).min(box_bottom)
  @cmath.hypot(self_x - closest_x, self_y - closest_y) < radius
}

///|
fn finite_coordinate(value : Double) -> Double {
  if value.is_finite() {
    value
  } else {
    0.0
  }
}

///|
fn finite_non_negative(value : Double) -> Double {
  if value.is_finite() {
    value.max(0.0)
  } else {
    0.0
  }
}

///|
fn finite_extent(origin : Double, extent : Double) -> Double {
  let normalized = finite_non_negative(extent)
  if (origin + normalized).is_finite() {
    normalized
  } else {
    0.0
  }
}

///|
const MAX_FINITE_DOUBLE : Double = 1.7976931348623157e308

///|
fn saturate_finite(value : Double) -> Double {
  if value.is_finite() {
    value
  } else if value.is_nan() {
    0.0
  } else if value > 0.0 {
    MAX_FINITE_DOUBLE
  } else {
    -MAX_FINITE_DOUBLE
  }
}

///|
/// Clamp `value` to `[low, high]`; reversed bounds return the normalized lower
/// bound. Non-finite inputs saturate (`NaN` to `0.0`, infinities to finite
/// double bounds), so the result is always finite.
pub fn clamp(value : Double, low : Double, high : Double) -> Double {
  let normalized_value = saturate_finite(value)
  let normalized_low = saturate_finite(low)
  let normalized_high = saturate_finite(high)
  if normalized_high <= normalized_low {
    normalized_low
  } else {
    normalized_value.max(normalized_low).min(normalized_high)
  }
}

///|
/// Linearly interpolate from `start` to `stop` with the amount clamped to
/// `[0, 1]`. Non-finite endpoints saturate, and weighted interpolation keeps
/// opposite-sign finite extremes finite when `stop - start` overflows.
pub fn lerp(start : Double, stop : Double, amount : Double) -> Double {
  let normalized_start = saturate_finite(start)
  let normalized_stop = saturate_finite(stop)
  let progress = clamp(amount, 0.0, 1.0)
  let direct = normalized_start +
    (normalized_stop - normalized_start) * progress
  if direct.is_finite() {
    direct
  } else {
    saturate_finite(
      normalized_start * (1.0 - progress) + normalized_stop * progress,
    )
  }
}

///|
/// Cubic ease-out over clamped `[0, 1]` progress; non-finite inputs saturate,
/// so out-of-range or invalid values resolve to `0.0` or `1.0`.
pub fn ease_out_cubic(value : Double) -> Double {
  let t = clamp(value, 0.0, 1.0) - 1.0
  1.0 + t * t * t
}

///|
/// Smooth Hermite interpolation between `edge0` and `edge1`. Non-finite inputs
/// saturate; reversed or equal edges return `0.0`, and a wide finite span uses
/// a scaled ratio so it stays finite and accurate.
pub fn smoothstep(edge0 : Double, edge1 : Double, value : Double) -> Double {
  let normalized_edge0 = saturate_finite(edge0)
  let normalized_edge1 = saturate_finite(edge1)
  if normalized_edge1 <= normalized_edge0 {
    return 0.0
  }
  let normalized_value = saturate_finite(value)
  let span = normalized_edge1 - normalized_edge0
  let t = if span.is_finite() {
    let numerator = normalized_value - normalized_edge0
    if numerator.is_finite() {
      clamp(numerator / span, 0.0, 1.0)
    } else if numerator > 0.0 {
      1.0
    } else {
      0.0
    }
  } else {
    let scale = normalized_edge0
      .abs()
      .max(normalized_edge1.abs())
      .max(normalized_value.abs())
    let scaled_edge0 = normalized_edge0 / scale
    let scaled_edge1 = normalized_edge1 / scale
    let scaled_value = normalized_value / scale
    clamp(
      (scaled_value - scaled_edge0) / (scaled_edge1 - scaled_edge0),
      0.0,
      1.0,
    )
  }
  t * t * (3.0 - 2.0 * t)
}
