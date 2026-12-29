"""Rebuild the public benchmark site from a clean checkout, including offline downloads."""
from pathlib import Path
import argparse
import json
import shutil
import tempfile
import zipfile

import bench
import publish

ROOT = bench.ROOT
REFERENCE = ROOT / "web/reference.zip"


def freeze(site, destination):
    """Save only the ten public reports and their recorded poses. No scripts or run directories."""
    with zipfile.ZipFile(destination, "x", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for name in [*publish.PUBLIC, "armor"]:
            report = bench.load_report(site / f"{name}.json")
            publish.check_public(report, name)
            path = "armor/comparison.json" if name == "armor" else f"{name}.json"
            z.writestr(path, json.dumps(report, separators=(",", ":"), allow_nan=False))
        armor = {f"{course}-{planner}" for course in publish.ARMOR[1]
                 for planner in publish.ARMOR[-1]}
        for name in sorted(armor | {"starter", "hybrid", "intersection", "artillery",
                                    "transport", "screen", "scatter", "airdrop", "crossfire"}):
            filename = f"{name}.replay.html"
            html = (site / filename).read_text(encoding="utf-8")
            data = json.loads(html.partition(publish.MARKER)[2].partition("</script>")[0])
            path = f"armor/replays/{name}.html" if name in armor else filename
            raw = json.dumps(data, separators=(",", ":"), allow_nan=False).replace("<", r"\u003c")
            z.writestr(path, publish.MARKER + raw + "</script>")


def build():
    # Build the source archive from the publisher's public file list, even on
    # hosts without a .git directory. Validate it again inside publish().
    dist = ROOT / "web/dist"
    dist.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dist) as temp:
        bundle = Path(temp) / publish.ARCHIVE
        with zipfile.ZipFile(bundle, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
            for name in sorted(publish.source_files()):
                item = zipfile.ZipInfo("TrafficChallenge/" + name)
                item.external_attr = (0o100755 if (ROOT / name).stat().st_mode & 0o111 else 0o100644) << 16
                z.writestr(item, (ROOT / name).read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
        output = Path(temp) / "release"
        with zipfile.ZipFile(REFERENCE) as z:
            runs = zipfile.Path(z)
            publish.publish(runs, output, bundle, runs / "armor")
        live = dist / "release"
        if live.exists():
            shutil.rmtree(live)
        output.rename(live)
        print(live / "index.html")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--freeze", type=Path, nargs=2, metavar=("VALIDATED_SITE", "NEW_ZIP"))
    args = parser.parse_args()
    if args.freeze:
        freeze(*args.freeze)
    else:
        build()
