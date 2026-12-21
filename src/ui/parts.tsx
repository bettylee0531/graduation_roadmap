import type { CourseGroup, PlacementStatus } from "../data/types.ts";
import type { Bucket } from "../lib/engine.ts";

export function fmt(value: number, digits = 1) {
  const rounded = Math.round(value * 10 ** digits) / 10 ** digits;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(digits);
}

export function fmtGpa(value: number | null | undefined) {
  return value == null ? "—" : value.toFixed(2);
}

export function groupClass(group: CourseGroup | undefined) {
  if (group === "edutech") return "edu";
  if (group === "english") return "eng";
  if (group === "teaching") return "teach";
  if (group === "general") return "gen";
  if (group === "elective") return "elec";
  return "muted";
}

export function statusLabel(status: PlacementStatus) {
  if (status === "completed") return "이수";
  if (status === "in_progress") return "수강 중";
  return "계획";
}

export function StatusPill({ status }: { status: PlacementStatus }) {
  const tone = status === "completed" ? "ok" : status === "in_progress" ? "warn" : "";
  return <span className={`pill ${tone}`}>{statusLabel(status)}</span>;
}

export function Kpi({
  label,
  value,
  unit,
  sub,
}: {
  label: string;
  value: string;
  unit?: string;
  sub: string;
}) {
  return (
    <div className="card">
      <div className="kpi-label">{label}</div>
      <div className="kpi-num">
        {value}
        {unit ? <em>{unit}</em> : null}
      </div>
      <div className="kpi-sub">{sub}</div>
    </div>
  );
}

export function ProgressBar({
  label,
  done,
  plan,
  need,
  color,
  extra,
}: {
  label: string;
  done: number;
  plan: number;
  need: number;
  color: string;
  extra?: string;
}) {
  const n = Math.max(need, 1);
  const dw = Math.min(100, (Math.max(0, done) / n) * 100);
  const pw = Math.min(100 - dw, (Math.max(0, plan) / n) * 100);
  const left = Math.max(0, need - done - plan);
  return (
    <div className="bar-row">
      <div className="bar-head">
        <b>{label}</b>
        <span>
          {fmt(done)} / {fmt(need)}학점
          {plan ? ` · 계획 ${fmt(plan)}` : ""}
          {left ? ` · 남음 ${fmt(left)}` : done >= need ? " · 충족" : " · 계획 포함 충족"}
        </span>
      </div>
      <div className="track" style={{ ["--c" as string]: color }}>
        <i className="done" style={{ width: `${dw}%` }} />
        <i className="plan" style={{ width: `${pw}%` }} />
      </div>
      {extra ? <div className="sub" style={{ marginTop: 6 }}>{extra}</div> : null}
    </div>
  );
}

export function bucketDone(bucket: Bucket) {
  return bucket.completed + bucket.inProgress;
}

export function bucketPlan(bucket: Bucket) {
  return bucket.planned;
}

export function Field({
  label,
  value,
  onChange,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
}) {
  return (
    <label className="field">
      {label}
      <input
        type="number"
        step={step}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(next);
        }}
      />
    </label>
  );
}

