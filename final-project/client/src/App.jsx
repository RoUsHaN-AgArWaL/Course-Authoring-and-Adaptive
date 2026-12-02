import { useEffect, useMemo, useState } from 'react';
import GraphCanvas from './components/GraphCanvas.jsx';
import { api } from './services/api.js';

const viewMeta = {
  dashboard: { eyebrow: 'GLA University Mathura · Academic workspace', title: 'Adaptive learning for every GLA learner', description: 'Design course journeys for faculty, test real learner profiles, and explain every routing decision.' },
  courses: { eyebrow: 'GLA academic catalogue', title: 'Course journeys', description: 'Keep semester-ready learning journeys organized and ready for faculty review.' },
  studio: { eyebrow: 'Faculty authoring studio', title: 'Map the learning path', description: 'Build an outcome-focused course graph, connect the next step, and save a teaching draft.' },
  learners: { eyebrow: 'Student profiles', title: 'GLA learners', description: 'Use editable student signals to demonstrate adaptive outcomes across a cohort.' },
  rules: { eyebrow: 'Academic routing rules', title: 'Adaptive rules', description: 'Make branch decisions transparent, ordered, and easy to explain in a viva or faculty review.' },
  simulation: { eyebrow: 'Student journey simulation', title: 'Run a learner journey', description: 'Watch a selected GLA learner move through the actual course graph.' }
};

const moduleTypes = ['Start', 'Lesson', 'Quiz', 'Revision', 'End'];
const difficultyOptions = ['All learners', 'Beginner', 'Intermediate', 'Advanced', 'Core'];
const operators = [
  { value: 'lt', label: 'is below' },
  { value: 'lte', label: 'is at most' },
  { value: 'eq', label: 'equals' },
  { value: 'between', label: 'is between' },
  { value: 'gte', label: 'is at least' },
  { value: 'gt', label: 'is above' }
];

function formatDate(date) {
  if (!date) return 'Not saved yet';
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(date));
}

function classNames(...values) { return values.filter(Boolean).join(' '); }
function nodeTitle(course, id) { return course?.nodes?.find((node) => node.id === id)?.data?.title || 'Unknown module'; }

