# -*- coding: utf-8 -*-
"""販売前だった返礼品の控え。data/furusato-pending.json を正本にする。

status
  open     寄付ボタンが出ている。ボタンは「この返礼品を見る」。
  presale  ページはあるが、寄付ボタンが無く「販売期間前」。受付前と書く。
  none     この施設の返礼品は、今はない。検索ボタンと、その一文だけ出す。

別の店の返礼品を、代わりとして出してはいけない。
ファイルに alt_url が残っていても、画面には出さない。
"""
from __future__ import annotations

import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "furusato-pending.json"
ICHIBA_AFL = "552f7156.e8f8ce60.552f7157.25972113"

LABEL_OPEN = "楽天ふるさと納税で、この返礼品を見る"
LABEL_PRESALE = "返礼品のページを見る（寄付の受付はまだ始まっていない）"
LABEL_SEARCH = "楽天ふるさと納税で探す"
NOTE_NONE = "この施設の返礼品は、今はない。出たら、ここに載せる。"


def ichiba_affiliate(item_url: str) -> str:
    enc = quote(item_url, safe="")
    return "https://hb.afl.rakuten.co.jp/hgc/%s/?pc=%s&m=%s" % (ICHIBA_AFL, enc, enc)


def load_items() -> list[dict]:
    if not DATA_PATH.exists():
        return []
    payload = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    items = payload.get("items")
    if not isinstance(items, list):
        raise RuntimeError("furusato-pending.json の items が配列ではありません")
    return items


def classify_html(html: str) -> str:
    """寄付ボタンがあれば open。ボタンが無く販売期間前なら presale。

    受付中のページにも「販売期間前です」という文字が残ることがある。
    草加健康センターの受付中ページと同じで、ボタンがあるほうを優先する。
    """
    if not html or len(html) < 800 or html.lstrip().startswith("Reference"):
        return "unknown"
    donate = (
        'aria-label="寄付を申し込む"' in html
        or ">寄付を申し込む<" in html
        or "カートに入れる" in html
    )
    presale = "販売期間前" in html
    if donate:
        return "open"
    if presale:
        return "presale"
    return "unknown"


def public_fields(row: dict) -> dict:
    """画面用のフィールド。空なら、この施設は控えに無い。"""
    status = row.get("status")
    item_url = (row.get("item_url") or "").strip()
    fields: dict = {}
    if status in ("open", "presale") and item_url:
        fields["furusato_item"] = item_url
        fields["furusato_status"] = status
    elif status == "none":
        fields["furusato_status"] = "none"
        fields["furusato_note"] = NOTE_NONE
    return fields


def apply_to_facilities(facilities: list[dict]) -> None:
    by_name = {row.get("facility"): row for row in load_items()}
    for facility in facilities:
        row = by_name.get(facility.get("name"))
        if not row:
            continue
        for key in ("furusato_alt", "furusato_alt_scope", "furusato_alt_label"):
            facility.pop(key, None)
        fields = public_fields(row)
        if fields.get("furusato_status") == "none":
            facility.pop("furusato_item", None)
        facility.update(fields)
