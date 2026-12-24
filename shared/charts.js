"use strict";

// Small HTML charts for the 취향 and 통계 tabs. Loaded after journal.js.
// Every number a chart shows is also written next to its mark.

const statCard = ({ label, value, unit = "", note = "", name = false }) => `<article class="stat-card"><span class="stat-label">${escapeHtml(label)}</span><div><strong${name ? ' class="stat-name"' : ""}>${escapeHtml(value)}</strong>${unit ? `<small>${escapeHtml(unit)}</small>` : ""}</div>${note ? `<p>${escapeHtml(note)}</p>` : ""}</article>`;
const chip = (attribute, value, label, pressed) => `<button type="button" ${attribute}="${escapeHtml(value)}" aria-pressed="${pressed}">${escapeHtml(label)}</button>`;
// Rough sizes for the playful statistics.
const SOJU_ALCOHOL_ML = 360 * 0.16, BOTTLE_M = 0.3, FLOOR_M = 2.8, DRAM_ML = 30;
const sum = (items, value) => items.reduce((n, item) => n + value(item), 0);

function insightSection(title, note, body) {
  return `<section class="insight-section"><header><h3>${escapeHtml(title)}</h3>${note ? `<p>${escapeHtml(note)}</p>` : ""}</header>${body}</section>`;
}

/* Upright bars. `series` holds one or two { name, values } lists over the same labels. */
function columnChart({ title, labels, series, unit, format = (n) => n }) {
  const top = Math.max(1, ...series.flatMap((s) => s.values));
  const described = labels.map((label, i) => `${label} ${series.map((s) => `${series.length > 1 ? `${s.name} ` : ""}${format(s.values[i])}${unit}`).join(" ")}`).join(", ");
  const legend = series.length > 1 ? `<div class="chart-legend" aria-hidden="true">${series.map((s, i) => `<span class="series-${i}">${escapeHtml(s.name)}</span>`).join("")}</div>` : "";
  return `${legend}<div class="column-chart" role="img" aria-label="${escapeHtml(`${title}: ${described}`)}" style="--columns:${labels.length}">${labels.map((label, i) => `<div><div class="column-bars">${series.map((s, k) => `<div><span class="column-value">${s.values[i] ? escapeHtml(format(s.values[i])) : ""}</span><i class="series-${k}" style="--share:${s.values[i] / top}"></i></div>`).join("")}</div><span>${escapeHtml(label)}</span></div>`).join("")}</div>`;
}

/* Ranked sideways bars: [{ label, value, extra }]. The tail is folded into one gray bar. */
function rankedBars(rows, format, limit = 8) {
  const shown = rows.length > limit + 1 ? rows.slice(0, limit) : rows;
  const rest = rows.slice(shown.length);
  const top = Math.max(1, ...shown.map((row) => row.value), sum(rest, (row) => row.value));
  const extras = rows.some((row) => row.extra !== undefined);
  const bar = ({ label, value, extra }, tone = "") => `<li><span>${escapeHtml(label)}</span><i class="${tone}" style="--share:${value / top}"></i><strong>${escapeHtml(format(value))}</strong>${extras ? `<em>${escapeHtml(extra)}</em>` : ""}</li>`;
  return `<ul class="ranked-bars${extras ? " with-extra" : ""}">${shown.map((row) => bar(row)).join("")}${rest.length ? bar({ label: `그 밖에 ${rest.length}개`, value: sum(rest, (row) => row.value) }, "rest") : ""}</ul>`;
}

/* Adds up `value` per label and ranks the labels, or keeps a given order. */
function tally(items, labelsOf, value = () => 1, order = null) {
  const totals = new Map((order ?? []).map((label) => [label, 0]));
  items.forEach((item) => labelsOf(item).filter(Boolean).forEach((label) => totals.set(label, (totals.get(label) ?? 0) + value(item))));
  const rows = [...totals].map(([label, total]) => ({ label, value: total }));
  return order ? rows.filter((row) => row.value > 0) : rows.sort((a, b) => b.value - a.value);
}

/* Year by month table; darker means more. */
function heatTable(entries) {
  const count = (prefix) => entryCount(entries.filter((entry) => entry.date.startsWith(prefix)));
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const years = entries.map((entry) => Number(entry.date.slice(0, 4)));
  const rows = [];
  for (let year = Math.max(...years); year >= Math.min(...years); year -= 1) {
    rows.push({ year, counts: months.map((month) => count(`${year}-${String(month).padStart(2, "0")}`)) });
  }
  const top = Math.max(...rows.flatMap((row) => row.counts));
  const cell = (n) => {
    const fill = Math.round(15 + n / top * 85);
    return n ? `<td style="--fill:${fill}%"${fill > 75 ? ' class="dark"' : ""}>${n}</td>` : "<td></td>";
  };
  return `<table class="heat-table"><thead><tr><th scope="col"><span class="sr-only">연도</span></th>${months.map((month) => `<th scope="col">${month}<em>월</em></th>`).join("")}<th scope="col">합계</th></tr></thead><tbody>${rows.map(({ year, counts }) => `<tr><th scope="row">${year}</th>${counts.map(cell).join("")}<td class="total">${sum(counts, (n) => n)}</td></tr>`).join("")}</tbody></table>`;
}

/* Rating against price, on a price scale where each step doubles. */
const PRICE_TICKS = [2500, 5000, 10000, 20000, 40000, 80000, 160000, 320000, 640000];
const priceTickLabel = (price) => price < 10000 ? `${price / 1000}천` : `${price / 10000}만`;

