import path from 'path'
import { createApp } from './app'
import { JsonFileMealStore } from './meals/jsonFileStore'
import { JsonFileMemberStore } from './members/jsonFileStore'

const port = Number(process.env.PORT) || 4000
const dataDir = path.join(process.cwd(), 'data')
const membersFile = process.env.DATA_FILE || path.join(dataDir, 'members.json')
const mealsFile = process.env.MEALS_FILE || path.join(dataDir, 'meals.json')

createApp({
  memberStore: new JsonFileMemberStore(membersFile),
  mealStore: new JsonFileMealStore(mealsFile),
}).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`)
  console.log(`Storing family members in ${membersFile}`)
  console.log(`Storing meals in ${mealsFile}`)
})
