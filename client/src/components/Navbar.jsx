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
import ThemeToggle from "./ThemeToggle.jsx";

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

  const renderPanelContent = (expanded, isMobileDrawer = false) => (
    <div className="flex flex-col h-full bg-[var(--bg-secondary)] border-r border-[var(--border-secondary)] select-none">
      {/* Header: Brand + Collapse/Expand Toggle */}
      <div
        className={`h-16 shrink-0 border-b border-[var(--border-secondary)] flex items-center ${
          expanded ? "justify-between px-4 gap-2" : "justify-center px-2"
        }`}
      >
        {expanded ? (
          <>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-primary)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
                <TreePine className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold tracking-tight text-[var(--text-primary)] leading-none truncate">
                  Family Tree
                </div>
                <div className="text-[10px] text-[var(--text-muted)] mt-1 truncate">
                  {peopleCount} {peopleCount === 1 ? "record" : "records"} ·
                  Ancestry Map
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
              className="w-8 h-8 rounded-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              {isMobileDrawer ? (
                <X className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="w-10 h-10 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-primary)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-center transition cursor-pointer group"
          >
            <TreePine className="w-4 h-4 group-hover:hidden" />
            <PanelLeftOpen className="w-4 h-4 hidden group-hover:block text-[var(--text-primary)]" />
          </button>
        )}
      </div>

      {/* Expand Toggle Button inside collapsed rail */}
      {!expanded && (
        <div className="px-2 pt-3 flex justify-center">
          <button
            type="button"
            onClick={onToggle}
            title="Open navigation panel"
            aria-label="Open navigation panel"
            className="w-10 h-9 rounded-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-secondary)] flex items-center justify-center transition cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Primary Navigation */}
      <nav
        className={`flex-1 overflow-y-auto py-4 space-y-1 ${expanded ? "px-3" : "px-2"}`}
      >
        {expanded && (
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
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
              className={`relative w-full flex items-center rounded-sm transition cursor-pointer ${
                expanded
                  ? "gap-2.5 px-3 py-2.5 text-left"
                  : "justify-center h-10"
              } ${
                active
                  ? "bg-[var(--bg-active)] text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-xs bg-[var(--text-primary)]"
                />
              )}
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? "text-[var(--text-primary)]" : ""
                }`}
              />
              {expanded && (
                <span className="text-[12.5px] font-medium truncate whitespace-nowrap">
                  {label}
                </span>
              )}
            </button>
          );
        })}

        {/* Divider + Actions */}
        <div className="my-4 border-t border-[var(--border-secondary)]" />

        {expanded && (
          <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
            Archive Actions
          </div>
        )}

        <button
          type="button"
          onClick={() => handleAction(onAddPerson)}
          title={!expanded ? "Add Person" : undefined}
          className={`w-full bg-[var(--text-primary)] text-[var(--bg-primary)] hover:opacity-90 flex items-center rounded-sm transition cursor-pointer ${
            expanded ? "gap-2.5 px-3 py-2.5 text-left" : "justify-center h-10"
          }`}
        >
          <UserPlus className="w-4 h-4 shrink-0" />
          {expanded && (
            <span className="text-[12.5px] font-medium whitespace-nowrap">
              Add Person
            </span>
          )}
        </button>

        {peopleCount > 0 && (
          <button
            type="button"
            onClick={() => handleAction(onOpenInvite)}
            title={!expanded ? "Invite Member" : undefined}
            className={`w-full flex items-center rounded-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-secondary)] transition cursor-pointer ${
              expanded ? "gap-2.5 px-3 py-2.5 text-left" : "justify-center h-10"
            }`}
          >
            <Mail className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            {expanded && (
              <span className="text-[12.5px] font-medium whitespace-nowrap">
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
              ? user?.role === "admin"
                ? "Data & Roles"
                : "Backup / Export"
              : undefined
          }
          className={`w-full flex items-center rounded-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-secondary)] transition cursor-pointer ${
            expanded ? "gap-2.5 px-3 py-2.5 text-left" : "justify-center h-10"
          }`}
        >
          <Database className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          {expanded && (
            <span className="text-[12.5px] font-medium whitespace-nowrap">
              {user?.role === "admin" ? "Data & Roles" : "Backup / Export"}
            </span>
          )}
        </button>
      </nav>

      {/* Footer: Theme Toggle + User + Sign Out */}
      <div
        className={`shrink-0 border-t border-[var(--border-secondary)] py-3 space-y-2 ${
          expanded ? "px-3" : "px-2"
        }`}
      >
        {expanded ? (
          <div className="flex items-center justify-between px-2.5 py-1 rounded-sm bg-[var(--bg-surface)] border border-[var(--border-secondary)]">
            <span className="text-[11.5px] font-medium text-[var(--text-secondary)]">
              Appearance
            </span>
            <ThemeToggle />
          </div>
        ) : (
          <div className="flex justify-center">
            <ThemeToggle />
          </div>
        )}

        {expanded ? (
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-sm bg-[var(--bg-surface)] border border-[var(--border-secondary)]">
            <div className="w-7 h-7 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-primary)] text-[11px] font-semibold text-[var(--text-primary)] flex items-center justify-center shrink-0">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium text-[var(--text-primary)] truncate flex items-center gap-1">
                <span className="truncate">{displayName}</span>
                {user?.role === "admin" && (
                  <Shield
                    className="w-3 h-3 text-[var(--text-secondary)] shrink-0"
                    title="Admin"
                  />
                )}
              </div>
              <div className="text-[10px] text-[var(--text-muted)] truncate">
                {user?.role === "admin" ? "Admin" : "Member"}
              </div>
            </div>
          </div>
        ) : (
          <div
            title={`${displayName}${user?.role === "admin" ? " (Admin)" : ""}`}
            className="w-10 h-10 mx-auto rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center"
          >
            {initial}
          </div>
        )}

        <button
          type="button"
          onClick={() => handleAction(onLogout)}
          title={!expanded ? "Sign out" : undefined}
          className={`w-full flex items-center rounded-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover-strong)] border border-transparent hover:border-[var(--border-primary)] transition cursor-pointer ${
            expanded ? "gap-2.5 px-3 py-2 text-left" : "justify-center h-9"
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {expanded && (
            <span className="text-xs font-medium whitespace-nowrap">
              Sign out
            </span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop: docked collapsible left sidepanel — smoothly contracts/expands the main page */}
      <aside
        aria-label="Primary navigation"
        className={`hidden md:block shrink-0 sticky top-0 h-screen overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? "w-[252px]" : "w-16"
        }`}
      >
        <div className="h-full w-full">{renderPanelContent(open, false)}</div>
      </aside>

      {/* Mobile: compact top trigger bar */}
      <header className="md:hidden sticky top-0 z-30 h-14 bg-[var(--bg-header-glass)] backdrop-blur-md border-b border-[var(--border-secondary)] px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onToggle}
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={open}
            className="w-9 h-9 rounded-sm bg-[var(--bg-surface)] border border-[var(--border-primary)] text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="w-7 h-7 rounded-sm bg-[var(--bg-elevated)] border border-[var(--border-primary)] text-[var(--text-primary)] flex items-center justify-center shrink-0">
            <TreePine className="w-3.5 h-3.5" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)] truncate">
            Family Tree
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <ThemeToggle />
          <button
            type="button"
            onClick={onAddPerson}
            className="bg-[var(--text-primary)] text-[var(--bg-primary)] hover:opacity-90 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-medium shrink-0 transition cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>
      </header>

      {/* Mobile: smooth slide-over sidepanel drawer */}
      <div
        className={`md:hidden fixed inset-0 z-50 transition-opacity duration-300 ${
          open
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!open}
      >
        <div
          className="absolute inset-0 bg-[var(--bg-backdrop)] backdrop-blur-[2px]"
          onClick={onCloseMobile}
        />
        <aside
          aria-label="Primary navigation"
          className={`relative z-10 w-[min(82vw,272px)] h-full shadow-[var(--shadow-floating)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {renderPanelContent(true, true)}
        </aside>
      </div>
    </>
  );
}
