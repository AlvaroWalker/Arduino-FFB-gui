#!/usr/bin/env python3
"""Modern GUI build: pinned Processing 4 + libraries, one command.

Replaces the old "install Processing 3.5.4 + Java 8 by hand, install three
libraries by hand, move the .pde files into a folder named wheel_control"
procedure with:

  python tools/build_gui.py setup   # download pinned Processing 4.4.8 (portable, sha256-verified)
                                    # + GameControlPlus, Sprites, controlP5 into .tools/sketchbook/libraries
  python tools/build_gui.py build   # headless compile check: processing-java --build
  python tools/build_gui.py export  # export a runnable application into build-app/
  python tools/build_gui.py all --export

Everything is downloaded into the project-local `.tools/` directory; nothing
is installed system-wide. The sketch itself lives in `wheel_control/`
(Processing requires the sketch folder to be named after the main .pde).

Library zips are the upstream distribution files (lagers.org.uk / sojamo.de),
the same files the Processing Contribution Manager historically served.
"""
from __future__ import annotations

import argparse
import hashlib
import os
import platform
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKETCH = ROOT / "wheel_control"
TOOLS_DIR = Path(os.environ.get("FFB_GUI_TOOLS_DIR", ROOT / ".tools"))
PROCESSING_VERSION = os.environ.get("PROCESSING_VERSION", "4.4.8")
PROCESSING_TAG = "processing-1308-4.4.8"  # release tag for 4.4.8

# asset filename -> sha256 (from the GitHub release API for PROCESSING_TAG)
PROCESSING_ASSETS = {
    "windows-x64": (
        "processing-4.4.8-windows-x64-portable.zip",
        "b9f2fd6ad0c81f63cf26d6bbb07675bb3edd10cc4a2f7a57b0390a75c12c35bf",
    ),
    "linux-x64": (
        "processing-4.4.8-linux-x64-portable.zip",
        "34315ee1d8a8f970b0f22d0eb818ece66f00143b0e7af11083607873a16df96a",
    ),
    "linux-aarch64": (
        "processing-4.4.8-linux-aarch64-portable.zip",
        "46bebaa8ff65cb002040778ce9a817bce79e3625293858a2cc1bdfca57532f6d",
    ),
    "macos-aarch64": (
        "processing-4.4.8-macos-aarch64-portable.zip",
        "068794c6a869c28962dde04c48d3751fd9b2cdbca28cba9bf94df1ac750115e0",
    ),
    "macos-x64": (
        "processing-4.4.8-macos-x64-portable.zip",
        "b2c853416af627c3b2a61c5db6decb452743480e092ea56f569c39f2ad3f",
    ),
}

# (folder in sketchbook/libraries, upstream zip URL, top-level folder inside zip or "" if files are at zip root)
LIBRARIES = [
    ("GameControlPlus", "http://www.lagers.org.uk/processing/gamecontrol/GameControlPlus.zip", ""),
    ("Sprites", "http://www.lagers.org.uk/processing/sprites/Sprites.zip", "Sprites"),
    ("controlP5", "http://www.sojamo.de/libraries/controlP5/controlP5.zip", "controlP5"),
]


def platform_key() -> str:
    machine = platform.machine().lower()
    arch = "aarch64" if machine in ("arm64", "aarch64") else "x64"
    if sys.platform.startswith("win"):
        return "windows-x64"
    if sys.platform == "darwin":
        return f"macos-{arch}"
    return f"linux-{arch}"


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 0:
        print(f"already downloaded: {dest}")
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    print(f"Downloading {url} -> {dest}")
    urllib.request.urlretrieve(url, dest)


def find_processing_java() -> Path | None:
    """Locate the Processing launcher in the extracted portable install.

    Processing 4.4.8 Windows/macOS portable installs ship only the app
    executable (`Processing.exe` / `Processing.app`), whose legacy
    command-line mode is available as `Processing.exe cli --sketch=... --build`.
    Older/Linux layouts may still ship a `processing-java` script.
    """
    base = TOOLS_DIR / "processing"
    if not base.exists():
        return None
    for pattern in ("Processing.exe", "processing-java*", "processing"):
        candidates = [
            c for c in base.rglob(pattern)
            if c.is_file() and not c.name.endswith((".bat", ".sh")) and c.suffix not in (".ico", ".cfg")
        ]
        if candidates:
            candidates.sort(key=lambda p: len(p.parts))
            return candidates[0]
    return None


