import { useCallback, useEffect, useRef, useState } from 'react';
import { TreePine } from 'lucide-react';
import { useAuth } from './context/AuthContext.jsx';
import { api } from './lib/api.js';
import { findDefaultRootPersonId } from './lib/treeLayout.js';
import OtpLoginView from './components/OtpLoginView.jsx';
import OnboardingView from './components/OnboardingView.jsx';
import Navbar from './components/Navbar.jsx';
import TreeCanvas from './components/TreeCanvas.jsx';
import GenerationLedger from './components/GenerationLedger.jsx';
import ResearchChecklist from './components/ResearchChecklist.jsx';
import PersonDrawer from './components/PersonDrawer.jsx';
import PersonFormModal from './components/PersonFormModal.jsx';
import InviteEmailModal from './components/InviteEmailModal.jsx';
import DataAndAdminModal from './components/DataAndAdminModal.jsx';

export default function App() {
  const { user, setUser, loading, logout, refreshMe } = useAuth();
  const [activeTab, setActiveTab] = useState('tree');
  const [people, setPeople] = useState([]);
  const [checklists, setChecklists] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);

  const [selectedPersonId, setSelectedPersonId] = useState(null);
  const [rootPersonId, setRootPersonId] = useState(null);
  const didInitDefaultRootRef = useRef(false);
  const [formState, setFormState] = useState({ open: false, mode: 'new', target: null });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteTarget, setInviteTarget] = useState(null);
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([api.getPeople(), api.getChecklists()]);
      setPeople(pRes.people || []);
      setChecklists(cRes.checklists || []);
    } catch (err) {
      showToast(err.message || 'Failed to load family archive.', 'error');
    } finally {
      setDataLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user && !user.needsOnboarding) {
      loadWorkspaceData();
    } else if (!user) {
      setPeople([]);
      setChecklists([]);
      setSelectedPersonId(null);
      setRootPersonId(null);
      didInitDefaultRootRef.current = false;
      setNavOpen(false);
    }
  }, [user, loadWorkspaceData]);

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
    return (
      <div className="min-h-screen mindmap-canvas-bg flex flex-col items-center justify-center gap-3 text-[var(--text-primary)]">
        <div className="w-12 h-12 rounded-sm mindmap-root-pill text-[var(--accent-amber)] flex items-center justify-center animate-pulse">
          <TreePine className="w-6 h-6" />
        </div>
        <div className="text-[11px] font-medium tracking-wider uppercase text-[var(--text-muted)]">
          Opening Family Map…
        </div>
      </div>
    );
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
      const res = await api.updatePerson(editId, payload);
      if (res.inviteWarning) {
        showToast(res.inviteWarning, 'error');
      } else if (res.emailDelivered) {
        showToast('Family record updated and invitation email sent.');
      } else {
        showToast('Family record updated.');
      }
    } else {
      const res = await api.createPerson(payload);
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
      await api.deletePerson(person._id);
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
      const res = await api.createChecklist(payload);
      setChecklists((prev) => [res.checklist, ...prev]);
      showToast('Research task added.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleUpdateChecklist(id, payload) {
    try {
      const res = await api.updateChecklist(id, payload);
      setChecklists((prev) => prev.map((c) => (c._id === id ? res.checklist : c)));
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleDeleteChecklist(id) {
    try {
      await api.deleteChecklist(id);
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
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] px-4 py-2.5 rounded-sm text-xs font-medium border backdrop-blur-md animate-fade-slide shadow-[var(--shadow-floating)] ${
            toast.type === 'error'
              ? 'bg-[var(--accent-danger-bg)] border-[var(--accent-danger-border)] text-[var(--accent-danger)]'
              : 'bg-[var(--bg-elevated)] border-[var(--btn-primary-border)] text-[var(--text-primary)]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
