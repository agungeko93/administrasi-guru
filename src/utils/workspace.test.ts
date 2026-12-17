import { describe, expect, it } from 'vitest';
import { createDemoDatabase } from '../data/demoData';
import { createEmptyDatabase } from '../data/defaults';
import {
  cleanSpacesDeep, DATA_COLLECTIONS, hasUserData, migrateLearningObjectives, normalizeWorkspace,
  sameContent, upgradeModule, validateBackup,
} from './workspace';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

describe('normalizeWorkspace', () => {
  it('menolak data yang bukan database (bukan objek, tanpa profil guru)', () => {
    expect(normalizeWorkspace(null)).toBeNull();
    expect(normalizeWorkspace([])).toBeNull();
    expect(normalizeWorkspace({})).toBeNull();
    expect(normalizeWorkspace({ teacher: 'bukan objek' })).toBeNull();
  });

  it('melengkapi koleksi yang hilang dengan daftar kosong', () => {
    const db = normalizeWorkspace({ teacher: {} });
    expect(db).not.toBeNull();
    DATA_COLLECTIONS.forEach((k) => expect(Array.isArray((db as any)[k])).toBe(true));
    expect(db?.students).toHaveLength(0);
  });

  it('database demo tetap utuh setelah dinormalisasi', () => {
    const db = normalizeWorkspace(clone(createDemoDatabase()));
    expect(db?.students).toHaveLength(8);
    expect(db?.modules[0].schemaVersion).toBe(2);
  });
});

describe('hasUserData dan sameContent', () => {
  it('hasUserData membedakan database kosong dari berisi', () => {
    expect(hasUserData(createEmptyDatabase())).toBe(false);
    expect(hasUserData(createDemoDatabase())).toBe(true);
  });

  it('sameContent mengabaikan lastUpdated tetapi mendeteksi perubahan isi', () => {
    const a = createDemoDatabase();
    const b = { ...clone(a), lastUpdated: '2000-01-01T00:00:00.000Z' };
    expect(sameContent(a, b)).toBe(true);
    const c = clone(a);
    c.students[0].namaLengkap = 'Nama Lain';
    expect(sameContent(a, c)).toBe(false);
  });
});

describe('cleanSpacesDeep', () => {
  it('membersihkan nbsp pada semua tingkat tanpa mengubah tipe lain', () => {
    const out = cleanSpacesDeep({ a: 'x\u00a0y', b: ['p&nbsp;q', 5, null, true], c: { d: 'm\u202fn' } });
    expect(out).toEqual({ a: 'x y', b: ['p q', 5, null, true], c: { d: 'm n' } });
  });
});

describe('migrateLearningObjectives (data lama: ATP tanpa TP)', () => {
  const lama = () => ({
    tps: [],
    cpAnalyses: [],
    atps: [
      { id: 'atp-1', subjectId: 's1', analysisId: '', fase: 'F', elemen: 'E', kodeTp: 'TP.11.1', tujuanPembelajaran: 'Tujuan', keterangan: '' },
    ],
  });

  it('membuat TP dengan id yang diturunkan dari id ATP (sama di semua perangkat)', () => {
    const out = migrateLearningObjectives(lama());
    expect(out.tps).toHaveLength(1);
    expect(out.tps[0].id).toBe('tp-from-atp-1');
    expect(out.tps[0].tingkat).toBe('XI');
    expect(out.atps[0].tpId).toBe('tp-from-atp-1');
    expect(out.atps[0].tingkat).toBe('XI');
  });

  it('idempoten: dijalankan ulang tidak menambah TP', () => {
    const once = migrateLearningObjectives(lama());
    const twice = migrateLearningObjectives(once);
    expect(twice.tps).toHaveLength(1);
    expect(JSON.stringify(twice)).toBe(JSON.stringify(once));
  });
});

