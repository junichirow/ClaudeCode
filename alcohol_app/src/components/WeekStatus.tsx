import { roundTo, type WeekSummary } from "@/lib/calc";
import { formatDateKey } from "@/lib/time";
import type { Settings } from "@/lib/types";

export function WeekStatus({ week, settings }: { week: WeekSummary; settings: Settings }) {
  const { weeklyAlcoholGoal: goal, weeklyDryDaysGoal: dryGoal } = settings;
  const rest = roundTo(goal - week.alcohol, 1);
  const over = rest < 0;
  const dryRest = dryGoal - week.dryDays;

  return (
    <section className="card flex flex-col gap-5" aria-labelledby="week-title">
      <h2 id="week-title" className="text-sm text-sub">
        今週 {formatDateKey(week.days[0].key)}〜{formatDateKey(week.days[6].key)}
      </h2>
      <Meter
        label="純アルコール量"
        value={week.alcohol}
        valueText={week.alcohol.toFixed(1)}
        goal={goal}
        unit="g"
        over={over}
        note={over ? `⚠ 目標を ${(-rest).toFixed(1)}g 超えています` : `目標まであと ${rest.toFixed(1)}g`}
      />
      <Meter
        label="飲まなかった日（昨日まで）"
        value={week.dryDays}
        valueText={String(week.dryDays)}
        goal={dryGoal}
        unit="日"
        note={dryRest > 0 ? `目標まであと ${dryRest}日` : "✓ 目標を達成しました"}
      />
    </section>
  );
}

type MeterProps = {
  label: string;
  value: number;
  valueText: string;
  goal: number;
  unit: string;
  over?: boolean;
  note: string;
};

function Meter({ label, value, valueText, goal, unit, over = false, note }: MeterProps) {
  // 目標が 0 のときは、0 で割らないように「少しでもあれば満杯」とする。
  const percent = goal > 0 ? Math.min(100, (value / goal) * 100) : value > 0 ? 100 : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm">{label}</span>
        <span className="whitespace-nowrap">
          <span className="text-xl font-bold">{valueText}</span>
          <span className="text-sm text-sub">
            {" "}
            / {goal}
            {unit}
          </span>
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-valuetext={`${valueText}${unit} / ${goal}${unit}`}
        className={`mt-2 h-3 overflow-hidden rounded-full ${over ? "bg-over-track" : "bg-chart-track"}`}
      >
        <div
          className={`h-full rounded-full transition-[width] ${over ? "bg-over" : "bg-chart"}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className={`mt-1.5 text-xs ${over ? "font-bold text-danger" : "text-sub"}`}>{note}</p>
    </div>
  );
}
