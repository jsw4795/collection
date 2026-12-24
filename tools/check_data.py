#!/usr/bin/env python3
"""Check both collection JSON files. Standard library only; not part of the site.

  python3 tools/check_data.py            report errors, warnings, and totals
  python3 tools/check_data.py --format   first rewrite the JSON in the standard layout

Exits with 1 when there are errors. Warnings never fail the check.
"""
import json
import re
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WHISKY_FILE = ROOT / "whisky/data/whiskies.json"
WINE_FILE = ROOT / "wine/data/wines.json"

STR, NUM, INT, BOOL, LIST = (str,), (int, float), (int,), (bool,), (list,)
NULL = (type(None),)

# Every key is required and no others are allowed. A tuple lists accepted types.
WHISKY = {
    "id": STR,
    "whisky": {
        "name": STR, "nameKo": STR + NULL, "distillery": STR + NULL, "country": STR + NULL,
        "region": STR + NULL, "category": STR + NULL, "age": INT + NULL, "abv": NUM + NULL,
        "volumeMl": INT + NULL, "cask": STR + NULL, "finish": STR + NULL,
        "peated": BOOL + NULL, "image": STR + NULL,
    },
    "purchase": {
        "date": STR + NULL,
        "place": {"name": STR + NULL, "city": STR + NULL, "country": STR + NULL},
        "price": {
            "amount": NUM + NULL, "currency": STR + NULL, "convertedKrw": INT + NULL,
            "paidKrw": INT + NULL, "exchangeRate": NUM + NULL, "exchangeRateDate": STR + NULL,
        },
        "purchaseType": STR + NULL,
    },
    "bottle": {"status": STR, "openedDate": STR + NULL, "remainingPercent": NUM + NULL},
    "personal": {"rating": NUM + NULL, "memo": STR, "tags": LIST},
    "tastings": LIST,
    "createdAt": STR,
    "updatedAt": STR,
}
WINE = {
    "id": STR,
    "sourceId": INT,
    "wine": {
        "name": {"ko": STR + NULL, "en": STR}, "winery": STR + NULL, "type": STR + LIST,
        "country": STR + NULL, "region": STR + NULL, "appellation": STR + NULL,
        "classification": STR + NULL, "vintage": INT + NULL, "isNonVintage": BOOL,
        "grapes": LIST, "alcohol": NUM + NULL,
        "bottle": {"size": STR, "volumeMl": INT + NULL},
        "sweetness": STR + NULL, "productionMethod": STR + NULL, "aging": STR + NULL,
        "servingTemperature": STR + NULL, "foodPairing": LIST, "description": STR + NULL,
        "vivino": {
            "url": STR + NULL, "rating": NUM + NULL, "ratingCount": INT + NULL,
            "averagePrice": NUM + NULL,
        },
        "image": STR + NULL,
    },
    "purchases": LIST,
    "consumptions": LIST,
}
PURCHASE = {
    "date": STR, "store": STR + NULL,
    "price": {"amount": NUM + NULL, "currency": STR, "paidKrw": INT + NULL},
    "quantity": INT, "note": STR + NULL,
}
CONSUMPTION = {"date": STR + NULL, "place": STR + NULL, "quantity": INT, "note": STR + NULL, "review": (dict,) + NULL}
TASTING = {"date": STR + NULL, "place": STR + NULL, "note": STR + NULL, "review": (dict,) + NULL}
REVIEW = {"rating": NUM + NULL, "title": STR + NULL, "content": STR + NULL}

PURCHASE_TYPES = {"normal", "tax_free", "duty_free", None}
STATUSES = {"sealed", "opened", "finished", "sold", "gifted"}
WINE_TYPES = {"red", "white", "sparkling", "rose", "dessert", "fortified", "orange", "other"}
BOTTLE_SIZES = {"half", "standard", "magnum", "double-magnum", "other"}

errors, warnings = [], []


def check_shape(value, schema, where):
    """Report missing keys, unknown keys, and wrong types. True when all match."""
    if isinstance(schema, dict):
        if not isinstance(value, dict):
            errors.append(f"{where}: must be an object")
            return False
        ok = True
        for key in schema.keys() - value.keys():
            errors.append(f"{where}: missing key '{key}'")
            ok = False
        for key in value.keys() - schema.keys():
            errors.append(f"{where}: unknown key '{key}'")
            ok = False
        for key in schema.keys() & value.keys():
            ok = check_shape(value[key], schema[key], f"{where}.{key}") and ok
        return ok
    # bool is a subclass of int, so it needs its own test.
    if isinstance(value, bool) and bool not in schema or not isinstance(value, schema):
        errors.append(f"{where}: wrong type {type(value).__name__}")
        return False
    return True


