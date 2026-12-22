"""Refresh the public database from a corrected DPDB release.

Usage: python3 scripts/export-dpdb.py RELEASE_DIRECTORY
The release directory must contain separate public and private subdirectories.
"""

from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parent.parent


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    release = Path(sys.argv[1]).resolve()
    source = release / 'public' / 'database'
    if not (source / 'index.html').is_file() or not (release / 'covered-elements.json').is_file():
        raise SystemExit('Expected a corrected DPDB release.')
    if (ROOT / 'public').resolve() in source.parents:
        raise SystemExit('Build the corrected release outside the public tree.')
    if any(path.suffix not in {'.html', '.css', '.webp'} for path in source.rglob('*') if path.is_file()):
        raise SystemExit('The public database can contain browsing pages, styles, and source screenshots only.')
    target = ROOT / 'public' / 'database'
    if target.exists():
        shutil.rmtree(target)
    shutil.copytree(source, target)
    index = target / 'index.html'
    index.write_text(index.read_text(encoding='utf-8').replace(
        '</main>', '<p><a href="elements/">Browse all 118 element pages</a></p></main>', 1,
    ), encoding='utf-8')
    for path, symbol in [('Fe_review.html','Fe'),('W/W_review.html','W'),('Mo/Mo_review.html','Mo')]:
        url = ('../' if '/' in path else '') + f'elements/{symbol}.html'
        legacy = target / path
        legacy.parent.mkdir(parents=True, exist_ok=True)
        legacy.write_text(
            '<!doctype html><html lang="en"><meta charset="utf-8">'
            f'<meta http-equiv="refresh" content="0; url={url}">'
            f'<title>{symbol} | DPDB</title><a href="{url}">Open the current {symbol} record</a></html>\n',
            encoding='utf-8',
        )
    shutil.copyfile(release / 'covered-elements.json', ROOT / 'app/data/dpdb-covered-elements.json')


if __name__ == '__main__':
    main()
