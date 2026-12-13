import { describe, expect, it } from "vitest";
import { FADE_SECONDS, START_VOLUME, fadeVolume } from "../src/client/alarm";
import { makeBeepWav } from "../src/client/beepWav";

describe("fadeVolume（だんだん大きくする音量）", () => {
  it("鳴らし始めは小さい音", () => {
    expect(fadeVolume(0)).toBeCloseTo(START_VOLUME);
  });

  it("時間とともに大きくなる", () => {
    const steps = [0, 10, 20, 30, 40, 50, 60].map((s) => fadeVolume(s * 1000));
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

describe("makeBeepWav（標準の音）", () => {
  it("1 秒ぶんの 16bit モノラルの WAV", () => {
    const wav = makeBeepWav();
    const view = new DataView(wav.buffer);
    const text = (offset: number) => String.fromCharCode(...wav.slice(offset, offset + 4));
    expect(text(0)).toBe("RIFF");
    expect(text(8)).toBe("WAVE");
    expect(view.getUint16(22, true)).toBe(1);
    const sampleRate = view.getUint32(24, true);
    expect(view.getUint32(40, true)).toBe(sampleRate * 2);
    expect(wav.length).toBe(44 + sampleRate * 2);
  });

  it("音が入っていて、割れていない", () => {
    const wav = makeBeepWav();
    const view = new DataView(wav.buffer);
    let max = 0;
    for (let i = 44; i < wav.length; i += 2) max = Math.max(max, Math.abs(view.getInt16(i, true)));
    expect(max).toBeGreaterThan(10000);
    expect(max).toBeLessThan(32767);
  });
});