function App() {
  const [view, setView] = useState('dashboard');
  const [courses, setCourses] = useState([]);
  const [learners, setLearners] = useState([]);
  const [simulations, setSimulations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeCourseId, setActiveCourseId] = useState('');
  const [draftCourse, setDraftCourse] = useState(null);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [validation, setValidation] = useState(null);
  const [courseModal, setCourseModal] = useState(null);
  const [learnerModal, setLearnerModal] = useState(null);
  const [ruleRows, setRuleRows] = useState([]);
  const [simulationCourseId, setSimulationCourseId] = useState('');
  const [simulationLearnerId, setSimulationLearnerId] = useState('');
  const [simulationResult, setSimulationResult] = useState(null);
  const [simulationStep, setSimulationStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const activeCourse = useMemo(() => courses.find((course) => course.id === activeCourseId) || courses[0], [courses, activeCourseId]);
  const simulationCourse = useMemo(() => courses.find((course) => course.id === simulationCourseId) || courses[0], [courses, simulationCourseId]);
  const selectedNode = draftCourse?.nodes?.find((node) => node.id === selectedNodeId);
  const selectedEdge = draftCourse?.edges?.find((edge) => edge.id === selectedEdgeId);
  const currentMeta = viewMeta[view];

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!activeCourseId && courses[0]) setActiveCourseId(courses[0].id);
    if (!simulationCourseId && courses[0]) setSimulationCourseId(courses[0].id);
  }, [courses, activeCourseId, simulationCourseId]);

  useEffect(() => {
    if (!activeCourse) return;
    setDraftCourse(JSON.parse(JSON.stringify(activeCourse)));
    setRuleRows(JSON.parse(JSON.stringify(activeCourse.rules || [])));
    setValidation(null);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }, [activeCourseId]);

  useEffect(() => {
    if (!simulationLearnerId && learners[0]) setSimulationLearnerId(learners[0].id);
  }, [learners, simulationLearnerId]);

  useEffect(() => {
    if (!playing || !simulationResult) return undefined;
    const timer = setInterval(() => {
      setSimulationStep((step) => {
        const lastStep = Math.max(0, simulationResult.routeNodeIds.length - 1);
        if (step >= lastStep) {
          setPlaying(false);
          return step;
        }
        return step + 1;
      });
    }, 720);
    return () => clearInterval(timer);
  }, [playing, simulationResult]);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [courseData, learnerData, simulationData] = await Promise.all([api.getCourses(), api.getLearners(), api.getSimulations()]);
      setCourses(courseData);
      setLearners(learnerData);
      setSimulations(simulationData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function flash(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 3200);
  }

  function goTo(nextView, courseId = activeCourseId) {
    if (courseId) setActiveCourseId(courseId);
    setView(nextView);
  }

  async function saveCourse() {
    if (!draftCourse?.title?.trim()) return setError('Course title cannot be empty.');
    try {
      const saved = await api.updateCourse(draftCourse.id, draftCourse);
      setCourses((current) => current.map((course) => course.id === saved.id ? saved : course));
      setDraftCourse(saved);
      flash('Course graph saved to the library.');
    } catch (err) { setError(err.message); }
  }

  async function createCourse(payload) {
    try {
      const created = await api.createCourse(payload);
      setCourses((current) => [created, ...current]);
      setActiveCourseId(created.id);
      setCourseModal(null);
      flash('New course draft created.');
      setView('studio');
    } catch (err) { setError(err.message); }
  }

  async function deleteCourse(id) {
    const course = courses.find((item) => item.id === id);
    if (!course || !window.confirm(`Delete “${course.title}”? This cannot be undone.`)) return;
    try {
      await api.deleteCourse(id);
      const remaining = courses.filter((item) => item.id !== id);
      setCourses(remaining);
      if (activeCourseId === id) setActiveCourseId(remaining[0]?.id || '');
      flash('Course deleted.');
    } catch (err) { setError(err.message); }
  }

  async function saveLearner(payload) {
    try {
      const saved = learnerModal.mode === 'create' ? await api.createLearner(payload) : await api.updateLearner(learnerModal.learner.id, payload);
      setLearners((current) => learnerModal.mode === 'create' ? [...current, saved] : current.map((item) => item.id === saved.id ? saved : item));
      setLearnerModal(null);
      flash(learnerModal.mode === 'create' ? 'Learner profile created.' : 'Learner profile updated.');
    } catch (err) { setError(err.message); }
  }

  async function deleteLearner(learner) {
    if (!window.confirm(`Delete ${learner.name}’s profile?`)) return;
    try {
      await api.deleteLearner(learner.id);
      setLearners((current) => current.filter((item) => item.id !== learner.id));
      if (simulationLearnerId === learner.id) setSimulationLearnerId('');
      flash('Learner profile deleted.');
    } catch (err) { setError(err.message); }
  }

  function updateDraftNode(patch) {
    if (!selectedNodeId) return;
    setDraftCourse((current) => ({ ...current, nodes: current.nodes.map((node) => node.id === selectedNodeId ? { ...node, data: { ...node.data, ...patch } } : node) }));
  }

  function addModule() {
    const id = `module-${Date.now()}`;
    const newNode = { id, type: 'module', position: { x: 220 + (draftCourse?.nodes?.length || 0) * 24, y: 80 + (draftCourse?.nodes?.length || 0) * 24 }, data: { title: 'New module', description: 'Describe what the learner should do here.', moduleType: 'Lesson', difficulty: 'Core' } };
    setDraftCourse((current) => ({ ...current, nodes: [...current.nodes, newNode] }));
    setSelectedNodeId(id);
    flash('Module added. Edit its details in the panel.');
  }

  function deleteSelected() {
    if (selectedNodeId) {
      setDraftCourse((current) => ({ ...current, nodes: current.nodes.filter((node) => node.id !== selectedNodeId), edges: current.edges.filter((edge) => edge.source !== selectedNodeId && edge.target !== selectedNodeId) }));
      setSelectedNodeId(null);
      flash('Module removed from the draft.');
    } else if (selectedEdgeId) {
      setDraftCourse((current) => ({ ...current, edges: current.edges.filter((edge) => edge.id !== selectedEdgeId) }));
      setSelectedEdgeId(null);
      flash('Connection removed from the draft.');
    }
  }

  async function runValidation(courseId = activeCourseId) {
    try {
      const result = await api.validateCourse(courseId);
      setValidation(result);
      if (result.valid) flash('Validation passed: the graph is ready to simulate.');
      else flash('Validation found a few items to review.');
    } catch (err) { setError(err.message); }
  }

  async function saveRules() {
    if (!activeCourse) return;
    const normalized = ruleRows.map((rule, index) => ({
      ...rule,
      priority: index + 1,
      value: rule.operator === 'between' ? String(rule.value).split(',').map((part) => Number(part.trim())) : rule.field === 'quizScore' || rule.field === 'completedCount' ? Number(rule.value) : rule.value
    }));
    try {
      const savedRules = await api.updateRules(activeCourse.id, normalized);
      setRuleRows(savedRules);
      setCourses((current) => current.map((course) => course.id === activeCourse.id ? { ...course, rules: savedRules, updatedAt: new Date().toISOString() } : course));
      setDraftCourse((current) => current ? { ...current, rules: savedRules } : current);
      flash('Adaptive rules saved.');
    } catch (err) { setError(err.message); }
  }

  function addRule() {
    const target = activeCourse?.nodes?.find((node) => !['Start', 'End'].includes(node.data.moduleType));
    setRuleRows((current) => [...current, { id: `rule-${Date.now()}`, priority: current.length + 1, name: 'New rule', field: 'quizScore', operator: 'lt', value: 40, sourceModuleId: activeCourse?.nodes?.find((node) => node.data.moduleType === 'Quiz')?.id || target?.id || '', targetModuleId: target?.id || '', rationale: 'Explain why this learner should take this branch.' }]);
  }

  function changeSimulationCourse(id) {
    setSimulationCourseId(id);
    setSimulationResult(null);
    setSimulationStep(0);
    setPlaying(false);
  }

  function changeSimulationLearner(id) {
    setSimulationLearnerId(id);
    setSimulationResult(null);
    setSimulationStep(0);
    setPlaying(false);
  }

  async function runSimulation() {
    if (!simulationCourse?.id || !simulationLearnerId) return setError('Choose both a course and a learner first.');
    try {
      const result = await api.runSimulation(simulationCourse.id, simulationLearnerId);
      setSimulationResult(result);
      setSimulations((current) => [result, ...current]);
      setSimulationStep(0);
      setPlaying(false);
      flash(`Simulation ready for ${result.learnerName}.`);
    } catch (err) { setError(err.message); }
  }

  function renderPage() {
    if (view === 'dashboard') return <Dashboard courses={courses} learners={learners} simulations={simulations} onNavigate={goTo} />;
    if (view === 'courses') return <CoursesPage courses={courses} onCreate={() => setCourseModal({ mode: 'create', draft: { title: '', description: '' } })} onEdit={(course) => { setActiveCourseId(course.id); setView('studio'); }} onDelete={deleteCourse} />;
    if (view === 'studio') return <StudioPage draftCourse={draftCourse} activeCourse={activeCourse} courses={courses} selectedNode={selectedNode} selectedEdge={selectedEdge} selectedNodeId={selectedNodeId} validation={validation} onCourseChange={(id) => setActiveCourseId(id)} onDraftChange={setDraftCourse} onSelectNode={setSelectedNodeId} onSelectEdge={setSelectedEdgeId} onAddModule={addModule} onDeleteSelected={deleteSelected} onSave={saveCourse} onValidate={runValidation} />;
    if (view === 'learners') return <LearnersPage learners={learners} onCreate={() => setLearnerModal({ mode: 'create', learner: null })} onEdit={(learner) => setLearnerModal({ mode: 'edit', learner })} onDelete={deleteLearner} />;
    if (view === 'rules') return <RulesPage course={activeCourse} courses={courses} rows={ruleRows} onCourseChange={setActiveCourseId} onRowsChange={setRuleRows} onAdd={addRule} onSave={saveRules} />;
    return <SimulationPage courses={courses} learners={learners} course={simulationCourse} courseId={simulationCourseId} learnerId={simulationLearnerId} result={simulationResult} step={simulationStep} playing={playing} onCourseChange={changeSimulationCourse} onLearnerChange={changeSimulationLearner} onRun={runSimulation} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onNext={() => setSimulationStep((current) => Math.min(current + 1, Math.max(0, (simulationResult?.routeNodeIds?.length || 1) - 1)))} onReset={() => { setPlaying(false); setSimulationStep(0); }} onFull={() => { setPlaying(false); setSimulationStep(Math.max(0, (simulationResult?.routeNodeIds?.length || 1) - 1)); }} />;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup"><div className="brand-mark"><span /><span /><span /></div><div><strong>GLA UNIVERSITY</strong><small>MATHURA · PATHLAB</small></div></div>
        <div className="sidebar-label">Academic workspace</div>
        <nav className="main-nav">
          <NavItem icon="◒" label="Overview" active={view === 'dashboard'} onClick={() => setView('dashboard')} />
          <NavItem icon="▤" label="Courses" active={view === 'courses'} onClick={() => setView('courses')} />
          <NavItem icon="⌘" label="Authoring studio" active={view === 'studio'} onClick={() => setView('studio')} />
          <NavItem icon="◎" label="Learners" active={view === 'learners'} onClick={() => setView('learners')} />
          <NavItem icon="↳" label="Adaptive rules" active={view === 'rules'} onClick={() => setView('rules')} />
          <NavItem icon="▷" label="Simulation" active={view === 'simulation'} onClick={() => setView('simulation')} />
        </nav>
        <div className="sidebar-bottom"><div className="status-orb" /><div><strong>GLA University Mathura</strong><span>Faculty demo workspace</span></div></div>
      </aside>
      <main className="main-shell">
        <header className="topbar"><div><div className="eyebrow">{currentMeta.eyebrow}</div><h1>{currentMeta.title}</h1><p>{currentMeta.description}</p></div><div className="topbar-actions"><span className="institution-chip">GLA UNIVERSITY MATHURA</span><span className="autosave-pill"><i /> Academic data connected</span><button className="button button-dark" onClick={() => setCourseModal({ mode: 'create', draft: { title: '', description: '' } })}>+ New course</button></div></header>
        {error && <div className="toast toast-error"><strong>Something needs attention</strong><span>{error}</span><button onClick={() => setError('')}>Dismiss</button></div>}
        {notice && <div className="toast toast-success"><strong>Saved</strong><span>{notice}</span></div>}
        {loading ? <LoadingState /> : renderPage()}
      </main>
      {courseModal && <CourseModal modal={courseModal} onClose={() => setCourseModal(null)} onSubmit={createCourse} />}
      {learnerModal && <LearnerModal modal={learnerModal} onClose={() => setLearnerModal(null)} onSubmit={saveLearner} />}
    </div>
  );
}

