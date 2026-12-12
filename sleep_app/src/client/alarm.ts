// アラームの音。
// - 好きな音が登録されていれば <audio loop> で繰り返し流す
// - 無ければ Web Audio API で「ピピピッ」を合成して 1 秒ごとに鳴らす
// ブラウザは「タップしていないのに音を出す」ことを止めるので、
// 「おやすみ」を押したときに unlock() を呼んで、先に再生の許可を取っておく。

export class AlarmPlayer {
  private context: AudioContext | null = null;
  private audio: HTMLAudioElement | null = null;
  private customUrl: string | null = null;
  private beepTimer: ReturnType<typeof setInterval> | null = null;
  private vibrateTimer: ReturnType<typeof setInterval> | null = null;
  private playing = false;

  /** 好きな音を設定する（null で標準の音に戻す） */
  setCustomSound(blob: Blob | null): void {
    this.stop();
    if (this.customUrl) URL.revokeObjectURL(this.customUrl);
    this.customUrl = blob ? URL.createObjectURL(blob) : null;
    this.audio = null;
    if (this.customUrl) {
      this.audio = new Audio(this.customUrl);
      this.audio.loop = true;
      this.audio.preload = "auto";
    }
  }

  get hasCustomSound(): boolean {
    return this.customUrl !== null;
  }

  /**
   * 再生の許可を取る。必ずボタンを押したときの処理の中で（await より前に）呼ぶ。
   * 無音で一瞬だけ再生して止めておくと、後から音を出せるようになる。
   */
  unlock(): void {
    const context = this.getContext();
    if (context && context.state !== "running") context.resume().catch(() => {});
    if (context) {
      // 音量 0 の短い音を 1 回鳴らしておく
      const gain = context.createGain();
      gain.gain.value = 0;
      const osc = context.createOscillator();
      osc.connect(gain).connect(context.destination);
      osc.start();
      osc.stop(context.currentTime + 0.05);
    }
    if (this.audio && !this.playing) {
      const audio = this.audio;
      audio.muted = true;
      audio
        .play()
        .then(() => {
          if (!this.playing) audio.pause();
          audio.muted = false;
          audio.currentTime = 0;
        })
        .catch(() => {
          audio.muted = false;
        });
    }
  }

  /** 鳴らし始める（止めるまで繰り返す） */
  start(): void {
    if (this.playing) return;
    this.playing = true;
    if (this.audio) {
      const audio = this.audio;
      audio.muted = false;
      audio.volume = 1;
      audio.currentTime = 0;
      // 登録した音が再生できなかったら標準の音にする
      audio.play().catch(() => {
        if (this.playing) this.startBeeps();
      });
    } else {
      this.startBeeps();
    }
    // Android ならふるえもする（対応していなければ何もしない）
    if ("vibrate" in navigator) {
      navigator.vibrate([400, 200, 400]);
      this.vibrateTimer = setInterval(() => navigator.vibrate([400, 200, 400]), 2000);
    }
  }

  stop(): void {
    this.playing = false;
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
    }
    if (this.beepTimer) clearInterval(this.beepTimer);
    if (this.vibrateTimer) clearInterval(this.vibrateTimer);
    this.beepTimer = null;
    this.vibrateTimer = null;
    if ("vibrate" in navigator) navigator.vibrate(0);
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  private getContext(): AudioContext | null {
    if (this.context) return this.context;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.context = new Ctor();
    return this.context;
  }

  private startBeeps(): void {
    const context = this.getContext();
    if (!context) return;
    context.resume().catch(() => {});
    const beepSet = () => {
      // 1 秒ごとに「ピピピッ」（880Hz を 3 回）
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
        osc.connect(gain).connect(context.destination);
        osc.start(start);
        osc.stop(start + 0.13);
      }
    };
    beepSet();
    this.beepTimer = setInterval(beepSet, 1000);
  }
}
