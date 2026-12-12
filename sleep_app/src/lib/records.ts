// 睡眠の記録の型と、DB の行からの変換。画面と API の両方で使う。
import { toIso } from "./db";

export type SleepRecord = {
  id: number;
  sleptAt: string; // ISO 文字列
  wokeAt: string | null; // 寝ている途中は null
};

export type Settings = {
  alarmTime: string; // 日本時間の "HH:MM"
  alarmEnabled: boolean;
  snoozeMinutes: number;
};

export function rowToRecord(row: Record<string, unknown>): SleepRecord {
  return {
    id: Number(row.id),
    sleptAt: toIso(row.slept_at)!,
    wokeAt: toIso(row.woke_at),
  };
}

export function rowToSettings(row: Record<string, unknown> | undefined): Settings {
  return {
    alarmTime: typeof row?.alarm_time === "string" ? row.alarm_time : "07:00",
    alarmEnabled: row?.alarm_enabled !== false,
    snoozeMinutes: Number(row?.snooze_minutes ?? 10),
  };
}
