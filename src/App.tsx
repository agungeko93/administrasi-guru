import React, { useState, useEffect, useMemo, useRef } from 'react';

import './print.css';
import { LoginPage } from './features/auth/LoginPage';
import { DashboardView } from './features/dashboard/DashboardView';
import { SettingsBackupView } from './features/settings/SettingsBackupView';
import { SetupGuideView } from './features/settings/SetupGuideView';
import { AssessmentView } from './features/assessment/AssessmentView';
import { FollowUpView } from './features/assessment/FollowUpView';
import { LearningAnalysisView } from './features/assessment/LearningAnalysisView';
import { AttendanceView } from './features/attendance/AttendanceView';
import { K3ChecklistView } from './features/k3/K3ChecklistView';
import { LogbookView } from './features/logbook/LogbookView';
import { CompetencyRecapView } from './features/competency/CompetencyRecapView';
import { JobsheetView } from './features/lesson-plans/JobsheetView';
import { TeachingModuleView } from './features/lesson-plans/TeachingModuleView';
import { JournalView } from './features/teaching-journal/JournalView';
import { ATPView } from './features/curriculum/ATPView';
import { CPAnalysisView } from './features/curriculum/CPAnalysisView';
import { CPView } from './features/curriculum/CPView';
import { PromesView } from './features/curriculum/PromesView';
import { ProtaView } from './features/curriculum/ProtaView';
import { TPView } from './features/curriculum/TPView';
import { CalendarView } from './features/calendar/CalendarView';
import { TeacherIdentityView } from './features/identity/TeacherIdentityView';
import { ClassesStudentsView } from './features/students/ClassesStudentsView';
import { SubjectsView } from './features/subjects/SubjectsView';
import type { AlurCounts } from './components/common/AlurStepper';

import { KopSuratInstansi, SchoolLogo } from './components/layout/SchoolBranding';
import { apiService, isConnectionFailure } from './services/apiService';

