#!/usr/bin/env node
/**
 * 非公開のソースから、公開用のフォルダを作る。
 * 施設レビューの本文だけをパスフレーズで暗号化し、点数は平文のまま残す。
 *   SITE_PASSPHRASE=… node scripts/review-lock/build-public.mjs [dist]
 * パスフレーズが無いときは失敗する（平文のまま公開しない）。値は表示しない。
 */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { ITERATIONS, deriveKey, encryptFragment, b64 } from "./crypto.mjs";
import { extractProse, stripDivClass } from "./extract.mjs";

const root = process.argv[2] ? join(process.cwd(), process.argv[2]) : join(process.cwd(), "dist");
const source = process.cwd();
const passphrase = process.env.SITE_PASSPHRASE || "";

function die(msg) {
  console.error(`::error::${msg}`);
  console.error(`build-public: ${msg}`);
  process.exit(1);
}

if (!passphrase.trim()) die("SITE_PASSPHRASE がありません。パスフレーズなしでは公開しません。");

function copyTree(from, to) {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    if (name === ".git" || name === "dist" || name === "node_modules") continue;
    const src = join(from, name);
    const dest = join(to, name);
    if (statSync(src).isDirectory()) copyTree(src, dest);
    else cpSync(src, dest);
  }
}

rmSync(root, { recursive: true, force: true });
copyTree(source, root);

const salt = crypto.getRandomValues(new Uint8Array(16));
const key = await deriveKey(passphrase, salt, ITERATIONS, ["encrypt"]);
const saltB64 = b64(salt);

function lockMarkup(payload) {
  const json = JSON.stringify(payload);
  return `<section class="review-lock" data-review-lock>
  <div class="review-lock-gate">
    <div class="gold-rule"></div>
    <p class="review-lock-kicker">Paid review</p>
    <h2 class="review-lock-title">詳しいレビューは有料の購入者向けです</h2>
    <p class="review-lock-note">点数はこのページで見られます。文章を読むには、購入者のパスフレーズが必要です。</p>
    <form class="review-lock-form" action="#" onsubmit="return false">
      <label for="review-lock-pass">パスフレーズ</label>
      <input id="review-lock-pass" type="password" name="passphrase" autocomplete="current-password" spellcheck="false" inputmode="text">
      <button type="submit">開く</button>
    </form>
    <p class="review-lock-status" role="status"></p>
    <div class="review-lock-buy" data-review-buy>
      <button type="button" class="review-lock-soon" disabled>準備中</button>
    </div>
  </div>
  <div class="review-lock-body" hidden></div>
  <script type="application/json" id="review-cipher">${json}</script>
</section>
<script src="/sauna-cospa/assets/js/review-lock.js"></script>
`;
}

function walkHtml(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walkHtml(p, out);
    else if (name.endsWith(".html")) out.push(p);
  }
  return out;
}

let locked = 0;
const empty = [];
for (const abs of walkHtml(root)) {
  const rel = relative(root, abs).split("\\").join("/");
  let html = readFileSync(abs, "utf8");
  if (rel === "world/index.html") {
    if (!html.includes('class="world-notes"')) die("world/index.html に良い点・惜しい点の枠がありません。公開前に確認してください。");
    html = stripDivClass(html, "world-notes");
    if (html.includes('class="world-notes"')) die("WORLD の良い点・惜しい点を外せませんでした。");
  }
  let found;
  try { found = extractProse(html); }
  catch (e) { die(`${rel}: ${e.message}`); }
  if (found.kind === "skip") {
    writeFileSync(abs, html);
    continue;
  }
  if (found.kind === "empty") {
    empty.push(rel);
    writeFileSync(abs, html);
    continue;
  }
  const box = await encryptFragment(key, found.fragment);
  const payload = {
    v: 1,
    alg: "AES-GCM",
    kdf: "PBKDF2-SHA256",
    iter: ITERATIONS,
    salt: saltB64,
    iv: box.iv,
    ct: box.ct,
  };
  const markup = "\n" + lockMarkup(payload);
  const ranges = [...found.ranges].sort((a, b) => b.start - a.start);
  const firstStart = found.ranges[0].start;
  for (const range of ranges) {
    html = html.slice(0, range.start) + (range.start === firstStart ? markup : "\n") + html.slice(range.end);
  }
  for (const part of found.parts) {
    if (html.includes(part)) die(`${rel} の本文を置き換えられませんでした。`);
  }
  writeFileSync(abs, html);
  locked += 1;
}

if (locked < 40) die(`暗号化したレビューが ${locked} 件しかありません。本文の切り出しに失敗しています。`);
if (!statSync(join(root, ".nojekyll")).isFile()) die(".nojekyll が公開出力にありません。");

console.log(`build-public: レビュー本文 ${locked} 件を暗号化（本文なし ${empty.length} 件: ${empty.join(", ") || "なし"}）`);
