# Family Meal Planner

## Stack

| Area  | Tech                                  |
| ----- | ------------------------------------- |
| Language | TypeScript                         |
| Frontend | Next.js (pages router), Tailwind CSS |
| Backend  | Node.js, Express                   |
| Tests    | Jest, React Testing Library, supertest |

## Layout

```
pages/        Next.js pages
components/   React components
lib/          Frontend helpers (API calls)
styles/       Tailwind entry (globals.css)
__tests__/    Frontend tests (Jest + RTL)
server/
  src/        Express app (app.ts), entry point (index.ts), and members/, meals/, plan/ (store + routes each)
  tests/      Backend tests (Jest + supertest)
data/         Saved data, created at runtime (git-ignored)
```

## Getting started

```bash
npm install
cp .env.example .env.local   # optional, defaults work for local dev
npm run dev
```

- Web: http://localhost:3000
- API: http://localhost:4000 (health check at `/api/health`)

Requests to `/api/*` on the web app are proxied to the Express server, so the frontend can call `/api/...` without CORS setup.

## API

| Method | Path                 | Description                                                          |
| ------ | -------------------- | -------------------------------------------------------------------- |
| GET    | `/api/health`        | Returns `{ "status": "ok" }`                                         |
| GET    | `/api/members`       | Lists family members                                                 |
| POST   | `/api/members`       | Adds a member from `{ "name": "..." }` (1 to 50 characters, trimmed) |
| PATCH  | `/api/members/:id`   | Renames a member from `{ "name": "..." }`; 404 if the id is unknown  |
| DELETE | `/api/members/:id`   | Removes a member (204); 404 if the id is unknown                     |
| GET    | `/api/meals`         | Lists meals, each with `likedBy` (ids of the members who like it) and `ingredients` |
| POST   | `/api/meals`         | Adds a meal from `{ "title": "...", "likedBy": ["<member id>"], "ingredients": ["..."] }` (title 1 to 100 characters, trimmed; `likedBy` and `ingredients` optional; ids must be existing members; up to 50 ingredients of 100 characters each, blanks dropped) |
| PATCH  | `/api/meals/:id`     | Changes a meal. Send any of `title`, `likedBy`, `ingredients`; fields left out stay as they are. Same rules as POST; 404 if the meal doesn't exist |
| GET    | `/api/plan`          | Lists the meals planned on the calendar in date order. Optional `from` and `to` (`YYYY-MM-DD`, inclusive) limit the range |
| POST   | `/api/plan`          | Plans a meal on a day from `{ "date": "YYYY-MM-DD", "mealId": "<meal id>" }`; the date must be real and the meal must exist. A day can have more than one meal |
| DELETE | `/api/plan/:id`      | Takes a planned meal off the calendar (204); 404 if the id is unknown |
| GET    | `/api/attendance`    | Lists the days that have someone in for dinner, as `{ "date", "memberIds" }` in date order. Optional `from` and `to` (`YYYY-MM-DD`, inclusive) |
| GET    | `/api/attendance-default` | Returns `{ "memberIds": [...] }`, the people who are usually in for dinner |
| PUT    | `/api/attendance-default` | Sets who is usually in from `{ "memberIds": ["<member id>"] }`, replacing the list. Ids must be existing members; an empty list clears it |
| PUT    | `/api/attendance/:date` | Sets who is in for dinner on a day from `{ "memberIds": ["<member id>"] }`, replacing what was there. Ids must be existing members; an empty list clears the day |

Data is stored in JSON files: family members in `data/members.json` (change with `DATA_FILE`), meals in `data/meals.json` (`MEALS_FILE`), the calendar in `data/plan.json` (`PLAN_FILE`) who is in for dinner in `data/attendance.json` (`ATTENDANCE_FILE`) and who is usually in in `data/attendance-default.json` (`ATTENDANCE_DEFAULT_FILE`). Storage sits behind the `MemberStore`, `MealStore`, `PlanStore` and `AttendanceStore` interfaces, so it can be swapped for a database later.

## Pages

| Path      | What it does                                                    |
| --------- | --------------------------------------------------------------- |
| `/`       | Home: this week (Monday to Sunday) laid out like a menu, with a **Next week ›** button to see the following week (and **‹ This week** to come back). **Edit** on a day lets you tick who is in for dinner (no meal needed), add a meal to it or take one off |
| `/calendar` | A month calendar. Click **+** on a day to say who is in for dinner and add a meal from the list, or create a new meal right there. **×** takes a meal off a day |
| `/family` | Family members: add, rename and remove, and tick who is usually in for dinner |
| `/meals`  | Meals: add a meal with its ingredients, tick who likes it, and edit it later |

All pages have Calendar, Family and Meals links at the top.

## Scripts

| Script               | What it does                                  |
| -------------------- | --------------------------------------------- |
| `npm run dev`        | Run the web app and API together with reload  |
| `npm run build`      | Build the Next.js app and compile the API     |
| `npm start`          | Run the production builds of both             |
| `npm test`           | Run frontend and backend tests                |
| `npm run test:web`   | Frontend tests only                           |
| `npm run test:api`   | Backend tests only                            |
| `npm run lint`       | Lint with ESLint (Next.js config)             |
| `npm run typecheck`  | Type-check the web app and the server         |

### Meal suggestions

When you add a meal to a day, tick who is in for dinner first. Meals that everyone who is in likes are listed at the top as suggestions. Nothing is ever hidden: the other meals are still listed below, and with nobody ticked every meal is listed with no suggestions.

### Usual attendees

On the Family page you can tick who is usually in for dinner. When you open a day that has nobody picked (Edit on the weekly menu, or + on the calendar), those people are ticked for you and saved, and you can untick anyone. Days that already have people are never changed, and changing the usual list doesn't change days that are already set.
