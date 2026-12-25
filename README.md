# HatDots — Guía de Reinstalación

## Alcance y portabilidad

HatDots contiene configuraciones de editor y terminal; **HatNotes** es el vault de Obsidian separado. HatDots no enlaza ni respalda HatNotes; el módulo `hatnotes` solo lo clona si falta y lo mantiene sincronizado (ver abajo).

La instalación corre a través de un único instalador Go + Bubbletea (`hatdots`, ver `installer/README.md`) manejado por `modules.toml`. Para ver qué módulos aplican a cada plataforma, correé `hatdots list` o mirá ese manifest directamente. El módulo opcional `gentle-shell` (Linux, macOS y Windows; aparece desmarcado, así que el TUI pregunta) corre el instalador oficial de Gentle Shell y se saltea si `gentle-shell` ya está en el PATH. En Windows, el módulo `windows-core-tools` instala además el binario de Starship para tener prompt en una instalación nueva. El módulo `meet-rec` (Linux y macOS) instala la grabadora de reuniones (`meet-rec toggle`, en Omarchy `SUPER + ALT + R`) con ffmpeg y whisper.cpp, y baja los modelos de Whisper (~550 MB) solo si faltan; en macOS además instala BlackHole y requiere crear una vez un "Multi-Output Device" en Audio MIDI Setup.

### Vault de Obsidian

El módulo `hatnotes` (activo por defecto en Linux, macOS y Windows) clona `https://github.com/hat-y/HatNotes.git` en `$HATNOTES_PATH` (o `~/HatNotes`) **solo si esa ruta no existe**; un vault existente nunca se toca. Los comandos de creación de Obsidian/Neovim necesitan las diez plantillas en `$HATNOTES_PATH/7-Tmpl`.

Además instala `hatnotes-autosync`, un único escritor git que cada 15 minutos hace `git pull --rebase --autostash`, `git add -A`, commit `chore(vault): autosync <fecha>` y `git push origin HEAD` (nunca `--force`; si el rebase falla lo aborta y avisa con una notificación). Se programa con el planificador de cada OS:

- Linux: timer de usuario de systemd (`hatnotes-autosync.timer`). Si no hay bus de usuario (`systemctl --user` no disponible), el paso se saltea con un mensaje.
- macOS: LaunchAgent `com.user.hatnotes-autosync` (`os/mac/hatnotes/install.sh`).
- Windows: tarea programada "HatNotes autosync" (`os/windows/scripts/install-hatnotes.ps1`).

El log está en `${XDG_STATE_HOME:-~/.local/state}/hatnotes-autosync.log` (Linux/macOS) o `%LOCALAPPDATA%\hatnotes\hatnotes-autosync.log` (Windows).

```bash
tail -f ~/.local/state/hatnotes-autosync.log
systemctl --user disable --now hatnotes-autosync.timer      # Linux: desactivar
launchctl bootout gui/$(id -u)/com.user.hatnotes-autosync   # macOS: desactivar
```

```powershell
Unregister-ScheduledTask -TaskName "HatNotes autosync" -Confirm:$false   # Windows: desactivar
```

Las configuraciones de Neovim en Linux y Windows usan `HATNOTES_PATH` si está definido; si no, Neovim expande `~/HatNotes`. El módulo compartido vive en `common/nvim/lua/hatnotes/` (parte de la config unificada desde Phase 3, ya no un `shared/nvim` aparte).

```bash
export HATNOTES_PATH="$HOME/ruta/a/HatNotes" # Linux, antes de abrir nvim
```

```powershell
$env:HATNOTES_PATH = "C:\ruta\a\HatNotes" # PowerShell, antes de abrir nvim
```

### Orgs de Salesforce entre máquinas

El módulo `salesforce` (Linux, macOS y Windows) instala `hat-sf`. En Windows se usa desde PowerShell y corre por Git Bash. HatDots es un repo público, así que los logins no se guardan acá. Van a un repo privado (`hatdots-sf`), cifrado con age para la clave SSH de cada máquina (`~/.config/hatdots/sf-identity`, modo 600). Quien no tenga una de esas claves privadas no entra a las orgs.

