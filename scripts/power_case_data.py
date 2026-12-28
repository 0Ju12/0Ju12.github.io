#!/usr/bin/env python3
"""전력 데이터 사례 페이지(docs/projects/power.html)에 쓰는 숫자를 data-projects 저장소에서 다시 계산해 data/power_case.json 에 저장.

    python3 scripts/power_case_data.py --repo ../data-projects

- 표준 라이브러리만 씁니다. 원본(전력거래소 2025년 시간별 수요)에서 직접 계산하고, 그 저장소의 결과 파일과 다르면 멈춥니다.
- 연습 채점(explorer/replay.json)이 아직 main 에 없으면 --replay-ref 로 브랜치를 알려 줍니다.
"""

import argparse
import csv
import json
import re
import subprocess
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DAY = date(2025, 10, 13)  # 페이지가 따라가는 하루: 연습 92일 중 가장 많이 틀린 날
HERO = (date(2025, 10, 1), date(2025, 10, 19))


def git(repo, *a):
    return subprocess.check_output(["git", "-C", str(repo), *a], text=True, encoding="utf-8")


def mean(v):
    v = list(v)
    return sum(v) / len(v)


def mape(pred, act):
    return mean(abs(p - a) / a * 100 for p, a in zip(pred, act))


def same(name, got, want, tol=0.011):
    if abs(got - want) > tol:
        raise SystemExit(f"{name}: 다시 계산한 값 {got:.3f} 이 결과 파일의 {want} 과 다릅니다")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=str(ROOT.parent / "data-projects"))
    ap.add_argument("--replay-ref", default="HEAD")
    ap.add_argument("--live-ref", default="origin/power-live")
    a = ap.parse_args()
    repo = Path(a.repo)
    pw, wh = repo / "power-demand", repo / "warehouse"

    # 1. 수집: 하루 한 줄 24칸 원본
    dem = {}
    with (pw / "data/kpx_hourly_demand_2025.csv").open(encoding="utf-8") as f:
        for r in list(csv.reader(f))[1:]:
            if r and r[0].strip():
                dem[date.fromisoformat(r[0].strip())] = [int(float(x)) for x in r[1:25]]
    hours = sum(len(v) for v in dem.values())
    with (pw / "data/weather_2025.csv").open(encoding="utf-8") as f:
        temp = {datetime.fromisoformat(r["time"]): float(r["mean"]) for r in csv.DictReader(f)}
    peak = max((v, d, h) for d, vs in dem.items() for h, v in enumerate(vs))

    # 2. 모델: 날 종류, 기온과 수요 (웨어하우스와 같은 코드로 적합)
    with (wh / "seeds/holidays_kr.csv").open(encoding="utf-8") as f:
        hol = {date.fromisoformat(r["holiday_date"]) for r in csv.DictReader(f)}
    kind = lambda d: "off" if d in hol or d.weekday() == 6 else "sat" if d.weekday() == 5 else "wd"
    dm = {d: mean(v) for d, v in dem.items()}
    by = {k: mean(dm[d] for d in dm if kind(d) == k) for k in ("wd", "sat", "off")}
    c0, c1 = date(2025, 10, 3), date(2025, 10, 9)
    near = [d for d in dm if kind(d) == "wd" and (c0 - timedelta(14) <= d < c0 or c1 < d <= c1 + timedelta(14))]
    chuseok = mean(dm[c0 + timedelta(i)] for i in range(7)) / mean(dm[d] for d in near) - 1
    sys.path.insert(0, str(wh))
    from wh.analysis import fit_temperature

    wd = [d for d in sorted(dm) if kind(d) == "wd"]
    tmean = {d: round(mean(temp[datetime(d.year, d.month, d.day, h)] for h in range(24)), 2) for d in wd}
    fit = fit_temperature([tmean[d] for d in wd], [round(dm[d], 1) for d in wd])
    models = {p.stem: p.read_text(encoding="utf-8") for p in (wh / "models").rglob("*.sql")}
    power = {"stg_demand_wide", "stg_weather", "stg_solar"}  # 전력 원본에서 시작해 이어지는 모델
    while True:
        more = {m for m, sql in models.items() if m not in power and power & set(re.findall(r"ref\('(\w+)'\)", sql))}
        if not more:
            break
        power |= more
    layer = {p.stem: p.parent.name for p in (wh / "models").rglob("*.sql")}
    lineage = {k: sorted(m for m in power if layer[m] == k) for k in ("staging", "intermediate", "marts", "analysis")}
    summary = json.loads((wh / "docs/summary.json").read_text(encoding="utf-8"))
    same("dbt 모델 수", len(models), summary["models"], 0)
    with (wh / "runs/history.csv").open(encoding="utf-8") as f:
        runs = list(csv.DictReader(f))

    # 3. 예측: 저장된 예측값으로 오차를 다시 계산
    res = json.loads((pw / "reports/results.json").read_text(encoding="utf-8"))
    pred = json.loads((pw / "explorer/predictions.json").read_text(encoding="utf-8"))
    t0 = date.fromisoformat(pred["start"][:10])
    act = [v for i in range(pred["n"] // 24) for v in dem[t0 + timedelta(i)]]
    same("기준선 MAPE", mape(pred["models"]["naive"], act), res["results"]["naive_week"]["mape"])
    same("앙상블 MAPE", mape(pred["models"]["ens"], act), res["selection"]["selected_test"]["mape"])

    # 4. 채점: 실전과 같은 절차의 연습
    rp = json.loads(git(repo, "show", f"{a.replay_ref}:power-demand/explorer/replay.json"))
    days = []
    for x in rp["days"]:
        d = date.fromisoformat(x["date"])
        assert x["actual"] == dem[d], f"{d}: 연습의 실제 수요가 원본과 다름"
        days.append((d, mape(x["model"], dem[d]), mape(x["naive"], dem[d]), x))
    m_all, n_all = mean(x[1] for x in days), mean(x[2] for x in days)
    same("연습 모델 MAPE", m_all, rp["model_mape"])
    same("연습 기준선 MAPE", n_all, rp["naive_mape"])
    better = sum(x[1] < x[2] for x in days)
    same("더 정확했던 날", better, rp["better_days"], 0)
    worst = max(days, key=lambda x: x[1])
    assert worst[0] == DAY, f"가장 많이 틀린 날이 {worst[0]} 로 바뀌었습니다. 페이지의 이야기를 고쳐야 합니다"
    nov = [x for x in days if x[0].month == 11]
    live = json.loads(git(repo, "show", f"{a.live_ref}:live.json"))

    r2 = lambda v: round(v, 2)
    out = {
        "source": {
            "repo": "0Ju12/data-projects",
            "commit": git(repo, "rev-parse", "--short", "HEAD").strip(),
            "replay_commit": git(repo, "rev-parse", "--short", a.replay_ref).strip(),
            "made": date.today().isoformat(),
        },
        "hours": hours,
        "peak": {"mw": peak[0], "date": peak[1].isoformat(), "hour": peak[2]},
        "day": {
            "date": DAY.isoformat(),
            "raw": dem[DAY],
            "temp": [temp[datetime(DAY.year, DAY.month, DAY.day, h)] for h in range(24)],
            "model": [round(v) for v in worst[3]["model"]],
            "naive": [round(v) for v in worst[3]["naive"]],
            "model_mape": r2(worst[1]),
            "naive_mape": r2(worst[2]),
            "mean_gw": round(dm[DAY] / 1000, 1),
            "yesterday_gw": round(dm[DAY - timedelta(1)] / 1000, 1),
            "lastweek_gw": round(dm[DAY - timedelta(7)] / 1000, 1),
            "next_mape": r2(next(x[1] for x in days if x[0] == DAY + timedelta(1))),
        },
        "hero": {
            "start": HERO[0].isoformat(),
            "actual": [v for x in days if HERO[0] <= x[0] <= HERO[1] for v in dem[x[0]]],
            "model": [round(v) for x in days if HERO[0] <= x[0] <= HERO[1] for v in x[3]["model"]],
        },
        "kinds": {
            "days": {k: sum(kind(d) == k for d in dm) for k in by},
            "sat": round((by["sat"] / by["wd"] - 1) * 100, 1),
            "off": round((by["off"] / by["wd"] - 1) * 100, 1),
            "chuseok": round(chuseok * 100, 1),
        },
        "temp": {"fit": fit, "points": [[tmean[d], round(dm[d]), d.isoformat()] for d in wd]},
        "dbt": {
            "models": len(models),
            "power": len(power),
            "lineage": lineage,
            "tests": summary["dbt_tests"],
            "runs": len(runs),
            "runs_ok": sum(r["status"] == "success" for r in runs),
            "first_run": runs[0]["logical_date"],
            "last_run": runs[-1]["logical_date"],
        },
        "forecast": {
            "naive": res["results"]["naive_week"]["mape"],
            "no_temp": res["selection"]["selected_without_temperature_test"]["mape"],
            "with_temp": res["selection"]["selected_test"]["mape"],
            "candidates": len(res["selection"]["cv"]),
        },
        "replay": {
            "model": r2(m_all),
            "naive": r2(n_all),
            "better": better,
            "nov_model": r2(mean(x[1] for x in nov)),
            "nov_naive": r2(mean(x[2] for x in nov)),
            "days": [[x[0].isoformat(), r2(x[1]), r2(x[2])] for x in days],
        },
        "live": {k: live[k] for k in ("updated", "collected_days", "scored_days", "last_actual")},
    }
    f = ROOT / "data" / "power_case.json"
    f.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{f.relative_to(ROOT)} {f.stat().st_size:,}바이트")
    print({k: v for k, v in out.items() if k not in ("hero", "temp", "replay", "day")}, {k: v for k, v in out["replay"].items() if k != "days"})
    print({k: v for k, v in out["day"].items()}, fit)


if __name__ == "__main__":
    main()
