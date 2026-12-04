/** Sesi login di browser (token dari server). */
import { APP_CONFIG } from '../config/appConfig';
import type { AuthSession } from '../types';

export const authStores = (): Storage[] => {
  const out: Storage[] = [];
  try {
    out.push(sessionStorage);
  } catch {
    // sessionStorage tidak tersedia
  }
  try {
    out.push(localStorage);
  } catch {
    // localStorage tidak tersedia
  }
  return out;
};

export const readAuthSession = (): AuthSession | null => {
  for (const store of authStores()) {
    try {
      const raw = store.getItem(APP_CONFIG.authStoreKey);
      if (!raw) continue;
      const s = JSON.parse(raw);
      if (s && typeof s.token === 'string' && typeof s.expiresAt === 'number' && s.expiresAt > Date.now()) {
        return { token: s.token, email: String(s.email || ''), expiresAt: s.expiresAt };
      }
      store.removeItem(APP_CONFIG.authStoreKey); // sesi kedaluwarsa/rusak
    } catch {
      // data sesi rusak: dianggap tidak ada
    }
  }
  return null;
};

export const clearAuthSession = (): void => {
  authStores().forEach((st) => {
    try {
      st.removeItem(APP_CONFIG.authStoreKey);
    } catch {
      // abaikan
    }
  });
};

// remember=true -> localStorage (bertahan sampai sesi server habis); false -> hilang saat tab ditutup
export const saveAuthSession = (s: AuthSession, remember: boolean): boolean => {
  clearAuthSession();
  try {
    (remember ? localStorage : sessionStorage).setItem(APP_CONFIG.authStoreKey, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
};

export const getAuthToken = (): string => readAuthSession()?.token || '';
