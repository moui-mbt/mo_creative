///|
fn test_close(actual : Double, expected : Double) -> Bool {
  (actual - expected).abs() <= 1.0e-9
}

///|
fn has_diagnostic(surface : @moui_host.MoUISurface, code : String) -> Bool {
  surface.diagnostics().any(item => item == code)
}

///|
test "commands repeat safely and command_count mirrors paint commands" {
  let surface = @moui_host.MoUISurface::new()
  assert_eq(surface.command_count(), 0)
  assert_eq(surface.commands().length(), 0)

  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  surface.set_frame_bounds(
    @core.Rect::new(x=0.0, y=0.0, width=100.0, height=80.0),
  )
  let paint_surface = surface as &@p5.Surface
  paint_surface.set_transform(@p5.Matrix::translation(3.0, 4.0))
  paint_surface.fill_rect(
    1.0,
    2.0,
    5.0,
    6.0,
    @p5.Color::rgb(255.0, 128.0, 0.0, a=128.0),
  )

  assert_eq(surface.command_count(), 3)
  let first_read = surface.commands()
  let second_read = surface.commands()
  assert_eq(first_read.length(), 3)
  assert_eq(second_read.length(), 3)
  assert_eq(surface.command_count(), 3)
  assert_eq(context.commands.length(), 3)

  match first_read[0] {
    @core.PushTransform(transform) => {
      assert_eq(transform.a, 1.0)
      assert_eq(transform.b, 0.0)
      assert_eq(transform.c, 0.0)
      assert_eq(transform.d, 1.0)
      assert_eq(transform.tx, 3.0)
      assert_eq(transform.ty, 4.0)
    }
    _ => fail("expected PushTransform")
  }
  match first_read[1] {
    @core.FillRect(rect, color) => {
      assert_true(test_close(rect.origin.x, 1.0))
      assert_true(test_close(rect.origin.y, 2.0))
      assert_true(test_close(rect.size.width, 5.0))
      assert_true(test_close(rect.size.height, 6.0))
      assert_true(test_close(color.r, 1.0))
      assert_true(test_close(color.g, 128.0 / 255.0))
      assert_true(test_close(color.b, 0.0))
      assert_true(test_close(color.a, 128.0 / 255.0))
    }
    _ => fail("expected FillRect")
  }
  assert_true(second_read[2] is @core.PopTransform)

  paint_surface.set_transform(@p5.Matrix::identity())
  paint_surface.fill_rect(0.0, 0.0, 2.0, 2.0, @p5.Color::white())
  assert_eq(surface.command_count(), 4)
  let updated = surface.commands()
  assert_eq(updated.length(), 4)
  assert_true(updated[3] is @core.FillRect(_, _))
}

///|
test "save and restore preserve transform blend and clip depth" {
  let surface = @moui_host.MoUISurface::new()
  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  let paint_surface = surface as &@p5.Surface

  paint_surface.set_transform(@p5.Matrix::translation(2.0, 3.0))
  paint_surface.set_blend_mode(@p5.BlendMode::Screen)
  paint_surface.save()

  let outer_clip = @p5.Path::new()
  outer_clip.rect_at(1.0, 2.0, 10.0, 12.0)
  paint_surface.clip_path(outer_clip)
  paint_surface.fill_rect(0.0, 0.0, 4.0, 5.0, @p5.Color::white())
  paint_surface.save()

  paint_surface.set_transform(@p5.Matrix::scaling(2.0, 2.0))
  paint_surface.set_blend_mode(@p5.BlendMode::Multiply)
  let inner_clip = @p5.Path::new()
  inner_clip.rect_at(0.0, 0.0, 5.0, 5.0)
  paint_surface.clip_path(inner_clip)
  paint_surface.fill_rect(1.0, 1.0, 3.0, 3.0, @p5.Color::black())
  paint_surface.restore()
  paint_surface.fill_rect(2.0, 2.0, 4.0, 4.0, @p5.Color::white())
  paint_surface.restore()
  paint_surface.fill_rect(3.0, 3.0, 5.0, 6.0, @p5.Color::black())
  let count_after_outer_restore = surface.command_count()
  paint_surface.clip_end()
  assert_eq(surface.command_count(), count_after_outer_restore)

  assert_eq(surface.command_count(), 24)
  let commands = surface.commands()
  match commands[0] {
    @core.PushClip(rect) => {
      assert_true(test_close(rect.origin.x, 3.0))
      assert_true(test_close(rect.origin.y, 5.0))
      assert_true(test_close(rect.size.width, 10.0))
      assert_true(test_close(rect.size.height, 12.0))
    }
    _ => fail("expected outer PushClip")
  }
  match commands[6] {
    @core.PushClip(rect) => {
      assert_true(test_close(rect.origin.x, 0.0))
      assert_true(test_close(rect.origin.y, 0.0))
      assert_true(test_close(rect.size.width, 10.0))
      assert_true(test_close(rect.size.height, 10.0))
    }
    _ => fail("expected inner PushClip")
  }
  match commands[7] {
    @core.PushTransform(transform) => {
      assert_true(test_close(transform.a, 2.0))
      assert_true(test_close(transform.d, 2.0))
      assert_true(test_close(transform.tx, 0.0))
    }
    _ => fail("expected inner PushTransform")
  }
  match commands[8] {
    @core.PushLayer(layer) => {
      assert_eq(layer.blend_mode, @core.BlendMode::Multiply)
      assert_true(layer.offscreen)
    }
    _ => fail("expected inner PushLayer")
  }
  assert_true(commands[12] is @core.PopClip)
  match commands[13] {
    @core.PushTransform(transform) => {
      assert_true(test_close(transform.a, 1.0))
      assert_true(test_close(transform.d, 1.0))
      assert_true(test_close(transform.tx, 2.0))
      assert_true(test_close(transform.ty, 3.0))
    }
    _ => fail("expected restored PushTransform")
  }
  match commands[14] {
    @core.PushLayer(layer) =>
      assert_eq(layer.blend_mode, @core.BlendMode::Screen)
    _ => fail("expected restored PushLayer")
  }
  assert_true(commands[18] is @core.PopClip)
  match commands[19] {
    @core.PushTransform(transform) => {
      assert_true(test_close(transform.a, 1.0))
      assert_true(test_close(transform.d, 1.0))
      assert_true(test_close(transform.tx, 2.0))
      assert_true(test_close(transform.ty, 3.0))
    }
    _ => fail("expected outer restored PushTransform")
  }
  match commands[20] {
    @core.PushLayer(layer) =>
      assert_eq(layer.blend_mode, @core.BlendMode::Screen)
    _ => fail("expected outer restored PushLayer")
  }
  assert_true(commands[23] is @core.PopTransform)
}

