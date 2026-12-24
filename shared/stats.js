"use strict";

// "통계" tab of both collections: when, where, and how much I drink and buy,
// useful or not. Uses journal.js, charts.js, and the page's own insights.js.
const stats = { year: "", source: "", dimension: "", metric: "quantity" };
const weekdayOrder = [1, 2, 3, 4, 5, 6, 0];

const datedEntries = () => journal.entries.filter((entry) => entry.date);
const cards = (list) => `<div class="recap-cards">${list.map(statCard).join("")}</div>`;

/* ---------- 한 해 결산 ---------- */

function recapCards(year) {
  const of = (y) => journal.entries.filter((entry) => entry.date?.startsWith(y));
  const entries = of(year), previous = of(String(year - 1));
  const rated = entries.filter((entry) => journalRating(entry) != null);
  const best = [...rated].sort((a, b) => journalRating(b) - journalRating(a) || compareValues(a.date, b.date, -1))[0];
  const type = tally(entries, (entry) => entry.types.map(insights.typeLabel), (entry) => entry.quantity)[0];
  const placed = entries.filter((entry) => entry.place);
  const change = entryCount(entries) - entryCount(previous);
  const bought = insights.purchases().filter((p) => p.date?.startsWith(year));
  const unknown = sum(bought.filter((p) => p.price == null), (p) => p.quantity);
  return [
    { label: insights.amountLabel, value: entryCount(entries), unit: insights.unit, note: previous.length ? (change ? `전년보다 ${Math.abs(change)}${insights.unit} ${change > 0 ? "많음" : "적음"}` : "전년과 같음") : "" },
    { label: "평균 별점", value: rated.length ? average(rated.map(journalRating)).toFixed(2) : "-", note: `별점 ${rated.length}개 기준` },
    { label: "최고의 한 병", value: best?.name ?? "-", name: true, note: best ? `★ ${ratingText(journalRating(best))} · ${journalDate(best.date)}` : "" },
    { label: `가장 많이 마신 ${insights.typeName}`, value: type?.label ?? "-", name: true, note: type ? `${type.value}${insights.unit}` : "" },
    { label: "마신 장소", value: new Set(placed.map((entry) => entry.place)).size, unit: "곳", note: placed.length ? `집 ${outingCount(placed.filter((entry) => entry.place === "집"))}번 · 집 밖 ${outingCount(placed.filter((entry) => entry.place !== "집"))}번` : "" },
    ...(bought.length ? [{ label: "구매", value: insights.money(sum(bought, (p) => (p.price ?? 0) * p.quantity)), name: true, note: `${sum(bought, (p) => p.quantity)}병${unknown ? ` · 가격 모르는 ${unknown}병 제외` : ""}` }] : []),
  ];
}

