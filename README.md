# Family Meal Planner

Plan meals for every day based on who is in and what they like, then do the online shop.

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
  src/        Express app (app.ts), entry point (index.ts), members/ (store + routes)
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
| GET    | `/api/meals`         | Lists meals, each with `likedBy` (ids of the members who like it)    |
| POST   | `/api/meals`         | Adds a meal from `{ "title": "...", "likedBy": ["<member id>"] }` (title 1 to 100 characters, trimmed; `likedBy` optional, ids must be existing members) |

Data is stored in JSON files: family members in `data/members.json` (change with `DATA_FILE`) and meals in `data/meals.json` (change with `MEALS_FILE`). Storage sits behind the `MemberStore` and `MealStore` interfaces, so it can be swapped for a database later.

## Pages

| Path      | What it does                                                    |
| --------- | --------------------------------------------------------------- |
| `/`       | Family members: add, rename and remove                          |
| `/meals`  | Meals: add a meal and tick which family members like it         |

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
