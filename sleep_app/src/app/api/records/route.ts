// 睡眠の記録の一覧（GET）と「おやすみ」（POST）
import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { sql } from "@/lib/db";
import { rowToRecord } from "@/lib/records";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;

  const rows = await sql`
    SELECT id, slept_at, woke_at FROM sleep_records
    ORDER BY slept_at DESC, id DESC
    LIMIT 200`;
  return NextResponse.json({ records: rows.map(rowToRecord) });
}

export async function POST(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;

  // すでに寝ている途中の記録があれば、新しく作らずにそれを返す（二度押し対策）
  const open = await sql`
    SELECT id, slept_at, woke_at FROM sleep_records
    WHERE woke_at IS NULL ORDER BY slept_at DESC LIMIT 1`;
  if (open.length > 0) return NextResponse.json({ record: rowToRecord(open[0]) });

  const rows = await sql`
    INSERT INTO sleep_records (slept_at) VALUES (now())
    RETURNING id, slept_at, woke_at`;
  return NextResponse.json({ record: rowToRecord(rows[0]) }, { status: 201 });
}
