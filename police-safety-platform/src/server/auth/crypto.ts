import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 16384,
  R = 8,
  P = 1,
  KEYLEN = 64;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((res, rej) => scrypt(password.normalize("NFKC"), salt, KEYLEN, { N, r: R, p: P }, (e, k) => (e ? rej(e) : res(k))));
}

/** scrypt 해시 — 형식: scrypt$N$r$p$솔트(base64)$해시(base64) */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[4], "base64"),
    expect = Buffer.from(parts[5], "base64");
  const key = await new Promise<Buffer>((res, rej) =>
    scrypt(password.normalize("NFKC"), salt, expect.length, { N: +parts[1], r: +parts[2], p: +parts[3] }, (e, k) => (e ? rej(e) : res(k))),
  );
  return key.length === expect.length && timingSafeEqual(key, expect);
}

/** 브라우저 쿠키에 넣을 세션 토큰 (32바이트) */
export const newToken = () => randomBytes(32).toString("base64url");
/** DB에는 토큰 원문 대신 해시만 저장 */
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const newId = (prefix: string) => prefix + randomBytes(9).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 12);
