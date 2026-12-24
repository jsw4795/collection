"use strict";

// "마신 기록" tab of both collections: every time a bottle was drunk is one
// entry, read like a diary. Uses `insights` from the page's own insights.js and
// the helpers defined in its app.js.
const journal = { entries: [], search: "", year: "", type: "", reviewed: false, sort: "date-desc" };
const journalWeekdays = ["일", "월", "화", "수", "목", "금", "토"];

const isMissing = (value) => value === null || value === undefined || value === "";
function compareValues(a, b, direction = 1) {
  if (isMissing(a) || isMissing(b)) return isMissing(a) - isMissing(b);
  return (a > b ? 1 : a < b ? -1 : 0) * direction;
}

const journalRating = (entry) => entry.review?.rating ?? null;
const ratingText = (rating) => Number.isInteger(rating) ? rating.toFixed(1) : String(rating);
const entryCount = (entries) => entries.reduce((n, entry) => n + entry.quantity, 0);
// Outings: everything drunk on one day at one place counts once. A record
// without a date cannot be matched to another, so it counts on its own.
const outingCount = (entries) => new Set(entries.map((entry, i) => entry.date ? `${entry.date} ${entry.place ?? ""}` : i)).size;
const average = (numbers) => numbers.reduce((n, value) => n + value, 0) / numbers.length;

