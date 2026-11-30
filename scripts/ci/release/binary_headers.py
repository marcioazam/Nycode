#!/usr/bin/env python3
"""Binary header architecture validator (ELF / Mach-O / PE) and deterministic tar.gz builder."""

from __future__ import annotations

import argparse
import gzip
import io
import os
import struct
import sys
import tarfile
from pathlib import Path

ELF_MAGIC = b"\x7fELF"
ELF_EM_X86_64 = 62
ELF_EM_AARCH64 = 183

MACHO_MAGIC_64_LE = 0xFEEDFACF
MACHO_MAGIC_64_BE = 0xCFFAEDFE
MACHO_FAT_MAGIC_BE = 0xCAFEBABE
MACHO_FAT_MAGIC_64_BE = 0xCAFEBABF
CPU_TYPE_X86_64 = 0x01000007
CPU_TYPE_ARM64 = 0x0100000C

PE_MZ_MAGIC = b"MZ"
PE_SIGNATURE = b"PE\x00\x00"
IMAGE_FILE_MACHINE_AMD64 = 0x8664
IMAGE_FILE_MACHINE_ARM64 = 0xAA64


def detect_binary_targets(data: bytes) -> set[str]:
    """Return canonical `<os>-<arch>` targets matched by an executable header."""
    targets: set[str] = set()
    if len(data) < 20:
        return targets

    if data[:4] == ELF_MAGIC and data[4] == 2:
        endian = "<" if data[5] == 1 else ">" if data[5] == 2 else ""
        if endian:
            (machine,) = struct.unpack_from(f"{endian}H", data, 18)
            if machine == ELF_EM_X86_64:
                targets.add("linux-x64")
            elif machine == ELF_EM_AARCH64:
                targets.add("linux-arm64")
        return targets

    (magic_be,) = struct.unpack_from(">I", data, 0)
    (magic_le,) = struct.unpack_from("<I", data, 0)
    if magic_le == MACHO_MAGIC_64_LE or magic_be == MACHO_MAGIC_64_BE:
        endian = "<" if magic_le == MACHO_MAGIC_64_LE else ">"
        (cputype,) = struct.unpack_from(f"{endian}I", data, 4)
        if cputype == CPU_TYPE_X86_64:
            targets.add("darwin-x64")
        elif cputype == CPU_TYPE_ARM64:
            targets.add("darwin-arm64")
        return targets

    if magic_be in (MACHO_FAT_MAGIC_BE, MACHO_FAT_MAGIC_64_BE) and len(data) >= 8:
        (nfat_arch,) = struct.unpack_from(">I", data, 4)
        stride = 20 if magic_be == MACHO_FAT_MAGIC_BE else 32
        offset = 8
        for _ in range(min(nfat_arch, 16)):
            if offset + stride > len(data):
                break
            (cputype,) = struct.unpack_from(">I", data, offset)
            if cputype == CPU_TYPE_X86_64:
                targets.add("darwin-x64")
            elif cputype == CPU_TYPE_ARM64:
                targets.add("darwin-arm64")
            offset += stride
        return targets

    if data[:2] == PE_MZ_MAGIC and len(data) >= 0x40:
        (pe_offset,) = struct.unpack_from("<I", data, 0x3C)
        if (
            0 <= pe_offset <= len(data) - 6
            and data[pe_offset : pe_offset + 4] == PE_SIGNATURE
        ):
            (machine,) = struct.unpack_from("<H", data, pe_offset + 4)
            if machine == IMAGE_FILE_MACHINE_AMD64:
                targets.add("windows-x64")
            elif machine == IMAGE_FILE_MACHINE_ARM64:
                targets.add("windows-arm64")
    return targets


def verify_binary_for_platform(binary_path: Path, platform: str) -> None:
    """Raise ValueError if `binary_path` does not carry a valid header for `platform`."""
    with binary_path.open("rb") as fh:
        header = fh.read(4096)
    matched = detect_binary_targets(header)
    if platform not in matched:
        raise ValueError(
            f"{binary_path}: expected binary header `{platform}`, detected {sorted(matched) or 'none'}"
        )


def create_deterministic_tar_gz(
    source_dir: Path, archive_path: Path, prefix: str = "nycode"
) -> None:
    """Create a reproducible `.tar.gz` (`mtime=0`, `uid/gid=0`, sorted paths, gzip `mtime=0`)."""
    entries = sorted(
        source_dir.rglob("*"), key=lambda p: p.relative_to(source_dir).as_posix()
    )
    archive_path.parent.mkdir(parents=True, exist_ok=True)
    with (
        archive_path.open("wb") as raw_out,
        gzip.GzipFile(filename="", mode="wb", fileobj=raw_out, mtime=0) as gz_out,
        tarfile.open(mode="w", fileobj=gz_out, format=tarfile.PAX_FORMAT) as tf,
    ):
        root_info = tarfile.TarInfo(name=prefix)
        root_info.type = tarfile.DIRTYPE
        root_info.mode = 0o755
        root_info.mtime = 0
        root_info.uid = 0
        root_info.gid = 0
        root_info.uname = ""
        root_info.gname = ""
        tf.addfile(root_info)

        for item in entries:
            rel = item.relative_to(source_dir).as_posix()
            arcname = f"{prefix}/{rel}"
            st = item.lstat()
            info = tarfile.TarInfo(name=arcname)
            info.mtime = 0
            info.uid = 0
            info.gid = 0
            info.uname = ""
            info.gname = ""
            if item.is_symlink():
                info.type = tarfile.SYMTYPE
                info.linkname = os.readlink(item)
                info.mode = 0o777
                tf.addfile(info)
            elif item.is_dir():
                info.type = tarfile.DIRTYPE
                info.mode = 0o755
                tf.addfile(info)
            elif item.is_file():
                data = item.read_bytes()
                info.type = tarfile.REGTYPE
                info.size = len(data)
                info.mode = 0o755 if (st.st_mode & 0o111) else 0o644
                tf.addfile(info, io.BytesIO(data))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_verify = sub.add_parser(
        "verify", help="Verify executable header matches target platform"
    )
    p_verify.add_argument("--platform", required=True)
    p_verify.add_argument("binary", type=Path)

    p_tar = sub.add_parser("tar", help="Pack directory into a deterministic .tar.gz")
    p_tar.add_argument("--source", required=True, type=Path)
    p_tar.add_argument("--output", required=True, type=Path)
    p_tar.add_argument("--prefix", default="nycode")

    args = parser.parse_args(argv)
    if args.cmd == "verify":
        try:
            verify_binary_for_platform(args.binary, args.platform)
        except ValueError as exc:
            print(str(exc), file=sys.stderr)
            return 1
        return 0

    create_deterministic_tar_gz(args.source, args.output, args.prefix)
    return 0


if __name__ == "__main__":
    sys.exit(main())
