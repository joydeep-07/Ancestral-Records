import { memo, useEffect, useMemo, useState } from 'react';
import {
  X,
  Edit3,
  Trash2,
  UserPlus,
  Heart,
  Baby,
  Mail,
  MapPin,
  Briefcase,
  BookOpen,
  Calendar,
  Users,
  GitFork,
  Minus,
} from 'lucide-react';
import { createPeopleMap, formatGender, getRelationship } from '../../../utils/index.js';
import { InviteStatusBadge, VerificationBadge } from '../../../components/common/StatusBadge.jsx';
import {
  DockedSidePanel,
  MobileSideDrawer,
  PANEL_TRANSITION_MS,
  RIGHT_PANEL_OPEN_WIDTH_CLASS,
  useIsDesktop,
} from '../../../components/layout/SidePanel.jsx';
import { ConnectionList, InfoRow } from './PersonDrawerSections.jsx';

function PersonDrawer({ person, ...props }) {
  const isDesktop = useIsDesktop();
  const isOpen = Boolean(person);
  const [cachedPerson, setCachedPerson] = useState(person);

  if (person && person !== cachedPerson) {
    setCachedPerson(person);
  }

  useEffect(() => {
    if (isOpen || !cachedPerson) return undefined;
    const timer = window.setTimeout(() => {
      setCachedPerson(null);
    }, PANEL_TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen, cachedPerson]);

  const displayPerson = person || cachedPerson;
  const panelBody = displayPerson ? (
    <PersonDrawerPanel
      person={displayPerson}
      widthClassName={isDesktop ? RIGHT_PANEL_OPEN_WIDTH_CLASS : 'w-full'}
      {...props}
    />
  ) : null;

  if (isDesktop) {
    return (
      <DockedSidePanel
        side="right"
        open={isOpen}
        widthClassName={isOpen ? RIGHT_PANEL_OPEN_WIDTH_CLASS : 'w-0'}
        ariaLabel="Person details"
      >
        {panelBody}
      </DockedSidePanel>
    );
  }

  return (
    <MobileSideDrawer
      side="right"
      open={isOpen}
      onClose={props.onClose}
      ariaLabel="Person details"
      panelClassName="w-full max-w-md"
    >
      {panelBody}
    </MobileSideDrawer>
  );
}

export default memo(PersonDrawer);

function PersonDrawerPanel({
  person,
  widthClassName,
  people,
  subjectId,
  rootPersonId,
  user,
  onClose,
  onEdit,
  onDelete,
  onAddRelative,
  onInviteEmail,
  onSelectPerson,
  onSetAsRoot,
}) {
  const peopleMap = useMemo(() => createPeopleMap(people), [people]);
  const pid = String(person._id);
  const isSelf = pid === String(subjectId);
  const isCurrentRoot = pid === String(rootPersonId);
  const relationship = useMemo(
    () => getRelationship(subjectId, person._id, peopleMap),
    [subjectId, person._id, peopleMap]
  );

  const isAdmin = user?.role === 'admin';
  const isCreator = person.createdBy && String(person.createdBy) === String(user?.id);
  const canDelete = isAdmin || isCreator;

  const { fatherList, motherList, otherParents, spouses, children } = useMemo(() => {
    const parents = (person.parentIds || [])
      .map((id) => peopleMap.get(String(id)))
      .filter(Boolean);
    return {
      fatherList: parents.filter((p) => p.gender === 'M'),
      motherList: parents.filter((p) => p.gender === 'F'),
      otherParents: parents.filter((p) => p.gender !== 'M' && p.gender !== 'F'),
      spouses: (person.spouseIds || []).map((id) => peopleMap.get(String(id))).filter(Boolean),
      children: people.filter((p) =>
        (p.parentIds || []).map(String).includes(pid)
      ),
    };
  }, [person.parentIds, person.spouseIds, peopleMap, people, pid]);

  return (
    <div
      className={`${widthClassName} h-full bg-[var(--bg-secondary)] border-l border-[var(--border-secondary)] flex flex-col overflow-hidden`}
    >
      {/* Header */}
      <div className="relative flex items-start justify-between gap-4 overflow-hidden border-b border-[var(--border-secondary)] bg-[var(--bg-surface)] px-6 py-5 text-[var(--text-primary)]">
        <div className="min-w-0 flex-1">
          {/* Relationship & Verification */}
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-[var(--border-secondary)] bg-[var(--bg-subtle)] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              {isSelf ? "You · Anchor Profile" : relationship}
            </span>

            <VerificationBadge status={person.status} compact />
          </div>

          {/* Name */}
          <h2 className="break-words text-[26px] font-semibold leading-tight tracking-tight text-[var(--text-primary)]">
            {person.fullName}
          </h2>

          {/* Maiden Name */}
          {person.maidenName && (
            <p className="mt-1 text-sm font-medium text-[var(--text-secondary)]">
              née {person.maidenName}
            </p>
          )}
        </div>

        {/* Collapse Button */}
        <button
          type="button"
          onClick={onClose}
          className="group flex h-9 w-9 shrink-0 items-center justify-center text-[var(--text-secondary)] transition-all duration-200 hover:border-[var(--border-primary)] hover:bg-[var(--bg-hover-strong)] hover:text-[var(--text-primary)] active:scale-95 cursor-pointer"
          aria-label="Collapse details"
          title="Collapse details"
        >
          <Minus className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
        </button>
      </div>
      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {onSetAsRoot && (
          <button
            type="button"
            onClick={() => onSetAsRoot(person)}
            className="w-full mindmap-root-pill px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--pill-hover-bg)] transition cursor-pointer"
          >
            <GitFork className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
            {isCurrentRoot
              ? "Currently Root Node · View on Map"
              : `Set ${person.fullName.split(" ")[0]} as Tree Root`}
          </button>
        )}

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onAddRelative("parent", person)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-body)] border border-[var(--border-primary)] text-xs font-medium transition cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 text-[var(--accent-amber)]" /> Add
            Parents
          </button>
          <button
            type="button"
            onClick={() => onAddRelative("spouse", person)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-body)] border border-[var(--border-primary)] text-xs font-medium transition cursor-pointer"
          >
            <Heart className="w-3.5 h-3.5 text-[var(--accent-magenta)]" /> Add
            Spouse
          </button>
          <button
            type="button"
            onClick={() => onAddRelative("child", person)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-body)] border border-[var(--border-primary)] text-xs font-medium transition cursor-pointer"
          >
            <Baby className="w-3.5 h-3.5 text-[var(--accent-coral)]" /> Add
            Child
          </button>
          <button
            type="button"
            onClick={() => onInviteEmail(person)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-body)] border border-[var(--border-primary)] text-xs font-medium transition cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5 text-[var(--accent-verified)]" />{" "}
            {person.hasLinkedEmail ? "Manage Email" : "Link / Invite"}
          </button>
        </div>

        {/* Account / Invite Status */}
        <div className="mindmap-card p-4">
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Archive Account &amp; Invite Status
          </div>
          {person.hasLinkedEmail ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[var(--text-primary)] truncate">
                {person.linkedEmail}
              </span>
              <InviteStatusBadge status={person.inviteStatus} tracked />
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              No email linked yet. Invite this relative so they can sign in and
              view the tree from their own perspective.
            </p>
          )}
        </div>

        {/* Vital & Heritage Info */}
        <div className="mindmap-card p-4 space-y-3">
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Vital &amp; Heritage Details
          </div>
          <InfoRow
            icon={Calendar}
            label="Dates"
            value={[
              person.birthDate && `b. ${person.birthDate}`,
              person.deathDate && `d. ${person.deathDate}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
          <InfoRow icon={MapPin} label="Birthplace" value={person.birthPlace} />
          <InfoRow
            icon={MapPin}
            label="Ancestral Village"
            value={person.ancestralVillage}
          />
          <InfoRow icon={Users} label="Gotra / Lineage" value={person.gotra} />
          <InfoRow
            icon={Briefcase}
            label="Occupation"
            value={person.occupation}
          />
          <InfoRow
            icon={Users}
            label="Gender"
            value={formatGender(person.gender)}
          />
        </div>

        {/* Connected Family */}
        <div className="mindmap-card p-4 space-y-3">
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Immediate Connections
          </div>
          <ConnectionList
            label="Father"
            list={fatherList}
            onSelect={onSelectPerson}
          />
          <ConnectionList
            label="Mother"
            list={motherList}
            onSelect={onSelectPerson}
          />
          {otherParents.length > 0 && (
            <ConnectionList
              label="Other Parent"
              list={otherParents}
              onSelect={onSelectPerson}
            />
          )}
          <ConnectionList
            label="Spouses"
            list={spouses}
            onSelect={onSelectPerson}
          />
          <ConnectionList
            label="Children"
            list={children}
            onSelect={onSelectPerson}
          />
        </div>

        {/* Notes */}
        {person.notes && (
          <div className="mindmap-card p-4">
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[var(--accent-amber)]" />{" "}
              Notes &amp; Oral History
            </div>
            <p className="text-xs text-[var(--text-body)] whitespace-pre-wrap leading-relaxed">
              {person.notes}
            </p>
          </div>
        )}

        {/* Sources */}
        {person.sources?.length > 0 && (
          <div className="mindmap-card p-4">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
              Source Citations
            </div>
            <ul className="space-y-1.5 list-disc list-inside text-xs text-[var(--text-secondary)]">
              {person.sources.map((src, i) => (
                <li key={i}>{src}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Footer actions */}
      <div className="px-5 py-4 bg-[var(--bg-surface)] border-t border-[var(--border-secondary)] flex items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => onEdit(person)}
          className="flex-1 mindmap-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-sm text-xs font-medium cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5 text-[var(--accent-amber)]" /> Edit
          Details
        </button>
        {canDelete && (
          <button
            type="button"
            onClick={() => onDelete(person)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-sm bg-[var(--accent-danger-bg)] hover:bg-[var(--accent-danger-bg-hover)] text-[var(--accent-danger)] border border-[var(--accent-danger-border)] text-xs font-medium transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        )}
      </div>
    </div>
  );
}
