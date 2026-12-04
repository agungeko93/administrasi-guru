/** Layar Pengaturan: ubah kata sandi, koneksi Apps Script, backup dan pemulihan data. */
import React, { useMemo, useRef, useState } from 'react';
import { Download, KeyRound, RotateCcw, Upload } from 'lucide-react';
import { APP_CONFIG } from '../../config/appConfig';
import type { AppSettings, WorkspaceDatabase } from '../../types';
import { todayISO } from '../../utils/date';
import { CLOUD_PAYLOAD_LIMIT_CHARS, CORRUPT_BACKUP_KEY, LOCAL_QUOTA_ESTIMATE_CHARS, downloadDatabaseFile, downloadTextFile } from '../../utils/storage';
import { validateBackup } from '../../utils/workspace';

export const SettingsBackupView: React.FC<{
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
