# -*- coding: utf-8 -*-
"""レビュー一覧ページ（reviews/index.html）を作り直すスクリプト。

使い方（サイトのフォルダで）:
    python3 scripts/gen_reviews.py

データの元:
  - ランキング/index.html の中の FACILITIES（施設名・スコア・料金・slug）
  - data/urls.json（記事の公開日とタイトル）
  - data/furusato-pending.json（返礼品のURL。無い施設は検索と一文）
記事フォルダ（<slug>/index.html）が実際にあるものだけを一覧に載せます。
"""
import re, json, os, html, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seo_meta import apply_document
from furusato_pending import (
    LABEL_OPEN, LABEL_PRESALE, LABEL_SEARCH, NOTE_NONE,
    ichiba_affiliate, load_items,
)

# このスクリプトは <サイトのフォルダ>/scripts/ に置く想定。ひとつ上がサイトのルート。
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

src = open(os.path.join(ROOT, "ランキング/index.html"), encoding="utf-8").read()
FAC = json.loads(re.search(r"var FACILITIES = (\[.*?\]);", src, re.S).group(1))
URLS = json.load(open(os.path.join(ROOT, "data/urls.json"), encoding="utf-8"))

date_by_slug = {x["slug"]: x["date"][:10] for x in URLS}
title_by_slug = {x["slug"]: x["title"] for x in URLS}

# 記事ページが実在する施設だけを対象にする
items = []
for f in FAC:
    slug = f.get("slug")
    if not slug:
        continue
    if not os.path.exists(os.path.join(ROOT, slug, "index.html")):
        continue
    items.append({
        "name": f.get("name") or title_by_slug.get(slug, slug),
        "slug": slug,
        "pref": f.get("pref") or "",
        "price": f.get("price"),
        "yen_h": f.get("yen_h"),
        "min": f.get("min"),
        "total": f.get("total"),
        "cospa": f.get("cospa"),
        "taipa": f.get("taipa"),
        "closed": bool(f.get("closed")),
        "official": f.get("official") or "",
        "stay": bool(f.get("stay")),
        "furusato": bool(f.get("furusato")),
        "furusato_item": f.get("furusato_item") or "",
        "rakuten_travel": f.get("rakuten_travel") or "",
        "date": date_by_slug.get(slug, ""),
    })

# 新着順（同日は総合スコアの高い順）
items.sort(key=lambda x: (x["date"], x["total"] if x["total"] is not None else -1), reverse=True)

COLUMN_SLUG = "サウナのふるさと納税｜実質2000円でととのう、コ"

def e(s):
    return html.escape(str(s if s is not None else ""), quote=True)

def fmt(v):
    if v is None or v == "":
        return "—"
    try:
        return "%.1f" % float(v)
    except (TypeError, ValueError):
        return "—"

def place(x):
    parts = []
    if x["pref"]:
        parts.append(e(x["pref"]))
    if x["min"] not in (None, ""):
        parts.append("主要都市から%s分" % x["min"])
    if x["price"] not in (None, ""):
        yh = ""
        if x["yen_h"] not in (None, ""):
            yh = "（¥%d/h）" % round(float(x["yen_h"]))
        parts.append("平日%s円%s" % (x["price"], yh))
    return " ／ ".join(parts)

from urllib.parse import quote

PENDING = {row.get("facility"): row for row in load_items()}

def rakuten_travel_url(x):
    if x.get("rakuten_travel"):
        return x["rakuten_travel"]
    q = x["name"] + (" " + x["pref"] if x["pref"] else "")
    mall = "https://search.rakuten.co.jp/search/mall/" + quote(q, safe="") + "/"
    return ichiba_affiliate(mall)

def furusato_search_url(x):
    p = re.sub(r"[都府県]", "", x["pref"] or "")
    q = "ふるさと納税 " + (p + " " if p else "") + "サウナ"
    mall = "https://search.rakuten.co.jp/search/mall/" + quote(q, safe="") + "/"
    return ichiba_affiliate(mall)

def furusato_chip(href, label):
    return ('<a class="chip" href="%s" target="_blank" rel="nofollow sponsored noopener" style="border-color:#fb7185;color:#fda4af;">%s</a>'
            % (e(href), e(label)))