```bash
hat-sf init                # una vez por máquina: clona el repo privado y registra su clave
hat-sf save                # guarda las orgs de esta máquina; no borra las que solo están en otra
hat-sf status              # cuáles faltan acá y cuáles todavía no se guardaron
hat-sf sync                # trae el repo e importa solo las que faltan
hat-sf add mi-alias        # loguea una org nueva y la guarda
```

Para sumar la Mac o la máquina Windows (igual en ambas): `hat-sf init` allá (sube su clave) y, en una máquina que ya descifra:

```bash
git -C ~/.config/hatdots/sf-orgs pull --ff-only   # trae la clave nueva
hat-sf rekey
hat-ssh rekey
hat-oci rekey
hat-env rekey
```

`hat-sf rekey` solo recifra las orgs; SSH, OCI y los env tienen su propio `rekey` (un `save` no alcanza si el plaintext no cambió). Recién después `hat-sf sync` / `hat-ssh sync` / `hat-oci sync` / `hat-env sync` pueden descifrar en la máquina nueva.

`hat-sf-export` y `hat-sf-import` siguen sirviendo para pasar un archivo con contraseña a mano (`~/sf-orgs.age`) sin dejarlo guardado. Ese archivo es una credencial: se importa y se borra. Ningún comando imprime las auth URL. Una org con el token vencido, revocado o logueada con JWT no se puede copiar: el comando la nombra y sigue con el resto. Esa se loguea a mano con `sf org login web --alias <alias>`.

### Config de SSH entre máquinas

El módulo `ssh-sync` instala `hat-ssh`: mismo repo privado, misma clave y mismos recipients que `hat-sf` (corré `hat-sf init` primero). Solo viaja el archivo `config` de SSH, cifrado con age; nunca las claves privadas.

```bash
hat-ssh save      # cifra y sube el config de esta máquina
hat-ssh sync      # trae y reemplaza (deja un config.bak-<fecha> si difería)
hat-ssh status    # dice si local y guardado difieren, sin imprimir nada
```

Los Hosts OCI (`oci-dapsa`, `oci-demo`, `oci-sellium-test`, `oci-sellium`, …) viven en ese `~/.ssh/config`. Las claves `~/.ssh/dapsa`, `oci-demovantegrate`, etc. se copian a mano una vez a cada máquina (modo 600); no van al repo.

### OCI CLI + env vault entre máquinas

El módulo `oci-sync` instala `hat-oci`: mismo repo privado que `hat-sf`. Cifra `~/.oci/config` (con `key_file=~/.oci/<basename>` portable), el PEM de la API y, si existen, los `~/.config/oci/env*`. No toca las claves SSH de las VMs.

```bash
hat-oci save      # cifra config + API key + env y los sube
hat-oci sync      # restaura (deja .bak- si difería)
hat-oci status    # compara por hash, sin imprimir OCIDs ni tokens
```

### Archivos .env entre máquinas

El módulo `env-sync` instala `hat-env`: mismo repo privado que `hat-sf`. Cifra cada `~/.config/*.env` por separado. No toca los `.env` de los proyectos.

```bash
hat-env save      # sube los que cambiaste; no pisa uno que cambió otra máquina
hat-env sync      # trae los guardados (deja .bak- si reemplaza); respeta cambios sin guardar
hat-env status    # cuáles faltan o difieren, sin imprimir nada
```

`save` no borra del repo los archivos que falten en esta máquina.

### Profiles de Gentle Shell

El módulo opcional `gentle-shell` además de instalar el binario aplica `common/gentle-shell/profiles.json` (openai / claude / opensources-heavy: solo model+thinking) en `~/.gentle-shell/config/gentle-ai/profiles.json`, que es la carpeta que lee el Gentle Shell bundled. No sincroniza `auth.json`, MCP ni sessions. Las skills de Gentleman las trae ese instalador.

### Skills de terceros

El módulo `agent-skills` (Linux y macOS, viene marcado) clona el resto y las enlaza en `~/.cursor/skills`, `~/.claude/skills`, `~/.pi/agent/skills` y los otros homes de agentes. Los checkouts quedan en `~/.local/share/hatdots/agent-skills`. Si una skill ya existe como directorio real, no la pisa.

Salesforce son dos repos, los dos:

