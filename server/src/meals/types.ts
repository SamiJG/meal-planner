export interface Meal {
  id: string
  title: string
  /** Ids of the family members who like this meal. */
  likedBy: string[]
}

export interface NewMeal {
  title: string
  likedBy: string[]
}

/** Where meals are kept. Swap the implementation to change storage. */
export interface MealStore {
  list(): Promise<Meal[]>
  add(meal: NewMeal): Promise<Meal>
}
