/**
 * 管理画面と CI で同じルールを使う。
 * トークンやレビュー本文の実物は、このファイルに書かない。
 */
export const REPO = "gomirachelin/sauna-cospa-src";
export const BRANCH = "main";
export const PHOTO_ROOT = "assets/images/facilities";
export const PHOTO_START = "<!-- FACILITY-PHOTOS:START -->";
export const PHOTO_END = "<!-- FACILITY-PHOTOS:END -->";

export const AXES = [
  { key: "a1", label: "01 サウナ", description: "温度・湿度・広さ・熱の質。" },
  { key: "a2", label: "02 水風呂", description: "水温・深さ・広さ。冷たさの質。" },
  { key: "a3", label: "03 休憩", description: "外気浴・内気浴の快適さ。" },
  { key: "a4", label: "04 動線", description: "サウナ→水→休憩の流れ。" },
  { key: "a5", label: "05 ロウリュ", description: "ロウリュ・アウフグースの提供内容と質。" },
  { key: "a6", label: "06 スパ内施設", description: "浴室内の湯・設備の充実。" },
  { key: "a7", label: "07 スパ外施設", description: "浴室外の館内休憩・食事施設の充実。" },
  { key: "a8", label: "08 清潔さ", description: "築年数と切り離した清掃・衛生。" },
  { key: "a9", label: "09 独自性", description: "他にない体験と個性。" },
  { key: "a10", label: "10 ホスピタリティ", description: "接客と、また来たくなる温かさ。" },
];

export const LIMITS = {
  nameMax: 80,
  prefMax: 40,
  bulletMax: 400,
  bulletsMax: 12,
  paragraphMax: 2000,
  paragraphsMax: 8,
  bodyMax: 6000,
  photoMax: 8,
  photoBytes: 600 * 1024,
  photoEdge: 1600,
  altMax: 80,
};

const TOKEN_RE = /github_pat_[A-Za-z0-9_]{10,}|ghp_[A-Za-z0-9]{20,}/;

export function scrubSecrets(text, secrets) {
  let out = String(text ?? "");
  const list = Array.isArray(secrets) ? secrets : [secrets];
  for (const secret of list) {
    if (typeof secret === "string" && secret.length >= 8) out = out.split(secret).join("［隠しました］");
  }
  return out;
}

export function containsSecretToken(text) {
  return TOKEN_RE.test(String(text ?? ""));
}

export function scoreError(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "点数は数値にしてください";
  const rounded = Math.round(value * 10) / 10;
  if (Math.abs(rounded - value) > 1e-6) return "点数は0.5刻みにしてください";
  if (rounded < 0 || rounded > 10) return "点数は0から10までです";
  if (Math.abs(rounded * 2 - Math.round(rounded * 2)) > 1e-6) return "点数は0.5刻みにしてください";
  return null;
}

export function parseScoreInput(raw) {
  if (raw == null) return { empty: true };
  const text = typeof raw === "number" ? String(raw) : String(raw).trim();
  if (!text) return { empty: true };
  const value = Number(text);
  const error = scoreError(value);
  if (error) return { error };
  return { value: Math.round(value * 2) / 2 };
}

export function formatJsonScore(value) {
  return (Math.round(Number(value) * 10) / 10).toFixed(1);
}

export function formatArticleScore(value) {
  const rounded = Math.round(Number(value) * 10) / 10;
  if (Math.abs(rounded - Math.round(rounded)) < 1e-6) return String(Math.round(rounded));
  return rounded.toFixed(1);
}

export function axesError(axes) {
  if (axes == null) return [];
  if (typeof axes !== "object" || Array.isArray(axes)) return ["点数の形が違います"];
  const errors = [];
  for (const axis of AXES) {
    if (!Object.prototype.hasOwnProperty.call(axes, axis.key)) {
      errors.push(`${axis.label}がありません`);
      continue;
    }
    const error = scoreError(axes[axis.key]);
    if (error) errors.push(`${axis.label}: ${error}`);
  }
  for (const key of Object.keys(axes)) {
    if (!AXES.some((axis) => axis.key === key)) errors.push(`不明な点数項目です (${key})`);
  }
  return errors;
}

