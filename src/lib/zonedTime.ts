/** Time-zone helpers shared by reminders and push scheduling. */

/** Epoch ms for a wall-clock time (dateKey YYYY-MM-DD, hhmm HH:MM) in an IANA time zone. */
export function zonedTimeToMs(dateKey: string, hhmm: string, timeZone: string): number {
  const [y, mo, d] = dateKey.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const offsetAt = (ms: number) => {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).formatToParts(new Date(ms));
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
      return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')) - ms;
    } catch {
      return -new Date(ms).getTimezoneOffset() * 60_000;
    }
  };
  const first = guess - offsetAt(guess);
  return guess - offsetAt(first);
}
