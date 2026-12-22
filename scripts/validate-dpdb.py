"""Confirm the public database layout has all element pages and no file exports."""

from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
DATABASE = ROOT / 'public/database'


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.local = []

    def handle_starttag(self, tag, attrs):
        entry = dict(attrs)
        href = entry.get('href') or entry.get('src')
        if not href:
            return
        url = urlsplit(href)
        if not url.scheme and not url.netloc and url.path and not url.path.startswith('/'):
            self.local.append(unquote(url.path))


def main():
    covered = json.loads((ROOT / 'app/data/dpdb-covered-elements.json').read_text())
    elements = {path.stem for path in (DATABASE/'elements').glob('*.html')} - {'index'}
    assert len(elements) == 118 and set(covered) <= elements
    for path in DATABASE.rglob('*'):
        if not path.is_file():
            continue
        assert path.suffix in {'.html','.css','.webp'}, f'Public download: {path}'
        if path.suffix == '.html':
            reader = Links()
            reader.feed(path.read_text())
            for item in reader.local:
                target = path.parent / item
                if target.is_dir():
                    target /= 'index.html'
                assert target.exists(), (path, item)
    print(f'Validated {len(elements)} public element pages and {len(covered)} with research data')


if __name__ == '__main__':
    main()
