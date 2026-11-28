/**
 * The panel works in São Paulo time (plan, section 6). Brazil has no daylight
 * saving time since 2019, so the offset is a fixed −03:00.
 */
const OFFSET = "-03:00";

/** "2026-12-05T09:00" typed in a datetime-local field → instant. */
export function parseLocalDateTime(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value}:00${OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Instant → "2026-12-05T09:00" for a datetime-local field. */
export function toLocalInput(date: Date): string {
  const shifted = new Date(date.getTime() - 3 * 3600_000);
  return shifted.toISOString().slice(0, 16);
}
