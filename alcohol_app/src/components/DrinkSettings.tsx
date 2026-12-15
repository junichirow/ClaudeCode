"use client";
import { useState } from "react";
import { updateData } from "@/client/store";
import { addDrink, moveDrink, removeDrink, updateDrink } from "@/lib/data";
import type { Drink } from "@/lib/types";
import { DrinkForm } from "./DrinkForm";

const NEW = "new";

export function DrinkSettings({ drinks }: { drinks: Drink[] }) {
  /** 編集中の飲み物の id。追加中は NEW */
  const [editing, setEditing] = useState<string | null>(null);
  const close = () => setEditing(null);

  return (
    <section className="card" aria-labelledby="drinks-title">
      <h2 id="drinks-title" className="font-bold">
        飲み物
      </h2>
      <p className="mt-1 text-xs text-sub">ここを変えても、過去の記録は変わりません</p>

      <ul className="mt-2 divide-y divide-line">
        {drinks.map((drink, i) => (
          <li key={drink.id} className="py-3">
            {editing === drink.id ? (
              <DrinkForm
                initial={drink}
                submitLabel="保存"
                onCancel={close}
                onSubmit={(input) => {
                  updateData((d) => updateDrink(d, drink.id, input));
                  close();
                }}
              />
            ) : (
              <>
                <p className="text-sm font-bold break-words">{drink.name}</p>
                <p className="text-xs text-sub">
                  {drink.ml}ml・{drink.abv}%・{drink.kcalPer100}kcal/100ml
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className="btn px-4"
                    aria-label={`${drink.name}を上へ`}
                    disabled={i === 0}
                    onClick={() => updateData((d) => moveDrink(d, drink.id, -1))}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn px-4"
                    aria-label={`${drink.name}を下へ`}
                    disabled={i === drinks.length - 1}
                    onClick={() => updateData((d) => moveDrink(d, drink.id, 1))}
                  >
                    ↓
                  </button>
                  <button type="button" className="btn ml-auto px-3" onClick={() => setEditing(drink.id)}>
                    編集
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger px-3"
                    onClick={() => {
                      if (confirm(`「${drink.name}」を削除しますか？（過去の記録は残ります）`)) {
                        updateData((d) => removeDrink(d, drink.id));
                      }
                    }}
                  >
                    削除
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>

      <div className="border-t border-line pt-3">
        {editing === NEW ? (
          <DrinkForm
            submitLabel="追加する"
            onCancel={close}
            onSubmit={(input) => {
              updateData((d) => addDrink(d, input));
              close();
            }}
          />
        ) : (
          <button type="button" className="btn w-full" onClick={() => setEditing(NEW)}>
            ＋ 飲み物を追加
          </button>
        )}
      </div>
    </section>
  );
}
