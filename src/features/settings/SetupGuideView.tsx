/** Layar Panduan Setup dan salin kode Apps Script. */
import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { APPS_SCRIPT_CODE_BUNDLE } from '../../services/appsScriptCode';

export const SetupGuideView: React.FC<{ dark: boolean; onCopySuccess: (label: string) => void }> = ({ dark, onCopySuccess }) => {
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
