import { useEffect } from "react";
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
  X,
  Menu,
} from "lucide-react";

const TABS = [
  { id: "tree", label: "Family Tree", icon: GitFork },
  { id: "ledger", label: "Generation Ledger", icon: Table2 },
  { id: "checklist", label: "Research Checklist", icon: ClipboardCheck },
];

export default function Navbar({
  activeTab,
  setActiveTab,
  user,
  peopleCount,
  open,
  onToggle,
  onCloseMobile,
  onAddPerson,
  onOpenInvite,
  onOpenDataModal,
  onLogout,
}) {
  // Close mobile drawer with Escape
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && window.innerWidth < 768) {
        onCloseMobile?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onCloseMobile]);

  const handleSelectTab = (id) => {
    setActiveTab(id);
    if (window.innerWidth < 768) {
      onCloseMobile?.();
    }
  };

  const handleAction = (fn) => {
    fn?.();
    if (window.innerWidth < 768) {
      onCloseMobile?.();
    }
  };

  const displayName = user?.person?.fullName || user?.email || "Member";
  const initial = String(displayName).trim().charAt(0).toUpperCase() || "U";
  const isAdmin = user?.role === "admin";

  const renderPanelContent = (expanded, isMobileDrawer = false) => (
    <div className="flex flex-col h-full bg-[#0d0d0f] border-r border-white/[0.06] select-none">
      {/* Header: Brand + Collapse/Expand Toggle */}
      <div
        className={`h-16 shrink-0 flex items-center ${
          expanded ? "justify-between px-4 gap-2" : "justify-center px-2"
        }`}
      >
        {expanded ? (
          <>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-white/[0.07] text-zinc-100 flex items-center justify-center shrink-0">
                <TreePine className="w-4 h-4 stroke-[1.75]" />
              </div>
              <div className="min-w-0">
                <div className="text-[13.5px] font-semibold tracking-tight text-zinc-100 leading-none truncate">
                  Family Tree
                </div>
                <div className="text-[11px] text-zinc-500 mt-1 truncate tabular-nums">
                  {peopleCount} {peopleCount === 1 ? "record" : "records"}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={isMobileDrawer ? onCloseMobile : onToggle}
              title={isMobileDrawer ? "Close navigation" : "Collapse sidebar"}
              aria-label={
                isMobileDrawer ? "Close navigation" : "Collapse sidebar"
              }
              className="w-7 h-7 rounded-md text-zinc-500 hover:text-zinc-100 hover:bg-white/[0.06] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              {isMobileDrawer ? (
                <X className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4 stroke-[1.75]" />
              )}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="w-9 h-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 flex items-center justify-center transition-colors cursor-pointer group"
          >
            <TreePine className="w-4 h-4 stroke-[1.75] group-hover:hidden" />
            <PanelLeftOpen className="w-4 h-4 stroke-[1.75] hidden group-hover:block text-zinc-100" />
          </button>
        )}
      </div>

      {/* Primary CTA */}
      <div className={`pt-2 pb-4 ${expanded ? "px-3" : "px-2.5"}`}>
        <button
          type="button"
          onClick={() => handleAction(onAddPerson)}
          title={!expanded ? "Add Person" : undefined}
          className={`w-full flex items-center rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 font-medium shadow-sm transition-all active:scale-[0.98] cursor-pointer ${
            expanded
              ? "justify-center gap-2 px-3 py-2 text-[12.5px]"
              : "justify-center h-9"
          }`}
        >
          <UserPlus className="w-4 h-4 stroke-[2] shrink-0" />
          {expanded && <span className="whitespace-nowrap">Add Person</span>}
        </button>
      </div>

      {/* Primary Navigation */}
      <nav
        className={`flex-1 overflow-y-auto space-y-5 ${expanded ? "px-3" : "px-2.5"}`}
      >
        <div className="space-y-0.5">
          {expanded && (
            <div className="px-2.5 pb-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-zinc-600">
              Views
            </div>
          )}

          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTab(id)}
                title={!expanded ? label : undefined}
                aria-current={active ? "page" : undefined}
                className={`group w-full flex items-center rounded-lg transition-colors active:scale-[0.99] cursor-pointer ${
                  expanded
                    ? "gap-2.5 px-2.5 py-2 text-left"
                    : "justify-center h-9"
                } ${
                  active
                    ? "bg-white/[0.08] text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 stroke-[1.75] shrink-0 transition-colors ${
                    active
                      ? "text-zinc-100"
                      : "text-zinc-500 group-hover:text-zinc-300"
                  }`}
                />
                {expanded && (
                  <span className="text-[13px] font-medium truncate whitespace-nowrap flex-1">
                    {label}
                  </span>
                )}
                {expanded && active && (
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 rounded-full bg-zinc-200 shrink-0"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Archive Actions */}
        <div className="space-y-0.5">
          {expanded ? (
            <div className="px-2.5 pb-1.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-zinc-600">
              Archive
            </div>
          ) : (
            <div className="my-2 mx-2 border-t border-white/[0.06]" />
          )}

          {peopleCount > 0 && (
            <button
              type="button"
              onClick={() => handleAction(onOpenInvite)}
              title={!expanded ? "Invite Relative" : undefined}
              className={`group w-full flex items-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-colors active:scale-[0.99] cursor-pointer ${
                expanded
                  ? "gap-2.5 px-2.5 py-2 text-left"
                  : "justify-center h-9"
              }`}
            >
              <Mail className="w-4 h-4 stroke-[1.75] text-zinc-500 group-hover:text-zinc-300 shrink-0" />
              {expanded && (
                <span className="text-[13px] font-medium whitespace-nowrap">
                  Invite Relative
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => handleAction(onOpenDataModal)}
            title={
              !expanded
                ? isAdmin
                  ? "Data & Roles"
                  : "Backup / Export"
                : undefined
            }
            className={`group w-full flex items-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-colors active:scale-[0.99] cursor-pointer ${
              expanded ? "gap-2.5 px-2.5 py-2 text-left" : "justify-center h-9"
            }`}
          >
            <Database className="w-4 h-4 stroke-[1.75] text-zinc-500 group-hover:text-zinc-300 shrink-0" />
            {expanded && (
              <span className="text-[13px] font-medium whitespace-nowrap">
                {isAdmin ? "Data & Roles" : "Backup / Export"}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Footer: User Profile + Sign Out */}
      <div
        className={`shrink-0 border-t border-white/[0.06] py-3 space-y-1.5 ${
          expanded ? "px-3" : "px-2.5"
        }`}
      >
        {expanded ? (
          <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg bg-white/[0.03]">
            <div className="w-7 h-7 rounded-md bg-white/[0.09] text-[11px] font-semibold text-zinc-100 flex items-center justify-center shrink-0">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-medium text-zinc-100 truncate flex items-center gap-1.5">
                <span className="truncate">{displayName}</span>
                {isAdmin && (
                  <Shield
                    className="w-3 h-3 text-zinc-400 shrink-0"
                    title="Admin"
                  />
                )}
              </div>
              <div className="text-[10.5px] text-zinc-500 truncate">
                {isAdmin ? "Administrator" : "Member"}
              </div>
            </div>
          </div>
        ) : (
          <div
            title={`${displayName}${isAdmin ? " (Admin)" : ""}`}
            className="w-9 h-9 mx-auto rounded-lg bg-white/[0.06] text-xs font-semibold text-zinc-200 flex items-center justify-center"
          >
            {initial}
          </div>
        )}

        <button
          type="button"
          onClick={() => handleAction(onLogout)}
          title={!expanded ? "Sign out" : undefined}
          className={`group w-full flex items-center rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.05] transition-colors cursor-pointer ${
            expanded ? "gap-2.5 px-2.5 py-2 text-left" : "justify-center h-9"
          }`}
        >
          <LogOut className="w-4 h-4 stroke-[1.75] shrink-0" />
          {expanded && (
            <span className="text-[12.5px] font-medium whitespace-nowrap">
              Sign out
            </span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop: docked collapsible left sidepanel */}
      <aside
        aria-label="Primary navigation"
        className={`hidden md:block shrink-0 sticky top-0 h-screen overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? "w-[248px]" : "w-16"
        }`}
      >
        <div className="h-full w-full">{renderPanelContent(open, false)}</div>
      </aside>

      {/* Mobile: compact top bar */}
      <header className="md:hidden sticky top-0 z-30 h-14 bg-[#0d0d0f]/90 backdrop-blur-xl border-b border-white/[0.06] px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onToggle}
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={open}
            className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-zinc-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <Menu className="w-4 h-4 stroke-[1.75]" />
          </button>
          <div className="w-7 h-7 rounded-lg bg-white/[0.07] text-zinc-100 flex items-center justify-center shrink-0">
            <TreePine className="w-3.5 h-3.5 stroke-[1.75]" />
          </div>
          <span className="text-[13.5px] font-semibold tracking-tight text-zinc-100 truncate">
            Family Tree
          </span>
        </div>

        <button
          type="button"
          onClick={onAddPerson}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-medium shrink-0 transition-all active:scale-[0.98] cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5 stroke-[2]" />
          <span>Add</span>
        </button>
      </header>

      {/* Mobile: slide-over drawer */}
      <div
        className={`md:hidden fixed inset-0 z-50 transition-opacity duration-300 ${
          open
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!open}
      >
        <div
          className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
          onClick={onCloseMobile}
        />
        <aside
          aria-label="Primary navigation"
          className={`relative z-10 w-[min(82vw,268px)] h-full shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {renderPanelContent(true, true)}
        </aside>
      </div>
    </>
  );
}
