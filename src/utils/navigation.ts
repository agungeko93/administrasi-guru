/** Halaman aktif disimpan di alamat (#/nama-halaman): refresh tetap di halaman yang sama dan tombol kembali bekerja. */
import type { PageId } from '../types';

// Record dipakai agar TypeScript memaksa daftar ini selalu lengkap bila ada halaman baru pada PageId.
const PAGE_ID_MAP: Record<PageId, true> = {
  dashboard: true,
  identitas: true,
  kalender: true,
  kelas_siswa: true,
  mapel: true,
  cp: true,
  analisis_cp: true,
  tp: true,
  atp: true,
  prota: true,
  promes: true,
  modul_ajar: true,
  jobsheet: true,
  jurnal: true,
  presensi: true,
  k3: true,
  logbook: true,
  asesmen: true,
  analisis_hasil: true,
  rekap_kompetensi: true,
  remedial: true,
  pengaturan: true,
  panduan: true,
};

export const PAGE_IDS = Object.keys(PAGE_ID_MAP) as PageId[];
export const DEFAULT_PAGE: PageId = 'dashboard';

/** Membaca halaman dari hash alamat. Hash kosong atau tidak dikenal menjadi Dashboard. */
export const pageFromHash = (hash: string): PageId => {
  const m = /^#\/?([a-z0-9_]+)/.exec(hash || '');
  const id = m ? m[1] : '';
  return (PAGE_IDS as string[]).includes(id) ? (id as PageId) : DEFAULT_PAGE;
};

export const hashForPage = (id: PageId): string => `#/${id}`;

/** Bagian window yang dibutuhkan (diganti tiruan saat pengujian). */
export interface HashWindow {
  location: { hash: string };
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

/** Pindah halaman dengan mengubah hash (menambah satu entri riwayat). Mengembalikan false bila sudah di halaman itu. */
export const navigateToPage = (win: HashWindow, id: PageId): boolean => {
  if (pageFromHash(win.location.hash) === id) return false;
  win.location.hash = hashForPage(id);
  return true;
};

/** Memanggil onChange setiap hash berubah (menu, tombol kembali/maju). Mengembalikan fungsi berhenti berlangganan. */
export const subscribeToPage = (win: HashWindow, onChange: (page: PageId) => void): (() => void) => {
  const handler = () => onChange(pageFromHash(win.location.hash));
  win.addEventListener('hashchange', handler);
  win.addEventListener('popstate', handler);
  return () => {
    win.removeEventListener('hashchange', handler);
    win.removeEventListener('popstate', handler);
  };
};
