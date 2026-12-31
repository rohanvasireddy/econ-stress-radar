# Reading the stress score

The demo simulates **15 metropolitan areas and 5 counties** for each of 52 months from January 2022 through April 2026. These 1,040 observations illustrate how a screening model works. The places have real names, but all inputs and ratings are synthetic. A score of 80 does not imply an 80% probability of economic distress.

## A worked example

In the [Detroit simulation](https://rohanvasireddy.github.io/econ-stress-radar/area.html?area=cbsa_19820), the April 2026 score is **79.9**, up **1.9 points** from January's 78.0. The January score uses only data through January. The same calculation applies in every month.

| Pillar | April score | Weight | Weighted points |
| --- | ---: | ---: | ---: |
| Labor | 83.7 | 30% | 25.110 |
| Income | 83.7 | 18% | 15.066 |
| Business | 73.3 | 18% | 13.194 |
| Housing | 82.3 | 19% | 15.637 |
| Concentration | 72.9 | 15% | 10.935 |
| **Total** | | **100%** | **79.942** |

The model rounds each pillar to one decimal place, applies the weights, then rounds the total to one decimal place. Scores below 55 are **stable**, scores from 55 up to 70 are **watch**, and scores of 70 or higher are **high**. The rising flag uses an increase of more than two points over three months. A high level and a rising trend answer separate questions.

## How each pillar works

Percentiles compare each area with the full 20-area sample in the same month. A percentile counts the share of values below the observation plus half the share tied with it. A reversed percentile equals 100 minus that percentile. The model clips each scaled component to the 0–100 range.

| Pillar | Components and weights |
| --- | --- |
| Labor | 40% unemployment percentile, 25% claims percentile, 25% reversed payroll growth percentile, 10% unemployment trend |
| Income | 72% reversed real wage growth percentile, 28% migration pressure |
| Business | 76% reversed establishment growth percentile, 24% establishment index pressure |
| Housing | 52% reversed six-month home price growth percentile, 48% rent burden percentile |
| Concentration | 70% industry concentration percentile, 30% scenario exposure |

The trend is six times the monthly least-squares slope of unemployment over the last six readings. Early months use available readings and a single reading has zero slope. The trend component is `50 + 14 × trend`. Migration pressure is `50 − 14 × net_migration_rate`. Establishment pressure is `50 + (1000 − establishment_index) / 12`. The industry concentration proxy sums the squares of the listed percentage shares. The listed sectors cover only part of the economy. Scenario exposure is `45 + 1.2 × shock`, where shock is an assumed geographic sensitivity.

A change in score can reflect a change elsewhere in the sample. Filtering the dashboard leaves the scoring population unchanged. Metros and counties overlap geographically, so adding their populations would double count residents.

## Data contract

The [browser generator](../data/stress_data.js) assigns four objects to `window.STRESS_DATA`. The [Python export](../scripts/build_demo_data.py) produces the same values as JSON.

| Location | Meaning |
| --- | --- |
| `meta` | Demo date, last reference month, scoring version and proposed sources. The generation date is fixed for reproducibility. |
| `areas[]` | One row per geography for the latest month, ranked in descending score order. |
| `timeseries[area_id][]` | Chronological monthly scores, unemployment rates and year-over-year payroll growth. |
| `backtest` | Fixed interface examples. The demo performs no out-of-sample prediction or estimation of lead time, precision, recall or lift. |

### Area fields

| Fields | Interpretation |
| --- | --- |
| `area_id`, `level`, `name`, `state` | Stable identifier with a `cbsa_` or `county_` prefix, geographic level and display labels. |
| `x`, `y`, `peer_group`, `population` | Schematic map positions, descriptive grouping and an assumed population. The positions are screen coordinates. |
| `rank`, `stress_score`, `risk_band`, `change_3m` | Overall rank, rounded score, tier and difference from the score three months earlier. |
| `pillars`, `drivers`, `top_driver` | The five scores and the three highest unweighted pillars. Ties follow pillar order. Their source IDs point to planned feeds. |
| `score_low`, `score_high`, `signal_quality` | Heuristic range and quality flag based on population and unemployment slope. No statistical coverage has been established. |
| `industry`, `latest` | Selected sector shares expressed as fractions, followed by the latest simulated inputs. |

### Latest inputs

| Fields | Units |
| --- | --- |
| `month` | Reference month in YYYY-MM format. |
| `unemployment_rate`, `rent_burden`, `net_migration_rate` | Percent. |
| `payroll_growth_yoy`, `real_wage_growth_yoy`, `establishment_growth_yoy` | Year-over-year percentage growth. |
| `hpi_growth_6m` | Six-month home price growth in percent. |
| `claims_index`, `establishment_index` | Simulated index points centered near 100 and 1,000 respectively. |

## Reproduction and limits

Run `python3 -B tests/verify_demo.py` with Node.js available. The [tests](../tests/verify_demo.py) compare every browser value with the independent Python export, check weighted scores and ties, and replay selected months with later observations removed. Run `python3 scripts/build_demo_data.py` to export an optional `data/stress_data.json`. The dashboard itself needs only the bundled JavaScript.

Version 0.2 uses the same seeded random draws in both implementations. Earlier code used different generators and adjusted prior months toward the final score. The current chart computes each point from its own monthly inputs and trailing history.

The sources section is a plan for eventual ingestion. The field named `release_date` describes approximate release timing. A real backtest would need actual release timestamps, vintage and geography identifiers, dated source snapshots and future outcome labels.
