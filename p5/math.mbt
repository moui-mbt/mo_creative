///|
/// Mathematical constants and helpers shared by the sketch API.
///
/// This package is renderer-neutral: it targets every MoonBit backend and is
/// also usable from a plain `moon test` without a window or GPU.

///|
pub const PI : Double = 3.141592653589793

///|
pub const TAU : Double = 6.283185307179586

///|
pub const TWO_PI : Double = 6.283185307179586

///|
pub const HALF_PI : Double = 1.5707963267948966

///|
pub const QUARTER_PI : Double = 0.7853981633974483

///|
pub const DEG_TO_RAD : Double = 0.017453292519943295

///|
pub const RAD_TO_DEG : Double = 57.29577951308232

///|
pub fn degrees(radians : Double) -> Double {
  radians * RAD_TO_DEG
}

///|
pub fn radians(degrees : Double) -> Double {
  degrees * DEG_TO_RAD
}

///|
pub fn constrain(value : Double, low : Double, high : Double) -> Double {
  value.max(low).min(high)
}

///|
pub fn lerp(start : Double, stop : Double, amount : Double) -> Double {
  start + (stop - start) * amount
}

///|
pub fn map(
  value : Double,
  start1 : Double,
  stop1 : Double,
  start2 : Double,
  stop2 : Double,
  within_bounds~ : Bool = false,
) -> Double {
  let mapped = (value - start1) / (stop1 - start1) * (stop2 - start2) + start2
  if within_bounds {
    if start2 < stop2 {
      constrain(mapped, start2, stop2)
    } else {
      constrain(mapped, stop2, start2)
    }
  } else {
    mapped
  }
}

///|
pub fn norm(value : Double, start : Double, stop : Double) -> Double {
  map(value, start, stop, 0.0, 1.0)
}

///|
pub fn dist(x1 : Double, y1 : Double, x2 : Double, y2 : Double) -> Double {
  @cmath.hypot(x2 - x1, y2 - y1)
}

///|
pub fn dist3(
  x1 : Double,
  y1 : Double,
  z1 : Double,
  x2 : Double,
  y2 : Double,
  z2 : Double,
) -> Double {
  hypot3(x2 - x1, y2 - y1, z2 - z1)
}

///|
pub fn mag(x : Double, y : Double) -> Double {
  @cmath.hypot(x, y)
}

///|
pub fn sq(value : Double) -> Double {
  value * value
}

///|
/// Fractional part with p5/JavaScript semantics (`fract(-1.25) == 0.75`).
pub fn fract(value : Double) -> Double {
  if value.is_nan() || value.is_inf() {
    value
  } else {
    value - value.floor()
  }
}

///|
/// JavaScript `Math.round`: ties go toward positive infinity.
pub fn js_round(value : Double) -> Double {
  (value + 0.5).floor()
}

///|
pub fn round(value : Double, decimals~ : Int32 = 0) -> Double {
  if decimals == 0 {
    return js_round(value)
  }
  if !value.is_finite() {
    return value
  }
  let factor = @cmath.pow(10.0, decimals.to_double())
  if !factor.is_finite() || factor == 0.0 {
    return value
  }
  let scaled = value * factor
  if !scaled.is_finite() {
    return value
  }
  let rounded = js_round(scaled)
  if !rounded.is_finite() {
    return value
  }
  let result = rounded / factor
  if result.is_finite() {
    result
  } else {
    value
  }
}

// ==== 2D affine transforms ====

///|
const MAX_FINITE_DOUBLE : Double = 1.7976931348623157e308

///|
fn finite_or(value : Double, fallback : Double) -> Double {
  if value.is_finite() {
    value
  } else {
    fallback
  }
}

///|
fn finite_or_zero(value : Double) -> Double {
  finite_or(value, 0.0)
}

