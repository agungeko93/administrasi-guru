import React, { useState, useEffect, useMemo, useRef } from 'react';

import './print.css';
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

import { StatCard } from './components/common/StatCard';
import { KopSuratInstansi, SchoolLogo } from './components/layout/SchoolBranding';
import { apiService, isConnectionFailure } from './services/apiService';
import { APPS_SCRIPT_CODE_BUNDLE } from './services/appsScriptCode';
import { clearAuthSession, getAuthToken, readAuthSession, saveAuthSession } from './services/auth';
import { APP_CONFIG } from './config/appConfig';
import { resyncAtps } from './utils/curriculum';
import { currentMonthISO, formatJamID, formatTanggalID, todayISO } from './utils/date';
import { DEFAULT_SETTINGS, createEmptyDatabase } from './data/defaults';
import { createDemoDatabase } from './data/demoData';
import { clampNumber, usageText } from './utils/format';
import { uid } from './utils/id';
import { kktpFor, kktpPresetFor } from './utils/kktp';
import { CLOUD_PAYLOAD_LIMIT_CHARS, CORRUPT_BACKUP_KEY, LOCAL_QUOTA_ESTIMATE_CHARS, downloadDatabaseFile, downloadTextFile, loadLocalDatabase, readStoredFlag, readStoredNumber, readUrlOverride, writeStored } from './utils/storage';
import type { ATPItem, AppSettings, Assessment, AttendanceRecord, CloudResponse, ConfirmState, FollowUpRecord, GradeRecord, LocalLoadResult, PageId, SchoolClass, Student, Subject, ToastMessage, WorkspaceDatabase } from './types';
import { cleanSpacesDeep, hasUserData, normalizeWorkspace, sameContent, validateBackup } from './utils/workspace';
import { LayoutDashboard, UserCheck, Calendar as CalendarIcon, Users, BookOpen, Target, FileSearch, GitCommitHorizontal, CalendarRange, CalendarDays, FileText, Wrench, BookMarked, ClipboardCheck, Award, BarChart3, HeartHandshake, Settings, HelpCircle, Menu, X, ChevronLeft, ChevronRight, Sun, Moon, Cloud, Database, AlertTriangle, CheckCircle2, Info, Printer, Trash2, Edit3, Download, Upload, Sparkles, ShieldCheck, Copy, Check, RotateCcw, Lock, LogOut, Eye, EyeOff, KeyRound, User, ListChecks, ChevronDown } from 'lucide-react';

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

  const [activePage, setActivePage] = useState<PageId>('dashboard');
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
      ],
    },
    {
      group: 'ASESMEN & EVALUASI',
      items: [
        { id: 'asesmen', label: 'Asesmen & Penilaian', icon: <Award size={18} />, badge: db.assessments.length },
        { id: 'analisis_hasil', label: 'Analisis Hasil Belajar', icon: <BarChart3 size={18} /> },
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
                  db.followUps.some((f) => f.studentId === st.id)
              ).length;
              if (withHistory > 0) {
                showToast('error', `Kelas "${cls?.namaKelas || ''}" tidak dapat dihapus: ${withHistory} peserta didik di dalamnya sudah punya nilai, presensi, atau tindak lanjut. Pindahkan atau nonaktifkan mereka dulu.`);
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
            atps={db.atps}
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

// ============================================================================
// KOMPONEN LOGIN PAGE (VERIFIKASI DI SERVER / GOOGLE APPS SCRIPT)
// ============================================================================
const LoginPage: React.FC<{
  dark: boolean;
  onToggleDark: () => void;
  notice?: string;
  onLogin: (email: string, password: string, remember: boolean) => Promise<string | null>;
}> = ({ dark, onToggleDark, notice, onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErrorMsg('');
    setLoading(true);
    try {
      const err = await onLogin(email.trim(), password, remember);
      if (err) setErrorMsg(err);
    } catch (e2: any) {
      setErrorMsg(`Terjadi kendala saat login: ${e2?.message || 'kesalahan tak terduga'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-4 transition-colors ${
        dark ? 'bg-[#0B1324] text-slate-100' : 'bg-[#F6F7FB] text-slate-900'
      }`}
    >
      <div
        className={`w-full max-w-md rounded-3xl p-7 sm:p-8 shadow-xl border space-y-6 ${
          dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#173B70]/10 p-1.5 flex items-center justify-center">
              <SchoolLogo size={38} />
            </div>
            <div>
              <h1 className="font-extrabold text-lg text-[#173B70] dark:text-white leading-tight">
                {APP_CONFIG.appName}
              </h1>
              <p className="text-xs text-slate-500">SMK Negeri 1 Gombong • TSM</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleDark}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700"
            title="Ubah Tema"
          >
            {dark ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} />}
          </button>
        </div>

        <div className="space-y-1">
          <h2 className="text-xl font-bold">Masuk ke Ruang Kerja Guru</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Silakan masuk menggunakan akun guru terdaftar untuk mengakses perangkat ajar, presensi, dan penilaian peserta didik.
          </p>
        </div>

        {notice && !errorMsg && (
          <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs font-medium flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Email Guru</label>
            <div className="relative">
              <User size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@smkn1gombong.sch.id"
                className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm min-h-[46px] ${
                  dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Masukkan alamat email dinas guru yang terdaftar.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Kata Sandi (Password)</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className={`w-full pl-10 pr-11 py-2.5 rounded-xl border text-sm min-h-[46px] ${
                  dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                title={showPwd ? 'Sembunyikan' : 'Tampilkan'}
              >
                {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Password dapat diubah kapan saja melalui menu Pengaturan.</p>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400 select-none">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="w-4 h-4 mt-0.5"
            />
            <span>Ingat saya di perangkat ini (maks. 7 hari). Jangan dicentang di komputer bersama.</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#173B70] hover:bg-blue-900 disabled:opacity-60 text-white font-bold text-sm shadow-md transition-colors min-h-[46px]"
          >
            {loading ? 'Memverifikasi ke server...' : 'Masuk ke Workspace'}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1">
            <ShieldCheck size={14} className="text-[#178C8C]" /> Login diverifikasi di server
          </span>
          <span>STEMSAGO TSM</span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SUB-KOMPONEN TIAP HALAMAN / MODUL
// ============================================================================

// --- 1. DASHBOARD VIEW ---
const DashboardView: React.FC<{
  db: WorkspaceDatabase;
  settings: AppSettings;
  stats: any;
  onNavigate: (p: PageId) => void;
  onLoadDemo: () => void;
  onClearDemo: () => void;
}> = ({ db, settings, stats, onNavigate, onLoadDemo }) => {
  const dark = settings.darkMode;
  const fullName = [db.teacher.gelarDepan, db.teacher.namaLengkap, db.teacher.gelarBelakang].filter(Boolean).join(' ');
  const classNames = db.classes.map((c) => c.namaKelas).join(', ') || 'Belum ada kelas';
  const cardBg = dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200/80';

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-[#173B70] via-[#1E4A8A] to-[#173B70] text-white p-6 sm:p-7 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/15 border-2 border-white/40 overflow-hidden flex items-center justify-center shrink-0">
            {db.teacher.fotoUrl ? (
              <img src={db.teacher.fotoUrl} alt={fullName} className="w-full h-full object-cover" />
            ) : (
              <SchoolLogo size={54} />
            )}
          </div>
          <div>
            <p className="text-[11px] font-bold tracking-widest uppercase text-teal-300">
              SELAMAT MENGAJAR HARI INI
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold mt-0.5">{fullName || 'Guru Teknik Sepeda Motor'}</h1>
            <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
              {db.teacher.jabatan} • {db.teacher.namaSekolah}
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-white/15 border border-white/15">
                T.A. {settings.tahunAjaran}
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-white/15 border border-white/15">
                {db.teacher.konsentrasiKeahlian}
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#178C8C]/60 border border-teal-400/30">
                Kelas: {classNames}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
          <button
            onClick={() => onNavigate('identitas')}
            className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-white text-[#173B70] font-semibold text-sm hover:bg-blue-50 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
          >
            <UserCheck size={16} /> Kelola Identitas
          </button>
          {db.students.length === 0 && (
            <button
              onClick={onLoadDemo}
              className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-[#178C8C] text-white font-semibold text-sm hover:bg-teal-600 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
            >
              <Sparkles size={16} /> Muat Data Demo TSM
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="PESERTA DIDIK AKTIF"
          value={stats.activeStudents}
          sub={`${stats.totalClasses} rombongan belajar`}
          icon={<Users size={22} className="text-[#173B70] dark:text-blue-300" />}
          dark={dark}
          onClick={() => onNavigate('kelas_siswa')}
        />
        <StatCard
          label="PERANGKAT AJAR"
          value={stats.perangkatCount}
          sub={`${db.modules.length} Perencanaan, ${db.jobsheets.length} Jobsheet, ${db.tps.length} TP`}
          icon={<BookOpen size={22} className="text-[#178C8C]" />}
          dark={dark}
          onClick={() => onNavigate('modul_ajar')}
        />
        <StatCard
          label="ASESMEN & PENILAIAN"
          value={stats.totalAssessments}
          sub={`${db.grades.length} entri nilai terekam`}
          icon={<Award size={22} className="text-[#4169A1]" />}
          dark={dark}
          onClick={() => onNavigate('asesmen')}
        />
        <StatCard
          label="RATA-RATA HASIL BELAJAR"
          value={stats.avgScore}
          sub={`Target KKTP: ${settings.kktpDefault}`}
          icon={<BarChart3 size={22} className="text-emerald-600" />}
          dark={dark}
          onClick={() => onNavigate('analisis_hasil')}
        />
      </div>

      <div className={`p-5 rounded-2xl border ${cardBg}`}>
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
          Aksi Cepat Administrasi Guru TSM
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Buat Perencanaan Pembelajaran', icon: <FileText size={18} />, page: 'modul_ajar' as PageId },
            { label: 'Buat Jobsheet TSM', icon: <Wrench size={18} />, page: 'jobsheet' as PageId },
            { label: 'Tambah Jurnal', icon: <BookMarked size={18} />, page: 'jurnal' as PageId },
            { label: 'Input Presensi', icon: <ClipboardCheck size={18} />, page: 'presensi' as PageId },
            { label: 'Input Nilai', icon: <Award size={18} />, page: 'asesmen' as PageId },
            { label: 'Kelola ATP', icon: <GitCommitHorizontal size={18} />, page: 'atp' as PageId },
          ].map((act) => (
            <button
              key={act.label}
              onClick={() => onNavigate(act.page)}
              className={`p-3.5 rounded-xl border text-left transition-all flex flex-col gap-2 min-h-[48px] ${
                dark
                  ? 'border-slate-700 hover:bg-slate-800/80 text-slate-100'
                  : 'border-slate-200 hover:border-[#173B70] hover:bg-blue-50/40 text-slate-800'
              }`}
            >
              <span className="w-9 h-9 rounded-lg bg-[#173B70]/10 text-[#173B70] dark:bg-blue-900/50 dark:text-blue-300 flex items-center justify-center">
                {act.icon}
              </span>
              <span className="text-xs font-semibold">{act.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`lg:col-span-2 p-6 rounded-2xl border ${cardBg}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-base">Perkembangan Hasil Belajar</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rata-rata nilai per asesmen dibandingkan target KKTP ({settings.kktpDefault})
              </p>
            </div>
            <button
              onClick={() => onNavigate('analisis_hasil')}
              className="text-xs font-semibold text-[#173B70] dark:text-blue-300 hover:underline"
            >
              Detail Analisis →
            </button>
          </div>

          {db.assessments.length === 0 ? (
            <div className="py-12 text-center border border-dashed rounded-xl border-slate-300 dark:border-slate-700">
              <p className="text-sm font-medium text-slate-500">Belum ada data asesmen & nilai</p>
              <p className="text-xs text-slate-400 mt-1">
                Buat asesmen pada menu Asesmen & Penilaian untuk melihat grafik capaian siswa.
              </p>
            </div>
          ) : (
            <div className="space-y-4 mt-4">
              {db.assessments.map((asm) => {
                const asmGrades = db.grades.filter((g) => g.assessmentId === asm.id);
                const avg =
                  asmGrades.length > 0
                    ? Math.round(asmGrades.reduce((s, g) => s + Number(g.nilai), 0) / asmGrades.length)
                    : 0;
                const passed = avg >= (asm.kktp || settings.kktpDefault);
                return (
                  <div key={asm.id} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="truncate pr-2">{asm.judul}</span>
                      <span className={passed ? 'text-emerald-600' : 'text-amber-600'}>
                        Rata-rata: {avg} / 100
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          passed ? 'bg-[#178C8C]' : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(100, avg)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className={`p-6 rounded-2xl border ${cardBg}`}>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-base">Kalender Akademik</h3>
            <button
              onClick={() => onNavigate('kalender')}
              className="text-xs font-semibold text-[#173B70] dark:text-blue-300 hover:underline"
            >
              Lihat semua
            </button>
          </div>
          {db.calendar.length === 0 ? (
            <div className="py-10 text-center border border-dashed rounded-xl border-slate-300 dark:border-slate-700">
              <p className="text-xs text-slate-500">Belum ada agenda pendidikan.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {db.calendar.slice(0, 4).map((ev) => (
                <div
                  key={ev.id}
                  className={`p-3 rounded-xl border flex items-start justify-between gap-2 ${
                    dark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-100 bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{ev.judul}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{ev.tanggalMulai}</p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-[#173B70]/10 text-[#173B70] dark:bg-blue-900/50 dark:text-blue-200 shrink-0">
                    {ev.kategori}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- 14. PRESENSI PESERTA DIDIK & REKAPITULASI ---
const AttendanceView: React.FC<{
  attendances: AttendanceRecord[];
  classes: SchoolClass[];
  students: Student[];
  dark: boolean;
  onOpenPrint: (title: string, content: React.ReactNode) => void;
  onSaveBatch: (tanggal: string, classId: string, records: AttendanceRecord[]) => void;
}> = ({ attendances, classes, students, dark, onOpenPrint, onSaveBatch }) => {
  const [activeTab, setActiveTab] = useState<'input' | 'rekap'>('input');
  const [tanggal, setTanggal] = useState(todayISO());
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [filterMonth, setFilterMonth] = useState<string>(currentMonthISO());

  const activeClassId = classId || classes[0]?.id || '';
  const activeClassObj = classes.find((c) => c.id === activeClassId);
  const classStudents = students.filter((s) => s.classId === activeClassId && s.statusAktif === 'Aktif');

  const [statusMap, setStatusMap] = useState<Record<string, 'Hadir' | 'Izin' | 'Sakit' | 'Alpa'>>({});

  useEffect(() => {
    const next: Record<string, 'Hadir' | 'Izin' | 'Sakit' | 'Alpa'> = {};
    classStudents.forEach((st) => {
      const existing = attendances.find(
        (a) => a.tanggal === tanggal && a.classId === activeClassId && a.studentId === st.id
      );
      next[st.id] = existing ? existing.status : 'Hadir';
    });
    setStatusMap(next);
  }, [tanggal, activeClassId, students.length]);

  const markAllPresent = () => {
    const next: Record<string, 'Hadir'> = {};
    classStudents.forEach((s) => (next[s.id] = 'Hadir'));
    setStatusMap(next);
  };

  const recapRows = useMemo(() => {
    const classRecords = attendances.filter((a) => {
      const matchClass = a.classId === activeClassId;
      const matchMonth = filterMonth === 'ALL' || a.tanggal.startsWith(filterMonth);
      return matchClass && matchMonth;
    });

    const uniqueDates = Array.from(new Set(classRecords.map((r) => r.tanggal))).sort();

    const rows = classStudents.map((st) => {
      const stRecs = classRecords.filter((r) => r.studentId === st.id);
      const hadir = stRecs.filter((r) => r.status === 'Hadir').length;
      const izin = stRecs.filter((r) => r.status === 'Izin').length;
      const sakit = stRecs.filter((r) => r.status === 'Sakit').length;
      const alpa = stRecs.filter((r) => r.status === 'Alpa').length;
      const total = hadir + izin + sakit + alpa;
      const persentase = total > 0 ? Math.round((hadir / total) * 100) : 100;
      return { student: st, hadir, izin, sakit, alpa, total, persentase };
    });

    return { rows, uniqueDates };
  }, [attendances, activeClassId, classStudents, filterMonth]);

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs flex items-start gap-3">
        <Info size={18} className="text-[#173B70] dark:text-blue-300 shrink-0 mt-0.5" />
        <p>
          Data presensi tersimpan otomatis ke database <strong>Google Sheets (Sheet Attendance)</strong> tanpa duplikasi per tanggal, digunakan untuk menghitung <strong>persentase kehadiran syarat uji praktik/UKK</strong>, bahan evaluasi wali kelas, serta dapat dicetak sebagai laporan resmi bulanan/semester.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800 w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('input')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all min-h-[40px] ${
              activeTab === 'input'
                ? 'bg-[#173B70] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Input Presensi Harian
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rekap')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all min-h-[40px] ${
              activeTab === 'rekap'
                ? 'bg-[#173B70] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Rekap Kehadiran ({recapRows.uniqueDates.length} Pertemuan)
          </button>
        </div>

        <select
          value={activeClassId}
          onChange={(e) => setClassId(e.target.value)}
          className={`px-3.5 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px] ${
            dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'
          }`}
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>Kelas: {c.namaKelas}</option>
          ))}
        </select>
      </div>

      {activeTab === 'input' ? (
        <div className={`p-5 rounded-2xl border space-y-5 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Tanggal Pertemuan / Praktik Bengkel</label>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className={`px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
                  dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'
                }`}
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={markAllPresent}
                className="px-4 py-2.5 rounded-xl border border-emerald-500 text-emerald-700 dark:text-emerald-300 text-xs font-bold min-h-[44px]"
              >
                Tandai Semua Hadir
              </button>
              <button
                type="button"
                onClick={() => {
                  const records: AttendanceRecord[] = classStudents.map((st) => ({
                    id: uid('att'),
                    tanggal,
                    classId: activeClassId,
                    studentId: st.id,
                    status: statusMap[st.id] || 'Hadir',
                    keterangan: '',
                  }));
                  onSaveBatch(tanggal, activeClassId, records);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#173B70] text-white text-xs font-bold min-h-[44px]"
              >
                Simpan Presensi
              </button>
            </div>
          </div>

          {classStudents.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">Pilih kelas yang memiliki peserta didik untuk mengisi presensi.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {classStudents.map((st, i) => (
                <div key={st.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs text-slate-400 mr-2">{i + 1}.</span>
                    <span className="font-semibold text-sm">{st.namaLengkap}</span>
                    <span className="text-xs text-slate-500 ml-2">({st.nis})</span>
                  </div>
                  <div className="flex gap-1.5">
                    {(['Hadir', 'Izin', 'Sakit', 'Alpa'] as const).map((opt) => {
                      const active = (statusMap[st.id] || 'Hadir') === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setStatusMap((prev) => ({ ...prev, [st.id]: opt }))}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold min-h-[38px] transition-all ${
                            active
                              ? opt === 'Hadir'
                                ? 'bg-emerald-600 text-white'
                                : opt === 'Izin'
                                ? 'bg-blue-600 text-white'
                                : opt === 'Sakit'
                                ? 'bg-amber-500 text-white'
                                : 'bg-rose-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className={`p-5 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Periode Rekap</label>
              <div className="flex gap-2">
                <input
                  type="month"
                  value={filterMonth === 'ALL' ? currentMonthISO() : filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  disabled={filterMonth === 'ALL'}
                  className={`px-3 py-2 rounded-xl border text-xs min-h-[42px] ${
                    dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setFilterMonth(filterMonth === 'ALL' ? currentMonthISO() : 'ALL')}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold min-h-[42px] ${
                    filterMonth === 'ALL' ? 'bg-[#173B70] text-white border-[#173B70]' : ''
                  }`}
                >
                  {filterMonth === 'ALL' ? 'Semua Semester (Aktif)' : 'Tampilkan 1 Semester'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onOpenPrint(
                  `REKAPITULASI PRESENSI PESERTA DIDIK — KELAS ${activeClassObj?.namaKelas || ''}`,
                  <div className="space-y-3 text-xs">
                    <p>
                      <strong>Periode:</strong> {filterMonth === 'ALL' ? 'Satu Semester Penuh' : `Bulan ${filterMonth}`} •{' '}
                      <strong>Jumlah Pertemuan Tercatat:</strong> {recapRows.uniqueDates.length} Hari
                    </p>
                    <table className="w-full border-collapse border border-slate-800">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-800 p-2">No</th>
                          <th className="border border-slate-800 p-2">NIS</th>
                          <th className="border border-slate-800 p-2 text-left">Nama Peserta Didik</th>
                          <th className="border border-slate-800 p-2">Hadir</th>
                          <th className="border border-slate-800 p-2">Izin</th>
                          <th className="border border-slate-800 p-2">Sakit</th>
                          <th className="border border-slate-800 p-2">Alpa</th>
                          <th className="border border-slate-800 p-2">% Hadir</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recapRows.rows.map((r, idx) => (
                          <tr key={r.student.id}>
                            <td className="border border-slate-800 p-2 text-center">{idx + 1}</td>
                            <td className="border border-slate-800 p-2 text-center">{r.student.nis}</td>
                            <td className="border border-slate-800 p-2">{r.student.namaLengkap}</td>
                            <td className="border border-slate-800 p-2 text-center font-bold">{r.hadir}</td>
                            <td className="border border-slate-800 p-2 text-center">{r.izin}</td>
                            <td className="border border-slate-800 p-2 text-center">{r.sakit}</td>
                            <td className="border border-slate-800 p-2 text-center">{r.alpa}</td>
                            <td className="border border-slate-800 p-2 text-center font-bold">{r.persentase}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              }
              className="px-4 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-bold flex items-center gap-2 min-h-[42px]"
            >
              <Printer size={15} /> Cetak Rekap Presensi A4
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className={`text-xs uppercase ${dark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
                <tr>
                  <th className="p-3">NIS</th>
                  <th className="p-3">Nama Peserta Didik</th>
                  <th className="p-3 text-center">Hadir</th>
                  <th className="p-3 text-center">Izin</th>
                  <th className="p-3 text-center">Sakit</th>
                  <th className="p-3 text-center">Alpa</th>
                  <th className="p-3 text-center">Persentase</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {recapRows.rows.map((r) => (
                  <tr key={r.student.id}>
                    <td className="p-3 font-mono text-xs">{r.student.nis}</td>
                    <td className="p-3 font-semibold">{r.student.namaLengkap}</td>
                    <td className="p-3 text-center font-bold text-emerald-600">{r.hadir}</td>
                    <td className="p-3 text-center text-blue-600">{r.izin}</td>
                    <td className="p-3 text-center text-amber-600">{r.sakit}</td>
                    <td className="p-3 text-center text-rose-600 font-bold">{r.alpa}</td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          r.persentase >= 85
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.persentase >= 75
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {r.persentase}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// --- 15. ASESMEN & PENILAIAN ---
const AssessmentView: React.FC<{
  assessments: Assessment[];
  grades: GradeRecord[];
  classes: SchoolClass[];
  students: Student[];
  subjects: Subject[];
  atps: ATPItem[];
  defaultKktp: number;
  dark: boolean;
  onAddAssessment: (a: Assessment) => void;
  onUpdate: (a: Assessment) => void;
  onSaveGrades: (assessmentId: string, list: GradeRecord[]) => void;
  onDeleteAssessment: (id: string) => void;
}> = ({ assessments, grades, classes, students, subjects, atps, defaultKktp, dark, onAddAssessment, onUpdate, onSaveGrades, onDeleteAssessment }) => {
  const [judul, setJudul] = useState('');
  const [jenis, setJenis] = useState<Assessment['jenis']>('Praktik Bengkel');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [selectedAsmId, setSelectedAsmId] = useState<string>(assessments[0]?.id || '');
  const [scoreMap, setScoreMap] = useState<Record<string, number>>({});
  const [editingId, setEditingId] = useState<string | null>(null);

  const activeAsm = assessments.find((a) => a.id === (selectedAsmId || assessments[0]?.id));
  const targetStudents = activeAsm ? students.filter((s) => s.classId === activeAsm.classId) : [];
  const activeSubject = activeAsm ? subjects.find((x) => x.id === activeAsm.subjectId) : undefined;
  const activeTingkat = activeAsm ? classes.find((c) => c.id === activeAsm.classId)?.tingkat : undefined;
  const activeKktp = kktpFor(activeSubject, activeTingkat);

  const resetForm = () => {
    setEditingId(null);
    setJudul('');
    setJenis('Praktik Bengkel');
    setClassId(classes[0]?.id || '');
    setSubjectId(subjects[0]?.id || '');
  };

  const handleEdit = (item: Assessment) => {
    setEditingId(item.id);
    setJudul(item.judul);
    setJenis(item.jenis);
    setClassId(item.classId);
    setSubjectId(item.subjectId);
  };

  useEffect(() => {
    if (!activeAsm) return;
    const next: Record<string, number> = {};
    targetStudents.forEach((st) => {
      const g = grades.find((x) => x.assessmentId === activeAsm.id && x.studentId === st.id);
      next[st.id] = g ? g.nilai : 0;
    });
    setScoreMap(next);
  }, [activeAsm?.id, students.length]);

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!judul.trim()) return;
          // Asesmen baru mengambil KKM dari acuan mata pelajaran + tingkat kelas (bukan menyalin asesmen yang sedang dipilih).
          const base = editingId ? assessments.find((a) => a.id === editingId) : undefined;
          const subjFinal = subjectId || subjects[0]?.id || '';
          const clsFinal = classId || classes[0]?.id || '';
          const refKkm = kktpFor(
            subjects.find((x) => x.id === subjFinal),
            classes.find((c) => c.id === clsFinal)?.tingkat
          )?.kkm;
          const unchanged = !!base && base.subjectId === subjFinal && base.classId === clsFinal;
          const payload: Assessment = {
            id: editingId || uid('asm'),
            judul,
            jenis,
            subjectId: subjFinal,
            classId: clsFinal,
            atpId: base?.atpId || atps[0]?.id || '',
            tanggal: base?.tanggal || todayISO(),
            bobot: base?.bobot ?? 30,
            skorMaks: base?.skorMaks ?? 100,
            kktp: unchanged && base ? base.kktp : refKkm ?? base?.kktp ?? defaultKktp,
            rubrikTsm: base?.rubrikTsm || { persiapanAlat: 10, penerapanK3: 15, prosedurKerja: 20, alatUkur: 15, hasilPekerjaan: 20, efisiensiWaktu: 10, kerapianArea: 5, pelaporan: 5 },
          };

          if (editingId) {
            onUpdate(payload);
          } else {
            onAddAssessment(payload);
            setSelectedAsmId(payload.id);
          }
          resetForm();
        }}
        className={`p-5 rounded-2xl border grid grid-cols-1 md:grid-cols-6 gap-3 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <input required className={`${inputCls} md:col-span-2`} placeholder="Judul Asesmen (cth: Uji Praktik Tune Up Injeksi)" value={judul} onChange={(e) => setJudul(e.target.value)} />
        <select className={inputCls} value={jenis} onChange={(e) => setJenis(e.target.value as any)}>
          {['Praktik Bengkel', 'Formatif', 'Sumatif', 'Diagnostik', 'Proyek', 'Sikap Kerja'].map((j) => (
            <option key={j} value={j}>{j}</option>
          ))}
        </select>
        <select className={inputCls} value={classId || classes[0]?.id || ''} onChange={(e) => setClassId(e.target.value)}>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.namaKelas}</option>)}
        </select>
        <select
          className={inputCls}
          aria-label="Mata pelajaran asesmen"
          value={subjectId || subjects[0]?.id || ''}
          onChange={(e) => setSubjectId(e.target.value)}
        >
          {subjects.map((x) => <option key={x.id} value={x.id}>{x.namaMapel}</option>)}
        </select>
        <div className="flex gap-2">
          <button type="submit" className="flex-1 px-4 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">
            {editingId ? 'Simpan Perubahan Asesmen' : '+ Buat Asesmen'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className={`px-3.5 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px] ${
                dark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Batal
            </button>
          )}
        </div>
      </form>

      {assessments.length > 0 && (
        <div className={`p-5 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              className={`${inputCls} max-w-md font-semibold`}
              value={activeAsm?.id || ''}
              onChange={(e) => setSelectedAsmId(e.target.value)}
            >
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.judul} ({a.jenis} — {classes.find((c) => c.id === a.classId)?.namaKelas || ''})
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-2">
              {activeAsm && (
                <div className="inline-flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(activeAsm)}
                    className="p-2 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg inline-flex items-center gap-1.5 text-xs font-bold"
                    title="Edit Asesmen"
                  >
                    <Edit3 size={15} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAssessment(activeAsm.id)}
                    className="px-3.5 py-2.5 rounded-xl border border-rose-500/40 text-rose-600 text-xs font-bold"
                  >
                    Hapus Asesmen
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!activeAsm) return;
                  const list: GradeRecord[] = targetStudents.map((st) => ({
                    id: uid('grd'),
                    assessmentId: activeAsm.id,
                    studentId: st.id,
                    nilai: clampNumber(scoreMap[st.id] ?? 0, 0, activeAsm.skorMaks || 100),
                    catatan: '',
                  }));
                  onSaveGrades(activeAsm.id, list);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-bold min-h-[44px]"
              >
                Simpan Semua Nilai
              </button>
            </div>
          </div>

          {activeAsm && (
            <p className="text-xs text-slate-500">
              {activeSubject?.namaMapel || 'Mata pelajaran'} • KKTP/KKM asesmen ini: <strong>{activeAsm.kktp}</strong>
              {activeKktp?.tkm != null && (
                <>
                  {' '}• TKM: <strong>{activeKktp.tkm}</strong>
                </>
              )}
              {activeKktp?.kkm != null && activeKktp.kkm !== activeAsm.kktp && (
                <span className="text-amber-700 dark:text-amber-300">
                  {' '}• Acuan formulir kelas {activeTingkat}: KKM {activeKktp.kkm} (asesmen ini memakai nilai yang tersimpan saat dibuat; ubah kelas/mata pelajaran lewat Edit untuk menyegarkan)
                </span>
              )}
            </p>
          )}
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {targetStudents.map((st) => {
              const val = scoreMap[st.id] ?? 0;
              const tuntas = val >= (activeAsm?.kktp || defaultKktp);
              return (
                <div key={st.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold text-sm">{st.namaLengkap}</p>
                    <p className="text-xs text-slate-500">NIS: {st.nis}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${tuntas ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {tuntas ? 'Tuntas' : 'Belum Tuntas'}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) => setScoreMap((prev) => ({ ...prev, [st.id]: clampNumber(e.target.value, 0, 100) }))}
                      className={`w-24 px-3 py-2 rounded-xl border text-center font-bold text-sm ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// --- 16. ANALISIS HASIL BELAJAR ---
const LearningAnalysisView: React.FC<{
  assessments: Assessment[];
  grades: GradeRecord[];
  students: Student[];
  classes: SchoolClass[];
  kktpDefault: number;
  onUpdateKktp: (v: number) => void;
  dark: boolean;
}> = ({ assessments, grades, students, classes, kktpDefault, onUpdateKktp, dark }) => {
  const [kktpText, setKktpText] = useState(String(kktpDefault));
  const [kktpErr, setKktpErr] = useState('');
  useEffect(() => {
    setKktpText(String(kktpDefault));
  }, [kktpDefault]);
  const handleKktpChange = (raw: string) => {
    setKktpText(raw);
    const t = raw.trim();
    if (!/^\d{1,3}$/.test(t) || Number(t) > 100) {
      setKktpErr('Isi angka bulat 0-100.');
      return;
    }
    setKktpErr('');
    onUpdateKktp(Number(t));
  };
  // Ambang ketuntasan tiap nilai mengikuti KKM yang tersimpan pada asesmennya (acuan mata pelajaran + tingkat)
  const thresholdOf = (assessmentId: string): number => assessments.find((a) => a.id === assessmentId)?.kktp || kktpDefault;
  const values = grades.map((g) => Number(g.nilai));
  const avg = values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : '0';
  const max = values.length ? Math.max(...values) : 0;
  const min = values.length ? Math.min(...values) : 0;
  const tuntasCount = grades.filter((g) => Number(g.nilai) >= thresholdOf(g.assessmentId)).length;
  const persenTuntas = values.length ? Math.round((tuntasCount / values.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className={`p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
        <div>
          <h3 className="font-bold text-base">Pengaturan Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)</h3>
          <p className="text-xs text-slate-500">Nilai bawaan ini dipakai bila mata pelajaran belum punya KKM per tingkat. KKM/TKM per mata pelajaran diatur di menu Mata Pelajaran (acuan formulir kesepakatan).</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="kktp-default" className="text-xs font-semibold">Nilai KKTP bawaan:</label>
          <input
            id="kktp-default"
            type="text"
            inputMode="numeric"
            value={kktpText}
            aria-invalid={!!kktpErr}
            onChange={(e) => handleKktpChange(e.target.value)}
            className={`w-20 px-3 py-2 rounded-xl border font-bold text-sm ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
          />
          {kktpErr && (
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-300" role="alert">
              {kktpErr}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-5 rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
          <p className="text-xs text-slate-500 font-bold">RATA-RATA KESELURUHAN</p>
          <p className="text-3xl font-extrabold mt-1">{avg}</p>
        </div>
        <div className={`p-5 rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
          <p className="text-xs text-slate-500 font-bold">NILAI TERTINGGI / TERENDAH</p>
          <p className="text-3xl font-extrabold mt-1">{max} / {min}</p>
        </div>
        <div className={`p-5 rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
          <p className="text-xs text-slate-500 font-bold">PERSENTASE KETUNTASAN</p>
          <p className="text-3xl font-extrabold mt-1 text-emerald-600">{persenTuntas}%</p>
        </div>
        <div className={`p-5 rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
          <p className="text-xs text-slate-500 font-bold">PERLU REMEDIAL</p>
          <p className="text-3xl font-extrabold mt-1 text-amber-600">{values.length - tuntasCount}</p>
        </div>
      </div>

      <div className={`p-5 rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
        <h3 className="font-bold text-base mb-4">Rekap Capaian Individu Peserta Didik</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className={`text-xs uppercase ${dark ? 'bg-slate-900' : 'bg-slate-100'}`}>
              <tr>
                <th className="p-3">Nama Peserta Didik</th>
                <th className="p-3">Kelas</th>
                <th className="p-3">Rata-Rata</th>
                <th className="p-3">Rekomendasi Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {students.map((st) => {
                const stGrades = grades.filter((g) => g.studentId === st.id);
                const stAvg = stGrades.length ? Math.round(stGrades.reduce((a, b) => a + Number(b.nilai), 0) / stGrades.length) : 0;
                const stThreshold = stGrades.length
                  ? Math.round(stGrades.reduce((a, b) => a + thresholdOf(b.assessmentId), 0) / stGrades.length)
                  : kktpDefault;
                const status =
                  stGrades.length === 0
                    ? 'Belum dinilai'
                    : stAvg >= 90
                    ? 'Pengayaan (Tutor Sebaya / Kompetisi LKS)'
                    : stAvg >= stThreshold
                    ? 'Tuntas'
                    : 'Wajib Remedial Praktik/Teori';
                return (
                  <tr key={st.id}>
                    <td className="p-3 font-semibold">{st.namaLengkap}</td>
                    <td className="p-3">{classes.find((c) => c.id === st.classId)?.namaKelas || '-'}</td>
                    <td className="p-3 font-bold">{stGrades.length ? stAvg : '-'}</td>
                    <td className="p-3 text-xs font-semibold">{status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// --- 17. REMEDIAL & PENGAYAAN ---
const FollowUpView: React.FC<{
  followUps: FollowUpRecord[];
  students: Student[];
  assessments: Assessment[];
  grades: GradeRecord[];
  atps: ATPItem[];
  kktpDefault: number;
  dark: boolean;
  onAdd: (f: FollowUpRecord) => void;
  onUpdate: (f: FollowUpRecord) => void;
  onDelete: (id: string) => void;
}> = ({ followUps, students, assessments, grades, atps, dark, onAdd, onUpdate, onDelete }) => {
  const [studentId, setStudentId] = useState(students?.[0]?.id || '');
  const [jenis, setJenis] = useState<'Remedial' | 'Pengayaan'>('Remedial');
  const [program, setProgram] = useState('');
  const [nilaiAkhir, setNilaiAkhir] = useState(80);
  const [editingId, setEditingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setStudentId(students?.[0]?.id || '');
    setJenis('Remedial');
    setProgram('');
    setNilaiAkhir(80);
  };

  const handleEdit = (item: FollowUpRecord) => {
    setEditingId(item.id);
    setStudentId(item.studentId);
    setJenis(item.jenis);
    setProgram(item.program);
    setNilaiAkhir(item.nilaiAkhir);
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const targetSt = studentId || students?.[0]?.id;
          if (!targetSt || !program.trim()) return;
          const prevGrade = grades.find((g) => g.studentId === targetSt)?.nilai || 0;
          const existingItem = editingId ? followUps.find((f) => f.id === editingId) : undefined;

          const payload: FollowUpRecord = {
            id: editingId || uid('fu'),
            studentId: targetSt,
            assessmentId: existingItem?.assessmentId || assessments?.[0]?.id || '',
            atpId: existingItem?.atpId || atps?.[0]?.id || '',
            jenis,
            nilaiAwal: existingItem?.nilaiAwal ?? prevGrade,
            program,
            tanggalPelaksanaan: existingItem?.tanggalPelaksanaan || todayISO(),
            nilaiAkhir,
            catatan: existingItem?.catatan || '',
          };

          if (editingId) {
            onUpdate(payload);
          } else {
            onAdd(payload);
          }
          resetForm();
        }}
        className={`p-5 rounded-2xl border grid grid-cols-1 md:grid-cols-5 gap-3 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <select className={inputCls} value={studentId || students?.[0]?.id || ''} onChange={(e) => setStudentId(e.target.value)}>
          {students.map((s) => <option key={s.id} value={s.id}>{s.namaLengkap}</option>)}
        </select>
        <select className={inputCls} value={jenis} onChange={(e) => setJenis(e.target.value as any)}>
          <option value="Remedial">Program Remedial</option>
          <option value="Pengayaan">Program Pengayaan</option>
        </select>
        <input required className={`${inputCls} md:col-span-2`} placeholder="Bentuk Kegiatan (cth: Bimbingan praktik penyetelan katup)" value={program} onChange={(e) => setProgram(e.target.value)} />
        <div className="flex gap-2">
          <input type="number" min={0} max={100} className={inputCls} value={nilaiAkhir} onChange={(e) => setNilaiAkhir(clampNumber(e.target.value, 0, 100))} title="Nilai Akhir (0-100)" />
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm shrink-0">
            {editingId ? 'Simpan Perubahan' : '+ Simpan Program'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className={`px-3 py-2.5 rounded-xl border text-sm font-semibold shrink-0 ${
                dark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              Batal
            </button>
          )}
        </div>
      </form>

      <div className="space-y-3">
        {followUps.map((f) => {
          const st = students.find((s) => s.id === f.studentId);
          return (
            <div
              key={f.id}
              className={`p-4 rounded-2xl border flex items-center justify-between gap-4 transition-colors ${
                editingId === f.id
                  ? 'border-[#178C8C] ring-1 ring-[#178C8C]'
                  : dark
                  ? 'bg-[#13203B] border-slate-800'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${f.jenis === 'Remedial' ? 'bg-amber-100 text-amber-800' : 'bg-teal-100 text-teal-800'}`}>
                  {f.jenis} • {f.tanggalPelaksanaan}
                </span>
                <h4 className="font-bold text-sm mt-1">{st?.namaLengkap || 'Peserta Didik'} (Nilai Akhir: {f.nilaiAkhir})</h4>
                <p className="text-xs text-slate-500 mt-0.5">{f.program}</p>
              </div>
              <div className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleEdit(f)}
                  className="p-2 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg"
                  title="Edit Data"
                >
                  <Edit3 size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(f.id)}
                  className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg"
                  title="Hapus Data"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// --- 18. PENGATURAN, KEAMANAN PASSWORD & BACKUP / RESTORE ---
const SettingsBackupView: React.FC<{
  settings: AppSettings;
  db: WorkspaceDatabase;
  syncStatus: string;
  lastSyncTime: string;
  onUpdateSettings: (s: AppSettings) => void;
  syncDetail?: string;
  accountEmail: string;
  onChangePassword: (oldPwd: string, newPwd: string) => Promise<{ ok: boolean; message: string }>;
  onTestConnection: (url: string) => void;
  onForcePush: () => void;
  onSyncNow: () => void;
  onPullFromCloud: () => void;
  onRestoreDatabase: (db: WorkspaceDatabase, summary: string, warnings: string[]) => void;
  onResetLocal: () => void;
}> = ({
  settings,
  db,
  lastSyncTime,
  onUpdateSettings,
  onTestConnection,
  onSyncNow,
  onPullFromCloud,
  onForcePush,
  syncDetail,
  accountEmail,
  onChangePassword,
  onRestoreDatabase,
  onResetLocal,
}) => {
  const [urlInput, setUrlInput] = useState(settings.appsScriptUrl);
  const [pwdBusy, setPwdBusy] = useState(false);
  const [tahun, setTahun] = useState(settings.tahunAjaran);
  const [semester, setSemester] = useState<'Ganjil' | 'Genap'>(settings.semester);

  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdStatus, setPwdStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);

  const dark = settings.darkMode;
  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwdBusy) return;
    setPwdStatus(null);
    if (newPwd.length < 10) {
      setPwdStatus({ type: 'err', text: 'Kata sandi baru minimal 10 karakter.' });
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdStatus({ type: 'err', text: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }
    setPwdBusy(true);
    try {
      const res = await onChangePassword(oldPwd, newPwd);
      if (res.ok) {
        setOldPwd('');
        setNewPwd('');
        setConfirmPwd('');
        setPwdStatus({ type: 'ok', text: res.message || 'Kata sandi berhasil diperbarui!' });
      } else {
        setPwdStatus({ type: 'err', text: res.message || 'Gagal memperbarui kata sandi.' });
      }
    } finally {
      setPwdBusy(false);
    }
  };

  const [fileNotice, setFileNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [hasCorruptBackup] = useState<boolean>(() => {
    try {
      return !!localStorage.getItem(CORRUPT_BACKUP_KEY);
    } catch {
      return false;
    }
  });

  // Ukuran data dibandingkan dengan perkiraan kuota browser dan batas kiriman cloud
  const dataChars = useMemo(() => {
    try {
      return JSON.stringify(db).length;
    } catch {
      return 0;
    }
  }, [db]);
  const localPct = Math.min(100, Math.round((dataChars / LOCAL_QUOTA_ESTIMATE_CHARS) * 100));
  const cloudPct = Math.min(100, Math.round((dataChars / CLOUD_PAYLOAD_LIMIT_CHARS) * 100));
  const sizeKb = Math.round(dataChars / 1024);

  const handleDownloadBackup = () => {
    if (downloadDatabaseFile(db, 'MotoTeach_Backup')) {
      setFileNotice({ type: 'ok', text: 'Backup diunduh. Simpan file ini di tempat yang aman.' });
    } else {
      setFileNotice({ type: 'err', text: 'Gagal membuat file backup. Coba lagi atau gunakan peramban lain.' });
    }
  };

  const handleDownloadCorrupt = () => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(CORRUPT_BACKUP_KEY);
    } catch {
      raw = null;
    }
    if (!raw || !downloadTextFile(raw, `MotoTeach_Data_Lokal_Rusak_${todayISO()}.txt`)) {
      setFileNotice({ type: 'err', text: 'Salinan data rusak tidak dapat diunduh.' });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setFileNotice(null);
    if (file.size > 25 * 1024 * 1024) {
      setFileNotice({ type: 'err', text: 'File terlalu besar untuk file backup (maksimal 25 MB). Data Anda tidak diubah.' });
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      let parsed: any;
      try {
        parsed = JSON.parse(String(reader.result));
      } catch {
        setFileNotice({ type: 'err', text: 'File bukan JSON yang valid, sehingga tidak dapat dipulihkan. Data Anda tidak diubah.' });
        return;
      }
      const check = validateBackup(parsed);
      if (!check.ok || !check.db) {
        setFileNotice({ type: 'err', text: `File backup ditolak: ${check.errors.join(' ')} Data Anda tidak diubah.` });
        return;
      }
      onRestoreDatabase(check.db, check.summary, check.warnings);
    };
    reader.onerror = () => {
      setFileNotice({ type: 'err', text: 'File tidak dapat dibaca. Data Anda tidak diubah.' });
    };
    reader.onloadend = () => {
      input.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleChangePassword}
        className={`p-6 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <div className="flex items-center gap-2">
          <KeyRound size={18} className="text-[#178C8C]" />
          <h3 className="font-bold text-base">Keamanan Akun & Ubah Kata Sandi</h3>
        </div>
        <p className="text-xs text-slate-500">
          Akun aktif: <strong>{accountEmail || '-'}</strong>. Kata sandi diperiksa di server (Google Apps Script) dan tidak disimpan di aplikasi. Mengganti kata sandi akan mengeluarkan perangkat lain.
        </p>

        {pwdStatus && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold ${
              pwdStatus.type === 'ok'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
            }`}
          >
            {pwdStatus.text}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Kata Sandi Lama *</label>
            <input type="password" required className={inputCls} value={oldPwd} onChange={(e) => setOldPwd(e.target.value)} placeholder="Masukkan sandi saat ini" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Kata Sandi Baru *</label>
            <input type="password" required className={inputCls} value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="Min. 10 karakter, huruf + angka/simbol" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Konfirmasi Sandi Baru *</label>
            <input type="password" required className={inputCls} value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} placeholder="Ulangi sandi baru" />
          </div>
        </div>
        <button
          type="submit"
          disabled={pwdBusy}
          className="px-5 py-2.5 rounded-xl bg-[#173B70] disabled:opacity-60 text-white text-xs font-bold min-h-[44px]"
        >
          {pwdBusy ? 'Memproses...' : 'Perbarui Kata Sandi'}
        </button>
      </form>

      <div className={`p-6 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
        <h3 className="font-bold text-base">Koneksi Backend Google Apps Script & Tahun Ajaran</h3>
        <p className="text-xs text-slate-500">
          Aplikasi menyinkronkan data setiap kali dibuka dan setiap kali Anda menyimpan perubahan. Cloud tidak akan ditimpa jika status cloud tidak dapat dipastikan atau jika data cloud berubah dari perangkat lain; Anda akan diminta memilih.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="set-url" className="block text-xs font-semibold mb-1">URL Web App Google Apps Script</label>
            <input
              id="set-url"
              className={inputCls}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
            {urlInput.trim() && urlInput.trim() !== APP_CONFIG.defaultAppsScriptUrl ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-amber-700 dark:text-amber-300 font-semibold">
                  URL kustom: berbeda dari URL bawaan aplikasi.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUrlInput(APP_CONFIG.defaultAppsScriptUrl);
                    onUpdateSettings({ ...settings, appsScriptUrl: APP_CONFIG.defaultAppsScriptUrl, tahunAjaran: tahun, semester });
                  }}
                  className="px-2.5 py-1 rounded-lg border border-[#178C8C] text-[#178C8C] font-semibold min-h-[32px]"
                >
                  Pakai URL bawaan
                </button>
              </div>
            ) : (
              <p className="mt-1.5 text-[11px] text-slate-400">Memakai URL bawaan aplikasi.</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Tahun Ajaran Aktif</label>
            <input className={inputCls} value={tahun} onChange={(e) => setTahun(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Semester Aktif</label>
            <select className={inputCls} value={semester} onChange={(e) => setSemester(e.target.value as any)}>
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={() => {
              const finalUrl = urlInput.trim() || APP_CONFIG.defaultAppsScriptUrl;
              setUrlInput(finalUrl);
              onUpdateSettings({ ...settings, appsScriptUrl: finalUrl, tahunAjaran: tahun, semester });
            }}
            className="px-5 py-2.5 rounded-xl bg-[#173B70] text-white text-xs font-bold min-h-[44px]"
          >
            Simpan Konfigurasi
          </button>
          <button
            onClick={() => onTestConnection(urlInput.trim())}
            className="px-4 py-2.5 rounded-xl border text-xs font-bold min-h-[44px]"
          >
            Test Koneksi API
          </button>
          <button
            onClick={onSyncNow}
            className="px-4 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-bold min-h-[44px]"
          >
            Sinkronkan Sekarang
          </button>
          <button
            onClick={onPullFromCloud}
            className="px-4 py-2.5 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 text-xs font-bold min-h-[44px]"
          >
            Ambil Data dari Sheets (Pull)
          </button>
          <button
            onClick={onForcePush}
            className="px-4 py-2.5 rounded-xl border border-rose-500 text-rose-700 dark:text-rose-300 text-xs font-bold min-h-[44px]"
          >
            Timpa Cloud dengan Data Lokal
          </button>
        </div>
        <p className="text-xs text-slate-500">Sinkronisasi terakhir: {lastSyncTime}</p>
        {syncDetail ? <p className="text-xs text-rose-600 dark:text-rose-300">{syncDetail}</p> : null}
      </div>

      <div className={`p-6 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
        <h3 className="font-bold text-base">Backup & Pemulihan Data (Cadangan File Lokal)</h3>
        <div className="space-y-1.5" aria-label="Ukuran data">
          <p className="text-xs text-slate-500">
            Ukuran data di perangkat ini: <strong>{sizeKb} KB</strong> (±{localPct}% dari perkiraan kuota browser, {cloudPct}% dari batas kiriman cloud).
          </p>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${cloudPct >= 80 ? 'bg-rose-500' : cloudPct >= 60 ? 'bg-amber-500' : 'bg-[#178C8C]'}`}
              style={{ width: `${Math.max(2, cloudPct)}%` }}
            />
          </div>
          {cloudPct >= 60 && (
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              Data mendekati batas. Unduh backup dan kurangi data besar (mis. foto) sebelum menambah data lagi.
            </p>
          )}
        </div>
        {fileNotice && (
          <div
            role="status"
            className={`p-3 rounded-xl text-xs font-semibold ${
              fileNotice.type === 'ok'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
            }`}
          >
            {fileNotice.text}
          </div>
        )}
        {hasCorruptBackup && (
          <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-amber-800 dark:text-amber-200">
              Ada salinan data lokal yang pernah rusak dan diamankan di browser ini.
            </span>
            <button type="button" onClick={handleDownloadCorrupt} className="px-3 py-1.5 rounded-lg border border-amber-600 text-amber-800 dark:text-amber-200 font-semibold min-h-[36px]">
              Unduh salinan
            </button>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleDownloadBackup}
            className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 min-h-[44px]"
          >
            <Download size={16} /> Unduh Backup JSON
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="px-5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 min-h-[44px]"
          >
            <Upload size={16} /> Pulihkan dari File JSON
          </button>
          <input ref={fileRef} type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
          <button
            onClick={onResetLocal}
            className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-2 min-h-[44px] ml-auto"
          >
            <RotateCcw size={16} /> Reset Data Lokal
          </button>
        </div>
      </div>
    </div>
  );
};

// --- 19. PANDUAN INSTALASI AWAM & SALIN KODE APPS SCRIPT ---
const SetupGuideView: React.FC<{ dark: boolean; onCopySuccess: (label: string) => void }> = ({ dark, onCopySuccess }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(APPS_SCRIPT_CODE_BUNDLE);
    setCopied(true);
    onCopySuccess('Kode Google Apps Script (Digital Personal Workspace API)');
    setTimeout(() => setCopied(false), 3000);
  };

  const cardCls = `p-5 rounded-2xl border space-y-2 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`;

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-2xl bg-[#173B70] text-white space-y-2">
        <h3 className="text-lg font-extrabold">Panduan Konfigurasi Langkah demi Langkah</h3>
        <p className="text-xs sm:text-sm text-blue-100">
          Ikuti 4 tahapan praktis di bawah ini untuk menghubungkan Digital Personal Workspace dengan Google Sheets pribadi Anda.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className={cardCls}>
          <span className="text-xs font-extrabold text-[#178C8C]">TAHAP 1 — MEMBUAT DATABASE GOOGLE SHEETS</span>
          <ol className="list-decimal list-inside text-xs sm:text-sm space-y-1.5 pt-1">
            <li>Buka <strong>drive.google.com</strong> menggunakan akun Google pribadi Anda.</li>
            <li>Klik tombol <strong>+ Baru</strong> → pilih <strong>Google Spreadsheet</strong>.</li>
            <li>Ubah nama file menjadi: <code>MotoTeach_Workspace_Database</code>.</li>
          </ol>
        </div>

        <div className={cardCls}>
          <span className="text-xs font-extrabold text-[#178C8C]">TAHAP 2 — MEMASANG BACKEND APPS SCRIPT</span>
          <ol className="list-decimal list-inside text-xs sm:text-sm space-y-1.5 pt-1">
            <li>Di dalam Spreadsheet tadi, klik menu <strong>Ekstensi</strong> → <strong>Apps Script</strong>.</li>
            <li>Tempel kode dari tombol <strong>Salin Kode Apps Script</strong> di bawah dan Simpan.</li>
            <li>Pilih fungsi <code>setupDatabase</code> lalu klik <strong>Jalankan (Run)</strong>.</li>
            <li>Muat ulang Spreadsheet, lalu buka menu <strong>MotoTeach → Atur email &amp; kata sandi admin</strong> dan isi email serta kata sandi baru (minimal 10 karakter).</li>
          </ol>
        </div>

        <div className={cardCls}>
          <span className="text-xs font-extrabold text-[#178C8C]">TAHAP 3 — DEPLOY SEBAGAI WEB APP</span>
          <ol className="list-decimal list-inside text-xs sm:text-sm space-y-1.5 pt-1">
            <li>Klik <strong>Terapkan (Deploy)</strong> → <strong>Deployment baru</strong> → <strong>Aplikasi web</strong>.</li>
            <li><em>Jalankan sebagai</em>: <strong>Saya</strong>; <em>Yang memiliki akses</em>: <strong>Siapa saja (Anyone)</strong>.</li>
            <li>Salin <strong>URL Aplikasi Web</strong> yang muncul.</li>
            <li>Setiap kali kode diubah, buat <strong>Deployment baru</strong> (versi baru) agar perubahan berlaku.</li>
          </ol>
        </div>

        <div className={cardCls}>
          <span className="text-xs font-extrabold text-[#178C8C]">TAHAP 4 — MENGHUBUNGKAN KE APLIKASI</span>
          <ol className="list-decimal list-inside text-xs sm:text-sm space-y-1.5 pt-1">
            <li>Buka menu <strong>Pengaturan & Backup</strong> di sidebar kiri aplikasi ini.</li>
            <li>Tempel URL Web App lalu klik <strong>Simpan Konfigurasi</strong>. Setelah masuk dengan email dan kata sandi admin, klik <strong>Test Koneksi API</strong>.</li>
          </ol>
        </div>
      </div>

      <div className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="font-bold text-base">Kode Lengkap Google Apps Script (MotoTeach API)</h4>
            <p className="text-xs text-slate-500">Salin seluruh kode ini dan tempel ke editor Google Apps Script Anda.</p>
          </div>
          <button
            onClick={handleCopyCode}
            className="px-4 py-2.5 rounded-xl bg-[#173B70] text-white text-xs font-bold flex items-center gap-2 min-h-[44px]"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Kode Tersalin!' : 'Salin Kode Apps Script'}
          </button>
        </div>
        <pre className="p-4 rounded-xl bg-slate-950 text-emerald-300 text-xs overflow-x-auto max-h-80 font-mono leading-relaxed">
          {APPS_SCRIPT_CODE_BUNDLE}
        </pre>
      </div>
    </div>
  );
};
