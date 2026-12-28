"""누구나 보는 1쪽 이력서: 개인 연락처가 섞이지 않고, 잠긴 이력서와 따로 다뤄지는지"""
import re, sys, unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))


class PublicResume(unittest.TestCase):
    def setUp(self):
        import build
        self.v = yaml.safe_load((ROOT / "data" / "resume_public.yaml").read_text(encoding="utf-8"))
        self.data = build.normalize(yaml.safe_load(build.DATA.read_text(encoding="utf-8")))
        self.build = build

    def test_phone_and_photo_are_dropped_even_if_source_has_them(self):
        self.data["profile"].update(phone="02-000-0000", photo="x.jpg")
        p = self.build.public_resume(self.data, self.v)["profile"]
        self.assertEqual((p["phone"], p["photo"]), ("", ""))

    def test_no_phone_or_birth_date_in_text(self):
        t = (ROOT / "data" / "resume_public.yaml").read_text(encoding="utf-8")
        body = "\n".join(l for l in t.splitlines() if not l.startswith("#"))
        self.assertIsNone(re.search(r"01[016789][-. ]?\d{3,4}[-. ]?\d{4}|생년월일|주소", body))

    def test_file_name_is_not_caught_by_the_lock_step(self):
        self.assertFalse("career.html".startswith("resume"))
        lock = (ROOT / "scripts" / "lock_resumes.py").read_text(encoding="utf-8")
        self.assertIn('glob("resume*.html")', lock)


if __name__ == "__main__":
    unittest.main()
