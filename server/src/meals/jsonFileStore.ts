import { randomUUID } from 'crypto'
import { promises as fs } from 'fs'
import path from 'path'
import type { Meal, MealChanges, MealStore, NewMeal } from './types'

/**
 * Keeps meals in a single JSON file.
 * Operations run one at a time so concurrent requests can't overwrite each other.
 */
export class JsonFileMealStore implements MealStore {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly filePath: string) {}

  list(): Promise<Meal[]> {
    return this.enqueue(() => this.read())
  }

  add({ title, likedBy, ingredients }: NewMeal): Promise<Meal> {
    return this.enqueue(async () => {
      const meals = await this.read()
      const meal = {
        id: randomUUID(),
        title,
        likedBy: [...likedBy],
        ingredients: [...ingredients],
      }
      meals.push(meal)
      await this.write(meals)
      return meal
    })
  }

  update(id: string, changes: MealChanges): Promise<Meal | null> {
    return this.enqueue(async () => {
      const meals = await this.read()
      const meal = meals.find((m) => m.id === id)
      if (!meal) return null

      if (changes.title !== undefined) meal.title = changes.title
      if (changes.likedBy !== undefined) meal.likedBy = [...changes.likedBy]
      if (changes.ingredients !== undefined) {
        meal.ingredients = [...changes.ingredients]
      }
      await this.write(meals)
      return meal
    })
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task)
    // Keep the queue alive even if this task fails
    this.queue = result.catch(() => undefined)
    return result
  }

  private async read(): Promise<Meal[]> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8')
      // Meals saved before ingredients existed have none, so give them an empty list
      return (JSON.parse(raw) as Partial<Meal>[]).map((meal) => ({
        ...meal,
        ingredients: meal.ingredients ?? [],
      })) as Meal[]
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw err
    }
  }

  private async write(meals: Meal[]): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true })
    // Write to a temp file then rename, so a crash can't leave half a file
    const tmpPath = `${this.filePath}.tmp`
    await fs.writeFile(tmpPath, JSON.stringify(meals, null, 2))
    await fs.rename(tmpPath, this.filePath)
  }
}
