import { describe, expect, it } from 'vitest';
import { createDemoDatabase } from '../data/demoData';
import {
  buildTpDraft, compareTp, cpTextForTp, faseOfTingkat, hasText, inferTingkat, jamPelajaranText,
  alokasiRingkas, nextKodeTp, parseAlokasi, planChecklist, resyncAtps, semesterLabel,
} from './curriculum';
import type { CPAnalysis, LearningObjective } from '../types';

const tp = (over: Partial<LearningObjective>): LearningObjective => ({
  id: 'x', subjectId: 's', fase: 'F', tingkat: 'XI', elemen: 'e', analysisIds: [], kodeTp: 'TP.11.1', rumusan: 'r', konteks: '', keterangan: '', ...over,
});

describe('kode dan urutan TP', () => {
  it('nextKodeTp melanjutkan nomor tertinggi pada mata pelajaran dan tingkat yang sama', () => {
    const tps = [tp({ kodeTp: 'TP.11.1' }), tp({ kodeTp: 'TP.11.3' }), tp({ subjectId: 't', kodeTp: 'TP.11.9' })];
    expect(nextKodeTp(tps, 's', 'XI')).toBe('TP.11.4');
    expect(nextKodeTp(tps, 's', 'X')).toBe('TP.10.1');
    expect(nextKodeTp([], 's', 'XII')).toBe('TP.12.1');
  });

  it('compareTp mengurutkan menurut tingkat lalu nomor urut', () => {
    const a = tp({ id: 'a', tingkat: 'XI', kodeTp: 'TP.11.2' });
    const b = tp({ id: 'b', tingkat: 'X', kodeTp: 'TP.10.1' });
    const c = tp({ id: 'c', tingkat: 'XI', kodeTp: 'TP.11.1' });
    expect([a, b, c].sort(compareTp).map((x) => x.id)).toEqual(['b', 'c', 'a']);
  });

  it('inferTingkat membaca kode TP, atau menebak dari fase bila kode tidak baku', () => {
    expect(inferTingkat('TP.12.3', 'F')).toBe('XII');
    expect(inferTingkat('TP.10.1', 'E')).toBe('X');
    expect(inferTingkat('apa-saja', 'E')).toBe('X');
    expect(inferTingkat('apa-saja', 'F')).toBe('XI');
  });

  it('faseOfTingkat dan semesterLabel', () => {
    expect(faseOfTingkat('X')).toBe('E');
    expect(faseOfTingkat('XI')).toBe('F');
    expect(faseOfTingkat('XII')).toBe('F');
    expect(semesterLabel('Ganjil')).toBe('1 (Satu)');
    expect(semesterLabel('Genap')).toBe('2 (Dua)');
  });
});

describe('buildTpDraft', () => {
  it('menyusun draf dari kompetensi dan lingkup materi', () => {
    const row = { kompetensi: 'Mendiagnosis gangguan.', lingkupMateri: 'Celah katup' } as CPAnalysis;
    expect(buildTpDraft([row])).toBe('Peserta didik mampu mendiagnosis gangguan pada materi Celah katup.');
  });
  it('kosong bila tidak ada baris', () => {
    expect(buildTpDraft([])).toBe('');
  });
});

describe('resyncAtps', () => {
  it('hanya menyelaraskan ATP yang tertaut ke TP terdampak', () => {
    const db = createDemoDatabase();
    const tp1 = db.tps[0];
    const changed = { ...db, tps: db.tps.map((t) => (t.id === tp1.id ? { ...t, rumusan: 'Rumusan baru yang diperbarui.' } : t)) };
    const out = resyncAtps(changed, [tp1.id]);
    const atpOfTp1 = out.atps.find((a) => a.tpId === tp1.id);
    expect(atpOfTp1?.tujuanPembelajaran).toBe('Rumusan baru yang diperbarui.');
    const untouchedBefore = db.atps.find((a) => a.tpId !== tp1.id);
    const untouchedAfter = out.atps.find((a) => a.id === untouchedBefore?.id);
    expect(untouchedAfter).toBe(untouchedBefore); // objek yang sama: tidak disentuh
  });
});

describe('perencanaan pembelajaran', () => {
  it('parseAlokasi membaca teks alokasi format lama', () => {
    expect(parseAlokasi('3 Pertemuan (18 JP x 45 Menit)')).toEqual({ jumlahPertemuan: 3, jpPerPertemuan: 6, menitPerJp: 45 });
    expect(parseAlokasi('')).toEqual({ jumlahPertemuan: 1, jpPerPertemuan: 4, menitPerJp: 45 });
  });

  it('teks ringkas jam pelajaran', () => {
    const m = { jpPerPertemuan: 4, menitPerJp: 45, jumlahPertemuan: 2 };
    expect(jamPelajaranText(m)).toBe('4 JP x 45 menit x 2 pertemuan');
    expect(alokasiRingkas(m)).toBe('2 Pertemuan (8 JP x 45 Menit)');
  });

  it('hasText mengabaikan isi kosong editor', () => {
    expect(hasText('<p><br></p>')).toBe(false);
    expect(hasText('  ')).toBe(false);
    expect(hasText(undefined)).toBe(false);
    expect(hasText('a')).toBe(true);
  });

  it('planChecklist: modul demo lengkap, dan butir yang dikosongkan terdeteksi', () => {
    const m = createDemoDatabase().modules[0];
    expect(planChecklist(m).every((c) => c.ok)).toBe(true);
    const kurang = planChecklist({ ...m, praktikPedagogis: '', dimensiProfil: [] }).filter((c) => !c.ok).map((c) => c.key);
    expect(kurang).toEqual(['dimensi', 'pedagogis']);
  });

  it('cpTextForTp mengambil teks CP dari analisis yang menjadi dasar TP', () => {
    const db = createDemoDatabase();
    const text = cpTextForTp(db.tps[0], db.cpAnalyses, db.cps);
    expect(text).toContain('mendiagnosis gangguan atau kerusakan pada engine');
    expect(cpTextForTp(undefined, db.cpAnalyses, db.cps)).toBe('');
  });
});
