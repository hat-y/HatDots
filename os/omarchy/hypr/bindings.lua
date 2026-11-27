-- Application bindings.
o.rebind("SUPER + RETURN", "Terminal (Ghostty)", "hatdots-launch-terminal")
o.rebind("SUPER + ALT + RETURN", "Tmux (workspace)", "hatdots-launch-terminal-tmux")
o.rebind("SUPER + SHIFT + RETURN", "Browser", { omarchy = "browser" })
o.rebind("SUPER + ALT + A", "Audio: speaker / headset", "hatdots-audio-toggle")
o.rebind("SUPER + SHIFT + F", "File manager", { omarchy = "nautilus" })
o.rebind("SUPER + ALT + SHIFT + F", "File manager (cwd)", { omarchy = "nautilus-cwd" })
o.rebind("SUPER + SHIFT + B", "Browser", { omarchy = "browser" })
o.rebind("SUPER + SHIFT + ALT + B", "Browser (private)", { omarchy = "browser --private" })
o.rebind("SUPER + SHIFT + M", "Music", { launch = "spotifast", focus = "spotifast" })
o.rebind("SUPER + SHIFT + ALT + M", "Music TUI", { tui = "cliamp", focus = true })
o.rebind("SUPER + SHIFT + N", "Editor", { omarchy = "editor" })
o.rebind("SUPER + SHIFT + D", "Docker", { tui = "lazydocker" })
o.rebind("SUPER + SHIFT + G", "Signal", { launch = "signal-desktop", focus = "^signal$" })
o.rebind("SUPER + SHIFT + O", "Obsidian", { launch = "obsidian", focus = "^obsidian$" })
o.rebind("SUPER + SHIFT + W", "Typora", { launch = "typora --enable-wayland-ime" })
o.rebind("SUPER + SHIFT + SLASH", "Passwords", { launch = "1password" })

-- Web app bindings.
o.rebind("SUPER + SHIFT + A", "ChatGPT", { webapp = "https://chatgpt.com" })
o.rebind("SUPER + SHIFT + ALT + A", "Grok", { webapp = "https://grok.com" })
o.rebind("SUPER + SHIFT + C", "Calendar", { webapp = "https://app.hey.com/calendar/weeks/" })
o.rebind("SUPER + SHIFT + E", "Email", { webapp = "https://app.hey.com" })
o.rebind("SUPER + SHIFT + Y", "YouTube", { webapp = "https://youtube.com/" })
o.rebind("SUPER + SHIFT + ALT + G", "WhatsApp", { webapp = "https://web.whatsapp.com/", focus = true })
o.rebind("SUPER + SHIFT + CTRL + G", "Google Messages", { webapp = "https://messages.google.com/web/conversations", focus = true })
o.rebind("SUPER + SHIFT + P", "Google Photos", { webapp = "https://photos.google.com/", focus = true })
o.rebind("SUPER + SHIFT + S", "Google Maps", { webapp = "https://maps.google.com/", focus = true })
o.rebind("SUPER + SHIFT + X", "X", { webapp = "https://x.com/" })
o.rebind("SUPER + SHIFT + ALT + X", "X Post", { webapp = "https://x.com/compose/post" })

-- Add extra bindings below.
-- o.bind("SUPER + SHIFT + R", "SSH", "alacritty -e ssh your-server")
o.rebind("SUPER + ALT + R", "Meet recording (toggle)", "meet-rec toggle")

-- Overwrite existing bindings with hl.unbind() first if needed.
-- hl.unbind("SUPER + SPACE")
-- o.bind("SUPER + SPACE", "Omarchy menu", "omarchy-menu")

-- Logitech MX Keys examples:
-- o.bind("SUPER + SHIFT + S", nil, "omarchy-capture-screenshot")
-- o.bind("SUPER + H", nil, "voxtype record toggle")
-- o.bind("SUPER + PERIOD", nil, { omarchy = "walker -m symbols" })

-- Translator popup (floating Alacritty).
-- [eco-listen] disabled: hl.bind("SUPER + Z", hl.dsp.exec_cmd("omarchy-translator"), { description = "Translator" })





-- BEGIN voice-agent (optional: hold SUPER + Z to talk to Cursor, hear the answer)
-- Hold to record, release to send; press again while it talks to interrupt.
-- Only bound when voice-agent is installed (code: ~/projects/voxmind,
-- desktop-agent/voice-agent linked to ~/.local/bin/voice-agent). Without it,
-- SUPER + Z keeps its default behaviour. Alt + Space stays Omarchy dictation.
local voice_agent = os.getenv("HOME") .. "/.local/bin/voice-agent"
local voice_agent_file = io.open(voice_agent, "r")
if voice_agent_file then
  voice_agent_file:close()
  hl.unbind("SUPER + Z")
  o.bind_hold("SUPER + Z",
    "Voice agent: listen", voice_agent .. " start",
    "Voice agent: send", voice_agent .. " stop")
end
-- END voice-agent

-- BEGIN shoin (optional: Shoin on HatNotes, floating)
--   SUPER + ALT + N          Shoin's start screen in ~/HatNotes: i writes a new
--                            note (:w name.md saves it), Space f e browses files
--   SUPER + ALT + SHIFT + N  the `notes` finder (names, ctrl-g inside the notes);
--                            closing a note comes back to it, Esc closes the window
--   SUPER + ALT + CTRL + N   the new-note menu (`notes --new`, same as ctrl-n in
--                            `notes`); the note opens in Shoin, closing it or Esc
--                            closes the window
-- The finder runs fish without config.fish (no prompt, no mise trust question),
-- loading only the functions. Only bound when shoin is installed (module "shoin").
local home = os.getenv("HOME")
local shoin_file = io.open(home .. "/.local/bin/shoin", "r")
if shoin_file then
  shoin_file:close()
  local shoin_window = "ghostty --class=org.hatdots.shoin --working-directory=" .. home .. "/HatNotes -e "
  o.rebind("SUPER + ALT + N", "Notes (Shoin)", o.launch(shoin_window .. home .. "/.local/bin/shoin"))
  o.rebind("SUPER + ALT + SHIFT + N", "Find notes (Shoin)", o.launch(shoin_window
    .. "fish --no-config -c 'set -p fish_function_path " .. home .. "/.config/fish/functions; notes --loop'"))
  o.rebind("SUPER + ALT + CTRL + N", "New note (Shoin)", o.launch(shoin_window
    .. "fish --no-config -c 'set -p fish_function_path " .. home .. "/.config/fish/functions; notes --new'"))
  -- Centered floating column for that window.
  hl.window_rule({ match = { class = "org.hatdots.shoin" }, float = true })
  hl.window_rule({ match = { class = "org.hatdots.shoin" }, size = "monitor_w*0.6 monitor_h*0.85" })
  hl.window_rule({ match = { class = "org.hatdots.shoin" }, center = true })
end
-- END shoin

-- BEGIN omamail (optional: SUPER + SHIFT + E opens Omamail, + ALT writes a new email)
-- The same bindings Omamail's "default mail client" setting writes, kept here
-- instead: its script rewrites bindings.lua with mv, which would replace this
-- symlinked file. Only bound when the plugin is installed (module "mail").
local omamail_dir = io.open(os.getenv("HOME") .. "/.config/omarchy/plugins/omamail/manifest.json", "r")
if omamail_dir then
  omamail_dir:close()
  o.rebind("SUPER + SHIFT + E", "Email", "omarchy-shell shell summon omamail '{}'")
  o.rebind("SUPER + SHIFT + ALT + E", "New email", "omarchy-shell shell summon omamail '{\"compose\":true}'")
end
-- END omamail
