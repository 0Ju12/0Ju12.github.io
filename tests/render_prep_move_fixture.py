"""A small made-up site for tests/neo-prep-browser.mjs: NEO, the empty prep shell, and two locked editions."""
import json
import shutil
import sys
from pathlib import Path
from jinja2 import Environment, FileSystemLoader
ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "tests")]
import render_interview_fixture as fixture
import study
PASSWORD = "made-up-pass"


def render(out):
    shutil.rmtree(out, ignore_errors=True)
    plain = out / "plain"
    fixture.render(plain)
    for name in ("neo", "prep"):
        shutil.copytree(ROOT / "docs" / name, out / name)
    env = Environment(loader=FileSystemLoader(ROOT / "templates"))
    html = (plain / "index.html").read_text(encoding="utf-8")
    for folder, version, title in (("study", "fixture-v1", "첫 판 노트"), ("study-next", "fixture-v2", "다음 판 노트")):
        root = out / folder
        shutil.copytree(plain / "lab", root / "lab")
        (root / "notes").mkdir()
        study.LOCKER = lock = study.Locker(env, PASSWORD)
        (root / "index.html").write_text(lock.page("준비 공간", html.replace("fixture-v1", version), "../index.html"), encoding="utf-8")
        (root / "lab" / "index.html").write_text(lock.page("실험실", (plain / "lab" / "index.html").read_text(encoding="utf-8"), "../../index.html"), encoding="utf-8")
        for slug, h1 in (("py-01", title), ("sql-01", "그대로인 노트")):
            note = f'<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>{h1}</title></head><body><main><h1>{h1}</h1><a href="../index.html#/deep">준비 공간</a></main></body></html>'
            (root / "notes" / f"{slug}.html").write_text(lock.page(h1, note, "../../index.html"), encoding="utf-8")
        (root / "search.enc.json").write_text(json.dumps(lock.blob({"py-01": [["a", title, "본문"]]})), encoding="utf-8")
        release = {"version": version, "built_at": "2026-12-28T00:00:00+00:00"}
        (root / "version.json").write_text(json.dumps(release), encoding="utf-8")
        study.pwa(root, [])
        study.edition(root, release)
    shutil.rmtree(plain)


if __name__ == "__main__":
    render(ROOT / "work" / "prep-move")
