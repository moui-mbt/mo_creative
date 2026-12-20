///|
test "hex colors parse short, alpha, and full forms" {
  let short = @p5.parse_color("#f0a").unwrap()
  assert_true(close(short.red(), 255.0))
  assert_true(close(short.green(), 0.0))
  assert_true(close(short.blue(), 170.0))
  assert_true(close(short.alpha(), 255.0))

  let with_alpha = @p5.parse_color("#abcd").unwrap()
  assert_true(close(with_alpha.red(), 170.0))
  assert_true(close(with_alpha.green(), 187.0))
  assert_true(close(with_alpha.blue(), 204.0))
  assert_true(close(with_alpha.alpha(), 221.0))

  let full = @p5.parse_color("  #1A2B3C  ").unwrap()
  assert_true(close(full.red(), 26.0))
  assert_true(close(full.green(), 43.0))
  assert_true(close(full.blue(), 60.0))

  let full_alpha = @p5.parse_color("#11223344").unwrap()
  assert_true(close(full_alpha.red(), 17.0))
  assert_true(close(full_alpha.green(), 34.0))
  assert_true(close(full_alpha.blue(), 51.0))
  assert_true(close(full_alpha.alpha(), 68.0))
}

///|
test "named colors and invalid color strings are handled explicitly" {
  let red = @p5.parse_color("RED").unwrap()
  assert_true(close(red.red(), 255.0))
  assert_true(close(red.green(), 0.0))
  let transparent = @p5.parse_color("transparent").unwrap()
  assert_true(close(transparent.alpha(), 0.0))
  assert_true(@p5.parse_color("#12") is None)
  assert_true(@p5.parse_color("#xyz") is None)
  assert_true(@p5.parse_color("rebeccapurple") is None)
}

///|
test "color channels, alpha, and argb round trip through normalized storage" {
  let color = @p5.Color::rgb(12.0, 128.0, 250.0, a=64.0)
  assert_true(close(color.red(), 12.0))
  assert_true(close(color.green(), 128.0))
  assert_true(close(color.blue(), 250.0))
  assert_true(close(color.alpha(), 64.0))
  let packed = @p5.Color::from_argb(0x80406080U)
  assert_true(close(packed.alpha(), 128.0))
  assert_true(close(packed.red(), 64.0))
  assert_true(close(packed.green(), 96.0))
  assert_true(close(packed.blue(), 128.0))
  let (r, g, b, a) = packed.to_tuple()
  assert_true(close(r, 64.0 / 255.0))
  assert_true(close(g, 96.0 / 255.0))
  assert_true(close(b, 128.0 / 255.0))
  assert_true(close(a, 128.0 / 255.0))
}

///|
test "color modes convert RGB and HSB values using explicit ranges" {
  let rgb_ranges = @p5.default_color_ranges(@p5.ColorMode::RGB)
  let rgb = @p5.color_from_values(
    [255.0, 128.0, 0.0],
    @p5.ColorMode::RGB,
    rgb_ranges,
  )
  assert_true(close(rgb.red(), 255.0))
  assert_true(close(rgb.green(), 128.0))
  assert_true(close(rgb.blue(), 0.0))

  let hsb_ranges = @p5.default_color_ranges(@p5.ColorMode::HSB)
  let green = @p5.color_from_values(
    [120.0, 100.0, 100.0],
    @p5.ColorMode::HSB,
    hsb_ranges,
  )
  assert_true(close(green.red(), 0.0))
  assert_true(close(green.green(), 255.0))
  assert_true(close(green.blue(), 0.0))

  let half = @p5.color_from_values(
    [1.0, 0.0, 0.0],
    @p5.ColorMode::RGB,
    @p5.ColorRanges::uniform(@p5.ColorMode::RGB, 1.0),
  )
  assert_true(close(half.red(), 255.0))
  assert_true(close(half.green(), 0.0))
}

///|
test "HSB and HSL conversion cover primaries and wraparound" {
  let red = @p5.hsb_to_rgb(0.0, 1.0, 1.0, 1.0)
  assert_true(close(red.red(), 255.0))
  let wrapped = @p5.hsb_to_rgb(360.0, 1.0, 1.0, 1.0)
  assert_true(close(wrapped.red(), 255.0))
  let blue = @p5.hsb_to_rgb(240.0, 1.0, 1.0, 1.0)
  assert_true(close(blue.blue(), 255.0))
  assert_true(close(blue.red(), 0.0))
  let gray = @p5.hsl_to_rgb(120.0, 0.0, 0.5, 1.0)
  assert_true(close(gray.red(), 127.5))
  assert_true(close(gray.green(), 127.5))
  let hsl_red = @p5.hsl_to_rgb(0.0, 1.0, 0.5, 1.0)
  assert_true(close(hsl_red.red(), 255.0))
}

///|
test "hue, saturation, brightness, and lightness report useful components" {
  let color = @p5.Color::rgb(255.0, 0.0, 0.0)
  assert_true(close(color.hue(), 0.0))
  assert_true(close(color.saturation(), 100.0))
  assert_true(close(color.brightness(), 100.0))
  assert_true(close(color.lightness(), 50.0))
  let green = @p5.Color::rgb(0.0, 255.0, 0.0)
  assert_true(close(green.hue(), 120.0))
  let gray = @p5.Color::rgb(128.0, 128.0, 128.0)
  assert_true(close(gray.hue(), 0.0))
  assert_true(close(gray.saturation(), 0.0))
}

