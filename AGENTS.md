# Whisky & Wine Collection — Agent Instructions

## Project purpose

This repository contains a personal, read-only website for a whisky collection and a wine collection. It is statically hosted on GitHub Pages and uses JSON instead of a database.

| | Whisky | Wine |
|---|---|---|
| Data | `whisky/data/whiskies.json` | `wine/data/wines.json` |
| Images | `whisky/images/`, label crops in `whisky/images/labels/` | `wine/images/` |
| Page | `whisky/index.html`, `app.js`, `detail.js`, `styles.css`, `insights.js` | `wine/index.html`, `app.js`, `detail.js`, `styles.css`, `fixes.js`, `insights.js` |
| One record is | one purchased bottle | one wine, with its purchase and consumption history |
| Stock comes from | `bottle.status` | purchased quantity minus consumed quantity |

`shared/` holds what both pages have in common. `labels.js` has the Korean names, flags, and icons shown for the English keys in the data. `ui.js` and `ui.css` draw the cards, list, and detail view. The rest is the 마신 기록, 추천, 취향, and 통계 tabs: `journal.js` and `journal.css` (마신 기록), `charts.js` (chart markup), `insights.js` (추천, 취향, tab switching), `stats.js` (통계), and `insights.css`. Each page's own `insights.js` tells them what to list, recommend, compare, and count.

The root `index.html` links to both collections and their tabs, and `home.js` shows how many bottles each one holds, their mix, and the latest drink. `temp/` is git-ignored scratch space and is not a data source.

## Work Scope

- Perform only the task explicitly requested by the user.
- Make the minimum changes necessary to complete the request.
- Do not perform unrelated refactoring, cleanup, renaming, file moves, deletions, or dependency changes.
- Do not fix unrelated issues unless explicitly requested.
- Do not modify files that are not necessary for the requested task.

## Technology constraints

- Use only plain HTML, CSS, and vanilla JavaScript.
- Do not add Node.js, npm, React, Vite, TypeScript, bundlers, preprocessors, package manifests, build steps, or generated build output. `tools/check_data.py` is a validation script that uses only the Python standard library; the site does not depend on it.
- The repository root is the deployable site. GitHub Pages must serve it directly without a build.
- Do not add a backend, database, authentication, admin interface, or editing UI unless explicitly requested.
- Keep all asset and data paths compatible with a GitHub Pages repository subpath.

## Shared data rules

- Never guess uncertain values. Use `null`.
- Public product facts may be researched from reliable sources, preferably the official producer.
- Never guess personal facts: purchase date, place, price, actual KRW payment, purchase type, quantity, opened date, remaining amount, consumption date, rating, review, memo, or tags.
- Dates use `YYYY-MM-DD`. Resolve relative dates such as "어제" to the actual date.
- IDs are unique lowercase kebab-case. Do not change existing IDs unless explicitly requested.
- Image paths in JSON start with `/images/` and resolve inside that collection's folder: `/images/x.webp` in the wine data is `wine/images/x.webp`. Use `null` when there is no image.
- Save images as WebP: bottles at most 1000 px tall, whisky labels at most 400 px wide, for example `cwebp -q 86 -alpha_q 95 -resize 0 1000 in.png -o out.webp`. Leave out `-resize` when the image is already smaller.
- Application changes must not be required when records are added or updated. Preserve both schemas unless the user explicitly requests a schema change. After a schema change, update this file and `tools/check_data.py` too.
- Do not delete records unless explicitly requested. Bottles that are gone remain as history.
- Identify the correct record, change only requested or logically required fields, and preserve unrelated data. If a request could match several records, ask.
- A routine update should normally change only that collection's JSON, plus an image for a new product.

## Whisky data

Each object in `whisky/data/whiskies.json` represents one purchased bottle. Buying the same whisky again adds a new record.