///|
fn sanitize_matrix(matrix : Matrix) -> Matrix {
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
fn matrix_fields_finite(matrix : Matrix) -> Bool {
  matrix.a.is_finite() &&
  matrix.b.is_finite() &&
  matrix.c.is_finite() &&
  matrix.d.is_finite() &&
  matrix.tx.is_finite() &&
  matrix.ty.is_finite()
}

///|
/// A 2D affine transform in the same layout MoUI's `Transform2D` uses:
/// `x' = a*x + c*y + tx`, `y' = b*x + d*y + ty`.
#derive(Eq)
pub(all) struct Matrix {
  a : Double
  b : Double
  c : Double
  d : Double
  tx : Double
  ty : Double
}

///|
pub fn Matrix::identity() -> Matrix {
  { a: 1.0, b: 0.0, c: 0.0, d: 1.0, tx: 0.0, ty: 0.0, }
}

///|
pub fn Matrix::translation(x : Double, y : Double) -> Matrix {
  {
    a: 1.0,
    b: 0.0,
    c: 0.0,
    d: 1.0,
    tx: finite_or_zero(x),
    ty: finite_or_zero(y),
  }
}

///|
pub fn Matrix::scaling(x : Double, y : Double) -> Matrix {
  {
    a: finite_or(x, 1.0),
    b: 0.0,
    c: 0.0,
    d: finite_or(y, 1.0),
    tx: 0.0,
    ty: 0.0,
  }
}

///|
pub fn Matrix::rotation(angle : Double) -> Matrix {
  let angle = finite_or_zero(angle)
  let c = @cmath.cos(angle)
  let s = @cmath.sin(angle)
  if !c.is_finite() || !s.is_finite() {
    return Matrix::identity()
  }
  { a: c, b: s, c: -s, d: c, tx: 0.0, ty: 0.0, }
}

///|
pub fn Matrix::shear(x : Double, y : Double) -> Matrix {
  {
    a: 1.0,
    b: finite_or_zero(y),
    c: finite_or_zero(x),
    d: 1.0,
    tx: 0.0,
    ty: 0.0,
  }
}

///|
/// `self * other`: apply `other` first, then `self`.
pub fn Matrix::compose(self : Matrix, other : Matrix) -> Matrix {
  let left = sanitize_matrix(self)
  let right = sanitize_matrix(other)
  let composed = {
    a: left.a * right.a + left.c * right.b,
    b: left.b * right.a + left.d * right.b,
    c: left.a * right.c + left.c * right.d,
    d: left.b * right.c + left.d * right.d,
    tx: left.a * right.tx + left.c * right.ty + left.tx,
    ty: left.b * right.tx + left.d * right.ty + left.ty,
  }
  if matrix_fields_finite(composed) {
    composed
  } else {
    Matrix::identity()
  }
}

///|
pub fn Matrix::inverse(self : Matrix) -> Matrix {
  let source = sanitize_matrix(self)
  let det = source.a * source.d - source.b * source.c
  if !det.is_finite() || det.abs() < 1.0e-12 {
    return Matrix::identity()
  }
  let a = source.d / det
  let b = -source.b / det
  let c = -source.c / det
  let d = source.a / det
  let inverse = {
    a,
    b,
    c,
    d,
    tx: -(a * source.tx + c * source.ty),
    ty: -(b * source.tx + d * source.ty),
  }
  if matrix_fields_finite(inverse) {
    inverse
  } else {
    Matrix::identity()
  }
}

///|
pub fn Matrix::transform_point(
  self : Matrix,
  x : Double,
  y : Double,
) -> (Double, Double) {
  let matrix = sanitize_matrix(self)
  let point_x = finite_or_zero(x)
  let point_y = finite_or_zero(y)
  let transformed_x = matrix.a * point_x + matrix.c * point_y + matrix.tx
  let transformed_y = matrix.b * point_x + matrix.d * point_y + matrix.ty
  if transformed_x.is_finite() && transformed_y.is_finite() {
    (transformed_x, transformed_y)
  } else {
    (0.0, 0.0)
  }
}

///|
/// Average scale factor, used for stroke widths and text sizes.
pub fn Matrix::scale_factor(self : Matrix) -> Double {
  let matrix = sanitize_matrix(self)
  let sx = finite_or(@cmath.hypot(matrix.a, matrix.b), MAX_FINITE_DOUBLE)
  let sy = finite_or(@cmath.hypot(matrix.c, matrix.d), MAX_FINITE_DOUBLE)
  let average = (sx + sy) / 2.0
  if average.is_finite() {
    average
  } else {
    finite_or_zero(sx / 2.0 + sy / 2.0)
  }
}

///|
pub fn Matrix::is_identity(self : Matrix) -> Bool {
  self == Matrix::identity()
}

// ==== Deterministic random (p5.js LCG) ====

///|
const LCG_A : UInt32 = 1664525

///|
const LCG_C : UInt32 = 1013904223

///|
const LCG_M : Double = 4294967296.0

///|
pub fn to_uint32(value : Double) -> UInt32 {
  if value.is_nan() || value.is_inf() {
    return 0
  }
  let truncated = value.trunc()
  let modulo = truncated - (truncated / LCG_M).floor() * LCG_M
  modulo.to_uint64().to_uint()
}

///|
/// A seedable pseudo-random generator matching p5.js's `randomSeed` /
/// `random` sequence (Numerical Recipes LCG).
pub struct Random {
  priv mut state : UInt32
  priv mut gaussian_previous : Bool
  priv mut gaussian_y2 : Double
}

///|
pub fn Random::new(seed : Double) -> Random {
  { state: to_uint32(seed), gaussian_previous: false, gaussian_y2: 0.0, }
}

///|
pub fn Random::set_seed(self : Random, seed : Double) -> Unit {
  self.state = to_uint32(seed)
  self.gaussian_previous = false
}

///|
pub fn Random::next(self : Random) -> Double {
  self.state = LCG_A * self.state + LCG_C
  self.state.to_double() / LCG_M
}

///|
pub fn Random::range(self : Random, min : Double, max : Double) -> Double {
  if !min.is_finite() || !max.is_finite() {
    return 0.0
  }
  let (low, high) = if min > max { (max, min) } else { (min, max) }
  let width = high - low
  if !width.is_finite() {
    return low
  }
  let value = self.next() * width + low
  if value.is_finite() {
    value
  } else {
    low
  }
}

///|
pub fn[T] Random::choice(self : Random, choices : ArrayView[T]) -> T {
  let index = (self.next() * choices.length().to_double()).floor().to_int()
  choices[index]
}

///|
/// Marsaglia polar method, as in p5.js `randomGaussian`.
pub fn Random::gaussian(
  self : Random,
  mean~ : Double = 0.0,
  sd~ : Double = 1.0,
) -> Double {
  let mean = if mean.is_finite() { mean } else { 0.0 }
  let sd = if sd.is_finite() { sd } else { 1.0 }
  let value = if self.gaussian_previous {
    self.gaussian_previous = false
    self.gaussian_y2
  } else {
    let (x1, x2, w) = for ;; {
      let x1 = self.next() * 2.0 - 1.0
      let x2 = self.next() * 2.0 - 1.0
      let w = x1 * x1 + x2 * x2
      if w < 1.0 && w > 0.0 {
        break (x1, x2, w)
      }
    }
    let scale = (-2.0 * @cmath.ln(w) / w).sqrt()
    self.gaussian_y2 = x2 * scale
    self.gaussian_previous = true
    x1 * scale
  }
  let sample = value * sd + mean
  if sample.is_finite() {
    sample
  } else {
    mean
  }
}

// ==== Perlin noise (p5.js octave lattice) ====

///|
const PERLIN_YWRAPB : Int32 = 4

///|
const PERLIN_YWRAP : Int32 = 16

///|
const PERLIN_ZWRAPB : Int32 = 8

///|
const PERLIN_ZWRAP : Int32 = 256

///|
const PERLIN_SIZE : Int32 = 4095

///|
const NOISE_MAX_OCTAVES : Int32 = 16

///|
/// A Perlin noise generator matching p5.js's `noise`, `noiseSeed`, and
/// `noiseDetail`.
pub struct Noise {
  priv perlin : FixedArray[Double]
  priv mut octaves : Int32
  priv mut amp_falloff : Double
}

///|
pub fn Noise::new(seed : Double) -> Noise {
  let noise = {
    perlin: FixedArray::make(PERLIN_SIZE + 1, 0.0),
    octaves: 4,
    amp_falloff: 0.5,
  }
  noise.set_seed(seed)
  noise
}

///|
pub fn Noise::set_seed(self : Noise, seed : Double) -> Unit {
  let rng = Random::new(seed)
  for index in 0..<=PERLIN_SIZE {
    self.perlin[index] = rng.next()
  }
}

///|
pub fn Noise::detail(
  self : Noise,
  octaves : Int32,
  falloff~ : Double = 0.5,
) -> Unit {
  if octaves > 0 {
    self.octaves = octaves.min(NOISE_MAX_OCTAVES)
  }
  if falloff.is_finite() && falloff > 0.0 {
    self.amp_falloff = falloff
  }
}

///|
fn scaled_cosine(value : Double) -> Double {
  0.5 * (1.0 - @cmath.cos(value * PI))
}

///|
pub fn Noise::noise(
  self : Noise,
  x : Double,
  y~ : Double = 0.0,
  z~ : Double = 0.0,
) -> Double {
  let x = if x.is_finite() { x.abs() } else { 0.0 }
  let y = if y.is_finite() { y.abs() } else { 0.0 }
  let z = if z.is_finite() { z.abs() } else { 0.0 }
  let mut xi = x.floor().to_int()
  let mut yi = y.floor().to_int()
  let mut zi = z.floor().to_int()
  let mut xf = x - x.floor()
  let mut yf = y - y.floor()
  let mut zf = z - z.floor()
  let mut result = 0.0
  let mut amplitude = 0.5
  for _ in 0..<self.octaves {
    let mut offset = xi + (yi << PERLIN_YWRAPB) + (zi << PERLIN_ZWRAPB)
    let rx = scaled_cosine(xf)
    let ry = scaled_cosine(yf)
    let mut n1 = self.perlin[offset & PERLIN_SIZE]
    n1 = n1 + rx * (self.perlin[(offset + 1) & PERLIN_SIZE] - n1)
    let mut n2 = self.perlin[(offset + PERLIN_YWRAP) & PERLIN_SIZE]
    n2 = n2 + rx * (self.perlin[(offset + PERLIN_YWRAP + 1) & PERLIN_SIZE] - n2)
    n1 = n1 + ry * (n2 - n1)
    offset = offset + PERLIN_ZWRAP
    n2 = self.perlin[offset & PERLIN_SIZE]
    n2 = n2 + rx * (self.perlin[(offset + 1) & PERLIN_SIZE] - n2)
    let mut n3 = self.perlin[(offset + PERLIN_YWRAP) & PERLIN_SIZE]
    n3 = n3 + rx * (self.perlin[(offset + PERLIN_YWRAP + 1) & PERLIN_SIZE] - n3)
    n2 = n2 + ry * (n3 - n2)
    n1 = n1 + scaled_cosine(zf) * (n2 - n1)
    result = result + n1 * amplitude
    amplitude = amplitude * self.amp_falloff
    if !amplitude.is_finite() || !result.is_finite() {
      break
    }
    xi = xi << 1
    yi = yi << 1
    zi = zi << 1
    xf = xf * 2.0
    yf = yf * 2.0
    zf = zf * 2.0
    if xf >= 1.0 {
      xi = xi + 1
      xf = xf - 1.0
    }
    if yf >= 1.0 {
      yi = yi + 1
      yf = yf - 1.0
    }
    if zf >= 1.0 {
      zi = zi + 1
      zf = zf - 1.0
    }
  }
  if result.is_finite() {
    result
  } else {
    0.0
  }
}

// ==== Vector ====

///|
fn Vector::finite_vector_components(self : Vector) -> (Double, Double, Double) {
  (finite_or_zero(self.x), finite_or_zero(self.y), finite_or_zero(self.z))
}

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
fn safe_add(a : Double, b : Double) -> Double {
  saturate_finite(finite_or_zero(a) + finite_or_zero(b))
}

///|
fn safe_sub(a : Double, b : Double) -> Double {
  saturate_finite(finite_or_zero(a) - finite_or_zero(b))
}

///|
fn safe_mul(a : Double, b : Double) -> Double {
  saturate_finite(finite_or_zero(a) * finite_or_zero(b))
}

///|
fn hypot3(x : Double, y : Double, z : Double) -> Double {
  if x.is_nan() || y.is_nan() || z.is_nan() {
    if x.is_inf() || y.is_inf() || z.is_inf() {
      return MAX_FINITE_DOUBLE
    }
    return 0.0
  }
  let ax = x.abs()
  let ay = y.abs()
  let az = z.abs()
  if !ax.is_finite() || !ay.is_finite() || !az.is_finite() {
    return MAX_FINITE_DOUBLE
  }
  let scale = ax.max(ay).max(az)
  if scale == 0.0 {
    return 0.0
  }
  let sx = ax / scale
  let sy = ay / scale
  let sz = az / scale
  let normalized = (sx * sx + sy * sy + sz * sz).sqrt()
  let length = scale * normalized
  if length.is_finite() {
    length
  } else {
    MAX_FINITE_DOUBLE
  }
}

///|
fn unit_vector_components(
  x : Double,
  y : Double,
  z : Double,
) -> (Double, Double, Double) {
  let scale = x.abs().max(y.abs()).max(z.abs())
  if scale == 0.0 || !scale.is_finite() {
    return (0.0, 0.0, 0.0)
  }
  let sx = x / scale
  let sy = y / scale
  let sz = z / scale
  let norm = (sx * sx + sy * sy + sz * sz).sqrt()
  if norm > 0.0 && norm.is_finite() {
    (
      finite_or_zero(sx / norm),
      finite_or_zero(sy / norm),
      finite_or_zero(sz / norm),
    )
  } else {
    (0.0, 0.0, 0.0)
  }
}

///|
/// p5-style 2D/3D vector. Mutating methods return `Unit`; `copy` returns a
/// new vector.
pub struct Vector {
  mut x : Double
  mut y : Double
  mut z : Double
}

///|
pub fn Vector::new(
  x~ : Double = 0.0,
  y~ : Double = 0.0,
  z~ : Double = 0.0,
) -> Vector {
  { x: finite_or_zero(x), y: finite_or_zero(y), z: finite_or_zero(z), }
}

///|
pub fn Vector::copy(self : Vector) -> Vector {
  let (x, y, z) = self.finite_vector_components()
  { x, y, z, }
}

///|
pub fn Vector::set(
  self : Vector,
  x : Double,
  y : Double,
  z~ : Double = 0.0,
) -> Unit {
  self.x = finite_or_zero(x)
  self.y = finite_or_zero(y)
  self.z = finite_or_zero(z)
}

///|
pub fn Vector::add(self : Vector, other : Vector) -> Unit {
  let (sx, sy, sz) = self.finite_vector_components()
  let (ox, oy, oz) = other.finite_vector_components()
  self.x = finite_or(sx + ox, sx)
  self.y = finite_or(sy + oy, sy)
  self.z = finite_or(sz + oz, sz)
}

///|
pub fn Vector::sub(self : Vector, other : Vector) -> Unit {
  let (sx, sy, sz) = self.finite_vector_components()
  let (ox, oy, oz) = other.finite_vector_components()
  self.x = finite_or(sx - ox, sx)
  self.y = finite_or(sy - oy, sy)
  self.z = finite_or(sz - oz, sz)
}

///|
pub fn Vector::mult(self : Vector, scalar : Double) -> Unit {
  let (sx, sy, sz) = self.finite_vector_components()
  if !scalar.is_finite() {
    self.x = sx
    self.y = sy
    self.z = sz
    return
  }
  self.x = finite_or(sx * scalar, sx)
  self.y = finite_or(sy * scalar, sy)
  self.z = finite_or(sz * scalar, sz)
}

///|
pub fn Vector::div(self : Vector, scalar : Double) -> Unit {
  let (sx, sy, sz) = self.finite_vector_components()
  if scalar == 0.0 || !scalar.is_finite() {
    self.x = sx
    self.y = sy
    self.z = sz
    return
  }
  self.x = finite_or(sx / scalar, sx)
  self.y = finite_or(sy / scalar, sy)
  self.z = finite_or(sz / scalar, sz)
}

///|
pub fn Vector::mag(self : Vector) -> Double {
  let (x, y, z) = self.finite_vector_components()
  hypot3(x, y, z)
}

///|
pub fn Vector::mag_sq(self : Vector) -> Double {
  let (x, y, z) = self.finite_vector_components()
  saturate_finite(x * x + y * y + z * z)
}

///|
pub fn Vector::dot(self : Vector, other : Vector) -> Double {
  let (sx, sy, sz) = self.finite_vector_components()
  let (ox, oy, oz) = other.finite_vector_components()
  saturate_finite(sx * ox + sy * oy + sz * oz)
}

///|
pub fn Vector::cross(self : Vector, other : Vector) -> Vector {
  let (sx, sy, sz) = self.finite_vector_components()
  let (ox, oy, oz) = other.finite_vector_components()
  {
    x: saturate_finite(sy * oz - sz * oy),
    y: saturate_finite(sz * ox - sx * oz),
    z: saturate_finite(sx * oy - sy * ox),
  }
}

///|
pub fn Vector::normalize(self : Vector) -> Unit {
  let (x, y, z) = self.finite_vector_components()
  let (unit_x, unit_y, unit_z) = unit_vector_components(x, y, z)
  self.x = unit_x
  self.y = unit_y
  self.z = unit_z
}

///|
pub fn Vector::set_mag(self : Vector, length : Double) -> Unit {
  let (x, y, z) = self.finite_vector_components()
  self.x = x
  self.y = y
  self.z = z
  if !length.is_finite() {
    return
  }
  self.normalize()
  self.mult(length)
}

///|
pub fn Vector::limit(self : Vector, maximum : Double) -> Unit {
  let (x, y, z) = self.finite_vector_components()
  self.x = x
  self.y = y
  self.z = z
  if !maximum.is_finite() {
    return
  }
  let length = self.mag()
  if length > maximum && length > 0.0 {
    let (unit_x, unit_y, unit_z) = unit_vector_components(x, y, z)
    self.x = finite_or(unit_x * maximum, x)
    self.y = finite_or(unit_y * maximum, y)
    self.z = finite_or(unit_z * maximum, z)
  }
}

///|
pub fn Vector::heading(self : Vector) -> Double {
  let (x, y, _) = self.finite_vector_components()
  finite_or(@cmath.atan2(y, x), 0.0)
}

///|
pub fn Vector::rotate(self : Vector, angle : Double) -> Unit {
  let (x, y, z) = self.finite_vector_components()
  if !angle.is_finite() {
    self.x = x
    self.y = y
    self.z = z
    return
  }
  let c = finite_or(@cmath.cos(angle), 1.0)
  let s = finite_or(@cmath.sin(angle), 0.0)
  let rotated_x = x * c - y * s
  let rotated_y = x * s + y * c
  self.x = finite_or(rotated_x, x)
  self.y = finite_or(rotated_y, y)
  self.z = z
}

///|
pub fn Vector::dist(self : Vector, other : Vector) -> Double {
  let (sx, sy, sz) = self.finite_vector_components()
  let (ox, oy, oz) = other.finite_vector_components()
  hypot3(ox - sx, oy - sy, oz - sz)
}

///|
pub fn Vector::lerp(self : Vector, other : Vector, amount : Double) -> Unit {
  let (sx, sy, sz) = self.finite_vector_components()
  let (ox, oy, oz) = other.finite_vector_components()
  if !amount.is_finite() {
    self.x = sx
    self.y = sy
    self.z = sz
    return
  }
  self.x = finite_or(sx + (ox - sx) * amount, sx)
  self.y = finite_or(sy + (oy - sy) * amount, sy)
  self.z = finite_or(sz + (oz - sz) * amount, sz)
}

///|
pub fn Vector::angle_between(self : Vector, other : Vector) -> Double {
  let (sx, sy, sz) = self.finite_vector_components()
  let (ox, oy, oz) = other.finite_vector_components()
  if (sx == 0.0 && sy == 0.0 && sz == 0.0) ||
    (ox == 0.0 && oy == 0.0 && oz == 0.0) {
    return 0.0
  }
  let (usx, usy, usz) = unit_vector_components(sx, sy, sz)
  let (uox, uoy, uoz) = unit_vector_components(ox, oy, oz)
  let cosine = constrain(usx * uox + usy * uoy + usz * uoz, -1.0, 1.0)
  let angle = @cmath.acos(cosine)
  if angle.is_finite() {
    angle
  } else {
    0.0
  }
}

///|
pub fn Vector::array(self : Vector) -> Array[Double] {
  let (x, y, z) = self.finite_vector_components()
  [x, y, z]
}

///|
pub extend Matrix with Eq::{not_equal, equal}
