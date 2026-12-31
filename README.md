# Economic Stress Radar

**[Explore the radar](https://rohanvasireddy.github.io/econ-stress-radar/)** · [Inspect a metro](https://rohanvasireddy.github.io/econ-stress-radar/area.html?area=cbsa_19820) · [See the scoring method](docs/data_dictionary.md) · [Review the validation plan](https://rohanvasireddy.github.io/econ-stress-radar/validation.html)

Which local economy deserves a closer look first, the one under the most pressure or the one deteriorating fastest?

I built an interactive screening tool to compare those two questions across **15 metros and 5 counties**. All 1,040 observations are simulated. The place names are real, but the rankings describe a fictional scenario.

[![Economic Stress Radar. April 2026 simulated scores and three-month changes for Detroit, San Jose and Las Vegas.](docs/preview.png)](https://rohanvasireddy.github.io/econ-stress-radar/)

## Read the signal

In the April 2026 simulation, [Detroit](https://rohanvasireddy.github.io/econ-stress-radar/area.html?area=cbsa_19820) ranks highest among metros at **79.9**. [Las Vegas](https://rohanvasireddy.github.io/econ-stress-radar/area.html?area=cbsa_29820) is below the high-stress threshold, yet its **6.3-point rise** is the fastest among metros. [San Jose](https://rohanvasireddy.github.io/econ-stress-radar/area.html?area=cbsa_41940) scores **76.7** while improving by 2.5 points.

1. Select **Metros** and switch between **Score** and **3-month change** to see the priorities change.
2. Open an area to compare its history, peer group and five underlying scores.
3. Filter by risk band and download the results as a CSV for further review.

## Inside the score

| Component | Weight | What it captures |
| --- | ---: | --- |
| Labor | 30% | Unemployment, claims and payroll momentum |
| Housing | 19% | Home price changes and rent burden |
| Income | 18% | Real wage growth and migration pressure |
| Business | 18% | Establishment growth and activity |
| Concentration | 15% | Industry mix and exposure to the simulated shock |

Each month uses the same 20-area comparison group. Filtering changes the view without changing the scores. The **watch** band starts at 55 and **high** starts at 70. The score is a relative measure on a 0–100 scale. It does not estimate the probability of a downturn.

[Worked calculation](docs/data_dictionary.md) · [Source plan](https://rohanvasireddy.github.io/econ-stress-radar/sources.html) · [Roadmap](https://rohanvasireddy.github.io/econ-stress-radar/roadmap.html)

## Reproduce the demo

The dashboard uses local JavaScript and a fixed seed. No API key, server database or package installation is required. From the repository root, run the following command and open [the local dashboard](http://127.0.0.1:8061/).

```sh
python3 -m http.server 8061 --bind 127.0.0.1
```

To compare the browser generator with the Python implementation, run these commands in a second terminal with Python 3 and Node.js available.

```sh
python3 -B tests/verify_demo.py
python3 scripts/build_demo_data.py
```

The first command checks all 52 months, ranking, ties, weighted scores and whether future data change earlier results. The second writes an optional JSON export. The live dashboard reads [the browser generator](data/stress_data.js) directly.

## Limits

The validation page illustrates a proposed backtest. Its example performance figures are placeholders. A real test needs dated source releases, a stable geographic crosswalk and outcomes measured after each scoring date. County and metro populations overlap and cannot be added together.

**Rohan Vasireddy** · Independent project · Python and JavaScript
