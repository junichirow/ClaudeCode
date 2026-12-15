"use client";
import { useState } from "react";
import { updateData } from "@/client/store";
import { addRecord, makeRecord } from "@/lib/data";
import { addDays, formatClock, formatDateKey, fromJstInput } from "@/lib/time";
import type { Drink, DrinkInput } from "@/lib/types";
import { DrinkForm } from "./DrinkForm";

const DEFAULT_TIME = "21:00";
const OTHER = "other";

/** 飲み忘れの登録。日付と時刻を選んで記録を足す */
export function AddPastRecord({ drinks, today }: { drinks: Drink[]; today: string }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [time, setTime] = useState(DEFAULT_TIME);
  const [drinkId, setDrinkId] = useState(OTHER);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const start = () => {
    setDate(addDays(today, -1));
    setTime(DEFAULT_TIME);
    setDrinkId(drinks[0]?.id ?? OTHER);
    setError(null);
    setMessage(null);
    setOpen(true);
  };

  const changeDate = (value: string) => {
    setDate(value);
    // 今日を選んだとき、21:00 がまだ来ていなければ今の時刻にする
    const now = formatClock(new Date());
    if (value === today && time > now) setTime(now);
  };

  /** 足せなかったときは理由を返す */
  const add = (input: DrinkInput): string | void => {
    const at = fromJstInput(`${date}T${time}`);
    if (!at) return "日付と時刻を入れてください";
    if (Date.parse(at) > Date.now()) return "これから先の日時には記録できません";
    updateData((d) => addRecord(d, makeRecord(input, at)));
    setOpen(false);
    setMessage(`${formatDateKey(date)} に「${input.name}」を追加しました`);
  };

  if (!open) {
    return (
      <div>
        <button type="button" className="btn btn-primary w-full" onClick={start}>
          過去の日付に記録を追加
        </button>
        <p role="status" className="text-sm text-sub">
          {message && <span className="mt-2 block">✓ {message}</span>}
        </p>
      </div>
    );
  }

  const selected = drinks.find((d) => d.id === drinkId);

  return (
    <section className="card flex flex-col gap-3" aria-label="過去の日付に記録を追加">
      <div className="grid grid-cols-[3fr_2fr] gap-2">
        <label className="min-w-0 text-xs text-sub">
          日付
          <input
            type="date"
            className="field mt-1"
            max={today}
            value={date}
            onChange={(e) => changeDate(e.target.value)}
          />
        </label>
        <label className="min-w-0 text-xs text-sub">
          時刻
          <input type="time" className="field mt-1" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
      </div>
      <label className="text-xs text-sub">
        飲み物
        <span className="relative mt-1 block">
          <select className="field pr-9" value={selected ? drinkId : OTHER} onChange={(e) => setDrinkId(e.target.value)}>
            {drinks.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
            <option value={OTHER}>その他（自分で入力）</option>
          </select>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-base">
            ▾
          </span>
        </span>
      </label>

      {selected ? (
        <>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary flex-1" onClick={() => setError(add(selected) ?? null)}>
              追加する
            </button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              やめる
            </button>
          </div>
        </>
      ) : (
        <DrinkForm submitLabel="追加する" onSubmit={add} onCancel={() => setOpen(false)} />
      )}
    </section>
  );
}
