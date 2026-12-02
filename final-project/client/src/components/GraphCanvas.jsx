import { useEffect, useMemo, useRef } from 'react';
import { addEdge, Background, Controls, MiniMap, ReactFlow, useEdgesState, useNodesState, Handle, Position } from '@xyflow/react';

const typeClass = { Start: 'node-start', Lesson: 'node-lesson', Quiz: 'node-quiz', Revision: 'node-revision', End: 'node-end' };

function CourseNode({ data, selected }) {
  return (
    <div className={`course-node ${typeClass[data.moduleType] || 'node-lesson'} ${data.highlighted ? 'is-visited' : ''} ${data.active ? 'is-active' : ''} ${selected ? 'is-selected' : ''}`}>
      <Handle type="target" position={Position.Left} />
      <div className="course-node-topline">
        <span className="node-type">{data.moduleType}</span>
        {data.difficulty && <span className="node-difficulty">{data.difficulty}</span>}
      </div>
      <div className="course-node-title">{data.title || 'Untitled module'}</div>
      <div className="course-node-description">{data.description || 'Add a description in the module panel.'}</div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const nodeTypes = { module: CourseNode };
const graphSignature = (nodes, edges) => JSON.stringify({ nodes, edges });

export default function GraphCanvas({ course, selectedNodeId, onSelectNode, onSelectEdge, onChange, simulation, step }) {
  const hydrating = useRef(true);
  const lastInternalSignature = useRef('');
  const [nodes, setNodes, onNodesChange] = useNodesState(course.nodes || []);
  const [edges, setEdges, onEdgesChange] = useEdgesState(course.edges || []);
  const sourceSignature = useMemo(() => graphSignature(course.nodes || [], course.edges || []), [course.nodes, course.edges]);

  // Rehydrate when the parent changes the graph externally (inspector edits, add/delete).
  // Internal drag/connect changes mark their own signature so they are not immediately reset.
  useEffect(() => {
    if (sourceSignature === lastInternalSignature.current) return;
    hydrating.current = true;
    setNodes(course.nodes || []);
    setEdges(course.edges || []);
    lastInternalSignature.current = sourceSignature;
    const timeout = setTimeout(() => { hydrating.current = false; }, 0);
    return () => clearTimeout(timeout);
  }, [course.id, sourceSignature]);

  useEffect(() => {
    if (hydrating.current) return;
    const nextSignature = graphSignature(nodes, edges);
    lastInternalSignature.current = nextSignature;
    onChange?.(nodes, edges);
  }, [nodes, edges]);

  const highlightedNodeIds = useMemo(() => new Set((simulation?.routeNodeIds || []).slice(0, Math.max(0, step + 1))), [simulation, step]);
  const highlightedEdgeIds = useMemo(() => new Set((simulation?.selectedEdgeIds || []).slice(0, Math.max(0, step))), [simulation, step]);
  const visibleNodes = useMemo(() => nodes.map((node) => ({ ...node, data: { ...node.data, highlighted: highlightedNodeIds.has(node.id), active: node.id === (simulation?.routeNodeIds || [])[step] } })), [nodes, highlightedNodeIds, simulation, step]);
  const visibleEdges = useMemo(() => edges.map((edge) => ({ ...edge, className: highlightedEdgeIds.has(edge.id) ? 'sim-edge active-edge' : '', animated: highlightedEdgeIds.has(edge.id) })), [edges, highlightedEdgeIds]);

  const handleConnect = (connection) => {
    setEdges((current) => addEdge({ ...connection, id: `edge-${Date.now()}`, type: 'smoothstep' }, current));
  };

  return (
    <div className="graph-shell">
      <div className="graph-legend">
        <span><i className="legend-dot dot-start" />Start</span>
        <span><i className="legend-dot dot-lesson" />Lesson</span>
        <span><i className="legend-dot dot-quiz" />Quiz</span>
        <span><i className="legend-dot dot-revision" />Revision</span>
        <span><i className="legend-dot dot-end" />End</span>
      </div>
      <ReactFlow
        nodes={visibleNodes}
        edges={visibleEdges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={handleConnect}
        onNodeClick={(_event, node) => onSelectNode?.(node.id)}
        onEdgeClick={(_event, edge) => onSelectEdge?.(edge.id)}
        onPaneClick={() => { onSelectNode?.(null); onSelectEdge?.(null); }}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        deleteKeyCode={['Backspace', 'Delete']}
        proOptions={{ hideAttribution: true }}
      >
        <MiniMap nodeColor={(node) => ({ Start: '#2f6bff', Lesson: '#4d7cff', Quiz: '#f0a43c', Revision: '#9f7aea', End: '#27a88a' }[node.data?.moduleType] || '#97a3b6')} maskColor="rgba(240, 244, 249, 0.78)" />
        <Controls showInteractive={false} />
        <Background color="#d7dee8" gap={20} size={1} />
      </ReactFlow>
    </div>
  );
}
