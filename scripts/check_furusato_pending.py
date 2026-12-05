#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""data/furusato-pending.json の返礼品ページを開き、寄付できるか表示する。

使い方（サイトのフォルダで）:

    python3 scripts/check_furusato_pending.py
    python3 scripts/check_furusato_pending.py --apply

表示だけならファイルは変えない。--apply のときだけ書き換える。
寄付を申し込むボタンがあれば status を open にする。
ボタンが無く「販売期間前」なら status を presale にする。
どちらか判定できた行だけ checked_at を今日にする。
status が none の行と、item_url が空の行は見に行かない。
新しい返礼品を探すのは、この脚本の仕事ではない。

楽天は、プログラムからの直接アクセスを止めることがある。
そのときは、入っている Chrome でページを開いて同じ判定をする。
受付中のページにも「販売期間前です」が残ることがある。
ボタンがあるときは open とする。草加健康センターの受付中ページと同じだ。

判定のあと、画面へ出すには次を実行する。

    python3 scripts/build_rankings.py
    python3 scripts/build_map_data.py
    python3 scripts/gen_reviews.py
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from furusato_pending import DATA_PATH, classify_html

JST = timezone(timedelta(hours=9))
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
)


def today() -> str:
    return datetime.now(JST).date().isoformat()


def fetch_direct(url: str) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": UA,
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "ja,en;q=0.8",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as response:
            return response.read().decode("utf-8", "replace")
    except Exception:
        return ""


def fetch_chrome(url: str) -> str:
    chrome = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
    if not chrome:
        return ""
    with tempfile.TemporaryDirectory(prefix="furusato-chrome-") as profile:
        command = [
            "timeout", "40", chrome,
            "--headless=new", "--disable-gpu", "--no-sandbox",
            "--user-data-dir=" + profile,
            "--timeout=25000", "--dump-dom", url,
        ]
        try:
            completed = subprocess.run(command, capture_output=True, timeout=50)
        except subprocess.TimeoutExpired:
            return ""
        return completed.stdout.decode("utf-8", "replace")


def fetch_page(url: str) -> tuple[str, str]:
    html = fetch_direct(url)
    if classify_html(html) != "unknown":
        return html, "direct"
    html = fetch_chrome(url)
    if html:
        return html, "chrome"
    return "", "none"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="判定できた行だけ status と checked_at を書き換える")
    args = parser.parse_args()

    payload = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    items = payload.get("items")
    if not isinstance(items, list):
        print("items が配列ではありません", file=sys.stderr)
        return 1

    stamp = today()
    report = []
    changed = False
    for row in items:
        facility = row.get("facility")
        item_url = (row.get("item_url") or "").strip()
        before = row.get("status")
        if before == "none" or not item_url:
            report.append({
                "facility": facility,
                "item_url": item_url,
                "donation": "skipped",
                "status": before,
                "changed": False,
                "via": "",
            })
            continue
        html, via = fetch_page(item_url)
        donation = classify_html(html)
        did_change = False
        if args.apply and donation in ("open", "presale"):
            if row.get("status") != donation or row.get("checked_at") != stamp:
                did_change = True
            row["status"] = donation
            row["checked_at"] = stamp
            changed = changed or did_change
        report.append({
            "facility": facility,
            "item_url": item_url,
            "donation": donation,
            "status": row.get("status"),
            "changed": did_change,
            "via": via,
        })

    if args.apply and changed:
        DATA_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(json.dumps({"checked_at": stamp, "applied": bool(args.apply), "items": report}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, RuntimeError) as error:
        print("ERROR: %s" % error, file=sys.stderr)
        raise SystemExit(1)
