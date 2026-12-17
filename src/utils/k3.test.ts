import { describe, expect, it } from 'vitest';
import type { K3Session } from '../types';
import {
  buildK3Session, cleanK3Items, filterK3Sessions, findK3Session, k3Compliance, k3Findings, k3ItemRanking, k3Level,
  k3SessionSummary, k3StudentSummary, K3_ITEMS, normalizeK3Sessions, upsertK3Session,
} from './k3';

const session = (over: Partial<K3Session> = {}): K3Session => ({
  id: 's1', tanggal: '2026-08-10', classId: 'c1', jobsheetId: '', assessmentId: '', catatan: '', entries: [], updatedAt: '', ...over,
});

describe('cleanK3Items dan k3Compliance', () => {
  it('membuang butir tak dikenal dan status tidak sah', () => {
    expect(cleanK3Items({ wearpack: 'sesuai', sepatu: 'salah', asing: 'sesuai', apd: 'na' })).toEqual({ wearpack: 'sesuai', apd: 'na' });
    expect(cleanK3Items(null)).toEqual({});
    expect(cleanK3Items([])).toEqual({});
  });

  it('N/A tidak masuk penyebut; belum ada butir dihitung = null', () => {
    expect(k3Compliance({}).percent).toBeNull();
    expect(k3Compliance({ wearpack: 'na', sepatu: 'na' }).percent).toBeNull();
    const c = k3Compliance({ wearpack: 'sesuai', sepatu: 'sesuai', apd: 'tidak', areaKerja: 'na' });
    expect(c).toMatchObject({ sesuai: 2, tidak: 1, na: 1, assessed: 3, filled: 4, total: K3_ITEMS.length, percent: 67 });
  });

  it('semua sesuai = 100 dan semua tidak sesuai = 0', () => {
    const all = Object.fromEntries(K3_ITEMS.map((i) => [i.key, 'sesuai'])) as any;
    expect(k3Compliance(all).percent).toBe(100);
    const none = Object.fromEntries(K3_ITEMS.map((i) => [i.key, 'tidak'])) as any;
    expect(k3Compliance(none).percent).toBe(0);
  });
});

describe('k3Level', () => {
  it('memakai ambang 90 dan 75', () => {
    expect(k3Level(null)).toBe('Belum dinilai');
    expect(k3Level(100)).toBe('Baik');
    expect(k3Level(90)).toBe('Baik');
    expect(k3Level(89)).toBe('Cukup');
    expect(k3Level(75)).toBe('Cukup');
    expect(k3Level(74)).toBe('Perlu pembinaan');
    expect(k3Level(0)).toBe('Perlu pembinaan');
  });
});

describe('buildK3Session', () => {
  const base = {
    classId: 'c1', tanggal: '2026-08-10', jobsheetId: 'js1', assessmentId: '', catatan: '  exhaust rusak  ',
    students: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    itemsByStudent: { a: { wearpack: 'sesuai' as const, sepatu: 'tidak' as const }, b: {}, c: {} },
    temuanByStudent: { a: '  tidak pakai sepatu  ', b: '', c: 'catatan saja' },
    keparahanByStudent: { a: 'Sedang' as const, b: 'Berat' as const, c: '' as const },
    newId: () => 'baru', nowISO: '2026-08-10T01:00:00.000Z',
  };

  it('peserta didik tanpa isian tidak disimpan; temuan tanpa tingkat menjadi Ringan', () => {
    const s = buildK3Session(base);
    expect(s.id).toBe('baru');
    expect(s.catatan).toBe('exhaust rusak');
    expect(s.entries.map((e) => e.studentId)).toEqual(['a', 'c']);
    expect(s.entries[0]).toMatchObject({ temuan: 'tidak pakai sepatu', keparahan: 'Sedang' });
    expect(s.entries[1]).toMatchObject({ items: {}, temuan: 'catatan saja', keparahan: 'Ringan' });
  });

  it('tingkat dikosongkan bila tidak ada temuan', () => {
    const s = buildK3Session({ ...base, temuanByStudent: { a: '', b: '', c: '' } });
    expect(s.entries).toHaveLength(1);
    expect(s.entries[0].keparahan).toBe('');
  });

  it('memakai id sesi lama dan mempertahankan penilaian peserta didik yang tidak ditampilkan', () => {
    const existing = session({
      id: 'lama',
      entries: [
        { studentId: 'nonaktif', items: { wearpack: 'tidak' }, temuan: 'x', keparahan: 'Berat' },
        { studentId: 'a', items: { wearpack: 'tidak' }, temuan: '', keparahan: '' },
      ],
    });
    const s = buildK3Session({ ...base, existing });
    expect(s.id).toBe('lama');
    expect(s.entries.find((e) => e.studentId === 'nonaktif')).toBeDefined();
    // isian a diganti isian form, bukan digandakan
    expect(s.entries.filter((e) => e.studentId === 'a')).toHaveLength(1);
    expect(s.entries.find((e) => e.studentId === 'a')?.items.sepatu).toBe('tidak');
  });

  it('mengosongkan semua butir seorang peserta didik menghapus entrinya', () => {
    const existing = session({ entries: [{ studentId: 'a', items: { wearpack: 'tidak' }, temuan: '', keparahan: '' }] });
    const s = buildK3Session({ ...base, existing, itemsByStudent: {}, temuanByStudent: {}, keparahanByStudent: {} });
    expect(s.entries).toHaveLength(0);
  });
});

