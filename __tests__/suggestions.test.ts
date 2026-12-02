import { splitSuggested } from '@/lib/suggestions'

const meal = (id: string, likedBy: string[]) => ({ id, title: id, likedBy, ingredients: [] })
const tacos = meal('tacos', ['a'])
const soup = meal('soup', ['b'])
const stew = meal('stew', ['a', 'b'])
const plain = meal('plain', [])
const all = [tacos, soup, stew, plain]
const ids = (meals: { id: string }[]) => meals.map((m) => m.id)

describe('splitSuggested', () => {
  it('suggests nothing when nobody is in, and keeps every meal', () => {
    const result = splitSuggested(all, [])

    expect(result.suggested).toEqual([])
    expect(ids(result.others)).toEqual(['tacos', 'soup', 'stew', 'plain'])
  })

  it('suggests meals one person likes', () => {
    const result = splitSuggested(all, ['a'])

    expect(ids(result.suggested)).toEqual(['tacos', 'stew'])
    expect(ids(result.others)).toEqual(['soup', 'plain'])
  })

  it('only suggests meals that everyone who is in likes', () => {
    const result = splitSuggested(all, ['a', 'b'])

    expect(ids(result.suggested)).toEqual(['stew'])
    expect(ids(result.others)).toEqual(['tacos', 'soup', 'plain'])
  })

  it('suggests nothing when no meal suits everyone, without dropping any', () => {
    const result = splitSuggested([tacos, soup, plain], ['a', 'b'])

    expect(result.suggested).toEqual([])
    expect(ids(result.others)).toEqual(['tacos', 'soup', 'plain'])
  })

  it('keeps the original order within each list and never loses a meal', () => {
    const result = splitSuggested(all, ['b'])

    expect(ids(result.suggested)).toEqual(['soup', 'stew'])
    expect([...ids(result.suggested), ...ids(result.others)].sort()).toEqual(ids(all).sort())
  })

  it('handles no meals', () => {
    expect(splitSuggested([], ['a'])).toEqual({ suggested: [], others: [] })
  })
})
