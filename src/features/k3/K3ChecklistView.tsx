/** Layar Checklist K3 praktik bengkel: input per sesi (kelas + tanggal) dan rekapitulasi kepatuhan. */
import React, { useEffect, useMemo, useState } from 'react';
import { Info, Printer, Trash2 } from 'lucide-react';
import type { Assessment, Jobsheet, K3ItemKey, K3Session, K3Severity, K3Status, SchoolClass, Student } from '../../types';
import { currentMonthISO, todayISO } from '../../utils/date';
import { uid } from '../../utils/id';
import {
  buildK3Session, filterK3Sessions, findK3Session, k3Compliance, k3Findings, k3ItemRanking, k3Level, k3SessionSummary,
  k3StudentSummary, K3_ITEMS, K3_SEVERITIES, K3_STATUS_OPTIONS,
} from '../../utils/k3';

type ItemsMap = Record<string, Partial<Record<K3ItemKey, K3Status>>>;

const levelBadge = (percent: number | null): string => {
  const l = k3Level(percent);
  if (l === 'Baik') return 'bg-emerald-100 text-emerald-800';
  if (l === 'Cukup') return 'bg-amber-100 text-amber-800';
  if (l === 'Perlu pembinaan') return 'bg-rose-100 text-rose-800';
  return 'bg-slate-100 text-slate-600';
};

const severityBadge = (s: K3Severity): string =>
  s === 'Berat' ? 'bg-rose-100 text-rose-800' : s === 'Sedang' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700';

