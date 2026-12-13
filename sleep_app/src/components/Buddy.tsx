// ドット絵のキャラクター（オリジナル）。状態で表情が変わる。
//   awake    … 起きている：にこにこ、ときどきまばたき
//   sleeping … 寝ている：ナイトキャップをかぶって目を閉じ、Zzz（夜の画面なので暗めに表示）
//   ringing  … 鳴っている：目をまんまるにして、両手を上げてぴょんぴょん跳ねる
// 絵は 16×16 マスの文字の地図で描く。1 文字が 1 マスで、文字ごとの色は COLORS。

export type BuddyMood = "awake" | "sleeping" | "ringing";

const COLORS: Record<string, string> = {
  "#": "#c98b3c", // 体
  e: "#1a1206", // 目
  m: "#1a1206", // 口
  c: "#e08a6e", // ほっぺ
  h: "#3b4a80", // ナイトキャップ
  w: "#d9d3c4", // ナイトキャップの玉
};

const MAPS: Record<BuddyMood, string[]> = {
  awake: [
    "................",
    "................",
    "...##......##...",
    "...###....###...",
    "..############..",
    "..############..",
    "..###e####e###..",
    "..###e####e###..",
    "..#cc######cc#..",
    "..#####mm#####..",
    "..############..",
    "..############..",
    "...##########...",
    "....##....##....",
    "....##....##....",
    "................",
  ],
  sleeping: [
    "............w...",
    "..........hhh...",
    "........hhhh....",
    "..hhhhhhhhhh....",
    "..############..",
    "..############..",
    "..############..",
    "..##ee####ee##..",
    "..#cc######cc#..",
    "..######m#####..",
    "..############..",
    "..############..",
    "...##########...",
    "....##....##....",
    "....##....##....",
    "................",
  ],
  ringing: [
    "................",
    ".#............#.",
    ".#.##......##.#.",
    ".#.###....###.#.",
    ".##############.",
    "..############..",
    "..##ee####ee##..",
    "..##ee####ee##..",
    "..#cc######cc#..",
    "..#####mm#####..",
    "..#####mm#####..",
    "..############..",
    "...##########...",
    "....##....##....",
    "....##....##....",
    "................",
  ],
};

const LABELS: Record<BuddyMood, string> = {
  awake: "にこにこしているキャラクター",
  sleeping: "ナイトキャップをかぶって眠っているキャラクター",
  ringing: "びっくりして跳ねているキャラクター",
};

/** 地図から、同じ色が横に続くところを 1 つの四角にまとめて返す */
function toRects(map: string[]) {
  const rects: { x: number; y: number; w: number; fill: string; eye: boolean }[] = [];
  map.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (COLORS[ch]) rects.push({ x, y, w: end - x, fill: COLORS[ch], eye: ch === "e" });
      x = end;
    }
  });
  return rects;
}

export default function Buddy({ mood, size = 120 }: { mood: BuddyMood; size?: number }) {
  const rects = toRects(MAPS[mood]);
  return (
    <div className={`buddy buddy-${mood}`} role="img" aria-label={LABELS[mood]}>
      <svg
        className="buddy-body"
        width={size}
        height={size}
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {rects.map((r) => (
          <rect
            key={`${r.x}-${r.y}`}
            className={r.eye ? "buddy-eye" : undefined}
            x={r.x}
            y={r.y}
            width={r.w}
            height={1}
            fill={r.fill}
          />
        ))}
      </svg>
      {mood === "sleeping" && (
        <span className="buddy-zzz" aria-hidden="true">
          <span>z</span>
          <span>z</span>
          <span>Z</span>
        </span>
      )}
    </div>
  );
}
