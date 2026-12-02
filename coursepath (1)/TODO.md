# Course Authoring and Adaptive Path — Delivery Checklist

## 1. Full-stack foundation and persistence
- [x] The project uses a simple React/Vite frontend and Node/Express backend with JavaScript only.
- [x] The backend persists courses, graph nodes, graph edges, learner profiles, rules, and simulation history in organized JSON files so data survives server restarts.
- [x] The server handles JSON parsing, CORS/dev serving, static production serving, basic input validation, JSON error responses, and appropriate HTTP status codes.
- [x] The frontend exposes loading, empty, success, and error states for API-backed views.

## 2. Instructor dashboard and navigation
- [x] The dashboard displays actual totals for courses, course modules, learner profiles, and simulations performed.
- [x] The dashboard lists recently edited courses and provides quick actions to create a course and start a simulation.
- [x] The interface is responsive with a persistent desktop navigation rail and a mobile-friendly stacked layout.

## 3. Course management
- [x] Instructors can create a course with a title and description, view all saved courses, open and edit a course, save changes, and delete a course after confirmation.
- [x] A preloaded course named `Introduction to Programming` demonstrates branching learning paths.
- [x] Course drafts can be saved even when validation warnings exist.

## 4. Course authoring studio
- [x] The studio uses React Flow with draggable module nodes and connectable edges.
- [x] Each module stores title, short description, type (`Start`, `Lesson`, `Quiz`, `Revision`, or `End`), and optional difficulty.
- [x] Instructors can add, move, select, edit, delete, and save modules and connections; reopen saved graphs; zoom, pan, and fit the graph.
- [x] Start, lesson, quiz, revision, and end nodes have clear visual distinctions, and branch connections are visually understandable.
- [x] The studio provides a toolbar and module details panel.

## 5. Adaptive rules engine
- [x] Learner attributes include average quiz score (0–100), preferred pace (`Slow`, `Normal`, `Fast`), completed modules, and optional difficulty preference.
- [x] Instructors can create and edit multiple ordered rules using a documented safe format with supported comparisons; arbitrary code and `eval()` are not used.
- [x] The engine evaluates rules in priority order, explains which rule matched and why, and follows a default outgoing connection when no rule matches.
- [x] The sample course demonstrates low-score revision, medium-score practice, and high-score advanced routing.

## 6. Learner profile management
- [x] Instructors can create, edit, delete, and view learner profiles.
- [x] Profiles store learner name, quiz score, pace, completed modules, and difficulty preference where appropriate.
- [x] At least three editable sample profiles exist: beginner/low score, intermediate/average score, and advanced/high score.

## 7. Path simulation
- [x] The instructor can select a course and learner and click `Simulate Learning Path`.
- [x] Simulation starts from the Start module, follows real graph connections, evaluates adaptive rules at branching points, and returns different routes for different sample learners.
- [x] The UI highlights visited nodes and selected edges, animates one step at a time, and shows a readable route sequence.
- [x] Controls include Play, Pause, Next Step, Reset, and Run Full Simulation where practical.
- [x] Results show learner name, selected route, modules visited, matched rules, final destination, and validation warnings.
- [x] Infinite loops are prevented with a maximum-step limit and visited-node checks; missing connections and unreachable End modules are handled gracefully.

## 8. Graph validation
- [x] Validation checks for a Start node, an End node, titled modules, missing connections, invalid branch targets, unreachable modules, and cycles that could cause infinite simulation.
- [x] Warnings include clear suggestions and do not block saving drafts.
- [x] The required API endpoints exist for courses, learners, course rules, simulation, and validation.

## 9. Documentation and verification
- [x] `README.md` contains install/run commands for frontend and backend, architecture explanation for a college viva, completed features, known limitations, and verification notes.
- [x] The application starts on the configured runtime port and serves the route manifest at `/manus-routes.json`.
- [x] Main workflows are exercised through API smoke tests and code inspection; unresolved issues are reported honestly.