describe('upsertK3Session dan findK3Session', () => {
  it('satu sesi per kelas dan tanggal', () => {
    const a = session({ id: 'a' });
    const b = session({ id: 'b', tanggal: '2026-08-11' });
    const c = session({ id: 'c', classId: 'c2' });
    const baru = session({ id: 'z' }); // kelas dan tanggal sama dengan a
    const out = upsertK3Session([a, b, c], baru);
    expect(out.map((x) => x.id).sort()).toEqual(['b', 'c', 'z']);
    expect(findK3Session(out, 'c1', '2026-08-10')?.id).toBe('z');
    expect(findK3Session(out, 'c1', '2030-01-01')).toBeUndefined();
  });

  it('menyimpan ulang sesi yang sama tidak menggandakan', () => {
    const a = session({ id: 'a', catatan: 'lama' });
    const out = upsertK3Session([a], { ...a, catatan: 'baru' });
    expect(out).toHaveLength(1);
    expect(out[0].catatan).toBe('baru');
  });
});

describe('normalizeK3Sessions', () => {
  it('membersihkan data rusak tanpa membuang yang sah', () => {
    const out = normalizeK3Sessions([
      null, 5, [], { tanggal: 'tanpa id' },
      { id: 'ok', tanggal: '2026-08-10', classId: 'c1', entries: [
        { studentId: 'a', items: { wearpack: 'sesuai', x: 'sesuai' }, temuan: 'ada', keparahan: 'Berat' },
        { studentId: 'a', items: { wearpack: 'tidak' }, temuan: '', keparahan: 'Berat' },
        { items: {} }, 'bukan objek',
      ] },
      { id: 'tanpa-entries' },
    ]);
    expect(out.map((s) => s.id)).toEqual(['ok', 'tanpa-entries']);
    expect(out[0].entries).toHaveLength(1); // a ganda: yang terakhir dipakai
    expect(out[0].entries[0]).toEqual({ studentId: 'a', items: { wearpack: 'tidak' }, temuan: '', keparahan: '' });
    expect(out[1]).toMatchObject({ entries: [], jobsheetId: '', classId: '' });
    expect(normalizeK3Sessions('bukan daftar')).toEqual([]);
  });

  it('idempoten', () => {
    const once = normalizeK3Sessions([session({ entries: [{ studentId: 'a', items: { apd: 'na' }, temuan: 't', keparahan: 'Sedang' }] })]);
    expect(normalizeK3Sessions(once)).toEqual(once);
  });
});

describe('rekapitulasi', () => {
  const s1 = session({
    id: 's1', tanggal: '2026-08-10',
    entries: [
      { studentId: 'a', items: { wearpack: 'sesuai', sepatu: 'tidak', apd: 'tidak' }, temuan: 'tanpa sepatu', keparahan: 'Berat' },
      { studentId: 'b', items: { wearpack: 'sesuai', sepatu: 'sesuai' }, temuan: '', keparahan: '' },
    ],
  });
  const s2 = session({
    id: 's2', tanggal: '2026-09-02',
    entries: [{ studentId: 'a', items: { wearpack: 'sesuai', sepatu: 'sesuai', apd: 'sesuai', limbah: 'tidak' }, temuan: 'oli tumpah', keparahan: 'Ringan' }],
  });
  const s3 = session({ id: 's3', classId: 'c2', entries: [{ studentId: 'z', items: { wearpack: 'tidak' }, temuan: '', keparahan: '' }] });

  it('k3SessionSummary: rata-rata per peserta didik, pelanggaran per butir, temuan', () => {
    const sum = k3SessionSummary(s1);
    expect(sum.studentsAssessed).toBe(2);
    expect(sum.averagePercent).toBe(Math.round((33 + 100) / 2)); // a = 1/3 = 33, b = 100
    expect(sum.violations.sepatu).toBe(1);
    expect(sum.violations.apd).toBe(1);
    expect(sum.violations.wearpack).toBe(0);
    expect(sum.findings).toBe(1);
    expect(sum.heavyFindings).toBe(1);
  });

  it('k3StudentSummary menggabungkan semua butir lintas sesi (bukan rata-rata persen per sesi)', () => {
    const a = k3StudentSummary([s1, s2], 'a');
    expect(a).toMatchObject({ sessions: 2, sesuai: 4, tidak: 3, findings: 2, heavyFindings: 1 });
    expect(a.percent).toBe(Math.round((4 / 7) * 100));
    expect(k3StudentSummary([s1, s2], 'tidak-ada')).toMatchObject({ sessions: 0, percent: null, findings: 0 });
  });

  it('k3ItemRanking hanya memuat butir yang pernah tidak sesuai, terbanyak dulu', () => {
    const r = k3ItemRanking([s1, s2]);
    expect(r.every((x) => x.count > 0)).toBe(true);
    expect(r.map((x) => x.key).sort()).toEqual(['apd', 'limbah', 'sepatu']);
    expect(k3ItemRanking([])).toEqual([]);
    const twice = k3ItemRanking([s1, s1]);
    expect(twice[0].count).toBe(2);
  });

  it('k3Findings urut tanggal terbaru, lalu tingkat terberat', () => {
    const f = k3Findings([s1, s2]);
    expect(f.map((x) => x.tanggal)).toEqual(['2026-09-02', '2026-08-10']);
    expect(f[1]).toMatchObject({ studentId: 'a', keparahan: 'Berat', uraian: 'tanpa sepatu' });
  });

  it('filterK3Sessions menyaring kelas dan bulan, terbaru dulu', () => {
    const all = [s1, s2, s3];
    expect(filterK3Sessions(all, 'c1', 'ALL').map((s) => s.id)).toEqual(['s2', 's1']);
    expect(filterK3Sessions(all, 'c1', '2026-08').map((s) => s.id)).toEqual(['s1']);
    expect(filterK3Sessions(all, 'c2', 'ALL').map((s) => s.id)).toEqual(['s3']);
    expect(filterK3Sessions(all, 'c1', '2025-01')).toEqual([]);
  });
});
