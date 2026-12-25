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
    <header className="sticky top-0 z-30 bg-[#faf7f2]/95 backdrop-blur border-b border-[#e6ddd0]">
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
                  ? 'bg-[#e9f0ed] border-[#1f4037]/30 text-[#1f4037]'
                  : 'bg-white hover:bg-[#f6efe4] border-[#d8cdbc] text-[#1f4037]'
              }`}
            >
              {assistantOpen ? (
                <PanelLeftClose className="w-4 h-4 text-[#1f4037]" />
              ) : (
                <PanelLeftOpen className="w-4 h-4 text-[#9a6b2f]" />
              )}
              <Sparkles className="w-3.5 h-3.5 text-[#9a6b2f] hidden sm:inline" />
              <span className={assistantOpen ? 'hidden xl:inline' : 'hidden lg:inline'}>Assistant</span>
            </button>

            <div className="w-9 h-9 rounded-xl bg-[#1f4037] text-[#faf7f2] flex items-center justify-center shrink-0 border border-[#9a6b2f]/40">
              <TreePine className="w-5 h-5" />
            </div>
            <div className="shrink-0">
              <div className="font-display text-xl font-semibold text-[#1f4037] leading-none whitespace-nowrap">
                Family Tree
              </div>
              <div className="text-[11px] text-[#5c6670] mt-0.5 whitespace-nowrap hidden sm:block">
                {peopleCount} {peopleCount === 1 ? 'record' : 'records'} · Ancestry Archive
              </div>
            </div>
          </div>

          {/* Center Tabs (desktop) */}
          <nav className="hidden md:flex items-center gap-1 bg-[#f2ece1] p-1 rounded-xl border border-[#e6ddd0]">
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[#1f4037] text-[#faf7f2] shadow-xs'
                      : 'text-[#5c6670] hover:text-[#1f4037]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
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
              className="inline-flex items-center gap-1.5 bg-[#1f4037] hover:bg-[#2d5a4e] text-[#faf7f2] text-xs font-medium px-3 py-2 rounded-xl transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Person</span>
            </button>

            {peopleCount > 0 && (
              <button
                type="button"
                onClick={onOpenInvite}
                title="Link or invite a family member by email"
                className="inline-flex items-center gap-1.5 bg-[#f6efe4] hover:bg-[#efe3cf] text-[#9a6b2f] border border-[#9a6b2f]/30 text-xs font-medium px-2.5 py-2 rounded-xl transition cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Invite</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenDataModal}
              title={user.role === 'admin' ? 'Backup, Restore & Users' : 'Backup / Export JSON'}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-[#f2ece1] text-[#1f4037] border border-[#d8cdbc] text-xs font-medium px-2.5 py-2 rounded-xl transition cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#9a6b2f]" />
              <span className="hidden lg:inline">
                {user.role === 'admin' ? 'Data & Roles' : 'Backup'}
              </span>
            </button>

            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white border border-[#e6ddd0] text-xs">
              {user.role === 'admin' && (
                <Shield className="w-3.5 h-3.5 text-[#9a6b2f]" title="Admin" />
              )}
              <span className="max-w-[140px] truncate text-[#1f2933] font-medium">
                {user.person?.fullName || user.email}
              </span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 border border-[#e6ddd0] text-[#5c6670] transition cursor-pointer"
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
                    ? 'bg-[#1f4037] text-[#faf7f2]'
                    : 'bg-[#f2ece1] text-[#5c6670]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
