import { describe, expect, it } from "vitest";
import { FADE_SECONDS, START_VOLUME, fadeVolume } from "../src/client/alarm";
import { SOUND_PRESETS, isSoundChoice, makePresetWav } from "../src/client/sounds";

describe("fadeVolume（だんだん大きくする音量）", () => {
  it("鳴らし始めは小さい音", () => {
    expect(fadeVolume(0)).toBeCloseTo(START_VOLUME);
  });

  it("時間とともに大きくなる", () => {
    const steps = [0, 3, 6, 9, 12, 15].map((s) => fadeVolume(s * 1000));
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]);
  });

  it("FADE_SECONDS で 100% になり、そのあとも 100% のまま", () => {
    expect(fadeVolume(FADE_SECONDS * 1000)).toBeCloseTo(1);
    expect(fadeVolume(FADE_SECONDS * 1000 * 5)).toBe(1);
  });

  it("マイナスの経過でも鳴らし始めの音量", () => {
    expect(fadeVolume(-1000)).toBeCloseTo(START_VOLUME);
  });
});

describe.each(SOUND_PRESETS.map((p) => [p.id, p.label, p.seconds] as const))("makePresetWav（標準の音：%s）", (id, _label, seconds) => {
  const wav = makePresetWav(id);
  const view = new DataView(wav.buffer);
  const sample = (index: number) => view.getInt16(44 + index * 2, true);

  it("16bit モノラルの WAV で、長さが決めたとおり", () => {
    const text = (offset: number) => String.fromCharCode(...wav.slice(offset, offset + 4));
    expect(text(0)).toBe("RIFF");
    expect(text(8)).toBe("WAVE");
    expect(view.getUint16(22, true)).toBe(1);
    const sampleRate = view.getUint32(24, true);
    const dataSize = Math.round(sampleRate * seconds) * 2;
    expect(view.getUint32(40, true)).toBe(dataSize);
    expect(wav.length).toBe(44 + dataSize);
  });

  it("音が入っていて、割れていない", () => {
    let max = 0;
    for (let i = 44; i < wav.length; i += 2) max = Math.max(max, Math.abs(view.getInt16(i, true)));
    expect(max).toBeGreaterThan(10000);
    expect(max).toBeLessThan(32767);
  });

  it("最初と最後は無音に近い（繰り返したときのつなぎ目でプツッと鳴らない）", () => {
    const count = (wav.length - 44) / 2;
    expect(Math.abs(sample(0))).toBeLessThan(500);
    expect(Math.abs(sample(count - 1))).toBeLessThan(500);
  });
});

describe("isSoundChoice（保存した音の選択の確認）", () => {
  it("標準の音と custom だけを受け付ける", () => {
    expect(isSoundChoice("chime")).toBe(true);
    expect(isSoundChoice("custom")).toBe(true);
    expect(isSoundChoice("toString")).toBe(false);
    expect(isSoundChoice(null)).toBe(false);
  });
});
