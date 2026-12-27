#!/usr/bin/env bash
# Downloads the Niksphere CLI and lets it install itself. Everything else is done by "nsp self install".
set -euo pipefail

fail() { echo "Error: $1" >&2; exit 1; }

RELEASE="stable"
VERSION=""
while [ $# -gt 0 ]; do
    case "$1" in
        -c|--channel) RELEASE="${2:?Missing value for $1}"; shift 2 ;;
        -v|--version) VERSION="${2:?Missing value for $1}"; shift 2 ;;
        *) fail "Unknown option: $1" ;;
    esac
done
RELEASE="${VERSION:-$RELEASE}"

case "$(uname -s)" in
    Linux) OS="linux" ;;
    Darwin) OS="mac" ;;
    *) fail "Unsupported operating system: $(uname -s)" ;;
esac
case "$(uname -m)" in
    x86_64) ARCH="x64" ;;
    aarch64|arm64) ARCH="arm64" ;;
    *) fail "Unsupported architecture: $(uname -m)" ;;
esac

INDEX="$(curl -fsSL "https://install.niksphere.de/cli/$RELEASE.txt")" || fail "Niksphere CLI release '$RELEASE' was not found."
read -r _ SHA256 URL <<< "$(grep "^$OS-$ARCH " <<< "$INDEX")" || true
[ -n "$URL" ] || fail "Niksphere CLI release '$RELEASE' has no download for $OS-$ARCH."

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "Downloading $URL..."
curl -fsSL "$URL" -o "$TMP_DIR/nsp"
if command -v sha256sum >/dev/null; then ACTUAL="$(sha256sum "$TMP_DIR/nsp")"; else ACTUAL="$(shasum -a 256 "$TMP_DIR/nsp")"; fi
[ "${ACTUAL%% *}" = "$SHA256" ] || fail "SHA-256 checksum mismatch for $URL."

chmod +x "$TMP_DIR/nsp"
"$TMP_DIR/nsp" self install
