"""Join the evidenced seats to the official VG250 municipality points."""

import argparse
import json
import re
from collections import Counter, defaultdict
from datetime import date
from math import isfinite
from pathlib import Path

from openpyxl import load_workbook


DATA = Path(__file__).resolve().parents[1] / "data"
SEATS = DATA / "sitze-2025-12-31.json"


def municipality_key(proof):
    extract = proof.get("extract") or ""
    if proof["source"] == "gemeindeverzeichnis-gv100ad-2025":
        if proof["location"].endswith("Satzart 60"):
            match = re.match(r"^([0-9]{8}) · ", extract)
            return match[1] if match else None
    if proof["source"] == "gemeindeverzeichnis-2025":
        match = re.match(
            r"^([0-9]{2}) · ([0-9]) · ([0-9]{2}) · [0-9]{4} · ([0-9]{3}) · ",
            extract,
        )
        return "".join(match.groups()) if match else None
    return None


def points_by_key(source, as_of):
    workbook = load_workbook(source, read_only=True, data_only=True)
    try:
        stand = f"Stand: {date.fromisoformat(as_of):%d.%m.%Y}"
        if stand not in str(workbook["Deckblatt"]["A2"].value).splitlines():
            raise ValueError(f"VG250-Deckblatt weist {stand} nicht aus")
        rows = iter(workbook["VG250_PK"].values)
        columns = next(rows)
        ags, longitude, latitude = map(columns.index, ("AGS", "LON_DEZ", "LAT_DEZ"))
        points = defaultdict(set)
        for row in rows:
            key = str(row[ags])
            lon, lat = row[longitude], row[latitude]
            if (
                re.fullmatch(r"[0-9]{8}", key)
                and type(lon) in (int, float)
                and isfinite(lon)
                and -180 <= lon <= 180
                and type(lat) in (int, float)
                and isfinite(lat)
                and -90 <= lat <= 90
            ):
                points[key].add((lon, lat))
        if not points:
            raise ValueError("VG250_PK enthält keine gültigen Gemeinde-Ortspunkte")
        return points
    finally:
        workbook.close()


def main(source, target):
    seats = json.loads(SEATS.read_text(encoding="utf-8"))
    points = points_by_key(source, seats["asOf"])
    resolved, missing = {}, {}
    for place in sorted(seats["places"], key=lambda place: place["id"]):
        name = place["id"]
        if name in resolved or name in missing:
            raise ValueError(f"Doppelter Ort im Sitzverzeichnis: {name}")
        keys = sorted(
            {key for proof in place["evidence"] if (key := municipality_key(proof))}
        )
        if not keys:
            missing[name] = {"reason": "noMunicipalityKey"}
            continue
        if len(keys) > 1:
            missing[name] = {"reason": "ambiguousMunicipalityKey", "ags": keys}
            continue
        key = keys[0]
        locations = points[key]
        if len(locations) != 1:
            missing[name] = {
                "reason": "officialPointNotUnique" if locations else "officialPointMissing",
                "ags": [key],
            }
            continue
        lon, lat = next(iter(locations))
        resolved[name] = {"ags": key, "longitude": lon, "latitude": lat}

    data = {
        "asOf": seats["asOf"],
        "evidence": SEATS.name,
        "places": resolved,
        "missing": missing,
    }
    target.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(
        f"{len(resolved)} von {len(seats['places'])} Ortsdatensätzen "
        "mit eindeutigem amtlichem Ortspunkt."
    )
    for reason, count in sorted(Counter(gap["reason"] for gap in missing.values()).items()):
        print(f"{reason}: {count}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path, help="verwaltungsgebiete.xlsx aus dem VG250-Archiv")
    parser.add_argument("output", type=Path, help="Pfad der erzeugten JSON-Datei")
    args = parser.parse_args()
    main(args.workbook, args.output)
