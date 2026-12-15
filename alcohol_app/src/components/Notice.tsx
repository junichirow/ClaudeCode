"use client";
import { useNotice } from "@/client/store";

export function Notice() {
  const notice = useNotice();
  if (!notice) return null;
  return (
    <p role="alert" className="rounded-xl border border-over bg-card p-3 text-sm">
      ⚠ {notice}
    </p>
  );
}
