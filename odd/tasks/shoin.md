# Shoin: distraction-free Markdown reader/editor next to nvim + Obsidian

Shoin (github.com/nol00p/Shoin, v0.2.4, Rust, AUR `shoin`) reads and edits the HatNotes vault without replacing nvim/obsidian.nvim.
Everything is optional: an opt-in HatDots module, and every hook checks that `shoin` is installed.

## Specs

- **S1 — Install without sudo.** `cargo install --locked --root ~/.local shoin` puts `shoin` in `~/.local/bin` (on PATH). The HatDots installer does not install AUR packages yet (installer/README.md), so the module documents `aur = ["shoin"]` and the cargo command.
- **S2 — From nvim, open the current note.** In markdown buffers: one key opens the current file in Shoin read-only (`shoin -R <file>`), another opens it to write in Shoin (zen). Both in a floating terminal; on close, nvim reloads the buffer (`checktime`). If `shoin` is not executable, the keys are not created.
- **S3 — Markdown reader in the terminal.** A fish command `md FILE` (or piped input) prints rendered Markdown with Shoin (`shoin -p`, paged when long), and a fish command `notes` picks a note in `~/HatNotes` with fzf, previewing each with `shoin -p`, and opens the choice in Shoin read-only.
- **S4 — Desktop shortcut for HatNotes.** A Hyprland key opens Shoin on `~/HatNotes` in a floating Ghostty window. Bound only when `shoin` is installed (same pattern as voice-agent).
- **S5 — Optional HatDots module.** A `shoin` module in `modules.toml` (`default = false`, linux) links the fish functions and declares the package; nvim and Hyprland parts live in their own files but stay inert without `shoin`.

