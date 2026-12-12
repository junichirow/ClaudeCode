// Screen Wake Lock API で、寝ている間に画面がスリープしないようにする。
// 別のアプリに切り替えるとブラウザが自動で解除するので、戻ってきたとき・タップしたときにかけ直す。
// （setlist_app/static/keep-awake.js と同じ考え方）

export type WakeLockStatus = "off" | "on" | "unsupported" | "failed";

export class ScreenKeeper {
  private lock: WakeLockSentinel | null = null;
  private wanted = false;
  private onChange: (status: WakeLockStatus) => void;

  constructor(onChange: (status: WakeLockStatus) => void) {
    this.onChange = onChange;
    document.addEventListener("visibilitychange", this.retry);
    document.addEventListener("click", this.retry);
  }

  static supported(): boolean {
    return typeof navigator !== "undefined" && "wakeLock" in navigator;
  }

  /** 画面のスリープを止める。タップの処理の中で呼ぶ */
  enable(): void {
    this.wanted = true;
    if (!ScreenKeeper.supported()) {
      this.onChange("unsupported");
      return;
    }
    this.request();
  }

  disable(): void {
    this.wanted = false;
    this.lock?.release().catch(() => {});
    this.lock = null;
    this.onChange("off");
  }

  dispose(): void {
    document.removeEventListener("visibilitychange", this.retry);
    document.removeEventListener("click", this.retry);
    this.disable();
  }

  private retry = () => {
    if (this.wanted && !this.lock && !document.hidden && ScreenKeeper.supported()) this.request();
  };

  private request(): void {
    if (this.lock || document.hidden) return;
    navigator.wakeLock
      .request("screen")
      .then((lock) => {
        if (!this.wanted) {
          lock.release().catch(() => {});
          return;
        }
        this.lock = lock;
        this.onChange("on");
        lock.addEventListener("release", () => {
          this.lock = null;
          if (this.wanted) this.onChange("failed");
        });
      })
      .catch(() => this.onChange("failed"));
  }
}
