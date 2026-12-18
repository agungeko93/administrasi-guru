/**
 * Rekap kompetensi peserta didik: menggabungkan nilai asesmen (termasuk rincian rubrik praktik), checklist K3,
 * logbook praktik, dan remedial/pengayaan. Semua hasil DIHITUNG dari data yang sudah ada (tidak ada koleksi baru,
 * tidak ada perubahan format database).
 *
 * Aturan bawaan (acuan aplikasi, bukan ketentuan resmi; ubah di sini bila kebijakan sekolah berbeda):
 *  - Elemen sebuah asesmen diambil dari ATP yang dikaitkan pada asesmen itu.
 *  - Status elemen mengikuti NILAI TERBARU pada elemen itu dibandingkan KKTP asesmen tersebut.
 *  - Komponen rubrik dianggap lemah bila rata-rata tingkatnya di bawah 2 (skala 0-4).
 *  - Tren naik/turun bila selisih nilai pertama dan terakhir minimal 5 poin.
 *  - Checklist K3 perlu pembinaan bila kepatuhan di bawah 75% (ambang dari utils/k3) atau ada temuan Berat.
 */
import type { ATPItem, Assessment, FollowUpRecord, GradeRecord, K3Session, LogbookEntry, Student, Subject } from '../types';
import { k3Level, k3StudentSummary } from './k3';
import type { K3StudentSummary } from './k3';
import { filterLogbook, logbookStudentSummary } from './logbook';
import type { LogbookStudentSummary } from './logbook';
import { RUBRIC_COMPONENTS, cleanLevels } from './rubric';
import type { RubricKey } from './rubric';

export const WEAK_COMPONENT_BELOW = 2;
export const TREND_MIN_DELTA = 5;
export const NO_ELEMENT_LABEL = 'Belum dikaitkan ke ATP';

export type ElementStatus = 'Belum dinilai' | 'Tercapai' | 'Belum tercapai';
export type Trend = 'naik' | 'turun' | 'tetap' | null;
export type RecommendationKind = 'Remedial' | 'Latihan' | 'K3' | 'Logbook' | 'Data';

export interface AssessmentRow {
  assessmentId: string;
  judul: string;
  jenis: string;
  tanggal: string;
  nilai: number;
  kktp: number;
  tuntas: boolean;
  hasRubric: boolean;
}

export interface WeakComponent {
  key: RubricKey;
  label: string;
  average: number; // rata-rata tingkat 0-4 (satu desimal)
}

export interface RemedialNote {
  followUpId: string;
  assessmentId: string;
  nilaiAkhir: number;
  tanggal: string;
}

export interface ElementRecap {
  key: string;
  subjectId: string;
  subjectName: string;
  elemen: string;
  rows: AssessmentRow[]; // urut tanggal naik
  latest: AssessmentRow | null;
  average: number | null;
  status: ElementStatus;
  trend: Trend;
  weakComponents: WeakComponent[];
  remedials: RemedialNote[];
}

export interface Recommendation {
  kind: RecommendationKind;
  priority: 1 | 2 | 3; // 1 = perlu tindakan segera
  text: string;
}

export interface StudentRecap {
  student: Student;
  elements: ElementRecap[];
  k3: K3StudentSummary & { level: ReturnType<typeof k3Level> };
  logbook: LogbookStudentSummary;
  recommendations: Recommendation[];
  needsAttention: boolean;
}

export interface ElementClassStat {
  key: string;
  subjectName: string;
  elemen: string;
  graded: number;
  achieved: number;
  percent: number | null;
}

export interface ClassSummary {
  students: number;
  gradedStudents: number;
  allAchieved: number; // sudah dinilai dan semua elemen yang dinilai tercapai
  needRemedial: number; // minimal satu elemen belum tercapai
  k3Attention: number;
  notAssessed: number; // belum punya nilai satu pun pada periode ini
}

export interface CompetencyInput {
  classId: string;
  month: string; // 'ALL' atau YYYY-MM
  students: Student[];
  assessments: Assessment[];
  grades: GradeRecord[];
  atps: ATPItem[];
  subjects: Subject[];
  k3Sessions: K3Session[];
  logbookEntries: LogbookEntry[];
  followUps: FollowUpRecord[];
  defaultKktp: number;
}

export interface CompetencyRecap {
  elements: { key: string; subjectId: string; subjectName: string; elemen: string }[];
  students: StudentRecap[];
  elementStats: ElementClassStat[];
  summary: ClassSummary;
}

export const elementKey = (subjectId: string, elemen: string): string => `${subjectId}::${elemen}`;

const round1 = (n: number): number => Math.round(n * 10) / 10;

const inPeriod = (tanggal: string, month: string): boolean => month === 'ALL' || (tanggal || '').startsWith(month);

