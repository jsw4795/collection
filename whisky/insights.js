"use strict";

// What the shared 마신 기록, 추천, and 취향 tabs need to know about whisky.
// Uses state and the helpers defined in app.js.

const MINIATURE_ML = 100;

const whiskyName = (item) => item.whisky.nameKo || item.whisky.name;
const whiskySub = (item) => [item.whisky.distillery ? ko(item.whisky.distillery) : null, item.whisky.age != null ? `${item.whisky.age}년` : null, item.whisky.category ? ko(item.whisky.category) : null].filter(Boolean).join(" · ");
const isOwned = (item) => ["sealed", "opened"].includes(item.bottle.status);
const isMiniature = (item) => item.whisky.volumeMl != null && item.whisky.volumeMl <= MINIATURE_ML;
const per100ml = (item) => krwValue(item) != null && item.whisky.volumeMl ? krwValue(item) / item.whisky.volumeMl * 100 : null;
const ageBand = (age) => age == null ? "연수 표기 없음" : age <= 12 ? "12년 이하" : age < 18 ? "13–17년" : age < 21 ? "18–20년" : "21년 이상";
const tastingRatings = (item) => item.tastings.map((t) => t.review?.rating).filter((rating) => rating != null);

const insights = {
  unit: "건",
  amountLabel: "마신 기록",
  noun: "위스키",
  typeName: "종류",
  typeLabel: ko,
  sortTypes: (types) => types.sort((a, b) => ko(a).localeCompare(ko(b), "ko")),
  money: formatKrw,

  entries: () => state.whiskies.flatMap((item) => item.tastings.map((t) => ({
    id: item.id, item, name: whiskyName(item), sub: whiskySub(item), types: [item.whisky.category].filter(Boolean), kinds: [whiskyKind(item.whisky.category)],
    date: t.date, place: t.place, note: t.note, quantity: 1, review: t.review,
    searchable: [item.whisky.nameKo, item.whisky.name, item.whisky.distillery],
  }))),

  dimensions: [
    { key: "category", label: "종류", of: (entry) => entry.types.map(ko) },
    { key: "distillery", label: "증류소", of: (entry) => [entry.item.whisky.distillery].filter(Boolean).map(ko) },
    { key: "region", label: "지역", of: (entry) => [entry.item.whisky.region].filter(Boolean).map(ko) },
    { key: "peated", label: "피트", order: ["피트", "논피트"], of: (entry) => entry.item.whisky.peated == null ? [] : [entry.item.whisky.peated ? "피트" : "논피트"] },
    { key: "place", label: "장소", of: (entry) => [entry.place] },
    { key: "year", label: "연도", byLabel: true, of: (entry) => [entry.date?.slice(0, 4)] },
  ],

  valueLimit: 100000,
  products: () => state.whiskies.map((item) => ({
    id: item.id, item, name: whiskyName(item), sub: whiskySub(item), price: krwValue(item), kinds: [whiskyKind(item.whisky.category)],
    stock: state.whiskies.filter((other) => other.whisky.name === item.whisky.name && isOwned(other)).length,
    ratings: tastingRatings(item), outsideRating: null,
  })),

  // Price of a 700 ml bottle, so that miniatures compare fairly.
  comparablePrice: (item) => per100ml(item) * 7,

  purchases: () => state.whiskies.map((item) => ({ date: item.purchase.date, store: item.purchase.place?.name, quantity: 1, price: krwValue(item) })),

  bottleSources: [
    { key: "owned", label: "지금 가진 병", bottles: () => state.whiskies.filter(isOwned).map((item) => ({ item, quantity: 1, value: krwValue(item) ?? 0 })) },
    { key: "bought", label: "산 병", bottles: () => state.whiskies.map((item) => ({ item, quantity: 1, value: krwValue(item) ?? 0 })) },
  ],
  bottleDimensions: [
    { key: "category", label: "종류", of: (item) => [item.whisky.category].filter(Boolean).map(ko) },
    { key: "distillery", label: "증류소", of: (item) => [item.whisky.distillery].filter(Boolean).map(ko) },
    { key: "country", label: "국가", of: (item) => [flagged(item.whisky.country)] },
    { key: "age", label: "숙성", order: ["12년 이하", "13–17년", "18–20년", "21년 이상", "연수 표기 없음"], of: (item) => [ageBand(item.whisky.age)] },
    { key: "bought", label: "구매 국가", of: (item) => [item.purchase.place?.country].filter(Boolean).map(flagged) },
    { key: "purchaseType", label: "구매 유형", of: (item) => [labels.purchaseType[item.purchase.purchaseType]] },
  ],

  statCards() {
    const owned = state.whiskies.filter(isOwned);
    const left = sum(owned, (item) => (item.whisky.volumeMl ?? 0) * (item.bottle.remainingPercent ?? 0) / 100);
    const abvs = owned.map((item) => item.whisky.abv).filter((abv) => abv != null);
    const ages = owned.map((item) => item.whisky.age).filter((age) => age != null);
    const priced = state.whiskies.filter((item) => per100ml(item) != null);
    return [
      { label: "남은 위스키", value: (left / 1000).toFixed(1), unit: "L", note: `700ml 병으로 약 ${Math.round(left / 700)}병` },
      { label: "평균 도수", value: abvs.length ? average(abvs).toFixed(1) : "-", unit: abvs.length ? "%" : "", note: "지금 가진 병 기준" },
      { label: "평균 숙성", value: ages.length ? average(ages).toFixed(1) : "-", unit: ages.length ? "년" : "", note: `연수를 표기한 ${ages.length}병 기준` },
      { label: "100ml 평균 구매가", value: priced.length ? formatKrw(Math.round(sum(priced, krwValue) / sum(priced, (item) => item.whisky.volumeMl) * 100)) : "-", name: true, note: "지금까지 산 병 기준" },
    ];
  },

  paceNote: () => "",
  stockChanges: () => [],
  deals: () => null,

  duels: [
    ["싱글몰트인가", "싱글몰트", "그 밖", (entry) => /single malt/i.test(entry.item.whisky.category ?? "")],
  ],

  reviewWords: [
    ["피트·스모키", /피트|스모키|훈연/], ["셰리·건과일", /셰리|쉐리|건포도|건과일/], ["바닐라", /바닐라/], ["단맛", /달다|달달|달아|단맛|단 맛|꿀|카라멜|캐러멜/],
    ["과일", /과일|사과|배 향|시트러스/], ["꽃·화사함", /꽃|화사/], ["스파이시", /스파이시|매운|맵/], ["나무·오크", /오크|나무/], ["부드러움", /부드럽|부드러/],
    ["쓴맛", /쓴|씁쓸|쌉/], ["알코올", /알콜|알코올|부즈/], ["여운·피니시", /여운|피니시/], ["무난", /무난/], ["가격·가성비", /가성비|가격/], ["맛있다", /맛있|마시써/], ["별로", /별로/],
  ],

  trivia() {
    const owned = state.whiskies.filter(isOwned), volume = (item) => item.whisky.volumeMl ?? 0;
    const leftMl = (item) => volume(item) * (item.bottle.remainingPercent ?? 0) / 100;
    const left = sum(owned, leftMl), glasses = Math.round(left / DRAM_ML);
    const drunk = sum(state.whiskies.filter((item) => ["opened", "finished"].includes(item.bottle.status) && item.bottle.remainingPercent != null), (item) => volume(item) - leftMl(item));
    const lastDay = new Date();
    lastDay.setDate(lastDay.getDate() + glasses);
    const dearest = owned.filter((item) => per100ml(item) != null).sort((a, b) => per100ml(b) - per100ml(a))[0];
    const favorite = tally(state.whiskies, (item) => [item.whisky.distillery])[0];
    const abroad = state.whiskies.filter((item) => item.purchase.place?.country && item.purchase.place.country !== "South Korea");
    const miniatures = owned.filter((item) => isMiniature(item) && item.bottle.status === "sealed");
    return [
      { label: "남은 잔", value: glasses.toLocaleString("ko-KR"), unit: "잔", note: `하루 한 잔이면 ${lastDay.getFullYear()}년 ${lastDay.getMonth() + 1}월까지` },
      { label: "지금까지 비운 양", value: (drunk / 1000).toFixed(1), unit: "L", note: `약 ${Math.round(drunk / DRAM_ML)}잔 · 남은 양으로 계산` },
      { label: "남은 위스키를 소주로 치면", value: Math.round(sum(owned, (item) => leftMl(item) * (item.whisky.abv ?? 0) / 100) / SOJU_ALCOHOL_ML), unit: "병", note: "알코올 양 기준" },
      { label: "숙성 연수를 다 더하면", value: sum(state.whiskies, (item) => item.whisky.age ?? 0), unit: "살", note: "연수를 표기한 병만" },
      ...(dearest ? [{ label: "가장 비싼 한 잔", value: formatKrw(Math.round(per100ml(dearest) * DRAM_ML / 100)), name: true, note: whiskyName(dearest) }] : []),
      ...(favorite ? [{ label: "편애하는 증류소", value: Math.round(favorite.value / state.whiskies.length * 100), unit: "%", note: `${ko(favorite.label)} ${favorite.value}병` }] : []),
      { label: "비행기 타고 온 병", value: abroad.length, unit: "병", note: `산 병의 ${Math.round(abroad.length / state.whiskies.length * 100)}% · ${new Set(abroad.map((item) => item.purchase.place.country)).size}개국` },
      { label: "산 병을 쌓으면", value: (sum(state.whiskies, (item) => isMiniature(item) ? 0.1 : BOTTLE_M)).toFixed(1), unit: "m", note: "미니어처는 10cm로" },
      ...(miniatures.length ? [{ label: "미니어처를 다 모으면", value: sum(miniatures, volume), unit: "ml", note: `700ml 병의 ${Math.round(sum(miniatures, volume) / 7)}%` }] : []),
    ];
  },
  triviaFootnote: "한 잔 30ml, 병 높이 30cm, 소주 360ml·16도로 어림잡았어요.",

  records() {
    const most = (value) => state.whiskies.filter((item) => value(item) != null).sort((a, b) => value(b) - value(a));
    const record = (label, item, note) => item ? [{ label, value: whiskyName(item), name: true, note: note(item) }] : [];
    const byUnit = most(per100ml);
    return [
      ...record("가장 비싸게 산 것", most(krwValue)[0], (item) => formatKrw(krwValue(item))),
      ...record("가장 도수가 높은 것", most((item) => item.whisky.abv)[0], (item) => `${item.whisky.abv}%`),
      ...record("가장 오래 숙성한 것", most((item) => item.whisky.age)[0], (item) => `${item.whisky.age}년`),
      ...record("양에 비해 가장 비싼 것", byUnit[0], (item) => `100ml에 ${formatKrw(Math.round(per100ml(item)))}`),
      ...record("양에 비해 가장 싼 것", byUnit.at(-1), (item) => `100ml에 ${formatKrw(Math.round(per100ml(item)))}`),
    ];
  },
  statsFootnote: "구매 금액은 실제 낸 원화를 먼저 쓰고, 없으면 환산한 금액을 썼어요.",

  moods: [
    { key: "", label: "아무거나" },
    { key: "opened", label: "열려 있는 병", test: (pick) => pick.item.bottle.status === "opened" },
    { key: "miniature", label: "미니어처", test: (pick) => pick.item.bottle.status === "sealed" && isMiniature(pick.item) },
    { key: "sealed", label: "새 병 열기", test: (pick) => pick.item.bottle.status === "sealed" && !isMiniature(pick.item) },
  ],

  pickGroups() {
    const pick = (item, reason, badge, tone = "fine", visual = "") => ({
      id: item.id, item, name: whiskyName(item), sub: whiskySub(item), types: [item.whisky.category].filter(Boolean),
      kinds: [whiskyKind(item.whisky.category)], reason, badge, tone, visual,
    });
    const history = (item) => {
      const rating = ratingValue(item);
      return item.tastings.length ? [`${item.tastings.length}번 마심`, rating != null ? `★ ${rating}` : null].filter(Boolean).join(" · ") : "아직 마신 기록이 없어요";
    };
    const left = (item) => item.bottle.remainingPercent;
    const opened = state.whiskies.filter((item) => item.bottle.status === "opened").sort((a, b) => compareNullable(left(a), left(b)));
    const sealed = state.whiskies.filter((item) => item.bottle.status === "sealed").sort((a, b) => compareNullable(krwValue(a), krwValue(b)));
    const isLow = (item) => left(item) != null && left(item) <= 50;
    // A sealed full-size bottle of the same whisky makes its miniature a preview.
    const fullSize = (item) => sealed.find((other) => !isMiniature(other) && other.whisky.distillery === item.whisky.distillery && other.whisky.age != null && other.whisky.age === item.whisky.age);
    const openedPick = (item, tone) => pick(item, history(item), left(item) != null ? `${left(item)}% 남음` : "개봉", tone, levelTrack(item));
    return [
      { title: "먼저 비울 병", note: "절반 이하로 남으면 공기와 많이 닿아 맛이 빨리 변해요.", weight: 4, items: opened.filter(isLow).map((item) => openedPick(item, "late")) },
      { title: "열려 있는 병", note: "마실 때 한 줄씩 남기면 취향 탭이 채워져요.", weight: 2, items: opened.filter((item) => !isLow(item)).map((item) => openedPick(item)) },
      { title: "미니어처", note: "큰 병을 열지 않고 가볍게 맛볼 수 있어요.", weight: 1, items: sealed.filter(isMiniature).map((item) => pick(item, fullSize(item) ? "큰 병을 열기 전에 미리 맛볼 수 있어요" : "한 번에 비우기 좋은 양이에요", `${item.whisky.volumeMl}ml`)) },
      { title: "아직 안 연 병", note: "위스키는 병 안에서 숙성되지 않아 서두르지 않아도 돼요.", weight: 0.3, items: sealed.filter((item) => !isMiniature(item)).map((item) => pick(item, `구매가 ${formatKrw(krwValue(item))}`, "미개봉")) },
    ];
  },
  pickStats: (groups) => [
    { label: "먼저 비울 병", value: groups[0].items.length, unit: "병", note: "절반 이하로 남은 병" },
    { label: "기록 없는 개봉 병", value: [...groups[0].items, ...groups[1].items].filter((pick) => !pick.item.tastings.length).length, unit: "병", note: "마신 기록이 하나도 없는 병" },
    { label: "미니어처", value: groups[2].items.length, unit: "병" },
    { label: "아직 안 연 병", value: groups[3].items.length, unit: "병" },
  ],
  pickFootnote: "개봉한 뒤 맛이 변하는 속도는 남은 양과 보관 상태에 따라 달라집니다.",
};
