# -*- coding: utf-8 -*-
"""偉人たちの部屋のHTMLを、data/ijin.json から作る。

使い方（サイトのフォルダで）:
    python3 scripts/build_ijin_pages.py
    python3 scripts/build_ijin_pages.py --check

people が空、または published が true の人がいないときは、
公開HTMLを作らない。サウナ大学の入り口にも、サイトマップにも出さない。
published を true にした人だけ、あとからページになる。

見本の画面は --preview で、リポジトリの外にだけ書く。公開はしない。
"""
import html
import json
import os
import re
import shutil
import sys
import tempfile
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape as xml_escape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_daigaku_pages as hub

ROOT = hub.ROOT
DATA_PATH = os.path.join(ROOT, "data", "ijin.json")
HUB_PATH = os.path.join(ROOT, "sauna-daigaku.html")
SITEMAP_PATH = os.path.join(ROOT, "sitemap.xml")
PUBLIC_DIR = os.path.join(ROOT, "daigaku", "ijin")
LASTMOD = "2026-12-05"
HOOK_START = "<!-- ijin-room:start -->"
HOOK_END = "<!-- ijin-room:end -->"
ID_RE = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
ROOM_HREF = hub.PREFIX + "/daigaku/ijin/"

def bust_svg():
    return (
        '<svg class="ijin-silhouette" viewBox="0 0 300 400" role="img" aria-label="肖像は未掲載です">'
        '<rect width="300" height="400" fill="#0e0c0a"/>'
        '<path fill="#16130f" d="M150 58c44 0 76 36 76 82 0 30-13 52-32 66 3 7 5 16 5 24 30 18 66 52 78 170H23c12-118 48-152 78-170 0-8 2-17 5-24-19-14-32-36-32-66 0-46 32-82 76-82z"/>'
        '<path fill="#2a241c" d="M150 72c34 0 58 30 58 66 0 26-11 44-26 56v20c24 14 50 40 60 132H58c10-92 36-118 60-132v-20c-15-12-26-30-26-56 0-36 24-66 58-66z"/>'
        "</svg>"
    )


def person_href(person_id):
    return ROOM_HREF + person_id + "/"


def load_data():
    with open(DATA_PATH, encoding="utf-8") as handle:
        data = json.load(handle)
    if not isinstance(data, dict) or not isinstance(data.get("people"), list):
        raise SystemExit("data/ijin.json の形が違います")
    for key in ("title", "kicker", "plaque_en", "lead"):
        if not str(data.get(key) or "").strip():
            raise SystemExit("data/ijin.json に " + key + " がありません")
    return data


def published_people(data):
    people = []
    seen = set()
    for person in data["people"]:
        if not isinstance(person, dict):
            raise SystemExit("人の行がオブジェクトではありません")
        if person.get("published") is not True:
            continue
        people.append(validate_person(person))
        if person["id"] in seen:
            raise SystemExit("id が重複しています: " + person["id"])
        seen.add(person["id"])
    return people


def validate_person(person):
    pid = person.get("id") or ""
    if not ID_RE.fullmatch(pid):
        raise SystemExit("id は英小文字と数字とハイフンだけにしてください: " + str(pid))
    if pid == "yogo" or pid.startswith("sample") or "見本" in (person.get("name") or ""):
        raise SystemExit("見本は公開できません: " + pid)
    for key in ("name", "era", "role", "summary", "why"):
        if not str(person.get(key) or "").strip():
            raise SystemExit(pid + " に " + key + " がありません")
    paragraphs = person.get("paragraphs") or []
    if not paragraphs or not all(str(item).strip() for item in paragraphs):
        raise SystemExit(pid + " の本文がありません")
    sources = person.get("sources") or []
    if not sources:
        raise SystemExit(pid + " の出典がありません")
    for source in sources:
        url = source.get("url") or ""
        if not url.startswith("https://") or not (source.get("label") or "").strip():
            raise SystemExit(pid + " の出典は、名前と https のURLが必要です")
    portrait = person.get("portrait")
    if portrait:
        check_portrait(pid, portrait)
    book = person.get("book")
    if book:
        url = book.get("url") or ""
        if "amazon.co.jp" not in url or "tag=gomirachelin-22" not in url:
            raise SystemExit(pid + " の本のリンクは、確認済みの Amazon 商品だけにしてください")
        if not (book.get("label") or "").strip():
            raise SystemExit(pid + " の本に名前がありません")
    blob = json.dumps(person, ensure_ascii=False).lower()
    if "<script" in blob or "javascript:" in blob:
        raise SystemExit(pid + " にスクリプトがあります")
    return person


