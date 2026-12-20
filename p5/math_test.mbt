///|
test "angle and interpolation helpers match p5 semantics" {
  assert_true(close(@p5.degrees(@p5.PI), 180.0))
  assert_true(close(@p5.radians(180.0), @p5.PI))
  assert_true(close(@p5.lerp(10.0, 20.0, 0.25), 12.5))
  assert_true(close(@p5.map(5.0, 0.0, 10.0, 0.0, 100.0), 50.0))
  assert_true(close(@p5.map(50.0, 0.0, 100.0, 0.0, 10.0), 5.0))
  assert_true(close(@p5.norm(33.0, 11.0, 55.0), 0.5))
  assert_true(close(@p5.constrain(-2.0, 0.0, 1.0), 0.0))
  assert_true(close(@p5.constrain(2.0, 0.0, 1.0), 1.0))
}

///|
test "map can clamp to either a rising or falling output range" {
  assert_true(
    close(@p5.map(-20.0, 0.0, 10.0, 0.0, 100.0, within_bounds=true), 0.0),
  )
  assert_true(
    close(@p5.map(20.0, 0.0, 10.0, 0.0, 100.0, within_bounds=true), 100.0),
  )
  assert_true(
    close(@p5.map(-20.0, 0.0, 10.0, 100.0, 0.0, within_bounds=true), 100.0),
  )
  assert_true(
    close(@p5.map(20.0, 0.0, 10.0, 100.0, 0.0, within_bounds=true), 0.0),
  )
}

///|
test "distance, magnitude, squares, and fractional parts are numeric" {
  assert_true(close(@p5.dist(0.0, 0.0, 3.0, 4.0), 5.0))
  assert_true(close(@p5.dist3(0.0, 0.0, 0.0, 2.0, 3.0, 6.0), 7.0))
  assert_true(close(@p5.mag(3.0, 4.0), 5.0))
  assert_true(close(@p5.sq(7.0), 49.0))
  assert_true(close(@p5.fract(-1.25), 0.75))
  assert_true(close(@p5.fract(3.25), 0.25))
}

///|
test "dist3 stays finite for extreme and non-finite coordinates" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let max = 1.7976931348623157e308
  let diagonal = @p5.dist3(-max, -max, -max, max, max, max)
  assert_true(diagonal.is_finite())
  assert_true(diagonal > 0.0)
  assert_true(diagonal <= max)
  let invalid = @p5.dist3(nan, 0.0, 0.0, 0.0, 0.0, 0.0)
  assert_true(invalid.is_finite())
  let infinite = @p5.dist3(infinity, 0.0, 0.0, 0.0, 0.0, 0.0)
  assert_true(infinite.is_finite())
  let same_infinite = @p5.dist3(
    infinity, infinity, infinity, infinity, infinity, infinity,
  )
  assert_true(same_infinite.is_finite())
}

///|
test "rounding follows JavaScript tie and decimal behavior" {
  assert_true(close(@p5.js_round(0.5), 1.0))
  assert_true(close(@p5.js_round(-0.5), 0.0))
  assert_true(close(@p5.js_round(-1.5), -1.0))
  assert_true(close(@p5.round(1.23456, decimals=2), 1.23))
  assert_true(close(@p5.round(1.235, decimals=2), 1.24))
}

///|
test "round stays finite for overflow and extreme decimal counts" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let max = 1.7976931348623157e308
  assert_eq(@p5.round(max, decimals=3), max)
  assert_eq(@p5.round(-max, decimals=3), -max)
  assert_eq(@p5.round(1.23456, decimals=400), 1.23456)
  assert_eq(@p5.round(1.23456, decimals=-400), 1.23456)
  assert_eq(@p5.round(max, decimals=400), max)
  assert_eq(@p5.round(max, decimals=-400), max)
  assert_true(@p5.round(nan, decimals=2).is_nan())
  assert_true(@p5.round(infinity, decimals=2).is_inf())
}

