import path from 'path'
import { createApp } from './app'
import { JsonFileMemberStore } from './members/jsonFileStore'

const port = Number(process.env.PORT) || 4000
const dataFile =
  process.env.DATA_FILE || path.join(process.cwd(), 'data', 'members.json')

createApp({ memberStore: new JsonFileMemberStore(dataFile) }).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`)
  console.log(`Storing family members in ${dataFile}`)
})
