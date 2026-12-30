"""Build a self-contained browser playtest from tracked runtime files."""
from base64 import b64encode
from pathlib import Path
import argparse
import json
import re
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
VERSION = json.loads((ROOT / "package.json").read_text())["version"]
NAME = "PeakShredX-" + VERSION
INFO = f"""PeakShredX  /  v{VERSION}  /  Desktop playtest

1. Extract this whole folder. Keep the assets and src folders beside index.html.
2. Open index.html in a current desktop browser. Click a mode to enable audio.
3. Try Big Air, then choose a course and open Practice Lines. Ready for Kai?
   Choose Story Mode and start the World Tour.

Choose Regular or Goofy in Settings > Controls > Stance.
Arrow keys steer. Space jumps. Hold X in air. On rails, tap X or use Space + X. Shift toggles boost.
Press P to pause. How to Play covers gamepads, keyboard bindings and manual tricks.

Private rooms need the hosted game. File mode uses simpler audio. Local saves
are separate from the website and may change if you move the folder, clear
browser storage or change browsers. Use the hosted game for your main save.

See docs/Rider-Guide.md for technique and README.md for credits.
"""


def files():
    paths = subprocess.check_output(
        ["git", "ls-files", "-z", "--", "src", "assets", "index.html",
         "README.md", "docs/Rider-Guide.md"], cwd=ROOT
    ).decode().strip("\0").split("\0")
    # These superseded covers are retained for historical design work.
    old = {"assets/title.png", "assets/skyshredx.webp", "assets/mark.svg"}
    entries = {"READ-ME-FIRST.txt": INFO.encode()}
    for name in paths:
        path = ROOT / name
        if name in old:
            continue
        if path.is_symlink() or not path.is_file():
            raise ValueError(name)
        entries[name] = path.read_bytes()
    # Ship the credits without development links that are absent from this ZIP.
    readme = entries["README.md"].decode()
    entries["README.md"] = (
        "# PeakShredX  /  Desktop playtest\n\n" + INFO +
        "\n" + readme[readme.index("## Assets and licenses"):]
    ).encode()
    html = entries["index.html"].decode()
    assert f"V. {VERSION}" in html
    # A manifest only applies to a served copy. File URLs can block local fonts.
    html = re.sub(r'    <link rel="manifest"[^>]+>\n', '', html)
    entries["index.html"] = html.encode()
    font = b"data:font/ttf;base64," + b64encode(entries["assets/BarlowCondensed_700Bold.ttf"])
    entries["src/game.css"] = entries["src/game.css"].replace(
        b"../assets/BarlowCondensed_700Bold.ttf", font
    )
    for name, data in entries.items():
        if name.endswith((".js", ".css", ".html")):
            for removed in old:
                assert removed.encode() not in data, (name, removed)
    for ref in re.findall(r'(?:src|href)="((?:assets|src)/[^"]+)"', html):
        assert ref in entries, ref
    for name, data in entries.items():
        if name.endswith(".css"):
            for ref in re.findall(r'url\(["\x27]?\.\./(assets/[\w./-]+)', data.decode()):
                assert ref in entries, (name, ref)
    return entries


def build(target):
    entries = files()
    target.parent.mkdir(exist_ok=True, parents=True)
    with ZipFile(target, "x") as archive:
        for name, data in sorted(entries.items()):
            item = ZipInfo(NAME + "/" + name)
            item.external_attr = 0o100644 << 16
            archive.writestr(item, data, compress_type=ZIP_DEFLATED, compresslevel=6)
    with ZipFile(target) as archive:
        assert archive.testzip() is None
        assert len(archive.namelist()) == len(entries)
    print(f"{target}  /  {len(entries)} files  /  {target.stat().st_size} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", nargs="?", type=Path, default=Path(NAME + ".zip"))
    build(parser.parse_args().output)
