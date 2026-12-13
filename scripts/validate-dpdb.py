"""Check the generated DPDB before publishing to GitHub Pages."""

from __future__ import annotations

import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parent.parent / "public" / "database"


class References(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.urls: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        url = values.get("href") if tag in {"a", "link"} else values.get("src") if tag == "img" else None
        if url:
            self.urls.append(url)


def main() -> None:
    pages = sorted((ROOT / "elements").glob("*.html"))
    covered = json.loads((ROOT / "covered-elements.json").read_text())
    manifest = json.loads((ROOT / "evidence" / "manifest-public.json").read_text())
    assert len(pages) == 118, f"Expected 118 element pages, found {len(pages)}"
    assert len(manifest) == 118, f"Expected 118 element records, found {len(manifest)}"
    assert len(set(covered)) == len(covered), "Duplicate covered element"
    assert set(covered) <= set(manifest), "Unknown covered element"
    assert len(list((ROOT / "Local_literature" / "records").glob("*_properties_updated.json"))) == len(covered)
    assert not list(ROOT.rglob("*.pdf")), "Research PDF entered the public database"

    referenced_images = set()
    repeated_rows = 0
    for symbol, audit in manifest.items():
        rows = list(audit["basic"].values()) + [row for group in audit["research"].values() for row in group]
        research_count = sum(len(group) for group in audit["research"].values())
        repeated_rows += sum(len(group) - len({tuple(row) for row in group}) for group in audit["research"].values())
        assert (symbol in covered) == bool(research_count), f"Coverage mismatch for {symbol}"
        for row in rows:
            assert len(row) == 8, f"Unexpected evidence row shape for {symbol}"
            assert not row[2], f"Private PDF path retained for {symbol}"
            if row[1]:
                referenced_images.add(row[1])
    for image in referenced_images:
        assert (ROOT / image).is_file(), f"Missing source image: {image}"

    broken = []
    for page in [ROOT / "index.html", *pages]:
        parser = References()
        parser.feed(page.read_text())
        for url in parser.urls:
            parsed = urlsplit(url)
            if parsed.scheme or parsed.netloc or not parsed.path or parsed.path.startswith("/"):
                continue
            target = (page.parent / unquote(parsed.path)).resolve()
            if target.is_dir():
                target /= "index.html"
            if not target.is_file():
                broken.append((page.name, url))
    assert not broken, f"Broken local links: {broken[:10]}"
    print(f"DPDB valid: {len(pages)} pages, {len(covered)} with research entries, {len(referenced_images)} linked images, no PDFs or broken static links")
    if repeated_rows:
        print(f"Source-data note: {repeated_rows} identical rows repeat within a property; public counts preserve the supplied records")


if __name__ == "__main__":
    main()
