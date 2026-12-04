/** Penyimpanan lokal (localStorage), unduh file, dan pengolahan foto. */
import { APP_CONFIG } from '../config/appConfig';
import { todayISO } from './date';
import { createEmptyDatabase } from '../data/defaults';
import type { LocalLoadResult, WorkspaceDatabase } from '../types';
import { normalizeWorkspace } from './workspace';

// ---- Pemuatan data lokal yang aman ---------------------------------------------
// Data lokal yang rusak TIDAK boleh diam-diam diganti database kosong lalu ditimpa ke storage.
// Salinan mentahnya diamankan lebih dulu di kunci cadangan agar masih dapat diunduh/diselamatkan.
export const CORRUPT_BACKUP_KEY = 'mototeach_workspace_v1_data_corrupt_backup';

export const LOCAL_QUOTA_ESTIMATE_CHARS = 5000000;
 // perkiraan kuota localStorage per situs (±5 juta karakter)
export const CLOUD_PAYLOAD_LIMIT_CHARS = 4000000;

export const loadLocalDatabase = (): LocalLoadResult => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(APP_CONFIG.storageKey);
  } catch {
    return { db: createEmptyDatabase(), recovered: false, backedUp: false };
  }
  if (!raw) return { db: createEmptyDatabase(), recovered: false, backedUp: false };
  try {
    const norm = normalizeWorkspace(JSON.parse(raw));
    if (norm) return { db: norm, recovered: false, backedUp: false };
  } catch {
    // JSON rusak: ditangani di bawah
  }
  let backedUp = false;
  try {
    localStorage.setItem(CORRUPT_BACKUP_KEY, raw);
    backedUp = true;
  } catch {
    backedUp = false;
  }
  return { db: createEmptyDatabase(), recovered: true, backedUp };
};

export const downloadTextFile = (content: string, filename: string, mime = 'text/plain'): boolean => {
  try {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
};

// Memperkecil foto profil agar tidak membebani localStorage dan batas kiriman ke cloud.
export const resizeImageToDataUrl = (file: File, maxSide = 256, quality = 0.85): Promise<string> =>
  new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File yang dipilih bukan gambar. Gunakan JPG atau PNG.'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Peramban tidak mendukung pemrosesan gambar.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch (e) {
        reject(e instanceof Error ? e : new Error('Gambar tidak dapat diproses.'));
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gambar tidak dapat dibaca. Gunakan file JPG atau PNG yang valid.'));
    };
    img.src = url;
  });

export const readStoredNumber = (key: string): number | null => {
  try {
    const v = localStorage.getItem(key);
    if (v === null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
};

// URL Web App: nilai bawaan ada di kode. Nilai yang tersimpan di browser HANYA berupa "penggantian"
// yang sengaja diisi pengguna; URL lama yang pernah tersimpan otomatis tidak lagi dipakai.
export const readUrlOverride = (): string => {
  try {
    const v = (localStorage.getItem(APP_CONFIG.urlOverrideKey) || '').trim();
    return /^https:\/\//i.test(v) ? v : '';
  } catch {
    return '';
  }
};

export const readStoredFlag = (key: string): boolean => {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};

export const writeStored = (key: string, value: string | null): void => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Metadata sinkronisasi gagal disimpan: sinkronisasi berikutnya akan memeriksa ulang ke cloud.
  }
};

// Mengunduh salinan database sebagai file JSON. Mengembalikan false jika gagal.
export const downloadDatabaseFile = (data: WorkspaceDatabase, prefix: string): boolean => {
  try {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${prefix}_${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
};
