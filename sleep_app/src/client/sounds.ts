// 標準のアラーム音（何種類か）を WAV ファイルとしてその場で作る。
// Web Audio で鳴らすより <audio> で流すほうが、Android では「メディアの音」として
// 素直に扱われて鳴りやすいので、音の中身をここで作って <audio loop> で流す。
// どの音も「1 回ぶん」を作り、<audio loop> で繰り返す。つなぎ目でプツッと鳴らないよう、
// 最初と最後は無音にしてある。

const SAMPLE_RATE = 22050;
// 音の出だしと終わりをなめらかにする長さ（秒）。プツッという音を防ぐ
const EDGE = 0.008;

export type PresetId = "pipipi" | "pipipi-fast" | "pipipi-slow" | "chime" | "bell" | "birds" | "marimba";
/** 選んでいる音。"custom" は登録した好きな音 */
export type SoundChoice = PresetId | "custom";

type Preset = {
  id: PresetId;
  label: string;
  /** 1 回ぶんの長さ（秒） */
  seconds: number;
  /** いちばん大きいところの大きさ（0〜1）。四角い波はうるさく聞こえるので小さめ */
  peak: number;
  /** t 秒の音の値（大きさはあとで peak にそろえる） */
  sample: (t: number) => number;
};

export const DEFAULT_PRESET: PresetId = "pipipi";

/** 出だし EDGE 秒で 0→1、終わり EDGE 秒で 1→0 になる係数 */
function edges(local: number, length: number): number {
  if (local < 0 || local >= length) return 0;
  return Math.min(1, local / EDGE, (length - local) / EDGE);
}

/** start 秒に鳴らし始めて、tau 秒ごとに 1/e になって消えていく音の係数（length 秒で切る） */
function decay(t: number, start: number, tau: number, length: number): number {
  const local = t - start;
  if (local < 0 || local >= length) return 0;
  return Math.exp(-local / tau) * edges(local, length);
}

const sine = (frequency: number, t: number) => Math.sin(2 * Math.PI * frequency * t);

/** 電子音（四角い波）を starts 秒から length 秒ずつ鳴らす音を作る */
function beeps(frequency: number, starts: number[], length: number): (t: number) => number {
  return (t) => {
    let value = 0;
    for (const start of starts) {
      const envelope = edges(t - start, length);
      if (envelope > 0) value = (sine(frequency, t) >= 0 ? 1 : -1) * envelope;
    }
    return value;
  };
}

// ピピピッ：880Hz を 3 回
const pipipi = beeps(880, [0, 0.18, 0.36], 0.12);
// ピピピピッ：高い 1320Hz を 4 回、短く速く（目覚まし時計の電子音のような、せかす感じ）
const pipipiFast = beeps(1320, [0, 0.1, 0.2, 0.3], 0.06);
// ピッ・ピッ：低い 660Hz を長めに 2 回、ゆっくり（耳にきつくない）
const pipipiSlow = beeps(660, [0, 0.45], 0.25);

// チャイム：「ピン（ミ）・ポーン（ド）」と余韻
function chime(t: number): number {
  const tone = (frequency: number, start: number, length: number) =>
    decay(t, start, 0.7, length) * (sine(frequency, t) + 0.3 * sine(frequency * 2, t) + 0.1 * sine(frequency * 3, t));
  return tone(659.26, 0, 2.2) + tone(523.25, 0.55, 1.8);
}

// ベル：昔の目覚まし時計の「ジリリリ」。金属っぽい音を 1 秒あたり 24 回たたく
const BELL_RING = 1.4;
function bell(t: number): number {
  if (t >= BELL_RING) return 0;
  const hit = t % (1 / 24);
  const metal = sine(1150, t) + 0.6 * sine(2730, t) + 0.3 * sine(4180, t);
  return metal * Math.exp(-hit / 0.012) * edges(t, BELL_RING);
}

