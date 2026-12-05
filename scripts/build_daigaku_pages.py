# -*- coding: utf-8 -*-
"""サウナ大学の無料レッスンと用語を、1ページずつのHTMLにする。

使い方（サイトのフォルダで）:
    python3 scripts/build_daigaku_pages.py

中身の正本は sauna-daigaku.html の CONTENT（無料レッスン）と GLOSSARY。
このスクリプトは daigaku/ 以下のHTML、サウナ大学の目次リンク、sitemap.xml を作り直す。
作ったHTMLはそのまま GitHub Pages に置ける。公開時にこのスクリプトは動かさない。

有料の経営ゼミは、目次に既にあるタイトルと導入だけを残す。講義本文は出さない。
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
from urllib.parse import quote
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape as xml_escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PREFIX = "/sauna-cospa"
SITE = "https://gomirachelin.github.io" + PREFIX + "/"
HUB = SITE + "sauna-daigaku.html"
HUB_PATH = PREFIX + "/sauna-daigaku.html"
OG_IMAGE = SITE + "assets/images/og-default.png"
OG_ALT = "GOMIRACHELIN — コスパで選ぶ、全国サウナ正直ガイド"
LASTMOD = "2026-11-29"
GA_ID = "G-GTF2GM6DNJ"
ADS_SNIPPET = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2843806161564391" crossorigin="anonymous"></script>'
FONT_CSS = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Shippori+Mincho:wght@600;700;800&family=Zen+Kaku+Gothic+New:wght@400;500&display=swap"
ATMO_LESSON = """<figure class="atmosphere">
<img src="/sauna-cospa/assets/images/atmosphere/stone.jpg" alt="" width="1400" height="1050" loading="lazy" decoding="async">
<figcaption>装飾用のイメージです。実在の施設の写真ではありません。</figcaption>
</figure>"""
ATMO_GLOSS = """<figure class="atmosphere atmosphere--gloss">
<img src="/sauna-cospa/assets/images/atmosphere/water.jpg" alt="" width="1400" height="1050" loading="lazy" decoding="async">
<figcaption>装飾用のイメージです。実在の施設の写真ではありません。</figcaption>
</figure>"""

FURUSATO = PREFIX + "/サウナのふるさと納税｜実質2000円でととのう、コ/"
REVIEWS = PREFIX + "/reviews/"
BOOK = "https://www.amazon.co.jp/dp/447811031X?tag=gomirachelin-22"
WHISK = "https://www.amazon.co.jp/s?k=はじめてのウィスキング&tag=gomirachelin-22"
HAT_AMZ = "https://www.amazon.co.jp/s?k=サウナハット&tag=gomirachelin-22"
TENT = "https://www.amazon.co.jp/s?k=テントサウナ&tag=gomirachelin-22"
CO_CHECKER = "https://www.amazon.co.jp/s?k=一酸化炭素チェッカー&tag=gomirachelin-22"
STOVE = "https://www.amazon.co.jp/s?k=サウナ+薪ストーブ&tag=gomirachelin-22"
ADVISER = "https://sauna.or.jp/licences/adviser/"

TIER_ORDER = ["t1", "t2", "t3", "t4"]
TIER_LABEL = {
    "t1": "下段（初級）",
    "t2": "中段（中級）",
    "t3": "上段（上級）",
    "t4": "ストーブ前（マスター）",
}
TIER_BLURB = {
    "t1": "サウナデビューの基本、サ飯、聖地めぐり。",
    "t2": "ととのう科学、水風呂、ストーブ、設計、資格。",
    "t3": "世界の入浴文化、神話と禊、瞑想、テント・バレル。",
    "t4": "熱の物理学、論文講読、経営学、小屋建築。",
}
DISCLAIMER = (
    "※ 各資格・検定・施設・料金・研究データの情報は執筆時点のものです。"
    "健康に関する記述は一般的な情報であり、診断・治療に代わるものではありません。"
    "受験・訪問・実践の前には必ず各団体・各施設・専門家にご確認ください。"
    "当サイトはアフィリエイトプログラムを利用しています。"
)

HEADER = """<input type="checkbox" id="nav-check">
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
        <a href="/sauna-cospa/reviews/">REVIEWS</a>
        <a href="/sauna-cospa/map/">AREA</a>
        <a href="/sauna-cospa/world/">WORLD</a>
        <a href="/sauna-cospa/sauna-university/" class="is-active">UNIVERSITY</a>
        <a href="/sauna-cospa/お問い合わせ/">CONTACT</a>
    </nav>
  </div>
</header>"""

FOOTER = """<footer class="site-footer">
  <div class="wrap">
    <div class="footer-brand">
      <div class="gold-rule"></div>
      <div class="name">GOMIRACHELIN</div>
      <div class="sub">Cospa Sauna Guide</div>
    </div>
    <ul class="footer-links">
          <li><a href="/sauna-cospa/why/">WHY</a></li>
          <li><a href="/sauna-cospa/how/">HOW</a></li>
          <li><a href="/sauna-cospa/ランキング/">RANKING</a></li>
          <li><a href="/sauna-cospa/10項目別ランキング/">EVALUATION</a></li>
          <li><a href="/sauna-cospa/reviews/">REVIEWS</a></li>
          <li><a href="/sauna-cospa/map/">AREA</a></li>
          <li><a href="/sauna-cospa/world/">WORLD</a></li>
          <li><a href="/sauna-cospa/sauna-university/">UNIVERSITY</a></li>
          <li><a href="/sauna-cospa/サウナのふるさと納税｜実質2000円でととのう、コ/">ふるさと納税</a></li>
          <li><a href="/sauna-cospa/お問い合わせ/">CONTACT</a></li>
          <li><a href="/sauna-cospa/運営者情報/">運営者情報</a></li>
          <li><a href="/sauna-cospa/プライバシーポリシー/">プライバシーポリシー</a></li>
          <li><a href="/sauna-cospa/免責事項/">免責事項</a></li>
    </ul>
    <p class="footer-note">Amazonのアソシエイトとして、GOMIRACHELINは適格販売により収入を得ています。</p>
    <p class="footer-copy">© 2026 GOMIRACHELIN　コスパで選ぶ、全国サウナ正直ガイド</p>
  </div>
