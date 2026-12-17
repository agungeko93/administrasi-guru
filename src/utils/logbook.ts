/** Logbook praktik bengkel TSM: validasi isian, pembentukan catatan, normalisasi data, dan rekapitulasi. */
import type { LogbookEntry, LogbookResult } from '../types';

export const LOGBOOK_RESULTS: { value: LogbookResult; badge: string }[] = [
  { value: 'Selesai sesuai standar', badge: 'bg-emerald-100 text-emerald-800' },
  { value: 'Selesai perlu perbaikan', badge: 'bg-amber-100 text-amber-800' },
  { value: 'Belum selesai', badge: 'bg-rose-100 text-rose-800' },
];

export const MIN_DURATION = 1;
export const MAX_DURATION = 720; // 12 jam
export const MAX_PHOTO_LINKS = 5;
export const MAX_LINK_LENGTH = 500;
export const MIN_GROUP_SIZE = 2;
export const MENIT_PER_JP = 45;

const isResult = (v: unknown): v is LogbookResult => LOGBOOK_RESULTS.some((r) => r.value === v);

export const resultBadge = (v: LogbookResult): string => LOGBOOK_RESULTS.find((r) => r.value === v)?.badge || 'bg-slate-100 text-slate-700';

/** "2 jam 15 menit", "45 menit", "3 jam", "-" bila tidak valid. */
export const formatDuration = (minutes: number): string => {
  const m = Math.round(Number(minutes));
  if (!Number.isFinite(m) || m <= 0) return '-';
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} menit`;
  return r === 0 ? `${h} jam` : `${h} jam ${r} menit`;
};

/** Tanggal kalender YYYY-MM-DD yang benar-benar ada (menolak 2026-02-31 dan sejenisnya). */
export const isValidCalendarDate = (s: string): boolean => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
};

/** Hanya tautan https yang sah yang diterima (mencegah javascript:, data:, dan http biasa). */
export const isSafeHttpsLink = (s: string): boolean => {
  if (!s || s.length > MAX_LINK_LENGTH || /\s/.test(s)) return false;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password;
  } catch {
    return false;
  }
};

/** Memecah isian tautan (satu per baris, atau dipisah spasi/koma) menjadi tautan sah dan yang ditolak. */
export const parsePhotoLinks = (text: string): { links: string[]; invalid: string[] } => {
  const parts = String(text || '')
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const links: string[] = [];
  const invalid: string[] = [];
  parts.forEach((p) => {
    if (isSafeHttpsLink(p)) {
      if (!links.includes(p)) links.push(p);
    } else if (!invalid.includes(p)) invalid.push(p);
  });
  return { links, invalid };
};

export interface LogbookInput {
  tanggal: string;
  classId: string;
  jenis: 'Individu' | 'Kelompok';
  namaKelompok: string;
  studentIds: string[];
  jobsheetId: string;
  materi: string;
  pekerjaan: string;
  durasiMenit: string | number;
  hasil: string;
  catatanGuru: string;
  fotoText: string;
}

/** Mengembalikan pesan kesalahan untuk pengguna, atau '' bila isian sah. */
export const validateLogbookInput = (i: LogbookInput): string => {
  if (!i.classId) return 'Pilih kelas terlebih dahulu.';
  if (!isValidCalendarDate(i.tanggal)) return 'Tanggal praktik tidak valid.';
  if (i.jenis === 'Individu') {
    if (i.studentIds.length !== 1) return 'Pilih satu peserta didik untuk catatan individu.';
  } else {
    if (!i.namaKelompok.trim()) return 'Nama kelompok wajib diisi.';
    if (i.studentIds.length < MIN_GROUP_SIZE) return `Kelompok minimal ${MIN_GROUP_SIZE} anggota. Untuk satu orang gunakan jenis Individu.`;
  }
  if (!i.pekerjaan.trim()) return 'Uraian pekerjaan praktik wajib diisi.';
  const raw = typeof i.durasiMenit === 'number' ? String(i.durasiMenit) : (i.durasiMenit || '').trim();
  const dur = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isInteger(dur) || dur < MIN_DURATION || dur > MAX_DURATION) {
    return `Durasi harus bilangan bulat ${MIN_DURATION}-${MAX_DURATION} menit.`;
  }
  if (!isResult(i.hasil)) return 'Pilih hasil pekerjaan.';
  const { links, invalid } = parsePhotoLinks(i.fotoText);
  if (invalid.length) return `Tautan dokumentasi harus diawali https:// dan tanpa spasi. Ditolak: ${invalid.slice(0, 3).join(', ')}${invalid.length > 3 ? ', ...' : ''}.`;
  if (links.length > MAX_PHOTO_LINKS) return `Maksimal ${MAX_PHOTO_LINKS} tautan dokumentasi per catatan.`;
  return '';
};

