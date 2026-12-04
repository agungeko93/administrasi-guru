/** Layar Presensi peserta didik dan rekapitulasi kehadiran. */
import React, { useEffect, useMemo, useState } from 'react';
import { Info, Printer } from 'lucide-react';
import type { AttendanceRecord, SchoolClass, Student } from '../../types';
import { currentMonthISO, todayISO } from '../../utils/date';
import { uid } from '../../utils/id';

export const AttendanceView: React.FC<{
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