describe('upgradeModule (format Modul Ajar lama)', () => {
  it('memetakan ke kerangka baru dan menyimpan bagian tanpa padanan di catatan migrasi', () => {
    const d = { subjects: [], atps: [], tps: [], cpAnalyses: [], cps: [] };
    const lama = {
      id: 'm1', subjectId: 'x', alokasiWaktu: '3 Pertemuan (18 JP x 45 Menit)', fase: 'F',
      kegiatanInti: '1. Praktik', profilLulusan: 'Penalaran Kritis, Kreativitas, Hal Lain',
      kompetensiAwal: 'Sudah paham dasar', modelPembelajaran: 'PjBL', asesmenSumatif: 'Uji kinerja',
    };
    const m = upgradeModule(lama, d);
    expect(m.schemaVersion).toBe(2);
    expect(m.jumlahPertemuan).toBe(3);
    expect(m.jpPerPertemuan).toBe(6);
    expect(m.dimensiProfil).toContain('Penalaran Kritis');
    expect(m.dimensiProfil).toContain('Kreativitas');
    expect(m.catatanMigrasi).toContain('KEGIATAN INTI');
    expect(m.catatanMigrasi).toContain('PROFIL LULUSAN LAMA');
    expect(m.idPesertaDidik).toBe('Sudah paham dasar');
    expect(m.praktikPedagogis).toBe('PjBL');
    expect(m.asesmenAkhir).toBe('Uji kinerja');
  });
});

describe('validateBackup (sebelum restore)', () => {
  it('menerima backup valid dan memberi ringkasan isi', () => {
    const r = validateBackup(clone(createDemoDatabase()));
    expect(r.ok).toBe(true);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.summary).toContain('8 peserta didik');
    expect(r.db).not.toBeNull();
  });

  it('backup kosong tetap valid dengan ringkasan "tidak ada data"', () => {
    const r = validateBackup(clone(createEmptyDatabase()));
    expect(r.ok).toBe(true);
    expect(r.summary).toBe('tidak ada data (file kosong)');
  });

  it('menolak isi yang bukan objek, tanpa profil guru, atau koleksi bukan daftar', () => {
    expect(validateBackup([]).ok).toBe(false);
    expect(validateBackup('teks').ok).toBe(false);
    const noTeacher = validateBackup({ students: [] });
    expect(noTeacher.ok).toBe(false);
    expect(noTeacher.errors.join(' ')).toContain('teacher');
    const bukanDaftar = validateBackup({ teacher: {}, students: 'x' });
    expect(bukanDaftar.ok).toBe(false);
    expect(bukanDaftar.errors.join(' ')).toContain('"students" harus berupa daftar');
  });

  it('menolak data tanpa id atau yang bukan objek', () => {
    const r = validateBackup({ teacher: {}, students: [{ nis: '1' }, 'bukan objek'] });
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toContain('tidak memiliki id');
    expect(r.errors.join(' ')).toContain('bukan objek yang valid');
  });

  it('id ganda dan referensi yatim hanya menjadi peringatan', () => {
    const db = clone(createDemoDatabase());
    db.students.push({ ...db.students[0] }); // id ganda
    db.students.push({ ...db.students[1], id: 'std-yatim', classId: 'kelas-tidak-ada' });
    const r = validateBackup(db);
    expect(r.ok).toBe(true);
    expect(r.warnings.join(' ')).toContain('id ganda pada "students"');
    expect(r.warnings.join(' ')).toContain('peserta didik merujuk kelas yang tidak ada');
  });
});

describe('checklist K3 pada database', () => {
  const sesi = (over: any = {}) => ({
    id: 'k3-1', tanggal: '2026-08-10', classId: 'cls-xi-tsm-1', jobsheetId: '', assessmentId: '', catatan: '', updatedAt: '',
    entries: [{ studentId: 'std-01', items: { wearpack: 'sesuai', sepatu: 'tidak' }, temuan: 'tanpa sepatu', keparahan: 'Berat' }],
    ...over,
  });

  it('database lama tanpa k3Sessions dimuat sebagai daftar kosong', () => {
    const lama: any = clone(createDemoDatabase());
    delete lama.k3Sessions;
    expect(normalizeWorkspace(lama)?.k3Sessions).toEqual([]);
  });

  it('k3Sessions termasuk koleksi data: hasUserData benar bila hanya itu yang terisi', () => {
    expect(DATA_COLLECTIONS).toContain('k3Sessions');
    const db = createEmptyDatabase();
    expect(hasUserData(db)).toBe(false);
    expect(hasUserData({ ...db, k3Sessions: [sesi()] as any })).toBe(true);
  });

  it('normalisasi memperbaiki data rusak dan sameContent tetap stabil', () => {
    const a: any = { ...clone(createDemoDatabase()), k3Sessions: [sesi({ entries: [{ studentId: 'std-01', items: { wearpack: 'sesuai', asing: 'sesuai' }, temuan: '', keparahan: 'Berat' }, 'rusak'] })] };
    const n = normalizeWorkspace(a);
    expect(n?.k3Sessions[0].entries).toEqual([{ studentId: 'std-01', items: { wearpack: 'sesuai' }, temuan: '', keparahan: '' }]);
    expect(sameContent(n as any, normalizeWorkspace(clone(n)) as any)).toBe(true);
  });

  it('validateBackup: sesi K3 sah diterima dan masuk ringkasan', () => {
    const raw: any = { ...clone(createDemoDatabase()), k3Sessions: [sesi()] };
    const r = validateBackup(raw);
    expect(r.ok).toBe(true);
    expect(r.summary).toContain('1 sesi checklist K3');
    expect(r.warnings.filter((w) => w.includes('K3'))).toEqual([]);
  });

  it('validateBackup: menolak entries yang bukan daftar dan sesi tanpa id', () => {
    expect(validateBackup({ ...clone(createDemoDatabase()), k3Sessions: [sesi({ entries: 'rusak' })] }).ok).toBe(false);
    expect(validateBackup({ ...clone(createDemoDatabase()), k3Sessions: [sesi({ id: '' })] }).ok).toBe(false);
  });

  it('validateBackup: memperingatkan rujukan kelas dan peserta didik yang tidak ada', () => {
    const raw: any = {
      ...clone(createDemoDatabase()),
      k3Sessions: [sesi({ classId: 'kelas-hilang', entries: [{ studentId: 'siswa-hilang', items: {}, temuan: 'x', keparahan: 'Ringan' }] })],
    };
    const r = validateBackup(raw);
    expect(r.ok).toBe(true);
    expect(r.warnings.some((w) => w.includes('sesi checklist K3 merujuk kelas'))).toBe(true);
    expect(r.warnings.some((w) => w.includes('penilaian K3 merujuk peserta didik'))).toBe(true);
  });
});