def furusato_chips(x):
    row = PENDING.get(x["name"])
    status = (row or {}).get("status")
    item_url = ((row or {}).get("item_url") or "").strip()
    if row and status == "presale" and item_url:
        return furusato_chip(ichiba_affiliate(item_url), LABEL_PRESALE)
    if row and status == "open" and item_url:
        return furusato_chip(ichiba_affiliate(item_url), LABEL_OPEN)
    if x.get("furusato_item") and not (row and status == "none"):
        return furusato_chip(ichiba_affiliate(x["furusato_item"]), LABEL_OPEN)
    return furusato_chip(furusato_search_url(x), LABEL_SEARCH)

def furusato_note(x):
    row = PENDING.get(x["name"])
    if row and row.get("status") == "none":
        return NOTE_NONE
    return ""

rows = []
for x in items:
    href = "/sauna-cospa/" + x["slug"] + "/"
    tag = '<span class="closed-tag">閉店</span>' if x["closed"] else ""
    chips = ""
    if x.get("stay"):
        stay_label = "楽天トラベルで、この宿を見る" if x.get("rakuten_travel") else "楽天で宿を探す"
        chips += ('<a class="chip" href="%s" target="_blank" rel="nofollow sponsored noopener" style="border-color:#38bdf8;color:#7dd3fc;">%s</a>' % (e(rakuten_travel_url(x)), stay_label))
    if x.get("furusato"):
        chips += furusato_chips(x)
    q = x["name"] + ((" " + x["pref"]) if x["pref"] else "")
    chips += ('<a class="chip" href="https://www.google.com/maps/search/?api=1&amp;query=%s"'
              ' target="_blank" rel="noopener">MAP</a>' % quote(q, safe=""))
    if x["official"]:
        chips += ('<a class="chip" href="%s" target="_blank" rel="noopener">公式</a>' % e(x["official"]))
    subs = ('<span class="c-cospa">コスパ<b>{c}</b></span>'
            '<span class="c-total">総合<b>{t}</b></span>'
            '<span class="c-taipa">タイパ<b>{p}</b></span>').format(
                t=fmt(x["total"]), c=fmt(x["cospa"]), p=fmt(x["taipa"]))
    rows.append(
        '      <div class="rank-row has-link">'
        '<div class="pos num">{date}</div>'
        '<div class="info">'
        '<div class="nm"><a class="name-link" href="{href}">{name} <span class="go-arrow">›</span></a>{tag}</div>'
        '<div class="pl">{place} <span style="white-space:nowrap;margin-left:6px;">{chips}</span>{note}</div>'
        '<div class="subs-sp">{subs}</div>'
        '</div>'
        '<div class="subs">{subs}</div>'
        '<div class="score num">{cospa}<span class="s">COST PERF.</span></div>'
        '</div>'.format(
            date=e(x["date"][5:].replace("-", ".")), href=quote(href, safe="/"), name=e(x["name"]),
            tag=tag, place=place(x), chips=chips,
            note=(' <span style="color:#9e9378;font-size:12px;">%s</span>' % e(furusato_note(x))) if x.get("furusato") and furusato_note(x) else "",
            subs=subs, cospa=fmt(x["cospa"])))

column_row = ""
if os.path.exists(os.path.join(ROOT, COLUMN_SLUG, "index.html")):
    column_row = (
        '      <div class="rank-row has-link">'
        '<div class="pos num">{date}</div>'
        '<div class="info">'
        '<div class="nm"><a class="name-link" href="{href}">{title} <span class="go-arrow">›</span></a></div>'
        '<div class="pl">コラム ／ 返礼品・楽天トラベルでととのう、コスパのはなし</div>'
        '</div>'
        '</div>'.format(
            date=e(date_by_slug.get(COLUMN_SLUG, "")[5:].replace("-", ".")),
            href=quote("/sauna-cospa/" + COLUMN_SLUG + "/", safe="/"),
            title=e(title_by_slug.get(COLUMN_SLUG, "サウナのふるさと納税"))))

DESC = "私は、実際に足を運んで、同じ10の視点で採点した。全国%d軒の正直レビューを、新しいものから並べている。コスパ・総合・タイパのスコアつきだ。総合は値段を加味しない。" % len(items)

