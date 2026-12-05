import {
  AXES,
  BRANCH,
  LIMITS,
  PHOTO_ROOT,
  REPO,
  applyPhotos,
  applyReviewText,
  axesEqual,
  base64ToUtf8,
  buildCommitMessage,
  containsSecretToken,
  describeListChanges,
  describeScoreChanges,
  patchScoreBars,
  photoDeletions,
  readArticleScores,
  readPhotos,
  readReviewText,
  rebuildAxesPage,
  replaceFacilityAxes,
  scrubSecrets,
  targetSize,
  utf8ToBase64,
  validateImageFile,
  validatePhotos,
  validateRankings,
  validateReviewText,
  parseScoreInput,
  formatJsonScore,
} from "../scripts/content-rules.mjs";

const TOKEN_KEY = "gomira-admin-pat";
const API = "https://api.github.com";
const AXES_PAGE = "10項目別ランキング/index.html";
const RANKINGS_PATH = "data/rankings.json";

const state = {
  token: "",
  facilities: [],
  rankingsRaw: "",
  rankingsSha: "",
  query: "",
  sort: "name",
  facility: null,
  articleHtml: "",
  articleSha: "",
  reviewOriginal: null,
  reviewReason: "",
  articleScores: null,
  photos: [],
  notice: "",
  history: [],
};

const app = () => document.getElementById("app");

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ""; }
  catch { return ""; }
}

function writeToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
  state.token = token;
}

function clearToken() {
  try { localStorage.removeItem(TOKEN_KEY); } catch { /* 端末が保存を拒否しても画面は閉じる */ }
  state.token = "";
  revokePreviews();
}

function tokenProblem(token) {
  const value = String(token || "").trim();
  if (!value) return "トークンを入れてください";
  if (!value.startsWith("github_pat_")) return "github_pat_ で始まる細かい権限のトークンを入れてください";
  if (value.length < 30 || /\s/.test(value)) return "トークンのコピーが途中で切れているか、空白が入っています";
  return "";
}

function explainStatus(status, message) {
  const extra = message ? `（${String(message).slice(0, 140)}）` : "";
  if (status === 401) return "トークンが正しくないか、期限が切れています";
  if (status === 403) return `このトークンでは保存できません。Contents の読み書きがあるか、main への直接保存が許可されているか確認してください${extra}`;
  if (status === 404) return "ファイルが見つかりません。トークンの対象が sauna-cospa-src か確認してください";
  if (status === 409 || status === 422) return `ほかの保存と重なったか、main が保護されています。読み込み直してからもう一度試してください${extra}`;
  return `GitHubからエラーが返りました ${status}${extra}`;
}

function encodeGitPath(path) {
  return String(path).split("/").map((part) => encodeURIComponent(part)).join("/");
}

async function gh(path, options = {}) {
  const token = state.token;
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    Authorization: `Bearer ${token}`,
    ...(options.body ? { "Content-Type": "application/json" } : {}),
  };
  let response;
  try {
    response = await fetch(`${API}${path}`, { method: options.method || "GET", headers, body: options.body, cache: "no-store" });
  } catch {
    throw Object.assign(new Error("GitHubに接続できません。通信環境を確認してください"), { status: 0 });
  }
  const text = await response.text();
  let body = null;
  if (text) {
    try { body = JSON.parse(text); }
    catch { body = { message: text.slice(0, 160) }; }
  }
  if (!response.ok) {
    const error = new Error(scrubSecrets(explainStatus(response.status, body && body.message), token));
    error.status = response.status;
    throw error;
  }
  return body;
}

async function getFile(path, ref) {
  const query = ref ? `?ref=${encodeURIComponent(ref)}` : "";
  const file = await gh(`/repos/${REPO}/contents/${encodeGitPath(path)}${query}`);
  if (!file || file.type !== "file" || !file.content) throw new Error("ファイルの中身を読み取れません");
  return { sha: file.sha, text: base64ToUtf8(file.content), base64: String(file.content).replace(/\s+/g, "") };
}

function bytesToBase64(bytes) {
  let binary = "";
  const size = 0x8000;
  for (let index = 0; index < bytes.length; index += size) {
    binary += String.fromCharCode(...bytes.subarray(index, index + size));
  }
  return btoa(binary);
}

