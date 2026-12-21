///|
fn text_bench_measure(text : String) -> Double {
  let mut count = 0
  for _ in text {
    count = count + 1
  }
  count.to_double() * 8.0
}

///|
fn text_bench_metrics() -> @p5.TextMetrics {
  @p5.TextMetrics::new(
    width=0.0,
    height=16.0,
    ascent=12.0,
    descent=4.0,
    line_gap=0.0,
  )
}

///|
fn text_bench_words(count : Int32, word_length : Int32) -> String {
  let builder = StringBuilder()
  for word_index in 0..<count {
    if word_index > 0 {
      ignore(builder.write_char(' '))
    }
    for char_index in 0..<word_length {
      let offset = (word_index + char_index) % 26
      ignore(builder.write_char(('a'.to_int() + offset).unsafe_to_char()))
    }
  }
  builder.to_string()
}

///|
fn text_bench_chars(count : Int32) -> String {
  let builder = StringBuilder()
  for _ in 0..<count {
    ignore(builder.write_char('a'))
  }
  builder.to_string()
}

///|
fn text_bench_layout(
  text : String,
  max_width : Double,
  wrap : @p5.TextWrap,
) -> @p5.TextLayout {
  let font = @p5.FontSpec::new(size=13.0, leading=16.0)
  @p5.layout_text(
    text,
    font,
    text_bench_metrics(),
    text_bench_measure,
    max_width~,
    wrap~,
  )
}

///|
fn text_bench_truncated_layout(text : String) -> @p5.TextLayout {
  let font = @p5.FontSpec::new(size=42.0, leading=58.0)
  @p5.layout_text(
    text,
    font,
    text_bench_metrics(),
    text_bench_measure,
    max_width=680.0,
    max_height=230.0,
  )
}

///|
test "bench layout_text word 300 words x 5 chars" (it : @bench.T) {
  let text = text_bench_words(300, 5)
  it.bench(fn() { it.keep(text_bench_layout(text, 48.0, @p5.TextWrap::Word)) })
}

///|
test "bench layout_text char 900 chars" (it : @bench.T) {
  let text = text_bench_chars(900)
  it.bench(fn() { it.keep(text_bench_layout(text, 48.0, @p5.TextWrap::Char)) })
}

///|
test "bench layout_text char 1800 chars" (it : @bench.T) {
  let text = text_bench_chars(1800)
  it.bench(fn() { it.keep(text_bench_layout(text, 48.0, @p5.TextWrap::Char)) })
}

///|
test "bench layout_text char 3600 chars" (it : @bench.T) {
  let text = text_bench_chars(3600)
  it.bench(fn() { it.keep(text_bench_layout(text, 48.0, @p5.TextWrap::Char)) })
}

///|
test "bench layout_text near-full-width word 900 words" (it : @bench.T) {
  let text = text_bench_words(900, 5)
  let max_width = text_bench_measure(text) - 8.0
  it.bench(fn() {
    it.keep(text_bench_layout(text, max_width, @p5.TextWrap::Word))
  })
}

///|
test "bench layout_text near-full-width word 1800 words" (it : @bench.T) {
  let text = text_bench_words(1800, 5)
  let max_width = text_bench_measure(text) - 8.0
  it.bench(fn() {
    it.keep(text_bench_layout(text, max_width, @p5.TextWrap::Word))
  })
}

///|
test "bench layout_text truncated paragraph 3600 words x 10 chars" (
  it : @bench.T,
) {
  let text = text_bench_words(3600, 10)
  it.bench(fn() { it.keep(text_bench_truncated_layout(text)) })
}
