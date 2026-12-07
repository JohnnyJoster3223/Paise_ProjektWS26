# Paise_ProjektWS26


Semesterproject for Principles of AI-based Software Engineering


Reiter, Sapototzky, Weidinger
---
# Smart Task Manager – Intelligent Task Planning to Overcome Procrastination

**The Smart Task Manager is an intelligent task management app designed to help people overcome procrastination, organize their daily routines more efficiently, and make the most of their available time.** At its core, the app combines traditional task management with automated, algorithm-based prioritization and structured daily planning.

Users can create and manage individual tasks, which are then evaluated, weighted, and automatically prioritized by an intelligent algorithm. Based on this prioritization, the app helps distribute upcoming tasks throughout the day, creating a clear and organized daily schedule. This not only simplifies everyday organization but also reduces the mental burden caused by overwhelming to-do lists and constant decisions about what to work on next.

**A key focus of the app is actively combating procrastination.** Instead of overwhelming users with a long list of unorganized tasks, the Smart Task Manager provides clarity and guidance, helping them focus on the most important activities at any given moment. Automated planning aims to minimize decision-making barriers, make productive work easier, and encourage consistent task completion.

The app is primarily designed for people who struggle with self-organization, time management, or postponing important responsibilities. At the same time, it offers a practical solution for anyone looking to create a more structured, intentional, and productive daily routine.

**The ultimate goal of the Smart Task Manager is to transform a simple to-do list into an intelligent daily companion that goes beyond managing tasks, actively helping people take action and consistently work toward achieving their personal goals.**

## Target Audience

- **People Struggling with Procrastination** – Overcoming task avoidance and building productive routines.
- **Students & University Students** – Managing assignments, exams, deadlines, and study schedules.
- **Freelancers & Entrepreneurs** – Organizing projects, deadlines, and multiple responsibilities.
- **Busy Individuals** – Balancing personal responsibilities, work, and everyday tasks.



## Getting Started

The app runs entirely in the browser and stores its data locally (IndexedDB). There is no backend and no account.

### Prerequisites

- **Node.js 26** (current LTS). The exact major is pinned in `.nvmrc`; with [nvm](https://github.com/nvm-sh/nvm) or [nvm-windows](https://github.com/coreybutler/nvm-windows) run `nvm install` / `nvm use` (nvm-windows: `nvm install 26` and `nvm use 26`).
- **npm**, which ships with Node.js.
- A current desktop browser (Chrome, Edge, Firefox, or Safari).

### Installation

```bash
git clone https://github.com/JohnnyJoster3223/Paise_ProjektWS26.git
cd Paise_ProjektWS26
npm ci
```

### Configuration

None needed. The app has no credentials or required settings. Any future setting is read from Vite environment variables (`VITE_*` in a `.env.local` file, which Git ignores) and documented here.

### Start the app

```bash
npm run dev
```

Open the URL Vite prints (by default <http://localhost:5173>). The app opens on **Plan**, showing the current Monday–Sunday week. Choose an earlier or later week with the arrows or date picker. Add availability to individual days, then select **Generate weekly schedule** to redistribute open tasks across all upcoming availability windows. Earlier dates remain visible as history. Switch to **Tasks** to manage your task list.

To check a production build locally: `npm run build`, then `npm run preview`.

### Scripts

| Command                | What it does                                          |
| ---------------------- | ----------------------------------------------------- |
| `npm run dev`          | Start the development server with hot reload          |
| `npm test`             | Run the test suite once (Vitest)                      |
| `npm run test:watch`   | Run the tests in watch mode                           |
| `npm run typecheck`    | Type-check the project (TypeScript, strict)           |
| `npm run lint`         | Lint, including the architecture tier boundaries      |
| `npm run format`       | Format the code with Prettier                         |
| `npm run format:check` | Check formatting without changing files               |
| `npm run build`        | Type-check and build the production bundle to `dist/` |
| `npm run preview`      | Serve the production build locally                    |
| `npm run check`        | Run everything CI runs, in CI's order                 |

Before opening a pull request, run `npm run check`. CI (GitHub Actions) runs the same steps (typecheck, lint, format check, tests, and build) on every pull request into `phase-3/mvp` and `main`.

### Project layout

The source tree follows the four tiers of the architecture (see `docs/implementation.md`):

| Folder              | Tier         | Contents                                          |
| ------------------- | ------------ | ------------------------------------------------- |
| `src/components/`   | Presentation | Views, layout, shadcn/ui primitives               |
| `src/application/`  | Application  | The Plan module (all records and writes), its provider, `usePlan` and `useDailyScheduleView`, the clock |
| `src/domain/`       | Domain Core  | Pure validation, priority and scheduling logic, no dependencies |
| `src/repositories/` | Persistence  | The `PlanStorage` port, its Dexie adapter, an in-memory adapter for tests, and their shared contract suite |