/** Elemen sebuah asesmen: dari ATP yang dikaitkan; bila tidak ada, ditandai "Belum dikaitkan ke ATP" pada mata pelajarannya. */
export const elementOfAssessment = (
  a: Assessment,
  atps: ATPItem[],
  subjects: Subject[]
): { key: string; subjectId: string; subjectName: string; elemen: string } => {
  const atp = a.atpId ? atps.find((x) => x.id === a.atpId) : undefined;
  const subjectId = a.subjectId || atp?.subjectId || '';
  const subjectName = subjects.find((s) => s.id === subjectId)?.namaMapel || '(mata pelajaran tidak ditemukan)';
  const elemen = (atp?.elemen || '').trim() || NO_ELEMENT_LABEL;
  return { key: elementKey(subjectId, elemen), subjectId, subjectName, elemen };
};

export const computeTrend = (rows: Pick<AssessmentRow, 'nilai'>[]): Trend => {
  if (rows.length < 2) return null;
  const delta = rows[rows.length - 1].nilai - rows[0].nilai;
  if (delta >= TREND_MIN_DELTA) return 'naik';
  if (delta <= -TREND_MIN_DELTA) return 'turun';
  return 'tetap';
};

/** Rata-rata tingkat rubrik per komponen dari semua asesmen yang punya rincian rubrik; komponen lemah = rata-rata < 2. */
export const weakComponentsOf = (levelsList: Record<string, unknown>[]): WeakComponent[] => {
  const out: WeakComponent[] = [];
  RUBRIC_COMPONENTS.forEach((c) => {
    const values: number[] = [];
    levelsList.forEach((raw) => {
      const v = cleanLevels(raw)[c.key];
      if (v !== undefined) values.push(v);
    });
    if (!values.length) return;
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    if (avg < WEAK_COMPONENT_BELOW) out.push({ key: c.key, label: c.label, average: round1(avg) });
  });
  return out.sort((a, b) => a.average - b.average);
};

const sortRows = (a: AssessmentRow, b: AssessmentRow): number =>
  a.tanggal.localeCompare(b.tanggal) || a.assessmentId.localeCompare(b.assessmentId);