///|
test "matrix translation, scaling, rotation, and composition" {
  let translated = @p5.Matrix::translation(10.0, 20.0)
  let (tx, ty) = translated.transform_point(1.0, 2.0)
  assert_true(close(tx, 11.0))
  assert_true(close(ty, 22.0))
  let scaled = @p5.Matrix::scaling(2.0, 4.0)
  let (sx, sy) = scaled.transform_point(3.0, 2.0)
  assert_true(close(sx, 6.0))
  assert_true(close(sy, 8.0))
  let rotated = @p5.Matrix::rotation(@p5.HALF_PI)
  let (rx, ry) = rotated.transform_point(1.0, 0.0)
  assert_true(close(rx, 0.0))
  assert_true(close(ry, 1.0))
  let composed = translated.compose(rotated)
  let (cx, cy) = composed.transform_point(1.0, 0.0)
  assert_true(close(cx, 10.0))
  assert_true(close(cy, 21.0))
}

///|
test "matrix inverse reverses transforms and handles singular matrices" {
  let matrix = @p5.Matrix::translation(12.0, -7.0).compose(
    @p5.Matrix::rotation(0.4),
  )
  let inverse = matrix.inverse()
  let (x, y) = matrix.transform_point(3.5, -2.0)
  let (ix, iy) = inverse.transform_point(x, y)
  assert_true(close(ix, 3.5))
  assert_true(close(iy, -2.0))
  let singular : @p5.Matrix = {
    a: 1.0,
    b: 0.0,
    c: 2.0,
    d: 0.0,
    tx: 5.0,
    ty: 6.0,
  }
  assert_true(singular.inverse().is_identity())
}

///|
test "matrix scale factor, shear, and identity are observable" {
  let scaled = @p5.Matrix::scaling(3.0, 5.0)
  assert_true(close(scaled.scale_factor(), 4.0))
  let sheared = @p5.Matrix::shear(2.0, 3.0)
  let (x, y) = sheared.transform_point(1.0, 2.0)
  assert_true(close(x, 5.0))
  assert_true(close(y, 5.0))
  assert_true(@p5.Matrix::identity().is_identity())
  assert_false(scaled.is_identity())
}

///|
test "seeded random sequences repeat and ranges remain bounded" {
  let left = @p5.Random::new(0xB11B)
  let right = @p5.Random::new(0xB11B)
  let other = @p5.Random::new(99.0)
  let mut saw_difference = false
  for _ in 0..<32 {
    let a = left.next()
    let b = right.next()
    let c = other.next()
    assert_true(close(a, b))
    if (a - c).abs() > 1.0e-12 {
      saw_difference = true
    }
    assert_true(a >= 0.0 && a < 1.0)
  }
  assert_true(saw_difference)
  let ranged = @p5.Random::new(7.0)
  for _ in 0..<32 {
    let value = ranged.range(10.0, -5.0)
    assert_true(value >= -5.0 && value <= 10.0)
  }
  let choices = ["a", "b", "c"]
  let picked = @p5.Random::new(3.0).choice(choices)
  assert_true(choices.contains(picked))
}

///|
test "gaussian samples are finite and repeat under the same seed" {
  let left = @p5.Random::new(0xCAFE)
  let right = @p5.Random::new(0xCAFE)
  let mut sum = 0.0
  for _ in 0..<200 {
    let a = left.gaussian(mean=10.0, sd=2.0)
    let b = right.gaussian(mean=10.0, sd=2.0)
    assert_true(close(a, b))
    assert_false(a.is_nan())
    assert_false(a.is_inf())
    sum = sum + a
  }
  let mean = sum / 200.0
  assert_true(mean > 9.0 && mean < 11.0)
}

///|
test "random guards non-finite range and gaussian inputs" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let rng = @p5.Random::new(7.0)
  assert_eq(rng.range(nan, 10.0), 0.0)
  assert_eq(rng.range(0.0, infinity), 0.0)
  assert_eq(rng.range(-1.0e308, 1.0e308), -1.0e308)
  assert_eq(rng.range(10.0, 10.0), 10.0)
  for _ in 0..<32 {
    let value = rng.range(-4.0, 9.0)
    assert_true(value.is_finite())
    assert_true(value >= -4.0 && value <= 9.0)
  }
  let left = @p5.Random::new(0xCAFE)
  let right = @p5.Random::new(0xCAFE)
  for _ in 0..<16 {
    let sanitized = left.gaussian(mean=nan, sd=infinity)
    let baseline = right.gaussian()
    assert_true(close(sanitized, baseline))
    assert_true(sanitized.is_finite())
  }
  let overflow = @p5.Random::new(0xCAFE)
  assert_true(overflow.gaussian(mean=0.0, sd=1.0e308).is_finite())
}