</footer>"""


def lesson_href(lesson_id):
    return PREFIX + "/daigaku/" + lesson_id + "/"


def glossary_href(slug):
    return PREFIX + "/daigaku/yogo/" + slug + "/"


def gloss_slug(reading, used):
    """用語の読み（ローマ字）から、フォルダ名にする。"""
    text = unicodedata.normalize("NFKD", reading or "")
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    if not text:
        text = "term"
    base = text
    n = 2
    while text in used:
        text = f"{base}-{n}"
        n += 1
    used.add(text)
    return text


def glossary_slugs(items):
    used = set()
    return [gloss_slug(item.get("r") or "", used) for item in items]


def strip_tags(value):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", value or "")).strip()


def esc(value):
    return html.escape(strip_tags(value), quote=True)


def text_esc(value):
    return (value or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def attr(value):
    return html.escape(value or "", quote=True)


def plain(value):
    text = html.unescape(strip_tags(value))
    return re.sub(r"\s+", " ", text).strip()


def clip_sentence(text, limit=120):
    text = re.sub(r"\s+", " ", text or "").strip()
    if len(text) <= limit:
        return text
    cut = text[:limit]
    for mark in ("。", "！", "？"):
        idx = cut.rfind(mark)
        if idx >= 40:
            return cut[: idx + 1]
    idx = cut.rfind("、")
    if idx >= 40:
        return cut[:idx] + "…"
    return cut.rstrip() + "…"


def canonical_of(rel_href):
    """/sauna-cospa/daigaku/l16-1/ を絶対URLにする。"""
    path = rel_href
    if not path.startswith(PREFIX + "/"):
        raise RuntimeError("サイト内パスではありません: " + rel_href)
    tail = path[len(PREFIX) :]
    parts = tail.split("/")
    encoded = "/".join(quote(part, safe="").lower() if part else "" for part in parts)
    return "https://gomirachelin.github.io" + PREFIX + encoded


def extract():
    script = r"""
