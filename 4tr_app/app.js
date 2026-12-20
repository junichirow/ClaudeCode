// 4トラック MTR
// このファイルは 2 通りに読まれる。
//   1) ページの <script>：アプリ本体（startApp）を動かす
//   2) audioWorklet.addModule("app.js")：録音係（AudioWorkletProcessor）だけを登録する
// 1 つのファイルで済ませると、CSP を script-src 'self' のまま保てる（Blob URL が要らない）。
"use strict";

if (typeof registerProcessor === "function") {
  // ===== ① 録音係（音声処理の専用スレッドで動く） =====
  // マイクの音を 128 サンプルずつ受け取り、まとめてからページへ送る。
  // 各まとまりには先頭のフレーム番号（AudioContext の時計と同じ）を付ける。
  class RecorderProcessor extends AudioWorkletProcessor {
    constructor() {
      super();
      this.on = false;
      this.buf = new Float32Array(2048);
      this.len = 0;
      this.startFrame = 0;
      this.port.onmessage = (e) => {
        if (e.data === "start") {
          this.on = true;
          this.len = 0;
        } else if (e.data === "stop") {
          this.flush();
          this.on = false;
          this.port.postMessage({ type: "stopped" });
        }
      };
    }
    flush() {
      if (this.len > 0) {
        this.port.postMessage({ type: "data", frame: this.startFrame, data: this.buf.slice(0, this.len) });
        this.len = 0;
      }
    }
    process(inputs) {
      const ch = inputs[0] && inputs[0][0];
      if (this.on && ch) {
        // 途切れていたら（前のまとまりの続きでなければ）いったん送る
        if (this.len > 0 && this.startFrame + this.len !== currentFrame) this.flush();
        if (this.len === 0) this.startFrame = currentFrame;
        if (this.len + ch.length > this.buf.length) {
          this.flush();
          this.startFrame = currentFrame;
        }
        this.buf.set(ch, this.len);
        this.len += ch.length;
        if (this.len >= this.buf.length) this.flush();
      }
      return true;
    }
  }
  registerProcessor("mtr-recorder", RecorderProcessor);
} else {
  document.addEventListener("DOMContentLoaded", startApp);
}

