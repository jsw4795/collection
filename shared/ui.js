"use strict";

// Pieces of the cards and the detail view that both collections share, so the
// two pages look and work the same. Uses labels.js and, when called, app.js.

const kindDot = (kinds) => [kinds].flat().filter(Boolean).map((kind) => `<i class="kind-dot" data-kind="${escapeHtml(kind)}"></i>`).join("");
const scoreText = (rating) => Number.isInteger(rating) ? rating.toFixed(1) : String(Math.round(rating * 100) / 100);
const scoreBadge = (rating) => rating == null ? "" : `<span class="score">★ ${scoreText(rating)}</span>`;
const scoreStars = (rating) => `<span class="score-stars" style="--fill:${rating / 5 * 100}%" aria-hidden="true">★★★★★</span>`;
const shortDate = (date) => date ? date.replaceAll("-", ".") : "날짜 모름";
const weekdayOf = (date) => date ? `${["일", "월", "화", "수", "목", "금", "토"][new Date(`${date}T00:00`).getDay()]}요일` : "";

/* Drinking window: the shaded part is the recommended time, the mark is today. */
function windowTrack({ start, end, status }) {
  const now = Date.now(), from = Date.parse(start), to = Date.parse(end);
  const low = Math.min(from, now), span = Math.max(to, now) - low || 1;
  const at = (time) => (time - low) / span * 100;
  return `<span class="window-track ${status}" aria-hidden="true"><i style="left:${at(from)}%;width:${at(to) - at(from)}%"></i><b style="left:${at(now)}%"><em>지금</em></b><u style="left:${at(from)}%">${shortDate(start).slice(0, 7)}</u><u style="left:${at(to)}%">${shortDate(end).slice(0, 7)}</u></span>`;
}

function windowPanel(drink) {
  const headline = { late: "권장 시기가 지났어요", soon: "1년 안에 마시면 좋아요", fine: "천천히 마셔도 돼요" }[drink.status];
  return `<section class="status-panel ${drink.status}"><p><strong>${drink.early ? "아직 기다리면 좋아요" : headline}</strong><span>${escapeHtml(drink.badge)}</span></p>${windowTrack(drink)}</section>`;
}

function levelPanel(percent, headline, note) {
  return `<section class="status-panel level"><p><strong>${escapeHtml(headline)}</strong><span>${escapeHtml(note)}</span></p><span class="level-track" role="img" aria-label="남은 양 ${percent}%"><i style="width:${percent}%"></i></span></section>`;
}

/* A headline number of the detail view. */
const keyNumber = ({ label, value, unit = "", note = "", extra = "", small = false }) => `<div class="key-number"><span>${escapeHtml(label)}</span><strong${small ? ' class="small"' : ""}>${escapeHtml(value)}${unit ? `<small>${escapeHtml(unit)}</small>` : ""}</strong>${extra}${note ? `<em>${escapeHtml(note)}</em>` : ""}</div>`;

/* A product fact with a small picture of its size or kind. */
// `size` is "wide" for two columns or "full" for a row of its own.
const factTile = ({ label, value, visual = "", note = "", size = "" }) => `<div class="fact-tile ${size}"><span>${escapeHtml(label)}</span>${value ? `<strong>${escapeHtml(value)}</strong>` : ""}${visual}${note ? `<em>${escapeHtml(note)}</em>` : ""}</div>`;
const steps = (level, count = 5) => `<span class="steps" aria-hidden="true">${Array.from({ length: count }, (_, i) => `<i${i < level ? ' class="on"' : ""}></i>`).join("")}</span>`;
const meter = (value, low, high) => `<span class="meter" aria-hidden="true"><i style="width:${Math.max(4, Math.min(100, (value - low) / (high - low) * 100))}%"></i></span>`;
const pills = (items, iconOf = null) => `<span class="pills">${items.map((item) => `<span>${iconOf ? `<i>${iconOf(item)}</i>` : ""}${escapeHtml(item)}</span>`).join("")}</span>`;
const originText = (country, region) => `<span class="flag">${flag(country)}</span>${escapeHtml([ko(country), region ? ko(region) : null].filter(Boolean).join(" "))}`;

