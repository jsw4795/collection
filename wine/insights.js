"use strict";

// What the shared 마신 기록, 추천, and 취향 tabs need to know about wine.
// Uses state and the helpers defined in app.js.

// General drinking windows by style, in years. `vintage` counts from the harvest
// year; `purchase` counts from the purchase date, for wines without a vintage.
// A wine uses the first rule that fits. These are rules of thumb, not a judgement
// of the individual bottle.
const drinkRules = [
  { label: "빈티지 샴페인", fits: (x, is) => is("sparkling") && x.region === "Champagne" && x.vintage != null, vintage: [8, 20] },
  { label: "샴페인", fits: (x, is) => is("sparkling") && x.region === "Champagne", purchase: [0, 4] },
  { label: "달콤한 스파클링", fits: (x, is) => is("sparkling") && /sweet|doux|demi/i.test(x.sweetness ?? ""), vintage: [0, 3], purchase: [0, 2] },
  { label: "스파클링", fits: (x, is) => is("sparkling"), vintage: [0, 5], purchase: [0, 3] },
  { label: "디저트 와인", fits: (x, is) => is("dessert"), vintage: [5, 30], purchase: [0, 10] },
  { label: "주정강화 와인", fits: (x, is) => is("fortified"), vintage: [0, 20], purchase: [0, 10] },
  { label: "로제", fits: (x, is) => is("rose"), vintage: [0, 3], purchase: [0, 2] },
  { label: "소비뇽 블랑", fits: (x, is) => is("white") && x.grapes.includes("Sauvignon Blanc"), vintage: [0, 3], purchase: [0, 2] },
  { label: "화이트", fits: (x, is) => is("white"), vintage: [0, 4], purchase: [0, 3] },
  { label: "오렌지 와인", fits: (x, is) => is("orange"), vintage: [0, 5], purchase: [0, 3] },
  { label: "피노 누아", fits: (x, is) => is("red") && x.grapes.includes("Pinot Noir"), vintage: [2, 8], purchase: [0, 5] },
  { label: "레드", fits: (x, is) => is("red"), vintage: [1, 7], purchase: [0, 3] },
  { label: "기타", fits: () => true, vintage: [0, 3], purchase: [0, 2] },
];

function drinkWindow(w) {
  const x = w.wine, bought = heldSince(w);
  const rule = drinkRules.find((r) => r.fits(x, (type) => wineTypes(x).includes(type)));
  if (x.vintage != null) return { rule, start: `${x.vintage + rule.vintage[0]}-01-01`, end: `${x.vintage + rule.vintage[1]}-12-31` };
  const end = addYears(bought, rule.purchase[1]);
  return { rule, start: bought, end };
}

// Where a bottle stands in its drinking window today.
function drinkStatus(w) {
  const now = today(), drink = drinkWindow(w), left = monthsBetween(now, drink.end);
  const status = drink.end < now ? "late" : drink.end <= addYears(now, 1) ? "soon" : "fine", early = drink.start > now;
  const badge = status === "late" ? `${duration(monthsBetween(drink.end, now))} 지남` : early ? `${drink.start.slice(0, 4)}년부터` : left >= 24 ? `${Math.floor(left / 12)}년 남음` : `${duration(left)} 남음`;
  return { ...drink, status, early, badge };
}

const wineName = (w) => w.wine.name.ko || w.wine.name.en;
const wineSub = (w) => [w.wine.winery, vintageLabel(w.wine), typeText(w.wine)].filter(Boolean).join(" · ");
const wineRatings = (w) => w.consumptions.map((c) => c.review?.rating).filter((rating) => rating != null);

// Average price paid per bottle. Gifts recorded as 0 won do not count.
function averagePrice(w) {
  const paid = w.purchases.filter((p) => p.price.amount > 0);
  const quantity = paid.reduce((n, p) => n + p.quantity, 0);
  return quantity ? Math.round(paid.reduce((n, p) => n + p.price.amount * p.quantity, 0) / quantity) : null;
}

