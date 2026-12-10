import { describe, expect, it } from 'vitest';
import {
  buildRubricGrades, cleanLevels, DEFAULT_RUBRIC_WEIGHTS, RUBRIC_COMPONENTS, rubricScore, rubricWeightTotal,
  validateRubricWeights,
} from './rubric';
import type { Assessment, GradeRecord, Student } from '../types';

const levels = (n: number) => Object.fromEntries(RUBRIC_COMPONENTS.map((c) => [c.key, n])) as Record<string, number>;
const asm = (over: Partial<Assessment> = {}): Assessment =>
  ({ id: 'a1', judul: 'Uji', jenis: 'Praktik Bengkel', subjectId: 's', classId: 'c', atpId: '', tanggal: '2026-12-01', bobot: 30, skorMaks: 100, kktp: 75, rubrikTsm: { ...DEFAULT_RUBRIC_WEIGHTS }, ...over }) as Assessment;
const st = (id: string): Student => ({ id, nis: id, nisn: '', namaLengkap: `Siswa ${id}`, jenisKelamin: 'L', classId: 'c', statusAktif: 'Aktif', keterangan: '' });
const grade = (over: Partial<GradeRecord>): GradeRecord => ({ id: 'g', assessmentId: 'a1', studentId: 's1', nilai: 0, catatan: '', ...over });

describe('bobot rubrik', () => {
  it('bobot bawaan berjumlah 100 dan valid', () => {
    expect(rubricWeightTotal(DEFAULT_RUBRIC_WEIGHTS)).toBe(100);
    expect(validateRubricWeights(DEFAULT_RUBRIC_WEIGHTS)).toBe('');
    expect(RUBRIC_COMPONENTS).toHaveLength(8);
  });

  it('menolak total bukan 100, bobot negatif, desimal, dan kosong', () => {
    expect(validateRubricWeights({ ...DEFAULT_RUBRIC_WEIGHTS, pelaporan: 10 })).toContain('Total bobot harus 100 (sekarang 105)');
    expect(validateRubricWeights({ ...DEFAULT_RUBRIC_WEIGHTS, pelaporan: -5 })).toContain('Pelaporan hasil kerja');
    expect(validateRubricWeights({ ...DEFAULT_RUBRIC_WEIGHTS, penerapanK3: 15.5 })).toContain('bilangan bulat');
    expect(validateRubricWeights({ ...DEFAULT_RUBRIC_WEIGHTS, penerapanK3: NaN })).toContain('Penerapan K3');
    expect(validateRubricWeights({ ...DEFAULT_RUBRIC_WEIGHTS, penerapanK3: 101 })).toContain('0-100');
  });
});

describe('rubricScore', () => {
  it('semua komponen tingkat 4 = 100, tingkat 2 = 50, tingkat 0 = 0', () => {
    expect(rubricScore(DEFAULT_RUBRIC_WEIGHTS, levels(4)).percent).toBe(100);
    expect(rubricScore(DEFAULT_RUBRIC_WEIGHTS, levels(2)).percent).toBe(50);
    expect(rubricScore(DEFAULT_RUBRIC_WEIGHTS, levels(0)).percent).toBe(0);
  });

  it('komponen kosong dihitung 0 dan ditandai belum lengkap', () => {
    const r = rubricScore(DEFAULT_RUBRIC_WEIGHTS, { penerapanK3: 4 }); // bobot K3 = 15
    expect(r.percent).toBe(15);
    expect(r.filled).toBe(1);
    expect(r.complete).toBe(false);
    expect(rubricScore(DEFAULT_RUBRIC_WEIGHTS, levels(3)).complete).toBe(true);
  });

  it('memperhitungkan bobot tiap komponen', () => {
    // K3 (15) tingkat 4 + hasil (20) tingkat 2 = 15 + 10 = 25
    expect(rubricScore(DEFAULT_RUBRIC_WEIGHTS, { penerapanK3: 4, hasilPekerjaan: 2 }).percent).toBe(25);
  });

  it('dinormalisasi bila total bobot bukan 100 dan aman bila semua bobot 0', () => {
    const dobel = Object.fromEntries(RUBRIC_COMPONENTS.map((c) => [c.key, DEFAULT_RUBRIC_WEIGHTS[c.key] * 2])) as typeof DEFAULT_RUBRIC_WEIGHTS;
    expect(rubricScore(dobel, levels(3)).percent).toBe(75);
    const nol = Object.fromEntries(RUBRIC_COMPONENTS.map((c) => [c.key, 0])) as typeof DEFAULT_RUBRIC_WEIGHTS;
    expect(rubricScore(nol, levels(4)).percent).toBe(0);
  });

  it('pembulatan ke bilangan bulat terdekat', () => {
    // 3/4 x 100 = 75 ; pelaporan (5) tingkat 3 saja = 3.75 -> 4
    expect(rubricScore(DEFAULT_RUBRIC_WEIGHTS, { pelaporan: 3 }).percent).toBe(4);
  });
});

