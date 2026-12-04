/** Logika kurikulum: TP, ATP, perencanaan pembelajaran, dan migrasi format lama. */
import { isRichEmpty, richToPlain } from '../RichTextEditor';
import { APP_CONFIG } from '../config/appConfig';
import type { ATPItem, CPAnalysis, LearningObjective, LearningOutcome, TeachingModule, WorkspaceDatabase } from '../types';

// ---- Alur kurikulum: TP terpisah dari ATP ------------------------------------
export const tingkatNumber = (t: 'X' | 'XI' | 'XII'): number => (t === 'X' ? 10 : t === 'XI' ? 11 : 12);

export const inferTingkat = (kodeTp: string, fase: 'E' | 'F'): 'X' | 'XI' | 'XII' => {
  const m = /^TP\.(\d{2})\./i.exec(kodeTp || '');
  if (m && m[1] === '10') return 'X';
  if (m && m[1] === '11') return 'XI';
  if (m && m[1] === '12') return 'XII';
  return fase === 'E' ? 'X' : 'XI';
};

// ---- Perencanaan Pembelajaran Mendalam -----------------------------------------
export const DIMENSI_PROFIL = [
  'Keimanan dan Ketakwaan terhadap Tuhan YME',
  'Kewargaan',
  'Penalaran Kritis',
  'Kreativitas',
  'Kolaborasi',
  'Kemandirian',
  'Kesehatan',
  'Komunikasi',
];

export const PRINSIP_PM = ['Berkesadaran', 'Bermakna', 'Menggembirakan'];

export const SISTEM_PENJADWALAN = ['Blok', 'Reguler (Mingguan)'];

export const DEFAULT_BIDANG_KEAHLIAN = 'Teknologi Manufaktur dan Rekayasa';

export const faseOfTingkat = (t: 'X' | 'XI' | 'XII'): 'E' | 'F' => (t === 'X' ? 'E' : 'F');

export const semesterLabel = (s: 'Ganjil' | 'Genap'): string => (s === 'Ganjil' ? '1 (Satu)' : '2 (Dua)');

export const jamPelajaranText = (m: { jpPerPertemuan: number; menitPerJp: number; jumlahPertemuan: number }): string =>
  `${m.jpPerPertemuan} JP x ${m.menitPerJp} menit x ${m.jumlahPertemuan} pertemuan`;

export const alokasiRingkas = (m: { jpPerPertemuan: number; menitPerJp: number; jumlahPertemuan: number }): string =>
  `${m.jumlahPertemuan} Pertemuan (${m.jpPerPertemuan * m.jumlahPertemuan} JP x ${m.menitPerJp} Menit)`;

export const schoolShortName = (t: { namaSekolah?: string }): string =>
  !t.namaSekolah || t.namaSekolah === APP_CONFIG.schoolDefault.namaSekolah
    ? APP_CONFIG.schoolDefault.namaSekolahSingkat
    : t.namaSekolah;

export const hasText = (v?: string): boolean => !!v && !isRichEmpty(v);
 // juga menangani isi HTML dari editor teks berformat

// Butir WAJIB menurut kerangka (hlm. 38-39 panduan); butir lain bersifat opsional.
export const planChecklist = (m: TeachingModule): { key: string; label: string; ok: boolean }[] => [
  { key: 'dimensi', label: 'Dimensi profil lulusan', ok: (m.dimensiProfil || []).length > 0 },
  { key: 'tujuan', label: 'Tujuan pembelajaran', ok: hasText(m.tujuanPembelajaran) },
  { key: 'pedagogis', label: 'Praktik pedagogis', ok: hasText(m.praktikPedagogis) },
  {
    key: 'lingkungan',
    label: 'Lingkungan pembelajaran',
    ok: hasText(m.lingkunganBudaya) || hasText(m.lingkunganRuangFisik) || hasText(m.lingkunganRuangVirtual),
  },
  { key: 'memahami', label: 'Pengalaman belajar: Memahami', ok: hasText(m.memahamiKegiatan) },
  { key: 'mengaplikasi', label: 'Pengalaman belajar: Mengaplikasi', ok: hasText(m.mengaplikasiKegiatan) },
  { key: 'merefleksi', label: 'Pengalaman belajar: Merefleksi', ok: hasText(m.merefleksiKegiatan) },
  { key: 'asesmenAwal', label: 'Asesmen awal pembelajaran', ok: hasText(m.asesmenAwal) },
  { key: 'asesmenProses', label: 'Asesmen proses pembelajaran', ok: hasText(m.asesmenProses) },
  { key: 'asesmenAkhir', label: 'Asesmen akhir pembelajaran', ok: hasText(m.asesmenAkhir) },
];

