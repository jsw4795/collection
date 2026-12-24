"use strict";

// Detail view of one wine: my rating, stock, price, and drinking window first,
// then the facts as tiles, my history, and the rest folded away.
// Uses app.js, insights.js, and shared/ui.js.

const priceText = (amount) => amount == null ? "가격 모름" : amount === 0 ? "무료" : money(amount);
const strengthNote = (alcohol) => alcohol < 9 ? "약한 편" : alcohol < 13 ? "보통" : alcohol < 15 ? "조금 센 편" : "센 편";

function purchaseLog(purchases) {
  return [...purchases].sort((a, b) => nullable(a.date, b.date, -1)).map((p) => `<article class="buy-item"><div><strong>${escapeHtml(text(p.store))}</strong><span>${shortDate(p.date)}</span>${p.note ? `<p>${escapeHtml(p.note)}</p>` : ""}</div><div><strong>${priceText(p.price.amount)}</strong><span>${p.quantity}병</span></div></article>`).join("");
}

function openDetail(id) {
  const w = state.wines.find((wine) => wine.id === id);
  if (!w) return;
  const x = w.wine, left = inventory(w), ratings = wineRatings(w), price = averagePrice(w), vivino = x.vivino ?? {};
  const usual = x.bottle?.volumeMl === 750 ? vivino.averagePrice : null;
  const saved = price && usual ? Math.round((1 - price / usual) * 100) : null;
  const drunk = w.consumptions.reduce((n, c) => n + c.quantity, 0);
  const sweetness = sweetnessScale[x.sweetness], vintage = vintageLabel(x), size = specialBottleSize(x);
  const grapes = x.grapes.map(ko);
  showDetail({
    image: imageMarkup(w),
    chips: `<span class="chip">${kindDot(wineTypes(x))}${escapeHtml(typeText(x))}</span>${vintage ? `<span class="chip">${escapeHtml(vintage)}</span>` : ""}${size ? `<span class="chip">${escapeHtml(size)}</span>` : ""}${x.classification && x.classification !== "Vintage" ? `<span class="chip">${escapeHtml(ko(x.classification))}</span>` : ""}`,
    name: wineName(w),
    subname: x.name.ko ? x.name.en : null,
    origin: originText(x.country, x.region),
    numbers: [
      { label: "내 별점", value: ratings.length ? scoreText(average(ratings)) : "-", extra: ratings.length ? scoreStars(average(ratings)) : "", note: ratings.length > 1 ? `별점 ${ratings.length}개 평균` : ratings.length ? "" : drunk ? "별점 없음" : "아직 안 마심" },
      { label: "보유", value: left, unit: "병", note: drunk ? `${drunk}병 마심` : "" },
      { label: w.purchases.length > 1 ? "평균 구매가" : "구매가", value: price ? money(price) : priceText(latestPurchase(w)?.price.amount), small: true, note: saved === null ? "" : Math.abs(saved) < 3 ? "Vivino 평균과 비슷" : `Vivino보다 ${Math.abs(saved)}% ${saved > 0 ? "싸게" : "비싸게"}` },
      vivino.rating != null && { label: "Vivino", value: scoreText(vivino.rating), extra: scoreStars(vivino.rating), note: ratings.length ? gapText(average(ratings) - vivino.rating) : "" },
    ],
    status: left > 0 ? windowPanel(drinkStatus(w)) : "",
    facts: [
      x.alcohol != null && { label: "도수", value: `${x.alcohol}%`, visual: meter(x.alcohol, 4, 20), note: strengthNote(x.alcohol) },
      sweetness && { label: "당도", value: sweetness[1], visual: steps(sweetness[0]), note: x.sweetness },
      x.servingTemperature && { label: "마시는 온도", value: x.servingTemperature, visual: meter(parseInt(x.servingTemperature, 10), 0, 20), note: parseInt(x.servingTemperature, 10) <= 8 ? "차갑게" : parseInt(x.servingTemperature, 10) <= 13 ? "시원하게" : "살짝 서늘하게" },
      grapes.length > 0 && { label: "품종", visual: pills(grapes) },
      x.foodPairing.length > 0 && { label: "어울리는 음식", visual: pills(x.foodPairing, foodIcon), size: "full" },
    ],
    log: drinkingLog(w.consumptions, "병"),
    purchase: purchaseLog(w.purchases),
    more: detailRows([
      ["생산자", x.winery], ["등급", [x.appellation, x.classification ? ko(x.classification) : null].filter(Boolean).join(" · ")], ["빈티지", vintage === "NV" ? "논빈티지 (여러 해를 섞음)" : vintage],
      ["병 크기", x.bottle?.volumeMl ? `${x.bottle.volumeMl}ml` : null], ["만드는 방식", x.productionMethod], ["숙성", x.aging],
      ["Vivino", vivino.url ? `<a href="${escapeHtml(vivino.url)}" target="_blank" rel="noopener noreferrer">${vivino.ratingCount ? `${vivino.ratingCount.toLocaleString("ko-KR")}명 평가 보기` : "페이지 보기"} ↗</a>` : null, true],
    ]),
  });
}

const gapText = (gap) => Math.abs(gap) < 0.05 ? "나와 같음" : `나는 ${Math.abs(gap).toFixed(1)}점 ${gap > 0 ? "높게" : "낮게"}`;
