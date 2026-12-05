/* 施設レビューの本文を、購入者のパスフレーズで開く。点数は最初から表示する。 */
(function () {
  // レビュー本文の購入先。空のときはボタンを「準備中」にする。
  const REVIEW_NOTE_URL = "";
  const STORE = "gomirachelin-review-key-v1";
  const AAD = "gomirachelin/review-lock/v1";
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function b64ToBytes(s) {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function bytesToB64(u8) {
    let s = "";
    for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }

  function readStore() {
    try {
      const raw = localStorage.getItem(STORE);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeStore(value) {
    try {
      localStorage.setItem(STORE, JSON.stringify(value));
    } catch (e) {
      /* 記憶できなくても、このページは開く */
    }
  }

  function clearStore() {
    try { localStorage.removeItem(STORE); } catch (e) { /* ignore */ }
  }

  async function deriveKey(passphrase, salt, iterations) {
    const base = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: iterations },
      base,
      { name: "AES-GCM", length: 256 },
      true,
      ["decrypt"],
    );
  }

  async function importRaw(raw) {
    return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  }

  async function decryptBody(key, box) {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64ToBytes(box.iv), additionalData: enc.encode(AAD) },
      key,
      b64ToBytes(box.ct),
    );
    return dec.decode(plain);
  }

  function renderBuy(root) {
    const slot = root.querySelector("[data-review-buy]");
    if (!slot) return;
    const url = String(REVIEW_NOTE_URL || "").trim();
    slot.replaceChildren();
    if (!url) {
      const soon = document.createElement("button");
      soon.type = "button";
      soon.className = "review-lock-soon";
      soon.disabled = true;
      soon.textContent = "準備中";
      slot.appendChild(soon);
      return;
    }
    const link = document.createElement("a");
    link.className = "review-lock-buy-link";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "購入する";
    slot.appendChild(link);
  }

  function reveal(root, html) {
    const body = root.querySelector(".review-lock-body");
    const gate = root.querySelector(".review-lock-gate");
    body.innerHTML = html;
    body.hidden = false;
    gate.hidden = true;
    const field = root.querySelector("input");
    if (field) field.value = "";
  }

  async function openWithKey(root, box, key, rememberRaw) {
    const html = await decryptBody(key, box);
    if (rememberRaw) {
      writeStore({ v: 1, iter: box.iter, salt: box.salt, key: bytesToB64(rememberRaw) });
    }
    reveal(root, html);
  }

  async function bootOne(root) {
    const node = root.querySelector("#review-cipher") || document.getElementById("review-cipher");
    if (!node) return;
    const box = JSON.parse(node.textContent);
    renderBuy(root);
    const status = root.querySelector(".review-lock-status");
    const form = root.querySelector("form");
    const field = form.querySelector("input");
    const button = form.querySelector("button[type='submit']");

    const saved = readStore();
    if (saved && saved.v === 1 && saved.salt === box.salt && saved.iter === box.iter && saved.key) {
      try {
        const key = await importRaw(b64ToBytes(saved.key));
        await openWithKey(root, box, key, null);
        return;
      } catch (e) {
        clearStore();
      }
    }

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const passphrase = field.value;
      if (!passphrase) {
        status.textContent = "パスフレーズを入力してください";
        return;
      }
      status.textContent = "確認しています";
      button.disabled = true;
      field.disabled = true;
      try {
        const key = await deriveKey(passphrase, b64ToBytes(box.salt), box.iter);
        const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
        await openWithKey(root, box, key, raw);
      } catch (e) {
        status.textContent = "パスフレーズが違います";
        button.disabled = false;
        field.disabled = false;
        field.focus();
      }
    });
  }

  document.querySelectorAll("[data-review-lock]").forEach(bootOne);
})();
