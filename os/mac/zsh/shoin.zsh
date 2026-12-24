# macOS zsh entry points for Shoin. The behavior lives in the fish functions
# (the same ones Omarchy runs). Linked by the shoin module to
# ~/.config/hatdots/shoin.zsh and sourced from os/mac/zsh/os.zsh.
if command -v fish >/dev/null 2>&1 && [ -f "$HOME/.config/fish/functions/notes.fish" ]; then
  notes() {
    command fish --no-config \
      -C "source $HOME/.config/fish/functions/notes.fish" \
      -c 'notes $argv' -- "$@"
  }
fi
if command -v fish >/dev/null 2>&1 && [ -f "$HOME/.config/fish/functions/md.fish" ]; then
  md() {
    command fish --no-config \
      -C "source $HOME/.config/fish/functions/md.fish" \
      -c 'md $argv' -- "$@"
  }
fi
