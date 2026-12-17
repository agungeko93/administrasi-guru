/** Struktur database: normalisasi, migrasi, validasi backup, dan pembanding isi. */
import { normalizeSpaces } from './richText';
import { DEFAULT_BIDANG_KEAHLIAN, DIMENSI_PROFIL, cpTextForTp, faseOfTingkat, hasText, inferTingkat, matchDimensi, parseAlokasi } from './curriculum';
import { createEmptyDatabase } from '../data/defaults';
import { normalizeK3Sessions } from './k3';
import { normalizeLogbookEntries } from './logbook';
import type { ATPItem, BackupCheck, CPAnalysis, LearningObjective, LearningOutcome, Subject, TeachingModule, WorkspaceDatabase } from '../types';

export const DATA_COLLECTIONS = [
  'calendar', 'classes', 'students', 'subjects', 'cps', 'cpAnalyses', 'atps',
  'protas', 'promes', 'modules', 'jobsheets', 'journals', 'attendances',
  'assessments', 'grades', 'followUps', 'tps', 'k3Sessions',
  'logbookEntries',
] as const;

// Apakah database berisi data pengguna (bukan sekadar kerangka kosong)?
export const hasUserData = (d: WorkspaceDatabase): boolean =>
  DATA_COLLECTIONS.some((k) => Array.isArray((d as any)[k]) && (d as any)[k].length > 0);

// Data lama: tiap ATP yang belum punya TP sumber dibuatkan TP-nya. Id TP diturunkan dari id ATP
// sehingga hasil migrasi SAMA di setiap perangkat (tidak menimbulkan konflik sinkronisasi) dan
// aman dijalankan berulang kali.
export const migrateLearningObjectives = (d: any): any => {
  const tps: LearningObjective[] = Array.isArray(d.tps) ? d.tps : [];
  const atps: ATPItem[] = Array.isArray(d.atps) ? d.atps : [];
  const analyses: CPAnalysis[] = Array.isArray(d.cpAnalyses) ? d.cpAnalyses : [];
  const hasTp = (id?: string) => !!id && tps.some((t) => t.id === id);
  if (atps.every((a) => hasTp(a.tpId) && a.tingkat)) return d;

  const nextTps = [...tps];
  const nextAtps = atps.map((a) => {
    const tingkat = a.tingkat || inferTingkat(a.kodeTp, a.fase);
    const an = analyses.find((x) => x.id === a.analysisId && x.subjectId === a.subjectId);
    const tpId = a.tpId || `tp-from-${a.id}`;
    if (!nextTps.some((t) => t.id === tpId)) {
      nextTps.push({
        id: tpId,
        subjectId: a.subjectId,
        fase: a.fase,
        tingkat,
        elemen: a.elemen,
        analysisIds: an ? [an.id] : [],
        kodeTp: a.kodeTp,
        rumusan: a.tujuanPembelajaran,
        konteks: '',
        keterangan: a.keterangan || '',
      });
    }
    return { ...a, tpId, tingkat, analysisId: an ? a.analysisId : '' };
  });
  return { ...d, tps: nextTps, atps: nextAtps };
};