const fs = require("fs");
const vm = require("vm");
const html = fs.readFileSync(process.argv[1], "utf8");
function grab(startMarker, endMarker) {
  const s = html.indexOf(startMarker);
  if (s < 0) throw new Error("missing " + startMarker);
  const e = html.indexOf(endMarker, s);
  if (e < 0) throw new Error("missing end " + startMarker);
  return html.slice(s, e);
}
const pieces = [
  grab("const CONTENT = ", "}; // === end CONTENT ===") + "}",
  grab("const GLOSSARY = ", "const SENSEI_KB"),
  grab("const ZEMI_LECTURES=", "\nconst ZEMI_NOTE_URL"),
].join("\n");
const tail = `
const BODY_KEYS = ["blocks", "body", "text", "html", "content", "code", "password"];
for (const mod of ZEMI_LECTURES) {
  for (const lesson of (mod.lessons || [])) {
    for (const key of BODY_KEYS) {
      if (lesson && Object.prototype.hasOwnProperty.call(lesson, key)) {
        throw new Error("paid lecture body field: " + key);
      }
    }
  }
}
const chapters = CONTENT.chapters.map(ch => ({
  id: ch.id,
  tier: ch.tier,
  title: ch.title,
  subtitle: ch.subtitle || "",
  desc: ch.desc || "",
  lessons: (ch.lessons || []).map(ls => ({
    id: ls.id,
    title: ls.title,
    blocks: ls.blocks || [],
    sources: (ls.sources || []).map(s => ({label: s.label || "", url: s.url || "", icon: s.icon || ""})),
    quiz: (ls.quiz || []).map(q => ({q: q.q, choices: q.choices, answer: q.answer, explain: q.explain || ""}))
  }))
}));
const glossary = GLOSSARY.map(g => ({t: g.t, r: g.r, d: g.d}));
const zemi = ZEMI_LECTURES.map(m => ({
  title: m.title,
  subtitle: m.subtitle || "",
  intro: m.intro || "",
  lessons: (m.lessons || []).map(l => l.title)
}));
process.stdout.write(JSON.stringify({chapters, glossary, zemi}));
`;
vm.runInThisContext(pieces + "\n" + tail);
"""
    path = os.path.join(ROOT, "sauna-daigaku.html")
    try:
        out = subprocess.check_output(["node", "-e", script, path], stderr=subprocess.STDOUT)
    except subprocess.CalledProcessError as exc:
        sys.stderr.write(exc.output.decode("utf-8", "replace"))
        raise SystemExit("サウナ大学のデータの取り出しに失敗しました")
    return json.loads(out.decode("utf-8"))


def validate(data):
    ids = []
    for ch in data["chapters"]:
        if not re.fullmatch(r"ch\d+", ch["id"]):
            raise SystemExit("章IDが想定外です: " + ch["id"])
        if ch["tier"] not in TIER_LABEL:
            raise SystemExit("段が想定外です: " + ch["tier"])
        for ls in ch["lessons"]:
            if not re.fullmatch(r"l\d+-\d+", ls["id"]):
                raise SystemExit("レッスンIDが想定外です: " + str(ls.get("id")))
            ids.append(ls["id"])
            for block in ls["blocks"]:
                if block.get("type") not in ("p", "h", "list", "note", "quote", "statbig"):
                    raise SystemExit(ls["id"] + " に未知の本文タイプ: " + str(block.get("type")))
                blob = json.dumps(block, ensure_ascii=False).lower()
                if "<script" in blob or "javascript:" in blob:
                    raise SystemExit(ls["id"] + " にスクリプトがあります")
    if len(ids) != len(set(ids)):
        raise SystemExit("レッスンIDが重複しています")
    terms = [g["t"] for g in data["glossary"]]
    if len(terms) != len(set(terms)):
        raise SystemExit("用語名が重複しています")
    slugs = glossary_slugs(data["glossary"])
    for slug in slugs:
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
            raise SystemExit("用語のフォルダ名が想定外です: " + slug)
    return slugs


def ordered_records(data):
    """下段からストーブ前へ、ファイルに出てくる章の順。"""
    rows = []
    for tier in TIER_ORDER:
        for ch in data["chapters"]:
            if ch["tier"] != tier:
                continue
            for index, ls in enumerate(ch["lessons"]):
                rows.append({"chapter": ch, "lesson": ls, "index": index})
    return rows


def lesson_plain(lesson):
    chunks = []
    for block in lesson["blocks"]:
        kind = block.get("type")
        if kind in ("p", "h", "note", "quote"):
            chunks.append(plain(block.get("text") or ""))
            if block.get("small"):
                chunks.append(plain(block.get("small")))
        elif kind == "list":
            chunks.extend(plain(item) for item in block.get("items") or [])
        elif kind == "statbig":
            for item in block.get("items") or []:
                chunks.append(plain(item.get("b") or ""))
                chunks.append(plain(item.get("s") or ""))
    for quiz in lesson.get("quiz") or []:
        chunks.append(plain(quiz.get("q") or ""))
        chunks.append(plain(quiz.get("explain") or ""))
        chunks.extend(plain(choice) for choice in quiz.get("choices") or [])
    return "\n".join(chunks)


def describe_lesson(lesson, chapter):
    for block in lesson["blocks"]:
        if block.get("type") == "p" and plain(block.get("text") or ""):
            return clip_sentence(plain(block.get("text")))
    for block in lesson["blocks"]:
        if block.get("type") in ("note", "quote", "h") and plain(block.get("text") or ""):
            return clip_sentence(plain(block.get("text")))
    return clip_sentence(chapter.get("desc") or lesson["title"])


def render_blocks(blocks):
    parts = []
    for block in blocks:
        kind = block.get("type")
        if kind == "p":
            parts.append(f"<p>{block.get('text') or ''}</p>")
        elif kind == "h":
            parts.append(f"<h2>{text_esc(block.get('text') or '')}</h2>")
        elif kind == "list":
            items = "".join(f"<li>{item}</li>" for item in block.get("items") or [])
            parts.append(f"<ul>{items}</ul>")
        elif kind == "note":
            cls = "note"
            if block.get("warn"):
                cls += " warn"
            if block.get("cool"):
                cls += " cool"
            parts.append(f'<aside class="{cls}">{block.get("text") or ""}</aside>')
        elif kind == "quote":
            small = f"<small>{text_esc(block.get('small') or '')}</small>" if block.get("small") else ""
            parts.append(f'<blockquote class="quote">{text_esc(block.get("text") or "")}{small}</blockquote>')
        elif kind == "statbig":
            cells = []
            for item in block.get("items") or []:
                cells.append(
                    f'<div class="s"><b>{text_esc(item.get("b") or "")}</b>'
                    f'<span>{text_esc(item.get("s") or "")}</span></div>'
                )
            parts.append(f'<div class="statbig">{"".join(cells)}</div>')
    return "\n".join(parts)


def render_quiz(quiz):
    if not quiz:
        return ""
    parts = [
        '<section class="quiz-static">',
        "<h2>理解度チェック</h2>",
        "<p>アプリでは全問正解でこのレッスンを完了できます。ここでは問題と解説をそのまま読めます。</p>",
    ]
    for number, item in enumerate(quiz, 1):
        parts.append(f"<h3>問{number}</h3>")
        parts.append(f"<p>{text_esc(item.get('q') or '')}</p>")
        parts.append("<ol>")
        for choice_index, choice in enumerate(item.get("choices") or []):
            if choice_index == item.get("answer"):
                parts.append(f'<li>{text_esc(choice)} <span class="mark">正解</span></li>')
            else:
                parts.append(f"<li>{text_esc(choice)}</li>")
        parts.append("</ol>")
        if item.get("explain"):
            parts.append(f'<p>{item.get("explain")}</p>')
    parts.append("</section>")
    return "\n".join(parts)


def render_sources(sources):
    if not sources:
        return ""
    parts = ['<section class="sources">', "<h2>出典・参考リンク</h2>", "<ul>"]
    for source in sources:
        url = source.get("url") or ""
        external = url.startswith("http://") or url.startswith("https://")
        rel = "noopener sponsored" if "amazon.co.jp" in url or "tag=gomirachelin-22" in url else "noopener"
        target = ' target="_blank"' if external else ""
        rel_attr = f' rel="{rel}"' if external else ""
        parts.append(
            f'<li><a href="{attr(url)}"{target}{rel_attr}>{text_esc(source.get("label") or url)}</a></li>'
        )
    parts.append("</ul></section>")
    return "\n".join(parts)


def product_link(chapter, text, source_urls):
    cid = chapter["id"]
    choice = None
    if cid in ("ch2", "ch6", "ch11", "ch18"):
        choice = (BOOK, "医者が教えるサウナの教科書（Amazon）")
    elif cid == "ch7":
        choice = (WHISK, "はじめてのウィスキング（Amazon）")
    elif cid == "ch12":
        choice = (HAT_AMZ, "サウナハットをAmazonで探す")
    elif cid == "ch8":
        choice = (ADVISER, "サウナ・スパ健康アドバイザー（公式）")
    elif cid in ("ch14", "ch40", "ch43"):
        if "一酸化炭素" in text:
            choice = (CO_CHECKER, "一酸化炭素チェッカーをAmazonで探す")
        elif cid in ("ch14", "ch40") and "テントサウナ" in text:
            choice = (TENT, "テントサウナをAmazonで探す")
        elif cid == "ch43" and "ストーブ" in text:
            choice = (STOVE, "サウナ用薪ストーブをAmazonで探す")
    if not choice or choice[0] in source_urls:
        return None
    return choice


def related_links(chapter, text, source_urls):
    links = []

    def add(href, label):
        if any(item[0] == href for item in links):
            return
        if len(links) >= 3:
            return
        links.append((href, label))

    if "ふるさと納税" in text:
        add(FURUSATO, "サウナのふるさと納税ガイド")
    if chapter["id"] == "ch13":
        add(REVIEWS, "正直レビュー一覧")
    product = product_link(chapter, text, source_urls)
    if product:
        add(product[0], product[1])
    return links


def render_related(links):
    if not links:
        return ""
    parts = ['<section class="related">', "<h2>あわせて読む</h2>", "<ul>"]
    for href, label in links:
        external = href.startswith("http://") or href.startswith("https://")
        target = ' target="_blank"' if external else ""
        rel = ""
        if external and ("amazon.co.jp" in href or "tag=gomirachelin-22" in href):
            rel = ' rel="noopener sponsored"'
        elif external:
            rel = ' rel="noopener"'
        parts.append(f'<li><a href="{attr(href)}"{target}{rel}>{text_esc(label)}</a></li>')
    parts.append("</ul></section>")
    return "\n".join(parts)


def jsonld(graph):
    data = {"@context": "https://schema.org", "@graph": graph}
    raw = json.dumps(data, ensure_ascii=False, indent=2)
    return raw.replace("<", "\\u003c")


def org_node():
    return {
        "@type": "Organization",
        "@id": SITE + "#organization",
        "name": "GOMIRACHELIN",
        "url": SITE,
        "logo": {"@type": "ImageObject", "url": OG_IMAGE},
        "description": "コスパで選ぶ、全国サウナの正直レビューメディア",
    }


def crumb_node(items):
    return {
        "@type": "BreadcrumbList",
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": index,
                "name": name,
                "item": url,
            }
            for index, (name, url) in enumerate(items, 1)
        ],
    }


def seo_head(title, desc, canonical, graph, prev_url, next_url):
    ld = jsonld(graph)
    prev = f'\n<link rel="prev" href="{attr(prev_url)}">' if prev_url else ""
    nxt = f'\n<link rel="next" href="{attr(next_url)}">' if next_url else ""
    return f"""<title>{attr(title)}</title>
