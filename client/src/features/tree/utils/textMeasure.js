let measureCtx = null;
const widthCache = new Map();

export function measureTextWidth(text, font) {
  const safe = String(text || '');
  if (!safe) return 0;
  const key = `${font}|${safe}`;
  if (widthCache.has(key)) return widthCache.get(key);

  let width = 0;
  if (typeof document !== 'undefined') {
    if (!measureCtx) {
      const canvas = document.createElement('canvas');
      measureCtx = canvas.getContext('2d');
    }
    if (measureCtx) {
      measureCtx.font = font;
      width = measureCtx.measureText(safe).width;
    }
  }

  if (!width) {
    const isRoot = font.includes('15px');
    const avgChar = isRoot ? 8.3 : 7.1;
    width = safe.length * avgChar;
  }

  const rounded = Math.ceil(width);
  widthCache.set(key, rounded);
  return rounded;
}
