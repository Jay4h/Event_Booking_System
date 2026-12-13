# Event Ticket Booking System

Incubyte assessment project, a MERN stack app with two folders:

- `Event_Booking_Backend`: Node.js, Express, TypeScript, Mongoose, tested with Vitest
- `Event_Booking_Frontend`: Vite, React, TypeScript, Tailwind CSS

Requires Node.js 20+ (built with Node 24). MongoDB is only needed once features use it. `GET /health` works without it.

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

**Tool:** Claude Code (Claude Opus 5.5), in the Claude desktop app.

**What it helped with (project setup session):**

- Checked that the project folder was empty before starting. It held only an empty Git repo with no commits, and I confirmed it should be used.
- Scaffolded the backend: Express app in `src/app.ts`, kept separate from the startup code in `src/server.ts`, a `GET /health` route that doesn't need MongoDB, TypeScript build config, npm scripts, and a Vitest + Supertest smoke test.
- Scaffolded the frontend with `create-vite` (React + TS), removed the demo content, added Tailwind CSS v4 through `@tailwindcss/vite`, and made a placeholder page.
- Wrote the root `.gitignore`, the `.env.example` files (placeholders only), and this README.
- Ran the backend test and both production builds.

No assessment features were written in this session.

> **Reminder:** save the full chat transcript from this session for your AI-usage records.