```json
{
  "id": "lagavulin-16-001",
  "whisky": {
    "name": "Lagavulin 16",
    "nameKo": "라가불린 16년",
    "distillery": "Lagavulin",
    "country": "Scotland",
    "region": "Islay",
    "category": "Single Malt Scotch",
    "age": 16,
    "abv": 43.0,
    "volumeMl": 700,
    "cask": "셰리 오크",
    "finish": null,
    "peated": true,
    "image": "/images/lagavulin-16.webp"
  },
  "purchase": {
    "date": "2026-07-18",
    "place": { "name": "Liquor Mountain", "city": "Tokyo", "country": "Japan" },
    "price": {
      "amount": 9800,
      "currency": "JPY",
      "convertedKrw": 92000,
      "paidKrw": 92500,
      "exchangeRate": 9.3878,
      "exchangeRateDate": "2026-07-18"
    },
    "purchaseType": "tax_free"
  },
  "bottle": { "status": "opened", "openedDate": "2026-08-01", "remainingPercent": 75 },
  "personal": { "rating": 4.5, "memo": "", "tags": [] },
  "tastings": [
    {
      "date": "2026-08-01",
      "place": "집",
      "note": null,
      "review": { "rating": 4.5, "title": "한 줄 평", "content": null }
    }
  ],
  "createdAt": "2026-07-18",
  "updatedAt": "2026-08-13"
}
```

- `purchase.purchaseType` is only `normal`, `tax_free`, `duty_free`, or `null`. Do not create separate tax-free booleans.
- `bottle.status` is only `sealed`, `opened`, `finished`, `sold`, or `gifted`.
- `bottle.remainingPercent` ranges from 0 to 100: 100 when sealed, 0 when finished.
- `cask` and `finish` are short Korean text, because the page shows them as they are.
- Drinking from a bottle appends to `tastings`, in date order. Its fields follow the rules of wine `consumptions`: `null` for an unknown `date` or `place`, `"review": null` without a rating or review, and the user's own wording. Change `bottle.status`, `openedDate`, or `remainingPercent` only when the user says so.
- The page shows the rating of the latest rated tasting, then `personal.rating`. Keep `personal.memo` for notes about the bottle that belong to no single tasting.
- IDs end with a three-digit suffix. For another bottle of the same whisky, increment it (`-002`).
- For KRW calculations, use `paidKrw`, then `convertedKrw`; exclude records with neither.
- Preserve foreign-currency `amount` and `currency` even when KRW values are available.
- When an overseas purchase is provided only in its local currency, obtain the exchange rate on the record's creation date, set `convertedKrw` to the nearest won, and record the rate and date in `exchangeRate` and `exchangeRateDate`. Leave `paidKrw` as `null` unless the actual KRW amount paid is known.
- Set `createdAt` and `updatedAt` on a new record, and `updatedAt` on every change.
- For a new bottle, search for a background-free product image from a reliable source, add it under `whisky/images/`, and set `whisky.image`. Use `null` only when no suitable image is available.
- The list view loads a crop of the label from `whisky/images/labels/` using the same filename as the bottle image. Add one cropped from the bottle image to the label's height, keeping the bottle's full width before scaling it down. Without it, the list falls back to the bottle image.

## Wine data

Each object in `wine/data/wines.json` represents one wine: the same product, vintage, and bottle size. A different vintage or size is a separate record.

```json
{
  "id": "example-cava-brut-rose",
  "sourceId": 138,
  "wine": {
    "name": { "ko": "예시 카바 브뤼 로제", "en": "Example Cava Brut Rosé" },
    "winery": "Example",
    "type": ["sparkling", "rose"],
    "country": "Spain",
    "region": "Cava",
    "appellation": null,
    "classification": null,
    "vintage": null,
    "isNonVintage": true,
    "grapes": ["Grenache"],
    "alcohol": 11.5,
    "bottle": { "size": "standard", "volumeMl": 750 },
    "sweetness": "Brut",
    "productionMethod": "전통 방식 (병에서 2차 발효)",
    "aging": null,
    "servingTemperature": "6-8°C",
    "foodPairing": ["식전주", "해산물"],
    "description": "스페인에서 생산한 논빈티지 로제 스파클링 와인입니다. 품종은 그르나슈입니다.",
    "vivino": { "url": null, "rating": null, "ratingCount": null, "averagePrice": null },
    "image": "/images/example-cava-brut-rose.webp"
  },
  "purchases": [
    {
      "date": "2026-09-10",
      "store": "이마트",
      "price": { "amount": 15000, "currency": "KRW", "paidKrw": null },
      "quantity": 2,
      "note": null
    }
  ],
  "consumptions": [
    {
      "date": "2026-10-04",
      "place": "집",
      "quantity": 1,
      "note": null,
      "review": { "rating": 3.8, "title": "한 줄 평", "content": null }
    }
  ]
}
```

