///|
/// Shapes demo: pointer trail, HSB orbit, Catmull-Rom ribbon, outlined text,
/// and the two offscreen badges built with `create_image` and
/// `create_graphics`.
priv struct TrailPoint {
  x : Double
  y : Double
  hue : Double
}

///|
priv struct ShapesState {
  trail : Array[TrailPoint]
  mut badge : @p5.Image?
  mut vector_badge : @p5.Sketch?
}

///|
fn ShapesState::new() -> ShapesState {
  { trail: [], badge: None, vector_badge: None, }
}

///|
fn ShapesState::push(
  self : ShapesState,
  x : Double,
  y : Double,
  hue : Double,
) -> Unit {
  self.trail.push({ x, y, hue, })
  while self.trail.length() > 260 {
    ignore(self.trail.remove(0))
  }
}

///|
fn configure_shapes(
  p : @p5.Sketch,
  state : ShapesState,
  width : Double,
  height : Double,
) -> Unit {
  p.setup(p => {
    p.random_seed(7.0)
    p.set_mouse_position(width / 2.0, height / 2.0)
    p.background((9.0, 11.0, 18.0))
    // Offscreen RGBA buffer: create_image -> set -> image().
    let badge = p.create_image(24, 24)
    for py in 0..<24 {
      for px in 0..<24 {
        let on = (px / 6 + py / 6) % 2 == 0
        badge.set(
          px,
          py,
          if on {
            @p5.Rgba::new(90, 210, 255, a=255)
          } else {
            @p5.Rgba::new(28, 48, 78, a=255)
          },
        )
      }
    }
    state.badge = Some(badge)
    // Vector buffer: create_graphics -> circle/rect -> image().
    let mark = p.create_graphics(24, 24)
    mark.no_stroke()
    mark.fill((255.0, 170.0, 60.0))
    mark.circle(12.0, 12.0, 24.0)
    mark.fill((9.0, 11.0, 18.0))
    mark.circle(12.0, 12.0, 12.0)
    state.vector_badge = Some(mark)
  })
  p.on_key_pressed(p => {
    if p.key == "r" {
      state.trail.clear()
    }
    if p.key == "n" {
      for _ in 0..<18 {
        state.push(
          p.random_range(0.0, width),
          p.random_range(0.0, height),
          p.random_range(0.0, 360.0),
        )
      }
    }
  })
  p.draw(p => {
    p.color_mode(@p5.RGB)
    p.no_stroke()
    p.background((9.0, 11.0, 18.0))
    if p.mouse_is_pressed {
      state.push(p.mouse_x, p.mouse_y, p.frame_count.to_double() * 3.0 % 360.0)
    }
    for index, point in state.trail {
      let fade = (index.to_double() + 1.0) / state.trail.length().to_double()
      p.color_mode(@p5.HSB)
      p.fill((point.hue, 70.0, 100.0, 0.05 + 0.35 * fade))
      p.circle(point.x, point.y, 18.0 + 18.0 * fade)
    }
    p.color_mode(@p5.RGB)
    p.push()
    p.translate(width / 2.0, height / 2.0)
    p.rotate(p.frame_count.to_double() * 0.008)
    p.color_mode(@p5.HSB)
    for index in 0..<14 {
      let angle = @p5.TAU * index.to_double() / 14.0
      let radius = 150.0 +
        32.0 * p.sin(p.frame_count.to_double() * 0.02 + index.to_double())
      let x = p.cos(angle) * radius
      let y = p.sin(angle) * radius
      p.fill((index.to_double() * 25.7, 72.0, 100.0, 0.18))
      p.circle(x, y, 78.0)
      p.fill((index.to_double() * 25.7, 76.0, 100.0, 0.9))
      p.circle(
        x,
        y,
        22.0 + 7.0 * p.sin(p.frame_count.to_double() * 0.05 + index.to_double()),
      )
    }
    p.pop()
    p.color_mode(@p5.HSB)
    if p.mouse_is_pressed {
      p.fill((p.frame_count.to_double() * 3.0 % 360.0, 70.0, 100.0, 0.7))
      p.no_stroke()
      p.circle(p.mouse_x, p.mouse_y, 46.0)
    }
    p.no_fill()
    p.stroke((p.frame_count.to_double() * 3.0 % 360.0, 60.0, 100.0, 0.55))
    p.stroke_weight(1.5)
    p.circle(p.mouse_x, p.mouse_y, 38.0)
    p.no_stroke()
    // A Catmull-Rom ribbon built with spline_vertex; the first and last
    // samples are control points, so the visible span is 0.25w..0.75w.
    p.no_fill()
    p.stroke((205.0, 45.0, 100.0, 0.35))
    p.stroke_weight(2.0)
    p.begin_shape()
    p.spline_vertex(0.0, height - 64.0)
    p.spline_vertex(
      width * 0.25,
      height - 82.0 + 8.0 * p.sin(p.frame_count.to_double() * 0.02),
    )
    p.spline_vertex(
      width * 0.5,
      height - 64.0 + 6.0 * p.cos(p.frame_count.to_double() * 0.03),
    )
    p.spline_vertex(width * 0.75, height - 46.0)
    p.spline_vertex(width, height - 64.0)
    p.end_shape()
    p.no_stroke()
    match state.badge {
      Some(badge) => p.image(badge, width - 60.0, 34.0, width=36.0, height=36.0)
      None => ()
    }
    match state.vector_badge {
      Some(mark) => p.image(mark, width - 104.0, 34.0, width=36.0, height=36.0)
      None => ()
    }
    p.color_mode(@p5.RGB)
    p.fill((235.0, 238.0, 245.0))
    p.text_size(20.0)
    p.text("p5 playground", 24.0, 38.0)
    p.fill((145.0, 156.0, 178.0))
    p.text_size(13.0)
    p.text("shapes · HSB · transforms · text · pointer", 24.0, 60.0)
    p.fill((105.0, 118.0, 142.0))
    p.text_size(11.0)
    p.text("image", width - 88.0, 84.0)
    p.text("graphics", width - 132.0, 84.0)
    // Stroke-only outlined text: no fill, the orange outline carries it.
    p.no_fill()
    p.stroke((255.0, 170.0, 60.0))
    p.stroke_weight(1.2)
    p.text_size(22.0)
    p.text("outlined", width - 150.0, height - 56.0)
    p.no_stroke()
    p.fill((120.0, 132.0, 154.0))
    p.text("drag to paint · r clear · n burst", 24.0, height - 24.0)
  })
}
