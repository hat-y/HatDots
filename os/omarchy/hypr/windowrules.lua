-- HatDots window rules (loaded from ~/.config/hypr/hyprland.lua)

-- Translator popup: small floating window on the right.
hl.window_rule({ match = { class = "com.alacritty.translator" }, float = true })
hl.window_rule({ match = { class = "com.alacritty.translator" }, size = "58ch 20ch" })
hl.window_rule({ match = { class = "com.alacritty.translator" }, move = "100% 50%" })
hl.window_rule({ match = { class = "com.alacritty.translator" }, pin = true })
hl.window_rule({ match = { class = "com.alacritty.translator" }, animation = "popin 80" })

-- Eco listen: tira chica abajo a la izquierda. No roba el foco de Cursor.
hl.window_rule({
  match = { class = "eco-listen-hud" },
  float = true,
  pin = true,
  no_focus = true,
  border_size = 0,
  size = { 440, 96 },
  move = "12 monitor_h-110",
})
