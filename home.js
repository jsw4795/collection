"use strict";

// Shows how many bottles each collection currently holds. The cards work without it.
async function showStock(url, elementId, summarize) {
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return;
    const records = await response.json();
    if (!Array.isArray(records)) return;
    const element = document.getElementById(elementId);
    element.innerHTML = summarize(records);
    element.hidden = false;
  } catch {
    // Leave the card without numbers.
  }
}

const sum = (items, value) => items.reduce((total, item) => total + value(item), 0);

showStock("whisky/data/whiskies.json", "whisky-stat", (bottles) => {
  const owned = bottles.filter((bottle) => ["sealed", "opened"].includes(bottle.bottle?.status)).length;
  return `<strong>${owned}</strong>병 보유`;
});

showStock("wine/data/wines.json", "wine-stat", (wines) => {
  const stock = wines.map((wine) => sum(wine.purchases ?? [], (p) => p.quantity) - sum(wine.consumptions ?? [], (c) => c.quantity));
  return `<strong>${sum(stock, (n) => n)}</strong>병 보유 · ${stock.filter((n) => n > 0).length}종`;
});
