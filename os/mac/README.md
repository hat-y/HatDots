# HatDots — HatMac 🍎

Dotfiles para macOS, adaptados desde la rama `omarchy-config-merge` de HatDots.

## ⚠️ Alcance y decisiones

**HatMac es minimal y consciente.** Está armado para vivir **dentro de Ghostty** (+ tmux + Neovim) y **no intenta reemplazar el WM nativo de macOS**.

### Lo que **NO** se incluye (a propósito)

| Omarchy (Linux)              | Por qué no en Mac                                  |
|------------------------------|----------------------------------------------------|
| Hyprland compositor          | No existe en macOS                                 |
| `hypr/bindings.lua` (SUPER+X)| No hay compositor que capture keybinds globales    |
| Yabai + skhd tiling          | El tiling es **OmniWM** (layout Niri), no yabai    |
| Karabiner-Elements           | Elegiste **minimal** (sin mapeos a nivel teclado)  |
| Omarchy theme hot-reload     | Omarchy es una distro específica, no corre en Mac  |
| Autostart Hyprland           | Sin compositor, no hay dónde colgar autostart      |
| Walker / Wofi launcher       | Módulo opcional `raycast` (ver abajo)              |
| `omarchy-launch-webapp`      | En Mac: Safari Profiles o Chromium con `--app=`    |

### Lo que **SÍ** está incluido

- ✅ **Neovim (LazyVim)** — config completa con Omarchy hot-reload omitido (no aplica)
- ✅ **Zsh + Powerlevel10k** — paths adaptados a Homebrew
- ✅ **Atuin** (history sync), **eza**, **zoxide**, **fzf**, **ripgrep**, **fd**
- ✅ **tmux** con TPM, continuum, tmux-resurrect + scripts (`tmux-work`, `ghostty-tmux-new`)
- ✅ **Ghostty** config completa (Gentleman Theme palette + macos-option-as-alt + Cmd+K clear + 52 shaders)
- ✅ **Newsboat** + script `hat-news` con notificaciones nativas vía `osascript`

### OmniWM (opcional)

Tiling con layout Niri. Se instala con `hatdots --only omniwm` y necesita permiso de Accesibilidad. La config vive en `os/mac/omniwm` y se enlaza en `~/.config/omniwm`, así que lo que cambies desde Settings aparece como diff en este repo.

### Raycast (opcional)

Cumple el papel de Walker. Se instala con `hatdots --only raycast`. Para usarlo con el mismo atajo que Omarchy, sacale `⌘Space` a Spotlight (Ajustes → Teclado → Atajos → Spotlight) y asignáselo en Raycast. La configuración no vive en archivos: pasala con *Settings → Advanced → Export/Import* (`.rayconfig`) o con Cloud Sync (Pro).

## � Instalación

### Prerequisito: Homebrew

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

### Instalación completa (recomendada)

Desde la raíz del repo:

```bash
./bootstrap.sh
```

Corre la TUI interactiva (o `--all --yes` para no interactivo) de `hatdots`, que instala paquetes por módulo (equivalente a `brew bundle --file os/mac/Brewfile` para los módulos de mac) y crea los symlinks, respaldando lo que reemplaza.

### Instalación parcial

```bash
hatdots --only nvim,zsh --yes    # solo esos módulos (+ los requeridos)
```

`hatdots list` muestra todos los módulos disponibles y cuáles son `required`/`default` en esta plataforma.

## 📁 Estructura

Desde la unificación de Phase 2, lo que es igual en todos los OS vive en
`common/` (tmux, ghostty, zsh, newsboat, herdr/config.toml) y acá en
`os/mac/` sólo queda lo mac-only:

```
os/mac/
├── README.md                 # este archivo
├── Brewfile                  # dependencias Homebrew
├── zsh/
│   └── os.zsh                # overlay: brew shellenv, sf/JAVA_HOME, nvm, p10k/fzf vía brew
├── ghostty/
│   └── os.ghostty            # overlay: command=herdr, font, background-opacity-cells
├── newsboat/
│   ├── os.newsboat           # overlay: browser = "open %u" (macOS nativo)
│   └── hat-news              # script: headlines + osascript notif
├── bin/
│   ├── ghostty-tmux-new      # nueva sesión en ghostty (Ctrl+Space N)
│   ├── hat-sf-install         # instala el Apex LSP jar de Salesforce
│   ├── hat-sf-export          # exporta el login de las orgs a ~/sf-orgs.age (cifrado)
│   ├── hat-sf-import          # importa ese archivo con los mismos alias
│   └── hat-theme              # palette desde wallpaper (peachy + osascript)
└── herdr/
    ├── install.sh             # LaunchAgent install/restart/uninstall
    ├── com.user.herdr.plist.template
    └── README.md              # qué es, instalación, atajos, troubleshooting
```

