/** Rubrik penilaian praktik bengkel TSM: komponen, tingkat capaian, bobot, dan perhitungan nilai. */
import type { Assessment, GradeRecord, Student } from '../types';

export type RubricWeights = Assessment['rubrikTsm'];
export type RubricKey = keyof RubricWeights;
export type RubricLevels = Partial<Record<RubricKey, number>>;

export const MAX_LEVEL = 4;

// Delapan komponen mengikuti data rubrik yang sudah tersimpan pada asesmen (rubrikTsm).
export const RUBRIC_COMPONENTS: { key: RubricKey; label: string; short: string }[] = [
  { key: 'persiapanAlat', label: 'Persiapan alat dan bahan', short: 'Persiapan' },
  { key: 'penerapanK3', label: 'Penerapan K3 dan APD', short: 'K3/APD' },
  { key: 'prosedurKerja', label: 'Prosedur kerja (sesuai SOP/BPR)', short: 'Prosedur' },
  { key: 'alatUkur', label: 'Penggunaan alat ukur', short: 'Alat ukur' },
  { key: 'hasilPekerjaan', label: 'Ketepatan hasil kerja', short: 'Hasil' },
  { key: 'efisiensiWaktu', label: 'Efisiensi waktu', short: 'Waktu' },
  { key: 'kerapianArea', label: 'Kerapian area kerja (5R)', short: 'Kerapian' },
  { key: 'pelaporan', label: 'Pelaporan hasil kerja', short: 'Laporan' },
];

export const RUBRIC_LEVELS: { value: number; label: string }[] = [
  { value: 0, label: 'Tidak dilakukan' },
  { value: 1, label: 'Perlu bimbingan intensif' },
  { value: 2, label: 'Cukup, perlu bimbingan sebagian' },
  { value: 3, label: 'Baik, mandiri dengan kekeliruan kecil' },
  { value: 4, label: 'Sangat baik, mandiri dan sesuai standar' },
];

export const DEFAULT_RUBRIC_WEIGHTS: RubricWeights = {
  persiapanAlat: 10,
  penerapanK3: 15,
  prosedurKerja: 20,
  alatUkur: 15,
  hasilPekerjaan: 20,
  efisiensiWaktu: 10,
  kerapianArea: 5,
  pelaporan: 5,
};

export const rubricWeightTotal = (w: RubricWeights): number =>
  RUBRIC_COMPONENTS.reduce((sum, c) => sum + (Number(w[c.key]) || 0), 0);

/** Mengembalikan pesan kesalahan, atau '' bila bobot valid: bilangan bulat 0-100 dan total tepat 100. */
export const validateRubricWeights = (w: RubricWeights): string => {
  for (const c of RUBRIC_COMPONENTS) {
    const v = Number(w[c.key]);
    if (!Number.isInteger(v) || v < 0 || v > 100) return `Bobot "${c.label}" harus bilangan bulat 0-100.`;
  }
  const total = rubricWeightTotal(w);
  return total === 100 ? '' : `Total bobot harus 100 (sekarang ${total}).`;
};

/** Hanya tingkat bilangan bulat 0-4 pada komponen yang dikenal yang dipertahankan. */
export const cleanLevels = (raw?: Record<string, unknown>): RubricLevels => {
  const out: RubricLevels = {};
  if (!raw) return out;
  RUBRIC_COMPONENTS.forEach((c) => {
    const v = raw[c.key];
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_LEVEL) out[c.key] = v;
  });
  return out;
};

/**
 * Persentase nilai dari tingkat capaian: sum(bobot x tingkat / 4) dinormalisasi terhadap total bobot.
 * Komponen yang belum diisi dihitung 0 (ditandai lewat `filled` agar guru tahu penilaiannya belum lengkap).
 */
export const rubricScore = (
  weights: RubricWeights,
  levels: RubricLevels
): { percent: number; filled: number; total: number; complete: boolean } => {
  const clean = cleanLevels(levels as Record<string, unknown>);
  let earned = 0;
  let totalWeight = 0;
  let filled = 0;
  RUBRIC_COMPONENTS.forEach((c) => {
    const w = Math.max(0, Number(weights[c.key]) || 0);
    totalWeight += w;
    const lv = clean[c.key];
    if (lv !== undefined) filled++;
    earned += (w * (lv ?? 0)) / MAX_LEVEL;
  });
  const percent = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;
  return { percent, filled, total: RUBRIC_COMPONENTS.length, complete: filled === RUBRIC_COMPONENTS.length };
};

/**
 * Menyusun daftar nilai untuk satu asesmen dari isian rubrik.
 * - Peserta didik yang belum diisi komponen apa pun: nilai lamanya TIDAK diubah (dan tidak dibuatkan nilai 0).
 * - Yang sudah diisi: nilai dihitung dari rubrik (skala mengikuti skorMaks), rincian rubrik disimpan di detailRubrik.
 */
export const buildRubricGrades = (
  assessment: Assessment,
  students: Student[],
  existing: GradeRecord[],
  levelsByStudent: Record<string, RubricLevels>,
  notesByStudent: Record<string, string>,
  newId: () => string
): GradeRecord[] => {
  const skorMaks = assessment.skorMaks || 100;
  const out: GradeRecord[] = [];
  students.forEach((st) => {
    const prev = existing.find((g) => g.assessmentId === assessment.id && g.studentId === st.id);
    const levels = cleanLevels(levelsByStudent[st.id] as Record<string, unknown> | undefined);
    const note = notesByStudent[st.id];
    if (Object.keys(levels).length === 0) {
      if (prev) out.push(note !== undefined ? { ...prev, catatan: note } : prev);
      return;
    }
    const { percent } = rubricScore(assessment.rubrikTsm, levels);
    out.push({
      id: prev?.id || newId(),
      assessmentId: assessment.id,
      studentId: st.id,
      nilai: Math.min(skorMaks, Math.max(0, Math.round((percent / 100) * skorMaks))),
      detailRubrik: levels as Record<string, number>,
      catatan: note !== undefined ? note : prev?.catatan || '',
    });
  });
  return out;
};
