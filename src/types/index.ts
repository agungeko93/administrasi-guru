/** Definisi tipe data seluruh aplikasi (tanpa logika). */

export interface AppSettings {
  appsScriptUrl: string;
  tahunAjaran: string;
  semester: 'Ganjil' | 'Genap';
  darkMode: boolean;
  kktpDefault: number;
  autoSyncOnLoad: boolean;
  onboardingCompleted: boolean;
}

export interface TeacherProfile {
  id: string;
  namaLengkap: string;
  gelarDepan: string;
  gelarBelakang: string;
  nip: string;
  nuptk: string;
  pangkatGolongan: string;
  jabatan: string;
  namaSekolah: string;
  npsn: string;
  alamatSekolah: string;
  teleponSekolah: string;
  email: string;
  noHp: string;
  fotoUrl: string;
  mataPelajaran: string;
  konsentrasiKeahlian: string;
  tahunAjaran: string;
  kepalaSekolah: string;
  nipKepalaSekolah: string;
}

export type AgendaCategory =
  | 'Hari Efektif'
  | 'Libur Nasional'
  | 'Libur Sekolah'
  | 'Kegiatan Sekolah'
  | 'Asesmen'
  | 'Praktik Bengkel'
  | 'Kegiatan Industri'
  | 'Lainnya';

export interface CalendarEvent {
  id: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  judul: string;
  kategori: AgendaCategory;
  semester: 'Ganjil' | 'Genap';
  keterangan: string;
}

export interface SchoolClass {
  id: string;
  namaKelas: string;
  fase: 'E' | 'F';
  tingkat: 'X' | 'XI' | 'XII';
  tahunAjaran: string;
  semester: 'Ganjil' | 'Genap';
  waliKelas: string;
}

export interface Student {
  id: string;
  nis: string;
  nisn: string;
  namaLengkap: string;
  jenisKelamin: 'L' | 'P';
  classId: string;
  statusAktif: 'Aktif' | 'Nonaktif';
  keterangan: string;
}

export type Tingkat = 'X' | 'XI' | 'XII';

// Acuan ketuntasan per tingkat (formulir kesepakatan KKTP/KKM): KKM = batas terendah, TKM = target di atas KKM.
export interface KktpRef {
  kkm: number | null;
  tkm: number | null;
}

export interface Subject {
  id: string;
  namaMapel: string;
  kelompok: string;
  programKeahlian: string;
  konsentrasiKeahlian: string;
  fase: 'E' | 'F';
  tingkat: 'X' | 'XI' | 'XII';
  jumlahJp: number;
  tahunAjaran: string;
  semester: 'Ganjil' | 'Genap';
  keterangan: string;
  kktpTingkat?: Partial<Record<Tingkat, KktpRef>>; // KKM/TKM per tingkat (opsional)
}

export interface LearningOutcome {
  id: string;
  subjectId: string;
  fase: 'E' | 'F';
  elemen: string;
  deskripsiCp: string;
  tahunDokumen: string;
  sumberDokumen: string;
  statusAktif: boolean;
}

export interface CPAnalysis {
  id: string;
  cpId: string;
  subjectId: string;
  fase: 'E' | 'F';
  elemen: string;
  kompetensi: string;
  lingkupMateri: string;
  kataKerjaOperasional: string;
  buktiKetercapaian: string;
  kebutuhanPraktik: string;
  aspekK3: string;
  keterangan: string;
}

// Tujuan Pembelajaran (TP): hasil merumuskan kompetensi + lingkup materi dari Analisis CP
export interface LearningObjective {
  id: string;
  subjectId: string;
  fase: 'E' | 'F';
  tingkat: 'X' | 'XI' | 'XII';
  elemen: string;
  analysisIds: string[]; // baris Analisis CP yang menjadi dasar TP ini
  kodeTp: string;
  rumusan: string;
  konteks: string; // karakteristik peserta didik, visi-misi, sumber daya satuan pendidikan
  keterangan: string;
}

