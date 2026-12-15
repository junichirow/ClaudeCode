"use client";
import { useState } from "react";
import { updateData } from "@/client/store";
import { parseSettingsForm } from "@/lib/data";
import type { Settings } from "@/lib/types";

export function GoalSettings({ settings }: { settings: Settings }) {
  const [alcohol, setAlcohol] = useState(String(settings.weeklyAlcoholGoal));
  const [dryDays, setDryDays] = useState(String(settings.weeklyDryDaysGoal));
  const [error, setError] = useState<string | null>(null);
  const changed = alcohol !== String(settings.weeklyAlcoholGoal) || dryDays !== String(settings.weeklyDryDaysGoal);

  return (
    <form
      noValidate
      className="card flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const result = parseSettingsForm(alcohol, dryDays);
        if (!result.ok) return setError(result.error);
        setError(null);
        setAlcohol(String(result.value.weeklyAlcoholGoal));
        setDryDays(String(result.value.weeklyDryDaysGoal));
        updateData((d) => ({ ...d, settings: result.value }));
      }}
    >
      <h2 className="font-bold">週の目標</h2>
      <div className="grid grid-cols-2 gap-2">
        <label className="min-w-0 text-xs text-sub">
          純アルコール (g)
          <input
            className="field mt-1"
            inputMode="decimal"
            autoComplete="off"
            value={alcohol}
            onChange={(e) => setAlcohol(e.target.value)}
          />
        </label>
        <label className="min-w-0 text-xs text-sub">
          飲まない日 (日)
          <input
            className="field mt-1"
            inputMode="numeric"
            autoComplete="off"
            value={dryDays}
            onChange={(e) => setDryDays(e.target.value)}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={!changed}>
        {changed ? "目標を保存" : "保存済み"}
      </button>
    </form>
  );
}