function base64ToBytes(content) {
  const binary = atob(String(content).replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function shortHash(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest).slice(0, 4)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function revokePreviews() {
  for (const photo of state.photos || []) {
    if (photo.preview && photo.preview.startsWith("blob:")) URL.revokeObjectURL(photo.preview);
  }
}

function show(html) {
  app().innerHTML = html;
}

function gateHtml(message) {
  return `
  <header class="admin-top">
    <a class="brand" href="/sauna-cospa/"><span class="mark">G</span><span><b>GOMIRACHELIN</b><span class="tag">Admin</span></span></a>
  </header>
  <main class="admin-main">
    <p class="admin-kicker">Private editor</p>
    <h1>点数エディタ</h1>
    <p class="lede">運営者専用です。トークンを入れるまで、施設のデータは表示も変更もしません。</p>
    ${message ? `<div class="warn">${esc(message)}</div>` : ""}
    <form class="panel" id="gate-form">
      <label class="field">GitHubの細かい権限トークン
        <input id="token" type="password" autocomplete="off" spellcheck="false" inputmode="text" placeholder="github_pat_ から始まる文字列">
      </label>
      <button class="btn primary block" type="submit">このブラウザに保存して開く</button>
      <p class="note">トークンはこのブラウザの中だけに残します。保存メッセージや画面のログには出しません。</p>
      <details class="help">
        <summary>トークンの作り方</summary>
        <ol>
          <li>パソコンかスマホのブラウザで GitHub にログインします。</li>
          <li>右上の自分のアイコンを開き、Settings を押します。</li>
          <li>左の一番下にある Developer settings を開きます。</li>
          <li>Personal access tokens の Fine-grained tokens を開き、Generate new token を押します。</li>
          <li>Token name は「サウナ点数エディタ」など、自分に分かる名前にします。</li>
          <li>Resource owner は gomirachelin を選びます。組織の承認を求められたら Authorize を押します。</li>
          <li>Repository access は Only select repositories にして、sauna-cospa-src だけを選びます。</li>
          <li>Permissions の Contents だけを Read and write にします。ほかは No access のままにします。</li>
          <li>Generate token を押し、出た文字列をコピーして、上の欄に貼ります。この文字列は再表示できないので、貼るまで消さないでください。</li>
        </ol>
      </details>
    </form>
  </main>`;
}

function renderGate(message) {
  show(gateHtml(message));
  document.getElementById("gate-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const input = document.getElementById("token");
    const problem = tokenProblem(input.value);
    if (problem) {
      renderGate(problem);
      return;
    }
    writeToken(input.value.trim());
    input.value = "";
    show(shell("読み込んでいます"));
    try {
      await loadRankings();
      renderList();
    } catch (error) {
      if (error.status === 401) clearToken();
      renderGate(error.message);
    }
  });
}

function shell(inner, { savebar = "" } = {}) {
  return `
  <header class="admin-top">
    <a class="brand" href="/sauna-cospa/"><span class="mark">G</span><span><b>GOMIRACHELIN</b><span class="tag">Admin</span></span></a>
    <button class="btn small" type="button" id="forget">トークンを消す</button>
  </header>
  <main class="admin-main">${inner}</main>
  ${savebar}`;
}

function bindForget() {
  const button = document.getElementById("forget");
  if (!button) return;
  button.addEventListener("click", () => {
    clearToken();
    renderGate("このブラウザからトークンを消しました。GitHub側のトークンは、Settings の Fine-grained tokens から自分で削除できます。");
  });
}

function formatTotal(facility) {
  const total = facility.total == null ? "総合なし" : `総合 ${facility.total}`;
  const scored = facility.axes ? "10項目あり" : "10項目なし";
  return `${esc(facility.pref)} ／ ${esc(total)} ／ ${scored}`;
}

function visibleFacilities() {
  const query = state.query.trim().toLowerCase();
  const rows = state.facilities.filter((facility) => {
    if (!query) return true;
    return `${facility.name} ${facility.pref || ""} ${facility.slug || ""}`.toLowerCase().includes(query);
  });
  rows.sort((left, right) => {
    if (state.sort === "total-desc") return (right.total ?? -1) - (left.total ?? -1) || left.name.localeCompare(right.name, "ja");
    if (state.sort === "total-asc") return (left.total ?? 9999) - (right.total ?? 9999) || left.name.localeCompare(right.name, "ja");
    if (state.sort === "scored") return Number(Boolean(right.axes)) - Number(Boolean(left.axes)) || left.name.localeCompare(right.name, "ja");
    if (state.sort === "pref") return String(left.pref || "").localeCompare(String(right.pref || ""), "ja") || left.name.localeCompare(right.name, "ja");
    return left.name.localeCompare(right.name, "ja");
  });
  return rows;
}

function renderList() {
  const rows = visibleFacilities();
  show(shell(`
    <p class="admin-kicker">Facilities</p>
    <h1>施設一覧</h1>
    ${state.notice ? `<div class="warn">${esc(state.notice)}</div>` : ""}
    <div class="toolbar">
      <input id="search" type="search" placeholder="施設名・エリアで探す" value="${esc(state.query)}" enterkeyhint="search">
      <select id="sort" aria-label="並び替え">
        <option value="name">名前順</option>
        <option value="total-desc">総合が高い順</option>
        <option value="total-asc">総合が低い順</option>
        <option value="scored">10項目ありを先に</option>
        <option value="pref">エリア順</option>
      </select>
    </div>
    <p class="count" id="count">${rows.length} 件 / 全 ${state.facilities.length} 件</p>
    <div id="results">${rows.map((facility) => `
      <button class="facility-btn" type="button" data-name="${esc(facility.name)}">
        <b>${esc(facility.name)}</b>
        <span>${formatTotal(facility)}</span>
      </button>`).join("") || `<p class="note">該当する施設がありません。</p>`}
    </div>
  `));
  bindForget();
  document.getElementById("sort").value = state.sort;
  document.getElementById("search").addEventListener("input", (event) => {
    state.query = event.target.value;
    const next = visibleFacilities();
    document.getElementById("count").textContent = `${next.length} 件 / 全 ${state.facilities.length} 件`;
    document.getElementById("results").innerHTML = next.map((facility) => `
      <button class="facility-btn" type="button" data-name="${esc(facility.name)}">
        <b>${esc(facility.name)}</b>
        <span>${formatTotal(facility)}</span>
      </button>`).join("") || `<p class="note">該当する施設がありません。</p>`;
    bindFacilityButtons();
  });
  document.getElementById("sort").addEventListener("change", (event) => {
    state.sort = event.target.value;
    renderList();
    document.getElementById("search").focus();
  });
  bindFacilityButtons();
}

function bindFacilityButtons() {
  document.querySelectorAll(".facility-btn").forEach((button) => {
    button.addEventListener("click", () => openFacility(button.getAttribute("data-name")));
  });
}

async function loadRankings() {
  await gh(`/repos/${REPO}`);
  const file = await getFile(RANKINGS_PATH);
  const data = JSON.parse(file.text);
  const errors = validateRankings(data);
  if (errors.length) throw new Error(errors.slice(0, 3).join("\n"));
  state.rankingsRaw = file.text;
  state.rankingsSha = file.sha;
  state.facilities = data.facilities;
}

function money(value, unit) {
  return value == null || value === "" ? "未設定" : `${value}${unit}`;
}

function editorHtml() {
  const facility = state.facility;
  const mismatch = scoreMismatchLines();
  return `
    <button class="btn small back" type="button" id="back">一覧へ戻る</button>
    <p class="admin-kicker">Edit</p>
    <h1>${esc(facility.name)}</h1>
    <p class="meta-line">${esc(facility.pref)} ／ 総合 ${esc(money(facility.total, ""))} ／ コスパ ${esc(money(facility.cospa, ""))} ／ タイパ ${esc(money(facility.taipa, ""))}<br>平日 ${esc(money(facility.price, "円"))}${facility.closed ? " ／ 閉店" : ""}</p>
    ${state.notice ? `<div class="warn">${esc(state.notice)}</div>` : ""}
    ${mismatch.length ? `<div class="warn">記事ページの点数表示は、データと違っています（${esc(mismatch.join("、"))}）。点数を保存すると、記事の表示も保存した点数に揃えます。</div>` : ""}
    <h2 class="section-title">10 items</h2>
    ${AXES.map((axis) => {
      const current = facility.axes && Object.prototype.hasOwnProperty.call(facility.axes, axis.key) ? facility.axes[axis.key] : null;
      const unset = current == null;
      return `<div class="axis-row${unset ? " is-unset" : ""}">
        <div class="axis-head">
          <div><b>${esc(axis.label)}</b><small>${esc(axis.description)}</small></div>
          <input class="axis-num" id="score-${axis.key}" data-score="${axis.key}" inputmode="decimal" type="number" min="0" max="10" step="0.5" aria-label="${esc(axis.label)}" value="${unset ? "" : esc(current)}" placeholder="未">
        </div>
        <input data-range="${axis.key}" type="range" min="0" max="10" step="0.5" value="${unset ? "0" : esc(current)}" aria-label="${esc(axis.label)}のスライダー">
      </div>`;
    }).join("")}
    <p class="note">点数は 0 から 10 まで、0.5 刻みです。0 も有効な点数です。総合・料金はこの画面では変えません。</p>
    <h2 class="section-title">Review</h2>
    ${state.reviewReason ? `<p class="note">${esc(state.reviewReason)} 点数と写真だけ保存できます。</p>` : `
      <label class="field">良い点（1行に1つ）<textarea id="review-good">${esc((state.reviewOriginal.good || []).join("\n"))}</textarea></label>
      <label class="field">惜しい点（1行に1つ）<textarea id="review-bad">${esc((state.reviewOriginal.bad || []).join("\n"))}</textarea></label>
      <label class="field">本文（段落のあいだは空行）<textarea id="review-body">${esc((state.reviewOriginal.paragraphs || []).join("\n\n"))}</textarea></label>
    `}
    <h2 class="section-title">Photos</h2>
    <div id="photo-box"></div>
    <h2 class="section-title">History</h2>
    <div id="history"><p class="note">履歴を読み込んでいます。</p></div>
  `;
}

function scoreMismatchLines() {
  if (!state.articleScores || !state.facility.axes) return [];
  const lines = [];
  for (const axis of AXES) {
    const dataScore = state.facility.axes[axis.key];
    const pageScore = state.articleScores[axis.key];
    if (Number(dataScore) !== Number(pageScore)) lines.push(`${axis.label} 記事${pageScore}/データ${formatJsonScore(dataScore)}`);
  }
  return lines;
}

function renderPhotoBox() {
  const box = document.getElementById("photo-box");
  if (!box) return;
  if (!state.facility.slug || !state.articleSha) {
    box.innerHTML = `<p class="note">記事ページがない施設には、写真を追加できません。</p>`;
    return;
  }
  box.innerHTML = `
    ${state.photos.map((photo, index) => `
      <div class="photo-card">
        <img src="${esc(photo.preview || "")}" alt="">
        <div>
          <label class="field">説明
            <input data-alt="${index}" type="text" maxlength="${LIMITS.altMax}" value="${esc(photo.alt)}">
          </label>
          <div class="row-actions">
            <button class="btn small" type="button" data-replace="${index}">差し替え</button>
            <button class="btn small" type="button" data-remove="${index}">削除</button>
          </div>
        </div>
      </div>`).join("")}
    <button class="btn block" type="button" id="add-photo" ${state.photos.length >= LIMITS.photoMax ? "disabled" : ""}>写真を追加</button>
    <input id="photo-file" type="file" accept="image/jpeg,image/png,image/webp" hidden>
    <p class="note">JPEG・PNG・WebP を選べます。長辺 ${LIMITS.photoEdge}px まで縮小し、${Math.round(LIMITS.photoBytes / 1024)}KB 以下に圧縮してから保存します。最大 ${LIMITS.photoMax} 枚です。</p>
  `;
  const file = document.getElementById("photo-file");
  let replaceIndex = -1;
  document.getElementById("add-photo")?.addEventListener("click", () => {
    replaceIndex = -1;
    file.click();
  });
  box.querySelectorAll("[data-replace]").forEach((button) => {
    button.addEventListener("click", () => {
      replaceIndex = Number(button.getAttribute("data-replace"));
      file.click();
    });
  });
  box.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      const index = Number(button.getAttribute("data-remove"));
      const [removed] = state.photos.splice(index, 1);
      if (removed?.preview?.startsWith("blob:")) URL.revokeObjectURL(removed.preview);
      renderPhotoBox();
      updateSaveLabel();
    });
  });
  box.querySelectorAll("[data-alt]").forEach((input) => {
    input.addEventListener("input", () => {
      state.photos[Number(input.getAttribute("data-alt"))].alt = input.value.trim();
      updateSaveLabel();
    });
  });
  file.addEventListener("change", async () => {
    const picked = file.files && file.files[0];
    file.value = "";
    if (!picked) return;
    try {
      const compressed = await compressImage(picked);
      const path = `${PHOTO_ROOT}/${state.facility.slug}/p-${Date.now()}-${compressed.hash}.jpg`;
      const photo = {
        path,
        alt: state.facility.name,
        width: compressed.width,
        height: compressed.height,
        preview: compressed.preview,
        base64: compressed.base64,
        isNew: true,
      };
      if (replaceIndex >= 0 && state.photos[replaceIndex]) {
        const previous = state.photos[replaceIndex];
        if (previous.preview?.startsWith("blob:")) URL.revokeObjectURL(previous.preview);
        photo.alt = previous.alt || photo.alt;
        state.photos.splice(replaceIndex, 1, photo);
      } else {
        if (state.photos.length >= LIMITS.photoMax) throw new Error(`写真は${LIMITS.photoMax}枚までです`);
        state.photos.push(photo);
      }
      renderPhotoBox();
      updateSaveLabel();
    } catch (error) {
      window.alert(error.message || "写真を処理できません");
    }
  });
}

