"use client";
import { useRef, useState } from "react";
import { exportData } from "@/client/backup";
import { updateData } from "@/client/store";
import { parseData } from "@/lib/data";
import type { AppData } from "@/lib/types";

export function BackupSettings({ data, today }: { data: AppData; today: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  const importFile = async (file: File) => {
    setMessage(null);
    const next = parseData(await file.text().catch(() => ""));
    if (!next) {
      setMessage("⚠ 読み込めませんでした。このアプリで書き出したファイルを選んでください");
      return;
    }
    const ok = confirm(
      `今のデータ（記録 ${data.records.length} 件）をすべて消して、ファイルのデータ（記録 ${next.records.length} 件）に置きかえます。よろしいですか？`,
    );
    if (!ok) return;
    updateData(() => next);
    setMessage(`✓ 記録 ${next.records.length} 件を読み込みました`);
  };

  return (
    <section className="card" aria-labelledby="backup-title">
      <h2 id="backup-title" className="font-bold">
        データの控え
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-sub">
        記録はこの端末のブラウザの中だけにあります。ブラウザのデータを消すと記録も消えるので、ときどき書き出してください。
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className="btn" onClick={() => exportData(data, today)}>
          書き出す
        </button>
        <button type="button" className="btn" onClick={() => input.current?.click()}>
          読み込む
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="hidden"
        aria-label="読み込むファイル"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // 同じファイルをもう一度選んでも動くように空に戻す
          e.target.value = "";
          if (file) void importFile(file);
        }}
      />
      <p role="status" className="text-sm">
        {message && <span className="mt-3 block">{message}</span>}
      </p>
    </section>
  );
}