Las orgs de Salesforce no se guardan en este repo. `hat-sf` (en `common/bin/`) las cifra en el repo privado `hatdots-sf`. En la Mac: `hat-sf init` y después `hat-sf sync`. El detalle está en el README principal.

Neovim vive en `common/nvim/` desde Phase 3 (antes `HatMac/nvim/`); ver
`odd/tasks/hatdots-unify.md` Phase 3 para el detalle de cada decisión de
fusión con Linux/Windows.
Lo que era mac-only en tmux/zsh/ghostty vivía en `HatMac/`; ya no — ver
`common/` para el default usado en todos los OS y `odd/tasks/hatdots-unify.md`
Phase 2 para el detalle de cada decisión de duplicado.

## ⌨️ Atajos (dentro del terminal)

### Ghostty
- `Shift+Insert` — pegar
- `Ctrl+Insert` — copiar
- `Super+F` — toggle maximize
- `Shift+Enter` — escape + enter (útil en vim)

### tmux (prefix: `Ctrl+Space`)
- `Ctrl+Space h/l` — workspace anterior/siguiente
- `Ctrl+Space -/=` — split vertical/horizontal
- `Ctrl+Space n/d/s` — workspaces "notes" / "dev" / "scratch"
- `Alt+1..9` — switch window por número
- `Alt+Left/Right` — ventana anterior/siguiente
- `Ctrl+Alt+Arrow` — mover foco entre panes
- `Ctrl+Alt+Shift+Arrow` — resize panes
- `Ctrl+Space N` — nueva sesión (vía `ghostty-tmux-new`)
- `Ctrl+Space R` — reload tmux.conf
- `Ctrl+Space q` — reload config

### Neovim (LazyVim defaults)
- `<leader>ff` — Telescope find files
- `<leader>fg` — Telescope grep
- `<leader>gg` — LazyGit
- `<leader>cf` — Format
- `-` — Oil file explorer
- `<C-h/j/k/l>` — navegar windows
- `<C-w>v/-` — split vertical/horizontal

### Shell (zsh)
- `Ctrl+R` — atuin history search (descomentar en `.zshrc`)
- `Ctrl+T` — fzf file picker
- `Alt+C` — fzf cd
- `z <dir>` — zoxide jump

## 🐛 Troubleshooting

### El portapapeles no anda en tmux
Si pegás desde tmux y no funciona, instalá:
```bash
brew install reattach-to-user-namespace
```
El `options.lua` de nvim ya tiene fallback automático para esto.

### Ghostty no encuentra `tmux`
Verificá:
```bash
which tmux
# Debería devolver /opt/homebrew/bin/tmux (Apple Silicon) o /usr/local/bin/tmux (Intel)
```
Si usás `brew bundle` debería estar. Si no, editá `os/mac/ghostty/os.ghostty` y cambiá la línea `command = ...` (overridea la del `common/ghostty/config` base).

### Newsboat no abre links
```bash
brew install newsboat
# Verificá:
newsboat --version
```

### p10k no se ve bien en terminal
```bash
p10k configure
```

### Quiero tiling estilo Hyprland
HatMac es minimal a propósito. Si más adelante querés replicar SUPER+RETURN, SUPER+h/j/k/l, etc. en Mac:

```bash
brew install --cask yabai skhd
```

Y armá un `~/Library/Application Support/skhd/skhdrc` mapeando los binds de `os/omarchy/hypr/bindings.lua`. Eso queda fuera del alcance de este dotfile.

## 🤝 Diferencias clave vs Linux (omarchy-config-merge)

| Aspecto                | Linux (omarchy-config-merge)                  | Mac (HatMac)                                  |
|------------------------|-----------------------------------------------|-----------------------------------------------|
| Compositor             | Hyprland                                      | (ninguno — Quartz)                            |
| Default shell          | `/usr/bin/fish`                               | `/bin/zsh` (macOS default)                    |
| fzf path               | `/usr/share/fzf/shell/key-bindings.zsh`       | `$HOMEBREW_PREFIX/opt/fzf/shell/...`          |
| p10k path              | `/usr/share/zsh-theme-powerlevel10k/...`      | `$HOMEBREW_PREFIX/share/powerlevel10k/...`    |
| Browser launcher       | `xdg-open`                                    | `open` (nativo)                               |
| Notification           | `notify-send` (libnotify)                     | `osascript -e 'display notification...'`      |
| Clipboard (Wayland/X11)| wl-copy / xclip / xsel                        | pbcopy / pbpaste                              |
| Theme hot-reload       | Omarchy → `omarchy-theme-hotreload.lua`       | (no aplica, theme fijo en cada terminal)      |
| tmux autostart cmd     | `uwsm-app -- ghostty ...`                     | `ghostty ...` directo                         |

## 📄 Licencia

MIT — igual que el resto de HatDots.
