# HatDots cross-OS parity

Close the parity gaps found in the 2026 audit so Omarchy, macOS and Windows
feel the same. Omarchy (Linux) is the reference machine. HatDots is a PUBLIC
repo: no secrets, tokens, private hostnames or IPs may be committed.

## Specs

- S1 Pending work-tree changes are reviewed and committed: "Sí, revisalos y commitealos" — "En commits separados por tema". Changes: common/ghostty/config, common/nvim/lua/config/options.lua, common/tmux/tmux.conf, os/omarchy/hypr/autostart.lua, os/omarchy/hypr/bindings.lua, and untracked common/nvim/lua/config/remote_clipboard.lua, os/omarchy/bin/hatdots-audio-fix, os/omarchy/bin/hatdots-audio-toggle, os/omarchy/hypr/windowrules.lua (.codegraph/ is a local index and must be gitignored, not committed).
- S2 "Git + SSH config compartida" — "common/git y common/ssh, linkeados en los 3 SO (sin secretos)".
- S3 "mise para runtimes" — "Módulo mise + config global de versiones en los 3 SO".
- S4 "Windows: fzf y CI/shellcheck" — "fzf por winget, dry-run Linux y shellcheck en CI".

## Tasks

- T1 (S1) review + commit pending changes by topic. Route: worker. Commit: 3247d25, d54c02d, bd3e6a4, 3c9449b, 670f75a
- T2 (S4 CI part) Linux dry-run job + shellcheck in .github/workflows. Route: worker (parallel with T1). Commit: 54dbad1
- T3 (S2) shared git config (7019ca8, inline) + hat-ssh encrypted ssh config (worker). Commit: 7019ca8, e209356
- T4 (S3) mise module. Route: inline. Commit: 7019ca8
- T5 (S4 fzf part) fzf on Windows via winget. Route: inline. Commit: 7019ca8

## Log

- L1 User: "Quiero saber si tenemos un dots profesional o si nos faltaria algo para poder conservar lo mismo en todos los SO". Selected gaps: "Git + SSH config compartida", "mise para runtimes", "Windows: fzf y CI/shellcheck"; pending changes: "Sí, revisalos y commitealos".
- L2 Engram mirror unavailable (runtime contract error); this file is the only tracker.
- L3 User decisions: read configs "Sí, leelas"; SSH "Hosts al repo privado cifrado"; git per-machine "~/.gitconfig.local incluido". Safety policy blocks the agent from reading ~/.ssh, so hat-ssh is built and tested only against temp HOME fixtures.
- L4 Applied git+mise links on Omarchy (backup-then-link); `git config alias.st` resolves via the symlink. Windows winget lines don't show in a cross-OS dry-run from Linux (installer skips them), not verified.
