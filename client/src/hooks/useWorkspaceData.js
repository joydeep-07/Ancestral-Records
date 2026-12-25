import { useCallback, useState } from 'react';
import { checklistService, peopleService } from '../services/index.js';

export function useWorkspaceData(showToast) {
  const [people, setPeople] = useState([]);
  const [checklists, setChecklists] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);

  const loadWorkspaceData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        peopleService.getPeople(),
        checklistService.getChecklists(),
      ]);
      setPeople(pRes.people || []);
      setChecklists(cRes.checklists || []);
    } catch (err) {
      showToast(err.message || 'Failed to load family archive.', 'error');
    } finally {
      setDataLoading(false);
    }
  }, [showToast]);

  const resetWorkspaceData = useCallback(() => {
    setPeople([]);
    setChecklists([]);
  }, []);

  return {
    people,
    setPeople,
    checklists,
    setChecklists,
    dataLoading,
    loadWorkspaceData,
    resetWorkspaceData,
  };
}
