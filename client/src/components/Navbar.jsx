import {
  TreePine,
  GitFork,
  Table2,
  ClipboardCheck,
  Database,
  LogOut,
  UserPlus,
  Shield,
  Mail,
  PanelLeftOpen,
  PanelLeftClose,
  Sparkles,
} from 'lucide-react';

const TABS = [
  { id: 'tree', label: 'Family Tree', icon: GitFork },
  { id: 'ledger', label: 'Generation Ledger', icon: Table2 },
  { id: 'checklist', label: 'Research Checklist', icon: ClipboardCheck },
];

export default function Navbar({
  activeTab,
  setActiveTab,
  user,
  peopleCount,
  assistantOpen,
  onToggleAssistant,
  onAddPerson,
  onOpenInvite,
  onOpenDataModal,
  onLogout,
}) {
  return (
    <header className="sticky top-0 z-30 bg-[#121212]/92 backdrop-blur-md border-b border-white/[0.07]">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Left: Sidebar Toggle + Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onToggleAssistant}
              title={assistantOpen ? 'Close Family Assistant' : 'Open AI Family Assistant'}
              aria-label={assistantOpen ? 'Close Family Assistant sidebar' : 'Open AI Family Assistant sidebar'}
              aria-expanded={assistantOpen}
              className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl border text-xs font-medium transition cursor-pointer shrink-0 ${
                assistantOpen
                  ? 'bg-white/[0.1] border-[#f5c147]/40 text-[#f5f5f5]'
                  : 'bg-[#181818] hover:bg-[#1e1e1e] border-white/[0.09] text-[#d4d4d4] hover:text-white'
              }`}
            >
              {assistantOpen ? (
                <PanelLeftClose className="w-4 h-4 text-[#f5c147]" />
              ) : (
                <PanelLeftOpen className="w-4 h-4 text-[#f08454]" />
              )}
              <Sparkles className="w-3.5 h-3.5 text-[#f5c147] hidden sm:inline" />
              <span className={assistantOpen ? 'hidden xl:inline' : 'hidden lg:inline'}>Assistant</span>
            </button>

            <div className="w-9 h-9 rounded-xl mindmap-root-pill text-[#f5c147] flex items-center justify-center shrink-0">
              <TreePine className="w-4 h-4" />
            </div>
            <div className="shrink-0">
              <div className="text-[15px] font-semibold tracking-tight text-[#f3f3f3] leading-none whitespace-nowrap">
                Family Tree
              </div>
              <div className="text-[10.5px] text-[#787878] mt-1 whitespace-nowrap hidden sm:block">
                {peopleCount} {peopleCount === 1 ? 'record' : 'records'} · Ancestry Map
              </div>
            </div>
          </div>

          {/* Center Tabs (desktop) */}
          <nav className="hidden md:flex items-center gap-0.5 bg-[#181818] p-1 rounded-xl border border-white/[0.08]">
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-white/[0.12] text-[#f5f5f5] shadow-xs'
                      : 'text-[#8c8c8c] hover:text-[#e0e0e0]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#f5c147]' : ''}`} />
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAddPerson}
              className="mindmap-btn-primary inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#f5c147]" />
              <span className="hidden sm:inline">Add Person</span>
            </button>

            {peopleCount > 0 && (
              <button
                type="button"
                onClick={onOpenInvite}
                title="Link or invite a family member by email"
                className="inline-flex items-center gap-1.5 bg-[#181818] hover:bg-[#1e1e1e] text-[#d4d4d4] hover:text-white border border-white/[0.09] text-xs font-medium px-2.5 py-2 rounded-xl transition cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5 text-[#f08454]" />
                <span className="hidden lg:inline">Invite</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenDataModal}
              title={user.role === 'admin' ? 'Backup, Restore & Users' : 'Backup / Export JSON'}
              className="inline-flex items-center gap-1.5 bg-[#181818] hover:bg-[#1e1e1e] text-[#d4d4d4] hover:text-white border border-white/[0.09] text-xs font-medium px-2.5 py-2 rounded-xl transition cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#9a9a9a]" />
              <span className="hidden lg:inline">
                {user.role === 'admin' ? 'Data & Roles' : 'Backup'}
              </span>
            </button>

            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#181818] border border-white/[0.08] text-xs">
              {user.role === 'admin' && (
                <Shield className="w-3.5 h-3.5 text-[#f5c147]" title="Admin" />
              )}
              <span className="max-w-[140px] truncate text-[#e5e5e5] font-medium">
                {user.person?.fullName || user.email}
              </span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#181818] hover:bg-red-500/10 hover:text-red-300 hover:border-red-500/30 border border-white/[0.08] text-[#8c8c8c] transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Tabs */}
        <nav className="flex md:hidden items-center gap-1 pb-2.5 overflow-x-auto">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-white/[0.12] text-[#f5f5f5]'
                    : 'bg-[#181818] text-[#8c8c8c]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#f5c147]' : ''}`} />
                {label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