///|
test "perlin noise is seeded, bounded, and responds to detail" {
  let left = @p5.Noise::new(0xB11B)
  let right = @p5.Noise::new(0xB11B)
  let other = @p5.Noise::new(99.0)
  let mut differs = false
  for index in 0..<24 {
    let x = index.to_double() * 0.37
    let a = left.noise(x, y=0.5, z=1.25)
    let b = right.noise(x, y=0.5, z=1.25)
    let c = other.noise(x, y=0.5, z=1.25)
    assert_true(close(a, b))
    assert_true(a >= 0.0 && a <= 1.0)
    if (a - c).abs() > 1.0e-9 {
      differs = true
    }
  }
  assert_true(differs)
  let detail = @p5.Noise::new(0xB11B)
  detail.detail(1)
  let base = @p5.Noise::new(0xB11B)
  base.detail(5, falloff=0.35)
  assert_true(
    (detail.noise(1.2, y=2.3) - base.noise(1.2, y=2.3)).abs() > 1.0e-9,
  )
}

///|
test "noise guards non-finite coordinates, falloff, and octave count" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let plain = @p5.Noise::new(0xB11B)
  let invalid = plain.noise(nan, y=infinity, z=-infinity)
  let origin = plain.noise(0.0, y=0.0, z=0.0)
  assert_eq(invalid, origin)
  assert_true(invalid.is_finite())
  assert_true(invalid >= 0.0 && invalid <= 1.0)

  let ignored = @p5.Noise::new(0xB11B)
  ignored.detail(4, falloff=infinity)
  let baseline = @p5.Noise::new(0xB11B)
  assert_eq(ignored.noise(1.2, y=2.3), baseline.noise(1.2, y=2.3))

  let capped = @p5.Noise::new(0xB11B)
  capped.detail(1_000_000)
  let sixteen = @p5.Noise::new(0xB11B)
  sixteen.detail(16)
  assert_eq(capped.noise(1.2, y=2.3), sixteen.noise(1.2, y=2.3))

  let steep = @p5.Noise::new(0xB11B)
  steep.detail(16, falloff=1.0e308)
  assert_true(steep.noise(1.2, y=2.3).is_finite())
}

///|
test "vector arithmetic mutates in place and preserves zero division" {
  let vector = @p5.Vector::new(x=3.0, y=4.0)
  vector.add(@p5.Vector::new(x=2.0, y=-1.0))
  assert_true(close(vector.x, 5.0))
  assert_true(close(vector.y, 3.0))
  vector.sub(@p5.Vector::new(x=1.0, y=1.0))
  assert_true(close(vector.x, 4.0))
  assert_true(close(vector.y, 2.0))
  vector.mult(2.0)
  assert_true(close(vector.mag(), 2.0 * @p5.mag(4.0, 2.0)))
  vector.div(0.0)
  assert_true(close(vector.x, 8.0))
  vector.div(2.0)
  assert_true(close(vector.x, 4.0))
}

///|
test "vector normalize, limit, rotate, lerp, and angles" {
  let vector = @p5.Vector::new(x=3.0, y=4.0)
  vector.normalize()
  assert_true(close(vector.mag(), 1.0))
  vector.set_mag(10.0)
  assert_true(close(vector.mag(), 10.0))
  vector.limit(3.0)
  assert_true(close(vector.mag(), 3.0))
  let rotated = @p5.Vector::new(x=1.0, y=0.0)
  rotated.rotate(@p5.HALF_PI)
  assert_true(close(rotated.x, 0.0))
  assert_true(close(rotated.y, 1.0))
  let left = @p5.Vector::new(x=1.0, y=0.0)
  let right = @p5.Vector::new(x=0.0, y=1.0)
  assert_true(close(left.dot(right), 0.0))
  assert_true(close(left.angle_between(right), @p5.HALF_PI))
  let lerped = @p5.Vector::new(x=0.0, y=0.0)
  lerped.lerp(@p5.Vector::new(x=10.0, y=20.0), 0.5)
  assert_true(close(lerped.x, 5.0))
  assert_true(close(lerped.y, 10.0))
}

