import { useCallback, useRef, useState } from 'react';
import { checklistService, peopleService } from '../services/index.js';

function areStringArraysEqual(a, b) {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (String(a[i]) !== String(b[i])) return false;
  }
  return true;
}

function areRecordsEqual(prev, next) {
  if (prev === next) return true;
  if (!prev || !next) return false;
  const prevKeys = Object.keys(prev);
  const nextKeys = Object.keys(next);
  if (prevKeys.length !== nextKeys.length) return false;
  for (const key of prevKeys) {
    const pv = prev[key];
    const nv = next[key];
    if (Array.isArray(pv) || Array.isArray(nv)) {
      if (!areStringArraysEqual(pv, nv)) return false;
    } else if (pv !== nv) {
      return false;
    }
  }
  return true;
}

function sortPeople(list) {
  return list.sort((a, b) => {
    const genDiff = (a.generationHint ?? 0) - (b.generationHint ?? 0);
    if (genDiff !== 0) return genDiff;
    const soDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
    if (soDiff !== 0) return soDiff;
    return (a.fullName || '').localeCompare(b.fullName || '');
  });
}

function sortChecklists(list) {
  return list.sort((a, b) => {
    const compDiff = Number(Boolean(a.completed)) - Number(Boolean(b.completed));
    if (compDiff !== 0) return compDiff;
    return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
  });
}

function mergePeopleList(prevList, incomingList) {
  if (!Array.isArray(incomingList) || incomingList.length === 0) return prevList;
  const byId = new Map();
  for (const p of prevList) {
    byId.set(String(p._id), p);
  }

  let changed = false;
  let needsSort = false;

  for (const incoming of incomingList) {
    if (!incoming?._id) continue;
    const id = String(incoming._id);
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, incoming);
      changed = true;
      needsSort = true;
    } else if (!areRecordsEqual(existing, incoming)) {
      if (
        (existing.generationHint ?? 0) !== (incoming.generationHint ?? 0) ||
        (existing.sort_order ?? 0) !== (incoming.sort_order ?? 0) ||
        existing.fullName !== incoming.fullName
      ) {
        needsSort = true;
      }
      byId.set(id, incoming);
      changed = true;
    }
  }

  if (!changed) return prevList;
  const next = Array.from(byId.values());
  return needsSort ? sortPeople(next) : next;
}

export function useWorkspaceData(showToast) {
  const [people, setPeople] = useState([]);
  const [checklists, setChecklists] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const inFlightRef = useRef(null);

  const loadWorkspaceData = useCallback(
    async ({ silent = false } = {}) => {
      if (inFlightRef.current) {
        return inFlightRef.current;
      }

      if (!silent) {
        setDataLoading(true);
      }

      const promise = (async () => {
        try {
          const [pRes, cRes] = await Promise.all([
            peopleService.getPeople(),
            checklistService.getChecklists(),
          ]);

          const incomingPeople = pRes.people || [];
          const incomingChecklists = cRes.checklists || [];

          setPeople((prev) => {
            if (prev.length === incomingPeople.length) {
              const prevById = new Map(prev.map((p) => [String(p._id), p]));
              let same = true;
              const reused = incomingPeople.map((item) => {
                const existing = prevById.get(String(item._id));
                if (existing && areRecordsEqual(existing, item)) return existing;
                same = false;
                return item;
              });
              if (same && prev.every((p, idx) => p === reused[idx])) return prev;
              return reused;
            }
            return incomingPeople;
          });

          setChecklists((prev) => {
            if (prev.length === incomingChecklists.length) {
              const prevById = new Map(prev.map((c) => [String(c._id), c]));
              let same = true;
              const reused = incomingChecklists.map((item) => {
                const existing = prevById.get(String(item._id));
                if (existing && areRecordsEqual(existing, item)) return existing;
                same = false;
                return item;
              });
              if (same && prev.every((c, idx) => c === reused[idx])) return prev;
              return reused;
            }
            return incomingChecklists;
          });
        } catch (err) {
          if (!silent) {
            showToast(err.message || 'Failed to load family archive.', 'error');
          }
        } finally {
          inFlightRef.current = null;
          if (!silent) {
            setDataLoading(false);
          }
        }
      })();

      inFlightRef.current = promise;
      return promise;
    },
    [showToast]
  );

  const upsertPeople = useCallback((incomingList) => {
    if (!Array.isArray(incomingList) || incomingList.length === 0) return;
    setPeople((prev) => mergePeopleList(prev, incomingList));
  }, []);

  const applySiblingOrder = useCallback((orderItems) => {
    if (!Array.isArray(orderItems) || orderItems.length === 0) return;
    const nextById = new Map(
      orderItems.map((item) => [String(item.id), Number(item.sort_order)])
    );
    setPeople((prev) => {
      let changed = false;
      const next = prev.map((person) => {
        const pid = String(person._id);
        if (!nextById.has(pid)) return person;
        const nextOrder = nextById.get(pid);
        if ((person.sort_order ?? 0) === nextOrder) return person;
        changed = true;
        return { ...person, sort_order: nextOrder };
      });
      return changed ? sortPeople(next) : prev;
    });
  }, []);

  const removePerson = useCallback((deletedId, updatedPeople = []) => {
    if (!deletedId) return;
    const idStr = String(deletedId);
    setPeople((prev) => {
      let changed = false;
      const filtered = [];
      for (const p of prev) {
        if (String(p._id) === idStr) {
          changed = true;
          continue;
        }
        const hasParentRef = (p.parentIds || []).some((pid) => String(pid) === idStr);
        const hasSpouseRef = (p.spouseIds || []).some((sid) => String(sid) === idStr);
        if (hasParentRef || hasSpouseRef) {
          changed = true;
          filtered.push({
            ...p,
            parentIds: hasParentRef
              ? p.parentIds.filter((pid) => String(pid) !== idStr)
              : p.parentIds,
            spouseIds: hasSpouseRef
              ? p.spouseIds.filter((sid) => String(sid) !== idStr)
              : p.spouseIds,
          });
        } else {
          filtered.push(p);
        }
      }
      const base = changed ? filtered : prev;
      return updatedPeople.length > 0 ? mergePeopleList(base, updatedPeople) : base;
    });
  }, []);

  const upsertChecklist = useCallback((item) => {
    if (!item?._id) return;
    const idStr = String(item._id);
    setChecklists((prev) => {
      const idx = prev.findIndex((c) => String(c._id) === idStr);
      if (idx === -1) {
        return sortChecklists([item, ...prev]);
      }
      if (areRecordsEqual(prev[idx], item)) {
        return prev;
      }
      const next = prev.slice();
      next[idx] = item;
      return sortChecklists(next);
    });
  }, []);

  const removeChecklist = useCallback((deletedId) => {
    if (!deletedId) return;
    const idStr = String(deletedId);
    setChecklists((prev) => {
      const next = prev.filter((c) => String(c._id) !== idStr);
      return next.length === prev.length ? prev : next;
    });
  }, []);

  const resetWorkspaceData = useCallback(() => {
    inFlightRef.current = null;
    setPeople([]);
    setChecklists([]);
    setDataLoading(false);
  }, []);

  return {
    people,
    setPeople,
    checklists,
    setChecklists,
    dataLoading,
    loadWorkspaceData,
    upsertPeople,
    applySiblingOrder,
    removePerson,
    upsertChecklist,
    removeChecklist,
    resetWorkspaceData,
  };
}
