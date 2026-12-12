-- 睡眠アプリのテーブル。Neon の SQL Editor に貼り付けて 1 回だけ実行する。
-- 何度実行しても壊れないように IF NOT EXISTS を付けている。

-- 睡眠の記録。woke_at が空の行は「寝ている途中」
CREATE TABLE IF NOT EXISTS sleep_records (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slept_at    timestamptz NOT NULL,
  woke_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT woke_after_slept CHECK (woke_at IS NULL OR woke_at > slept_at)
);

CREATE INDEX IF NOT EXISTS sleep_records_slept_at_idx ON sleep_records (slept_at DESC);

-- 設定（1 行だけ）。alarm_time は日本時間の 'HH:MM'
CREATE TABLE IF NOT EXISTS settings (
  id              integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  alarm_time      text    NOT NULL DEFAULT '07:00' CHECK (alarm_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  alarm_enabled   boolean NOT NULL DEFAULT true,
  snooze_minutes  integer NOT NULL DEFAULT 10 CHECK (snooze_minutes BETWEEN 1 AND 60)
);

INSERT INTO settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- パスワードの入力ミスの記録（同じ IP から 15 分に 10 回まちがえたら、しばらくログインできなくする）
CREATE TABLE IF NOT EXISTS login_failures (
  ip  text        NOT NULL,
  at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS login_failures_ip_at_idx ON login_failures (ip, at);
