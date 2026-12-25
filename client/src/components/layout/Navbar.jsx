import { useCallback } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';
import MobileHeader from './MobileHeader.jsx';
import SidebarContent from './SidebarContent.jsx';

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
  const isMobileViewport = useCallback(() => window.innerWidth < 768, []);
  useEscapeKey(open, onCloseMobile, isMobileViewport);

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

  const displayName = user?.person?.fullName || user?.email || 'Member';
  const initial = String(displayName).trim().charAt(0).toUpperCase() || 'U';

  const sharedProps = {
    activeTab,
    user,
    peopleCount,
    displayName,
    initial,
    onSelectTab: handleSelectTab,
    onAction: handleAction,
    onToggle,
    onCloseMobile,
    onAddPerson,
    onOpenInvite,
    onOpenDataModal,
    onLogout,
  };

  return (
    <>
      {/* Desktop: docked collapsible left sidepanel — smoothly contracts/expands the main page */}
      <aside
        aria-label="Primary navigation"
        className={`hidden md:block shrink-0 sticky top-0 h-screen overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open ? 'w-[252px]' : 'w-16'
        }`}
      >
        <div className="h-full w-full">
          <SidebarContent expanded={open} isMobileDrawer={false} {...sharedProps} />
        </div>
      </aside>

      {/* Mobile: compact top trigger bar */}
      <MobileHeader open={open} onToggle={onToggle} onAddPerson={onAddPerson} />

      {/* Mobile: smooth slide-over sidepanel drawer */}
      <div
        className={`md:hidden fixed inset-0 z-50 transition-opacity duration-300 ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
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
            open ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <SidebarContent expanded isMobileDrawer {...sharedProps} />
        </aside>
      </div>
    </>
  );
}
