import path from 'path'
import { createApp } from './app'
import { JsonFileAttendanceDefaultStore } from './attendance/jsonFileDefaultStore'
import { JsonFileAttendanceStore } from './attendance/jsonFileStore'
import { JsonFileMealStore } from './meals/jsonFileStore'
import { JsonFileMemberStore } from './members/jsonFileStore'
import { JsonFilePlanStore } from './plan/jsonFileStore'

const port = Number(process.env.PORT) || 4000
const dataDir = path.join(process.cwd(), 'data')
const membersFile = process.env.DATA_FILE || path.join(dataDir, 'members.json')
const mealsFile = process.env.MEALS_FILE || path.join(dataDir, 'meals.json')
const planFile = process.env.PLAN_FILE || path.join(dataDir, 'plan.json')
const attendanceFile =
  process.env.ATTENDANCE_FILE || path.join(dataDir, 'attendance.json')
const attendanceDefaultFile =
  process.env.ATTENDANCE_DEFAULT_FILE || path.join(dataDir, 'attendance-default.json')

createApp({
  memberStore: new JsonFileMemberStore(membersFile),
  mealStore: new JsonFileMealStore(mealsFile),
  planStore: new JsonFilePlanStore(planFile),
  attendanceStore: new JsonFileAttendanceStore(attendanceFile),
  attendanceDefaultStore: new JsonFileAttendanceDefaultStore(attendanceDefaultFile),
}).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`)
  console.log(`Storing family members in ${membersFile}`)
  console.log(`Storing meals in ${mealsFile}`)
  console.log(`Storing the calendar in ${planFile}`)
  console.log(`Storing who is in for dinner in ${attendanceFile}`)
  console.log(`Storing who is usually in in ${attendanceDefaultFile}`)
})
