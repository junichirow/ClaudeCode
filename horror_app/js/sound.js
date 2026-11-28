// 音の再生。assets/sounds/ にファイルがあればそれを鳴らし、無ければ Web Audio で合成した仮の音を鳴らす
const Sound = (() => {
  const MUTE_KEY = "kokuhaku-muted";
  const OLD_MUTE_KEY = "hatsukoi-muted"; // タイトルが「初恋」だったころの設定
  let muted = false;
  // 保存できない環境（ブラウザの設定で止めている など）でも、ゲームは止めずに動かす
  try {
    if (localStorage.getItem(MUTE_KEY) === null && localStorage.getItem(OLD_MUTE_KEY) !== null) {
      localStorage.setItem(MUTE_KEY, localStorage.getItem(OLD_MUTE_KEY));
    }
    localStorage.removeItem(OLD_MUTE_KEY);
    muted = localStorage.getItem(MUTE_KEY) === "1";
  } catch (e) { /* 何もしない */ }
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let unlocked = false;
  const els = {};    // 名前 → <audio>
  const failed = {}; // ファイルが無かった音
  const loops = {};  // 鳴っているループ → { stop() }

  function init() {
    for (const [name, info] of Object.entries(ASSET_LIST.sounds)) {
      const a = new Audio();
      a.preload = "auto";
      a.addEventListener("error", () => { failed[name] = true; });
      a.src = "assets/sounds/" + info.file;
      els[name] = a;
    }
  }

  // ブラウザは最初のタップまで音を出せないので、タップのたびに呼んで音を有効にする
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.9;
        master.connect(ctx.destination);
      }
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
    if (!unlocked) {
      unlocked = true;
      // iOS は一度タップの中で鳴らした <audio> しか後から鳴らせないので、無音で一度だけ鳴らしておく
      for (const a of Object.values(els)) {
        if (a.error) continue;
        a._unlocking = true;
        a.muted = true;
        const p = a.play();
        if (p) {
          p.then(() => {
            if (a._unlocking) { a.pause(); a.currentTime = 0; }
            a.muted = muted;
          }).catch(() => { a.muted = muted; });
        }
      }
    }
  }

  function usable(name) {
    const a = els[name];
    return a && !failed[name] && !a.error;
  }

  function play(name) {
    if (muted) return;
    if (usable(name)) {
      const a = els[name];
      a._unlocking = false;
      a.loop = false;
      a.muted = false;
      a.volume = 1;
      try { a.currentTime = 0; } catch (e) { /* 読み込み前 */ }
      a.play().catch(() => {
        if (a.error) { failed[name] = true; synth(name); }
      });
    } else {
      synth(name);
    }
  }

  // くり返し鳴らす。fadeIn（秒）を指定すると小さい音からだんだん大きくなる
  function loop(name, opt = {}) {
    stop(name);
    if (usable(name)) {
      const a = els[name];
      a._unlocking = false;
      a.loop = true;
      a.muted = muted;
      let timer = null;
      if (opt.fadeIn) {
        a.volume = 0.1;
        const start = performance.now();
        timer = setInterval(() => {
          const t = (performance.now() - start) / 1000 / opt.fadeIn;
          a.volume = Math.min(1, 0.1 + 0.9 * t);
          if (t >= 1) clearInterval(timer);
        }, 100);
      } else {
        a.volume = 1;
      }
      try { a.currentTime = 0; } catch (e) { /* 読み込み前 */ }
      const entry = { stop() { clearInterval(timer); a.pause(); a.loop = false; } };
      loops[name] = entry;
      a.play().catch(() => {
        if (a.error && loops[name] === entry) {
          failed[name] = true;
          clearInterval(timer);
          loops[name] = synthLoop(name, opt);
        }
      });
    } else {
      loops[name] = synthLoop(name, opt);
    }
  }

  function stop(name) {
    if (loops[name]) { loops[name].stop(); delete loops[name]; }
  }

  function stopAll() {
    for (const name of Object.keys(loops)) stop(name);
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); } catch (e) { /* 保存できない環境では何もしない */ }
    if (master) master.gain.value = m ? 0 : 0.9;
    for (const a of Object.values(els)) a.muted = m;
  }

  // ---------------- 仮の音（合成） ----------------
  function noise() {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    return src;
  }

  function tone(dest, { f, f2, dur, type = "sine", vol = 0.3, at = 0 }) {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function hiss(dest, { dur, vol = 0.3, freq = 1000, type = "lowpass", q = 1, at = 0 }) {
    const t = ctx.currentTime + at;
    const src = noise();
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = freq;
    fl.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl).connect(g).connect(dest);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  const SYNTH = {
    door_slam(d) {
      hiss(d, { dur: 0.6, vol: 1.2, freq: 900 });
      tone(d, { f: 70, f2: 30, dur: 0.6, vol: 1.0 });
    },
    stall_bang(d) {
      hiss(d, { dur: 0.4, vol: 1.3, freq: 1800 });
      tone(d, { f: 110, f2: 40, dur: 0.45, type: "square", vol: 0.5 });
    },
    noise(d) {
      // ガサガサとした大音量のノイズ（約 3.5 秒）
      const t = ctx.currentTime;
      const src = noise();
      const fl = ctx.createBiquadFilter();
      fl.type = "bandpass";
      fl.frequency.value = 1800;
      fl.Q.value = 0.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      for (let i = 0; i < 3.5; i += 0.04) g.gain.setValueAtTime(0.4 + Math.random() * 0.8, t + i);
      g.gain.setValueAtTime(0.0001, t + 3.5);
      src.connect(fl).connect(g).connect(d);
      src.start(t);
      src.stop(t + 3.6);
    },
    hit(d) {
      tone(d, { f: 60, f2: 25, dur: 1.6, vol: 1.2 });
      hiss(d, { dur: 0.7, vol: 0.9, freq: 500 });
      tone(d, { f: 1900, f2: 1500, dur: 1.2, type: "sawtooth", vol: 0.08 });
    },
    stab(d) {
      hiss(d, { dur: 0.25, vol: 0.9, freq: 300 });
      tone(d, { f: 80, f2: 40, dur: 0.3, vol: 0.8 });
    },
    knife(d) {
      tone(d, { f: 2600, f2: 1900, dur: 0.9, vol: 0.25 });
      tone(d, { f: 3400, dur: 0.6, type: "triangle", vol: 0.12 });
      tone(d, { f: 55, f2: 30, dur: 1.4, vol: 0.9, at: 0.05 });
    },
    pickup(d) {
      tone(d, { f: 880, dur: 0.15, vol: 0.2 });
      tone(d, { f: 1320, dur: 0.3, vol: 0.2, at: 0.1 });
    },
    unlock(d) {
      hiss(d, { dur: 0.04, vol: 0.7, freq: 3000, type: "highpass" });
      hiss(d, { dur: 0.05, vol: 0.8, freq: 2200, type: "highpass", at: 0.16 });
    },
    locked(d) {
      for (let i = 0; i < 3; i++) hiss(d, { dur: 0.07, vol: 0.5, freq: 1200, at: i * 0.11 });
    },
    door_open(d) {
      tone(d, { f: 220, f2: 130, dur: 0.9, type: "sawtooth", vol: 0.08 });
    },
    select(d) {
      tone(d, { f: 620, dur: 0.05, type: "square", vol: 0.05 });
    },
  };

  function synth(name) {
    if (!ctx || muted || !SYNTH[name]) return;
    SYNTH[name](master);
  }

  function repeating(g, ms, fn) {
    fn();
    const id = setInterval(fn, ms);
    return () => clearInterval(id);
  }

  const SYNTH_LOOP = {
    ambient(g) {
      const t = ctx.currentTime;
      const nodes = [];
      for (const f of [55, 55.6, 82.3]) {
        const o = ctx.createOscillator();
        o.frequency.value = f;
        const og = ctx.createGain();
        og.gain.value = 0.05;
        o.connect(og).connect(g);
        o.start(t);
        nodes.push(o);
      }
      const n = noise();
      const fl = ctx.createBiquadFilter();
      fl.type = "lowpass";
      fl.frequency.value = 250;
      const ng = ctx.createGain();
      ng.gain.value = 0.06;
      n.connect(fl).connect(ng).connect(g);
      n.start(t);
      nodes.push(n);
      return () => nodes.forEach((x) => x.stop());
    },
    footsteps(g) {
      return repeating(g, 680, () => {
        tone(g, { f: 90, f2: 45, dur: 0.18, vol: 0.9 });
        hiss(g, { dur: 0.09, vol: 0.4, freq: 600 });
      });
    },
    heartbeat(g) {
      return repeating(g, 950, () => {
        tone(g, { f: 55, f2: 40, dur: 0.15, vol: 0.8 });
        tone(g, { f: 50, f2: 38, dur: 0.15, vol: 0.6, at: 0.24 });
      });
    },
    phone(g) {
      return repeating(g, 1800, () => {
        tone(g, { f: 140, dur: 0.35, type: "square", vol: 0.12 });
        tone(g, { f: 140, dur: 0.35, type: "square", vol: 0.12, at: 0.5 });
      });
    },
  };

  function synthLoop(name, opt) {
    if (!ctx || !SYNTH_LOOP[name]) return { stop() {} };
    const g = ctx.createGain();
    const t = ctx.currentTime;
    if (opt.fadeIn) {
      g.gain.setValueAtTime(0.1, t);
      g.gain.linearRampToValueAtTime(1, t + opt.fadeIn);
    }
    g.connect(master);
    const end = SYNTH_LOOP[name](g);
    return {
      stop() {
        end();
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        setTimeout(() => g.disconnect(), 400);
      },
    };
  }

  return {
    init, unlock, play, loop, stop, stopAll, setMuted,
    get muted() { return muted; },
  };
})();
