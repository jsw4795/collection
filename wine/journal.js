"use strict";

// "마신 기록" tab: every consumption is one entry, read like a diary.
// Uses state and the helpers defined in app.js.
const journal = { entries: [], search: "", year: "", type: "", reviewed: false, sort: "date-desc" };
const journalWeekdays = ["일", "월", "화", "수", "목", "금", "토"];

const journalRating = (entry) => entry.c.review?.rating ?? null;
const ratingText = (rating) => Number.isInteger(rating) ? rating.toFixed(1) : String(rating);
const bottleCount = (entries) => entries.reduce((n, entry) => n + entry.c.quantity, 0);

function journalDate(date) {
  if (!date) return "날짜 모름";
  const [y, m, d] = date.split("-").map(Number);
  return `${date.replaceAll("-", ".")} (${journalWeekdays[new Date(y, m - 1, d).getDay()]})`;
}

function buildJournal() {
  journal.entries = state.wines.flatMap((w) => w.consumptions.map((c) => ({
    wine: w,
    c,
    haystack: [w.wine.name.ko, w.wine.name.en, w.wine.winery, c.place, c.note, c.review?.title, c.review?.content]
      .filter(Boolean).join(" ").toLocaleLowerCase("ko"),
  })));
}

function journalMatches(entry) {
  const q = journal.search.trim().toLocaleLowerCase("ko");
  return (!q || entry.haystack.includes(q))
    && (!journal.year || String(entry.c.date).startsWith(journal.year))
    && (!journal.type || wineTypes(entry.wine.wine).includes(journal.type))
    && (!journal.reviewed || entry.c.review != null);
}

function journalSorted(entries) {
  const byDate = (a, b) => nullable(a.c.date, b.c.date, -1);
  const sorts = {
    "date-desc": byDate,
    "date-asc": (a, b) => nullable(a.c.date, b.c.date),
    "rating-desc": (a, b) => nullable(journalRating(a), journalRating(b), -1) || byDate(a, b),
    "rating-asc": (a, b) => nullable(journalRating(a), journalRating(b)) || byDate(a, b),
  };
  return [...entries].sort(sorts[journal.sort] ?? byDate);
}

function journalEntry({ wine: w, c }) {
  const x = w.wine, r = c.review;
  const sub = [x.winery, vintageLabel(x), typeText(x)].filter(Boolean).join(" · ");
  return `<article class="journal-entry" data-journal-id="${escapeHtml(w.id)}">
    <div class="journal-thumb">${imageMarkup(w)}</div>
    <div class="journal-body">
      <div class="journal-meta"><time>${journalDate(c.date)}</time>${c.place ? `<span>${escapeHtml(c.place)}</span>` : ""}${c.quantity > 1 ? `<span>${c.quantity}병</span>` : ""}${r?.rating != null ? `<strong class="journal-rating">★ ${ratingText(r.rating)}</strong>` : ""}</div>
      <h3><button class="journal-wine" type="button">${escapeHtml(x.name.ko || x.name.en)}</button></h3>
      ${sub ? `<p class="journal-sub">${escapeHtml(sub)}</p>` : ""}
      ${r?.title ? `<p class="journal-title">${escapeHtml(r.title)}</p>` : ""}
      ${r?.content ? `<p class="journal-content">${escapeHtml(r.content)}</p>` : ""}
      ${c.note ? `<p class="journal-note"><span>메모</span>${escapeHtml(c.note)}</p>` : ""}
    </div>
  </article>`;
}

function journalMonths(entries) {
  const months = new Map();
  entries.forEach((entry) => {
    const key = entry.c.date ? entry.c.date.slice(0, 7) : "";
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(entry);
  });
  return [...months].map(([key, items]) => {
    const [year, month] = key.split("-");
    const label = key ? `<small>${year}년</small><strong>${Number(month)}월</strong>` : "<strong>날짜 모름</strong>";
    return `<section class="journal-month"><header>${label}<span>${bottleCount(items)}병</span></header><div class="journal-entries">${items.map(journalEntry).join("")}</div></section>`;
  }).join("");
}

