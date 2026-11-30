#!/usr/bin/env python3
"""이전 디자인 백업 렌더링: templates/layouts/stack-classic.html.j2 → docs/design-stack-classic.html

    python3 scripts/layouts.py
data/portfolio.yaml 의 site.layout(지금 stack)이 index.html 에 쓰는 레이아웃입니다.
2026-11-30 시안 비교에 쓰던 레이아웃 17개와 비교 페이지는 지웠습니다(필요하면 git 기록에서 되살림).
"""
import sys
from pathlib import Path

import yaml
from jinja2 import Environment, FileSystemLoader, select_autoescape

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build import DATA, DOCS, TEMPLATES, load_posts, normalize  # noqa: E402


def render(names=None):
    data = normalize(yaml.safe_load(DATA.read_text(encoding="utf-8")))
    data["posts"] = load_posts(data.get("activities", []))
    data["study_notes"] = sorted((DOCS / "study" / "notes").glob("*.html"))
    env = Environment(loader=FileSystemLoader(TEMPLATES), autoescape=select_autoescape(["html", "j2"]),
                      trim_blocks=True, lstrip_blocks=True)
    try:
        import build as _b
        env.filters["thumb"] = _b.thumb
        env.filters["hl"] = _b.highlight_numbers
    except Exception:
        env.filters["thumb"] = lambda s, *a: {"src": s, "w": None, "h": None}
        env.filters["hl"] = lambda s: s
    out = []
    for f in sorted((TEMPLATES / "layouts").glob("*.html.j2")):
        name = f.name.split(".")[0]
        if names and name not in names:
            continue
        html = env.get_template(f"layouts/{f.name}").render(**data)
        html = html.replace("<head>", '<head>\n<meta name="robots" content="noindex">', 1)  # 시안은 검색 노출 제외
        (DOCS / f"design-{name}.html").write_text(html, encoding="utf-8")
        out.append(name)
    return out


if __name__ == "__main__":
    print("✔", ", ".join(render(sys.argv[1:] or ["stack-classic"])))
