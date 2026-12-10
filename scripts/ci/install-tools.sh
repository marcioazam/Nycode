#!/usr/bin/env bash
# Installs pinned release binaries into ${TOOLS_BIN:-$HOME/.local/bin}, verifying a sha256
# recorded here (GitHub release asset digests, 2026-12-10). Usage: install-tools.sh NAME...
# Names: actionlint gitleaks trufflehog osv-scanner shellcheck shfmt rg
set -euo pipefail
BIN=${TOOLS_BIN:-$HOME/.local/bin}
mkdir -p "$BIN"
GH=https://github.com

# name|version|url|sha256|kind (tgz: tar.gz, txz: tar.xz, raw: plain binary)|member in archive
spec() {
  case $1 in
  actionlint) echo "1.7.12|$GH/rhysd/actionlint/releases/download/v1.7.12/actionlint_1.7.12_linux_amd64.tar.gz|8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8|tgz|actionlint" ;;
  gitleaks) echo "8.30.1|$GH/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz|551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb|tgz|gitleaks" ;;
  trufflehog) echo "3.100.1|$GH/trufflesecurity/trufflehog/releases/download/v3.100.1/trufflehog_3.100.1_linux_amd64.tar.gz|b2460688116f29ce33f1afe16d14fef3fa3db928e74ba55a6c9fed392c60ad69|tgz|trufflehog" ;;
  osv-scanner) echo "2.7.1|$GH/google/osv-scanner/releases/download/v2.7.1/osv-scanner_linux_amd64|fb7dab19a8bd9bbe5c3189f09d4b7ee1820c9553a23bac202648a56efd2f6ee8|raw|osv-scanner" ;;
  shellcheck) echo "0.11.0|$GH/koalaman/shellcheck/releases/download/v0.11.0/shellcheck-v0.11.0.linux.x86_64.tar.xz|8c3be12b05d5c177a04c29e3c78ce89ac86f1595681cab149b65b97c4e227198|txz|shellcheck-v0.11.0/shellcheck" ;;
  shfmt) echo "3.15.0|$GH/mvdan/sh/releases/download/v3.15.0/shfmt_v3.15.0_linux_amd64|f2492d84c0608cccadabf7b1f94f0b669352f17c5d19ecac5f1418b6835f5e41|raw|shfmt" ;;
  rg) echo "16.0.0|$GH/BurntSushi/ripgrep/releases/download/16.0.0/ripgrep-16.0.0-x86_64-unknown-linux-musl.tar.gz|54268ab4643c00a290a29b0086066d64b3f56236dd805ec64629a86f9bd29fd0|tgz|ripgrep-16.0.0-x86_64-unknown-linux-musl/rg" ;;
  *) return 1 ;;
  esac
}

install_one() {
  local name=$1 line version url sha kind member tmp
  line=$(spec "$name") || {
    echo "install-tools: unknown tool $name" >&2
    return 2
  }
  IFS='|' read -r version url sha kind member <<<"$line"
  tmp=$(mktemp -d)
  curl --fail --silent --show-error --location --retry 3 --proto '=https' --tlsv1.2 -o "$tmp/asset" "$url"
  if [ "$(sha256sum "$tmp/asset" | cut -d' ' -f1)" != "$sha" ]; then
    echo "install-tools: sha256 mismatch for $name $version" >&2
    return 1
  fi
  case $kind in
  tgz) tar -xzf "$tmp/asset" -C "$tmp" "$member" ;;
  txz) tar -xJf "$tmp/asset" -C "$tmp" "$member" ;;
  raw) mv "$tmp/asset" "$tmp/$member" ;;
  esac
  install -m 0755 "$tmp/$member" "$BIN/$name"
  rm -r "$tmp"
  echo "install-tools: $name $version -> $BIN/$name"
}

[ $# -gt 0 ] || {
  echo "usage: $0 NAME..." >&2
  exit 2
}
for t in "$@"; do install_one "$t"; done