function NavItem({ icon, label, active, onClick }) { return <button className={classNames('nav-item', active && 'active')} onClick={onClick}><span className="nav-icon">{icon}</span><span>{label}</span>{active && <b>•</b>}</button>; }
function LoadingState() { return <div className="loading-layout"><div className="skeleton hero-skeleton" /><div className="skeleton-row"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div><div className="skeleton large-skeleton" /></div>; }
function SectionHeading({ eyebrow, title, action }) { return <div className="section-heading"><div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2></div>{action}</div>; }
function StatCard({ label, value, detail, tone }) { return <div className={classNames('stat-card', tone)}><div className="stat-card-label">{label}</div><div className="stat-card-value">{value}</div><div className="stat-card-detail">{detail}</div></div>; }
function EmptyState({ title, description, action }) { return <div className="empty-state"><div className="empty-icon">+</div><h3>{title}</h3><p>{description}</p>{action}</div>; }

function Dashboard({ courses, learners, simulations, onNavigate }) {
  const moduleCount = courses.reduce((sum, course) => sum + (course.nodes?.length || 0), 0);
  const activeCourse = courses[0];
  const branchCount = activeCourse?.rules?.length || 0;
  const learnerCoverage = learners.length ? Math.round(learners.reduce((sum, learner) => sum + learner.quizScore, 0) / learners.length) : 0;
  return <div className="page-stack dashboard-page">
    <section className="hero-panel"><div><span className="hero-kicker">GLA UNIVERSITY MATHURA · ACADEMIC DESIGN STUDIO</span><h2>Build course paths that meet every learner where they are.</h2><p>Author an outcome-focused course graph, then use real student profiles to explain exactly why each branch was selected.</p><div className="hero-actions"><button className="button button-blue" onClick={() => onNavigate('studio')}>Open authoring studio <span>→</span></button><button className="button button-quiet" onClick={() => onNavigate('simulation')}>Run a simulation</button></div><div className="hero-trust"><span><i /> Outcome-based design</span><span><i /> Faculty-ready demo</span><span><i /> Local academic data</span></div></div><div className="hero-diagram"><div className="diagram-line line-one" /><div className="diagram-line line-two" /><div className="diagram-node node-a">Start</div><div className="diagram-node node-b">Quiz</div><div className="diagram-node node-c">Revision</div><div className="diagram-node node-d">Advanced</div><div className="diagram-node node-e">End</div><span className="diagram-note">branch with intent</span></div></section>
    <section className="dashboard-actions"><button className="action-card action-primary" onClick={() => onNavigate('studio')}><span className="action-icon">⌘</span><span><strong>Author a course</strong><small>Build modules and connect outcomes</small></span><b>→</b></button><button className="action-card" onClick={() => onNavigate('learners')}><span className="action-icon mint-icon">◎</span><span><strong>Manage students</strong><small>Review cohort signals and profiles</small></span><b>→</b></button><button className="action-card" onClick={() => onNavigate('simulation')}><span className="action-icon amber-icon">▷</span><span><strong>Test a journey</strong><small>Explain a learner’s next best step</small></span><b>→</b></button></section>
    <section className="stat-grid"><StatCard label="Academic courses" value={courses.length} detail="Saved learning journeys" tone="tone-blue" /><StatCard label="Course modules" value={moduleCount} detail="Across your library" tone="tone-mint" /><StatCard label="GLA learners" value={learners.length} detail="Editable demo data" tone="tone-purple" /><StatCard label="Simulations" value={simulations.length} detail="Persisted route runs" tone="tone-amber" /></section>
    <section className="academic-pulse"><div className="pulse-heading"><div><div className="eyebrow">Academic pulse</div><h2>Your teaching workspace at a glance</h2></div><span className="term-pill">2026–27 · Semester II</span></div><div className="pulse-grid"><div className="pulse-course"><div className="pulse-course-mark">{activeCourse?.title?.slice(0, 1) || 'C'}</div><div><span className="pulse-label">Featured course</span><strong>{activeCourse?.title || 'Create your first course'}</strong><p>{activeCourse?.program || 'B.Tech Computer Science & Engineering'} · {activeCourse?.department || 'Academic department'}</p></div><button className="text-button" onClick={() => activeCourse && onNavigate('studio', activeCourse.id)}>Open →</button></div><div className="pulse-metric"><span className="pulse-metric-icon">↳</span><div><strong>{branchCount}</strong><small>adaptive rules</small></div><span className="pulse-caption">configured</span></div><div className="pulse-metric"><span className="pulse-metric-icon mint-icon">◔</span><div><strong>{learnerCoverage}%</strong><small>average cohort score</small></div><span className="pulse-caption">live profile data</span></div></div></section>
    <section className="dashboard-grid"><div className="panel recent-panel"><SectionHeading eyebrow="Faculty library pulse" title="Recently edited" action={<button className="text-button" onClick={() => onNavigate('courses')}>View all →</button>} />{courses.length === 0 ? <EmptyState title="No courses yet" description="Create your first branching course to get started." /> : <div className="recent-list">{courses.slice(0, 4).map((course) => <button className="recent-course" key={course.id} onClick={() => onNavigate('studio', course.id)}><div className="course-avatar">{course.title.slice(0, 1)}</div><div className="recent-course-copy"><strong>{course.title}</strong><span>{course.nodes?.length || 0} modules · edited {formatDate(course.updatedAt)}</span></div><span className="list-arrow">→</span></button>)}</div>}</div><div className="panel signal-panel"><SectionHeading eyebrow="Academic teaching signal" title="Route readiness" /><div className="signal-score"><div className="score-ring"><strong>84</strong><span>%</span></div><div><strong>Strong academic demo shape</strong><p>The sample course includes a start, a decision point, and three understandable outcomes for a faculty review or viva.</p></div></div><div className="signal-list"><div><span className="signal-check">✓</span><span>Branching graph included</span><b>Ready</b></div><div><span className="signal-check">✓</span><span>Sample learners included</span><b>Ready</b></div><div><span className="signal-warn">!</span><span>Validate before presenting</span><b>Suggested</b></div></div></div></section>
  </div>;
}

