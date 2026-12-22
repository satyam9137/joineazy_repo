const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTime = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
});

export const fmtDate = (d) => date.format(new Date(d));
export const fmtDateTime = (d) => dateTime.format(new Date(d));

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

/** Human deadline state: { label, tone } where tone ∈ ok | warn | bad | neutral */
export function dueInfo(due, done = false) {
  if (done) return { label: 'Submitted', tone: 'ok' };
  const diff = new Date(due).getTime() - Date.now();
  const hours = Math.floor(diff / 3600000);
  const days = Math.ceil(diff / 86400000);
  if (diff < 0) {
    const late = Math.abs(hours);
    return { label: late < 24 ? 'Overdue' : `Overdue by ${Math.ceil(late / 24)}d`, tone: 'bad' };
  }
  if (hours < 24) return { label: hours <= 0 ? 'Due within the hour' : `Due in ${hours}h`, tone: 'warn' };
  return { label: `Due in ${days} days`, tone: days <= 3 ? 'warn' : 'neutral' };
}

export const toLocalInput = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