def check_date(value, where):
    if value is None:
        return
    try:
        if date.fromisoformat(value).isoformat() != value:
            raise ValueError
    except ValueError:
        errors.append(f"{where}: '{value}' is not a YYYY-MM-DD date")


def check_range(value, low, high, where):
    if value is not None and not low <= value <= high:
        errors.append(f"{where}: {value} is outside {low}-{high}")


def check_choice(value, choices, where):
    if value not in choices:
        errors.append(f"{where}: unexpected value {value!r}")


def check_strings(values, where):
    if not all(isinstance(value, str) for value in values):
        errors.append(f"{where}: must contain only strings")


def check_image(path, folder, where):
    """Return 'local', 'remote', or None."""
    if path is None:
        return None
    if path.startswith("https://"):
        return "remote"
    if not path.startswith("/images/"):
        errors.append(f"{where}: must start with /images/ or https://")
    # Compare real names: macOS ignores case, GitHub Pages does not.
    elif path.removeprefix("/images/") not in {p.name for p in (folder / "images").iterdir()}:
        errors.append(f"{where}: file not found: {folder.name}{path}")
    return "local"


def check_ids(items):
    seen = set()
    for item in items:
        if item["id"] in seen:
            errors.append(f"{item['id']}: duplicate id")
        seen.add(item["id"])
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", item["id"]):
            errors.append(f"{item['id']}: id must be lowercase kebab-case")


def check_whisky(item):
    name, purchase, bottle = item["id"], item["purchase"], item["bottle"]
    price = purchase["price"]
    if not re.search(r"-\d{3}$", name):
        errors.append(f"{name}: id must end with a three-digit suffix")
    check_choice(purchase["purchaseType"], PURCHASE_TYPES, f"{name}.purchaseType")
    check_choice(bottle["status"], STATUSES, f"{name}.status")
    check_range(bottle["remainingPercent"], 0, 100, f"{name}.remainingPercent")
    check_range(item["personal"]["rating"], 0, 5, f"{name}.rating")
    check_strings(item["personal"]["tags"], f"{name}.tags")
    for value, key in (
        (purchase["date"], "purchase.date"), (price["exchangeRateDate"], "exchangeRateDate"),
        (bottle["openedDate"], "openedDate"), (item["createdAt"], "createdAt"),
        (item["updatedAt"], "updatedAt"),
    ):
        check_date(value, f"{name}.{key}")
    for index, entry in enumerate(item["tastings"]):
        where = f"{name}.tastings[{index}]"
        if not check_shape(entry, TASTING, where):
            continue
        check_date(entry["date"], f"{where}.date")
        if entry["review"] is not None and check_shape(entry["review"], REVIEW, f"{where}.review"):
            check_range(entry["review"]["rating"], 0, 5, f"{where}.review.rating")
        if entry["date"] and purchase["date"] and entry["date"] < purchase["date"]:
            warnings.append(f"{name}: tasted {entry['date']}, before the purchase {purchase['date']}")
    if item["tastings"] and bottle["status"] == "sealed":
        warnings.append(f"{name}: has tastings but the bottle is sealed")
    if item["updatedAt"] < item["createdAt"]:
        errors.append(f"{name}: updatedAt is before createdAt")
    if bottle["status"] == "sealed" and bottle["remainingPercent"] not in (100, None):
        warnings.append(f"{name}: sealed but remainingPercent is {bottle['remainingPercent']}")
    if bottle["status"] == "finished" and bottle["remainingPercent"] not in (0, None):
        warnings.append(f"{name}: finished but remainingPercent is {bottle['remainingPercent']}")
    if price["amount"] is not None and price["paidKrw"] is None and price["convertedKrw"] is None:
        warnings.append(f"{name}: no KRW value, so totals leave this bottle out")
    image = item["whisky"]["image"]
    if check_image(image, ROOT / "whisky", f"{name}.image") == "local":
        if not (ROOT / "whisky/images/labels" / Path(image).name).is_file():
            warnings.append(f"{name}: no label crop in whisky/images/labels/")


