-- Extra autostart processes.
-- o.launch_on_start("my-service")

-- HatDots: notify newsboat's unread count once the desktop has settled
-- (was `hl.on("hyprland.start", ...)` under the old hl.* API; the current
-- o.exec_on_start() is its direct replacement).
o.exec_on_start("sleep 5 && hat-news")

-- Fix audio: headphone level and no auto-mute (Realtek ALC897). The script
-- finds the card by codec, so it survives card re-numbering, and does nothing
-- on machines without this codec.
o.exec_on_start("hatdots-audio-fix")