<meta name="description" content="{attr(desc)}">
<link rel="canonical" href="{attr(canonical)}">
<!-- seo:start -->
<meta property="og:locale" content="ja_JP">
<meta property="og:site_name" content="GOMIRACHELIN">
<meta property="og:type" content="article">
<meta property="og:title" content="{attr(title)}">
<meta property="og:description" content="{attr(desc)}">
<meta property="og:url" content="{attr(canonical)}">
<meta property="og:image" content="{OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{attr(OG_ALT)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{attr(title)}">
<meta name="twitter:description" content="{attr(desc)}">
<meta name="twitter:image" content="{OG_IMAGE}">
<link rel="icon" href="/sauna-cospa/sauna-icon-180.png">
<!-- seo:end -->
<script type="application/ld+json">
{ld}
</script>{prev}{nxt}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="{FONT_CSS}" rel="stylesheet">
<link rel="stylesheet" href="/sauna-cospa/css/site.css">
<link rel="stylesheet" href="/sauna-cospa/css/daigaku-lesson.css">
<script async src="https://www.googletagmanager.com/gtag/js?id={GA_ID}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){{dataLayer.push(arguments);}}
  gtag('js', new Date());
  gtag('config', '{GA_ID}');
</script>
{ADS_SNIPPET}"""


def page_html(title, desc, canonical, graph, body, prev_url, next_url):
    head = seo_head(title, desc, canonical, graph, prev_url, next_url)
    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{head}
</head>
<body>
{HEADER}
<main class="page-main"><article class="entry">
{body}
</article></main>
{FOOTER}
</body>
</html>
"""


def crumbs(items):
    bits = []
    for name, url in items[:-1]:
        bits.append(f'<a href="{attr(url)}">{text_esc(name)}</a>')
    bits.append(text_esc(items[-1][0]))
    inner = " ／ ".join(bits)
    return f'<nav class="crumbs" aria-label="パンくず">{inner}</nav>'


def pager(prev_item, next_item, kind):
    parts = ['<nav class="pager" aria-label="前後のページ">']
    if prev_item:
        parts.append(
            f'<a href="{attr(prev_item[0])}"><span>前の{kind}</span><b>{text_esc(prev_item[1])}</b></a>'
        )
    if next_item:
        parts.append(
            f'<a class="next" href="{attr(next_item[0])}"><span>次の{kind}</span><b>{text_esc(next_item[1])}</b></a>'
        )
    parts.append("</nav>")
    return "\n".join(parts)


