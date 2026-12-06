import type { Bucket } from "../lib/engine.ts";
import { filled } from "../lib/engine.ts";

export function fmt(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function StackBar({ bucket, target }: { bucket: Bucket; target: number }) {
  const done = filled(bucket);
  const scale = Math.max(target, done, 1);
  const width = (part: number) => `${(part / scale) * 100}%`;
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-[#ebe4d6]" aria-hidden="true">
        <span className="bg-leaf" style={{ width: width(bucket.completed) }} />
        <span className="bg-[#c9842a]" style={{ width: width(bucket.inProgress) }} />
        <span className="bg-[#9dbaa8]" style={{ width: width(bucket.planned) }} />
      </div>
      <p className="mt-1.5 text-sm tabular-nums text-stone-600">
        이수 {fmt(bucket.completed)} · 수강 {fmt(bucket.inProgress)} · 계획 {fmt(bucket.planned)} / {fmt(target)}
      </p>
    </div>
  );
}

export function StatusPill({ met, pending }: { met: boolean; pending?: string }) {
  if (pending) {
    return <span className="rounded-full bg-clay px-2.5 py-1 text-xs font-medium text-amber">{pending}</span>;
  }
  return met ? (
    <span className="rounded-full bg-moss px-2.5 py-1 text-xs font-medium text-leaf">충족</span>
  ) : (
    <span className="rounded-full bg-[#f8e4e0] px-2.5 py-1 text-xs font-medium text-[#8d3b32]">부족</span>
  );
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
    <label className="block">
      <span className="mb-1 block text-sm text-stone-600">{label}</span>
      <input
        className="w-full rounded-lg border border-line bg-white px-3 py-2 tabular-nums"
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
