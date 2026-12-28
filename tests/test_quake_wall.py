"""첫 화면의 지진 벽 그림: 새 자료로 그리고, 자료가 없거나 이상하면 저장해 둔 그림을 그대로 둠"""
import json
import shutil
import sys
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import quake_wall as wall  # noqa: E402

END = date(2027, 1, 5)
HEAD = "id,time_utc,time_kst,updated,lat,lon,depth_km,mag,mag_type,place,status,type\n"


def table(n=1234, end=END, big=()):
    rows = [f"a{i},x,{end - timedelta(days=i % 365)} 10:00:00,1,{31 + i % 14},{125 + i % 20},{10 + i % 300},4.{i % 9},mb,\"곳, 일본\",reviewed,earthquake" for i in range(n)]
    rows += ["old,x,2020-01-01 00:00:00,1,35,140,10,8.0,mww,x,reviewed,earthquake", "small,x,2027-01-01 00:00:00,1,35,140,10,3.0,mb,x,reviewed,earthquake",
             "far,x,2027-01-01 00:00:00,1,10,140,10,7.9,mb,x,reviewed,earthquake"]
    rows += [f"b{i},x,{end - timedelta(days=i)} 01:00:00,1,38,142,{d},{m},mww,x,reviewed,earthquake" for i, (m, d) in enumerate(big)]
    return HEAD + "\n".join(rows) + "\n"


class QuakeWall(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        for name in wall.BASE:
            target = self.root / "docs/control" / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(ROOT / "docs/control" / name, target)
        (self.root / "data").mkdir()
        shutil.copy(ROOT / "data/control_scene.json", self.root / "data")

    def files(self):
        return {str(p.relative_to(self.root)): p.read_bytes() for p in self.root.rglob("*") if p.is_file() and p.suffix != ".csv"}

    def run_with(self, text, end=END):
        source = self.root / "events.csv"
        source.write_text(text, encoding="utf-8")
        self.assertEqual(wall.main([str(source)], root=self.root, end=end), 0)

    def test_counts_one_year_of_the_region_only(self):
        rows = wall.load(table(big=[(7.1, 20), (6.2, 300)]))
        self.assertEqual(len(wall.last_year(rows, END)), 1236)
        self.assertEqual(len(wall.last_year(rows, END - timedelta(days=365))), 0)

    def test_draws_the_wall_the_room_pictures_and_the_places_of_the_big_ones(self):
        before = self.files()
        self.run_with(table(big=[(7.1, 20), (6.2, 300), (6.0, 10)]))
        after = self.files()
        for name in ("docs/control/scr/quake.webp", "docs/control/still.webp", "docs/control/still_dim.webp"):
            self.assertNotEqual(before[name], after[name])
            self.assertEqual(wall.Image.open(self.root / name).size, wall.Image.open(ROOT / name).size)
            self.assertLess(len(after[name]), 260_000)
        scene = json.loads(after["data/control_scene.json"])
        self.assertEqual([m for _, _, m in scene["big"]], [7.1, 6.2, 6.0])
        self.assertEqual(scene["quads"], json.loads(before["data/control_scene.json"])["quads"])
        self.run_with(table(big=[(7.3, 20)]))                # 이미 그린 자리에 덧칠하지 않음
        self.assertEqual(self.files(), after)

    def test_keeps_the_stored_picture_when_the_data_is_missing_or_odd(self):
        before = self.files()
        for text in ("", HEAD, "<html>404</html>", table(n=20), table(end=END - timedelta(days=40))):
            self.run_with(text)
            self.assertEqual(self.files(), before)
        with patch.object(wall.urllib.request, "urlopen", side_effect=OSError("오프라인")):
            self.assertEqual(wall.main([], root=self.root), 0)
        self.assertEqual(self.files(), before)


if __name__ == "__main__":
    unittest.main()
