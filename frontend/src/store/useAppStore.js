import { create } from 'zustand';
import { WINDOW_HOME_ROUTES } from '@/lib/sidebarConfig';

const THEME_STORAGE_KEY = 'enterprise-ai-theme';
const SIDEBAR_FOLDED_STORAGE_KEY = 'cube-sidebar-folded';

function getInitialTheme() {
  if (typeof window === 'undefined') return 'dark';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function getInitialSidebarFolded() {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_FOLDED_STORAGE_KEY) === 'true';
  } catch {
    return false;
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

function persistSidebarFolded(folded) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SIDEBAR_FOLDED_STORAGE_KEY, String(folded));
  } catch {
    // Ignore storage write failures in restricted environments.
  }
}

const initialTheme = getInitialTheme();
applyThemeToDocument(initialTheme);

export const useAppStore = create((set) => ({
  sidebarFolded: getInitialSidebarFolded(),
  sidebarOpen: !getInitialSidebarFolded(),
  mobileMenuOpen: false,
  commandMenuOpen: false,
  chatResetCounter: 0,
  theme: initialTheme,
  windowLastPaths: { ...WINDOW_HOME_ROUTES },
  // Preview project folders until Module 5 backend persistence is wired
  localProjects: [],
  // Current user hydrated from /api/v1/auth/me or login/register responses
  currentUser: {
    name: 'Local Developer',
    full_name: 'Local Developer',
    email: 'dev@local.enterprise.ai',
    role: 'admin',
    is_dev_context: true,
  },
  isAuthenticated: true,

  setSidebarFolded: (updater) =>
    set((state) => {
      const next =
        typeof updater === 'function' ? Boolean(updater(state.sidebarFolded)) : Boolean(updater);
      persistSidebarFolded(next);
      return { sidebarFolded: next, sidebarOpen: !next };
    }),

  toggleSidebar: () =>
    set((state) => {
      const next = !state.sidebarFolded;
      persistSidebarFolded(next);
      return { sidebarFolded: next, sidebarOpen: !next };
    }),

  setMobileMenuOpen: (open) => set({ mobileMenuOpen: Boolean(open) }),
  setCommandMenuOpen: (open) => set({ commandMenuOpen: Boolean(open) }),
  toggleCommandMenu: () => set((state) => ({ commandMenuOpen: !state.commandMenuOpen })),
  triggerNewChatSession: () => set((state) => ({ chatResetCounter: state.chatResetCounter + 1 })),

  recordWindowPath: (windowKey, fullPath) =>
    set((state) => {
      if (!windowKey || !fullPath || state.windowLastPaths[windowKey] === fullPath) {
        return state;
      }
      return {
        windowLastPaths: {
          ...state.windowLastPaths,
          [windowKey]: fullPath,
        },
      };
    }),

  addLocalProject: (project) =>
    set((state) => ({
      localProjects: [project, ...state.localProjects],
    })),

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

  setCurrentUser: (user) =>
    set({
      currentUser: user
        ? {
            ...user,
            name: user.full_name || user.name || user.email,
          }
        : null,
      isAuthenticated: Boolean(user),
    }),
}));
