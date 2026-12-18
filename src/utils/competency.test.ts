import { describe, expect, it } from 'vitest';
import type { ATPItem, Assessment, FollowUpRecord, GradeRecord, K3Session, LogbookEntry, Student, Subject } from '../types';
import { NO_ELEMENT_LABEL, buildCompetencyRecap, computeTrend, elementOfAssessment, weakComponentsOf } from './competency';
import type { CompetencyInput } from './competency';

const student = (id: string, over: Partial<Student> = {}): Student => ({
  id, nis: id, nisn: '', namaLengkap: `Siswa ${id}`, jenisKelamin: 'L', classId: 'c1', statusAktif: 'Aktif', keterangan: '', ...over,
});
const subject = { id: 's1', namaMapel: 'Perawatan Engine' } as Subject;
const atp = (id: string, elemen: string): ATPItem => ({ id, subjectId: 's1', elemen } as ATPItem);
const asm = (id: string, atpId: string, tanggal: string, over: Partial<Assessment> = {}): Assessment =>
  ({ id, judul: `Asesmen ${id}`, jenis: 'Praktik Bengkel', subjectId: 's1', classId: 'c1', atpId, tanggal, bobot: 30, skorMaks: 100, kktp: 78, ...over } as Assessment);
const grade = (assessmentId: string, studentId: string, nilai: number, detailRubrik?: Record<string, number>): GradeRecord =>
  ({ id: `${assessmentId}-${studentId}`, assessmentId, studentId, nilai, detailRubrik, catatan: '' });

const base = (over: Partial<CompetencyInput> = {}): CompetencyInput => ({
  classId: 'c1',
  month: 'ALL',
  students: [student('a'), student('b')],
  assessments: [asm('m1', 'atp1', '2026-08-10')],
  grades: [],
  atps: [atp('atp1', 'Engine')],
  subjects: [subject],
  k3Sessions: [],
  logbookEntries: [],
  followUps: [],
  defaultKktp: 75,
  ...over,
});

describe('elementOfAssessment', () => {
  it('mengambil elemen dari ATP yang dikaitkan', () => {
    const e = elementOfAssessment(asm('m1', 'atp1', '2026-08-10'), [atp('atp1', 'Engine')], [subject]);
    expect(e.elemen).toBe('Engine');
    expect(e.subjectName).toBe('Perawatan Engine');
  });
  it('asesmen tanpa ATP ditandai belum dikaitkan', () => {
    const e = elementOfAssessment(asm('m1', '', '2026-08-10'), [], [subject]);
    expect(e.elemen).toBe(NO_ELEMENT_LABEL);
  });
});

describe('computeTrend', () => {
  it('butuh minimal dua nilai', () => {
    expect(computeTrend([{ nilai: 70 }])).toBeNull();
  });
  it('naik, turun, tetap mengikuti selisih 5 poin', () => {
    expect(computeTrend([{ nilai: 70 }, { nilai: 80 }])).toBe('naik');
    expect(computeTrend([{ nilai: 80 }, { nilai: 70 }])).toBe('turun');
    expect(computeTrend([{ nilai: 78 }, { nilai: 80 }])).toBe('tetap');
  });
});

describe('weakComponentsOf', () => {
  it('menandai komponen dengan rata-rata tingkat di bawah 2 dan mengabaikan nilai tidak sah', () => {
    const weak = weakComponentsOf([
      { persiapanAlat: 4, alatUkur: 1, prosedurKerja: 9 },
      { persiapanAlat: 3, alatUkur: 2 },
    ]);
    expect(weak.map((w) => w.key)).toEqual(['alatUkur']);
    expect(weak[0].average).toBe(1.5);
  });
  it('komponen yang tidak pernah diisi tidak dianggap lemah', () => {
    expect(weakComponentsOf([{}])).toEqual([]);
  });
});