///|
test "vector cross, distance, heading, and array conversion" {
  let x = @p5.Vector::new(x=1.0, y=0.0, z=0.0)
  let y = @p5.Vector::new(x=0.0, y=1.0, z=0.0)
  let z = x.cross(y)
  assert_true(close(z.z, 1.0))
  assert_true(close(x.dist(y), @p5.mag(1.0, 1.0)))
  assert_true(close(x.heading(), 0.0))
  let values = x.array()
  assert_eq(values.length(), 3)
  assert_true(close(values[0], 1.0))
}

///|
test "matrix constructors normalize non-finite transforms" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let translated = @p5.Matrix::translation(nan, infinity)
  let (tx, ty) = translated.transform_point(1.0, 2.0)
  assert_true(close(tx, 1.0))
  assert_true(close(ty, 2.0))
  let scaled = @p5.Matrix::scaling(infinity, nan)
  let (sx, sy) = scaled.transform_point(3.0, 4.0)
  assert_true(close(sx, 3.0))
  assert_true(close(sy, 4.0))
  assert_true(@p5.Matrix::rotation(infinity).is_identity())
  assert_true(@p5.Matrix::rotation(nan).is_identity())
  assert_true(@p5.Matrix::shear(nan, infinity).is_identity())
}

///|
test "matrix operations stay finite for invalid fields and overflow" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let raw : @p5.Matrix = {
    a: nan,
    b: infinity,
    c: -infinity,
    d: nan,
    tx: infinity,
    ty: nan,
  }
  let (rx, ry) = raw.transform_point(1.0, 2.0)
  assert_true(rx.is_finite() && ry.is_finite())
  assert_true(raw.inverse().is_identity())
  assert_true(raw.scale_factor().is_finite())
  let raw_composed = raw.compose(@p5.Matrix::identity())
  assert_true(raw_composed.a.is_finite())
  assert_true(raw_composed.b.is_finite())
  assert_true(raw_composed.c.is_finite())
  assert_true(raw_composed.d.is_finite())
  assert_true(raw_composed.tx.is_finite())
  assert_true(raw_composed.ty.is_finite())

  let overflowed = @p5.Matrix::scaling(1.0e308, 2.0).compose(
    @p5.Matrix::scaling(1.0e308, 2.0),
  )
  assert_true(overflowed.is_identity())
  let inverse_overflow : @p5.Matrix = {
    a: 2.0e-12,
    b: 0.0,
    c: 0.0,
    d: 1.0,
    tx: 1.0e308,
    ty: 0.0,
  }
  assert_true(inverse_overflow.inverse().is_identity())
  let (overflow_x, overflow_y) = @p5.Matrix::translation(1.0e308, 0.0).transform_point(
    1.0e308, 0.0,
  )
  assert_eq(overflow_x, 0.0)
  assert_eq(overflow_y, 0.0)
  let (point_x, point_y) = @p5.Matrix::translation(5.0, 6.0).transform_point(
    nan, infinity,
  )
  assert_true(close(point_x, 5.0))
  assert_true(close(point_y, 6.0))
  let huge_scale : @p5.Matrix = {
    a: 1.5e308,
    b: 1.5e308,
    c: 1.5e308,
    d: 1.5e308,
    tx: 0.0,
    ty: 0.0,
  }
  let factor = huge_scale.scale_factor()
  assert_true(factor.is_finite())
  assert_true(factor > 0.0)
}