def build_lesson_pages(data, mention_index):
    rows = ordered_records(data)
    pages = {}
    for pos, row in enumerate(rows):
        ch = row["chapter"]
        ls = row["lesson"]
        text = lesson_plain(ls)
        href = lesson_href(ls["id"])
        canonical = canonical_of(href)
        title = f"{ls['title']}｜サウナ大学 — GOMIRACHELIN"
        desc = describe_lesson(ls, ch)
        chapter_url = HUB_PATH + "#text-" + ch["id"]
        prev_row = rows[pos - 1] if pos else None
        next_row = rows[pos + 1] if pos + 1 < len(rows) else None
        prev_url = lesson_href(prev_row["lesson"]["id"]) if prev_row else ""
        next_url = lesson_href(next_row["lesson"]["id"]) if next_row else ""
        graph = [
            org_node(),
            {
                "@type": "Article",
                "headline": ls["title"],
                "description": desc,
                "inLanguage": "ja",
                "mainEntityOfPage": canonical,
                "url": canonical,
                "image": OG_IMAGE,
                "isAccessibleForFree": True,
                "author": {"@id": SITE + "#organization"},
                "publisher": {"@id": SITE + "#organization"},
                "isPartOf": {"@type": "Course", "name": "サウナ大学", "url": HUB},
            },
            crumb_node([
                ("ホーム", SITE),
                ("サウナ大学", HUB),
                (ch["title"], "https://gomirachelin.github.io" + chapter_url),
                (ls["title"], canonical),
            ]),
        ]
        terms = mention_index.get(ls["id"]) or []
        term_html = ""
        if terms:
            lis = "".join(
                f'<li><a href="{attr(glossary_href(slug))}">{text_esc(name)}</a></li>'
                for name, slug in terms
            )
            term_html = f'<section class="chapter-lessons"><h2>このレッスンに出てくる用語</h2><ul>{lis}</ul></section>'
        siblings = []
        for other in ch["lessons"]:
            if other["id"] == ls["id"]:
                siblings.append(f'<li aria-current="page">{text_esc(other["title"])}</li>')
            else:
                siblings.append(
                    f'<li><a href="{attr(lesson_href(other["id"]))}">{text_esc(other["title"])}</a></li>'
                )
        source_urls = {s.get("url") for s in ls.get("sources") or []}
        body = "\n".join([
            '<header class="entry-head">',
            crumbs([
                ("ホーム", PREFIX + "/"),
                ("サウナ大学", HUB_PATH),
                (ch["title"], chapter_url),
                (ls["title"], href),
            ]),
            f'<p class="lesson-kicker">{text_esc(TIER_LABEL[ch["tier"]])} · {text_esc(ch["title"])}</p>',
            f"<h1>{text_esc(ls['title'])}</h1>",
            "</header>",
            '<div class="entry-body">',
            ATMO_LESSON,
            render_blocks(ls["blocks"]),
            render_quiz(ls.get("quiz") or []),
            render_sources(ls.get("sources") or []),
            render_related(related_links(ch, text, source_urls)),
            term_html,
            '<nav class="chapter-lessons" aria-label="この章のレッスン"><h2>この章のレッスン</h2><ol>',
            "\n".join(siblings),
            "</ol></nav>",
            pager(
                (prev_url, prev_row["lesson"]["title"]) if prev_row else None,
                (next_url, next_row["lesson"]["title"]) if next_row else None,
                "レッスン",
            ),
            f'<p><a href="{attr(chapter_url)}">サウナ大学で、この章の進捗を残して学ぶ</a></p>',
            f'<p class="fine">{text_esc(DISCLAIMER)}</p>',
            "</div>",
        ])
        rel = f"daigaku/{ls['id']}/index.html"
        pages[rel] = page_html(title, desc, canonical, graph, body, prev_url and canonical_of(prev_url), next_url and canonical_of(next_url))
    return pages


def term_parts(term):
    parts = [term["t"]]
    if " / " in term["t"]:
        parts = [part.strip() for part in term["t"].split(" / ") if len(part.strip()) >= 2]
    return parts


def build_mention_index(data, slugs, rows):
    """レッスン本文に用語が出てくる対応。長い用語を優先し、1レッスン最大6語。"""
    prepared = []
    for term, slug in zip(data["glossary"], slugs):
        prepared.append((term, slug, term_parts(term)))
    prepared.sort(key=lambda item: len(item[0]["t"]), reverse=True)
    by_lesson = {row["lesson"]["id"]: [] for row in rows}
    plains = {row["lesson"]["id"]: lesson_plain(row["lesson"]) for row in rows}
    for lesson_id, text in plains.items():
        hits = []
        for term, slug, parts in prepared:
            if any(part and part in text for part in parts):
                hits.append((term["t"], slug))
        by_lesson[lesson_id] = hits[:6]
    return by_lesson, plains


def glossary_related(term):
    links = []
    blob = term["t"] + "\n" + term["d"]
    if term["t"] in ("サウナハット", "サウナマット"):
        links.append((HAT_AMZ, "サウナハットをAmazonで探す"))
    if "ふるさと納税" in blob:
        links.append((FURUSATO, "サウナのふるさと納税ガイド"))
    return links[:3]


