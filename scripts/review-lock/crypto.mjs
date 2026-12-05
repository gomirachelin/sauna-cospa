/**
 * レビュー本文の暗号化（Node）。ブラウザの assets/js/review-lock.js と同じ形式。
 * パスフレーズは引数でのみ受け取り、表示もファイル出力もしない。
 */
export const ITERATIONS = 600000;
export const AAD = "gomirachelin/review-lock/v1";

const enc = new TextEncoder();
const dec = new TextDecoder();

export const b64 = (u8) => Buffer.from(u8).toString("base64");
export const unb64 = (s) => new Uint8Array(Buffer.from(s, "base64"));

export async function deriveKey(passphrase, salt, iterations, usages) {
  const base = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    usages,
  );
}

export async function encryptFragment(key, fragment) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: enc.encode(AAD) },
    key,
    enc.encode(fragment),
  ));
  return { iv: b64(iv), ct: b64(ct) };
}

export async function decryptFragment(key, box) {
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unb64(box.iv), additionalData: enc.encode(AAD) },
    key,
    unb64(box.ct),
  );
  return dec.decode(plain);
}
