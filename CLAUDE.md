# CLAUDE.md — do_an_fe (Frontend)

React SPA for the university credit-registration system. It serves two audiences from one app: **students** (register for classes, view schedule/grades) and **admins** (manage courses, sections, students, grades, registration slots, settings). Pairs with the NestJS backend in `../do_an_tot_nghiep` (GitHub `do_an_tot_nghiep`).

## Stack
- **React 18** + **Vite 6**, TypeScript.
- **react-router 7** for routing (imported from `react-router`, not `react-router-dom`).
- **Tailwind CSS 4** (via `@tailwindcss/vite`) + **Radix UI** primitives — the `src/app/components/ui/*` folder is a shadcn-style component library built on Radix.
- **axios** for HTTP, **react-hook-form** for forms, **sonner** for toasts, **recharts** for dashboard charts, **lucide-react** icons.

## Commands
```bash
npm install
npm run dev        # vite dev server; proxies /api → backend
npm run build      # tsc -b && vite build
npm run preview    # preview production build
```
No test or lint script is configured.

### Talking to the backend
`vite.config.ts` proxies `/api` to `VITE_API_URL` (default `http://localhost:3000`). For an ngrok backend:
```bash
VITE_API_URL=https://<your-ngrok-host> npm run dev
```
The proxy injects `ngrok-skip-browser-warning: true`. The axios client (`src/app/api/http.ts`) uses `baseURL: "/"`, so all API paths must start with `/api/...`.

## Layout (`src/app`)
- `App.tsx` — all routes + auth guards (see below).
- `api/` — one module per backend resource (`authApi`, `usersApi`, `coursesApi`, `classSectionsApi`, `registrationsApi`, `registrationSlotsApi`, `gradesApi`, `dashboardApi`, `settingsApi`) plus the shared `http.ts` axios instance.
- `pages/` — student pages (Login, Dashboard, Register, BatchResult, MySchedule, SearchClass, SearchCourse, Grades, Profile); `pages/admin/` — admin pages (Login, Dashboard, Courses, ClassSections, RegistrationSlots, Students, Grades, Settings).
- `components/` — `UserShell` / `AdminShell` layout wrappers, `WeekTimeline`, `PaginationControls`, and `components/ui/*` (Radix-based primitives — prefer reusing these over new ones).
- `lib/` — React context providers: `auth.tsx` (role + token), `semesterStore.tsx`, `registrationStore.tsx`. Also `mockData.ts` / `adminMockData.ts` (legacy mock data — real data comes from `api/`).
- `hooks/` — e.g. `useDebounce`.
- `styles/` — Tailwind + global/theme/font CSS.

## Auth & routing model
- JWT is stored in `localStorage` as `accessToken`. The axios **request interceptor** attaches it as `Bearer`; the **response interceptor** clears it and redirects to `/login` on `401` (unless already on a login page).
- Role lives in the `AuthProvider` (`lib/auth.tsx`), values `"student" | "admin" | null`.
- `App.tsx` defines route guards: `StudentRoute` / `AdminRoute` (require role, wrap in the matching Shell), `StudentLoginGuard` / `AdminLoginGuard` (bounce logged-in users away from login pages), and `RootRedirect` (sends `/` and unknown routes to the right home by role).
- Students live under `/dashboard`, `/register`, `/schedule`, `/grades`, etc.; admins under `/admin/*`. Adding a page = add an `api/` call + a `pages/` component + a guarded `<Route>` in `App.tsx`.

## Conventions
- Path alias `@` → `src` (configured in `vite.config.ts`); component imports in `app/` mostly use relative paths.
- UI strings and comments are in Vietnamese — match surrounding code.
- Build the UI from existing `components/ui/*` primitives and Tailwind classes; use `clsx` + `tailwind-merge` (see `components/ui/utils.ts`) for conditional classes.
- The registration result page is reached at `/batch/:batchId` — registration is async on the backend (queued), so the flow is: submit on `Register`, then poll/inspect the batch on `BatchResult`.
