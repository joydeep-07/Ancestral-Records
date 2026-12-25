export function genderPick(gender, male, female, neutral) {
  if (gender === 'M') return male;
  if (gender === 'F') return female;
  return neutral;
}

function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function formatGreatPrefix(greats) {
  if (greats <= 0) return '';
  if (greats === 1) return 'Great-';
  return `${greats}x Great-`;
}

function formatRemoved(removed) {
  if (removed <= 0) return '';
  if (removed === 1) return ' Once Removed';
  if (removed === 2) return ' Twice Removed';
  return ` ${removed}x Removed`;
}

export function labelBlood(
  d1,
  d2,
  targetGender,
  sharedParentsCount = 0,
  subjectParentsCount = 0
) {
  if (d1 === 0 && d2 === 0) return 'You';

  // Direct ancestor of subject (target is d1 generations above subject)
  if (d2 === 0) {
    if (d1 === 1) return genderPick(targetGender, 'Father', 'Mother', 'Parent');
    if (d1 === 2) return genderPick(targetGender, 'Grandfather', 'Grandmother', 'Grandparent');
    const greats = d1 - 2;
    const base = genderPick(targetGender, 'Grandfather', 'Grandmother', 'Grandparent');
    return `${formatGreatPrefix(greats)}${base}`;
  }

  // Direct descendant of subject (target is d2 generations below subject)
  if (d1 === 0) {
    if (d2 === 1) return genderPick(targetGender, 'Son', 'Daughter', 'Child');
    if (d2 === 2) return genderPick(targetGender, 'Grandson', 'Granddaughter', 'Grandchild');
    const greats = d2 - 2;
    const base = genderPick(targetGender, 'Grandson', 'Granddaughter', 'Grandchild');
    return `${formatGreatPrefix(greats)}${base}`;
  }

  // Siblings
  if (d1 === 1 && d2 === 1) {
    const base = genderPick(targetGender, 'Brother', 'Sister', 'Sibling');
    const isHalf = subjectParentsCount >= 2 && sharedParentsCount === 1;
    return isHalf ? `Half-${base}` : base;
  }

  // Uncle / Aunt / Great-Uncle / Great-Aunt
  if (d2 === 1 && d1 >= 2) {
    const base = genderPick(targetGender, 'Uncle', 'Aunt', 'Aunt/Uncle');
    return `${formatGreatPrefix(d1 - 2)}${base}`;
  }

  // Nephew / Niece / Great-Nephew / Great-Niece
  if (d1 === 1 && d2 >= 2) {
    const base = genderPick(targetGender, 'Nephew', 'Niece', 'Niece/Nephew');
    return `${formatGreatPrefix(d2 - 2)}${base}`;
  }

  // Cousins (1st, 2nd, 3rd... Once/Twice/Nx Removed)
  const degree = Math.min(d1, d2) - 1;
  const removed = Math.abs(d1 - d2);
  return `${ordinal(degree)} Cousin${formatRemoved(removed)}`;
}

export function labelSpouseOfBlood(blood, targetGender) {
  const { d1, d2, label } = blood;
  if (d1 === 1 && d2 === 0) {
    return genderPick(targetGender, 'Stepfather', 'Stepmother', 'Stepparent');
  }
  if (d1 === 1 && d2 === 1) {
    return genderPick(targetGender, 'Brother-in-Law', 'Sister-in-Law', 'Sibling-in-Law');
  }
  if (d1 === 0 && d2 === 1) {
    return genderPick(targetGender, 'Son-in-Law', 'Daughter-in-Law', 'Child-in-Law');
  }
  if (d2 === 1 && d1 >= 2) {
    const base = genderPick(targetGender, 'Uncle', 'Aunt', 'Aunt/Uncle');
    return `${formatGreatPrefix(d1 - 2)}${base} (by marriage)`;
  }
  if (d1 === 1 && d2 >= 2) {
    const base = genderPick(targetGender, 'Nephew', 'Niece', 'Niece/Nephew');
    return `${formatGreatPrefix(d2 - 2)}${base} (by marriage)`;
  }
  return `Spouse of ${label}`;
}

export function labelBloodOfSpouse(blood, targetGender) {
  const { d1, d2, label } = blood;
  if (d1 === 1 && d2 === 0) {
    return genderPick(targetGender, 'Father-in-Law', 'Mother-in-Law', 'Parent-in-Law');
  }
  if (d1 === 2 && d2 === 0) {
    return genderPick(targetGender, 'Grandfather-in-Law', 'Grandmother-in-Law', 'Grandparent-in-Law');
  }
  if (d1 > 2 && d2 === 0) {
    const base = genderPick(
      targetGender,
      'Grandfather-in-Law',
      'Grandmother-in-Law',
      'Grandparent-in-Law'
    );
    return `${formatGreatPrefix(d1 - 2)}${base}`;
  }
  if (d1 === 1 && d2 === 1) {
    return genderPick(targetGender, 'Brother-in-Law', 'Sister-in-Law', 'Sibling-in-Law');
  }
  if (d1 === 0 && d2 === 1) {
    return genderPick(targetGender, 'Stepson', 'Stepdaughter', 'Stepchild');
  }
  if (d1 === 0 && d2 === 2) {
    return genderPick(targetGender, 'Step-Grandson', 'Step-Granddaughter', 'Step-Grandchild');
  }
  return `${label} (in-law)`;
}
