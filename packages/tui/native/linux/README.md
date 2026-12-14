# Linux clipboard helper

Provides asynchronous X11 text and image reads using `libxcb.so.1`. Prebuilds support x64 and arm64 on glibc and musl. Reads have bounded waits; if a native operation stalls, the helper remains unavailable until it finishes.

Coding-agent falls back to command-line tools when native reads are unavailable. Wayland reads use `wl-paste`; all Linux writes use the existing command-line or terminal clipboard paths.

## Building

Install a C compiler and XCB development headers, then run from the repository root on each supported Linux architecture:

```sh
npm --prefix packages/tui run build:native:linux
```

The committed prebuilds are built in `debian:bookworm-slim` (`debian@sha256:e67eeead736ff7bbe258ef088bff683635c561b1fcfefad0806c1df4ab49ce0e`), with the arm64 one cross-compiled; the target comes from `$CC -dumpmachine`. From the repository root, with Docker:

```sh
docker run -d --name tui-native-build -v "$PWD":/work -w /work debian@sha256:e67eeead736ff7bbe258ef088bff683635c561b1fcfefad0806c1df4ab49ce0e sleep infinity
docker exec tui-native-build sh -c 'dpkg --add-architecture arm64 && apt-get update && apt-get install -y gcc libc6-dev libxcb1-dev pkg-config gcc-aarch64-linux-gnu libc6-dev-arm64-cross libxcb1-dev:arm64'
docker exec -u "$(id -u):$(id -g)" tui-native-build bash packages/tui/native/linux/build.sh
docker exec -u "$(id -u):$(id -g)" -e CC=aarch64-linux-gnu-gcc tui-native-build bash packages/tui/native/linux/build.sh
docker exec tui-native-build sh -c 'gcc --version | head -n 1; aarch64-linux-gnu-gcc --version | head -n 1'
docker rm -f tui-native-build
```

The builds run as your own user, so the outputs are not root-owned. The committed bytes come from `gcc (Debian 12.2.0-14+deb12u1) 12.2.0` and `aarch64-linux-gnu-gcc (Debian 12.2.0-14) 12.2.0`. `apt-get` installs the newest bookworm packages, so a later point release can change the bytes.

`test/native-clipboard-linux.test.ts` checks the hardening flags of both prebuilds.

## Testing

Install the build dependencies plus `pkg-config`, `Xvfb`, and `xclip`, then run from `packages/tui`:

```sh
node --test test/native-clipboard-linux.test.ts
```

Tests use isolated X11 servers, not the desktop clipboard. They skip when dependencies are missing.