///|
test "color lerp clamps amount and interpolates alpha" {
  let black = @p5.Color::rgb(0.0, 0.0, 0.0, a=0.0)
  let white = @p5.Color::rgb(255.0, 255.0, 255.0, a=255.0)
  let middle = black.lerp(white, 0.5)
  assert_true(close(middle.red(), 127.5))
  assert_true(close(middle.alpha(), 127.5))
  let clamped_low = black.lerp(white, -4.0)
  assert_true(close(clamped_low.red(), 0.0))
  let clamped_high = black.lerp(white, 4.0)
  assert_true(close(clamped_high.red(), 255.0))
  let translucent = white.with_alpha(0.25)
  assert_true(close(translucent.alpha(), 63.75))
}

///|
test "raw color fields normalize across accessors, lerp, and color args" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let raw : @p5.Color = { r: nan, g: infinity, b: -infinity, a: nan, }
  assert_true(close(raw.red(), 0.0))
  assert_true(close(raw.green(), 255.0))
  assert_true(close(raw.blue(), 0.0))
  assert_true(close(raw.alpha(), 0.0))
  assert_true(close(raw.hue(), 120.0))
  assert_true(close(raw.saturation(), 100.0))
  assert_true(close(raw.brightness(), 100.0))
  assert_true(close(raw.lightness(), 50.0))
  let (r, g, b, a) = raw.to_tuple()
  assert_true(close(r, 0.0))
  assert_true(close(g, 1.0))
  assert_true(close(b, 0.0))
  assert_true(close(a, 0.0))
  let ranges = @p5.default_color_ranges(@p5.ColorMode::RGB)
  assert_true(
    raw.to_color(@p5.ColorMode::RGB, ranges) ==
    @p5.Color::new(0.0, 1.0, 0.0, 0.0),
  )
  let tinted = raw.with_alpha(0.5)
  assert_true(close(tinted.green(), 255.0))
  assert_true(close(tinted.alpha(), 127.5))
  let left = raw.lerp(@p5.Color::white(), nan)
  assert_true(close(left.green(), 255.0))
  assert_true(close(left.alpha(), 0.0))
  let right = raw.lerp(@p5.Color::black(), infinity)
  assert_true(close(right.green(), 0.0))
  assert_true(close(right.alpha(), 255.0))
}

///|
test "color ranges, tuples, and hue conversions guard invalid inputs" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let ranges = @p5.ColorRanges::new(nan, infinity, -4.0, nan)
  assert_eq(ranges.c0, 0.0)
  assert_eq(ranges.c1, 0.0)
  assert_eq(ranges.c2, 0.0)
  assert_eq(ranges.alpha, 0.0)
  let uniform = @p5.ColorRanges::uniform(@p5.ColorMode::HSB, infinity)
  assert_eq(uniform.c0, 0.0)
  assert_eq(uniform.alpha, 0.0)
  let raw_ranges : @p5.ColorRanges = {
    c0: nan,
    c1: infinity,
    c2: -1.0,
    alpha: nan,
  }
  let raw_rgb = @p5.color_from_values(
    [1.0, 1.0, 1.0, 1.0],
    @p5.ColorMode::RGB,
    raw_ranges,
  )
  assert_true(close(raw_rgb.red(), 0.0))
  assert_true(close(raw_rgb.green(), 0.0))
  assert_true(close(raw_rgb.blue(), 0.0))
  assert_true(close(raw_rgb.alpha(), 0.0))
  let rgb = @p5.color_from_values(
    [nan, infinity, -infinity, nan],
    @p5.ColorMode::RGB,
    @p5.default_color_ranges(@p5.ColorMode::RGB),
  )
  assert_true(close(rgb.red(), 0.0))
  assert_true(close(rgb.green(), 255.0))
  assert_true(close(rgb.blue(), 0.0))
  assert_true(close(rgb.alpha(), 0.0))
  let hsb_ranges = @p5.ColorRanges::new(360.0, 100.0, 100.0, 1.0)
  let red = @p5.color_from_values(
    [nan, 100.0, 100.0, 1.0],
    @p5.ColorMode::HSB,
    hsb_ranges,
  )
  assert_true(close(red.red(), 255.0))
  assert_true(close(red.green(), 0.0))
  assert_true(close(red.blue(), 0.0))
  let blue = @p5.hsb_to_rgb(-120.0, 1.0, 1.0, 1.0)
  assert_true(close(blue.blue(), 255.0))
  assert_true(close(blue.red(), 0.0))
  let invalid_hsb = @p5.hsb_to_rgb(nan, nan, infinity, -infinity)
  assert_true(close(invalid_hsb.red(), 255.0))
  assert_true(close(invalid_hsb.green(), 255.0))
  assert_true(close(invalid_hsb.blue(), 255.0))
  assert_true(close(invalid_hsb.alpha(), 0.0))
  assert_true(invalid_hsb.hue().is_finite())
  let invalid_hsl = @p5.hsl_to_rgb(infinity, 1.0, 0.5, nan)
  assert_true(close(invalid_hsl.red(), 255.0))
  assert_true(close(invalid_hsl.green(), 0.0))
  assert_true(close(invalid_hsl.blue(), 0.0))
  assert_true(close(invalid_hsl.alpha(), 0.0))
  assert_true(invalid_hsl.saturation().is_finite())
}
