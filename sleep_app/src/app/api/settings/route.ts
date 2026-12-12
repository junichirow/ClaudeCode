// アラームの設定の読み込み（GET）と保存（PUT）
import { NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { sql } from "@/lib/db";
import { rowToSettings } from "@/lib/records";
import { isAlarmTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;

  const rows = await sql`SELECT alarm_time, alarm_enabled, snooze_minutes FROM settings WHERE id = 1`;
  return NextResponse.json({ settings: rowToSettings(rows[0]) });
}

export async function PUT(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  const alarmTime = body?.alarmTime;
  const alarmEnabled = body?.alarmEnabled;
  const snoozeMinutes = body?.snoozeMinutes;
  if (!isAlarmTime(alarmTime)) {
    return NextResponse.json({ error: "アラームの時刻が正しくありません" }, { status: 400 });
  }
  if (typeof alarmEnabled !== "boolean") {
    return NextResponse.json({ error: "アラームのオン・オフが正しくありません" }, { status: 400 });
  }
  if (!Number.isInteger(snoozeMinutes) || snoozeMinutes < 1 || snoozeMinutes > 60) {
    return NextResponse.json({ error: "スヌーズは 1〜60 分にしてください" }, { status: 400 });
  }

  const rows = await sql`
    INSERT INTO settings (id, alarm_time, alarm_enabled, snooze_minutes)
    VALUES (1, ${alarmTime}, ${alarmEnabled}, ${snoozeMinutes})
    ON CONFLICT (id) DO UPDATE SET
      alarm_time = EXCLUDED.alarm_time,
      alarm_enabled = EXCLUDED.alarm_enabled,
      snooze_minutes = EXCLUDED.snooze_minutes
    RETURNING alarm_time, alarm_enabled, snooze_minutes`;
  return NextResponse.json({ settings: rowToSettings(rows[0]) });
}
