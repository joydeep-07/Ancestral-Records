export const NODE_HEIGHT = 28;
export const SELF_HEIGHT = 34;
export const ROOT_HEIGHT = 44;

export const ROOT_PAD_X = 22;
export const SELF_PAD_X = 12;
export const CURVE_GAP_TEXT = 11;
export const CURVE_GAP_PILL = 4;

export const LEAF_GAP_Y = 10;
export const BRANCH_GAP_Y = 24;
export const TOP_BRANCH_GAP_Y = 38;
export const PADDING_X = 96;
export const PADDING_Y = 92;

export const ROOT_FONT = '600 15px "Inter", system-ui, -apple-system, sans-serif';
export const NODE_FONT = '500 13px "Inter", system-ui, -apple-system, sans-serif';
export const SEP_TEXT = '  &  ';
export const SEP_FONT = '400 11.5px "Inter", system-ui, -apple-system, sans-serif';

export const VIRTUAL_ROOT_ID = '__family_root__';

export function formatGenBadge(gen) {
  if (gen === 0) return 'Gen 0 · You';
  if (gen === -1) return 'Gen −1 · Parents';
  if (gen === -2) return 'Gen −2 · Grandparents';
  if (gen < -2) return `Gen ${gen}`;
  if (gen === 1) return 'Gen +1 · Children';
  if (gen === 2) return 'Gen +2 · Grandchildren';
  return `Gen +${gen}`;
}
