/**
 * FieldOps Timezone and Date Utilities
 *
 * All work order scheduling and due date deadlines are interpreted relative to
 * the tenant organization's operational timezone (e.g. Africa/Lagos, America/New_York).
 */

/**
 * Calculates the exact ISO 8601 string for the end of a given calendar day (23:59:59)
 * in the specified organization timezone.
 *
 * @param dateStr Date in "YYYY-MM-DD" format
 * @param timeZone IANA timezone string (defaults to "Africa/Lagos")
 * @returns ISO 8601 string with the exact UTC offset (e.g. "2026-10-18T23:59:59+01:00")
 */
export function getEndOfDayIso(
  dateStr: string,
  timeZone: string = "Africa/Lagos",
): string {
  if (!dateStr) return "";
  if (dateStr.includes("T")) return dateStr;

  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return `${dateStr}T23:59:59+01:00`;

  const [, yearStr, monthStr, dayStr] = match;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const effectiveTz = timeZone || "Africa/Lagos";

  try {
    // Start with an approximation of 23:59:59 UTC on that day
    let utcGuess = Date.UTC(year, month - 1, day, 23, 59, 59);

    // Iteratively adjust (up to 3 times) to find the exact UTC instant
    // that formats to local 23:59:59 in the target timeZone
    for (let i = 0; i < 3; i++) {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: effectiveTz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).formatToParts(new Date(utcGuess));

      const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
      const localHour = p.hour === "24" ? 0 : Number(p.hour);
      const localProduced = Date.UTC(
        Number(p.year),
        Number(p.month) - 1,
        Number(p.day),
        localHour,
        Number(p.minute),
        Number(p.second),
      );
      const targetLocal = Date.UTC(year, month - 1, day, 23, 59, 59);
      const diff = targetLocal - localProduced;
      if (diff === 0) break;
      utcGuess += diff;
    }

    // Determine the exact UTC offset string at that target instant
    const targetDate = new Date(utcGuess);
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: effectiveTz,
      timeZoneName: "longOffset",
    }).formatToParts(targetDate);

    const tzPart = parts.find((x) => x.type === "timeZoneName");
    let offset = "+01:00";
    if (tzPart && tzPart.value) {
      const offsetMatch = tzPart.value.match(/GMT([+-]\d{2}:\d{2})/);
      if (offsetMatch && offsetMatch[1]) {
        offset = offsetMatch[1];
      }
    }

    return `${dateStr}T23:59:59${offset}`;
  } catch {
    // Graceful fallback for non-standard runtimes
    return `${dateStr}T23:59:59+01:00`;
  }
}

/**
 * Formats a due date ISO string for presentation in the organization's timezone.
 *
 * @param isoString ISO 8601 date string
 * @param timeZone IANA timezone string (defaults to "Africa/Lagos")
 * @returns Human-readable date string (e.g. "18 Oct 2026")
 */
export function formatDueDate(
  isoString: string | null | undefined,
  timeZone: string = "Africa/Lagos",
): string {
  if (!isoString) return "—";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-GB", {
      timeZone: timeZone || "Africa/Lagos",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

/**
 * Formats a timestamp ISO string with time for presentation in the organization's timezone.
 *
 * @param isoString ISO 8601 timestamp string
 * @param timeZone IANA timezone string (defaults to "Africa/Lagos")
 * @returns Human-readable date and time string (e.g. "18 Oct 2026, 14:30")
 */
export function formatDateTime(
  isoString: string | null | undefined,
  timeZone: string = "Africa/Lagos",
): string {
  if (!isoString) return "—";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-GB", {
      timeZone: timeZone || "Africa/Lagos",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}
