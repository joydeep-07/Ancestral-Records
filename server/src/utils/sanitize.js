import mongoose from 'mongoose';

export function sanitizeIdArray(arr, excludeId = null) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of arr) {
    const str = String(raw || '').trim();
    if (!mongoose.Types.ObjectId.isValid(str)) continue;
    if (excludeId && str === String(excludeId)) continue;
    if (seen.has(str)) continue;
    seen.add(str);
    out.push(new mongoose.Types.ObjectId(str));
  }
  return out;
}

export function sanitizeSources(sources) {
  if (Array.isArray(sources)) {
    return sources.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 50);
  }
  if (typeof sources === 'string') {
    return sources
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50);
  }
  return [];
}

export function extractYearOnly(dateStr) {
  if (!dateStr) return '';
  const match = String(dateStr).match(/\b(1[5-9]\d{2}|20\d{2})\b/);
  return match ? match[1] : '';
}
