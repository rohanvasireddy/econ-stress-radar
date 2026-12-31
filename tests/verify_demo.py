"""Check the shipped browser script against the independent Python implementation."""

import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_demo_data as model  # noqa: E402


def read_browser_data() -> dict:
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Install Node.js or put node on PATH.")
    script = """
      global.window = {};
      require('./data/stress_data.js');
      process.stdout.write(JSON.stringify(window.STRESS_DATA));
    """
    return json.loads(subprocess.check_output([node, "-e", script], cwd=ROOT))


class RadarTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = read_browser_data()
        cls.areas = cls.data["areas"]

    def test_export_matches_browser(self):
        # Confirm the public command works without modifying the shipped generator.
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp) / "panel.json"
            subprocess.run(
                [sys.executable, "-B", str(ROOT / "scripts/build_demo_data.py"),
                 "--output", str(output)],
                cwd=tmp, check=True, capture_output=True,
            )
            payload = json.loads(output.read_text(encoding="utf-8"))
        self.assertEqual(payload, self.data)
        self.assertEqual(model.build_payload(), model.build_payload())
        self.assertEqual(model.OUT.suffix, ".json")

    def test_calendar_and_geographies(self):
        levels = Counter(a["level"] for a in self.areas)
        self.assertEqual(levels, {"cbsa": 15, "county": 5})
        history = self.data["timeseries"]
        self.assertEqual(len(history), 20)
        self.assertEqual(set(history), {a["area_id"] for a in self.areas})
        months = [f"{2022 + i // 12}-{i % 12 + 1:02}" for i in range(52)]
        self.assertEqual(self.data["meta"]["latest_month"], months[-1])
        for area in self.areas:
            rows = history[area["area_id"]]
            self.assertEqual([row["month"] for row in rows], months)
            for field in ("month", "unemployment_rate", "payroll_growth_yoy"):
                self.assertEqual(rows[-1][field], area["latest"][field])
            self.assertTrue(all(0 <= r["stress_score"] <= 100 for r in rows))
            self.assertEqual(rows[-1]["stress_score"], area["stress_score"])
            delta = rows[-1]["stress_score"] - rows[-4]["stress_score"]
            self.assertAlmostEqual(delta, area["change_3m"])

    def test_scores_ranks_and_sources(self):
        data = self.data
        sources = {s["id"] for s in data["meta"]["sources"]}
        self.assertIn("demo", data["meta"]["mode"])
        self.assertTrue(any("placeholder" in n for n in data["backtest"]["notes"]))
        weights = dict(labor=30, income=18, business=18, housing=19, concentration=15)
        previous = 100
        for rank, area in enumerate(self.areas, 1):
            with self.subTest(area=area["area_id"]):
                pillars = area["pillars"]
                self.assertEqual(set(pillars), set(weights))
                self.assertTrue(all(0 <= value <= 100 for value in pillars.values()))
                # Integer tenths avoid ambiguity at precisely half a tenth.
                total = sum(round(pillars[k] * 10) * w for k, w in weights.items())
                score = ((total + 50) // 100) / 10
                self.assertEqual(area["stress_score"], score)
                self.assertLessEqual(score, previous)
                previous = score
                self.assertEqual(rank, area["rank"])
                expected = "high" if score >= 70 else "watch" if score >= 55 else "stable"
                self.assertEqual(area["risk_band"], expected)
                self.assertTrue(0 <= area["score_low"] <= score <= area["score_high"] <= 100)
                drivers = area["drivers"]
                self.assertEqual(area["top_driver"], drivers[0])
                self.assertEqual([d["score"] for d in drivers], sorted(pillars.values(), reverse=True)[:3])
                for d in drivers:
                    self.assertIn(d["source"], sources)

    def test_ties_and_future_observations(self):
        self.assertEqual(model.pct_rank([1, 3, 3, 9], 3), 50)
        rng = model.DemoNoise()
        raw = {area.area_id: model.make_series(area, rng) for area in model.AREAS}
        # Replay from truncated inputs to detect backward smoothing or future leakage.
        for month in (0, 5, 25, 48):
            inputs = {k: rows[:month + 1] for k, rows in raw.items()}
            histories = {k: rows[:month] for k, rows in self.data["timeseries"].items()}
            for record in model.score_areas(inputs, histories, month):
                chart = self.data["timeseries"][record["area_id"]]
                self.assertEqual(chart[month]["stress_score"], record["stress_score"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
