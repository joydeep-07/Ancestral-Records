export function getEmptyForm() {
  return {
    fullName: '',
    gender: 'Unknown',
    status: 'pending',
    generationHint: 0,
    fatherId: '',
    fatherName: '',
    motherId: '',
    motherName: '',
    extraParentIds: [],
    spouseIds: [],
    birthDate: '',
    deathDate: '',
    birthPlace: '',
    ancestralVillage: '',
    occupation: '',
    gotra: '',
    maidenName: '',
    linkedEmail: '',
    sendInvite: true,
    notes: '',
    sourcesText: '',
  };
}

export function buildInitialForm({ mode, targetPerson, people }) {
  const byId = new Map(people.map((p) => [String(p._id), p]));

  if ((mode === 'edit' || mode === 'parent') && targetPerson) {
    const parentDocs = (targetPerson.parentIds || [])
      .map((id) => byId.get(String(id)))
      .filter(Boolean);
    const fatherDoc = parentDocs.find((p) => p.gender === 'M') || null;
    const motherDoc = parentDocs.find((p) => p.gender === 'F') || null;
    const extraParentIds = parentDocs
      .filter((p) => p !== fatherDoc && p !== motherDoc)
      .map((p) => String(p._id));

    if (mode === 'parent') {
      return {
        ...getEmptyForm(),
        status: 'pending',
        fatherId: fatherDoc ? String(fatherDoc._id) : '',
        fatherName: fatherDoc ? fatherDoc.fullName : '',
        motherId: motherDoc ? String(motherDoc._id) : '',
        motherName: motherDoc ? motherDoc.fullName : '',
        extraParentIds,
        ancestralVillage: targetPerson.ancestralVillage || '',
        gotra: targetPerson.gotra || '',
      };
    }

    return {
      fullName: targetPerson.fullName || '',
      gender: targetPerson.gender || 'Unknown',
      status: targetPerson.status || 'pending',
      generationHint: targetPerson.generationHint ?? 0,
      fatherId: fatherDoc ? String(fatherDoc._id) : '',
      fatherName: fatherDoc ? fatherDoc.fullName : '',
      motherId: motherDoc ? String(motherDoc._id) : '',
      motherName: motherDoc ? motherDoc.fullName : '',
      extraParentIds,
      spouseIds: (targetPerson.spouseIds || []).map(String),
      birthDate: targetPerson.birthDate || '',
      deathDate: targetPerson.deathDate || '',
      birthPlace: targetPerson.birthPlace || '',
      ancestralVillage: targetPerson.ancestralVillage || '',
      occupation: targetPerson.occupation || '',
      gotra: targetPerson.gotra || '',
      maidenName: targetPerson.maidenName || '',
      linkedEmail: targetPerson.emailMasked ? '' : targetPerson.linkedEmail || '',
      sendInvite: !targetPerson.hasLinkedEmail,
      notes: targetPerson.notes || '',
      sourcesText: (targetPerson.sources || []).join('\n'),
    };
  }

  const base = getEmptyForm();
  if (mode === 'spouse' && targetPerson) {
    base.generationHint = targetPerson.generationHint ?? 0;
    base.spouseIds = [String(targetPerson._id)];
  } else if (mode === 'child' && targetPerson) {
    base.generationHint = (targetPerson.generationHint ?? 0) + 1;
    const primary = byId.get(String(targetPerson._id));
    const coParent =
      targetPerson.spouseIds?.length === 1
        ? byId.get(String(targetPerson.spouseIds[0]))
        : null;
    for (const parent of [primary, coParent].filter(Boolean)) {
      if (parent.gender === 'M' && !base.fatherId) {
        base.fatherId = String(parent._id);
        base.fatherName = parent.fullName;
      } else if (parent.gender === 'F' && !base.motherId) {
        base.motherId = String(parent._id);
        base.motherName = parent.fullName;
      } else {
        base.extraParentIds.push(String(parent._id));
      }
    }
    base.ancestralVillage = targetPerson.ancestralVillage || '';
    base.gotra = targetPerson.gotra || '';
  }
  return base;
}

export function buildParentPayload(form) {
  const parentIds = [...form.extraParentIds];
  if (form.fatherId) parentIds.push(form.fatherId);
  if (form.motherId) parentIds.push(form.motherId);

  const payload = {
    parentIds: [...new Set(parentIds)],
    parentAncestralVillage: form.ancestralVillage.trim(),
    parentGotra: form.gotra.trim(),
    parentStatus: form.status,
  };
  if (!form.fatherId && form.fatherName.trim()) {
    payload.fatherName = form.fatherName.trim();
  }
  if (!form.motherId && form.motherName.trim()) {
    payload.motherName = form.motherName.trim();
  }
  return payload;
}

export function buildPersonPayload(form, mode, targetPerson) {
  const parentIds = [...form.extraParentIds];
  if (form.fatherId) parentIds.push(form.fatherId);
  if (form.motherId) parentIds.push(form.motherId);

  const payload = {
    fullName: form.fullName.trim(),
    gender: form.gender,
    status: form.status,
    generationHint: Number(form.generationHint) || 0,
    parentIds: [...new Set(parentIds)],
    spouseIds: form.spouseIds,
    birthDate: form.birthDate.trim(),
    deathDate: form.deathDate.trim(),
    birthPlace: form.birthPlace.trim(),
    ancestralVillage: form.ancestralVillage.trim(),
    occupation: form.occupation.trim(),
    gotra: form.gotra.trim(),
    maidenName: form.maidenName.trim(),
    notes: form.notes.trim(),
    sources: form.sourcesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
  };

  const trimmedEmail = form.linkedEmail.trim().toLowerCase();
  if (mode !== 'edit') {
    if (trimmedEmail) {
      payload.linkedEmail = trimmedEmail;
      payload.sendInvite = Boolean(form.sendInvite);
    }
  } else {
    // On edit: only send linkedEmail if user typed one, OR cleared an unmasked email
    const hadUnmaskedEmail = Boolean(targetPerson?.linkedEmail && !targetPerson?.emailMasked);
    if (trimmedEmail) {
      payload.linkedEmail = trimmedEmail;
      payload.sendInvite = Boolean(form.sendInvite);
    } else if (hadUnmaskedEmail && !trimmedEmail) {
      payload.linkedEmail = '';
    }
  }

  if (!form.fatherId && form.fatherName.trim()) {
    payload.fatherName = form.fatherName.trim();
  }
  if (!form.motherId && form.motherName.trim()) {
    payload.motherName = form.motherName.trim();
  }

  return payload;
}

export function getPersonFormHeading(mode, targetPerson, isParentMode) {
  if (isParentMode) return `Add Parents of ${targetPerson.fullName}`;
  if (mode === 'edit') return `Edit ${targetPerson?.fullName || 'Person'}`;
  if (mode === 'spouse') return `Add Spouse of ${targetPerson?.fullName}`;
  if (mode === 'child') return `Add Child of ${targetPerson?.fullName}`;
  return 'Add Family Member';
}
