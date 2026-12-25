import { createSlice } from '@reduxjs/toolkit';

export const THEME_STORAGE_KEY = 'family-tree-theme';

function readInitialTheme() {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access issues
  }
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'light' || attr === 'dark') return attr;
  return 'dark';
}

export function applyThemeToDom(mode) {
  if (typeof document === 'undefined') return;
  const resolved = mode === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', resolved);
  document.documentElement.style.colorScheme = resolved;
}

function persistTheme(mode) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

const initialMode = readInitialTheme();
applyThemeToDom(initialMode);

const themeSlice = createSlice({
  name: 'theme',
  initialState: {
    mode: initialMode,
  },
  reducers: {
    toggleTheme: (state) => {
      const next = state.mode === 'dark' ? 'light' : 'dark';
      state.mode = next;
      applyThemeToDom(next);
      persistTheme(next);
    },
    setTheme: (state, action) => {
      const next = action.payload === 'light' ? 'light' : 'dark';
      state.mode = next;
      applyThemeToDom(next);
      persistTheme(next);
    },
  },
});

export const { toggleTheme, setTheme } = themeSlice.actions;
export default themeSlice.reducer;
