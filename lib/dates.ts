export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Position in a week that starts on Monday: Monday is 0, Sunday is 6. */
function mondayIndex(date: Date): number {
  return (date.getDay() + 6) % 7
}

/** The day as YYYY-MM-DD in the local time zone (UTC can land on the wrong day). */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** For example "December 2026". `month` counts from 0 for January. */
export function formatMonth(year: number, month: number): string {
  return `${MONTH_NAMES[month]} ${year}`
}

/** For example "Wednesday 2 December 2026". */
export function formatLongDate(date: Date): string {
  const weekday = WEEKDAY_NAMES[mondayIndex(date)]
  return `${weekday} ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`
}

/** Moves a year and month (0 to 11) forwards or backwards by whole months. */
export function addMonths(
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const index = year * 12 + month + delta
  const newYear = Math.floor(index / 12)
  return { year: newYear, month: index - newYear * 12 }
}

/**
 * The weeks to show for a month, Monday first. The first and last weeks
 * include days from the neighbouring months so every week has 7 days.
 */
export function monthGrid(year: number, month: number): Date[][] {
  const first = new Date(year, month, 1)
  const last = new Date(year, month + 1, 0)

  const leading = mondayIndex(first)
  const trailing = 6 - mondayIndex(last)
  const totalDays = leading + last.getDate() + trailing

  const weeks: Date[][] = []
  for (let start = 0; start < totalDays; start += 7) {
    weeks.push(
      Array.from(
        { length: 7 },
        (_, offset) => new Date(year, month, 1 - leading + start + offset)
      )
    )
  }
  return weeks
}

/** The seven days, Monday to Sunday, of the week that contains `date`. */
export function weekDays(date: Date): Date[] {
  const start = date.getDate() - mondayIndex(date)
  return Array.from(
    { length: 7 },
    (_, offset) => new Date(date.getFullYear(), date.getMonth(), start + offset)
  )
}

/** For example "2 December". */
export function formatDayMonth(date: Date): string {
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()]}`
}

/** For example "30 November to 6 December 2026". The year shows on both ends if the week spans two. */
export function formatWeekRange(days: Date[]): string {
  const first = days[0]
  const last = days[days.length - 1]
  const start =
    first.getFullYear() === last.getFullYear()
      ? formatDayMonth(first)
      : `${formatDayMonth(first)} ${first.getFullYear()}`
  return `${start} to ${formatDayMonth(last)} ${last.getFullYear()}`
}