export const K3ChecklistView: React.FC<{
  sessions: K3Session[];
  classes: SchoolClass[];
  students: Student[];
  jobsheets: Jobsheet[];
  assessments: Assessment[];
  dark: boolean;
  onSave: (session: K3Session) => void;
  onDelete: (id: string) => void;
  onOpenPrint: (title: string, content: React.ReactNode) => void;
}> = ({ sessions, classes, students, jobsheets, assessments, dark, onSave, onDelete, onOpenPrint }) => {
  const [tab, setTab] = useState<'input' | 'rekap'>('input');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [tanggal, setTanggal] = useState(todayISO());
  const [filterMonth, setFilterMonth] = useState<string>(currentMonthISO());

  const [jobsheetId, setJobsheetId] = useState('');
  const [assessmentId, setAssessmentId] = useState('');
  const [catatan, setCatatan] = useState('');
  const [items, setItems] = useState<ItemsMap>({});
  const [temuan, setTemuan] = useState<Record<string, string>>({});
  const [keparahan, setKeparahan] = useState<Record<string, '' | K3Severity>>({});
  const [error, setError] = useState('');

  const activeClassId = classes.some((c) => c.id === classId) ? classId : classes[0]?.id || '';
  const activeClass = classes.find((c) => c.id === activeClassId);
  const classStudents = useMemo(
    () => students.filter((s) => s.classId === activeClassId && s.statusAktif === 'Aktif'),
    [students, activeClassId]
  );
  const existing = findK3Session(sessions, activeClassId, tanggal);
  const classAssessments = assessments.filter((a) => a.classId === activeClassId);
  const selectedJobsheet = jobsheets.find((j) => j.id === jobsheetId);
  const studentName = (id: string): string => students.find((s) => s.id === id)?.namaLengkap || '(peserta didik tidak ditemukan)';

  // Isian dimuat dari sesi tersimpan (bila ada) saat kelas atau tanggal berganti, atau sesi baru tersimpan.
  useEffect(() => {
    const nextItems: ItemsMap = {};
    const nextTemuan: Record<string, string> = {};
    const nextSev: Record<string, '' | K3Severity> = {};
    classStudents.forEach((st) => {
      const e = existing?.entries.find((x) => x.studentId === st.id);
      nextItems[st.id] = { ...(e?.items || {}) };
      nextTemuan[st.id] = e?.temuan || '';
      nextSev[st.id] = e?.keparahan || '';
    });
    setItems(nextItems);
    setTemuan(nextTemuan);
    setKeparahan(nextSev);
    setJobsheetId(existing?.jobsheetId || '');
    setAssessmentId(existing?.assessmentId || '');
    setCatatan(existing?.catatan || '');
    setError('');
  }, [activeClassId, tanggal, existing?.id, classStudents.length]);

  const setItem = (studentId: string, key: K3ItemKey, value: '' | K3Status) =>
    setItems((prev) => {
      const cur = { ...(prev[studentId] || {}) };
      if (value === '') delete cur[key];
      else cur[key] = value;
      return { ...prev, [studentId]: cur };
    });

  // Hanya mengisi butir yang masih kosong, sehingga butir "tidak sesuai" yang sudah ditandai tidak tertimpa.
  const fillEmptyAsCompliant = (studentIds: string[]) =>
    setItems((prev) => {
      const next = { ...prev };
      studentIds.forEach((id) => {
        const cur = { ...(next[id] || {}) };
        K3_ITEMS.forEach((it) => {
          if (cur[it.key] === undefined) cur[it.key] = 'sesuai';
        });
        next[id] = cur;
      });
      return next;
    });

  const rows = classStudents.map((st) => ({ st, c: k3Compliance(items[st.id] || {}) }));
  const withoutNote = rows.filter((r) => r.c.tidak > 0 && !(temuan[r.st.id] || '').trim()).length;
  const hiddenEntries = (existing?.entries || []).filter((e) => !classStudents.some((s) => s.id === e.studentId)).length;

  const handleSave = () => {
    if (!activeClassId) {
      setError('Pilih kelas terlebih dahulu.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      setError('Tanggal sesi tidak valid.');
      return;
    }
    const session = buildK3Session({
      existing,
      classId: activeClassId,
      tanggal,
      jobsheetId,
      assessmentId,
      catatan,
      students: classStudents,
      itemsByStudent: items,
      temuanByStudent: temuan,
      keparahanByStudent: keparahan,
      newId: () => uid('k3'),
      nowISO: new Date().toISOString(),
    });
    if (session.entries.length === 0) {
      setError('Belum ada penilaian atau temuan yang diisi, jadi tidak ada yang disimpan.');
      return;
    }
    setError('');
    onSave(session);
  };

  // ---- Rekap ----
  const periodSessions = useMemo(() => filterK3Sessions(sessions, activeClassId, filterMonth), [sessions, activeClassId, filterMonth]);
  const recap = useMemo(() => {
    const members = students.filter(
      (s) => s.classId === activeClassId && (s.statusAktif === 'Aktif' || periodSessions.some((p) => p.entries.some((e) => e.studentId === s.id)))
    );
    const perStudent = members.map((st) => ({ st, sum: k3StudentSummary(periodSessions, st.id) }));
    const sessionSums = periodSessions.map((s) => ({ s, sum: k3SessionSummary(s) }));
    const avgs = sessionSums.map((x) => x.sum.averagePercent).filter((v): v is number => v !== null);
    return {
      perStudent,
      sessionSums,
      ranking: k3ItemRanking(periodSessions),
      findings: k3Findings(periodSessions),
      average: avgs.length ? Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length) : null,
    };
  }, [students, activeClassId, periodSessions]);
  const heavyTotal = recap.findings.filter((f) => f.keparahan === 'Berat').length;

  const periodLabel = filterMonth === 'ALL' ? 'Semua periode' : `Bulan ${filterMonth}`;

  const printRecap = () =>
    onOpenPrint(
      `REKAPITULASI CHECKLIST K3 PRAKTIK — KELAS ${activeClass?.namaKelas || ''}`,
      <div className="space-y-3 text-xs">
        <p>
          <strong>Periode:</strong> {periodLabel} • <strong>Jumlah sesi:</strong> {periodSessions.length} •{' '}
          <strong>Rata-rata kepatuhan:</strong> {recap.average === null ? '-' : `${recap.average}%`}
        </p>
        <table className="w-full border-collapse border border-slate-800">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-800 p-2">No</th>
              <th className="border border-slate-800 p-2 text-left">Nama Peserta Didik</th>
              <th className="border border-slate-800 p-2">Sesi</th>
              <th className="border border-slate-800 p-2">Sesuai</th>
              <th className="border border-slate-800 p-2">Tidak Sesuai</th>
              <th className="border border-slate-800 p-2">Kepatuhan</th>
              <th className="border border-slate-800 p-2">Kategori</th>
              <th className="border border-slate-800 p-2">Temuan</th>
            </tr>
          </thead>
          <tbody>
            {recap.perStudent.map(({ st, sum }, i) => (
              <tr key={st.id}>
                <td className="border border-slate-800 p-2 text-center">{i + 1}</td>
                <td className="border border-slate-800 p-2">{st.namaLengkap}</td>
                <td className="border border-slate-800 p-2 text-center">{sum.sessions}</td>
                <td className="border border-slate-800 p-2 text-center">{sum.sesuai}</td>
                <td className="border border-slate-800 p-2 text-center">{sum.tidak}</td>
                <td className="border border-slate-800 p-2 text-center font-bold">{sum.percent === null ? '-' : `${sum.percent}%`}</td>
                <td className="border border-slate-800 p-2 text-center">{k3Level(sum.percent)}</td>
                <td className="border border-slate-800 p-2 text-center">{sum.findings ? `${sum.findings}${sum.heavyFindings ? ` (${sum.heavyFindings} berat)` : ''}` : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {recap.ranking.length > 0 && (
          <div>
            <p className="font-bold mb-1">Butir yang paling sering tidak sesuai:</p>
            <ol className="list-decimal pl-5">
              {recap.ranking.map((r) => (
                <li key={r.key}>
                  {r.label}: {r.count} kali
                </li>
              ))}
            </ol>
          </div>
        )}
        {recap.findings.length > 0 && (
          <div>
            <p className="font-bold mb-1">Catatan temuan keselamatan:</p>
            <table className="w-full border-collapse border border-slate-800">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-800 p-2">Tanggal</th>
                  <th className="border border-slate-800 p-2 text-left">Peserta Didik</th>
                  <th className="border border-slate-800 p-2">Tingkat</th>
                  <th className="border border-slate-800 p-2 text-left">Temuan</th>
                </tr>
              </thead>
              <tbody>
                {recap.findings.map((f, i) => (
                  <tr key={`${f.sessionId}-${f.studentId}-${i}`}>
                    <td className="border border-slate-800 p-2 text-center">{f.tanggal}</td>
                    <td className="border border-slate-800 p-2">{studentName(f.studentId)}</td>
                    <td className="border border-slate-800 p-2 text-center">{f.keparahan}</td>
                    <td className="border border-slate-800 p-2">{f.uraian}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;
  const cardCls = `p-5 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`;
  const cellCls = (v?: K3Status) =>
    `px-1 py-1.5 rounded-lg border text-xs font-bold w-[3.75rem] text-center ${
      v === 'sesuai'
        ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
        : v === 'tidak'
        ? 'bg-rose-100 border-rose-400 text-rose-800'
        : dark
        ? 'bg-slate-900 border-slate-700 text-white'
        : 'bg-white border-slate-300 text-slate-900'
    }`;
  const smallInput = `px-2.5 py-1.5 rounded-lg border text-xs ${dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'}`;

  if (classes.length === 0) {
    return (
      <div className={cardCls}>
        <p className="text-sm font-semibold">Belum ada kelas.</p>
        <p className="text-xs text-slate-500">Tambahkan kelas dan peserta didik di menu Kelas &amp; Peserta Didik sebelum mengisi checklist K3.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs flex items-start gap-3">
        <Info size={18} className="text-[#173B70] dark:text-blue-300 shrink-0 mt-0.5" />
        <p>
          Satu sesi = satu kelas pada satu tanggal praktik. Tandai tiap butir <strong>Sesuai</strong>, <strong>Tidak sesuai</strong>, atau <strong>N/A</strong> (tidak berlaku).
          Butir N/A tidak dihitung dalam persentase kepatuhan. Cara cepat: tandai dulu butir yang <em>tidak sesuai</em>, lalu klik <strong>Isi kosong dengan Sesuai</strong>.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800 w-fit">
          {(['input', 'rekap'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all min-h-[40px] ${
                tab === t ? 'bg-[#173B70] text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t === 'input' ? 'Input Sesi Praktik' : `Rekap Kepatuhan (${periodSessions.length} Sesi)`}
            </button>
          ))}
        </div>
        <select
          aria-label="Kelas"
          value={activeClassId}
          onChange={(e) => setClassId(e.target.value)}
          className={`px-3.5 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px] ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              Kelas: {c.namaKelas}
            </option>
          ))}
        </select>
      </div>

      {tab === 'input' ? (
        <div className={cardCls}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="k3-tanggal" className="block text-[11px] font-semibold mb-1">Tanggal Praktik</label>
              <input id="k3-tanggal" type="date" className={inputCls} value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
            </div>
            <div>
              <label htmlFor="k3-jobsheet" className="block text-[11px] font-semibold mb-1">Jobsheet (opsional)</label>
              <select id="k3-jobsheet" className={inputCls} value={jobsheetId} onChange={(e) => setJobsheetId(e.target.value)}>
                <option value="">— Tidak dikaitkan —</option>
                {jobsheets.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nomorJobsheet} — {j.judulPekerjaan}
                  </option>
                ))}
                {jobsheetId && !selectedJobsheet && <option value={jobsheetId}>(jobsheet sudah dihapus)</option>}
              </select>
            </div>
            <div>
              <label htmlFor="k3-asesmen" className="block text-[11px] font-semibold mb-1">Asesmen praktik (opsional)</label>
              <select id="k3-asesmen" className={inputCls} value={assessmentId} onChange={(e) => setAssessmentId(e.target.value)}>
                <option value="">— Tidak dikaitkan —</option>
                {classAssessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.judul} ({a.jenis})
                  </option>
                ))}
                {assessmentId && !assessments.some((a) => a.id === assessmentId) && <option value={assessmentId}>(asesmen sudah dihapus)</option>}
              </select>
            </div>
          </div>

          {selectedJobsheet && (selectedJobsheet.apd || selectedJobsheet.keselamatanKerja) && (
            <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs space-y-1 whitespace-pre-line">
              {selectedJobsheet.apd && (
                <p>
                  <strong>APD wajib (jobsheet):</strong> {selectedJobsheet.apd}
                </p>
              )}
              {selectedJobsheet.keselamatanKerja && (
                <p>
                  <strong>Keselamatan kerja:</strong>
                  {'\n'}
                  {selectedJobsheet.keselamatanKerja}
                </p>
              )}
            </div>
          )}

          <p className="text-xs text-slate-500" role="status">
            {existing
              ? `Sesi ini sudah tersimpan (diperbarui ${existing.updatedAt.slice(0, 10)}). Menyimpan lagi akan memperbarui sesi yang sama.`
              : 'Sesi baru untuk kelas dan tanggal ini.'}
            {hiddenEntries > 0 && ` ${hiddenEntries} penilaian peserta didik nonaktif tetap tersimpan.`}
          </p>

          {classStudents.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">Kelas ini belum memiliki peserta didik aktif.</p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-sm text-left">
                  <thead className={`text-[11px] uppercase ${dark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
                    <tr>
                      <th className="p-2.5 min-w-[11rem]">Peserta Didik</th>
                      {K3_ITEMS.map((it) => (
                        <th key={it.key} className="p-2 text-center" title={it.label}>
                          {it.short}
                        </th>
                      ))}
                      <th className="p-2.5 text-center">Kepatuhan</th>
                      <th className="p-2.5">Temuan keselamatan</th>
                      <th className="p-2.5">Tingkat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {rows.map(({ st, c }) => {
                      const cur = items[st.id] || {};
                      const note = temuan[st.id] || '';
                      return (
                        <tr key={st.id}>
                          <td className="p-2.5">
                            <p className="font-semibold text-sm">{st.namaLengkap}</p>
                            <button
                              type="button"
                              onClick={() => fillEmptyAsCompliant([st.id])}
                              className="text-[11px] font-semibold text-[#178C8C] underline min-h-[28px]"
                            >
                              Isi kosong: sesuai
                            </button>
                          </td>
                          {K3_ITEMS.map((it) => (
                            <td key={it.key} className="p-1.5 text-center">
                              <select
                                className={cellCls(cur[it.key])}
                                aria-label={`${st.namaLengkap} — ${it.label}`}
                                value={cur[it.key] || ''}
                                onChange={(e) => setItem(st.id, it.key, e.target.value as '' | K3Status)}
                              >
                                <option value="">-</option>
                                {K3_STATUS_OPTIONS.map((o) => (
                                  <option key={o.value} value={o.value}>
                                    {o.symbol}
                                  </option>
                                ))}
                              </select>
                            </td>
                          ))}
                          <td className="p-2.5 text-center">
                            {c.percent === null ? (
                              <span className="text-xs text-slate-400">belum dinilai</span>
                            ) : (
                              <div className="space-y-1">
                                <span className="block font-extrabold text-base">{c.percent}%</span>
                                <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${levelBadge(c.percent)}`}>{k3Level(c.percent)}</span>
                                {c.filled < c.total && <span className="block text-[10px] text-amber-700 dark:text-amber-300">terisi {c.filled}/{c.total}</span>}
                              </div>
                            )}
                          </td>
                          <td className="p-1.5">
                            <input
                              className={`${smallInput} w-48`}
                              aria-label={`Temuan keselamatan ${st.namaLengkap}`}
                              value={note}
                              onChange={(e) => setTemuan((prev) => ({ ...prev, [st.id]: e.target.value }))}
                              placeholder={c.tidak > 0 ? 'Jelaskan temuan' : 'Catatan (opsional)'}
                            />
                          </td>
                          <td className="p-1.5">
                            <select
                              className={`${smallInput} w-24`}
                              aria-label={`Tingkat temuan ${st.namaLengkap}`}
                              value={keparahan[st.id] || ''}
                              disabled={!note.trim()}
                              onChange={(e) => setKeparahan((prev) => ({ ...prev, [st.id]: e.target.value as '' | K3Severity }))}
                            >
                              <option value="">{note.trim() ? 'Ringan' : '-'}</option>
                              {K3_SEVERITIES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div>
                <label htmlFor="k3-catatan" className="block text-[11px] font-semibold mb-1">Catatan sesi (opsional)</label>
                <input id="k3-catatan" className={inputCls} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="mis. exhaust bay 2 rusak, praktik dipindah ke bay 1" />
              </div>
            </>
          )}

          {withoutNote > 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">
              {withoutNote} peserta didik memiliki butir tidak sesuai tetapi belum ada catatan temuan (boleh dikosongkan).
            </p>
          )}
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold" role="alert">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fillEmptyAsCompliant(classStudents.map((s) => s.id))}
                disabled={classStudents.length === 0}
                className="px-4 py-2.5 rounded-xl border border-emerald-500 text-emerald-700 dark:text-emerald-300 text-xs font-bold min-h-[44px] disabled:opacity-40"
              >
                Isi kosong dengan Sesuai (semua)
              </button>
              {existing && (
                <button
                  type="button"
                  onClick={() => onDelete(existing.id)}
                  className="px-4 py-2.5 rounded-xl border border-rose-500/50 text-rose-600 text-xs font-bold min-h-[44px] flex items-center gap-1.5"
                >
                  <Trash2 size={14} /> Hapus sesi ini
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={classStudents.length === 0}
              className="px-5 py-2.5 rounded-xl bg-[#173B70] text-white text-xs font-bold min-h-[44px] disabled:opacity-40"
            >
              Simpan Sesi K3
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className={cardCls}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="k3-periode">Periode Rekap</label>
                <div className="flex gap-2">
                  <input
                    id="k3-periode"
                    type="month"
                    value={filterMonth === 'ALL' ? currentMonthISO() : filterMonth}
                    onChange={(e) => setFilterMonth(e.target.value)}
                    disabled={filterMonth === 'ALL'}
                    className={`px-3 py-2 rounded-xl border text-xs min-h-[42px] ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
                  />
                  <button
                    type="button"
                    onClick={() => setFilterMonth(filterMonth === 'ALL' ? currentMonthISO() : 'ALL')}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold min-h-[42px] ${filterMonth === 'ALL' ? 'bg-[#173B70] text-white border-[#173B70]' : ''}`}
                  >
                    {filterMonth === 'ALL' ? 'Semua periode (aktif)' : 'Tampilkan semua periode'}
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={printRecap}
                disabled={periodSessions.length === 0}
                className="px-4 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-bold flex items-center gap-2 min-h-[42px] disabled:opacity-40"
              >
                <Printer size={15} /> Cetak Rekap K3 A4
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className={`p-4 rounded-xl border ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
                <p className="text-[11px] font-bold text-slate-500 uppercase">Sesi tercatat</p>
                <p className="text-2xl font-extrabold">{periodSessions.length}</p>
              </div>
              <div className={`p-4 rounded-xl border ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
                <p className="text-[11px] font-bold text-slate-500 uppercase">Rata-rata kepatuhan</p>
                <p className="text-2xl font-extrabold">{recap.average === null ? '-' : `${recap.average}%`}</p>
              </div>
              <div className={`p-4 rounded-xl border ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
                <p className="text-[11px] font-bold text-slate-500 uppercase">Temuan tingkat berat</p>
                <p className={`text-2xl font-extrabold ${heavyTotal ? 'text-rose-600' : ''}`}>{heavyTotal}</p>
              </div>
            </div>
          </div>

          {periodSessions.length === 0 ? (
            <div className={`${cardCls} text-sm text-slate-500`}>Belum ada sesi K3 pada periode dan kelas ini.</div>
          ) : (
            <>
              <div className={cardCls}>
                <h3 className="font-bold text-base">Kepatuhan per Peserta Didik</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className={`text-xs uppercase ${dark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
                      <tr>
                        <th className="p-3">Nama</th>
                        <th className="p-3 text-center">Sesi</th>
                        <th className="p-3 text-center">Sesuai</th>
                        <th className="p-3 text-center">Tidak sesuai</th>
                        <th className="p-3 text-center">Kepatuhan</th>
                        <th className="p-3 text-center">Temuan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {recap.perStudent.map(({ st, sum }) => (
                        <tr key={st.id}>
                          <td className="p-3 font-semibold">{st.namaLengkap}</td>
                          <td className="p-3 text-center">{sum.sessions}</td>
                          <td className="p-3 text-center text-emerald-600 font-bold">{sum.sesuai}</td>
                          <td className="p-3 text-center text-rose-600 font-bold">{sum.tidak}</td>
                          <td className="p-3 text-center">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${levelBadge(sum.percent)}`}>
                              {sum.percent === null ? 'Belum dinilai' : `${sum.percent}% • ${k3Level(sum.percent)}`}
                            </span>
                          </td>
                          <td className="p-3 text-center text-xs">
                            {sum.findings ? `${sum.findings}${sum.heavyFindings ? ` (${sum.heavyFindings} berat)` : ''}` : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-slate-500">
                  Kepatuhan = butir sesuai ÷ (sesuai + tidak sesuai) pada semua sesi periode ini; N/A tidak dihitung. Kategori: Baik ≥ 90, Cukup ≥ 75, di bawahnya Perlu pembinaan (acuan bawaan aplikasi).
                </p>
              </div>

              {recap.ranking.length > 0 && (
                <div className={cardCls}>
                  <h3 className="font-bold text-base">Butir yang Paling Sering Tidak Sesuai</h3>
                  <ol className="space-y-1.5 text-sm">
                    {recap.ranking.map((r) => (
                      <li key={r.key} className="flex items-center justify-between gap-3">
                        <span>{r.label}</span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 shrink-0">{r.count}×</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {recap.findings.length > 0 && (
                <div className={cardCls}>
                  <h3 className="font-bold text-base">Catatan Temuan Keselamatan</h3>
                  <ul className="space-y-2">
                    {recap.findings.map((f, i) => (
                      <li key={`${f.sessionId}-${f.studentId}-${i}`} className={`p-3 rounded-xl border text-sm ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#178C8C]">{f.tanggal}</span>
                          <span className="font-semibold">{studentName(f.studentId)}</span>
                          <span className={`px-2 py-0.5 rounded-full font-bold ${severityBadge(f.keparahan)}`}>{f.keparahan}</span>
                        </div>
                        <p className="mt-1">{f.uraian}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className={cardCls}>
                <h3 className="font-bold text-base">Daftar Sesi</h3>
                <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                  {recap.sessionSums.map(({ s, sum }) => {
                    const js = jobsheets.find((j) => j.id === s.jobsheetId);
                    return (
                      <li key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-sm">
                          <p className="font-semibold">
                            {s.tanggal}
                            {js ? ` • ${js.nomorJobsheet}` : ''}
                          </p>
                          <p className="text-xs text-slate-500">
                            {sum.studentsAssessed} peserta didik dinilai • rata-rata {sum.averagePercent === null ? '-' : `${sum.averagePercent}%`} • {sum.findings} temuan
                            {s.catatan ? ` • ${s.catatan}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setTanggal(s.tanggal);
                            setTab('input');
                          }}
                          className="px-3 py-2 rounded-xl border text-xs font-bold min-h-[40px]"
                        >
                          Buka sesi
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
