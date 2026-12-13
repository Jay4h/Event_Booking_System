# Event Ticket Booking System

Incubyte assessment project, a MERN stack app with two folders:

- `Event_Booking_Backend`: Node.js, Express, TypeScript, Mongoose, tested with Vitest
- `Event_Booking_Frontend`: Vite, React, TypeScript, Tailwind CSS, PrimeReact 11 (styled, Aura theme), TanStack React Query

Requires Node.js 20+ (built with Node 24). MongoDB is only needed once features use it. `GET /health` works without it.

## Screenshots

### Landing Page
![Landing page](docs/screenshots/landing.jpg)

### Search Events
![Search events](docs/screenshots/search-events.jpg)

### Event Details & Booking
![Event details](docs/screenshots/event-details.jpg)

### My Bookings
![My bookings](docs/screenshots/my-bookings.jpg)

### Manage Events (Admin)
![Manage events](docs/screenshots/manage-events.png)

### Login
![Login page](docs/screenshots/login.png)

## Setup (Windows PowerShell)

```powershell
cd Event_Booking_Backend
npm install
Copy-Item .env.example .env
cd ..\Event_Booking_Frontend
npm install
Copy-Item .env.example .env
cd ..
```

Then edit the `.env` files with your real values. They are git-ignored. The backend
allows requests from `http://localhost:5173` by default; set `FRONTEND_ORIGIN` to
your frontend's exact origin when running it elsewhere.

PrimeReact 11 needs a PrimeUI license key (a free Community license covers individuals and
students). Put it in `Event_Booking_Frontend/.env.local` as `VITE_PRIMEUI_LICENSE=...`;
without it the app works but shows PrimeReact's license notice.

## Backend

```powershell
cd Event_Booking_Backend
npm run dev      # start with reload on http://localhost:5000
npm test         # run Vitest
npm run build    # compile TypeScript to dist/
npm start        # run the compiled build
```

To check it's running: `Invoke-RestMethod http://localhost:5000/health` returns `status: ok`.

## Frontend

```powershell
cd Event_Booking_Frontend
npm run dev      # Vite dev server on http://localhost:5173
npm run build    # type-check and build to dist/
npm run preview  # serve the production build
```

## My AI Usage

### Tools I used

- **Claude Code** (Claude Opus 5.5) in the Claude desktop app, for nearly all of the work:
  planning, writing code and tests, running the test suites and builds, and reviewing changes.
- **Claude Code subagents**, started from the main session, for side tasks that could run in
  parallel: reading the PrimeReact 10 and 11 documentation, and building the backend pagination
  and single-event endpoints while the main session worked on the frontend.
- **The desktop app's built-in browser**, which Claude drove to check the running app against
  my local backend: logging in, filtering, booking, cancelling, keyboard use and phone-size layouts.
  It was also used to capture the phone screenshots on the landing page.

The full conversation from the UI and pagination session is in
[`prompts/chat-history.md`](prompts/chat-history.md) (exported from Claude Code, with
credentials and personal details redacted).

### How I used them

- **Project setup:** Claude scaffolded the Express + TypeScript backend (app separate from server
  start-up, a `GET /health` route, Vitest + Supertest) and the Vite + React + Tailwind frontend,
  wrote the `.gitignore`, the `.env.example` files and the first README.
- **Features with test-driven development:** for signup/login (JWT, password hashing,
  validation), event creation and listing, booking and logout, I asked Claude to write the whole
  batch of tests for a feature first, run them to see them fail for the right reason, and only
  then write production code in proper layers (validators, services, controllers, routes) until
  the suite was green. I reviewed and committed each feature myself.
- **UI library migration:** I asked Claude to bring PrimeReact into the existing design. It
  first used PrimeReact 10 in unstyled mode, then, at my request, migrated everything to
  PrimeReact 11 (styled, size small): dialogs, account menu, selects, inputs, date-range picker,
  paginator, layout toggle, admin DataTable and a bottom-left toaster. Before switching it
  flagged that v11 needs a PrimeUI license key, and I chose to get one.
- **Product changes I directed:** a landing page and a separate Search events page with one
  filter bar instead of several overlapping ones; server-side pagination with React Query
  (backend `page`, `limit`, `sort` and `q` on `/api/events/search`, plus `GET /api/events/:id`);
  grid/compact/list layouts; cards that open the event page; a how-it-works section, an FAQ
  accordion and phone mockups made from real phone-size screenshots of the app.
- **Review and fixes:** I ran Claude's code review on the changes and asked it to remove unused
  code and fix what it found (stale seat counts after cancelling, out-of-range pages, an
  unbounded `page` parameter, keyboard logout). It also fixed phone-size dialogs and flaky tests,
  and diagnosed the Render deploy failure (build-time packages were dev-only dependencies).
- **Commits:** I decided when to commit and push; Claude wrote the commit messages, marked with
  a co-author line.

### Reflection

AI changed my role from typing most of the code to directing and reviewing it. The biggest
gains were speed on wide, repetitive changes (migrating every component to a new UI library,
updating dozens of tests) and having tests written first, which made it safe to change a lot at
once: when the PrimeReact migration broke things, the failing tests showed exactly where.

It was not hands-off. I still had to make the product decisions (layout, which features to
keep, whether to pay the licensing cost of PrimeReact 11), spot problems in the running app
myself (the calendar that wouldn't close, the cancel button on an already-cancelled booking,
oversized dialogs on phones), and read the diffs before committing. A few AI suggestions were
wrong at first, such as one review finding that turned out not to be a bug, and testing in a
real browser caught issues the unit tests didn't. Overall it let me deliver much more in the
same time, as long as I kept the decisions and the final review with me.
