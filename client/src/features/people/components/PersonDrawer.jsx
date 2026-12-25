import { memo, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
} from 'lucide-react';
import { createPeopleMap, formatGender, getRelationship } from '../../../utils/index.js';
import { InviteStatusBadge, VerificationBadge } from '../../../components/common/StatusBadge.jsx';
import { ConnectionList, InfoRow } from './PersonDrawerSections.jsx';

const DRAWER_EASE = [0.22, 1, 0.36, 1];

function PersonDrawer({ person, ...props }) {
  return (
    <AnimatePresence>
      {person && <PersonDrawerPanel key="person-drawer" person={person} {...props} />}
    </AnimatePresence>
  );
}

export default memo(PersonDrawer);

function PersonDrawerPanel({
  person,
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
    <div className="fixed inset-0 z-40 flex justify-end">
      <motion.div
        className="absolute inset-0 bg-black/10 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25, ease: DRAWER_EASE }}
        onClick={onClose}
      />
      <motion.aside
        className="relative z-10 w-full max-w-md bg-[var(--bg-secondary)] h-full shadow-[var(--shadow-floating)] border-l border-[var(--border-secondary)] flex flex-col overflow-hidden"
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.32, ease: DRAWER_EASE }}
      >
        {/* Header */}
        <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] px-6 py-5 border-b border-[var(--border-secondary)] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-xs text-[10px] font-semibold uppercase tracking-wider text-[var(--text-on-gradient)]"
                style={{ background: 'var(--accent-gradient)' }}
              >
                {isSelf ? 'You · Anchor Profile' : relationship}
              </span>
              <VerificationBadge status={person.status} compact />
            </div>
            <h2 className="text-2xl font-semibold tracking-tight leading-tight break-words text-[var(--text-primary)]">
              {person.fullName}
            </h2>
            {person.maidenName && (
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">née {person.maidenName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-sm bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 transition cursor-pointer"
            aria-label="Close details"
          >
            <X className="w-4 h-4" />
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
                ? 'Currently Root Node · View on Map'
                : `Set ${person.fullName.split(' ')[0]} as Tree Root`}
            </button>
          )}

          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onAddRelative('parent', person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-body)] border border-[var(--border-primary)] text-xs font-medium transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[var(--accent-amber)]" /> Add Parents
            </button>
            <button
              type="button"
              onClick={() => onAddRelative('spouse', person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-body)] border border-[var(--border-primary)] text-xs font-medium transition cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5 text-[var(--accent-magenta)]" /> Add Spouse
            </button>
            <button
              type="button"
              onClick={() => onAddRelative('child', person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-body)] border border-[var(--border-primary)] text-xs font-medium transition cursor-pointer"
            >
              <Baby className="w-3.5 h-3.5 text-[var(--accent-coral)]" /> Add Child
            </button>
            <button
              type="button"
              onClick={() => onInviteEmail(person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-sm bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-body)] border border-[var(--border-primary)] text-xs font-medium transition cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-[var(--accent-verified)]" />{' '}
              {person.hasLinkedEmail ? 'Manage Email' : 'Link / Invite'}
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
                No email linked yet. Invite this relative so they can sign in and view the tree from their own perspective.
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
              value={[person.birthDate && `b. ${person.birthDate}`, person.deathDate && `d. ${person.deathDate}`]
                .filter(Boolean)
                .join(' · ')}
            />
            <InfoRow icon={MapPin} label="Birthplace" value={person.birthPlace} />
            <InfoRow icon={MapPin} label="Ancestral Village" value={person.ancestralVillage} />
            <InfoRow icon={Users} label="Gotra / Lineage" value={person.gotra} />
            <InfoRow icon={Briefcase} label="Occupation" value={person.occupation} />
            <InfoRow icon={Users} label="Gender" value={formatGender(person.gender)} />
          </div>

          {/* Connected Family */}
          <div className="mindmap-card p-4 space-y-3">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Immediate Connections
            </div>
            <ConnectionList label="Father" list={fatherList} onSelect={onSelectPerson} />
            <ConnectionList label="Mother" list={motherList} onSelect={onSelectPerson} />
            {otherParents.length > 0 && (
              <ConnectionList label="Other Parent" list={otherParents} onSelect={onSelectPerson} />
            )}
            <ConnectionList label="Spouses" list={spouses} onSelect={onSelectPerson} />
            <ConnectionList label="Children" list={children} onSelect={onSelectPerson} />
          </div>

          {/* Notes */}
          {person.notes && (
            <div className="mindmap-card p-4">
              <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[var(--accent-amber)]" /> Notes &amp; Oral History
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
            <Edit3 className="w-3.5 h-3.5 text-[var(--accent-amber)]" /> Edit Details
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
      </motion.aside>
    </div>
  );
}
