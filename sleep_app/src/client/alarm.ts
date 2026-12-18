// アラームの音。
// - 音は <audio loop> で繰り返し流す。選んだ標準の音（sounds.ts がその場で WAV を作る）か、
//   登録した好きな音を流す。
//   Web Audio（AudioContext）だけで鳴らしていたときはマナーモードで鳴らないことがあったので、
//   Android で「メディアの音」として素直に扱われる <audio> を使う。
//   <audio> が再生できなかったときだけ、予備として Web Audio で「ピピピッ」を合成する
// - 鳴らし始めは小さい音で、FADE_SECONDS かけて 100% まで大きくする
// ブラウザは「タップしていないのに音を出す」ことを止めるので、
// 「おやすみ」を押したときに unlock() を呼んで、先に再生の許可を取っておく。
import { DEFAULT_PRESET, isPresetId, makePresetWav, type PresetId, type SoundChoice } from "./sounds";

/** 鳴らし始めの音量（0〜1） */
export const START_VOLUME = 0.2;
/** 100% になるまでの秒数 */
export const FADE_SECONDS = 15;

/**
 * 鳴らし始めてからの経過（ミリ秒）に対する音量（0〜1）。
 * 耳は音量の「倍率」で大きさを感じるので、一定の割合で増やす（指数のカーブ）。
 */
export function fadeVolume(elapsedMs: number): number {
  const progress = Math.min(1, Math.max(0, elapsedMs / (FADE_SECONDS * 1000)));
  return START_VOLUME * Math.pow(1 / START_VOLUME, progress);
}

export class AlarmPlayer {
  private context: AudioContext | null = null;
  private audio: HTMLAudioElement;
  private presetUrls = new Map<PresetId, string>();
  private customUrl: string | null = null;
  private choice: SoundChoice;
  private beepTimer: ReturnType<typeof setInterval> | null = null;
  private beepGain: GainNode | null = null;
  private fadeTimer: ReturnType<typeof setInterval> | null = null;
  private vibrateTimer: ReturnType<typeof setInterval> | null = null;
  private playing = false;

  constructor(choice: SoundChoice = DEFAULT_PRESET) {
    this.choice = choice;
    this.audio = new Audio(this.currentUrl());
    this.audio.loop = true;
    this.audio.preload = "auto";
  }

  /** 登録した好きな音を設定する（null で消す）。鳴らすのは選んでいる音が "custom" のときだけ */
  setCustomSound(blob: Blob | null): void {
    this.stop();
    if (this.customUrl) URL.revokeObjectURL(this.customUrl);
    this.customUrl = blob ? URL.createObjectURL(blob) : null;
    this.reload();
  }

  /** 鳴らす音を選ぶ。"custom" で好きな音が無ければ標準の音にする */
  setChoice(choice: SoundChoice): void {
    this.stop();
    this.choice = choice;
    this.reload();
  }

  /**
   * 再生の許可を取る。必ずボタンを押したときの処理の中で（await より前に）呼ぶ。
   * 消音で一瞬だけ再生して止めておくと、後から音を出せるようになる。
   */
  unlock(): void {
    const context = this.getContext();
    if (context && context.state !== "running") context.resume().catch(() => {});
    if (this.playing) return;
    const audio = this.audio;
    audio.muted = true;
    audio
      .play()
      .then(() => {
        if (!this.playing) {
          audio.pause();
          audio.currentTime = 0;
        }
        audio.muted = false;
      })
      .catch(() => {
        audio.muted = false;
      });
  }

  /**
   * 鳴らし始める（止めるまで繰り返す）。
   * fade が true なら小さい音から始めてだんだん大きくする（「ためしに鳴らす」は false で最初から 100%）。
   */
  start(fade = true): void {
    if (this.playing) return;
    this.playing = true;
    const startedAt = Date.now();
    const volumeNow = () => (fade ? fadeVolume(Date.now() - startedAt) : 1);

    const audio = this.audio;
    audio.muted = false;
    audio.volume = volumeNow();
    audio.currentTime = 0;
    audio.play().catch(() => {
      // <audio> で再生できなかったら Web Audio で合成した音にする
      if (this.playing) this.startBeeps(volumeNow());
    });

    if (fade) {
      this.fadeTimer = setInterval(() => {
        const volume = volumeNow();
        audio.volume = volume;
        if (this.beepGain && this.context) this.beepGain.gain.setValueAtTime(volume, this.context.currentTime);
        if (volume >= 1 && this.fadeTimer) {
          clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
      }, 250);
    }

    // Android ならふるえもする（対応していなければ何もしない）
    if ("vibrate" in navigator) {
      navigator.vibrate([400, 200, 400]);
      this.vibrateTimer = setInterval(() => navigator.vibrate([400, 200, 400]), 2000);
    }
  }

  stop(): void {
    this.playing = false;
    this.audio.pause();
    this.audio.currentTime = 0;
    if (this.beepTimer) clearInterval(this.beepTimer);
    if (this.fadeTimer) clearInterval(this.fadeTimer);
    if (this.vibrateTimer) clearInterval(this.vibrateTimer);
    this.beepTimer = null;
    this.fadeTimer = null;
    this.vibrateTimer = null;
    this.beepGain?.disconnect();
    this.beepGain = null;
    if ("vibrate" in navigator) navigator.vibrate(0);
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  private currentUrl(): string {
    if (this.choice === "custom" && this.customUrl) return this.customUrl;
    const id = isPresetId(this.choice) ? this.choice : DEFAULT_PRESET;
    let url = this.presetUrls.get(id);
    if (!url) {
      url = URL.createObjectURL(new Blob([makePresetWav(id).buffer as ArrayBuffer], { type: "audio/wav" }));
      this.presetUrls.set(id, url);
    }
    return url;
  }

  /** 音を入れ替える。unlock() で取った再生の許可を失わないよう、<audio> は作り直さず src だけ変える */
  private reload(): void {
    const url = this.currentUrl();
    if (this.audio.src === url) return;
    this.audio.src = url;
    this.audio.load();
  }

  private getContext(): AudioContext | null {
    if (this.context) return this.context;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.context = new Ctor();
    return this.context;
  }

  /** 予備：Web Audio で 1 秒ごとに「ピピピッ」（880Hz を 3 回）。音量は beepGain で変える */
  private startBeeps(volume: number): void {
    const context = this.getContext();
    if (!context) return;
    context.resume().catch(() => {});
    const master = context.createGain();
    master.gain.value = volume;
    master.connect(context.destination);
    this.beepGain = master;
    const beepSet = () => {
      const t0 = context.currentTime + 0.02;
      for (let i = 0; i < 3; i++) {
        const start = t0 + i * 0.18;
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = "square";
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.35, start + 0.01);
        gain.gain.setValueAtTime(0.35, start + 0.1);
        gain.gain.linearRampToValueAtTime(0, start + 0.12);
        osc.connect(gain).connect(master);
        osc.start(start);
        osc.stop(start + 0.13);
      }
    };
    beepSet();
    this.beepTimer = setInterval(beepSet, 1000);
  }
}
