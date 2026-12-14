# Linux clipboard helper

Provides asynchronous X11 text and image reads using `libxcb.so.1`. Prebuilds support x64 and arm64 on glibc and musl. Reads have bounded waits; if a native operation stalls, the helper remains unavailable until it finishes.

Coding-agent falls back to command-line tools when native reads are unavailable. Wayland reads use `wl-paste`; all Linux writes use the existing command-line or terminal clipboard paths.

## Building

Install a C compiler and XCB development headers, then run from the repository root on each supported Linux architecture:

```sh
npm --prefix packages/tui run build:native:linux
```

The committed prebuilds are built in `debian:bookworm-slim` (`debian@sha256:e67eeead736ff7bbe258ef088bff683635c561b1fcfefad0806c1df4ab49ce0e`), with the arm64 one cross-compiled; the target comes from `$CC -dumpmachine`. In the container, as root:

```sh
dpkg --add-architecture arm64 && apt-get update
apt-get install -y gcc libc6-dev libxcb1-dev pkg-config gcc-aarch64-linux-gnu libc6-dev-arm64-cross libxcb1-dev:arm64
```

Then, with the repository mounted at `/work` and running as your own user so the outputs are not root-owned:

```sh
bash packages/tui/native/linux/build.sh
CC=aarch64-linux-gnu-gcc bash packages/tui/native/linux/build.sh
```

`test/native-clipboard-linux.test.ts` checks the hardening flags of both prebuilds.

## Testing

Install the build dependencies plus `pkg-config`, `Xvfb`, and `xclip`, then run from `packages/tui`:

```sh
node --test test/native-clipboard-linux.test.ts
```

Tests use isolated X11 servers, not the desktop clipboard. They skip when dependencies are missing.