export function axesEqual(left, right) {
  const leftOn = left && typeof left === "object";
  const rightOn = right && typeof right === "object";
  if (!leftOn && !rightOn) return true;
  if (!leftOn || !rightOn) return false;
  return AXES.every((axis) => Number(left[axis.key]) === Number(right[axis.key]));
}

export function isSafeSlug(slug) {
  return typeof slug === "string"
    && slug.length > 0
    && slug.length <= 80
    && !slug.includes("/")
    && !slug.includes("\\")
    && !slug.includes("..")
    && slug !== "."
    && slug !== "..";
}

export function validateRankings(data) {
  const errors = [];
  if (!data || typeof data !== "object" || Array.isArray(data)) return ["ランキングデータの形が違います"];
  if (data.schemaVersion !== 1) errors.push("ランキングデータの版が未対応です");
  if (!Array.isArray(data.axes) || data.axes.length !== 10) errors.push("評価項目は10個である必要があります");
  else {
    AXES.forEach((axis, index) => {
      if (data.axes[index]?.key !== axis.key) errors.push(`評価項目 ${axis.key} の並びが違います`);
    });
  }
  if (!Array.isArray(data.facilities) || data.facilities.length === 0) {
    errors.push("施設がありません");
    return errors;
  }
  const seen = new Set();
  data.facilities.forEach((facility, index) => {
    const where = `${index + 1}件目`;
    if (!facility || typeof facility !== "object") {
      errors.push(`${where}の形が違います`);
      return;
    }
    const name = typeof facility.name === "string" ? facility.name.trim() : "";
    if (!name) errors.push(`${where}に施設名がありません`);
    else if (name.length > LIMITS.nameMax) errors.push(`${name} の施設名が長すぎます`);
    else if (seen.has(name)) errors.push(`施設名が重複しています: ${name}`);
    else seen.add(name);
    if (typeof facility.pref !== "string" || !facility.pref.trim()) errors.push(`${name || where} のエリアがありません`);
    else if (facility.pref.length > LIMITS.prefMax) errors.push(`${name} のエリア名が長すぎます`);
    if (typeof facility.closed !== "boolean") errors.push(`${name || where} の閉店の値が違います`);
    if (facility.slug != null && !isSafeSlug(facility.slug)) errors.push(`${name || where} の記事フォルダ名が使えません`);
    for (const error of axesError(facility.axes)) errors.push(`${name || where}: ${error}`);
  });
  return errors;
}

export function validateReviewText(review) {
  const errors = [];
  if (!review || review.ok === false) return errors;
  const good = (review.good || []).map((line) => String(line).trim()).filter(Boolean);
  const bad = (review.bad || []).map((line) => String(line).trim()).filter(Boolean);
  const paragraphs = (review.paragraphs || []).map((line) => String(line).trim()).filter(Boolean);
  if (good.length < 1) errors.push("良い点を1つ以上入れてください");
  if (good.length > LIMITS.bulletsMax) errors.push(`良い点は${LIMITS.bulletsMax}個までです`);
  good.forEach((line, index) => {
    if (line.length > LIMITS.bulletMax) errors.push(`良い点${index + 1}が長すぎます（${line.length}文字）`);
  });
  if (review.hasBad && bad.length < 1) errors.push("惜しい点を1つ以上入れてください");
  if (bad.length > LIMITS.bulletsMax) errors.push(`惜しい点は${LIMITS.bulletsMax}個までです`);
  bad.forEach((line, index) => {
    if (line.length > LIMITS.bulletMax) errors.push(`惜しい点${index + 1}が長すぎます（${line.length}文字）`);
  });
  if (paragraphs.length < 1) errors.push("本文を1段落以上入れてください");
  if (paragraphs.length > LIMITS.paragraphsMax) errors.push(`本文は${LIMITS.paragraphsMax}段落までです`);
  let body = 0;
  paragraphs.forEach((line, index) => {
    body += line.length;
    if (line.length > LIMITS.paragraphMax) errors.push(`本文${index + 1}が長すぎます（${line.length}文字）`);
  });
  if (body > LIMITS.bodyMax) errors.push(`本文が長すぎます（${body}文字）`);
  return errors;
}