- https://github.com/salesforce/sf-pi — la extensión de Pi. Si `pi` está en el PATH y todavía no está instalada, el script corre `pi install git:github.com/salesforce/sf-pi`.
- https://github.com/forcedotcom/sf-skills — la librería (~265 skills: Apex, LWC, Flow, SOQL, Agentforce, y el resto). Se enlaza para Cursor y Claude. En Pi la carga la extensión: después de instalar, abrí Pi y corré `/sf-skills defaults install global`.

El resto del módulo: `czlonkowski/n8n-skills`, `pbakaus/impeccable`, `tt-a1i/archify`, `angular/skills` (solo `angular-developer`), `blader/humanizer`, `akin-ozer/cc-devops-skills` (solo generator y validator), `RexYoung000/pi-ui-workflow` y `google-gemini/demolab` (solo `gemini-frontend-design`). Tres no se clonan y viven en `common/skills`: `higiene-comentarios-codigo` (propia), `first-principles` (adaptada de `swapnildahiphale/first-principles-thinking-skill`) y `humanize` (adaptada de `hannsxpeter/humanizer`).

### Fondos (pack estático)

El módulo `wallpapers` deja el pack Aether 2k (dark/light) en `~/Wallpapers/hatdots` y, en Omarchy, también en `~/.config/omarchy/backgrounds/hatdots`.

```bash
hat-wallpaper sync           # solo copia
hat-wallpaper apply dark     # Linux/macOS: copia + intenta setear el fondo
# Windows: os/windows/scripts/set-hat-wallpaper.ps1 [-Variant dark|light]
```

### Checklist: máquina nueva (Mac / Windows / Linux)

1. `./bootstrap.sh` (o `bootstrap.ps1`) e instalar al menos `salesforce`, `ssh-sync`, `oci-sync`, `env-sync`, `agent-skills` (y `gentle-shell` / `wallpapers` si los querés). `agent-skills` en Linux y macOS baja las skills de terceros, sf-pi y sf-skills.
2. `hat-sf init` en la máquina nueva → en una que ya descifra: `git -C ~/.config/hatdots/sf-orgs pull --ff-only && hat-sf rekey && hat-ssh rekey && hat-oci rekey && hat-env rekey` → en la nueva: `hat-sf sync`.
3. `hat-ssh sync` (Hosts OCI) y `hat-oci sync` (CLI + API key + env); `hat-env sync` (`~/.config/*.env`).
4. Copiar las claves SSH de las VMs a `~/.ssh/` (modo 600). Probar: `ssh oci-demo`.
5. Instalar OCI CLI si hace falta; `oci iam region list` debería autenticar.
6. Gentle Shell: loguear providers una vez (auth no viaja). Profiles ya quedan del post-install.
7. `hat-wallpaper apply dark` (o el script de Windows).

### Reemplazos y backups

`hatdots` respalda cualquier archivo o directorio real que vaya a reemplazar (acción `backup-then-link`, con un nombre de backup libre de colisiones) antes de crear el symlink; un symlink ya apuntando al destino correcto se deja intacto (`link-skip-identical`). La preview (CLI o TUI) siempre lista qué se va a respaldar antes de aplicar nada.

> **No edites a mano los archivos que HatDots enlaza.** `~/.config/nvim`, `~/.config/ghostty`, `~/.config/hypr/bindings.lua`, etc. son symlinks al repo: escribir en ellos (por ejemplo con un `cat > ... << EOF`) modifica el archivo versionado. Los cambios propios de una máquina van en `~/.config/hatdots/local.*`.

## Flujo completo: Omarchy fresco → HatDots

Cuando reinstalés Omarchy o tengas un sistema limpio, seguí estos pasos en orden.

---

## 1. Omarchy (primero)

```bash
# Seguir la guía de Omarchy
# omarchy install
```

Omarchy instala: Hyprland, Waybar, Walker, Mako, Ghostty, tmux, Alacritty, Kitty, Foot, Fastfetch, Btop, ~230 bin scripts. También deja `TERMINAL=ghostty` en `~/.config/uwsm/default`, que es lo que HatDots espera.

---

## 2. Dependencias

No hace falta instalarlas a mano: cada módulo de `modules.toml` declara sus paquetes y `hatdots` los instala con `pacman` (o `apt`/`dnf`/`zypper`/`brew`/`winget`/`scoop`). Antes de instalar consulta `pacman -T`, así que un paquete ya provisto por otro (por ejemplo `neovim-git` en lugar de `neovim`) se saltea en vez de reemplazarse. Instalar un paquete faltante pide tu contraseña de `sudo`.

