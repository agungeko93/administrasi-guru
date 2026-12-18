/** Layar Rekap Kompetensi: perkembangan per elemen, kompetensi yang belum tercapai, dan rekomendasi tindak lanjut. */
import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Info, Printer } from 'lucide-react';
import type { ATPItem, Assessment, FollowUpRecord, GradeRecord, K3Session, LogbookEntry, PageId, SchoolClass, Student, Subject } from '../../types';
import { buildCompetencyRecap } from '../../utils/competency';
import type { ElementRecap, ElementStatus, StudentRecap, Trend } from '../../utils/competency';
import { currentMonthISO } from '../../utils/date';
import { formatDuration } from '../../utils/logbook';

const STATUS_BADGE: Record<ElementStatus, string> = {
  Tercapai: 'bg-emerald-100 text-emerald-800',
  'Belum tercapai': 'bg-rose-100 text-rose-800',
  'Belum dinilai': 'bg-slate-100 text-slate-600',
};

const PRIORITY_LABEL: Record<number, string> = { 1: 'Segera', 2: 'Perlu', 3: 'Saran' };
const PRIORITY_BADGE: Record<number, string> = {
  1: 'bg-rose-100 text-rose-800',
  2: 'bg-amber-100 text-amber-800',
  3: 'bg-slate-100 text-slate-700',
};

const TrendMark: React.FC<{ trend: Trend }> = ({ trend }) => {
  if (!trend) return null;
  if (trend === 'naik') return <ArrowUp size={13} className="inline text-emerald-600" aria-label="Nilai naik" />;
  if (trend === 'turun') return <ArrowDown size={13} className="inline text-rose-600" aria-label="Nilai turun" />;
  return <ArrowRight size={13} className="inline text-slate-500" aria-label="Nilai tetap" />;
};

const trendText = (t: Trend): string => (t === 'naik' ? 'naik' : t === 'turun' ? 'turun' : t === 'tetap' ? 'tetap' : '-');