export function targetSize(width, height, maxEdge = LIMITS.photoEdge) {
  const edge = Math.max(Number(width) || 0, Number(height) || 0);
  if (!edge || edge <= maxEdge) return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
  const scale = maxEdge / edge;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function imageMagicError(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (data.length < 12) return "画像ファイルが小さすぎます";
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return null;
  if (data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) return null;
  const riff = String.fromCharCode(...data.slice(0, 4));
  const webp = String.fromCharCode(...data.slice(8, 12));
  if (riff === "RIFF" && webp === "WEBP") return null;
  return "画像は JPEG、PNG、WebP だけ使えます";
}

export function validateImageFile(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  const errors = [];
  const magic = imageMagicError(data);
  if (magic) errors.push(magic);
  if (data.length > LIMITS.photoBytes) errors.push(`画像が大きすぎます（${data.length}バイト、上限${LIMITS.photoBytes}）`);
  return errors;
}

export function isSafePhotoPath(path, slug) {
  if (!isSafeSlug(slug) || typeof path !== "string") return false;
  const prefix = `${PHOTO_ROOT}/${slug}/`;
  if (!path.startsWith(prefix)) return false;
  return /^p-\d+-[a-f0-9]{8}\.jpg$/.test(path.slice(prefix.length));
}

export function validatePhotos(photos, slug) {
  const errors = [];
  if (!Array.isArray(photos)) return ["写真の形が違います"];
  if (photos.length > LIMITS.photoMax) errors.push(`写真は${LIMITS.photoMax}枚までです`);
  const seen = new Set();
  photos.forEach((photo, index) => {
    const where = `写真${index + 1}`;
    if (!photo || !isSafePhotoPath(photo.path, slug)) errors.push(`${where}の置き場所が不正です`);
    else if (seen.has(photo.path)) errors.push(`${where}のファイル名が重複しています`);
    else seen.add(photo.path);
    const alt = String(photo?.alt || "").trim();
    if (!alt) errors.push(`${where}の説明がありません`);
    else if (alt.length > LIMITS.altMax) errors.push(`${where}の説明が長すぎます`);
  });
  return errors;
}

export function quoteSegment(value) {
  return encodeURIComponent(String(value)).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

export function repoPathToSrc(path) {
  return `/sauna-cospa/${String(path).split("/").map(quoteSegment).join("/")}`;
}

export function srcToRepoPath(src) {
  const prefix = "/sauna-cospa/";
  if (typeof src !== "string" || !src.startsWith(prefix)) return null;
  const raw = src.split("?")[0].split("#")[0].slice(prefix.length);
  try {
    return raw.split("/").map((part) => decodeURIComponent(part)).join("/");
  } catch {
    return null;
  }
}

export function cleanText(html) {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, "\"")
    .replace(/&#0*39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function matchBrace(raw, openIndex) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = openIndex; index < raw.length; index += 1) {
    const char = raw[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === "\"") inString = false;
      continue;
    }
    if (char === "\"") {
      inString = true;
      continue;
    }
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
  }
  throw new Error("データの括弧が閉じていません");
}

function renderAxesBlock(axes) {
  const lines = AXES.map((axis, index) => {
    const comma = index === AXES.length - 1 ? "" : ",";
    return `        "${axis.key}": ${formatJsonScore(axes[axis.key])}${comma}`;
  });
  return `{\n${lines.join("\n")}\n      }`;
}

function removeAxesBlock(objectText) {
  const keyAt = objectText.search(/"axes"\s*:/);
  if (keyAt < 0) return objectText;
  const brace = objectText.indexOf("{", keyAt);
  const end = matchBrace(objectText, brace);
  let after = end;
  while (after < objectText.length && /[ \t]/.test(objectText[after])) after += 1;
  if (objectText[after] === ",") after += 1;
  if (objectText[after] === "\n") after += 1;
  let from = keyAt;
  while (from > 0 && /[ \t]/.test(objectText[from - 1])) from -= 1;
  if (objectText[from - 1] === "\n") from -= 1;
  return `${objectText.slice(0, from)}\n${objectText.slice(after)}`;
}