def setup_processing() -> Path:
    key = platform_key()
    asset, expected_sha = PROCESSING_ASSETS[key]
    asset_path = TOOLS_DIR / "downloads" / asset
    url = f"https://github.com/processing/processing4/releases/download/{PROCESSING_TAG}/{asset}"
    download(url, asset_path)
    actual = sha256_of(asset_path)
    if actual != expected_sha:
        raise RuntimeError(f"SHA256 mismatch for {asset}:\n  expected {expected_sha}\n  actual   {actual}")
    print(f"SHA256 OK: {asset}")
    extract_dir = TOOLS_DIR / "processing"
    if find_processing_java() is None:
        extract_dir.mkdir(parents=True, exist_ok=True)
        print(f"Extracting {asset} -> {extract_dir} (this can take a while)")
        with zipfile.ZipFile(asset_path) as zf:
            zf.extractall(extract_dir)
    exe = find_processing_java()
    if exe is None:
        raise RuntimeError("processing-java not found after extracting the Processing portable zip")
    if not sys.platform.startswith("win"):
        for f in extract_dir.rglob("*"):
            if f.is_file() and f.name in ("processing-java", "Processing", "processing"):
                f.chmod(0o755)
    print(f"Processing: {exe}")
    link_sketchbook_next_to_pde(exe)
    return exe


def preferences_file() -> Path:
    """Where the PDE CLI (processing.mode.java.Commander) reads preferences.

    Windows: %APPDATA%/Processing/preferences.txt
    Linux/macOS (DefaultPlatform): ~/.processing/preferences.txt
    """
    if sys.platform.startswith("win"):
        appdata = os.environ.get("APPDATA") or str(Path.home() / "AppData" / "Roaming")
        return Path(appdata) / "Processing" / "preferences.txt"
    return Path.home() / ".processing" / "preferences.txt"


def link_sketchbook_next_to_pde(exe: Path) -> None:
    """Point the PDE sketchbook at our project-local `.tools/sketchbook`.

    The headless CLI (`Processing.exe cli ...` -> Commander) resolves the
    sketchbook from the `sketchbook.path.four` key in preferences.txt (the
    portable `settings.txt` override is only honoured by the GUI launcher,
    not by the CLI). So setup sets exactly that one key, preserving every
    other preference line. Delete that line to undo.
    """
    sketchbook = TOOLS_DIR / "sketchbook"
    sketchbook.mkdir(parents=True, exist_ok=True)
    (sketchbook / "libraries").mkdir(parents=True, exist_ok=True)
    pref = preferences_file()
    pref.parent.mkdir(parents=True, exist_ok=True)
    lines: list[str] = []
    if pref.exists():
        lines = [l for l in pref.read_text(encoding="utf-8", errors="replace").splitlines()
                 if not l.startswith("sketchbook.path")]
    # Processing 4 reads the sketchbook path from `sketchbook.path.four`
    # (Preferences.getSketchbookPath); write that key.
    lines.append(f"sketchbook.path.four={sketchbook.resolve().as_posix()}")
    pref.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Set sketchbook.path in {pref} -> {sketchbook}")