describe('buildCompetencyRecap: status elemen', () => {
  it('status mengikuti nilai terbaru terhadap KKTP asesmennya', () => {
    const r = buildCompetencyRecap(
      base({
        assessments: [asm('m1', 'atp1', '2026-08-10'), asm('m2', 'atp1', '2026-09-10')],
        grades: [grade('m1', 'a', 60), grade('m2', 'a', 80), grade('m1', 'b', 90), grade('m2', 'b', 70)],
      })
    );
    const a = r.students.find((s) => s.student.id === 'a')!;
    const b = r.students.find((s) => s.student.id === 'b')!;
    expect(a.elements[0].status).toBe('Tercapai');
    expect(a.elements[0].trend).toBe('naik');
    expect(b.elements[0].status).toBe('Belum tercapai');
    expect(b.elements[0].average).toBe(80);
  });
  it('peserta didik tanpa nilai berstatus Belum dinilai dan tidak dianggap nilai 0', () => {
    const r = buildCompetencyRecap(base({ grades: [grade('m1', 'a', 90)] }));
    const b = r.students.find((s) => s.student.id === 'b')!;
    expect(b.elements[0].status).toBe('Belum dinilai');
    expect(b.elements[0].rows).toEqual([]);
    expect(r.summary.notAssessed).toBe(1);
  });
  it('memakai KKTP bawaan bila asesmen tidak menyimpan KKTP', () => {
    const r = buildCompetencyRecap(base({ assessments: [asm('m1', 'atp1', '2026-08-10', { kktp: 0 })], grades: [grade('m1', 'a', 76)] }));
    expect(r.students[0].elements[0].latest?.kktp).toBe(75);
    expect(r.students[0].elements[0].status).toBe('Tercapai');
  });
  it('filter bulan hanya memuat asesmen pada bulan itu', () => {
    const r = buildCompetencyRecap(
      base({
        month: '2026-09',
        assessments: [asm('m1', 'atp1', '2026-08-10'), asm('m2', 'atp1', '2026-09-10')],
        grades: [grade('m1', 'a', 50), grade('m2', 'a', 90)],
      })
    );
    expect(r.students[0].elements[0].rows.map((x) => x.assessmentId)).toEqual(['m2']);
  });
  it('asesmen kelas lain tidak ikut', () => {
    const r = buildCompetencyRecap(base({ assessments: [asm('m1', 'atp1', '2026-08-10', { classId: 'c2' })], grades: [grade('m1', 'a', 90)] }));
    expect(r.elements).toEqual([]);
  });
});

describe('buildCompetencyRecap: rekomendasi', () => {
  it('elemen belum tercapai menghasilkan rekomendasi remedial dengan komponen rubrik lemah', () => {
    const r = buildCompetencyRecap(base({ grades: [grade('m1', 'a', 60, { alatUkur: 1, persiapanAlat: 4 })] }));
    const a = r.students.find((s) => s.student.id === 'a')!;
    const rem = a.recommendations.find((x) => x.kind === 'Remedial')!;
    expect(rem.priority).toBe(1);
    expect(rem.text).toContain('penggunaan alat ukur');
    expect(a.needsAttention).toBe(true);
    expect(r.summary.needRemedial).toBe(1);
  });
  it('remedial yang sudah tercatat tidak mengubah status, hanya catatan pada rekomendasi', () => {
    const fu: FollowUpRecord = { id: 'f1', studentId: 'a', assessmentId: 'm1', atpId: 'atp1', jenis: 'Remedial', nilaiAwal: 60, program: 'x', tanggalPelaksanaan: '2026-08-20', nilaiAkhir: 82, catatan: '' };
    const r = buildCompetencyRecap(base({ grades: [grade('m1', 'a', 60)], followUps: [fu] }));
    const a = r.students.find((s) => s.student.id === 'a')!;
    expect(a.elements[0].status).toBe('Belum tercapai');
    expect(a.elements[0].remedials[0].nilaiAkhir).toBe(82);
    expect(a.recommendations[0].text).toContain('nilai akhir 82');
  });
  it('elemen tercapai dengan komponen lemah hanya mendapat saran latihan berprioritas rendah', () => {
    const r = buildCompetencyRecap(base({ grades: [grade('m1', 'a', 85, { kerapianArea: 1 })] }));
    const a = r.students.find((s) => s.student.id === 'a')!;
    expect(a.recommendations.some((x) => x.kind === 'Latihan' && x.priority === 3)).toBe(true);
    expect(a.needsAttention).toBe(false);
  });
  it('peserta didik tanpa data apa pun diberi catatan data kosong', () => {
    const r = buildCompetencyRecap(base({ assessments: [], atps: [] }));
    expect(r.students[0].recommendations[0].kind).toBe('Data');
  });
});

