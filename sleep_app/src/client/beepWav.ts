// 標準のアラーム音「ピピピッ」（1 秒ぶん）を WAV ファイルとして作る。
// Web Audio で鳴らすより <audio> で流すほうが、Android では「メディアの音」として
// 素直に扱われて鳴りやすいので、音の中身をその場で作って <audio loop> で流す。

const SAMPLE_RATE = 22050;
const LENGTH_SEC = 1;
const FREQUENCY = 880;
const AMPLITUDE = 0.5;
// 3 回鳴らす。それぞれの開始（秒）と長さ（秒）
const BEEP_STARTS = [0, 0.18, 0.36];
const BEEP_LENGTH = 0.12;
// 音の出だしと終わりをなめらかにする長さ（秒）。プツッという音を防ぐ
const EDGE = 0.008;

/** 1 秒ぶんの「ピピピッ」の WAV（16bit・モノラル）を返す */
export function makeBeepWav(): Uint8Array {
  const samples = Math.round(SAMPLE_RATE * LENGTH_SEC);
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
    const t = i / SAMPLE_RATE;
    let value = 0;
    for (const start of BEEP_STARTS) {
      const local = t - start;
      if (local < 0 || local >= BEEP_LENGTH) continue;
      const envelope = Math.min(1, local / EDGE, (BEEP_LENGTH - local) / EDGE);
      const square = Math.sin(2 * Math.PI * FREQUENCY * t) >= 0 ? 1 : -1;
      value = square * envelope * AMPLITUDE;
    }
    view.setInt16(44 + i * 2, Math.round(value * 32767), true);
  }
  return new Uint8Array(buffer);
}