def build_glossary_pages(data, slugs, rows, plains):
    pages = {}
    gloss_url = HUB_PATH + "#glossary-text"
    for pos, (term, slug) in enumerate(zip(data["glossary"], slugs)):
        href = glossary_href(slug)
        canonical = canonical_of(href)
        title = f"{term['t']}とは｜サウナ用語辞典 — GOMIRACHELIN"
        desc = clip_sentence(term["d"], 140)
        prev_term = (data["glossary"][pos - 1], slugs[pos - 1]) if pos else None
        next_term = (data["glossary"][pos + 1], slugs[pos + 1]) if pos + 1 < len(slugs) else None
        prev_url = glossary_href(prev_term[1]) if prev_term else ""
        next_url = glossary_href(next_term[1]) if next_term else ""
        parts = term_parts(term)
        hits = []
        for row in rows:
            text = plains[row["lesson"]["id"]]
            if any(part and part in text for part in parts):
                hits.append(row)
        shown = hits[:4]
        lesson_html = ""
        if hits:
            if len(hits) > len(shown):
                lead = f"本文にこの言葉があるレッスンは{len(hits)}件です。そのうち{len(shown)}件を載せています。"
            else:
                lead = "本文にこの言葉があるレッスンです。"
            lis = []
            for row in shown:
                lis.append(
                    f'<li><a href="{attr(lesson_href(row["lesson"]["id"]))}">{text_esc(row["lesson"]["title"])}</a>'
                    f'（{text_esc(row["chapter"]["title"])}）</li>'
                )
            lesson_html = (
                '<section class="chapter-lessons"><h2>この言葉が出てくるレッスン</h2>'
                f"<p>{text_esc(lead)}</p><ul>{''.join(lis)}</ul></section>"
            )
        graph = [
            org_node(),
            {
                "@type": "Article",
                "headline": term["t"],
                "description": desc,
                "inLanguage": "ja",
                "mainEntityOfPage": canonical,
                "url": canonical,
                "image": OG_IMAGE,
                "isAccessibleForFree": True,
                "author": {"@id": SITE + "#organization"},
                "publisher": {"@id": SITE + "#organization"},
                "isPartOf": {"@type": "Course", "name": "サウナ大学", "url": HUB},
            },
            {
                "@type": "DefinedTerm",
                "name": term["t"],
                "description": term["d"],
                "inLanguage": "ja",
                "url": canonical,
                "inDefinedTermSet": "https://gomirachelin.github.io" + gloss_url,
            },
            crumb_node([
                ("ホーム", SITE),
                ("サウナ大学", HUB),
                ("サウナ用語辞典", "https://gomirachelin.github.io" + gloss_url),
                (term["t"], canonical),
            ]),
        ]
        body = "\n".join([
            '<header class="entry-head">',
            crumbs([
                ("ホーム", PREFIX + "/"),
                ("サウナ大学", HUB_PATH),
                ("サウナ用語辞典", gloss_url),
                (term["t"], href),
            ]),
            '<p class="lesson-kicker">サウナ用語辞典</p>',
            f"<h1>{text_esc(term['t'])}</h1>",
            "</header>",
            '<div class="entry-body">',
            ATMO_GLOSS,
            f'<p class="reading">{text_esc(term["r"])}</p>',
            f"<p>{text_esc(term['d'])}</p>",
            render_related(glossary_related(term)),
            lesson_html,
            pager(
                (prev_url, prev_term[0]["t"]) if prev_term else None,
                (next_url, next_term[0]["t"]) if next_term else None,
                "用語",
            ),
            f'<p><a href="{attr(gloss_url)}">サウナ大学の用語辞典へ戻る</a></p>',
            f'<p class="fine">{text_esc(DISCLAIMER)}</p>',
            "</div>",
        ])
        rel = f"daigaku/yogo/{slug}/index.html"
        pages[rel] = page_html(
            title,
            desc,
            canonical,
            graph,
            body,
            prev_url and canonical_of(prev_url),
            next_url and canonical_of(next_url),
        )
    return pages


def curriculum_html(data):
    """サウナ大学ハブに置く、クローラが辿れる目次。"""
    slugs = glossary_slugs(data["glossary"])
    parts = [
        '<section class="static-curriculum" id="curriculum-text" aria-label="カリキュラムと用語のテキスト版">',
        '<div class="wrap">',
        '<div class="eyebrow">TEXT INDEX</div>',
        '<h2 class="sec-title">カリキュラムと用語</h2>',
        "<p class=\"lead\">各レッスンと用語は、それぞれのページでも読めます。クイズ、修了証、質問は上のボタンからそのまま使えます。</p>",
    ]
    by_tier = {}
    for ch in data["chapters"]:
        by_tier.setdefault(ch["tier"], []).append(ch)
    for tier in TIER_ORDER:
        chapters = by_tier.get(tier) or []
        if not chapters:
            continue
        parts.append(f"<h2>{esc(TIER_LABEL[tier])}</h2><p>{esc(TIER_BLURB[tier])}</p>")
        for ch in chapters:
            parts.append(f'<article id="text-{esc(ch["id"])}">')
            parts.append(f"<h3>{esc(ch['title'])}</h3>")
            sub = " ".join(piece for piece in (ch.get("subtitle"), ch.get("desc")) if piece)
            if sub:
                parts.append(f"<p>{esc(sub)}</p>")
            for ls in ch["lessons"]:
                if not ls.get("id"):
                    raise RuntimeError("レッスンIDがないため目次にリンクを置けません: " + ls.get("title", ""))
                parts.append(f'<h4><a href="{attr(lesson_href(ls["id"]))}">{esc(ls["title"])}</a></h4>')
                heads = ls.get("headings")
                if heads is None:
                    heads = [
                        block.get("text") or ""
                        for block in ls.get("blocks") or []
                        if block.get("type") == "h"
                    ]
                heads = [head for head in heads if strip_tags(head)]
                if heads:
                    parts.append("<ul>")
                    for head in heads:
                        parts.append(f"<li>{esc(head)}</li>")
                    parts.append("</ul>")
            parts.append("</article>")
    if data.get("zemi"):
        parts.append("<h2>経営講座（ゼミ）</h2>")
        parts.append("<p>概要と40講のタイトルはどなたでも読めます。講義の本文は、経営ゼミ全体パック（税込3,000円）で読めます。</p>")
        parts.append('<p><a href="#zemi" onclick="go(\'zemi\');return false;">経営ゼミの概要と購入へ</a></p>')
        for mod in data["zemi"]:
            parts.append(f"<h3>{esc(mod['title'])}</h3>")
            if mod.get("subtitle"):
                parts.append(f"<p>{esc(mod['subtitle'])}</p>")
            if mod.get("intro"):
                parts.append(f"<p>{esc(mod['intro'])}</p>")
            titles = []
            for item in mod.get("lessons") or []:
                titles.append(item if isinstance(item, str) else item.get("title") or "")
            if titles:
                parts.append("<ul>")
                for name in titles:
                    parts.append(f"<li>{esc(name)}</li>")
                parts.append("</ul>")
    parts.append('<h2 id="glossary-text">サウナ用語辞典</h2><dl>')
    for term, slug in zip(data["glossary"], slugs):
        parts.append(
            f'<dt><a href="{attr(glossary_href(slug))}">{esc(term["t"])}</a>'
            f'<span>{esc(term["r"])}</span></dt><dd>{esc(term["d"])}</dd>'
        )
    parts.append("</dl></div></section>")
    return "".join(parts)


