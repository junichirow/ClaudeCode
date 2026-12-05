// ============================================================
// 仮の音楽（assets/sounds/ に bgm_〇〇.mp3 が無いときに流れる合成の曲）
// ============================================================
// MP3 を置けば、そちらが優先して流れます（ここは使われなくなります）。
//
// 曲の書き方
// ・bpm：速さ（1 分間に 4 分音符をいくつ）。1 つの記号が 8 分音符 1 つ分の長さ
// ・volume：曲全体の音量（0〜1）
// ・parts：同時に鳴らすパート。パートごとに notes をくり返す（長さがちがってもよい）
//     wave    音色："sine"（やわらかい）・"triangle"（丸い）・"square"（ピコピコ）・"sawtooth"（ギザギザ）
//             打楽器："kick"（バスドラム）・"snare"（スネア）・"hat"（ハイハット）
//     volume  パートの音量
//     attack  音の立ち上がりの秒数（大きいほどふわっと始まる）
//     release 音の余韻の秒数
//     filter  高い音を削る（数字が小さいほどこもった音。書かなければ削らない）
//     bell    true なら、鐘のように鳴ったあとすぐ小さくなっていく
//     notes   音符。1 行が 1 小節（8 分音符 8 つ）
//             "A4" ＝ ラ（数字はオクターブ。C4 が真ん中のド）、"C#5" "Bb3" ＝ シャープ・フラット
//             "A3+C4+E4" ＝ 和音、"-" ＝ 前の音をのばす、"." ＝ 休み、"x" ＝ 打楽器を鳴らす
// ============================================================

