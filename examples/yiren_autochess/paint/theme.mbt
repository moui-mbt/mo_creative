///|
/// Ink, talisman, and qi-light palette for the Yiren Autochess poster.
/// Every visual is procedural; there are no image, audio, or font assets.

///|
pub let font_serif : String = "serif"

///|
pub let font_system : String = "sans-serif"

///|
pub fn rgba(r : Double, g : Double, b : Double, a : Double) -> @p5.Color {
  @p5.Color::rgb(r, g, b, a~)
}

///|
pub fn rgb(r : Double, g : Double, b : Double) -> @p5.Color {
  @p5.Color::rgb(r, g, b)
}

///|
pub let ink_bg : @p5.Color = rgb(7.0, 11.0, 17.0)

///|
pub let ink_deep : @p5.Color = rgb(10.0, 16.0, 24.0)

///|
pub let ink_panel : @p5.Color = rgba(16.0, 24.0, 33.0, 228.0)

///|
pub let ink_panel_soft : @p5.Color = rgba(22.0, 32.0, 42.0, 178.0)

///|
pub let paper : @p5.Color = rgb(234.0, 226.0, 208.0)

///|
pub let paper_dim : @p5.Color = rgb(166.0, 160.0, 146.0)

///|
pub let gold : @p5.Color = rgb(214.0, 174.0, 98.0)

///|
pub let gold_soft : @p5.Color = rgba(214.0, 174.0, 98.0, 88.0)

///|
pub let cinnabar : @p5.Color = rgb(194.0, 66.0, 52.0)

///|
pub let cinnabar_dark : @p5.Color = rgb(112.0, 32.0, 30.0)

///|
pub let qi : @p5.Color = rgb(96.0, 218.0, 204.0)

///|
pub let qi_soft : @p5.Color = rgba(96.0, 218.0, 204.0, 68.0)

///|
pub let jade : @p5.Color = rgb(104.0, 198.0, 148.0)

///|
pub let blood : @p5.Color = rgb(218.0, 82.0, 76.0)

///|
pub let muted : @p5.Color = rgba(176.0, 184.0, 190.0, 214.0)

///|
pub let shadow : @p5.Color = rgba(0.0, 0.0, 0.0, 130.0)

///|
pub let element_colors : Array[@p5.Color] = [
  rgb(214.0, 174.0, 98.0),
  rgb(104.0, 198.0, 148.0),
  rgb(96.0, 180.0, 226.0),
  rgb(214.0, 92.0, 68.0),
  rgb(174.0, 146.0, 190.0),
]

///|
pub fn element_color(pos : Int32) -> @p5.Color {
  element_colors[pos.max(0) % 5]
}

///|
pub fn faction_color(faction : @game.Faction) -> @p5.Color {
  let (r, g, b) = @game.faction_color(faction)
  rgb(r.to_double(), g.to_double(), b.to_double())
}

///|
pub fn role_symbol(role : @game.Role) -> String {
  match role {
    @game.Melee => "刃"
    @game.Ranged => "矢"
    @game.Mage => "符"
    @game.Assassin => "影"
    @game.Guardian => "盾"
  }
}

///|
pub fn star_text(star : Int32) -> String {
  match star.max(1).min(3) {
    2 => "二星"
    3 => "三星"
    _ => "一星"
  }
}

///|
pub fn pct(value : Double) -> String {
  let rounded = (value * 100.0).round().to_int()
  "\{rounded}%"
}

///|
pub fn one_decimal(value : Double) -> String {
  let scaled = (value * 10.0).round().to_int()
  let whole = scaled / 10
  let fraction = scaled.abs() % 10
  "\{whole}.\{fraction}"
}

///|
pub fn clamp01(value : Double) -> Double {
  value.max(0.0).min(1.0)
}
