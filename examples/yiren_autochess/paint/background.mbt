///|
/// Procedural ink-night backdrop: layered mountains, a breathing moon, drifting
/// clouds, talisman slips, and low-density motes. No assets are loaded.

///|
fn mountain_layer(
  sketch : @p5.Sketch,
  base_y : Double,
  height : Double,
  color : @p5.Color,
  ridge : Array[(Double, Double)],
) -> Unit {
  sketch.no_stroke()
  sketch.fill(color)
  sketch.begin_shape()
  sketch.vertex(-40.0, 760.0)
  for point in ridge {
    sketch.vertex(point.0, base_y - point.1 * height)
  }
  sketch.vertex(1320.0, 760.0)
  sketch.end_shape(close=true)
}

///|
fn draw_moon(sketch : @p5.Sketch, time : Double, title : Bool) -> Unit {
  let x = 1036.0
  let y = 126.0
  let pulse = 1.0 + @cmath.sin(time * 0.35) * 0.012
  sketch.no_stroke()
  sketch.fill(rgba(214.0, 196.0, 152.0, 13.0))
  sketch.circle(x, y, 174.0 * pulse)
  sketch.fill(rgba(220.0, 202.0, 158.0, 22.0))
  sketch.circle(x, y, 126.0 * pulse)
  sketch.fill(rgba(232.0, 220.0, 190.0, if title { 226.0 } else { 148.0 }))
  sketch.circle(x, y, 82.0 * pulse)
  sketch.fill(rgba(194.0, 176.0, 140.0, 30.0))
  sketch.circle(x - 18.0, y - 12.0, 24.0)
  sketch.circle(x + 24.0, y + 18.0, 15.0)
  sketch.fill(rgba(8.0, 12.0, 18.0, 0.0))
}

///|
fn draw_clouds(sketch : @p5.Sketch, time : Double, reduced : Bool) -> Unit {
  let speed = if reduced { 0.05 } else { 0.24 }
  for index in 0..<9 {
    let seed = index.to_double() * 17.37
    let drift = (time * speed * (0.5 + seed % 1.4) + seed * 13.0) % 1480.0 -
      110.0
    let y = 74.0 + seed * 13.0 % 250.0
    let scale = 0.65 + seed % 1.0 * 0.9
    sketch.no_stroke()
    sketch.fill(rgba(140.0, 156.0, 168.0, 16.0))
    sketch.ellipse(drift, y, 210.0 * scale, height=28.0 * scale)
    sketch.fill(rgba(170.0, 184.0, 190.0, 10.0))
    sketch.ellipse(drift + 70.0, y + 7.0, 150.0 * scale, height=18.0 * scale)
    sketch.ellipse(drift - 90.0, y + 4.0, 110.0 * scale, height=14.0 * scale)
  }
}

///|
fn draw_stars(sketch : @p5.Sketch, time : Double, reduced : Bool) -> Unit {
  for index in 0..<54 {
    let seed = index.to_double() * 7.31
    let x = seed * 97.0 % 1280.0
    let y = seed * 53.0 % 360.0 + 16.0
    let twinkle = if reduced {
      0.55
    } else {
      0.4 + @cmath.sin(time * 0.7 + seed).abs() * 0.6
    }
    let radius = 0.8 + seed % 1.0 * 1.5
    sketch.no_stroke()
    sketch.fill(rgba(206.0, 218.0, 224.0, 82.0 * twinkle))
    sketch.circle(x, y, radius)
  }
}

///|
fn draw_talismans(sketch : @p5.Sketch, time : Double, reduced : Bool) -> Unit {
  let speed = if reduced { 0.08 } else { 0.55 }
  for index in 0..<9 {
    let seed = index.to_double() * 11.17
    let x = seed * 71.0 % 1240.0 + 20.0
    let base_y = seed * 41.0 % 290.0 + 54.0
    let y = base_y + @cmath.sin(time * speed + seed * 3.1) * 10.0
    let angle = @cmath.sin(time * speed * 0.35 + seed) * 12.0
    sketch.push()
    sketch.translate(x, y)
    sketch.rotate(angle)
    sketch.no_stroke()
    sketch.fill(rgba(196.0, 174.0, 118.0, 28.0))
    sketch.stroke(rgba(214.0, 186.0, 120.0, 55.0))
    sketch.stroke_weight(0.8)
    sketch.rect(-7.0, -15.0, 14.0, 30.0, tl=2.0, tr=2.0, br=2.0, bl=2.0)
    sketch.no_stroke()
    sketch.fill(rgba(214.0, 186.0, 120.0, 52.0))
    sketch.rect(-3.5, -10.0, 7.0, 1.2)
    sketch.rect(-3.5, -5.0, 7.0, 1.2)
    sketch.rect(-3.5, 0.0, 7.0, 1.2)
    sketch.pop()
  }
}

///|
pub fn draw_background(
  sketch : @p5.Sketch,
  time : Double,
  title : Bool,
  reduced : Bool,
) -> Unit {
  sketch.background(ink_bg)
  sketch.no_stroke()
  sketch.fill(rgba(8.0, 15.0, 23.0, 255.0))
  sketch.rect(0.0, 0.0, 1280.0, 720.0)
  sketch.fill(rgba(20.0, 36.0, 48.0, 108.0))
  sketch.rect(0.0, 0.0, 1280.0, 282.0)
  sketch.fill(rgba(72.0, 92.0, 104.0, 18.0))
  sketch.ellipse(400.0, 40.0, 760.0, height=190.0)
  draw_stars(sketch, time, reduced)
  draw_clouds(sketch, time, reduced)
  draw_moon(sketch, time, title)
  mountain_layer(sketch, 528.0, 130.0, rgba(12.0, 22.0, 28.0, 255.0), [
    (0.0, 0.42),
    (88.0, 0.78),
    (170.0, 0.5),
    (270.0, 0.92),
    (370.0, 0.62),
    (470.0, 0.84),
    (560.0, 0.56),
    (680.0, 0.96),
    (790.0, 0.68),
    (910.0, 0.88),
    (1040.0, 0.58),
    (1160.0, 0.8),
    (1280.0, 0.45),
  ])
  mountain_layer(sketch, 610.0, 120.0, rgba(7.0, 12.0, 18.0, 255.0), [
    (0.0, 0.58),
    (110.0, 0.86),
    (220.0, 0.62),
    (330.0, 0.98),
    (450.0, 0.72),
    (590.0, 0.94),
    (730.0, 0.66),
    (880.0, 0.98),
    (1010.0, 0.7),
    (1140.0, 0.9),
    (1280.0, 0.52),
  ])
  sketch.fill(rgba(5.0, 9.0, 13.0, 255.0))
  sketch.rect(0.0, 620.0, 1280.0, 100.0)
  draw_talismans(sketch, time, reduced)
  let breath = if reduced {
    0.5
  } else {
    0.42 + @cmath.sin(time * 0.6).abs() * 0.34
  }
  sketch.no_stroke()
  sketch.fill(rgba(96.0, 216.0, 202.0, 18.0 * breath))
  sketch.ellipse(395.0, 300.0, 680.0, height=390.0)
  sketch.fill(rgba(214.0, 174.0, 98.0, 9.0 * breath))
  sketch.ellipse(395.0, 300.0, 560.0, height=300.0)
}