///|
test "fill_path and stroke_path map verbs brushes caps joins and diagnostics" {
  let surface = @moui_host.MoUISurface::new()
  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  let paint_surface = surface as &@p5.Surface

  let path = @p5.Path::new()
  path.move_to(1.0, 2.0)
  path.line_to(3.0, 4.0)
  path.quad_to(5.0, 6.0, 7.0, 8.0)
  path.cubic_to(9.0, 10.0, 11.0, 12.0, 13.0, 14.0)
  path.close()

  let fill_color = @p5.Color::rgb(255.0, 128.0, 0.0, a=128.0)
  paint_surface.fill_path(path, fill_color)
  let fill_commands = surface.commands()
  assert_eq(fill_commands.length(), 1)
  match fill_commands[0] {
    @core.DrawPath(spec) => {
      let expected_verbs : Array[@core.PathVerb] = [
        @core.PathVerb::MoveTo(@core.Point::new(x=1.0, y=2.0)),
        @core.PathVerb::LineTo(@core.Point::new(x=3.0, y=4.0)),
        @core.PathVerb::QuadTo(
          @core.Point::new(x=5.0, y=6.0),
          @core.Point::new(x=7.0, y=8.0),
        ),
        @core.PathVerb::CubicTo(
          @core.Point::new(x=9.0, y=10.0),
          @core.Point::new(x=11.0, y=12.0),
          @core.Point::new(x=13.0, y=14.0),
        ),
        @core.PathVerb::Close,
      ]
      assert_eq(spec.verbs, expected_verbs)
      assert_eq(
        spec.fill,
        Some(
          @core.Brush::solid(
            @core.Color::rgba(r=1.0, g=128.0 / 255.0, b=0.0, a=128.0 / 255.0),
          ),
        ),
      )
      assert_eq(spec.stroke, None)
      assert_eq(spec.stroke_width, 0.0)
      assert_eq(spec.stroke_cap, None)
      assert_eq(spec.stroke_join, None)
    }
    _ => fail("expected DrawPath for fill_path")
  }
  assert_eq(surface.diagnostics().length(), 0)

  paint_surface.stroke_path(
    path,
    @p5.Color::white(),
    3.5,
    @p5.StrokeCap::Round,
    @p5.StrokeJoin::Bevel,
  )
  let stroke_commands = surface.commands()
  assert_eq(stroke_commands.length(), 2)
  match stroke_commands[1] {
    @core.DrawPath(spec) => {
      assert_eq(spec.fill, None)
      assert_eq(
        spec.stroke,
        Some(@core.Brush::solid(@core.Color::rgba(r=1.0, g=1.0, b=1.0))),
      )
      assert_eq(spec.stroke_width, 3.5)
      assert_eq(spec.stroke_cap, Some(@core.StrokeCap::Round))
      assert_eq(spec.stroke_join, Some(@core.StrokeJoin::Bevel))
    }
    _ => fail("expected DrawPath for stroke_path")
  }
  assert_true(
    has_diagnostic(surface, "stroke_cap_join_ignored_by_moui_tessellator"),
  )

  surface.clear_diagnostics()
  paint_surface.stroke_path(
    path,
    @p5.Color::black(),
    2.0,
    @p5.StrokeCap::Project,
    @p5.StrokeJoin::RoundJoin,
  )
  let project_commands = surface.commands()
  let project = project_commands[project_commands.length() - 1]
  match project {
    @core.DrawPath(spec) => {
      assert_eq(spec.stroke_cap, Some(@core.StrokeCap::Butt))
      assert_eq(spec.stroke_join, Some(@core.StrokeJoin::Round))
    }
    _ => fail("expected DrawPath for projected stroke")
  }
  assert_eq(surface.diagnostics().length(), 2)
  assert_true(has_diagnostic(surface, "stroke_cap_project_reduced_to_butt"))
  assert_true(
    has_diagnostic(surface, "stroke_cap_join_ignored_by_moui_tessellator"),
  )

  surface.clear_diagnostics()
  paint_surface.stroke_path(
    path,
    @p5.Color::black(),
    0.0,
    @p5.StrokeCap::Project,
    @p5.StrokeJoin::Miter,
  )
  assert_eq(surface.diagnostics().length(), 0)
}

