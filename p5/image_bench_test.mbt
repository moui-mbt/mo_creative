///|
fn blur_bench_image(width : Int32, height : Int32) -> @p5.Image {
  let image = @p5.Image::new(width, height)
  for y in 0..<height {
    for x in 0..<width {
      try! image.set_pixel(
        x,
        y,
        @p5.Rgba::new(x % 256, y % 256, (x + y) % 256, a=255),
      )
    }
  }
  image
}

///|
test "bench Image::filter Blur(8) 512x384" (it : @bench.T) {
  let image = blur_bench_image(512, 384)
  it.bench(fn() {
    try! image.filter_in_place(@p5.Filter::Blur(8.0))
    it.keep(image)
  })
}

///|
test "bench Image::filter Blur(8) 1024x768" (it : @bench.T) {
  let image = blur_bench_image(1024, 768)
  it.bench(fn() {
    try! image.filter_in_place(@p5.Filter::Blur(8.0))
    it.keep(image)
  })
}

///|
test "bench Image::to_rgba 1024x768" (it : @bench.T) {
  let image = blur_bench_image(1024, 768)
  it.bench(fn() { it.keep(image.to_rgba()) })
}

///|
test "bench Image::copy 1024x768" (it : @bench.T) {
  let image = blur_bench_image(1024, 768)
  it.bench(fn() { it.keep(image.copy()) })
}