// Dates are "YYYY-MM-DD" strings everywhere.
const today = () => isoDate(new Date());
const isoDate = (date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const addYears = (date, years) => `${Number(date.slice(0, 4)) + years}${date.slice(4)}`;
const monthsBetween = (from, to) => (to.slice(0, 4) - from.slice(0, 4)) * 12 + (to.slice(5, 7) - from.slice(5, 7)) - (to.slice(8) < from.slice(8) ? 1 : 0);
const duration = (months) => months < 1 ? "1개월 미만" : [Math.floor(months / 12) ? `${Math.floor(months / 12)}년` : "", months % 12 ? `${months % 12}개월` : ""].filter(Boolean).join(" ");
const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const dottedDate = (date) => date.replaceAll("-", ".");

function journalDate(date) {
  if (!date) return "날짜 모름";
  const [y, m, d] = date.split("-").map(Number);
  return `${date.replaceAll("-", ".")} (${journalWeekdays[new Date(y, m - 1, d).getDay()]})`;
}

function buildJournal() {
  journal.entries = insights.entries().map((entry) => ({
    ...entry,
    haystack: [...entry.searchable, entry.place, entry.note, entry.review?.title, entry.review?.content]
      .filter(Boolean).join(" ").toLocaleLowerCase("ko"),
  }));
}

function journalMatches(entry) {
  const q = journal.search.trim().toLocaleLowerCase("ko");
  return (!q || entry.haystack.includes(q))
    && (!journal.year || String(entry.date).startsWith(journal.year))
    && (!journal.type || entry.types.includes(journal.type))
    && (!journal.reviewed || entry.review != null);
}

function journalSorted(entries) {
  const byDate = (a, b) => compareValues(a.date, b.date, -1);
  const sorts = {
    "date-desc": byDate,
    "date-asc": (a, b) => compareValues(a.date, b.date),
    "rating-desc": (a, b) => compareValues(journalRating(a), journalRating(b), -1) || byDate(a, b),
    "rating-asc": (a, b) => compareValues(journalRating(a), journalRating(b)) || byDate(a, b),
  };
  return [...entries].sort(sorts[journal.sort] ?? byDate);
}

function journalEntry(entry) {
  const r = entry.review;
  return `<article class="journal-entry" data-journal-id="${escapeHtml(entry.id)}">
    <div class="journal-thumb">${imageMarkup(entry.item)}</div>
    <div class="journal-body">
      <div class="journal-meta"><time>${journalDate(entry.date)}</time>${entry.place ? `<span>${escapeHtml(entry.place)}</span>` : ""}${entry.quantity > 1 ? `<span>${entry.quantity}${insights.unit}</span>` : ""}${scoreBadge(r?.rating)}</div>
      <h3><button class="journal-name" type="button">${escapeHtml(entry.name)}</button></h3>
      ${entry.sub ? `<p class="journal-sub">${kindDot(entry.kinds)}${escapeHtml(entry.sub)}</p>` : ""}
      ${r?.title ? `<p class="journal-title">${escapeHtml(r.title)}</p>` : ""}
      ${r?.content ? `<p class="journal-content">${escapeHtml(r.content)}</p>` : ""}
      ${entry.note ? `<p class="journal-note"><span>메모</span>${escapeHtml(entry.note)}</p>` : ""}
    </div>
  </article>`;
}

function journalMonths(entries) {
  const months = new Map();
  entries.forEach((entry) => {
    const key = entry.date ? entry.date.slice(0, 7) : "";
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(entry);
  });
  return [...months].map(([key, items]) => {
    const [year, month] = key.split("-");
    const label = key ? `<small>${year}년</small><strong>${Number(month)}월</strong>` : "<strong>날짜 모름</strong>";
    return `<section class="journal-month"><header>${label}<span>${entryCount(items)}${insights.unit}</span></header><div class="journal-entries">${items.map(journalEntry).join("")}</div></section>`;
  }).join("");
}

function renderJournal() {
  const entries = journalSorted(journal.entries.filter(journalMatches));
  const byMonth = journal.sort.startsWith("date");
  $("#journal-count").textContent = `${entries.length}건`;
  $("#journal-list").innerHTML = byMonth ? journalMonths(entries) : `<div class="journal-entries">${entries.map(journalEntry).join("")}</div>`;
  $("#journal-list").hidden = entries.length === 0;
  const none = journal.entries.length === 0;
  $("#journal-empty").hidden = entries.length !== 0;
  $("#journal-empty h3").textContent = none ? "아직 마신 기록이 없어요." : "조건에 맞는 기록이 없습니다.";
  $("#journal-reset").hidden = none;
}

function updateJournalStats() {
  const all = journal.entries;
  const dated = all.map((entry) => entry.date).filter(Boolean).sort();
  const rated = all.filter((entry) => journalRating(entry) != null);
  const year = String(new Date().getFullYear());
  $("#jstat-bottles").textContent = entryCount(all);
  $("#jstat-bottles-note").textContent = dated.length ? `${dated[0].slice(0, 7).replace("-", ".")}부터 ${outingCount(all)}번의 자리` : "";
  $("#jstat-average").textContent = rated.length ? average(rated.map(journalRating)).toFixed(2) : "-";
  $("#jstat-average-note").textContent = `별점 ${rated.length}개 기준`;
  $("#jstat-year-label").textContent = `${year}년에 마신`;
  $("#jstat-year").textContent = entryCount(all.filter((entry) => String(entry.date).startsWith(year)));
  const best = [...rated].sort((a, b) => journalRating(b) - journalRating(a) || compareValues(a.date, b.date, -1))[0];
  $("#jstat-best").textContent = best ? best.name : "-";
  $("#jstat-best-note").textContent = best ? `★ ${ratingText(journalRating(best))} · ${journalDate(best.date)}` : "";
}

function journalYears() {
  return [...new Set(journal.entries.map((entry) => entry.date?.slice(0, 4)).filter(Boolean))].sort().reverse();
}

function populateJournalFilters() {
  $("#journal-years").innerHTML = `<button type="button" data-year="" aria-pressed="true">전체</button>${journalYears().map((y) => `<button type="button" data-year="${y}" aria-pressed="false">${y}</button>`).join("")}`;
  const types = insights.sortTypes([...new Set(journal.entries.flatMap((entry) => entry.types))]);
  $("#journal-type").innerHTML = `<option value="">모든 ${insights.typeName}</option>${types.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(insights.typeLabel(t))}</option>`).join("")}`;
}

function updateJournalControls() {
  $$("#journal-years [data-year]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.year === journal.year));
  $("#journal-reviewed").setAttribute("aria-pressed", journal.reviewed);
}

$("#journal-search").addEventListener("input", (e) => { journal.search = e.target.value; renderJournal(); });
$("#journal-years").addEventListener("click", (e) => {
  const b = e.target.closest("[data-year]");
  if (!b) return;
  journal.year = b.dataset.year;
  updateJournalControls();
  renderJournal();
});
$("#journal-reviewed").addEventListener("click", () => { journal.reviewed = !journal.reviewed; updateJournalControls(); renderJournal(); });
$("#journal-type").addEventListener("change", (e) => { journal.type = e.target.value; renderJournal(); });
$("#journal-sort").addEventListener("change", (e) => { journal.sort = e.target.value; renderJournal(); });
$("#journal-reset").addEventListener("click", () => {
  Object.assign(journal, { search: "", year: "", type: "", reviewed: false });
  $("#journal-search").value = "";
  $("#journal-type").value = "";
  updateJournalControls();
  renderJournal();
});
// Open the detail view, unless the click ended a text selection.
$("#journal-list").addEventListener("click", (e) => {
  const entry = e.target.closest("[data-journal-id]");
  if (!entry || (!e.target.closest("button") && String(getSelection()))) return;
  openDetail(entry.dataset.journalId);
});
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !$("#journal-panel").hidden) $("#journal-search").focus();
});

// The data can arrive before or after this script runs.
function whenLoaded(start) {
  if (state.loaded) start();
  else document.addEventListener("collection:loaded", start);
}

whenLoaded(() => {
  buildJournal();
  populateJournalFilters();
  updateJournalStats();
  renderJournal();
});
