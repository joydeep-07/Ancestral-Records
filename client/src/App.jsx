import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { useRealtimeSync, useToast, useWorkspaceData } from './hooks/index.js';
import { checklistService, peopleService } from './services/index.js';
import Loading from './components/common/Loading.jsx';
import LoadingScreen from './components/layout/LoadingScreen.jsx';
import Navbar from './components/layout/Navbar.jsx';
import Toast from './components/common/Toast.jsx';
import { OnboardingView, OtpLoginView } from './features/auth/index.js';
import { TreeCanvas, findDefaultRootPersonId } from './features/tree/index.js';
import {
  GenerationLedger,
  InviteEmailModal,
  PersonDrawer,
  PersonFormModal,
} from './features/people/index.js';
import { ResearchChecklist } from './features/checklist/index.js';
import { DataAndAdminModal } from './features/admin/index.js';

export default function App() {
  const { user, setUser, loading, logout, refreshMe } = useAuth();
  const { toast, showToast } = useToast();
  const {
    people,
    checklists,
    dataLoading,
    loadWorkspaceData,
    upsertPeople,
    applySiblingOrder,
    removePerson,
    upsertChecklist,
    removeChecklist,
    resetWorkspaceData,
  } = useWorkspaceData(showToast);

  const [activeTab, setActiveTab] = useState('tree');
  // Mutual panel state guarantees left nav and right details drawer are never open simultaneously
  const [panelState, setPanelState] = useState({ navOpen: false, selectedPersonId: null });
  const { navOpen, selectedPersonId } = panelState;
  const [rootPersonId, setRootPersonId] = useState(null);
  const didInitDefaultRootRef = useRef(false);
  const [formState, setFormState] = useState({ open: false, mode: 'new', target: null });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteTarget, setInviteTarget] = useState(null);
  const [dataModalOpen, setDataModalOpen] = useState(false);

  const isWorkspaceReady = Boolean(user && !user.needsOnboarding);

  const setSelectedPersonId = useCallback((updater) => {
    setPanelState((prev) => {
      const nextId = typeof updater === 'function' ? updater(prev.selectedPersonId) : updater;
      if (nextId === prev.selectedPersonId && (!nextId || !prev.navOpen)) {
        return prev;
      }
      return {
        navOpen: nextId ? false : prev.navOpen,
        selectedPersonId: nextId,
      };
    });
  }, []);

  const handleRealtimePersonDeleted = useCallback(
    (deletedId) => {
      const idStr = String(deletedId);
      setSelectedPersonId((curr) => (curr && String(curr) === idStr ? null : curr));
      setRootPersonId((curr) => (curr && String(curr) === idStr ? null : curr));
    },
    [setSelectedPersonId]
  );

  const handleRealtimeUserUpdated = useCallback(
    (updatedUser) => {
      setUser((prev) => {
        if (!prev || String(prev.id) !== String(updatedUser._id)) return prev;
        const nextPersonId = updatedUser.personId || null;
        if (prev.role === updatedUser.role && prev.personId === nextPersonId) {
          return prev;
        }
        return {
          ...prev,
          role: updatedUser.role ?? prev.role,
          personId: nextPersonId,
          needsOnboarding: !nextPersonId,
        };
      });
    },
    [setUser]
  );

  useRealtimeSync({
    enabled: isWorkspaceReady,
    upsertPeople,
    removePerson,
    upsertChecklist,
    removeChecklist,
    loadWorkspaceData,
    onPersonDeleted: handleRealtimePersonDeleted,
    onUserUpdated: handleRealtimeUserUpdated,
  });

  useEffect(() => {
    if (isWorkspaceReady) {
      loadWorkspaceData();
    } else if (!user) {
      resetWorkspaceData();
      setPanelState({ navOpen: false, selectedPersonId: null });
      setRootPersonId(null);
      didInitDefaultRootRef.current = false;
    }
  }, [isWorkspaceReady, user, loadWorkspaceData, resetWorkspaceData]);

  // Default the family tree root to the Grandfather once data finishes loading
  const currentSubjectId = user?.personId || people[0]?._id || null;
  useEffect(() => {
    if (people.length === 0) return;
    if (didInitDefaultRootRef.current) return;
    didInitDefaultRootRef.current = true;
    const defaultRootId = findDefaultRootPersonId(people, currentSubjectId);
    if (defaultRootId) {
      setRootPersonId(defaultRootId);
    }
  }, [people, currentSubjectId]);

  const subjectId = user?.personId || people[0]?._id || null;
  const selectedPerson = useMemo(
    () =>
      selectedPersonId
        ? people.find((p) => String(p._id) === String(selectedPersonId)) || null
        : null,
    [people, selectedPersonId]
  );

  const handleSavePerson = useCallback(
    async (payload, editId) => {
      if (editId) {
        const res = await peopleService.updatePerson(editId, payload);
        upsertPeople([res.person, ...(res.affectedPeople || [])]);
        if (res.inviteWarning) {
          showToast(res.inviteWarning, 'error');
        } else if (res.emailDelivered) {
          showToast('Family record updated and invitation email sent.');
        } else {
          showToast('Family record updated.');
        }
      } else {
        const res = await peopleService.createPerson(payload);
        upsertPeople([res.person, ...(res.affectedPeople || [])]);
        setSelectedPersonId(res.person._id);
        if (res.inviteWarning) {
          showToast(res.inviteWarning, 'error');
        } else if (res.emailDelivered) {
          showToast(`${res.person.fullName} added and invitation email sent.`);
        } else {
          showToast(`${res.person.fullName} added to the tree.`);
        }
      }
    },
    [upsertPeople, showToast, setSelectedPersonId]
  );

  const handleDeletePerson = useCallback(
    async (person) => {
      if (!window.confirm(`Delete "${person.fullName}" from the archive?`)) return;
      try {
        const res = await peopleService.deletePerson(person._id);
        removePerson(person._id, res.updatedPeople || []);
        if (String(rootPersonId) === String(person._id)) {
          setRootPersonId(null);
        }
        setSelectedPersonId(null);
        showToast(`${person.fullName} removed.`);
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [removePerson, rootPersonId, showToast, setSelectedPersonId]
  );

  const handleCreateChecklist = useCallback(
    async (payload) => {
      try {
        const res = await checklistService.createChecklist(payload);
        upsertChecklist(res.checklist);
        showToast('Research task added.');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [upsertChecklist, showToast]
  );

  const handleUpdateChecklist = useCallback(
    async (id, payload) => {
      try {
        const res = await checklistService.updateChecklist(id, payload);
        upsertChecklist(res.checklist);
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [upsertChecklist, showToast]
  );

  const handleDeleteChecklist = useCallback(
    async (id) => {
      try {
        await checklistService.deleteChecklist(id);
        removeChecklist(id);
        showToast('Task removed.');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [removeChecklist, showToast]
  );

  const handleSetRoot = useCallback((id) => setRootPersonId(id ? String(id) : null), []);
  const handleReorderSiblings = useCallback(
    async (nextUpdates, prevUpdates) => {
      applySiblingOrder(nextUpdates);
      try {
        const res = await peopleService.reorderSiblings(nextUpdates);
        if (res?.people?.length) {
          upsertPeople(res.people);
        }
      } catch (err) {
        applySiblingOrder(prevUpdates);
        showToast(err.message || 'Could not save sibling order.', 'error');
      }
    },
    [applySiblingOrder, upsertPeople, showToast]
  );
  const handleSelectPerson = useCallback(
    (p) => setSelectedPersonId(p._id),
    [setSelectedPersonId]
  );
  const handleQuickAdd = useCallback(
    ({ mode, target }) => setFormState({ open: true, mode, target: target || null }),
    []
  );
  const handleOpenAddPerson = useCallback(
    () => setFormState({ open: true, mode: 'new', target: null }),
    []
  );
  const handleOpenInvite = useCallback((p = null) => {
    setInviteTarget(p);
    setInviteOpen(true);
  }, []);
  const handleCloseDrawer = useCallback(() => setSelectedPersonId(null), [setSelectedPersonId]);
  const handleEditPerson = useCallback(
    (p) => setFormState({ open: true, mode: 'edit', target: p }),
    []
  );
  const handleAddRelative = useCallback(
    (relMode, p) => setFormState({ open: true, mode: relMode, target: p }),
    []
  );
  const handleSetAsRootFromDrawer = useCallback(
    (p) => {
      setRootPersonId(String(p._id));
      setActiveTab('tree');
      setSelectedPersonId(null);
    },
    [setSelectedPersonId]
  );
  const handleFocusRoot = useCallback((p) => {
    setRootPersonId(String(p._id));
    setActiveTab('tree');
  }, []);
  const handleToggleNav = useCallback(() => {
    setPanelState((prev) => {
      const nextNavOpen = !prev.navOpen;
      return {
        navOpen: nextNavOpen,
        selectedPersonId: nextNavOpen ? null : prev.selectedPersonId,
      };
    });
  }, []);
  const handleCloseNavMobile = useCallback(
    () => setPanelState((prev) => (prev.navOpen ? { ...prev, navOpen: false } : prev)),
    []
  );
  const handleOpenDataModal = useCallback(() => setDataModalOpen(true), []);
  const handleCloseDataModal = useCallback(() => setDataModalOpen(false), []);
  const handleCloseForm = useCallback(
    () => setFormState({ open: false, mode: 'new', target: null }),
    []
  );
  const handleCloseInvite = useCallback(() => {
    setInviteOpen(false);
    setInviteTarget(null);
  }, []);
  const handleInviteUpdated = useCallback(
    (updatedPerson) => {
      upsertPeople([updatedPerson]);
    },
    [upsertPeople]
  );
  const handleImported = useCallback(async () => {
    await loadWorkspaceData({ silent: true });
    await refreshMe();
  }, [loadWorkspaceData, refreshMe]);

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return (
      <OtpLoginView
        onVerified={(verifiedUser) => {
          setUser(verifiedUser);
        }}
      />
    );
  }

  if (user.needsOnboarding) {
    return (
      <OnboardingView
        user={user}
        onComplete={(updatedUser) => {
          setUser(updatedUser);
          showToast('Welcome! Your profile is now anchored on the tree.');
        }}
        onLogout={logout}
      />
    );
  }

  const isRightPanelOpen = Boolean(selectedPerson);

  return (
    <div
      data-workspace-shell
      className="min-h-screen flex flex-col md:flex-row overflow-x-clip bg-[var(--bg-primary)] text-[var(--text-body)]"
    >
      {/* Collapsible Left Navigation Sidepanel (contracts main page smoothly on desktop) */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        peopleCount={people.length}
        open={navOpen}
        onToggle={handleToggleNav}
        onCloseMobile={handleCloseNavMobile}
        onAddPerson={handleOpenAddPerson}
        onOpenInvite={() => handleOpenInvite(null)}
        onOpenDataModal={handleOpenDataModal}
        onLogout={logout}
      />

      {/* Main Workspace (smoothly contracts/expands to accommodate sidepanel) */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        <main className="flex-1 min-w-0">
          {dataLoading && people.length === 0 ? (
            <Loading variant="section" label="Loading archive…" />
          ) : activeTab === 'tree' ? (
            <TreeCanvas
              people={people}
              subjectId={subjectId}
              selectedId={selectedPersonId}
              rootPersonId={rootPersonId}
              leftSidebarOpen={navOpen}
              rightSidebarOpen={isRightPanelOpen}
              onSetRoot={handleSetRoot}
              onSelectPerson={handleSelectPerson}
              onQuickAdd={handleQuickAdd}
              onReorderSiblings={handleReorderSiblings}
            />
          ) : activeTab === 'ledger' ? (
            <GenerationLedger
              people={people}
              subjectId={subjectId}
              rootPersonId={rootPersonId}
              onSelectPerson={handleSelectPerson}
              onFocusRoot={handleFocusRoot}
              onAddFirst={handleOpenAddPerson}
              onInviteEmail={handleOpenInvite}
            />
          ) : (
            <ResearchChecklist
              items={checklists}
              onCreate={handleCreateChecklist}
              onUpdate={handleUpdateChecklist}
              onDelete={handleDeleteChecklist}
            />
          )}
        </main>
      </div>

      {/* Collapsible Right Person Detail Panel (contracts main workspace smoothly on desktop/tablet) */}
      <PersonDrawer
        person={selectedPerson}
        people={people}
        subjectId={subjectId}
        rootPersonId={rootPersonId}
        user={user}
        onClose={handleCloseDrawer}
        onEdit={handleEditPerson}
        onDelete={handleDeletePerson}
        onAddRelative={handleAddRelative}
        onInviteEmail={handleOpenInvite}
        onSelectPerson={handleSelectPerson}
        onSetAsRoot={handleSetAsRootFromDrawer}
      />

      {/* Add / Edit Person Modal */}
      <PersonFormModal
        open={formState.open}
        mode={formState.mode}
        targetPerson={formState.target}
        people={people}
        onClose={handleCloseForm}
        onSave={handleSavePerson}
      />

      {/* Invite Email Modal */}
      <InviteEmailModal
        open={inviteOpen}
        person={inviteTarget}
        people={people}
        onClose={handleCloseInvite}
        onUpdated={handleInviteUpdated}
      />

      {/* Data Backup / Admin Roles Modal */}
      <DataAndAdminModal
        open={dataModalOpen}
        user={user}
        onClose={handleCloseDataModal}
        onImported={handleImported}
      />

      {/* Toast Notification */}
      <Toast toast={toast} />
    </div>
  );
}
