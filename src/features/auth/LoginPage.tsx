/** Halaman Login (email dan kata sandi diverifikasi di server Apps Script). */
import React, { useState } from 'react';
import { AlertTriangle, Eye, EyeOff, Lock, Moon, ShieldCheck, Sun, User } from 'lucide-react';
import { SchoolLogo } from '../../components/layout/SchoolBranding';
import { APP_CONFIG } from '../../config/appConfig';

export const LoginPage: React.FC<{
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
