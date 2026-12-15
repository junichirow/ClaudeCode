"use client";
// localStorage への読み書き。画面からは useAppData() で読み、updateData() で変える。
import { useSyncExternalStore } from "react";
import { createInitialData, parseData } from "@/lib/data";
import { dateKey } from "@/lib/time";
import type { AppData } from "@/lib/types";

const KEY = "alcohol-app-v1";
/** 読めなかったデータの元の文字列を残しておく場所 */
const BROKEN_KEY = "alcohol-app-v1-broken";

const SAVE_ERROR =
  "記録を保存できませんでした。このページを閉じると消えます。ブラウザの設定（プライベートブラウズ、空き容量）を確かめてください。";

let data: AppData | null = null;
let notice: string | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function save(next: AppData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

function load(): AppData {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    // 使えないときは、下の save() も失敗して知らせが出る
  }
  const saved = raw === null ? null : parseData(raw);
  if (saved) return saved;

  const initial = createInitialData(dateKey(new Date()));
  if (raw !== null) {
    notice = "保存されていたデータを読めなかったので、はじめの状態で開きました。";
    try {
      localStorage.setItem(BROKEN_KEY, raw);
    } catch {
      // 元のデータを残せないときは、上書きしないでおく
      return initial;
    }
  }
  if (!save(initial)) notice = SAVE_ERROR;
  return initial;
}

function getData(): AppData {
  data ??= load();
  return data;
}

// ほかのタブで変わったら読み直す（key が null なのは全部消されたとき）
function onStorage(event: StorageEvent) {
  if (event.key !== KEY && event.key !== null) return;
  data = null;
  emit();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** 今のデータ。サーバーでの描画と、読み込む前は null */
export function useAppData(): AppData | null {
  return useSyncExternalStore(subscribe, getData, () => null);
}

export function updateData(change: (current: AppData) => AppData) {
  data = change(getData());
  notice = save(data) ? null : SAVE_ERROR;
  emit();
}

/** 保存できなかったときなどの知らせ */
export function useNotice(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      getData();
      return notice;
    },
    () => null,
  );
}

function subscribeToday(listener: () => void) {
  const timer = setInterval(listener, 60 * 1000);
  document.addEventListener("visibilitychange", listener);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", listener);
  };
}

/** 今日の日付（日本時間）。開いたまま 0 時を過ぎても切り替わる。サーバーでの描画では null */
export function useToday(): string | null {
  return useSyncExternalStore(
    subscribeToday,
    () => dateKey(new Date()),
    () => null,
  );
}
