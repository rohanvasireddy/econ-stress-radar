const data = window.STRESS_DATA;
const page = document.body.dataset.page || "radar";

const params = new URLSearchParams(window.location.search);
const defaultAreaId = data.areas[0]?.area_id;
const requestedAreaId = params.get("area");

const state = {
  metric: "stress_score",
  query: "",
  level: "all",
  risk: "all",
  selectedId: data.areas.some((area) => area.area_id === requestedAreaId)
    ? requestedAreaId
    : defaultAreaId,
};

const els = {
  searchInput: document.querySelector("#searchInput"),
  levelFilter: document.querySelector("#levelFilter"),
  riskFilter: document.querySelector("#riskFilter"),
  metricTabs: document.querySelectorAll(".metric-tab"),
  highRiskCount: document.querySelector("#highRiskCount"),
  risingCount: document.querySelector("#risingCount"),
  medianScore: document.querySelector("#medianScore"),
  areaCount: document.querySelector("#areaCount"),
  resultCount: document.querySelector("#resultCount"),
  rankList: document.querySelector("#rankList"),
  stressMap: document.querySelector("#stressMap"),
  detailContent: document.querySelector("#detailContent"),
  areaPageTitle: document.querySelector("#areaPageTitle"),
  areaPageSubtitle: document.querySelector("#areaPageSubtitle"),
  backtestStats: document.querySelector("#backtestStats"),
  backtestNotes: document.querySelector("#backtestNotes"),
  validationLiftChart: document.querySelector("#validationLiftChart"),
  validationConfusionMatrix: document.querySelector("#validationConfusionMatrix"),
  validationModelTable: document.querySelector("#validationModelTable"),
  validationGateList: document.querySelector("#validationGateList"),
  sourceList: document.querySelector("#sourceList"),
  riskMix: document.querySelector("#riskMix"),
  driverMix: document.querySelector("#driverMix"),
  moverList: document.querySelector("#moverList"),
  regionalTable: document.querySelector("#regionalTable"),
  releaseCalendar: document.querySelector("#releaseCalendar"),
  sourcePriority: document.querySelector("#sourcePriority"),
  mapNarrative: document.querySelector("#mapNarrative"),
};

function fmtNumber(value, digits = 1) {
  return Number(value).toLocaleString(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}

function fmtPopulation(value) {
  if (value >= 1000000) return `${fmtNumber(value / 1000000, 1)}M`;
  return `${Math.round(value / 1000)}K`;
}

function pluralize(count, singular) {
  return `${count} ${singular}${count === 1 ? "" : "s"}`;
}

function labelize(value) {
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function scoreColor(score) {
  if (score >= 70) return "var(--high)";
  if (score >= 55) return "var(--mid)";
  return "var(--low)";
}

function actionTone(area) {
  if (area.risk_band === "high") return "high";
  if (area.change_3m > 2 || area.risk_band === "watch") return "watch";
  return "stable";
}

function metricValue(area) {
  if (state.metric === "uncertainty") return area.score_high - area.score_low;
  return area[state.metric];
}

function signed(value) {
  return (value > 0 ? "+" : "") + fmtNumber(value);
}

function areaType(area) {
  return area.level === "cbsa" ? "Metro" : "County";
}

function sourceById(sourceId) {
  return data.meta.sources.find((source) => source.id === sourceId);
}

function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function countBy(items, selector) {
  return items.reduce((counts, item) => {
    const key = selector(item);
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});
}

function filteredAreas() {
  const q = state.query.trim().toLowerCase();
  return data.areas.filter((area) => {
    const matchesQuery =
      !q ||
      area.name.toLowerCase().includes(q) ||
      area.state.toLowerCase().includes(q) ||
      area.peer_group.toLowerCase().includes(q);
    const matchesLevel = state.level === "all" || area.level === state.level;
    const matchesRisk = state.risk === "all" || area.risk_band === state.risk;
    return matchesQuery && matchesLevel && matchesRisk;
  });
}

function setMeta() {
  document
    .querySelectorAll("[data-latest-month]")
    .forEach((el) => (el.textContent = new Date(data.meta.latest_month + "-01T00:00:00Z").toLocaleDateString("en-US", {month:"short",year:"numeric",timeZone:"UTC"})));
  document
    .querySelectorAll("[data-data-mode]")
    .forEach((el) => (el.textContent = "Simulated data"));

  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === page);
    if (link.dataset.nav === page) link.setAttribute("aria-current", "page");
  });
}

