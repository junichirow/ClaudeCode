"use client";
import { useState } from "react";
import { updateData, useAppData, useToday } from "@/client/store";
import { groupByDay } from "@/lib/calc";
import { parseMl, removeRecord, updateRecordMl } from "@/lib/data";
import { formatClock, formatDateKey } from "@/lib/time";
import type { DrinkRecord } from "@/lib/types";
import { AddPastRecord } from "./AddPastRecord";

/** 一度に出す日数。「もっと見る」で増える */
const PAGE_DAYS = 30;

export function HistoryScreen() {
  const data = useAppData();
  const today = useToday();
  const [shownDays, setShownDays] = useState(PAGE_DAYS);
  const [editingId, setEditingId] = useState<string | null>(null);

  if (!data || !today) return <p className="py-20 text-center text-sub">読み込み中…</p>;

  const groups = groupByDay(data.records);

  return (
    <>
      <h1 className="text-xl font-bold">履歴</h1>
      <AddPastRecord drinks={data.drinks} today={today} />

      {groups.length === 0 && <p className="py-10 text-center text-sm text-sub">まだ記録がありません</p>}

      {groups.slice(0, shownDays).map(({ key, records, totals }) => (
        <section key={key} aria-labelledby={`day-${key}`}>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <h2 id={`day-${key}`} className="font-bold">
              {formatDateKey(key, key.slice(0, 4) !== today.slice(0, 4))}
            </h2>
            <p className="text-xs text-sub">
              {totals.count}杯・{totals.kcal.toLocaleString("ja-JP")}kcal・{totals.alcohol.toFixed(1)}g
            </p>
          </div>
          <ul className="card divide-y divide-line py-0">
            {records.map((record) => (
              <li key={record.id} className="py-3">
                <p className="flex gap-3 text-sm">
                  <span className="text-sub tabular-nums">{formatClock(record.at)}</span>
                  <span className="min-w-0 flex-1 font-bold break-words">{record.name}</span>
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-xs text-sub">
                    {record.ml}ml・{record.abv}%<br />
                    {record.kcal.toLocaleString("ja-JP")}kcal・{record.alcohol.toFixed(1)}g
                  </p>
                  {editingId !== record.id && (
                    <div className="flex shrink-0 gap-2">
                      <button type="button" className="btn px-3" onClick={() => setEditingId(record.id)}>
                        量を直す
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger px-3"
                        onClick={() => {
                          if (confirm(`${formatDateKey(key)} ${formatClock(record.at)} の「${record.name}」を削除しますか？`)) {
                            updateData((d) => removeRecord(d, record.id));
                          }
                        }}
                      >
                        削除
                      </button>
                    </div>
                  )}
                </div>
                {editingId === record.id && <EditMl record={record} onClose={() => setEditingId(null)} />}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {groups.length > shownDays && (
        <button type="button" className="btn" onClick={() => setShownDays(shownDays + PAGE_DAYS)}>
          もっと見る
        </button>
      )}
    </>
  );
}

function EditMl({ record, onClose }: { record: DrinkRecord; onClose: () => void }) {
  const [text, setText] = useState(String(record.ml));
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      noValidate
      className="mt-2"
      onSubmit={(e) => {
        e.preventDefault();
        const ml = parseMl(text);
        if (!ml.ok) return setError(ml.error);
        updateData((d) => updateRecordMl(d, record.id, ml.value));
        onClose();
      }}
    >
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1 text-xs text-sub">
          量 (ml)
          <input
            className="field mt-1"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button type="submit" className="btn btn-primary">
          保存
        </button>
        <button type="button" className="btn" onClick={onClose}>
          やめる
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
