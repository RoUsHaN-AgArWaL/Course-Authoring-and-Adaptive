# GLA University Mathura — PATHLAB

PATHLAB is a university-facing course authoring and adaptive learning studio for **GLA University Mathura**. It helps faculty draw branching course graphs, define transparent adaptive rules, create student profiles, and simulate how different learners travel through the same course.

## What is included

The demo includes an Academic Dashboard, GLA Course Catalogue, React Flow Faculty Authoring Studio, Student Profiles, Academic Routing Rules, Student Journey Simulation, and graph validation. It comes preloaded with **CSE-101: Programming Fundamentals**, mapped to B.Tech Computer Science & Engineering, Semester II, plus three editable sample learners:

- Aarav Sharma — score 28, Slow pace, routed through Academic Support Lab.
- Meera Singh — score 56, Normal pace, routed through Programming Lab Practice.
- Riya Verma — score 86, Fast pace, routed through Extension: Problem Solving.

The graph, rules, and profiles are stored in JSON files under `server/data`, so the data persists after the server restarts.

## Local setup

Requirements: Node.js 18+ and npm.

```bash
npm install
npm --prefix client install
npm run dev
```

The development setup starts the Express API on `http://localhost:3000` and the Vite client on `http://localhost:5173`. Open the Vite URL while developing. The Vite server proxies `/api` requests to Express.

To build and run the production-style server locally:

```bash
npm run build
npm start
```

The Express server serves the built frontend from `client/dist` on port 3000. Set `PORT` to use another port.

## Architecture for a college viva

The browser contains a React single-page dashboard. React Flow owns the draggable graph canvas, module handles, pan/zoom controls, minimap, and connection gestures. The client calls `client/src/services/api.js`, which keeps the REST calls in one place. App state contains only the current view, editor draft, selection, and simulation animation step.

The Express server exposes the required REST resources: courses, learners, rules, simulations, and validation. `server/services/dataStore.js` owns safe JSON reads and atomic temporary-file writes. `server/services/rulesEngine.js` evaluates a small supported set of comparisons (`lt`, `lte`, `eq`, `between`, `gte`, `gt`) without `eval()` or arbitrary code execution. `server/services/graphService.js` validates nodes and edges, finds unreachable modules, detects cycles, and walks the graph for simulation. This separation makes the rules and graph logic testable without the UI.

A simulation starts at the graph's Start node. At each module it collects valid outgoing edges, checks rules in priority order, selects the first matching target that is actually connected, or falls back to the first outgoing edge. It records route nodes, selected edges, matched rules, explanations, and warnings. A visited-node set plus a maximum step count prevents infinite loops.

## API surface

- `GET /api/courses`, `GET /api/courses/:id`, `POST /api/courses`, `PUT /api/courses/:id`, `DELETE /api/courses/:id`
- `GET /api/learners`, `GET /api/learners/:id`, `POST /api/learners`, `PUT /api/learners/:id`, `DELETE /api/learners/:id`
- `GET /api/courses/:id/rules`, `PUT /api/courses/:id/rules`
- `POST /api/simulations/run`
- `POST /api/courses/:id/validate`
- `GET /api/health`

## Completed features

The dashboard uses actual API data for course/module/profile counts. Course CRUD, learner CRUD, editable rules, React Flow authoring, graph persistence, node-type styling, safe rules, simulation controls, route highlighting, validation warnings, responsive layout, loading state, success/error feedback, and the sample demonstration data are implemented.

## Known limitations

This is intentionally a local mini-project. It has no authentication, collaboration, file uploads, database migrations, or multi-user conflict resolution. JSON storage is appropriate for a demonstration but not for high-concurrency production use. The graph UI uses a single source and target handle per node, and the rules editor focuses on the supported comparison fields rather than allowing arbitrary expressions.

## Verification notes

The implementation was verified with dependency installation, a Vite production build, Express startup, REST smoke requests for courses/learners/validation/simulation, and a code-level review of the main CRUD and simulation flows. The included `server/data` files can be deleted to restore the seed data; the next server start recreates them from the seed definitions.