///|
test "rectangle primitives sanitize geometry radius and stroke width" {
  let surface = @moui_host.MoUISurface::new()
  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  let paint_surface = surface as &@p5.Surface

  let fill_color = @p5.Color::rgb(0.0, 128.0, 255.0, a=128.0)
  paint_surface.fill_rect(-1.0, -2.0, -3.0, -4.0, fill_color)
  paint_surface.fill_rounded_rect(5.0, 6.0, 7.0, 8.0, -2.0, fill_color)
  paint_surface.stroke_rounded_rect(
    9.0,
    10.0,
    11.0,
    12.0,
    3.0,
    @p5.Color::white(),
    -4.0,
  )

  assert_eq(surface.command_count(), 3)
  let commands = surface.commands()
  match commands[0] {
    @core.FillRect(rect, color) => {
      assert_eq(rect, @core.Rect::new(x=-1.0, y=-2.0, width=0.0, height=0.0))
      assert_eq(
        color,
        @core.Color::rgba(r=0.0, g=128.0 / 255.0, b=1.0, a=128.0 / 255.0),
      )
    }
    _ => fail("expected sanitized FillRect")
  }
  match commands[1] {
    @core.FillRoundedRect(rounded, color) => {
      assert_eq(
        rounded,
        @core.RoundedRect::new(
          rect=@core.Rect::new(x=5.0, y=6.0, width=7.0, height=8.0),
          radius=0.0,
        ),
      )
      assert_eq(
        color,
        @core.Color::rgba(r=0.0, g=128.0 / 255.0, b=1.0, a=128.0 / 255.0),
      )
    }
    _ => fail("expected sanitized FillRoundedRect")
  }
  match commands[2] {
    @core.StrokeRoundedRect(rounded, color, width) => {
      assert_eq(
        rounded,
        @core.RoundedRect::new(
          rect=@core.Rect::new(x=9.0, y=10.0, width=11.0, height=12.0),
          radius=3.0,
        ),
      )
      assert_eq(color, @core.Color::rgba(r=1.0, g=1.0, b=1.0))
      assert_eq(width, 0.0)
    }
    _ => fail("expected sanitized StrokeRoundedRect")
  }
}

///|
test "clear_rect distinguishes full-frame and scoped clear diagnostics" {
  let surface = @moui_host.MoUISurface::new()
  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  surface.set_frame_bounds(
    @core.Rect::new(x=10.0, y=20.0, width=100.0, height=60.0),
  )
  let paint_surface = surface as &@p5.Surface

  paint_surface.clear_rect(10.0, 20.0, 100.0, 60.0)
  assert_eq(surface.diagnostics().length(), 0)
  paint_surface.clear_rect(20.0, 20.0, 50.0, 60.0)
  assert_eq(surface.diagnostics().length(), 1)
  assert_true(has_diagnostic(surface, "clear_rect_scoped_web_limitation"))
  surface.clear_diagnostics()
  paint_surface.clear_rect(5.0, 10.0, 120.0, 80.0)
  assert_eq(surface.diagnostics().length(), 0)

  let commands = surface.commands()
  assert_eq(commands.length(), 3)
  for command in commands {
    match command {
      @core.Clear(color) => assert_eq(color, @core.Color::transparent())
      _ => fail("expected Clear command")
    }
  }

  let zero_bounds_surface = @moui_host.MoUISurface::new()
  let zero_context = @common.PaintContext::new()
  zero_bounds_surface.bind_frame(zero_context)
  let zero_paint_surface = zero_bounds_surface as &@p5.Surface
  zero_paint_surface.clear_rect(0.0, 0.0, 0.0, 0.0)
  assert_true(
    has_diagnostic(zero_bounds_surface, "clear_rect_scoped_web_limitation"),
  )
}

