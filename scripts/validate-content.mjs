#!/usr/bin/env node
/**
 * 点数・本文・写真のルールを検査する。不正なら終了コード 1。
 * レビュー本文の中身は表示しない。トークンも表示しない。
 *   node scripts/validate-content.mjs
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { extractProse } from "./review-lock/extract.mjs";
import {
  AXES,
  LIMITS,
  PHOTO_ROOT,
  applyPhotos,
  applyReviewText,
  axesEqual,
  buildCommitMessage,
  containsSecretToken,
  describeScoreChanges,
  patchScoreBars,
  photoDeletions,
  readArticleScores,
  readPhotos,
  readReviewText,
  rebuildAxesPage,
  replaceFacilityAxes,
  scrubSecrets,
  scoreError,
  targetSize,
  utf8ToBase64,
  base64ToUtf8,
  validateImageFile,
  validateRankings,
  validateReviewText,
} from "./content-rules.mjs";

const root = process.cwd();
const fail = [];
const ok = [];

function bad(message) { fail.push(message); }
function note(message) { ok.push(message); }

function read(path) {
  return readFileSync(join(root, path), "utf8");
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    if (statSync(abs).isDirectory()) walk(abs, out);
    else out.push(abs);
  }
  return out;
}

function assert(condition, message) {
  if (!condition) bad(message);
}

const rankingsRaw = read("data/rankings.json");
let rankings;
try {
  rankings = JSON.parse(rankingsRaw);
} catch (error) {
  bad(`data/rankings.json を読めません: ${error.message}`);
  rankings = { facilities: [] };
}

const rankingErrors = validateRankings(rankings);
if (rankingErrors.length) bad(`ランキングデータ: ${rankingErrors.slice(0, 8).join(" / ")}`);
else note(`ランキングデータ ${rankings.facilities.length} 施設を検査`);

const dup = structuredClone(rankings);
dup.facilities.push({ ...dup.facilities[0] });
assert(validateRankings(dup).some((line) => line.includes("重複")), "重複した施設名を見落としています");

const badScore = structuredClone(rankings);
const scored = badScore.facilities.find((item) => item.axes);
scored.axes = { ...scored.axes, a1: 11 };
assert(validateRankings(badScore).some((line) => line.includes("0から10")), "範囲外の点数を見落としています");
scored.axes = { ...scored.axes, a1: 7.3 };
assert(validateRankings(badScore).some((line) => line.includes("0.5")), "0.5刻みでない点数を見落としています");
scored.axes = { ...scored.axes, a1: "7" };
assert(validateRankings(badScore).length, "文字の点数を見落としています");
assert(scoreError(0) == null && scoreError(10) == null && scoreError(7.5) == null, "正当な点数を拒否しています");

let stableAxes = 0;
for (const facility of rankings.facilities) {
  if (!facility.axes) continue;
  const next = replaceFacilityAxes(rankingsRaw, facility.name, facility.axes);
  if (next !== rankingsRaw) bad(`点数を変えていないのにデータが書き換わります: ${facility.name}`);
  else stableAxes += 1;
}
if (stableAxes) note(`点数の書き戻しは ${stableAxes} 件で元のまま`);

const sample = rankings.facilities.find((item) => item.axes);
const changedAxes = { ...sample.axes, a1: sample.axes.a1 === 10 ? 9 : 10 };
const changedRaw = replaceFacilityAxes(rankingsRaw, sample.name, changedAxes);
const changedData = JSON.parse(changedRaw);
const changedFacility = changedData.facilities.find((item) => item.name === sample.name);
assert(changedFacility.axes.a1 === changedAxes.a1, "点数の変更がデータに入りません");
assert(validateRankings(changedData).length === 0, "点数を1つ変えるとデータ全体が不正になります");
assert(changedRaw !== rankingsRaw, "点数を変えてもデータが変わりません");
const othersSame = rankings.facilities.every((item) => {
  if (item.name === sample.name) return true;
  const next = changedData.facilities.find((row) => row.name === item.name);
  return JSON.stringify(item) === JSON.stringify(next);
});
assert(othersSame, "1施設の点数変更が他の施設に影響しています");

const plain = rankings.facilities.find((item) => !item.axes);
const addedRaw = replaceFacilityAxes(rankingsRaw, plain.name, Object.fromEntries(AXES.map((axis) => [axis.key, 6])));
const added = JSON.parse(addedRaw);
assert(axesEqual(added.facilities.find((item) => item.name === plain.name).axes, Object.fromEntries(AXES.map((axis) => [axis.key, 6]))), "未採点の施設に点数を足せません");
const removedRaw = replaceFacilityAxes(rankingsRaw, sample.name, null);
const removed = JSON.parse(removedRaw);
assert(!removed.facilities.find((item) => item.name === sample.name).axes, "点数を外せません");
assert(validateRankings(removed).length === 0, "点数を外すとデータが不正になります");

const axesHtml = read("10項目別ランキング/index.html");
const rebuilt = rebuildAxesPage(axesHtml, rankings);
if (rebuilt.error) bad(rebuilt.error);
else if (rebuilt.html !== axesHtml) bad("10項目ランキングの作り直しが、今のページと一致しません");
else note("10項目ランキングは正本データと一致");

let scorePages = 0;
let scoreIdentity = 0;
let reviewOk = 0;
let reviewUnread = 0;
let reviewIdentity = 0;
const reviewLimits = [];
for (const facility of rankings.facilities) {
  if (!facility.slug) continue;
  const rel = `${facility.slug}/index.html`;
  const abs = join(root, rel);
  if (!existsSync(abs)) continue;
  const html = readFileSync(abs, "utf8");
  if (!html.includes("SCORE BREAKDOWN")) continue;
  const scores = readArticleScores(html);
  if (!scores) {
    bad(`${rel} の10項目の行を読み取れません`);
    continue;
  }
  scorePages += 1;
  const patched = patchScoreBars(html, scores);
  if (patched.error) bad(`${rel}: ${patched.error}`);
  else if (patched.html !== html) bad(`${rel} の点数を同じ値で書き戻すとページが変わります`);
  else scoreIdentity += 1;

  const review = readReviewText(html);
  if (!review.ok) {
    reviewUnread += 1;
    continue;
  }
  reviewOk += 1;
  const limitErrors = validateReviewText(review);
  if (limitErrors.length) reviewLimits.push(`${facility.name}: ${limitErrors.join("、")}`);
  const applied = applyReviewText(html, review);
  if (applied.error) bad(`${rel} の本文を同じ内容で書き戻せません: ${applied.error}`);
  else if (applied.html !== html) bad(`${rel} の本文を同じ内容で書き戻すとページが変わります`);
  else reviewIdentity += 1;
}
if (reviewLimits.length) bad(`文字数の上限を超える本文: ${reviewLimits.slice(0, 6).join(" / ")}`);
note(`記事の点数欄 ${scoreIdentity}/${scorePages} 件は同じ値で書き戻しても変化なし`);
note(`本文を読めた記事 ${reviewOk} 件、読み取れない記事 ${reviewUnread} 件（読み取れない記事は失敗にしない）`);
note(`本文の書き戻し ${reviewIdentity} 件は変化なし`);

const probePath = rankings.facilities.find((item) => item.slug === "サウナしきじ") ? "サウナしきじ/index.html" : null;
if (!probePath) bad("確認用の記事がありません");
else {
  const html = read(probePath);
  const review = readReviewText(html);
  const edited = {
    ...review,
    good: review.good.map((line, index) => (index === 0 ? `${line}です` : line)),
  };
  const applied = applyReviewText(html, edited);
  if (applied.error) bad(`本文の試験的な変更に失敗: ${applied.error}`);
  else {
    const again = readReviewText(applied.html);
    assert(again.ok && again.good[0] === edited.good[0], "変更した良い点が記事に入りません");
    assert(again.good.slice(1).join("\n") === review.good.slice(1).join("\n"), "他の良い点が変わりました");
    assert(again.paragraphs.join("\n") === review.paragraphs.join("\n"), "本文の段落が変わりました");
    assert(applied.html.includes("gomirachelin-22"), "本文の変更でアフィリエイトの印が消えました");
    let before;
    let after;
    try {
      before = extractProse(html);
      after = extractProse(applied.html);
    } catch (error) {
      bad(`本文の切り出しに失敗: ${error.message}`);
    }
    if (before && after) {
      assert(before.kind === "prose" && after.kind === "prose", "本文の変更後に暗号化の対象から外れます");
      assert(after.fragment.includes("です"), "変更した文章が暗号化の対象に入りません");
      assert(!after.fragment.includes("AMAZON-BOX"), "暗号化の範囲に広告枠が入っています");
    }
    const photos = [{
      path: `${PHOTO_ROOT}/サウナしきじ/p-1-0123abcd.jpg`,
      alt: "サウナしきじ",
      width: 1200,
      height: 800,
    }];
    const withPhotos = applyPhotos(applied.html, photos, "サウナしきじ");
    if (withPhotos.error) bad(withPhotos.error);
    else {
      const readBack = readPhotos(withPhotos.html);
      assert(readBack && readBack.length === 1 && readBack[0].path === photos[0].path, "写真の読み戻しに失敗しました");
      const prose = extractProse(withPhotos.html);
      assert(prose.kind === "prose" && !prose.fragment.includes("FACILITY-PHOTOS"), "写真が有料本文の範囲に入っています");
      assert(withPhotos.html.includes("gomirachelin-22"), "写真の追加でアフィリエイトの印が消えました");
      const cleared = applyPhotos(withPhotos.html, [], "サウナしきじ");
      assert(!cleared.error && !cleared.html.includes("FACILITY-PHOTOS"), "写真を空にすると目印が残ります");
      assert(photoDeletions(photos, []).length === 1, "消す写真の一覧が作れません");
    }
  }
}

const sized = targetSize(3200, 1600, LIMITS.photoEdge);
assert(sized.width === 1600 && sized.height === 800, "画像の長辺を縮小できていません");
assert(targetSize(800, 600).width === 800, "小さい画像まで縮小しています");
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]);
assert(validateImageFile(jpeg).length === 0, "JPEG を拒否しています");
const textBytes = new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
assert(validateImageFile(textBytes).length, "HTML を画像として通しています");
const huge = new Uint8Array(LIMITS.photoBytes + 1);
huge.set(jpeg);
assert(validateImageFile(huge).some((line) => line.includes("大きすぎ")), "大きすぎる画像を通しています");

if (existsSync(join(root, PHOTO_ROOT))) {
  for (const abs of walk(join(root, PHOTO_ROOT))) {
    const rel = relative(root, abs).split("\\").join("/");
    const bytes = readFileSync(abs);
    const imageErrors = validateImageFile(bytes);
    if (imageErrors.length) bad(`${rel}: ${imageErrors.join("、")}`);
    if (!/\/p-\d+-[a-f0-9]{8}\.jpg$/.test(rel)) bad(`${rel} のファイル名が規則と違います`);
  }
}

const sitemap = read("sitemap.xml");
const locs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1]);
const ijinData = JSON.parse(read("data/ijin.json"));
const publishedIjin = (ijinData.people || []).filter((person) => person && person.published === true);
const ijinExtra = publishedIjin.length ? publishedIjin.length + 1 : 0;
const expectedSitemap = 254 + ijinExtra;
if (locs.length !== expectedSitemap) {
  bad(`サイトマップは ${expectedSitemap} URL である必要があります（今は ${locs.length}）`);
} else note(`サイトマップは ${expectedSitemap} URL`);
const ijinLocs = locs.filter((url) => url.includes("/daigaku/ijin/"));
if (!publishedIjin.length && ijinLocs.length) bad("掲載する人がいないのに、サイトマップに偉人たちの部屋があります");
if (publishedIjin.length && ijinLocs.length !== publishedIjin.length + 1) {
  bad("サイトマップの偉人たちの部屋の数が、データの人数と違います");
}
if (locs.some((url) => url.toLowerCase().includes("admin"))) bad("サイトマップに管理画面が入っています");
if (new Set(locs).size !== locs.length) bad("サイトマップに重複があります");

const robots = read("robots.txt");
if (!robots.includes("Disallow: /sauna-cospa/admin/")) bad("robots.txt が管理画面を除外していません");
else note("robots.txt は管理画面を除外");

const ADS_SNIPPET = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2843806161564391" crossorigin="anonymous"></script>';
const ADS_TXT = "google.com, pub-2843806161564391, DIRECT, f08c47fec0942fa0\n";

function headOf(html) {
  const match = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
  return match ? match[0] : "";
}

function isNoindex(html) {
  const metas = headOf(html).match(/<meta\b[^>]*>/gi) || [];
  return metas.some((tag) => /\bname\s*=\s*["']robots["']/i.test(tag) && /noindex/i.test(tag));
}

function isAdminPath(rel) {
  return rel === "admin/index.html" || rel.startsWith("admin/");
}

const adsTxt = existsSync(join(root, "ads.txt")) ? read("ads.txt") : "";
if (adsTxt !== ADS_TXT) bad("ads.txt が公開ルートに無い、または公式の1行ではありません");
else note("ads.txt は公開ルートにあります");

let adsOn = 0;
let adsOff = 0;
for (const abs of walk(root)) {
  const rel = relative(root, abs).split("\\").join("/");
  if (rel.startsWith(".git/") || rel.startsWith("dist/") || rel.startsWith("node_modules/")) continue;
  if (!rel.endsWith(".html")) continue;
  const html = readFileSync(abs, "utf8");
  if (isAdminPath(rel) || isNoindex(html)) {
    adsOff += 1;
    if (html.includes("adsbygoogle") || html.includes("ca-pub-2843806161564391")) bad(`${rel} は管理画面か noindex です。広告タグを入れません`);
    continue;
  }
  if (!headOf(html).includes(ADS_SNIPPET)) bad(`${rel} の head に AdSense がありません`);
  else adsOn += 1;
}
if (adsOn) note(`AdSense は公開ページ ${adsOn} 件。管理画面と noindex は ${adsOff} 件でタグなし`);

const adminHtml = read("admin/index.html");
if (!/noindex/i.test(adminHtml)) bad("管理画面に noindex がありません");
if (adminHtml.includes("G-GTF2GM6DNJ")) bad("管理画面に GA4 が入っています");
if (adminHtml.includes("adsbygoogle") || adminHtml.includes("ca-pub-2843806161564391")) bad("管理画面に広告タグが入っています");
if (adminHtml.includes("SCORE BREAKDOWN")) bad("管理画面のHTMLに記事本文の目印が入っています");
if (containsSecretToken(adminHtml)) bad("管理画面にトークンらしい文字列があります");
else note("管理画面のHTMLに計測タグとトークンはありません");

for (const rel of ["admin/admin.js", "admin/admin.css", "admin/index.html", "scripts/content-rules.mjs", "docs/admin-使い方.md"]) {
  if (!existsSync(join(root, rel))) {
    bad(`${rel} がありません`);
    continue;
  }
  const text = read(rel);
  if (containsSecretToken(text)) bad(`${rel} にトークンらしい文字列があります`);
  if (text.includes("G-GTF2GM6DNJ")) bad(`${rel} に GA4 が入っています`);
}

const daigaku = read("sauna-daigaku.html");
if (!daigaku.includes('const ZEMI_NOTE_URL = "";')) bad("ZEMI_NOTE_URL が空ではありません");
const ijinHook = daigaku.match(/<!-- ijin-room:start -->([\s\S]*?)<!-- ijin-room:end -->/);
if (!ijinHook) bad("サウナ大学に、偉人たちの部屋の差し込み位置がありません");
else if (!publishedIjin.length && ijinHook[1].includes("/daigaku/ijin/")) {
  bad("掲載する人がいないのに、入り口から偉人たちの部屋へリンクしています");
} else if (publishedIjin.length && !ijinHook[1].includes("/sauna-cospa/daigaku/ijin/")) {
  bad("掲載する人がいるのに、入り口から偉人たちの部屋へ辿れません");
} else note(publishedIjin.length ? "入り口から偉人たちの部屋へ辿れます" : "偉人たちの部屋は、まだ入り口に出していません");
if (!publishedIjin.length && existsSync(join(root, "daigaku/ijin"))) {
  bad("掲載する人がいないのに daigaku/ijin があります");
}
const lockJs = read("assets/js/review-lock.js");
if (!lockJs.includes('const REVIEW_NOTE_URL = "";')) bad("REVIEW_NOTE_URL が空ではありません");
const termer = read("テルマー湯/index.html");
if (!termer.includes("gomirachelin-22")) bad("テルマー湯の Amazon タグがありません");

const secret = `github_pat_${"exampleexampleexample"}`;
assert(scrubSecrets(`失敗 ${secret}`, secret) === "失敗 ［隠しました］", "トークンの伏せ字が働きません");
assert(!buildCommitMessage("サウナしきじ", ["点数 a1 7.0→8.0", "本文"]).includes("\n"), "保存メッセージに改行があります");
assert(base64ToUtf8(utf8ToBase64("施設 7.0")) === "施設 7.0", "文字の変換が崩れます");
assert(describeScoreChanges({ a1: 7 }, { a1: 8 }).join("").includes("01 サウナ"), "点数の差分が作れません");

await import("../admin/admin.js");
note("管理画面のプログラムを読み込めました");

for (const line of ok) console.log("OK  ", line);
if (fail.length) {
  for (const line of fail) console.error("FAIL", line);
  console.error(`validate-content: ${fail.length} 件`);
  process.exit(1);
}
console.log("validate-content: passed");