export interface ATPItem {
  id: string;
  subjectId: string;
  analysisId: string;
  tpId?: string; // TP sumber (halaman Tujuan Pembelajaran)
  tingkat?: 'X' | 'XI' | 'XII';
  prinsipUrutan?: string;
  fase: 'E' | 'F';
  tahunAjaran: string;
  semester: 'Ganjil' | 'Genap';
  elemen: string;
  kodeTp: string;
  tujuanPembelajaran: string;
  kompetensi: string;
  lingkupMateri: string;
  urutan: number;
  alokasiJp: number;
  keterangan: string;
}

export interface ProtaItem {
  id: string;
  subjectId: string;
  atpId: string;
  fase: 'E' | 'F';
  tingkat: 'X' | 'XI' | 'XII';
  tahunAjaran: string;
  semester: 'Ganjil' | 'Genap';
  bulan: string;
  alokasiJp: number;
  keterangan: string;
}

export interface PromesItem {
  id: string;
  protaId: string;
  subjectId: string;
  atpId: string;
  semester: 'Ganjil' | 'Genap';
  bulan: string;
  mingguKe: number;
  jp: number;
  jenisMinggu: 'Efektif' | 'Asesmen' | 'Tidak Efektif';
  keterangan: string;
}

// Perencanaan Pembelajaran Mendalam (dahulu "Modul Ajar"). Kerangka: Panduan Pembelajaran Mendalam,
// Kemendikdasmen: Identifikasi, Desain Pembelajaran, Pengalaman Belajar, Asesmen.
export interface TeachingModule {
  id: string;
  judulModul: string;
  subjectId: string;
  classId: string;
  atpId: string;
  tpId: string;
  fase: 'E' | 'F';
  tingkat: 'X' | 'XI' | 'XII';
  semester: 'Ganjil' | 'Genap';
  tahunAjaran: string;
  alokasiWaktu: string; // ringkasan turunan dari JP x menit x pertemuan
  // Identitas
  bidangKeahlian: string;
  programKeahlian: string;
  konsentrasiKeahlian: string;
  jpPerPertemuan: number;
  menitPerJp: number;
  jumlahPertemuan: number;
  sistemPenjadwalan: string;
  // 1. Identifikasi
  idPesertaDidik: string;
  idMateriPelajaran: string;
  dimensiProfil: string[];
  // 2. Desain Pembelajaran
  capaianPembelajaran: string;
  lintasDisiplin: string;
  tujuanPembelajaran: string;
  topikPembelajaran: string;
  praktikPedagogis: string;
  kemitraan: string;
  lingkunganBudaya: string;
  lingkunganRuangFisik: string;
  lingkunganRuangVirtual: string;
  pemanfaatanDigital: string;
  // 3. Pengalaman Belajar
  awalPrinsip: string[];
  awalKegiatan: string;
  memahamiPrinsip: string[];
  memahamiKegiatan: string;
  mengaplikasiPrinsip: string[];
  mengaplikasiKegiatan: string;
  merefleksiPrinsip: string[];
  merefleksiKegiatan: string;
  penutupPrinsip: string[];
  penutupKegiatan: string;
  // 4. Asesmen
  asesmenAwal: string;
  asesmenProses: string;
  asesmenAkhir: string;
  // Tambahan (di luar kerangka resmi)
  mediaSumber: string;
  remedialPengayaan: string;
  // Sisa data format lama yang tidak punya padanan otomatis (mis. kegiatan inti): untuk disalin manual
  catatanMigrasi: string;
  schemaVersion: number;
  status: 'Draft' | 'Final' | 'Arsip';
  updatedAt: string;
  // Field format lama (dipertahankan agar data lama tidak hilang)
  kompetensiAwal?: string;
  profilLulusan?: string;
  pemahamanBermakna?: string;
  pertanyaanPemantik?: string;
  modelPembelajaran?: string;
  pendahuluan?: string;
  kegiatanInti?: string;
  penutup?: string;
  asesmenDiagnostik?: string;
  asesmenFormatif?: string;
  asesmenSumatif?: string;
}

