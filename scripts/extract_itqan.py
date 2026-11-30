"""Extract a numbered range from the CamScanner Itqan ZIP."""
import argparse
import re
from pathlib import Path
from zipfile import ZipFile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("archive", type=Path)
parser.add_argument("first", type=int)
parser.add_argument("last", type=int)
parser.add_argument("destination", type=Path)
args = parser.parse_args()
if not 1 <= args.first <= args.last:
    parser.error("Use a positive, ascending scan range.")

with ZipFile(args.archive) as archive:
    scans = {}
    for item in archive.infolist():
        match = re.search(r"[_-](\d+)\.pdf$", item.filename, re.I)
        if match:
            number = int(match[1])
            if number in scans:
                parser.error(f"Duplicate scan {number}")
            scans[number] = item
    selected = range(args.first, args.last + 1)
    for number in selected:
        if number not in scans:
            parser.error(f"Missing scan {number}")
    args.destination.mkdir(parents=True, exist_ok=True)
    for number in selected:
        target = args.destination / f"scan-{number:03}.pdf"
        data = archive.read(scans[number])
        if target.exists():
            if target.read_bytes() != data:
                parser.error(f"Existing file differs: {target}")
            continue
        with target.open("xb") as output:
            output.write(data)
