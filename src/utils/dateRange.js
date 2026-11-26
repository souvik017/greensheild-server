const IST_OFFSET_MINUTES = 330;

/**
 * Returns the UTC range that corresponds to a calendar day in
 * Asia/Kolkata (UTC+05:30). Mongo stores scheduledDate as UTC instants,
 * so a date-only string like "2026-08-13" is stored at 00:00:00.000Z.
 * Querying with the IST day window (18:30Z -> 18:30Z next day) covers
 * both UTC-midnight and IST-midnight storage and prevents off-by-one-day
 * results for today's appointments.
 *
 * @param {string} [dateStr] - "yyyy-MM-dd". Defaults to today (IST).
 * @returns {{ start: Date, end: Date }}
 */
function getISTDayRange(dateStr) {
  let day = dateStr;
  if (!day) {
    const now = new Date();
    day = new Date(now.getTime() + IST_OFFSET_MINUTES * 60 * 1000).toISOString().slice(0, 10);
  }
  const cleanDay = String(day).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDay)) {
    const error = new Error('Date must use YYYY-MM-DD format');
    error.statusCode = 400;
    throw error;
  }
  const start = new Date(`${cleanDay}T00:00:00+05:30`);
  const calendarDate = new Date(`${cleanDay}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || calendarDate.toISOString().slice(0, 10) !== cleanDay) {
    const error = new Error('Invalid calendar date');
    error.statusCode = 400;
    throw error;
  }
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

module.exports = { getISTDayRange };
