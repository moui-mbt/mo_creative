///|
/// One laid-out line. `x` is relative to the anchor passed to
/// `Sketch::text`: left-aligned lines use 0, centered lines use `-width / 2`,
/// and right-aligned lines use `-width`.
#derive(Eq)
pub(all) struct TextLine {
  text : String
  width : Double
  x : Double
}

///|
/// Result of measuring and wrapping a string.
///
/// `height` is the number of retained lines multiplied by `line_height`.
/// `truncated` is true when `max_height` removed one or more whole lines.
#derive(Eq)
pub(all) struct TextLayout {
  lines : Array[TextLine]
  width : Double
  height : Double
  line_height : Double
  metrics : TextMetrics
  align : HAlign
  wrap : TextWrap
  truncated : Bool
}

///|
fn text_char_count(text : String) -> Int32 {
  let mut count = 0
  for _ in text {
    count = count + 1
  }
  count
}

///|
fn safe_measure(measure : (String) -> Double, text : String) -> Double {
  let value = measure(text)
  if value.is_nan() || value.is_inf() || value < 0.0 {
    0.0
  } else {
    value
  }
}

///|
fn safe_positive(value : Double, fallback : Double) -> Double {
  if value.is_nan() || value.is_inf() || value <= 0.0 {
    fallback
  } else {
    value
  }
}

///|
fn split_explicit_lines(content : String) -> Array[String] {
  let lines : Array[String] = []
  if content == "" {
    return lines
  }
  let mut current = StringBuilder()
  for ch in content {
    let code = ch.to_int()
    if code == 10 {
      lines.push(current.to_string())
      current = StringBuilder()
    } else if code != 13 {
      ignore(current.write_char(ch))
    }
  }
  lines.push(current.to_string())
  lines
}

///|
fn split_units(line : String) -> Array[(String, Bool)] {
  let units : Array[(String, Bool)] = []
  let mut word = StringBuilder()
  for ch in line {
    if ch.to_int() == 32 {
      let value = word.to_string()
      if value != "" {
        units.push((value, false))
      }
      word = StringBuilder()
      units.push((" ", true))
    } else {
      ignore(word.write_char(ch))
    }
  }
  let value = word.to_string()
  if value != "" {
    units.push((value, false))
  }
  units
}

///|
fn split_chars_by_width(
  text : String,
  maximum : Double,
  measure : (String) -> Double,
) -> Array[String] {
  let pieces : Array[String] = []
  let mut current = StringBuilder()
  let mut has_content = false
  for ch in text {
    let candidate = current.to_string() + ch.to_string()
    if has_content && safe_measure(measure, candidate) > maximum {
      pieces.push(current.to_string())
      current = StringBuilder()
      ignore(current.write_char(ch))
      has_content = true
    } else {
      ignore(current.write_char(ch))
      has_content = true
    }
  }
  if has_content {
    pieces.push(current.to_string())
  }
  if pieces.is_empty() {
    pieces.push("")
  }
  pieces
}

///|
fn wrap_char_line(
  line : String,
  maximum : Double,
  measure : (String) -> Double,
) -> Array[String] {
  if line == "" {
    return [""]
  }
  let output : Array[String] = []
  let mut current = StringBuilder()
  let mut has_content = false
  for ch in line {
    let candidate = current.to_string() + ch.to_string()
    if has_content && safe_measure(measure, candidate) > maximum {
      output.push(current.to_string())
      current = StringBuilder()
      ignore(current.write_char(ch))
      has_content = true
    } else {
      ignore(current.write_char(ch))
      has_content = true
    }
  }
  if has_content {
    output.push(current.to_string())
  }
  if output.is_empty() {
    output.push("")
  }
  output
}

