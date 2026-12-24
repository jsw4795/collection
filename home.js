"use strict";

// Fills each card with what the collection holds now. The links work without it.
const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);
const escapeHtml = (value) => String(value).replace(/[&<>'"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[c]);

/* parts: [{ label, count, color }], shown as one bar with its legend. */
function summary({ owned, parts, bottles, folder, last }) {
  const total = sum(parts, (part) => part.count) || 1, shown = parts.filter((part) => part.count);
  return `<p class="owned"><strong>${owned}</strong>병 보유</p>
    <div class="bottles" aria-hidden="true">${bottles.map((image) => `<img src="${folder}${escapeHtml(image)}" alt="" loading="lazy">`).join("")}</div>
    <div class="parts" aria-hidden="true">${shown.map((part) => `<i style="flex-grow:${part.count / total};background:${part.color}"></i>`).join("")}</div>
    <p class="legend">${shown.map((part) => `<span><i style="background:${part.color}"></i>${part.label} ${part.count}</span>`).join("")}</p>
    ${last ? `<p class="last">최근에 마신 <b>${escapeHtml(last.name)}</b><span>${last.date.replaceAll("-", ".")}${last.rating != null ? ` · ★ ${last.rating}` : ""}</span></p>` : ""}`;
}

async function show(folder, file, elementId, summarize) {
  try {
    const response = await fetch(`${folder}/data/${file}`, { cache: "no-store" });
    if (!response.ok) return;
    const records = await response.json();
    if (Array.isArray(records)) document.getElementById(elementId).innerHTML = summary({ folder, ...summarize(records) });
  } catch {
    // Leave the card with its title and links.
  }
}

const latest = (entries) => entries.filter((entry) => entry.date).sort((a, b) => b.date.localeCompare(a.date))[0];

show("whisky", "whiskies.json", "whisky-summary", (items) => {
  const count = (status) => items.filter((item) => item.bottle.status === status).length;
  const open = items.filter((item) => item.bottle.status === "opened"), sealed = items.filter((item) => item.bottle.status === "sealed");
  return {
    owned: open.length + sealed.length,
    parts: [{ label: "개봉", count: count("opened"), color: "#e08a1e" }, { label: "미개봉", count: count("sealed"), color: "#2f8f5b" }],
    bottles: [...open, ...sealed].filter((item) => item.whisky.volumeMl >= 500 && item.whisky.image).slice(0, 5).map((item) => item.whisky.image),
    last: latest(items.flatMap((item) => item.tastings.map((t) => ({ name: item.whisky.nameKo || item.whisky.name, date: t.date, rating: t.review?.rating })))),
  };
});

show("wine", "wines.json", "wine-summary", (items) => {
  const stock = (item) => sum(item.purchases, (p) => p.quantity) - sum(item.consumptions, (c) => c.quantity);
  const owned = items.filter((item) => stock(item) > 0);
  // A sparkling rosé counts as rosé here, so that the parts add up to the total.
  const kind = (item) => { const types = [item.wine.type].flat(); return types.includes("rose") ? "rose" : types[0]; };
  const kinds = [["스파클링", "#d3a02c", ["sparkling"]], ["화이트", "#e3dc8c", ["white"]], ["레드", "#8a2433", ["red"]], ["로제", "#ec94a0", ["rose"]], ["그 밖", "#b9b9b3", ["orange", "dessert", "fortified", "other"]]];
  const newest = (item) => item.purchases.map((p) => p.date).sort().at(-1);
  return {
    owned: sum(owned, stock),
    parts: kinds.map(([label, color, types]) => ({ label, color, count: sum(owned.filter((item) => types.includes(kind(item))), stock) })),
    bottles: [...owned].sort((a, b) => newest(b).localeCompare(newest(a))).slice(0, 5).map((item) => item.wine.image).filter(Boolean),
    last: latest(items.flatMap((item) => item.consumptions.map((c) => ({ name: item.wine.name.ko || item.wine.name.en, date: c.date, rating: c.review?.rating })))),
  };
});
