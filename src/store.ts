import { create } from 'zustand';

interface User {
  id: number;
  email: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (user: User, token: string) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  isLoading: false,
  login: (user, token) => {
    localStorage.setItem('token', token);
    set({ user, token });
  },
  logout: () => {
    localStorage.removeItem('token');
    set({ user: null, token: null });
  },
  setLoading: (loading) => set({ isLoading: loading }),
}));

interface CryptoState {
  prices: any[];
  portfolio: any[];
  watchlist: string[];
  setPrices: (prices: any[]) => void;
  setPortfolio: (portfolio: any[]) => void;
  setWatchlist: (watchlist: string[]) => void;
}

export const useCryptoStore = create<CryptoState>((set) => ({
  prices: [],
  portfolio: [],
  watchlist: [],
  setPrices: (prices) => set({ prices }),
  setPortfolio: (portfolio) => set({ portfolio }),
  setWatchlist: (watchlist) => set({ watchlist }),
}));