// Data lama (format "Modul Ajar") dipetakan ke kerangka baru. Hasilnya deterministik (sama di setiap
// perangkat) dan idempoten. Teks "kegiatan inti" lama TIDAK dipecah otomatis karena tidak dapat
// dipastikan mana yang termasuk memahami/mengaplikasi/merefleksi: disimpan di catatanMigrasi.
export const upgradeModule = (m: any, d: any): TeachingModule => {
  const subjects: Subject[] = d.subjects || [];
  const atps: ATPItem[] = d.atps || [];
  const tps: LearningObjective[] = d.tps || [];
  const analyses: CPAnalysis[] = d.cpAnalyses || [];
  const cps: LearningOutcome[] = d.cps || [];
  const subj = subjects.find((s) => s.id === m.subjectId);
  const atp = atps.find((a) => a.id === m.atpId);
  const tp = tps.find((x) => x.id === (m.tpId || atp?.tpId));
  const tingkat: 'X' | 'XI' | 'XII' = m.tingkat || subj?.tingkat || tp?.tingkat || atp?.tingkat || (m.fase === 'E' ? 'X' : 'XI');

  const parts = String(m.profilLulusan || '')
    .split(',')
    .map((x: string) => x.trim())
    .filter(Boolean);
  const dimensi = DIMENSI_PROFIL.filter((dim) => parts.some((p: string) => matchDimensi(dim, p)));
  const profilSisa = parts.filter((p: string) => !DIMENSI_PROFIL.some((dim) => matchDimensi(dim, p)));

  const catatan: string[] = [];
  if (hasText(m.kegiatanInti)) catatan.push(`KEGIATAN INTI (format lama):\n${String(m.kegiatanInti).trim()}`);
  if (profilSisa.length) catatan.push(`PROFIL LULUSAN LAMA (tanpa padanan dimensi):\n${profilSisa.join(', ')}`);

  return {
    ...m,
    tpId: tp?.id || '',
    tingkat,
    fase: faseOfTingkat(tingkat),
    bidangKeahlian: DEFAULT_BIDANG_KEAHLIAN,
    programKeahlian: subj?.programKeahlian || '',
    konsentrasiKeahlian: subj?.konsentrasiKeahlian || '',
    ...parseAlokasi(m.alokasiWaktu),
    sistemPenjadwalan: 'Blok',
    idPesertaDidik: m.kompetensiAwal || '',
    idMateriPelajaran: m.pemahamanBermakna || '',
    dimensiProfil: dimensi,
    capaianPembelajaran: cpTextForTp(tp, analyses, cps),
    lintasDisiplin: '',
    tujuanPembelajaran: tp?.rumusan || atp?.tujuanPembelajaran || '',
    topikPembelajaran: '',
    praktikPedagogis: m.modelPembelajaran || '',
    kemitraan: '',
    lingkunganBudaya: '',
    lingkunganRuangFisik: '',
    lingkunganRuangVirtual: '',
    pemanfaatanDigital: '',
    awalPrinsip: [],
    awalKegiatan: [m.pendahuluan, hasText(m.pertanyaanPemantik) ? `Pertanyaan pemantik: ${String(m.pertanyaanPemantik).trim()}` : '']
      .filter((x) => hasText(x))
      .join('\n'),
    memahamiPrinsip: [],
    memahamiKegiatan: '',
    mengaplikasiPrinsip: [],
    mengaplikasiKegiatan: '',
    merefleksiPrinsip: [],
    merefleksiKegiatan: '',
    penutupPrinsip: [],
    penutupKegiatan: m.penutup || '',
    asesmenAwal: m.asesmenDiagnostik || '',
    asesmenProses: m.asesmenFormatif || '',
    asesmenAkhir: m.asesmenSumatif || '',
    mediaSumber: m.mediaSumber || '',
    remedialPengayaan: m.remedialPengayaan || '',
    catatanMigrasi: catatan.join('\n\n'),
    schemaVersion: 2,
  } as TeachingModule;
};

export const migrateTeachingModules = (d: any): any => {
  const modules: any[] = Array.isArray(d.modules) ? d.modules : [];
  if (modules.every((m) => m && m.schemaVersion === 2)) return d;
  return { ...d, modules: modules.map((m) => (m && m.schemaVersion === 2 ? m : upgradeModule(m || {}, d))) };
};

// Membersihkan spasi tak-terputus (nbsp) di SEMUA teks data. Teks hasil tempel dengan nbsp tidak bisa
// turun baris sehingga terpotong di tabel cetak. Idempoten dan tidak mengubah struktur data.
export const cleanSpacesDeep = <T,>(v: T): T => {
  if (typeof v === 'string') return normalizeSpaces(v) as unknown as T;
  if (Array.isArray(v)) return v.map((x) => cleanSpacesDeep(x)) as unknown as T;
  if (v && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    Object.keys(v as Record<string, unknown>).forEach((k) => {
      o[k] = cleanSpacesDeep((v as Record<string, unknown>)[k]);
    });
    return o as T;
  }
  return v;
};

// Memvalidasi & melengkapi struktur database dari cloud/backup. Mengembalikan null jika tidak valid.
export const normalizeWorkspace = (raw: any): WorkspaceDatabase | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!raw.teacher || typeof raw.teacher !== 'object') return null;
  const base = createEmptyDatabase();
  const merged: any = { ...base, ...raw, teacher: { ...base.teacher, ...raw.teacher } };
  DATA_COLLECTIONS.forEach((k) => {
    if (!Array.isArray(merged[k])) merged[k] = [];
  });
  merged.k3Sessions = normalizeK3Sessions(merged.k3Sessions);
  merged.logbookEntries = normalizeLogbookEntries(merged.logbookEntries);
  return cleanSpacesDeep(migrateTeachingModules(migrateLearningObjectives(merged))) as WorkspaceDatabase;
};

// ---- Validasi file backup sebelum restore ---------------------------------------
export const COLLECTION_LABELS: Record<string, string> = {
  calendar: 'agenda kalender',
  classes: 'kelas',
  students: 'peserta didik',
  subjects: 'mata pelajaran',
  cps: 'CP',
  cpAnalyses: 'baris analisis CP',
  tps: 'TP',
  atps: 'ATP',
  protas: 'baris PROTA',
  promes: 'baris PROMES',
  modules: 'perencanaan pembelajaran',
  jobsheets: 'jobsheet',
  journals: 'jurnal mengajar',
  attendances: 'catatan presensi',
  assessments: 'asesmen',
  grades: 'nilai',
  followUps: 'remedial/pengayaan',
  k3Sessions: 'sesi checklist K3',
  logbookEntries: 'catatan logbook praktik',
};

