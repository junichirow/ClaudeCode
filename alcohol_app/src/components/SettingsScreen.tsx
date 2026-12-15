"use client";
import { useAppData, useToday } from "@/client/store";
import { BackupSettings } from "./BackupSettings";
import { DrinkSettings } from "./DrinkSettings";
import { GoalSettings } from "./GoalSettings";

export function SettingsScreen() {
  const data = useAppData();
  const today = useToday();
  if (!data || !today) return <p className="py-20 text-center text-sub">読み込み中…</p>;

  const { settings } = data;
  return (
    <>
      <h1 className="text-xl font-bold">設定</h1>
      {/* データを読み込んで目標が変わったら、入力欄も作り直す */}
      <GoalSettings key={`${settings.weeklyAlcoholGoal}/${settings.weeklyDryDaysGoal}`} settings={settings} />
      <DrinkSettings drinks={data.drinks} />
      <BackupSettings data={data} today={today} />
    </>
  );
}