- **S6 — Telescope → Shoin.** In any Telescope picker (including obsidian.nvim's ObsidianSearch and ObsidianQuickSwitch), an extra key opens the selected note in Shoin instead of nvim (read; a second key to write). Only when `shoin` is installed.
- **S7 — Desktop keys.** Super+Alt+N opens Shoin's start screen on `~/HatNotes` (the user liked it: write a new note with `i` + `:w name.md`, browse with Space f e). Super+Alt+Shift+N opens the `notes` finder loop in the same floating window (closing Shoin returns to it, Esc closes the window).
- **S9 — Links reach the whole vault.** Shoin resolves `[[links]]` from its start folder (`transclude.root = "."`), so from nvim a HatNotes note opens with the vault root as working directory. PDFs, images and URLs open with `gx` (desktop app); `gf` only follows and creates notes by design.
- **S8 — Content search in `notes`.** A grep mode (ripgrep, like live_grep) searches inside the notes, toggled with a key and available as `notes -g`, with a preview of the matching lines.

## Tasks

- T1 [S1] install shoin, link into ~/.local/bin, smoke on a HatNotes note (frontmatter, wikilinks, images) — commit: n/a (machine state)
- T2 [S2] nvim keymaps — commit: 1607609
- T3 [S3] fish `md` + `notes` — commit: 1607609
- T4 [S4] Hyprland key + floating window rule — commit: 1607609
- T5 [S5] modules.toml entry + docs — commit: 1607609
- T6 [S6] telescope action — commit: 569210b
- T7 [S7] Super+Alt+N runs the finder loop — commit: 569210b
- T8 [S8] notes grep mode — commit: 569210b
- T9 [S7 rev, S9] start screen on Super+Alt+N, finder on Super+Alt+Shift+N, vault cwd from nvim — commit: f59cd1a

## Log

- L1 (user, verbatim): "Viste que nosotros tenemos obsidian en nvim y pdeomos leer y demas, encontre este repositorio: https://www.reddit.com/r/omarchy/comments/1y169ce/shoin_zen_tui_markdown_editor_with_live_preview/ que esta bastante bueno para poder leer codigo markdown y encima con nvim, habra forma de poder usarlo junto con lo nuestro"
- L2 (user choice, verbatim labels): "Desde nvim: abrir la nota actual, Lector de markdown en la terminal, Atajo de escritorio para HatNotes, Módulo opcional en HatDots"
- L3 (evidence, README): `shoin -p notes.md` prints rendered (`--pager` to page), piped input works, `shoin -R notes.md` read-only (j/k, q quits, i edits); `[[links]]` followed with `gf`, back with `Ctrl-^`; `![[embeds]]`; images need kitty/Ghostty/WezTerm/iTerm2; `.md`/`.txt` only; config `~/.config/shoin/` (TOML, `--init-config`). Frontmatter/callouts not documented in the README.
- L4 (evidence): existing nvim markdown stack: obsidian.nvim (vault ~/HatNotes), render-markdown.nvim, markdown-preview.nvim, snacks.nvim, toggleterm. fish PATH has ~/.local/bin, not ~/.cargo/bin.
- L5 (evidence): shoin 0.2.5 built with cargo (1m26s), linked into ~/.local/bin. `shoin -p` on HatNotes/2-Know/CNN.md hides the YAML frontmatter. It only styles output on a tty (checked: CLICOLOR_FORCE/FORCE_COLOR have no effect), so `shoin-preview` runs it under `script` sized to the fzf pane, with SHELL=/bin/sh (the user's shell printed a mise warning). nvim headless: `<leader>mr`/`<leader>mw` mapped in markdown, `<leader>mr` opens a floating terminal running shoin, `<Esc>` is buffer-local; without shoin no maps and no errors. Hyprland: Super+Alt+N bound only with shoin (checked by removing the link), window floating 922x734 centered on DP-1 (a "60% 85%" size placed it at y=-672; fixed with monitor_w/monitor_h expressions). `hatdots --only shoin --dry-run` plans the 3 links, pacman fzf/fd/util-linux and the cargo post_install. Not checked: interactive `notes` picker, following [[links]] and images inside Shoin.
- L6 (user, verbatim): "Ok me gusta, no podriamos agregar que pueda usar la confiugracion que yo tengo en nvim? Como telescope sobre mi hatnotes para poder buscar? Porque creo que tambien ahi busca por grep y demas"
- L7 (user choice, verbatim labels): "Telescope → Shoin (desde nvim), Super+Alt+N abre el buscador, Búsqueda por contenido en `notes`". Evidence: Shoin has a file finder panel but no content search and no line-number argument (`shoin [OPTIONS] [FILE]`); obsidian.nvim uses Telescope as its picker.
- L8 (evidence, T6-T8): plugins/telescope.lua uses `config = function() telescope.setup({...})`, so mappings via opts would be ignored; the keys are added on FileType TelescopePrompt. Headless nvim: find_files on ~/HatNotes with "2-Know/CNN.md", `<M-r>` buffer-local "Read in Shoin" opened a float running `shoin -R /home/hat/HatNotes/2-Know/CNN.md`; ObsidianQuickSwitch prompt also has `<M-r>`. ObsidianSearch not exercised separately. tmux-driven run of `notes --loop` (fish --no-config): name search "CNN" previews the rendered note; ctrl-g + "convolucional" previews ripgrep context; Enter ran `shoin -R .../CNN.md`; `q` returned to the finder with mode and query kept; Esc exited 0. The user's config.fish shows an interactive mise trust prompt, hence `--no-config` for the window. Super+Alt+N command launched through Hyprland: floating 922x734 centered, process tree fish + fzf, no mise.
- L9 (user, verbatim): "Con el tema de Shoin, me gustaria que igual cuando apreto el super alt n aparezca asi el inicio que tenia que me parecia lindo, por otra parte estaria bueno poder crear notras desde ahi e incluso poder usar el gf para poder ir a los archivos y si este archivo es pdf abrirlo, eso estaria bueno, no?"
- L10 (evidence): start screen (tmux capture) offers "Space f e browse files", "i start writing", ":w notes.md save it under a name". Shoin docs/notes.md: "`gx` hands the target to the desktop instead: a URL to the browser, an `![[photo.png]]` or a `[paper](x.pdf)` to whatever opens those"; "Only notes are created by `gf`. A dead `[chart](out/chart.pdf)` or `[[report.pdf]]` is reported". `--print-config`: transclude.root = ".". Checks: both keys bound (72 "Notes (Shoin)", 73 "Find notes (Shoin)"), configerrors empty; Super+Alt+N window floating 922x734 running bare `shoin` with cwd /home/hat/HatNotes; headless nvim with cwd /tmp: `<leader>mr` started shoin with cwd /home/hat/HatNotes.
