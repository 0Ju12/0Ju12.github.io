"""A small made-up site for tests/neo-prep-browser.mjs: NEO, the empty prep shell, and two locked editions with a made-up key."""
import json
import shutil
import sys
from pathlib import Path
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "tests")]
import render_interview_fixture as fixture
import study
import study_door


def render(out):
    shutil.rmtree(out, ignore_errors=True)
    plain = out / "plain"
    fixture.render(plain)
    for name in ("neo", "prep"):
        shutil.copytree(ROOT / "docs" / name, out / name, ignore=shutil.ignore_patterns("box"))
    shutil.copytree(ROOT / "docs" / "study", out / "study", ignore=shutil.ignore_patterns("fonts"))
    pair = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    study.NEO_KEY = out / "pub.pem"
    study.NEO_KEY.write_bytes(pair.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo))
    (out / "door.json").write_text(json.dumps({"v": 1, "key": study_door.jwk(pair)}), encoding="utf-8")
    study.LOCKER = study.Locker("made-up-secret")
    html = (plain / "index.html").read_text(encoding="utf-8")
    for folder, version, title in (("box", "fixture-v1", "첫 판 노트"), ("box-next", "fixture-v2", "다음 판 노트")):
        study.BOX = out / "prep" / folder
        study.MARKS.clear()
        study.put("index.html", html.replace("fixture-v1", version))
        study.put("lab/index.html", (plain / "lab" / "index.html").read_text(encoding="utf-8"))
        for slug, h1 in (("py-01", title), ("sql-01", "그대로인 노트")):
            study.put(f"notes/{slug}.html", f'<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>{h1}</title></head><body><main><h1>{h1}</h1><a href="../index.html#/deep">준비 공간</a></main></body></html>')
        study.put("search.enc.json", json.dumps({"py-01": [["a", title, "본문"]]}))
        study.edition({"version": version, "built_at": "2026-12-28T00:00:00+00:00"})
    shutil.rmtree(plain)


if __name__ == "__main__":
    render(ROOT / "work" / "prep-move")