function priceTrend(points) {
  const x = points.map((p) => Math.log2(p.price)), y = points.map((p) => p.rating);
  const mx = average(x), my = average(y);
  const spread = sum(x, (v) => (v - mx) ** 2);
  const slope = spread ? x.reduce((n, v, i) => n + (v - mx) * (y[i] - my), 0) / spread : 0;
  return { slope, at: (price) => my + slope * (Math.log2(price) - mx) };
}

function pricePlot(points) {
  const low = Math.min(...points.map((p) => p.price)) * 0.92, high = Math.max(...points.map((p) => p.price)) * 1.08;
  const left = (price) => Math.log2(price / low) / Math.log2(high / low) * 100;
  const bottom = (rating) => ratingPosition(rating);
  const trend = priceTrend(points);
  return `<div class="price-plot"><div class="price-area" aria-hidden="true">
    ${[1, 2, 3, 4, 5].map((n) => `<span class="grid-y" style="bottom:${bottom(n)}%"><em>${n}</em></span>`).join("")}
    ${PRICE_TICKS.filter((price) => price >= low && price <= high).map((price) => `<span class="grid-x" style="left:${left(price)}%"><em>${priceTickLabel(price)}</em></span>`).join("")}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="0" y1="${100 - bottom(trend.at(low))}" x2="100" y2="${100 - bottom(trend.at(high))}"/></svg>
    ${points.map((p) => `<i data-open="${escapeHtml(p.id)}" data-tip="${escapeHtml(`${ratingText(p.rating)}  ${p.name} · ${insights.money(Math.round(p.price))}`)}" style="left:${left(p.price)}%;bottom:${bottom(p.rating)}%"></i>`).join("")}
  </div></div>`;
}

/* One value over time: [{ label, year, value }]. Marks the peak and the last point. */
function lineChart({ title, points, unit }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((n) => max / n <= 4) ?? 1000;
  const top = Math.ceil(max / step) * step;
  const left = (i) => points.length > 1 ? i / (points.length - 1) * 100 : 100;
  const line = points.map((p, i) => `${left(i).toFixed(2)},${(100 - p.value / top * 100).toFixed(2)}`).join(" ");
  const last = points.length - 1, peak = points.findIndex((p) => p.value === max);
  const mark = (i, side) => `<b class="${side}" style="left:${left(i)}%;bottom:${points[i].value / top * 100}%"><em>${points[i].value}${unit}</em></b>`;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  return `<div class="line-chart" role="img" aria-label="${escapeHtml(`${title}: ${points[0].label} ${points[0].value}${unit}, 가장 많을 때 ${points[peak].label} ${max}${unit}, 지금 ${points[last].value}${unit}`)}"><div class="line-area" data-unit="${escapeHtml(unit)}" data-points="${escapeHtml(JSON.stringify(points.map((p) => [p.label, p.value])))}">
    ${ticks.map((n) => `<span class="grid-y" style="bottom:${n / top * 100}%"><em>${n}</em></span>`).join("")}
    ${points.map((p, i) => i === 0 || p.year !== points[i - 1].year ? `<span class="grid-x" style="left:${left(i)}%"><em>${i === 0 && points[Math.min(5, last)].year !== p.year ? "" : p.year}</em></span>` : "").join("")}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="0,100 ${line} 100,100"/><polyline points="${line}"/></svg>
    ${peak !== last ? mark(peak, peak > last * 0.8 ? "before" : "above") : ""}${mark(last, "before")}<u hidden></u></div></div>`;
}

/* Names what is nearest to the pointer. The same values are written on the page. */
const chartTip = document.createElement("div");
chartTip.className = "chart-tip";
chartTip.hidden = true;
document.body.append(chartTip);

function showTip(text, x, y) {
  chartTip.hidden = false;
  chartTip.textContent = text;
  chartTip.style.left = `${Math.max(8, Math.min(x - chartTip.offsetWidth / 2, innerWidth - chartTip.offsetWidth - 8))}px`;
  chartTip.style.top = `${y - chartTip.offsetHeight - 8}px`;
}

function hideTip() {
  chartTip.hidden = true;
  $$(".line-area u").forEach((cursor) => { cursor.hidden = true; });
}

function pointAt(e) {
  hideTip();
  if (e.pointerType !== "mouse") return;
  const line = e.target.closest(".line-area");
  if (line) {
    const points = JSON.parse(line.dataset.points), box = line.getBoundingClientRect();
    const i = Math.max(0, Math.min(points.length - 1, Math.round((e.clientX - box.left) / box.width * (points.length - 1))));
    const x = points.length > 1 ? i / (points.length - 1) : 1;
    $("u", line).hidden = false;
    $("u", line).style.left = `${x * 100}%`;
    showTip(`${points[i][1]}${line.dataset.unit}  ${points[i][0]}`, box.left + x * box.width, box.top);
    return;
  }
  const plot = e.target.closest(".strip-track, .price-area");
  if (!plot) return;
  const distance = (dot) => { const r = dot.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); };
  const near = $$("i", plot).map((dot) => ({ dot, d: distance(dot) })).sort((a, b) => a.d - b.d)[0];
  if (!near || near.d > 24) return;
  const r = near.dot.getBoundingClientRect();
  showTip(near.dot.dataset.tip, r.left + r.width / 2, r.top);
}

["#taste-panel", "#stats-panel"].forEach((panel) => {
  $(panel).addEventListener("pointermove", pointAt);
  $(panel).addEventListener("pointerleave", hideTip);
});
window.addEventListener("scroll", hideTip, { passive: true });
