// ============================================================
// 音
// ============================================================
// assets/sounds/ にファイルがあればそれを鳴らし、無ければ Web Audio で合成した仮の音を鳴らす（音楽は data/music.js の曲）。
// ファイルは Web Audio で読み込むので、同じ音が重なっても遅れずに鳴る。
// ブラウザは最初のタップまで音を出せないので、タイトル画面のタップで unlock() を呼ぶ。

const Sound = (() => {
  const MUTE_KEY = "kumakuma-muted";
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch (e) { /* 保存できない環境でも止めない */ }

  let ctx = null, master = null, noiseBuf = null;
  const raw = {};      // 読み込んだが、まだ音にしていないデータ
  const buffers = {};  // 鳴らせる音
  const lastPlay = {}; // 同じ音を短い間に何度も鳴らさないため
  let musicName = null, musicNode = null, musicGain = null;

  // ファイルを先に読んでおく（index.html を直接開いたときは読めないので、仮の音になる）
  function preload() {
    for (const [name, info] of Object.entries(ASSET_LIST.sounds)) {
      fetch("assets/sounds/" + info.file)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => { if (ab) { raw[name] = ab; decode(); } })
        .catch(() => {});
    }
  }

  function decode() {
    if (!ctx) return;
    for (const name of Object.keys(raw)) {
      const ab = raw[name];
      delete raw[name];
      ctx.decodeAudioData(ab).then((b) => {
        buffers[name] = b;
        if (name === musicName && !musicNode) { stopMusic(); music(name); } // 合成の曲からファイルに切り替える
      }).catch(() => {});
    }
  }

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      decode();
      if (musicName) { const name = musicName; musicName = null; music(name); } // タップ前に決まっていた曲を流す
    }
    if (ctx.state === "suspended") ctx.resume();
  }

  // ---------- 仮の音（合成） ----------
  function env(gain, t, peak, len) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  }
  function tone(type, f0, f1, len, peak, delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + len);
    env(g, t, peak, len);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + len + 0.02);
  }
  function noise(len, peak, freq0, freq1, q = 1) {
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = q;
    f.frequency.setValueAtTime(freq0, t);
    f.frequency.exponentialRampToValueAtTime(freq1, t + len);
    const g = ctx.createGain();
    env(g, t, peak, len);
    s.connect(f).connect(g).connect(master);
    s.start(t);
    s.stop(t + len + 0.02);
  }

  const SYNTH = {
    swing: () => noise(0.13, 0.25, 2400, 700, 0.8),
    hit: () => { tone("square", 200, 60, 0.08, 0.12); noise(0.05, 0.18, 1500, 600); },
    hurt: () => { tone("sawtooth", 320, 90, 0.25, 0.16); noise(0.12, 0.15, 800, 300); },
    sleep: () => { tone("sine", 700, 690, 0.25, 0.08); tone("sine", 525, 520, 0.4, 0.07, 0.12); },
    wolf_attack: () => noise(0.08, 0.1, 500, 1400, 2),
    thrust: () => noise(0.1, 0.25, 900, 3000, 1.5),
    shoot: () => { tone("square", 900, 300, 0.07, 0.06); noise(0.04, 0.08, 3000, 1500); },
    special: () => { tone("triangle", 520, 1040, 0.25, 0.12); tone("sine", 1040, 1560, 0.3, 0.08, 0.08); },
    drop: () => { tone("sine", 660, 990, 0.12, 0.08); tone("sine", 990, 1320, 0.15, 0.06, 0.08); },
    pickup: () => { tone("square", 523, 523, 0.07, 0.07); tone("square", 784, 784, 0.12, 0.07, 0.07); },
    exp: () => tone("sine", 1200, 1600, 0.05, 0.05),
    levelup: () => { [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, f, 0.18, 0.12, i * 0.08)); },
    shark: () => { noise(0.06, 0.15, 600, 200, 2); tone("square", 150, 80, 0.06, 0.08); },
    barrier: () => { tone("sine", 300, 900, 0.3, 0.12); tone("sine", 450, 1350, 0.3, 0.06); },
    purify: () => { [784, 988, 1175, 1568].forEach((f, i) => tone("sine", f, f * 1.01, 0.6, 0.08, i * 0.06)); noise(0.6, 0.12, 4000, 800, 0.5); },
    feather: () => noise(0.12, 0.12, 3000, 6000, 1),
    owl: () => { tone("sine", 420, 380, 0.25, 0.08); tone("sine", 360, 320, 0.35, 0.08, 0.25); },
    boar: () => { tone("sawtooth", 110, 80, 0.4, 0.1); noise(0.3, 0.1, 300, 200); },
    bubble: () => { tone("sine", 300, 700, 0.1, 0.1); tone("sine", 400, 900, 0.1, 0.08, 0.08); },
    mound: () => noise(0.4, 0.12, 400, 900, 1),
    chest: () => { [659, 784, 988, 1319].forEach((f, i) => tone("square", f, f, 0.12, 0.06, i * 0.07)); },
    gate: () => { tone("square", 90, 60, 0.3, 0.12); noise(0.25, 0.15, 500, 200); },
    clear: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone("triangle", f, f, 0.22, 0.12, i * 0.12)); },
    boss_wind: () => noise(0.5, 0.12, 300, 900, 1),
    roar: () => { tone("sawtooth", 140, 70, 0.9, 0.18); noise(0.9, 0.18, 500, 150, 0.7); },
    slam: () => { tone("sine", 90, 40, 0.5, 0.3); noise(0.4, 0.25, 400, 100, 0.6); },
    icicle: () => { tone("triangle", 2200, 1200, 0.1, 0.06); noise(0.08, 0.1, 5000, 3000, 2); },
    spring: () => { [523, 659, 784, 988, 1047, 1319].forEach((f, i) => tone("sine", f, f, 0.6, 0.08, i * 0.15)); },
    click: () => tone("sine", 880, 880, 0.06, 0.1),
    gameover: () => { tone("triangle", 330, 320, 0.4, 0.15); tone("triangle", 262, 255, 0.5, 0.15, 0.35); tone("triangle", 196, 190, 0.9, 0.15, 0.75); },
  };

  // 効果音を鳴らす
  function play(name) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    if (lastPlay[name] && now - lastPlay[name] < 0.04) return; // 同じ音の鳴らしすぎを防ぐ
    lastPlay[name] = now;
    const info = ASSET_LIST.sounds[name] || {};
    if (buffers[name]) {
      const s = ctx.createBufferSource();
      s.buffer = buffers[name];
      const g = ctx.createGain();
      g.gain.value = info.volume ?? 1;
      s.connect(g).connect(master);
      s.start();
    } else if (SYNTH[name]) {
      SYNTH[name]();
    }
  }

  // ---------- 音楽 ----------
  // ファイルがあればそれをくり返し流し、無ければ data/music.js の曲を合成して流す。
  // 合成の曲は、少し先（LOOKAHEAD 秒）までの音符を AudioContext の時計で予約していく（タイマーの遅れでリズムがずれない）。
  const LOOKAHEAD = 0.3;
  const parsed = {}; // 曲ごとに、音符の文字を読んだ結果
  let seq = null;    // 流している合成の曲

  function noteFreq(name) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
    if (!m) return 0;
    const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
    const midi = base + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) + 1) * 12;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // "A4 - C5 ." → [{ freqs: [440], len: 2 }, null, { freqs: [523], len: 1 }, null]（null はのばし・休み）
  function parseNotes(notes) {
    const tokens = (Array.isArray(notes) ? notes.join(" ") : String(notes)).trim().split(/\s+/);
    const out = tokens.map(() => null);
    for (let i = 0; i < tokens.length; i++) {
      const tk = tokens[i];
      if (tk === "-" || tk === ".") continue;
      let len = 1;
      while (tokens[(i + len) % tokens.length] === "-" && len < tokens.length) len++;
      const freqs = tk === "x" ? [] : tk.split("+").map(noteFreq).filter((f) => f > 0);
      if (tk === "x" || freqs.length) out[i] = { freqs, len };
    }
    return out;
  }

  function songParts(name) {
    if (!parsed[name]) parsed[name] = SYNTH_MUSIC[name].parts.map((p) => ({ p, steps: parseNotes(p.notes) }));
    return parsed[name];
  }

  // 打楽器
  function drum(type, vol, t, out) {
    if (type === "kick") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + 0.2);
      return;
    }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    const len = type === "snare" ? 0.12 : 0.04;
    s.buffer = noiseBuf;
    f.type = type === "snare" ? "bandpass" : "highpass";
    f.frequency.value = type === "snare" ? 1800 : 7000;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(out);
    s.start(t); s.stop(t + len + 0.02);
  }

  // 音符 1 つ
  function voice(p, freqs, t, dur, out) {
    const v = (p.volume ?? 0.1) / Math.sqrt(freqs.length); // 和音は 1 音ずつ小さく
    const atk = p.attack ?? 0.02, rel = p.release ?? 0.2;
    const end = t + Math.max(dur, atk + 0.01);
    for (const f of freqs) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = p.wave;
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + atk);
      if (p.bell) {
        g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
      } else {
        g.gain.setValueAtTime(v, end);
        g.gain.linearRampToValueAtTime(0, end + rel);
      }
      let node = o;
      if (p.filter) {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = p.filter;
        node = node.connect(lp);
      }
      node.connect(g).connect(out);
      o.start(t); o.stop(end + rel + 0.05);
    }
  }

  function tick() {
    if (!seq) return;
    const stepLen = 60 / seq.song.bpm / 2; // 8 分音符 1 つの秒数
    if (seq.next < ctx.currentTime - 0.2) seq.next = ctx.currentTime + 0.05; // 大きく遅れた（画面を隠していた）ときは今から続ける
    while (seq.next < ctx.currentTime + LOOKAHEAD) {
      if (!muted) {
        for (const { p, steps } of seq.parts) {
          const n = steps[seq.step % steps.length];
          if (!n) continue;
          if (p.wave === "kick" || p.wave === "snare" || p.wave === "hat") drum(p.wave, p.volume ?? 0.2, seq.next, seq.gain);
          else voice(p, n.freqs, seq.next, n.len * stepLen, seq.gain);
        }
      }
      seq.next += stepLen;
      seq.step++;
    }
  }

  function startSynthMusic(name) {
    const song = SYNTH_MUSIC[name];
    const gain = ctx.createGain();
    gain.gain.value = song.volume ?? 0.8;
    gain.connect(master);
    seq = { song, parts: songParts(name), step: 0, next: ctx.currentTime + 0.1, gain, timer: setInterval(tick, 50) };
    tick();
  }

  function music(name) {
    if (musicName === name && (musicNode || seq)) return;
    stopMusic();
    musicName = name;
    if (!ctx || !name) return; // 最初のタップの前：unlock() から始まる
    if (buffers[name]) {
      const info = ASSET_LIST.sounds[name] || {};
      musicNode = ctx.createBufferSource();
      musicNode.buffer = buffers[name];
      musicNode.loop = true;
      musicGain = ctx.createGain();
      musicGain.gain.value = info.volume ?? 0.5;
      musicNode.connect(musicGain).connect(master);
      musicNode.start();
    } else if (window.SYNTH_MUSIC && Object.prototype.hasOwnProperty.call(SYNTH_MUSIC, name)) {
      startSynthMusic(name); // ファイルの読み込みが後で終わったら、decode() からファイルに切り替わる
    }
  }
  function stopMusic() {
    if (musicNode) { try { musicNode.stop(); } catch (e) { /* もう止まっている */ } }
    if (seq) {
      clearInterval(seq.timer);
      seq.gain.disconnect(); // 予約ずみの音符もまとめて消える
      seq = null;
    }
    musicNode = null;
    musicName = null;
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); } catch (e) { /* 何もしない */ }
    if (master) master.gain.value = m ? 0 : 1;
  }

  return {
    preload, unlock, play, music, stopMusic,
    isMuted: () => muted,
    toggle() { setMuted(!muted); return muted; },
  };
})();
