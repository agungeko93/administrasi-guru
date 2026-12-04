/** Layar Dashboard: ringkasan, aksi cepat, hasil belajar, dan kalender. */
import React from 'react';
import { Award, BarChart3, BookMarked, BookOpen, ClipboardCheck, FileText, GitCommitHorizontal, Sparkles, UserCheck, Users, Wrench } from 'lucide-react';
import { StatCard } from '../../components/common/StatCard';
import { SchoolLogo } from '../../components/layout/SchoolBranding';
import type { AppSettings, PageId, WorkspaceDatabase } from '../../types';

export const DashboardView: React.FC<{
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