export const validateBackup = (raw: any): BackupCheck => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fail = (msg: string): BackupCheck => ({ ok: false, errors: [msg, ...errors], warnings, summary: '', db: null });

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fail('Isi file bukan data backup MotoTeach (bukan objek JSON).');
  }
  if (!raw.teacher || typeof raw.teacher !== 'object' || Array.isArray(raw.teacher)) {
    errors.push('Profil guru (teacher) tidak ditemukan di file ini.');
  }
  DATA_COLLECTIONS.forEach((k) => {
    const v = raw[k];
    if (v === undefined) return;
    if (!Array.isArray(v)) {
      errors.push(`Koleksi "${k}" harus berupa daftar.`);
      return;
    }
    const seen = new Set<string>();
    let notObject = 0;
    let noId = 0;
    let dup = 0;
    v.forEach((item: any) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        notObject++;
        return;
      }
      if (typeof item.id !== 'string' || !item.id) {
        noId++;
        return;
      }
      if (seen.has(item.id)) dup++;
      else seen.add(item.id);
    });
    if (notObject) errors.push(`${notObject} data pada "${k}" bukan objek yang valid.`);
    if (noId) errors.push(`${noId} data pada "${k}" tidak memiliki id.`);
    if (dup) warnings.push(`${dup} id ganda pada "${k}".`);
  });
  if (Array.isArray(raw.k3Sessions)) {
    const badEntries = raw.k3Sessions.filter((x: any) => x && typeof x === 'object' && x.entries !== undefined && !Array.isArray(x.entries)).length;
    if (badEntries) errors.push(`${badEntries} sesi checklist K3 memiliki isian "entries" yang bukan daftar.`);
  }
  if (Array.isArray(raw.logbookEntries)) {
    const badIds = raw.logbookEntries.filter((x: any) => x && typeof x === 'object' && x.studentIds !== undefined && !Array.isArray(x.studentIds)).length;
    if (badIds) errors.push(`${badIds} catatan logbook memiliki isian "studentIds" yang bukan daftar.`);
  }
  if (errors.length) return { ok: false, errors, warnings, summary: '', db: null };

  const db = normalizeWorkspace(raw);
  if (!db) return fail('Struktur data tidak dikenali.');

  const any = db as any;
  const classIds = new Set<string>((any.classes || []).map((c: any) => c.id));
  const studentIds = new Set<string>((any.students || []).map((x: any) => x.id));
  const assessmentIds = new Set<string>((any.assessments || []).map((x: any) => x.id));
  const orphanStudents = (any.students || []).filter((x: any) => !classIds.has(x.classId)).length;
  const orphanGrades = (any.grades || []).filter((g: any) => !studentIds.has(g.studentId) || !assessmentIds.has(g.assessmentId)).length;
  if (orphanStudents) warnings.push(`${orphanStudents} peserta didik merujuk kelas yang tidak ada di file.`);
  if (orphanGrades) warnings.push(`${orphanGrades} nilai merujuk siswa atau asesmen yang tidak ada di file.`);
  const k3Sessions: any[] = any.k3Sessions || [];
  const orphanK3Class = k3Sessions.filter((x) => !classIds.has(x.classId)).length;
  const orphanK3Student = k3Sessions.reduce((n, x) => n + x.entries.filter((e: any) => !studentIds.has(e.studentId)).length, 0);
  if (orphanK3Class) warnings.push(`${orphanK3Class} sesi checklist K3 merujuk kelas yang tidak ada di file.`);
  if (orphanK3Student) warnings.push(`${orphanK3Student} penilaian K3 merujuk peserta didik yang tidak ada di file.`);

  const logbook: any[] = any.logbookEntries || [];
  const orphanLogClass = logbook.filter((x) => !classIds.has(x.classId)).length;
  const orphanLogStudent = logbook.reduce((n, x) => n + x.studentIds.filter((id: string) => !studentIds.has(id)).length, 0);
  if (orphanLogClass) warnings.push(`${orphanLogClass} catatan logbook merujuk kelas yang tidak ada di file.`);
  if (orphanLogStudent) warnings.push(`${orphanLogStudent} rujukan peserta didik pada logbook tidak ada di file.`);

  const parts = DATA_COLLECTIONS.filter((k) => Array.isArray(any[k]) && any[k].length > 0).map(
    (k) => `${any[k].length} ${COLLECTION_LABELS[k] || k}`
  );
  const summary = parts.length ? parts.join(', ') : 'tidak ada data (file kosong)';
  return { ok: true, errors, warnings, summary, db };
};

// Sidik isi database (mengabaikan lastUpdated) untuk membandingkan data lokal vs cloud
export const contentFingerprint = (d: WorkspaceDatabase): string => {
  const n = normalizeWorkspace(d);
  return n ? JSON.stringify({ ...n, lastUpdated: '' }) : '';
};

export const sameContent = (a: WorkspaceDatabase, b: WorkspaceDatabase): boolean => {
  const fa = contentFingerprint(a);
  return fa !== '' && fa === contentFingerprint(b);
};