///|
test "draw_image emits PNG data URLs and bakes tint and opacity" {
  let image = @p5.Image::from_rgba(1, 1, b"\x0A\x14\x1E\x80")
  let tint = @p5.Color::rgb(255.0, 0.0, 0.0, a=128.0)
  assert_eq(
    image.tinted(@p5.Rgba::new(255, 0, 0, a=128)).to_rgba(),
    b"\x0A\x00\x00\x40",
  )
  let expected_buffer = @core.RgbaBuffer::from_rgba(
    width=1,
    height=1,
    pixels=b"\x0A\x00\x00\x40".to_fixedarray(),
  )
  let expected_source = match expected_buffer {
    Some(buffer) =>
      "data:image/png;base64," + @base64.encode(buffer.to_png_bytes()[:])
    None => fail("expected valid tinted RGBA buffer")
  }

  let surface = @moui_host.MoUISurface::new()
  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  let paint_surface = surface as &@p5.Surface
  paint_surface.draw_image(image, 4.0, 5.0, 64.0, 32.0, 1.5, Some(tint))

  let commands = surface.commands()
  assert_eq(commands.length(), 1)
  match commands[0] {
    @core.DrawImage(run) => {
      assert_eq(run.source, expected_source)
      assert_true(run.source.has_prefix("data:image/png;base64,"))
      assert_eq(
        run.frame,
        @core.Rect::new(x=4.0, y=5.0, width=64.0, height=32.0),
      )
      assert_eq(run.opacity, 1.0)
      assert_eq(run.fit, @core.ImageFit::Stretch)
      assert_eq(run.src_rect, None)
    }
    _ => fail("expected DrawImage")
  }

  let untinted_source = match
    @core.RgbaBuffer::from_rgba(
      width=1,
      height=1,
      pixels=b"\x0A\x14\x1E\x80".to_fixedarray(),
    ) {
    Some(buffer) =>
      "data:image/png;base64," + @base64.encode(buffer.to_png_bytes()[:])
    None => fail("expected valid source RGBA buffer")
  }
  paint_surface.draw_image(image, 0.0, 0.0, 100.0, 50.0, 0.5, None)
  paint_surface.draw_image(image, 0.0, 0.0, 0.0, 50.0, 0.5, None)
  let updated = surface.commands()
  assert_eq(updated.length(), 2)
  match updated[1] {
    @core.DrawImage(run) => {
      assert_eq(run.source, untinted_source)
      assert_eq(run.opacity, 0.5)
      assert_eq(
        run.frame,
        @core.Rect::new(x=0.0, y=0.0, width=100.0, height=50.0),
      )
    }
    _ => fail("expected untinted DrawImage")
  }
  assert_true(has_diagnostic(surface, "image_source_async_loading"))
}

///|
test "clip_path transforms bounds and clip_end balances active clips" {
  let surface = @moui_host.MoUISurface::new()
  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  let paint_surface = surface as &@p5.Surface

  let path = @p5.Path::new()
  path.rect_at(10.0, 20.0, 30.0, 40.0)
  paint_surface.set_transform({
    a: 2.0,
    b: 1.0,
    c: 0.0,
    d: 3.0,
    tx: 5.0,
    ty: 7.0,
  })
  paint_surface.clip_path(path)
  let commands = surface.commands()
  assert_eq(commands.length(), 1)
  match commands[0] {
    @core.PushClip(rect) =>
      assert_eq(rect, @core.Rect::new(x=25.0, y=77.0, width=60.0, height=150.0))
    _ => fail("expected transformed PushClip")
  }
  assert_eq(surface.diagnostics().length(), 1)
  assert_true(has_diagnostic(surface, "clip_path_web_bounds_only"))

  paint_surface.clip_end()
  assert_eq(surface.command_count(), 2)
  assert_true(surface.commands()[1] is @core.PopClip)
  paint_surface.clip_end()
  assert_eq(surface.command_count(), 2)

  paint_surface.set_transform(@p5.Matrix::identity())
  let inner = @p5.Path::new()
  inner.rect_at(0.0, 0.0, 5.0, 5.0)
  paint_surface.clip_path(path)
  paint_surface.clip_path(inner)
  paint_surface.clip_end()
  paint_surface.clip_end()
  let balanced = surface.commands()
  assert_eq(balanced.length(), 6)
  match balanced[2] {
    @core.PushClip(rect) =>
      assert_eq(rect, @core.Rect::new(x=10.0, y=20.0, width=30.0, height=40.0))
    _ => fail("expected untransformed PushClip")
  }
  match balanced[3] {
    @core.PushClip(rect) =>
      assert_eq(rect, @core.Rect::new(x=0.0, y=0.0, width=5.0, height=5.0))
    _ => fail("expected inner PushClip")
  }
  assert_true(balanced[4] is @core.PopClip)
  assert_true(balanced[5] is @core.PopClip)
  assert_eq(surface.diagnostics().length(), 1)
}