function startApp() {
  // ===== ② 設定と保存 =====
  const TRACK_COUNT = 4;
  const SETTINGS_KEY = "mtr4-settings";
  const MAX_REC_SEC = 600; // 1 テイク最大 10 分（メモリを使いすぎないように）
  const MIC_SETTLE_MS = 700; // マイクを開いたあと、Bluetooth のモード切り替えが落ち着くのを待つ時間
  const METERS = {
    "2/4": { beats: 2 },
    "3/4": { beats: 3 },
    "4/4": { beats: 4 },
    "6/8": { beats: 6 },
  };
  const DEFAULT_SETTINGS = {
    metroOn: false,
    countIn: true,
    bpm: 100,
    meter: "4/4",
    metroVol: 0.7,
    latency: 0,
    masterVol: 0.8,
    // AudioContext の latencyHint。Bluetooth は音をためておく量が小さいと無音になる（Android の Chrome で起きた）ので、大きめを初期値にする
    outputMode: "playback",
    micId: "", // 録音に使うマイク（空ならブラウザにおまかせ）
  };
  const OUTPUT_MODES = { playback: "安定", balanced: "標準", interactive: "低遅延" };

  const $ = (id) => document.getElementById(id);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const isNum = (v) => typeof v === "number" && Number.isFinite(v);

  function loadSettings() {
    const s = { ...DEFAULT_SETTINGS };
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
      if (raw && typeof raw === "object") {
        if (typeof raw.metroOn === "boolean") s.metroOn = raw.metroOn;
        if (typeof raw.countIn === "boolean") s.countIn = raw.countIn;
        if (isNum(raw.bpm)) s.bpm = clamp(Math.round(raw.bpm), 40, 240);
        if (Object.prototype.hasOwnProperty.call(METERS, raw.meter)) s.meter = raw.meter;
        if (isNum(raw.metroVol)) s.metroVol = clamp(raw.metroVol, 0, 1);
        if (isNum(raw.latency)) s.latency = clamp(Math.round(raw.latency), 0, 400);
        if (isNum(raw.masterVol)) s.masterVol = clamp(raw.masterVol, 0, 1);
        if (Object.prototype.hasOwnProperty.call(OUTPUT_MODES, raw.outputMode)) s.outputMode = raw.outputMode;
        if (typeof raw.micId === "string" && raw.micId.length <= 500) s.micId = raw.micId;
      }
    } catch (_) {
      // 読めなければ初期値のまま
    }
    return s;
  }
  function saveSettings() {
    updateSummaries();
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {
      // 保存できない環境（プライベートモードなど）でも止めない
    }
  }

  // IndexedDB：tracks（設定）、audio（録音データ）、kv（メモ）、attachments（写真・動画）
  let dbPromise = null;
  function openDB() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        if (!("indexedDB" in window)) {
          reject(new Error("IndexedDB が使えません"));
          return;
        }
        const req = indexedDB.open("mtr4", 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          db.createObjectStore("tracks", { keyPath: "id" });
          db.createObjectStore("audio", { keyPath: "id" });
          db.createObjectStore("kv", { keyPath: "key" });
          db.createObjectStore("attachments", { keyPath: "id", autoIncrement: true });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }
  async function dbRun(store, mode, fn) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      let result;
      if (req) req.onsuccess = () => { result = req.result; };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("保存が中断されました"));
    });
  }
  const dbGet = (store, key) => dbRun(store, "readonly", (s) => s.get(key));
  const dbGetAll = (store) => dbRun(store, "readonly", (s) => s.getAll());
  const dbPut = (store, value) => dbRun(store, "readwrite", (s) => s.put(value));
  const dbDelete = (store, key) => dbRun(store, "readwrite", (s) => s.delete(key));

  let persistAsked = false;
  function askPersist() {
    // ブラウザが勝手にデータを消さないようお願いする（断られても動く）
    if (persistAsked) return;
    persistAsked = true;
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  const settings = loadSettings();
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let speechActive = false;
  let recognizer = null;

  // トラックの状態
  const tracks = [];
  for (let i = 0; i < TRACK_COUNT; i++) {
    tracks.push({
      id: i,
      volume: 0.8,
      enabled: true,
      fine: 0, // ms（-100〜+100）
      data: null, // Float32Array（モノラル）
      sampleRate: 48000,
      buffer: null, // 再生用の AudioBuffer（作り置き）
      gain: null,
      ui: null,
    });
  }

  // ===== 画面の部品を用意 =====
  const el = {
    play: $("play"),
    stop: $("stop"),
    time: $("time"),
    barbeat: $("barbeat"),
    status: $("status"),
    masterVol: $("master-vol"),
    masterVolOut: $("master-vol-out"),
    metroOn: $("metro-on"),
    countIn: $("count-in"),
    bpm: $("bpm"),
    bpmRange: $("bpm-range"),
    bpmOut: $("bpm-out"),
    meter: $("meter"),
    metroVol: $("metro-vol"),
    metroVolOut: $("metro-vol-out"),
    latency: $("latency"),
    latencyOut: $("latency-out"),
    measure: $("measure"),
    measureResult: $("measure-result"),
    latencyInfo: $("latency-info"),
    memo: $("memo"),
    memoState: $("memo-state"),
    speech: $("speech"),
    speechNote: $("speech-note"),
    addPhoto: $("add-photo"),
    addVideo: $("add-video"),
    addFile: $("add-file"),
    attachments: $("attachments"),
    attachEmpty: $("attach-empty"),
    exportBtn: $("export"),
    outputMode: $("output-mode"),
    micSelect: $("mic-select"),
    micInfo: $("mic-info"),
    soundTest: $("sound-test"),
  };

  // 閉じたパネルの見出しの横に、今の設定を出す（スマホで開かなくても分かるように）
  function updateSummaries() {
    $("metro-summary").textContent =
      settings.bpm + " BPM・" + settings.meter + "・" + (settings.metroOn ? "鳴らす" : "鳴らさない") + (settings.countIn ? "・カウントあり" : "");
    $("latency-summary").textContent = "共通 " + settings.latency + "ms";
  }

  function setStatus(msg, isError) {
    el.status.textContent = msg || "";
    el.status.classList.toggle("error", !!isError);
  }

  const tpl = $("track-template");
  const tracksBox = $("tracks");
  for (const t of tracks) {
    const node = tpl.content.firstElementChild.cloneNode(true);
    const ui = {
      root: node,
      name: node.querySelector(".track-name"),
      enabled: node.querySelector(".t-enabled"),
      rec: node.querySelector(".t-rec"),
      clear: node.querySelector(".t-clear"),
      canvas: node.querySelector(".t-canvas"),
      playhead: node.querySelector(".playhead"),
      empty: node.querySelector(".wave-empty"),
      vol: node.querySelector(".t-vol"),
      volOut: node.querySelector(".t-vol-out"),
      fine: node.querySelector(".t-fine"),
      fineOut: node.querySelector(".t-fine-out"),
    };
    ui.name.textContent = "トラック " + (t.id + 1);
    ui.enabled.setAttribute("aria-label", "トラック " + (t.id + 1) + " を再生する");
    ui.rec.setAttribute("aria-label", "トラック " + (t.id + 1) + " を録音");
    ui.clear.setAttribute("aria-label", "トラック " + (t.id + 1) + " の録音を消す");
    t.ui = ui;
    tracksBox.appendChild(node);

    ui.enabled.addEventListener("change", () => {
      t.enabled = ui.enabled.checked;
      saveTrackSettings(t);
      if (mode === "playing" || mode === "recording") setStatus("「再生する」の変更は、次に再生したときから反映されます");
    });
    ui.vol.addEventListener("input", () => {
      t.volume = Number(ui.vol.value) / 100;
      ui.volOut.textContent = ui.vol.value + "%";
      if (t.gain) t.gain.gain.setTargetAtTime(t.volume, ctx.currentTime, 0.02);
      saveTrackSettingsSoon(t);
    });
    ui.fine.addEventListener("input", () => {
      t.fine = Number(ui.fine.value);
      ui.fineOut.textContent = signed(t.fine) + "ms";
      updateTimeline();
      drawTrack(t);
      saveTrackSettingsSoon(t);
    });
    ui.rec.addEventListener("click", () => {
      if (mode === "recording" && recTrack === t) stopTransport();
      else startRecording(t);
    });
    ui.clear.addEventListener("click", () => clearTrack(t));
  }

  function signed(n) {
    return n > 0 ? "+" + n : String(n);
  }

  function renderTrackUI(t) {
    t.ui.enabled.checked = t.enabled;
    t.ui.vol.value = String(Math.round(t.volume * 100));
    t.ui.volOut.textContent = t.ui.vol.value + "%";
    t.ui.fine.value = String(t.fine);
    t.ui.fineOut.textContent = signed(t.fine) + "ms";
  }

  async function saveTrackSettings(t) {
    try {
      await dbPut("tracks", { id: t.id, volume: t.volume, enabled: t.enabled, fine: t.fine });
    } catch (e) {
      setStatus("トラックの設定を保存できませんでした：" + e.message, true);
    }
  }
  const saveTimers = new Map();
  function saveTrackSettingsSoon(t) {
    clearTimeout(saveTimers.get(t.id));
    saveTimers.set(t.id, setTimeout(() => saveTrackSettings(t), 400));
  }

  // メトロノーム・補正・全体音量の画面
  function renderSettingsUI() {
    el.metroOn.checked = settings.metroOn;
    el.countIn.checked = settings.countIn;
    el.bpm.value = String(settings.bpm);
    el.bpmRange.value = String(settings.bpm);
    el.bpmOut.textContent = String(settings.bpm);
    el.meter.value = settings.meter;
    el.metroVol.value = String(Math.round(settings.metroVol * 100));
    el.metroVolOut.textContent = el.metroVol.value + "%";
    el.latency.value = String(settings.latency);
    el.latencyOut.textContent = settings.latency + "ms";
    el.masterVol.value = String(Math.round(settings.masterVol * 100));
    el.masterVolOut.textContent = el.masterVol.value + "%";
    el.outputMode.value = settings.outputMode;
    updateSummaries();
  }

  el.metroOn.addEventListener("change", () => {
    settings.metroOn = el.metroOn.checked;
    saveSettings();
  });
  el.countIn.addEventListener("change", () => {
    settings.countIn = el.countIn.checked;
    saveSettings();
  });
  function setBpm(v, fromNumberBox) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return;
    settings.bpm = clamp(n, 40, 240);
    if (!fromNumberBox) el.bpm.value = String(settings.bpm);
    el.bpmRange.value = String(settings.bpm);
    el.bpmOut.textContent = String(settings.bpm);
    saveSettings();
  }
  el.bpm.addEventListener("input", () => {
    if (el.bpm.value !== "" && Number(el.bpm.value) >= 40 && Number(el.bpm.value) <= 240) setBpm(el.bpm.value, true);
  });
  el.bpm.addEventListener("change", () => setBpm(el.bpm.value === "" ? settings.bpm : el.bpm.value, false));
  el.bpmRange.addEventListener("input", () => setBpm(el.bpmRange.value, false));
  for (const [id, step] of [["bpm-down", -1], ["bpm-up", 1]]) {
    const btn = $(id);
    let holdTimer = 0;
    const bump = () => {
      setBpm(settings.bpm + step, false);
      drawAll();
    };
    const release = () => {
      clearTimeout(holdTimer);
      clearInterval(holdTimer);
      holdTimer = 0;
    };
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      bump();
      release();
      holdTimer = setTimeout(() => { holdTimer = setInterval(bump, 70); }, 400);
    });
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) btn.addEventListener(ev, release);
    // キーボード（Enter・スペース）で押したとき。指やマウスは pointerdown で処理済み
    btn.addEventListener("click", (e) => { if (e.detail === 0) bump(); });
  }
  el.meter.addEventListener("change", () => {
    if (Object.prototype.hasOwnProperty.call(METERS, el.meter.value)) settings.meter = el.meter.value;
    saveSettings();
  });
  el.metroVol.addEventListener("input", () => {
    settings.metroVol = Number(el.metroVol.value) / 100;
    el.metroVolOut.textContent = el.metroVol.value + "%";
    if (metroGain) metroGain.gain.setTargetAtTime(settings.metroVol, ctx.currentTime, 0.02);
    saveSettings();
  });
  el.latency.addEventListener("input", () => {
    settings.latency = Number(el.latency.value);
    el.latencyOut.textContent = settings.latency + "ms";
    updateTimeline();
    drawAll();
    saveSettings();
  });
  el.masterVol.addEventListener("input", () => {
    settings.masterVol = Number(el.masterVol.value) / 100;
    el.masterVolOut.textContent = el.masterVol.value + "%";
    if (master) master.gain.setTargetAtTime(settings.masterVol, ctx.currentTime, 0.02);
    saveSettings();
  });

  // ===== ③ 音の土台 =====
  let ctx = null;
  let master = null; // 全体音量
  let metroGain = null; // メトロノーム（全体音量とは別に、直接スピーカーへ）
  let recNode = null; // 録音係
  let micStream = null;
  let micSource = null;
  let onChunk = null; // 録音係からのデータを受け取る関数（録音中・測定中だけ）
  let onStopped = null;

  // 音の出口（AudioContext）と、それにつながる音量のつまみ一式を作る
  function buildContext() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error("このブラウザは Web Audio に対応していません");
    const c = new AC({ latencyHint: settings.outputMode });
    const m = c.createGain();
    m.gain.value = settings.masterVol;
    m.connect(c.destination);
    const g = c.createGain();
    g.gain.value = settings.metroVol;
    g.connect(c.destination);
    const gains = tracks.map((t) => {
      const tg = c.createGain();
      tg.gain.value = t.volume;
      tg.connect(m);
      return tg;
    });
    // iPhone などはタップの直後でないと音を出す許可が出ないので、await より前に resume する
    c.resume().catch(() => {});
    return { ctx: c, master: m, metroGain: g, gains, recNode: null };
  }
  function currentContext() {
    return { ctx, master, metroGain, gains: tracks.map((t) => t.gain), recNode };
  }
  function useContext(b) {
    ctx = b.ctx;
    master = b.master;
    metroGain = b.metroGain;
    recNode = b.recNode;
    tracks.forEach((t, i) => {
      t.gain = b.gains[i];
      t.buffer = null; // 再生用の作り置きは、新しい出口で作り直す
    });
    showLatencyInfo();
  }
  function closeContext(b) {
    if (b && b.ctx) b.ctx.close().catch(() => {});
  }

  // Bluetooth のヘッドホンは、マイクを開く・閉じると「音楽用」と「通話用」のモードが切り替わる。
  // そのとき古い音の出口が置いていかれて無音になることがある（Android の Chrome で起きた）ので、
  // 切り替わったかもしれないときは、次に鳴らす前に音の出口を作り直す。
  let ctxStale = false;
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener("devicechange", () => {
      ctxStale = true;
      refreshMicList();
    });
  }

  async function ensureContext() {
    if (!ctx) {
      useContext(buildContext());
      ctxStale = false;
    } else if (ctxStale && !micStream) {
      // ボタンを押した直後（await の前）に作り直すので、iPhone でも新しい出口を動かせる
      const old = currentContext();
      useContext(buildContext());
      closeContext(old);
      ctxStale = false;
    }
    if (ctx.state !== "running") await ctx.resume();
  }

  // 音の出し方を変えたら、次に鳴らす前に新しい設定で出口を作り直す
  el.outputMode.addEventListener("change", () => {
    if (!Object.prototype.hasOwnProperty.call(OUTPUT_MODES, el.outputMode.value)) return;
    settings.outputMode = el.outputMode.value;
    saveSettings();
    ctxStale = true;
    setStatus("音の出し方を「" + OUTPUT_MODES[settings.outputMode] + "」にしました。「🔊 音のテスト」で鳴るか確かめてください");
  });

  // 音のテスト：「ピッ・ピッ・ピーッ」と鳴らす（全体の音量とメトロノームの音量には関係なく鳴る）
  el.soundTest.addEventListener("click", async () => {
    if (mode !== "idle" || preparing) return;
    try {
      await ensureContext();
    } catch (e) {
      setStatus(e.message, true);
      return;
    }
    const out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(ctx.destination);
    const t = ctx.currentTime + 0.1;
    [[0, 880, 0.12], [0.3, 880, 0.12], [0.6, 1320, 0.4]].forEach(([at, freq, len]) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.exponentialRampToValueAtTime(1, t + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
      osc.connect(g);
      g.connect(out);
      osc.start(t + at);
      osc.stop(t + at + len + 0.02);
    });
    setTimeout(() => out.disconnect(), 1500);
    setStatus("テストの音を鳴らしました（音の出し方「" + OUTPUT_MODES[settings.outputMode] + "」）。聞こえなければ、ほかの出し方を選んでもう一度どうぞ");
  });

  // 出口が動き出すまで待つ（ms 以内に動かなければ false）
  function waitRunning(c, ms) {
    if (c.state === "running") return Promise.resolve(true);
    return new Promise((resolve) => {
      const done = (ok) => {
        clearTimeout(timer);
        c.removeEventListener("statechange", onChange);
        resolve(ok);
      };
      const onChange = () => { if (c.state === "running") done(true); };
      const timer = setTimeout(() => done(c.state === "running"), ms);
      c.addEventListener("statechange", onChange);
      c.resume().catch(() => {});
    });
  }

  // マイクを開いたあと、モードの切り替えが落ち着いてから音の出口を作り直す。
  // 新しい出口が動かなければ（iPhone はタップの直後でないと動かせない）、前の出口をそのまま使う。
  async function renewContextAfterMic(freshMic) {
    if (!freshMic && !ctxStale) return;
    if (freshMic) await new Promise((r) => setTimeout(r, MIC_SETTLE_MS));
    let fresh;
    try {
      fresh = buildContext();
    } catch (_) {
      return;
    }
    if (await waitRunning(fresh.ctx, 600)) {
      const old = currentContext();
      useContext(fresh);
      closeContext(old);
      ctxStale = false;
    } else {
      closeContext(fresh);
    }
  }

  // 録音係（AudioWorklet）を用意する。録音と自動測定のときだけ使う
  async function ensureRecorder() {
    if (!recNode) {
      if (!ctx.audioWorklet) throw new Error("このブラウザは AudioWorklet に対応していません（https か localhost で開いているか確認してください）");
      await ctx.audioWorklet.addModule("app.js");
      recNode = new AudioWorkletNode(ctx, "mtr-recorder", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [1],
        channelCount: 1,
        channelCountMode: "explicit",
      });
      recNode.port.onmessage = (e) => {
        const m = e.data;
        if (m.type === "data" && onChunk) onChunk(m.frame, m.data);
        else if (m.type === "stopped" && onStopped) onStopped();
      };
      // 出力は無音。つないでおかないと処理が止まるブラウザがあるため、音量 0 でスピーカーへ
      const sink = ctx.createGain();
      sink.gain.value = 0;
      recNode.connect(sink);
      sink.connect(ctx.destination);
    }
    // マイクを今の出口の録音係につなぐ（出口を作り直したら、つなぎ直す）
    if (micStream && (!micSource || micSource.context !== ctx)) {
      if (micSource) {
        try { micSource.disconnect(); } catch (_) { /* すでに外れている */ }
      }
      micSource = ctx.createMediaStreamSource(micStream);
      micSource.connect(recNode);
    }
  }

  // マイクを開く。同時に 2 か所から呼ばれても、開くのは 1 回だけにする（2 本開いて片方が閉じ忘れになるのを防ぐ）
  let micOpening = null;
  // 新しく開いたときは true を返す
  function ensureMic() {
    if (micStream && micStream.getAudioTracks().some((tr) => tr.readyState === "live")) return Promise.resolve(false);
    if (!micOpening) micOpening = openMic().then(() => true).finally(() => { micOpening = null; });
    return micOpening;
  }
  async function openMic() {
    releaseMic(); // 切れたマイクが残っていれば外してから開き直す
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("マイクが使えません（https か localhost で開いているか確認してください）");
    }
    const audio = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    };
    let fellBack = false;
    try {
      try {
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: settings.micId ? { ...audio, deviceId: { exact: settings.micId } } : audio,
        });
      } catch (e) {
        // 選んだマイクが見つからない（外した・ID が変わった）ときは、おまかせで開き直す
        if (!settings.micId || !e || (e.name !== "OverconstrainedError" && e.name !== "NotFoundError")) throw e;
        micStream = await navigator.mediaDevices.getUserMedia({ audio });
        fellBack = true;
      }
    } catch (e) {
      if (e && e.name === "NotAllowedError") throw new Error("マイクの使用が許可されませんでした。アドレスバーの鍵のマークから許可してください");
      if (e && e.name === "NotFoundError") throw new Error("マイクが見つかりません");
      throw new Error("マイクを開けませんでした：" + (e && e.message ? e.message : e));
    }
    showMicInUse(fellBack);
    refreshMicList(); // 許可が出ると、マイクの名前が読めるようになる
  }

  // いま録音に使っているマイクの名前を出す。Bluetooth らしい名前なら注意も出す
  const BLUETOOTH_NAME = /bluetooth|hands-?free|airpods|buds|\bbt\b|\bsco\b/i;
  function showMicInUse(fellBack) {
    const track = micStream && micStream.getAudioTracks()[0];
    const label = (track && track.label) || "名前がわかりません";
    let text = (fellBack ? "選んだマイクが見つからなかったので、おまかせにしました。" : "") + "録音に使ったマイク：" + label + "。";
    if (BLUETOOTH_NAME.test(label)) {
      text += "Bluetooth のマイクのようです。Android ではイヤホンが通話用に切り替わり、ほかのトラックやメトロノームが聞こえなくなります（Chrome を開き直すまで戻りません）。「録音に使うマイク」でスマホ本体のマイクを選んでください。";
    }
    el.micInfo.textContent = text;
  }

  // マイクの一覧を作り直す（名前はマイクの使用を一度許可したあとでないと読めない）
  async function refreshMicList() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    let inputs;
    try {
      inputs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.deviceId && d.deviceId !== "default");
    } catch (_) {
      return;
    }
    const sel = el.micSelect;
    while (sel.options.length > 1) sel.remove(1);
    inputs.forEach((d, i) => {
      const opt = document.createElement("option");
      opt.value = d.deviceId;
      opt.textContent = d.label || "マイク " + (i + 1) + "（名前は一度録音すると出ます）";
      sel.appendChild(opt);
    });
    if (settings.micId && !inputs.some((d) => d.deviceId === settings.micId)) {
      const opt = document.createElement("option");
      opt.value = settings.micId;
      opt.textContent = "前に選んだマイク（いまは見つかりません）";
      sel.appendChild(opt);
    }
    sel.value = settings.micId;
  }
  el.micSelect.addEventListener("change", () => {
    settings.micId = el.micSelect.value;
    saveSettings();
    setStatus(settings.micId ? "次の録音から、選んだマイクを使います" : "次の録音から、マイクはブラウザにおまかせします");
  });
  refreshMicList();

  function releaseMic() {
    if (micSource) {
      try { micSource.disconnect(); } catch (_) { /* すでに外れている */ }
      micSource = null;
    }
    if (micStream) {
      for (const tr of micStream.getTracks()) tr.stop();
      micStream = null;
      ctxStale = true; // マイクを閉じると Bluetooth のモードが戻るので、次に鳴らす前に出口を作り直す
    }
  }

  // 準備中に別の操作が先に録音・測定を始めていたら、そのマイクは閉じない
  function releaseMicIfUnused() {
    if (mode !== "recording" && mode !== "measuring") releaseMic();
  }

  // 録音係に止まってもらい、残りのデータを受け取りきるまで待つ
  function stopCapture() {
    return new Promise((resolve) => {
      const timer = setTimeout(done, 1000);
      function done() {
        clearTimeout(timer);
        onStopped = null;
        resolve();
      }
      onStopped = done;
      recNode.port.postMessage("stop");
    });
  }

  function showLatencyInfo() {
    if (!ctx) {
      el.latencyInfo.textContent = "参考値：再生か録音を一度すると、ブラウザが報告する遅れ（baseLatency・outputLatency）を表示します。";
      return;
    }
    const fmt = (v) => (isNum(v) && v > 0 ? (v * 1000).toFixed(1) + "ms" : "取得できません");
    el.latencyInfo.textContent =
      "音の出し方「" + OUTPUT_MODES[settings.outputMode] + "」。参考値（ブラウザの報告）：baseLatency " + fmt(ctx.baseLatency) + "、outputLatency " + fmt(ctx.outputLatency) +
      "。マイク側の遅れは含まれないので、実際のズレはこれより大きくなります。";
  }

  // ===== ④ メトロノーム =====
  // 25ms ごとに「0.1 秒先までのクリック」を AudioContext の時計で予約する（先読み方式）。
  function beatSec() {
    return 60 / settings.bpm;
  }
  function beatsPerBar() {
    return METERS[settings.meter].beats;
  }

  function click(time, accent, dest, gainValue) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = accent ? 1760 : 1046.5;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gainValue, time + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + 0.06);
    scheduled.push(osc);
  }

  let scheduled = []; // 予約済みの音（停止で取り消す）
  let metroTimer = null;
  let metroNextTime = 0;
  let metroBeat = 0;
  let metroBpm = 0;
  let metroMeter = "";

  function startMetronome(t0) {
    metroNextTime = t0;
    metroBeat = 0;
    metroBpm = settings.bpm;
    metroMeter = settings.meter;
    metroTick();
    metroTimer = setInterval(metroTick, 25);
  }
  function metroTick() {
    // BPM や拍子を途中で変えたら、次の拍から新しい速さで刻む（小節の頭から数え直す）
    if (metroBpm !== settings.bpm || metroMeter !== settings.meter) {
      metroBpm = settings.bpm;
      if (metroMeter !== settings.meter) metroBeat = 0;
      metroMeter = settings.meter;
    }
    while (metroNextTime < ctx.currentTime + 0.1) {
      if (settings.metroOn && metroNextTime >= ctx.currentTime) {
        click(metroNextTime, metroBeat % beatsPerBar() === 0, metroGain, 0.6);
      }
      metroNextTime += beatSec();
      metroBeat++;
    }
  }
  function stopMetronome() {
    clearInterval(metroTimer);
    metroTimer = null;
  }

  // ===== ⑤ 録音・再生 =====
  let mode = "idle"; // idle / playing / recording / measuring / exporting
  let t0 = 0; // 曲の頭（AudioContext の時刻）
  let countStart = 0; // カウントの始まり
  let sources = [];
  let endTime = Infinity; // 自動で止まる時刻
  let recTrack = null;
  let rec = null; // { buf, len, startFrame }
  let rafId = 0;
  let wakeLock = null;
  // 「小節 : 拍」の表示用。再生を始めたときの BPM と拍子で数える
  let clockBpm = 100;
  let clockBeats = 4;

  // 再生開始のずれ：共通補正＋トラックの微調整（秒）。正なら録音の頭を飛ばす、負なら遅らせる
  function offsetSec(t) {
    return (settings.latency + t.fine) / 1000;
  }

  function getBuffer(t) {
    if (!t.buffer) {
      t.buffer = ctx.createBuffer(1, t.data.length, t.sampleRate);
      t.buffer.copyToChannel(t.data, 0);
    }
    return t.buffer;
  }

  // 有効なトラックを t0 にそろえて鳴らす。曲の長さ（秒）を返す
  function scheduleTracks(startAt, exclude) {
    let longest = 0;
    for (const t of tracks) {
      if (t === exclude || !t.enabled || !t.data || t.data.length === 0) continue;
      const src = ctx.createBufferSource();
      src.buffer = getBuffer(t);
      src.connect(t.gain);
      const off = offsetSec(t);
      const dur = t.data.length / t.sampleRate;
      if (off >= 0) {
        if (off >= dur) continue;
        src.start(startAt, off);
        longest = Math.max(longest, dur - off);
      } else {
        src.start(startAt - off, 0);
        longest = Math.max(longest, dur - off);
      }
      sources.push(src);
    }
    return longest;
  }

  // 再生・録音・測定の準備中（音の出口やマイクを用意している間）は、ほかの操作を受け付けない
  let preparing = false;

  async function play() {
    if (mode !== "idle" || preparing) return;
    preparing = true;
    try {
      await ensureContext();
    } catch (e) {
      setStatus(e.message, true);
      return;
    } finally {
      preparing = false;
    }
    if (mode !== "idle") return;
    t0 = ctx.currentTime + 0.1;
    countStart = t0;
    const length = scheduleTracks(t0, null);
    // トラックが無いときはメトロノームだけを鳴らし続ける（停止を押すまで）
    endTime = length > 0 ? t0 + length + 0.1 : Infinity;
    if (length === 0 && !settings.metroOn) setStatus("再生するトラックがありません。メトロノームを ON にすると練習用に鳴らせます");
    else setStatus("");
    startMetronome(t0);
    setMode("playing");
  }

  async function startRecording(t) {
    if (mode !== "idle" || preparing) return;
    if (t.data && t.data.length > 0 && !confirm("トラック " + (t.id + 1) + " にはすでに録音があります。上書きしますか？")) return;
    if (preparing) return;
    preparing = true;
    setStatus("マイクを準備しています…");
    try {
      await ensureContext();
      const freshMic = await ensureMic();
      await renewContextAfterMic(freshMic);
      await ensureRecorder();
    } catch (e) {
      releaseMicIfUnused();
      setStatus(e.message, true);
      return;
    } finally {
      preparing = false;
    }
    if (mode !== "idle") {
      releaseMicIfUnused();
      return;
    }

    const now = ctx.currentTime + 0.15;
    const bar = beatSec() * beatsPerBar();
    // カウント（メトロノームが OFF でも鳴らす）
    if (settings.countIn) {
      countStart = now;
      t0 = now + bar;
      for (let i = 0; i < beatsPerBar(); i++) click(countStart + i * beatSec(), i === 0, metroGain, 0.6);
    } else {
      countStart = now;
      t0 = now;
    }
    recTrack = t;
    rec = { buf: new Float32Array(t0Samples(60)), len: 0, startFrame: Math.round(t0 * ctx.sampleRate) };
    onChunk = collectRecording;
    recNode.port.postMessage("start");

    scheduleTracks(t0, t);
    endTime = Infinity;
    startMetronome(t0);
    setStatus(settings.countIn ? "カウントのあと録音が始まります" : "録音中");
    setMode("recording");
  }

  function t0Samples(sec) {
    return Math.ceil(sec * ctx.sampleRate);
  }

  // 録音係から届いた音のうち、t0 より後の部分だけを足していく
  function collectRecording(frame, data) {
    if (!rec) return;
    let from = 0;
    let pos = frame - rec.startFrame; // このまとまりの先頭が録音の何サンプル目か
    if (pos < 0) {
      from = -pos;
      pos = 0;
      if (from >= data.length) return;
    }
    const n = data.length - from;
    const need = pos + n;
    if (need > MAX_REC_SEC * ctx.sampleRate) {
      stopTransport();
      setStatus("1 テイクの上限（10 分）に達したので止めました");
      return;
    }
    if (need > rec.buf.length) {
      const bigger = new Float32Array(Math.max(need, rec.buf.length * 2));
      bigger.set(rec.buf.subarray(0, rec.len));
      rec.buf = bigger;
    }
    // 途中が抜けた場合は 0（無音）のまま残り、時間のずれは起きない
    rec.buf.set(data.subarray(from), pos);
    rec.len = Math.max(rec.len, need);
  }

  let stopping = false;
  async function stopTransport() {
    if (stopping) return;
    if (mode !== "playing" && mode !== "recording") return;
    stopping = true;
    try {
      for (const s of sources) {
        try { s.stop(); } catch (_) { /* まだ始まっていない音など */ }
      }
      for (const o of scheduled) {
        try { o.stop(); } catch (_) { /* すでに止まっている */ }
      }
      sources = [];
      scheduled = [];
      stopMetronome();

      if (mode === "recording") {
        await stopCapture();
        onChunk = null;
        releaseMic(); // 録音のたびにマイクを閉じる（使っていない間、マイク使用中の表示が消える）
        const t = recTrack;
        const r = rec;
        recTrack = null;
        rec = null;
        if (r && r.len > 0) {
          t.data = r.buf.slice(0, r.len);
          t.sampleRate = ctx.sampleRate;
          t.buffer = null;
          t.enabled = true;
          renderTrackUI(t);
          setMode("idle");
          updateTimeline();
          drawAll();
          setStatus("録音を保存しています…");
          try {
            await dbPut("audio", { id: t.id, sampleRate: t.sampleRate, data: t.data });
            await saveTrackSettings(t);
            askPersist();
            setStatus("トラック " + (t.id + 1) + " に録音しました（" + (t.data.length / t.sampleRate).toFixed(1) + " 秒）");
          } catch (e) {
            setStatus("録音をブラウザに保存できませんでした（容量不足など）。消える前に WAV で書き出してください：" + e.message, true);
          }
          return;
        }
        setStatus("録音が始まる前に止めたので、元のままです");
        drawTrack(t);
      } else {
        setStatus("");
      }
      setMode("idle");
    } finally {
      stopping = false;
    }
  }

  function setMode(m) {
    mode = m;
    const busy = m !== "idle";
    el.play.disabled = busy || speechActive;
    el.play.classList.toggle("active", m === "playing");
    el.stop.disabled = !(m === "playing" || m === "recording");
    el.measure.disabled = busy || speechActive;
    el.exportBtn.disabled = busy;
    el.speech.disabled = busy || !SpeechRec;
    for (const t of tracks) {
      const isRec = m === "recording" && recTrack === t;
      t.ui.rec.disabled = (busy && !isRec) || speechActive;
      t.ui.rec.textContent = isRec ? "■ 停止" : "● 録音";
      t.ui.rec.classList.toggle("recording", isRec);
      t.ui.root.classList.toggle("recording", isRec);
      t.ui.clear.disabled = busy || !t.data;
    }
    if (m === "playing" || m === "recording") {
      clockBpm = settings.bpm;
      clockBeats = beatsPerBar();
      for (const t of tracks) t.ui.playhead.classList.add("show");
      keepAwake(true);
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(rafId);
      for (const t of tracks) t.ui.playhead.classList.remove("show");
      keepAwake(false);
      el.barbeat.classList.remove("count");
      if (m === "idle") {
        el.time.textContent = "00:00.0";
        el.barbeat.textContent = "1 : 1";
      }
    }
  }

  // 画面の時計と再生位置の線を、AudioContext の時刻から毎フレーム計算する
  let lastLiveDraw = 0;
  function frame() {
    if (mode !== "playing" && mode !== "recording") return;
    const now = ctx.currentTime;
    const pos = now - t0;
    if (pos < 0) {
      // カウント中
      const beat = Math.floor((now - countStart) / (60 / clockBpm)) + 1;
      el.time.textContent = "00:00.0";
      el.barbeat.textContent = "カウント " + clamp(beat, 1, clockBeats);
      el.barbeat.classList.add("count");
    } else {
      el.barbeat.classList.remove("count");
      el.time.textContent = formatTime(pos);
      const beatIndex = Math.floor(pos / (60 / clockBpm));
      el.barbeat.textContent = Math.floor(beatIndex / clockBeats) + 1 + " : " + ((beatIndex % clockBeats) + 1);
    }
    if (mode === "recording" && rec && recTrack) {
      const recSec = rec.len / ctx.sampleRate;
      if (recSec > timelineSec - 2) {
        updateTimeline(recSec + 30);
        drawAll();
      } else if (performance.now() - lastLiveDraw > 250) {
        lastLiveDraw = performance.now();
        drawTrack(recTrack);
      }
    }
    const x = clamp(pos / timelineSec, 0, 1) * 100;
    for (const t of tracks) t.ui.playhead.style.left = x + "%";
    if (mode === "playing" && now >= endTime) {
      stopTransport();
      return;
    }
    rafId = requestAnimationFrame(frame);
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec - m * 60;
    return String(m).padStart(2, "0") + ":" + s.toFixed(1).padStart(4, "0");
  }

  async function keepAwake(on) {
    // 録音・再生中にスマホの画面が消えて止まらないように（非対応なら何もしない）
    try {
      if (on && !wakeLock && navigator.wakeLock) {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", () => { wakeLock = null; });
      } else if (!on && wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch (_) {
      wakeLock = null;
    }
  }

  async function clearTrack(t) {
    if (!t.data || mode !== "idle") return;
    if (!confirm("トラック " + (t.id + 1) + " の録音を消しますか？（元に戻せません）")) return;
    t.data = null;
    t.buffer = null;
    try {
      await dbDelete("audio", t.id);
      setStatus("トラック " + (t.id + 1) + " を消しました");
    } catch (e) {
      setStatus("消せませんでした：" + e.message, true);
    }
    setMode("idle");
    updateTimeline();
    drawAll();
  }

  el.play.addEventListener("click", play);
  el.stop.addEventListener("click", stopTransport);

  // スペースキーで再生／停止（文字の入力中は除く）
  function isTyping(target) {
    if (!target || !target.tagName) return false;
    if (target.isContentEditable) return true;
    const tag = target.tagName;
    if (tag === "TEXTAREA" || tag === "SELECT") return true;
    if (tag === "INPUT") {
      const type = (target.type || "").toLowerCase();
      return !["checkbox", "radio", "range", "button", "submit", "file"].includes(type);
    }
    return false;
  }
  document.addEventListener("keydown", (e) => {
    if (e.code !== "Space" && e.key !== " ") return;
    if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); // ボタンが押されたり、画面がスクロールしたりしないように
    if (e.repeat) return;
    if (mode === "playing" || mode === "recording") stopTransport();
    else if (mode === "idle" && !speechActive) play();
  });
  document.addEventListener("keyup", (e) => {
    if ((e.code === "Space" || e.key === " ") && !isTyping(e.target)) e.preventDefault();
  });

  // ===== ⑥ 波形 =====
  // 横軸はすべてのトラックで共通の時間（timelineSec 秒）。ズレ補正を反映した位置に描くので、
  // スライダーを動かすと波形が左右に動き、ほかのトラックとそろったか目で確かめられる。
  let timelineSec = 20;
  function updateTimeline(minSec) {
    let longest = minSec || 0;
    for (const t of tracks) {
      if (!t.data) continue;
      const off = offsetSec(t);
      longest = Math.max(longest, t.data.length / t.sampleRate - off);
    }
    timelineSec = Math.max(20, Math.ceil((longest + 2) / 10) * 10);
  }

  function sizeCanvas(c) {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(c.clientWidth * dpr));
    const h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
  }

  function drawTrack(t) {
    const c = t.ui.canvas;
    sizeCanvas(c);
    const g = c.getContext("2d");
    const W = c.width;
    const H = c.height;
    g.clearRect(0, 0, W, H);
    // 小節の目安線
    const bar = beatSec() * beatsPerBar();
    g.fillStyle = "#1c2026";
    for (let s = bar; s < timelineSec; s += bar) {
      g.fillRect(Math.round((s / timelineSec) * W), 0, 1, H);
    }
    g.fillStyle = "#2a2f37";
    g.fillRect(0, Math.floor(H / 2), W, 1);

    const live = mode === "recording" && recTrack === t && rec;
    const data = live ? rec.buf : t.data;
    const len = live ? rec.len : t.data ? t.data.length : 0;
    t.ui.empty.hidden = len > 0 || live;
    if (!data || len === 0) return;
    const sr = live ? ctx.sampleRate : t.sampleRate;
    const offSamples = live ? 0 : Math.round(offsetSec(t) * sr);
    const perPx = (timelineSec * sr) / W;
    g.fillStyle = t.enabled || live ? (live ? "#ff7b7b" : "#4fc3f7") : "#4a5560";
    const mid = H / 2;
    for (let x = 0; x < W; x++) {
      let a = Math.floor(x * perPx) + offSamples;
      let b = Math.floor((x + 1) * perPx) + offSamples;
      if (b <= 0) continue;
      if (a >= len) break;
      a = Math.max(0, a);
      b = Math.min(len, Math.max(b, a + 1));
      // 1 ピクセルに入るサンプルが多いときは間引いて速くする
      const step = Math.max(1, Math.floor((b - a) / 256));
      let mn = 1;
      let mx = -1;
      for (let i = a; i < b; i += step) {
        const v = data[i];
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
      const y1 = mid - clamp(mx, -1, 1) * mid;
      const y2 = mid - clamp(mn, -1, 1) * mid;
      g.fillRect(x, y1, 1, Math.max(1, y2 - y1));
    }
  }
  function drawAll() {
    for (const t of tracks) drawTrack(t);
  }
  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(drawAll, 150);
  });
  el.bpm.addEventListener("change", drawAll);
  el.bpmRange.addEventListener("change", drawAll);
  el.meter.addEventListener("change", drawAll);
  for (const t of tracks) t.ui.enabled.addEventListener("change", () => drawTrack(t));

  // ===== ⑦ ズレの自動測定 =====
  // スピーカーからクリックを 4 回鳴らし、マイクに戻ってくるまでの時間を測って中央値を使う。
  async function measureLatency() {
    if (mode !== "idle" || preparing) return;
    preparing = true;
    try {
      await ensureContext();
      const freshMic = await ensureMic();
      await renewContextAfterMic(freshMic);
      await ensureRecorder();
    } catch (e) {
      releaseMicIfUnused();
      setStatus(e.message, true);
      return;
    } finally {
      preparing = false;
    }
    if (mode !== "idle") {
      releaseMicIfUnused();
      return;
    }
    setMode("measuring");
    el.measureResult.textContent = "測定中…（静かにしてください）";
    const sr = ctx.sampleRate;
    const start = ctx.currentTime + 0.6;
    const gap = 0.7;
    const clicks = [0, 1, 2, 3].map((i) => start + i * gap);
    const total = gap * 4 + 0.2;
    const buf = new Float32Array(Math.ceil((total + 0.6) * sr));
    const base = Math.round((start - 0.4) * sr); // 1 回目の 0.4 秒前から録る（雑音の大きさを測るため）
    let filled = 0;
    onChunk = (frame, data) => {
      for (let i = 0; i < data.length; i++) {
        const p = frame + i - base;
        if (p >= 0 && p < buf.length) {
          buf[p] = data[i];
          filled = Math.max(filled, p + 1);
        }
      }
    };
    recNode.port.postMessage("start");
    // 測定用のクリックは、立ち上がりがはっきりした短い音（メトロノーム・全体の音量とは別）
    const out = ctx.createGain();
    out.gain.value = 0.9;
    out.connect(ctx.destination);
    for (const time of clicks) {
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.value = 2000;
      const g = ctx.createGain();
      g.gain.setValueAtTime(1, time);
      g.gain.setValueAtTime(0, time + 0.005);
      osc.connect(g);
      g.connect(out);
      osc.start(time);
      osc.stop(time + 0.01);
    }
    await new Promise((r) => setTimeout(r, (start - ctx.currentTime + total) * 1000));
    await stopCapture();
    onChunk = null;
    releaseMic();
    out.disconnect();

    // 雑音の大きさ（1 回目のクリックより前の部分）
    let noise = 0;
    const pre = Math.round(0.35 * sr);
    for (let i = 0; i < Math.min(pre, filled); i++) noise = Math.max(noise, Math.abs(buf[i]));
    const found = [];
    for (const time of clicks) {
      const from = Math.round(time * sr) - base;
      const to = Math.min(filled, from + Math.round(0.5 * sr)); // 500ms 以内に戻ってくるはず
      let peak = 0;
      for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(buf[i]));
      if (peak < 0.02 || peak < noise * 3) continue; // 聞こえていない
      const th = Math.max(noise * 2, peak * 0.3);
      for (let i = from; i < to; i++) {
        if (Math.abs(buf[i]) >= th) {
          found.push(((i - from) / sr) * 1000);
          break;
        }
      }
    }
    setMode("idle");
    if (found.length < 2) {
      el.measureResult.textContent =
        "測れませんでした。音量を上げる、ヘッドホンを外してスピーカーで鳴らす、静かな場所で試す、などをしてもう一度どうぞ。";
      return;
    }
    found.sort((a, b) => a - b);
    const m = found.length % 2 ? found[(found.length - 1) / 2] : (found[found.length / 2 - 1] + found[found.length / 2]) / 2;
    // 周りの規則的な音などをクリックと取り違えると値がばらばらになる。中央値から ±20ms に 3 回以上そろわなければ使わない
    const agree = found.filter((v) => Math.abs(v - m) <= 20).length;
    if (agree < 3) {
      el.measureResult.textContent =
        "結果がばらついたので設定しませんでした（" + found.map((v) => Math.round(v)).join("・") + "ms）。静かな場所で、もう一度どうぞ。";
      return;
    }
    const ms = clamp(Math.round(m), 0, 400);
    settings.latency = ms;
    el.latency.value = String(ms);
    el.latencyOut.textContent = ms + "ms";
    saveSettings();
    updateTimeline();
    drawAll();
    el.measureResult.textContent =
      "測定結果：" + ms + "ms（" + found.length + " 回分の中央値：" + found.map((v) => Math.round(v)).join("・") + "ms）を設定しました";
    showLatencyInfo();
  }
  el.measure.addEventListener("click", measureLatency);

  // ===== ⑧ メモと音声入力 =====
  let memoTimer = 0;
  async function saveMemo() {
    memoTimer = 0;
    try {
      await dbPut("kv", { key: "memo", value: el.memo.value });
      el.memoState.textContent = "保存しました";
    } catch (e) {
      el.memoState.textContent = "保存できませんでした：" + e.message;
    }
  }
  el.memo.addEventListener("input", () => {
    el.memoState.textContent = "入力中…";
    clearTimeout(memoTimer);
    memoTimer = setTimeout(saveMemo, 500);
  });
  // ページを閉じる直前に、まだ保存していない分を保存する
  window.addEventListener("pagehide", () => {
    if (memoTimer) saveMemo();
  });

  if (!SpeechRec) {
    el.speech.disabled = true;
    el.speechNote.textContent = "このブラウザは音声入力（Web Speech API）に対応していないため、ボタンは使えません。PC の Chrome などで試してください。";
  }
  function insertAtCursor(text) {
    const ta = el.memo;
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    ta.setRangeText(text, s, e, "end");
    ta.dispatchEvent(new Event("input"));
  }
  el.speech.addEventListener("click", () => {
    if (!SpeechRec) return;
    if (speechActive) {
      recognizer.stop();
      return;
    }
    if (mode !== "idle") return;
    // マイクの取り合いを避けるため、録音用のマイクはいったん閉じる（次の録音で開き直す）
    releaseMic();
    recognizer = new SpeechRec();
    recognizer.lang = "ja-JP";
    recognizer.continuous = true;
    recognizer.interimResults = false;
    recognizer.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) insertAtCursor(ev.results[i][0].transcript);
      }
    };
    recognizer.onerror = (ev) => {
      const msgs = {
        "not-allowed": "マイクの使用が許可されませんでした",
        "service-not-allowed": "このブラウザでは音声入力を使えません",
        "no-speech": "声が聞き取れませんでした",
        network: "音声入力にはネットへの接続が必要です",
        "audio-capture": "マイクが見つかりません",
      };
      el.memoState.textContent = msgs[ev.error] || "音声入力でエラーが起きました（" + ev.error + "）";
    };
    recognizer.onend = () => {
      speechActive = false;
      el.speech.textContent = "🎤 音声入力";
      setMode(mode);
    };
    try {
      recognizer.start();
      speechActive = true;
      el.speech.textContent = "⏹ 音声入力を止める";
      el.memoState.textContent = "聞き取り中…話し終えたらボタンを押してください";
      setMode(mode);
    } catch (e) {
      el.memoState.textContent = "音声入力を始められませんでした：" + e.message;
    }
  });

  // ===== ⑨ 写真・動画の添付 =====
  const attachURLs = new Map();
  function renderAttachment(item) {
    const li = document.createElement("li");
    const url = URL.createObjectURL(item.blob);
    attachURLs.set(item.id, url);
    let media;
    if (String(item.type || "").startsWith("video/")) {
      media = document.createElement("video");
      media.controls = true;
      media.playsInline = true;
      media.preload = "metadata";
    } else {
      media = document.createElement("img");
      media.alt = item.name;
      media.loading = "lazy";
    }
    media.src = url;
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = item.name;
    const row = document.createElement("div");
    row.className = "row";
    const dl = document.createElement("a");
    dl.className = "btn btn-small";
    dl.href = url;
    dl.download = item.name;
    dl.textContent = "保存";
    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn btn-small";
    del.textContent = "削除";
    del.addEventListener("click", async () => {
      if (!confirm("「" + item.name + "」を削除しますか？")) return;
      try {
        await dbDelete("attachments", item.id);
        URL.revokeObjectURL(url);
        attachURLs.delete(item.id);
        li.remove();
        updateAttachEmpty();
      } catch (e) {
        setStatus("削除できませんでした：" + e.message, true);
      }
    });
    row.append(dl, del);
    li.append(media, name, row);
    el.attachments.prepend(li);
    updateAttachEmpty();
  }
  function updateAttachEmpty() {
    el.attachEmpty.hidden = el.attachments.children.length > 0;
  }
  async function addFiles(input) {
    const files = Array.from(input.files || []);
    input.value = ""; // 同じファイルをもう一度選べるように
    for (const f of files) {
      if (!/^(image|video)\//.test(f.type)) {
        setStatus("「" + f.name + "」は画像・動画ではないので追加しませんでした", true);
        continue;
      }
      const item = { name: f.name || "添付", type: f.type, blob: f, addedAt: Date.now() };
      try {
        item.id = await dbRun("attachments", "readwrite", (s) => s.add(item));
        renderAttachment(item);
        askPersist();
      } catch (e) {
        setStatus("「" + f.name + "」を保存できませんでした（容量不足など）：" + e.message, true);
      }
    }
  }
  for (const input of [el.addPhoto, el.addVideo, el.addFile]) {
    input.addEventListener("change", () => addFiles(input));
  }

  // ===== 音が出ないときの診断 =====
  // どの鳴らし方なら端末で聞こえるかを調べる。アプリ本体の音の出口とは別に、その場で作って閉じる。
  const diagList = $("diag-result");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const fmtSec = (v) => (isNum(v) && v > 0 ? (v * 1000).toFixed(1) + "ms" : "不明");

  function diagBeep(c, dest, at) {
    [[0, 880, 0.12], [0.3, 880, 0.12], [0.6, 1320, 0.4]].forEach(([d, freq, len]) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, at + d);
      g.gain.exponentialRampToValueAtTime(0.5, at + d + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + d + len);
      osc.connect(g);
      g.connect(dest);
      osc.start(at + d);
      osc.stop(at + d + len + 0.02);
    });
  }

  // A〜C：Web Audio で鳴らす（C は音声プレーヤーに流して鳴らす）
  async function diagWebAudio(opts, viaPlayer) {
    const AC = window.AudioContext || window.webkitAudioContext;
    let c;
    try {
      c = new AC(opts);
    } catch (e) {
      return "作れませんでした（" + e.message + "）";
    }
    let player = null;
    let playErr = "";
    try {
      c.resume().catch(() => {});
      let dest = c.destination;
      if (viaPlayer) {
        const msd = c.createMediaStreamDestination();
        dest = msd;
        player = new Audio();
        player.srcObject = msd.stream;
        player.play().catch((e) => { playErr = e.name; });
      }
      const start = c.currentTime;
      diagBeep(c, dest, c.currentTime + 0.15);
      await wait(1300);
      return "状態 " + c.state + "、時計が " + (c.currentTime - start).toFixed(2) + " 秒進んだ、" + c.sampleRate + "Hz、baseLatency " +
        fmtSec(c.baseLatency) + "、outputLatency " + fmtSec(c.outputLatency) +
        (player ? "、プレーヤー " + (playErr ? "再生できず（" + playErr + "）" : player.paused ? "止まっている" : "再生中") : "");
    } finally {
      if (player) {
        player.pause();
        player.srcObject = null;
      }
      c.close().catch(() => {});
    }
  }

  // D：音声ファイル（WAV）を作って、ふつうの音声プレーヤーで鳴らす（YouTube などと同じ鳴らし方）
  async function diagFile() {
    const sr = 44100;
    const data = new Float32Array(Math.ceil(sr * 1.1));
    [[0, 880, 0.12], [0.3, 880, 0.12], [0.6, 1320, 0.4]].forEach(([d, freq, len]) => {
      const from = Math.round(d * sr);
      const n = Math.round(len * sr);
      for (let i = 0; i < n; i++) {
        const env = Math.min(1, i / (0.01 * sr)) * Math.pow(0.0002, i / n);
        data[from + i] = 0.5 * env * Math.sin((2 * Math.PI * freq * i) / sr);
      }
    });
    const blob = encodeWav({ sampleRate: sr, length: data.length, numberOfChannels: 1, getChannelData: () => data });
    const url = URL.createObjectURL(blob);
    const player = new Audio(url);
    try {
      await player.play();
      await wait(1300);
      return "再生できた（" + (player.ended ? "最後まで鳴った" : "鳴らしている途中") + "）";
    } catch (e) {
      return "再生できず（" + e.name + "）";
    } finally {
      player.pause();
      URL.revokeObjectURL(url);
    }
  }

  let diagRunning = false;
  for (const btn of document.querySelectorAll(".diag-btn")) {
    btn.addEventListener("click", async () => {
      if (diagRunning || mode !== "idle" || preparing) return;
      diagRunning = true;
      const test = btn.dataset.test;
      const li = document.createElement("li");
      li.textContent = test + "：鳴らしています…";
      diagList.appendChild(li);
      let result;
      try {
        if (test === "A") result = await diagWebAudio({ latencyHint: settings.outputMode }, false);
        else if (test === "B") result = await diagWebAudio({ latencyHint: settings.outputMode, sampleRate: 44100 }, false);
        else if (test === "C") result = await diagWebAudio({ latencyHint: settings.outputMode }, true);
        else result = await diagFile();
      } catch (e) {
        result = "エラー（" + e.message + "）";
      }
      li.textContent = test + "：" + result;
      diagRunning = false;
    });
  }
  $("diag-copy").addEventListener("click", async () => {
    const lines = Array.from(diagList.children).map((li) => li.textContent);
    const text = ["端末：" + navigator.userAgent, "音の出し方：" + OUTPUT_MODES[settings.outputMode]].concat(lines).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setStatus("診断の結果をコピーしました");
    } catch (_) {
      setStatus("コピーできませんでした。結果の画面を写真に撮って送ってください", true);
    }
  });

  // ===== ⑩ WAV 書き出し =====
  async function exportWav() {
    if (mode !== "idle") return;
    const list = tracks.filter((t) => t.enabled && t.data && t.data.length > 0);
    if (list.length === 0) {
      setStatus("「再生する」が ON で録音のあるトラックがありません", true);
      return;
    }
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) {
      setStatus("このブラウザは書き出し（OfflineAudioContext）に対応していません", true);
      return;
    }
    setMode("exporting");
    setStatus("書き出し中…");
    try {
      const sr = list[0].sampleRate;
      let length = 0;
      for (const t of list) length = Math.max(length, t.data.length / t.sampleRate - offsetSec(t));
      if (length <= 0) throw new Error("補正が大きすぎて、書き出す音がありません");
      const off = new OAC(2, Math.ceil(length * sr), sr);
      const mix = off.createGain();
      mix.gain.value = settings.masterVol;
      mix.connect(off.destination);
      for (const t of list) {
        const b = off.createBuffer(1, t.data.length, t.sampleRate);
        b.copyToChannel(t.data, 0);
        const src = off.createBufferSource();
        src.buffer = b;
        const g = off.createGain();
        g.gain.value = t.volume;
        src.connect(g);
        g.connect(mix);
        const o = offsetSec(t);
        if (o >= 0) {
          if (o >= t.data.length / t.sampleRate) continue;
          src.start(0, o);
        } else {
          src.start(-o, 0);
        }
      }
      const rendered = await off.startRendering();
      const blob = encodeWav(rendered);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "mtr-mix-" + stamp() + ".wav";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      setStatus("WAV を書き出しました（" + length.toFixed(1) + " 秒）");
    } catch (e) {
      setStatus("書き出せませんでした：" + e.message, true);
    } finally {
      setMode("idle");
    }
  }
  el.exportBtn.addEventListener("click", exportWav);

  // 16bit・ステレオの WAV を組み立てる
  function encodeWav(buffer) {
    const ch = 2;
    const sr = buffer.sampleRate;
    const n = buffer.length;
    const L = buffer.getChannelData(0);
    const R = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : L;
    const dataSize = n * ch * 2;
    const ab = new ArrayBuffer(44 + dataSize);
    const v = new DataView(ab);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, "RIFF");
    v.setUint32(4, 36 + dataSize, true);
    str(8, "WAVE");
    str(12, "fmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); // PCM
    v.setUint16(22, ch, true);
    v.setUint32(24, sr, true);
    v.setUint32(28, sr * ch * 2, true);
    v.setUint16(32, ch * 2, true);
    v.setUint16(34, 16, true);
    str(36, "data");
    v.setUint32(40, dataSize, true);
    let p = 44;
    for (let i = 0; i < n; i++) {
      const l = clamp(L[i], -1, 1);
      const r = clamp(R[i], -1, 1);
      v.setInt16(p, l < 0 ? l * 0x8000 : l * 0x7fff, true);
      v.setInt16(p + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
      p += 4;
    }
    return new Blob([ab], { type: "audio/wav" });
  }

  // ファイル名用の日時（日本時間）
  function stamp() {
    const parts = new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo",
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    }).formatToParts(new Date());
    const get = (type) => (parts.find((p) => p.type === type) || {}).value || "00";
    return get("year") + get("month") + get("day") + "-" + get("hour") + get("minute") + get("second");
  }

  // ===== 起動：保存してあるものを読み込む =====
  async function loadAll() {
    try {
      const saved = await dbGetAll("tracks");
      for (const s of saved || []) {
        const t = tracks[s && s.id];
        if (!t) continue;
        if (typeof s.enabled === "boolean") t.enabled = s.enabled;
        if (isNum(s.volume)) t.volume = clamp(s.volume, 0, 1);
        if (isNum(s.fine)) t.fine = clamp(Math.round(s.fine), -100, 100);
      }
      const audio = await dbGetAll("audio");
      for (const a of audio || []) {
        const t = tracks[a && a.id];
        if (!t || !(a.data instanceof Float32Array) || !isNum(a.sampleRate) || a.sampleRate < 3000) continue;
        t.data = a.data;
        t.sampleRate = a.sampleRate;
      }
      const memo = await dbGet("kv", "memo");
      if (memo && typeof memo.value === "string") el.memo.value = memo.value;
      const atts = await dbGetAll("attachments");
      for (const item of atts || []) {
        if (item && item.blob instanceof Blob) renderAttachment({ ...item, name: String(item.name || "添付") });
      }
    } catch (e) {
      setStatus("保存データを読み込めませんでした（このブラウザでは保存が使えないかもしれません）：" + e.message, true);
    }
    for (const t of tracks) renderTrackUI(t);
    updateAttachEmpty();
    updateTimeline();
    setMode("idle");
    drawAll();
  }

  renderSettingsUI();
  showLatencyInfo();
  const narrow = window.matchMedia("(max-width: 700px)");
  if (narrow.matches) $("metro-panel").open = false;

  // スマホで別のアプリに切り替える・画面を消すと音が止められるので、その前に止める（録音中ならそこまでを保存）
  document.addEventListener("visibilitychange", async () => {
    if (!document.hidden || (mode !== "playing" && mode !== "recording")) return;
    await stopTransport();
    setStatus("画面を離れたので止めました。" + el.status.textContent);
  });
  // 録音中にページを閉じよう・再読み込みしようとしたら確認を出す
  window.addEventListener("beforeunload", (e) => {
    if (mode !== "recording") return;
    e.preventDefault();
    e.returnValue = "";
  });
  // メモの入力中は、キーボードと重ならないよう下の再生バーを隠す（スマホのとき）
  el.memo.addEventListener("focus", () => document.body.classList.add("typing"));
  el.memo.addEventListener("blur", () => document.body.classList.remove("typing"));
  if (location.protocol === "file:") {
    setStatus("ファイルを直接開いているため、マイクや保存が動かないことがあります。README の手順で http://localhost から開いてください", true);
  }
  loadAll();

  // ホーム画面に追加したとき、電波がなくても開けるように Service Worker を登録する
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // 登録できなくても、ふつうに使える
    });
  }
}
