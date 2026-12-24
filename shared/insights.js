"use strict";

// Tabs, "추천" and "취향" of both collections. The page's own insights.js says
// what to recommend and compare; this file only draws it. Loaded after charts.js.
const taste = { dimension: "" };
const picker = { mood: "", type: "", lastId: null };
const RATED_ENOUGH = 3;

/* One bottle in a list: 추천 groups and the 취향 lists. */
function bottleRow({ id, item, name, sub, reason, badge, tone = "", kinds = [], visual = "" }) {
  return `<button class="bottle-row" type="button" data-open="${escapeHtml(id)}">
    <span class="bottle-thumb">${imageMarkup(item)}</span>
    <span class="bottle-text"><strong>${escapeHtml(name)}</strong>${sub ? `<small>${kindDot(kinds)}${escapeHtml(sub)}</small>` : ""}${reason ? `<span>${escapeHtml(reason)}</span>` : ""}${visual}</span>
    ${badge ? `<span class="bottle-badge ${escapeHtml(tone)}">${escapeHtml(badge)}</span>` : ""}
  </button>`;
}

/* ---------- 추천 ---------- */

let pickGroups = [];

function pickerPool() {
  const mood = insights.moods.find((m) => m.key === picker.mood);
  return pickGroups.flatMap((group) => group.items.map((item) => ({ ...item, weight: group.weight })))
    .filter((item) => (!mood?.test || mood.test(item)) && (!picker.type || item.types.includes(picker.type)));
}

function drawBottle() {
  const all = pickerPool();
  const pool = all.length > 1 ? all.filter((item) => item.id !== picker.lastId) : all;
  let point = Math.random() * pool.reduce((n, item) => n + item.weight, 0);
  const choice = pool.find((item) => (point -= item.weight) < 0) ?? pool[0];
  picker.lastId = choice?.id ?? null;
  $("#picker-result").innerHTML = choice
    ? `<div class="picker-image">${imageMarkup(choice.item)}</div>
       <div class="picker-text"><p class="picker-sub">${kindDot(choice.kinds)}${escapeHtml(choice.sub)}</p><h3>${escapeHtml(choice.name)}</h3><p>${escapeHtml(choice.reason)}${choice.badge ? ` · <b>${escapeHtml(choice.badge)}</b>` : ""}</p>${choice.visual ?? ""}
       <div class="picker-actions"><button class="picker-again" id="picker-again" type="button"${all.length < 2 ? " disabled" : ""}>다시 뽑기</button><button class="reset-button" type="button" data-open="${escapeHtml(choice.id)}">상세 보기</button></div></div>`
    : `<p class="picker-none">조건에 맞는 병이 없어요.</p>`;
}

