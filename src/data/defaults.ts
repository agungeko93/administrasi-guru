/** Nilai awal: pengaturan, profil guru, dan database kosong. */
import { APP_CONFIG } from '../config/appConfig';
import type { AppSettings, TeacherProfile, WorkspaceDatabase } from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  appsScriptUrl: APP_CONFIG.defaultAppsScriptUrl,
  tahunAjaran: '2026/2027',
  semester: 'Ganjil',
  darkMode: false,
  kktpDefault: 75,
  autoSyncOnLoad: true,
  onboardingCompleted: true,
};

export const EMPTY_TEACHER: TeacherProfile = {
  id: 'teacher-primary',
  namaLengkap: 'Agung Eko Setiono',
  gelarDepan: '',
  gelarBelakang: 'S.Pd., Gr.',
  nip: '',
  nuptk: '',
  pangkatGolongan: '',
  jabatan: 'Guru Produktif Teknik Sepeda Motor',
  namaSekolah: APP_CONFIG.schoolDefault.namaSekolah,
  npsn: APP_CONFIG.schoolDefault.npsn,
  alamatSekolah: APP_CONFIG.schoolDefault.alamat,
  teleponSekolah: APP_CONFIG.schoolDefault.telepon,
  email: '',
  noHp: '',
  fotoUrl: '',
  mataPelajaran: 'Konsentrasi Keahlian Teknik Sepeda Motor',
  konsentrasiKeahlian: 'Teknik Sepeda Motor (TSM)',
  tahunAjaran: '2026/2027',
  kepalaSekolah: APP_CONFIG.schoolDefault.kepalaSekolah,
  nipKepalaSekolah: APP_CONFIG.schoolDefault.nipKepalaSekolah,
};

export const createEmptyDatabase = (): WorkspaceDatabase => ({
  teacher: { ...EMPTY_TEACHER },
  calendar: [],
  classes: [],
  students: [],
  subjects: [],
  cps: [],
  cpAnalyses: [],
  tps: [],
  atps: [],
  protas: [],
  promes: [],
  modules: [],
  jobsheets: [],
  journals: [],
  attendances: [],
  assessments: [],
  grades: [],
  followUps: [],
  k3Sessions: [],
  logbookEntries: [],
  lastUpdated: new Date().toISOString(),
  isDemoData: false,
});