function selectedArea(areas = data.areas) {
  if (!areas.some((area) => area.area_id === state.selectedId)) {
    state.selectedId = areas[0]?.area_id || defaultAreaId;
  }
  return data.areas.find((area) => area.area_id === state.selectedId) || data.areas[0];
}

function updateKpis(areas) {
  if (!els.highRiskCount) return;

  const high = areas.filter((area) => area.risk_band === "high").length;
  const rising = areas.filter((area) => area.change_3m > 2).length;
  const scores = areas.map((area) => area.stress_score).sort((a, b) => a - b);
  const median = average(scores.slice(Math.floor((scores.length - 1) / 2), Math.floor(scores.length / 2) + 1));

  els.highRiskCount.textContent = high;
  els.risingCount.textContent = rising;
  els.medianScore.textContent = areas.length ? fmtNumber(median, 1) : "—";
  els.areaCount.textContent = areas.length;
  document.querySelector("#download").disabled = !areas.length;
}

function rankRowMarkup(area, mode, index) {
  const selected = mode === "button" && area.area_id === state.selectedId;
  const display = state.metric === "change_3m" ? signed(area.change_3m) : fmtNumber(metricValue(area));
  const content = `
    <span class="position">${String(index + 1).padStart(2, "0")}</span>
    <span class="rank-place">
      <span class="rank-name">${area.name}</span>
      <span class="rank-meta">${area.state} · ${areaType(area)} · ${labelize(area.top_driver.pillar)}</span>
    </span>
    <span class="score-pill ${area.risk_band}" title="${labelize(area.risk_band)} stress">${display}</span>`;
  return mode === "link"
    ? `<a class="rank-row" data-area-id="${area.area_id}" href="area.html?area=${encodeURIComponent(area.area_id)}">${content}</a>`
    : `<button class="rank-row${selected ? " active" : ""}" aria-pressed="${selected}" data-area-id="${area.area_id}" type="button">${content}</button>`;
}

function renderRankList(areas, mode = "button") {
  if (!els.rankList) return;

  els.resultCount.textContent = pluralize(areas.length, "place");
  els.rankList.innerHTML = areas.map((area, index) => rankRowMarkup(area, mode, index)).join("") || '<p class="empty">No matches. <button class="reset" type="button">Clear filters</button></p>';
  els.rankList.querySelector(".reset")?.addEventListener("click", resetFilters);

  if (mode !== "button") return;

  els.rankList.querySelectorAll(".rank-row").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedId = button.dataset.areaId;
      renderAreaPage();
      els.rankList.querySelector(".active")?.focus({preventScroll:true});
      if (window.innerWidth < 900) els.detailContent.scrollIntoView({block:"start"});
    });
  });
}

