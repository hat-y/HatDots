#!/bin/sh
# Install Omapdf (github.com/qwlp/omapdf), a Wayland PDF/EPUB reader with Vim
# keys that follows the Omarchy theme, into ~/.local without sudo, and make it
# the default for PDF and EPUB. Idempotent: does nothing when it is installed.
#
# The binary comes from the latest GitHub release and must match its .sha256;
# the project's own scripts/install.py places it with the desktop entry and icons.
set -eu

repo=qwlp/omapdf
prefix="$HOME/.local"

if [ -x "$prefix/bin/omapdf" ]; then
  echo "omapdf: already installed ($("$prefix/bin/omapdf" --version 2>/dev/null || echo unknown))"
else
  case $(uname -m) in
    x86_64) arch=x86_64 ;;
    aarch64 | arm64) arch=aarch64 ;;
    *) echo "omapdf: unsupported architecture $(uname -m)" >&2; exit 1 ;;
  esac
  tag=$(curl -fsSL "https://api.github.com/repos/$repo/releases/latest" |
    python3 -c 'import json,sys; print(json.load(sys.stdin)["tag_name"])')
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT

  git clone -q --depth 1 --branch "$tag" "https://github.com/$repo" "$tmp/src"
  mkdir -p "$tmp/src/dist"
  url="https://github.com/$repo/releases/download/$tag/omapdf-linux-$arch"
  curl -fsSL -o "$tmp/src/dist/omapdf" "$url"
  curl -fsSL -o "$tmp/omapdf.sha256" "$url.sha256"
  want=$(cut -d' ' -f1 "$tmp/omapdf.sha256")
  got=$(sha256sum "$tmp/src/dist/omapdf" | cut -d' ' -f1)
  if [ "$want" != "$got" ]; then
    echo "omapdf: checksum mismatch for $url" >&2
    exit 1
  fi
  chmod 755 "$tmp/src/dist/omapdf"
  python3 "$tmp/src/scripts/install.py" --prefix "$prefix" --destdir ""
fi

update-desktop-database "$prefix/share/applications" 2>/dev/null || true
mkdir -p "${XDG_CONFIG_HOME:-$HOME/.config}" # xdg-mime cannot create it
xdg-mime default io.omapdf.desktop application/pdf
xdg-mime default io.omapdf.desktop application/epub+zip
[ "$(xdg-mime query default application/pdf)" = io.omapdf.desktop ] || {
  echo "omapdf: could not make it the default PDF reader" >&2
  exit 1
}
echo "omapdf: default for PDF and EPUB"