function renderRecap() {
  $$("#recap-years [data-year]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.year === stats.year));
  const entries = datedEntries().filter((entry) => entry.date.startsWith(stats.year));
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  $("#recap").innerHTML = `${cards(recapCards(stats.year))}${columnChart({
    title: `${stats.year}년 월별 ${insights.amountLabel}`, unit: insights.unit, labels: months.map((month) => `${month}월`),
    series: [{ name: insights.amountLabel, values: months.map((month) => entryCount(entries.filter((entry) => Number(entry.date.slice(5, 7)) === month))) }],
  })}`;
}

/* Entries from earlier years within a week of today's date. */
function thisTimeOfYear() {
  const now = today(), near = (date) => {
    const gaps = [-1, 0, 1].map((shift) => daysBetween(`${Number(now.slice(0, 4)) + shift}${date.slice(4)}`, now));
    return gaps.sort((a, b) => Math.abs(a) - Math.abs(b))[0];
  };
  const past = datedEntries().filter((entry) => daysBetween(entry.date, now) > 180 && Math.abs(near(entry.date)) <= 7)
    .sort((a, b) => Math.abs(near(a.date)) - Math.abs(near(b.date)) || compareValues(a.date, b.date, -1)).slice(0, 6);
  if (!past.length) return "";
  return insightSection("지난 이맘때", "예전 이 무렵에 마신 것들이에요.", `<div class="bottle-rows">${past.map((entry) => bottleRow({
    ...entry, sub: [journalDate(entry.date), entry.place].filter(Boolean).join(" · "), reason: entry.review?.title ?? entry.note ?? "",
    badge: journalRating(entry) != null ? `★ ${ratingText(journalRating(entry))}` : near(entry.date) === 0 ? "오늘" : "",
  })).join("")}</div>`);
}

/* ---------- 전체 기간 ---------- */

function yearlySection() {
  const purchases = insights.purchases().filter((p) => p.date);
  if (!purchases.length) return "";
  const years = [...new Set([...purchases, ...datedEntries()].map(({ date }) => date.slice(0, 4)))].sort();
  return insightSection("산 병과 마신 병", insights.paceNote(), columnChart({
    title: "연도별 산 병과 마신 병", unit: "병", labels: years,
    series: [
      { name: "마신 병", values: years.map((year) => entryCount(datedEntries().filter((entry) => entry.date.startsWith(year)))) },
      { name: "산 병", values: years.map((year) => sum(purchases.filter((p) => p.date.startsWith(year)), (p) => p.quantity)) },
    ],
  }));
}

function stockSection() {
  const changes = insights.stockChanges().sort((a, b) => a.date.localeCompare(b.date));
  if (!changes.length) return "";
  const points = [], end = today().slice(0, 7);
  let [year, month] = changes[0].date.split("-").map(Number), key = changes[0].date.slice(0, 7);
  while (key <= end) {
    const until = key;
    points.push({ label: key.replace("-", "."), year, value: sum(changes.filter((c) => c.date.slice(0, 7) <= until), (c) => c.change) });
    month += 1;
    if (month > 12) { month = 1; year += 1; }
    key = `${year}-${String(month).padStart(2, "0")}`;
  }
  const peak = points.reduce((most, p) => p.value > most.value ? p : most);
  return insightSection("집에 있던 병", `${peak.label}에 ${peak.value}병으로 가장 많았어요. 언제 마셨는지 모르는 병은 처음부터 빼고 셌어요.`, lineChart({ title: "월말에 갖고 있던 병 수", unit: "병", points }));
}

function spendingSection() {
  const purchases = insights.purchases().filter((p) => p.date && p.price > 0);
  if (!purchases.length) return "";
  const years = [...new Set(purchases.map((p) => p.date.slice(0, 4)))].sort();
  const spent = (year) => sum(purchases.filter((p) => p.date.startsWith(year)), (p) => p.price * p.quantity);
  const perBottle = (year) => spent(year) / sum(purchases.filter((p) => p.date.startsWith(year)), (p) => p.quantity);
  const man = (won) => `${(won / 10000).toFixed(won < 100000 ? 1 : 0)}만`;
  return `<div class="insight-columns">${insightSection("해마다 쓴 돈", "0원에 받은 병은 뺐어요.", columnChart({ title: "연도별 구매 금액", unit: "원", format: man, labels: years, series: [{ name: "구매 금액", values: years.map(spent) }] }))}
    ${insightSection("한 병에 쓴 돈", "해마다 산 병의 평균 가격이에요.", columnChart({ title: "연도별 한 병 평균 가격", unit: "원", format: man, labels: years, series: [{ name: "평균 가격", values: years.map(perBottle) }] }))}</div>`;
}

function dealSection() {
  const deals = insights.deals();
  return deals ? insightSection(deals.title, deals.note, cards(deals.cards)) : "";
}

function seasonSection() {
  const entries = datedEntries();
  if (entries.length < 10) return "";
  const seasons = [["봄", [3, 4, 5]], ["여름", [6, 7, 8]], ["가을", [9, 10, 11]], ["겨울", [12, 1, 2]]];
  return insightSection("계절마다 가장 많이 마신 것", "", `<div class="recap-cards four">${seasons.map(([label, months]) => {
    const mine = entries.filter((entry) => months.includes(Number(entry.date.slice(5, 7))));
    const type = tally(mine, (entry) => entry.types.map(insights.typeLabel), (entry) => entry.quantity)[0], ratings = mine.map(journalRating).filter((rating) => rating != null);
    return statCard({ label, value: type?.label ?? "-", name: true, note: [`전체 ${entryCount(mine)}${insights.unit}`, ratings.length ? `평균 ★ ${average(ratings).toFixed(2)}` : null].filter(Boolean).join(" · ") });
  }).join("")}</div>`);
}

/* Average rating of two sides. Skipped until both have enough ratings. */
function duelSection() {
  const seen = new Set();
  const repeats = new Set(datedEntries().sort((a, b) => a.date.localeCompare(b.date)).filter((entry) => seen.has(entry.name) || !seen.add(entry.name)));
  const weekday = (entry) => new Date(`${entry.date}T00:00`).getDay();
  const duels = [
    ["어디서", "집", "집 밖", (entry) => entry.place === "집", (entry) => entry.place],
    ["언제", "주말", "평일", (entry) => [0, 6].includes(weekday(entry)), (entry) => entry.date],
    ["날씨", "따뜻한 달", "추운 달", (entry) => { const month = Number(entry.date.slice(5, 7)); return month >= 4 && month <= 9; }, (entry) => entry.date],
    ["처음인가", "처음 마실 때", "다시 마실 때", (entry) => !repeats.has(entry), (entry) => entry.date],
    ...insights.duels,
  ].map(([label, left, right, isLeft, applies = () => true]) => {
    const entries = ratedEntries().filter(applies);
    const a = entries.filter(isLeft).map(journalRating), b = entries.filter((entry) => !isLeft(entry)).map(journalRating);
    if (Math.min(a.length, b.length) < RATED_ENOUGH) return null;
    const gap = average(a) - average(b);
    return { label, value: Math.abs(gap) < 0.05 ? "비슷해요" : `${gap > 0 ? left : right} +${Math.abs(gap).toFixed(2)}`, name: true, note: `${left} ${average(a).toFixed(2)} (${a.length}개) · ${right} ${average(b).toFixed(2)} (${b.length}개)` };
  }).filter(Boolean);
  return duels.length ? insightSection("어느 쪽이 더 맛있었나", "평균 별점을 비교했어요.", cards(duels)) : "";
}

const reviewText = (entry) => [entry.review?.title, entry.review?.content].filter(Boolean).join(" ");

function wordSection() {
  const reviews = journal.entries.filter((entry) => reviewText(entry));
  if (reviews.length < 10) return "";
  const rows = insights.reviewWords.map(([label, pattern]) => {
    const found = reviews.filter((entry) => pattern.test(reviewText(entry))), ratings = found.map(journalRating).filter((rating) => rating != null);
    return { label, value: found.length, extra: ratings.length ? `★ ${average(ratings).toFixed(2)}` : "-" };
  }).filter((row) => row.value > 0).sort((a, b) => b.value - a.value);
  return insightSection("리뷰에 자주 쓴 말", `리뷰 ${reviews.length}개에서 그 말이 나온 리뷰 수와 평균 별점이에요.`, rankedBars(rows, (n) => `${n}개`, rows.length));
}

function sharedTrivia() {
  const dates = [...new Set(datedEntries().map((entry) => entry.date))].sort();
  const reviews = journal.entries.map(reviewText).filter(Boolean);
  const letters = (value) => value.replace(/\s/g, "").length;
  const longest = insights.products().map((p) => p.name).sort((a, b) => letters(b) - letters(a))[0];
  const since = dates.length ? daysBetween(dates.at(-1), today()) : 0;
  return [
    ...(dates.length >= 3 ? [{ label: "마시는 간격", value: Math.round(daysBetween(dates[0], dates.at(-1)) / (dates.length - 1)), unit: "일에 한 번", note: `${dottedDate(dates[0])}부터` }] : []),
    ...(dates.length ? [{ label: "마지막으로 마신 지", value: since > 0 ? since : "오늘", unit: since > 0 ? "일" : "", note: dottedDate(dates.at(-1)) }] : []),
    ...(reviews.length ? [{ label: "리뷰에 쓴 글자", value: sum(reviews, letters).toLocaleString("ko-KR"), unit: "자", note: `200자 원고지 ${Math.ceil(sum(reviews, letters) / 200)}장` }, { label: "가장 긴 리뷰", value: Math.max(...reviews.map(letters)), unit: "자" }, { label: "ㅋㅋ나 ㅎㅎ가 든 리뷰", value: reviews.filter((review) => /ㅋ|ㅎ/.test(review)).length, unit: "개" }] : []),
    ...(longest ? [{ label: "이름이 가장 긴 것", value: longest, name: true, note: `${letters(longest)}자` }] : []),
  ];
}

function whenSections() {
  const entries = datedEntries();
  if (!entries.length) return "";
  const days = [...new Set(entries.map((entry) => entry.date))];
  const byWeekday = weekdayOrder.map((day) => days.filter((date) => new Date(`${date}T00:00`).getDay() === day).length);
  const busiest = Math.max(...byWeekday);
  const note = days.length >= 10 ? `${journalWeekdays[weekdayOrder[byWeekday.indexOf(busiest)]]}요일이 ${Math.round(busiest / days.length * 100)}%로 가장 많아요. 하루에 여러 병을 마셔도 하루로 셌어요.` : "";
  return insightSection("언제 마셨나", "진할수록 많이 마신 달이에요. 날짜를 모르는 기록은 뺐어요.", heatTable(entries))
    + insightSection("무슨 요일에 마셨나", note, columnChart({ title: "요일별 마신 날", unit: "일", labels: weekdayOrder.map((day) => journalWeekdays[day]), series: [{ name: "마신 날", values: byWeekday }] }));
}

function whereSections() {
  const places = [...new Set(journal.entries.map((entry) => entry.place).filter(Boolean))]
    .map((place) => ({ label: place, value: outingCount(journal.entries.filter((entry) => entry.place === place)) })).sort((a, b) => b.value - a.value);
  const stores = tally(insights.purchases(), (p) => [p.store], (p) => p.quantity);
  const list = (title, note, rows, unit) => sum(rows, (row) => row.value) >= 3 ? insightSection(title, note, rankedBars(rows, (n) => `${n}${unit}`)) : "";
  const lists = `${list("마신 장소", `${places.length}곳에서 마셨어요. 같은 날 여러 병을 마셔도 한 번으로 셌어요.`, places, "번")}${list("구매처", `${stores.length}곳에서 샀어요.`, stores, "병")}`;
  return lists && `<div class="insight-columns">${lists}</div>`;
}

function renderComposition() {
  const source = insights.bottleSources.find((d) => d.key === stats.source), dimension = insights.bottleDimensions.find((d) => d.key === stats.dimension);
  $$("[data-source]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.source === stats.source));
  $$("[data-bottle-dimension]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.bottleDimension === stats.dimension));
  $$("[data-metric]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.metric === stats.metric));
  const rows = tally(source.bottles(), (bottle) => dimension.of(bottle.item), (bottle) => bottle[stats.metric], dimension.order).filter((row) => row.value > 0);
  $("#composition").innerHTML = (rows.length ? rankedBars(rows, stats.metric === "value" ? insights.money : (n) => `${n}병`, 10) : `<p class="insight-empty">해당하는 병이 없어요.</p>`)
    + (dimension.note ? `<p class="insight-empty">${escapeHtml(dimension.note)}</p>` : "");
}

function compositionSection() {
  return insightSection("나눠 보기", "무엇을 얼마나 갖고 있고, 마시고, 샀는지 나눠 봐요.", `
    <div class="composition-controls"><div class="view-toggle" role="group" aria-label="어떤 병">${insights.bottleSources.map((d) => chip("data-source", d.key, d.label, false)).join("")}</div><div class="view-toggle" role="group" aria-label="세는 기준">${chip("data-metric", "quantity", "병 수", true)}${chip("data-metric", "value", "금액", false)}</div></div>
    <div class="type-quick-filters composition-dimensions" role="group" aria-label="나누는 기준">${insights.bottleDimensions.map((d) => chip("data-bottle-dimension", d.key, d.label, false)).join("")}</div><div id="composition"></div>`);
}

function sharedRecords() {
  const dates = [...new Set(datedEntries().map((entry) => entry.date))].sort();
  if (dates.length < 3) return [];
  const often = tally(journal.entries, (entry) => [entry.name], (entry) => entry.quantity)[0];
  const days = tally(datedEntries(), (entry) => [entry.date], (entry) => entry.quantity).sort((a, b) => b.value - a.value || b.label.localeCompare(a.label));
  const sameDays = days.filter((day) => day.value === days[0].value).length;
  const gap = dates.slice(1).map((date, i) => ({ from: dates[i], to: date, days: daysBetween(dates[i], date) })).sort((a, b) => b.days - a.days)[0];
  const worst = journal.entries.filter((entry) => journalRating(entry) != null).sort((a, b) => journalRating(a) - journalRating(b))[0];
  return [
    { label: "가장 많이 마신 것", value: often.label, name: true, note: `${often.value}${insights.unit}` },
    { label: "하루에 가장 많이", value: days[0].value, unit: insights.unit, note: `${dottedDate(days[0].label)}${sameDays > 1 ? ` 등 ${sameDays}일` : ""}` },
    { label: "가장 오래 쉰 기간", value: gap.days, unit: "일", note: `${dottedDate(gap.from)} – ${dottedDate(gap.to)}` },
    ...(worst ? [{ label: "가장 아쉬웠던 것", value: worst.name, name: true, note: `★ ${ratingText(journalRating(worst))}` }] : []),
  ];
}

function renderStats() {
  const years = journalYears(), hasBottles = insights.products().length > 0;
  stats.year ||= years[0] ?? "";
  stats.source ||= insights.bottleSources[0].key;
  stats.dimension ||= insights.bottleDimensions[0].key;
  $("#stats-stats").innerHTML = insights.statCards().map(statCard).join("");
  const recap = years.length ? insightSection("한 해 결산", "날짜를 모르는 기록은 뺐어요.", `<div class="type-quick-filters" id="recap-years" role="group" aria-label="결산 연도">${years.map((y) => chip("data-year", y, y, false)).join("")}</div><div id="recap"></div>`) : "";
  const groups = [
    ["recap", "결산", recap + thisTimeOfYear()],
    ["flow", "사고 마시기", yearlySection() + stockSection() + spendingSection() + dealSection()],
    ["habit", "언제 어디서", whenSections() + seasonSection() + whereSections()],
    ["split", "나눠 보기", hasBottles ? compositionSection() : ""],
    ["review", "별점과 리뷰", duelSection() + wordSection()],
    ["record", "기록", hasBottles ? insightSection("기록 모음", "", cards([...insights.records(), ...sharedRecords()])) : ""],
    ["trivia", "쓸데없는 통계", hasBottles ? insightSection("쓸데없는 통계", "몰라도 되는 숫자들이에요.", cards([...insights.trivia(), ...sharedTrivia()])) : ""],
  ].filter(([, , body]) => body.trim());
  $("#stats-panel").innerHTML = groups.length ? `
    <nav class="type-quick-filters" aria-label="통계 바로가기">${groups.map(([key, label]) => `<button type="button" data-jump="${key}">${label}</button>`).join("")}</nav>
    ${groups.map(([key, , body]) => `<div class="stats-group" id="stats-${key}">${body}</div>`).join("")}
    <p class="insight-footnote">${escapeHtml(`${insights.statsFootnote} ${insights.triviaFootnote}`)}</p>` : `<div class="empty-state compact"><h3>아직 기록이 없어요.</h3></div>`;
  if (years.length) renderRecap();
  if (hasBottles) renderComposition();
}

$("#stats-panel").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const { year, source, bottleDimension, metric, jump, open } = button.dataset;
  if (year) { stats.year = year; renderRecap(); }
  if (source) { stats.source = source; renderComposition(); }
  if (bottleDimension) { stats.dimension = bottleDimension; renderComposition(); }
  if (metric) { stats.metric = metric; renderComposition(); }
  if (jump) $(`#stats-${jump}`).scrollIntoView();
  if (open) openDetail(open);
});

whenLoaded(renderStats);