export function replaceFacilityAxes(raw, name, axes) {
  if (typeof raw !== "string") throw new Error("ランキングデータが読めません");
  if (axes != null) {
    const errors = axesError(axes);
    if (errors.length) throw new Error(errors.join("、"));
  }
  const needle = `"name": ${JSON.stringify(name)}`;
  const at = raw.indexOf(needle);
  if (at < 0) throw new Error("施設名がデータにありません");
  if (raw.indexOf(needle, at + needle.length) >= 0) throw new Error("施設名が重複しています");
  let start = at - 1;
  while (start >= 0 && /\s/.test(raw[start])) start -= 1;
  if (raw[start] !== "{") throw new Error("施設データの始まりが読み取れません");
  const end = matchBrace(raw, start);
  const objectText = raw.slice(start, end);
  let updated;
  if (axes == null) {
    updated = removeAxesBlock(objectText);
  } else {
    const rendered = renderAxesBlock(axes);
    const keyAt = objectText.search(/"axes"\s*:/);
    if (keyAt >= 0) {
      const brace = objectText.indexOf("{", keyAt);
      const axesEnd = matchBrace(objectText, brace);
      updated = `${objectText.slice(0, keyAt)}"axes": ${rendered}${objectText.slice(axesEnd)}`;
    } else {
      const close = objectText.lastIndexOf("}");
      const head = objectText.slice(0, close).replace(/[ \t\n\r]+$/, "");
      const comma = head.endsWith(",") ? "" : ",";
      updated = `${head}${comma}\n      "axes": ${rendered}\n    }`;
    }
  }
  return raw.slice(0, start) + updated + raw.slice(end);
}

function scoreSegmentBounds(html) {
  const bounds = [];
  let cursor = 0;
  for (let index = 0; index < AXES.length; index += 1) {
    const label = AXES[index].label;
    const start = html.indexOf(label, cursor);
    if (start < 0) return null;
    let end;
    if (index + 1 < AXES.length) {
      end = html.indexOf(AXES[index + 1].label, start + label.length);
      if (end < 0) return null;
    } else {
      const next = html.indexOf("良い点", start + label.length);
      end = next < 0 ? html.length : next;
    }
    bounds.push({ start, end, key: AXES[index].key, label });
    cursor = start + label.length;
  }
  return bounds;
}

function patchScoreSegment(segment, score) {
  const wantWidth = String(Math.round(Number(score) * 10));
  const wantNumber = formatArticleScore(score);
  const width = /width:\s*(\d+(?:\.\d+)?)%/.exec(segment);
  const numbers = [...segment.matchAll(/>(\d+(?:\.\d+)?)(<\/div>)/g)];
  if (!width || !numbers.length) return null;
  const last = numbers[numbers.length - 1];
  if (width[1] === wantWidth && last[1] === wantNumber) return segment;
  let next = segment;
  if (last[1] !== wantNumber) {
    next = `${next.slice(0, last.index)}>${wantNumber}${last[2]}${next.slice(last.index + last[0].length)}`;
  }
  if (width[1] !== wantWidth) {
    const again = /width:\s*(\d+(?:\.\d+)?)%/.exec(next);
    if (!again) return null;
    next = `${next.slice(0, again.index)}${again[0].replace(again[1], wantWidth)}${next.slice(again.index + again[0].length)}`;
  }
  return next;
}

export function readArticleScores(html) {
  const bounds = scoreSegmentBounds(String(html ?? ""));
  if (!bounds) return null;
  const scores = {};
  for (const bound of bounds) {
    const segment = html.slice(bound.start, bound.end);
    const numbers = [...segment.matchAll(/>(\d+(?:\.\d+)?)<\/div>/g)];
    if (!numbers.length) return null;
    scores[bound.key] = Number(numbers[numbers.length - 1][1]);
  }
  return scores;
}