- Buying a wine that already has a record appends to `purchases`. Otherwise add a record at the end of the file with the next `sourceId`, which `tools/check_data.py` prints.
- Drinking a wine appends to `consumptions`. Do not edit purchase quantities to reduce stock. Use `"review": null` when the user gives no rating or review.
- Append history entries in date order. Keep the user's own wording in `place`, `note`, and `review`.
- `consumptions[].place` is where the bottle was drunk. Use `null` when the user does not say or does not remember. Reuse existing spellings, such as `집`.
- When the user does not remember when a bottle was drunk, use `"date": null` and keep their note. These entries count as consumed and are listed last in the 마신 기록 tab.
- A consumption reduces stock immediately, even with a future date.
- `price.amount` is the price of one bottle in KRW. The page formats every amount as KRW and ignores `currency` and `paidKrw`. For a foreign purchase, store the KRW value in `amount` and the original amount and rate in `note`.
- `type` is one of `red`, `white`, `sparkling`, `rose`, `dessert`, `fortified`, `orange`, or `other`, or an array of these when several apply.
- `bottle.size` is `half` (375 ml), `standard` (750 ml), `magnum` (1500 ml), `double-magnum` (3000 ml), or `other`.
- Non-vintage wines use `"vintage": null, "isNonVintage": true`. If the vintage is merely unknown, use `null` and `false`.
- Names of countries, regions, and grapes are in English. Reuse existing spellings, because the filters list each spelling separately. The page translates them with `shared/labels.js`; add a Korean name there for a new one, or the English is shown.
- `productionMethod`, `aging`, and `foodPairing` are short Korean text, because the page shows them as they are. `sweetness` stays in English (`Brut`, `Off-Dry`), because the page turns it into a five-step scale. `description` is in Korean and must agree with the country, type, vintage, and grapes.
- `region` is a real wine region, or `null` when the wine has none below the country. `appellation` is the official name, with its suffix in Europe (`Champagne AOC`, `Cava DO`, `Vin Mousseux`). A village or cru such as Bouzy or Grand Cru is not an appellation; a cru goes in `classification`.
- Use one name per grape: `Syrah`, `Grenache`, `Pinot Noir`, `Pinot Blanc`, `Moscato`. Use `Blend` only when the label says so and the varieties are unknown.
- `alcohol`, grapes, and aging can differ by vintage. Take them from the producer or importer for the record's own vintage, and keep `null` when no source states them.
- `vivino` holds only values from Vivino, never a shop or producer link or price.
- When the same wine needs another record, distinguish the ID by vintage (`-2022`) or size (`-magnum`). Some older IDs end in a source number; leave them.
- Wine records have no `createdAt` or `updatedAt`.
- Save images for new wines in `wine/images/`, named after the record ID. Do not link to remote images. Records of the same product in another size or vintage may share one file.

## Application behavior

For both collections, maintain the read-only cards, list view, and detail view, case-insensitive search, filters, sorting, statistics, missing-image placeholder, responsive layout, and repository-subpath compatibility. Never render the literal string `null`; hide unavailable optional details or show `-`.

