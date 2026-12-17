/** Checklist K3 praktik bengkel TSM: butir, penilaian kepatuhan, pembentukan sesi, dan rekapitulasi. */
import type { K3Entry, K3ItemKey, K3Session, K3Severity, K3Status, Student } from '../types';

export const K3_ITEMS: { key: K3ItemKey; label: string; short: string }[] = [
  { key: 'wearpack', label: 'Wearpack lengkap dan layak pakai', short: 'Wearpack' },
  { key: 'sepatu', label: 'Sepatu safety dipakai', short: 'Sepatu' },
  { key: 'apd', label: 'APD sesuai jobsheet (sarung tangan, kacamata, dll.)', short: 'APD' },
  { key: 'rambutAksesori', label: 'Rambut rapi, tanpa aksesori yang berbahaya', short: 'Rambut' },
  { key: 'areaKerja', label: 'Area kerja bersih dan aman', short: 'Area kerja' },
  { key: 'sopAlat', label: 'Alat digunakan sesuai SOP', short: 'SOP alat' },
  { key: 'limbah', label: 'Oli bekas dan limbah ditangani dengan benar', short: 'Limbah' },
  { key: 'ventilasi', label: 'Ventilasi/exhaust dipasang saat mesin hidup', short: 'Ventilasi' },
];

export const K3_STATUS_OPTIONS: { value: K3Status; label: string; symbol: string }[] = [
  { value: 'sesuai', label: 'Sesuai', symbol: '✓' },
  { value: 'tidak', label: 'Tidak sesuai', symbol: '✗' },
  { value: 'na', label: 'Tidak berlaku', symbol: 'N/A' },
];

export const K3_SEVERITIES: K3Severity[] = ['Ringan', 'Sedang', 'Berat'];

const isStatus = (v: unknown): v is K3Status => v === 'sesuai' || v === 'tidak' || v === 'na';
const isSeverity = (v: unknown): v is K3Severity => v === 'Ringan' || v === 'Sedang' || v === 'Berat';

/** Hanya butir yang dikenal dengan status yang sah yang dipertahankan. */
export const cleanK3Items = (raw: unknown): Partial<Record<K3ItemKey, K3Status>> => {
  const out: Partial<Record<K3ItemKey, K3Status>> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  K3_ITEMS.forEach((it) => {
    const v = (raw as Record<string, unknown>)[it.key];
    if (isStatus(v)) out[it.key] = v;
  });
  return out;
};

export const k3EntryHasData = (e: Pick<K3Entry, 'items' | 'temuan'>): boolean =>
  Object.keys(e.items || {}).length > 0 || (e.temuan || '').trim() !== '';

export interface K3Compliance {
  sesuai: number;
  tidak: number;
  na: number;
  assessed: number; // butir yang dihitung (sesuai + tidak); "tidak berlaku" tidak masuk penyebut
  filled: number; // semua butir yang terisi, termasuk tidak berlaku
  total: number;
  percent: number | null; // null bila belum ada butir yang dihitung
}

export const k3Compliance = (items: Partial<Record<K3ItemKey, K3Status>>): K3Compliance => {
  const clean = cleanK3Items(items);
  let sesuai = 0;
  let tidak = 0;
  let na = 0;
  K3_ITEMS.forEach((it) => {
    const v = clean[it.key];
    if (v === 'sesuai') sesuai++;
    else if (v === 'tidak') tidak++;
    else if (v === 'na') na++;
  });
  const assessed = sesuai + tidak;
  return {
    sesuai,
    tidak,
    na,
    assessed,
    filled: assessed + na,
    total: K3_ITEMS.length,
    percent: assessed > 0 ? Math.round((sesuai / assessed) * 100) : null,
  };
};

/** Kategori kepatuhan. Ambang 90 dan 75 adalah acuan bawaan aplikasi (bukan ketentuan resmi). */
export const k3Level = (percent: number | null): 'Baik' | 'Cukup' | 'Perlu pembinaan' | 'Belum dinilai' => {
  if (percent === null) return 'Belum dinilai';
  if (percent >= 90) return 'Baik';
  if (percent >= 75) return 'Cukup';
  return 'Perlu pembinaan';
};

