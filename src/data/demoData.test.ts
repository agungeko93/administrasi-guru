import { describe, expect, it } from 'vitest';
import { validateBackup } from '../utils/workspace';
import { createDemoDatabase } from './demoData';

describe('integritas data demo', () => {
  const db = createDemoDatabase();

  it('lolos validasi backup tanpa kesalahan maupun peringatan', () => {
    const r = validateBackup(JSON.parse(JSON.stringify(db)));
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });

  it('semua relasi merujuk data yang ada', () => {
    const ids = (arr: { id: string }[]) => new Set(arr.map((x) => x.id));
    const cls = ids(db.classes), subj = ids(db.subjects), std = ids(db.students), asm = ids(db.assessments), atp = ids(db.atps), tps = ids(db.tps), an = ids(db.cpAnalyses);
    db.students.forEach((s) => expect(cls.has(s.classId)).toBe(true));
    db.atps.forEach((a) => { expect(subj.has(a.subjectId)).toBe(true); expect(tps.has(a.tpId as string)).toBe(true); });
    db.tps.forEach((t) => t.analysisIds.forEach((x) => expect(an.has(x)).toBe(true)));
    db.assessments.forEach((a) => { expect(cls.has(a.classId)).toBe(true); expect(subj.has(a.subjectId)).toBe(true); expect(atp.has(a.atpId)).toBe(true); });
    db.grades.forEach((g) => { expect(std.has(g.studentId)).toBe(true); expect(asm.has(g.assessmentId)).toBe(true); });
    db.attendances.forEach((a) => { expect(std.has(a.studentId)).toBe(true); expect(cls.has(a.classId)).toBe(true); });
    db.followUps.forEach((f) => { expect(std.has(f.studentId)).toBe(true); expect(asm.has(f.assessmentId)).toBe(true); });
  });

  it('nilai demo berada pada rentang 0-100 dan ditandai sebagai data demo', () => {
    db.grades.forEach((g) => { expect(g.nilai).toBeGreaterThan(-1); expect(g.nilai).toBeLessThan(101); });
    expect(db.isDemoData).toBe(true);
  });
});