export const CompetencyRecapView: React.FC<{
  classes: SchoolClass[];
  students: Student[];
  assessments: Assessment[];
  grades: GradeRecord[];
  atps: ATPItem[];
  subjects: Subject[];
  k3Sessions: K3Session[];
  logbookEntries: LogbookEntry[];
  followUps: FollowUpRecord[];
  defaultKktp: number;
  dark: boolean;
  onNavigate: (p: PageId) => void;
  onOpenPrint: (title: string, content: React.ReactNode) => void;
}> = ({ classes, students, assessments, grades, atps, subjects, k3Sessions, logbookEntries, followUps, defaultKktp, dark, onNavigate, onOpenPrint }) => {
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [month, setMonth] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState('');

  const activeClassId = classes.some((c) => c.id === classId) ? classId : classes[0]?.id || '';
  const activeClass = classes.find((c) => c.id === activeClassId);
  const periodLabel = month === 'ALL' ? 'Semua periode' : `Bulan ${month}`;

  const recap = useMemo(
    () =>
      buildCompetencyRecap({
        classId: activeClassId,
        month,
        students,
        assessments,
        grades,
        atps,
        subjects,
        k3Sessions,
        logbookEntries,
        followUps,
        defaultKktp,
      }),
    [activeClassId, month, students, assessments, grades, atps, subjects, k3Sessions, logbookEntries, followUps, defaultKktp]
  );

  const selected: StudentRecap | undefined = recap.students.find((s) => s.student.id === selectedId);

  const inputCls = `px-3.5 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px] ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`;
  const cardCls = `p-5 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`;
  const miniCard = `p-4 rounded-xl border ${dark ? 'border-slate-700' : 'border-slate-200'}`;

  if (classes.length === 0) {
    return (
      <div className={cardCls}>
        <p className="text-sm font-semibold">Belum ada kelas.</p>
        <p className="text-xs text-slate-500">Tambahkan kelas dan peserta didik di menu Kelas &amp; Peserta Didik terlebih dahulu.</p>
      </div>
    );
  }

  const cellText = (e: ElementRecap): string => (e.latest ? String(e.latest.nilai) : '-');

  const printClass = () =>
    onOpenPrint(
      `REKAP KOMPETENSI PESERTA DIDIK — KELAS ${activeClass?.namaKelas || ''}`,
      <div className="space-y-3 text-xs">
        <p>
          <strong>Periode:</strong> {periodLabel} • <strong>Peserta didik:</strong> {recap.summary.students} • <strong>Perlu remedial:</strong>{' '}
          {recap.summary.needRemedial} • <strong>Belum dinilai:</strong> {recap.summary.notAssessed}
        </p>
        <p className="text-[10px]">
          Nilai di tiap kolom elemen adalah nilai asesmen terbaru pada elemen itu; huruf T = tercapai, BT = belum tercapai terhadap KKTP asesmennya. Elemen
          ditentukan dari ATP yang dikaitkan pada asesmen.
        </p>
        <table className="w-full border-collapse border border-slate-800">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-800 p-2">No</th>
              <th className="border border-slate-800 p-2 text-left">Nama Peserta Didik</th>
              {recap.elements.map((el) => (
                <th key={el.key} className="border border-slate-800 p-2">
                  {el.elemen}
                  <br />
                  <span className="font-normal">({el.subjectName})</span>
                </th>
              ))}
              <th className="border border-slate-800 p-2">K3</th>
              <th className="border border-slate-800 p-2">Logbook</th>
              <th className="border border-slate-800 p-2">Tindak lanjut</th>
            </tr>
          </thead>
          <tbody>
            {recap.students.map((s, i) => (
              <tr key={s.student.id}>
                <td className="border border-slate-800 p-2 text-center">{i + 1}</td>
                <td className="border border-slate-800 p-2">{s.student.namaLengkap}</td>
                {s.elements.map((e) => (
                  <td key={e.key} className="border border-slate-800 p-2 text-center">
                    {e.latest ? `${e.latest.nilai} (${e.status === 'Tercapai' ? 'T' : 'BT'})` : '-'}
                  </td>
                ))}
                <td className="border border-slate-800 p-2 text-center">{s.k3.percent === null ? '-' : `${s.k3.percent}%`}</td>
                <td className="border border-slate-800 p-2 text-center">{s.logbook.entries}</td>
                <td className="border border-slate-800 p-2 text-center">{s.needsAttention ? 'Ya' : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  const printStudent = (s: StudentRecap) =>
    onOpenPrint(
      `LAPORAN PERKEMBANGAN KOMPETENSI — ${s.student.namaLengkap.toUpperCase()}`,
      <div className="space-y-4 text-xs">
        <p>
          <strong>Kelas:</strong> {activeClass?.namaKelas || '-'} • <strong>NIS:</strong> {s.student.nis} • <strong>Periode:</strong> {periodLabel}
        </p>
        {s.elements.length === 0 ? (
          <p>Belum ada asesmen pada periode ini.</p>
        ) : (
          s.elements.map((e) => (
            <div key={e.key}>
              <p className="font-bold">
                {e.elemen} <span className="font-normal">({e.subjectName})</span> — {e.status}
                {e.average !== null ? ` • rata-rata ${e.average}` : ''}
                {e.trend ? ` • tren ${trendText(e.trend)}` : ''}
              </p>
              {e.rows.length > 0 && (
                <table className="w-full border-collapse border border-slate-800 mt-1">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-800 p-1.5">Tanggal</th>
                      <th className="border border-slate-800 p-1.5 text-left">Asesmen</th>
                      <th className="border border-slate-800 p-1.5">Nilai</th>
                      <th className="border border-slate-800 p-1.5">KKTP</th>
                      <th className="border border-slate-800 p-1.5">Ketuntasan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {e.rows.map((r) => (
                      <tr key={r.assessmentId}>
                        <td className="border border-slate-800 p-1.5 text-center">{r.tanggal}</td>
                        <td className="border border-slate-800 p-1.5">{r.judul}</td>
                        <td className="border border-slate-800 p-1.5 text-center">{r.nilai}</td>
                        <td className="border border-slate-800 p-1.5 text-center">{r.kktp}</td>
                        <td className="border border-slate-800 p-1.5 text-center">{r.tuntas ? 'Tuntas' : 'Belum tuntas'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {e.weakComponents.length > 0 && (
                <p className="mt-1">Komponen rubrik yang masih lemah: {e.weakComponents.map((w) => `${w.label} (rata-rata ${w.average})`).join('; ')}.</p>
              )}
            </div>
          ))
        )}
        <p>
          <strong>Checklist K3:</strong>{' '}
          {s.k3.percent === null
            ? 'belum dinilai pada periode ini.'
            : `kepatuhan ${s.k3.percent}% (${s.k3.level}) dari ${s.k3.sessions} sesi; temuan ${s.k3.findings}, kategori Berat ${s.k3.heavyFindings}.`}
        </p>
        <p>
          <strong>Logbook praktik:</strong> {s.logbook.entries} catatan, total waktu {formatDuration(s.logbook.totalMinutes)}; sesuai standar {s.logbook.sesuai}, perlu perbaikan{' '}
          {s.logbook.perbaikan}, belum selesai {s.logbook.belum}.
        </p>
        <div>
          <p className="font-bold">Rekomendasi tindak lanjut:</p>
          {s.recommendations.length === 0 ? (
            <p>Tidak ada tindak lanjut khusus pada periode ini.</p>
          ) : (
            <ol className="list-decimal pl-5 space-y-0.5">
              {s.recommendations.map((r, i) => (
                <li key={i}>
                  [{r.kind}] {r.text}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    );

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs flex items-start gap-3">
        <Info size={18} className="text-[#173B70] dark:text-blue-300 shrink-0 mt-0.5" />
        <p>
          Rekap ini <strong>dihitung otomatis</strong> dari nilai asesmen (termasuk rubrik praktik), checklist K3, logbook, dan remedial; tidak ada data baru yang perlu diinput.
          Elemen ditentukan dari <strong>ATP yang dikaitkan pada asesmen</strong>, dan status elemen mengikuti <strong>nilai terbaru</strong> terhadap KKTP asesmennya.
          Rekomendasi adalah <strong>saran berbasis aturan</strong> untuk membantu guru, bukan keputusan akhir.
        </p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="rk-periode" className="block text-xs font-semibold mb-1">Periode (tanggal asesmen, K3, dan logbook)</label>
            <input
              id="rk-periode"
              type="month"
              value={month === 'ALL' ? currentMonthISO() : month}
              onChange={(e) => setMonth(e.target.value)}
              disabled={month === 'ALL'}
              className={`px-3 py-2 rounded-xl border text-xs min-h-[42px] ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
            />
          </div>
          <button
            type="button"
            onClick={() => setMonth(month === 'ALL' ? currentMonthISO() : 'ALL')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold min-h-[42px] ${month === 'ALL' ? 'bg-[#173B70] text-white border-[#173B70]' : ''}`}
          >
            {month === 'ALL' ? 'Semua periode (aktif)' : 'Tampilkan semua periode'}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Kelas"
            value={activeClassId}
            onChange={(e) => {
              setClassId(e.target.value);
              setSelectedId('');
            }}
            className={inputCls}
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas: {c.namaKelas}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={printClass}
            disabled={recap.students.length === 0}
            className="px-4 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-bold flex items-center gap-2 min-h-[44px] disabled:opacity-40"
          >
            <Printer size={15} /> Cetak Rekap Kelas A4
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className={miniCard}>
          <p className="text-[11px] font-bold text-slate-500 uppercase">Peserta didik</p>
          <p className="text-2xl font-extrabold">{recap.summary.students}</p>
        </div>
        <div className={miniCard}>
          <p className="text-[11px] font-bold text-slate-500 uppercase">Semua elemen tercapai</p>
          <p className="text-2xl font-extrabold text-emerald-600">{recap.summary.allAchieved}</p>
        </div>
        <div className={miniCard}>
          <p className="text-[11px] font-bold text-slate-500 uppercase">Perlu remedial</p>
          <p className={`text-2xl font-extrabold ${recap.summary.needRemedial ? 'text-rose-600' : ''}`}>{recap.summary.needRemedial}</p>
        </div>
        <div className={miniCard}>
          <p className="text-[11px] font-bold text-slate-500 uppercase">Perhatian K3</p>
          <p className={`text-2xl font-extrabold ${recap.summary.k3Attention ? 'text-amber-600' : ''}`}>{recap.summary.k3Attention}</p>
        </div>
        <div className={miniCard}>
          <p className="text-[11px] font-bold text-slate-500 uppercase">Belum dinilai</p>
          <p className="text-2xl font-extrabold">{recap.summary.notAssessed}</p>
        </div>
      </div>

      {recap.elements.length === 0 ? (
        <div className={`${cardCls} text-sm text-slate-500`}>
          Belum ada asesmen untuk kelas ini pada periode terpilih. Buat asesmen dan isi nilainya di menu Asesmen &amp; Penilaian, dan kaitkan ke ATP agar elemen terbaca.
          <div>
            <button type="button" onClick={() => onNavigate('asesmen')} className="mt-3 px-4 py-2.5 rounded-xl bg-[#173B70] text-white text-xs font-semibold min-h-[44px]">
              Buka Asesmen &amp; Penilaian
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className={cardCls}>
            <h3 className="font-bold text-base">Ketuntasan per Elemen (kelas)</h3>
            <ul className="space-y-3">
              {recap.elementStats.map((st) => (
                <li key={st.key} className="space-y-1">
                  <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold">
                    <span>
                      {st.elemen} <span className="font-normal text-slate-500">({st.subjectName})</span>
                    </span>
                    <span>
                      {st.percent === null ? 'Belum ada nilai' : `${st.achieved} dari ${st.graded} tercapai (${st.percent}%)`}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-[#178C8C]" style={{ width: `${st.percent ?? 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className={cardCls}>
            <h3 className="font-bold text-base">Matriks Kompetensi Peserta Didik</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className={`text-xs uppercase ${dark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
                  <tr>
                    <th className="p-3">Nama</th>
                    {recap.elements.map((el) => (
                      <th key={el.key} className="p-3 text-center min-w-[110px]">
                        {el.elemen}
                        <span className="block font-normal normal-case text-[10px] text-slate-500">{el.subjectName}</span>
                      </th>
                    ))}
                    <th className="p-3 text-center">K3</th>
                    <th className="p-3 text-center">Logbook</th>
                    <th className="p-3 text-center">Tindak lanjut</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {recap.students.map((s) => (
                    <tr key={s.student.id} className={selectedId === s.student.id ? (dark ? 'bg-slate-800/60' : 'bg-teal-50') : ''}>
                      <td className="p-3 font-semibold">{s.student.namaLengkap}</td>
                      {s.elements.map((e) => (
                        <td key={e.key} className="p-3 text-center">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${STATUS_BADGE[e.status]}`} title={e.status}>
                            {cellText(e)} <TrendMark trend={e.trend} />
                          </span>
                        </td>
                      ))}
                      <td className="p-3 text-center text-xs font-bold">{s.k3.percent === null ? '-' : `${s.k3.percent}%`}</td>
                      <td className="p-3 text-center text-xs font-bold">{s.logbook.entries || '-'}</td>
                      <td className="p-3 text-center">
                        {s.needsAttention ? (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">Segera</span>
                        ) : s.recommendations.length > 0 ? (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">{s.recommendations.length} saran</span>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedId(selectedId === s.student.id ? '' : s.student.id)}
                          className="px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px]"
                        >
                          {selectedId === s.student.id ? 'Tutup' : 'Detail'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-500">
              Angka pada kolom elemen = nilai asesmen terbaru (hijau: tercapai, merah: belum tercapai, abu-abu: belum dinilai). Panah menunjukkan tren nilai pertama ke terakhir
              (selisih minimal 5 poin). Peserta didik yang belum dinilai tidak dihitung bernilai 0.
            </p>
          </div>
        </>
      )}

      {selected && (
        <div className={cardCls} aria-label={`Detail kompetensi ${selected.student.namaLengkap}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-lg">{selected.student.namaLengkap}</h3>
              <p className="text-xs text-slate-500">
                NIS {selected.student.nis} • {activeClass?.namaKelas} • {periodLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => printStudent(selected)}
              className="px-4 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-bold flex items-center gap-2 min-h-[44px]"
            >
              <Printer size={15} /> Cetak Laporan Peserta Didik
            </button>
          </div>

          <div className="space-y-4">
            {selected.elements.map((e) => (
              <div key={e.key} className={miniCard}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm">{e.elemen}</span>
                  <span className="text-xs text-slate-500">({e.subjectName})</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${STATUS_BADGE[e.status]}`}>{e.status}</span>
                  {e.average !== null && <span className="text-xs text-slate-500">rata-rata {e.average}</span>}
                  {e.trend && (
                    <span className="text-xs text-slate-500">
                      tren {trendText(e.trend)} <TrendMark trend={e.trend} />
                    </span>
                  )}
                </div>
                {e.rows.length === 0 ? (
                  <p className="text-xs text-slate-500 mt-2">Belum ada nilai pada elemen ini.</p>
                ) : (
                  <div className="overflow-x-auto mt-2">
                    <table className="w-full text-xs text-left">
                      <thead className={dark ? 'text-slate-300' : 'text-slate-600'}>
                        <tr>
                          <th className="py-1.5 pr-3">Tanggal</th>
                          <th className="py-1.5 pr-3">Asesmen</th>
                          <th className="py-1.5 pr-3 text-center">Nilai</th>
                          <th className="py-1.5 pr-3 text-center">KKTP</th>
                          <th className="py-1.5 text-center">Ketuntasan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {e.rows.map((r) => (
                          <tr key={r.assessmentId}>
                            <td className="py-1.5 pr-3">{r.tanggal}</td>
                            <td className="py-1.5 pr-3">
                              {r.judul} <span className="text-slate-400">({r.jenis}{r.hasRubric ? ', rubrik' : ''})</span>
                            </td>
                            <td className="py-1.5 pr-3 text-center font-bold">{r.nilai}</td>
                            <td className="py-1.5 pr-3 text-center">{r.kktp}</td>
                            <td className={`py-1.5 text-center font-bold ${r.tuntas ? 'text-emerald-600' : 'text-rose-600'}`}>{r.tuntas ? 'Tuntas' : 'Belum tuntas'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {e.weakComponents.length > 0 && (
                  <p className="text-xs mt-2 text-amber-700 dark:text-amber-300">
                    Komponen rubrik yang masih lemah: {e.weakComponents.map((w) => `${w.label} (rata-rata ${w.average} dari 4)`).join('; ')}
                  </p>
                )}
                {e.remedials.length > 0 && (
                  <p className="text-xs mt-1 text-slate-500">
                    Remedial tercatat: {e.remedials.map((r) => `${r.tanggal || 'tanpa tanggal'} (nilai akhir ${r.nilaiAkhir})`).join('; ')}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className={miniCard}>
              <p className="text-xs font-bold uppercase text-slate-500">Checklist K3</p>
              {selected.k3.percent === null ? (
                <p className="text-sm mt-1">Belum dinilai pada periode ini.</p>
              ) : (
                <p className="text-sm mt-1">
                  Kepatuhan <strong>{selected.k3.percent}%</strong> ({selected.k3.level}) dari {selected.k3.sessions} sesi. Temuan: {selected.k3.findings}
                  {selected.k3.heavyFindings > 0 ? `, kategori Berat: ${selected.k3.heavyFindings}` : ''}.
                </p>
              )}
              <button type="button" onClick={() => onNavigate('k3')} className="mt-2 text-xs font-semibold text-[#178C8C] underline">
                Buka Checklist K3
              </button>
            </div>
            <div className={miniCard}>
              <p className="text-xs font-bold uppercase text-slate-500">Logbook Praktik</p>
              <p className="text-sm mt-1">
                {selected.logbook.entries} catatan • {formatDuration(selected.logbook.totalMinutes)} • sesuai standar {selected.logbook.sesuai}, perlu perbaikan{' '}
                {selected.logbook.perbaikan}, belum selesai {selected.logbook.belum}.
              </p>
              <button type="button" onClick={() => onNavigate('logbook')} className="mt-2 text-xs font-semibold text-[#178C8C] underline">
                Buka Logbook
              </button>
            </div>
          </div>

          <div className={miniCard}>
            <p className="text-xs font-bold uppercase text-slate-500 mb-2">Rekomendasi tindak lanjut</p>
            {selected.recommendations.length === 0 ? (
              <p className="text-sm">Tidak ada tindak lanjut khusus pada periode ini.</p>
            ) : (
              <ul className="space-y-2">
                {selected.recommendations.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold ${PRIORITY_BADGE[r.priority]}`}>{PRIORITY_LABEL[r.priority]}</span>
                    <span>
                      <strong>{r.kind}:</strong> {r.text}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {selected.recommendations.some((r) => r.kind === 'Remedial') && (
              <button type="button" onClick={() => onNavigate('remedial')} className="mt-3 px-4 py-2 rounded-xl border border-[#178C8C] text-[#178C8C] text-xs font-semibold min-h-[40px]">
                Catat program remedial
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
