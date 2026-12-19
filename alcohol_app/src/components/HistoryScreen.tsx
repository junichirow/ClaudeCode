"use client";
import { Fragment, useState } from "react";
import { updateData, useAppData, useToday } from "@/client/store";
import { groupByDay, roundTo, summarizeWeek } from "@/lib/calc";
import { parseMl, removeRecord, updateRecordMl } from "@/lib/data";
import { formatClock, formatDateKey, weekDays } from "@/lib/time";
import type { AppData, DrinkRecord } from "@/lib/types";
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

      {groups.slice(0, shownDays).map(({ key, records, totals }, i) => (
        <Fragment key={key}>
          {/* 日付は新しい順なので、週が変わったところ（その週でいちばん新しい日の前）に週の合計を出す */}
          {(i === 0 || weekDays(groups[i - 1].key)[0] !== weekDays(key)[0]) && (
            <WeekTotals data={data} today={today} day={key} />
          )}
          <section aria-labelledby={`day-${key}`}>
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
        </Fragment>
      ))}

      {groups.length > shownDays && (
        <button type="button" className="btn" onClick={() => setShownDays(shownDays + PAGE_DAYS)}>
          もっと見る
        </button>
      )}
    </>
  );
}

/** day を含む週の合計。記録のある週だけ出る */
function WeekTotals({ data, today, day }: { data: AppData; today: string; day: string }) {
  const week = summarizeWeek(data, today, day);
  const first = week.days[0].key;
  const last = week.days[6].key;
  const isThisWeek = today >= first && today <= last;
  const withYear = first.slice(0, 4) !== today.slice(0, 4) || last.slice(0, 4) !== today.slice(0, 4);
  const { weeklyAlcoholGoal: goal, weeklyDryDaysGoal: dryGoal } = data.settings;
  const over = roundTo(week.alcohol - goal, 1);

  return (
    <section
      className="rounded-xl border border-line px-4 py-3"
      aria-label={`${formatDateKey(first)}〜${formatDateKey(last)}の週の合計`}
    >
      <h2 className="text-sm font-bold">
        {isThisWeek && "今週 "}
        {formatDateKey(first, withYear)}〜{formatDateKey(last, withYear)}
      </h2>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-sub">純アルコール</dt>
        <dd className={over > 0 ? "font-bold text-danger" : ""}>
          {week.alcohol.toFixed(1)}g<span className="text-xs text-sub"> / 目標 {goal}g</span>
          {over > 0 && <span className="text-xs"> ⚠ {over.toFixed(1)}g 超え</span>}
        </dd>
        <dt className="text-sub">飲まなかった日</dt>
        <dd>
          {week.dryDays}日
          <span className="text-xs text-sub">
            {" "}
            / 目標 {dryGoal}日{isThisWeek && "（昨日まで）"}
          </span>
        </dd>
        <dt className="text-sub">合計</dt>
        <dd>
          {week.count}杯・{week.kcal.toLocaleString("ja-JP")}kcal
        </dd>
      </dl>
    </section>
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