///|
/// Wraps one explicit line by ASCII spaces. Spaces at a wrap boundary are
/// omitted; a word that is itself wider than `maximum` is split by characters.
fn wrap_word_line(
  line : String,
  maximum : Double,
  measure : (String) -> Double,
) -> Array[String] {
  if line == "" {
    return [""]
  }
  let units = split_units(line)
  if units.is_empty() {
    return [line]
  }
  let output : Array[String] = []
  let mut current = ""
  let mut pending_spaces = ""
  for unit in units {
    let (text, is_space) = unit
    if is_space {
      pending_spaces = pending_spaces + text
      continue
    }
    let candidate = current + pending_spaces + text
    if current != "" && safe_measure(measure, candidate) > maximum {
      output.push(current)
      current = ""
      pending_spaces = ""
      if safe_measure(measure, text) > maximum {
        let pieces = split_chars_by_width(text, maximum, measure)
        for index in 0..<(pieces.length() - 1) {
          output.push(pieces[index])
        }
        current = pieces[pieces.length() - 1]
      } else {
        current = text
      }
    } else if safe_measure(measure, candidate) > maximum {
      let pieces = split_chars_by_width(candidate, maximum, measure)
      for index in 0..<(pieces.length() - 1) {
        output.push(pieces[index])
      }
      current = pieces[pieces.length() - 1]
      pending_spaces = ""
    } else {
      current = candidate
      pending_spaces = ""
    }
  }
  if pending_spaces != "" {
    let candidate = current + pending_spaces
    if safe_measure(measure, candidate) <= maximum {
      current = candidate
    }
  }
  if current != "" {
    output.push(current)
  } else if output.is_empty() {
    // A line consisting only of spaces still preserves that whitespace when it
    // fits; otherwise its characters are split like any other long unit.
    if safe_measure(measure, pending_spaces) <= maximum {
      output.push(pending_spaces)
    } else {
      output.append(split_chars_by_width(pending_spaces, maximum, measure))
    }
  }
  if output.is_empty() {
    output.push("")
  }
  output
}

///|
/// Measures and wraps text using a backend-provided measurer.
///
/// Explicit LF and CRLF newlines are preserved. Empty content produces zero
/// lines and zero height. Non-positive or non-finite `max_width` disables
/// wrapping, and non-positive or non-finite `max_height` disables vertical
/// truncation. The measurer should include letter spacing in its advances.
pub fn layout_text(
  content : String,
  font : FontSpec,
  metrics : TextMetrics,
  measure : (String) -> Double,
  max_width~ : Double = 0.0,
  max_height~ : Double = 0.0,
  align~ : HAlign = Left,
  wrap~ : TextWrap = Word,
) -> TextLayout {
  let wrap_width = if max_width.is_nan() ||
    max_width.is_inf() ||
    max_width <= 0.0 {
    -1.0
  } else {
    max_width
  }
  let explicit = split_explicit_lines(content)
  let raw_lines : Array[String] = []
  for line in explicit {
    if wrap_width <= 0.0 || safe_measure(measure, line) <= wrap_width {
      raw_lines.push(line)
    } else {
      let wrapped = match wrap {
        Word => wrap_word_line(line, wrap_width, measure)
        Char => wrap_char_line(line, wrap_width, measure)
      }
      raw_lines.append(wrapped)
    }
  }
  let size = if font.size.is_nan() || font.size.is_inf() {
    14.0
  } else {
    font.size.max(0.0)
  }
  let metrics_height = safe_positive(metrics.height, size * 1.2)
  let line_height = safe_positive(font.leading, metrics_height)
  let allowed = if max_height.is_nan() ||
    max_height.is_inf() ||
    max_height <= 0.0 {
    raw_lines.length()
  } else {
    (max_height / line_height).floor().to_int().max(1).min(raw_lines.length())
  }
  let truncated = allowed < raw_lines.length()
  let line_count = if raw_lines.is_empty() { 0 } else { allowed }
  let widths : Array[Double] = []
  let mut maximum = 0.0
  for index in 0..<line_count {
    let width = safe_measure(measure, raw_lines[index])
    widths.push(width)
    maximum = maximum.max(width)
  }
  let lines : Array[TextLine] = []
  for index in 0..<line_count {
    let width = widths[index]
    let x = match align {
      Left => 0.0
      HCenter => -width / 2.0
      Right => -width
    }
    lines.push({ text: raw_lines[index], width, x, })
  }
  let safe_metrics = TextMetrics::new(
    width=maximum,
    height=metrics_height,
    ascent=safe_positive(metrics.ascent, size * 0.8),
    descent=safe_positive(metrics.descent, size * 0.2),
    line_gap=safe_positive(metrics.line_gap, 0.0),
  )
  {
    lines,
    width: maximum,
    height: line_height * line_count.to_double(),
    line_height,
    metrics: safe_metrics,
    align,
    wrap,
    truncated,
  }
}