describe('cleanLevels', () => {
  it('hanya menyimpan tingkat bilangan bulat 0-4 pada komponen yang dikenal', () => {
    expect(cleanLevels({ penerapanK3: 3, alatUkur: 9, hasilPekerjaan: 2.5, prosedurKerja: '3', lainnya: 4, persiapanAlat: 0 })).toEqual({
      penerapanK3: 3,
      persiapanAlat: 0,
    });
    expect(cleanLevels(undefined)).toEqual({});
  });
});

describe('buildRubricGrades', () => {
  let n = 0;
  const newId = () => `baru-${++n}`;

  it('peserta didik yang belum diisi dan belum punya nilai tidak dibuatkan nilai 0', () => {
    const out = buildRubricGrades(asm(), [st('s1')], [], {}, {}, newId);
    expect(out).toEqual([]);
  });

  it('peserta didik yang belum diisi tetap memegang nilai lamanya (tidak tertimpa)', () => {
    const prev = grade({ id: 'g-lama', studentId: 's1', nilai: 88, catatan: 'teliti' });
    const out = buildRubricGrades(asm(), [st('s1')], [prev], {}, {}, newId);
    expect(out).toEqual([prev]);
  });

  it('menghitung nilai dari rubrik, menyimpan rincian, dan mempertahankan id nilai lama', () => {
    const prev = grade({ id: 'g-lama', studentId: 's1', nilai: 60 });
    const out = buildRubricGrades(asm(), [st('s1'), st('s2')], [prev], { s1: levels(4), s2: { penerapanK3: 4 } }, { s1: 'Sangat rapi' }, newId);
    expect(out).toHaveLength(2);
    const a = out.find((g) => g.studentId === 's1') as GradeRecord;
    expect(a.id).toBe('g-lama');
    expect(a.nilai).toBe(100);
    expect(a.catatan).toBe('Sangat rapi');
    expect(a.detailRubrik).toEqual(levels(4));
    const b = out.find((g) => g.studentId === 's2') as GradeRecord;
    expect(b.id.startsWith('baru-')).toBe(true);
    expect(b.nilai).toBe(15);
  });

  it('nilai mengikuti skala skorMaks asesmen', () => {
    const out = buildRubricGrades(asm({ skorMaks: 50 }), [st('s1')], [], { s1: levels(4) }, {}, newId);
    expect(out[0].nilai).toBe(50);
  });

  it('catatan peserta didik yang belum diisi komponennya tetap bisa diperbarui', () => {
    const prev = grade({ id: 'g-lama', studentId: 's1', nilai: 70, catatan: 'lama' });
    const out = buildRubricGrades(asm(), [st('s1')], [prev], {}, { s1: 'baru' }, newId);
    expect(out[0].nilai).toBe(70);
    expect(out[0].catatan).toBe('baru');
  });

  it('nilai asesmen lain tidak ikut terbawa', () => {
    const lain = grade({ id: 'g-lain', assessmentId: 'a2', studentId: 's1', nilai: 99 });
    const out = buildRubricGrades(asm(), [st('s1')], [lain], { s1: levels(2) }, {}, newId);
    expect(out).toHaveLength(1);
    expect(out[0].nilai).toBe(50);
    expect(out[0].id.startsWith('baru-')).toBe(true);
  });
});
