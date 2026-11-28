"""Append the WebView site and compiled Java classes before APK alignment and signing."""
import argparse
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

web = Path(__file__).resolve().parents[1] / "web"
parser = argparse.ArgumentParser()
parser.add_argument("--apk", type=Path, required=True)
parser.add_argument("--dex", type=Path, required=True)
args = parser.parse_args()
with ZipFile(args.apk, "a", ZIP_DEFLATED, compresslevel=8) as apk:
    apk.write(args.dex, "classes.dex")
    for name in ("LICENSE", "THIRD_PARTY.md", "AUTHORS.md"):
        apk.write(web.parent / name, "assets/notices/" + name)
    for path in sorted(web.rglob("*")):
        if path.is_file():
            apk.write(path, "assets/toolbox/" + path.relative_to(web).as_posix())