/** Menyusun catatan dari isian yang sudah lolos validateLogbookInput. */
export const buildLogbookEntry = (i: LogbookInput, existingId: string | undefined, newId: () => string, nowISO: string): LogbookEntry => ({
  id: existingId || newId(),
  tanggal: i.tanggal,
  classId: i.classId,
  jenis: i.jenis,
  namaKelompok: i.jenis === 'Kelompok' ? i.namaKelompok.trim() : '',
  studentIds: Array.from(new Set(i.studentIds)),
  jobsheetId: i.jobsheetId,
  materi: i.materi.trim(),
  pekerjaan: i.pekerjaan.trim(),
  durasiMenit: Number(i.durasiMenit),
  hasil: i.hasil as LogbookResult,
  catatanGuru: i.catatanGuru.trim(),
  fotoLinks: parsePhotoLinks(i.fotoText).links,
  updatedAt: nowISO,
});

// ---- Normalisasi (cloud / backup) --------------------------------------------------------------

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

export const normalizeLogbookEntries = (raw: unknown): LogbookEntry[] => {
  if (!Array.isArray(raw)) return [];
  const out: LogbookEntry[] = [];
  raw.forEach((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return;
    const r = item as Record<string, unknown>;
    const id = str(r.id);
    if (!id) return;
    const ids = (Array.isArray(r.studentIds) ? r.studentIds : []).filter((x): x is string => typeof x === 'string' && x !== '');
    const dur = Number(r.durasiMenit);
    const links = (Array.isArray(r.fotoLinks) ? r.fotoLinks : []).filter((x): x is string => typeof x === 'string' && isSafeHttpsLink(x));
    out.push({
      id,
      tanggal: str(r.tanggal),
      classId: str(r.classId),
      jenis: r.jenis === 'Kelompok' ? 'Kelompok' : 'Individu',
      namaKelompok: str(r.namaKelompok),
      studentIds: Array.from(new Set(ids)),
      jobsheetId: str(r.jobsheetId),
      materi: str(r.materi),
      pekerjaan: str(r.pekerjaan),
      durasiMenit: Number.isFinite(dur) && dur > 0 ? Math.min(MAX_DURATION, Math.round(dur)) : 0,
      hasil: isResult(r.hasil) ? r.hasil : 'Belum selesai',
      catatanGuru: str(r.catatanGuru),
      fotoLinks: Array.from(new Set(links)).slice(0, MAX_PHOTO_LINKS),
      updatedAt: str(r.updatedAt),
    });
  });
  return out;
};

// ---- Penyimpanan dan rekap ---------------------------------------------------------------------

/** Menyimpan atau memperbarui catatan berdasarkan id. Tidak ada batasan satu catatan per hari. */
export const upsertLogbookEntry = (list: LogbookEntry[], entry: LogbookEntry): LogbookEntry[] =>
  list.some((e) => e.id === entry.id) ? list.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...list];

export const filterLogbook = (list: LogbookEntry[], classId: string, month: string): LogbookEntry[] =>
  list
    .filter((e) => e.classId === classId && (month === 'ALL' || e.tanggal.startsWith(month)))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.updatedAt.localeCompare(a.updatedAt));

export interface LogbookStudentSummary {
  entries: number;
  totalMinutes: number;
  sesuai: number;
  perbaikan: number;
  belum: number;
  lastDate: string;
}

/** Catatan kelompok dihitung penuh untuk setiap anggota (durasi dan hasil berlaku untuk tiap orang). */
export const logbookStudentSummary = (entries: LogbookEntry[], studentId: string): LogbookStudentSummary => {
  const out: LogbookStudentSummary = { entries: 0, totalMinutes: 0, sesuai: 0, perbaikan: 0, belum: 0, lastDate: '' };
  entries.forEach((e) => {
    if (!e.studentIds.includes(studentId)) return;
    out.entries++;
    out.totalMinutes += e.durasiMenit;
    if (e.hasil === 'Selesai sesuai standar') out.sesuai++;
    else if (e.hasil === 'Selesai perlu perbaikan') out.perbaikan++;
    else out.belum++;
    if (e.tanggal > out.lastDate) out.lastDate = e.tanggal;
  });
  return out;
};

export const logbookParticipants = (entries: LogbookEntry[]): number => new Set(entries.flatMap((e) => e.studentIds)).size;