export function patchScoreBars(html, axes) {
  const errors = axesError(axes);
  if (errors.length) return { error: errors.join("、") };
  const source = String(html ?? "");
  const bounds = scoreSegmentBounds(source);
  if (!bounds) return { error: "記事の10項目の行を読み取れません" };
  let out = source;
  for (let index = bounds.length - 1; index >= 0; index -= 1) {
    const bound = bounds[index];
    const segment = out.slice(bound.start, bound.end);
    const patched = patchScoreSegment(segment, axes[bound.key]);
    if (patched == null) return { error: `${bound.label} の点数表示を更新できません` };
    out = out.slice(0, bound.start) + patched + out.slice(bound.end);
  }
  return { html: out };
}

function headingIndex(html, label) {
  const match = new RegExp(`>\\s*${label}\\s*<`).exec(html);
  return match ? match.index : -1;
}

function listAfter(html, from, until) {
  const ulStart = html.indexOf("<ul", from);
  if (ulStart < 0 || ulStart > until) return { items: [], start: -1, end: -1 };
  const ulEnd = html.indexOf("</ul>", ulStart);
  if (ulEnd < 0 || ulEnd > until) return { items: [], start: -1, end: -1 };
  const innerStart = html.indexOf(">", ulStart) + 1;
  const inner = html.slice(innerStart, ulEnd);
  const items = [...inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((match) => cleanText(match[1]));
  return { items, start: ulStart, innerStart, end: ulEnd };
}

const SKIP_PARAGRAPH = /アフィリエイト|公式サイトでご確認|訪問した時点|AMAZON|サウナのおとも|良い点|惜しい点/;

export function readReviewText(html) {
  const source = String(html ?? "");
  const goodAt = headingIndex(source, "良い点");
  const accessAt = source.indexOf("アクセス・関連リンク");
  if (goodAt < 0 || accessAt < 0 || accessAt < goodAt) {
    return { ok: false, reason: "良い点からアクセス欄までの形を読み取れません" };
  }
  const good = listAfter(source, goodAt, accessAt);
  if (!good.items.length) return { ok: false, reason: "良い点の一覧を読み取れません" };
  const badAt = headingIndex(source.slice(good.end, accessAt), "惜しい点");
  const hasBad = badAt >= 0;
  const bad = hasBad ? listAfter(source, good.end + badAt, accessAt) : { items: [], start: -1, end: good.end };
  if (hasBad && !bad.items.length) return { ok: false, reason: "惜しい点の一覧を読み取れません" };
  const proseFrom = hasBad ? bad.end : good.end;
  const prose = source.slice(proseFrom, accessAt);
  const paragraphs = [];
  for (const match of prose.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = cleanText(match[1]);
    if (text.length < 16 || SKIP_PARAGRAPH.test(text)) continue;
    paragraphs.push(text);
  }
  if (!paragraphs.length) return { ok: false, reason: "本文の段落を読み取れません" };
  return { ok: true, good: good.items, bad: bad.items, paragraphs, hasBad };
}

function replaceListItems(html, heading, items) {
  const from = headingIndex(html, heading);
  if (from < 0) return { error: `${heading}が見つかりません` };
  const accessAt = html.indexOf("アクセス・関連リンク", from);
  const found = listAfter(html, from, accessAt < 0 ? html.length : accessAt);
  if (found.start < 0) return { error: `${heading}の一覧が見つかりません` };
  const inner = html.slice(found.innerStart, found.end);
  const lis = [...inner.matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/gi)];
  let nextInner;
  if (lis.length === items.length) {
    nextInner = inner;
    for (let index = lis.length - 1; index >= 0; index -= 1) {
      const item = lis[index];
      const open = item[0].match(/^<li\b[^>]*>/i)[0];
      const close = /<\/li>\s*$/i.test(item[0]) ? item[0].match(/<\/li>\s*$/i)[0] : "</li>";
      const rebuilt = `${open}${escapeHtml(items[index])}${close.trimEnd()}`;
      nextInner = nextInner.slice(0, item.index) + rebuilt + nextInner.slice(item.index + item[0].length);
    }
  } else if (lis.length) {
    const open = lis[0][0].match(/^<li\b[^>]*>/i)[0];
    nextInner = `\n${items.map((item) => `${open}${escapeHtml(item)}</li>`).join("\n")}\n`;
  } else {
    return { error: `${heading}の行が見つかりません` };
  }
  return { html: html.slice(0, found.innerStart) + nextInner + html.slice(found.end) };
}