function renderJournal() {
  const entries = journalSorted(journal.entries.filter(journalMatches));
  const byMonth = journal.sort.startsWith("date");
  $("#journal-count").textContent = `${entries.length}건`;
  $("#journal-list").innerHTML = byMonth ? journalMonths(entries) : `<div class="journal-entries">${entries.map(journalEntry).join("")}</div>`;
  $("#journal-list").hidden = entries.length === 0;
  const none = journal.entries.length === 0;
  $("#journal-empty").hidden = state.wines.length === 0 || entries.length !== 0;
  $("#journal-empty h3").textContent = none ? "아직 마신 기록이 없어요." : "조건에 맞는 기록이 없습니다.";
  $("#journal-reset").hidden = none;
}

function updateJournalStats() {
  const all = journal.entries;
  const dated = all.map((entry) => entry.c.date).filter(Boolean).sort();
  const rated = all.filter((entry) => journalRating(entry) != null);
  const year = String(new Date().getFullYear());
  $("#jstat-bottles").textContent = bottleCount(all);
  $("#jstat-bottles-note").textContent = dated.length ? `${dated[0].slice(0, 7).replace("-", ".")}부터 ${all.length}번의 기록` : "";
  $("#jstat-average").textContent = rated.length ? (rated.reduce((n, entry) => n + journalRating(entry), 0) / rated.length).toFixed(2) : "-";
  $("#jstat-average-note").textContent = `별점 ${rated.length}개 기준`;
  $("#jstat-year-label").textContent = `${year}년에 마신`;
  $("#jstat-year").textContent = bottleCount(all.filter((entry) => String(entry.c.date).startsWith(year)));
  const best = [...rated].sort((a, b) => journalRating(b) - journalRating(a) || nullable(a.c.date, b.c.date, -1))[0];
  $("#jstat-best").textContent = best ? best.wine.wine.name.ko || best.wine.wine.name.en : "-";
  $("#jstat-best-note").textContent = best ? `★ ${ratingText(journalRating(best))} · ${journalDate(best.c.date)}` : "";
}

function populateJournalFilters() {
  const years = [...new Set(journal.entries.map((entry) => entry.c.date?.slice(0, 4)).filter(Boolean))].sort().reverse();
  $("#journal-years").innerHTML = `<button type="button" data-year="" aria-pressed="true">전체</button>${years.map((y) => `<button type="button" data-year="${y}" aria-pressed="false">${y}</button>`).join("")}`;
  const types = [...new Set(journal.entries.flatMap((entry) => wineTypes(entry.wine.wine)))]
    .sort((a, b) => quickFilterOrder.indexOf(a) - quickFilterOrder.indexOf(b));
  $("#journal-type").innerHTML = `<option value="">모든 타입</option>${types.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(quickFilterLabels[t] ?? t)}</option>`).join("")}`;
}

function updateJournalControls() {
  $$("[data-year]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.year === journal.year));
  $("#journal-reviewed").setAttribute("aria-pressed", journal.reviewed);
}

function setTab(tab) {
  const isJournal = tab === "journal";
  $$("[data-tab]").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab));
  $("#collection-panel").hidden = $("#collection-stats").hidden = $("#collection-meta").hidden = isJournal;
  $("#journal-panel").hidden = $("#journal-stats").hidden = $("#journal-count").hidden = !isJournal;
  history.replaceState(history.state, "", isJournal ? "#journal" : location.pathname + location.search);
}

$$("[data-tab]").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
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
// Open the wine's detail view, unless the click ended a text selection.
$("#journal-list").addEventListener("click", (e) => {
  const entry = e.target.closest("[data-journal-id]");
  if (!entry || (!e.target.closest("button") && String(getSelection()))) return;
  openDetail(entry.dataset.journalId);
});
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !$("#journal-panel").hidden) $("#journal-search").focus();
});
document.addEventListener("wines:loaded", () => {
  buildJournal();
  populateJournalFilters();
  updateJournalStats();
  renderJournal();
});
window.addEventListener("hashchange", () => setTab(location.hash === "#journal" ? "journal" : "collection"));
if (location.hash === "#journal") setTab("journal");
