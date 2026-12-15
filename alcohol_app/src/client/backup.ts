"use client";
import type { AppData } from "@/lib/types";

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60 * 1000);
}

/**
 * データを JSON ファイルで書き出す。
 * スマホで共有メニューにファイルを渡せるときはそれを使い（iPhone で「ファイルに保存」を選べる）、
 * 使えないときは普通のダウンロードにする。
 */
export async function exportData(data: AppData, today: string) {
  const file = new File([JSON.stringify(data, null, 2)], `alcohol-${today}.json`, { type: "application/json" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return; // 自分でやめた
    }
  }
  download(file);
}