function insertBadList(html, items) {
  const goodAt = headingIndex(html, "良い点");
  const accessAt = html.indexOf("アクセス・関連リンク");
  const good = listAfter(html, goodAt, accessAt);
  if (good.end < 0) return { error: "良い点の一覧が見つかりません" };
  const lis = items.map((item) => `<li style='color:#a08030;margin:6px 0;line-height:1.7;'>${escapeHtml(item)}</li>`).join("\n");
  const block = `\n<p style='font-size:14px;color:#a08030;font-weight:bold;letter-spacing:2px;margin:0 0 8px 0;'>惜しい点</p>\n<ul style='padding-left:20px;margin:0;font-size:16px;'>\n${lis}\n</ul>`;
  const at = good.end + "</ul>".length;
  return { html: html.slice(0, at) + block + html.slice(at) };
}

function replaceParagraphs(html, paragraphs) {
  const review = readReviewText(html);
  if (!review.ok) return { error: review.reason };
  const goodAt = headingIndex(html, "良い点");
  const accessAt = html.indexOf("アクセス・関連リンク");
  const good = listAfter(html, goodAt, accessAt);
  const badAt = review.hasBad ? headingIndex(html.slice(good.end, accessAt), "惜しい点") : -1;
  const proseFrom = review.hasBad ? listAfter(html, good.end + badAt, accessAt).end : good.end;
  const prose = html.slice(proseFrom, accessAt);
  const matches = [];
  for (const match of prose.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = cleanText(match[1]);
    if (text.length < 16 || SKIP_PARAGRAPH.test(text)) continue;
    matches.push(match);
  }
  if (!matches.length) return { error: "本文の段落を読み取れません" };
  if (matches.length === paragraphs.length) {
    let next = prose;
    for (let index = matches.length - 1; index >= 0; index -= 1) {
      const match = matches[index];
      const open = match[0].match(/^<p\b[^>]*>/i)[0];
      const rebuilt = `${open}${escapeHtml(paragraphs[index])}</p>`;
      next = next.slice(0, match.index) + rebuilt + next.slice(match.index + match[0].length);
    }
    return { html: html.slice(0, proseFrom) + next + html.slice(accessAt) };
  }
  const open = matches[0][0].match(/^<p\b[^>]*>/i)[0];
  const lastOpen = matches[matches.length - 1][0].match(/^<p\b[^>]*>/i)[0];
  const rebuilt = paragraphs.map((paragraph, index) => {
    const tag = index === paragraphs.length - 1 ? lastOpen : open;
    return `${tag}${escapeHtml(paragraph)}</p>`;
  }).join("\n");
  const from = matches[0].index;
  const to = matches[matches.length - 1].index + matches[matches.length - 1][0].length;
  const next = prose.slice(0, from) + rebuilt + prose.slice(to);
  return { html: html.slice(0, proseFrom) + next + html.slice(accessAt) };
}

function sameLines(left, right) {
  if (left.length !== right.length) return false;
  return left.every((line, index) => line === right[index]);
}

