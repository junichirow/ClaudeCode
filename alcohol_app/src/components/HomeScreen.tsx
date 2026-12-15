"use client";
import { useEffect, useState } from "react";
import { updateData, useAppData, useToday } from "@/client/store";
import { calcAlcohol, summarizeWeek, totalsOfDay } from "@/lib/calc";
import { addRecord, makeRecord, removeRecord } from "@/lib/data";
import { formatDateKey } from "@/lib/time";
import type { DrinkInput, DrinkRecord } from "@/lib/types";
import { DrinkForm } from "./DrinkForm";
import { WeekChart } from "./WeekChart";
import { WeekStatus } from "./WeekStatus";

/** 「取り消す」を出しておく時間 */
const UNDO_MS = 6000;

export function HomeScreen() {
  const data = useAppData();
  const today = useToday();
  const [otherOpen, setOtherOpen] = useState(false);
  const [last, setLast] = useState<DrinkRecord | null>(null);

  useEffect(() => {
    if (!last) return;
    const timer = setTimeout(() => setLast(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [last]);

  if (!data || !today) return <p className="py-20 text-center text-sub">読み込み中…</p>;

  const drink = (input: DrinkInput) => {
    const record = makeRecord(input, new Date().toISOString());
    updateData((d) => addRecord(d, record));
    setLast(record);
  };

  const totals = totalsOfDay(data.records, today);
  const week = summarizeWeek(data, today);

  return (
    <>
      <section className="card" aria-labelledby="today-title">
        <h1 id="today-title" className="text-sm text-sub">
          今日 {formatDateKey(today)}
        </h1>
        <dl className="mt-2 grid grid-cols-3 gap-2">
          <Stat label="杯数" value={String(totals.count)} unit="杯" />
          <Stat label="カロリー" value={totals.kcal.toLocaleString("ja-JP")} unit="kcal" />
          <Stat label="純アルコール" value={totals.alcohol.toFixed(1)} unit="g" />
        </dl>
      </section>

      <section aria-labelledby="drink-title">
        <h2 id="drink-title" className="mb-2 text-sm text-sub">
          タップで 1 杯記録
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {data.drinks.map((d) => (
            <button
              key={d.id}
              type="button"
              className="flex min-h-16 flex-col justify-center rounded-2xl border border-line bg-card px-3 py-2 text-left active:border-primary active:opacity-70"
              onClick={() => drink(d)}
            >
              <span className="text-sm leading-snug font-bold break-words">{d.name}</span>
              <span className="mt-0.5 text-xs text-sub">
                {d.abv}%・{calcAlcohol(d.ml, d.abv).toFixed(1)}g
              </span>
            </button>
          ))}
          <button
            type="button"
            aria-expanded={otherOpen}
            className="min-h-16 rounded-2xl border border-dashed border-sub px-3 py-2 text-left text-sm font-bold active:opacity-70"
            onClick={() => setOtherOpen(!otherOpen)}
          >
            その他…
          </button>
        </div>
        {otherOpen && (
          <div className="card mt-2">
            <DrinkForm
              submitLabel="記録する"
              onCancel={() => setOtherOpen(false)}
              onSubmit={(input) => {
                drink(input);
                setOtherOpen(false);
              }}
            />
          </div>
        )}
      </section>

      <WeekStatus week={week} settings={data.settings} />
      <WeekChart days={week.days} today={today} />

      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 px-4"
      >
        {last && (
          <div className="pointer-events-auto mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink py-2 pr-2 pl-4 text-page shadow-lg">
            <span className="min-w-0 flex-1 truncate text-sm">{last.name} を記録しました</span>
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-xl border border-page px-4 text-sm font-bold active:opacity-70"
              onClick={() => {
                updateData((d) => removeRecord(d, last.id));
                setLast(null);
              }}
            >
              取り消す
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div>
      <dt className="text-xs text-sub">{label}</dt>
      <dd className="mt-0.5 whitespace-nowrap">
        <span className="text-2xl font-bold">{value}</span>
        <span className="ml-1 text-xs text-sub">{unit}</span>
      </dd>
    </div>
  );
}