function CoursesPage({ courses, onCreate, onEdit, onDelete }) { return <div className="page-stack"><SectionHeading eyebrow="GLA course catalogue" title={`${courses.length} academic course${courses.length === 1 ? '' : 's'}`} action={<button className="button button-blue" onClick={onCreate}>+ Create course</button>} />{courses.length === 0 ? <EmptyState title="Your course library is empty" description="Start with a title and a short description. You can build the graph in the studio." action={<button className="button button-blue" onClick={onCreate}>Create the first course</button>} /> : <div className="course-grid">{courses.map((course) => <article className="course-card" key={course.id}><div className="course-card-top"><span className="course-status"><i /> Draft</span><span>{formatDate(course.updatedAt)}</span></div><div className="course-card-mark">{course.title.slice(0, 1)}</div><h3>{course.title}</h3><div className="course-program">{course.program || 'Academic course'} · {course.semester || 'Semester plan'}</div><p>{course.description || 'No description yet. Open the studio to add context.'}</p><div className="course-card-meta"><span>{course.nodes?.length || 0} modules</span><span>{course.edges?.length || 0} connections</span><span>{course.department || 'Academic department'}</span></div><div className="card-actions"><button className="button button-blue button-small" onClick={() => onEdit(course)}>Open studio</button><button className="icon-button danger" title="Delete course" onClick={() => onDelete(course.id)}>×</button></div></article>)}</div>}</div>; }

