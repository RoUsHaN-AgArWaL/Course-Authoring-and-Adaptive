import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const dataDir = path.join(process.cwd(), 'server', 'data');
const files = {
  courses: path.join(dataDir, 'courses.json'),
  learners: path.join(dataDir, 'learners.json'),
  simulations: path.join(dataDir, 'simulations.json')
};

function seedCourse() {
  const node = (id, title, description, type, x, y, difficulty = 'Core') => ({
    id,
    type: 'module',
    position: { x, y },
    data: { title, description, moduleType: type, difficulty }
  });
  const edge = (id, source, target, label = '') => ({
    id,
    source,
    target,
    type: 'smoothstep',
    label,
    animated: false
  });

  return {
    id: 'course-intro-programming',
    title: 'CSE-101: Programming Fundamentals',
    description: 'B.Tech CSE · Semester II · Outcome-based foundation course for GLA University Mathura.',
    institution: 'GLA University Mathura',
    department: 'Department of Computer Engineering & Applications',
    program: 'B.Tech Computer Science & Engineering',
    semester: 'Semester II',
    faculty: 'Faculty of Engineering & Technology',
    updatedAt: new Date().toISOString(),
    nodes: [
      node('start', 'Course Start', 'Begin the CSE-101 adaptive learning journey.', 'Start', 40, 250, 'All learners'),
      node('introduction', 'Unit 1 · Programming Orientation', 'Understand algorithms, program execution, and computational thinking.', 'Lesson', 300, 250, 'Beginner'),
      node('basics', 'Unit 2 · Variables & Logic', 'Apply variables, data types, operators, and basic decision logic.', 'Lesson', 570, 250, 'Beginner'),
      node('assessment', 'Unit Test 1 · Fundamentals', 'A short formative assessment selects the most useful next step.', 'Quiz', 850, 250, 'Core'),
      node('revision', 'Academic Support Lab', 'Revisit core concepts through guided examples and faculty support.', 'Revision', 1130, 80, 'Beginner'),
      node('practice', 'Programming Lab Practice', 'Solve small C programs with immediate feedback and lab readiness.', 'Lesson', 1130, 250, 'Intermediate'),
      node('advanced', 'Extension · Problem Solving', 'Stretch into functions, decomposition, and reusable problem-solving patterns.', 'Lesson', 1130, 420, 'Advanced'),
      node('end', 'Course Complete', 'You have reached the end of this learning path.', 'End', 1440, 250, 'All learners')
    ],
    edges: [
      edge('edge-start-intro', 'start', 'introduction'),
      edge('edge-intro-basics', 'introduction', 'basics'),
      edge('edge-basics-assessment', 'basics', 'assessment'),
      edge('edge-assessment-revision', 'assessment', 'revision', 'Score < 40'),
      edge('edge-assessment-practice', 'assessment', 'practice', 'Score 40–69'),
      edge('edge-assessment-advanced', 'assessment', 'advanced', 'Score 70+'),
      edge('edge-revision-practice', 'revision', 'practice', 'Build confidence'),
      edge('edge-practice-end', 'practice', 'end'),
      edge('edge-advanced-end', 'advanced', 'end')
    ],
    rules: [
      { id: 'rule-low-score', priority: 1, sourceModuleId: 'assessment', name: 'Route to revision', field: 'quizScore', operator: 'lt', value: 40, targetModuleId: 'revision', rationale: 'A score below 40 benefits from a guided concept review.' },
      { id: 'rule-mid-score', priority: 2, sourceModuleId: 'assessment', name: 'Route to practice', field: 'quizScore', operator: 'between', value: [40, 69], targetModuleId: 'practice', rationale: 'A developing score is ready for hands-on practice.' },
      { id: 'rule-high-score', priority: 3, sourceModuleId: 'assessment', name: 'Route to advanced lesson', field: 'quizScore', operator: 'gte', value: 70, targetModuleId: 'advanced', rationale: 'A strong score unlocks the stretch lesson.' }
    ]
  };
}

function seedLearners() {
  return [
    { id: 'learner-ava', name: 'Aarav Sharma', quizScore: 28, pace: 'Slow', difficultyPreference: 'Beginner', program: 'B.Tech CSE', semester: 'Semester II', section: 'Section A', completedModules: [], notes: 'Needs confidence with core concepts and guided lab preparation.' },
    { id: 'learner-liam', name: 'Meera Singh', quizScore: 56, pace: 'Normal', difficultyPreference: 'Intermediate', program: 'B.Tech CSE', semester: 'Semester II', section: 'Section B', completedModules: ['start', 'introduction', 'basics'], notes: 'Ready to practise with feedback before the next lab assessment.' },
    { id: 'learner-maya', name: 'Riya Verma', quizScore: 86, pace: 'Fast', difficultyPreference: 'Advanced', program: 'B.Tech CSE', semester: 'Semester II', section: 'Section A', completedModules: ['start', 'introduction', 'basics'], notes: 'Enjoys stretch challenges and independent problem solving.' }
  ];
}

export function ensureDataFiles() {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(files.courses)) writeJson(files.courses, [seedCourse()]);
  if (!fs.existsSync(files.learners)) writeJson(files.learners, seedLearners());
  if (!fs.existsSync(files.simulations)) writeJson(files.simulations, []);
}

export function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`Could not read ${path.basename(file)}: ${error.message}`);
  }
}

export function writeJson(file, value) {
  const temporary = `${file}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2));
  fs.renameSync(temporary, file);
}

export function listCourses() { return readJson(files.courses); }
export function listLearners() { return readJson(files.learners); }
export function listSimulations() { return readJson(files.simulations); }
export function saveCourses(courses) { writeJson(files.courses, courses); }
export function saveLearners(learners) { writeJson(files.learners, learners); }
export function saveSimulations(simulations) { writeJson(files.simulations, simulations); }
export function makeId(prefix) { return `${prefix}-${randomUUID().slice(0, 8)}`; }
export { files };
