import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Search,
  CheckCircle2,
  Clock,
  Mail,
  UserPlus,
  X,
} from 'lucide-react';
import { computeGenerations, getRelationship } from '../lib/relationships.js';
import { EmptyTreeState } from './EmptyState.jsx';

export default function GenerationLedger({
  people,
  subjectId,
  onSelectPerson,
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
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1f4037]">
            Generation Ledger
          </h1>
          <p className="text-xs sm:text-sm text-[#5c6670] mt-1">
            Relationships are calculated dynamically from your logged-in profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative bg-white rounded-xl border border-[#d8cdbc]">
            <Search className="w-3.5 h-3.5 text-[#9a6b2f] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter ledger…"
              className="pl-8 pr-7 py-2 text-xs bg-transparent focus:outline-none w-48 sm:w-56"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#5c6670] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-[#d8cdbc] bg-white text-[#1f2933] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="verified">Verified Only</option>
            <option value="pending">Pending Only</option>
          </select>

          <button
            type="button"
            onClick={onAddFirst}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1f4037] text-[#faf7f2] text-xs font-medium hover:bg-[#2d5a4e] cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#e6ddd0] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-[#f2ece1]/70 border-b border-[#e6ddd0] text-[11px] uppercase tracking-wider text-[#5c6670]">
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
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2ece1] text-sm">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-xs text-[#5c6670]">
                    No family members match your current filter.
                  </td>
                </tr>
              ) : (
                rows.map(({ person, gen, relationship }) => {
                  const isSelf = String(person._id) === String(subjectId);
                  return (
                    <tr
                      key={person._id}
                      onClick={() => onSelectPerson(person)}
                      className={`hover:bg-[#faf7f2] transition cursor-pointer ${
                        isSelf ? 'bg-[#e9f0ed]/50' : ''
                      }`}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-[#f2ece1] text-[#1f4037] font-mono text-xs font-medium">
                          {gen > 0 ? `+${gen}` : gen}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-lg font-semibold text-[#1f2933]">
                            {person.fullName}
                          </span>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#1f4037] text-[#faf7f2] text-[10px] font-semibold uppercase">
                              You
                            </span>
                          )}
                        </div>
                        {(person.birthDate || person.deathDate) && (
                          <div className="text-[11px] text-[#5c6670]">
                            {[person.birthDate, person.deathDate].filter(Boolean).join(' – ')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#9a6b2f]">
                        {relationship}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#334155]">
                        {person.ancestralVillage || person.birthPlace || '—'}
                      </td>
                      <td className="px-4 py-3">
                        {person.hasLinkedEmail ? (
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <Mail
                              className={`w-3.5 h-3.5 ${
                                person.inviteStatus === 'joined'
                                  ? 'text-[#1f4037]'
                                  : 'text-[#9a6b2f]'
                              }`}
                            />
                            <span className="text-[#334155] max-w-[160px] truncate">
                              {person.linkedEmail}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                person.inviteStatus === 'joined'
                                  ? 'bg-[#e9f0ed] text-[#1f4037]'
                                  : 'bg-[#f6efe4] text-[#9a6b2f]'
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
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#9a6b2f] hover:text-[#1f4037] px-2 py-1 rounded-lg hover:bg-[#f6efe4] transition cursor-pointer"
                          >
                            <Mail className="w-3 h-3" /> Invite
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {person.status === 'verified' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e9f0ed] text-[#1f4037] text-[11px] font-medium">
                            <CheckCircle2 className="w-3 h-3" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#f6efe4] text-[#9a6b2f] text-[11px] font-medium border border-dashed border-[#9a6b2f]/40">
                            <Clock className="w-3 h-3" /> Pending
                          </span>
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
    <th className="px-4 py-3 font-semibold">
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1 hover:text-[#1f4037] cursor-pointer ${
          active ? 'text-[#1f4037]' : ''
        }`}
      >
        {label}
        <ArrowUpDown className="w-3 h-3" />
      </button>
    </th>
  );
}