///|
test "vector constructors and scalar operations normalize invalid inputs" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let vector = @p5.Vector::new(x=nan, y=infinity, z=-infinity)
  assert_eq(vector.x, 0.0)
  assert_eq(vector.y, 0.0)
  assert_eq(vector.z, 0.0)
  assert_eq(vector.mag(), 0.0)
  vector.set(nan, 4.0, z=infinity)
  assert_eq(vector.x, 0.0)
  assert_eq(vector.y, 4.0)
  assert_eq(vector.z, 0.0)

  vector.set_mag(10.0)
  assert_true(close(vector.mag(), 10.0))
  vector.set_mag(nan)
  assert_true(close(vector.mag(), 10.0))
  vector.mult(infinity)
  assert_true(close(vector.mag(), 10.0))
  vector.div(nan)
  assert_true(close(vector.mag(), 10.0))
  vector.rotate(nan)
  assert_true(close(vector.mag(), 10.0))
  vector.limit(infinity)
  assert_true(close(vector.mag(), 10.0))
  vector.limit(nan)
  assert_true(close(vector.mag(), 10.0))
  vector.lerp(@p5.Vector::new(x=100.0, y=100.0, z=100.0), nan)
  assert_true(close(vector.mag(), 10.0))

  let huge = @p5.Vector::new(x=1.0e308, y=2.0, z=0.0)
  huge.add(@p5.Vector::new(x=1.0e308, y=3.0, z=0.0))
  assert_true(close(huge.x, 1.0e308))
  assert_true(close(huge.y, 5.0))
  huge.sub(@p5.Vector::new(x=-1.0e308, y=0.0, z=0.0))
  assert_true(close(huge.x, 1.0e308))
  assert_true(close(huge.y, 5.0))
  huge.mult(2.0)
  assert_true(close(huge.x, 1.0e308))
  assert_true(close(huge.y, 10.0))
  huge.div(1.0e-308)
  assert_true(huge.x.is_finite())
  assert_true(huge.y.is_finite())
  assert_true(huge.z.is_finite())
}

///|
test "vector geometry stays finite for invalid components, huge scales, and invalid angles" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let invalid = @p5.Vector::new(x=1.0, y=2.0, z=3.0)
  invalid.set(nan, infinity, z=-infinity)
  assert_eq(invalid.mag(), 0.0)
  assert_true(invalid.mag_sq().is_finite())
  assert_true(invalid.heading().is_finite())
  assert_eq(invalid.angle_between(@p5.Vector::new()), 0.0)
  let copied = invalid.copy()
  assert_eq(copied.x, 0.0)
  assert_eq(copied.y, 0.0)
  assert_eq(copied.z, 0.0)
  let values = invalid.array()
  assert_eq(values[0], 0.0)
  assert_eq(values[1], 0.0)
  assert_eq(values[2], 0.0)
  invalid.rotate(nan)
  assert_eq(invalid.x, 0.0)
  assert_eq(invalid.y, 0.0)
  assert_eq(invalid.z, 0.0)

  let huge = @p5.Vector::new(x=1.0e308, y=1.0e308, z=1.0e308)
  assert_true(huge.mag().is_finite())
  assert_true(huge.mag_sq().is_finite())
  assert_true(huge.dot(huge).is_finite())
  assert_true(huge.dot(huge) > 0.0)
  let opposite = @p5.Vector::new(x=-1.0e308, y=-1.0e308, z=-1.0e308)
  assert_true(huge.dot(opposite).is_finite())
  assert_true(huge.dot(opposite) < 0.0)
  assert_true(huge.dist(opposite).is_finite())
  let angle = huge.angle_between(@p5.Vector::new(x=1.0e308, y=0.0, z=0.0))
  assert_true(angle.is_finite())
  assert_true(angle >= 0.0 && angle <= @p5.PI)
  let cross = huge.cross(@p5.Vector::new(x=1.0e308, y=-1.0e308, z=0.0))
  assert_true(cross.x.is_finite())
  assert_true(cross.y.is_finite())
  assert_true(cross.z.is_finite())

  let extreme = @p5.Vector::new(x=1.5e308, y=1.5e308, z=1.5e308)
  extreme.normalize()
  assert_true(extreme.mag().is_finite())
  assert_true(close(extreme.mag(), 1.0))
  extreme.set_mag(1.0e308)
  assert_true(extreme.mag().is_finite())
  assert_true(extreme.mag() > 0.0)
  let rotated = @p5.Vector::new(x=1.5e308, y=1.5e308, z=0.0)
  rotated.rotate(@p5.QUARTER_PI)
  assert_true(rotated.x.is_finite())
  assert_true(rotated.y.is_finite())
  let lerped = @p5.Vector::new(x=1.0e308, y=0.0, z=0.0)
  lerped.lerp(@p5.Vector::new(x=-1.0e308, y=0.0, z=0.0), 0.5)
  assert_true(lerped.x.is_finite())
  assert_true(lerped.y.is_finite())
  assert_true(lerped.z.is_finite())
  let limited = @p5.Vector::new(x=1.5e308, y=1.5e308, z=0.0)
  limited.limit(2.0)
  assert_true(limited.mag().is_finite())
  assert_true(close(limited.mag(), 2.0))
}