export interface Jobsheet {
  id: string;
  nomorJobsheet: string;
  judulPekerjaan: string;
  kategori: string;
  subjectId: string;
  fase: 'E' | 'F';
  alokasiWaktu: string;
  tujuanPraktik: string;
  dasarTeori: string;
  alatBahan: string;
  apd: string;
  keselamatanKerja: string;
  langkahKerja: string;
  tabelPengukuran: string;
  pertanyaanEvaluasi: string;
  driveUrl: string;
  updatedAt: string;
}

export interface TeachingJournal {
  id: string;
  tanggal: string;
  jamKe: string;
  classId: string;
  subjectId: string;
  atpId: string;
  materi: string;
  kegiatan: string;
  hadir: number;
  tidakHadir: number;
  catatan: string;
  tindakLanjut: string;
}

export interface AttendanceRecord {
  id: string;
  tanggal: string;
  classId: string;
  studentId: string;
  status: 'Hadir' | 'Izin' | 'Sakit' | 'Alpa';
  keterangan: string;
}

export interface Assessment {
  id: string;
  judul: string;
  jenis: 'Diagnostik' | 'Formatif' | 'Sumatif' | 'Praktik Bengkel' | 'Proyek' | 'Sikap Kerja';
  subjectId: string;
  classId: string;
  atpId: string;
  tanggal: string;
  bobot: number;
  skorMaks: number;
  kktp: number;
  rubrikTsm: {
    persiapanAlat: number;
    penerapanK3: number;
    prosedurKerja: number;
    alatUkur: number;
    hasilPekerjaan: number;
    efisiensiWaktu: number;
    kerapianArea: number;
    pelaporan: number;
  };
}

export interface GradeRecord {
  id: string;
  assessmentId: string;
  studentId: string;
  nilai: number;
  detailRubrik?: Record<string, number>;
  catatan: string;
}

export interface FollowUpRecord {
  id: string;
  studentId: string;
  assessmentId: string;
  atpId: string;
  jenis: 'Remedial' | 'Pengayaan';
  nilaiAwal: number;
  program: string;
  tanggalPelaksanaan: string;
  nilaiAkhir: number;
  catatan: string;
}

// ---- Checklist K3 praktik bengkel: satu sesi = kelas + tanggal, berisi penilaian tiap peserta didik ----
export type K3ItemKey =
  | 'wearpack'
  | 'sepatu'
  | 'apd'
  | 'rambutAksesori'
  | 'areaKerja'
  | 'sopAlat'
  | 'limbah'
  | 'ventilasi';

export type K3Status = 'sesuai' | 'tidak' | 'na';
export type K3Severity = 'Ringan' | 'Sedang' | 'Berat';

export interface K3Entry {
  studentId: string;
  items: Partial<Record<K3ItemKey, K3Status>>; // butir yang belum dinilai tidak ada di sini
  temuan: string; // catatan temuan keselamatan (bebas)
  keparahan: '' | K3Severity; // hanya bermakna bila ada temuan
}

export interface K3Session {
  id: string;
  tanggal: string; // YYYY-MM-DD (Asia/Jakarta)
  classId: string;
  jobsheetId: string; // opsional ('' = tidak dikaitkan)
  assessmentId: string; // opsional ('' = tidak dikaitkan)
  catatan: string; // catatan sesi
  entries: K3Entry[];
  updatedAt: string; // ISO 8601
}

// ---- Logbook praktik: catatan pekerjaan praktik per peserta didik atau kelompok ----
export type LogbookResult = 'Selesai sesuai standar' | 'Selesai perlu perbaikan' | 'Belum selesai';

