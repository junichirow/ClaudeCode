"use client";
import { useState } from "react";
import { type DrinkFormText, parseDrinkForm } from "@/lib/data";
import type { DrinkInput } from "@/lib/types";

type Props = {
  initial?: DrinkInput;
  submitLabel: string;
  /** 文字列を返すと、その文をエラーとして出す */
  onSubmit: (input: DrinkInput) => string | void;
  onCancel?: () => void;
};

/** 名前・量・度数・kcal の入力欄。「その他」の記録と、飲み物マスタの追加・編集で使う */
export function DrinkForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [text, setText] = useState<DrinkFormText>({
    name: initial?.name ?? "",
    ml: initial ? String(initial.ml) : "",
    abv: initial ? String(initial.abv) : "",
    kcalPer100: initial ? String(initial.kcalPer100) : "",
  });
  const [error, setError] = useState<string | null>(null);

  const field = (key: keyof DrinkFormText, label: string, numeric = true) => (
    <label className="block min-w-0 text-xs text-sub">
      {label}
      <input
        className="field mt-1"
        value={text[key]}
        inputMode={numeric ? "decimal" : undefined}
        autoComplete="off"
        onChange={(e) => setText({ ...text, [key]: e.target.value })}
      />
    </label>
  );

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const result = parseDrinkForm(text);
        setError(result.ok ? (onSubmit(result.value) ?? null) : result.error);
      }}
    >
      {field("name", "名前", false)}
      <div className="grid grid-cols-3 items-end gap-2">
        {field("ml", "量 (ml)")}
        {field("abv", "度数 (%)")}
        {field("kcalPer100", "kcal / 100ml")}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1">
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            やめる
          </button>
        )}
      </div>
    </form>
  );
}
