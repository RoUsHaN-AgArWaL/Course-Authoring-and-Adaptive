const json = async (response) => {
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || `Request failed with status ${response.status}`);
  }
  return response.status === 204 ? null : response.json();
};

export const api = {
  getCourses: () => fetch('/api/courses').then(json),
  getSimulations: () => fetch('/api/simulations').then(json),
  createCourse: (payload) => fetch('/api/courses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).then(json),
  updateCourse: (id, payload) => fetch(`/api/courses/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).then(json),
  deleteCourse: (id) => fetch(`/api/courses/${id}`, { method: 'DELETE' }).then(json),
  getLearners: () => fetch('/api/learners').then(json),
  createLearner: (payload) => fetch('/api/learners', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).then(json),
  updateLearner: (id, payload) => fetch(`/api/learners/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).then(json),
  deleteLearner: (id) => fetch(`/api/learners/${id}`, { method: 'DELETE' }).then(json),
  updateRules: (id, rules) => fetch(`/api/courses/${id}/rules`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rules }) }).then(json),
  validateCourse: (id) => fetch(`/api/courses/${id}/validate`, { method: 'POST' }).then(json),
  runSimulation: (courseId, learnerId) => fetch('/api/simulations/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId, learnerId }) }).then(json)
};
