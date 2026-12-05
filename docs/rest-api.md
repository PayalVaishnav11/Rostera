# REST API

The API is served by the same Next.js Node.js server as the web app. Base path: `/api/v1`. It uses Clerk session authentication and the same `ADMIN`, `POD_LEAD`, and `EMPLOYEE` access rules as the UI.

## Postman setup

1. Start the app with `npm run dev` and sign in through the browser as the user you want to test.
2. In Postman, import `http://localhost:3000/api/v1/openapi.json` as an OpenAPI 3.1 collection.
3. For authenticated requests, choose **Bearer Token** and supply a short-lived Clerk session token for that signed-in test user. In a local dev browser, obtain it from the Clerk client session (`await window.Clerk.session.getToken()`) using the browser console. Never use or share the Clerk secret key as an API bearer token. REST data endpoints require the explicit Bearer header; they do not use ambient cookies.
4. Set `Content-Type: application/json` for POST/PATCH bodies.
5. Test `GET /api/v1/me` first. It returns the app role bound to the session. Use separate invited accounts to verify admin, pod-lead, and employee scope.

Unauthenticated data API calls return `401`; an authenticated but unauthorized operation returns `403`; missing resources return `404`; validation/conflict responses use `400`/`409`.

## Endpoints

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/me` | Any signed-in app user | Current account, role, employee link |
| GET | `/api/v1/pods` | Signed-in; scope-limited | List permitted pods |
| GET, POST | `/api/v1/employees` | Scoped read; admin create | Employees and weekly-off preference |
| GET, POST | `/api/v1/brands` | Admin | Brand catalog |
| GET, POST | `/api/v1/processes` | Admin | Process catalog |
| GET, POST | `/api/v1/brand-process-rules` | Admin | Operating calendar and minimum staffing |
| GET, POST | `/api/v1/assignments` | Scoped read; admin write | Employee-to-brand-process allocation |
| DELETE | `/api/v1/assignments/{id}` | Admin | Remove allocation |
| GET, POST | `/api/v1/holidays` | Scoped read; admin write | Public holiday records |
| POST | `/api/v1/holidays/sync` | Admin | Sync India holidays for a year |
| GET, POST | `/api/v1/availability` | Scoped read; admin/pod lead write | Hard availability records |
| DELETE | `/api/v1/availability/{employeeId}/{date}` | Admin or in-scope pod lead | Remove an availability record and revalidate |
| POST | `/api/v1/rosters` | Admin | Generate a month (`year`, `month`) |
| GET | `/api/v1/rosters/{period}` | Scoped read | Read a month; `period` uses `YYYY-MM` |
| POST | `/api/v1/rosters/{year}-{month}/publish` | Admin | Publish a generated roster |
| PATCH | `/api/v1/roster-days` | Admin or in-scope pod lead | Change one employee/day and revalidate |
| GET, POST | `/api/v1/leave-requests` | Scoped read; signed-in submit | List or submit leave/comp-off requests |
| PATCH | `/api/v1/leave-requests/{id}` | Admin or in-scope pod lead | Approve or reject a pending request |
| POST | `/api/v1/invitations` | Admin | Invite user and assign app role |
| GET | `/api/v1/openapi.json` | Public schema only | Import API into Postman |

## Examples

Generate a monthly roster (admin):

```http
POST http://localhost:3000/api/v1/rosters
Authorization: Bearer {{clerk_session_token}}
Content-Type: application/json

{"year":2026,"month":12}
```

Read a role-scoped roster:

```http
GET http://localhost:3000/api/v1/rosters/2026-12
Authorization: Bearer {{clerk_session_token}}
```

Create an employee (admin):

```http
POST http://localhost:3000/api/v1/employees
Authorization: Bearer {{clerk_session_token}}
Content-Type: application/json

{"name":"Morgan Lee","role":"Associate","podId":"pod-id","preferredWeeklyOff":0}
```

Submit a leave request (signed-in account linked to an employee):

```http
POST http://localhost:3000/api/v1/leave-requests
Authorization: Bearer {{clerk_session_token}}
Content-Type: application/json

{"startDate":"2026-12-18","endDate":"2026-12-19","kind":"LEAVE","reason":"Personal leave"}
```

Approve it (admin or that employee's pod lead):

```http
PATCH http://localhost:3000/api/v1/leave-requests/{{request_id}}
Authorization: Bearer {{clerk_session_token}}
Content-Type: application/json

{"decision":"APPROVED","decisionNote":"Approved; pod coverage checked."}
```

Sync India holidays (admin):

```http
POST http://localhost:3000/api/v1/holidays/sync
Authorization: Bearer {{clerk_session_token}}
Content-Type: application/json

{"year":2026}
```

## Response envelope

Successful resource responses use `{ "data": ... }`. Roster generation also returns a `summary` with hard-conflict and soft-note counts. Errors use `{ "error": { "message": "..." } }`.

The API is versioned at `/api/v1`. Server Actions remain the UI's internal mutation transport; the REST handlers share Prisma services and enforce authorization independently, so Postman clients do not call Server Action internals.
