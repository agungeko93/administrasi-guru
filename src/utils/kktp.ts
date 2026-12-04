/** KKM/TKM per mata pelajaran dan tingkat (acuan formulir kesepakatan). */
import type { KktpForm, KktpRef, Subject, Tingkat } from '../types';

// >>> KKTP-HELPERS
// ---- KKTP/KKM per mata pelajaran dan tingkat (acuan: formulir kesepakatan) -----------
export const TINGKAT_LIST: Tingkat[] = ['X', 'XI', 'XII'];

export const emptyKkForm = (): KktpForm => ({
  X: { kkm: '', tkm: '' },
  XI: { kkm: '', tkm: '' },
  XII: { kkm: '', tkm: '' },
});

export const kktpToForm = (ref?: Partial<Record<Tingkat, KktpRef>>): KktpForm => {
  const f = emptyKkForm();
  TINGKAT_LIST.forEach((t) => {
    const r = ref?.[t];
    if (r) f[t] = { kkm: r.kkm == null ? '' : String(r.kkm), tkm: r.tkm == null ? '' : String(r.tkm) };
  });
  return f;
};

// Memeriksa isian KKM/TKM: angka 0-100 dan TKM tidak boleh lebih rendah dari KKM. Baris kosong = tingkat tidak diajarkan.
export const parseKktpForm = (f: KktpForm): { data: Partial<Record<Tingkat, KktpRef>>; error: string } => {
  const data: Partial<Record<Tingkat, KktpRef>> = {};
  for (const t of TINGKAT_LIST) {
    const rawK = f[t].kkm.trim().replace(',', '.');
    const rawT = f[t].tkm.trim().replace(',', '.');
    if (!rawK && !rawT) continue;
    const k = rawK ? Number(rawK) : null;
    const tk = rawT ? Number(rawT) : null;
    const bad = (v: number | null) => v !== null && (!Number.isFinite(v) || v < 0 || v > 100);
    if (bad(k) || bad(tk)) return { data: {}, error: `Kelas ${t}: KKM dan TKM harus berupa angka 0-100.` };
    if (k !== null && tk !== null && tk < k) {
      return { data: {}, error: `Kelas ${t}: TKM (${tk}) tidak boleh lebih rendah dari KKM (${k}).` };
    }
    data[t] = { kkm: k, tkm: tk };
  }
  return { data, error: '' };
};

// Acuan dari Formulir Kesepakatan KKTP/KKM Teknik Sepeda Motor (Kebumen, 15 Juni 2026). "-" pada formulir = tidak diisi.
export const KKTP_PRESET_2026: { key: string; label: string; values: Partial<Record<Tingkat, KktpRef>> }[] = [
  { key: 'dasar dasar teknik otomotif', label: 'Dasar-Dasar Teknik Otomotif', values: { X: { kkm: 75, tkm: 80 } } },
  {
    key: 'teknik sepeda motor',
    label: 'Teknik Sepeda Motor',
    values: { XI: { kkm: 78, tkm: 80 }, XII: { kkm: 80, tkm: 85 } },
  },
  {
    key: 'mata pelajaran pilihan',
    label: 'Mata Pelajaran Pilihan',
    values: { XI: { kkm: 78, tkm: 80 }, XII: { kkm: 80, tkm: 85 } },
  },
];

export const normalizeMapelName = (n: string): string =>
  (n || '').toLowerCase().replace(/[\u2010-\u2015-]/g, ' ').replace(/\s+/g, ' ').trim();

export const kktpPresetFor = (name: string) => KKTP_PRESET_2026.find((p) => p.key === normalizeMapelName(name)) || null;

export const kktpFor = (subject: Subject | undefined, tingkat: Tingkat | undefined): KktpRef | null =>
  subject && tingkat ? subject.kktpTingkat?.[tingkat] || null : null;
