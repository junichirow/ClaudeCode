// パスワードでログインする。合えば httpOnly の Cookie を渡す。
import { NextResponse } from "next/server";
import { checkPassword, COOKIE_NAME, createToken, isSameOrigin, SESSION_DAYS } from "@/lib/auth";
import { sql } from "@/lib/db";

const WINDOW_MINUTES = 15;
const MAX_FAILURES = 10;

function clientIp(request: Request): string {
  // Vercel は本当の送り元を x-forwarded-for の先頭に入れる
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "送り元が正しくありません" }, { status: 403 });
  }

  const ip = clientIp(request);
  const [{ count }] = await sql`
    SELECT count(*)::int AS count FROM login_failures
    WHERE ip = ${ip} AND at > now() - make_interval(mins => ${WINDOW_MINUTES})`;
  if (Number(count) >= MAX_FAILURES) {
    return NextResponse.json(
      { error: `まちがいが多いので、${WINDOW_MINUTES} 分ほど待ってからもう一度ためしてください` },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : "";
  if (!checkPassword(password)) {
    await sql`INSERT INTO login_failures (ip) VALUES (${ip})`;
    // 古い記録はついでに消す
    await sql`DELETE FROM login_failures WHERE at < now() - interval '1 day'`;
    return NextResponse.json({ error: "パスワードがちがいます" }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_NAME, createToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return response;
}