export const buildCompetencyRecap = (input: CompetencyInput): CompetencyRecap => {
  const { classId, month } = input;
  const classAssessments = input.assessments.filter((a) => a.classId === classId && inPeriod(a.tanggal, month));
  const assessmentById = new Map(classAssessments.map((a) => [a.id, a]));

  // Elemen yang muncul di kelas ini pada periode terpilih (urut mata pelajaran lalu nama elemen)
  const elementMap = new Map<string, { key: string; subjectId: string; subjectName: string; elemen: string }>();
  classAssessments.forEach((a) => {
    const e = elementOfAssessment(a, input.atps, input.subjects);
    if (!elementMap.has(e.key)) elementMap.set(e.key, e);
  });
  const elements = Array.from(elementMap.values()).sort(
    (a, b) => a.subjectName.localeCompare(b.subjectName) || a.elemen.localeCompare(b.elemen)
  );

  const periodK3 = input.k3Sessions.filter((s) => s.classId === classId && inPeriod(s.tanggal, month));
  const periodLogbook = filterLogbook(input.logbookEntries, classId, month);

  const gradedStudentIds = new Set(
    input.grades.filter((g) => assessmentById.has(g.assessmentId)).map((g) => g.studentId)
  );
  const dataStudentIds = new Set<string>(gradedStudentIds);
  periodK3.forEach((s) => s.entries.forEach((e) => dataStudentIds.add(e.studentId)));
  periodLogbook.forEach((e) => e.studentIds.forEach((id) => dataStudentIds.add(id)));

  const members = input.students
    .filter((s) => s.classId === classId && (s.statusAktif === 'Aktif' || dataStudentIds.has(s.id)))
    .sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap));

  const studentRecaps: StudentRecap[] = members.map((student) => {
    const elementRecaps: ElementRecap[] = elements.map((el) => {
      const rows: AssessmentRow[] = [];
      const levelsList: Record<string, unknown>[] = [];
      classAssessments.forEach((a) => {
        if (elementOfAssessment(a, input.atps, input.subjects).key !== el.key) return;
        const g = input.grades.find((x) => x.assessmentId === a.id && x.studentId === student.id);
        if (!g) return;
        const nilai = Number(g.nilai);
        if (!Number.isFinite(nilai)) return;
        const kktp = Number(a.kktp) || input.defaultKktp;
        const levels = cleanLevels(g.detailRubrik as Record<string, unknown> | undefined);
        const hasRubric = Object.keys(levels).length > 0;
        if (hasRubric) levelsList.push(levels as Record<string, unknown>);
        rows.push({ assessmentId: a.id, judul: a.judul, jenis: a.jenis, tanggal: a.tanggal, nilai, kktp, tuntas: nilai >= kktp, hasRubric });
      });
      rows.sort(sortRows);
      const latest = rows.length ? rows[rows.length - 1] : null;
      const average = rows.length ? Math.round(rows.reduce((s, r) => s + r.nilai, 0) / rows.length) : null;
      const rowIds = new Set(rows.map((r) => r.assessmentId));
      const remedials: RemedialNote[] = input.followUps
        .filter((f) => f.studentId === student.id && f.jenis === 'Remedial' && rowIds.has(f.assessmentId))
        .map((f) => ({ followUpId: f.id, assessmentId: f.assessmentId, nilaiAkhir: Number(f.nilaiAkhir), tanggal: f.tanggalPelaksanaan }));
      return {
        key: el.key,
        subjectId: el.subjectId,
        subjectName: el.subjectName,
        elemen: el.elemen,
        rows,
        latest,
        average,
        status: latest ? (latest.tuntas ? 'Tercapai' : 'Belum tercapai') : 'Belum dinilai',
        trend: computeTrend(rows),
        weakComponents: weakComponentsOf(levelsList),
        remedials,
      };
    });

    const k3Base = k3StudentSummary(periodK3, student.id);
    const k3 = { ...k3Base, level: k3Level(k3Base.percent) };
    const logbook = logbookStudentSummary(periodLogbook, student.id);

    const recommendations: Recommendation[] = [];
    elementRecaps.forEach((el) => {
      const weak = el.weakComponents.slice(0, 3).map((w) => w.label.toLowerCase());
      if (el.status === 'Belum tercapai' && el.latest) {
        let text = `Remedial elemen "${el.elemen}" (${el.subjectName}): nilai terakhir ${el.latest.nilai}, KKTP ${el.latest.kktp}.`;
        if (weak.length) text += ` Fokus latihan pada: ${weak.join('; ')}.`;
        if (el.remedials.length) {
          const last = el.remedials[el.remedials.length - 1];
          text += ` Remedial sudah tercatat (nilai akhir ${last.nilaiAkhir}); perbarui nilai asesmen bila hasilnya sudah resmi.`;
        }
        recommendations.push({ kind: 'Remedial', priority: 1, text });
      } else if (el.status === 'Tercapai' && weak.length) {
        recommendations.push({
          kind: 'Latihan',
          priority: 3,
          text: `Elemen "${el.elemen}" sudah tercapai, tetapi komponen rubrik masih lemah: ${weak.join('; ')}. Beri latihan penguatan.`,
        });
      }
    });
    if (k3.heavyFindings > 0) {
      recommendations.push({ kind: 'K3', priority: 1, text: `Ada ${k3.heavyFindings} temuan K3 kategori Berat. Tindak lanjuti sebelum praktik berikutnya.` });
    }
    if (k3.percent !== null && k3.percent < 75) {
      recommendations.push({ kind: 'K3', priority: 2, text: `Kepatuhan K3 ${k3.percent}% (${k3.level}). Lakukan pembinaan penggunaan APD dan prosedur kerja aman.` });
    }
    if (logbook.belum > 0) {
      recommendations.push({ kind: 'Logbook', priority: 2, text: `${logbook.belum} pekerjaan praktik belum selesai. Jadwalkan praktik ulang atau pendampingan.` });
    }
    if (logbook.perbaikan > 0) {
      recommendations.push({ kind: 'Logbook', priority: 3, text: `${logbook.perbaikan} pekerjaan praktik selesai tetapi perlu perbaikan. Berikan umpan balik pada hasil kerja.` });
    }
    const hasAnyGrade = elementRecaps.some((e) => e.rows.length > 0);
    if (!hasAnyGrade && k3.sessions === 0 && logbook.entries === 0) {
      recommendations.push({ kind: 'Data', priority: 2, text: 'Belum ada penilaian, checklist K3, maupun logbook pada periode ini.' });
    } else if (!hasAnyGrade && elements.length > 0) {
      recommendations.push({ kind: 'Data', priority: 2, text: 'Belum ada nilai asesmen pada periode ini sehingga status elemen belum dapat ditentukan.' });
    }
    recommendations.sort((a, b) => a.priority - b.priority);

    return {
      student,
      elements: elementRecaps,
      k3,
      logbook,
      recommendations,
      needsAttention: recommendations.some((r) => r.priority === 1),
    };
  });

  const elementStats: ElementClassStat[] = elements.map((el) => {
    let graded = 0;
    let achieved = 0;
    studentRecaps.forEach((s) => {
      const e = s.elements.find((x) => x.key === el.key);
      if (e && e.status !== 'Belum dinilai') {
        graded++;
        if (e.status === 'Tercapai') achieved++;
      }
    });
    return { key: el.key, subjectName: el.subjectName, elemen: el.elemen, graded, achieved, percent: graded ? Math.round((achieved / graded) * 100) : null };
  });

  const summary: ClassSummary = {
    students: studentRecaps.length,
    gradedStudents: studentRecaps.filter((s) => s.elements.some((e) => e.rows.length > 0)).length,
    allAchieved: studentRecaps.filter((s) => {
      const graded = s.elements.filter((e) => e.status !== 'Belum dinilai');
      return graded.length > 0 && graded.every((e) => e.status === 'Tercapai');
    }).length,
    needRemedial: studentRecaps.filter((s) => s.elements.some((e) => e.status === 'Belum tercapai')).length,
    k3Attention: studentRecaps.filter((s) => s.k3.heavyFindings > 0 || (s.k3.percent !== null && s.k3.percent < 75)).length,
    notAssessed: studentRecaps.filter((s) => !s.elements.some((e) => e.rows.length > 0)).length,
  };

  return { elements, students: studentRecaps, elementStats, summary };
};