describe('logbook praktik pada database', () => {
  const catatan = (over: any = {}) => ({
    id: 'log-1', tanggal: '2026-08-10', classId: 'cls-xi-tsm-1', jenis: 'Individu', namaKelompok: '', studentIds: ['std-01'], jobsheetId: '',
    materi: '', pekerjaan: 'menyetel katup', durasiMenit: 90, hasil: 'Selesai sesuai standar', catatanGuru: '', fotoLinks: [], updatedAt: '', ...over,
  });

  it('database lama tanpa logbookEntries dimuat sebagai daftar kosong', () => {
    const lama: any = clone(createDemoDatabase());
    delete lama.logbookEntries;
    expect(normalizeWorkspace(lama)?.logbookEntries).toEqual([]);
  });

  it('logbookEntries termasuk koleksi data: hasUserData benar bila hanya itu yang terisi', () => {
    expect(DATA_COLLECTIONS).toContain('logbookEntries');
    const db = createEmptyDatabase();
    expect(hasUserData({ ...db, logbookEntries: [catatan()] as any })).toBe(true);
  });

  it('normalisasi membuang tautan berbahaya dari data cloud/backup', () => {
    const raw: any = { ...clone(createDemoDatabase()), logbookEntries: [catatan({ fotoLinks: ['javascript:alert(1)', 'https://a.com/1'] })] };
    expect(normalizeWorkspace(raw)?.logbookEntries[0].fotoLinks).toEqual(['https://a.com/1']);
  });

  it('validateBackup: catatan sah diterima dan masuk ringkasan', () => {
    const r = validateBackup({ ...clone(createDemoDatabase()), logbookEntries: [catatan()] } as any);
    expect(r.ok).toBe(true);
    expect(r.summary).toContain('1 catatan logbook praktik');
    expect(r.warnings.filter((w) => w.includes('logbook'))).toEqual([]);
  });

  it('validateBackup: menolak studentIds yang bukan daftar dan catatan tanpa id', () => {
    expect(validateBackup({ ...clone(createDemoDatabase()), logbookEntries: [catatan({ studentIds: 'rusak' })] } as any).ok).toBe(false);
    expect(validateBackup({ ...clone(createDemoDatabase()), logbookEntries: [catatan({ id: '' })] } as any).ok).toBe(false);
  });

  it('validateBackup: memperingatkan rujukan kelas dan peserta didik yang tidak ada', () => {
    const r = validateBackup({ ...clone(createDemoDatabase()), logbookEntries: [catatan({ classId: 'hilang', studentIds: ['siswa-hilang'] })] } as any);
    expect(r.ok).toBe(true);
    expect(r.warnings.some((w) => w.includes('catatan logbook merujuk kelas'))).toBe(true);
    expect(r.warnings.some((w) => w.includes('rujukan peserta didik pada logbook'))).toBe(true);
  });
});
