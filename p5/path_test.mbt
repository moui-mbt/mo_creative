///|
fn close_bounds(
  actual : (Double, Double, Double, Double),
  expected : (Double, Double, Double, Double),
) -> Bool {
  close(actual.0, expected.0) &&
  close(actual.1, expected.1) &&
  close(actual.2, expected.2) &&
  close(actual.3, expected.3)
}

///|
test "path builders emit the expected drawing commands" {
  let path = @p5.Path::new()
  assert_true(path.is_empty_path())
  path.move_to(1.0, 2.0)
  path.line_to(3.0, 4.0)
  path.quad_to(5.0, 6.0, 7.0, 8.0)
  path.cubic_to(9.0, 10.0, 11.0, 12.0, 13.0, 14.0)
  path.close()
  let commands = path.commands()
  assert_eq(commands.length(), 5)
  assert_true(commands[0] == @p5.MoveTo(1.0, 2.0))
  assert_true(commands[1] == @p5.LineTo(3.0, 4.0))
  assert_true(commands[2] == @p5.QuadTo(5.0, 6.0, 7.0, 8.0))
  assert_true(commands[3] == @p5.CubicTo(9.0, 10.0, 11.0, 12.0, 13.0, 14.0))
  assert_true(commands[4] == @p5.Close)
}

///|
test "path copies do not share their command lists" {
  let path = @p5.Path::new()
  path.move_to(0.0, 0.0)
  let copy = path.copy()
  path.line_to(10.0, 10.0)
  assert_eq(copy.commands().length(), 1)
  assert_eq(path.commands().length(), 2)
}

///|
test "polygon and rectangle builders close valid contours" {
  let polygon = @p5.Path::new()
  polygon.polygon([(1.0, 2.0), (3.0, 4.0), (5.0, 6.0)])
  let polygon_commands = polygon.commands()
  assert_eq(polygon_commands.length(), 4)
  assert_true(polygon_commands[0] == @p5.MoveTo(1.0, 2.0))
  assert_true(polygon_commands[1] == @p5.LineTo(3.0, 4.0))
  assert_true(polygon_commands[2] == @p5.LineTo(5.0, 6.0))
  assert_true(polygon_commands[3] == @p5.Close)
  let empty = @p5.Path::new()
  empty.polygon([])
  assert_true(empty.is_empty_path())
  let rectangle = @p5.Path::new()
  rectangle.rect_at(10.0, 20.0, 30.0, 40.0)
  let rect_commands = rectangle.commands()
  assert_eq(rect_commands.length(), 5)
  assert_true(rect_commands[0] == @p5.MoveTo(10.0, 20.0))
  assert_true(rect_commands[1] == @p5.LineTo(40.0, 20.0))
  assert_true(rect_commands[2] == @p5.LineTo(40.0, 60.0))
  assert_true(rect_commands[3] == @p5.LineTo(10.0, 60.0))
  assert_true(rect_commands[4] == @p5.Close)
}

///|
test "path bounds include control points and negative coordinates" {
  let path = @p5.Path::new()
  path.move_to(-4.0, 2.0)
  path.quad_to(-10.0, 8.0, 3.0, -6.0)
  path.cubic_to(0.0, 20.0, 12.0, 1.0, 5.0, 5.0)
  path.close()
  assert_true(close_bounds(path.bounds(), (-10.0, -6.0, 22.0, 26.0)))
  let empty = @p5.Path::new()
  assert_true(close_bounds(empty.bounds(), (0.0, 0.0, 0.0, 0.0)))
}

///|
test "ellipse and rounded rectangle builders stay inside sensible bounds" {
  let ellipse = @p5.Path::new()
  ellipse.ellipse_at(50.0, 60.0, 20.0, 10.0)
  assert_eq(ellipse.commands().length(), 6)
  assert_true(close_bounds(ellipse.bounds(), (30.0, 50.0, 40.0, 20.0)))
  let rounded = @p5.Path::new()
  rounded.rounded_rect_at(0.0, 0.0, 100.0, 80.0, 50.0, 4.0, 4.0, 4.0)
  let (x, y, width, height) = rounded.bounds()
  assert_true(close(x, 0.0))
  assert_true(close(y, 0.0))
  assert_true(close(width, 100.0))
  assert_true(close(height, 80.0))
  assert_true(rounded.commands().length() > 5)
}

///|
test "arc modes produce open, chord, and pie command shapes" {
  let open = @p5.Path::new()
  open.arc_at(0.0, 0.0, 10.0, 10.0, 0.0, @p5.HALF_PI, @p5.ArcMode::Open)
  assert_eq(open.commands().length(), 2)
  assert_true(open.commands()[0] is @p5.MoveTo(_, _))
  let chord = @p5.Path::new()
  chord.arc_at(0.0, 0.0, 10.0, 10.0, 0.0, @p5.HALF_PI, @p5.ArcMode::Chord)
  assert_eq(chord.commands().length(), 3)
  assert_true(chord.commands()[2] == @p5.Close)
  let pie = @p5.Path::new()
  pie.arc_at(0.0, 0.0, 10.0, 10.0, 0.0, @p5.HALF_PI, @p5.ArcMode::Pie)
  assert_eq(pie.commands().length(), 4)
  assert_true(pie.commands()[2] is @p5.LineTo(_, _))
}

///|
test "bezier helper starts at the first point and ends at the fourth" {
  let path = @p5.Path::new()
  path.bezier_at(1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0)
  let commands = path.commands()
  assert_eq(commands.length(), 2)
  assert_true(commands[0] == @p5.MoveTo(1.0, 2.0))
  assert_true(commands[1] == @p5.CubicTo(3.0, 4.0, 5.0, 6.0, 7.0, 8.0))
}
