import {
  X,
  Edit3,
  Trash2,
  UserPlus,
  Heart,
  Baby,
  Mail,
  CheckCircle2,
  Clock,
  MapPin,
  Briefcase,
  BookOpen,
  Calendar,
  Users,
} from 'lucide-react';
import { getRelationship } from '../lib/relationships.js';

export default function PersonDrawer({
  person,
  people,
  subjectId,
  user,
  onClose,
  onEdit,
  onDelete,
  onAddRelative,
  onInviteEmail,
  onSelectPerson,
}) {
  if (!person) return null;

  const peopleMap = new Map(people.map((p) => [String(p._id), p]));
  const isSelf = String(person._id) === String(subjectId);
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
        className="absolute inset-0 bg-[#1f2933]/30 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-md bg-[#faf7f2] h-full shadow-2xl border-l border-[#e6ddd0] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#1f4037] text-[#faf7f2] px-6 py-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#9a6b2f] text-[#faf7f2]">
                {isSelf ? 'You · Anchor Profile' : relationship}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/15 text-[#faf7f2]">
                {person.status === 'verified' ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" /> Verified
                  </>
                ) : (
                  <>
                    <Clock className="w-3 h-3" /> Pending
                  </>
                )}
              </span>
            </div>
            <h2 className="font-display text-3xl font-semibold leading-tight break-words">
              {person.fullName}
            </h2>
            {person.maidenName && (
              <p className="text-xs text-[#d6c7a9] mt-0.5">née {person.maidenName}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Close details"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onAddRelative('parent', person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#e9f0ed] text-[#1f4037] border border-[#d8cdbc] text-xs font-medium cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add Parents
            </button>
            <button
              type="button"
              onClick={() => onAddRelative('spouse', person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#f6efe4] text-[#9a6b2f] border border-[#d8cdbc] text-xs font-medium cursor-pointer"
            >
              <Heart className="w-3.5 h-3.5" /> Add Spouse
            </button>
            <button
              type="button"
              onClick={() => onAddRelative('child', person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#e9f0ed] text-[#1f4037] border border-[#d8cdbc] text-xs font-medium cursor-pointer"
            >
              <Baby className="w-3.5 h-3.5" /> Add Child
            </button>
            <button
              type="button"
              onClick={() => onInviteEmail(person)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#f6efe4] hover:bg-[#efe3cf] text-[#9a6b2f] border border-[#9a6b2f]/30 text-xs font-medium cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" /> {person.hasLinkedEmail ? 'Manage Email' : 'Link / Invite'}
            </button>
          </div>

          {/* Account / Invite Status */}
          <div className="bg-white rounded-2xl border border-[#e6ddd0] p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1.5">
              Archive Account &amp; Invite Status
            </div>
            {person.hasLinkedEmail ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-[#1f2933] truncate">{person.linkedEmail}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                    person.inviteStatus === 'joined'
                      ? 'bg-[#e9f0ed] text-[#1f4037]'
                      : 'bg-[#f6efe4] text-[#9a6b2f]'
                  }`}
                >
                  {person.inviteStatus}
                </span>
              </div>
            ) : (
              <p className="text-xs text-[#5c6670]">
                No email linked yet. Invite this relative so they can sign in and view the tree from their own perspective.
              </p>
            )}
          </div>

          {/* Vital & Heritage Info */}
          <div className="bg-white rounded-2xl border border-[#e6ddd0] p-4 space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5c6670]">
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
          <div className="bg-white rounded-2xl border border-[#e6ddd0] p-4 space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5c6670]">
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
            <div className="bg-white rounded-2xl border border-[#e6ddd0] p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#9a6b2f]" /> Notes &amp; Oral History
              </div>
              <p className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed">
                {person.notes}
              </p>
            </div>
          )}

          {/* Sources */}
          {person.sources?.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#e6ddd0] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5c6670] mb-2">
                Source Citations
              </div>
              <ul className="space-y-1.5 list-disc list-inside text-xs text-[#334155]">
                {person.sources.map((src, i) => (
                  <li key={i}>{src}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 bg-white border-t border-[#e6ddd0] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onEdit(person)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1f4037] hover:bg-[#2d5a4e] text-[#faf7f2] text-xs font-medium cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" /> Edit Details
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(person)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-medium cursor-pointer"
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
    <div className="flex items-start gap-2.5 text-sm">
      <Icon className="w-4 h-4 text-[#9a6b2f] mt-0.5 shrink-0" />
      <div className="min-w-0">
        <div className="text-[11px] text-[#5c6670]">{label}</div>
        <div className="text-[#1f2933] break-words">{value}</div>
      </div>
    </div>
  );
}

function ConnectionList({ label, list, onSelect }) {
  return (
    <div>
      <div className="text-[11px] text-[#5c6670] mb-1">{label}</div>
      {list.length === 0 ? (
        <div className="text-xs text-[#9ca3af] italic">None recorded</div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {list.map((p) => (
            <button
              key={p._id}
              type="button"
              onClick={() => onSelect(p)}
              className="px-2.5 py-1 rounded-lg bg-[#faf7f2] hover:bg-[#e9f0ed] border border-[#e6ddd0] text-xs font-medium text-[#1f4037] transition cursor-pointer"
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
