import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { ensureDataFiles, listCourses, listLearners, listSimulations, saveCourses, saveLearners, saveSimulations, makeId } from './services/dataStore.js';
import { simulateCourse, validateCourse } from './services/graphService.js';

ensureDataFiles();
const app = express();
const port = Number(process.env.PORT || 3000);
const clientDist = path.join(process.cwd(), 'client', 'dist');

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const sendError = (res, status, message) => res.status(status).json({ error: message });
const isNonEmpty = (value) => typeof value === 'string' && value.trim().length > 0;
const allowedPaces = new Set(['Slow', 'Normal', 'Fast']);
const allowedDifficulties = new Set(['Beginner', 'Intermediate', 'Advanced', 'Core', 'All learners']);
const allowedRuleFields = new Set(['quizScore', 'pace', 'difficultyPreference', 'completedCount']);
const allowedRuleOperators = new Set(['lt', 'lte', 'eq', 'between', 'gte', 'gt']);

function validateGraphPayload(payload) {
  if (payload.nodes !== undefined && !Array.isArray(payload.nodes)) return 'Course nodes must be an array.';
  if (payload.edges !== undefined && !Array.isArray(payload.edges)) return 'Course edges must be an array.';
  if (payload.rules !== undefined && !Array.isArray(payload.rules)) return 'Course rules must be an array.';
  if (Array.isArray(payload.nodes) && payload.nodes.some((node) => !node || !isNonEmpty(node.id) || typeof node.data !== 'object')) return 'Each course node needs an id and data object.';
  if (Array.isArray(payload.edges) && payload.edges.some((edge) => !edge || !isNonEmpty(edge.id) || !isNonEmpty(edge.source) || !isNonEmpty(edge.target))) return 'Each course edge needs an id, source, and target.';
  return null;
}

function validateRulesPayload(rules, nodes) {
  const nodeIds = new Set((nodes || []).map((node) => node.id));
  for (const rule of rules) {
    if (!rule || !isNonEmpty(rule.id) || !isNonEmpty(rule.name)) return 'Each rule needs an id and name.';
    if (!allowedRuleFields.has(rule.field) || !allowedRuleOperators.has(rule.operator)) return `Rule ${rule.name} uses an unsupported field or operator.`;
    if (!isNonEmpty(rule.targetModuleId) || !nodeIds.has(rule.targetModuleId)) return `Rule ${rule.name} points to a missing target module.`;
    if (rule.sourceModuleId !== undefined && (!isNonEmpty(rule.sourceModuleId) || !nodeIds.has(rule.sourceModuleId))) return `Rule ${rule.name} points to a missing source module.`;
    if (rule.field === 'pace' || rule.field === 'difficultyPreference') {
      if (rule.operator !== 'eq') return `Rule ${rule.name} must use equals for text attributes.`;
      const validText = rule.field === 'pace' ? allowedPaces.has(String(rule.value)) : allowedDifficulties.has(String(rule.value));
      if (!validText) return `Rule ${rule.name} uses an unsupported text value.`;
    } else if (rule.operator === 'between') {
      if (!Array.isArray(rule.value) || rule.value.length !== 2 || rule.value.some((value) => !Number.isFinite(Number(value)))) return `Rule ${rule.name} needs two numeric values for between.`;
    } else if (!Number.isFinite(Number(rule.value))) {
      return `Rule ${rule.name} needs a numeric value.`;
    }
  }
  return null;
}

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'coursepath-api' }));
app.get('/api/simulations', (_req, res) => res.json(listSimulations()));

app.get('/api/courses', (_req, res) => res.json(listCourses()));
app.get('/api/courses/:id', (req, res) => {
  const course = listCourses().find((item) => item.id === req.params.id);
  return course ? res.json(course) : sendError(res, 404, 'Course not found.');
});
app.post('/api/courses', (req, res) => {
  const { title, description = '' } = req.body || {};
  if (!isNonEmpty(title)) return sendError(res, 400, 'Course title is required.');
  const courses = listCourses();
  const course = { id: makeId('course'), title: title.trim(), description: String(description).trim(), institution: 'GLA University Mathura', department: 'Department of Computer Engineering & Applications', program: 'B.Tech Computer Science & Engineering', semester: 'Semester II', faculty: 'Faculty of Engineering & Technology', nodes: [], edges: [], rules: [], updatedAt: new Date().toISOString() };
  courses.unshift(course);
  saveCourses(courses);
  return res.status(201).json(course);
});
app.put('/api/courses/:id', (req, res) => {
  const courses = listCourses();
  const index = courses.findIndex((item) => item.id === req.params.id);
  if (index < 0) return sendError(res, 404, 'Course not found.');
  const current = courses[index];
  const graphError = validateGraphPayload(req.body || {});
  if (graphError) return sendError(res, 400, graphError);
  if (Array.isArray(req.body?.rules)) {
    const ruleError = validateRulesPayload(req.body.rules, req.body.nodes || current.nodes);
    if (ruleError) return sendError(res, 400, ruleError);
  }
  const next = { ...current, id: current.id, title: isNonEmpty(req.body.title) ? req.body.title.trim() : current.title, description: String(req.body.description ?? current.description), updatedAt: new Date().toISOString() };
  if (req.body.nodes !== undefined) next.nodes = req.body.nodes;
  if (req.body.edges !== undefined) next.edges = req.body.edges;
  if (req.body.rules !== undefined) next.rules = req.body.rules;
  courses[index] = next;
  saveCourses(courses);
  return res.json(next);
});
app.delete('/api/courses/:id', (req, res) => {
  const courses = listCourses();
  const remaining = courses.filter((item) => item.id !== req.params.id);
  if (remaining.length === courses.length) return sendError(res, 404, 'Course not found.');
  saveCourses(remaining);
  return res.status(204).end();
});