// 小鳥のさえずり：高い音を「チュチュチュ」と上げ下げする
const CHIRPS: { start: number; from: number; to: number; length: number }[] = [
  { start: 0.0, from: 2800, to: 4200, length: 0.07 },
  { start: 0.11, from: 2900, to: 4400, length: 0.07 },
  { start: 0.22, from: 3000, to: 4600, length: 0.08 },
  { start: 0.55, from: 4300, to: 3000, length: 0.16 },
  { start: 1.25, from: 3200, to: 4500, length: 0.06 },
  { start: 1.34, from: 3200, to: 4500, length: 0.06 },
];
function birds(t: number): number {
  let value = 0;
  for (const chirp of CHIRPS) {
    const local = t - chirp.start;
    if (local < 0 || local >= chirp.length) continue;
    // 高さを変えながら鳴らすので、位相は周波数を積分して求める
    const phase = 2 * Math.PI * (chirp.from * local + ((chirp.to - chirp.from) * local * local) / (2 * chirp.length));
    value += Math.sin(phase) * Math.sin((Math.PI * local) / chirp.length);
  }
  return value;
}

// マリンバ：「ド・ミ・ソ・ド、ソ・ミ」をぽろぽろと
const MARIMBA_NOTES: [frequency: number, start: number][] = [
  [523.25, 0],
  [659.26, 0.2],
  [783.99, 0.4],
  [1046.5, 0.6],
  [783.99, 0.9],
  [659.26, 1.1],
];
function marimba(t: number): number {
  let value = 0;
  for (const [frequency, start] of MARIMBA_NOTES) {
    const envelope = decay(t, start, 0.22, 1.2);
    if (envelope > 0) value += envelope * (sine(frequency, t) + 0.2 * sine(frequency * 3.9, t));
  }
  return value;
}

export const SOUND_PRESETS: readonly Preset[] = [
  { id: "pipipi", label: "ピピピッ", seconds: 1, peak: 0.5, sample: pipipi },
  { id: "pipipi-fast", label: "ピピピピッ（高め・速い）", seconds: 0.8, peak: 0.45, sample: pipipiFast },
  { id: "pipipi-slow", label: "ピッ・ピッ（低め・ゆっくり）", seconds: 1.4, peak: 0.5, sample: pipipiSlow },
  { id: "chime", label: "チャイム", seconds: 2.4, peak: 0.85, sample: chime },
  { id: "bell", label: "ベル（ジリリリ）", seconds: 2, peak: 0.7, sample: bell },
  { id: "birds", label: "小鳥のさえずり", seconds: 2.2, peak: 0.85, sample: birds },
  { id: "marimba", label: "マリンバ", seconds: 2.4, peak: 0.85, sample: marimba },
];

export function isPresetId(value: unknown): value is PresetId {
  return SOUND_PRESETS.some((p) => p.id === value);
}

export function isSoundChoice(value: unknown): value is SoundChoice {
  return value === "custom" || isPresetId(value);
}

export function presetLabel(id: PresetId): string {
  return SOUND_PRESETS.find((p) => p.id === id)?.label ?? "";
}

/** 音の 1 回ぶんの WAV（16bit・モノラル）を返す */
export function makePresetWav(id: PresetId): Uint8Array {
  const preset = SOUND_PRESETS.find((p) => p.id === id) ?? SOUND_PRESETS[0];
  const samples = Math.round(SAMPLE_RATE * preset.seconds);
  const values = new Float32Array(samples);
  let max = 0;
  for (let i = 0; i < samples; i++) {
    values[i] = preset.sample(i / SAMPLE_RATE);
    max = Math.max(max, Math.abs(values[i]));
  }
  const scale = max > 0 ? preset.peak / max : 0;

  const dataSize = samples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true); // fmt の大きさ
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // モノラル
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true); // 1 秒あたりのバイト数
  view.setUint16(32, 2, true); // 1 サンプルのバイト数
  view.setUint16(34, 16, true); // 16bit
  writeText(36, "data");
  view.setUint32(40, dataSize, true);
  for (let i = 0; i < samples; i++) {
    view.setInt16(44 + i * 2, Math.round(values[i] * scale * 32767), true);
  }
  return new Uint8Array(buffer);
}
