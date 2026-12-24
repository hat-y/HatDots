-- Omarchy-like launches for OmniWM.
-- The tiling modifier on this Mac is Control+Option (not Command).
-- Omarchy's Super+Return opens the terminal; this is that key.

omniwm.keymap.set(
	"Control+Option+Return",
	omniwm.act.openApp("com.mitchellh.ghostty"),
	{ label = "Ghostty" }
)