///|
test "fill_text maps font alignment baseline and stroke diagnostics" {
  let text_system = @core.TextSystem::new(id="surface-test-text-system", measure=input => {
    let width = if input.text == "Mg" { 20.0 } else { 50.0 }
    @core.TextLayoutResult::{
      size: @core.Size::new(width~, height=24.0),
      baseline: 18.0,
      caret_positions: [],
    }
  })
  let surface = @moui_host.MoUISurface::new()
  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  surface.bind_text_system(text_system)
  let paint_surface = surface as &@p5.Surface
  let font = @p5.FontSpec::new(
    family="Inter",
    size=20.0,
    weight=600,
    italic=true,
    leading=30.0,
    letter_spacing=1.5,
  )

  assert_true(test_close(paint_surface.measure_width("Hello", font), 50.0))
  let metrics = paint_surface.text_metrics(font)
  assert_eq(metrics.width, 0.0)
  assert_eq(metrics.height, 24.0)
  assert_eq(metrics.ascent, 18.0)
  assert_eq(metrics.descent, 6.0)
  assert_eq(metrics.line_gap, 6.0)
  assert_eq(surface.diagnostics().length(), 0)

  let fill_color = @p5.Color::rgb(20.0, 40.0, 60.0, a=128.0)
  paint_surface.fill_text(
    "Hello",
    100.0,
    50.0,
    fill_color,
    Some(@p5.Color::black()),
    2.0,
    font,
    @p5.HAlign::HCenter,
    @p5.VAlign::VCenter,
  )
  paint_surface.fill_text(
    "Hello",
    100.0,
    50.0,
    fill_color,
    None,
    0.0,
    font,
    @p5.HAlign::Right,
    @p5.VAlign::Bottom,
  )
  paint_surface.fill_text(
    "Hello",
    100.0,
    50.0,
    fill_color,
    None,
    0.0,
    font,
    @p5.HAlign::Left,
    @p5.VAlign::Top,
  )
  paint_surface.fill_text(
    "Hello",
    100.0,
    50.0,
    fill_color,
    None,
    0.0,
    font,
    @p5.HAlign::Left,
    @p5.VAlign::Baseline,
  )

  assert_eq(surface.command_count(), 4)
  assert_eq(surface.diagnostics().length(), 1)
  assert_true(has_diagnostic(surface, "text_stroke_ignored_by_moui_web"))

  let expected_color = @core.Color::rgba(
    r=20.0 / 255.0,
    g=40.0 / 255.0,
    b=60.0 / 255.0,
    a=128.0 / 255.0,
  )
  let expected_font = @core.FontSpec::new(
    families=@core.FontFamilyStack::named("Inter"),
    size=20.0,
    weight=600,
    style=@core.FontStyle::Italic,
    line_height=30.0,
    letter_spacing=1.5,
  )
  let commands = surface.commands()
  match commands[0] {
    @core.DrawText(run) => {
      assert_eq(run.text, "Hello")
      assert_eq(run.align, @core.TextAlign::TextCenter)
      assert_eq(run.color, expected_color)
      assert_eq(run.stroke_color, Some(@core.Color::black()))
      assert_eq(run.stroke_width, 2.0)
      assert_eq(run.font, expected_font)
      assert_true(test_close(run.frame.origin.x, 75.0))
      assert_true(test_close(run.frame.origin.y, 36.0))
      assert_true(test_close(run.frame.size.width, 50.0))
      assert_true(test_close(run.frame.size.height, 24.0))
    }
    _ => fail("expected centered DrawText")
  }
  match commands[1] {
    @core.DrawText(run) => {
      assert_eq(run.align, @core.TextAlign::TextEnd)
      assert_eq(run.stroke_color, None)
      assert_true(test_close(run.frame.origin.x, 50.0))
      assert_true(test_close(run.frame.origin.y, 24.0))
    }
    _ => fail("expected right/bottom DrawText")
  }
  match commands[2] {
    @core.DrawText(run) => {
      assert_eq(run.align, @core.TextAlign::TextStart)
      assert_true(test_close(run.frame.origin.x, 100.0))
      assert_true(test_close(run.frame.origin.y, 48.0))
    }
    _ => fail("expected left/top DrawText")
  }
  match commands[3] {
    @core.DrawText(run) => {
      assert_eq(run.align, @core.TextAlign::TextStart)
      assert_true(test_close(run.frame.origin.x, 100.0))
      assert_true(test_close(run.frame.origin.y, 30.0))
    }
    _ => fail("expected left/baseline DrawText")
  }
}