function StudioPage({ draftCourse, activeCourse, courses, selectedNode, selectedEdge, selectedNodeId, validation, onCourseChange, onDraftChange, onSelectNode, onSelectEdge, onAddModule, onDeleteSelected, onSave, onValidate }) {
  if (!draftCourse || !activeCourse) return <EmptyState title="Choose a course to author" description="Create a course first, then open its graph studio." />;
  return <div className="page-stack studio-page"><div className="studio-toolbar"><div className="field compact-field"><label>Editing course</label><select value={activeCourse.id} onChange={(event) => onCourseChange(event.target.value)}>{courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}</select></div><div className="toolbar-actions"><button className="button button-quiet" onClick={onAddModule}>+ Add module</button><button className="button button-quiet" onClick={() => onValidate(activeCourse.id)}>Validate graph</button><button className="button button-blue" onClick={onSave}>Save graph</button></div></div><div className="studio-title-row"><div><input className="title-input" value={draftCourse.title} onChange={(event) => onDraftChange((current) => ({ ...current, title: event.target.value }))} /><textarea className="description-input" value={draftCourse.description} onChange={(event) => onDraftChange((current) => ({ ...current, description: event.target.value }))} /><div className="course-context">{draftCourse.program || 'GLA academic course'} · {draftCourse.semester || 'Semester plan'} · {draftCourse.faculty || 'Faculty workspace'}</div></div><div className="studio-metrics"><div><strong>{draftCourse.nodes.length}</strong><span>modules</span></div><div><strong>{draftCourse.edges.length}</strong><span>connections</span></div><div><strong>{validation ? validation.issues.length : '—'}</strong><span>validation notes</span></div></div></div><div className="studio-layout"><GraphCanvas course={draftCourse} selectedNodeId={selectedNodeId} onSelectNode={onSelectNode} onSelectEdge={onSelectEdge} onChange={(nodes, edges) => onDraftChange((current) => ({ ...current, nodes, edges }))} /><ModuleInspector node={selectedNode} edge={selectedEdge} onChange={onDraftChange ? (patch) => { if (selectedNode) onDraftChange((current) => ({ ...current, nodes: current.nodes.map((node) => node.id === selectedNode.id ? { ...node, data: { ...node.data, ...patch } } : node) })); } : undefined} onDelete={onDeleteSelected} /></div><ValidationPanel validation={validation} /></div>;
}

