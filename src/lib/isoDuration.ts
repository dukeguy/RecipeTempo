/**
 * Parses an ISO 8601 duration (e.g. "PT1H30M", "PT45M") into total minutes.
 * Returns null if the value can't be parsed.
 */
export function parseIsoDurationToMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = value
    .trim()
    .match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return null;
  const [, days, hours, minutes, seconds] = match;
  const totalMinutes =
    (Number(days ?? 0) * 24 * 60) +
    (Number(hours ?? 0) * 60) +
    Number(minutes ?? 0) +
    Number(seconds ?? 0) / 60;
  if (totalMinutes <= 0) return null;
  return Math.round(totalMinutes);
}
