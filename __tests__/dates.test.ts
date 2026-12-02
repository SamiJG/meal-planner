import {
  addMonths,
  formatLongDate,
  formatMonth,
  monthGrid,
  toDateKey,
  weekDays,
  formatDayMonth,
  formatWeekRange,
} from '@/lib/dates'

describe('toDateKey', () => {
  it('writes the local day as YYYY-MM-DD with padding', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(toDateKey(new Date(2026, 11, 31))).toBe('2026-12-31')
  })

  it('uses the local day even late in the evening', () => {
    expect(toDateKey(new Date(2026, 11, 2, 23, 59))).toBe('2026-12-02')
  })
})

describe('formatLongDate', () => {
  it('includes the weekday, day, month and year', () => {
    expect(formatLongDate(new Date(2026, 11, 2))).toBe('Wednesday 2 December 2026')
    expect(formatLongDate(new Date(2026, 11, 6))).toBe('Sunday 6 December 2026')
    expect(formatLongDate(new Date(2026, 10, 30))).toBe('Monday 30 November 2026')
  })
})

describe('formatMonth', () => {
  it('names the month and year', () => {
    expect(formatMonth(2026, 11)).toBe('December 2026')
    expect(formatMonth(2027, 0)).toBe('January 2027')
  })
})

describe('addMonths', () => {
  it('moves forward over a year end', () => {
    expect(addMonths(2026, 11, 1)).toEqual({ year: 2027, month: 0 })
  })

  it('moves back over a year start', () => {
    expect(addMonths(2026, 0, -1)).toEqual({ year: 2025, month: 11 })
  })

  it('stays put for zero and handles more than a year', () => {
    expect(addMonths(2026, 5, 0)).toEqual({ year: 2026, month: 5 })
    expect(addMonths(2026, 0, -13)).toEqual({ year: 2024, month: 11 })
    expect(addMonths(2026, 3, 25)).toEqual({ year: 2028, month: 4 })
  })
})

describe('monthGrid', () => {
  function range(year: number, month: number) {
    const weeks = monthGrid(year, month)
    return {
      weeks: weeks.length,
      from: toDateKey(weeks[0][0]),
      to: toDateKey(weeks[weeks.length - 1][6]),
    }
  }

  it('starts on a Monday and ends on a Sunday, padding with neighbouring days', () => {
    expect(range(2026, 11)).toEqual({ weeks: 5, from: '2026-11-30', to: '2027-01-03' })
    expect(range(2027, 0)).toEqual({ weeks: 5, from: '2026-12-28', to: '2027-01-31' })
  })

  it('uses six weeks when the month needs them', () => {
    // 1 November 2026 is a Sunday, so the first week is mostly October
    expect(range(2026, 10)).toEqual({ weeks: 6, from: '2026-10-26', to: '2026-12-06' })
  })

  it('uses exactly four weeks for a February that starts on a Monday', () => {
    expect(range(2027, 1)).toEqual({ weeks: 4, from: '2027-02-01', to: '2027-02-28' })
  })

  it('has 7 consecutive days in every week, for every month of several years', () => {
    for (let year = 2024; year <= 2030; year++) {
      for (let month = 0; month < 12; month++) {
        const days = monthGrid(year, month).flat()

        expect(days.length % 7).toBe(0)
        expect(days[0].getDay()).toBe(1) // Monday
        expect(days[days.length - 1].getDay()).toBe(0) // Sunday

        const keys = days.map(toDateKey)
        expect(new Set(keys).size).toBe(keys.length)
        days.slice(1).forEach((day, i) => {
          const previous = days[i]
          expect(day.getTime()).toBe(
            new Date(
              previous.getFullYear(),
              previous.getMonth(),
              previous.getDate() + 1
            ).getTime()
          )
        })

        const inMonth = days.filter((d) => d.getMonth() === month && d.getFullYear() === year)
        expect(inMonth).toHaveLength(new Date(year, month + 1, 0).getDate())
      }
    }
  })
})

describe('weekDays', () => {
  const keys = (date: Date) => weekDays(date).map(toDateKey)

  it('runs Monday to Sunday around a midweek day', () => {
    expect(keys(new Date(2026, 11, 2))).toEqual([
      '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03',
      '2026-12-04', '2026-12-05', '2026-12-06',
    ])
  })

  it('starts on the given day when it is a Monday and ends on it when it is a Sunday', () => {
    expect(keys(new Date(2026, 11, 7))[0]).toBe('2026-12-07')
    expect(keys(new Date(2026, 11, 6))).toEqual(keys(new Date(2026, 11, 2)))
  })

  it('crosses the end of the year', () => {
    expect(keys(new Date(2026, 11, 31))).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31',
      '2027-01-01', '2027-01-02', '2027-01-03',
    ])
  })

  it('is not thrown off by the time of day', () => {
    expect(keys(new Date(2026, 11, 2, 23, 59))).toEqual(keys(new Date(2026, 11, 2)))
  })
})

describe('formatDayMonth and formatWeekRange', () => {
  it('formats a day and month', () => {
    expect(formatDayMonth(new Date(2026, 11, 2))).toBe('2 December')
  })

  it('formats a week within one year', () => {
    expect(formatWeekRange(weekDays(new Date(2026, 11, 2)))).toBe(
      '30 November to 6 December 2026'
    )
  })

  it('shows both years when the week crosses new year', () => {
    expect(formatWeekRange(weekDays(new Date(2026, 11, 31)))).toBe(
      '28 December 2026 to 3 January 2027'
    )
  })
})