async function compressImage(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("JPEG、PNG、WebP の画像を選んでください");
  if (file.size > 20 * 1024 * 1024) throw new Error("元の画像が大きすぎます（20MBまで）");
  const bitmap = await createImageBitmap(file);
  const size = targetSize(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext("2d").drawImage(bitmap, 0, 0, size.width, size.height);
  if (bitmap.close) bitmap.close();
  let quality = 0.82;
  let blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  while (blob && blob.size > LIMITS.photoBytes && quality > 0.5) {
    quality = Math.round((quality - 0.1) * 10) / 10;
    blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  }
  if (!blob) throw new Error("画像を圧縮できません");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const errors = validateImageFile(bytes);
  if (errors.length) throw new Error(errors.join("、"));
  return { width: size.width, height: size.height, hash: await shortHash(bytes), preview: URL.createObjectURL(blob), base64: bytesToBase64(bytes) };
}

function linesOf(id) {
  const element = document.getElementById(id);
  if (!element) return [];
  return element.value.split("\n").map((line) => line.trim()).filter(Boolean);
}

function paragraphsOf() {
  const element = document.getElementById("review-body");
  if (!element) return [];
  return element.value.split(/\n\s*\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
}

function readAxesFromForm() {
  const axes = {};
  let filled = 0;
  for (const axis of AXES) {
    const input = document.getElementById(`score-${axis.key}`);
    const parsed = parseScoreInput(input ? input.value : "");
    if (parsed.error) return { error: `${axis.label}: ${parsed.error}` };
    if (!parsed.empty) {
      axes[axis.key] = parsed.value;
      filled += 1;
    }
  }
  if (filled === 0) {
    if (state.facility.axes) return { error: "点数をすべて空にはできません。直す項目だけ変えてください。" };
    return { axes: null };
  }
  if (filled !== 10) return { error: "10項目はすべて入力してください。空欄を残すと保存できません。" };
  const errors = validateRankings({
    schemaVersion: 1,
    axes: AXES.map((axis) => ({ key: axis.key })),
    facilities: [{ ...state.facility, axes }],
  }).filter((line) => line.includes(state.facility.name) || line.includes("点数") || line.includes("0"));
  if (errors.length) return { error: errors[0] };
  return { axes };
}

function sameLines(left, right) {
  return left.length === right.length && left.every((line, index) => line === right[index]);
}

function currentPhotos() {
  return state.photos.map((photo) => ({
    path: photo.path,
    alt: photo.alt,
    width: photo.width,
    height: photo.height,
    isNew: Boolean(photo.isNew),
  }));
}

function buildPreview() {
  const lines = [];
  const axesResult = readAxesFromForm();
  if (axesResult.error) return { error: axesResult.error, lines: [] };
  const nextAxes = axesResult.axes;
  const scoresChanged = !axesEqual(state.facility.axes || null, nextAxes);
  if (scoresChanged) lines.push(...describeScoreChanges(state.facility.axes || null, nextAxes));
  let review = null;
  if (state.reviewOriginal) {
    review = { good: linesOf("review-good"), bad: linesOf("review-bad"), paragraphs: paragraphsOf(), hasBad: state.reviewOriginal.hasBad || linesOf("review-bad").length > 0, ok: true };
    const textErrors = validateReviewText(review);
    if (textErrors.length) return { error: textErrors.join("\n"), lines };
    if (!sameLines(state.reviewOriginal.good, review.good)) lines.push(...describeListChanges("良い点", state.reviewOriginal.good, review.good));
    if (!sameLines(state.reviewOriginal.bad, review.bad)) lines.push(...describeListChanges("惜しい点", state.reviewOriginal.bad, review.bad));
    if (!sameLines(state.reviewOriginal.paragraphs, review.paragraphs)) lines.push(...describeListChanges("本文", state.reviewOriginal.paragraphs, review.paragraphs));
  }
  const photos = currentPhotos();
  const photoErrors = state.facility.slug ? validatePhotos(photos, state.facility.slug) : [];
  if (photoErrors.length) return { error: photoErrors.join("\n"), lines };
  const beforePaths = (readPhotos(state.articleHtml) || []).map((photo) => photo.path);
  const afterPaths = photos.map((photo) => photo.path);
  const added = photos.filter((photo) => photo.isNew).length;
  const removed = beforePaths.filter((path) => !afterPaths.includes(path)).length;
  const altChanged = photos.some((photo, index) => photo.alt !== (state.photoAlts || [])[index]);
  if (added) lines.push(`写真を${added}枚、圧縮して追加または差し替え`);
  if (removed) lines.push(`写真を${removed}枚削除`);
  if (!added && !removed && altChanged) lines.push("写真の説明を変更");
  return { lines, nextAxes, scoresChanged, review, photos };
}

function updateSaveLabel() {
  const button = document.getElementById("preview-save");
  if (!button) return;
  const preview = buildPreview();
  if (preview.error) {
    button.disabled = false;
    button.textContent = "入力を確認する";
    return;
  }
  button.disabled = preview.lines.length === 0;
  button.textContent = preview.lines.length ? "差分を見て保存" : "変更はありません";
}

function bindScoreInputs() {
  for (const axis of AXES) {
    const number = document.getElementById(`score-${axis.key}`);
    const range = document.querySelector(`[data-range="${axis.key}"]`);
    const row = number.closest(".axis-row");
    range.addEventListener("input", () => {
      number.value = range.value;
      row.classList.remove("is-unset");
      updateSaveLabel();
    });
    number.addEventListener("input", () => {
      const parsed = parseScoreInput(number.value);
      if (!parsed.empty && !parsed.error) range.value = String(parsed.value);
      if (!parsed.empty) row.classList.remove("is-unset");
      updateSaveLabel();
    });
  }
  ["review-good", "review-bad", "review-body"].forEach((id) => {
    const element = document.getElementById(id);
    if (element) element.addEventListener("input", updateSaveLabel);
  });
}

function renderEditor() {
  const savebar = `<div class="savebar"><button class="btn primary" type="button" id="preview-save">変更はありません</button></div>`;
  show(shell(editorHtml(), { savebar }));
  bindForget();
  document.getElementById("back").addEventListener("click", () => {
    const preview = buildPreview();
    if (!preview.error && preview.lines.length && !window.confirm("保存していない変更があります。一覧に戻りますか？")) return;
    revokePreviews();
    state.facility = null;
    renderList();
  });
  bindScoreInputs();
  renderPhotoBox();
  updateSaveLabel();
  document.getElementById("preview-save").addEventListener("click", openDiff);
  loadHistory().catch((error) => {
    const slot = document.getElementById("history");
    if (slot) slot.innerHTML = `<p class="note">${esc(error.message)}</p>`;
  });
}

async function openFacility(name, options = {}) {
  if (!options.keepNotice) state.notice = "";
  const facility = state.facilities.find((item) => item.name === name);
  if (!facility) return;
  revokePreviews();
  state.facility = facility;
  state.articleHtml = "";
  state.articleSha = "";
  state.reviewOriginal = null;
  state.reviewReason = "";
  state.articleScores = null;
  state.photos = [];
  state.photoAlts = [];
  state.history = [];
  show(shell(`<p class="lede">${esc(name)} を読み込んでいます。</p>`));
  bindForget();
  try {
    if (facility.slug) {
      try {
        const file = await getFile(`${facility.slug}/index.html`);
        state.articleHtml = file.text;
        state.articleSha = file.sha;
        state.articleScores = readArticleScores(file.text);
        const review = readReviewText(file.text);
        if (review.ok) state.reviewOriginal = review;
        else state.reviewReason = review.reason;
        const photos = readPhotos(file.text);
        if (photos === null) state.reviewReason = state.reviewReason || "写真の目印が壊れています";
        else {
          for (const photo of photos) {
            if (!photo.path) continue;
            try {
              const image = await getFile(photo.path);
              const bytes = base64ToBytes(image.base64);
              photo.preview = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
            } catch {
              photo.preview = "";
            }
            state.photos.push(photo);
          }
          state.photoAlts = state.photos.map((photo) => photo.alt);
        }
      } catch (error) {
        if (error.status !== 404) throw error;
        state.reviewReason = "記事ページがまだありません。";
      }
    } else {
      state.reviewReason = "記事ページがまだない施設です。";
    }
    renderEditor();
  } catch (error) {
    show(shell(`<div class="warn">${esc(error.message)}</div><button class="btn" type="button" id="back">一覧へ戻る</button>`));
    bindForget();
    document.getElementById("back").addEventListener("click", () => renderList());
  }
}

function openDiff() {
  const preview = buildPreview();
  if (preview.error) {
    openSheet("保存できません", `<div class="warn">${esc(preview.error)}</div>`, `<button class="btn block" type="button" id="close-sheet">戻る</button>`);
    return;
  }
  if (!preview.lines.length) return;
  const parts = [];
  if (preview.scoresChanged) {
    const detail = describeScoreChanges(state.facility.axes || null, preview.nextAxes).join("、");
    parts.push(detail && detail.length < 120 ? detail : "点数");
  }
  if (preview.review && (!sameLines(state.reviewOriginal.good, preview.review.good) || !sameLines(state.reviewOriginal.bad, preview.review.bad) || !sameLines(state.reviewOriginal.paragraphs, preview.review.paragraphs))) parts.push("本文");
  if (preview.lines.some((line) => line.startsWith("写真"))) parts.push("写真");
  const message = buildCommitMessage(state.facility.name, parts);
  openSheet("保存前の確認", `
    <ul>${preview.lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
    <p class="note">記録メッセージ: ${esc(message)}</p>
    <p class="note">非公開の編集データへ、この内容で1件保存します。公開サイトへ出るのは検査のあとで、有料の本文は暗号化されます。</p>
  `, `<button class="btn primary block" type="button" id="confirm-save">この内容で保存</button><button class="btn block" type="button" id="close-sheet">戻る</button>`);
  document.getElementById("confirm-save").addEventListener("click", () => savePreview(preview, message));
}

function openSheet(title, body, actions) {
  const back = document.createElement("div");
  back.className = "sheet-back";
  back.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><h2>${esc(title)}</h2>${body}<div class="row-actions">${actions}</div></div>`;
  document.body.appendChild(back);
  back.querySelector("#close-sheet")?.addEventListener("click", () => back.remove());
  return back;
}

async function savePreview(preview, message) {
  const button = document.getElementById("confirm-save");
  if (button) {
    button.disabled = true;
    button.textContent = "保存しています";
  }
  try {
    const sha = await commitEdits(preview, message);
    document.querySelector(".sheet-back")?.remove();
    state.notice = `保存しました（${sha.slice(0, 7)}）。公開サイトへの反映は、検査が通ったあとです。`;
    await loadRankings();
    await openFacility(state.facility.name, { keepNotice: true });
  } catch (error) {
    if (button) {
      button.disabled = false;
      button.textContent = "この内容で保存";
    }
    const slot = document.querySelector(".sheet");
    if (slot && !slot.querySelector(".warn")) {
      const warn = document.createElement("div");
      warn.className = "warn";
      warn.textContent = error.message;
      slot.insertBefore(warn, slot.querySelector(".row-actions"));
    }
  }
}

async function commitEdits(preview, message) {
  if (containsSecretToken(message) || message.includes(state.token)) throw new Error("保存メッセージにトークンが混ざっているため、中止しました");
  const ref = await gh(`/repos/${REPO}/git/ref/heads/${BRANCH}`);
  const parent = ref.object.sha;
  const rankingsFile = await getFile(RANKINGS_PATH, parent);
  if (rankingsFile.sha !== state.rankingsSha) throw new Error("点数データが別の保存で更新されています。一覧に戻って開き直してください");
  const files = [];
  const deletions = [];
  let rankingsData = JSON.parse(rankingsFile.text);
  if (preview.scoresChanged) {
    const rankingsText = replaceFacilityAxes(rankingsFile.text, state.facility.name, preview.nextAxes);
    if (containsSecretToken(rankingsText)) throw new Error("保存内容にトークンが混ざっているため、中止しました");
    rankingsData = JSON.parse(rankingsText);
    const rankingErrors = validateRankings(rankingsData);
    if (rankingErrors.length) throw new Error(rankingErrors.slice(0, 3).join("\n"));
    files.push({ path: RANKINGS_PATH, text: rankingsText });
    const axesFile = await getFile(AXES_PAGE, parent);
    const rebuilt = rebuildAxesPage(axesFile.text, rankingsData);
    if (rebuilt.error) throw new Error(rebuilt.error);
    if (rebuilt.html !== axesFile.text) files.push({ path: AXES_PAGE, text: rebuilt.html });
  }
  if (state.articleSha) {
    const articlePath = `${state.facility.slug}/index.html`;
    const articleFile = await getFile(articlePath, parent);
    if (articleFile.sha !== state.articleSha) throw new Error("記事が別の保存で更新されています。開き直してください");
    let html = articleFile.text;
    const textChanged = preview.review && (
      !sameLines(state.reviewOriginal.good, preview.review.good)
      || !sameLines(state.reviewOriginal.bad, preview.review.bad)
      || !sameLines(state.reviewOriginal.paragraphs, preview.review.paragraphs)
    );
    if (textChanged) {
      const applied = applyReviewText(html, preview.review);
      if (applied.error) throw new Error(applied.error);
      html = applied.html;
    }
    if (preview.scoresChanged && state.articleScores) {
      const patched = patchScoreBars(html, preview.nextAxes);
      if (patched.error) throw new Error(patched.error);
      html = patched.html;
    }
    const photoChanged = photoDeletions(readPhotos(articleFile.text) || [], preview.photos).length
      || preview.photos.some((photo) => photo.isNew)
      || (readPhotos(articleFile.text) || []).map((photo) => `${photo.path}|${photo.alt}`).join("\n") !== preview.photos.map((photo) => `${photo.path}|${photo.alt}`).join("\n");
    if (photoChanged) {
      const applied = applyPhotos(html, preview.photos, state.facility.slug);
      if (applied.error) throw new Error(applied.error);
      html = applied.html;
      deletions.push(...photoDeletions(readPhotos(articleFile.text) || [], preview.photos));
    }
    if (html !== articleFile.text) {
      if (containsSecretToken(html) || html.includes(state.token)) throw new Error("記事にトークンが混ざっているため、中止しました");
      files.push({ path: articlePath, text: html });
    }
    for (const photo of state.photos) {
      if (photo.isNew && photo.base64) files.push({ path: photo.path, base64: photo.base64 });
    }
  }
  if (!files.length && !deletions.length) throw new Error("保存する差分がありません");
  return commitFiles({ parent, message, files, deletions });
}

async function commitFiles({ parent, message, files, deletions }) {
  const tree = [];
  for (const file of files) {
    const content = file.base64 || utf8ToBase64(file.text);
    if (content.includes(state.token)) throw new Error("保存内容にトークンが混ざっているため、中止しました");
    const blob = await gh(`/repos/${REPO}/git/blobs`, {
      method: "POST",
      body: JSON.stringify({ content, encoding: "base64" }),
    });
    tree.push({ path: file.path, mode: "100644", type: "blob", sha: blob.sha });
  }
  for (const path of deletions) tree.push({ path, mode: "100644", type: "blob", sha: null });
  const commitObject = await gh(`/repos/${REPO}/git/commits/${parent}`);
  const madeTree = await gh(`/repos/${REPO}/git/trees`, {
    method: "POST",
    body: JSON.stringify({ base_tree: commitObject.tree.sha, tree }),
  });
  const made = await gh(`/repos/${REPO}/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message, tree: madeTree.sha, parents: [parent] }),
  });
  await gh(`/repos/${REPO}/git/refs/heads/${BRANCH}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: made.sha }),
  });
  return made.sha;
}

function formatWhen(iso) {
  return new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso));
}

async function loadHistory() {
  const name = state.facility.name;
  const rows = [];
  if (state.facility.slug) {
    const path = encodeURIComponent(`${state.facility.slug}/index.html`);
    const articleCommits = await gh(`/repos/${REPO}/commits?path=${path}&per_page=20`);
    rows.push(...articleCommits);
  }
  const dataPath = encodeURIComponent(RANKINGS_PATH);
  const dataCommits = await gh(`/repos/${REPO}/commits?path=${dataPath}&per_page=30`);
  for (const commit of dataCommits) {
    if ((commit.commit.message || "").includes(name) && !rows.some((item) => item.sha === commit.sha)) rows.push(commit);
  }
  rows.sort((left, right) => new Date(right.commit.author.date) - new Date(left.commit.author.date));
  state.history = rows.slice(0, 20);
  const slot = document.getElementById("history");
  if (!slot) return;
  if (!state.history.length) {
    slot.innerHTML = `<p class="note">この施設の履歴は、まだ見当たりません。この画面から保存すると、ここに残ります。</p>`;
    return;
  }
  slot.innerHTML = state.history.map((commit) => `
    <div class="history-item">
      <p><time>${esc(formatWhen(commit.commit.author.date))}</time><br>${esc(commit.commit.message.split("\n")[0])}</p>
      <button class="btn small" type="button" data-revert="${esc(commit.sha)}">この版に戻す</button>
    </div>`).join("");
  slot.querySelectorAll("[data-revert]").forEach((button) => {
    button.addEventListener("click", () => confirmRevert(button.getAttribute("data-revert")));
  });
}

function confirmRevert(sha) {
  const commit = state.history.find((item) => item.sha === sha);
  if (!commit) return;
  const when = formatWhen(commit.commit.author.date);
  openSheet("この版に戻す", `
    <p>${esc(when)} の点数・記事・写真を、新しい保存として書き戻します。料金やエリアなど、点数以外の項目は今のデータを残します。</p>
    <p class="note">${esc(commit.commit.message.split("\n")[0])}</p>
  `, `<button class="btn primary block" type="button" id="confirm-revert">この版の内容で書き戻す</button><button class="btn block" type="button" id="close-sheet">戻る</button>`);
  document.getElementById("confirm-revert").addEventListener("click", () => revertTo(commit, when));
}

async function listDir(ref, path) {
  try {
    const rows = await gh(`/repos/${REPO}/contents/${encodeGitPath(path)}?ref=${encodeURIComponent(ref)}`);
    return Array.isArray(rows) ? rows.filter((row) => row.type === "file").map((row) => ({ path: row.path, sha: row.sha })) : [];
  } catch (error) {
    if (error.status === 404) return [];
    throw error;
  }
}

async function revertTo(commit, when) {
  const button = document.getElementById("confirm-revert");
  if (button) {
    button.disabled = true;
    button.textContent = "書き戻しています";
  }
  try {
    const name = state.facility.name;
    const ref = await gh(`/repos/${REPO}/git/ref/heads/${BRANCH}`);
    const parent = ref.object.sha;
    const currentRankings = await getFile(RANKINGS_PATH, parent);
    const oldRankings = JSON.parse((await getFile(RANKINGS_PATH, commit.sha)).text);
    const oldFacility = oldRankings.facilities.find((item) => item.name === name);
    if (!oldFacility) throw new Error("その版の時点では、この施設がデータにありません");
    const rankingsText = replaceFacilityAxes(currentRankings.text, name, oldFacility.axes || null);
    const rankingsData = JSON.parse(rankingsText);
    const rankingErrors = validateRankings(rankingsData);
    if (rankingErrors.length) throw new Error(rankingErrors.slice(0, 3).join("\n"));
    const files = [];
    if (rankingsText !== currentRankings.text) files.push({ path: RANKINGS_PATH, text: rankingsText });
    const axesFile = await getFile(AXES_PAGE, parent);
    const rebuilt = rebuildAxesPage(axesFile.text, rankingsData);
    if (rebuilt.error) throw new Error(rebuilt.error);
    if (rebuilt.html !== axesFile.text) files.push({ path: AXES_PAGE, text: rebuilt.html });
    const deletions = [];
    if (state.facility.slug) {
      try {
        const articlePath = `${state.facility.slug}/index.html`;
        const oldArticle = await getFile(articlePath, commit.sha);
        let currentArticleText = "";
        try { currentArticleText = (await getFile(articlePath, parent)).text; }
        catch (error) { if (error.status !== 404) throw error; }
        if (oldArticle.text !== currentArticleText) files.push({ path: articlePath, text: oldArticle.text });
        const oldPhotos = readPhotos(oldArticle.text) || [];
        const folder = await listDir(parent, `${PHOTO_ROOT}/${state.facility.slug}`);
        for (const photo of oldPhotos) {
          if (!photo.path) continue;
          const image = await getFile(photo.path, commit.sha);
          const current = folder.find((item) => item.path === photo.path);
          if (!current || current.sha !== image.sha) files.push({ path: photo.path, base64: image.base64 });
        }
        const keep = new Set(oldPhotos.map((photo) => photo.path));
        deletions.push(...folder.filter((item) => !keep.has(item.path)).map((item) => item.path));
      } catch (error) {
        if (error.status !== 404) throw error;
      }
    }
    if (!files.length && !deletions.length) throw new Error("その版と今の内容に差がありません");
    const message = `管理画面: ${name} を ${when} の版へ戻す`;
    const sha = await commitFiles({ parent, message, files, deletions });
    document.querySelector(".sheet-back")?.remove();
    state.notice = `${when} の内容を書き戻しました（${sha.slice(0, 7)}）。`;
    await loadRankings();
    await openFacility(name, { keepNotice: true });
  } catch (error) {
    if (button) {
      button.disabled = false;
      button.textContent = "この版の内容で書き戻す";
    }
    const slot = document.querySelector(".sheet");
    if (slot) {
      const warn = document.createElement("div");
      warn.className = "warn";
      warn.textContent = error.message;
      slot.insertBefore(warn, slot.querySelector(".row-actions"));
    }
  }
}

async function init() {
  state.token = readToken();
  if (!state.token) {
    renderGate("");
    return;
  }
  show(shell("読み込んでいます"));
  bindForget();
  try {
    await loadRankings();
    renderList();
  } catch (error) {
    if (error.status === 401) clearToken();
    renderGate(error.message);
  }
}

if (typeof document !== "undefined") init();