describe('buildCompetencyRecap: K3 dan logbook', () => {
  const k3: K3Session = {
    id: 'k1', tanggal: '2026-08-10', classId: 'c1', jobsheetId: '', assessmentId: '', catatan: '', updatedAt: '',
    entries: [
      { studentId: 'a', items: { wearpack: 'tidak', sepatu: 'tidak', apd: 'sesuai', areaKerja: 'sesuai' }, temuan: 'Tanpa sarung tangan saat membongkar', keparahan: 'Berat' },
      { studentId: 'b', items: { wearpack: 'sesuai', sepatu: 'sesuai' }, temuan: '', keparahan: '' },
    ],
  };
  const lb = (id: string, hasil: LogbookEntry['hasil']): LogbookEntry => ({
    id, tanggal: '2026-08-11', classId: 'c1', jenis: 'Individu', namaKelompok: '', studentIds: ['a'], jobsheetId: '', materi: '',
    pekerjaan: 'x', durasiMenit: 90, hasil, catatanGuru: '', fotoLinks: [], updatedAt: '2026-08-11T01:00:00.000Z',
  });

  it('temuan K3 Berat dan kepatuhan rendah menjadi rekomendasi', () => {
    const r = buildCompetencyRecap(base({ k3Sessions: [k3] }));
    const a = r.students.find((s) => s.student.id === 'a')!;
    expect(a.k3.percent).toBe(50);
    expect(a.recommendations.filter((x) => x.kind === 'K3').length).toBe(2);
    expect(a.needsAttention).toBe(true);
    expect(r.summary.k3Attention).toBe(1);
  });
  it('kepatuhan penuh tanpa temuan tidak menimbulkan rekomendasi K3', () => {
    const r = buildCompetencyRecap(base({ k3Sessions: [k3] }));
    const b = r.students.find((s) => s.student.id === 'b')!;
    expect(b.k3.percent).toBe(100);
    expect(b.recommendations.some((x) => x.kind === 'K3')).toBe(false);
  });
  it('logbook belum selesai dan perlu perbaikan masuk rekomendasi', () => {
    const r = buildCompetencyRecap(base({ logbookEntries: [lb('l1', 'Belum selesai'), lb('l2', 'Selesai perlu perbaikan')] }));
    const a = r.students.find((s) => s.student.id === 'a')!;
    expect(a.logbook.entries).toBe(2);
    expect(a.recommendations.filter((x) => x.kind === 'Logbook').map((x) => x.priority)).toEqual([2, 3]);
  });
  it('peserta didik nonaktif tetap tampil bila punya data pada periode itu', () => {
    const r = buildCompetencyRecap(base({ students: [student('a', { statusAktif: 'Nonaktif' }), student('b', { statusAktif: 'Nonaktif' })], grades: [grade('m1', 'a', 90)] }));
    expect(r.students.map((s) => s.student.id)).toEqual(['a']);
  });
});

describe('buildCompetencyRecap: ringkasan kelas', () => {
  it('menghitung ketuntasan per elemen dan ringkasan kelas', () => {
    const r = buildCompetencyRecap(
      base({ students: [student('a'), student('b'), student('c')], grades: [grade('m1', 'a', 90), grade('m1', 'b', 50)] })
    );
    expect(r.elementStats[0]).toMatchObject({ graded: 2, achieved: 1, percent: 50 });
    expect(r.summary).toMatchObject({ students: 3, gradedStudents: 2, allAchieved: 1, needRemedial: 1, notAssessed: 1 });
  });
});