def check_portrait(pid, portrait):
    rel = portrait.get("file") or ""
    if not rel.startswith("assets/images/ijin/") or ".." in rel:
        raise SystemExit(pid + " の肖像は assets/images/ijin/ に置いてください")
    path = os.path.join(ROOT, rel)
    if not os.path.isfile(path):
        raise SystemExit("肖像ファイルがありません: " + rel)
    for key in ("alt", "author", "license", "source_url"):
        if not str(portrait.get(key) or "").strip():
            raise SystemExit(pid + " の肖像に " + key + " がありません")
    if not portrait["source_url"].startswith("https://"):
        raise SystemExit(pid + " の肖像の出典URLが https ではありません")
    if not license_ok(portrait["license"]):
        raise SystemExit(pid + " の肖像は、パブリックドメインか CC BY / CC BY-SA だけ使えます")


def license_ok(text):
    folded = (text or "").lower()
    if "nc" in folded or "-nd" in folded or "all rights reserved" in folded:
        return False
    marks = ("public domain", "cc0", "cc by", "pdm")
    return any(mark in folded for mark in marks)


def esc(value):
    return html.escape(str(value or ""), quote=True)


def page_shell(title, desc, canonical, graph, body, body_class, prev_url, next_url, sample):
    head = hub.seo_head(title, desc, canonical, graph, prev_url, next_url)
    head = head.replace(
        'href="/sauna-cospa/css/daigaku-lesson.css">',
        'href="/sauna-cospa/css/daigaku-lesson.css">\n'
        '<link rel="stylesheet" href="/sauna-cospa/css/ijin.css">',
        1,
    )
    robots = '<meta name="robots" content="noindex">\n' if sample else ""
    banner = ""
    if sample:
        banner = (
            '<p class="ijin-sample" role="status">見本です。実在の人物ではありません。'
            '<span>公開していません。</span></p>'
        )
    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
{robots}{head}
</head>
<body class="{body_class}">
{banner}
{hub.HEADER}
<main class="page-main"><article class="entry">
{body}
</article></main>
{hub.FOOTER}
</body>
</html>
"""


def canvas_html(person):
    portrait = person.get("portrait")
    if not portrait:
        return bust_svg()
    src = hub.PREFIX + "/" + portrait["file"]
    return f'<img src="{esc(src)}" alt="{esc(portrait["alt"])}">'


def plate_inner(person, heading):
    name = person["name"]
    name_html = f'<h1 class="ijin-name">{esc(name)}</h1>' if heading else f'<span class="ijin-name">{esc(name)}</span>'
    latin = ""
    if person.get("name_latin"):
        latin = f'<span class="ijin-latin">{esc(person["name_latin"])}</span>'
    return (
        name_html
        + latin
        + f'<span class="ijin-era">{esc(person["era"])}</span>'
        + f'<span class="ijin-role">{esc(person["role"])}</span>'
    )


def stage_html(person, large):
    stage = "ijin-stage ijin-stage--large" if large else "ijin-stage"
    return (
        f'<div class="{stage}">'
        '<span class="ijin-lamp" aria-hidden="true"></span>'
        '<span class="ijin-frame"><span class="ijin-mat"><span class="ijin-canvas">'
        + canvas_html(person)
        + "</span></span></span></div>"
    )


def render_pages(data, people, sample=False):
    pages = {}
    if not people and not sample:
        return pages
    room_canonical = hub.canonical_of(ROOM_HREF)
    title = f"{data['title']}｜サウナ大学 — GOMIRACHELIN"
    desc = data["lead"]
    graph = [
        hub.org_node(),
        {
            "@type": "CollectionPage",
            "name": data["title"],
            "description": desc,
            "inLanguage": "ja",
            "url": room_canonical,
            "isPartOf": {"@type": "Course", "name": "サウナ大学", "url": hub.HUB},
        },
        hub.crumb_node([
            ("ホーム", hub.SITE),
            ("サウナ大学", hub.HUB),
            (data["title"], room_canonical),
        ]),
    ]
    cards = []
    for person in people:
        href = person_href(person["id"])
        cards.append(
            "<li><a class=\"ijin-card\" href=\"" + esc(href) + "\">"
            + stage_html(person, False)
            + "<span class=\"ijin-plate\">" + plate_inner(person, False) + "</span>"
            + "</a></li>"
        )
    credits = ['<footer class="ijin-colophon"><h2>肖像について</h2>']
    credits.append("<p>肖像のない枠は、特定の誰かの顔ではありません。墨の影です。</p>")
    credited = [person for person in people if person.get("portrait")]
    if credited:
        credits.append("<ul>")
        for person in credited:
            portrait = person["portrait"]
            credits.append(
                "<li>" + esc(person["name"]) + "　"
                + esc(portrait["author"]) + "　" + esc(portrait["license"])
                + "　<a href=\"" + esc(portrait["source_url"]) + "\" target=\"_blank\" rel=\"noopener\">出典</a></li>"
            )
        credits.append("</ul>")
    credits.append("</footer>")
    body = "\n".join([
        f'<nav class="crumbs ijin-crumbs" aria-label="パンくず">{crumbs_inner()}</nav>',
        '<div class="ijin-room">',
        '<header class="ijin-plaque">',
        f'<p class="ijin-kicker">{esc(data["kicker"])}</p>',
        f'<h1>{esc(data["title"])}</h1>',
        f'<p class="ijin-en">{esc(data["plaque_en"])}</p>',
        "</header>",
        f'<p class="ijin-lead">{esc(data["lead"])}</p>',
        '<ul class="ijin-wall">' + "".join(cards) + "</ul>",
        "".join(credits),
        "</div>",
    ])
    pages["daigaku/ijin/index.html"] = page_shell(
        title, desc, room_canonical, graph, body, "ijin-gallery", "", "", sample
    )
    for index, person in enumerate(people):
        pages["daigaku/ijin/" + person["id"] + "/index.html"] = person_page(
            data, people, index, sample
        )
    return pages


def crumbs_inner():
    bits = [
        f'<a href="{esc(hub.PREFIX + "/")}">ホーム</a>',
        f'<a href="{esc(hub.HUB_PATH)}">サウナ大学</a>',
        "偉人たちの部屋",
    ]
    return " ／ ".join(bits)


def person_page(data, people, index, sample):
    person = people[index]
    href = person_href(person["id"])
    canonical = hub.canonical_of(href)
    title = f"{person['name']}｜偉人たちの部屋 — GOMIRACHELIN"
    desc = person["summary"]
    prev_person = people[index - 1] if index else None
    next_person = people[index + 1] if index + 1 < len(people) else None
    prev_url = person_href(prev_person["id"]) if prev_person else ""
    next_url = person_href(next_person["id"]) if next_person else ""
    person_node = {
        "@type": "Person",
        "name": person["name"],
        "description": person["role"],
        "url": canonical,
    }
    if person.get("name_latin"):
        person_node["alternateName"] = person["name_latin"]
    portrait = person.get("portrait")
    if portrait:
        person_node["image"] = hub.SITE + portrait["file"]
    graph = [
        hub.org_node(),
        person_node,
        {
            "@type": "Article",
            "headline": person["name"],
            "description": desc,
            "inLanguage": "ja",
            "mainEntityOfPage": canonical,
            "url": canonical,
            "image": hub.OG_IMAGE,
            "isAccessibleForFree": True,
            "author": {"@id": hub.SITE + "#organization"},
            "publisher": {"@id": hub.SITE + "#organization"},
            "about": {"@type": "Person", "name": person["name"]},
            "isPartOf": {
                "@type": "CollectionPage",
                "name": data["title"],
                "url": hub.canonical_of(ROOM_HREF),
            },
        },
        hub.crumb_node([
            ("ホーム", hub.SITE),
            ("サウナ大学", hub.HUB),
            (data["title"], hub.canonical_of(ROOM_HREF)),
            (person["name"], canonical),
        ]),
    ]
    prose = []
    for paragraph in person["paragraphs"]:
        prose.append(f"<p>{esc(paragraph)}</p>")
    prose.append("<h2>いま読む理由</h2>")
    prose.append(f"<p>{esc(person['why'])}</p>")
    if person.get("book"):
        book = person["book"]
        prose.append(
            '<p><a href="' + esc(book["url"]) + '" target="_blank" rel="noopener sponsored">'
            + esc(book["label"]) + "</a></p>"
        )
    source_items = []
    for source in person.get("sources") or []:
        source_items.append(
            '<li><a href="' + esc(source["url"]) + '" target="_blank" rel="noopener">'
            + esc(source["label"]) + "</a></li>"
        )
    if sample and not source_items:
        source_block = "<p>見本のため、出典はありません。</p>"
    else:
        source_block = "<ul>" + "".join(source_items) + "</ul>"
    credit = "<p>肖像はまだありません。枠の中は、特定の誰かの顔ではない墨の影です。</p>"
    if portrait:
        credit = (
            "<p>" + esc(portrait["author"]) + "　" + esc(portrait["license"])
            + "。 <a href=\"" + esc(portrait["source_url"]) + "\" target=\"_blank\" rel=\"noopener\">ファイルのページ</a></p>"
        )
    plate_class = "ijin-plate ijin-plate--large"
    nav_bits = ['<nav class="pager" aria-label="前後のページ">']
    if prev_person:
        nav_bits.append(
            f'<a href="{esc(prev_url)}"><span>前の人</span><b>{esc(prev_person["name"])}</b></a>'
        )
    if next_person:
        nav_bits.append(
            f'<a class="next" href="{esc(next_url)}"><span>次の人</span><b>{esc(next_person["name"])}</b></a>'
        )
    nav_bits.append("</nav>")
    crumb = (
        f'<a href="{esc(hub.PREFIX + "/")}">ホーム</a> ／ '
        f'<a href="{esc(hub.HUB_PATH)}">サウナ大学</a> ／ '
        f'<a href="{esc(ROOM_HREF)}">{esc(data["title"])}</a> ／ '
        + esc(person["name"])
    )
    body = "\n".join([
        f'<nav class="crumbs ijin-crumbs" aria-label="パンくず">{crumb}</nav>',
        '<div class="ijin-room ijin-room--person">',
        stage_html(person, True),
        f'<div class="{plate_class}">{plate_inner(person, True)}</div>',
        '<div class="entry-body ijin-prose">',
        "".join(prose),
        '<section class="sources"><h2>出典</h2>' + source_block + "</section>",
        '<section class="sources"><h2>肖像のクレジット</h2>' + credit + "</section>",
        "".join(nav_bits),
        f'<p><a href="{esc(ROOM_HREF)}">偉人たちの部屋へ戻る</a></p>',
        "</div></div>",
    ])
    return page_shell(
        title,
        desc,
        canonical,
        graph,
        body,
        "ijin-person",
        hub.canonical_of(prev_url) if prev_url else "",
        hub.canonical_of(next_url) if next_url else "",
        sample,
    )


def entrance_block(data, people):
    if not people:
        return ""
    items = []
    for person in people:
        items.append(
            "<li><a href=\"" + esc(person_href(person["id"])) + "\">"
            + esc(person["name"]) + "</a>　" + esc(person["era"])
            + "　" + esc(person["role"]) + "</li>"
        )
    return (
        '<section class="static-curriculum" id="ijin-room" aria-label="偉人たちの部屋">'
        '<div class="wrap"><div class="eyebrow">PORTRAITS</div>'
        "<h2 class=\"sec-title\">" + esc(data["title"]) + "</h2>"
        "<p class=\"lead\">" + esc(data["lead"]) + "</p>"
        "<h4><a href=\"" + esc(ROOM_HREF) + "\">偉人たちの部屋を見る</a></h4>"
        "<ul>" + "".join(items) + "</ul></div></section>"
    )


def patch_hook(html_text, block):
    pattern = re.compile(re.escape(HOOK_START) + r".*?" + re.escape(HOOK_END), re.S)
    new_html, count = pattern.subn(HOOK_START + block + HOOK_END, html_text, count=1)
    if count != 1:
        raise SystemExit("サウナ大学の入り口に、部屋の差し込み位置がありません")
    return new_html


def patch_sitemap(xml_text, people):
    xml_text = re.sub(
        r"  <url>\n    <loc>https://gomirachelin\.github\.io/sauna-cospa/daigaku/ijin/.*?</url>\n",
        "",
        xml_text,
        flags=re.S,
    )
    if people:
        locs = [hub.canonical_of(ROOM_HREF)]
        locs.extend(hub.canonical_of(person_href(person["id"])) for person in people)
        block = []
        for loc in locs:
            block.append("  <url>")
            block.append(f"    <loc>{xml_escape(loc)}</loc>")
            block.append(f"    <lastmod>{LASTMOD}</lastmod>")
            block.append("  </url>")
        if "</urlset>" not in xml_text:
            raise SystemExit("sitemap.xml の終わりが見つかりません")
        xml_text = xml_text.replace("</urlset>", "\n".join(block) + "\n</urlset>")
    ET.fromstring(xml_text)
    return xml_text


def public_outputs(data, people):
    pages = render_pages(data, people, sample=False)
    hub_html = patch_hook(open(HUB_PATH, encoding="utf-8").read(), entrance_block(data, people))
    sitemap = patch_sitemap(open(SITEMAP_PATH, encoding="utf-8").read(), people)
    return pages, hub_html, sitemap


def write_public(pages, hub_html, sitemap):
    if os.path.isdir(PUBLIC_DIR):
        shutil.rmtree(PUBLIC_DIR)
    for rel, text in pages.items():
        path = os.path.join(ROOT, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(text)
    with open(HUB_PATH, "w", encoding="utf-8") as handle:
        handle.write(hub_html)
    with open(SITEMAP_PATH, "w", encoding="utf-8") as handle:
        handle.write(sitemap)


def assert_same(pages, hub_html, sitemap):
    if pages:
        for rel, text in pages.items():
            path = os.path.join(ROOT, rel)
            if not os.path.isfile(path) or open(path, encoding="utf-8").read() != text:
                raise SystemExit("作り直しが必要です: " + rel)
    elif os.path.isdir(PUBLIC_DIR):
        raise SystemExit("掲載する人がいないのに daigaku/ijin があります")
    current_hub = open(HUB_PATH, encoding="utf-8").read()
    if current_hub != hub_html:
        raise SystemExit("サウナ大学の入り口が、脚本の出力と違います")
    current_map = open(SITEMAP_PATH, encoding="utf-8").read()
    if current_map != sitemap:
        raise SystemExit("sitemap.xml が脚本の出力と違います")


def sample_people():
    roles = [
        "掲載前の見本",
        "名札が二行になっても、枠の上端は揃う",
        "掲載前の見本",
        "掲載前の見本",
        "掲載前の見本",
        "掲載前の見本",
        "掲載前の見本",
        "掲載前の見本",
    ]
    names = ["見本 甲", "見本 乙", "見本 丙", "見本 丁", "見本 戊", "見本 己", "見本 庚", "見本 辛"]
    people = []
    for index, name in enumerate(names):
        people.append({
            "id": f"mihon-{index + 1}",
            "published": False,
            "name": name,
            "name_latin": "Sample",
            "era": "----",
            "role": roles[index],
            "summary": "このページは見本です。実在の人物ではなく、公開していません。",
            "paragraphs": [
                "このページは、部屋の見え方を確認するための見本です。実在の人物ではなく、事実は書いていません。",
                "公開用のデータには入っていません。サウナ大学の入り口からも、サイトマップからも辿れません。",
            ],
            "why": "見本なので、読者への意味はありません。",
            "sources": [],
        })
    return people


def write_tree(directory, pages):
    for rel, text in pages.items():
        path = os.path.join(directory, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(text)


def smoke_pages(pages):
    if "daigaku/ijin/index.html" not in pages:
        raise SystemExit("見本の部屋ができません")
    for rel, text in pages.items():
        if text.count(hub.GA_ID) != 2:
            raise SystemExit("GAの数が違います: " + rel)
        if hub.ADS_SNIPPET not in text:
            raise SystemExit("広告タグがありません: " + rel)
        if text.count("<h1") != 1:
            raise SystemExit("h1が1つではありません: " + rel)
        if "ijin.css" not in text or "application/ld+json" not in text:
            raise SystemExit("見た目か構造化データがありません: " + rel)
        if "見本です" not in text:
            raise SystemExit("見本である印がありません: " + rel)
    gallery = pages["daigaku/ijin/index.html"]
    if gallery.count("ijin-card") != 8:
        raise SystemExit("見本の額が一列分ではありません")
    if gallery.count("ijin-silhouette") != 8 or "肖像は未掲載です" not in gallery:
        raise SystemExit("影の肖像がありません")
    person = pages["daigaku/ijin/mihon-1/index.html"]
    if '"@type": "Person"' not in person or '"@type": "Article"' not in person:
        raise SystemExit("人物ページの構造化データが足りません")
    if "noindex" not in person:
        raise SystemExit("見本に noindex がありません")


def memory_publish_check(data):
    fake = {
        "id": "check-only",
        "published": True,
        "name": "検査",
        "era": "----",
        "role": "検査用",
        "summary": "検査用です。ファイルには書きません。",
        "paragraphs": ["検査用の文です。"],
        "why": "検査のためです。",
        "sources": [{"label": "example", "url": "https://example.com/ijin-check"}],
    }
    pages = render_pages(data, [fake], sample=False)
    text = pages["daigaku/ijin/check-only/index.html"]
    if "noindex" in text or "見本です" in text:
        raise SystemExit("公開用の型に、見本の印が混ざっています")
    if hub.GA_ID not in text or hub.ADS_SNIPPET not in text:
        raise SystemExit("公開用の型に計測タグがありません")
    sitemap = patch_sitemap(open(SITEMAP_PATH, encoding="utf-8").read(), [fake])
    if sitemap.count("/daigaku/ijin/") != 2:
        raise SystemExit("人が一人のとき、サイトマップは部屋と人物の2件です")
    block = entrance_block(data, [fake])
    if ROOM_HREF not in block or "検査" not in block:
        raise SystemExit("入り口のリンクが作れません")
    disk = open(SITEMAP_PATH, encoding="utf-8").read()
    if "example.com/ijin-check" in disk or "/daigaku/ijin/" in disk:
        raise SystemExit("検査用のURLがサイトマップに残っています")


def preview_dir_from_args():
    if "--preview" not in sys.argv:
        return ""
    index = sys.argv.index("--preview")
    if index + 1 < len(sys.argv) and not sys.argv[index + 1].startswith("-"):
        return sys.argv[index + 1]
    return os.path.join(tempfile.gettempdir(), "ijin-preview")


def main():
    data = load_data()
    people = published_people(data)
    preview = preview_dir_from_args()
    if preview:
        if os.path.commonpath([os.path.abspath(preview), ROOT]) == ROOT:
            raise SystemExit("見本はリポジトリの外に書いてください")
        pages = render_pages(data, sample_people(), sample=True)
        write_tree(preview, pages)
        smoke_pages(pages)
        print("見本を書きました: " + preview)
        return
    pages, hub_html, sitemap = public_outputs(data, people)
    if "--check" in sys.argv:
        assert_same(pages, hub_html, sitemap)
        if not people:
            with tempfile.TemporaryDirectory() as directory:
                sample_pages = render_pages(data, sample_people(), sample=True)
                write_tree(directory, sample_pages)
                smoke_pages(sample_pages)
            memory_publish_check(data)
            print("偉人たちの部屋: 掲載0人。見本は公開していません。サイトマップは部屋の外です。")
        else:
            print(f"偉人たちの部屋: 掲載{len(people)}人")
        return
    write_public(pages, hub_html, sitemap)
    print(f"偉人たちの部屋: 掲載{len(people)}人")


if __name__ == "__main__":
    main()
