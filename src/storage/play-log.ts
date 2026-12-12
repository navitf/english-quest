import type { Progress } from './progress-store';

export function addPlayTime(p: Progress, dayIso: string, ms: number): Progress {
  return { ...p, playLog: { ...p.playLog, [dayIso]: (p.playLog[dayIso] ?? 0) + ms } };
}

const pad = (n: number) => String(n).padStart(2, '0');
/** Local calendar day key 'YYYY-MM-DD'. */
export const todayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function lastNDays(p: Progress, today: Date, n: number): { day: string; minutes: number }[] {
  const out: { day: string; minutes: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const day = todayKey(d);
    out.push({ day, minutes: Math.round((p.playLog[day] ?? 0) / 60000) });
  }
  return out;
}
