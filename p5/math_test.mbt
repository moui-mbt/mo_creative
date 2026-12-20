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
test "rounding follows JavaScript tie and decimal behavior" {
  assert_true(close(@p5.js_round(0.5), 1.0))
  assert_true(close(@p5.js_round(-0.5), 0.0))
  assert_true(close(@p5.js_round(-1.5), -1.0))
  assert_true(close(@p5.round(1.23456, decimals=2), 1.23))
  assert_true(close(@p5.round(1.235, decimals=2), 1.24))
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