function ModuleInspector({ node, edge, onChange, onDelete }) { return <aside className="inspector panel"><div className="inspector-heading"><div><div className="eyebrow">Inspector</div><h3>{node ? 'Module details' : edge ? 'Connection details' : 'Nothing selected'}</h3></div>{(node || edge) && <button className="icon-button danger" onClick={onDelete}>×</button>}</div>{node ? <div className="inspector-form"><div className="field"><label>Module title</label><input value={node.data.title || ''} onChange={(event) => onChange({ title: event.target.value })} /></div><div className="field"><label>Short description</label><textarea rows="4" value={node.data.description || ''} onChange={(event) => onChange({ description: event.target.value })} /></div><div className="field"><label>Module type</label><select value={node.data.moduleType} onChange={(event) => onChange({ moduleType: event.target.value })}>{moduleTypes.map((type) => <option key={type}>{type}</option>)}</select></div><div className="field"><label>Difficulty signal</label><select value={node.data.difficulty || 'Core'} onChange={(event) => onChange({ difficulty: event.target.value })}>{difficultyOptions.map((option) => <option key={option}>{option}</option>)}</select></div><div className="inspector-note"><span>Tip</span><p>Drag from the right handle to connect this module to the next step.</p></div></div> : edge ? <div className="edge-detail"><div className="edge-route"><strong>{edge.source}</strong><span>→</span><strong>{edge.target}</strong></div><p>This connection is part of the saved course graph. Select a module to edit its content.</p></div> : <div className="inspector-empty"><div className="empty-icon">⌁</div><p>Select a module on the canvas to edit its title, description, type, or difficulty.</p></div>}</aside>; }
function ValidationPanel({ validation }) { return <section className="validation-panel panel"><div className="validation-heading"><div><div className="eyebrow">Graph validation</div><h3>{validation ? (validation.valid ? 'Ready to simulate' : `${validation.issues.length} items to review`) : 'Check your graph before presenting'}</h3></div>{validation && <span className={classNames('status-badge', validation.valid ? 'status-ready' : 'status-review')}>{validation.valid ? 'Pass' : 'Review'}</span>}</div>{!validation ? <p className="muted-copy">Validation looks for a Start, an End, missing connections, invalid targets, unreachable modules, and cycles.</p> : validation.issues.length === 0 ? <p className="success-copy">All modules are titled, connected, and reachable from the Start module.</p> : <div className="validation-list">{validation.issues.map((issue, index) => <div className={classNames('validation-item', issue.severity)} key={`${issue.code}-${index}`}><span>{issue.severity === 'error' ? '!' : '·'}</span><div><strong>{issue.message}</strong><p>{issue.suggestion}</p></div></div>)}</div>}</section>; }