// ---- Normalisasi data (dipakai saat memuat dari cloud / file backup) ------------------------

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

export const cleanK3Entry = (raw: unknown): K3Entry | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const studentId = str(r.studentId);
  if (!studentId) return null;
  const temuan = str(r.temuan);
  return {
    studentId,
    items: cleanK3Items(r.items),
    temuan,
    keparahan: temuan.trim() && isSeverity(r.keparahan) ? r.keparahan : '',
  };
};

/** Membersihkan koleksi sesi: buang data yang bukan objek, perbaiki tipe, satu entri per peserta didik. */
export const normalizeK3Sessions = (raw: unknown): K3Session[] => {
  if (!Array.isArray(raw)) return [];
  const out: K3Session[] = [];
  raw.forEach((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return;
    const r = item as Record<string, unknown>;
    const id = str(r.id);
    if (!id) return;
    const byStudent = new Map<string, K3Entry>();
    (Array.isArray(r.entries) ? r.entries : []).forEach((e) => {
      const entry = cleanK3Entry(e);
      if (entry) byStudent.set(entry.studentId, entry);
    });
    out.push({
      id,
      tanggal: str(r.tanggal),
      classId: str(r.classId),
      jobsheetId: str(r.jobsheetId),
      assessmentId: str(r.assessmentId),
      catatan: str(r.catatan),
      entries: Array.from(byStudent.values()),
      updatedAt: str(r.updatedAt),
    });
  });
  return out;
};

// ---- Pembentukan dan penyimpanan sesi --------------------------------------------------------

export const findK3Session = (list: K3Session[], classId: string, tanggal: string): K3Session | undefined =>
  list.find((s) => s.classId === classId && s.tanggal === tanggal);

export interface BuildK3Input {
  existing?: K3Session;
  classId: string;
  tanggal: string;
  jobsheetId: string;
  assessmentId: string;
  catatan: string;
  students: Pick<Student, 'id'>[];
  itemsByStudent: Record<string, Partial<Record<K3ItemKey, K3Status>>>;
  temuanByStudent: Record<string, string>;
  keparahanByStudent: Record<string, '' | K3Severity>;
  newId: () => string;
  nowISO: string;
}

/**
 * Menyusun sesi dari isian form. Peserta didik tanpa penilaian dan tanpa temuan tidak disimpan.
 * Temuan tanpa tingkat keparahan dicatat sebagai "Ringan". Isi sesi lama untuk peserta didik yang
 * tidak lagi ditampilkan (mis. dinonaktifkan) dipertahankan agar riwayat tidak hilang.
 */
export const buildK3Session = (input: BuildK3Input): K3Session => {
  const shown = new Set(input.students.map((s) => s.id));
  const entries: K3Entry[] = [];
  (input.existing?.entries || []).forEach((e) => {
    if (!shown.has(e.studentId)) entries.push(e);
  });
  input.students.forEach((st) => {
    const items = cleanK3Items(input.itemsByStudent[st.id]);
    const temuan = (input.temuanByStudent[st.id] || '').trim();
    if (!k3EntryHasData({ items, temuan })) return;
    const sev = input.keparahanByStudent[st.id];
    entries.push({ studentId: st.id, items, temuan, keparahan: temuan ? (isSeverity(sev) ? sev : 'Ringan') : '' });
  });
  return {
    id: input.existing?.id || input.newId(),
    tanggal: input.tanggal,
    classId: input.classId,
    jobsheetId: input.jobsheetId,
    assessmentId: input.assessmentId,
    catatan: input.catatan.trim(),
    entries,
    updatedAt: input.nowISO,
  };
};

/** Satu sesi per kelas dan tanggal: sesi lain dengan kelas dan tanggal sama (mis. dari perangkat lain) digantikan. */
export const upsertK3Session = (list: K3Session[], session: K3Session): K3Session[] => [
  session,
  ...list.filter((s) => !(s.classId === session.classId && s.tanggal === session.tanggal) && s.id !== session.id),
];

