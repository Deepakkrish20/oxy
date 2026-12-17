import { create } from 'zustand';

export const useAppStore = create((set) => ({
  sidebarOpen: true,
  mobileMenuOpen: false,
  // Auth placeholder state until Member 4 + Member 2 integrate JWT authentication
  currentUser: null,
  isAuthenticated: true,

  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
  setCurrentUser: (user) => set({ currentUser: user, isAuthenticated: Boolean(user) }),
}));
