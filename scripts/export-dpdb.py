"""Publish the local DPDB audit as static, source-linked pages without PDFs.

Usage: python3 scripts/export-dpdb.py /path/to/Database_elemental_Properties_json
The research source folder is read-only. Generated pages go to public/database.
"""

from __future__ import annotations

import copy
import html
import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image


SOURCE = Path(sys.argv[1]).resolve()
DEST = Path(__file__).resolve().parent.parent / "public" / "database"
CATALOG = json.loads((SOURCE / "Preview_sources" / "catalog.json").read_text())
MANIFEST = json.loads((SOURCE / "Evidence_audit" / "manifest.json").read_text())
BASE = "https://www.particlesolidlab.com/database"


def esc(value: object) -> str:
    return html.escape(str(value or ""), quote=True)


def safe_link(url: str, label: str) -> str:
    if url in {"", "Reference"}:
        return ""
    if url.startswith(("https://", "http://")):
        return f'<a href="{esc(url)}" target="_blank" rel="noopener noreferrer">{esc(label)}</a>'
    return f'<span class="muted">{esc(url)}</span>'


def image_ref(raw: str) -> str:
    return "evidence/" + str(Path(raw).with_suffix(".webp")) if raw else ""


def image_link(raw: str, label: str = "View source image") -> str:
    path = image_ref(raw)
    return f'<a href="../{esc(path)}" target="_blank" rel="noopener">{esc(label)}</a>' if path else '<span class="pending">Image pending</span>'


CSS = """
:root{font-family:Inter,ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#183844;background:#f4f7fb}*{box-sizing:border-box}body{margin:0}a{color:#0e7c86;text-underline-offset:3px}a:focus-visible{outline:3px solid #bc7800;outline-offset:3px}header{background:#123a63;color:#fff;padding:21px max(20px,calc((100vw - 1140px)/2))}header a{color:#fff;text-decoration:none;font-weight:700}header small{display:block;color:#d3e5ed;margin-top:4px;font-weight:400}main{max-width:1180px;margin:auto;padding:32px 20px 80px}.back{font-size:14px}.eyebrow{margin:30px 0 6px;color:#0e7c86;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.12em}h1,h2,h3{font-family:"Iowan Old Style",Palatino,Georgia,serif}h1{font-size:clamp(35px,5vw,54px);margin:0 0 12px}h2{font-size:clamp(26px,3vw,34px);margin:38px 0 8px}h3{font-size:21px;margin:28px 0 8px}.lead,.note{color:#526b75;line-height:1.6;max-width:880px}.summary{display:flex;gap:12px;flex-wrap:wrap;margin:24px 0}.pill{background:#eaf6f6;border:1px solid #b4d6d8;border-radius:8px;padding:12px 16px;min-width:150px}.pill strong{display:block;font-size:23px}.pill span{font-size:13px;color:#526b75}.card{background:#fff;border:1px solid #d7e2e6;border-radius:11px;padding:18px;margin:18px 0;box-shadow:0 8px 28px #15394806}.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;min-width:700px;font-size:14px}th,td{text-align:left;vertical-align:top;padding:12px 10px;border-bottom:1px solid #dce6ea;overflow-wrap:anywhere}th{background:#edf5f7;color:#244655;font-size:13px;position:sticky;top:0}td:first-child{font-weight:600}.muted{color:#617981}.badge{font-size:12px;font-weight:600;padding:4px 7px;border-radius:4px;display:inline-block}.shot{background:#e2f4e8;color:#195942}.manual{background:#eaf1fc;color:#294d7a}.pending{color:#80520c}.value{white-space:pre-line}.source{min-width:165px}.source small{display:block;color:#526b75;line-height:1.5;margin-top:5px}.source a{display:inline-block;margin:0 10px 5px 0}.empty{padding:22px;background:#fff9e9;border:1px solid #f0dda9;border-radius:8px}.credit{color:#617981;font-size:13px;margin-top:44px}@media(max-width:600px){main{padding:22px 14px 60px}.card{padding:10px}.summary{display:grid;grid-template-columns:repeat(2,1fr)}.pill{min-width:0}table{font-size:13px}}
"""