///|
test "measure_width and text_metrics use TextSystem or explicit fallback" {
  let surface = @moui_host.MoUISurface::new()
  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  let paint_surface = surface as &@p5.Surface
  let font = @p5.FontSpec::new(size=20.0)

  assert_true(test_close(paint_surface.measure_width("Hi", font), 22.0))
  let metrics = paint_surface.text_metrics(font)
  assert_eq(metrics.width, 0.0)
  assert_eq(metrics.height, 25.0)
  assert_eq(metrics.ascent, 16.0)
  assert_eq(metrics.descent, 9.0)
  assert_eq(metrics.line_gap, 0.0)
  assert_eq(surface.diagnostics().length(), 2)
  assert_true(has_diagnostic(surface, "measure_width_fallback"))
  assert_true(has_diagnostic(surface, "text_metrics_fallback"))

  surface.clear_diagnostics()
  assert_eq(surface.diagnostics().length(), 0)
  let custom_system = @core.TextSystem::new(id="metrics-provider", measure=_input => @core.TextLayoutResult::{
    size: @core.Size::new(width=44.0, height=28.0),
    baseline: 21.0,
    caret_positions: [],
  })
  surface.bind_text_system(custom_system)
  assert_true(test_close(paint_surface.measure_width("Provider", font), 44.0))
  let custom_metrics = paint_surface.text_metrics(font)
  assert_eq(custom_metrics.height, 28.0)
  assert_eq(custom_metrics.ascent, 21.0)
  assert_eq(custom_metrics.descent, 7.0)
  assert_eq(custom_metrics.line_gap, 0.0)
  assert_eq(surface.diagnostics().length(), 0)
}

///|
test "set_blend_mode maps every mode and classifies WebGPU fallbacks" {
  let cases : Array[(@p5.BlendMode, @core.BlendMode, Bool)] = [
    (@p5.BlendMode::Blend, @core.BlendMode::SourceOver, false),
    (@p5.BlendMode::Multiply, @core.BlendMode::Multiply, false),
    (@p5.BlendMode::Screen, @core.BlendMode::Screen, false),
    (@p5.BlendMode::Overlay, @core.BlendMode::Overlay, false),
    (@p5.BlendMode::Darken, @core.BlendMode::Darken, false),
    (@p5.BlendMode::Lighten, @core.BlendMode::Lighten, false),
    (@p5.BlendMode::Add, @core.BlendMode::Add, true),
    (@p5.BlendMode::Difference, @core.BlendMode::Difference, true),
    (@p5.BlendMode::Exclusion, @core.BlendMode::Exclusion, true),
    (@p5.BlendMode::HardLight, @core.BlendMode::HardLight, true),
    (@p5.BlendMode::SoftLight, @core.BlendMode::SoftLight, true),
    (@p5.BlendMode::Dodge, @core.BlendMode::ColorDodge, true),
    (@p5.BlendMode::Burn, @core.BlendMode::ColorBurn, true),
  ]
  for (mode, expected_blend, expects_fallback) in cases {
    let surface = @moui_host.MoUISurface::new()
    let context = @common.PaintContext::new()
    surface.bind_frame(context)
    let paint_surface = surface as &@p5.Surface
    paint_surface.set_blend_mode(mode)
    if expects_fallback {
      assert_eq(surface.diagnostics().length(), 1)
      assert_true(has_diagnostic(surface, "blend_mode_webgpu_alpha_fallback"))
    } else {
      assert_eq(surface.diagnostics().length(), 0)
    }
    paint_surface.fill_rect(0.0, 0.0, 1.0, 1.0, @p5.Color::white())
    let commands = surface.commands()
    match mode {
      @p5.BlendMode::Blend => {
        assert_eq(expected_blend, @core.BlendMode::SourceOver)
        assert_eq(commands.length(), 1)
        assert_true(commands[0] is @core.FillRect(_, _))
      }
      _ => {
        assert_eq(commands.length(), 3)
        match commands[0] {
          @core.PushLayer(layer) => {
            assert_eq(layer.blend_mode, expected_blend)
            assert_eq(layer.opacity, 1.0)
            assert_eq(layer.mask, @core.LayerMask::NoMask)
            assert_true(layer.offscreen)
          }
          _ => fail("expected PushLayer for non-default blend")
        }
        assert_true(commands[1] is @core.FillRect(_, _))
        assert_eq(commands[2], @core.PopLayer)
      }
    }
  }
}

