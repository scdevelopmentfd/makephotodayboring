export function addMonthsUtc(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const target = new Date(
    Date.UTC(
      year,
      month + months,
      1,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target;
}

export function formatLongDate(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(date);
}

/**
 * The next tool window starts when the current one ends, or now if it has lapsed.
 * `existingEnds` are the end timestamps of active (not revoked) tool grants.
 */
export function toolWindow(
  existingEnds: Array<Date | null>,
  now: Date,
  months: number,
): { startsAt: Date; endsAt: Date } {
  const future = existingEnds.filter(
    (end): end is Date => end instanceof Date && end.getTime() > now.getTime(),
  );
  const startsAt = future.reduce((latest, end) => (end > latest ? end : latest), now);
  return { startsAt, endsAt: addMonthsUtc(startsAt, months) };
}