/* Ratings of one product over time. */
function ratingTrail(entries) {
  const rated = entries.filter((entry) => entry.date && entry.review?.rating != null).sort((a, b) => a.date.localeCompare(b.date));
  if (rated.length < 3) return "";
  const ratings = rated.map((entry) => entry.review.rating);
  const middle = (Math.max(...ratings) + Math.min(...ratings)) / 2, reach = Math.max(0.6, (Math.max(...ratings) - Math.min(...ratings)) / 2 + 0.2);
  const x = (i) => 4 + i / (rated.length - 1) * 92, y = (rating) => 50 - (rating - middle) / reach * 50;
  return `<div class="rating-trail" role="img" aria-label="별점 변화: ${rated.map((entry) => `${shortDate(entry.date)} ${entry.review.rating}점`).join(", ")}"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${rated.map((entry, i) => `${x(i)},${y(entry.review.rating)}`).join(" ")}"/></svg>
    <div>${rated.map((entry, i) => `<i style="left:${x(i)}%;top:${y(entry.review.rating)}%"><b>${scoreText(entry.review.rating)}</b></i>`).join("")}</div><p>${rated.map((entry, i) => `<span style="left:${x(i)}%">${entry.date.slice(2, 7).replace("-", ".")}</span>`).join("")}</p></div>`;
}

/* Drinking history, newest first; older ones fold away. */
function drinkingLog(entries, unit) {
  if (!entries.length) return `<p class="log-empty">아직 마신 기록이 없어요.</p>`;
  const item = ({ date, place, quantity = 1, note, review }) => `<article class="log-item">
    <div class="log-when"><strong>${shortDate(date)}</strong><span>${weekdayOf(date)}</span></div>
    <div class="log-body"><p class="log-head">${scoreBadge(review?.rating)}${place ? `<span class="log-place">${escapeHtml(place)}</span>` : ""}${quantity > 1 ? `<span>${quantity}${unit}</span>` : ""}</p>
    ${review?.title ? `<h4>${escapeHtml(review.title)}</h4>` : ""}${review?.content ? `<p>${escapeHtml(review.content)}</p>` : ""}${note ? `<p class="log-note">${escapeHtml(note)}</p>` : ""}</div></article>`;
  const sorted = [...entries].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const shown = sorted.length > 4 ? sorted.slice(0, 3) : sorted, folded = sorted.slice(shown.length);
  return `${ratingTrail(entries)}${shown.map(item).join("")}${folded.length ? `<details class="log-more"><summary>지난 기록 ${folded.length}개 더 보기</summary>${folded.map(item).join("")}</details>` : ""}`;
}

const detailRows = (rows) => rows.filter(([, value]) => value !== null && value !== undefined && value !== "" && value !== "-")
  .map(([label, value, raw]) => `<div><dt>${escapeHtml(label)}</dt><dd>${raw ? value : escapeHtml(value)}</dd></div>`).join("");

/* The whole detail view. Both pages fill the same slots. */
function showDetail({ image, chips, name, subname, origin, numbers, status, facts, log, purchase, more }) {
  $("#detail-content").innerHTML = `
    <div class="d-hero"><div class="d-image">${image}</div>
      <div class="d-title"><div class="d-chips">${chips}</div><h2 id="detail-title">${escapeHtml(name)}</h2>${subname ? `<p class="d-subname">${escapeHtml(subname)}</p>` : ""}<p class="d-origin">${origin}</p></div>
      <div class="d-side"><div class="d-numbers">${numbers.filter(Boolean).map(keyNumber).join("")}</div>${status}</div></div>
    ${facts.some(Boolean) ? `<div class="d-facts">${facts.filter(Boolean).map(factTile).join("")}</div>` : ""}
    <div class="d-columns"><section><h3>마신 기록</h3>${log}</section><section><h3>구매</h3>${purchase}</section></div>
    <details class="d-more"><summary>자세한 정보</summary><dl>${more}</dl></details>`;
  $("#detail-dialog").showModal();
  $("#detail-dialog").scrollTop = 0;
  history.pushState({ detail: true }, "");
}
