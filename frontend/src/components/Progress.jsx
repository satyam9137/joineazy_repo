import { initials } from '../lib/format.js';

/**
 * The signature element: one segment per group member.
 * Filled segment = that member confirmed their submission.
 */
export function MemberBar({ students, confirmed, total, size = 'md' }) {
  const segments = students
    ? students.map((s) => ({ key: s.id, done: Boolean(s.confirmedAt), name: s.name }))
    : Array.from({ length: total }, (_, i) => ({ key: i, done: i < confirmed, name: `Member ${i + 1}` }));
  const count = students ? students.filter((s) => s.confirmedAt).length : confirmed;
  const max = students ? students.length : total;
  const complete = max > 0 && count === max;
  const h = size === 'lg' ? 'h-3' : 'h-2';

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={count}
      aria-label={`${count} of ${max} members confirmed`}
      className="flex gap-1"
    >
      {segments.map((s) => (
        <span
          key={s.key}
          title={`${s.name}: ${s.done ? 'confirmed' : 'not yet'}`}
          className={`${h} flex-1 rounded-full transition-colors duration-500 ${
            s.done ? (complete ? 'bg-ok-500' : 'bg-brand-500') : 'bg-black/10'
          }`}
        />
      ))}
      {max === 0 && <span className={`${h} flex-1 rounded-full bg-black/10`} />}
    </div>
  );
}

/** Continuous bar for aggregates that are too large for segments. */
export function ProgressBar({ value, max, tone = 'brand', label }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  const color = pct === 100 ? 'bg-ok-500' : tone === 'warn' ? 'bg-warn-500' : 'bg-brand-500';
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label || `${pct}% complete`}
      className="h-2 w-full overflow-hidden rounded-full bg-black/10"
    >
      <div className={`h-full rounded-full transition-[width] duration-500 ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Avatar({ name, done, className = '' }) {
  return (
    <span
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${
        done ? 'bg-ok-50 text-ok-700' : 'bg-brand-50 text-brand-700'
      } ${className}`}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
