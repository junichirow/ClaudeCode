import { describe, expect, it } from "vitest";
import { checkPassword, createToken, getSecrets, isSameOrigin, verifyToken } from "../src/lib/auth";

const secrets = { password: "correct-horse", secret: "x".repeat(32) };
const now = Date.parse("2026-12-12T00:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

describe("パスワード", () => {
  it("合っていれば true、ちがえば false", () => {
    expect(checkPassword("correct-horse", secrets)).toBe(true);
    expect(checkPassword("wrong", secrets)).toBe(false);
    expect(checkPassword("", secrets)).toBe(false);
  });

  it("環境変数が足りなければ例外", () => {
    expect(() => getSecrets({ APP_PASSWORD: "short", SESSION_SECRET: "x".repeat(32) })).toThrow();
    expect(() => getSecrets({ APP_PASSWORD: "long-enough", SESSION_SECRET: "short" })).toThrow();
  });
});

describe("ログインの Cookie", () => {
  it("作った Cookie は通る", () => {
    expect(verifyToken(createToken(now, secrets), now + DAY, secrets)).toBe(true);
  });

  it("期限が切れたら通らない", () => {
    expect(verifyToken(createToken(now, secrets), now + 366 * DAY, secrets)).toBe(false);
  });

  it("書きかえたら通らない", () => {
    const token = createToken(now, secrets);
    const [expires, signature] = token.split(".");
    expect(verifyToken(`${Number(expires) + DAY}.${signature}`, now, secrets)).toBe(false);
    expect(verifyToken(`${expires}.${signature}x`, now, secrets)).toBe(false);
    expect(verifyToken("", now, secrets)).toBe(false);
    expect(verifyToken(undefined, now, secrets)).toBe(false);
  });

  it("パスワードを変えると今までの Cookie は通らない", () => {
    const token = createToken(now, secrets);
    expect(verifyToken(token, now, { ...secrets, password: "new-password" })).toBe(false);
  });
});

describe("送り元の確認", () => {
  const request = (headers: Record<string, string>) => new Request("https://example.com/api", { method: "POST", headers });

  it("同じホストなら true", () => {
    expect(isSameOrigin(request({ origin: "https://example.com", host: "example.com" }))).toBe(true);
  });

  it("ちがうホストや Origin なしは false", () => {
    expect(isSameOrigin(request({ origin: "https://evil.example", host: "example.com" }))).toBe(false);
    expect(isSameOrigin(request({ host: "example.com" }))).toBe(false);
  });
});