function renderPicks() {
  pickGroups = insights.pickGroups();
  $("#picks-stats").innerHTML = insights.pickStats(pickGroups).map(statCard).join("");
  const types = insights.sortTypes([...new Set(pickGroups.flatMap((group) => group.items.flatMap((item) => item.types)))]);
  $("#picks-panel").innerHTML = `
    <section class="picker" aria-labelledby="picker-title">
      <h2 class="sr-only" id="picker-title">오늘 마실 병 고르기</h2>
      <div class="picker-controls"><div class="type-quick-filters" role="group" aria-label="어떤 날인가요">${insights.moods.map((m) => chip("data-mood", m.key, m.label, m.key === picker.mood)).join("")}</div>
      <label class="select-wrap"><span class="sr-only">${escapeHtml(insights.typeName)}</span><select id="picker-type"><option value="">모든 ${escapeHtml(insights.typeName)}</option>${types.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(insights.typeLabel(t))}</option>`).join("")}</select></label></div>
      <div class="picker-result" id="picker-result" aria-live="polite"></div>
    </section>
    ${pickGroups.filter((group) => group.items.length).map((group) => `<section class="insight-section"><header><h3>${escapeHtml(group.title)} <small>${group.items.length}</small></h3><p>${escapeHtml(group.note)}</p></header><div class="bottle-rows">${group.items.map(bottleRow).join("")}</div></section>`).join("")}
    <p class="insight-footnote">${escapeHtml(insights.pickFootnote)}</p>`;
  drawBottle();
}

$("#picks-panel").addEventListener("click", (e) => {
  const mood = e.target.closest("[data-mood]");
  if (mood) {
    picker.mood = mood.dataset.mood;
    $$("[data-mood]").forEach((b) => b.setAttribute("aria-pressed", b === mood));
    drawBottle();
  } else if (e.target.closest("#picker-again")) {
    drawBottle();
    $("#picker-again")?.focus();
  }
});
$("#picks-panel").addEventListener("change", (e) => {
  if (e.target.id !== "picker-type") return;
  picker.type = e.target.value;
  drawBottle();
});

/* ---------- 취향 ---------- */

const ratedEntries = () => journal.entries.filter((entry) => journalRating(entry) != null);

/* Groups rated entries by one dimension: [{ label, entries, mean }]. */
function ratedGroups(dimension) {
  const groups = new Map((dimension.order ?? []).map((label) => [label, []]));
  ratedEntries().forEach((entry) => dimension.of(entry).filter(Boolean).forEach((label) => {
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(entry);
  }));
  const rows = [...groups].map(([label, entries]) => ({ label, entries, mean: entries.length ? average(entries.map(journalRating)) : 0 }))
    .filter((group) => group.entries.length >= RATED_ENOUGH);
  if (dimension.byLabel) return rows.sort((a, b) => b.label.localeCompare(a.label));
  return dimension.order ? rows : rows.sort((a, b) => b.mean - a.mean || b.entries.length - a.entries.length);
}

// The scale runs from 1 to 5; ratings below 1 sit on its left edge.
const ratingPosition = (rating) => (Math.max(1, Math.min(5, rating)) - 1) / 4 * 100;

function ratingDots(entries) {
  const stacked = new Map();
  return entries.map((entry) => {
    const rating = journalRating(entry), slot = Math.round(rating * 10);
    const n = stacked.get(slot) ?? 0;
    stacked.set(slot, n + 1);
    // Equal ratings spread above and below the line instead of hiding each other.
    const shift = Math.ceil((n % 5) / 2) * (n % 2 ? -7 : 7);
    return `<i style="left:${ratingPosition(rating)}%;--shift:${shift}px" data-tip="${escapeHtml(`${ratingText(rating)}  ${entry.name}`)}"></i>`;
  }).join("");
}

function ratingChart(dimension) {
  const rows = ratedGroups(dimension);
  if (!rows.length) return `<p class="insight-empty">별점이 ${RATED_ENOUGH}개 이상 쌓인 항목이 아직 없어요.</p>`;
  return `<div class="strip-axis" aria-hidden="true"><span></span><span class="strip-scale">${[1, 2, 3, 4, 5].map((n) => `<i style="left:${ratingPosition(n)}%">${n}</i>`).join("")}</span><span>평균</span></div>
    ${rows.map(({ label, entries, mean }) => `<details class="strip"><summary>
      <span class="strip-name">${escapeHtml(label)} <small>${entries.length}개</small></span>
      <span class="strip-track" aria-hidden="true">${ratingDots(entries)}<b style="left:${ratingPosition(mean)}%"></b></span>
      <strong class="strip-mean">${mean.toFixed(2)}</strong></summary>
      <ul>${[...entries].sort((a, b) => journalRating(b) - journalRating(a)).map((entry) => `<li><button type="button" data-open="${escapeHtml(entry.id)}">${escapeHtml(entry.name)}</button><span>${escapeHtml(entry.date?.replaceAll("-", ".") ?? "날짜 모름")}</span><strong>★ ${ratingText(journalRating(entry))}</strong></li>`).join("")}</ul></details>`).join("")}`;
}

function renderRatingChart() {
  $$("[data-dimension]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.dimension === taste.dimension));
  $("#rating-chart").innerHTML = ratingChart(insights.dimensions.find((d) => d.key === taste.dimension));
}

function bottleList(title, note, rows) {
  if (!rows.length) return "";
  return `<section class="insight-section"><header><h3>${escapeHtml(title)}</h3><p>${escapeHtml(note)}</p></header><div class="bottle-rows">${rows.map(bottleRow).join("")}</div></section>`;
}

function productLists() {
  const products = insights.products().filter((p) => p.ratings.length).map((p) => ({ ...p, mean: average(p.ratings) }));
  const describe = (p) => ({
    ...p,
    reason: [p.ratings.length > 1 ? `${p.ratings.length}번 평균` : "1번 평가", p.price ? insights.money(p.price) : null].filter(Boolean).join(" · "),
    badge: `★ ${ratingText(Math.round(p.mean * 100) / 100)}`,
  });
  const byRating = (a, b) => b.mean - a.mean || compareValues(a.price, b.price);
  const gap = (p) => p.mean - p.outsideRating;
  const compared = products.filter((p) => p.outsideRating != null).sort((a, b) => gap(b) - gap(a));
  const describeGap = (p) => ({ ...p, reason: `나 ${p.mean.toFixed(1)} · Vivino ${p.outsideRating.toFixed(1)}`, badge: `${gap(p) > 0 ? "+" : "−"}${Math.abs(gap(p)).toFixed(1)}` });
  return [
    bottleList("다시 살 만한 것", "평균 3.8점 이상인데 지금은 없는 것", products.filter((p) => p.stock === 0 && p.mean >= 3.8).sort(byRating).slice(0, 8).map(describe)),
    bottleList("가격 대비 만족", `${insights.money(insights.valueLimit)} 이하에서 별점이 높은 순`, products.filter((p) => p.price && p.price <= insights.valueLimit && p.mean >= 3.5).sort(byRating).slice(0, 8).map(describe)),
    bottleList("남들보다 내가 더 좋아한 것", "Vivino 평점과 차이가 큰 순", compared.filter((p) => gap(p) > 0).slice(0, 4).map(describeGap)),
    bottleList("남들만큼은 아니었던 것", "Vivino 평점과 차이가 큰 순", compared.filter((p) => gap(p) < 0).reverse().slice(0, 4).map(describeGap)),
  ].join("");
}

function tasteStats() {
  const favorites = insights.dimensions.slice(0, 3).map((dimension) => {
    const best = ratedGroups(dimension)[0];
    return { label: `좋아하는 ${dimension.label}`, value: best?.label ?? "-", name: true, note: best ? `평균 ${best.mean.toFixed(2)} · 별점 ${best.entries.length}개` : `별점 ${RATED_ENOUGH}개부터 보여요` };
  });
  const rated = ratedEntries();
  return [...favorites, { label: "평균 별점", value: rated.length ? average(rated.map(journalRating)).toFixed(2) : "-", unit: rated.length ? "/ 5" : "", note: `별점 ${rated.length}개 기준` }];
}

/* How ratings are spread, in half-point steps. */
function ratingSpread() {
  const ratings = ratedEntries().map(journalRating);
  if (ratings.length < 10) return "";
  const steps = Array.from({ length: 9 }, (_, i) => 1 + i / 2);
  const values = steps.map((step) => ratings.filter((rating) => Math.max(1, Math.floor(rating * 2) / 2) === step).length);
  const common = steps[values.indexOf(Math.max(...values))];
  return insightSection("별점을 얼마나 주나", `${common.toFixed(1)}점대가 가장 많아요. 0.5점씩 묶어서 셌어요.`, columnChart({ title: "별점 분포", unit: "개", labels: steps.map((step) => step.toFixed(1)), series: [{ name: "별점", values }] }));
}

function priceSection() {
  const points = ratedEntries().map((entry) => ({ id: entry.id, name: entry.name, rating: journalRating(entry), price: insights.comparablePrice(entry.item) })).filter((p) => p.price > 0);
  if (points.length < 10) return "";
  const { slope } = priceTrend(points);
  const finding = Math.abs(slope) < 0.1 ? "가격과 별점은 별 관계가 없었어요." : `가격이 2배인 와인에 별점을 평균 ${Math.abs(slope).toFixed(1)}점 더 ${slope > 0 ? "높게" : "낮게"} 줬어요.`.replace("와인", insights.noun);
  return insightSection("비싸면 더 맛있었나", `${finding} 점을 누르면 상세 정보가 열려요. (별점 ${points.length}개)`, pricePlot(points));
}

function renderTaste() {
  taste.dimension ||= insights.dimensions[0].key;
  $("#taste-stats").innerHTML = tasteStats().map(statCard).join("");
  $("#taste-panel").innerHTML = journal.entries.length === 0 ? `<div class="empty-state compact"><h3>아직 마신 기록이 없어요.</h3><p>기록이 쌓이면 취향을 정리해 보여드려요.</p></div>` : `
    <section class="insight-section"><header><h3>무엇을 좋아하나</h3><p>점은 별점 하나, 막대는 평균이에요. 누르면 기록이 펼쳐져요.</p></header><div class="type-quick-filters" role="group" aria-label="비교 기준">${insights.dimensions.map((d) => chip("data-dimension", d.key, d.label, false)).join("")}</div><div class="strip-chart" id="rating-chart"></div></section>
    ${priceSection()}
    ${ratingSpread()}
    <div class="insight-columns">${productLists()}</div>`;
  if (journal.entries.length) renderRatingChart();
}

$("#taste-panel").addEventListener("click", (e) => {
  const dimension = e.target.closest("[data-dimension]");
  if (dimension) { taste.dimension = dimension.dataset.dimension; renderRatingChart(); }
});

/* ---------- Tabs ---------- */

const tabNames = $$("[data-tab]").map((b) => b.dataset.tab);

function setTab(tab) {
  $$("[data-tab]").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab));
  tabNames.forEach((name) => { $(`#${name}-panel`).hidden = $(`#${name}-stats`).hidden = name !== tab; });
  $("#collection-meta").hidden = tab !== "collection";
  $("#journal-count").hidden = tab !== "journal";
  history.replaceState(history.state, "", tab === "collection" ? location.pathname + location.search : `#${tab}`);
}

const tabFromHash = () => tabNames.includes(location.hash.slice(1)) ? location.hash.slice(1) : "collection";

$$("[data-tab]").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
window.addEventListener("hashchange", () => setTab(tabFromHash()));
if (location.hash) setTab(tabFromHash());

["#picks-panel", "#taste-panel"].forEach((panel) => $(panel).addEventListener("click", (e) => {
  const button = e.target.closest("[data-open]");
  if (button) openDetail(button.dataset.open);
}));

whenLoaded(() => {
  renderPicks();
  renderTaste();
});
