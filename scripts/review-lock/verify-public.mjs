#!/usr/bin/env node
/**
 * 公開出力に、レビュー本文の平文が残っていないかを検査する。
 * パスフレーズが無いとき、GA4 が欠けるとき、広告タグの位置が違うとき、内部リンクが切れているときも失敗する。
 *   SITE_PASSPHRASE=… node scripts/review-lock/verify-public.mjs [dist]
 * パスフレーズの値は表示しない。
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { deriveKey, decryptFragment } from "./crypto.mjs";
import { extractProse, findDivEnd, htmlWithoutProse, proseSnippets } from "./extract.mjs";

const dist = process.argv[2] ? join(process.cwd(), process.argv[2]) : join(process.cwd(), "dist");
const source = process.cwd();
const passphrase = process.env.SITE_PASSPHRASE || "";
const fail = [];
const ok = [];
const GA = "G-GTF2GM6DNJ";
const ADS_SNIPPET = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2843806161564391" crossorigin="anonymous"></script>';
const ADS_TXT = "google.com, pub-2843806161564391, DIRECT, f08c47fec0942fa0\n";
const TEXT_EXT = new Set([".html", ".js", ".mjs", ".css", ".json", ".md", ".xml", ".txt", ".webmanifest", ".py"]);

function note(msg) { ok.push(msg); }
function bad(msg) { fail.push(msg); }

function walk(dir, out = [], skipNames = null) {
  for (const name of readdirSync(dir)) {
    if (skipNames && skipNames.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out, null);
    else out.push(p);
  }
  return out;
}

function rel(root, abs) {
  return relative(root, abs).split("\\").join("/");
}

function extOf(path) {
  const i = path.lastIndexOf(".");
  return i >= 0 ? path.slice(i).toLowerCase() : "";
}

function readTextFiles(root, skipNames) {
  const map = new Map();
  for (const abs of walk(root, [], skipNames)) {
    const r = rel(root, abs);
    if (!TEXT_EXT.has(extOf(r))) continue;
    map.set(r, readFileSync(abs, "utf8"));
  }
  return map;
}

function locs(xml) {
  return [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
}

function allowsFree(path) {
  return path.startsWith("daigaku/")
    || path === "sauna-daigaku.html"
    || path.startsWith("sauna-university/")
    || path === "how/index.html"
    || path === "why/index.html"
    || path === "index.html"
    || path.startsWith("サウナのふるさと納税");
}

function normalizePath(path) {
  const parts = [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

function linkTarget(fromFile, url) {
  const raw = url.trim();
  if (!raw || raw.includes("${") || raw.startsWith("#")) return null;
  // 画面のプログラムが組み立てるリンク（実在のURLではない）
  if (/[+('`]|\s/.test(raw)) return null;
  if (/^(https?:|mailto:|tel:|javascript:|data:)/i.test(raw)) return null;
  const pathOnly = raw.split("#")[0].split("?")[0];
  if (!pathOnly) return null;
  let path;
  if (pathOnly.startsWith("/sauna-cospa/")) {
    try { path = decodeURIComponent(pathOnly.slice("/sauna-cospa/".length)); }
    catch { return { broken: pathOnly }; }
  } else if (pathOnly.startsWith("/")) {
    return { broken: pathOnly };
  } else {
    const base = dirname(fromFile);
    try { path = normalizePath(`${base}/${decodeURIComponent(pathOnly)}`); }
    catch { return { broken: pathOnly }; }
  }
  return { path };
}

function fileExists(root, path) {
  if (!path) return existsSync(join(root, "index.html"));
  const abs = join(root, path);
  if (existsSync(abs) && statSync(abs).isFile()) return true;
  if (path.endsWith("/")) return existsSync(join(root, path, "index.html"));
  const leaf = path.split("/").pop();
  if (!leaf.includes(".")) return existsSync(join(root, path, "index.html"));
  return false;
}

if (!passphrase.trim()) bad("SITE_PASSPHRASE がありません。パスフレーズなしでは検査も公開もしません。");
if (!existsSync(join(dist, "index.html"))) bad("公開出力がありません。");
if (!existsSync(join(dist, ".nojekyll"))) bad(".nojekyll が公開出力にありません。");

const sourceText = readTextFiles(source, new Set([".git", "dist", "node_modules"]));
const distText = readTextFiles(dist, new Set([".git"]));

const sourceHtml = [...sourceText.keys()].filter((p) => p.endsWith(".html")).sort();
const distHtml = [...distText.keys()].filter((p) => p.endsWith(".html")).sort();
if (sourceHtml.join("\n") !== distHtml.join("\n")) bad("公開出力のHTML一覧がソースと違います。URLを消さないでください。");
else note(`HTML ${distHtml.length} 件はソースと同じ構成`);

function isAdminPage(path) {
  return path === "admin/index.html" || path.startsWith("admin/");
}

function headOf(html) {
  const match = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
  return match ? match[0] : "";
}

function isNoindex(html) {
  const metas = headOf(html).match(/<meta\b[^>]*>/gi) || [];
  return metas.some((tag) => /\bname\s*=\s*["']robots["']/i.test(tag) && /noindex/i.test(tag));
}

let gaMissing = 0;
let adminPages = 0;
let adsOn = 0;
let adsOff = 0;
for (const path of distHtml) {
  const html = distText.get(path);
  if (isAdminPage(path)) {
    adminPages += 1;
    adsOff += 1;
    if (html.includes(GA)) bad(`管理画面 ${path} に GA4 が入っています。管理画面には計測タグを入れません。`);
    if (html.includes("adsbygoogle") || html.includes("ca-pub-2843806161564391")) bad(`管理画面 ${path} に広告タグが入っています。`);
    if (!/noindex/i.test(html)) bad(`管理画面 ${path} に noindex がありません。`);
    continue;
  }
  if (!html.includes(GA)) gaMissing += 1;
  if (isNoindex(html)) {
    adsOff += 1;
    if (html.includes("adsbygoogle") || html.includes("ca-pub-2843806161564391")) bad(`${path} は noindex です。広告タグを入れません。`);
    continue;
  }
  if (!headOf(html).includes(ADS_SNIPPET)) bad(`${path} の head に AdSense がありません。`);
  else adsOn += 1;
}
if (gaMissing) bad(`GA4（${GA}）が無いHTMLが ${gaMissing} 件あります。`);
else note(adminPages ? `GA4 は管理画面 ${adminPages} 件を除く全HTMLにあります` : "GA4 は全HTMLにあります");
if (adsOn && !fail.some((line) => line.includes("AdSense") || line.includes("広告タグ"))) {
  note(`AdSense は公開ページ ${adsOn} 件。管理画面と noindex は ${adsOff} 件でタグなし`);
}

const adsTxt = distText.get("ads.txt") || "";
if (adsTxt !== ADS_TXT) bad("ads.txt が公開ルートに無い、または公式の1行ではありません。");
else note("ads.txt は公開ルートにあります");

const sourceMap = sourceText.get("sitemap.xml") || "";
const distMap = distText.get("sitemap.xml") || "";
const sourceLocs = locs(sourceMap);
const distLocs = locs(distMap);
if (sourceMap !== distMap) bad("sitemap.xml がソースと違います。件数と中身は維持してください。");
if (distLocs.length !== 254) bad(`sitemap.xml は 254 URL である必要があります（今は ${distLocs.length}）。`);
if (new Set(distLocs).size !== distLocs.length) bad("sitemap.xml に重複したURLがあります。");
if (distLocs.some((u) => u.includes("サウナハット-サウナマット"))) bad("サイトマップにハット・マット比較ページが入っています。");
if (distLocs.some((url) => url.toLowerCase().includes("/admin"))) bad("サイトマップに管理画面が入っています。");
if (!fail.length && sourceLocs.length === 254) note("sitemap.xml は 254 URL のまま（ハット・マット比較は含まない）");

const robots = distText.get("robots.txt") || "";
if (!robots.includes("Disallow: /sauna-cospa/admin/")) bad("robots.txt が管理画面を除外していません。");
else note("robots.txt は管理画面を除外");

const daigaku = distText.get("sauna-daigaku.html") || "";
if (!daigaku.includes('const ZEMI_NOTE_URL = "";')) bad("ZEMI_NOTE_URL が空ではありません。");
else note("ZEMI_NOTE_URL は空のまま");

const lockJs = distText.get("assets/js/review-lock.js") || "";
if (!lockJs.includes('const REVIEW_NOTE_URL = "";')) bad("REVIEW_NOTE_URL が空ではありません。");
else note("REVIEW_NOTE_URL は空のまま");

if (!(distText.get("テルマー湯/index.html") || "").includes("gomirachelin-22")
  && ![...distText.values()].some((t) => t.includes("gomirachelin-22"))) {
  bad("アフィリエイトの Amazon タグが見つかりません。");
} else note("Amazon アソシエイトのタグは残っています");

const worldSource = sourceText.get("world/index.html") || "";
const worldDist = distText.get("world/index.html") || "";
if (worldDist.includes('class="world-notes"')) bad("WORLD の良い点・惜しい点が公開出力に残っています。");
const notesAt = worldSource.indexOf('class="world-notes"');
const notesOpen = notesAt >= 0 ? worldSource.lastIndexOf("<div", notesAt) : -1;
const worldSentence = notesOpen >= 0
  ? worldSource.slice(notesOpen, findDivEnd(worldSource, notesOpen)).replace(/<[^>]+>/g, "").replace(/\s+/g, "").slice(0, 24)
  : "";
if (worldSentence.length < 16) bad("WORLD の文章を検査用に取り出せませんでした。");
else if ([...distText.values()].some((t) => t.includes(worldSentence))) bad("WORLD のレビュー文章が公開出力に残っています。");
else note("WORLD は点数とリンクだけを公開");

let locked = 0;
let empty = 0;
const canaries = [];
for (const path of sourceHtml) {
  const src = sourceText.get(path);
  const out = distText.get(path);
  let found;
  try { found = extractProse(src); }
  catch (e) { bad(`${path}: ${e.message}`); continue; }
  if (found.kind !== "prose") {
    if (found.kind === "empty") {
      empty += 1;
      if (out.includes("data-review-lock")) bad(`${path} は本文が無いのにロック枠があります。`);
      if (!out.includes("SCORE BREAKDOWN")) bad(`${path} の点数が消えました。`);
    }
    continue;
  }
  locked += 1;
  if (!out.includes("data-review-lock")) bad(`${path} にロック枠がありません。`);
  if (!out.includes("詳しいレビューは有料の購入者向けです")) bad(`${path} の案内文がありません。`);
  if (!out.includes("SCORE BREAKDOWN") || !out.includes("OVERALL")) bad(`${path} の点数が消えました。`);
  if (!out.includes("/sauna-cospa/assets/js/review-lock.js")) bad(`${path} が解錠スクリプトを読んでいません。`);
  if (out.includes('"reviewBody"')) bad(`${path} の JSON-LD にレビュー本文があります。`);
  for (const part of found.parts) {
    if (out.includes(part)) bad(`${path} に本文のHTMLが平文で残っています。`);
  }
  const publicPart = htmlWithoutProse(src, found);
  const snippets = proseSnippets(found.fragment).filter((s) => !publicPart.includes(s));
  if (!snippets.length) bad(`${path} は公開部分と本文が区別できません。説明文に本文が混ざっている可能性があります。`);
  else canaries.push({ path, snippets });
}
if (locked < 40) bad(`暗号化したレビューが ${locked} 件しかありません。`);
else note(`レビュー本文 ${locked} 件をロック（本文なし ${empty} 件）`);

for (const { path, snippets } of canaries) {
  for (const snippet of snippets) {
    for (const [file, text] of distText) {
      if (!text.includes(snippet)) continue;
      if (allowsFree(file) && (sourceText.get(file) || "").includes(snippet)) continue;
      bad(`${file} にレビュー本文が平文で残っています（${path}）`);
      break;
    }
  }
}

if (passphrase) {
  const needle = Buffer.from(passphrase, "utf8");
  const leaked = [];
  for (const abs of walk(dist)) {
    if (readFileSync(abs).includes(needle)) leaked.push(rel(dist, abs));
  }
  if (leaked.length) bad(`パスフレーズが公開出力に入っています: ${leaked.join(", ")}`);
  else note("パスフレーズは公開出力のどのファイルにも入っていません");

  try {
    const sample = distText.get(canaries[0]?.path || "");
    const box0 = JSON.parse((sample.match(/<script type="application\/json" id="review-cipher">([\s\S]*?)<\/script>/) || [])[1] || "null");
    if (!box0 || box0.kdf !== "PBKDF2-SHA256" || box0.iter < 600000 || box0.alg !== "AES-GCM") {
      bad("暗号の方式が弱いか、想定と違います。");
    } else note(`暗号は AES-GCM、鍵は PBKDF2-SHA256 を ${box0.iter} 回`);
    const key = await deriveKey(passphrase, Buffer.from(box0.salt, "base64"), box0.iter, ["decrypt"]);
    let opened = 0;
    for (const { path } of canaries) {
      const src = extractProse(sourceText.get(path));
      const m = distText.get(path).match(/<script type="application\/json" id="review-cipher">([\s\S]*?)<\/script>/);
      if (!m) { bad(`${path} の暗号データがありません。`); continue; }
      const box = JSON.parse(m[1]);
      if (box.salt !== box0.salt) bad(`${path} の塩が他のページと違います。`);
      let plain = "";
      try { plain = await decryptFragment(key, box); }
      catch { bad(`${path} はパスフレーズで開けません。`); continue; }
      if (plain !== src.fragment) bad(`${path} を開いた文章がソースと違います。`);
      else opened += 1;
    }
    if (opened === canaries.length && canaries.length) note(`パスフレーズで ${opened} 件の本文を開け、ソースと一致`);
  } catch (e) {
    bad(`暗号の検査に失敗しました: ${e.message}`);
  }
}

const broken = [];
for (const path of distHtml) {
  const html = distText.get(path);
  const re = /\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let m;
  while ((m = re.exec(html))) {
    const url = m[1] ?? m[2] ?? "";
    const target = linkTarget(path, url);
    if (!target) continue;
    if (target.broken || !fileExists(dist, target.path)) broken.push(`${path} → ${url}`);
  }
}
if (broken.length) bad(`内部リンクが ${broken.length} 件切れています。例: ${broken.slice(0, 8).join(" / ")}`);
else note(`内部リンク ${distHtml.length} ファイルを確認し、切れはありません`);

for (const line of ok) console.log("OK  ", line);
if (fail.length) {
  for (const line of fail) console.error("FAIL", line);
  console.error(`::error::review-lock: ${fail.length} 件。公開しません。`);
  process.exit(1);
}
console.log("review-lock verify: passed");