def patch_hub(html_text, data):
    if 'const ZEMI_NOTE_URL = "";' not in html_text:
        raise SystemExit("ZEMI_NOTE_URL が空ではありません。目次以外は変更しません。")
    block = "<!-- crawl-curriculum:start -->" + curriculum_html(data) + "<!-- crawl-curriculum:end -->"
    new_html, count = re.subn(
        r"<!-- crawl-curriculum:start -->.*?<!-- crawl-curriculum:end -->",
        block,
        html_text,
        count=1,
        flags=re.S,
    )
    if count != 1:
        raise SystemExit("サウナ大学の目次の位置が見つかりません")
    css = (
        ".static-curriculum a{text-decoration:underline;text-underline-offset:3px}\n"
        ".static-curriculum a:hover{color:var(--gold-bright)}\n"
    )
    if ".static-curriculum a{" not in new_html:
        needle = ".static-curriculum dd{color:var(--cream-dim);margin:2px 0 0}\n"
        if needle not in new_html:
            raise SystemExit("目次のスタイルが見つかりません")
        new_html = new_html.replace(needle, needle + css, 1)
    slugs = glossary_slugs(data["glossary"])
    mapping = {term["t"]: glossary_href(slug) for term, slug in zip(data["glossary"], slugs)}
    glossary_js = (
        "/* glossary-pages:start */\nconst PAGE_OF_GLOSSARY = "
        + json.dumps(mapping, ensure_ascii=False, separators=(",", ":"))
        + ";\n/* glossary-pages:end */\n"
    )
    new_html, gcount = re.subn(
        r"/\* glossary-pages:start \*/.*?/\* glossary-pages:end \*/\n?",
        glossary_js,
        new_html,
        count=1,
        flags=re.S,
    )
    if gcount == 0:
        marker = "function buildGlossaryHTML"
        if marker not in new_html:
            raise SystemExit("用語辞典の描画が見つかりません")
        new_html = new_html.replace(marker, glossary_js + marker, 1)
    old_gloss = """function buildGlossaryHTML(terms){
  return terms.map(t=>`<div class="gterm">
    <div><b>${esc(t.t)}</b><span class="rd">${esc(t.r)}</span></div>
    <p>${esc(t.d)}</p>
  </div>`).join("");
}"""
    new_gloss = """function buildGlossaryHTML(terms){
  return terms.map(t=>{
    const href=PAGE_OF_GLOSSARY[t.t];
    const name=href?`<a href="${href}">${esc(t.t)}</a>`:esc(t.t);
    return `<div class="gterm">
    <div><b>${name}</b><span class="rd">${esc(t.r)}</span></div>
    <p>${esc(t.d)}</p>
  </div>`;
  }).join("");
}"""
    if old_gloss in new_html:
        new_html = new_html.replace(old_gloss, new_gloss, 1)
    elif "PAGE_OF_GLOSSARY[t.t]" not in new_html:
        raise SystemExit("用語カードのHTMLを差し替えられません")
    lesson_link = '<p class="unitnote"><a href="/sauna-cospa/daigaku/${ls.id}/">このレッスンを1ページで読む</a></p>\n'
    if lesson_link not in new_html:
        needle = "    <h2>${esc(ls.title)}</h2>\n"
        if needle not in new_html:
            raise SystemExit("レッスン画面の見出しが見つかりません")
        new_html = new_html.replace(needle, needle + "    " + lesson_link, 1)
    if 'const ZEMI_NOTE_URL = "";' not in new_html:
        raise SystemExit("書き換え後に ZEMI_NOTE_URL が空でなくなりました")
    return new_html


def patch_sitemap(xml_text, hrefs):
    def keep_ijin(match):
        if "/daigaku/ijin/" in match.group(0):
            return match.group(0)
        return ""

    xml_text = re.sub(
        r"  <url>\n    <loc>https://gomirachelin\.github\.io/sauna-cospa/daigaku/.*?</url>\n",
        keep_ijin,
        xml_text,
        flags=re.S,
    )
    locs = []
    for href in hrefs:
        locs.append(canonical_of(href))
    block = []
    for loc in sorted(set(locs)):
        block.append("  <url>")
        block.append(f"    <loc>{xml_escape(loc)}</loc>")
        block.append(f"    <lastmod>{LASTMOD}</lastmod>")
        block.append("  </url>")
    if "</urlset>" not in xml_text:
        raise SystemExit("sitemap.xml の終わりが見つかりません")
    xml_text = xml_text.replace("</urlset>", "\n".join(block) + "\n</urlset>")
    ET.fromstring(xml_text)
    return xml_text