window.SYNTH_MUSIC = {
  // タイトル：月夜の静かな曲（イ短調）
  bgm_title: {
    bpm: 76, volume: 0.8,
    parts: [
      { wave: "triangle", volume: 0.16, attack: 0.02, release: 0.3, notes: [
        "A4 - C5 - E5 - - -", "D5 - C5 - B4 - - -", "C5 - A4 - G4 - E4 -", "A4 - - - - - . .",
        "A4 - C5 - E5 - G5 -", "F5 - - - E5 - D5 -", "C5 - B4 - G4 - B4 -", "A4 - - - - - . .",
      ] },
      { wave: "sine", volume: 0.05, attack: 0.5, release: 0.8, notes: [
        "A3+C4+E4 - - - - - - -", "G3+B3+D4 - - - - - - -", "A3+C4+E4 - - - - - - -", "A3+C4+E4 - - - - - - -",
        "A3+C4+E4 - - - - - - -", "D3+F3+A3 - - - - - - -", "E3+G3+B3 - - - - - - -", "A3+C4+E4 - - - - - - -",
      ] },
      { wave: "triangle", volume: 0.12, attack: 0.02, release: 0.3, notes: [
        "A2 - - - E2 - - -", "G2 - - - D2 - - -", "A2 - - - E2 - - -", "A2 - - - - - - -",
        "A2 - - - E2 - - -", "D2 - - - A2 - - -", "E2 - - - B2 - - -", "A2 - - - - - - -",
      ] },
    ],
  },

  // ステージ 1 夜の森：少し暗い冒険の曲（ニ短調）
  bgm_forest: {
    bpm: 116, volume: 0.8,
    parts: [
      { wave: "square", volume: 0.06, attack: 0.01, release: 0.1, filter: 2000, notes: [
        "D4 - F4 - A4 - D5 -", "C5 - A4 - Bb4 - - -", "G4 - A4 - Bb4 - C5 -", "A4 - - - E4 - - -",
        "D5 - - - C5 - A4 -", "Bb4 - A4 - G4 - F4 -", "E4 - G4 - C5 - E5 -", "C#5 - - - A4 - . .",
      ] },
      { wave: "sine", volume: 0.045, attack: 0.15, release: 0.4, notes: [
        "D3+F3+A3 - - - - - - -", "Bb2+D3+F3 - - - - - - -", "C3+E3+G3 - - - - - - -", "A2+C#3+E3 - - - - - - -",
      ] },
      { wave: "triangle", volume: 0.14, attack: 0.005, release: 0.08, notes: [
        "D2 . D3 . D2 . D3 .", "Bb1 . Bb2 . Bb1 . Bb2 .", "C2 . C3 . C2 . C3 .", "A1 . A2 . A1 . A2 .",
      ] },
      { wave: "kick", volume: 0.25, notes: ["x . . . x . . ."] },
      { wave: "hat", volume: 0.04, notes: [". . x . . . x ."] },
    ],
  },

  // ステージ 2 霧の沼：ゆっくりで不気味な曲（ホ音の暗い音階）
  bgm_swamp: {
    bpm: 84, volume: 0.85,
    parts: [
      { wave: "sine", volume: 0.1, attack: 0.03, release: 0.4, notes: [
        "B4 - - - C5 - B4 -", "G4 - - - - - . .", ". . E4 - F4 - G4 -", "F4 - - - E4 - - -",
        "B4 - - - C5 - D5 -", "C5 - B4 - G4 - - -", ". . A4 - G4 - F4 -", "E4 - - - - - . .",
      ] },
      { wave: "triangle", volume: 0.04, attack: 0.6, release: 1, notes: [
        "E3+B3 - - - - - - -", "- - - - - - - -", "F3+C4 - - - - - - -", "- - - - - - - -",
      ] },
      { wave: "sine", volume: 0.16, attack: 0.02, release: 0.3, notes: [
        "E2 - - - - - - -", "E2 - - - - - - -", "F2 - - - - - - -", "E2 - - - - - D2 -",
      ] },
      // 水のしずく
      { wave: "sine", volume: 0.03, bell: true, attack: 0.005, release: 0.4, notes: [
        ". . . . . . . .", ". . . . . . E6 .", ". . . . . . . .", ". . . . . B5 . .",
      ] },
      { wave: "kick", volume: 0.18, notes: ["x . . . . . . .", ". . . . x . . ."] },
    ],
  },

  // ステージ 3 凍てつく雪原：冷たい鐘の曲（ロ短調）
  bgm_snow: {
    bpm: 96, volume: 0.8,
    parts: [
      { wave: "sine", volume: 0.11, bell: true, attack: 0.005, release: 0.6, notes: [
        "F#5 - - - D5 - B4 -", "C#5 - - - A4 - - -", "B4 - D5 - F#5 - A5 -", "G5 - F#5 - E5 - - -",
        "F#5 - - - B5 - A5 -", "F#5 - E5 - D5 - - -", "E5 - D5 - C#5 - A4 -", "B4 - - - - - . .",
      ] },
      { wave: "triangle", volume: 0.045, attack: 0.5, release: 1, notes: [
        "B3+D4+F#4 - - - - - - -", "A3+C#4+E4 - - - - - - -", "G3+B3+D4 - - - - - - -", "E3+G3+B3 - - - - - - -",
        "B3+D4+F#4 - - - - - - -", "G3+B3+D4 - - - - - - -", "A3+C#4+E4 - - - - - - -", "B3+D4+F#4 - - - - - - -",
      ] },
      { wave: "triangle", volume: 0.12, attack: 0.02, release: 0.3, notes: [
        "B2 - - - F#2 - - -", "A2 - - - E2 - - -", "G2 - - - D2 - - -", "E2 - - - B2 - - -",
        "B2 - - - F#2 - - -", "G2 - - - D2 - - -", "A2 - - - E2 - - -", "B2 - - - - - - -",
      ] },
      { wave: "hat", volume: 0.035, notes: [". . x . . . x ."] },
    ],
  },

  // ボス戦：速くて激しい曲（ハ短調）
  bgm_boss: {
    bpm: 152, volume: 0.8,
    parts: [
      { wave: "square", volume: 0.06, attack: 0.01, release: 0.1, filter: 2400, notes: [
        "C5 - - - G4 - C5 -", "Eb5 - D5 - C5 - G4 -", "Ab4 - - - C5 - Eb5 -", "D5 - - - B4 - G4 -",
        "C5 - Eb5 - G5 - - -", "F5 - Eb5 - D5 - C5 -", "Eb5 - - - Ab5 - G5 -", "F5 - D5 - B4 - G4 -",
      ] },
      { wave: "sawtooth", volume: 0.08, attack: 0.005, release: 0.05, filter: 900, notes: [
        "C2 C2 C3 C2 C2 C2 C3 C2", "C2 C2 C3 C2 Eb2 Eb2 F2 G2", "Ab2 Ab2 Ab3 Ab2 Ab2 Ab2 Ab3 Ab2", "G2 G2 G3 G2 G2 G2 B2 D3",
      ] },
      { wave: "kick", volume: 0.28, notes: ["x . x . x . x ."] },
      { wave: "snare", volume: 0.12, notes: [". . x . . . x ."] },
      { wave: "hat", volume: 0.03, notes: [". x . x . x . x"] },
    ],
  },

  // エンディング：春が戻ったあたたかい曲（ヘ長調）
  bgm_ending: {
    bpm: 80, volume: 0.8,
    parts: [
      { wave: "triangle", volume: 0.15, attack: 0.02, release: 0.3, notes: [
        "C5 - A4 - F4 - A4 -", "Bb4 - - - A4 - G4 -", "A4 - C5 - F5 - E5 -", "D5 - - - C5 - - -",
        "A4 - Bb4 - C5 - D5 -", "C5 - A4 - F4 - G4 -", "A4 - - - G4 - E4 -", "F4 - - - - - . .",
      ] },
      { wave: "sine", volume: 0.05, attack: 0.3, release: 0.8, notes: [
        "F3+A3+C4 - - - - - - -", "Bb2+D3+F3 - - - - - - -", "F3+A3+C4 - - - - - - -", "Bb2+D3+F3 - - - C3+E3+G3 - - -",
        "F3+A3+C4 - - - - - - -", "D3+F3+A3 - - - - - - -", "C3+E3+G3 - - - - - - -", "F3+A3+C4 - - - - - - -",
      ] },
      { wave: "triangle", volume: 0.12, attack: 0.02, release: 0.3, notes: [
        "F2 - - - C3 - - -", "Bb2 - - - F2 - - -", "F2 - - - C3 - - -", "Bb2 - - - C3 - - -",
        "F2 - - - C3 - - -", "D2 - - - A2 - - -", "C2 - - - G2 - - -", "F2 - - - - - - -",
      ] },
    ],
  },
};
