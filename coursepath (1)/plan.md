# Course Authoring and Adaptive Path — Implementation Plan

## Implementation approach

Build a compact full-stack mini-project with a Vite React client and a single Express server. The server owns JSON-file persistence in `server/data`, exposes the required REST APIs, runs the safe adaptive rule evaluator, runs graph validation, and executes simulations against the stored graph. The client uses React hooks and `@xyflow/react` for the authoring studio, calls the REST API through a small service module, and keeps only transient editor/simulation UI state in memory.

The preloaded `Introduction to Programming` course will contain a linear foundation followed by a score-based branching assessment. Rules are explicit data records with supported fields/operators rather than executable code. Simulation will walk real node/edge IDs, record matched rules and reasons, guard against cycles with a visited set and maximum step count, and return a result the UI can animate step-by-step.

The app will use a single-page dashboard shell with view switching for Overview, Courses, Studio, Learners, Rules, and Simulation. This keeps navigation simple for a college demo while giving each required capability a clear surface. The authoring studio will use a three-column layout: toolbar/canvas, selected-module inspector, and validation/simulation context. On smaller screens the columns stack and the sidebar becomes a top navigation strip.

## Project structure

- `client/`: Vite React application.
  - `src/App.jsx`: dashboard shell, page state, data loading, CRUD actions, simulation controls.
  - `src/components/`: reusable sidebar, stat cards, graph canvas, module inspector, modal/form, and reusable UI pieces.
  - `src/services/api.js`: fetch helpers for courses, learners, rules, simulation, and validation.
  - `src/styles/index.css`: visual system, responsive layout, graph node styling, transitions.
  - `public/manus-routes.json`: route manifest for the single-page application.
- `server/`: Express REST API.
  - `app.js`: server boot, middleware, routes, static production serving.
  - `services/dataStore.js`: safe JSON read/write and seed initialization.
  - `services/rulesEngine.js`: supported condition evaluation and default-routing logic.
  - `services/graphService.js`: validation and graph simulation utilities.
  - `data/*.json`: persistent courses, learners, and simulation history.
- `package.json`: one-command install/dev/build/start scripts.
- `README.md`: local setup, architecture, viva explanation, features, limitations, and verification notes.

## Design direction

Three possible styles were considered: **quiet academic instrument** (0.07), **editorial learning atlas** (0.06), and **neon productivity cockpit** (0.04). The chosen direction is **quiet academic instrument**.

- **Design Movement:** modern editorial SaaS dashboard with the calm precision of a university lab instrument.
- **Core Principles:** information hierarchy over decoration; visible system state; generous whitespace around dense graph data; every action should explain its result.
- **Color Philosophy:** warm paper-like background and white surfaces make the interface feel approachable, while ink navy anchors the product as trustworthy and serious. A crisp mint accent marks progress and active simulation; amber and coral are reserved for warnings and branching signals.
- **Layout Paradigm:** a persistent left rail for orientation, then asymmetric workspace sections that pair a large working canvas with compact contextual panels rather than a uniform card grid.
- **Signature Elements:** small uppercase section labels; thin connector lines and colored node edge bars; compact “signal” pills for status, pace, rule matches, and validation.
- **Interaction Philosophy:** prefer direct manipulation (drag nodes, click a learner, step a simulation) and show small feedback messages after every save, validation, or simulation action.
- **Animation:** use 160–240ms fades and lifts for cards, a subtle pulse on the currently simulated node, and a calm progress sweep through route steps. Avoid distracting continuous motion.
- **Typography System:** use a system sans stack for high legibility, with strong 12px uppercase labels, 14–16px body copy, and 28–40px display numbers. Headings are tight and confident; body copy is short and instructional.
- **Brand Essence:** a visual lab for designing adaptive learning journeys; precise, teachable, dependable.
- **Brand Voice:** practical and encouraging. Example lines: “Map the next useful step.” and “This learner takes the revision branch because the score is below 40.”
- **Wordmark & Logo:** a small square mark made of three connected blue nodes, paired with the wordmark “PATHLAB”.
- **Signature Brand Color:** `#2F6BFF`, a focused cobalt blue used for primary actions and selected graph routes.

## Required behavior coverage

The implementation includes dashboard statistics derived from API data, course and learner CRUD, a saved React Flow graph with typed nodes and edges, rule CRUD, sample data, safe ordered rule evaluation, animated path simulation controls, validation warnings, draft saving, responsive behavior, loading/error/empty states, and a README with run commands. Incomplete drafts remain saveable; validation is advisory and clearly surfaced.
