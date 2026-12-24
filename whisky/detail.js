"use strict";

// Detail view of one bottle: my rating, what is left, and price first, then the
// facts as tiles, my history, and the rest folded away.
// Uses app.js, insights.js, and shared/ui.js.

const strengthNote = (abv) => abv <= 43 ? "부드러운 편" : abv < 50 ? "보통" : abv < 57 ? "센 편" : "아주 센 편";

function bottlePanel(item) {
  const { status, remainingPercent: percent } = item.bottle, volume = item.whisky.volumeMl;
  if (!isOwned(item) || percent == null) return "";
  const glasses = volume ? `약 ${Math.round(volume * percent / 100 / DRAM_ML)}잔 남음` : "";
  return levelPanel(percent, status === "sealed" ? "아직 안 열었어요" : percent <= 50 ? `${percent}% 남았어요. 먼저 비우면 좋아요` : `${percent}% 남았어요`, glasses);
}

function openDetail(id) {
  const item = state.whiskies.find((entry) => entry.id === id);
  if (!item) return;
  const x = item.whisky, p = item.purchase, price = p.price ?? {}, b = item.bottle;
  const tastings = item.tastings ?? [], ratings = tastingRatings(item), rating = ratings.length ? average(ratings) : item.personal?.rating ?? null;
  const krw = krwValue(item), dram = per100ml(item) == null ? null : Math.round(per100ml(item) * DRAM_ML / 100);
  const foreign = price.currency && price.currency !== "KRW" ? formatMoney(price.amount, price.currency) : null;
  const tags = item.personal?.tags ?? [], memo = item.personal?.memo;
  showDetail({
    image: imageMarkup(item),
    chips: `<span class="chip">${kindDot(whiskyKind(x.category))}${escapeHtml(ko(x.category) ?? "위스키")}</span><span class="chip"><i class="status-dot ${escapeHtml(b.status)}"></i>${escapeHtml(labels.status[b.status] ?? "상태 모름")}</span>${x.volumeMl ? `<span class="chip">${x.volumeMl}ml</span>` : ""}`,
    name: whiskyName(item),
    subname: x.nameKo ? x.name : null,
    origin: originText(x.country, x.region),
    numbers: [
      { label: "내 별점", value: rating != null ? scoreText(rating) : "-", extra: rating != null ? scoreStars(rating) : "", note: ratings.length > 1 ? `별점 ${ratings.length}개 평균` : rating != null ? "" : tastings.length ? "별점 없음" : "아직 기록 없음" },
      { label: "마신 횟수", value: tastings.length, unit: "번", note: tastings.length ? `마지막 ${shortDate(tastings.map((t) => t.date).filter(Boolean).sort().at(-1))}` : "" },
      { label: "구매가", value: krw != null ? formatKrw(krw) : "가격 모름", small: true, note: foreign ?? "" },
      dram && { label: "한 잔 값", value: formatKrw(dram), small: true, note: "30ml 기준" },
    ],
    status: bottlePanel(item),
    facts: [
      x.abv != null && { label: "도수", value: `${x.abv}%`, visual: meter(x.abv, 35, 65), note: strengthNote(x.abv) },
      { label: "숙성", value: x.age != null ? `${x.age}년` : "표기 없음", visual: x.age != null ? meter(x.age, 0, 25) : "" },
      x.peated != null && { label: "피트 향", value: x.peated ? "있음" : "없음", note: x.peated ? "훈연 향이 나요" : "" },
      (x.cask || x.finish) && { label: "캐스크", value: x.cask ?? "", note: x.finish ? `마무리: ${x.finish}` : "", size: "wide" },
    ],
    log: `${drinkingLog(tastings, "번")}${memo ? `<p class="log-memo">${escapeHtml(memo)}</p>` : ""}${tags.length ? pills(tags) : ""}`,
    purchase: `<article class="buy-item"><div><strong>${escapeHtml(text(p.place?.name))}</strong><span>${[p.place?.country ? flagged(p.place.country) : null, p.place?.city, p.date ? shortDate(p.date) : "구매일 모름"].filter(Boolean).map(escapeHtml).join(" · ")}</span></div><div><strong>${krw != null ? formatKrw(krw) : "가격 모름"}</strong><span>${escapeHtml(labels.purchaseType[p.purchaseType] ?? "")}</span></div></article>`,
    more: detailRows([
      ["증류소", x.distillery ? ko(x.distillery) : null], ["영어 이름", x.name], ["개봉일", b.openedDate ? shortDate(b.openedDate) : null], ["현지 가격", foreign],
      ["환산 가격", price.convertedKrw != null ? formatKrw(price.convertedKrw) : null], ["실제 낸 돈", price.paidKrw != null ? formatKrw(price.paidKrw) : null],
      ["적용 환율", price.exchangeRate != null ? `${price.exchangeRate} (${text(price.exchangeRateDate)})` : null],
    ]),
  });
}
