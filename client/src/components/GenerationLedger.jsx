import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Search,
  Mail,
  UserPlus,
  X,
  GitFork,
} from 'lucide-react';
import { computeGenerations, getRelationship } from '../lib/relationships.js';
import { EmptyTreeState } from './EmptyState.jsx';

export default function GenerationLedger({
  people,
  subjectId,
  rootPersonId,
  onSelectPerson,
  onFocusRoot,
  onAddFirst,
  onInviteEmail,
}) {
  const [sortKey, setSortKey] = useState('gen');
  const [sortDir, setSortDir] = useState('asc');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const peopleMap = useMemo(
    () => new Map(people.map((p) => [String(p._id), p])),
    [people]
  );

  const generations = useMemo(
    () => computeGenerations(people, subjectId),
    [people, subjectId]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people
      .map((person) => ({
        person,
        gen: generations.get(String(person._id)) ?? 0,
        relationship: getRelationship(subjectId, person._id, peopleMap),
      }))
      .filter(({ person, relationship }) => {
        if (statusFilter !== 'all' && person.status !== statusFilter) return false;
        if (!q) return true;
        const hay = `${person.fullName} ${relationship} ${person.ancestralVillage || ''} ${person.birthPlace || ''} ${person.linkedEmail || ''} ${person.gotra || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'gen') cmp = a.gen - b.gen;
        else if (sortKey === 'name') cmp = a.person.fullName.localeCompare(b.person.fullName);
        else if (sortKey === 'relationship') cmp = a.relationship.localeCompare(b.relationship);
        else if (sortKey === 'village')
          cmp = (a.person.ancestralVillage || '').localeCompare(b.person.ancestralVillage || '');
        else if (sortKey === 'status') cmp = a.person.status.localeCompare(b.person.status);
        else if (sortKey === 'invite')
          cmp = (a.person.inviteStatus || 'none').localeCompare(b.person.inviteStatus || 'none');

        if (cmp === 0) cmp = a.person.fullName.localeCompare(b.person.fullName);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [people, generations, subjectId, peopleMap, query, statusFilter, sortKey, sortDir]);

  function toggleSort(key) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  }

  if (people.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <EmptyTreeState hasOnlySelf={false} onAddFirst={onAddFirst} />
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-7 space-y-5 animate-fade-slide">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#f3f3f3] tracking-tight">
            Generation Ledger
          </h1>
          <p className="text-xs text-[#8f8f8f] mt-1">
            Relationships are calculated dynamically from your logged-in profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative bg-[#181818] rounded-xl border border-white/[0.09] focus-within:border-[#f5c147]/40 transition">
            <Search className="w-3.5 h-3.5 text-[#7c7c7c] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter ledger…"
              className="pl-8 pr-7 py-2 text-xs bg-transparent text-[#e5e5e5] placeholder-[#6b6b6b] focus:outline-none w-48 sm:w-56"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7c7c7c] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mindmap-input px-3 py-2 text-xs cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="verified">Verified Only</option>
            <option value="pending">Pending Only</option>
          </select>

          <button
            type="button"
            onClick={onAddFirst}
            className="mindmap-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#f5c147]" /> Add
          </button>
        </div>
      </div>

      <div className="mindmap-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-[#141414] border-b border-white/[0.07] text-[10.5px] uppercase tracking-wider text-[#7f7f7f]">
                <SortTh label="Gen" onClick={() => toggleSort('gen')} active={sortKey === 'gen'} />
                <SortTh label="Name" onClick={() => toggleSort('name')} active={sortKey === 'name'} />
                <SortTh
                  label="Relation to You"
                  onClick={() => toggleSort('relationship')}
                  active={sortKey === 'relationship'}
                />
                <SortTh
                  label="Ancestral Village"
                  onClick={() => toggleSort('village')}
                  active={sortKey === 'village'}
                />
                <SortTh
                  label="Email / Invite"
                  onClick={() => toggleSort('invite')}
                  active={sortKey === 'invite'}
                />
                <SortTh
                  label="Status"
                  onClick={() => toggleSort('status')}
                  active={sortKey === 'status'}
                />
                <th className="px-4 py-3 font-medium text-right">Map</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-sm">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-xs text-[#7f7f7f]">
                    No family members match your current filter.
                  </td>
                </tr>
              ) : (
                rows.map(({ person, gen, relationship }) => {
                  const pid = String(person._id);
                  const isSelf = pid === String(subjectId);
                  const isActiveRoot = pid === String(rootPersonId);
                  return (
                    <tr
                      key={person._id}
                      onClick={() => onSelectPerson(person)}
                      className={`hover:bg-white/[0.03] transition cursor-pointer ${
                        isSelf ? 'bg-white/[0.025]' : ''
                      }`}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.08] text-[#cfcfcf] font-mono text-[11px]">
                          {gen > 0 ? `+${gen}` : gen}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-[13.5px] font-medium text-[#efefef]">
                            {person.fullName}
                          </span>
                          {isSelf && (
                            <span className="mindmap-self-pill px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#f3f3f3]">
                              You
                            </span>
                          )}
                          {isActiveRoot && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#f5c147]/15 text-[#f5c147] border border-[#f5c147]/30 text-[9.5px] font-semibold uppercase tracking-wider">
                              Root
                            </span>
                          )}
                        </div>
                        {(person.birthDate || person.deathDate) && (
                          <div className="text-[11px] text-[#787878] tabular-nums mt-0.5">
                            {[person.birthDate, person.deathDate].filter(Boolean).join(' – ')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-[#f0a36b]">
                        {relationship}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#a8a8a8]">
                        {person.ancestralVillage || person.birthPlace || '—'}
                      </td>
                      <td className="px-4 py-3">
                        {person.hasLinkedEmail ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <Mail
                              className={`w-3.5 h-3.5 ${
                                person.inviteStatus === 'joined'
                                  ? 'text-[#6ee7b7]'
                                  : 'text-[#f5c147]'
                              }`}
                            />
                            <span className="text-[#c8c8c8] max-w-[160px] truncate">
                              {person.linkedEmail}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-semibold uppercase ${
                                person.inviteStatus === 'joined'
                                  ? 'bg-[#6ee7b7]/12 text-[#6ee7b7]'
                                  : 'bg-[#f5c147]/12 text-[#f5c147]'
                              }`}
                            >
                              {person.inviteStatus}
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onInviteEmail?.(person);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#a0a0a0] hover:text-[#f5c147] px-2 py-1 rounded-lg hover:bg-white/[0.06] transition cursor-pointer"
                          >
                            <Mail className="w-3 h-3" /> Invite
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {person.status === 'verified' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#6ee7b7]/10 border border-[#6ee7b7]/20 text-[#6ee7b7] text-[10.5px] font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#6ee7b7]" />
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#f5c147]/10 border border-dashed border-[#f5c147]/35 text-[#f5c147] text-[10.5px] font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#f5c147]" />
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {onFocusRoot && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onFocusRoot(person);
                            }}
                            title={`Open Family Map rooted at ${person.fullName}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[#a0a0a0] hover:text-white hover:bg-white/[0.08] border border-transparent hover:border-white/[0.1] transition cursor-pointer"
                          >
                            <GitFork className="w-3 h-3 text-[#f5c147]" />
                            <span className="hidden lg:inline">Root</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SortTh({ label, onClick, active }) {
  return (
    <th className="px-4 py-3 font-medium">
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1 hover:text-[#e8e8e8] transition cursor-pointer ${
          active ? 'text-[#f5c147]' : ''
        }`}
      >
        {label}
        <ArrowUpDown className="w-3 h-3" />
      </button>
    </th>
  );
}
