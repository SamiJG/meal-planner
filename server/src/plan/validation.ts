import type { PlanRange } from './types'

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string }

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/** True for a real calendar day written as YYYY-MM-DD (so 2026-02-30 is out). */
export function isRealDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function parseDate(input: unknown, label = 'Date'): Parsed<string> {
  if (typeof input !== 'string' || !input) {
    return { ok: false, error: `${label} is required` }
  }
  if (!isRealDate(input)) {
    return { ok: false, error: `${label} must be a real date in YYYY-MM-DD format` }
  }
  return { ok: true, value: input }
}

function parseOptionalDate(
  input: unknown,
  label: string
): Parsed<string | undefined> {
  if (input === undefined) return { ok: true, value: undefined }
  return parseDate(input, label)
}

/** Reads the optional `from` and `to` query values. */
export function parseRange(query: {
  from?: unknown
  to?: unknown
}): Parsed<PlanRange> {
  const from = parseOptionalDate(query.from, 'from')
  if (!from.ok) return from

  const to = parseOptionalDate(query.to, 'to')
  if (!to.ok) return to

  if (from.value && to.value && from.value > to.value) {
    return { ok: false, error: 'from must not be after to' }
  }

  return { ok: true, value: { from: from.value, to: to.value } }
}
