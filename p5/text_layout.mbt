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
priv struct MeasuredLine {
  text : String
  width : Double
}

///|
/// Lines produced by one wrapping step plus whether more lines follow.
priv struct WrapResult {
  lines : Array[MeasuredLine]
  truncated : Bool
}

///|
const UNLIMITED_LINES : Int32 = 2147483647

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
  let mut has_line_control = false
  for ch in content {
    let code = ch.to_int()
    if code == 10 || code == 13 {
      has_line_control = true
      break
    }
  }
  if !has_line_control {
    lines.push(content)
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
fn split_chars_by_width(
  text : String,
  maximum : Double,
  measure : (String) -> Double,
  limit : Int32,
) -> WrapResult {
  if text == "" {
    return { lines: [{ text, width: -1.0, }], truncated: false, }
  }
  let pieces : Array[MeasuredLine] = []
  let mut current = ""
  let mut has_content = false
  for ch in text {
    let candidate = current + ch.to_string()
    if has_content && safe_measure(measure, candidate) > maximum {
      pieces.push({ text: current, width: -1.0, })
      if pieces.length() >= limit {
        return { lines: pieces, truncated: true, }
      }
      current = ch.to_string()
      has_content = true
    } else {
      current = candidate
      has_content = true
    }
  }
  if has_content {
    pieces.push({ text: current, width: -1.0, })
  }
  if pieces.is_empty() {
    pieces.push({ text: "", width: -1.0, })
  }
  { lines: pieces, truncated: false, }
}

///|
/// Streaming word-wrap state. Words are fed as their boundaries are reached so
/// truncation stops without building a unit array for the remaining text.
priv struct WordWrapCursor {
  output : Array[MeasuredLine]
  mut current : String
  mut current_width : Double
  mut pending_spaces : String
  mut stopped : Bool
  limit : Int32
}

///|
fn WordWrapCursor::new(limit : Int32) -> WordWrapCursor {
  {
    output: [],
    current: "",
    current_width: 0.0,
    pending_spaces: "",
    stopped: false,
    limit,
  }
}

///|
fn WordWrapCursor::feed_word(
  self : WordWrapCursor,
  text : String,
  maximum : Double,
  measure : (String) -> Double,
) -> Unit {
  if self.stopped || self.output.length() >= self.limit {
    self.stopped = true
    return
  }
  let candidate = self.current + self.pending_spaces + text
  let candidate_width = safe_measure(measure, candidate)
  if self.current != "" && candidate_width > maximum {
    self.output.push({ text: self.current, width: self.current_width, })
    if self.output.length() >= self.limit {
      self.stopped = true
      return
    }
    self.current = ""
    self.pending_spaces = ""
    let text_width = safe_measure(measure, text)
    if text_width > maximum {
      let available = self.limit - self.output.length()
      let pieces = split_chars_by_width(text, maximum, measure, available)
      if pieces.truncated {
        self.output.append(pieces.lines)
        self.stopped = true
        return
      }
      for index in 0..<(pieces.lines.length() - 1) {
        self.output.push(pieces.lines[index])
      }
      let last = pieces.lines[pieces.lines.length() - 1]
      self.current = last.text
      self.current_width = -1.0
    } else {
      self.current = text
      self.current_width = text_width
    }
  } else if candidate_width > maximum {
    self.pending_spaces = ""
    let available = self.limit - self.output.length()
    let pieces = split_chars_by_width(candidate, maximum, measure, available)
    if pieces.truncated {
      self.output.append(pieces.lines)
      self.stopped = true
      return
    }
    for index in 0..<(pieces.lines.length() - 1) {
      self.output.push(pieces.lines[index])
    }
    let last = pieces.lines[pieces.lines.length() - 1]
    self.current = last.text
    self.current_width = -1.0
  } else {
    self.current = candidate
    self.current_width = candidate_width
    self.pending_spaces = ""
  }
}

///|
fn WordWrapCursor::finish(
  self : WordWrapCursor,
  maximum : Double,
  measure : (String) -> Double,
) -> WrapResult {
  if self.stopped {
    return { lines: self.output, truncated: true, }
  }
  if self.pending_spaces != "" {
    let candidate = self.current + self.pending_spaces
    let candidate_width = safe_measure(measure, candidate)
    if candidate_width <= maximum {
      self.current = candidate
      self.current_width = candidate_width
    } else if self.current == "" {
      let available = self.limit - self.output.length()
      let pieces = split_chars_by_width(
        self.pending_spaces,
        maximum,
        measure,
        available,
      )
      if pieces.truncated {
        self.output.append(pieces.lines)
        return { lines: self.output, truncated: true, }
      }
      for index in 0..<(pieces.lines.length() - 1) {
        self.output.push(pieces.lines[index])
      }
      let last = pieces.lines[pieces.lines.length() - 1]
      self.current = last.text
      self.current_width = -1.0
    }
  }
  if self.current != "" {
    if self.output.length() >= self.limit {
      return { lines: self.output, truncated: true, }
    }
    self.output.push({ text: self.current, width: self.current_width, })
  } else if self.output.is_empty() {
    let width = safe_measure(measure, "")
    self.output.push({ text: "", width, })
  }
  { lines: self.output, truncated: false, }
}

///|
/// Wraps one explicit line by ASCII spaces. Spaces at a wrap boundary are
/// omitted; a word that is itself wider than `maximum` is split by characters.
/// Whole-candidate measurements are reused for final line widths instead of
/// being recomputed, while split pieces defer width measurement until
/// truncation decides whether they are retained. No width is approximated from
/// glyph advances, so shaping, kerning, ligatures, and letter spacing remain
/// exact. At most `limit` lines are produced; `truncated` is true when more
/// lines are proven to exist after them.
fn wrap_word_line(
  line : String,
  maximum : Double,
  measure : (String) -> Double,
  limit : Int32,
) -> WrapResult {
  if line == "" {
    let width = safe_measure(measure, line)
    return { lines: [{ text: line, width, }], truncated: false, }
  }
  let cursor = WordWrapCursor::new(limit)
  let mut word = StringBuilder()
  let mut has_word = false
  for ch in line {
    if ch.to_int() == 32 {
      if has_word {
        cursor.feed_word(word.to_string(), maximum, measure)
        if cursor.stopped {
          return cursor.finish(maximum, measure)
        }
        word = StringBuilder()
        has_word = false
      }
      cursor.pending_spaces = cursor.pending_spaces + " "
    } else {
      ignore(word.write_char(ch))
      has_word = true
    }
  }
  if has_word {
    cursor.feed_word(word.to_string(), maximum, measure)
  }
  cursor.finish(maximum, measure)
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
  let size = if font.size.is_nan() || font.size.is_inf() {
    14.0
  } else {
    font.size.max(0.0)
  }
  let metrics_height = safe_positive(
    metrics.height,
    saturate_finite(size * 1.2),
  )
  let line_height = safe_positive(font.leading, metrics_height)
  // With a positive finite max_height, only `floor(fit)` lines can survive.
  // Retaining one extra line is enough to prove `truncated`; the remaining
  // lines never affect the returned layout.
  let truncation_limit = if max_height.is_nan() ||
    max_height.is_inf() ||
    max_height <= 0.0 {
    UNLIMITED_LINES
  } else {
    let fit = max_height / line_height
    if fit.is_finite() && fit < 2147483647.0 {
      fit.floor().to_int().max(1)
    } else {
      UNLIMITED_LINES
    }
  }
  let explicit = split_explicit_lines(content)
  // Width `-1.0` marks a line whose measurement is deferred until truncation
  // decides whether it will be retained; `safe_measure` never returns negative.
  let raw_lines : Array[MeasuredLine] = []
  let mut truncated = false
  for line in explicit {
    if raw_lines.length() >= truncation_limit {
      truncated = true
      break
    }
    if wrap_width <= 0.0 {
      raw_lines.push({ text: line, width: -1.0, })
    } else {
      let line_width = safe_measure(measure, line)
      if line_width <= wrap_width || line == "" {
        raw_lines.push({ text: line, width: line_width, })
      } else {
        let remaining = truncation_limit - raw_lines.length()
        let wrapped = match wrap {
          Word => wrap_word_line(line, wrap_width, measure, remaining)
          Char => split_chars_by_width(line, wrap_width, measure, remaining)
        }
        raw_lines.append(wrapped.lines)
        if wrapped.truncated {
          truncated = true
          break
        }
      }
    }
  }
  let line_count = raw_lines.length()
  let widths : Array[Double] = []
  let mut maximum = 0.0
  for index in 0..<line_count {
    let raw = raw_lines[index]
    let width = if raw.width < 0.0 {
      safe_measure(measure, raw.text)
    } else {
      raw.width
    }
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
    lines.push({ text: raw_lines[index].text, width, x, })
  }
  let safe_metrics = TextMetrics::new(
    width=maximum,
    height=metrics_height,
    ascent=safe_positive(metrics.ascent, saturate_finite(size * 0.8)),
    descent=safe_positive(metrics.descent, saturate_finite(size * 0.2)),
    line_gap=safe_positive(metrics.line_gap, 0.0),
  )
  {
    lines,
    width: maximum,
    height: saturate_finite(line_height * line_count.to_double()),
    line_height,
    metrics: safe_metrics,
    align,
    wrap,
    truncated,
  }
}
