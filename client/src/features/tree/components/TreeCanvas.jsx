import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPeopleMap } from '../../../utils/index.js';
import { buildTreeLayout } from '../utils/treeLayout.js';
import { useTreeFiltering } from '../hooks/useTreeFiltering.js';
import { useTreeViewport } from '../hooks/useTreeViewport.js';
import { useTreeAnimations } from '../hooks/useTreeAnimations.js';
import { useSiblingReorder } from '../hooks/useSiblingReorder.js';
import TreeToolbar from './TreeToolbar.jsx';
import TreeFocusBanner from './TreeFocusBanner.jsx';
import TreeEdges from './TreeEdges.jsx';
import TreeNodeUnit from './TreeNodeUnit.jsx';
import TreeNodeTooltip from './TreeNodeTooltip.jsx';
import TreeEmptyState from './TreeEmptyState.jsx';
import SinglePersonNudge from './SinglePersonNudge.jsx';
import TreeLegend from './TreeLegend.jsx';

function TreeCanvas({
  people,
  subjectId,
  selectedId,
  rootPersonId,
  leftSidebarOpen = false,
  rightSidebarOpen = false,
  onSetRoot,
  onSelectPerson,
  onQuickAdd,
  onReorderSiblings,
}) {
  const [branch, setBranch] = useState('all');
  const [query, setQuery] = useState('');
  const [hoveredId, setHoveredId] = useState(null);
  const hoverLeaveTimerRef = useRef(null);

  const clearHoverLeaveTimer = useCallback(() => {
    if (hoverLeaveTimerRef.current !== null) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
  }, []);

  const handleNodeHoverStart = useCallback(
    (id) => {
      clearHoverLeaveTimer();
      setHoveredId(id);
    },
    [clearHoverLeaveTimer]
  );

  const handleNodeHoverEnd = useCallback(
    (id) => {
      clearHoverLeaveTimer();
      hoverLeaveTimerRef.current = setTimeout(() => {
        hoverLeaveTimerRef.current = null;
        setHoveredId((curr) => (curr === id ? null : curr));
      }, 120);
    },
    [clearHoverLeaveTimer]
  );

  useEffect(() => clearHoverLeaveTimer, [clearHoverLeaveTimer]);

  const peopleMap = useMemo(() => createPeopleMap(people), [people]);

  const layout = useMemo(
    () => buildTreeLayout(people, subjectId, rootPersonId),
    [people, subjectId, rootPersonId]
  );

  const activeRootPerson = layout.activeRootId
    ? peopleMap.get(layout.activeRootId) || null
    : null;

  const prevGenerationPerson = layout.prevGenerationPersonId
    ? peopleMap.get(layout.prevGenerationPersonId) || null
    : null;

  // Structural signature so GSAP transition runs on root switch or structural change
  const layoutSignature = useMemo(() => {
    const ids = people
      .map((p) => `${p._id}:${(p.parentIds || []).length}:${(p.spouseIds || []).length}`)
      .sort()
      .join(',');
    return `${subjectId || ''}|root:${layout.activeRootId || 'full'}|${ids}`;
  }, [people, subjectId, layout.activeRootId]);

  const {
    relationshipById,
    unitMap,
    highlightedLineage,
    matchesFilter,
    unitMatchesFilterDeep,
    unitMatchesFilter,
    hasActiveFilter,
    matchedCount,
  } = useTreeFiltering({
    people,
    peopleMap,
    subjectId,
    layout,
    branch,
    query,
    hoveredId,
  });

  const {
    viewportRef,
    contentRef,
    stageRef,
    scale,
    dragging,
    focusedCluster,
    setFocusedCluster,
    fitWholeTree,
    centerOnSubject,
    resetFocusView,
    adjustZoom,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleDoubleClick,
  } = useTreeViewport({
    people,
    peopleMap,
    subjectId,
    layout,
    onSetRoot,
    leftSidebarOpen,
    rightSidebarOpen,
  });

  const clearHoverImmediately = useCallback(() => {
    clearHoverLeaveTimer();
    setHoveredId(null);
  }, [clearHoverLeaveTimer]);

  const {
    reorderableUnitIds,
    isReordering,
    draggedUnitId,
    draggedSubtreeIds,
    unitOffsetsY,
    handleReorderPointerDown,
  } = useSiblingReorder({
    layout,
    scale,
    peopleMap,
    onCommitOrder: onReorderSiblings,
    onHoverClear: clearHoverImmediately,
  });

  useTreeAnimations({
    stageRef,
    unitsLength: layout.units.length,
    layoutSignature,
  });

  const handleNodeClick = useCallback(
    (person) => {
      const pid = String(person._id);
      clearHoverLeaveTimer();
      setHoveredId(null);
      setFocusedCluster(null);

      // Clicking the active root opens their profile drawer; clicking anyone else re-roots smoothly
      if (layout.activeRootId === pid || !onSetRoot) {
        onSelectPerson(person);
      } else {
        onSetRoot(pid);
      }
    },
    [layout.activeRootId, onSetRoot, onSelectPerson, setFocusedCluster, clearHoverLeaveTimer]
  );

  const hoveredNode = useMemo(
    () => (hoveredId ? layout.nodes.find((n) => n.id === hoveredId) || null : null),
    [hoveredId, layout.nodes]
  );

  if (people.length === 0) {
    return <TreeEmptyState onAddFirst={() => onQuickAdd({ mode: 'new' })} />;
  }

  const scaledWidth = Math.ceil(layout.width * scale);
  const scaledHeight = Math.ceil(layout.height * scale);

  return (
    <div
      style={{ touchAction: 'none', overscrollBehavior: 'none' }}
      className="flex flex-col h-[calc(100vh-3.5rem)] md:h-screen mindmap-canvas-bg relative overflow-hidden"
    >
      <TreeToolbar
        query={query}
        setQuery={setQuery}
        branch={branch}
        setBranch={setBranch}
        activeRootId={layout.activeRootId}
        activeRootPerson={activeRootPerson}
        prevGenerationPerson={prevGenerationPerson}
        nodeCount={layout.nodes.length}
        hasActiveFilter={hasActiveFilter}
        matchedCount={matchedCount}
        scale={scale}
        onSetRoot={onSetRoot}
        onSelectPerson={onSelectPerson}
        onAdjustZoom={adjustZoom}
        onFit={fitWholeTree}
        onCenterSubject={centerOnSubject}
      />

      <TreeFocusBanner focusedCluster={focusedCluster} onReset={resetFocusView} />

      {/* Bidirectional Obsidian Canvas */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        style={{ touchAction: 'none', overscrollBehavior: 'contain' }}
        className={`flex-1 relative overflow-auto select-none mindmap-scroll ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          ref={contentRef}
          className="mindmap-dot-grid"
          style={{
            width: `${scaledWidth}px`,
            height: `${scaledHeight}px`,
            minWidth: '100%',
            minHeight: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          <div
            ref={stageRef}
            style={{
              transform: `scale(${scale})`,
              transformOrigin: 'center center',
              width: `${layout.width}px`,
              height: `${layout.height}px`,
              flexShrink: 0,
              transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="relative"
          >
            <TreeEdges
              width={layout.width}
              height={layout.height}
              edges={layout.edges}
              unitMap={unitMap}
              hasActiveFilter={hasActiveFilter}
              highlightedLineage={highlightedLineage}
              focusedCluster={focusedCluster}
              hoveredId={hoveredId}
              matchesFilter={matchesFilter}
              unitMatchesFilterDeep={unitMatchesFilterDeep}
              unitOffsetsY={unitOffsetsY}
              isReordering={isReordering}
              draggedSubtreeIds={draggedSubtreeIds}
            />

            {layout.units.map((unit) => (
              <TreeNodeUnit
                key={unit.id}
                unit={unit}
                subjectId={subjectId}
                selectedId={selectedId}
                activeRootId={layout.activeRootId}
                hoveredId={hoveredId}
                highlightedLineage={highlightedLineage}
                hasActiveFilter={hasActiveFilter}
                focusedCluster={focusedCluster}
                relationshipById={relationshipById}
                unitMatchesFilter={unitMatchesFilter}
                canReorder={reorderableUnitIds.has(unit.id)}
                isReordering={isReordering}
                isDragging={draggedUnitId === unit.id}
                isInDraggedSubtree={Boolean(draggedSubtreeIds?.has(unit.id))}
                dragOffsetY={unitOffsetsY?.get(unit.id) || 0}
                onReorderPointerDown={handleReorderPointerDown}
                onNodeHoverStart={handleNodeHoverStart}
                onNodeHoverEnd={handleNodeHoverEnd}
                onNodeClick={handleNodeClick}
              />
            ))}

            <TreeNodeTooltip
              node={hoveredNode}
              subjectId={subjectId}
              activeRootId={layout.activeRootId}
              relationshipById={relationshipById}
            />
          </div>
        </div>
      </div>

      {people.length === 1 && (
        <SinglePersonNudge person={people[0]} onQuickAdd={onQuickAdd} />
      )}

      <TreeLegend />
    </div>
  );
}

export default memo(TreeCanvas);