function renderMap(areas) {
  const by = {stress_score: "Stress score", change_3m: "3-month change", uncertainty: "Range width"};
  document.querySelector("#rankBy").textContent = "Ranked by " + by[state.metric].toLowerCase();
  const x = a => 54 + (a.change_3m + 15) * 22;
  const y = a => 272 - a.stress_score * 2.5;
  const hTicks = [0, 25, 55, 70, 100];
  const vTicks = [-15, -10, -5, 0, 5, 10];
  // Name the most extreme points when space permits. The full list is keyboard accessible.
  const extremes = [
    [...areas].sort((a,b) => b.stress_score - a.stress_score)[0],
    [...areas].sort((a,b) => b.change_3m - a.change_3m)[0],
    [...areas].sort((a,b) => a.change_3m - b.change_3m)[0],
  ];
  const used = [];
  const labels = [...new Set(extremes.filter(Boolean))].map(a => {
    const name = a.name.split("-")[0];
    const width = 8 * name.length;
    const left = Math.min(598 - width, Math.max(60, x(a) - width / 2));
    for (const base of [y(a)-14, y(a)+23]) {
      if (base < 36 || base > 266) continue;
      if (areas.some(p => x(p) >= left-8 && x(p) <= left+width+8 && y(p) >= base-20 && y(p) <= base+11)) continue;
      if (used.some(p => p.left < left+width && p.right > left && Math.abs(base-p.base) < 18)) continue;
      used.push({base,left,right:left+width});
      return `<text class="point-label" x="${left+width/2}" y="${base}" text-anchor="middle">${name}</text>`;
    }
    return "";
  }).join("");
  const points = areas.map(a => {
    const color = scoreColor(a.stress_score);
    const tip = `${a.name} · ${a.stress_score} points · ${signed(a.change_3m)} in 3 months`;
    return `<a href="area.html?area=${a.area_id}" class="point" data-area-id="${a.area_id}" aria-label="${tip}">
      <title>${tip}</title><circle cx="${x(a)}" cy="${y(a)}" r="7" fill="${color}" stroke="white" stroke-width="1.5"/>
    </a>`;
  }).join("");
  els.stressMap.innerHTML = `
    <rect x="54" y="22" width="550" height="75" fill="#fff2ef"/>
    <rect x="54" y="97" width="550" height="37.5" fill="#fff8e9"/>
    <rect x="54" y="134.5" width="550" height="137.5" fill="#eaf7f4"/>
    ${hTicks.map(v=>`<path d="M54 ${272-v*2.5}h550" stroke="#cfdbdd"/><text x="42" y="${277-v*2.5}" text-anchor="end">${v}</text>`).join("")}
    ${vTicks.map(v=>`<path d="M${384+v*22} 22v250" stroke="${v===0?"#708890":"#d5e0e1"}" stroke-dasharray="4 4"/><text x="${384+v*22}" y="294" text-anchor="middle">${v>0?"+":""}${v}</text>`).join("")}
    <text x="54" y="315">← Easing</text><text x="604" y="315" text-anchor="end">Rising →</text>
    ${labels}${points}`;
  const describe = a => {
    if (!a) {
      els.mapNarrative.innerHTML = '<p class="empty">No areas match these filters.</p>';
      return;
    }
    els.mapNarrative.innerHTML = `<a href="area.html?area=${a.area_id}"><strong>${a.name} ↗</strong>
      <span>${a.state} · ${areaType(a)} · ${labelize(a.risk_band)} stress</span></a>
      <div><strong>${fmtNumber(a.stress_score)}</strong><span>Score</span></div>
      <div><strong>${signed(a.change_3m)}</strong><span>3 months</span></div>
      <div><strong>${a.score_low}–${a.score_high}</strong><span>Score range</span></div>`;
    document.querySelectorAll(".point, a.rank-row").forEach(node => node.classList.toggle("highlight", node.dataset.areaId === a.area_id));
  };
  describe(areas[0]);
  const lookup = new Map(areas.map(a=>[a.area_id,a]));
  document.querySelectorAll(".point, a.rank-row").forEach(node => {
    for (const event of ["mouseenter", "focus"]) node.addEventListener(event, () => describe(lookup.get(node.dataset.areaId)));
  });
}

function renderRadarInsights(areas) {
  if (!els.riskMix) return;

  const riskCounts = countBy(areas, (area) => area.risk_band);
  const riskLabels = [
    ["high", "High risk"],
    ["watch", "Watch"],
    ["stable", "Stable"],
  ];
  els.riskMix.innerHTML = riskLabels
    .map(([key, label]) => {
      const count = riskCounts[key] || 0;
      const share = areas.length ? (count / areas.length) * 100 : 0;
      return `
        <div class="bar-row">
          <div><strong>${label}</strong><span>${pluralize(count, "place")}</span></div>
          <div class="bar-line"><span class="${key}" style="width:${share}%"></span></div>
          <b>${fmtNumber(share, 0)}%</b>
        </div>
      `;
    })
    .join("");

  const driverCounts = countBy(areas, (area) => area.top_driver.pillar);
  const driverRows = Object.entries(driverCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([pillar, count]) => {
      const share = areas.length ? (count / areas.length) * 100 : 0;
      return `
        <div class="bar-row">
          <div><strong>${labelize(pillar)}</strong><span>${pluralize(count, "area")}</span></div>
          <div class="bar-line"><span style="width:${share}%;background:var(--blue)"></span></div>
          <b>${fmtNumber(share, 0)}%</b>
        </div>
      `;
    });
  els.driverMix.innerHTML = driverRows.join("") || '<p class="empty">No areas to compare.</p>';

  els.moverList.innerHTML = [...areas]
    .sort((a, b) => Math.abs(b.change_3m) - Math.abs(a.change_3m))
    .slice(0, 5)
    .map(
      (area) => `
        <a class="mini-row" href="area.html?area=${encodeURIComponent(area.area_id)}">
          <span><strong>${area.name}</strong><small>${area.state} · ${areaType(area)}</small></span>
          <b>${area.change_3m >= 0 ? "+" : ""}${fmtNumber(area.change_3m, 1)}</b>
        </a>
      `,
    )
    .join("") || '<p class="empty">No areas to compare.</p>';

  els.regionalTable.innerHTML = `
    <div class="table-row table-head"><span>Area</span><span>Band</span><span>Score</span><span>3 mo</span><span>Primary driver</span></div>
    ${areas.map(
        (area) => `
          <a class="table-row" href="area.html?area=${encodeURIComponent(area.area_id)}">
            <span><strong>${area.name}</strong><small>${area.state} · ${areaType(area)}</small></span>
            <span><em class="band ${area.risk_band}">${area.risk_band}</em></span>
            <span>${fmtNumber(area.stress_score, 1)}</span>
            <span>${area.change_3m >= 0 ? "+" : ""}${fmtNumber(area.change_3m, 1)}</span>
            <span>${labelize(area.top_driver.pillar)}</span>
          </a>
        `,
      )
      .join("")}
  `;
}

function renderDetail(area) {
  if (!els.detailContent) return;

  const latest = area.latest;
  const ts = data.timeseries[area.area_id] || [];
  const industry = Object.entries(area.industry)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, share]) => `${name} ${Math.round(share * 100)}%`)
    .join(" · ");
  const peerAreas = data.areas
    .filter((peer) => peer.area_id !== area.area_id && (peer.level === area.level))
    .sort((a, b) => Math.abs(a.stress_score - area.stress_score) - Math.abs(b.stress_score - area.stress_score))
    .slice(0, 5);
  const localAverage = average(peerAreas.map((peer) => peer.stress_score));
  els.areaPageTitle.textContent = area.name;
  els.areaPageSubtitle.textContent = `${area.state} · ${areaType(area)} · ${area.peer_group} · ${fmtPopulation(area.population)} people`;
  document.title = `${area.name} | Local Economic Stress Radar`;

  els.detailContent.innerHTML = `
    <div class="detail-header ${actionTone(area)}">
      <div>
        <p class="eyebrow">Highest scoring pillar</p>
        <h2>${labelize(area.top_driver.pillar)} · ${fmtNumber(area.top_driver.score)}</h2>
        <p class="detail-copy">${area.top_driver.label}</p>
      </div>
      <span class="band ${area.risk_band}">${area.risk_band}</span>
    </div>

    <div class="detail-hero">
      <div>
        <span>Stress score</span>
        <strong>${fmtNumber(area.stress_score, 1)}</strong>
      </div>
      <div>
        <span>Score range</span>
        <strong>${fmtNumber(area.score_low, 1)}-${fmtNumber(area.score_high, 1)}</strong>
      </div>
      <div>
        <span>3 mo change</span>
        <strong>${area.change_3m >= 0 ? "+" : ""}${fmtNumber(area.change_3m, 1)}</strong>
      </div>
    </div>

    ${renderMiniChart(ts)}

    <div class="metric-grid">
      <div class="metric"><span>Unemployment</span><strong>${fmtNumber(latest.unemployment_rate, 1)}%</strong></div>
      <div class="metric"><span>Payroll growth</span><strong>${fmtNumber(latest.payroll_growth_yoy, 1)}%</strong></div>
      <div class="metric"><span>Real wage growth</span><strong>${fmtNumber(latest.real_wage_growth_yoy, 1)}%</strong></div>
      <div class="metric"><span>HPI 6 mo</span><strong>${fmtNumber(latest.hpi_growth_6m, 1)}%</strong></div>
    </div>

    <section class="detail-section">
      <h3>Stress by pillar</h3>
      <p class="body-copy">Labor accounts for 30% of the score, housing 19%, income and business 18% each, and industry concentration 15%. The score range reflects a simulated uncertainty allowance.</p>
      <div class="pillars">
        ${Object.entries(area.pillars)
          .map(
            ([name, value]) => `
              <div class="pillar">
                <span>${labelize(name)}</span>
                <div class="pillar-track"><span style="width:${value}%;background:${scoreColor(value)}"></span></div>
                <strong>${fmtNumber(value, 0)}</strong>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>

    <section class="detail-section">
      <h3>Top drivers</h3>
      <div class="driver-list">
        ${area.drivers
          .map(
            (driver) => `
              <div class="driver">
                <strong>${labelize(driver.pillar)} · ${fmtNumber(driver.score, 1)}</strong>
                <span>${driver.label}</span>
              </div>
            `,
          )
          .join("")}
      </div>
    </section>

    <section class="detail-section">
      <h3>Modeled industry exposure</h3>
      <p class="detail-copy">${industry}</p>
    </section>

    <section class="detail-section">
      <h3>Indicator details</h3>
      <div class="readout-grid">
        <div><strong>Labor pressure</strong><span>${fmtNumber(latest.unemployment_rate, 1)}% unemployment with ${fmtNumber(latest.claims_index, 0)} claims index.</span></div>
        <div><strong>Household strain</strong><span>${fmtNumber(latest.real_wage_growth_yoy, 1)}% real wage growth and ${fmtNumber(latest.rent_burden, 1)}% rent burden.</span></div>
        <div><strong>Business pulse</strong><span>${fmtNumber(latest.establishment_growth_yoy, 1)}% establishment growth year over year.</span></div>
        <div><strong>Peer context</strong><span>${fmtNumber(area.stress_score - localAverage, 1)} points versus the average of the nearest scores in this geography type.</span></div>
      </div>
    </section>

    <section class="detail-section">
      <h3>Peer comparison</h3>
      <div class="data-table compact-table">
        <div class="table-row table-head"><span>Peer</span><span>Score</span><span>Band</span><span>Driver</span></div>
        ${peerAreas
          .map(
            (peer) => `
              <a class="table-row" href="area.html?area=${encodeURIComponent(peer.area_id)}">
                <span><strong>${peer.name}</strong><small>${peer.state} · ${areaType(peer)}</small></span>
                <span>${fmtNumber(peer.stress_score, 1)}</span>
                <span><em class="band ${peer.risk_band}">${peer.risk_band}</em></span>
                <span>${labelize(peer.top_driver.pillar)}</span>
              </a>
            `,
          )
          .join("")}
      </div>
    </section>

    <section class="detail-section">
      <h3>Potential reference sources</h3>
      <div class="source-trace">
        ${area.drivers
          .map((driver) => {
            const source = sourceById(driver.source);
            return `
              <div>
                <strong>${driver.source}</strong>
                <span>${source ? source.name : "Proposed source"} · ${source ? source.release_date : "release metadata pending"}</span>
              </div>
            `;
          })
          .join("")}
      </div>
    </section>

    <section class="detail-section">
      <h3>Next analyst checks</h3>
      <div class="question-list">
        ${area.drivers
          .map(
            (driver) => `
              <div>Confirm whether ${labelize(driver.pillar).toLowerCase()} pressure is broad-based or concentrated in one industry/geography segment.</div>
            `,
          )
          .join("")}
        <div>Compare the latest signal against employer announcements and local budget conditions before escalating.</div>
      </div>
    </section>
  `;
}

function renderMiniChart(ts) {
  if (!ts.length) return "";
  const width = 640;
  const height = 210;
  const pad = 34;
  const values = ts.map((row) => Number(row.stress_score));
  const min = 0;
  const max = 100;
  const points = values
    .map((value, index) => {
      const x = pad + (index / (values.length - 1)) * (width - pad * 2);
      const y = height - pad - ((value - min) / (max - min || 1)) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const last = values[values.length - 1];
  const lastY = height - pad - ((last - min) / (max - min || 1)) * (height - pad * 2);
  return `
    <svg class="mini-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Stress score time series">
      ${[0, 50, 100].map(v => `<text x="2" y="${height-pad-v*1.42+4}" font-size="12" fill="#456171">${v}</text><path d="M34 ${height-pad-v*1.42}H606" stroke="#cadbde" stroke-dasharray="4 3"/>`).join("")}
      ${[0,12,24,36,ts.length-1].map(i=>`<text x="${pad + i / (ts.length - 1) * (width - pad * 2)}" y="201" font-size="12" fill="#456171" text-anchor="middle">${ts[i].month}</text>`).join("")}
      <polyline fill="none" stroke="${scoreColor(last)}" stroke-width="4" points="${points}" />
      <circle cx="${width - pad}" cy="${lastY}" r="6" fill="${scoreColor(last)}" />
      <text x="${pad}" y="17" font-size="13" fill="#65706a">Stress score history</text>
    </svg>
  `;
}

function renderBacktest() {
  if (!els.backtestStats) return;

  const b = data.backtest;
  const precision = 0.3;
  const sampleSize = 1000;
  const positives = Math.round(sampleSize * b.base_rate);
  const truePositive = Math.round(positives * b.recall_at_30_precision);
  const predictedPositive = Math.round(truePositive / precision);
  const falsePositive = Math.max(0, predictedPositive - truePositive);
  const falseNegative = Math.max(0, positives - truePositive);
  const trueNegative = Math.max(0, sampleSize - positives - falsePositive);

  const stats = [
    ["Target", b.label],
    ["Window", b.window],
    ["PR-AUC lift", `${fmtNumber(b.pr_auc_lift, 1)}x base rate`],
    ["Recall @ 30% precision", `${Math.round(b.recall_at_30_precision * 100)}%`],
    ["Median lead", `${fmtNumber(b.median_lead_months, 1)} mo`],
    ["Rank stability", fmtNumber(b.rank_stability, 2)],
  ];
  els.backtestStats.innerHTML = stats
    .map(
      ([label, value]) => `
        <div class="metric">
          <span>${label}</span>
          <strong>${value}</strong>
        </div>
      `,
    )
    .join("");

  if (els.backtestNotes) {
    els.backtestNotes.innerHTML = b.notes
      .map((note) => `<div class="note-item">${note}</div>`)
      .join("");
  }

  if (els.validationLiftChart) {
    els.validationLiftChart.innerHTML = `
      <h3>Precision against a random selection</h3>
      ${[["Base rate", b.base_rate], ["Precision", precision], ["Recall", b.recall_at_30_precision]].map(([name,value]) =>
        `<div class="bar-row"><strong>${name}</strong><div class="bar-line"><span style="width:${value*100}%"></span></div><b>${Math.round(value*100)}%</b></div>`).join("")}
      <p class="body-copy">In this hypothetical test, ${truePositive} of ${predictedPositive} alerts catch a downturn. Another ${falseNegative} events go undetected.</p>`;
  }

  if (els.validationConfusionMatrix) {
    els.validationConfusionMatrix.innerHTML = `
      <p class="eyebrow">Demo confusion matrix</p>
      <h3>1,000 hypothetical cases</h3>
      <div class="matrix-grid">
        <div><span>True positives</span><strong>${truePositive}</strong></div>
        <div><span>False positives</span><strong>${falsePositive}</strong></div>
        <div><span>False negatives</span><strong>${falseNegative}</strong></div>
        <div><span>True negatives</span><strong>${trueNegative}</strong></div>
      </div>
      <p class="body-copy">These counts are illustrative, derived from the demo base rate and recall. The real matrix should be segmented by geography size and source availability.</p>
    `;
  }

  if (els.validationModelTable) {
    const modelRows = [
      ["Transparent score", "active demo", `${fmtNumber(b.pr_auc_lift, 1)}x`, `${Math.round(b.recall_at_30_precision * 100)}%`, "Inspectable drivers"],
      ["Regularized logistic", "next", "TBD", "TBD", "Coefficient sanity check"],
      ["LightGBM", "later", "TBD", "TBD", "Only after leakage audit"],
      ["LLM brief", "blocked", "n/a", "n/a", "Summarize only trusted drivers"],
    ];
    els.validationModelTable.innerHTML = `
      <div class="table-row table-head"><span>Model</span><span>Status</span><span>Lift</span><span>Recall</span><span>Use case</span></div>
      ${modelRows
        .map(
          ([model, status, lift, recall, use]) => `
            <div class="table-row">
              <span><strong>${model}</strong><small>${use}</small></span>
              <span><em class="status-pill">${status}</em></span>
              <span>${lift}</span>
              <span>${recall}</span>
              <span>${use}</span>
            </div>
          `,
        )
        .join("")}
    `;
  }

  if (els.validationGateList) {
    const gates = [
      ["Release-date masking", "blocked", "Need source-level availability dates before historical scoring is credible."],
      ["Simple outcome labels", "ready", "Unemployment spikes and payroll declines are observable and easy to defend."],
      ["Segment stability", "demo", "Rank stability is shown, but needs geography-size slices."],
      ["Calibration", "demo", "Precision-recall workflow exists; probability calibration still pending."],
      ["Interpretability", "ready", "Stress by pillar and source trace are visible in area pages."],
      ["Miss review", "next", "False negatives need structured analyst notes after real backtest runs."],
    ];
    els.validationGateList.innerHTML = gates
      .map(
        ([name, status, copy]) => `
          <div class="gate-card ${status}">
            <span>${status}</span>
            <strong>${name}</strong>
            <small>${copy}</small>
          </div>
        `,
      )
      .join("");
  }
}

function renderSources() {
  if (!els.sourceList) return;

  els.sourceList.innerHTML = data.meta.sources
    .map(
      (source) => `
        <article class="source-card">
          <div>
            <strong>${source.name}</strong>
            <a href="${source.source_url}" target="_blank" rel="noreferrer">${source.id}</a>
          </div>
          <span>${source.series}</span>
          <span>${source.release_date}</span>
          <span>${source.prototype_status}</span>
        </article>
      `,
    )
    .join("");

  if (els.releaseCalendar) {
    els.releaseCalendar.innerHTML = data.meta.sources
      .map(
        (source) => `
          <div class="calendar-row">
            <strong>${source.name}</strong>
            <span>${source.release_date}</span>
            <small>${source.series}</small>
          </div>
        `,
      )
      .join("");
  }

  if (els.sourcePriority) {
    const priorities = {
      BLS_LAUS: ["1", "Core monthly labor signal and first production ingestion target."],
      BLS_QCEW: ["2", "Essential industry concentration and wage context, but lagged quarterly."],
      ACS_5YR: ["3", "Static structural controls for income, commuting, and housing burden."],
      BEA_CA_INCOME: ["6", "County income and wage comparisons."],
      FRED: ["4", "Macro controls for state and national regime conditions."],
      FHFA_HPI: ["5", "Optional housing proxy after labor and industry signals are stable."],
    };
    els.sourcePriority.innerHTML = [...data.meta.sources]
      .sort((a,b) => Number(priorities[a.id]?.[0]) - Number(priorities[b.id]?.[0]))
      .map((source) => {
        const [rank, reason] = priorities[source.id] || ["-", "Add after core public feeds are stable."];
        return `
          <div class="priority-row">
            <b>${rank}</b>
            <span><strong>${source.name}</strong><small>${reason}</small></span>
          </div>
        `;
      })
      .join("");
  }
}

function renderRadarPage() {
  const areas = filteredAreas();
  areas.sort((a, b) => metricValue(b) - metricValue(a));
  updateKpis(areas);
  renderRankList(areas, "link");
  renderMap(areas);
  renderRadarInsights(areas);
}

function renderAreaPage() {
  const areas = filteredAreas();
  if (!areas.length) {
    renderRankList(areas, "button");
    els.areaPageTitle.textContent = "No matching areas";
    document.title = "No matching areas | Local Economic Stress Radar";
    els.areaPageSubtitle.textContent = "Change the search or clear the filters.";
    els.detailContent.replaceChildren();
    return;
  }
  const area = selectedArea(areas);
  const url = new URL(window.location.href);
  if (url.searchParams.get("area") !== area.area_id) {
    url.searchParams.set("area", area.area_id);
    history.replaceState(null, "", url);
  }
  renderRankList(areas, "button");
  renderDetail(area);
}

function renderCurrentPage() {
  if (page === "area") {
    renderAreaPage();
    return;
  }
  if (page === "radar") {
    renderRadarPage();
  }
}

function resetFilters() {
  state.query = els.searchInput.value = "";
  state.risk = els.riskFilter.value = "all";
  state.level = els.levelFilter.value = "all";
  renderCurrentPage();
  els.searchInput.focus();
}

function exportAreas() {
  const fields = ["area_id","name","state","level","stress_score","score_low","score_high","risk_band","change_3m"];
  const rows = filteredAreas().sort((a,b)=>metricValue(b)-metricValue(a)).map(area =>
    [data.meta.latest_month, "simulated", ...fields.map(key=>area[key])]);
  rows.unshift(["month","data_type", ...fields]);
  const csv = rows.map(row => row.map(cell => '"' + String(cell).replaceAll('"', '""') + '"').join(",")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], {type:"text/csv;charset=utf-8"}));
  a.download = "stress-radar-simulated-" + data.meta.latest_month + ".csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
}

function bindEvents() {
  document.querySelector("#download")?.addEventListener("click", exportAreas);
  els.searchInput?.addEventListener("input", (event) => {
    state.query = event.target.value;
    renderCurrentPage();
  });

  els.levelFilter?.addEventListener("change", (event) => {
    state.level = event.target.value;
    renderCurrentPage();
  });

  els.riskFilter?.addEventListener("change", (event) => {
    state.risk = event.target.value;
    renderCurrentPage();
  });

  els.metricTabs.forEach((button) => {
    button.setAttribute("aria-pressed", button.dataset.metric === state.metric);
    button.addEventListener("click", () => {
      els.metricTabs.forEach((tab) => {
        tab.classList.remove("active");
        tab.setAttribute("aria-pressed", tab === button);
      });
      button.classList.add("active");
      state.metric = button.dataset.metric;
      renderCurrentPage();
    });
  });
}

function init() {
  setMeta();
  bindEvents();
  renderBacktest();
  renderSources();
  renderCurrentPage();
}

init();
