/** Layar Analisis Hasil Belajar. */
import React, { useEffect, useState } from 'react';
import type { Assessment, GradeRecord, SchoolClass, Student } from '../../types';

export const LearningAnalysisView: React.FC<{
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