import { clearAuthSession, getAuthToken, readAuthSession, saveAuthSession } from './services/auth';
import { APP_CONFIG } from './config/appConfig';
import { resyncAtps } from './utils/curriculum';
import { navigateToPage, pageFromHash, subscribeToPage } from './utils/navigation';
import { formatJamID, formatTanggalID } from './utils/date';
import { DEFAULT_SETTINGS, createEmptyDatabase } from './data/defaults';
import { createDemoDatabase } from './data/demoData';
import { usageText } from './utils/format';
import { uid } from './utils/id';
import { upsertK3Session } from './utils/k3';
import { upsertLogbookEntry } from './utils/logbook';
import { kktpPresetFor } from './utils/kktp';
import { downloadDatabaseFile, loadLocalDatabase, readStoredFlag, readStoredNumber, readUrlOverride, writeStored } from './utils/storage';
import type { AppSettings, CloudResponse, ConfirmState, LocalLoadResult, PageId, ToastMessage, WorkspaceDatabase } from './types';
import { cleanSpacesDeep, hasUserData, normalizeWorkspace, sameContent } from './utils/workspace';
import { LayoutDashboard, UserCheck, Calendar as CalendarIcon, Users, BookOpen, Target, FileSearch, GitCommitHorizontal, CalendarRange, CalendarDays, FileText, Wrench, BookMarked, ClipboardCheck, Award, BarChart3, HeartHandshake, Settings, HelpCircle, Menu, X, ChevronLeft, ChevronRight, Sun, Moon, Cloud, Database, AlertTriangle, CheckCircle2, Info, Printer, LogOut, KeyRound, ListChecks, ChevronDown, ShieldCheck, NotebookPen, TrendingUp } from 'lucide-react';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => readAuthSession() !== null);
  const [loginNotice, setLoginNotice] = useState('');

  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem(APP_CONFIG.configKey);
      const parsed = saved ? JSON.parse(saved) : {};
      delete parsed.apiToken; // sisa token statis versi lama: dibuang
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        appsScriptUrl: readUrlOverride() || APP_CONFIG.defaultAppsScriptUrl,
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  // Data lokal dimuat sekali; bila rusak, salinan mentahnya diamankan sebelum efek penyimpanan menimpa.
  const initialLoadRef = useRef<LocalLoadResult | null>(null);
  if (initialLoadRef.current === null) initialLoadRef.current = loadLocalDatabase();
  const [db, setDb] = useState<WorkspaceDatabase>(() => (initialLoadRef.current as LocalLoadResult).db);

  // Halaman aktif mengikuti alamat (#/nama-halaman): refresh tetap di halaman yang sama dan tombol kembali bekerja.
  const [activePage, setActivePageState] = useState<PageId>(() => pageFromHash(window.location.hash));
  useEffect(() => subscribeToPage(window, setActivePageState), []);
  const setActivePage = (id: PageId) => {
    navigateToPage(window, id);
  };
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Kategori menu sidebar yang sedang dilipat (diingat di browser ini)
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(APP_CONFIG.navGroupsKey);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  });
  const toggleGroup = (name: string) => {
    const next = { ...collapsedGroups, [name]: !collapsedGroups[name] };
    setCollapsedGroups(next);
    writeStored(APP_CONFIG.navGroupsKey, JSON.stringify(next));
  };

  // Tutup menu profil saat klik di luar menu atau menekan Escape
  useEffect(() => {
    if (!profileMenuOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) setProfileMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [profileMenuOpen]);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'connected' | 'error'>('idle');
  const [lastSyncTime, setLastSyncTime] = useState<string>('Belum disinkronkan');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmModal, setConfirmModal] = useState<ConfirmState>({
    open: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });
  const [printPreview, setPrintPreview] = useState<{ open: boolean; title: string; content: React.ReactNode; kop?: boolean }>({
    open: false,
    title: '',
    content: null,
  });

  const dark = settings.darkMode;

  const showToast = (type: 'success' | 'error' | 'info', text: string) => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, type === 'error' ? 9000 : 4000);
  };

  const askConfirm = (
    title: string,
    message: string,
    onConfirm: () => void,
    opts?: { confirmLabel?: string; cancelLabel?: string; onCancel?: () => void }
  ) => {
    setConfirmModal({ open: true, title, message, onConfirm, ...opts });
  };

  useEffect(() => {
    try {
      const { appsScriptUrl: _urlTidakDisimpan, ...settingsTanpaUrl } = settings; // URL punya tempat sendiri (penggantian)
      localStorage.setItem(APP_CONFIG.configKey, JSON.stringify(settingsTanpaUrl));
    } catch {}
  }, [settings]);

  // ==========================================================================
  // SINKRONISASI CLOUD (Fase 2a)
  // Prinsip: kegagalan membaca cloud TIDAK PERNAH dianggap "cloud kosong".
  // Cloud hanya ditulis jika (a) cloud terbukti kosong, atau (b) versi cloud masih
  // sama dengan versi dasar perangkat ini. Selain itu pengguna diminta memilih.
  // ==========================================================================
  const dbRef = useRef<WorkspaceDatabase>(db);
  const settingsRef = useRef<AppSettings>(settings);
  dbRef.current = db;
  settingsRef.current = settings;

  const cloudVersionRef = useRef<number | null>(readStoredNumber(APP_CONFIG.cloudVersionKey));
  const dirtyRef = useRef<boolean>(readStoredFlag(APP_CONFIG.dirtyKey));
  const changeCounterRef = useRef(0);
  const syncingRef = useRef(false);
  const queuedRef = useRef(false);
  const pausedRef = useRef<'auth' | 'empty' | 'conflict' | null>(null);
  const lastSyncOkRef = useRef(true);
  const allowEmptyRef = useRef(false);
  const storageWarnedRef = useRef(false);
  const lastErrorToastRef = useRef(0);
  const [syncDetail, setSyncDetail] = useState('');

  // Data lokal rusak saat dimuat: beri tahu pengguna dan lupakan penanda "belum tersinkron"
  // agar data cloud dapat dimuat kembali (bukan data kosong yang menimpa cloud).
  useEffect(() => {
    const info = initialLoadRef.current;
    if (!info || !info.recovered) return;
    writeStored(APP_CONFIG.dirtyKey, null);
    dirtyRef.current = false;
    showToast(
      'error',
      info.backedUp
        ? 'Data lokal di browser ini rusak dan tidak dapat dibaca. Salinan mentahnya diamankan (unduh dari Pengaturan & Backup). Data akan dimuat dari cloud setelah sinkronisasi.'
        : 'Data lokal di browser ini rusak dan tidak dapat dibaca, dan salinannya gagal diamankan (penyimpanan penuh). Data akan dimuat dari cloud setelah sinkronisasi.'
    );
  }, []);

  // Bersihkan sisa login lokal versi lama (hash kata sandi di browser) saat aplikasi dimuat
  useEffect(() => {
    APP_CONFIG.legacyKeys.forEach((k) => {
      try {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      } catch {
        // abaikan
      }
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(db));
      storageWarnedRef.current = false;
    } catch {
      if (!storageWarnedRef.current) {
        storageWarnedRef.current = true;
        showToast(
          'error',
          'Penyimpanan di browser GAGAL (kuota penuh atau mode privat). Perubahan terbaru bisa hilang jika halaman ditutup. Segera unduh backup JSON di Pengaturan.'
        );
      }
    }
  }, [db]);

  const markDirty = (v: boolean) => {
    dirtyRef.current = v;
    writeStored(APP_CONFIG.dirtyKey, v ? '1' : null);
  };

  const setCloudVersion = (v: number | null | undefined) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : null;
    cloudVersionRef.current = n;
    writeStored(APP_CONFIG.cloudVersionKey, n === null ? null : String(n));
  };

  const markSynced = () => {
    lastSyncOkRef.current = true;
    setSyncStatus('connected');
    setSyncDetail('');
    setLastSyncTime(formatJamID());
  };

  const notifySyncError = (detail: string, forceToast = false) => {
    lastSyncOkRef.current = false;
    setSyncStatus('error');
    setSyncDetail(detail);
    const now = Date.now();
    if (forceToast || now - lastErrorToastRef.current > 15000) {
      lastErrorToastRef.current = now;
      showToast('error', detail);
    }
  };

  const adoptCloud = (remote: WorkspaceDatabase, version: number) => {
    dbRef.current = remote;
    setDb(remote);
    setCloudVersion(version);
    markDirty(false);
    markSynced();
  };

  // Keluar dari aplikasi. Data lokal TIDAK dihapus; hanya sesi login yang dibuang.
  const performLogout = (notice?: string) => {
    clearAuthSession();
    pausedRef.current = null;
    setSyncStatus('idle');
    setSyncDetail('');
    setLoginNotice(notice || '');
    setIsAuthenticated(false);
  };

  // Mengembalikan pesan kesalahan, atau null jika berhasil.
  const handleLogin = async (email: string, password: string, remember: boolean): Promise<string | null> => {
    const url = settingsRef.current.appsScriptUrl || APP_CONFIG.defaultAppsScriptUrl;
    let res = await apiService.login(url, email, password);
    let recovered = false;
    // URL tersimpan tidak bisa dihubungi (404, jaringan, bukan JSON): coba sekali dengan URL bawaan aplikasi
    if (!res.success && isConnectionFailure(res.code) && url !== APP_CONFIG.defaultAppsScriptUrl) {
      const fallback = await apiService.login(APP_CONFIG.defaultAppsScriptUrl, email, password);
      if (fallback.success) {
        recovered = true;
      } else if (isConnectionFailure(fallback.code)) {
        fallback.message = `Tidak dapat menghubungi server, baik dengan URL tersimpan maupun URL bawaan. ${fallback.message}`;
      }
      res = fallback;
    }
    if (!res.success || !res.token || typeof res.expiresAt !== 'number') {
      return res.message || 'Login gagal. Silakan coba lagi.';
    }
    const saved = saveAuthSession({ token: res.token, email: res.email || email, expiresAt: res.expiresAt }, remember);
    if (!saved) return 'Browser tidak dapat menyimpan sesi login (mode privat atau penyimpanan penuh).';
    pausedRef.current = null;
    setLoginNotice('');
    setIsAuthenticated(true);
    showToast('success', 'Selamat datang kembali di MotoTeach Workspace!');
    if (recovered) {
      writeStored(APP_CONFIG.urlOverrideKey, null);
      const next = { ...settingsRef.current, appsScriptUrl: APP_CONFIG.defaultAppsScriptUrl };
      settingsRef.current = next;
      setSettings(next);
      showToast('info', 'URL Web App yang tersimpan tidak dapat dihubungi, jadi aplikasi kembali memakai URL bawaan.');
    }
    return null;
  };

  const handleLogout = () => {
    const token = getAuthToken();
    const url = settingsRef.current.appsScriptUrl;
    performLogout();
    if (token && url) {
      // Pencabutan sesi di server dilakukan sebisanya; sesi tetap kedaluwarsa otomatis di server.
      void apiService.logout(url, token);
    }
  };

  const handleChangePassword = async (oldPwd: string, newPwd: string): Promise<{ ok: boolean; message: string }> => {
    const url = settingsRef.current.appsScriptUrl;
    const res = await apiService.changePassword(url, getAuthToken(), oldPwd, newPwd);
    if (res.code === 'AUTH_FAILED') {
      performLogout('Sesi login berakhir. Silakan login kembali.');
      return { ok: false, message: res.message };
    }
    return { ok: res.success, message: res.message };
  };

  const handleFailure = (res: CloudResponse, manual: boolean) => {
    if (res.code === 'AUTH_FAILED') {
      performLogout('Sesi login berakhir atau dicabut. Silakan login kembali. Data lokal Anda tetap tersimpan di perangkat ini.');
      return;
    }
    if (res.code === 'EMPTY_PAYLOAD') {
      pausedRef.current = 'empty';
      notifySyncError(res.message, true);
      return;
    }
    const safe =
      res.code === 'NETWORK' || res.code === 'TIMEOUT' || res.code === 'INVALID_RESPONSE'
        ? ' Data tetap aman di perangkat ini dan tidak ada yang ditimpa di cloud.'
        : '';
    notifySyncError((res.message || 'Sinkronisasi gagal.') + safe, manual);
  };

  const resolveConflict = (remote: WorkspaceDatabase, remoteVersion: number) => {
    pausedRef.current = 'conflict';
    lastSyncOkRef.current = false;
    setSyncStatus('error');
    setSyncDetail('Data lokal dan cloud berbeda. Sinkronisasi ditunda sampai Anda memilih.');
    askConfirm(
      'Data Lokal dan Cloud Berbeda',
      'Perubahan di perangkat ini belum tersinkron, sedangkan data di Google Sheets sudah berubah (mungkin dari perangkat lain). ' +
        'Pilih "Pakai Data Cloud" untuk mengganti data di perangkat ini; salinan data lokal akan diunduh otomatis sebagai backup. ' +
        'Pilih "Simpan Lokal" untuk tetap memakai data lokal: cloud TIDAK akan ditimpa dan sinkronisasi otomatis ditunda sampai Anda menyelesaikannya di Pengaturan & Backup.',
      () => {
        if (!downloadDatabaseFile(dbRef.current, 'MotoTeach_Backup_Lokal_Sebelum_Ganti')) {
          showToast('error', 'Gagal membuat backup lokal, penggantian data dibatalkan.');
          return;
        }
        adoptCloud(remote, remoteVersion);
        pausedRef.current = null;
        showToast('info', 'Data cloud dipakai. Salinan data lokal sudah diunduh sebagai backup.');
      },
      { confirmLabel: 'Pakai Data Cloud', cancelLabel: 'Simpan Lokal' }
    );
  };

  // Dipanggil saat syncingRef sudah true.
  const pushLoop = async (manual: boolean, force: boolean) => {
    const s = settingsRef.current;
    let useForce = force;
    let last: CloudResponse | null = null;
    do {
      queuedRef.current = false;
      const counterBefore = changeCounterRef.current;
      const res = await apiService.pushDatabase(s.appsScriptUrl, dbRef.current, getAuthToken(), cloudVersionRef.current, {
        force: useForce,
        allowEmpty: allowEmptyRef.current,
      });
      useForce = false;
      last = res;
      if (!res.success) break;
      allowEmptyRef.current = false;
      setCloudVersion(res.version);
      if (changeCounterRef.current === counterBefore) markDirty(false);
      markSynced();
    } while (queuedRef.current);

    if (last && !last.success) {
      if (last.code === 'CONFLICT') {
        await reconcile(manual, false);
        return;
      }
      handleFailure(last, manual);
      return;
    }
    if (manual) showToast('success', 'Data berhasil disinkronkan ke Google Sheets!');
  };

  // Tarik data cloud lalu putuskan tindakan yang aman. Dipanggil saat syncingRef sudah true.
  const reconcile = async (manual: boolean, allowPush: boolean) => {
    const s = settingsRef.current;
    const pull = await apiService.pullDatabase(s.appsScriptUrl, getAuthToken());

    if (pull.code === 'EMPTY') {
      // Cloud TERBUKTI kosong (bukan gagal dibaca): aman untuk inisialisasi.
      setCloudVersion(0);
      if (!hasUserData(dbRef.current)) {
        markSynced();
        if (manual) showToast('info', 'Cloud dan perangkat ini sama-sama masih kosong.');
        return;
      }
      if (!allowPush) {
        notifySyncError('Data cloud berubah saat sinkronisasi berlangsung. Coba sinkronkan lagi.', manual);
        return;
      }
      await pushLoop(manual, false);
      return;
    }

    if (!pull.success) {
      handleFailure(pull, manual);
      return;
    }

    const remote = normalizeWorkspace(pull.data);
    if (!remote) {
      notifySyncError('Format data di cloud tidak dikenali. Tidak ada data yang diubah.', true);
      return;
    }

    const remoteVersion = typeof pull.version === 'number' ? pull.version : 0;
    const localVersion = cloudVersionRef.current;
    const local = dbRef.current;

    if (sameContent(remote, local)) {
      setCloudVersion(remoteVersion);
      markDirty(false);
      markSynced();
      if (manual) showToast('success', 'Data perangkat ini sudah sama dengan cloud.');
      return;
    }

    const localNeedsPush = dirtyRef.current || (localVersion === null && hasUserData(local));
    if (!localNeedsPush) {
      adoptCloud(remote, remoteVersion);
      if (manual) showToast('success', 'Data terbaru dari Google Sheets berhasil dimuat.');
      return;
    }

    if (localVersion !== null && localVersion === remoteVersion && allowPush) {
      await pushLoop(manual, false);
      return;
    }

    resolveConflict(remote, remoteVersion);
  };

  const withSyncLock = async (fn: () => Promise<void>, onBusy?: () => void) => {
    if (syncingRef.current) {
      queuedRef.current = true;
      if (onBusy) onBusy();
      return;
    }
    syncingRef.current = true;
    setSyncStatus('syncing');
    try {
      await fn();
    } catch (err: any) {
      notifySyncError(`Terjadi kesalahan tak terduga saat sinkronisasi: ${err?.message || String(err)}`, true);
    } finally {
      syncingRef.current = false;
      if (queuedRef.current && dirtyRef.current && !pausedRef.current && lastSyncOkRef.current) {
        queuedRef.current = false;
        setTimeout(() => {
          void autoSyncAfterEdit();
        }, 0);
      }
    }
  };

  const runSync = (manual: boolean): Promise<void> => {
    if (!settingsRef.current.appsScriptUrl) {
      if (manual) showToast('error', 'URL Google Apps Script belum diisi.');
      return Promise.resolve();
    }
    if (manual) pausedRef.current = null;
    return withSyncLock(
      () => reconcile(manual, true),
      () => {
        if (manual) showToast('info', 'Sinkronisasi sedang berjalan...');
      }
    );
  };

  const autoSyncAfterEdit = async () => {
    if (!settingsRef.current.appsScriptUrl) return;
    if (pausedRef.current) {
      notifySyncError(
        'Sinkronisasi otomatis ditunda. Perubahan tetap tersimpan di perangkat ini. Buka Pengaturan & Backup untuk menyelesaikannya.'
      );
      return;
    }
    if (cloudVersionRef.current === null) {
      // Belum pernah memastikan status cloud: wajib tarik dulu, jangan langsung menulis.
      await runSync(false);
      return;
    }
    await withSyncLock(() => pushLoop(false, false));
  };

  const handlePullFromCloud = async () => {
    const s = settingsRef.current;
    if (!s.appsScriptUrl) {
      showToast('error', 'Masukkan URL Apps Script terlebih dahulu');
      return;
    }
    await withSyncLock(
      async () => {
        const pull = await apiService.pullDatabase(s.appsScriptUrl, getAuthToken());
        if (pull.code === 'EMPTY') {
          setCloudVersion(0);
          markSynced();
          showToast('info', 'Cloud masih kosong. Tidak ada data yang ditarik.');
          return;
        }
        if (!pull.success) {
          handleFailure(pull, true);
          return;
        }
        const remote = normalizeWorkspace(pull.data);
        if (!remote) {
          notifySyncError('Format data di cloud tidak dikenali. Tidak ada data yang diubah.', true);
          return;
        }
        const remoteVersion = typeof pull.version === 'number' ? pull.version : 0;
        const apply = () => {
          if (dirtyRef.current && !downloadDatabaseFile(dbRef.current, 'MotoTeach_Backup_Lokal_Sebelum_Pull')) {
            showToast('error', 'Gagal membuat backup lokal, penarikan data dibatalkan.');
            return;
          }
          adoptCloud(remote, remoteVersion);
          pausedRef.current = null;
          showToast('success', 'Data berhasil ditarik dari Google Sheets!');
        };
        if (dirtyRef.current && !sameContent(remote, dbRef.current)) {
          setSyncStatus('idle');
          askConfirm(
            'Ganti Data Lokal dengan Data Cloud?',
            'Ada perubahan di perangkat ini yang belum tersinkron dan akan diganti oleh data cloud. Salinan data lokal akan diunduh otomatis sebagai backup.',
            apply,
            { confirmLabel: 'Ya, Ganti' }
          );
        } else {
          apply();
        }
      },
      () => showToast('info', 'Sinkronisasi sedang berjalan...')
    );
  };

  const handleForcePush = () => {
    const emptyWarning = hasUserData(dbRef.current)
      ? ''
      : ' PERINGATAN: data di perangkat ini KOSONG, sehingga cloud akan dikosongkan.';
    askConfirm(
      'Timpa Data Cloud dengan Data Lokal?',
      'Seluruh data di Google Sheets akan DIGANTI dengan data di perangkat ini, termasuk perubahan dari perangkat lain yang belum Anda ambil. ' +
        'Server menyimpan salinan data cloud sebelumnya di sheet RawSnapshotPrev. Lanjutkan hanya jika Anda yakin data di perangkat ini yang benar.' +
        emptyWarning,
      () => {
        pausedRef.current = null;
        void withSyncLock(
          () => pushLoop(true, true),
          () => showToast('info', 'Sinkronisasi sedang berjalan...')
        );
      },
      { confirmLabel: 'Ya, Timpa Cloud' }
    );
  };

  // Sinkronisasi otomatis saat login berhasil / aplikasi dibuka
  useEffect(() => {
    if (!isAuthenticated || !settings.appsScriptUrl || !settings.autoSyncOnLoad) return;
    void runSync(false);
  }, [isAuthenticated]);

  // Setelah kembali online, kirim perubahan yang tertunda
  useEffect(() => {
    const onOnline = () => {
      if (isAuthenticated && dirtyRef.current && !pausedRef.current) void autoSyncAfterEdit();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [isAuthenticated]);

  const updateDatabase = async (updater: (prev: WorkspaceDatabase) => WorkspaceDatabase, toastMsg?: string) => {
    const nextDb = cleanSpacesDeep({ ...updater(dbRef.current), lastUpdated: new Date().toISOString() });
    dbRef.current = nextDb;
    changeCounterRef.current += 1;
    markDirty(true);
    setDb(nextDb);
    if (toastMsg) showToast('success', toastMsg);
    await autoSyncAfterEdit();
  };

  const handleManualSync = () => runSync(true);

  const stats = useMemo(() => {
    const activeStudents = db.students.filter((s) => s.statusAktif === 'Aktif').length;
    const totalClasses = db.classes.length;
    const perangkatCount = db.modules.length + db.jobsheets.length + db.atps.length;
    const totalAssessments = db.assessments.length;
    const avgScore =
      db.grades.length > 0
        ? (db.grades.reduce((acc, g) => acc + Number(g.nilai || 0), 0) / db.grades.length).toFixed(1)
        : '0.0';
    return { activeStudents, totalClasses, perangkatCount, totalAssessments, avgScore };
  }, [db]);

  const navGroups: {
    group: string;
    items: { id: PageId; label: string; icon: React.ReactNode; badge?: number }[];
  }[] = [
    {
      group: 'UTAMA',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
        { id: 'identitas', label: 'Identitas Guru', icon: <UserCheck size={18} /> },
        { id: 'kalender', label: 'Kalender Pendidikan', icon: <CalendarIcon size={18} />, badge: db.calendar.length },
      ],
    },
    {
      group: 'DATA MASTER',
      items: [
        { id: 'kelas_siswa', label: 'Kelas & Peserta Didik', icon: <Users size={18} />, badge: db.students.length },
        { id: 'mapel', label: 'Mata Pelajaran', icon: <BookOpen size={18} />, badge: db.subjects.length },
      ],
    },
    {
      group: 'PERENCANAAN KURIKULUM',
      items: [
        { id: 'cp', label: 'Capaian Pembelajaran (CP)', icon: <Target size={18} />, badge: db.cps.length },
        { id: 'analisis_cp', label: 'Analisis CP', icon: <FileSearch size={18} />, badge: db.cpAnalyses.length },
        { id: 'tp', label: 'Tujuan Pembelajaran (TP)', icon: <ListChecks size={18} />, badge: db.tps.length },
        { id: 'atp', label: 'Alur Tujuan (ATP)', icon: <GitCommitHorizontal size={18} />, badge: db.atps.length },
        { id: 'prota', label: 'Program Tahunan (PROTA)', icon: <CalendarRange size={18} /> },
        { id: 'promes', label: 'Program Semester (PROMES)', icon: <CalendarDays size={18} /> },
      ],
    },
    {
      group: 'PERANGKAT & PELAKSANAAN',
      items: [
        { id: 'modul_ajar', label: 'Perencanaan Pembelajaran', icon: <FileText size={18} />, badge: db.modules.length },
        { id: 'jobsheet', label: 'Jobsheet & Bahan Ajar TSM', icon: <Wrench size={18} />, badge: db.jobsheets.length },
        { id: 'jurnal', label: 'Jurnal Mengajar', icon: <BookMarked size={18} />, badge: db.journals.length },
        { id: 'presensi', label: 'Presensi & Rekap', icon: <ClipboardCheck size={18} /> },
        { id: 'k3', label: 'Checklist K3 Praktik', icon: <ShieldCheck size={18} />, badge: db.k3Sessions.length },
        { id: 'logbook', label: 'Logbook Praktik', icon: <NotebookPen size={18} />, badge: db.logbookEntries.length },
      ],
    },
    {
      group: 'ASESMEN & EVALUASI',
      items: [
        { id: 'asesmen', label: 'Asesmen & Penilaian', icon: <Award size={18} />, badge: db.assessments.length },
        { id: 'analisis_hasil', label: 'Analisis Hasil Belajar', icon: <BarChart3 size={18} /> },
        { id: 'rekap_kompetensi', label: 'Rekap Kompetensi', icon: <TrendingUp size={18} /> },
        { id: 'remedial', label: 'Remedial & Pengayaan', icon: <HeartHandshake size={18} /> },
      ],
    },
    {
      group: 'SISTEM & BANTUAN',
      items: [
        { id: 'pengaturan', label: 'Pengaturan & Backup', icon: <Settings size={18} /> },
        { id: 'panduan', label: 'Panduan Setup & Backend', icon: <HelpCircle size={18} /> },
      ],
    },
  ];

  // Saat berpindah halaman (mis. lewat tombol alur atau menu avatar), buka kategori yang memuat halaman itu
  useEffect(() => {
    const owner = navGroups.find((g) => g.items.some((i) => i.id === activePage));
    if (owner && collapsedGroups[owner.group]) {
      const next = { ...collapsedGroups, [owner.group]: false };
      setCollapsedGroups(next);
      writeStored(APP_CONFIG.navGroupsKey, JSON.stringify(next));
    }
  }, [activePage]);

  // Berpindah halaman (termasuk lewat tombol kembali) menutup pratinjau cetak, menu profil, dan menu samping seluler
  useEffect(() => {
    setPrintPreview((p) => (p.open ? { open: false, title: '', content: null } : p));
    setProfileMenuOpen(false);
    setMobileDrawerOpen(false);
  }, [activePage]);

  const alurCounts: AlurCounts = {
    cp: db.cps.length,
    analisis_cp: db.cpAnalyses.length,
    tp: db.tps.length,
    atp: db.atps.length,
  };

  const currentNavLabel =
    navGroups.flatMap((g) => g.items).find((i) => i.id === activePage)?.label || 'Dashboard';

  const renderPageContent = () => {
    switch (activePage) {
      case 'dashboard':
        return (
          <DashboardView
            db={db}
            settings={settings}
            stats={stats}
            onNavigate={setActivePage}
            onLoadDemo={() => {
              const demo = createDemoDatabase();
              updateDatabase(() => demo, 'Data Demo Teknik Sepeda Motor berhasil dimuat!');
            }}
            onClearDemo={() => {
              updateDatabase(() => createEmptyDatabase(), 'Data demo berhasil dibersihkan.');
            }}
          />
        );
      case 'identitas':
        return (
          <TeacherIdentityView
            teacher={db.teacher}
            dark={dark}
            onSave={(updated) => {
              updateDatabase((prev) => ({ ...prev, teacher: updated }), 'Identitas guru dan sekolah berhasil disimpan!');
              setSettings((s) => ({ ...s, tahunAjaran: updated.tahunAjaran }));
            }}
          />
        );
      case 'kalender':
        return (
          <CalendarView
            events={db.calendar}
            semester={settings.semester}
            dark={dark}
            onAdd={(ev) => updateDatabase((prev) => ({ ...prev, calendar: [ev, ...prev.calendar] }), 'Agenda pendidikan ditambahkan')}
            onUpdate={(ev) =>
              updateDatabase(
                (prev) => ({ ...prev, calendar: prev.calendar.map((c) => (c.id === ev.id ? ev : c)) }),
                'Agenda pendidikan diperbarui'
              )
            }
            onDelete={(id) =>
              askConfirm('Hapus Agenda?', 'Agenda yang dihapus tidak dapat dikembalikan.', () =>
                updateDatabase((prev) => ({ ...prev, calendar: prev.calendar.filter((c) => c.id !== id) }), 'Agenda dihapus')
              )
            }
          />
        );
      case 'kelas_siswa':
        return (
          <ClassesStudentsView
            classes={db.classes}
            students={db.students}
            settings={settings}
            dark={dark}
            onAddClass={(cls) => updateDatabase((p) => ({ ...p, classes: [...p.classes, cls] }), 'Kelas berhasil ditambahkan')}
            onUpdateClass={(cls) =>
              updateDatabase(
                (p) => ({ ...p, classes: p.classes.map((c) => (c.id === cls.id ? cls : c)) }),
                'Data kelas diperbarui'
              )
            }
            onDeleteClass={(id) => {
              const cls = db.classes.find((c) => c.id === id);
              const history = usageText([
                [db.journals.filter((j) => j.classId === id).length, 'jurnal mengajar'],
                [db.assessments.filter((a) => a.classId === id).length, 'asesmen'],
                [db.attendances.filter((a) => a.classId === id).length, 'catatan presensi'],
                [db.modules.filter((m) => m.classId === id).length, 'perencanaan pembelajaran'],
                [db.k3Sessions.filter((k) => k.classId === id).length, 'sesi checklist K3'],
                [db.logbookEntries.filter((l) => l.classId === id).length, 'catatan logbook'],
              ]);
              if (history) {
                showToast('error', `Kelas "${cls?.namaKelas || ''}" tidak dapat dihapus karena masih dipakai: ${history}. Hapus atau pindahkan data tersebut dulu agar riwayat tidak hilang.`);
                return;
              }
              const studs = db.students.filter((s) => s.classId === id);
              const withHistory = studs.filter(
                (st) =>
                  db.grades.some((g) => g.studentId === st.id) ||
                  db.attendances.some((a) => a.studentId === st.id) ||
                  db.followUps.some((f) => f.studentId === st.id) ||
                  db.k3Sessions.some((k) => k.entries.some((e) => e.studentId === st.id)) ||
                  db.logbookEntries.some((l) => l.studentIds.includes(st.id))
              ).length;
              if (withHistory > 0) {
                showToast('error', `Kelas "${cls?.namaKelas || ''}" tidak dapat dihapus: ${withHistory} peserta didik di dalamnya sudah punya nilai, presensi, checklist K3, logbook, atau tindak lanjut. Pindahkan atau nonaktifkan mereka dulu.`);
                return;
              }
              if (studs.length > 0) {
                askConfirm(
                  'Hapus Kelas dan Peserta Didiknya?',
                  `Kelas ini memiliki ${studs.length} peserta didik tanpa riwayat nilai atau presensi. Kelas dan seluruh peserta didik di dalamnya akan dihapus.`,
                  () =>
                    updateDatabase(
                      (p) => ({ ...p, classes: p.classes.filter((c) => c.id !== id), students: p.students.filter((s) => s.classId !== id) }),
                      'Kelas dan peserta didiknya dihapus'
                    ),
                  { confirmLabel: 'Ya, Hapus Semua' }
                );
                return;
              }
              askConfirm('Hapus Kelas?', 'Data kelas ini akan dihapus.', () =>
                updateDatabase((p) => ({ ...p, classes: p.classes.filter((c) => c.id !== id) }), 'Kelas dihapus')
              );
            }}
            onAddStudent={(st) => updateDatabase((p) => ({ ...p, students: [...p.students, st] }), 'Peserta didik ditambahkan')}
            onUpdateStudent={(st) =>
              updateDatabase(
                (p) => ({ ...p, students: p.students.map((s) => (s.id === st.id ? st : s)) }),
                'Data peserta didik diperbarui'
              )
            }
            onBulkImportStudents={(list) =>
              updateDatabase((p) => ({ ...p, students: [...p.students, ...list] }), `${list.length} peserta didik berhasil diimpor`)
            }
            onDeleteStudent={(id) => {
              const st = db.students.find((x) => x.id === id);
              const used = usageText([
                [db.grades.filter((g) => g.studentId === id).length, 'nilai'],
                [db.attendances.filter((a) => a.studentId === id).length, 'catatan presensi'],
                [db.followUps.filter((f) => f.studentId === id).length, 'program remedial/pengayaan'],
                [db.k3Sessions.filter((k) => k.entries.some((e) => e.studentId === id)).length, 'sesi checklist K3'],
                [db.logbookEntries.filter((l) => l.studentIds.includes(id)).length, 'catatan logbook'],
              ]);
              if (used) {
                showToast('error', `${st?.namaLengkap || 'Peserta didik'} tidak dapat dihapus karena punya ${used}. Gunakan tombol Nonaktifkan agar riwayat tetap terjaga.`);
                return;
              }
              askConfirm('Hapus Peserta Didik?', 'Data peserta didik akan dihapus permanen.', () =>
                updateDatabase((p) => ({ ...p, students: p.students.filter((s) => s.id !== id) }), 'Peserta didik dihapus')
              );
            }}
          />
        );
      case 'mapel':
        return (
          <SubjectsView
            subjects={db.subjects}
            settings={settings}
            dark={dark}
            onAdd={(sub) => updateDatabase((p) => ({ ...p, subjects: [...p.subjects, sub] }), 'Mata pelajaran ditambahkan')}
            onUpdate={(sub) =>
              updateDatabase(
                (p) => ({ ...p, subjects: p.subjects.map((s) => (s.id === sub.id ? sub : s)) }),
                'Mata pelajaran diperbarui'
              )
            }
            onDelete={(id) => {
              const sub = db.subjects.find((x) => x.id === id);
              const used = usageText([
                [db.cps.filter((x) => x.subjectId === id).length, 'CP'],
                [db.cpAnalyses.filter((x) => x.subjectId === id).length, 'baris analisis CP'],
                [db.tps.filter((x) => x.subjectId === id).length, 'TP'],
                [db.atps.filter((x) => x.subjectId === id).length, 'ATP'],
                [db.protas.filter((x) => x.subjectId === id).length, 'baris PROTA'],
                [db.promes.filter((x) => x.subjectId === id).length, 'baris PROMES'],
                [db.modules.filter((x) => x.subjectId === id).length, 'perencanaan pembelajaran'],
                [db.journals.filter((x) => x.subjectId === id).length, 'jurnal mengajar'],
                [db.assessments.filter((x) => x.subjectId === id).length, 'asesmen'],
              ]);
              if (used) {
                showToast('error', `Mata pelajaran "${sub?.namaMapel || ''}" tidak dapat dihapus karena masih dipakai: ${used}. Hapus atau pindahkan data tersebut dulu.`);
                return;
              }
              askConfirm('Hapus Mata Pelajaran?', 'Yakin menghapus mata pelajaran ini?', () =>
                updateDatabase((p) => ({ ...p, subjects: p.subjects.filter((s) => s.id !== id) }), 'Mata pelajaran dihapus')
              );
            }}
            onApplyPreset={() => {
              const targets = db.subjects.filter((x) => kktpPresetFor(x.namaMapel));
              if (targets.length === 0) {
                showToast('info', 'Tidak ada mata pelajaran yang namanya cocok dengan formulir KKTP 2026.');
                return;
              }
              askConfirm(
                'Terapkan Acuan KKTP 2026?',
                `KKM/TKM dari Formulir Kesepakatan (15 Juni 2026) akan diisikan ke ${targets.length} mata pelajaran: ${targets.map((x) => x.namaMapel).join('; ')}. KKM/TKM yang sudah ada pada mata pelajaran itu diganti. Asesmen yang sudah dibuat tidak berubah.`,
                () =>
                  updateDatabase(
                    (p) => ({
                      ...p,
                      subjects: p.subjects.map((x) => {
                        const pr = kktpPresetFor(x.namaMapel);
                        return pr ? { ...x, kktpTingkat: { ...pr.values } } : x;
                      }),
                    }),
                    `Acuan KKTP 2026 diterapkan ke ${targets.length} mata pelajaran`
                  ),
                { confirmLabel: 'Ya, Terapkan' }
              );
            }}
          />
        );
      case 'cp':
        return (
          <CPView
            cps={db.cps}
            subjects={db.subjects}
            dark={dark}
            counts={alurCounts}
            onNavigate={setActivePage}
            onAdd={(cp) => updateDatabase((p) => ({ ...p, cps: [...p.cps, cp] }), 'Capaian Pembelajaran berhasil disimpan')}
            onUpdate={(cp) =>
              updateDatabase(
                (p) => ({ ...p, cps: p.cps.map((c) => (c.id === cp.id ? cp : c)) }),
                'Capaian Pembelajaran diperbarui'
              )
            }
            onDelete={(id) =>
              askConfirm('Hapus CP?', 'Hapus data Capaian Pembelajaran ini?', () =>
                updateDatabase((p) => ({ ...p, cps: p.cps.filter((c) => c.id !== id) }), 'CP dihapus')
              )
            }
          />
        );
      case 'analisis_cp':
        return (
          <CPAnalysisView
            analyses={db.cpAnalyses}
            cps={db.cps}
            subjects={db.subjects}
            tps={db.tps}
            counts={alurCounts}
            dark={dark}
            onNavigate={setActivePage}
            onAddMany={(list) =>
              updateDatabase(
                (p) => ({ ...p, cpAnalyses: [...p.cpAnalyses, ...list] }),
                list.length > 1 ? `${list.length} baris analisis CP berhasil disimpan` : 'Analisis CP berhasil disimpan'
              )
            }
            onUpdate={(an) =>
              updateDatabase(
                (p) =>
                  resyncAtps(
                    { ...p, cpAnalyses: p.cpAnalyses.map((a) => (a.id === an.id ? an : a)) },
                    p.tps.filter((tp) => tp.analysisIds.includes(an.id)).map((tp) => tp.id)
                  ),
                'Analisis CP diperbarui'
              )
            }
            onDelete={(id) => {
              const used = db.tps.filter((tp) => tp.analysisIds.includes(id)).length;
              askConfirm(
                'Hapus Baris Analisis CP?',
                used > 0
                  ? `Baris analisis ini menjadi dasar ${used} Tujuan Pembelajaran. TP tidak ikut terhapus, tetapi tautannya ke analisis ini dilepas.`
                  : 'Baris analisis ini akan dihapus.',
                () =>
                  updateDatabase(
                    (p) =>
                      resyncAtps(
                        {
                          ...p,
                          cpAnalyses: p.cpAnalyses.filter((a) => a.id !== id),
                          tps: p.tps.map((tp) => ({ ...tp, analysisIds: tp.analysisIds.filter((x) => x !== id) })),
                        },
                        p.tps.filter((tp) => tp.analysisIds.includes(id)).map((tp) => tp.id)
                      ),
                    'Analisis CP dihapus'
                  )
              );
            }}
          />
        );
      case 'tp':
        return (
          <TPView
            tps={db.tps}
            analyses={db.cpAnalyses}
            subjects={db.subjects}
            atps={db.atps}
            counts={alurCounts}
            dark={dark}
            onNavigate={setActivePage}
            onAdd={(tp) => updateDatabase((p) => ({ ...p, tps: [...p.tps, tp] }), 'Tujuan Pembelajaran berhasil disimpan')}
            onUpdate={(tp) =>
              updateDatabase(
                (p) => resyncAtps({ ...p, tps: p.tps.map((x) => (x.id === tp.id ? tp : x)) }, [tp.id]),
                'Tujuan Pembelajaran diperbarui (ATP terkait ikut diselaraskan)'
              )
            }
            onDelete={(id) => {
              if (db.atps.some((a) => a.tpId === id)) {
                showToast('error', 'TP ini sudah dipakai di ATP. Hapus dari ATP terlebih dahulu.');
                return;
              }
              askConfirm('Hapus Tujuan Pembelajaran?', 'TP ini akan dihapus dari daftar TP.', () =>
                updateDatabase((p) => ({ ...p, tps: p.tps.filter((x) => x.id !== id) }), 'Tujuan Pembelajaran dihapus')
              );
            }}
          />
        );
      case 'atp':
        return (
          <ATPView
            atps={db.atps}
            tps={db.tps}
            subjects={db.subjects}
            analyses={db.cpAnalyses}
            settings={settings}
            dark={dark}
            counts={alurCounts}
            onNavigate={setActivePage}
            onAddMany={(items) =>
              updateDatabase(
                (p) => ({
                  ...p,
                  atps: [...p.atps, ...items.map((it, i) => ({ ...it, urutan: p.atps.length + i + 1 }))],
                }),
                items.length > 1 ? `${items.length} TP ditambahkan ke ATP` : 'TP ditambahkan ke ATP'
              )
            }
            onUpdate={(item) =>
              updateDatabase((p) => ({ ...p, atps: p.atps.map((a) => (a.id === item.id ? item : a)) }), 'Pengaturan ATP diperbarui')
            }
            onReorder={(nextAtps) => updateDatabase((p) => ({ ...p, atps: nextAtps }), 'Urutan ATP diperbarui')}
            onDelete={(id) => {
              const used = usageText([
                [db.protas.filter((x) => x.atpId === id).length, 'baris PROTA'],
                [db.promes.filter((x) => x.atpId === id).length, 'baris PROMES'],
                [db.modules.filter((x) => x.atpId === id).length, 'perencanaan pembelajaran'],
              ]);
              if (used) {
                showToast('error', `TP ini tidak dapat dilepas dari ATP karena masih dipakai: ${used}. Hapus atau ubah data tersebut dulu.`);
                return;
              }
              askConfirm('Hapus dari ATP?', 'TP dilepas dari alur ini. TP tetap tersimpan di daftar Tujuan Pembelajaran.', () =>
                updateDatabase((p) => ({ ...p, atps: p.atps.filter((a) => a.id !== id) }), 'TP dihapus dari ATP')
              );
            }}
            onOpenPrint={(title, content) => setPrintPreview({ open: true, title, content })}
          />
        );
      case 'prota':
        return (
          <ProtaView
            protas={db.protas}
            atps={db.atps}
            subjects={db.subjects}
            teacher={db.teacher}
            settings={settings}
            dark={dark}
            onAdd={(item) => updateDatabase((p) => ({ ...p, protas: [...p.protas, item] }), 'Program Tahunan disimpan')}
            onUpdate={(item) =>
              updateDatabase(
                (p) => ({ ...p, protas: p.protas.map((x) => (x.id === item.id ? item : x)) }),
                'Program Tahunan diperbarui'
              )
            }
            onDelete={(id) =>
              updateDatabase((p) => ({ ...p, protas: p.protas.filter((x) => x.id !== id) }), 'Baris PROTA dihapus')
            }
            onOpenPrint={(title, content) => setPrintPreview({ open: true, title, content })}
          />
        );
      case 'promes':
        return (
          <PromesView
            promes={db.promes}
            protas={db.protas}
            atps={db.atps}
            subjects={db.subjects}
            teacher={db.teacher}
            settings={settings}
            dark={dark}
            onAdd={(item) => updateDatabase((p) => ({ ...p, promes: [...p.promes, item] }), 'Jadwal PROMES ditambahkan')}
            onUpdate={(item) =>
              updateDatabase(
                (p) => ({ ...p, promes: p.promes.map((x) => (x.id === item.id ? item : x)) }),
                'Jadwal PROMES diperbarui'
              )
            }
            onDelete={(id) =>
              updateDatabase((p) => ({ ...p, promes: p.promes.filter((x) => x.id !== id) }), 'Item PROMES dihapus')
            }
            onOpenPrint={(title, content) => setPrintPreview({ open: true, title, content })}
          />
        );
      case 'modul_ajar':
        return (
          <TeachingModuleView
            modules={db.modules}
            subjects={db.subjects}
            classes={db.classes}
            atps={db.atps}
            tps={db.tps}
            analyses={db.cpAnalyses}
            cps={db.cps}
            teacher={db.teacher}
            settings={settings}
            dark={dark}
            onSave={(mod) =>
              updateDatabase((p) => {
                const exists = p.modules.some((m) => m.id === mod.id);
                return {
                  ...p,
                  modules: exists ? p.modules.map((m) => (m.id === mod.id ? mod : m)) : [mod, ...p.modules],
                };
              }, 'Perencanaan Pembelajaran berhasil disimpan!')
            }
            onDelete={(id) =>
              askConfirm('Hapus Perencanaan Pembelajaran?', 'Perencanaan pembelajaran yang dihapus tidak dapat dipulihkan.', () =>
                updateDatabase((p) => ({ ...p, modules: p.modules.filter((m) => m.id !== id) }), 'Perencanaan pembelajaran dihapus')
              )
            }
            onOpenPrint={(title, content, opts) => setPrintPreview({ open: true, title, content, kop: opts?.kop })}
          />
        );
      case 'jobsheet':
        return (
          <JobsheetView
            jobsheets={db.jobsheets}
            subjects={db.subjects}
            teacher={db.teacher}
            dark={dark}
            onSave={(js) =>
              updateDatabase((p) => {
                const exists = p.jobsheets.some((j) => j.id === js.id);
                return {
                  ...p,
                  jobsheets: exists ? p.jobsheets.map((j) => (j.id === js.id ? js : j)) : [js, ...p.jobsheets],
                };
              }, 'Jobsheet Praktik TSM berhasil disimpan!')
            }
            onDelete={(id) =>
              askConfirm('Hapus Jobsheet?', 'Hapus jobsheet praktik bengkel ini?', () =>
                updateDatabase((p) => ({ ...p, jobsheets: p.jobsheets.filter((j) => j.id !== id) }), 'Jobsheet dihapus')
              )
            }
            onOpenPrint={(title, content) => setPrintPreview({ open: true, title, content })}
          />
        );
      case 'jurnal':
        return (
          <JournalView
            journals={db.journals}
            classes={db.classes}
            subjects={db.subjects}
            atps={db.atps}
            teacher={db.teacher}
            dark={dark}
            onAdd={(j) => updateDatabase((p) => ({ ...p, journals: [j, ...p.journals] }), 'Jurnal mengajar tersimpan')}
            onUpdate={(item) =>
  updateDatabase(
    (p) => ({ ...p, journals: p.journals.map((j) => (j.id === item.id ? item : j)) }),
    'Jurnal mengajar diperbarui'
  )
}
            onDelete={(id) =>
              askConfirm('Hapus Jurnal?', 'Hapus entri jurnal mengajar ini?', () =>
                updateDatabase((p) => ({ ...p, journals: p.journals.filter((j) => j.id !== id) }), 'Jurnal dihapus')
              )
            }
            onOpenPrint={(title, content) => setPrintPreview({ open: true, title, content })}
          />
        );
      case 'presensi':
        return (
          <AttendanceView
            attendances={db.attendances}
            classes={db.classes}
            students={db.students}
            dark={dark}
            onOpenPrint={(title, content) => setPrintPreview({ open: true, title, content })}
            onSaveBatch={(tanggal, classId, records) =>
              updateDatabase((p) => {
                const filtered = p.attendances.filter(
                  (a) => !(a.tanggal === tanggal && a.classId === classId)
                );
                return { ...p, attendances: [...filtered, ...records] };
              }, `Presensi tanggal ${tanggal} berhasil disimpan & disinkronkan ke Google Sheets!`)
            }
          />
        );
      case 'k3':
        return (
          <K3ChecklistView
            sessions={db.k3Sessions}
            classes={db.classes}
            students={db.students}
            jobsheets={db.jobsheets}
            assessments={db.assessments}
            dark={dark}
            onOpenPrint={(title, content) => setPrintPreview({ open: true, title, content })}
            onSave={(session) =>
              updateDatabase(
                (p) => ({ ...p, k3Sessions: upsertK3Session(p.k3Sessions, session) }),
                `Checklist K3 tanggal ${session.tanggal} berhasil disimpan`
              )
            }
            onDelete={(id) =>
              askConfirm('Hapus Sesi K3?', 'Seluruh penilaian dan temuan K3 pada sesi ini akan dihapus.', () =>
                updateDatabase((p) => ({ ...p, k3Sessions: p.k3Sessions.filter((k) => k.id !== id) }), 'Sesi K3 dihapus')
              )
            }
          />
        );
      case 'logbook':
        return (
          <LogbookView
            entries={db.logbookEntries}
            classes={db.classes}
            students={db.students}
            jobsheets={db.jobsheets}
            dark={dark}
            onOpenPrint={(title, content) => setPrintPreview({ open: true, title, content })}
            onSave={(entry) =>
              updateDatabase(
                (p) => ({ ...p, logbookEntries: upsertLogbookEntry(p.logbookEntries, entry) }),
                `Catatan logbook tanggal ${entry.tanggal} berhasil disimpan`
              )
            }
            onDelete={(id) =>
              askConfirm('Hapus Catatan Logbook?', 'Catatan praktik ini akan dihapus permanen.', () =>
                updateDatabase((p) => ({ ...p, logbookEntries: p.logbookEntries.filter((l) => l.id !== id) }), 'Catatan logbook dihapus')
              )
            }
          />
        );
      case 'asesmen':
        return (
          <AssessmentView
            assessments={db.assessments}
            grades={db.grades}
            classes={db.classes}
            students={db.students}
            subjects={db.subjects}
            atps={db.atps}
            defaultKktp={settings.kktpDefault}
            dark={dark}
            onAddAssessment={(asm) =>
              updateDatabase((p) => ({ ...p, assessments: [asm, ...p.assessments] }), 'Asesmen baru berhasil dibuat')
            }
            onUpdate={(item) =>
  updateDatabase(
    (p) => ({ ...p, assessments: p.assessments.map((a) => (a.id === item.id ? item : a)) }),
    'Data asesmen diperbarui'
  )
}
            onSaveGrades={(assessmentId, newGrades) =>
              updateDatabase((p) => {
                const others = p.grades.filter((g) => g.assessmentId !== assessmentId);
                return { ...p, grades: [...others, ...newGrades] };
              }, 'Nilai peserta didik berhasil disimpan & dihitung!')
            }
            onDeleteAssessment={(id) =>
              askConfirm('Hapus Asesmen?', 'Asesmen dan seluruh nilai terkait akan dihapus.', () =>
                updateDatabase(
                  (p) => ({
                    ...p,
                    assessments: p.assessments.filter((a) => a.id !== id),
                    grades: p.grades.filter((g) => g.assessmentId !== id),
                  }),
                  'Asesmen dihapus'
                )
              )
            }
          />
        );
      case 'rekap_kompetensi':
        return (
          <CompetencyRecapView
            classes={db.classes}
            students={db.students}
            assessments={db.assessments}
            grades={db.grades}
            atps={db.atps}
            subjects={db.subjects}
            k3Sessions={db.k3Sessions}
            logbookEntries={db.logbookEntries}
            followUps={db.followUps}
            defaultKktp={settings.kktpDefault}
            dark={dark}
            onNavigate={setActivePage}
            onOpenPrint={(title, content) => setPrintPreview({ open: true, title, content })}
          />
        );
      case 'analisis_hasil':
        return (
          <LearningAnalysisView
            assessments={db.assessments}
            grades={db.grades}
            students={db.students}
            classes={db.classes}
            kktpDefault={settings.kktpDefault}
            onUpdateKktp={(val) => setSettings((s) => ({ ...s, kktpDefault: val }))}
            dark={dark}
          />
        );
      case 'remedial':
        return (
          <FollowUpView
            followUps={db.followUps}
            students={db.students}
            assessments={db.assessments}
            grades={db.grades}
            kktpDefault={settings.kktpDefault}
            dark={dark}
            onAdd={(fu) => updateDatabase((p) => ({ ...p, followUps: [fu, ...p.followUps] }), 'Program tindak lanjut disimpan')}
            onUpdate={(item) =>
        updateDatabase(
          (p) => ({
            ...p,
            followUps: p.followUps.map((f) => (f.id === item.id ? item : f)),
          }),
          'Program tindak lanjut diperbarui'
        )
      }
            onDelete={(id) =>
              updateDatabase((p) => ({ ...p, followUps: p.followUps.filter((f) => f.id !== id) }), 'Data tindak lanjut dihapus')
            }
          />
        );
      case 'pengaturan':
        return (
          <SettingsBackupView
            settings={settings}
            db={db}
            syncStatus={syncStatus}
            lastSyncTime={lastSyncTime}
            syncDetail={syncDetail}
            onUpdateSettings={(raw) => {
              // URL hanya disimpan sebagai "penggantian" bila sengaja berbeda dari URL bawaan aplikasi
              const typed = (raw.appsScriptUrl || '').trim();
              const isCustom = !!typed && typed !== APP_CONFIG.defaultAppsScriptUrl;
              writeStored(APP_CONFIG.urlOverrideKey, isCustom ? typed : null);
              const next = { ...raw, appsScriptUrl: isCustom ? typed : APP_CONFIG.defaultAppsScriptUrl };
              const connectionChanged = next.appsScriptUrl !== settings.appsScriptUrl;
              settingsRef.current = next;
              setSettings(next);
              pausedRef.current = null;
              showToast('success', 'Pengaturan workspace disimpan');
              if (connectionChanged && next.appsScriptUrl) {
                setTimeout(() => {
                  void runSync(false);
                }, 0);
              }
            }}
            accountEmail={readAuthSession()?.email || ''}
            onChangePassword={handleChangePassword}
            onTestConnection={async (url) => {
              const res = await apiService.testConnection(url, getAuthToken());
              if (res.ok) {
                showToast('success', `${res.message} (${res.latencyMs} ms)`);
              } else {
                showToast('error', res.message);
              }
            }}
            onSyncNow={handleManualSync}
            onPullFromCloud={handlePullFromCloud}
            onForcePush={handleForcePush}
            onRestoreDatabase={(restored, summary, warnings) =>
              askConfirm(
                'Pulihkan Database dari File Backup?',
                `File berisi: ${summary}. Data saat ini akan DIGANTI oleh isi file ini. Salinan data saat ini diunduh otomatis lebih dulu sebagai backup.` +
                  (warnings.length ? ` Catatan: ${warnings.join(' ')}` : '') +
                  ' Lanjutkan?',
                () => {
                  if (!downloadDatabaseFile(dbRef.current, 'MotoTeach_Backup_Sebelum_Restore')) {
                    showToast('error', 'Gagal membuat backup data saat ini. Pemulihan dibatalkan dan data Anda tidak diubah.');
                    return;
                  }
                  void updateDatabase(() => restored, 'Pemulihan database dari backup JSON berhasil!');
                },
                { confirmLabel: 'Ya, Pulihkan' }
              )
            }
            onResetLocal={() =>
              askConfirm(
                'Reset Seluruh Data Lokal?',
                'Semua data di browser ini akan dikosongkan. Pastikan Anda sudah melakukan backup terlebih dahulu.',
                () => {
                  const empty = createEmptyDatabase();
                  dbRef.current = empty;
                  setDb(empty);
                  // Perangkat ini kini kosong: lupakan versi cloud agar perubahan berikutnya
                  // tidak menimpa data cloud tanpa pemeriksaan terlebih dahulu.
                  setCloudVersion(null);
                  markDirty(false);
                  pausedRef.current = null;
                  showToast('info', 'Workspace lokal telah direset ke kondisi kosong. Data di cloud tidak diubah.');
                }
              )
            }
          />
        );
      case 'panduan':
        return <SetupGuideView dark={dark} onCopySuccess={(label) => showToast('success', `${label} berhasil disalin ke clipboard!`)} />;
      default:
        return null;
    }
  };

  if (!isAuthenticated) {
    return (
      <LoginPage
        dark={dark}
        onToggleDark={() => setSettings((s) => ({ ...s, darkMode: !s.darkMode }))}
        notice={loginNotice}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <div
      className={`mt-app-root ${printPreview.open ? 'mt-printing' : ''} min-h-screen flex transition-colors duration-200 font-sans ${
        dark ? 'bg-[#0B1324] text-slate-100' : 'bg-[#F6F7FB] text-[#202633]'
      }`}
    >
      {mobileDrawerOpen && (
        <div
          className="mt-noprint fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-xs"
          onClick={() => setMobileDrawerOpen(false)}
        />
      )}

      {/* SIDEBAR KIRI */}
      <aside
        className={`mt-noprint fixed lg:sticky top-0 left-0 z-50 h-screen flex flex-col transition-all duration-300 select-none ${
          dark ? 'bg-[#0F1B33] border-r border-slate-800' : 'bg-[#173B70] text-white'
        } ${sidebarCollapsed ? 'lg:w-20' : 'lg:w-72'} ${
          mobileDrawerOpen ? 'translate-x-0 w-72' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-sm">
              <SchoolLogo size={32} />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <h1 className="font-bold text-base tracking-tight text-white truncate">
                  {APP_CONFIG.appName}
                </h1>
                <p className="text-[11px] text-blue-200 truncate">
                  {APP_CONFIG.appSubtitle}
                </p>
              </div>
            )}
          </div>
          <button
            onClick={() => setMobileDrawerOpen(false)}
            className="lg:hidden p-2 rounded-lg text-white/80 hover:bg-white/10"
            aria-label="Tutup Menu"
          >
            <X size={20} />
          </button>
        </div>

        {!sidebarCollapsed && (
          <div className="mx-3 mt-3 p-3 rounded-xl bg-white/10 border border-white/10">
            <p className="text-xs font-semibold text-white truncate">
              {APP_CONFIG.schoolDefault.namaSekolahSingkat}
            </p>
            <p className="text-[11px] text-blue-200 mt-0.5">
              T.A. {settings.tahunAjaran} • Sem. {settings.semester}
            </p>
          </div>
        )}

        <style>{`.mt-hide-scrollbar{scrollbar-width:none;-ms-overflow-style:none}.mt-hide-scrollbar::-webkit-scrollbar{display:none}`}</style>
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5 mt-hide-scrollbar">
          {navGroups.map((group) => {
            // Saat sidebar diperkecil (hanya ikon), semua item tetap tampil karena judul kategori disembunyikan
            const open = sidebarCollapsed || !collapsedGroups[group.group];
            const panelId = `nav-group-${group.group.replace(/[^A-Za-z]+/g, '-').toLowerCase()}`;
            return (
            <div key={group.group}>
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.group)}
                  aria-expanded={open}
                  aria-controls={panelId}
                  className="w-full flex items-center justify-between px-3 mb-1.5 min-h-[32px] rounded-lg text-[10px] font-bold tracking-wider uppercase text-blue-200/70 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <span>{group.group}</span>
                  <ChevronDown size={14} className={`transition-transform ${open ? '' : '-rotate-90'}`} />
                </button>
              )}
              {open && (
              <div id={panelId} className="space-y-1">
                {group.items.map((item) => {
                  const active = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActivePage(item.id);
                        setMobileDrawerOpen(false);
                      }}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all min-h-[44px] ${
                        active
                          ? 'bg-white text-[#173B70] font-semibold shadow-sm'
                          : 'text-blue-100 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={active ? 'text-[#173B70]' : 'text-blue-200'}>{item.icon}</span>
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </div>
                      {!sidebarCollapsed && typeof item.badge === 'number' && item.badge > 0 && (
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                            active ? 'bg-[#173B70]/10 text-[#173B70]' : 'bg-white/15 text-white'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              )}
            </div>
            );
          })}
        </nav>

        <div className="hidden lg:flex p-3 border-t border-white/10 items-center justify-end gap-2">
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:flex p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors ml-auto"
            title={sidebarCollapsed ? 'Perluas Sidebar' : 'Perkecil Sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA */}
      <div className="mt-noprint flex-1 flex flex-col min-w-0">
        <header
          className={`sticky top-0 z-30 border-b px-4 sm:px-6 py-3 flex items-center justify-between gap-3 backdrop-blur-md ${
            dark ? 'bg-[#0F1B33]/90 border-slate-800' : 'bg-white/90 border-slate-200/80'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2.5 rounded-xl border border-slate-300/60 dark:border-slate-700 min-h-[44px] min-w-[44px] flex items-center justify-center"
              aria-label="Buka Menu"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span>Digital Workspace</span>
                <span>/</span>
                <span className="truncate">{currentNavLabel}</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold truncate">{currentNavLabel}</h2>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={handleManualSync}
              title={`Status: ${syncStatus} (${lastSyncTime})${syncDetail ? ' — ' + syncDetail : ''} — Klik untuk sinkronkan`}
              className={`hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium border transition-colors ${
                syncStatus === 'connected'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                  : syncStatus === 'syncing'
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : syncStatus === 'error'
                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                  : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-slate-800 dark:text-amber-300 dark:border-slate-700'
              }`}
            >
              {syncStatus === 'connected' ? <Cloud size={15} /> : syncStatus === 'error' ? <AlertTriangle size={15} /> : <Database size={15} />}
              <span>
                {syncStatus === 'connected'
                  ? `Cloud Aktif (${lastSyncTime})`
                  : syncStatus === 'syncing'
                  ? 'Menyinkronkan...'
                  : syncStatus === 'error'
                  ? 'Gagal Sinkron'
                  : 'Sinkronisasi Siap'}
              </span>
            </button>

            <div className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#173B70]/10 text-[#173B70] dark:bg-blue-900/40 dark:text-blue-200">
              <CalendarIcon size={14} />
              <span>T.A. {settings.tahunAjaran} ({settings.semester})</span>
            </div>

            <button
              onClick={() => setSettings((s) => ({ ...s, darkMode: !s.darkMode }))}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
              title={dark ? 'Mode Terang' : 'Mode Gelap'}
            >
              {dark ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-slate-600" />}
            </button>

            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o: boolean) => !o)}
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                className="w-10 h-10 rounded-full bg-[#173B70] text-white font-bold text-sm flex items-center justify-center shadow-xs overflow-hidden border-2 border-[#178C8C]"
                title="Menu Profil"
              >
                {db.teacher.fotoUrl ? (
                  <img src={db.teacher.fotoUrl} alt="Foto Guru" className="w-full h-full object-cover" />
                ) : (
                  (db.teacher.namaLengkap || 'G').charAt(0).toUpperCase()
                )}
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className={`absolute right-0 mt-2 w-64 rounded-2xl border shadow-xl z-50 overflow-hidden ${
                    dark ? 'bg-[#13203B] border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700">
                    <p className="text-sm font-bold truncate">{db.teacher.namaLengkap || 'Guru'}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{readAuthSession()?.email || '-'}</p>
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setActivePage('identitas');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-left min-h-[44px] hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <UserCheck size={16} className="text-[#178C8C]" /> Profil & Identitas Guru
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setActivePage('pengaturan');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-left min-h-[44px] hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <KeyRound size={16} className="text-[#178C8C]" /> Ubah Kata Sandi
                    </button>
                    <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleLogout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm text-left min-h-[44px] text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <LogOut size={16} /> Keluar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {db.isDemoData && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200 font-medium">
              <AlertTriangle size={16} className="shrink-0 text-amber-600" />
              <span>
                Anda sedang melihat <strong>DATA DEMO</strong> contoh administrasi Teknik Sepeda Motor. Anda dapat menghapusnya kapan saja untuk mulai mengisi data asli.
              </span>
            </div>
            <button
              onClick={() =>
                askConfirm('Hapus Data Demo?', 'Seluruh data demo akan dihapus dan workspace menjadi kosong.', () => {
                  allowEmptyRef.current = true; // penghapusan disengaja: izinkan push data kosong
                  void updateDatabase(() => createEmptyDatabase(), 'Data demo dihapus.');
                })
              }
              className="px-3 py-1 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 transition-colors"
            >
              Bersihkan Data Demo
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {renderPageContent()}
        </main>
      </div>

      {/* TOAST NOTIFICATIONS */}
      <div className="mt-noprint fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-3 p-3.5 rounded-2xl shadow-lg border text-sm font-medium transition-all ${
              t.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : t.type === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : 'bg-[#173B70] text-white border-blue-700'
            }`}
          >
            {t.type === 'success' ? <CheckCircle2 size={18} /> : t.type === 'error' ? <AlertTriangle size={18} /> : <Info size={18} />}
            <span className="flex-1">{t.text}</span>
          </div>
        ))}
      </div>

      {/* CONFIRMATION DIALOG */}
      {confirmModal.open && (
        <div className="mt-noprint fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div
            className={`max-w-md w-full rounded-2xl p-6 shadow-2xl border ${
              dark ? 'bg-[#152238] border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center gap-3 text-amber-600 mb-3">
              <AlertTriangle size={24} />
              <h3 className="text-lg font-bold">{confirmModal.title}</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">{confirmModal.message}</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  if (confirmModal.onCancel) confirmModal.onCancel();
                  setConfirmModal((c) => ({ ...c, open: false }));
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {confirmModal.cancelLabel || 'Batal'}
              </button>
              <button
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal((c) => ({ ...c, open: false }));
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700"
              >
                {confirmModal.confirmLabel || 'Ya, Lanjutkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PRINT PREVIEW A4 */}
      {printPreview.open && (
        <div className="mt-print-overlay fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6 overflow-y-auto">
          <div className="mt-print-sheet bg-white text-slate-900 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-5 py-3.5 bg-[#173B70] text-white flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2">
                <Printer size={18} />
                <span className="font-semibold text-sm">Pratinjau Cetak A4 — {printPreview.title}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-xl bg-[#178C8C] hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Printer size={15} /> Cetak / Simpan PDF
                </button>
                <button
                  onClick={() => setPrintPreview({ open: false, title: '', content: null })}
                  className="p-1.5 rounded-lg hover:bg-white/15"
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="mt-print-body p-6 sm:p-10 overflow-y-auto bg-white text-slate-900 print:p-0">
              {printPreview.kop !== false && <KopSuratInstansi teacher={db.teacher} subtitle={printPreview.title} />}
              {printPreview.content}
              <div className="mt-10 grid grid-cols-2 gap-8 text-xs sm:text-sm pt-4 break-inside-avoid">
                <div>
                  <p>Mengetahui,</p>
                  <p className="font-bold">Kepala Sekolah</p>
                  <div className="h-16" />
                  <p className="font-bold underline">{db.teacher.kepalaSekolah || APP_CONFIG.schoolDefault.kepalaSekolah}</p>
                  <p>NIP. {db.teacher.nipKepalaSekolah || APP_CONFIG.schoolDefault.nipKepalaSekolah}</p>
                </div>
                <div className="text-left sm:pl-12">
                  <p>Kebumen, {formatTanggalID()}</p>
                  <p className="font-semibold">Guru Mata Pelajaran</p>
                  <div className="h-16" />
                  <p className="font-bold underline">
                    {[db.teacher.gelarDepan, db.teacher.namaLengkap, db.teacher.gelarBelakang].filter(Boolean).join(' ')}
                  </p>
                  <p>NIP. {db.teacher.nip || '-'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