def check_wine(item):
    """Return the number of bottles left, or None when the history is malformed."""
    name, wine = item["id"], item["wine"]
    types = wine["type"] if isinstance(wine["type"], list) else [wine["type"]]
    check_strings(types, f"{name}.type")
    if not types:
        errors.append(f"{name}.type: must not be empty")
    for value in types:
        if isinstance(value, str):
            check_choice(value, WINE_TYPES, f"{name}.type")
    check_choice(wine["bottle"]["size"], BOTTLE_SIZES, f"{name}.bottle.size")
    check_strings(wine["grapes"], f"{name}.grapes")
    check_strings(wine["foodPairing"], f"{name}.foodPairing")
    check_range(wine["vivino"]["rating"], 0, 5, f"{name}.vivino.rating")
    if wine["vintage"] is not None and wine["isNonVintage"]:
        errors.append(f"{name}: has a vintage but isNonVintage is true")
    check_image(wine["image"], ROOT / "wine", f"{name}.image")

    ok = True
    for key, schema in (("purchases", PURCHASE), ("consumptions", CONSUMPTION)):
        for index, entry in enumerate(item[key]):
            where = f"{name}.{key}[{index}]"
            if not check_shape(entry, schema, where):
                ok = False
                continue
            check_date(entry["date"], f"{where}.date")
            if entry["quantity"] < 1:
                errors.append(f"{where}.quantity: must be at least 1")
            if key == "purchases" and entry["price"]["currency"] != "KRW":
                errors.append(f"{where}: the wine page shows every amount as KRW")
            if key == "consumptions" and entry["review"] is not None:
                if check_shape(entry["review"], REVIEW, f"{where}.review"):
                    check_range(entry["review"]["rating"], 0, 5, f"{where}.review.rating")
    if not ok:
        return None
    if not item["purchases"]:
        errors.append(f"{name}: has no purchases")
        return None
    left = sum(p["quantity"] for p in item["purchases"])
    left -= sum(c["quantity"] for c in item["consumptions"])
    if left < 0:
        errors.append(f"{name}: more bottles consumed than purchased")
    first = min(p["date"] for p in item["purchases"])
    for entry in item["consumptions"]:
        if entry["date"] is not None and entry["date"] < first:
            warnings.append(f"{name}: consumed {entry['date']}, before first purchase {first}")
    return left


def load(path, reformat):
    # Git may check files out with CRLF line endings; that is not a layout problem.
    source = path.read_bytes().decode("utf-8").replace("\r\n", "\n")
    try:
        items = json.loads(source)
    except json.JSONDecodeError as error:
        errors.append(f"{path.name}: invalid JSON: {error}")
        return []
    if not isinstance(items, list):
        errors.append(f"{path.name}: must be an array")
        return []
    standard = json.dumps(items, ensure_ascii=False, indent=2) + "\n"
    if source != standard:
        if reformat:
            path.write_bytes(standard.encode("utf-8"))
            print(f"Formatted {path.relative_to(ROOT)}")
        else:
            warnings.append(f"{path.name}: not in the standard layout; run with --format")
    return items


def valid_items(items, schema, label):
    result = []
    for index, item in enumerate(items):
        name = item.get("id") if isinstance(item, dict) else None
        if check_shape(item, schema, name or f"{label}[{index}]"):
            result.append(item)
    check_ids(result)
    return result


def main():
    if sys.argv[1:] not in ([], ["--format"]):
        sys.exit(__doc__)
    reformat = "--format" in sys.argv
    whiskies = valid_items(load(WHISKY_FILE, reformat), WHISKY, "whisky")
    wines = valid_items(load(WINE_FILE, reformat), WINE, "wine")

    for item in whiskies:
        check_whisky(item)
    left = [check_wine(item) or 0 for item in wines]
    source_ids = [item["sourceId"] for item in wines]
    for value in sorted({v for v in source_ids if source_ids.count(v) > 1}):
        errors.append(f"wine: duplicate sourceId {value}")

    for message in errors:
        print(f"ERROR   {message}")
    for message in warnings:
        print(f"WARNING {message}")
    status = [item["bottle"]["status"] for item in whiskies]
    remote = sum((item["wine"]["image"] or "").startswith("https://") for item in wines)
    print(f"Whisky: {len(whiskies)} records, {status.count('sealed')} sealed, "
          f"{status.count('opened')} opened")
    print(f"Wine: {len(wines)} records, {sum(left)} bottles owned, {remote} remote images, "
          f"next sourceId {max(source_ids, default=0) + 1}")
    print(f"{len(errors)} errors, {len(warnings)} warnings")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
