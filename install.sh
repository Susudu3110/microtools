#!/bin/sh
# Install microtools-cli from a GitHub release tarball.
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/Susudu3110/microtools/main/install.sh | sh
# Options (env vars):
#   PREFIX=/usr/local        install prefix (default: $HOME/.local)
#   VERSION=v0.1.0           release tag to install (default: latest)
set -eu

REPO="Susudu3110/microtools"
VERSION="${VERSION:-v0.1.0}"
PREFIX="${PREFIX:-$HOME/.local}"
TOOLS="microtools srtkit words2caps contactsheet loudnorm stripmeta cropfit envdoc todo2issue contrast deadair safezone chapters"

if ! command -v node >/dev/null 2>&1; then
  echo "error: node >= 18 is required but was not found in PATH" >&2
  exit 1
fi

NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "error: node >= 18 is required (found $(node --version 2>/dev/null || echo unknown))" >&2
  exit 1
fi

URL="https://github.com/$REPO/releases/download/$VERSION/microtools-cli-${VERSION#v}.tar.gz"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "Downloading $URL"
if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$URL" -o "$TMP/pkg.tar.gz"
elif command -v wget >/dev/null 2>&1; then
  wget -qO "$TMP/pkg.tar.gz" "$URL"
else
  echo "error: curl or wget is required" >&2
  exit 1
fi

tar -xzf "$TMP/pkg.tar.gz" -C "$TMP"
SRC="$TMP/microtools-cli-${VERSION#v}"
LIB="$PREFIX/lib/microtools-cli/${VERSION#v}"
rm -rf "$LIB"
mkdir -p "$LIB" "$PREFIX/bin"
cp -R "$SRC/." "$LIB/"

for tool in $TOOLS; do
  cat > "$PREFIX/bin/$tool" <<EOF
#!/bin/sh
exec node "$LIB/bin/$tool.js" "\$@"
EOF
  chmod +x "$PREFIX/bin/$tool"
done

echo "Installed microtools-cli $VERSION to $PREFIX"
case ":$PATH:" in
  *":$PREFIX/bin:"*) ;;
  *) echo "Note: add $PREFIX/bin to your PATH: export PATH=\"$PREFIX/bin:\$PATH\"" ;;
esac
echo "Try: microtools list"