- Both pages behave the same in use. Apply a change in interaction to both.
- Every page keeps `<meta name="robots" content="noindex, nofollow">`.
- Keep the pages readable at a glance: a color dot for the type, a flag for the country, bars for the drinking window and what is left in a bottle, and Korean everywhere. Prefer a mark or a number to a sentence.
- The detail view shows my rating, stock or tastings, price, and the drinking window or level first, then product facts as tiles, then drinking history and purchases. Everything else folds into 자세한 정보. `description` is kept in the data but not shown.
- "번" counts outings: one day at one place is one, however many bottles were opened, and a record without a date counts on its own. Use "병" (wine) or "건" (whisky) for amounts, and count days for weekdays.
- Statistics include the value of the bottles still owned next to the total purchase value.
- Cards are four per row on wide screens and two per row on phones.
- Tabs open directly with `#journal`, `#picks`, `#taste`, and `#stats`:
  - 마신 기록: one entry per wine consumption or whisky tasting with its place, review, and note, grouped by month, with undated entries in a final group; search over name, producer, place, review, and note; filters for year, type, and reviewed entries; sorting by date and rating; its own statistics. Clicking an entry opens the detail view.
  - 추천: a random pick, filtered by occasion and type, then groups of bottles to drink first. Wine uses the general drinking windows in `drinkRules` (`wine/insights.js`), counted from the vintage, or from the purchase date for wines without one. Whisky lists opened bottles at 50% or less first, then other opened bottles, miniatures (100 ml or less), and sealed bottles.
  - 취향: ratings compared by type, region, grape, price, place, or year (at least three ratings each), rating against price, the spread of ratings, and lists of wines or whiskies worth buying again, good for their price, and rated differently from Vivino.
  - 통계: a yearly recap, the same week in earlier years, bottles bought and drunk, stock and spending over time, when and where, a breakdown of owned, drunk, or bought bottles, rating comparisons, words used in reviews, records, and playful conversions.
- Every statistic is computed from the JSON when the page loads. A section without enough data hides itself, so new records never need an application change.
- Statistics leave out unknown dates and prices, and say so on the page. State the assumption next to any number that is not in the data, such as the size of a glass.

### Whisky

- Current inventory counts only `sealed` and `opened` bottles.
- Search Korean name, English name, and distillery without case sensitivity.
- Keep quick filters for bottle status with the number of bottles in each, and filters for whisky country, region, category, peated state, purchase country, and purchase type.
- Keep sorting by name; purchase date ascending/descending; KRW price ascending/descending; ABV ascending/descending; and rating descending.
- Price sorting and totals use `paidKrw`, then `convertedKrw`, with unknown prices placed last for sorting.
- Statistics show current inventory, sealed bottles, opened bottles, total known purchase value, and the value of current inventory.
- Cards show image, name, origin, category, age, ABV, volume, status, what is left of an opened bottle, purchase price, and personal rating when available. The English name and distillery are in the detail view.

### Wine

- Search Korean name, English name, and winery.
- Keep quick filters for type, with the number of wines in each, and owned wines, with owned wines shown by default, and filters for country, region, winery, and grape.
- Keep sorting by name, latest purchase date, latest purchase price ascending/descending, latest personal rating, bottles owned descending, alcohol descending, vintage ascending, longest held (date of the oldest bottle still owned, assuming the oldest purchase is drunk first), and end of the drinking window. Unknown values sort last.
- Statistics show bottles owned, distinct wines owned, bottles consumed, total purchase value, and the value of bottles still owned, assuming the oldest purchase is drunk first.

## Validation

- After any data change, run `python3 tools/check_data.py --format`. It rewrites both JSON files in the standard layout, then checks schema, allowed values, IDs, dates, stock, and image files. Fix every error and review the warnings.
- Then read `git diff` and confirm that only the intended records changed.
- For application changes, serve the repository with any simple static HTTP server and check the browser console, empty data, populated data, responsive layout, and repository-subpath asset behavior.
- Do not introduce a build command as part of validation.
- Each page loads its own CSS and JavaScript with a version suffix, such as `app.js?v=1`, because GitHub Pages lets browsers cache those files for ten minutes. When you change a CSS or JavaScript file, raise the number on every local CSS and JavaScript reference in the `index.html` that loads it, so all references in one page share one number. A change in `shared/` raises the number in both pages.

## Git Workflow

- Do not run `git commit` unless the user explicitly asks for it.
- Do not run `git push` unless the user explicitly asks for it.
- Do not create or modify branches unless explicitly requested.
- Do not create pull requests unless explicitly requested.
- Do not modify remote GitHub resources, including issues, pull requests, or labels, unless explicitly requested.
- After completing a task, do not commit automatically.
- Instead, provide exactly one suggested commit message that briefly and clearly summarizes the completed changes.
