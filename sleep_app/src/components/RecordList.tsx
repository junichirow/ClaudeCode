"use client";

// 過去の記録の一覧（新しい順）。修正と削除ができる。
import { useState } from "react";
import { api } from "@/client/api";
import type { SleepRecord } from "@/lib/records";
import { formatClock, formatDate, formatDuration, fromJstInput, sleepDuration, toJstInput } from "@/lib/time";

type Props = {
  records: SleepRecord[];
  onUpdated: (record: SleepRecord) => void;
  onDeleted: (id: number) => void;
};

export default function RecordList({ records, onUpdated, onDeleted }: Props) {
  const [editingId, setEditingId] = useState<number | null>(null);

  if (records.length === 0) {
    return <p className="muted center">まだ記録がありません。寝るときに「おやすみ」を押してください。</p>;
  }

  return (
    <ul className="records">
      {records.map((record) =>
        editingId === record.id ? (
          <EditRow
            key={record.id}
            record={record}
            onCancel={() => setEditingId(null)}
            onSaved={(updated) => {
              onUpdated(updated);
              setEditingId(null);
            }}
            onDeleted={() => {
              onDeleted(record.id);
              setEditingId(null);
            }}
          />
        ) : (
          <ViewRow key={record.id} record={record} onEdit={() => setEditingId(record.id)} />
        ),
      )}
    </ul>
  );
}

function ViewRow({ record, onEdit }: { record: SleepRecord; onEdit: () => void }) {
  const duration = sleepDuration(record.sleptAt, record.wokeAt);
  return (
    <li className="record">
      <div className="record-main">
        <div className="record-date">{formatDate(record.sleptAt)}</div>
        <div className="record-times">
          {formatClock(record.sleptAt)} → {record.wokeAt ? formatClock(record.wokeAt) : "寝ている途中"}
        </div>
        <div className="record-duration">{duration === null ? "—" : formatDuration(duration)}</div>
      </div>
      <button className="button small" type="button" onClick={onEdit}>
        修正
      </button>
    </li>
  );
}

type EditProps = {
  record: SleepRecord;
  onCancel: () => void;
  onSaved: (record: SleepRecord) => void;
  onDeleted: () => void;
};

function EditRow({ record, onCancel, onSaved, onDeleted }: EditProps) {
  const [slept, setSlept] = useState(toJstInput(record.sleptAt));
  const [woke, setWoke] = useState(record.wokeAt ? toJstInput(record.wokeAt) : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    const sleptAt = fromJstInput(slept);
    const wokeAt = woke === "" ? null : fromJstInput(woke);
    if (!sleptAt) return setError("就寝時刻を入れてください");
    if (woke !== "" && !wokeAt) return setError("起床時刻が正しくありません");
    if (wokeAt && wokeAt <= sleptAt) return setError("起床時刻は就寝時刻より後にしてください");
    if (!wokeAt && record.wokeAt) return setError("起床時刻を入れてください");
    setBusy(true);
    setError("");
    try {
      const data = await api<{ record: SleepRecord }>(`/api/records/${record.id}`, {
        method: "PATCH",
        json: { sleptAt, wokeAt },
      });
      onSaved(data.record);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存できませんでした");
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`${formatDate(record.sleptAt)} の記録を削除しますか？`)) return;
    setBusy(true);
    try {
      await api(`/api/records/${record.id}`, { method: "DELETE" });
      onDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "削除できませんでした");
      setBusy(false);
    }
  }

  return (
    <li className="record editing">
      <label className="field">
        <span>就寝</span>
        <input type="datetime-local" value={slept} onChange={(e) => setSlept(e.target.value)} required />
      </label>
      <label className="field">
        <span>起床</span>
        <input type="datetime-local" value={woke} onChange={(e) => setWoke(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="button primary" type="button" onClick={save} disabled={busy}>
          保存
        </button>
        <button className="button" type="button" onClick={onCancel} disabled={busy}>
          やめる
        </button>
        <button className="button danger" type="button" onClick={remove} disabled={busy}>
          削除
        </button>
      </div>
    </li>
  );
}
