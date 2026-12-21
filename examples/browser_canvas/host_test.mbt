///|
test "surface sizing keeps the historical default and clamps explicit sizes" {
  let default = @browser_canvas.BrowserCanvasSurface::new()
  assert_eq(default.width(), 960.0)
  assert_eq(default.height(), 540.0)

  let explicit = @browser_canvas.BrowserCanvasSurface::new_sized(1280.0, 720.0)
  assert_eq(explicit.width(), 1280.0)
  assert_eq(explicit.height(), 720.0)

  let clamped = @browser_canvas.BrowserCanvasSurface::new_sized(100.0, 4000.0)
  assert_eq(clamped.width(), 320.0)
  assert_eq(clamped.height(), 1920.0)

  let lower = @browser_canvas.BrowserCanvasSurface::new_sized(-10.0, 100.0)
  assert_eq(lower.width(), 320.0)
  assert_eq(lower.height(), 240.0)

  let infinity = 1.0e309
  let nan = infinity - infinity
  let non_finite = @browser_canvas.BrowserCanvasSurface::new_sized(
    nan, infinity,
  )
  assert_eq(non_finite.width(), 960.0)
  assert_eq(non_finite.height(), 540.0)

  let partial_width = @browser_canvas.BrowserCanvasSurface::new_sized(
    nan, 901.0,
  )
  assert_eq(partial_width.width(), 960.0)
  assert_eq(partial_width.height(), 901.0)
  let partial_height = @browser_canvas.BrowserCanvasSurface::new_sized(
    1280.0, infinity,
  )
  assert_eq(partial_height.width(), 1280.0)
  assert_eq(partial_height.height(), 540.0)
}
