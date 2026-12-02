import { evaluateRulesAtNode } from './rulesEngine.js';

function nodeTitle(node) { return node?.data?.title || node?.title || node?.id || 'Untitled module'; }
function nodeType(node) { return node?.data?.moduleType || node?.moduleType; }

export function validateCourse(course) {
  const nodes = course?.nodes || [];
  const edges = course?.edges || [];
  const nodeIds = new Set(nodes.map((node) => node.id));
  const issues = [];
  const starts = nodes.filter((node) => nodeType(node) === 'Start');
  const ends = nodes.filter((node) => nodeType(node) === 'End');

  if (starts.length === 0) issues.push({ severity: 'error', code: 'missing-start', message: 'No Start module exists.', suggestion: 'Add one Start module so the simulator knows where to begin.' });
  if (starts.length > 1) issues.push({ severity: 'warning', code: 'multiple-starts', message: 'More than one Start module exists.', suggestion: 'Keep one clear entry point for a learner path.' });
  if (ends.length === 0) issues.push({ severity: 'error', code: 'missing-end', message: 'No End module exists.', suggestion: 'Add an End module so routes have a clear destination.' });

  nodes.forEach((node) => {
    if (!nodeTitle(node).trim()) issues.push({ severity: 'error', code: 'untitled-module', message: `Module ${node.id} has no title.`, suggestion: 'Give every module a short, meaningful title.' });
    const outgoing = edges.filter((edge) => edge.source === node.id);
    if (nodeType(node) !== 'End' && outgoing.length === 0) {
      issues.push({ severity: 'warning', code: 'missing-connection', message: `${nodeTitle(node)} has no outgoing connection.`, suggestion: 'Connect it to the next learning step or mark it as an End module.' });
    }
  });

  edges.forEach((edge) => {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
      issues.push({ severity: 'error', code: 'invalid-edge', message: `Connection ${edge.id} points to a missing module.`, suggestion: 'Delete the broken connection and reconnect valid modules.' });
    }
  });

  const adjacency = new Map(nodes.map((node) => [node.id, []]));
  edges.forEach((edge) => { if (adjacency.has(edge.source) && nodeIds.has(edge.target)) adjacency.get(edge.source).push(edge.target); });
  const reachable = new Set();
  const queue = starts.map((node) => node.id);
  while (queue.length) {
    const id = queue.shift();
    if (reachable.has(id)) continue;
    reachable.add(id);
    (adjacency.get(id) || []).forEach((next) => { if (!reachable.has(next)) queue.push(next); });
  }
  nodes.filter((node) => !reachable.has(node.id)).forEach((node) => {
    issues.push({ severity: 'warning', code: 'unreachable', message: `${nodeTitle(node)} is unreachable from Start.`, suggestion: 'Connect this module into the learning path or remove it from the draft.' });
  });

  const visiting = new Set();
  const visited = new Set();
  let cycleFound = false;
  function visit(id) {
    if (visiting.has(id)) { cycleFound = true; return; }
    if (visited.has(id)) return;
    visiting.add(id);
    (adjacency.get(id) || []).forEach(visit);
    visiting.delete(id);
    visited.add(id);
  }
  nodes.forEach((node) => visit(node.id));
  if (cycleFound) issues.push({ severity: 'warning', code: 'cycle', message: 'The graph contains a cycle.', suggestion: 'Cycles are allowed for drafts, but keep a visited-node guard so simulations can exit safely.' });

  return { valid: !issues.some((issue) => issue.severity === 'error'), issues, summary: { nodes: nodes.length, edges: edges.length, reachable: reachable.size, starts: starts.length, ends: ends.length } };
}

export function simulateCourse(course, learner, maxSteps = 24) {
  const nodes = course?.nodes || [];
  const edges = course?.edges || [];
  const rules = course?.rules || [];
  const modulesById = Object.fromEntries(nodes.map((node) => [node.id, node]));
  const start = nodes.find((node) => nodeType(node) === 'Start');
  const routeNodeIds = [];
  const selectedEdgeIds = [];
  const matchedRules = [];
  const reasons = [];
  const warnings = [];
  const visited = new Set();
  let current = start;
  let steps = 0;

  if (!start) return { learnerName: learner.name, routeNodeIds, selectedEdgeIds, route: [], matchedRules, reasons, warnings: ['Simulation could not start because the graph has no Start module.'], finalDestination: 'Not reached', validationWarnings: ['Missing Start module.'], stepLimitReached: false };

  while (current && steps <= maxSteps) {
    if (visited.has(current.id)) {
      warnings.push(`Stopped at ${nodeTitle(current)} because this route revisited a module.`);
      break;
    }
    visited.add(current.id);
    routeNodeIds.push(current.id);
    if (nodeType(current) === 'End') break;

    const outgoing = edges.filter((edge) => edge.source === current.id && modulesById[edge.target]);
    const decision = evaluateRulesAtNode({ rules, outgoingEdges: outgoing, learner, modulesById, currentNodeId: current.id });
    reasons.push({ from: current.id, to: decision.nextNodeId, text: decision.reason, ruleId: decision.matchedRule?.id || null });
    if (decision.matchedRule) matchedRules.push({ ...decision.matchedRule, atModuleId: current.id });
    if (!decision.nextNodeId) {
      warnings.push(`Stopped at ${nodeTitle(current)} because there is no valid outgoing connection.`);
      break;
    }
    const edge = outgoing.find((candidate) => candidate.target === decision.nextNodeId);
    if (edge) selectedEdgeIds.push(edge.id);
    current = modulesById[decision.nextNodeId];
    steps += 1;
  }

  const stepLimitReached = steps > maxSteps;
  if (stepLimitReached) warnings.push(`Stopped after ${maxSteps} steps to prevent an infinite simulation.`);
  if (!current || nodeType(current) !== 'End') warnings.push('This route did not reach an End module. Review the validation panel for suggestions.');

  return {
    learnerName: learner.name,
    routeNodeIds,
    selectedEdgeIds,
    route: routeNodeIds.map((id) => ({ id, title: nodeTitle(modulesById[id]), type: nodeType(modulesById[id]) })),
    matchedRules,
    reasons,
    warnings,
    finalDestination: current ? nodeTitle(current) : 'Not reached',
    validationWarnings: validateCourse(course).issues.map((issue) => issue.message),
    stepLimitReached
  };
}
