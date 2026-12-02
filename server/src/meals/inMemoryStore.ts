import { randomUUID } from 'crypto'
import type { Meal, MealStore, NewMeal } from './types'

/** Non-persistent store, used as the default in tests. */
export class InMemoryMealStore implements MealStore {
  private meals: Meal[] = []

  async list(): Promise<Meal[]> {
    return this.meals.map((meal) => ({ ...meal, likedBy: [...meal.likedBy] }))
  }

  async add({ title, likedBy }: NewMeal): Promise<Meal> {
    const meal = { id: randomUUID(), title, likedBy: [...likedBy] }
    this.meals.push(meal)
    return { ...meal, likedBy: [...meal.likedBy] }
  }
}