///|
test "set_smoothing records unsupported draw command diagnostic" {
  let surface = @moui_host.MoUISurface::new()
  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  let paint_surface = surface as &@p5.Surface

  paint_surface.set_smoothing(false)
  assert_eq(surface.diagnostics().length(), 1)
  assert_true(
    has_diagnostic(surface, "smoothing_unsupported_by_moui_draw_commands"),
  )
  paint_surface.set_smoothing(true)
  assert_eq(surface.diagnostics().length(), 1)
  paint_surface.save()
  paint_surface.set_smoothing(false)
  paint_surface.restore()
  assert_eq(surface.diagnostics().length(), 1)
  paint_surface.fill_rect(0.0, 0.0, 1.0, 1.0, @p5.Color::white())
  assert_eq(surface.command_count(), 1)
  assert_true(surface.commands()[0] is @core.FillRect(_, _))
  surface.clear_diagnostics()
  assert_eq(surface.diagnostics().length(), 0)
}

///|
test "non-finite values sanitize to finite geometry colors fonts and text" {
  let infinity = 1.0e309
  let nan = infinity - infinity
  let raw_matrix : @p5.Matrix = {
    a: nan,
    b: infinity,
    c: -infinity,
    d: nan,
    tx: infinity,
    ty: -infinity,
  }
  let raw_color : @p5.Color = { r: nan, g: infinity, b: -infinity, a: nan, }
  let raw_path = @p5.Path::new()
  raw_path.commands().push(@p5.MoveTo(infinity, nan))
  raw_path.commands().push(@p5.LineTo(-infinity, infinity))
  raw_path
  .commands()
  .push(@p5.CubicTo(nan, infinity, -infinity, nan, infinity, -infinity))

  let surface = @moui_host.MoUISurface::new()
  let context = @common.PaintContext::new()
  surface.bind_frame(context)
  surface.set_frame_bounds(
    @core.Rect::new(x=nan, y=infinity, width=-infinity, height=nan),
  )
  let paint_surface = surface as &@p5.Surface
  paint_surface.set_transform(raw_matrix)
  paint_surface.fill_path(raw_path, raw_color)
  paint_surface.stroke_path(
    raw_path,
    raw_color,
    infinity,
    @p5.StrokeCap::Project,
    @p5.StrokeJoin::RoundJoin,
  )
  paint_surface.fill_rect(nan, infinity, -infinity, nan, raw_color)
  paint_surface.fill_rounded_rect(
    nan,
    infinity,
    -infinity,
    nan,
    infinity,
    raw_color,
  )
  paint_surface.stroke_rounded_rect(
    nan,
    infinity,
    -infinity,
    nan,
    infinity,
    raw_color,
    nan,
  )
  paint_surface.clear_rect(nan, infinity, -infinity, nan)
  paint_surface.draw_image(
    @p5.Image::new(2, 2),
    nan,
    infinity,
    -infinity,
    nan,
    infinity,
    None,
  )
  paint_surface.clip_path(raw_path)
  paint_surface.fill_text(
    "x",
    nan,
    infinity,
    raw_color,
    None,
    infinity,
    @p5.FontSpec::new(size=nan),
    @p5.HAlign::Left,
    @p5.VAlign::Top,
  )
  paint_surface.clip_end()

  assert_eq(surface.command_count(), 21)
  assert_eq(surface.diagnostics().length(), 4)
  assert_true(has_diagnostic(surface, "clear_rect_scoped_web_limitation"))
  assert_true(has_diagnostic(surface, "clip_path_web_bounds_only"))
  assert_true(has_diagnostic(surface, "measure_width_fallback"))
  assert_true(has_diagnostic(surface, "text_metrics_fallback"))

  let sanitized_color = @core.Color::rgba(r=0.0, g=1.0, b=0.0, a=0.0)
  let commands = surface.commands()
  match commands[0] {
    @core.PushTransform(transform) =>
      assert_eq(transform, @core.Transform2D::{
        a: 0.0,
        b: 0.0,
        c: 0.0,
        d: 0.0,
        tx: 0.0,
        ty: 0.0,
      })
    _ => fail("expected sanitized PushTransform")
  }
  match commands[1] {
    @core.DrawPath(spec) => {
      assert_eq(spec.verbs, [
        @core.PathVerb::MoveTo(@core.Point::new(x=0.0, y=0.0)),
        @core.PathVerb::LineTo(@core.Point::new(x=0.0, y=0.0)),
        @core.PathVerb::CubicTo(
          @core.Point::new(x=0.0, y=0.0),
          @core.Point::new(x=0.0, y=0.0),
          @core.Point::new(x=0.0, y=0.0),
        ),
      ])
      assert_eq(spec.fill, Some(@core.Brush::solid(sanitized_color)))
      assert_eq(spec.stroke, None)
      assert_eq(spec.stroke_width, 0.0)
    }
    _ => fail("expected sanitized filled path")
  }
  match commands[4] {
    @core.DrawPath(spec) => {
      assert_eq(spec.fill, None)
      assert_eq(spec.stroke, Some(@core.Brush::solid(sanitized_color)))
      assert_eq(spec.stroke_width, 0.0)
      assert_eq(spec.stroke_cap, Some(@core.StrokeCap::Butt))
      assert_eq(spec.stroke_join, Some(@core.StrokeJoin::Round))
    }
    _ => fail("expected sanitized stroked path")
  }
  match commands[7] {
    @core.FillRect(rect, color) => {
      assert_eq(rect, @core.Rect::new(x=0.0, y=0.0, width=0.0, height=0.0))
      assert_eq(color, sanitized_color)
    }
    _ => fail("expected sanitized FillRect")
  }
  match commands[10] {
    @core.FillRoundedRect(rounded, color) => {
      assert_eq(
        rounded,
        @core.RoundedRect::new(
          rect=@core.Rect::new(x=0.0, y=0.0, width=0.0, height=0.0),
          radius=0.0,
        ),
      )
      assert_eq(color, sanitized_color)
    }
    _ => fail("expected sanitized FillRoundedRect")
  }
  match commands[13] {
    @core.StrokeRoundedRect(rounded, color, width) => {
      assert_eq(
        rounded,
        @core.RoundedRect::new(
          rect=@core.Rect::new(x=0.0, y=0.0, width=0.0, height=0.0),
          radius=0.0,
        ),
      )
      assert_eq(color, sanitized_color)
      assert_eq(width, 0.0)
    }
    _ => fail("expected sanitized StrokeRoundedRect")
  }
  assert_eq(commands[15], @core.Clear(@core.Color::transparent()))
  match commands[16] {
    @core.PushClip(rect) =>
      assert_eq(rect, @core.Rect::new(x=0.0, y=0.0, width=0.0, height=0.0))
    _ => fail("expected sanitized PushClip")
  }
  match commands[18] {
    @core.DrawText(run) => {
      assert_eq(run.text, "x")
      assert_eq(run.align, @core.TextAlign::TextStart)
      assert_eq(run.color, sanitized_color)
      assert_eq(run.stroke_color, None)
      assert_eq(run.stroke_width, 0.0)
      assert_eq(run.font.size, 14.0)
      assert_eq(run.font.line_height, Some(17.0))
      assert_eq(run.font.letter_spacing, Some(0.0))
      assert_true(test_close(run.frame.origin.x, 0.0))
      assert_true(test_close(run.frame.origin.y, -2.8))
      assert_true(test_close(run.frame.size.width, 7.7))
      assert_true(test_close(run.frame.size.height, 17.5))
    }
    _ => fail("expected sanitized DrawText")
  }
  assert_true(commands[2] is @core.PopTransform)
  assert_true(commands[5] is @core.PopTransform)
  assert_true(commands[8] is @core.PopTransform)
  assert_true(commands[11] is @core.PopTransform)
  assert_true(commands[14] is @core.PopTransform)
  assert_true(commands[17] is @core.PushTransform(_))
  assert_true(commands[19] is @core.PopTransform)
  assert_eq(commands[20], @core.PopClip)
}

