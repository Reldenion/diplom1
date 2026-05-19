/**
 * Zustand store for authentication state.
 * Persists tokens to localStorage with automatic hydration.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuthStore = create(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,

      setTokens: ({ accessToken, refreshToken }) =>
        set({ accessToken, refreshToken }),

      setUser: (user) => set({ user }),

      login: ({ access, refresh, user }) =>
        set({ accessToken: access, refreshToken: refresh, user }),

      logout: () =>
        set({ accessToken: null, refreshToken: null, user: null }),

      isAuthenticated: () => {
        // Called as a getter — zustand supports this pattern
        return !!useAuthStore.getState().accessToken;
      },
    }),
    {
      name: 'ipam-auth',
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
      }),
    }
  )
);