def render_element(element: dict) -> tuple[str, int]:
    symbol = element["symbol"]
    fields = CATALOG["fields"]
    audit = MANIFEST[symbol]
    research = audit["research"]
    total = sum(len(research.get(field, [])) for field in fields)
    images = sum(bool(row[1]) for field in fields for row in research.get(field, []))
    manual = sum(bool(row[6]) for field in fields for row in research.get(field, []))
    pending = total - sum(bool(row[1] or row[6]) for field in fields for row in research.get(field, []))
    populated = sum(bool(research.get(field)) for field in fields)
    coverage = []
    sections = []
    for field in fields:
        rows = research.get(field, [])
        shot_count = sum(bool(row[1]) for row in rows)
        manual_count = sum(bool(row[6]) for row in rows)
        coverage.append(f"<tr><td><a href=\"#field-{fields.index(field)+1}\">{esc(field)}</a></td><td>{len(rows)}</td><td>{shot_count}</td><td>{manual_count}</td><td>{'No entries yet' if not rows else ('Some source images pending' if shot_count < len(rows) else 'All entries image-linked')}</td></tr>")
        verified_rows = []
        unverified_rows = []
        for row in rows:
            value, screenshot, _pdf, reference, location, notes, verification, supplied = row
            status = ('<span class="badge shot">Source image</span> ' if screenshot else '') + ('<span class="badge manual">Manually verified by Prof. Li</span>' if verification else '')
            origin = safe_link(reference, "Article / source")
            if screenshot:
                origin += image_link(screenshot)
            else:
                origin += '<span class="pending">Image pending</span>'
            details = " · ".join(filter(None, [str(location), str(notes), f"Supplied value: {supplied}" if supplied and supplied != value else ""]))
            if not status:
                status = '<span class="pending">Verification pending</span>'
            line = f'<tr><td class="value">{esc(value)}</td><td>{status}</td><td class="source">{origin}<small>{esc(details)}</small></td></tr>'
            (verified_rows if screenshot or verification else unverified_rows).append(line)
        if verified_rows or unverified_rows:
            table = '<div class="table-wrap"><table><thead><tr><th>Reported value and conditions</th><th>Evidence status</th><th>Source and page evidence</th></tr></thead><tbody>'
            body = table + "".join(verified_rows) + "</tbody></table></div>" if verified_rows else '<p class="note">No verified entries for this property.</p>'
            if unverified_rows:
                body += '<h4>Evidence pending</h4>' + table + "".join(unverified_rows) + "</tbody></table></div>"
        else:
            body = '<p class="muted">No research entries yet.</p>'
        sections.append(f'<section class="card" id="field-{fields.index(field)+1}"><h3>{esc(field)}</h3>{body}</section>')
    basic_rows = []
    for name, row in audit["basic"].items():
        value, screenshot, _pdf, reference = row[:4]
        basic_rows.append(f'<tr><td>{esc(name)}</td><td>{esc(value)}</td><td>{safe_link(reference,"Source")}{image_link(screenshot)}</td></tr>')
    noindex = '<meta name="robots" content="noindex,follow">' if not total else ''
    intro = 'The same 14-property template is provided for every element. Research values are not yet available for this element.' if not total else 'Reported values preserve source-specific conditions and methods; they are not interchangeable. A source image and manual verification are separate evidence signals.'
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{esc(element['name'])} ({esc(symbol)}) defect properties | DPDB</title><meta name="description" content="{esc(element['name'])} defect property counts, verified entries, source links and evidence images in the Defect Property Database."><link rel="canonical" href="{BASE}/elements/{esc(symbol)}.html">{noindex}<link rel="stylesheet" href="style.css"></head><body><header><a href="../">Particle Solid Lab<small>Defect Property Database (DPDB)</small></a></header><main><a class="back" href="../">← All 118 elements</a><p class="eyebrow">Element {element['number']} · {esc(element['category'])}</p><h1>{esc(element['name'])} <span class="muted">{esc(symbol)}</span></h1><p class="lead">{esc(intro)}</p><div class="summary"><div class="pill"><strong>{total}</strong><span>research entries</span></div><div class="pill"><strong>{populated} / 14</strong><span>properties with entries</span></div><div class="pill"><strong>{images}</strong><span>image-linked entries</span></div><div class="pill"><strong>{manual}</strong><span>manually verified entries</span></div></div><h2>Property counts and coverage notes</h2><p class="note">Counts describe entries, not independent measurements. One article may support several entries. “Image-linked” and “manually verified” may overlap. An image is not proof that every interpretation is correct.</p><div class="card table-wrap"><table><thead><tr><th>Property</th><th>Entries</th><th>Source images</th><th>Manual verification</th><th>Coverage note</th></tr></thead><tbody>{''.join(coverage)}</tbody></table></div><h2>Verified entries</h2><p class="note">Entries with a source-page image or explicit Prof. Li manual verification appear below. Values without either are clearly marked as evidence pending. Click “View source image” beside a value to inspect its published evidence excerpt; full papers are not hosted here.</p>{'<p class="empty">No research entries have been added for this element yet. All 14 fields remain available for future updates.</p>' if not total else ''}{''.join(sections)}<h2>Basic element data</h2><p class="note">Basic element properties are separate from defect-property research values.</p><div class="card table-wrap"><table><thead><tr><th>Property</th><th>Value</th><th>Source evidence</th></tr></thead><tbody>{''.join(basic_rows)}</tbody></table></div><p class="credit">Initiated by Prof. Li. Researched, designed, verified, and built by Dr. Muhammad Saadat Shakoor Khan.</p></main></body></html>''', total


def main() -> None:
    if len(sys.argv) != 2 or not SOURCE.is_dir():
        raise SystemExit(__doc__)
    DEST.mkdir(parents=True, exist_ok=True)
    elements_dir = DEST / "elements"
    elements_dir.mkdir(exist_ok=True)
    (elements_dir / "style.css").write_text(CSS)
    covered = []
    for element in CATALOG["elements"]:
        page, count = render_element(element)
        (elements_dir / f"{element['symbol']}.html").write_text(page, encoding="utf-8")
        if count:
            covered.append(element["symbol"])
    (DEST / "covered-elements.json").write_text(json.dumps(covered, indent=2) + "\n")

    public_manifest = copy.deepcopy(MANIFEST)
    screenshots = set()
    for audit in public_manifest.values():
        for row in audit["basic"].values():
            if row[1]:
                screenshots.add(row[1]); row[1] = image_ref(row[1])
            row[2] = ""
        for entries in audit["research"].values():
            for row in entries:
                if row[1]:
                    screenshots.add(row[1]); row[1] = image_ref(row[1])
                row[2] = ""
    evidence_dir = DEST / "evidence"
    evidence_dir.mkdir(exist_ok=True)
    (evidence_dir / "manifest-public.json").write_text(json.dumps(public_manifest, ensure_ascii=False, separators=(",", ":")))
    for raw in sorted(screenshots):
        src = SOURCE / raw
        if not src.is_file():
            raise FileNotFoundError(src)
        target = DEST / image_ref(raw)
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.is_file() or target.stat().st_mtime < src.stat().st_mtime:
            with Image.open(src) as image:
                image.convert("RGB").save(target, "WEBP", quality=79, method=5)

    preview = (SOURCE / "localhost.html").read_text(encoding="utf-8")
    preview = re.sub(r'<div class="below">.*?<p id="local-evidence-link">.*?</p>', '<div class="below"><p><span class="key"></span><strong>All 118 element pages</strong> use the same verified-entry and coverage layout. Select an element to inspect its source links and images.</p><p>On smaller screens, scroll the table horizontally.</p></div>', preview, flags=re.S)
    preview = re.sub(r'<details class="sources">.*?</details>', '<details class="sources"><summary>Data sources &amp; reading the table</summary><p>Basic element data: PubChem and CIAAW. Research values retain their reported conditions and DOI sources. Each element page gives property counts, evidence status, and available source-page screenshots. Blank fields do not imply zero.</p></details>', preview, flags=re.S)
    preview = preview.replace('Research preview', 'Public research resource')
    preview = re.sub(r'const records=\{H:.*?\};', 'const records={};', preview, count=1)
    preview = re.sub(r'const expandedDownloads=.*?;', 'const expandedDownloads={};', preview, count=1)
    preview = re.sub(r'const expandedSymbols=.*?;', 'const expandedSymbols=[];', preview, count=1)
    preview = preview.replace('const localIndexAvailable=true;', 'const localIndexAvailable=false;')
    preview = preview.replace("if(!document.getElementById('local-evidence-link'))return Promise.resolve(null);", "")
    preview = preview.replace("fetch('Evidence_audit/manifest.json')", "fetch('evidence/manifest-public.json')")
    preview = preview.replace('const links=[];', "const links=[['Verified entries & coverage','elements/'+e.symbol+'.html']];")
    preview = preview.replace("'Prof. Li’s supplied values carry his manual verification. Screenshot availability is shown for each value.'", "'Source images and manual verification are shown separately for each value.'")
    preview = preview.replace("||url.startsWith('../PDFs/')", "")
    preview = re.sub(r'\.\./PDFs/[^"<\\s]+?\.pdf(?:#page=\d+)?', '', preview)
    preview = re.sub(r'(?m)[ \t]+$', '', preview)
    (DEST / "index.html").write_text(preview, encoding="utf-8")

    download_dir = DEST / "Local_literature" / "records"
    download_dir.mkdir(parents=True, exist_ok=True)
    for symbol in covered:
        source_json = SOURCE / "Local_literature" / "records" / f"{symbol}_properties_updated.json"
        shutil.copy2(source_json, download_dir / source_json.name)
    assert len(covered) <= 118 and len(CATALOG["elements"]) == 118
    print(f"Exported 118 element pages, {len(covered)} with research values, {len(screenshots)} source screenshots; no PDFs")


if __name__ == "__main__":
    main()