app.get('/api/learners', (_req, res) => res.json(listLearners()));
app.get('/api/learners/:id', (req, res) => {
  const learner = listLearners().find((item) => item.id === req.params.id);
  return learner ? res.json(learner) : sendError(res, 404, 'Learner profile not found.');
});
app.post('/api/learners', (req, res) => {
  const { name, quizScore = 0, pace = 'Normal', difficultyPreference = 'Intermediate', program = 'B.Tech CSE', semester = 'Semester II', section = 'Section A', completedModules = [], notes = '' } = req.body || {};
  if (!isNonEmpty(name)) return sendError(res, 400, 'Learner name is required.');
  if (!Number.isFinite(Number(quizScore)) || Number(quizScore) < 0 || Number(quizScore) > 100) return sendError(res, 400, 'Quiz score must be between 0 and 100.');
  if (!allowedPaces.has(pace)) return sendError(res, 400, 'Pace must be Slow, Normal, or Fast.');
  if (!allowedDifficulties.has(difficultyPreference)) return sendError(res, 400, 'Difficulty preference is not supported.');
  if (!Array.isArray(completedModules) || completedModules.some((id) => !isNonEmpty(id))) return sendError(res, 400, 'Completed modules must be an array of module IDs.');
  const learners = listLearners();
  const learner = { id: makeId('learner'), name: name.trim(), quizScore: Number(quizScore), pace, difficultyPreference, program, semester, section, completedModules: Array.isArray(completedModules) ? completedModules : [], notes: String(notes) };
  learners.push(learner);
  saveLearners(learners);
  return res.status(201).json(learner);
});
app.put('/api/learners/:id', (req, res) => {
  const learners = listLearners();
  const index = learners.findIndex((item) => item.id === req.params.id);
  if (index < 0) return sendError(res, 404, 'Learner profile not found.');
  const current = learners[index];
  const score = req.body.quizScore === undefined ? current.quizScore : Number(req.body.quizScore);
  if (!Number.isFinite(score) || score < 0 || score > 100) return sendError(res, 400, 'Quiz score must be between 0 and 100.');
  if (req.body.pace !== undefined && !allowedPaces.has(req.body.pace)) return sendError(res, 400, 'Pace must be Slow, Normal, or Fast.');
  if (req.body.difficultyPreference !== undefined && !allowedDifficulties.has(req.body.difficultyPreference)) return sendError(res, 400, 'Difficulty preference is not supported.');
  if (req.body.completedModules !== undefined && (!Array.isArray(req.body.completedModules) || req.body.completedModules.some((id) => !isNonEmpty(id)))) return sendError(res, 400, 'Completed modules must be an array of module IDs.');
  learners[index] = { ...current, ...req.body, id: current.id, name: isNonEmpty(req.body.name) ? req.body.name.trim() : current.name, quizScore: score, completedModules: Array.isArray(req.body.completedModules) ? req.body.completedModules : current.completedModules };
  saveLearners(learners);
  return res.json(learners[index]);
});
app.delete('/api/learners/:id', (req, res) => {
  const learners = listLearners();
  const remaining = learners.filter((item) => item.id !== req.params.id);
  if (remaining.length === learners.length) return sendError(res, 404, 'Learner profile not found.');
  saveLearners(remaining);
  return res.status(204).end();
});

app.get('/api/courses/:id/rules', (req, res) => {
  const course = listCourses().find((item) => item.id === req.params.id);
  return course ? res.json(course.rules || []) : sendError(res, 404, 'Course not found.');
});
app.put('/api/courses/:id/rules', (req, res) => {
  const courses = listCourses();
  const index = courses.findIndex((item) => item.id === req.params.id);
  if (index < 0) return sendError(res, 404, 'Course not found.');
  const rules = Array.isArray(req.body?.rules) ? req.body.rules : null;
  if (!rules) return sendError(res, 400, 'Rules must be an array.');
  const ruleError = validateRulesPayload(rules, courses[index].nodes);
  if (ruleError) return sendError(res, 400, ruleError);
  courses[index] = { ...courses[index], rules, updatedAt: new Date().toISOString() };
  saveCourses(courses);
  return res.json(rules);
});

app.post('/api/simulations/run', (req, res) => {
  const { courseId, learnerId } = req.body || {};
  const course = listCourses().find((item) => item.id === courseId);
  const learner = listLearners().find((item) => item.id === learnerId);
  if (!course || !learner) return sendError(res, 404, 'Choose a valid course and learner before simulating.');
  const result = simulateCourse(course, learner);
  const simulations = listSimulations();
  const record = { id: makeId('simulation'), courseId, learnerId, createdAt: new Date().toISOString(), ...result };
  simulations.unshift(record);
  saveSimulations(simulations.slice(0, 100));
  return res.json(record);
});

app.post('/api/courses/:id/validate', (req, res) => {
  const course = listCourses().find((item) => item.id === req.params.id);
  return course ? res.json(validateCourse(course)) : sendError(res, 404, 'Course not found.');
});

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.listen(port, '0.0.0.0', () => console.log(`CoursePath server listening on http://0.0.0.0:${port}`));
