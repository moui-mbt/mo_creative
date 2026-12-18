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
}
