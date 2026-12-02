export interface Meal {
  id: string
  title: string
  /** Ids of the family members who like this meal. */
  likedBy: string[]
  /** What goes into the meal, one entry per ingredient. */
  ingredients: string[]
}

export interface NewMeal {
  title: string
  likedBy: string[]
  ingredients: string[]
}

/** Fields to change on a meal. Anything left out stays as it was. */
export type MealChanges = Partial<NewMeal>

/** Where meals are kept. Swap the implementation to change storage. */
export interface MealStore {
  list(): Promise<Meal[]>
  add(meal: NewMeal): Promise<Meal>
  /** Changes a meal. Resolves to null if there is no meal with that id. */
  update(id: string, changes: MealChanges): Promise<Meal | null>
}