def setup_libraries() -> None:
    libs_dir = TOOLS_DIR / "sketchbook" / "libraries"
    libs_dir.mkdir(parents=True, exist_ok=True)
    for folder_name, url, top in LIBRARIES:
        dest_lib = libs_dir / folder_name
        if (dest_lib / "library.properties").exists():
            print(f"library already installed: {folder_name}")
            continue
        zip_path = TOOLS_DIR / "downloads" / f"{folder_name}.zip"
        download(url, zip_path)
        print(f"Installing {folder_name} -> {dest_lib}")
        if dest_lib.exists():
            shutil.rmtree(dest_lib)
        dest_lib.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(zip_path) as zf:
            for member in zf.namelist():
                if member.startswith("__MACOSX/") or "/._" in member or member.endswith("/._"):
                    continue
                name = member
                if top and name.startswith(top + "/"):
                    name = name[len(top) + 1:]
                if not name:
                    continue
                if name.endswith("/"):
                    (dest_lib / name.rstrip("/")).mkdir(parents=True, exist_ok=True)
                    continue
                target = dest_lib / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(zf.read(member))
        if not (dest_lib / "library.properties").exists():
            raise RuntimeError(f"{folder_name}: library.properties missing after install from {url}")
    # Workaround: in the Processing 4.4.8 portable install, the headless CLI
    # does not pick up the bundled core libraries from modes/java/libraries
    # (`No library found for processing.serial`), while sketchbook libraries
    # are found. Copy the bundled Serial core library into the sketchbook so
    # the CLI build resolves processing.serial the same way as the others.
    serial_dest = libs_dir / "serial"
    if not (serial_dest / "library" / "jssc.jar").exists():
        candidates = sorted(
            (TOOLS_DIR / "processing").rglob("modes/java/libraries/serial/library.properties"),
            key=lambda p: len(p.parts),
        )
        if candidates:
            src = candidates[0].parent
            print(f"Copying bundled Serial core library {src} -> {serial_dest}")
            if serial_dest.exists():
                shutil.rmtree(serial_dest)
            shutil.copytree(src, serial_dest)
        else:
            print("WARNING: bundled Serial core library not found under .tools/processing")
    # The Processing 4.4.8 portable zip's bundled Serial library folder only
    # contains jssc.jar (native comm lib) — the processing.serial classes jar
    # is missing, so the PDE library scan rejects it. Fetch the official
    # org.processing:serial jar (Maven Central, sha256-pinned) as serial.jar;
    # the bundled jssc.jar stays alongside it for the native libraries.
    serial_jar = serial_dest / "library" / "serial.jar"
    maven_url = "https://repo1.maven.org/maven2/org/processing/serial/3.3.7/serial-3.3.7.jar"
    maven_sha256 = "5ca97f6d1a62e8d523533aeb7a984ea0074a2d30b4286f837909213ded1c99cf"
    jar_path = TOOLS_DIR / "downloads" / "serial-3.3.7.jar"
    download(maven_url, jar_path)
    if sha256_of(jar_path) != maven_sha256:
        raise RuntimeError(f"SHA256 mismatch for {jar_path}")
    if serial_dest.exists():
        shutil.copy2(jar_path, serial_jar)
    # The bundled serial library.properties only has name/version, which the
    # sketchbook library scan rejects; write the full metadata PDE expects.
    props = serial_dest / "library.properties"
    if props.parent.exists():
        props.write_text(
            "name = Serial\n"
            "authors = [Processing Foundation](https://processing.org)\n"
            "url = https://processing.org/reference/libraries/serial/\n"
            "categories = I/O\n"
            "sentence = Serial communication for Processing.\n"
            "paragraph = Communicate with devices and other software over the serial port. "
            "Copied from the bundled Processing core library so the headless CLI build can "
            "resolve processing.serial from the sketchbook.\n"
            "version = 1\n"
            "prettyVersion = 1\n"
            "minRevision = 0\n"
            "maxRevision = 0\n",
            encoding="utf-8",
        )


def setup() -> Path:
    exe = setup_processing()
    setup_libraries()
    return exe


def run_processing(exe: Path, *args: str) -> int:
    # args is ("--build", "--output=<dir>") or ("--export", "--output=<dir>") style;
    # normalise to "<mode>" + "--output=<dir>" and invoke the right CLI flavour.
    mode = next(a for a in args if a in ("--build", "--export"))
    output = next((a for a in args if a.startswith("--output=")), None)
    if exe.name.startswith("processing-java"):
        cmd = [str(exe), f"--sketch={SKETCH}", mode, "--force"]
    else:
        # Processing 4.4.8 app executable: legacy CLI under the `cli` subcommand,
        # and --build/--export must be the final parameter.
        cmd = [str(exe), "cli", f"--sketch={SKETCH}", "--force"]
    if output:
        cmd.append(output)
    cmd.append(mode)
    print("+", " ".join(cmd))
    return subprocess.run(cmd).returncode


def build() -> int:
    exe = find_processing_java()
    if exe is None:
        exe = setup()
    out = ROOT / "build"
    return run_processing(exe, "--build", f"--output={out}")


def export() -> int:
    exe = find_processing_java()
    if exe is None:
        exe = setup()
    out = ROOT / "build-app"
    return run_processing(exe, "--export", f"--output={out}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("setup", help="Download pinned Processing 4 + libraries into .tools/")
    sub.add_parser("build", help="Headless compile check (processing-java --build)")
    p_exp = sub.add_parser("export", help="Export a runnable application to build-app/")
    p_all = sub.add_parser("all", help="setup + build")
    p_all.add_argument("--export", action="store_true", help="Also export an application after building")
    args = parser.parse_args(argv)
    if args.command == "setup":
        setup()
        return 0
    if args.command == "build":
        return build()
    if args.command == "export":
        return export()
    setup()
    rc = build()
    if rc == 0 and getattr(args, "export", False):
        rc = export()
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