page = """<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>サウナ正直レビュー一覧｜GOMIRACHELIN</title>
  <meta name="description" content="{desc}">
  <link rel="canonical" href="https://gomirachelin.github.io/sauna-cospa/reviews/">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Shippori+Mincho:wght@600;700;800&family=Zen+Kaku+Gothic+New:wght@400;500&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/sauna-cospa/css/site.css">
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-GTF2GM6DNJ"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){{dataLayer.push(arguments);}}
    gtag('js', new Date());
    gtag('config', 'G-GTF2GM6DNJ');
  </script>
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2843806161564391" crossorigin="anonymous"></script>
  <style>
    /* 順位ではなく公開日を出すので、左カラムは小さめ・グレーで統一する */
    .ranking-static .rank-list[data-metric="cospa"] .rank-row .pos,
    .ranking-static .rank-list[data-metric="cospa"] .rank-row:nth-child(-n+3) .pos{{
      font-size:12px;min-width:46px;color:#7a756a;padding-top:6px;letter-spacing:1px;
    }}
  </style>
</head>
<body>
<input type="checkbox" id="nav-check">
<header class="site-header">
  <div class="wrap nav">
    <a class="brand" href="/sauna-cospa/">
      <span class="mark">G</span>
      <span>
        <b>GOMIRACHELIN</b>
        <span class="tag">Sauna Guide</span>
      </span>
    </a>
    <button class="nav-toggle" type="button" onclick="document.getElementById('nav-check').click()" aria-label="メニュー">MENU</button>
    <nav class="nav-links" aria-label="メインメニュー">
        <a href="/sauna-cospa/why/">WHY</a>
        <a href="/sauna-cospa/how/">HOW</a>
        <a href="/sauna-cospa/ランキング/">RANKING</a>
        <a href="/sauna-cospa/reviews/" class="is-active">REVIEWS</a>
        <a href="/sauna-cospa/map/">AREA</a>
        <a href="/sauna-cospa/world/">WORLD</a>
        <a href="/sauna-cospa/sauna-university/">UNIVERSITY</a>
        <a href="/sauna-cospa/お問い合わせ/">CONTACT</a>
    </nav>
  </div>
</header>
<main class="page-main"><article class="entry">
  <header class="entry-head">
    <p class="kicker">GOMIRACHELIN</p>
    <h1>REVIEWS</h1>
  </header>
  <div class="entry-body">
<h2 style="color:#d4a017;font-size:1.3em;">一軒ずつ、正直に。</h2>
<p>私は、実際に足を運んで、01 サウナ室、02 水風呂、03 休憩、04 動線、05 ロウリュ、06 スパ内施設、07 スパ外施設、08 清潔さ、09 独自性、10 ホスピタリティの10の視点で採点している。全{n}軒だ。新しく書いたものから、順に並べた。</p>
<p>点数の高い順に見たいときは<a href="/sauna-cospa/%E3%83%A9%E3%83%B3%E3%82%AD%E3%83%B3%E3%82%B0/">RANKING（ランキング）</a>へ。エリア、宿泊（楽天トラベル）、ふるさと納税から探すなら<a href="/sauna-cospa/map/">AREA</a>だ。10の視点を一つずつ見比べるなら<a href="/sauna-cospa/10%E9%A0%85%E7%9B%AE%E5%88%A5%E3%83%A9%E3%83%B3%E3%82%AD%E3%83%B3%E3%82%B0/">EVALUATION</a>へ進める。</p>
<p>返礼品と、泊まれる宿は<a href="/sauna-cospa/%E3%82%B5%E3%82%A6%E3%83%8A%E3%81%AE%E3%81%B5%E3%82%8B%E3%81%95%E3%81%A8%E7%B4%8D%E7%A8%8E%EF%BD%9C%E5%AE%9F%E8%B3%AA2000%E5%86%86%E3%81%A7%E3%81%A8%E3%81%A8%E3%81%AE%E3%81%86%E3%80%81%E3%82%B3/">ふるさと納税ガイド</a>から、問い合わせなしで、そのまま選べる。</p>
</div>
<section class="ranking-static" id="reviews" aria-label="サウナレビュー一覧">
  <div class="section-head">
    <div class="label">ALL REVIEWS</div>
    <h2 class="mincho">サウナ正直レビュー</h2>
    <p>新着順 ／ コスパ・総合・タイパのスコアつき</p>
    <p class="score-note">大きい数字はコスパだ。総合は値段を加味しない総合点で、10項目の合計だ。コスパは、その質を料金と照らした点数だ。</p>
  </div>
  <div class="rank-list" data-metric="cospa">
{rows}
  </div>
  <p class="more-note num">全 {n} 施設</p>
{columnblock}
  <div class="more-link">
    <a href="/sauna-cospa/%E3%83%A9%E3%83%B3%E3%82%AD%E3%83%B3%E3%82%B0/">RANKING ›</a>
  </div>
  <p class="foot-note">点数は管理人の主観による評価です ／ 掲載スコアは訪問時点のもの ／ ※当サイトはアフィリエイトプログラムを利用しています</p>
</section>
</article></main>
<footer class="site-footer">
  <div class="wrap">
    <div class="footer-brand">
      <div class="gold-rule"></div>
      <div class="name">GOMIRACHELIN</div>
      <div class="sub">Cospa Sauna Guide</div>
    </div>
    <ul class="footer-links">
          <li><a href="/sauna-cospa/why/">WHY</a></li>
          <li><a href="/sauna-cospa/how/">HOW</a></li>
          <li><a href="/sauna-cospa/%E3%83%A9%E3%83%B3%E3%82%AD%E3%83%B3%E3%82%B0/">RANKING</a></li>
          <li><a href="/sauna-cospa/10%E9%A0%85%E7%9B%AE%E5%88%A5%E3%83%A9%E3%83%B3%E3%82%AD%E3%83%B3%E3%82%B0/">EVALUATION</a></li>
          <li><a href="/sauna-cospa/reviews/">REVIEWS</a></li>
          <li><a href="/sauna-cospa/map/">AREA</a></li>
          <li><a href="/sauna-cospa/world/">WORLD</a></li>
          <li><a href="/sauna-cospa/sauna-university/">UNIVERSITY</a></li>
          <li><a href="/sauna-cospa/サウナのふるさと納税｜実質2000円でととのう、コ/">ふるさと納税</a></li>
          <li><a href="/sauna-cospa/%E3%81%8A%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B/">CONTACT</a></li>
          <li><a href="/sauna-cospa/%E9%81%8B%E5%96%B6%E8%80%85%E6%83%85%E5%A0%B1/">運営者情報</a></li>
          <li><a href="/sauna-cospa/%E3%83%97%E3%83%A9%E3%82%A4%E3%83%90%E3%82%B7%E3%83%BC%E3%83%9D%E3%83%AA%E3%82%B7%E3%83%BC/">プライバシーポリシー</a></li>
          <li><a href="/sauna-cospa/%E5%85%8D%E8%B2%AC%E4%BA%8B%E9%A0%85/">免責事項</a></li>
    </ul>
    <p class="footer-note">Amazonのアソシエイトとして、GOMIRACHELINは適格販売により収入を得ています。</p>
    <p class="footer-copy">© 2026 GOMIRACHELIN　コスパで選ぶ、全国サウナ正直ガイド</p>
  </div>
</footer>
</body>
</html>
"""

columnblock = ""
if column_row:
    columnblock = ('  <div class="section-head" style="margin-top:56px;">\n'
                   '    <div class="label">COLUMN</div>\n'
                   '    <h2 class="mincho">コラム</h2>\n'
                   '  </div>\n'
                   '  <div class="rank-list" data-metric="cospa">\n'
                   + column_row + '\n  </div>\n')

out = page.format(desc=e(DESC), rows="\n".join(rows), n=len(items), columnblock=columnblock)
out = apply_document(out, "reviews/index.html")
os.makedirs(os.path.join(ROOT, "reviews"), exist_ok=True)
open(os.path.join(ROOT, "reviews/index.html"), "w", encoding="utf-8").write(out)
print("生成しました: reviews/index.html  施設 %d 件 / コラム %d 件" % (len(items), 1 if column_row else 0))
