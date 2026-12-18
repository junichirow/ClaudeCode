"use client";

// アラームの設定と、好きな音の登録
import { useState, type ChangeEvent } from "react";
import { api } from "@/client/api";
import type { AlarmPlayer } from "@/client/alarm";
import { deleteSound, saveSound } from "@/client/soundStore";
import { DEFAULT_PRESET, SOUND_PRESETS, type SoundChoice } from "@/client/sounds";
import type { Settings } from "@/lib/records";

const MAX_SOUND_BYTES = 30 * 1024 * 1024; // 30MB

type Props = {
  settings: Settings;
  onSaved: (settings: Settings) => void;
  player: AlarmPlayer;
  soundName: string | null;
  soundChoice: SoundChoice;
  onSoundChanged: (name: string | null, blob: Blob | null) => void;
  onChoiceChanged: (choice: SoundChoice) => void;
  onLogout: () => void;
};

export default function SettingsPanel({
  settings,
  onSaved,
  player,
  soundName,
  soundChoice,
  onSoundChanged,
  onChoiceChanged,
  onLogout,
}: Props) {
  const [alarmTime, setAlarmTime] = useState(settings.alarmTime);
  const [alarmEnabled, setAlarmEnabled] = useState(settings.alarmEnabled);
  const [snooze, setSnooze] = useState(String(settings.snoozeMinutes));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  async function save() {
    const snoozeMinutes = Number(snooze);
    if (!Number.isInteger(snoozeMinutes) || snoozeMinutes < 1 || snoozeMinutes > 60) {
      setError("スヌーズは 1〜60 分にしてください");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await api<{ settings: Settings }>("/api/settings", {
        method: "PUT",
        json: { alarmTime, alarmEnabled, snoozeMinutes },
      });
      onSaved(data.settings);
      setMessage("保存しました");
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存できませんでした");
    } finally {
      setBusy(false);
    }
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setMessage("");
    if (file.type !== "" && !file.type.startsWith("audio/")) {
      setError("音声ファイル（mp3 など）を選んでください");
      return;
    }
    if (file.size > MAX_SOUND_BYTES) {
      setError("ファイルが大きすぎます（30MB まで）");
      return;
    }
    try {
      stopPreview();
      await saveSound({ name: file.name, blob: file });
      onSoundChanged(file.name, file);
      onChoiceChanged("custom");
      setMessage("アラームの音を登録しました");
    } catch {
      setError("音を保存できませんでした");
    }
  }

  async function removeSound() {
    stopPreview();
    try {
      await deleteSound();
      onSoundChanged(null, null);
      if (soundChoice === "custom") onChoiceChanged(DEFAULT_PRESET);
      setMessage("登録した音を削除しました");
    } catch {
      setError("削除できませんでした");
    }
  }

  /** 音を選ぶ。ためしに鳴らしている最中なら、新しい音で鳴らし直す */
  function choose(choice: SoundChoice) {
    onChoiceChanged(choice); // ここで今の音は止まる
    if (previewing) player.start(false);
  }

  function startPreview() {
    player.unlock();
    player.start(false); // 音量の確認なので、だんだん大きくせず最初から 100%
    setPreviewing(true);
  }

  function stopPreview() {
    player.stop();
    setPreviewing(false);
  }

  return (
    <div className="stack">
      <section className="card stack">
        <h2>アラーム</h2>
        <label className="field">
          <span>起きる時刻</span>
          <input type="time" value={alarmTime} onChange={(e) => setAlarmTime(e.target.value)} required />
        </label>
        <label className="check">
          <input type="checkbox" checked={alarmEnabled} onChange={(e) => setAlarmEnabled(e.target.checked)} />
          <span>アラームを使う</span>
        </label>
        <label className="field">
          <span>スヌーズ（分）</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            value={snooze}
            onChange={(e) => setSnooze(e.target.value)}
          />
        </label>
        <button className="button primary" type="button" onClick={save} disabled={busy}>
          {busy ? "保存中…" : "保存"}
        </button>
      </section>

      <section className="card stack">
        <h2>アラームの音</h2>
        <div className="sound-list" role="radiogroup" aria-label="アラームの音">
          {SOUND_PRESETS.map((preset) => (
            <label className="check" key={preset.id}>
              <input
                type="radio"
                name="alarm-sound"
                checked={soundChoice === preset.id}
                onChange={() => choose(preset.id)}
              />
              <span>{preset.label}</span>
            </label>
          ))}
          {soundName && (
            <label className="check">
              <input
                type="radio"
                name="alarm-sound"
                checked={soundChoice === "custom"}
                onChange={() => choose("custom")}
              />
              <span className="sound-name">登録した音：{soundName}</span>
            </label>
          )}
        </div>
        {previewing ? (
          <button className="button" type="button" onClick={stopPreview}>
            ■ 止める
          </button>
        ) : (
          <button className="button" type="button" onClick={startPreview}>
            ▶ ためしに鳴らす
          </button>
        )}
        <p className="muted">
          好きな音のファイル（mp3 など）も使えます。このスマホの中にだけ保存され、サーバーには送りません。
        </p>
        <label className="button file-button">
          {soundName ? "別の音のファイルを選ぶ" : "音のファイルを選ぶ"}
          <input type="file" accept="audio/*" onChange={chooseFile} hidden />
        </label>
        {soundName && (
          <button className="button danger" type="button" onClick={removeSound}>
            登録した音を削除する
          </button>
        )}
      </section>

      {message && <p className="notice">{message}</p>}
      {error && <p className="error">{error}</p>}

      <button className="button" type="button" onClick={onLogout}>
        ログアウト
      </button>
    </div>
  );
}