// ---- Rekapitulasi ---------------------------------------------------------------------------

export const filterK3Sessions = (list: K3Session[], classId: string, month: string): K3Session[] =>
  list
    .filter((s) => s.classId === classId && (month === 'ALL' || s.tanggal.startsWith(month)))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

export interface K3SessionSummary {
  studentsAssessed: number;
  averagePercent: number | null; // rata-rata persentase kepatuhan per peserta didik
  violations: Record<K3ItemKey, number>;
  findings: number;
  heavyFindings: number;
}

const emptyViolations = (): Record<K3ItemKey, number> => {
  const v = {} as Record<K3ItemKey, number>;
  K3_ITEMS.forEach((it) => (v[it.key] = 0));
  return v;
};

export const k3SessionSummary = (session: K3Session): K3SessionSummary => {
  const violations = emptyViolations();
  const percents: number[] = [];
  let findings = 0;
  let heavyFindings = 0;
  session.entries.forEach((e) => {
    const c = k3Compliance(e.items);
    if (c.percent !== null) percents.push(c.percent);
    K3_ITEMS.forEach((it) => {
      if (e.items[it.key] === 'tidak') violations[it.key]++;
    });
    if (e.temuan.trim()) {
      findings++;
      if (e.keparahan === 'Berat') heavyFindings++;
    }
  });
  return {
    studentsAssessed: percents.length,
    averagePercent: percents.length ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length) : null,
    violations,
    findings,
    heavyFindings,
  };
};

export interface K3StudentSummary {
  sessions: number; // jumlah sesi yang memuat penilaian peserta didik ini
  sesuai: number;
  tidak: number;
  percent: number | null;
  findings: number;
  heavyFindings: number;
}

/** Persentase dihitung dari gabungan semua butir pada sesi yang dipilih (bukan rata-rata persentase per sesi). */
export const k3StudentSummary = (sessions: K3Session[], studentId: string): K3StudentSummary => {
  let sesuai = 0;
  let tidak = 0;
  let count = 0;
  let findings = 0;
  let heavyFindings = 0;
  sessions.forEach((s) => {
    const e = s.entries.find((x) => x.studentId === studentId);
    if (!e) return;
    const c = k3Compliance(e.items);
    if (c.filled > 0) count++;
    sesuai += c.sesuai;
    tidak += c.tidak;
    if (e.temuan.trim()) {
      findings++;
      if (e.keparahan === 'Berat') heavyFindings++;
    }
  });
  const assessed = sesuai + tidak;
  return { sessions: count, sesuai, tidak, percent: assessed ? Math.round((sesuai / assessed) * 100) : null, findings, heavyFindings };
};

/** Butir yang paling sering tidak sesuai (hanya yang pernah tidak sesuai), terbanyak lebih dulu. */
export const k3ItemRanking = (sessions: K3Session[]): { key: K3ItemKey; label: string; count: number }[] => {
  const total = emptyViolations();
  sessions.forEach((s) => {
    const v = k3SessionSummary(s).violations;
    K3_ITEMS.forEach((it) => (total[it.key] += v[it.key]));
  });
  return K3_ITEMS.map((it) => ({ key: it.key, label: it.label, count: total[it.key] }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);
};

export interface K3FindingRow {
  sessionId: string;
  tanggal: string;
  studentId: string;
  keparahan: K3Severity;
  uraian: string;
}

export const k3Findings = (sessions: K3Session[]): K3FindingRow[] => {
  const rows: K3FindingRow[] = [];
  sessions.forEach((s) =>
    s.entries.forEach((e) => {
      if (e.temuan.trim()) {
        rows.push({ sessionId: s.id, tanggal: s.tanggal, studentId: e.studentId, keparahan: (e.keparahan || 'Ringan') as K3Severity, uraian: e.temuan.trim() });
      }
    })
  );
  const weight = (k: K3Severity) => (k === 'Berat' ? 0 : k === 'Sedang' ? 1 : 2);
  return rows.sort((a, b) => b.tanggal.localeCompare(a.tanggal) || weight(a.keparahan) - weight(b.keparahan));
};
