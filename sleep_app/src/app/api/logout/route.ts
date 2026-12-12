// ログアウト（Cookie を消す）
import { NextResponse } from "next/server";
import { COOKIE_NAME, isSameOrigin } from "@/lib/auth";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "送り元が正しくありません" }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(COOKIE_NAME);
  return response;
}
