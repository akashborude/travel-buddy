"""Import the curated review collection using only Python's standard library."""

import json
import re
import sys
import zipfile
from datetime import datetime, timedelta
from pathlib import Path
from xml.etree import ElementTree as ET

SELECTED = [100, 98, 96, 91, 81, 78, 72, 61, 59, 55, 52, 29, 26, 24, 7]
NS = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


def main():
    source = Path(sys.argv[1])
    with zipfile.ZipFile(source) as archive:
        strings = []
        if "xl/sharedStrings.xml" in archive.namelist():
            strings = ["".join(t.itertext()) for t in ET.fromstring(
                archive.read("xl/sharedStrings.xml")
            ).findall("s:si", NS)]
        sheet = ET.fromstring(archive.read("xl/worksheets/sheet1.xml"))
        relationships = {r.attrib["Id"]: r.attrib["Target"] for r in ET.fromstring(
            archive.read("xl/worksheets/_rels/sheet1.xml.rels")
        )}
        links = {h.attrib["ref"]: relationships[h.attrib[REL]]
                 for h in sheet.findall("s:hyperlinks/s:hyperlink", NS)}
        reviews = {}
        for row in sheet.findall("s:sheetData/s:row", NS)[7:]:
            cells = {}
            for cell in row.findall("s:c", NS):
                value = cell.findtext("s:v", "", NS)
                if cell.get("t") == "s":
                    value = strings[int(value)]
                elif cell.get("t") == "inlineStr":
                    value = "".join(cell.find("s:is", NS).itertext())
                cells[re.sub(r"\d", "", cell.attrib["r"])] = value
            if not cells.get("A", "").isdigit():
                continue
            review_id = int(cells["A"])
            body = re.sub(r"https://lh3\.googleusercontent\.com/\S+", "", cells["H"]).strip()
            reviews[review_id] = {
                "id": review_id, "author": cells["C"], "rating": int(float(cells["F"])),
                "date": (datetime(1899, 12, 30) + timedelta(days=float(cells["E"]))).date().isoformat(),
                "body": body, "sourceUrl": links[f"K{row.attrib['r']}"],
            }
        assert len(reviews) == 100, "Expected the supplied 100-review export; review selection before importing another export."
        result = {
            "sourceFile": source.name,
            "sourceUrl": links.get("B2", ""),
            "count": len(reviews),
            "average": round(sum(r["rating"] for r in reviews.values()) / len(reviews), 2),
            "fromDate": min(r["date"] for r in reviews.values()),
            "toDate": max(r["date"] for r in reviews.values()),
            "reviews": [reviews[i] for i in SELECTED],
        }
        # Use the business link recorded in the workbook, rather than a guessed place ID.
        for row in sheet.findall("s:sheetData/s:row", NS):
            for cell in row.findall("s:c", NS):
                if cell.attrib["r"] == "B2":
                    value = cell.findtext("s:v", "", NS)
                    if cell.get("t") == "s":
                        value = strings[int(value)]
                    elif cell.get("t") == "inlineStr":
                        value = "".join(cell.find("s:is", NS).itertext())
                    if value.startswith("https://www.google.com/maps"):
                        result["sourceUrl"] = value
        assert result["sourceUrl"].startswith("https://www.google.com/maps"), "Missing business source URL"
        output = Path(__file__).resolve().parents[1] / "frontend/src/data/googleReviews.json"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Imported {len(SELECTED)} featured reviews; collection average {result['average']} / 5.")


if __name__ == "__main__":
    main()