///|
test "bind_frame resets transform blend and clip state for the new context" {
  let surface = @moui_host.MoUISurface::new()
  let first_context = @common.PaintContext::new()
  surface.bind_frame(first_context)
  surface.set_frame_bounds(
    @core.Rect::new(x=-10.0, y=-20.0, width=-30.0, height=-40.0),
  )
  let paint_surface = surface as &@p5.Surface
  paint_surface.set_transform(@p5.Matrix::scaling(2.0, 3.0))
  paint_surface.set_blend_mode(@p5.BlendMode::Multiply)
  let path = @p5.Path::new()
  path.rect_at(0.0, 0.0, 10.0, 10.0)
  paint_surface.clip_path(path)
  paint_surface.fill_rect(1.0, 1.0, 2.0, 2.0, @p5.Color::white())
  assert_eq(surface.command_count(), 6)
  assert_eq(first_context.commands.length(), 6)
  assert_eq(surface.diagnostics().length(), 1)

  let second_context = @common.PaintContext::new()
  surface.bind_frame(second_context)
  assert_eq(surface.command_count(), 0)
  assert_eq(surface.commands().length(), 0)
  assert_eq(first_context.commands.length(), 6)
  assert_true(has_diagnostic(surface, "clip_path_web_bounds_only"))
  paint_surface.clip_end()
  assert_eq(surface.command_count(), 0)
  paint_surface.fill_rect(3.0, 4.0, 5.0, 6.0, @p5.Color::black())
  assert_eq(surface.command_count(), 1)
  match surface.commands()[0] {
    @core.FillRect(rect, color) => {
      assert_eq(rect, @core.Rect::new(x=3.0, y=4.0, width=5.0, height=6.0))
      assert_eq(color, @core.Color::black())
    }
    _ => fail("expected identity transform and default blend")
  }
  surface.clear_diagnostics()
  assert_eq(surface.diagnostics().length(), 0)
}
