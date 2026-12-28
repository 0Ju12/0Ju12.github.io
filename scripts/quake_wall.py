"""첫 화면 가운데 벽의 '동아시아 지진' 그림을 오늘까지 모은 자료로 다시 그립니다.

data-projects 가 매일 새벽 모으는 events.csv 를 받아 docs/control/scr/quake.webp 를 그리고, 큰 지진의 자리(data/control_scene.json 의 big)와
3D를 못 그리는 기기에 보여 주는 still·still_dim.webp 안의 벽도 같은 내용으로 바꿉니다. build.py 보다 먼저 부릅니다.

    python scripts/quake_wall.py            # 받아서 그리기. 받지 못하거나 자료가 이상하면 저장해 둔 그림을 그대로 두고 0으로 끝남
    python scripts/quake_wall.py FILE       # 내려받은 events.csv 로 그리기 (테스트용)

저장소에 있는 그림은 자료를 못 받을 때 쓰는 것이라, 배포할 때 새로 그린 것은 커밋하지 않습니다.
글씨: IBM Plex Sans KR (SIL OFL, data/geo/fonts). 해안선: Natural Earth 1:10m (공개 도메인).
"""
from __future__ import annotations

import csv
import hashlib
import io
import json
import math
import sys
import urllib.request
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
URL = "https://raw.githubusercontent.com/0Ju12/data-projects/main/geo-data-pipeline/data/events.csv"
W, H, K = 1920, 1080, 2            # K배로 그려 줄임
SHALLOW, DEEP = "#ffb35c", "#5cb2ff"
SEA, LAND, PANEL = (10, 22, 32), (29, 52, 67), (8, 15, 24)
BOX = (30, 46, 123, 146)           # 위도·경도 (data-projects 의 '동아시아')
MIN_EVENTS = 200                   # 이보다 적으면 덜 받은 파일로 봄
# 저장소에 있는 그림의 지문. 방 그림은 이 그림과의 차이로 바꾸므로, 이미 새로 그린 자리에 덧칠하지 않게 확인
BASE = {
    "scr/quake.webp": "336f55c9a5dca78946823e2fa0677d5359cb6fbc14aa1f909457649450c8bb73",
    "still.webp": "d8c6fd92e7b416c58133de8792939d88c56dae84e48883d530a48f3178d5f583",
    "still_dim.webp": "6088d9df269c3f036627156f500b2f487aa3e3dd37946431b7910d835bb3029a",
}


def spot(lon, lat):
    """경도·위도 → 벽 그림의 픽셀 (메르카토르)"""
    return 60.00386 * lon - 7426.158, 2980.215 - 60.0036 * math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def load(text):
    """(그릴 지진, 마지막 날). 마지막 날까지 1년, 규모 4 이상, 한국 시각."""
    rows = []
    for r in csv.DictReader(io.StringIO(text)):
        lat, lon, mag = float(r["lat"]), float(r["lon"]), float(r["mag"])
        if mag >= 4 and BOX[0] <= lat <= BOX[1] and BOX[2] <= lon <= BOX[3]:
            rows.append(dict(lat=lat, lon=lon, mag=mag, depth=float(r["depth_km"] or 10), day=date.fromisoformat(r["time_kst"][:10])))
    if not rows:
        raise ValueError("지진 자료가 비어 있음")
    return rows


def last_year(rows, end):
    return [r for r in rows if end - timedelta(days=364) <= r["day"] <= end]


def radius(mag):
    return 2.1 + 4.9 * max(0, mag - 4) ** 1.72