export function applyReviewText(html, review) {
  const current = readReviewText(html);
  if (!current.ok) return { error: current.reason };
  const next = {
    good: (review.good || []).map((line) => String(line).trim()).filter(Boolean),
    bad: (review.bad || []).map((line) => String(line).trim()).filter(Boolean),
    paragraphs: (review.paragraphs || []).map((line) => String(line).trim()).filter(Boolean),
    hasBad: current.hasBad || (review.bad || []).some((line) => String(line).trim()),
  };
  const errors = validateReviewText({ ...next, ok: true, hasBad: current.hasBad || next.bad.length > 0 });
  if (errors.length) return { error: errors.join("\n") };
  if (sameLines(current.good, next.good) && sameLines(current.bad, next.bad) && sameLines(current.paragraphs, next.paragraphs)) {
    return { html: String(html) };
  }
  let out = String(html);
  if (!sameLines(current.good, next.good)) {
    const replaced = replaceListItems(out, "良い点", next.good);
    if (replaced.error) return replaced;
    out = replaced.html;
  }
  if (!sameLines(current.bad, next.bad)) {
    if (!current.hasBad && next.bad.length) {
      const inserted = insertBadList(out, next.bad);
      if (inserted.error) return inserted;
      out = inserted.html;
    } else {
      const replaced = replaceListItems(out, "惜しい点", next.bad);
      if (replaced.error) return replaced;
      out = replaced.html;
    }
  }
  if (!sameLines(current.paragraphs, next.paragraphs)) {
    const replaced = replaceParagraphs(out, next.paragraphs);
    if (replaced.error) return replaced;
    out = replaced.html;
  }
  const check = readReviewText(out);
  if (!check.ok) return { error: check.reason };
  if (!sameLines(check.good, next.good) || !sameLines(check.bad, next.bad) || !sameLines(check.paragraphs, next.paragraphs)) {
    return { error: "書き戻した本文を読み戻せません" };
  }
  return { html: out };
}

