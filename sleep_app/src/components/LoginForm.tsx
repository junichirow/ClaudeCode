"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/client/api";

export default function LoginForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/login", { method: "POST", json: { password } });
      window.location.href = "/";
    } catch (e) {
      setError(e instanceof Error ? e.message : "ログインできませんでした");
      setBusy(false);
    }
  }

  return (
    <form className="card login" onSubmit={submit}>
      <label className="field">
        <span>パスワード</span>
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="button primary" type="submit" disabled={busy}>
        {busy ? "確認中…" : "ログイン"}
      </button>
    </form>
  );
}