def rel_to_href(rel):
    return PREFIX + "/" + rel[: -len("index.html")]


def expected_dirs(pages):
    lesson_ids = set()
    slugs = set()
    for rel in pages:
        if rel.startswith("daigaku/yogo/"):
            slugs.add(rel.split("/")[2])
        else:
            lesson_ids.add(rel.split("/")[1])
    return lesson_ids, slugs


def remove_stale(pages):
    lesson_ids, slugs = expected_dirs(pages)
    base = os.path.join(ROOT, "daigaku")
    if not os.path.isdir(base):
        return
    for name in os.listdir(base):
        path = os.path.join(base, name)
        if name in ("yogo", "ijin") or not os.path.isdir(path):
            continue
        if name not in lesson_ids:
            shutil.rmtree(path)
    yogo = os.path.join(base, "yogo")
    if os.path.isdir(yogo):
        for name in os.listdir(yogo):
            path = os.path.join(yogo, name)
            if os.path.isdir(path) and name not in slugs:
                shutil.rmtree(path)


def write_outputs(pages, hub, sitemap):
    for rel, text in pages.items():
        path = os.path.join(ROOT, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(text)
    remove_stale(pages)
    with open(os.path.join(ROOT, "sauna-daigaku.html"), "w", encoding="utf-8") as handle:
        handle.write(hub)
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as handle:
        handle.write(sitemap)


def check_same(pages, hub, sitemap):
    for rel, text in pages.items():
        path = os.path.join(ROOT, rel)
        if not os.path.isfile(path) or open(path, encoding="utf-8").read() != text:
            raise SystemExit("作り直しが必要です: " + rel)
    current_hub = open(os.path.join(ROOT, "sauna-daigaku.html"), encoding="utf-8").read()
    if current_hub != hub:
        raise SystemExit("sauna-daigaku.html がスクリプトの出力と違います")
    current_map = open(os.path.join(ROOT, "sitemap.xml"), encoding="utf-8").read()
    if current_map != sitemap:
        raise SystemExit("sitemap.xml がスクリプトの出力と違います")


def verify(pages, hub, sitemap):
    lesson_hrefs = []
    gloss_hrefs = []
    for rel in pages:
        text = pages[rel]
        if text.count(GA_ID) != 2:
            raise SystemExit("GAタグの数が違います: " + rel)
        if ADS_SNIPPET not in text:
            raise SystemExit("広告タグがありません: " + rel)
        if text.count("<h1>") != 1:
            raise SystemExit("h1が1つではありません: " + rel)
        for needle in ("rel=\"canonical\"", "og:title", "application/ld+json", "パンくず"):
            if needle not in text:
                raise SystemExit(needle + " がありません: " + rel)
        if "アクセスコード" in text or "moduleId" in text or "ZEMI_NOTE_URL" in text:
            raise SystemExit("有料ゼミ側の印がページに入っています: " + rel)
        if rel.startswith("daigaku/yogo/"):
            gloss_hrefs.append(rel_to_href(rel))
        else:
            lesson_hrefs.append(rel_to_href(rel))
    for href in lesson_hrefs + gloss_hrefs:
        if f'href="{href}"' not in hub:
            raise SystemExit("目次から辿れません: " + href)
    if 'const ZEMI_NOTE_URL = "";' not in hub:
        raise SystemExit("ZEMI_NOTE_URL が空ではありません")
    if ADS_SNIPPET not in hub:
        raise SystemExit("サウナ大学の画面に広告タグがありません")
    root = ET.fromstring(sitemap)
    ns = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    locs = [node.text for node in root.findall("s:url/s:loc", ns)]
    for href in lesson_hrefs + gloss_hrefs:
        if canonical_of(href) not in locs:
            raise SystemExit("サイトマップにありません: " + href)
    script = re.findall(r"<script>(.*?)</script>", hub, re.S)
    big = max(script, key=len)
    check_path = os.path.join(ROOT, ".daigaku-syntax-check.js")
    with open(check_path, "w", encoding="utf-8") as handle:
        handle.write(big)
    try:
        subprocess.check_call(["node", "--check", check_path])
    finally:
        os.remove(check_path)
    print(f"レッスン {len(lesson_hrefs)} / 用語 {len(gloss_hrefs)} / サイトマップ {len(locs)}")


def main():
    data = extract()
    slugs = validate(data)
    rows = ordered_records(data)
    mentions, plains = build_mention_index(data, slugs, rows)
    pages = {}
    pages.update(build_lesson_pages(data, mentions))
    pages.update(build_glossary_pages(data, slugs, rows, plains))
    hub_path = os.path.join(ROOT, "sauna-daigaku.html")
    hub = patch_hub(open(hub_path, encoding="utf-8").read(), data)
    sitemap_path = os.path.join(ROOT, "sitemap.xml")
    hrefs = [rel_to_href(rel) for rel in pages]
    sitemap = patch_sitemap(open(sitemap_path, encoding="utf-8").read(), hrefs)
    checking = "--check" in sys.argv
    if checking:
        check_same(pages, hub, sitemap)
    else:
        write_outputs(pages, hub, sitemap)
    verify(pages, hub, sitemap)


if __name__ == "__main__":
    main()