export function readPhotos(html) {
  const source = String(html ?? "");
  const start = source.indexOf(PHOTO_START);
  const end = source.indexOf(PHOTO_END);
  if (start < 0 && end < 0) return [];
  if (start < 0 || end < start) return null;
  const block = source.slice(start, end);
  const photos = [];
  for (const match of block.matchAll(/<img\b[^>]*>/gi)) {
    const tag = match[0];
    const src = /src=(['"])(.*?)\1/i.exec(tag);
    const alt = /alt=(['"])(.*?)\1/i.exec(tag);
    const width = /width=(['"])(\d+)\1/i.exec(tag);
    const height = /height=(['"])(\d+)\1/i.exec(tag);
    if (!src) continue;
    photos.push({
      path: srcToRepoPath(src[2]),
      alt: alt ? cleanText(alt[2]) : "",
      width: width ? Number(width[2]) : null,
      height: height ? Number(height[2]) : null,
    });
  }
  return photos;
}

function renderPhotoBlock(photos) {
  const images = photos.map((photo) => {
    const width = photo.width || LIMITS.photoEdge;
    const height = photo.height || 900;
    return `<img src="${repoPathToSrc(photo.path)}" alt="${escapeHtml(photo.alt)}" width="${width}" height="${height}" loading="lazy" decoding="async">`;
  }).join("\n");
  return `${PHOTO_START}\n<figure class="facility-photos">\n${images}\n</figure>\n${PHOTO_END}`;
}

export function applyPhotos(html, photos, slug) {
  const source = String(html ?? "");
  const errors = validatePhotos(photos, slug);
  if (errors.length) return { error: errors.join("\n") };
  const block = photos.length ? renderPhotoBlock(photos) : "";
  const start = source.indexOf(PHOTO_START);
  const end = source.indexOf(PHOTO_END);
  if (start >= 0 || end >= 0) {
    if (start < 0 || end < start) return { error: "写真の目印が壊れています" };
    let from = start;
    let to = end + PHOTO_END.length;
    if (!block) {
      if (source[from - 1] === "\n") from -= 1;
      if (source[to] === "\n") to += 1;
      return { html: source.slice(0, from) + source.slice(to) };
    }
    return { html: source.slice(0, start) + block + source.slice(to) };
  }
  if (!block) return { html: source };
  const marker = '<div class="entry-body">';
  const at = source.indexOf(marker);
  if (at < 0) return { error: "記事の本文の開始位置がありません" };
  const insertAt = at + marker.length;
  return { html: `${source.slice(0, insertAt)}\n${block}${source.slice(insertAt)}` };
}

export function photoDeletions(before, after) {
  const next = new Set((after || []).map((photo) => photo.path));
  return (before || []).map((photo) => photo.path).filter((path) => path && !next.has(path));
}

function renderRankRow(item, score, position) {
  const first = position === 1 ? " rank-first" : "";
  const href = item.slug ? `/sauna-cospa/${quoteSegment(String(item.slug))}/` : null;
  const linked = href ? " has-link" : "";
  const crown = position === 1 ? '<span class="pos-crown"></span>' : "";
  const name = escapeHtml(String(item.name));
  const place = escapeHtml(String(item.pref || ""));
  const label = href
    ? `<a class="name-link" href="${href}">${name} <span class="go-arrow">›</span></a>`
    : `<span class="plain-name">${name}</span>`;
  const closed = item.closed ? '<span class="closed-tag">閉店</span>' : "";
  const num = formatJsonScore(score);
  return `      <div class="rank-row${first}${linked}"><div class="pos num">${position}${crown}</div><div class="info"><div class="nm">${label}${closed}</div><div class="pl">${place}</div></div><div class="score num">${num}<span class="s">/10</span></div></div>`;
}

export function rebuildAxesPage(html, data) {
  const facilities = data?.facilities;
  if (!Array.isArray(facilities)) return { error: "施設データがありません" };
  let result = String(html ?? "");
  for (let number = 1; number <= 10; number += 1) {
    const key = `a${number}`;
    const scored = [];
    facilities.forEach((item, index) => {
      if (item?.axes && Object.prototype.hasOwnProperty.call(item.axes, key)) scored.push({ item, index });
    });
    scored.sort((left, right) => {
      const delta = Number(right.item.axes[key]) - Number(left.item.axes[key]);
      if (delta !== 0) return delta;
      return left.index - right.index;
    });
    const rows = scored.map((row, index) => renderRankRow(row.item, row.item.axes[key], index + 1)).join("\n");
    const pattern = new RegExp(
      `(<div class="axis-block" id="axis-s${number}">[\\s\\S]*?<div class="rank-list" data-metric="axis">)[\\s\\S]*?(</div>\\s*<p class="more-note num">全 \\d+ 施設</p>)`,
    );
    const match = pattern.exec(result);
    if (!match) return { error: `10項目ランキングの${number}番目を更新できません` };
    const replacement = `${match[1]}\n${rows}\n    </div>\n    <p class="more-note num">全 ${scored.length} 施設</p>`;
    result = result.slice(0, match.index) + replacement + result.slice(match.index + match[0].length);
  }
  return { html: result };
}

export function clipText(value, max = 80) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function describeListChanges(title, before, after) {
  const lines = [];
  const max = Math.max(before.length, after.length);
  for (let index = 0; index < max; index += 1) {
    if (before[index] === after[index]) continue;
    if (before[index] == null) lines.push(`${title}${index + 1}を追加: ${clipText(after[index])}`);
    else if (after[index] == null) lines.push(`${title}${index + 1}を削除: ${clipText(before[index])}`);
    else lines.push(`${title}${index + 1}: ${clipText(before[index])} → ${clipText(after[index])}`);
  }
  return lines;
}

export function describeScoreChanges(before, after) {
  const lines = [];
  for (const axis of AXES) {
    const left = before && Object.prototype.hasOwnProperty.call(before, axis.key) ? before[axis.key] : null;
    const right = after && Object.prototype.hasOwnProperty.call(after, axis.key) ? after[axis.key] : null;
    if (left == null && right == null) continue;
    if (left != null && right != null && Number(left) === Number(right)) continue;
    const from = left == null ? "なし" : formatJsonScore(left);
    const to = right == null ? "なし" : formatJsonScore(right);
    lines.push(`${axis.label}: ${from} → ${to}`);
  }
  return lines;
}

export function buildCommitMessage(name, parts) {
  const cleanName = String(name || "施設").replace(/[\r\n]/g, " ").trim();
  const detail = (parts || []).filter(Boolean).join("、") || "更新";
  let message = `管理画面: ${cleanName}（${detail}）`;
  if (message.length > 180) message = `管理画面: ${cleanName}（更新）`;
  return message;
}

export function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(String(text));
  let binary = "";
  const size = 0x8000;
  for (let index = 0; index < bytes.length; index += size) {
    binary += String.fromCharCode(...bytes.subarray(index, index + size));
  }
  return btoa(binary);
}

export function base64ToUtf8(content) {
  const binary = atob(String(content ?? "").replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new TextDecoder().decode(bytes);
}
