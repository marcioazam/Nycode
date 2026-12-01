"""Unit tests for scripts/ci/release/binary_headers.py."""

from __future__ import annotations

import hashlib
import os
import struct
import sys
import tarfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import binary_headers


def _elf64_le(machine: int) -> bytes:
    hdr = bytearray(64)
    hdr[0:4] = b"\x7fELF"
    hdr[4] = 2  # 64-bit
    hdr[5] = 1  # little-endian
    struct.pack_into("<H", hdr, 18, machine)
    return bytes(hdr)


def _macho64_le(cputype: int) -> bytes:
    hdr = bytearray(32)
    struct.pack_into("<II", hdr, 0, binary_headers.MACHO_MAGIC_64_LE, cputype)
    return bytes(hdr)


def _macho_fat(cputypes: list[int]) -> bytes:
    hdr = bytearray(8 + 20 * len(cputypes))
    struct.pack_into(">II", hdr, 0, binary_headers.MACHO_FAT_MAGIC_BE, len(cputypes))
    for idx, cpu in enumerate(cputypes):
        struct.pack_into(">I", hdr, 8 + idx * 20, cpu)
    return bytes(hdr)


def _pe(machine: int) -> bytes:
    buf = bytearray(128)
    buf[0:2] = b"MZ"
    struct.pack_into("<I", buf, 0x3C, 0x40)
    buf[0x40:0x44] = b"PE\x00\x00"
    struct.pack_into("<H", buf, 0x44, machine)
    return bytes(buf)


def test_detect_elf_macho_and_pe_headers(tmp_path: Path) -> None:
    assert binary_headers.detect_binary_targets(
        _elf64_le(binary_headers.ELF_EM_X86_64)
    ) == {"linux-x64"}
    assert binary_headers.detect_binary_targets(
        _elf64_le(binary_headers.ELF_EM_AARCH64)
    ) == {"linux-arm64"}
    assert binary_headers.detect_binary_targets(
        _macho64_le(binary_headers.CPU_TYPE_ARM64)
    ) == {"darwin-arm64"}
    assert binary_headers.detect_binary_targets(
        _macho64_le(binary_headers.CPU_TYPE_X86_64)
    ) == {"darwin-x64"}
    assert binary_headers.detect_binary_targets(
        _macho_fat([binary_headers.CPU_TYPE_X86_64, binary_headers.CPU_TYPE_ARM64])
    ) == {"darwin-x64", "darwin-arm64"}
    assert binary_headers.detect_binary_targets(
        _pe(binary_headers.IMAGE_FILE_MACHINE_AMD64)
    ) == {"windows-x64"}
    assert binary_headers.detect_binary_targets(
        _pe(binary_headers.IMAGE_FILE_MACHINE_ARM64)
    ) == {"windows-arm64"}
    assert binary_headers.detect_binary_targets(b"short") == set()

    bin_fp = tmp_path / "nycode"
    bin_fp.write_bytes(_macho64_le(binary_headers.CPU_TYPE_ARM64))
    assert (
        binary_headers.main(["verify", "--platform", "darwin-arm64", str(bin_fp)]) == 0
    )
    assert binary_headers.main(["verify", "--platform", "linux-x64", str(bin_fp)]) == 1
    try:
        binary_headers.verify_binary_for_platform(bin_fp, "windows-x64")
    except ValueError as exc:
        assert "expected binary header" in str(exc)
    else:
        raise AssertionError("Expected ValueError for platform mismatch")


def test_deterministic_tar_gz_byte_identical_across_mtimes(tmp_path: Path) -> None:
    src_a = tmp_path / "src_a"
    src_b = tmp_path / "src_b"
    for idx, src in enumerate((src_a, src_b)):
        (src / "sub").mkdir(parents=True)
        exe = src / "nycode"
        exe.write_bytes(b"#!/bin/sh\necho hi\n")
        exe.chmod(0o755)
        txt = src / "sub" / "readme.txt"
        txt.write_text("hello deterministic release\n", encoding="utf-8")
        os.symlink("readme.txt", src / "sub" / "link.txt")
        ts = 1_700_000_000 + idx * 99_999
        os.utime(exe, (ts, ts))
        os.utime(txt, (ts, ts))

    out_a = tmp_path / "a.tar.gz"
    out_b = tmp_path / "b.tar.gz"
    assert (
        binary_headers.main(["tar", "--source", str(src_a), "--output", str(out_a)])
        == 0
    )
    assert (
        binary_headers.main(["tar", "--source", str(src_b), "--output", str(out_b)])
        == 0
    )

    digest_a = hashlib.sha256(out_a.read_bytes()).hexdigest()
    digest_b = hashlib.sha256(out_b.read_bytes()).hexdigest()
    assert digest_a == digest_b

    with tarfile.open(out_a, "r:gz") as tf:
        members = tf.getmembers()
        assert [m.name for m in members] == [
            "nycode",
            "nycode/nycode",
            "nycode/sub",
            "nycode/sub/link.txt",
            "nycode/sub/readme.txt",
        ]
        assert all(m.mtime == 0 and m.uid == 0 and m.gid == 0 for m in members)
        by_name = {m.name: m for m in members}
        assert by_name["nycode/nycode"].mode == 0o755
        assert by_name["nycode/sub/readme.txt"].mode == 0o644
