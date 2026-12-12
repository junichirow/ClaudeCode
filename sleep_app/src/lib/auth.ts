// 自分専用の簡単なログイン。
// パスワードが合えば「有効期限.署名」という Cookie を渡し、毎回署名を確かめる。
// 署名の鍵に APP_PASSWORD も混ぜているので、パスワードを変えると今までのログインは全部無効になる。
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const COOKIE_NAME = "sleep_session";
export const SESSION_DAYS = 365;

type Secrets = { password: string; secret: string };

/** 環境変数を読む。足りなければ例外（設定ミスのまま公開しないため） */
export function getSecrets(env: Record<string, string | undefined> = process.env): Secrets {
  const password = env.APP_PASSWORD ?? "";
  const secret = env.SESSION_SECRET ?? "";
  if (password.length < 8) throw new Error("環境変数 APP_PASSWORD を 8 文字以上で設定してください");
  if (secret.length < 32) throw new Error("環境変数 SESSION_SECRET を 32 文字以上で設定してください");
  return { password, secret };
}

function sha256(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}

function sign(expiresAt: number, secrets: Secrets): string {
  return createHmac("sha256", `${secrets.secret}\u0000${secrets.password}`)
    .update(String(expiresAt))
    .digest("base64url");
}

/** 入力されたパスワードが正しいか（長さや中身で時間が変わらない比べ方） */
export function checkPassword(input: string, secrets: Secrets = getSecrets()): boolean {
  return timingSafeEqual(sha256(input), sha256(secrets.password));
}

/** ログイン用の Cookie の値を作る */
export function createToken(now: number = Date.now(), secrets: Secrets = getSecrets()): string {
  const expiresAt = now + SESSION_DAYS * 24 * 60 * 60 * 1000;
  return `${expiresAt}.${sign(expiresAt, secrets)}`;
}

/** Cookie の値が正しく、期限内か */
export function verifyToken(
  token: string | undefined,
  now: number = Date.now(),
  secrets: Secrets = getSecrets(),
): boolean {
  if (!token) return false;
  const [expiresText, signature, ...rest] = token.split(".");
  if (rest.length > 0 || !/^\d+$/.test(expiresText ?? "") || !signature) return false;
  const expiresAt = Number(expiresText);
  if (expiresAt <= now) return false;
  const expected = Buffer.from(sign(expiresAt, secrets));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** 今のリクエストがログイン済みか（ページと API の両方で使う） */
export async function isLoggedIn(): Promise<boolean> {
  const store = await cookies();
  return verifyToken(store.get(COOKIE_NAME)?.value);
}

/** 更新系のリクエストが自分のサイトから来たか（CSRF 対策） */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * API の先頭で呼ぶ。問題があればエラーの返事を返し、問題が無ければ null。
 * GET 以外は送り元も確かめる。
 */
export async function guard(request: Request): Promise<NextResponse | null> {
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return NextResponse.json({ error: "送り元が正しくありません" }, { status: 403 });
  }
  if (!(await isLoggedIn())) {
    return NextResponse.json({ error: "ログインしてください" }, { status: 401 });
  }
  return null;
}