export const cpTextForTp = (tp: LearningObjective | undefined, analyses: CPAnalysis[], cps: LearningOutcome[]): string => {
  if (!tp) return '';
  const cpIds = Array.from(new Set(analyses.filter((a) => tp.analysisIds.includes(a.id)).map((a) => a.cpId)));
  return cps
    .filter((c) => cpIds.includes(c.id))
    .map((c) => c.deskripsiCp)
    .join('\n');
};

export const parseAlokasi = (s: string): { jpPerPertemuan: number; menitPerJp: number; jumlahPertemuan: number } => {
  const str = String(s || '');
  const num = (re: RegExp): number => {
    const m = re.exec(str);
    const n = m ? parseInt(m[1], 10) : NaN;
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const pertemuan = num(/(\d+)\s*pertemuan/i) || 1;
  const totalJp = num(/(\d+)\s*JP/i);
  const menit = num(/(\d+)\s*menit/i) || 45;
  return {
    jumlahPertemuan: pertemuan,
    jpPerPertemuan: totalJp ? Math.max(1, Math.round(totalJp / pertemuan)) : 4,
    menitPerJp: menit,
  };
};

export const matchDimensi = (dim: string, part: string): boolean =>
  dim.startsWith('Keimanan') ? /keimanan|ketakwaan/i.test(part) : part.toLowerCase().includes(dim.toLowerCase());

// <<< KKTP-HELPERS

export const lowerFirst = (s: string): string => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

export const seqOfKode = (kode: string): number => {
  const m = /(\d+)\s*$/.exec(kode || '');
  return m ? parseInt(m[1], 10) : 0;
};

export const compareTp = (a: LearningObjective, b: LearningObjective): number =>
  tingkatNumber(a.tingkat) - tingkatNumber(b.tingkat) ||
  seqOfKode(a.kodeTp) - seqOfKode(b.kodeTp) ||
  (a.kodeTp || '').localeCompare(b.kodeTp || '');

// Kode TP otomatis mengikuti kelas dan urutan pada mata pelajaran yang sama: TP.11.1, TP.11.2, ...
export const nextKodeTp = (tps: LearningObjective[], subjectId: string, tingkat: 'X' | 'XI' | 'XII'): string => {
  const prefix = `TP.${tingkatNumber(tingkat)}.`;
  const used = tps
    .filter((t) => t.subjectId === subjectId && (t.kodeTp || '').startsWith(prefix))
    .map((t) => parseInt(t.kodeTp.slice(prefix.length), 10))
    .filter((n) => Number.isFinite(n));
  return `${prefix}${(used.length ? Math.max(...used) : 0) + 1}`;
};

// Draf rumusan TP dari baris analisis terpilih (kompetensi + lingkup materi). Selalu disunting guru.
export const buildTpDraft = (rows: CPAnalysis[]): string => {
  if (!rows.length) return '';
  const komp = rows
    .map((r) => lowerFirst(richToPlain(r.kompetensi || '', { oneLine: true })).replace(/[.\s]+$/, ''))
    .filter(Boolean)
    .join(' serta ');
  const materi = Array.from(new Set(rows.map((r) => richToPlain(r.lingkupMateri || '', { oneLine: true })).filter(Boolean))).join('; ');
  return `Peserta didik mampu ${komp}${materi ? ` pada materi ${materi}` : ''}.`;
};

// Menyelaraskan salinan data TP di ATP dengan TP sumbernya
export const syncAtpWithTp = (atp: ATPItem, tp: LearningObjective, analyses: CPAnalysis[]): ATPItem => {
  const src = analyses.filter((a) => tp.analysisIds.includes(a.id));
  return {
    ...atp,
    subjectId: tp.subjectId,
    fase: tp.fase,
    tingkat: tp.tingkat,
    elemen: tp.elemen,
    kodeTp: tp.kodeTp,
    tujuanPembelajaran: tp.rumusan,
    analysisId: src[0]?.id || '',
    kompetensi: src.length ? src.map((a) => richToPlain(a.kompetensi, { oneLine: true })).join('; ') : atp.kompetensi,
    lingkupMateri: src.length
      ? Array.from(new Set(src.map((a) => richToPlain(a.lingkupMateri, { oneLine: true })))).join('; ')
      : atp.lingkupMateri,
  };
};

// Hanya ATP yang tertaut ke TP terdampak (onlyTpIds) yang diselaraskan; ATP lain tidak disentuh.
export const resyncAtps = (d: WorkspaceDatabase, onlyTpIds: string[]): WorkspaceDatabase => ({
  ...d,
  atps: d.atps.map((atp) => {
    if (!atp.tpId || !onlyTpIds.includes(atp.tpId)) return atp;
    const tp = d.tps.find((x) => x.id === atp.tpId);
    return tp ? syncAtpWithTp(atp, tp, d.cpAnalyses) : atp;
  }),
});
