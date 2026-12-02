import { isRealDate, parseDate, parseRange } from '../src/plan/validation'

describe('isRealDate', () => {
  it.each(['2026-12-02', '2026-01-31', '2028-02-29', '2026-12-31'])(
    'accepts %s',
    (value) => {
      expect(isRealDate(value)).toBe(true)
    }
  )

  it.each([
    '2026-02-30',
    '2027-02-29', // not a leap year
    '2026-13-01',
    '2026-00-10',
    '2026-12-00',
    '2026-12-32',
    '2026-1-2',
    '02-12-2026',
    '2026-12-02T10:00:00Z',
    ' 2026-12-02',
    '',
    'tomorrow',
  ])('rejects %j', (value) => {
    expect(isRealDate(value)).toBe(false)
  })
})

describe('parseDate', () => {
  it('returns a valid date as it was given', () => {
    expect(parseDate('2026-12-02')).toEqual({ ok: true, value: '2026-12-02' })
  })

  it.each([undefined, null, 5, '', {}])('says %j is required', (input) => {
    expect(parseDate(input)).toEqual({ ok: false, error: 'Date is required' })
  })

  it('uses the label in error messages', () => {
    expect(parseDate('nope', 'from')).toEqual({
      ok: false,
      error: 'from must be a real date in YYYY-MM-DD format',
    })
  })
})

describe('parseRange', () => {
  it('allows no range at all', () => {
    expect(parseRange({})).toEqual({
      ok: true,
      value: { from: undefined, to: undefined },
    })
  })

  it('allows from and to on the same day', () => {
    expect(parseRange({ from: '2026-12-02', to: '2026-12-02' })).toEqual({
      ok: true,
      value: { from: '2026-12-02', to: '2026-12-02' },
    })
  })

  it('rejects from after to', () => {
    expect(parseRange({ from: '2026-12-03', to: '2026-12-02' })).toEqual({
      ok: false,
      error: 'from must not be after to',
    })
  })

  it('rejects values that are not dates, such as a repeated query value', () => {
    expect(parseRange({ from: ['2026-12-01', '2026-12-02'] }).ok).toBe(false)
  })
})
