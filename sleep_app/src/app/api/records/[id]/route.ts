// 1 件の記録の修正（PATCH）と削除（DELETE）。
// PATCH の中身は次のどちらか：
//   { "wakeNow": true }                         … 「おはよう」「止める」：今を起床時刻にする
//   { "sleptAt": ISO, "wokeAt": ISO | null }    … 修正：時刻を書きかえる
import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { sql } from "@/lib/db";
import { rowToRecord } from "@/lib/records";

type Context = { params: Promise<{ id: string }> };

function parseId(text: string): number | null {
  return /^\d{1,9}$/.test(text) ? Number(text) : null;
}

function parseIso(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function notFound() {
  return NextResponse.json({ error: "記録が見つかりません" }, { status: 404 });
}

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function PATCH(request: Request, { params }: Context) {
  const denied = await guard(request);
  if (denied) return denied;
  const id = parseId((await params).id);
  if (id === null) return notFound();

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("内容が正しくありません");

  if (body.wakeNow === true) {
    const rows = await sql`
      UPDATE sleep_records SET woke_at = now()
      WHERE id = ${id} AND woke_at IS NULL AND slept_at < now()
      RETURNING id, slept_at, woke_at`;
    if (rows.length > 0) return NextResponse.json({ record: rowToRecord(rows[0]) });
    // すでに起床済みなら、そのままの記録を返す（二度押し対策）
    const current = await sql`SELECT id, slept_at, woke_at FROM sleep_records WHERE id = ${id}`;
    if (current.length === 0) return notFound();
    return NextResponse.json({ record: rowToRecord(current[0]) });
  }

  const sleptAt = parseIso(body.sleptAt);
  const wokeAt = body.wokeAt === null ? null : parseIso(body.wokeAt);
  if (!sleptAt) return badRequest("就寝時刻が正しくありません");
  if (body.wokeAt !== null && !wokeAt) return badRequest("起床時刻が正しくありません");
  if (wokeAt && wokeAt <= sleptAt) return badRequest("起床時刻は就寝時刻より後にしてください");

  const rows = await sql`
    UPDATE sleep_records SET slept_at = ${sleptAt.toISOString()}, woke_at = ${wokeAt?.toISOString() ?? null}
    WHERE id = ${id}
    RETURNING id, slept_at, woke_at`;
  if (rows.length === 0) return notFound();
  return NextResponse.json({ record: rowToRecord(rows[0]) });
}

export async function DELETE(request: Request, { params }: Context) {
  const denied = await guard(request);
  if (denied) return denied;
  const id = parseId((await params).id);
  if (id === null) return notFound();

  const rows = await sql`DELETE FROM sleep_records WHERE id = ${id} RETURNING id`;
  if (rows.length === 0) return notFound();
  return NextResponse.json({ ok: true });
}
