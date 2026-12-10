"""Check that the blog exposes its news article links in static HTML."""

import argparse
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from urllib.request import Request, urlopen


BLOG = "https://xiaohang.site"
NEWS = "https://news.xiaohang.site"
SEO_POST = "/notes/hexo-blog-seo-bing-indexnow-practice/"
DATA = Path(__file__).resolve().parents[1] / "source/_data/search_case_studies.json"
LOCALES = ("zh", "zh-hant", "en")


class NewsLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = set()

    def handle_starttag(self, tag, attributes):
        if tag != "a":
            return
        attrs = dict(attributes)
        href = urlsplit(attrs.get("href") or "")
        rel = (attrs.get("rel") or "").lower().split()
        if (
            f"{href.scheme}://{href.netloc}" == NEWS
            and not href.query
            and not href.fragment
            and not {"nofollow", "sponsored", "ugc"}.intersection(rel)
        ):
            self.paths.add(unquote(href.path))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--public", type=Path, help="Read the generated public directory")
    source.add_argument("--live", action="store_true", help="Read the published blog")
    args = parser.parse_args()

    studies = json.loads(DATA.read_text(encoding="utf-8"))
    targets = {
        unquote(study["editions"][locale]["path"])
        for study in studies
        for locale in LOCALES
    }
    guide = next(study for study in studies if study["key"] == "search-console-guide")
    checks = {"/": targets, SEO_POST: {unquote(guide["editions"]["zh"]["path"])}}
    if len(targets) != len(studies) * len(LOCALES):
        raise SystemExit("The search case studies contain duplicate target paths")

    for route, expected in checks.items():
        if args.live:
            request = Request(BLOG + route, headers={"Cache-Control": "no-cache"})
            with urlopen(request, timeout=15) as response:
                if response.geturl() != BLOG + route:
                    raise SystemExit(f"Unexpected redirect for {route}: {response.geturl()}")
                html = response.read().decode("utf-8")
        else:
            html = (args.public / route.lstrip("/") / "index.html").read_text(encoding="utf-8")
        links = NewsLinks()
        links.feed(html)
        missing = expected - links.paths
        if missing:
            raise SystemExit(f"{route} is missing news links: {', '.join(sorted(missing))}")
        print(f"{route} exposes all {len(expected)} expected news links")


if __name__ == "__main__":
    main()