### Shoin (opcional): leer y escribir notas sin distracciones

[Shoin](https://github.com/nol00p/Shoin) es un lector/editor de Markdown para la terminal: una columna centrada, atajos de Vim, `[[links]]` que se siguen con `gf`, `![[embeds]]` e imágenes en Ghostty. Complementa a nvim + obsidian.nvim sobre `~/HatNotes`, no los reemplaza. En Linux y en macOS: el módulo opcional `shoin` instala el binario con cargo en `~/.local/bin` y deja `notes` y `md`. En macOS el shell es zsh, así que esos dos comandos llaman a las mismas funciones de fish.

```bash
hatdots --only shoin      # cargo install en ~/.local/bin si falta (sin sudo)
```

| Dónde | Qué hace |
|---|---|
| nvim, buffers markdown | `<leader>mr` lee la nota en Shoin (solo lectura), `<leader>mw` la escribe en modo zen; al cerrar, nvim recarga el archivo |
| nvim, Telescope | En cualquier buscador (find_files, live_grep, ObsidianSearch, ObsidianQuickSwitch…) `Alt+R` abre lo elegido en Shoin para leer y `Alt+W` para escribir |
| fish, y zsh en macOS | `md ARCHIVO` (o `comando \| md`) muestra Markdown renderizado. `notes` busca en HatNotes por nombre con vista previa; `Ctrl-G` (o `notes -g`) busca dentro de las notas con ripgrep. Enter lee en Shoin, `ctrl-w` escribe, `ctrl-e` abre en nvim en la línea encontrada. `ctrl-n` crea una nota nueva con las plantillas de `7-Tmpl`, igual que `<leader>on*`/`om*`/`ol*` en nvim (log diario, concepto, artículo, proyecto, libro, sesión de lectura, materia, clase, TP, repaso), pide lo que haga falta (título, materia, libro) y la abre en Shoin para escribir |
| Omarchy | `Super+Alt+N` abre la pantalla de inicio de Shoin en HatNotes (`i` escribe una nota nueva, `:w nombre.md` la guarda, `Space f e` explora). `Super+Alt+Shift+N` abre el buscador de `notes`; al cerrar la nota vuelve a él y `Esc` cierra la ventana. `Super+Alt+Ctrl+N` crea una nota con las plantillas (el mismo menú que `ctrl-n` en `notes`, o `notes -n`) y la abre en Shoin; al cerrarlo, o con `Esc` en el menú, se cierra la ventana |

Dentro de Shoin, `gf` sigue un `[[link]]` (y crea la nota si no existe) y `Ctrl-^` vuelve; `gx` abre lo que no es una nota, como un PDF, una imagen o una URL, con la app del escritorio.

Todo queda inactivo si `shoin` no está instalado: sin atajos y sin errores. `HATNOTES` cambia la bóveda que usa `notes`.

### Books to Kindle (opcional, Omarchy)

Plugin de la barra [`sorydi3/kindle-send`](https://github.com/sorydi3/kindle-send): elegís libros de `~/Books` y los manda a tu Kindle por email.

```bash
hatdots --only kindle     # instala y activa el plugin
```

Configuralo desde el ícono del libro en la barra, `Ctrl+,`: dirección del Kindle, Gmail que envía (aprobado en Amazon) y una contraseña de aplicación de Gmail, que queda en el llavero. `Ctrl+T` manda un libro de prueba.

⚠️ Sacalo solo con `omarchy plugin remove sorydi3.kindle-send`. Su `install.sh --purge` borra `~/.config/kindle-send` (también el `config.toml` de [hat-y/kindle-send](https://github.com/hat-y/kindle-send), el CLI `kindle`) y todas las entradas del llavero con servicio `kindle-send`.

### Mail y Slack sin salir del teclado (opcional, Omarchy)

```bash
hatdots --only mail,slack
```

- **`mail`** instala [Omamail](https://github.com/huacnlee/omamail): Gmail (inicio de sesión con Google), IMAP y JMAP en una ventana nativa con el tema de Omarchy, no leídos en la barra y los links `mailto:`. `Super+Shift+E` lo abre y `Super+Shift+Alt+E` escribe uno nuevo; adentro, `j`/`k`, `r` responde, `c` escribe, `/` busca, `?` muestra todo. No uses su botón "Set as default": reescribe `~/.config/hypr/bindings.lua` con `mv` y rompería el symlink de HatDots (los atajos ya vienen de acá).
- **`slack`** instala [slick](https://github.com/leonavas/slick), Slack en la terminal, y su [widget de la barra](https://github.com/leonavas/omarchy-slack): contadores de no leídos, vista previa al pasar el mouse y clic para mostrarlo u ocultarlo. La primera vez, `slick` abre la página de inicio de sesión de Slack. Antes de usarlo con un Slack de trabajo, fijate que tu empresa permita clientes no oficiales.

### Omapdf (opcional): PDF y EPUB con teclas de Vim

[Omapdf](https://github.com/qwlp/omapdf) es un lector de PDF y EPUB para Wayland que sigue el tema de Omarchy. `hatdots --only pdf` lo instala en `~/.local` y lo deja como visor predeterminado de PDF y EPUB, así que los abren Nautilus, nvim, el `gx` de Shoin y los links. Adentro: `j`/`k`, `gg`/`G`, `/` busca, `t` índice, `O` recientes, `F8` modo oscuro, `:` comandos. Todavía es joven (0.0.x).

### Multiplexor (opcional, recomendado)

HatDots prefiere **Herdr** sobre Tmux cuando el binario `herdr` está en PATH, con Tmux como fallback automático. El wrapper `common/bin/ghostty-multiplexer-new` decide en cada arranque. Fish shell (`common/fish/config.fish`) y Zsh (`common/zsh/.zshrc`) aplican el mismo guard. En Omarchy el módulo `herdr` lo instala solo desde el repo propio de Omarchy (`omarchy`), y se saltea si `herdr` ya está en el PATH. En macOS lo instala con `brew`. En otras distros enlaza la config pero no instala el binario:

```bash
cargo install herdr       # Linux sin Omarchy
```

⚠️ **License caveat**: Herdr upstream publica con SPDX `NOASSERTION` (source-available, no OSS por defecto). Evaluá antes de uso comercial o redistribución.

⚠️ **Version warning**: la config se escribió contra **v0.4.x** y upstream es pre-1.0, así que versiones más nuevas pueden haber renombrado config keys (e.g. `focus_agent` → `jump_to_agent`).

🪟 **Windows**: Herdr no tiene binario nativo. Usá WSL, o quedate en Tmux fallback.

Ver `common/herdr/README.md` para detalles completos y `os/linux/README.md` para el setup.

---

## 3. Instalar HatDots

```bash
curl -fsSL https://raw.githubusercontent.com/hat-y/HatDots/main/bootstrap.sh | sh
```

`bootstrap.sh` clona el repo en `${HATDOTS_DIR:-$HOME/projects/HatDots}`, descarga el binario `hatdots` de la última release (verificando su sha256) y lo corre; si todavía no hay ninguna release publicada y tenés Go, cae a `go run ./installer/cmd/hatdots`. Con una terminal real abre una TUI interactiva (detección → selección de módulos → preview → aplicar); en la preview, aplicar es siempre con `y` explícito (`enter` no hace nada), y el dry-run queda bloqueado en "on" si lo pasaste por `--dry-run` (`d` ya no puede apagarlo). `--only`/`--all` preseleccionan los módulos de la TUI; con `--yes` se aplica sin TUI (`hatdots --all --yes`) para scripting. Ver `installer/README.md` y `SETUP.md` para el detalle completo, incluidos los overlays `~/.config/hatdots/os.*`/`omarchy.*`/`local.*`.

Conviene mirar el plan antes de aplicar:

```bash
hatdots --dry-run
```

---

## 4. Qué deja instalado (Omarchy)

Con la selección por defecto en Omarchy, `hatdots` crea, entre otros, estos symlinks al repo (`~/projects/HatDots/...`):

| Módulo     | Destino                                                    | Origen en el repo                          |
|------------|------------------------------------------------------------|--------------------------------------------|
| nvim       | `~/.config/nvim`                                           | `common/nvim`                              |
| fish       | `~/.config/fish/config.fish`                               | `common/fish/config.fish`                  |
| tmux       | `~/.config/tmux/tmux.conf`, `~/.config/hatdots/omarchy.tmux.conf` | `common/tmux/`, `os/omarchy/tmux/`  |
| ghostty    | `~/.config/ghostty` (config, shaders, themes), `~/.config/hatdots/{os,omarchy}.ghostty` | `common/ghostty`, `os/linux/ghostty/`, `os/omarchy/ghostty/` |
| herdr      | `~/.config/herdr/config.toml`                              | `common/herdr/config.toml`                 |
| newsboat   | `~/.config/newsboat/{config,urls}`, `~/.local/bin/hat-news` | `common/newsboat/`, `os/omarchy/newsboat/` |
| hypr       | `~/.config/hypr/{bindings,autostart}.lua`                  | `os/omarchy/hypr/`                         |
| hypr       | `~/.local/bin/{hatdots-launch-terminal,hatdots-launch-terminal-tmux,tmux-session-layout}` | `os/omarchy/bin/` |
| zsh        | `~/.p10k.zsh`                                              | `common/zsh/.p10k.zsh`                     |

Notas:

- **Ghostty** usa la paleta Gentleman (fondo `#06080f`) también en Omarchy. Para que siga el tema activo de Omarchy, descomentá la línea `config-file` de `os/omarchy/ghostty/omarchy.ghostty`, o ponela en `~/.config/hatdots/local.ghostty` para hacerlo en una sola máquina.
- **Neovim** sí sigue el tema activo de Omarchy, con recarga en vivo.
- **Hyprland**: `bindings.lua` deja `SUPER + RETURN` → `hatdots-launch-terminal` y `SUPER + ALT + RETURN` → `hatdots-launch-terminal-tmux`; `autostart.lua` corre `hat-news` al iniciar. Si Hyprland no los toma solo, `hyprctl reload`.
- **Zsh en Linux**: solo se enlaza `~/.p10k.zsh`; tu `~/.zshrc` queda como está (el `.zshrc` del repo se enlaza únicamente en macOS).
- **Tmux**: el post-install clona TPM en `~/.config/tmux/plugins/tpm`. Los plugins se instalan desde tmux con `Ctrl+Space` y después `I`.

---

## 5. Nvim — primer arranque

```bash
nvim  # Lazy instala todo automáticamente
```

`lazy-lock.json` es uno solo para todos los OS. Si los plugins en disco quedaron en otras versiones (por ejemplo, venías de otra config), alinealos con el lock del repo:

```bash
nvim --headless '+Lazy! restore' +qa
```

Si hubo errores en el primer arranque, mové los caches y volvé a abrir:

```bash
mv ~/.local/share/nvim/lazy/lazy.nvim/.cache ~/.local/share/nvim/lazy/lazy.nvim/.cache.bak
mv ~/.local/state/nvim ~/.local/state/nvim.bak
```

---

## Checklist final

```bash
readlink ~/.config/nvim                           # → .../HatDots/common/nvim
tmux show -g default-shell                        # /usr/bin/fish (si fish está instalado)
ghostty +validate-config                          # sin errores
ghostty +show-config | rg '^background = '        # background = #06080f
fd -e glsl . ~/.config/ghostty/shaders/ | wc -l   # 52 shaders
command -v hatdots-launch-terminal hatdots-launch-terminal-tmux   # 2 launchers
hyprctl configerrors                              # vacío
fd -H -d 4 hatdots-bak ~/.config ~/.local/bin     # backups de lo que se reemplazó
```

---

## División HatDots ↔ Omarchy

| Componente    | HatDots                                        | Omarchy                              |
|---------------|------------------------------------------------|--------------------------------------|
| Neovim        | LazyVim + sf.nvim + temas; sigue el tema activo | Tema activo                          |
| Fish          | Config completa (shell por defecto de tmux)    | —                                    |
| Tmux          | TPM plugins + layout script + overlay Omarchy  | Keybindings + status bar             |
| Ghostty       | Config, shaders y paleta Gentleman             | Tema dinámico (opcional, desactivado) |
| Herdr         | Config del multiplexor                         | —                                    |
| Zsh           | `.p10k.zsh` (prompt estilo Pure)               | —                                    |
| Hyprland      | Bindings, autostart y launcher scripts         | Todo lo demás                        |
| Newsboat      | Config, feeds y notificador `hat-news`         | —                                    |
| Waybar/Walker | —                                              | Todo                                 |

Omarchy es la base, HatDots es la personalización del editor y terminal.