export interface LogbookEntry {
  id: string;
  tanggal: string; // YYYY-MM-DD (Asia/Jakarta)
  classId: string;
  jenis: 'Individu' | 'Kelompok';
  namaKelompok: string; // hanya untuk jenis Kelompok
  studentIds: string[]; // Individu: satu orang; Kelompok: semua anggota
  jobsheetId: string; // opsional ('' = tidak dikaitkan)
  materi: string;
  pekerjaan: string; // uraian pekerjaan praktik
  durasiMenit: number; // lama praktik, berlaku untuk tiap peserta didik yang tercatat
  hasil: LogbookResult;
  catatanGuru: string;
  fotoLinks: string[]; // tautan https (mis. Google Drive); foto tidak disimpan di dalam data aplikasi
  updatedAt: string; // ISO 8601
}

export interface WorkspaceDatabase {
  teacher: TeacherProfile;
  calendar: CalendarEvent[];
  classes: SchoolClass[];
  students: Student[];
  subjects: Subject[];
  cps: LearningOutcome[];
  cpAnalyses: CPAnalysis[];
  tps: LearningObjective[];
  atps: ATPItem[];
  protas: ProtaItem[];
  promes: PromesItem[];
  modules: TeachingModule[];
  jobsheets: Jobsheet[];
  journals: TeachingJournal[];
  attendances: AttendanceRecord[];
  assessments: Assessment[];
  grades: GradeRecord[];
  followUps: FollowUpRecord[];
  k3Sessions: K3Session[];
  logbookEntries: LogbookEntry[];
  lastUpdated: string;
  isDemoData?: boolean;
}

// Kode respons standar dari backend Apps Script v2 (lihat Google_App_Script.gs)
export type CloudCode =
  | 'OK'
  | 'EMPTY'
  | 'AUTH_FAILED'
  | 'TOKEN_NOT_CONFIGURED'
  | 'CONFLICT'
  | 'EMPTY_PAYLOAD'
  | 'SERVER_CORRUPT'
  | 'BUSY'
  | 'NOT_CONFIGURED'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE'
  | 'INVALID_REQUEST'
  | 'METHOD_NOT_ALLOWED'
  | 'LOGIN_FAILED'
  | 'LOCKED'
  | 'CREDENTIALS_NOT_CONFIGURED'
  | 'WEAK_PASSWORD'
  | 'SERVER_ERROR';

export interface CloudResponse {
  success: boolean;
  code: CloudCode;
  message: string;
  data?: any;
  version?: number;
  updatedAt?: string;
  currentVersion?: number;
  token?: string;
  expiresAt?: number;
  email?: string;
}
 // batas kiriman server (MAX_PAYLOAD_CHARS di Apps Script)

export interface LocalLoadResult {
  db: WorkspaceDatabase;
  recovered: boolean; // true bila data lokal ada tetapi tidak dapat dibaca
  backedUp: boolean; // true bila salinan mentah berhasil diamankan
}

export interface BackupCheck {
  ok: boolean;
  errors: string[];
  warnings: string[];
  summary: string;
  db: WorkspaceDatabase | null;
}

export type KktpForm = Record<Tingkat, { kkm: string; tkm: string }>;

// ---- Sesi login (token sesi diterbitkan server setelah email + kata sandi diverifikasi) ----
export interface AuthSession {
  token: string;
  email: string;
  expiresAt: number;
}

export type PageId =
  | 'dashboard'
  | 'identitas'
  | 'kalender'
  | 'kelas_siswa'
  | 'mapel'
  | 'cp'
  | 'analisis_cp'
  | 'tp'
  | 'atp'
  | 'prota'
  | 'promes'
  | 'modul_ajar'
  | 'jobsheet'
  | 'jurnal'
  | 'presensi'
  | 'k3'
  | 'logbook'
  | 'asesmen'
  | 'analisis_hasil'
  | 'rekap_kompetensi'
  | 'remedial'
  | 'pengaturan'
  | 'panduan';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface ConfirmState {
  open: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  onCancel?: () => void;
}