// How long each dated bottle was kept, assuming the oldest purchase is drunk
// first and undated bottles were drunk before the dated ones.
function keepingTimes() {
  return state.wines.flatMap((w) => {
    const bought = [...w.purchases].sort((a, b) => a.date.localeCompare(b.date)).flatMap((p) => Array(p.quantity).fill(p.date));
    const drunk = [...w.consumptions].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "")).flatMap((c) => Array(c.quantity).fill(c.date));
    return drunk.map((date, i) => ({ w, from: bought[i], to: date })).filter((k) => k.to && k.from && k.to >= k.from);
  }).sort((a, b) => daysBetween(a.from, a.to) - daysBetween(b.from, b.to));
}

const drunkLastYear = () => {
  const from = addYears(today(), -1);
  return state.wines.flatMap((w) => w.consumptions).filter((c) => c.date > from && c.date <= today()).reduce((n, c) => n + c.quantity, 0);
};
const ownedBottles = () => state.wines.reduce((n, w) => n + inventory(w), 0);
const priceBand = (price) => priceBands.find(([limit]) => price < limit)[1];

const priceBands = [[10000, "1만 원 미만"], [20000, "1만 원대"], [40000, "2–3만 원대"], [Infinity, "4만 원 이상"]];

const insights = {
  unit: "병",
  amountLabel: "마신 양",
  noun: "와인",
  typeName: "타입",
  typeLabel: (type) => typeLabels[type] ?? type,
  sortTypes: (types) => types.sort((a, b) => quickFilterOrder.indexOf(a) - quickFilterOrder.indexOf(b)),
  money,

  entries: () => state.wines.flatMap((w) => w.consumptions.map((c) => ({
    id: w.id, item: w, name: wineName(w), sub: wineSub(w), types: wineTypes(w.wine), kinds: wineTypes(w.wine),
    date: c.date, place: c.place, note: c.note, quantity: c.quantity, review: c.review,
    searchable: [w.wine.name.ko, w.wine.name.en, w.wine.winery],
  }))),

  dimensions: [
    { key: "type", label: "타입", of: (entry) => entry.types.map((type) => typeLabels[type] ?? type) },
    { key: "region", label: "지역", of: (entry) => [entry.item.wine.region].filter(Boolean).map(ko) },
    { key: "grape", label: "품종", of: (entry) => entry.item.wine.grapes.filter((grape) => grape !== "Blend").map(ko) },
    { key: "price", label: "가격대", order: priceBands.map(([, label]) => label), of: (entry) => { const price = averagePrice(entry.item); return price ? [priceBand(price)] : []; } },
    { key: "place", label: "장소", of: (entry) => [entry.place] },
    { key: "year", label: "연도", byLabel: true, of: (entry) => [entry.date?.slice(0, 4)] },
  ],

  valueLimit: 20000,
  products: () => state.wines.map((w) => ({
    id: w.id, item: w, name: wineName(w), sub: wineSub(w), price: averagePrice(w), kinds: wineTypes(w.wine),
    stock: inventory(w), ratings: wineRatings(w), outsideRating: w.wine.vivino?.rating ?? null,
  })),

  // Price of a standard 750 ml bottle, so that magnums compare fairly.
  comparablePrice: (w) => averagePrice(w) * 750 / (w.wine.bottle?.volumeMl ?? 750),

  purchases: () => state.wines.flatMap((w) => w.purchases.map((p) => ({ date: p.date, store: p.store, quantity: p.quantity, price: p.price.amount }))),

  bottleSources: [
    { key: "owned", label: "지금 가진 병", bottles: () => state.wines.filter((w) => inventory(w) > 0).map((w) => ({ item: w, quantity: inventory(w), value: ownedValue(w) })) },
    { key: "drunk", label: "마신 병", bottles: () => state.wines.flatMap((w) => w.consumptions.map((c) => ({ item: w, quantity: c.quantity, value: (averagePrice(w) ?? 0) * c.quantity }))) },
    { key: "bought", label: "산 병", bottles: () => state.wines.flatMap((w) => w.purchases.map((p) => ({ item: w, quantity: p.quantity, value: (p.price.amount ?? 0) * p.quantity }))) },
  ],
  bottleDimensions: [
    { key: "type", label: "타입", note: "로제 스파클링처럼 타입이 둘이면 양쪽에 셌어요.", of: (w) => wineTypes(w.wine).map((type) => typeLabels[type] ?? type) },
    { key: "region", label: "지역", of: (w) => [w.wine.region].filter(Boolean).map(ko) },
    { key: "country", label: "국가", of: (w) => [flagged(w.wine.country)] },
    { key: "grape", label: "품종", note: "여러 품종을 섞은 와인은 품종마다 셌어요.", of: (w) => w.wine.grapes.filter((grape) => grape !== "Blend").map(ko) },
    { key: "winery", label: "와이너리", of: (w) => [w.wine.winery] },
    { key: "price", label: "가격대", order: priceBands.map(([, label]) => label), of: (w) => { const price = averagePrice(w); return price ? [priceBand(price)] : []; } },
  ],

  // Bottles in the house, as changes by date. A bottle drunk on an unknown date
  // leaves on the day it was bought, so it never shows up in the count.
  stockChanges: () => state.wines.flatMap((w) => {
    const first = w.purchases.map((p) => p.date).sort()[0];
    return [...w.purchases.map((p) => ({ date: p.date, change: p.quantity })), ...w.consumptions.map((c) => ({ date: c.date ?? first, change: -c.quantity }))];
  }),

  // Paid price against the Vivino average, standard bottles only.
  deals() {
    const deals = state.wines.filter((w) => w.wine.vivino?.averagePrice && w.wine.bottle?.volumeMl === 750)
      .flatMap((w) => w.purchases.filter((p) => p.price.amount > 0).map((p) => ({ w, paid: p.price.amount, usual: w.wine.vivino.averagePrice, quantity: p.quantity })))
      .sort((a, b) => (b.usual - b.paid) - (a.usual - a.paid));
    if (deals.length < 3) return null;
    const paid = sum(deals, (d) => d.paid * d.quantity), usual = sum(deals, (d) => d.usual * d.quantity);
    const best = deals[0], worst = deals.at(-1);
    const compare = (d) => `${money(d.paid)} · Vivino ${money(d.usual)}`;
    return {
      title: "얼마나 싸게 샀나", note: "Vivino 평균가와 비교했어요. 750ml 병만 셌고, 평균가는 데이터에 적어 둔 시점의 값이에요.",
      cards: [
        { label: usual >= paid ? "아낀 돈" : "더 쓴 돈", value: money(Math.abs(usual - paid)), name: true, note: `${sum(deals, (d) => d.quantity)}병 합계` },
        { label: usual >= paid ? "평균보다 싸게" : "평균보다 비싸게", value: Math.abs(Math.round((1 - paid / usual) * 100)), unit: "%" },
        { label: "평균가보다 싸게 산 병", value: `${sum(deals.filter((d) => d.paid < d.usual), (d) => d.quantity)}`, unit: "병", note: `비싸게 산 병은 ${sum(deals.filter((d) => d.paid > d.usual), (d) => d.quantity)}병` },
        { label: "가장 잘 산 것", value: wineName(best.w), name: true, note: compare(best) },
        { label: "가장 비싸게 준 것", value: wineName(worst.w), name: true, note: compare(worst) },
      ],
    };
  },

  duels: [
    ["거품이 있나", "스파클링", "스틸", (entry) => entry.types.includes("sparkling")],
    ["프랑스인가", "프랑스", "다른 나라", (entry) => entry.item.wine.country === "France"],
  ],

  reviewWords: [
    ["빵·브리오슈", /빵|브리오슈|토스트|토스티|이스트/], ["열대과일", /열대/], ["고소함", /고소/], ["산도·산미", /산도|산미/],
    ["단맛", /달다|달달|달아|단맛|단 맛|당감|당분/], ["쓴맛", /쓴|씁쓸|쌉/], ["무난", /무난/], ["가격·가성비", /가성비|가격/], ["알코올", /알콜|알코올/],
    ["풀 향", /풀냄새|풀내음|풀때기/], ["요거트", /요거트|요커트/], ["맛있다", /맛있|마시써/], ["별로", /별로/], ["녹진함", /녹진/], ["추억·기억", /추억|기억/], ["온도·칠링", /칠링|온도|미지근/],
  ],

  trivia() {
    const drunk = state.wines.flatMap((w) => w.consumptions.map((c) => ({ w, quantity: c.quantity })));
    const bottles = sum(drunk, (d) => d.quantity), pace = drunkLastYear();
    const ml = sum(drunk, (d) => (d.w.wine.bottle?.volumeMl ?? 750) * d.quantity);
    const alcohol = sum(drunk, (d) => (d.w.wine.bottle?.volumeMl ?? 750) * d.quantity * (d.w.wine.alcohol ?? 0) / 100);
    const unknown = sum(drunk.filter((d) => d.w.wine.alcohol == null), (d) => d.quantity);
    const pops = sum(drunk.filter((d) => wineTypes(d.w.wine).includes("sparkling")), (d) => d.quantity);
    const countries = new Set(drunk.map((d) => d.w.wine.country).filter(Boolean));
    const ages = state.wines.flatMap((w) => w.consumptions.filter((c) => c.date && w.wine.vintage).map((c) => Number(c.date.slice(0, 4)) - w.wine.vintage));
    const again = state.wines.filter((w) => w.purchases.length > 1).length;
    return [
      { label: "마신 와인", value: (ml / 1000).toFixed(1), unit: "L", note: `잔으로 ${Math.round(ml / 150).toLocaleString("ko-KR")}잔` },
      { label: "소주로 치면", value: Math.round(alcohol / SOJU_ALCOHOL_ML), unit: "병", note: `알코올 양 기준${unknown ? ` · 도수 모르는 ${unknown}병 제외` : ""}` },
      { label: "빈 병을 쌓으면", value: Math.round(bottles * BOTTLE_M), unit: "m", note: `아파트 ${Math.round(bottles * BOTTLE_M / FLOOR_M)}층 높이` },
      { label: "들어간 포도", value: Math.round(bottles * 1.2), unit: "kg", note: "한 병에 약 1.2kg" },
      { label: "펑 소리", value: pops, unit: "번", note: "스파클링을 딴 횟수" },
      { label: "입으로 한 세계 여행", value: countries.size, unit: "개국", note: [...countries].map((country) => flag(country)).join(" ") },
      ...(ages.length ? [{ label: "마신 와인의 평균 나이", value: average(ages).toFixed(1), unit: "살", note: `최고령은 ${Math.max(...ages)}살` }] : []),
      { label: "또 산 와인", value: Math.round(again / state.wines.length * 100), unit: "%", note: `${state.wines.length}종 중 ${again}종` },
      ...(pace && bottles < 1000 ? [{ label: "1,000병째 마시는 해", value: new Date().getFullYear() + Math.ceil((1000 - bottles) / pace), unit: "년쯤", note: "최근 1년 속도라면" }] : []),
    ];
  },
  triviaFootnote: "한 잔 150ml, 병 높이 30cm, 아파트 한 층 2.8m, 소주 360ml·16도로 어림잡았어요.",

  statCards() {
    const paid = state.wines.flatMap((w) => w.purchases).filter((p) => p.price.amount > 0);
    const quantity = sum(paid, (p) => p.quantity), kept = keepingTimes(), pace = drunkLastYear();
    const middle = kept[Math.floor(kept.length / 2)];
    return [
      { label: "지금까지 산 와인", value: sum(insights.purchases(), (p) => p.quantity), unit: "병", note: `${state.wines.length}종` },
      { label: "한 병 평균 구매가", value: quantity ? money(Math.round(sum(paid, (p) => p.price.amount * p.quantity) / quantity)) : "-", name: true, note: "선물 받은 병 제외" },
      { label: "사서 마시기까지", value: middle ? daysBetween(middle.from, middle.to) : "-", unit: middle ? "일" : "", note: middle ? "절반은 이 안에 마셨어요" : "" },
      { label: "다 마시려면", value: pace ? `약 ${duration(Math.round(ownedBottles() / pace * 12))}` : "-", name: true, note: `최근 1년에 마신 ${pace}병 속도로` },
    ];
  },

  paceNote() {
    const [late, soon] = insights.pickGroups().map((group) => group.items.reduce((n, pick) => n + inventory(pick.item), 0));
    return `최근 1년에 ${drunkLastYear()}병을 마셨어요. 권장 시기가 지났거나 1년 안에 끝나는 병은 ${late + soon}병이에요.`;
  },

  records() {
    const dearest = state.wines.flatMap((w) => w.purchases.map((p) => ({ w, p }))).sort((a, b) => compareValues(a.p.price.amount, b.p.price.amount, -1))[0];
    const kept = keepingTimes().at(-1);
    return [
      ...(dearest ? [{ label: "가장 비싸게 산 것", value: wineName(dearest.w), name: true, note: `${money(dearest.p.price.amount)} · ${dearest.p.date.replaceAll("-", ".")}` }] : []),
      ...(kept ? [{ label: "가장 오래 두었다 마신 것", value: wineName(kept.w), name: true, note: `${duration(monthsBetween(kept.from, kept.to))} · ${kept.to.replaceAll("-", ".")}` }] : []),
    ];
  },
  statsFootnote: "보관 기간은 먼저 산 병부터 마셨다고 보고 계산했어요. 선물로 주거나 가족이 마신 병도 마신 병에 들어 있어요.",

  moods: [
    { key: "", label: "아무 날" },
    { key: "easy", label: "편한 날", test: (pick) => pick.price == null || pick.price < 30000 },
    { key: "special", label: "특별한 날", test: (pick) => pick.price >= 50000 },
  ],

  pickGroups() {
    const picks = state.wines.filter((w) => inventory(w) > 0).map((w) => {
      const drink = drinkStatus(w), rating = latestRating(w);
      return {
        id: w.id, item: w, name: wineName(w), sub: wineSub(w), types: wineTypes(w.wine), kinds: wineTypes(w.wine),
        price: averagePrice(w), end: drink.end, status: drink.status, tone: drink.status, badge: drink.badge, visual: windowTrack(drink),
        reason: [`${duration(monthsBetween(heldSince(w), today()))} 보관`, inventory(w) > 1 ? `${inventory(w)}병` : null, rating != null ? `전에 ★ ${scoreText(rating)}` : null].filter(Boolean).join(" · "),
      };
    }).sort((a, b) => a.end.localeCompare(b.end));
    const only = (status) => picks.filter((pick) => pick.status === status);
    return [
      { title: "먼저 마실 병", note: "일반적인 권장 시기가 지났어요.", weight: 4, items: only("late") },
      { title: "1년 안에 마실 병", note: "권장 시기가 1년 안에 끝나요.", weight: 2, items: only("soon") },
      { title: "천천히 마셔도 되는 병", note: "아직 시간이 넉넉해요.", weight: 1, items: only("fine") },
    ];
  },
  pickStats(groups) {
    const bottles = (group) => group.items.reduce((n, pick) => n + inventory(pick.item), 0);
    const oldest = groups.flatMap((group) => group.items).map((pick) => pick.item).sort((a, b) => heldSince(a).localeCompare(heldSince(b)))[0];
    return [
      { label: "먼저 마실 병", value: bottles(groups[0]), unit: "병", note: "권장 시기가 지난 병" },
      { label: "1년 안에 마실 병", value: bottles(groups[1]), unit: "병" },
      { label: "여유 있는 병", value: bottles(groups[2]), unit: "병" },
      { label: "가장 오래 보관한 병", value: oldest ? wineName(oldest) : "-", name: true, note: oldest ? `${heldSince(oldest).replaceAll("-", ".")}부터` : "" },
    ];
  },
  pickFootnote: "권장 시기는 종류별로 흔히 쓰는 기준을 넣은 참고값입니다. 보관 상태와 생산자에 따라 달라질 수 있어요.",
};
