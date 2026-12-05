/**
 * 施設レビュー記事から、暗号化する本文（良い点・惜しい点・文章）の範囲を取り出す。
 * 点数カード、スコアの棒、アクセスリンク、広告枠は範囲に入れない。
 */
export function findDivEnd(html, openAt) {
  const re = /<div\b|<\/div>/gi;
  re.lastIndex = openAt;
  let depth = 0;
  let m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith("</")) depth -= 1;
    else depth += 1;
    if (depth === 0) return m.index + m[0].length;
  }
  throw new Error("div の対応が取れていません");
}

export function isReviewArticle(html) {
  return html.includes("SCORE BREAKDOWN") && html.includes("10 ホスピタリティ");
}

const VOID_TAGS = new Set(["br", "img", "hr", "meta", "link", "input", "source", "wbr"]);
const PUBLIC_MARK = /rakuten\.co\.jp|amazon\.co\.jp|AMAZON-BOX|アフィリエイトプログラムを利用しています|公式サイトでご確認ください|訪問した時点の個人的な感想/;

export function plainText(html) {
  return html.replace(/<[^>]+>/g, "").replace(/\s+/g, "");
}

function findTagEnd(html, openAt, tag) {
  const close = `</${tag}>`;
  const i = html.toLowerCase().indexOf(close.toLowerCase(), openAt);
  if (i < 0) throw new Error(`${tag} の終わりが見つかりません`);
  return i + close.length;
}

function readElement(html, pos) {
  if (html.startsWith("<!--", pos)) {
    const end = html.indexOf("-->", pos);
    if (end < 0) throw new Error("コメントが閉じていません");
    return { start: pos, end: end + 3, html: html.slice(pos, end + 3), comment: true };
  }
  const close = html.slice(pos).match(/^<\/([a-zA-Z0-9]+)\s*>/);
  if (close) return { close: true, end: pos + close[0].length };
  const open = html.slice(pos).match(/^<([a-zA-Z0-9]+)\b[^>]*?>/);
  if (!open) return null;
  const tag = open[1].toLowerCase();
  const openEnd = pos + open[0].length;
  if (open[0].endsWith("/>") || VOID_TAGS.has(tag)) {
    return { tag, start: pos, end: openEnd, html: html.slice(pos, openEnd) };
  }
  const end = tag === "div" ? findDivEnd(html, pos) : findTagEnd(html, pos, tag);
  return { tag, start: pos, end, html: html.slice(pos, end) };
}

function isPublicBlock(html) {
  return PUBLIC_MARK.test(html);
}

/**
 * 点数カードの終わりから、アクセス欄の手前までを見る。
 * 良い点・惜しい点・文章は暗号化する。広告と注意書きは公開のまま残す。
 * @returns {{kind:'skip'}|{kind:'empty', reason?:string}|{kind:'prose', fragment:string, ranges:{start:number,end:number}[], parts:string[]}}
 */
export function extractProse(html) {
  if (!isReviewArticle(html)) return { kind: "skip" };
  const accessAt = html.indexOf("アクセス・関連リンク");
  if (accessAt < 0) return { kind: "empty", reason: "no-access" };
  const scoreLabel = html.lastIndexOf("SCORE BREAKDOWN", accessAt);
  if (scoreLabel < 0) return { kind: "empty", reason: "no-score" };
  const scoreOpen = html.lastIndexOf("<div", scoreLabel);
  if (scoreOpen < 0) return { kind: "empty", reason: "no-score-box" };
  const scoreEnd = findDivEnd(html, scoreOpen);
  const borderAt = html.lastIndexOf("border-top:1px solid #222", accessAt);
  const until = borderAt >= 0 ? html.lastIndexOf("<div", borderAt) : accessAt;
  if (until <= scoreEnd) return { kind: "empty", reason: "bounds" };

  const nodes = [];
  let pos = scoreEnd;
  while (pos < until) {
    const ws = html.slice(pos, until).match(/^\s*/)[0];
    pos += ws.length;
    if (pos >= until) break;
    const el = readElement(html, pos);
    if (!el) {
      const rest = plainText(html.slice(pos, until));
      if (rest.length >= 20) throw new Error(`本文の途中で解析が止まりました: ${rest.slice(0, 40)}`);
      break;
    }
    if (el.close) {
      pos = el.end;
      continue;
    }
    if (el.end > until) throw new Error("本文の区切りがアクセス欄まで食い込んでいます");
    nodes.push(el);
    pos = el.end;
  }

  const prose = [];
  for (const node of nodes) {
    if (node.comment) continue;
    const text = plainText(node.html);
    if (isPublicBlock(node.html)) {
      if (/良い点|惜しい点/.test(text)) throw new Error("広告枠と本文が同じ塊になっています");
      continue;
    }
    if (text.length >= 8) prose.push(node);
  }
  if (!prose.length) return { kind: "empty", reason: "no-prose" };
  const parts = prose.map((node) => node.html);
  const fragment = parts.join("\n");
  if (/AMAZON-BOX|アクセス・関連リンク|SCORE BREAKDOWN|OVERALL/.test(fragment)) {
    throw new Error("本文の切り出し範囲が広すぎます");
  }
  if (plainText(fragment).length < 20) return { kind: "empty", reason: "short" };
  return {
    kind: "prose",
    fragment,
    parts,
    ranges: prose.map((node) => ({ start: node.start, end: node.end })),
  };
}

export function htmlWithoutProse(html, found) {
  if (!found || found.kind !== "prose") return html;
  let out = html;
  for (const range of [...found.ranges].sort((a, b) => b.start - a.start)) {
    out = out.slice(0, range.start) + out.slice(range.end);
  }
  return out;
}

export function stripDivClass(html, className) {
  const re = new RegExp(`<div\\b[^>]*class=["'][^"']*\\b${className}\\b[^"']*["'][^>]*>`, "i");
  let out = html;
  let guard = 0;
  while (guard < 20) {
    const m = re.exec(out);
    if (!m) break;
    const end = findDivEnd(out, m.index);
    out = out.slice(0, m.index) + out.slice(end);
    re.lastIndex = 0;
    guard += 1;
  }
  return out;
}

export function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** 検査に使う、本文らしい断片。短すぎる箇条書きは除く。 */
export function proseSnippets(fragment) {
  const chunks = [];
  const re = /<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(fragment))) {
    const text = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    for (const part of text.split("。")) {
      const s = part.trim();
      if (s.length >= 12) chunks.push(s.slice(0, 40));
    }
  }
  return [...new Set(chunks)];
}
