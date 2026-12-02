import { randomUUID } from 'crypto'
import type { Meal, MealChanges, MealStore, NewMeal } from './types'

function copy(meal: Meal): Meal {
  return {
    ...meal,
    likedBy: [...meal.likedBy],
    ingredients: [...meal.ingredients],
  }
}

/** Non-persistent store, used as the default in tests. */
export class InMemoryMealStore implements MealStore {
  private meals: Meal[] = []

  async list(): Promise<Meal[]> {
    return this.meals.map(copy)
  }

  async add({ title, likedBy, ingredients }: NewMeal): Promise<Meal> {
    const meal = {
      id: randomUUID(),
      title,
      likedBy: [...likedBy],
      ingredients: [...ingredients],
    }
    this.meals.push(meal)
    return copy(meal)
  }

  async update(id: string, changes: MealChanges): Promise<Meal | null> {
    const meal = this.meals.find((m) => m.id === id)
    if (!meal) return null

    if (changes.title !== undefined) meal.title = changes.title
    if (changes.likedBy !== undefined) meal.likedBy = [...changes.likedBy]
    if (changes.ingredients !== undefined) {
      meal.ingredients = [...changes.ingredients]
    }
    return copy(meal)
  }
}
