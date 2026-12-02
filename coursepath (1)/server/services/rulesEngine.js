const operatorLabels = {
  lt: 'is below',
  lte: 'is at most',
  eq: 'equals',
  gte: 'is at least',
  gt: 'is above',
  between: 'is between'
};

function valueForField(learner, field) {
  if (field === 'completedCount') return learner.completedModules?.length ?? 0;
  return learner[field];
}

export function compareValue(actual, operator, expected) {
  switch (operator) {
    case 'lt': return Number(actual) < Number(expected);
    case 'lte': return Number(actual) <= Number(expected);
    case 'eq': return String(actual).toLowerCase() === String(expected).toLowerCase();
    case 'gte': return Number(actual) >= Number(expected);
    case 'gt': return Number(actual) > Number(expected);
    case 'between': return Number(actual) >= Number(expected?.[0]) && Number(actual) <= Number(expected?.[1]);
    default: return false;
  }
}

export function formatCondition(rule, learner) {
  const actual = valueForField(learner, rule.field);
  const fieldLabel = rule.field === 'quizScore' ? 'quiz score' : rule.field === 'completedCount' ? 'completed modules' : rule.field;
  const expected = Array.isArray(rule.value) ? `${rule.value[0]} and ${rule.value[1]}` : rule.value;
  return `${fieldLabel} ${operatorLabels[rule.operator] || rule.operator} ${expected} (learner: ${actual ?? 'not set'})`;
}

export function evaluateRulesAtNode({ rules = [], outgoingEdges = [], learner, modulesById = {}, currentNodeId }) {
  const outgoingTargets = new Set(outgoingEdges.map((edge) => edge.target));
  const orderedRules = [...rules].sort((a, b) => Number(a.priority) - Number(b.priority));
  for (const rule of orderedRules) {
    if (rule.sourceModuleId && rule.sourceModuleId !== currentNodeId) continue;
    const actual = valueForField(learner, rule.field);
    const targetIsAvailable = outgoingTargets.has(rule.targetModuleId);
    if (targetIsAvailable && actual !== undefined && compareValue(actual, rule.operator, rule.value)) {
      const targetTitle = modulesById[rule.targetModuleId]?.data?.title || rule.targetModuleId;
      return {
        nextNodeId: rule.targetModuleId,
        matchedRule: rule,
        reason: `${rule.name}: ${formatCondition(rule, learner)} → ${targetTitle}.`
      };
    }
  }
  if (outgoingEdges.length > 0) {
    const fallback = outgoingEdges[0];
    const targetTitle = modulesById[fallback.target]?.data?.title || fallback.target;
    return {
      nextNodeId: fallback.target,
      matchedRule: null,
      reason: `No rule matched, so the default connection continues to ${targetTitle}.`
    };
  }
  return { nextNodeId: null, matchedRule: null, reason: 'There is no outgoing connection from this module.' };
}

export function rulePreview(rule) {
  return `${rule.field} ${operatorLabels[rule.operator] || rule.operator} ${Array.isArray(rule.value) ? rule.value.join('–') : rule.value}`;
}
