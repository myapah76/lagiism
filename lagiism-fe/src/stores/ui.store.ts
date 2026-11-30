import { create } from 'zustand';

export type Locale = 'en' | 'vi';
export type AuthModalMode = 'LOGIN' | 'REGISTER';

interface UiState {
  locale: Locale;
  isBagOpen: boolean;
  isAuthModalOpen: boolean;
  authModalMode: AuthModalMode;
  setLocale: (locale: Locale) => void;
  setBagOpen: (open: boolean) => void;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  locale: 'en',
  isBagOpen: false,
  isAuthModalOpen: false,
  authModalMode: 'LOGIN',
  setLocale: (locale) => set({ locale }),
  setBagOpen: (isBagOpen) => set({ isBagOpen }),
  openAuthModal: (mode = 'LOGIN') =>
    set({ isAuthModalOpen: true, authModalMode: mode }),
  closeAuthModal: () => set({ isAuthModalOpen: false }),
}));