function LearnersPage({ learners, onCreate, onEdit, onDelete }) { return <div className="page-stack"><SectionHeading eyebrow="Learner profiles" title={`${learners.length} learner${learners.length === 1 ? '' : 's'} ready to test`} action={<button className="button button-blue" onClick={onCreate}>+ Add learner</button>} /><div className="profile-grid">{learners.map((learner) => <article className="profile-card" key={learner.id}><div className="profile-top"><div className="avatar">{learner.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div><div><h3>{learner.name}</h3><span>{learner.program || 'B.Tech CSE'} · {learner.section || 'Section A'} · {learner.pace} pace</span></div><span className={classNames('score-pill', learner.quizScore < 40 ? 'score-low' : learner.quizScore < 70 ? 'score-mid' : 'score-high')}>{learner.quizScore}</span></div><div className="score-meter"><span style={{ width: `${learner.quizScore}%` }} /></div><div className="profile-stats"><div><strong>{learner.completedModules?.length || 0}</strong><span>completed</span></div><div><strong>{learner.quizScore < 40 ? 'Revision' : learner.quizScore < 70 ? 'Practice' : 'Advanced'}</strong><span>likely branch</span></div></div><p className="profile-note">{learner.notes || 'No learner note yet.'}</p><div className="card-actions"><button className="text-button" onClick={() => onEdit(learner)}>Edit profile</button><button className="text-button danger-text" onClick={() => onDelete(learner)}>Delete</button></div></article>)}</div></div>; }

function RulesPage({ course, courses, rows, onCourseChange, onRowsChange, onAdd, onSave }) { if (!course) return <EmptyState title="Create a course before adding rules" description="Rules belong to a course graph and route learners at branching points." />; const update = (id, patch) => onRowsChange(rows.map((rule) => rule.id === id ? { ...rule, ...patch } : rule)); const remove = (id) => onRowsChange(rows.filter((rule) => rule.id !== id)); return <div className="page-stack"><div className="rules-header"><div><div className="eyebrow">Transparent routing</div><h2>Rules that explain the next step</h2><p>Edit the ordered rules used when the simulator reaches a branching module.</p></div><div className="field compact-field"><label>Course</label><select value={course.id} onChange={(event) => onCourseChange(event.target.value)}>{courses.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></div></div><div className="rule-callout"><span className="callout-icon">↳</span><div><strong>How routing works</strong><p>Rules are checked from top to bottom. The first matching rule must point to an outgoing connection from the current module. If none match, the first default connection is used.</p></div></div><div className="rules-list">{rows.map((rule, index) => <article className="rule-card" key={rule.id}><div className="rule-number">{String(index + 1).padStart(2, '0')}</div><div className="rule-main"><div className="rule-topline"><input className="rule-name" value={rule.name} onChange={(event) => update(rule.id, { name: event.target.value })} /><button className="icon-button danger" onClick={() => remove(rule.id)}>×</button></div><div className="rule-controls"><select value={rule.sourceModuleId || ''} onChange={(event) => update(rule.id, { sourceModuleId: event.target.value })}>{course.nodes.filter((node) => node.data.moduleType !== 'End').map((node) => <option key={node.id} value={node.id}>{node.data.title}</option>)}</select><select value={rule.field} onChange={(event) => update(rule.id, { field: event.target.value })}><option value="quizScore">Quiz score</option><option value="pace">Learning pace</option><option value="difficultyPreference">Difficulty preference</option><option value="completedCount">Completed modules</option></select><select value={rule.operator} onChange={(event) => update(rule.id, { operator: event.target.value })}>{operators.map((operator) => <option key={operator.value} value={operator.value}>{operator.label}</option>)}</select><input value={Array.isArray(rule.value) ? rule.value.join(', ') : rule.value} onChange={(event) => update(rule.id, { value: event.target.value })} placeholder={rule.operator === 'between' ? '40, 69' : '40'} /><span className="rule-arrow">→</span><select value={rule.targetModuleId} onChange={(event) => update(rule.id, { targetModuleId: event.target.value })}>{course.nodes.filter((node) => node.data.moduleType !== 'Start').map((node) => <option key={node.id} value={node.id}>{node.data.title}</option>)}</select></div><textarea className="rule-rationale" value={rule.rationale || ''} onChange={(event) => update(rule.id, { rationale: event.target.value })} placeholder="Why should this learner take this branch?" /></div></article>)}</div><div className="rules-actions"><button className="button button-quiet" onClick={onAdd}>+ Add rule</button><button className="button button-blue" onClick={onSave}>Save rules</button></div></div>; }

function SimulationPage({ courses, learners, course, courseId, learnerId, result, step, playing, onCourseChange, onLearnerChange, onRun, onPlay, onPause, onNext, onReset, onFull }) { return <div className="page-stack simulation-page"><div className="simulation-setup panel"><div><div className="eyebrow">Choose your test case</div><h2>Simulate a real learning path</h2><p>Run the same GLA course with different student signals to make the adaptive branch easy to explain.</p></div><div className="simulation-selects"><div className="field"><label>Course</label><select value={courseId || ''} onChange={(event) => onCourseChange(event.target.value)}>{courses.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></div><div className="field"><label>Learner profile</label><select value={learnerId || ''} onChange={(event) => onLearnerChange(event.target.value)}>{learners.map((learner) => <option key={learner.id} value={learner.id}>{learner.name} · score {learner.quizScore}</option>)}</select></div><button className="button button-blue simulation-run" onClick={onRun}>Simulate learning path <span>→</span></button></div></div>{result ? <><div className="simulation-grid"><div className="panel simulation-canvas-panel"><div className="simulation-panel-heading"><div><div className="eyebrow">Live route</div><h3>{result.learnerName} is travelling through the graph</h3></div><span className="step-count">Step {Math.min(step + 1, result.route.length)} / {result.route.length}</span></div><GraphCanvas course={course} simulation={result} step={step} onChange={() => {}} /><div className="simulation-controls"><button className="control-button" onClick={onReset}>Reset</button>{playing ? <button className="control-button control-primary" onClick={onPause}>Pause</button> : <button className="control-button control-primary" onClick={onPlay} disabled={step >= result.routeNodeIds.length - 1}>Play</button>}<button className="control-button" onClick={onNext} disabled={step >= result.routeNodeIds.length - 1}>Next step</button><button className="control-button" onClick={onFull}>Run full simulation</button></div></div><SimulationSummary result={result} course={course} step={step} /></div></> : <div className="simulation-empty panel"><div className="simulation-empty-icon">▷</div><h3>Your route will appear here</h3><p>Select a learner, then run the simulation to watch the graph light up one module at a time.</p><div className="route-preview"><span>Start</span><i>→</i><span>Foundation Check</span><i>→</i><span className="branch-chip">adaptive branch</span><i>→</i><span>End</span></div></div>}</div>; }
function SimulationSummary({ result, course, step }) { return <aside className="simulation-summary"><div className="panel result-panel"><div className="eyebrow">Simulation result</div><h3>{result.finalDestination}</h3><p className="result-subtitle">Final destination for {result.learnerName}</p><div className="result-stats"><div><strong>{result.route.length}</strong><span>modules visited</span></div><div><strong>{result.matchedRules.length}</strong><span>rules matched</span></div></div><div className="route-list"><div className="eyebrow">Selected route</div>{result.route.map((item, index) => <div className={classNames('route-row', index <= step && 'route-row-active')} key={item.id}><span className="route-index">{String(index + 1).padStart(2, '0')}</span><div><strong>{item.title}</strong><span>{item.type}</span></div>{index < result.route.length - 1 && <b>↓</b>}</div>)}</div></div><div className="panel reason-panel"><div className="eyebrow">Why the branch was selected</div>{result.reasons.length === 0 ? <p className="muted-copy">No branch decisions yet.</p> : result.reasons.map((reason, index) => <div className="reason-row" key={`${reason.from}-${index}`}><span>{index + 1}</span><p>{reason.text}</p></div>)}</div>{result.warnings?.length > 0 && <div className="panel warning-panel"><div className="eyebrow">Validation warnings</div>{result.warnings.map((warning) => <p key={warning}>! {warning}</p>)}</div>}</aside>; }

function CourseModal({ modal, onClose, onSubmit }) { const [draft, setDraft] = useState(modal.draft); return <div className="modal-backdrop"><div className="modal"><div className="modal-heading"><div><div className="eyebrow">New GLA course</div><h2>Start a learning journey</h2></div><button className="icon-button" onClick={onClose}>×</button></div><div className="modal-form"><div className="field"><label>Course title</label><input autoFocus value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="e.g. Web fundamentals" /></div><div className="field"><label>Description</label><textarea rows="4" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="What will learners practise?" /></div></div><div className="modal-actions"><button className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-blue" onClick={() => onSubmit(draft)}>Create draft</button></div></div></div>; }
function LearnerModal({ modal, onClose, onSubmit }) { const initial = modal.learner || { name: '', quizScore: 50, pace: 'Normal', difficultyPreference: 'Intermediate', completedModules: [], notes: '' }; const [draft, setDraft] = useState({ ...initial, completedModules: initial.completedModules || [] }); const update = (patch) => setDraft({ ...draft, ...patch }); return <div className="modal-backdrop"><div className="modal"><div className="modal-heading"><div><div className="eyebrow">{modal.mode === 'create' ? 'New student' : 'Edit student profile'}</div><h2>{modal.mode === 'create' ? 'Add a GLA learner signal' : draft.name}</h2></div><button className="icon-button" onClick={onClose}>×</button></div><div className="modal-grid"><div className="field"><label>Learner name</label><input autoFocus value={draft.name} onChange={(event) => update({ name: event.target.value })} placeholder="e.g. Jordan Lee" /></div><div className="field"><label>Average quiz score</label><input type="number" min="0" max="100" value={draft.quizScore} onChange={(event) => update({ quizScore: event.target.value })} /></div><div className="field"><label>Preferred pace</label><select value={draft.pace} onChange={(event) => update({ pace: event.target.value })}><option>Slow</option><option>Normal</option><option>Fast</option></select></div><div className="field"><label>Difficulty preference</label><select value={draft.difficultyPreference} onChange={(event) => update({ difficultyPreference: event.target.value })}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></div></div><div className="field"><label>Completed module IDs <span className="label-hint">comma separated</span></label><input value={draft.completedModules.join(', ')} onChange={(event) => update({ completedModules: event.target.value.split(',').map((item) => item.trim()).filter(Boolean) })} placeholder="introduction, basics" /></div><div className="field"><label>Instructor note</label><textarea rows="3" value={draft.notes} onChange={(event) => update({ notes: event.target.value })} placeholder="Add context for the demo..." /></div><div className="modal-actions"><button className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-blue" onClick={() => onSubmit(draft)}>Save profile</button></div></div></div>; }

export default App;
