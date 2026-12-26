import { useCallback } from 'react';
import { useEscapeKey } from '../../hooks/useEscapeKey.js';
import MobileHeader from './MobileHeader.jsx';
import SidebarContent from './SidebarContent.jsx';
import {
  DockedSidePanel,
  LEFT_PANEL_COLLAPSED_WIDTH_CLASS,
  LEFT_PANEL_EXPANDED_WIDTH_CLASS,
  MobileSideDrawer,
} from './SidePanel.jsx';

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
      {/* Desktop/tablet: docked collapsible left sidepanel — smoothly contracts/expands the main page */}
      <DockedSidePanel
        side="left"
        open={open}
        widthClassName={open ? LEFT_PANEL_EXPANDED_WIDTH_CLASS : LEFT_PANEL_COLLAPSED_WIDTH_CLASS}
        ariaLabel="Primary navigation"
      >
        <div className="h-full w-full">
          <SidebarContent expanded={open} isMobileDrawer={false} {...sharedProps} />
        </div>
      </DockedSidePanel>

      {/* Mobile: compact top trigger bar */}
      <MobileHeader open={open} onToggle={onToggle} onAddPerson={onAddPerson} />

      {/* Mobile: smooth slide-over sidepanel drawer */}
      <MobileSideDrawer
        side="left"
        open={open}
        onClose={onCloseMobile}
        ariaLabel="Primary navigation"
        panelClassName="w-[min(82vw,272px)]"
      >
        <SidebarContent expanded isMobileDrawer {...sharedProps} />
      </MobileSideDrawer>
    </>
  );
}
