import type { WeekSummary } from "@/lib/calc";
import { WEEKDAYS } from "@/lib/time";

const WIDTH = 336;
const HEIGHT = 176;
const TOP = 24; // 棒の上の数字の分
const BASE = 138; // 棒の下の線の位置
const SLOT = WIDTH / 7;
const BAR = 24;
const RADIUS = 4;
/** 縦の目盛りの上端は、少なくともこの量（g）。少し飲んだだけの週に棒が天井まで伸びないように */
const MIN_SCALE = 20;

/** 上の角だけ丸い棒 */
function barPath(x: number, height: number): string {
  const r = Math.min(RADIUS, height);
  const top = BASE - height;
  return `M${x} ${BASE}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + BAR - r}Q${x + BAR} ${top} ${x + BAR} ${top + r}V${BASE}Z`;
}

/** 月曜から日曜までの、日別の純アルコール量 */
export function WeekChart({ days, today }: { days: WeekSummary["days"]; today: string }) {
  const max = Math.max(MIN_SCALE, ...days.map((d) => d.alcohol));
  const summary = days.map((d, i) => `${WEEKDAYS[i]}曜 ${d.alcohol.toFixed(1)}g`).join("、");

  return (
    <section className="card" aria-labelledby="chart-title">
      <h2 id="chart-title" className="text-sm text-sub">
        日別の純アルコール量 (g)
      </h2>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="mt-2 w-full" role="img" aria-label={summary}>
        <line x1="0" x2={WIDTH} y1={BASE} y2={BASE} className="stroke-line" strokeWidth="1" />
        {days.map(({ key, alcohol }, i) => {
          const center = SLOT * i + SLOT / 2;
          const height = (alcohol / max) * (BASE - TOP);
          const isToday = key === today;
          return (
            <g key={key} textAnchor="middle">
              {alcohol > 0 && <path d={barPath(center - BAR / 2, height)} className="fill-chart" />}
              {/* まだ来ていない日には 0 を出さない */}
              {(alcohol > 0 || key <= today) && (
                <text x={center} y={BASE - height - 7} className="fill-ink text-[12px]">
                  {alcohol > 0 ? alcohol.toFixed(1) : "0"}
                </text>
              )}
              <text x={center} y={BASE + 18} className={`text-[13px] ${isToday ? "fill-ink font-bold" : "fill-sub"}`}>
                {WEEKDAYS[i]}
              </text>
              {isToday && (
                <text x={center} y={BASE + 33} className="fill-ink text-[11px] font-bold">
                  今日
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </section>
  );
}
