#!/usr/bin/env bash
# Moebius B7: install the built AppImage for this user (Linux). Run `npm run build:b7` first.
# - ~/apps/moebius-b7/Moebius-B7.AppImage (stock Moebius stays where it is)
# - ~/.local/bin/moebius-b7 (the command B7 Studio calls)
# - an app-menu entry that accepts files, and MIME types for .ans/.xb/.bin/.asc/.nfo/.diz so the file
#   manager offers "Open with Moebius B7". It does not change which app opens these files by default.
set -euo pipefail
REPO="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
APPIMAGE="$(ls -t "$REPO"/dist-b7/Moebius-B7-*.AppImage 2>/dev/null | head -1)"
[ -n "$APPIMAGE" ] || { echo "No AppImage in dist-b7/: run npm run build:b7 first" >&2; exit 1; }
DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
DEST="$HOME/apps/moebius-b7"
mkdir -p "$DEST" "$HOME/.local/bin" "$DATA/applications" "$DATA/mime/packages" "$DATA/icons/hicolor/512x512/apps"
install -m 0755 "$APPIMAGE" "$DEST/Moebius-B7.AppImage"
install -m 0644 "$REPO/build/icon.png" "$DATA/icons/hicolor/512x512/apps/moebius-b7.png"
cat > "$HOME/.local/bin/moebius-b7" <<EOF
#!/bin/sh
# Moebius B7 (installed by $REPO/scripts/install-b7.sh)
exec "$DEST/Moebius-B7.AppImage" "\$@"
EOF
chmod 0755 "$HOME/.local/bin/moebius-b7"
cat > "$DATA/mime/packages/moebius-b7.xml" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<mime-info xmlns="http://www.freedesktop.org/standards/shared-mime-info">
  <mime-type type="text/x-ansi"><comment>ANSI art</comment><glob pattern="*.ans"/></mime-type>
  <mime-type type="image/x-xbin"><comment>XBin art</comment><glob pattern="*.xb"/></mime-type>
  <mime-type type="application/x-binary-text"><comment>Binary text art</comment><glob pattern="*.bin" weight="40"/></mime-type>
  <mime-type type="text/x-ascii-art"><comment>ASCII art</comment><glob pattern="*.asc" weight="40"/></mime-type>
  <mime-type type="text/x-nfo"><comment>Release information</comment><glob pattern="*.nfo"/></mime-type>
  <mime-type type="text/x-diz"><comment>Description in zip file</comment><glob pattern="*.diz"/></mime-type>
</mime-info>
EOF
cat > "$DATA/applications/moebius-b7.desktop" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=Moebius B7
Comment=ANSI art editor (Moebius, modified for the Blocktronics workflow)
Exec="$DEST/Moebius-B7.AppImage" %F
Icon=moebius-b7
Terminal=false
Categories=Graphics;
MimeType=application/x-ansi-art;text/x-ansi;image/x-xbin;application/x-binary-text;text/x-ascii-art;text/x-nfo;text/x-diz;
StartupWMClass=Moebius B7
EOF
command -v update-mime-database >/dev/null && update-mime-database "$DATA/mime" || true
command -v update-desktop-database >/dev/null && update-desktop-database "$DATA/applications" || true
echo "Installed: $DEST/Moebius-B7.AppImage"
"$HOME/.local/bin/moebius-b7" --version 2>/dev/null || true
