"use strict";

const state = {
  whiskies: [],
  search: "",
  sort: "name",
  filters: {},
  view: "grid",
  loaded: false,
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const labels = {
  status: { sealed: "미개봉", opened: "개봉", finished: "완병", sold: "판매", gifted: "선물" },
  purchaseType: { normal: "일반 구매", tax_free: "Tax Free", duty_free: "Duty Free" },
};

function text(value, fallback = "-") {
  return value === null || value === undefined || value === "" ? fallback : String(value);
}

function escapeHtml(value) {
  return text(value, "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]);
}

function assetUrl(path) {
  if (!path) return null;
  const relativePath = String(path).replace(/^\/+/, "");
  return new URL(relativePath, document.baseURI).href;
}

function krwValue(item) {
  return item.purchase?.price?.paidKrw ?? item.purchase?.price?.convertedKrw ?? null;
}

// The latest rated tasting, or the rating given to the bottle as a whole.
function ratingValue(item) {
  const rated = (item.tastings ?? []).filter((t) => t.review?.rating != null).sort((a, b) => compareNullable(a.date, b.date, -1));
  return rated[0]?.review.rating ?? item.personal?.rating ?? null;
}

function formatKrw(value) {
  return value === null || value === undefined ? "-" : new Intl.NumberFormat("ko-KR", { style: "currency", currency: "KRW", maximumFractionDigits: 0 }).format(value);
}

function formatMoney(amount, currency) {
  if (amount === null || amount === undefined || !currency) return "-";
  try {
    return new Intl.NumberFormat("ko-KR", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${Number(amount).toLocaleString("ko-KR")} ${currency}`;
  }
}

function imageMarkup(item, className = "") {
  const name = item.whisky?.nameKo || item.whisky?.name || "위스키";
  const url = assetUrl(item.whisky?.image);
  if (!url) return `<div class="empty-bottle card-placeholder ${className}" aria-label="이미지 없음"><span></span></div>`;
  return `<img class="${className}" src="${escapeHtml(url)}" alt="${escapeHtml(name)} 병" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><div class="empty-bottle card-placeholder" hidden aria-label="이미지 없음"><span></span></div>`;
}

function labelImageUrl(item) {
  const imagePath = item.whisky?.image;
  if (!imagePath) return null;
  const filename = String(imagePath).split("/").pop();
  return filename ? assetUrl(`images/labels/${filename}`) : null;
}

function listImageMarkup(item) {
  const name = item.whisky?.nameKo || item.whisky?.name || "위스키";
  const bottleUrl = assetUrl(item.whisky?.image);
  const labelUrl = labelImageUrl(item);
  if (!bottleUrl) return `<div class="empty-bottle card-placeholder" aria-label="이미지 없음"><span></span></div>`;
  return `<img class="list-whisky-image" src="${escapeHtml(labelUrl ?? bottleUrl)}" data-fallback="${escapeHtml(bottleUrl)}" alt="${escapeHtml(name)} 라벨" loading="lazy" onerror="if(this.dataset.fallback){this.classList.add('is-fallback');this.src=this.dataset.fallback;this.dataset.fallback='';}else{this.hidden=true;this.nextElementSibling.hidden=false}"><div class="empty-bottle card-placeholder" hidden aria-label="이미지 없음"><span></span></div>`;
}

function updateStats() {
  const current = state.whiskies.filter((item) => ["sealed", "opened"].includes(item.bottle?.status));
  const total = state.whiskies.reduce((sum, item) => sum + (krwValue(item) ?? 0), 0);
  $("#stat-owned").textContent = current.length.toLocaleString("ko-KR");
  $("#stat-sealed").textContent = state.whiskies.filter((item) => item.bottle?.status === "sealed").length.toLocaleString("ko-KR");
  $("#stat-opened").textContent = state.whiskies.filter((item) => item.bottle?.status === "opened").length.toLocaleString("ko-KR");
  $("#stat-total").textContent = formatKrw(total);
  $("#stat-owned-value").textContent = `보유 중인 병 ${formatKrw(current.reduce((sum, item) => sum + (krwValue(item) ?? 0), 0))}`;
}

function uniqueValues(path) {
  return [...new Set(state.whiskies.map((item) => path(item)).filter((value) => value !== null && value !== undefined && value !== ""))].sort((a, b) => String(a).localeCompare(String(b), "ko"));
}

function populateFilters() {
  const configs = {
    country: (item) => item.whisky?.country,
    region: (item) => item.whisky?.region,
    category: (item) => item.whisky?.category,
    purchaseCountry: (item) => item.purchase?.place?.country,
  };
  Object.entries(configs).forEach(([key, getter]) => {
    const select = $(`[data-filter="${key}"]`);
    uniqueValues(getter).forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = key === "country" || key === "purchaseCountry" ? flagged(value) : ko(value);
      select.append(option);
    });
  });
}

// Status chips with the number of bottles in each.
function populateStatusChips() {
  const count = (status) => state.whiskies.filter((item) => !status || item.bottle?.status === status).length;
  $("#status-chips").innerHTML = ["", ...Object.keys(labels.status).filter(count)].map((status) => `<button type="button" data-status="${status}" aria-pressed="${status === ""}">${status ? `<i class="status-dot ${status}"></i>` : ""}${status ? labels.status[status] : "전체"} <small>${count(status)}</small></button>`).join("");
}

function setStatus(status) {
  state.filters.status = status;
  $$("#status-chips [data-status]").forEach((chip) => chip.setAttribute("aria-pressed", String(chip.dataset.status === status)));
}

function matches(item) {
  const query = state.search.trim().toLocaleLowerCase("ko");
  const searchable = [item.whisky?.nameKo, item.whisky?.name, item.whisky?.distillery].filter(Boolean).join(" ").toLocaleLowerCase("ko");
  if (query && !searchable.includes(query)) return false;
  const f = state.filters;
  if (f.country && item.whisky?.country !== f.country) return false;
  if (f.region && item.whisky?.region !== f.region) return false;
  if (f.category && item.whisky?.category !== f.category) return false;
  if (f.status && item.bottle?.status !== f.status) return false;
  if (f.purchaseCountry && item.purchase?.place?.country !== f.purchaseCountry) return false;
  if (f.purchaseType && (item.purchase?.purchaseType ?? "unknown") !== f.purchaseType) return false;
  if (f.peated && String(item.whisky?.peated ?? "unknown") !== f.peated) return false;
  return true;
}

function compareNullable(a, b, direction = 1) {
  const aMissing = a === null || a === undefined || a === "";
  const bMissing = b === null || b === undefined || b === "";
  if (aMissing && bMissing) return 0;
  if (aMissing) return 1;
  if (bMissing) return -1;
  return (a > b ? 1 : a < b ? -1 : 0) * direction;
}

function sortItems(items) {
  const sorters = {
    name: (a, b) => text(a.whisky?.nameKo || a.whisky?.name, "").localeCompare(text(b.whisky?.nameKo || b.whisky?.name, ""), "ko"),
    "purchase-desc": (a, b) => compareNullable(a.purchase?.date, b.purchase?.date, -1),
    "purchase-asc": (a, b) => compareNullable(a.purchase?.date, b.purchase?.date, 1),
    "price-desc": (a, b) => compareNullable(krwValue(a), krwValue(b), -1),
    "price-asc": (a, b) => compareNullable(krwValue(a), krwValue(b), 1),
    "abv-desc": (a, b) => compareNullable(a.whisky?.abv, b.whisky?.abv, -1),
    "abv-asc": (a, b) => compareNullable(a.whisky?.abv, b.whisky?.abv, 1),
    "rating-desc": (a, b) => compareNullable(ratingValue(a), ratingValue(b), -1),
  };
  return [...items].sort(sorters[state.sort] ?? sorters.name);
}

// Which color dot a category gets.
function whiskyKind(category) {
  const kinds = [[/cognac/i, "cognac"], [/bourbon|tennessee|rye/i, "bourbon"], [/single malt/i, "malt"], [/blend/i, "blend"]];
  return kinds.find(([pattern]) => pattern.test(category ?? ""))?.[1] ?? "other";
}

const originLine = (whisky) => `<span class="flag">${flag(whisky.country)}</span>${escapeHtml(ko(whisky.region ?? whisky.country))}`;
const levelTrack = (item) => item.bottle?.status === "opened" && item.bottle.remainingPercent != null
  ? `<span class="card-level" role="img" aria-label="남은 양 ${item.bottle.remainingPercent}%"><i style="width:${item.bottle.remainingPercent}%"></i></span>` : "";
const priceTag = (item) => krwValue(item) == null ? "가격 모름" : formatKrw(krwValue(item));

function cardMarkup(item) {
  const whisky = item.whisky ?? {}, status = item.bottle?.status;
  const badges = [whisky.age != null ? `${whisky.age}년` : null, whisky.abv != null ? `${whisky.abv}%` : null, whisky.volumeMl != null ? `${whisky.volumeMl}ml` : null].filter(Boolean);
  return `
    <button class="whisky-card" type="button" data-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(whiskyName(item))} 상세 보기">
      <div class="card-image">
        ${imageMarkup(item)}
        <span class="card-type">${kindDot(whiskyKind(whisky.category))}${escapeHtml(ko(whisky.category) ?? "위스키")}</span>
        <span class="card-status${isOwned(item) ? "" : " empty"}"><i class="status-dot ${escapeHtml(status)}"></i>${escapeHtml(status === "opened" && item.bottle.remainingPercent != null ? `${item.bottle.remainingPercent}%` : labels.status[status] ?? "상태 모름")}</span>
        ${levelTrack(item)}
      </div>
      <div class="card-body">
        <p class="card-origin">${originLine(whisky)}</p>
        <h3 class="product-name">${escapeHtml(whiskyName(item))}</h3>
        <div class="wine-identifiers">${badges.map((badge) => `<span class="vintage-badge">${escapeHtml(badge)}</span>`).join("")}</div>
        <div class="card-footer"><strong>${priceTag(item)}</strong>${scoreBadge(ratingValue(item))}</div>
      </div>
    </button>`;
}

function listMarkup(item) {
  const whisky = item.whisky ?? {}, status = item.bottle?.status;
  return `
    <button class="whisky-list-item" type="button" data-id="${escapeHtml(item.id)}" aria-label="${escapeHtml(whiskyName(item))} 상세 보기">
      <div class="list-image">${listImageMarkup(item)}</div>
      <div class="list-main"><h3>${escapeHtml(whiskyName(item))}</h3><p>${originLine(whisky)} · ${escapeHtml([whisky.age != null ? `${whisky.age}년` : null, whisky.abv != null ? `${whisky.abv}%` : null, whisky.volumeMl != null ? `${whisky.volumeMl}ml` : null].filter(Boolean).join(" · "))}</p></div>
      <div class="list-kind">${kindDot(whiskyKind(whisky.category))}${escapeHtml(ko(whisky.category) ?? "위스키")}</div>
      <div class="list-stock"><i class="status-dot ${escapeHtml(status)}"></i>${escapeHtml(labels.status[status] ?? "상태 모름")}${levelTrack(item)}</div>
      <div class="list-end"><strong>${priceTag(item)}</strong>${scoreBadge(ratingValue(item))}</div>
    </button>`;
}

function updateViewControls() {
  $$('[data-view]').forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.view === state.view)));
  const collection = $("#card-grid");
  collection.classList.toggle("list-view", state.view === "list");
  collection.classList.toggle("card-grid", state.view === "grid");
}

function setView(view, persist = true) {
  state.view = view === "list" ? "list" : "grid";
  if (persist) {
    try { localStorage.setItem("collectionView", state.view); } catch { /* Storage may be unavailable. */ }
  }
  updateViewControls();
  render();
}

function render() {
  const items = sortItems(state.whiskies.filter(matches));
  $("#result-count").textContent = `${items.length.toLocaleString("ko-KR")}병`;
  $("#card-grid").innerHTML = items.map(state.view === "list" ? listMarkup : cardMarkup).join("");
  $("#empty-state").hidden = state.whiskies.length !== 0;
  $("#no-results").hidden = state.whiskies.length === 0 || items.length !== 0;
  $("#card-grid").hidden = items.length === 0;
  $$("#card-grid [data-id]").forEach((item) => item.addEventListener("click", () => openDetail(item.dataset.id)));
}

function resetControls() {
  state.search = "";
  state.filters = {};
  $("#search-input").value = "";
  $$('[data-filter]').forEach((select) => { select.value = ""; });
  setStatus("");
  updateFilterCount();
  render();
}

function updateFilterCount() {
  const count = Object.entries(state.filters).filter(([key, value]) => key !== "status" && value).length;
  $("#filter-count").textContent = count;
  $("#filter-count").hidden = count === 0;
}

function bindEvents() {
  $$('[data-view]').forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
  $("#search-input").addEventListener("input", (event) => { state.search = event.target.value; render(); });
  $("#sort-select").addEventListener("change", (event) => { state.sort = event.target.value; render(); });
  $("#filter-toggle").addEventListener("click", () => {
    const panel = $("#filter-panel");
    panel.hidden = !panel.hidden;
    $("#filter-toggle").setAttribute("aria-expanded", String(!panel.hidden));
  });
  $$('[data-filter]').forEach((select) => select.addEventListener("change", (event) => {
    state.filters[event.target.dataset.filter] = event.target.value;
    updateFilterCount();
    render();
  }));
  $("#status-chips").addEventListener("click", (event) => {
    const chip = event.target.closest("[data-status]");
    if (!chip) return;
    setStatus(chip.dataset.status);
    render();
  });
  $("#reset-filters").addEventListener("click", () => {
    state.filters = { status: state.filters.status };
    $$('[data-filter]').forEach((select) => { select.value = ""; });
    updateFilterCount();
    render();
  });
  $("#reset-search").addEventListener("click", resetControls);
  $("#dialog-close").addEventListener("click", () => $("#detail-dialog").close());
  $("#detail-dialog").addEventListener("click", (event) => {
    if (event.target === $("#detail-dialog")) $("#detail-dialog").close();
  });
  // The browser back button closes the detail view instead of leaving the page.
  if (history.state?.detail) history.replaceState(null, "");
  $("#detail-dialog").addEventListener("close", () => { if (history.state?.detail) history.back(); });
  window.addEventListener("popstate", () => { if ($("#detail-dialog").open) $("#detail-dialog").close(); });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      $("#search-input").focus();
    }
  });
}

function restoreView() {
  try { state.view = localStorage.getItem("collectionView") === "list" ? "list" : "grid"; } catch { state.view = "grid"; }
  updateViewControls();
}

async function loadCollection() {
  try {
    const response = await fetch(assetUrl("data/whiskies.json"), { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("The whisky data must be an array.");
    state.whiskies = data;
    state.loaded = true;
    updateStats();
    populateFilters();
    populateStatusChips();
    render();
    $("#as-of").textContent = `총 ${data.length.toLocaleString("ko-KR")}개의 기록`;
    document.dispatchEvent(new Event("collection:loaded"));
  } catch (error) {
    console.error("Failed to load whisky collection:", error);
    $("#error-state").hidden = false;
  } finally {
    $("#loading-state").hidden = true;
  }
}

restoreView();
bindEvents();
// The cards need the scripts that load after this one.
document.addEventListener("DOMContentLoaded", loadCollection);
