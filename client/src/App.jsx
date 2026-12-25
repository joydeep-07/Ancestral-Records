import { useEffect, useRef, useState } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { useToast, useWorkspaceData } from './hooks/index.js';
import { checklistService, peopleService } from './services/index.js';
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
    setPeople,
    checklists,
    setChecklists,
    dataLoading,
    loadWorkspaceData,
    resetWorkspaceData,
  } = useWorkspaceData(showToast);

  const [activeTab, setActiveTab] = useState('tree');
  const [selectedPersonId, setSelectedPersonId] = useState(null);
  const [rootPersonId, setRootPersonId] = useState(null);
  const didInitDefaultRootRef = useRef(false);
  const [formState, setFormState] = useState({ open: false, mode: 'new', target: null });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteTarget, setInviteTarget] = useState(null);
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    if (user && !user.needsOnboarding) {
      loadWorkspaceData();
    } else if (!user) {
      resetWorkspaceData();
      setSelectedPersonId(null);
      setRootPersonId(null);
      didInitDefaultRootRef.current = false;
      setNavOpen(false);
    }
  }, [user, loadWorkspaceData, resetWorkspaceData]);

  // Default the family tree root to the Great-Grandfather once data finishes loading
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

  const subjectId = user.personId || people[0]?._id || null;
  const selectedPerson = people.find((p) => String(p._id) === String(selectedPersonId)) || null;

  async function handleSavePerson(payload, editId) {
    if (editId) {
      const res = await peopleService.updatePerson(editId, payload);
      if (res.inviteWarning) {
        showToast(res.inviteWarning, 'error');
      } else if (res.emailDelivered) {
        showToast('Family record updated and invitation email sent.');
      } else {
        showToast('Family record updated.');
      }
    } else {
      const res = await peopleService.createPerson(payload);
      setSelectedPersonId(res.person._id);
      if (res.inviteWarning) {
        showToast(res.inviteWarning, 'error');
      } else if (res.emailDelivered) {
        showToast(`${res.person.fullName} added and invitation email sent.`);
      } else {
        showToast(`${res.person.fullName} added to the tree.`);
      }
    }
    await loadWorkspaceData();
    await refreshMe();
  }

  async function handleDeletePerson(person) {
    if (!window.confirm(`Delete "${person.fullName}" from the archive?`)) return;
    try {
      await peopleService.deletePerson(person._id);
      if (String(rootPersonId) === String(person._id)) {
        setRootPersonId(null);
      }
      setSelectedPersonId(null);
      showToast(`${person.fullName} removed.`);
      await loadWorkspaceData();
      await refreshMe();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleCreateChecklist(payload) {
    try {
      const res = await checklistService.createChecklist(payload);
      setChecklists((prev) => [res.checklist, ...prev]);
      showToast('Research task added.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleUpdateChecklist(id, payload) {
    try {
      const res = await checklistService.updateChecklist(id, payload);
      setChecklists((prev) => prev.map((c) => (c._id === id ? res.checklist : c)));
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleDeleteChecklist(id) {
    try {
      await checklistService.deleteChecklist(id);
      setChecklists((prev) => prev.filter((c) => c._id !== id));
      showToast('Task removed.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg-primary)] text-[var(--text-body)]">
      {/* Collapsible Left Navigation Sidepanel (contracts main page smoothly on desktop) */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        peopleCount={people.length}
        open={navOpen}
        onToggle={() => setNavOpen((prev) => !prev)}
        onCloseMobile={() => setNavOpen(false)}
        onAddPerson={() => setFormState({ open: true, mode: 'new', target: null })}
        onOpenInvite={() => {
          setInviteTarget(null);
          setInviteOpen(true);
        }}
        onOpenDataModal={() => setDataModalOpen(true)}
        onLogout={logout}
      />

      {/* Main Workspace (smoothly contracts/expands to accommodate sidepanel) */}
      <div className="flex-1 min-w-0 flex flex-col min-h-0">
        <main className="flex-1 min-w-0">
          {dataLoading && people.length === 0 ? (
            <div className="flex items-center justify-center h-80 text-xs text-[var(--text-muted)]">
              Loading archive…
            </div>
          ) : activeTab === 'tree' ? (
            <TreeCanvas
              people={people}
              subjectId={subjectId}
              selectedId={selectedPersonId}
              rootPersonId={rootPersonId}
              onSetRoot={(id) => setRootPersonId(id ? String(id) : null)}
              onSelectPerson={(p) => setSelectedPersonId(p._id)}
              onQuickAdd={({ mode, target }) =>
                setFormState({ open: true, mode, target: target || null })
              }
            />
          ) : activeTab === 'ledger' ? (
            <GenerationLedger
              people={people}
              subjectId={subjectId}
              rootPersonId={rootPersonId}
              onSelectPerson={(p) => setSelectedPersonId(p._id)}
              onFocusRoot={(p) => {
                setRootPersonId(String(p._id));
                setActiveTab('tree');
              }}
              onAddFirst={() => setFormState({ open: true, mode: 'new', target: null })}
              onInviteEmail={(p) => {
                setInviteTarget(p);
                setInviteOpen(true);
              }}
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

      {/* Person Detail Drawer */}
      <PersonDrawer
        person={selectedPerson}
        people={people}
        subjectId={subjectId}
        rootPersonId={rootPersonId}
        user={user}
        onClose={() => setSelectedPersonId(null)}
        onEdit={(p) => setFormState({ open: true, mode: 'edit', target: p })}
        onDelete={handleDeletePerson}
        onAddRelative={(relMode, p) => setFormState({ open: true, mode: relMode, target: p })}
        onInviteEmail={(p) => {
          setInviteTarget(p);
          setInviteOpen(true);
        }}
        onSelectPerson={(p) => setSelectedPersonId(p._id)}
        onSetAsRoot={(p) => {
          setRootPersonId(String(p._id));
          setActiveTab('tree');
          setSelectedPersonId(null);
        }}
      />

      {/* Add / Edit Person Modal */}
      <PersonFormModal
        open={formState.open}
        mode={formState.mode}
        targetPerson={formState.target}
        people={people}
        onClose={() => setFormState({ open: false, mode: 'new', target: null })}
        onSave={handleSavePerson}
      />

      {/* Invite Email Modal */}
      <InviteEmailModal
        open={inviteOpen}
        person={inviteTarget}
        people={people}
        onClose={() => {
          setInviteOpen(false);
          setInviteTarget(null);
        }}
        onUpdated={async (updatedPerson) => {
          setPeople((prev) =>
            prev.map((p) => (String(p._id) === String(updatedPerson._id) ? updatedPerson : p))
          );
          await loadWorkspaceData();
        }}
      />

      {/* Data Backup / Admin Roles Modal */}
      <DataAndAdminModal
        open={dataModalOpen}
        user={user}
        onClose={() => setDataModalOpen(false)}
        onImported={async () => {
          await loadWorkspaceData();
          await refreshMe();
        }}
      />

      {/* Toast Notification */}
      <Toast toast={toast} />
    </div>
  );
}