def draw(events, end, land, old):
    """벽 그림 한 장. 바뀌지 않는 한글(제목·설명)은 원래 그림에서 그대로 옮김."""
    size = (W * K, H * K)
    im = Image.new("RGB", size, SEA)
    d = ImageDraw.Draw(im)
    for lon in (125, 130, 135, 140):
        x = spot(lon, 0)[0] * K
        d.line((x, 0, x, size[1]), fill=(13, 28, 38), width=K)
    for lat in (35, 40):
        y = spot(0, lat)[1] * K
        d.line((0, y, size[0], y), fill=(13, 28, 38), width=K)
    for ring in land:
        pts = [(ring[i] * K / 4, ring[i + 1] * K / 4) for i in range(0, len(ring), 2)]
        d.polygon(pts, fill=LAND)
        d.line(pts + pts[:1], fill=(78, 112, 128), width=round(1.4 * K))
    big = sorted((r for r in events if r["mag"] >= 6), key=lambda r: -r["mag"])
    for r in sorted(events, key=lambda r: -r["depth"]):
        if r in big:
            continue
        (x, y), q = spot(r["lon"], r["lat"]), radius(r["mag"])
        d.ellipse([(v + s * q) * K for s in (-1, 1) for v in (x, y)], fill=SHALLOW if r["depth"] <= 70 else DEEP)
    glow = Image.new("RGB", (W // 4, H // 4))               # 큰 지진 둘레의 빛
    for r in big:
        (x, y), q = spot(r["lon"], r["lat"]), 40 + (r["mag"] - 6) * 38
        one = Image.new("RGB", glow.size)
        ImageDraw.Draw(one).ellipse([(v + s * q) / 4 for s in (-1, 1) for v in (x, y)], fill=light(r)[1])
        glow = ImageChops.lighter(glow, one.filter(ImageFilter.GaussianBlur(10)))
    im = ImageChops.screen(im, glow.resize(size, Image.Resampling.BICUBIC))
    d = ImageDraw.Draw(im)
    for r in big:
        (x, y), c = spot(r["lon"], r["lat"]), light(r)[0]
        q, o = 6 + (r["mag"] - 6) * 6, 16.5 + (r["mag"] - 6) * 18
        d.ellipse([(v + s * q) * K for s in (-1, 1) for v in (x, y)], fill=c)
        d.ellipse([(v + s * o) * K for s in (-1, 1) for v in (x, y)], outline=c, width=round(3 * K))
    im = im.resize((W, H), Image.Resampling.LANCZOS)

    top = Image.linear_gradient("L").resize((W, 190)).point(lambda v: round(255 * .62 * (1 - v / 255)))
    im.paste(Image.new("RGB", (W, 190), (8, 14, 21)), (0, 0), top)                                    # 위와 오른쪽을 어둡게
    side = Image.linear_gradient("L").rotate(90).resize((190, H))
    im.paste(Image.new("RGB", (190, H), PANEL), (1140, 0), side)
    im.paste(PANEL, (1330, 0, W, H))

    for box in ((1336, 345, 1740, 392), (1336, 1010, 1460, 1050)):                                      # '규모 4 이상…', '월별 발생'
        im.paste(old.crop(box), box)
    title = old.crop((40, 32, 440, 116)).convert("L").point(lambda v: max(0, min(255, round((v - 70) * 1.5))))
    im.paste("#f4f8fb", (40, 32, 440, 116), title)
    d = ImageDraw.Draw(im)
    latin = lambda weight, px: ImageFont.truetype(str(ROOT / f"data/geo/fonts/ibm-plex-sans-kr-latin-{weight}-normal.woff2"), px)

    def put(x, y, s, weight, px, fill, anchor="ls"):
        d.text((x, y), s, font=latin(weight, px), fill=fill, anchor=anchor)

    # 날짜와 건수: 숫자는 새로 쓰고 '까지 1년'과 '건'은 원래 그림에서 옮김
    im.paste(old.crop((1759, 60, 1880, 106)), (1759, 60))
    put(1758, 93, f"USGS · {end:%Y.%m.%d}", 500, 32, "#8fa1ad", "rs")
    n = f"{len(events):,}"
    px = 172 if len(n) <= 3 else 128
    put(1344, 316, n, 700, px, "#f4f8fb")
    x = round(1344 + latin(700, px).getlength(n))
    im.paste(old.crop((1657, 170, 1800, 340)), (x + 2, 170))
    for i, r in enumerate(big[:4]):
        y = 496 + 84 * i
        put(1343, y, f"M{r['mag']:.1f}", 700, 48, "#ff6a4d")
        put(1871, y - 3, f"{r['day']:%Y.%m.%d}", 500, 36, "#e9f0f4", "rs")
        d.line((1342, y + 28, 1873, y + 28), fill=(28, 43, 50), width=2)
    months = Counter((r["day"].year, r["day"].month) for r in events)
    first, bars = end - timedelta(days=364), []
    y, m = first.year, first.month
    while (y, m) <= (end.year, end.month):
        bars.append(months[y, m])
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
    step, top_n = 530 / len(bars), max(bars)
    for i, n_ in enumerate(bars):
        x = 1342 + i * step
        d.rounded_rectangle((x, 998 - max(4, 143 * n_ / top_n), x + step * .8, 998), 3, fill="#a8d0ff" if n_ == top_n else "#3d8bff")
    return im, [[round(p[0] / W, 4), round(p[1] / H, 4), r["mag"]] for r in big[:8] for p in [spot(r["lon"], r["lat"])]]


def light(r):
    """큰 지진의 (고리 색, 둘레 빛): 6.5 이상 빨강, 얕은 것 노랑, 깊은 것 하늘색"""
    return ("#ff9468", (150, 62, 54)) if r["mag"] >= 6.5 else ("#ffe95c", (112, 92, 42)) if r["depth"] <= 70 else ("#6fe0ff", (36, 88, 132))


def repaint(room, old, new, quad):
    """방 그림 속 벽에서, 지구본에 가리지 않는 곳만 새 그림과의 차이만큼 바꿈 (방의 밝기에 맞춤)."""
    x0, y0, x1, y1 = round(quad[0][0] * room.width), round(quad[0][1] * room.height), round(quad[2][0] * room.width), round(quad[2][1] * room.height)
    wall, size = room.crop((x0, y0, x1, y1)), (x1 - x0, y1 - y0)
    a, b = old.resize(size, Image.Resampling.LANCZOS), new.resize(size, Image.Resampling.LANCZOS)
    part = (round(size[0] * .7), round(size[1] * .15), size[0], round(size[1] * .9))
    lit = lambda im: sum(v * n for v, n in enumerate(im.crop(part).convert("L").histogram())) / ((part[2] - part[0]) * (part[3] - part[1]))
    gain = min(1.2, lit(wall) / max(1, lit(a)))
    dim = lambda im: im.point(lambda v: round(v * gain))
    fresh = ImageChops.subtract(ImageChops.add(wall, dim(ImageChops.subtract(b, a))), dim(ImageChops.subtract(a, b)))
    text = (round(size[0] * .69), 0, *size)                    # 글씨가 있는 오른쪽은 새 그림을 그대로 놓고, 방에서 받은 빛만 되살림
    shade = lambda x, y: ImageChops.subtract(x, y).filter(ImageFilter.GaussianBlur(14)).crop(text)
    fresh.paste(ImageChops.subtract(ImageChops.add(dim(b).crop(text), shade(wall, dim(a))), shade(dim(a), wall)), text)
    mask = Image.new("L", size, 255)
    cx, cy, r = room.width * .5 - x0, room.height * .54823 - y0, room.width * .07797 * 1.12
    ImageDraw.Draw(mask).ellipse((cx - r, cy - r, cx + r, cy + r), fill=0)
    wall.paste(fresh, (0, 0), mask.filter(ImageFilter.GaussianBlur(4)))
    out = room.copy()
    out.paste(wall, (x0, y0))
    return out


def main(argv, root=ROOT, base=None, end=None):
    try:
        if argv:
            text = Path(argv[0]).read_text(encoding="utf-8")
        else:
            with urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": "portfolio-quake-wall"}), timeout=30) as r:
                text = r.read().decode("utf-8")
        rows = load(text)
        end = end or datetime.now(timezone(timedelta(hours=9))).date() - timedelta(days=1)            # 다 지난 어제까지
        events = last_year(rows, end)
        if len(events) < MIN_EVENTS or (end - max(r["day"] for r in rows)).days > 14:
            raise ValueError(f"자료가 덜 왔거나 오래됨 ({len(events)}건)")
    except Exception as exc:                                   # 그림 한 장 때문에 배포를 막지 않음
        print(f"지진 벽 그림: 저장해 둔 그림을 그대로 씀 — {type(exc).__name__}: {str(exc)[:160]}")
        return 0
    room, base = root / "docs" / "control", BASE if base is None else base
    raw = {name: (room / name).read_bytes() for name in BASE}
    if any(hashlib.sha256(raw[n]).hexdigest() != base[n] for n in BASE):
        print("지진 벽 그림: 저장해 둔 그림이 바뀌어 있어 건너뜀 (이미 새로 그렸으면 정상)")
        return 0
    pic = {n: Image.open(io.BytesIO(b)).convert("RGB") for n, b in raw.items()}
    scene_file = root / "data" / "control_scene.json"
    scene = json.loads(scene_file.read_text(encoding="utf-8"))
    land = json.loads((ROOT / "data/geo/quake_wall_land.json").read_text(encoding="utf-8"))
    old = pic["scr/quake.webp"]
    new, scene["big"] = draw(events, end, land, old)
    new.save(room / "scr/quake.webp", quality=88, method=6)
    for name in ("still.webp", "still_dim.webp"):
        repaint(pic[name], old, new, scene["quads"]["quake"]).save(room / name, quality=88, method=6)
    scene_file.write_text(json.dumps(scene, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"지진 벽 그림: {end:%Y.%m.%d}까지 1년 {len(events)}건으로 새로 그림")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
