import { create } from 'zustand';

const THEME_STORAGE_KEY = 'enterprise-ai-theme';

function getInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyThemeToDocument(theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write failures in restricted environments.
  }
}

const initialTheme = getInitialTheme();
applyThemeToDocument(initialTheme);

export const useAppStore = create((set) => ({
  sidebarOpen: true,
  mobileMenuOpen: false,
  theme: initialTheme,
  // Auth placeholder state until Member 4 + Member 2 integrate JWT authentication
  currentUser: null,
  isAuthenticated: true,

  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
  setTheme: (theme) => {
    const nextTheme = theme === 'dark' ? 'dark' : 'light';
    applyThemeToDocument(nextTheme);
    set({ theme: nextTheme });
  },
  toggleTheme: () =>
    set((state) => {
      const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
      applyThemeToDocument(nextTheme);
      return { theme: nextTheme };
    }),
  setCurrentUser: (user) => set({ currentUser: user, isAuthenticated: Boolean(user) }),
}));
