"use client";

// 画面全体。状態は 3 つ：
//   起きている … 「おやすみ」ボタン、記録の一覧、設定
//   寝ている   … 暗い時計の画面（Wake Lock で画面をつけたまま）、「おはよう」ボタン
//   鳴っている … 「スヌーズ」「止める」の大きいボタン
import { useCallback, useEffect, useRef, useState } from "react";
import { AlarmPlayer } from "@/client/alarm";
import { api } from "@/client/api";
import { loadChoice, loadSound, saveChoice } from "@/client/soundStore";
import type { SoundChoice } from "@/client/sounds";
import { ScreenKeeper, type WakeLockStatus } from "@/client/wakeLock";
import type { Settings, SleepRecord } from "@/lib/records";
import { formatClock, formatDate, formatDuration, nextAlarmAt, sleepDuration } from "@/lib/time";
import Buddy from "./Buddy";
import RecordList from "./RecordList";
import SettingsPanel from "./SettingsPanel";

// 次に鳴らす時刻（ミリ秒）。再読み込みしても続きから鳴らせるように localStorage に置く
const ALARM_KEY = "sleep-alarm-at";

type Tab = "home" | "records" | "settings";

function readAlarm(): number | null {
  try {
    const value = Number(localStorage.getItem(ALARM_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeAlarm(value: number | null) {
  try {
    if (value === null) localStorage.removeItem(ALARM_KEY);
    else localStorage.setItem(ALARM_KEY, String(value));
  } catch {
    // localStorage が使えなくても、このページを開いている間は動く
  }
}

export default function SleepApp() {
  const [records, setRecords] = useState<SleepRecord[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
  const [now, setNow] = useState(() => Date.now());
  const [alarmAt, setAlarmAtState] = useState<number | null>(null);
  const [ringing, setRinging] = useState(false);
  // このページを開いてから「おやすみ」などをタップして、音の許可を取ったか
  const [armed, setArmed] = useState(false);
  const [wakeStatus, setWakeStatus] = useState<WakeLockStatus>("off");
  const [wakeSupported, setWakeSupported] = useState(true);
  const [soundName, setSoundName] = useState<string | null>(null);
  const [soundChoice, setSoundChoice] = useState<SoundChoice>("pipipi");
  const playerRef = useRef<AlarmPlayer | null>(null);
  const keeperRef = useRef<ScreenKeeper | null>(null);

  const setAlarmAt = useCallback((value: number | null) => {
    writeAlarm(value);
    setAlarmAtState(value);
  }, []);

  // 最初に 1 回：音・Wake Lock の準備、データの読み込み
  useEffect(() => {
    const choice = loadChoice();
    const player = new AlarmPlayer(choice);
    setSoundChoice(choice);
    const keeper = new ScreenKeeper(setWakeStatus);
    playerRef.current = player;
    keeperRef.current = keeper;
    setWakeSupported(ScreenKeeper.supported());
    setAlarmAtState(readAlarm());

    loadSound()
      .then((sound) => {
        player.setCustomSound(sound?.blob ?? null);
        setSoundName(sound?.name ?? null);
      })
      .catch(() => {});

    Promise.all([
      api<{ records: SleepRecord[] }>("/api/records"),
      api<{ settings: Settings }>("/api/settings"),
    ])
      .then(([r, s]) => {
        setRecords(r.records);
        setSettings(s.settings);
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : "読み込めませんでした"));

    return () => {
      player.stop();
      keeper.dispose();
    };
  }, []);

  // 1 秒ごとに時計を進める
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const openRecord = records.find((r) => r.wokeAt === null) ?? null;
  const sleeping = openRecord !== null;
  const loaded = settings !== null;

  // 寝ていないのにアラームが残っていたら消す（別の端末で「おはよう」した場合など）
  useEffect(() => {
    if (loaded && !sleeping && alarmAt !== null && !ringing) setAlarmAt(null);
  }, [loaded, sleeping, alarmAt, ringing, setAlarmAt]);

  // 時刻になったら鳴らす。setInterval のずれに左右されないよう、毎回「今の時刻 ≥ 鳴らす時刻」で判定
  useEffect(() => {
    if (sleeping && alarmAt !== null && now >= alarmAt && !ringing) {
      setRinging(true);
      keeperRef.current?.enable();
      playerRef.current?.start();
    }
  }, [sleeping, alarmAt, now, ringing]);

  /** タップの処理の最初に呼ぶ：音の許可を取り、画面のスリープを止める */
  function arm() {
    playerRef.current?.unlock();
    keeperRef.current?.enable();
    setArmed(true);
  }

  async function goodnight() {
    if (!settings) return;
    arm(); // await より前に呼ぶ（タップの直後でないと音の許可が取れない）
    setBusy(true);
    setError("");
    try {
      const data = await api<{ record: SleepRecord }>("/api/records", { method: "POST" });
      setRecords((prev) => [data.record, ...prev.filter((r) => r.id !== data.record.id)]);
      setAlarmAt(settings.alarmEnabled ? nextAlarmAt(settings.alarmTime, new Date()).getTime() : null);
      setTab("home");
    } catch (e) {
      keeperRef.current?.disable();
      setError(e instanceof Error ? e.message : "記録できませんでした");
    } finally {
      setBusy(false);
    }
  }

  /** 「おはよう」「止める」：音を止めて起床時刻を記録する */
  async function wakeUp() {
    playerRef.current?.stop();
    setRinging(false);
    setAlarmAt(null);
    keeperRef.current?.disable();
    if (!openRecord) return;
    setBusy(true);
    setError("");
    try {
      const data = await api<{ record: SleepRecord }>(`/api/records/${openRecord.id}`, {
        method: "PATCH",
        json: { wakeNow: true },
      });
      setRecords((prev) => prev.map((r) => (r.id === data.record.id ? data.record : r)));
    } catch (e) {
      setError(`${e instanceof Error ? e.message : "記録できませんでした"}（もう一度「おはよう」を押してください）`);
    } finally {
      setBusy(false);
    }
  }

  function snooze() {
    playerRef.current?.stop();
    setRinging(false);
    const minutes = settings?.snoozeMinutes ?? 10;
    setAlarmAt(Date.now() + minutes * 60 * 1000);
  }

  async function logout() {
    try {
      await api("/api/logout", { method: "POST" });
    } finally {
      window.location.href = "/login";
    }
  }

  if (loadError) {
    return (
      <main className="page">
        <p className="error">{loadError}</p>
        <button className="button" type="button" onClick={() => window.location.reload()}>
          もう一度読み込む
        </button>
      </main>
    );
  }

  if (!settings) {
    return (
      <main className="page">
        <p className="muted center">読み込み中…</p>
      </main>
    );
  }

  // ---- 鳴っている ----
  if (ringing) {
    return (
      <main className="page ringing">
        <Buddy mood="ringing" size={140} />
        <div className="big-clock">{formatClock(new Date(now))}</div>
        <p className="ringing-title">おはようございます</p>
        <button className="button huge snooze" type="button" onClick={snooze}>
          スヌーズ（{settings.snoozeMinutes}分）
        </button>
        <button className="button huge primary" type="button" onClick={wakeUp} disabled={busy}>
          止める
        </button>
      </main>
    );
  }

  // ---- 寝ている ----
  if (sleeping) {
    return (
      <main className="page night">
        <Buddy mood="sleeping" size={110} />
        <div className="big-clock">{formatClock(new Date(now))}</div>
        <p className="night-info">
          {formatClock(openRecord.sleptAt)} からおやすみ中
          <br />
          {alarmAt !== null
            ? `アラーム ${formatClock(new Date(alarmAt))}`
            : "アラームはオフです"}
        </p>
        {!armed && alarmAt !== null && (
          <button className="button huge primary" type="button" onClick={arm}>
            タップしてアラームを有効にする
          </button>
        )}
        {armed && wakeStatus === "unsupported" && (
          <p className="warning">
            このブラウザは画面のスリープを止められません。スマホの設定で画面が消えないようにしてください。
          </p>
        )}
        {armed && wakeStatus === "failed" && (
          <p className="warning">画面のスリープを止められませんでした。画面を一度タップしてください。</p>
        )}
        {error && <p className="error">{error}</p>}
        <button className="button huge" type="button" onClick={wakeUp} disabled={busy}>
          おはよう
        </button>
      </main>
    );
  }

  // ---- 起きている ----
  const last = records.find((r) => r.wokeAt !== null);
  const lastDuration = last ? sleepDuration(last.sleptAt, last.wokeAt) : null;

  return (
    <main className="page">
      <nav className="tabs">
        <button type="button" className={tab === "home" ? "active" : ""} onClick={() => setTab("home")}>
          ホーム
        </button>
        <button type="button" className={tab === "records" ? "active" : ""} onClick={() => setTab("records")}>
          記録
        </button>
        <button type="button" className={tab === "settings" ? "active" : ""} onClick={() => setTab("settings")}>
          設定
        </button>
      </nav>

      {error && <p className="error">{error}</p>}

      {tab === "home" && (
        <div className="stack">
          <Buddy mood="awake" size={110} />
          <div className="big-clock">{formatClock(new Date(now))}</div>
          <p className="center muted">
            {settings.alarmEnabled ? `アラーム ${settings.alarmTime}` : "アラームはオフです"}
          </p>
          <button className="button huge primary" type="button" onClick={goodnight} disabled={busy}>
            おやすみ
          </button>
          {!wakeSupported && (
            <p className="warning">
              このブラウザは画面のスリープを止める機能（Wake Lock）に対応していません。寝ている間に画面が消えるとアラームが鳴らないので、スマホの設定で画面が消えないようにしてください。
            </p>
          )}
          <p className="muted center">充電しながら、このページを開いたままにして寝てください。</p>
          {last && lastDuration !== null && (
            <section className="card center">
              <div className="muted">前回の睡眠（{formatDate(last.sleptAt)}）</div>
              <div className="last-duration">{formatDuration(lastDuration)}</div>
              <div className="muted">
                {formatClock(last.sleptAt)} → {formatClock(last.wokeAt!)}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === "records" && (
        <RecordList
          records={records}
          onUpdated={(record) =>
            setRecords((prev) =>
              prev
                .map((r) => (r.id === record.id ? record : r))
                .sort((a, b) => b.sleptAt.localeCompare(a.sleptAt) || b.id - a.id),
            )
          }
          onDeleted={(id) => setRecords((prev) => prev.filter((r) => r.id !== id))}
        />
      )}

      {tab === "settings" && playerRef.current && (
        <SettingsPanel
          settings={settings}
          onSaved={setSettings}
          player={playerRef.current}
          soundName={soundName}
          soundChoice={soundChoice}
          onSoundChanged={(name, blob) => {
            playerRef.current?.setCustomSound(blob);
            setSoundName(name);
          }}
          onChoiceChanged={(choice) => {
            playerRef.current?.setChoice(choice);
            saveChoice(choice);
            setSoundChoice(choice);
          }}
          onLogout={logout}
        />
      )}
    </main>
  );
}
