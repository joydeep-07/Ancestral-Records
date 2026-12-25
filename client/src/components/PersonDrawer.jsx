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
import { getRelationship } from '../lib/relationships.js';

export default function PersonDrawer({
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
  if (!person) return null;

  const peopleMap = new Map(people.map((p) => [String(p._id), p]));
  const pid = String(person._id);
  const isSelf = pid === String(subjectId);
  const isCurrentRoot = pid === String(rootPersonId);
  const relationship = getRelationship(subjectId, person._id, peopleMap);

  const isAdmin = user?.role === 'admin';
  const isCreator = person.createdBy && String(person.createdBy) === String(user?.id);
  const canDelete = isAdmin || isCreator;

  const parents = (person.parentIds || []).map((id) => peopleMap.get(String(id))).filter(Boolean);
  const fatherList = parents.filter((p) => p.gender === 'M');
  const motherList = parents.filter((p) => p.gender === 'F');
  const otherParents = parents.filter((p) => p.gender !== 'M' && p.gender !== 'F');
  const spouses = (person.spouseIds || []).map((id) => peopleMap.get(String(id))).filter(Boolean);
  const children = people.filter((p) =>
    (p.parentIds || []).map(String).includes(String(person._id))
  );

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-md bg-[#141414] h-full shadow-2xl border-l border-white/[0.08] flex flex-col overflow-hidden animate-drawer-in">
        {/* Header */}
        <div className="bg-[#181818] text-[#f3f3f3] px-6 py-5 border-b border-white/[0.07] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider text-[#121212]"
                style={{ background: 'linear-gradient(135deg, #f5c147 0%, #f08454 55%, #d9468f 100%)' }}
              >
                {isSelf ? 'You · Anchor Profile' : relationship}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                  person.status === 'verified'
                    ? 'bg-[#6ee7b7]/10 border-[#6ee7b7]/25 text-[#6ee7b7]'
                    : 'bg-[#f5c147]/10 border-dashed border-[#f5c147]/35 text-[#f5c147]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    person.status === 'verified' ? 'bg-[#6ee7b7]' : 'bg-[#f5c147]'
                  }`}
                />
                {person.status === 'verified' ? 'Verified' : 'Pending'}
              </span>
            </div>
            <h2 className="text-2xl font-semibold tracking-tight leading-tight break-words text-[#f5f5f5]">
              {person.fullName}
            </h2>
            {person.maidenName && (
              <p className="text-xs text-[#9e9e9e] mt-0.5">née {person.maidenName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[#b8b8b8] hover:text-white flex items-center justify-center shrink-0 transition cursor-pointer"
            aria-label="Close details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Interactive Root Focus Button */}
          {onSetAsRoot && (
            <button
              type="button"
              onClick={() => onSetAsRoot(person)}
              className="w-full mindmap-root-pill px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-medium text-[#f5f5f5] hover:bg-[#1a1a1a] transition cursor-pointer"
            >
              <GitFork className="w-3.5 h-3.5 text-[#f5c147]" />
              {isCurrentRoot ? 'Currently Root Node · View on Map' : `Set ${person.fullName.split(' ')[0]} as Tree Root`}
            </button>
          )}

          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onAddRelative('parent', person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#181818] hover:bg-white/[0.08] text-[#e0e0e0] border border-white/[0.09] text-xs font-medium transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#f5c147]" /> Add Parents
            </button>
            <button
              type="button"
              onClick={() => onAddRelative('spouse', person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#181818] hover:bg-white/[0.08] text-[#e0e0e0] border border-white/[0.09] text-xs font-medium transition cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5 text-[#d9468f]" /> Add Spouse
            </button>
            <button
              type="button"
              onClick={() => onAddRelative('child', person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#181818] hover:bg-white/[0.08] text-[#e0e0e0] border border-white/[0.09] text-xs font-medium transition cursor-pointer"
            >
              <Baby className="w-3.5 h-3.5 text-[#f08454]" /> Add Child
            </button>
            <button
              type="button"
              onClick={() => onInviteEmail(person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#181818] hover:bg-white/[0.08] text-[#e0e0e0] border border-white/[0.09] text-xs font-medium transition cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5 text-[#6ee7b7]" /> {person.hasLinkedEmail ? 'Manage Email' : 'Link / Invite'}
            </button>
          </div>

          {/* Account / Invite Status */}
          <div className="mindmap-card p-4">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#7f7f7f] mb-1.5">
              Archive Account &amp; Invite Status
            </div>
            {person.hasLinkedEmail ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#e5e5e5] truncate">{person.linkedEmail}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold uppercase tracking-wider shrink-0 ${
                    person.inviteStatus === 'joined'
                      ? 'bg-[#6ee7b7]/12 text-[#6ee7b7]'
                      : 'bg-[#f5c147]/12 text-[#f5c147]'
                  }`}
                >
                  {person.inviteStatus}
                </span>
              </div>
            ) : (
              <p className="text-xs text-[#8f8f8f] leading-relaxed">
                No email linked yet. Invite this relative so they can sign in and view the tree from their own perspective.
              </p>
            )}
          </div>

          {/* Vital & Heritage Info */}
          <div className="mindmap-card p-4 space-y-3">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#7f7f7f]">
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
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#7f7f7f]">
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
              <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#7f7f7f] mb-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#f5c147]" /> Notes &amp; Oral History
              </div>
              <p className="text-xs text-[#cfcfcf] whitespace-pre-wrap leading-relaxed">
                {person.notes}
              </p>
            </div>
          )}

          {/* Sources */}
          {person.sources?.length > 0 && (
            <div className="mindmap-card p-4">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#7f7f7f] mb-2">
                Source Citations
              </div>
              <ul className="space-y-1.5 list-disc list-inside text-xs text-[#b8b8b8]">
                {person.sources.map((src, i) => (
                  <li key={i}>{src}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-5 py-4 bg-[#181818] border-t border-white/[0.07] flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onEdit(person)}
            className="flex-1 mindmap-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#f5c147]" /> Edit Details
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(person)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/25 text-xs font-medium transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2.5 text-xs">
      <Icon className="w-3.5 h-3.5 text-[#f08454] mt-0.5 shrink-0" />
      <div className="min-w-0">
        <div className="text-[10.5px] text-[#7f7f7f]">{label}</div>
        <div className="text-[#e8e8e8] break-words mt-0.5">{value}</div>
      </div>
    </div>
  );
}

function ConnectionList({ label, list, onSelect }) {
  return (
    <div>
      <div className="text-[10.5px] text-[#7f7f7f] mb-1.5">{label}</div>
      {list.length === 0 ? (
        <div className="text-xs text-[#5f5f5f] italic">None recorded</div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {list.map((p) => (
            <button
              key={p._id}
              type="button"
              onClick={() => onSelect(p)}
              className="px-2.5 py-1 rounded-lg bg-[#141414] hover:bg-white/[0.08] border border-white/[0.09] hover:border-white/20 text-xs font-medium text-[#d8d8d8] hover:text-white transition cursor-pointer"
            >
              {p.fullName}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function formatGender(g) {
  if (g === 'M') return 'Male';
  if (g === 'F') return 'Female';
  if (g === 'Other') return 'Other';
  return 'Unknown';
}
