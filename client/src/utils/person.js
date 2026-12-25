export function createPeopleMap(people) {
  return new Map((people || []).map((p) => [String(p._id), p]));
}

export function formatGender(gender) {
  if (gender === 'M') return 'Male';
  if (gender === 'F') return 'Female';
  if (gender === 'Other') return 'Other';
  return 'Unknown';
}

export function formatLifespan(person) {
  return [person?.birthDate, person?.deathDate].filter(Boolean).join(' – ');
}

export function isPendingPerson(person) {
  return (
    person?.status === 'pending' ||
    String(person?.fullName || '').toLowerCase().includes('unknown')
  );
}

export function extractYear(dateStr) {
  if (!dateStr) return null;
  const match = String(dateStr).match(/\b(1[5-9]\d{2}|20\d{2})\b/);
  return match ? Number(match[1]) : null;
}

export function formatTimer(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
