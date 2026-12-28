///|
fn probe_program() -> @core.Program[Int32, Int32] {
  @core.Program::simple(init=0, update=(model, message) => model + message, view=_model => {
    @views.canvas(
      measure=_constraints => @core.Size::new(width=960.0, height=540.0),
      draw=(context, frame) => {
        @views.fill_rect(context, frame, @core.Color::rgba(r=0.1, g=0.2, b=0.3))
      },
    )
  })
}

///|
#export_name("_start")
pub fn start() -> Unit {
  @apphost.run_app(
    "Probe",
    @runtime.new_program_with_dimensions(
      program=probe_program(),
      width=960.0,
      height=540.0,
    ),
  )
  .render_all(@moui_web_renderer.from_env())
  .backend(@web.entry())
  .run()
}

///|
#export_name("web_dispatch_event")
pub fn web_dispatch_event(
  kind : Int32,
  raw_id : Int32,
  arg0 : Int32,
  arg1 : Int32,
  argd : Double,
  text_id : Int32,
) -> Unit {
  @web.web_dispatch_event(kind, raw_id, arg0, arg1, argd, text_id)
}

///|
#export_name("web_dispatch_pointer_input")
pub fn web_dispatch_pointer_input(
  raw_id : Int32,
  kind : Int32,
  x_px : Double,
  y_px : Double,
  delta_x_px : Double,
  delta_y_px : Double,
  button : Int32,
  modifiers : Int32,
  pointer_id : Int32,
  pressure : Double,
) -> Int32 {
  @web.web_dispatch_pointer_input(
    raw_id, kind, x_px, y_px, delta_x_px, delta_y_px, button, modifiers, pointer_id,
    pressure,
  )
}

///|
#export_name("web_dispatch_route")
pub fn web_dispatch_route(source_code : Int32, text_id : Int32) -> Unit {
  @web.web_dispatch_route(source_code, text_id)
}

///|
#export_name("web_dispatch_semantics_action")
pub fn web_dispatch_semantics_action(
  raw_id : Int32,
  node_id_text_id : Int32,
  generation_text_id : Int32,
  action_code : Int32,
  value_id : Int32,
  direction_code : Int32,
) -> Unit {
  @web.web_dispatch_semantics_action(
    raw_id, node_id_text_id, generation_text_id, action_code, value_id, direction_code,
  )
}
