/** Layar Logbook Praktik: catatan pekerjaan praktik per peserta didik/kelompok dan rekap waktu serta hasil. */
import React, { useMemo, useRef, useState } from 'react';
import { Edit3, Info, Printer, Trash2 } from 'lucide-react';
import type { Jobsheet, LogbookEntry, SchoolClass, Student } from '../../types';
import { currentMonthISO, todayISO } from '../../utils/date';
import { uid } from '../../utils/id';
import {
  buildLogbookEntry, filterLogbook, formatDuration, logbookParticipants, logbookStudentSummary, LOGBOOK_RESULTS, MAX_DURATION,
  MAX_PHOTO_LINKS, MENIT_PER_JP, resultBadge, validateLogbookInput,
} from '../../utils/logbook';
import type { LogbookInput } from '../../utils/logbook';

const DURATION_CHIPS = [45, 90, 135, 180, 270];

const emptyForm = (): LogbookInput => ({
  tanggal: todayISO(),
  classId: '',
  jenis: 'Individu',
  namaKelompok: '',
  studentIds: [],
  jobsheetId: '',
  materi: '',
  pekerjaan: '',
  durasiMenit: '',
  hasil: 'Selesai sesuai standar',
  catatanGuru: '',
  fotoText: '',
});

export const LogbookView: React.FC<{
  entries: LogbookEntry[];
  classes: SchoolClass[];
  students: Student[];
  jobsheets: Jobsheet[];
  dark: boolean;
  onSave: (entry: LogbookEntry) => void;
  onDelete: (id: string) => void;
  onOpenPrint: (title: string, content: React.ReactNode) => void;
}> = ({ entries, classes, students, jobsheets, dark, onSave, onDelete, onOpenPrint }) => {
  const [tab, setTab] = useState<'catatan' | 'rekap'>('catatan');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [filterMonth, setFilterMonth] = useState<string>(currentMonthISO());
  const [form, setForm] = useState<LogbookInput>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const activeClassId = classes.some((c) => c.id === classId) ? classId : classes[0]?.id || '';
  const activeClass = classes.find((c) => c.id === activeClassId);
  const patch = (p: Partial<LogbookInput>) => setForm((f) => ({ ...f, ...p }));

  // Peserta didik nonaktif tetap muncul bila sudah menjadi anggota catatan yang sedang diedit.
  const selectable = students.filter((s) => s.classId === activeClassId && (s.statusAktif === 'Aktif' || form.studentIds.includes(s.id)));
  const studentName = (id: string): string => students.find((s) => s.id === id)?.namaLengkap || '(peserta didik tidak ditemukan)';

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
    setError('');
  };

  const changeClass = (id: string) => {
    setClassId(id);
    resetForm();
  };

  const changeJenis = (jenis: 'Individu' | 'Kelompok') =>
    patch({ jenis, studentIds: jenis === 'Individu' ? form.studentIds.slice(0, 1) : form.studentIds });

  const toggleMember = (id: string) =>
    patch({ studentIds: form.studentIds.includes(id) ? form.studentIds.filter((x) => x !== id) : [...form.studentIds, id] });

  const pickJobsheet = (id: string) => {
    const js = jobsheets.find((j) => j.id === id);
    patch({ jobsheetId: id, materi: !form.materi.trim() && js ? js.judulPekerjaan : form.materi });
  };

  const startEdit = (e: LogbookEntry) => {
    setClassId(e.classId);
    setEditingId(e.id);
    setForm({
      tanggal: e.tanggal,
      classId: e.classId,
      jenis: e.jenis,
      namaKelompok: e.namaKelompok,
      studentIds: [...e.studentIds],
      jobsheetId: e.jobsheetId,
      materi: e.materi,
      pekerjaan: e.pekerjaan,
      durasiMenit: String(e.durasiMenit),
      hasil: e.hasil,
      catatanGuru: e.catatanGuru,
      fotoText: e.fotoLinks.join('\n'),
    });
    setError('');
    setTab('catatan');
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const input: LogbookInput = { ...form, classId: activeClassId };
    const err = validateLogbookInput(input);
    if (err) {
      setError(err);
      return;
    }
    onSave(buildLogbookEntry(input, editingId || undefined, () => uid('log'), new Date().toISOString()));
    resetForm();
  };

  const periodEntries = useMemo(() => filterLogbook(entries, activeClassId, filterMonth), [entries, activeClassId, filterMonth]);
  const periodLabel = filterMonth === 'ALL' ? 'Semua periode' : `Bulan ${filterMonth}`;
  const recap = useMemo(() => {
    const members = students.filter(
      (s) => s.classId === activeClassId && (s.statusAktif === 'Aktif' || periodEntries.some((e) => e.studentIds.includes(s.id)))
    );
    return members.map((st) => ({ st, sum: logbookStudentSummary(periodEntries, st.id) }));
  }, [students, activeClassId, periodEntries]);
  const unfinished = periodEntries.filter((e) => e.hasil === 'Belum selesai').length;
  const jobsheetLabel = (id: string): string => {
    if (!id) return '';
    const js = jobsheets.find((j) => j.id === id);
    return js ? `${js.nomorJobsheet} — ${js.judulPekerjaan}` : '(jobsheet sudah dihapus)';
  };

  const printRecap = () =>
    onOpenPrint(
      `REKAPITULASI LOGBOOK PRAKTIK — KELAS ${activeClass?.namaKelas || ''}`,
      <div className="space-y-3 text-xs">
        <p>
          <strong>Periode:</strong> {periodLabel} • <strong>Jumlah catatan:</strong> {periodEntries.length} • <strong>Peserta didik tercatat:</strong>{' '}
          {logbookParticipants(periodEntries)}
        </p>
        <table className="w-full border-collapse border border-slate-800">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-800 p-2">No</th>
              <th className="border border-slate-800 p-2 text-left">Nama Peserta Didik</th>
              <th className="border border-slate-800 p-2">Catatan</th>
              <th className="border border-slate-800 p-2">Total Waktu</th>
              <th className="border border-slate-800 p-2">Sesuai Standar</th>
              <th className="border border-slate-800 p-2">Perlu Perbaikan</th>
              <th className="border border-slate-800 p-2">Belum Selesai</th>
              <th className="border border-slate-800 p-2">Terakhir</th>
            </tr>
          </thead>
          <tbody>
            {recap.map(({ st, sum }, i) => (
              <tr key={st.id}>
                <td className="border border-slate-800 p-2 text-center">{i + 1}</td>
                <td className="border border-slate-800 p-2">{st.namaLengkap}</td>
                <td className="border border-slate-800 p-2 text-center">{sum.entries}</td>
                <td className="border border-slate-800 p-2 text-center">{formatDuration(sum.totalMinutes)}</td>
                <td className="border border-slate-800 p-2 text-center">{sum.sesuai}</td>
                <td className="border border-slate-800 p-2 text-center">{sum.perbaikan}</td>
                <td className="border border-slate-800 p-2 text-center">{sum.belum}</td>
                <td className="border border-slate-800 p-2 text-center">{sum.lastDate || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {periodEntries.length > 0 && (
          <div>
            <p className="font-bold mb-1">Daftar catatan:</p>
            <table className="w-full border-collapse border border-slate-800">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-800 p-2">Tanggal</th>
                  <th className="border border-slate-800 p-2 text-left">Pelaksana</th>
                  <th className="border border-slate-800 p-2 text-left">Pekerjaan</th>
                  <th className="border border-slate-800 p-2">Durasi</th>
                  <th className="border border-slate-800 p-2">Hasil</th>
                </tr>
              </thead>
              <tbody>
                {periodEntries.map((e) => (
                  <tr key={e.id}>
                    <td className="border border-slate-800 p-2 text-center">{e.tanggal}</td>
                    <td className="border border-slate-800 p-2">
                      {e.jenis === 'Kelompok' ? `${e.namaKelompok}: ` : ''}
                      {e.studentIds.map(studentName).join(', ')}
                    </td>
                    <td className="border border-slate-800 p-2">{e.pekerjaan}</td>
                    <td className="border border-slate-800 p-2 text-center">{formatDuration(e.durasiMenit)}</td>
                    <td className="border border-slate-800 p-2 text-center">{e.hasil}</td>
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

  if (classes.length === 0) {
    return (
      <div className={cardCls}>
        <p className="text-sm font-semibold">Belum ada kelas.</p>
        <p className="text-xs text-slate-500">Tambahkan kelas dan peserta didik di menu Kelas &amp; Peserta Didik sebelum mengisi logbook.</p>
      </div>
    );
  }

  const monthFilter = (
    <div className="flex flex-wrap items-end gap-2">
      <div>
        <label className="block text-xs font-semibold mb-1" htmlFor="lb-periode">Periode</label>
        <input
          id="lb-periode"
          type="month"
          value={filterMonth === 'ALL' ? currentMonthISO() : filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
          disabled={filterMonth === 'ALL'}
          className={`px-3 py-2 rounded-xl border text-xs min-h-[42px] ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
        />
      </div>
      <button
        type="button"
        onClick={() => setFilterMonth(filterMonth === 'ALL' ? currentMonthISO() : 'ALL')}
        className={`px-3.5 py-2 rounded-xl border text-xs font-bold min-h-[42px] ${filterMonth === 'ALL' ? 'bg-[#173B70] text-white border-[#173B70]' : ''}`}
      >
        {filterMonth === 'ALL' ? 'Semua periode (aktif)' : 'Tampilkan semua periode'}
      </button>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs flex items-start gap-3">
        <Info size={18} className="text-[#173B70] dark:text-blue-300 shrink-0 mt-0.5" />
        <p>
          Catat pekerjaan praktik tiap peserta didik atau kelompok: pekerjaan, lama praktik, hasil, dan catatan guru. Pada catatan kelompok, durasi dan hasil
          berlaku untuk <strong>setiap anggota</strong>. Dokumentasi foto disimpan sebagai <strong>tautan https</strong> (mis. Google Drive), bukan file di dalam aplikasi,
          agar data tetap ringan dan muat dikirim ke cloud.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800 w-fit">
          {(['catatan', 'rekap'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all min-h-[40px] ${
                tab === t ? 'bg-[#173B70] text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t === 'catatan' ? 'Catatan Praktik' : `Rekap (${periodEntries.length} Catatan)`}
            </button>
          ))}
        </div>
        <select
          aria-label="Kelas"
          value={activeClassId}
          onChange={(e) => changeClass(e.target.value)}
          className={`px-3.5 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px] ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
        >
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              Kelas: {c.namaKelas}
            </option>
          ))}
        </select>
      </div>

      {tab === 'catatan' ? (
        <>
          <form ref={formRef} onSubmit={handleSubmit} className={cardCls} aria-label="Formulir logbook praktik">
            <h3 className="font-bold text-base">{editingId ? 'Edit Catatan Praktik' : 'Tambah Catatan Praktik'}</h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="lb-tanggal" className="block text-[11px] font-semibold mb-1">Tanggal Praktik</label>
                <input id="lb-tanggal" type="date" className={inputCls} value={form.tanggal} onChange={(e) => patch({ tanggal: e.target.value })} />
              </div>
              <div>
                <label htmlFor="lb-jenis" className="block text-[11px] font-semibold mb-1">Pelaksana</label>
                <select id="lb-jenis" className={inputCls} value={form.jenis} onChange={(e) => changeJenis(e.target.value as 'Individu' | 'Kelompok')}>
                  <option value="Individu">Individu</option>
                  <option value="Kelompok">Kelompok</option>
                </select>
              </div>
              <div>
                <label htmlFor="lb-jobsheet" className="block text-[11px] font-semibold mb-1">Jobsheet (opsional)</label>
                <select id="lb-jobsheet" className={inputCls} value={form.jobsheetId} onChange={(e) => pickJobsheet(e.target.value)}>
                  <option value="">— Tidak dikaitkan —</option>
                  {jobsheets.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.nomorJobsheet} — {j.judulPekerjaan}
                    </option>
                  ))}
                  {form.jobsheetId && !jobsheets.some((j) => j.id === form.jobsheetId) && <option value={form.jobsheetId}>(jobsheet sudah dihapus)</option>}
                </select>
              </div>
            </div>

            {form.jenis === 'Individu' ? (
              <div>
                <label htmlFor="lb-siswa" className="block text-[11px] font-semibold mb-1">Peserta Didik *</label>
                <select id="lb-siswa" className={inputCls} value={form.studentIds[0] || ''} onChange={(e) => patch({ studentIds: e.target.value ? [e.target.value] : [] })}>
                  <option value="">— Pilih peserta didik —</option>
                  {selectable.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.namaLengkap}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label htmlFor="lb-kelompok" className="block text-[11px] font-semibold mb-1">Nama Kelompok *</label>
                  <input id="lb-kelompok" className={inputCls} value={form.namaKelompok} onChange={(e) => patch({ namaKelompok: e.target.value })} placeholder="mis. Kelompok 1 — Unit Supra X" />
                </div>
                <div role="group" aria-labelledby="lb-anggota-label">
                  <p id="lb-anggota-label" className="text-[11px] font-semibold mb-1.5">
                    Anggota * <span className="font-normal text-slate-500">({form.studentIds.length} dipilih)</span>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {selectable.map((s) => {
                      const on = form.studentIds.includes(s.id);
                      return (
                        <label
                          key={s.id}
                          className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer min-h-[44px] ${
                            on ? 'border-[#178C8C] bg-[#178C8C]/10' : dark ? 'border-slate-700' : 'border-slate-200'
                          }`}
                        >
                          <input type="checkbox" className="w-4 h-4" checked={on} onChange={() => toggleMember(s.id)} />
                          <span>{s.namaLengkap}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label htmlFor="lb-materi" className="block text-[11px] font-semibold mb-1">Materi / Topik</label>
                <input id="lb-materi" className={inputCls} value={form.materi} onChange={(e) => patch({ materi: e.target.value })} placeholder="mis. Penyetelan celah katup" />
              </div>
              <div>
                <label htmlFor="lb-durasi" className="block text-[11px] font-semibold mb-1">Durasi Praktik (menit) *</label>
                <input
                  id="lb-durasi"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_DURATION}
                  className={inputCls}
                  value={form.durasiMenit}
                  onChange={(e) => patch({ durasiMenit: e.target.value })}
                />
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  {DURATION_CHIPS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => patch({ durasiMenit: String(m) })}
                      className={`text-[11px] px-2 py-1 rounded-lg border min-h-[28px] ${dark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}
                    >
                      {m / MENIT_PER_JP} JP ({m})
                    </button>
                  ))}
                  {/^\d+$/.test(String(form.durasiMenit)) && Number(form.durasiMenit) > 0 && (
                    <span className="text-[11px] text-slate-500">= {formatDuration(Number(form.durasiMenit))}</span>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="lb-pekerjaan" className="block text-[11px] font-semibold mb-1">Uraian Pekerjaan Praktik *</label>
              <textarea
                id="lb-pekerjaan"
                rows={3}
                className={`${inputCls} min-h-[88px]`}
                value={form.pekerjaan}
                onChange={(e) => patch({ pekerjaan: e.target.value })}
                placeholder="Apa yang dikerjakan: unit, komponen, langkah, dan alat yang dipakai"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label htmlFor="lb-hasil" className="block text-[11px] font-semibold mb-1">Hasil Pekerjaan *</label>
                <select id="lb-hasil" className={inputCls} value={form.hasil} onChange={(e) => patch({ hasil: e.target.value })}>
                  {LOGBOOK_RESULTS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.value}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="lb-catatan" className="block text-[11px] font-semibold mb-1">Catatan Guru</label>
                <input id="lb-catatan" className={inputCls} value={form.catatanGuru} onChange={(e) => patch({ catatanGuru: e.target.value })} placeholder="Umpan balik atau tindak lanjut" />
              </div>
            </div>

            <div>
              <label htmlFor="lb-foto" className="block text-[11px] font-semibold mb-1">
                Tautan Dokumentasi Foto (opsional, satu per baris, maks. {MAX_PHOTO_LINKS})
              </label>
              <textarea
                id="lb-foto"
                rows={2}
                className={`${inputCls} min-h-[64px] font-mono text-xs`}
                value={form.fotoText}
                onChange={(e) => patch({ fotoText: e.target.value })}
                placeholder="https://drive.google.com/..."
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold" role="alert">
                {error}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">
                {editingId ? 'Simpan Perubahan' : '+ Simpan Catatan Praktik'}
              </button>
              {(editingId || form.pekerjaan || form.studentIds.length > 0) && (
                <button type="button" onClick={resetForm} className="px-4 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px]">
                  {editingId ? 'Batal' : 'Kosongkan'}
                </button>
              )}
            </div>
          </form>

          <div className={cardCls}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h3 className="font-bold text-base">Daftar Catatan ({periodEntries.length})</h3>
              {monthFilter}
            </div>
            {periodEntries.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">Belum ada catatan praktik pada periode dan kelas ini.</p>
            ) : (
              <ul className="space-y-3">
                {periodEntries.map((e) => (
                  <li
                    key={e.id}
                    className={`p-4 rounded-xl border flex items-start justify-between gap-3 ${
                      editingId === e.id ? 'border-[#178C8C] ring-1 ring-[#178C8C]' : dark ? 'border-slate-700' : 'border-slate-200'
                    }`}
                  >
                    <div className="min-w-0 space-y-1.5 text-sm">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#178C8C]">{e.tanggal}</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">{e.jenis}</span>
                        <span className={`px-2 py-0.5 rounded-full font-bold ${resultBadge(e.hasil)}`}>{e.hasil}</span>
                        <span className="text-slate-500">{formatDuration(e.durasiMenit)}</span>
                      </div>
                      <p className="font-semibold">
                        {e.jenis === 'Kelompok' ? `${e.namaKelompok} — ` : ''}
                        {e.studentIds.map(studentName).join(', ')}
                      </p>
                      {(e.materi || e.jobsheetId) && (
                        <p className="text-xs text-slate-500">
                          {e.materi}
                          {e.materi && e.jobsheetId ? ' • ' : ''}
                          {jobsheetLabel(e.jobsheetId)}
                        </p>
                      )}
                      <p className="whitespace-pre-line">{e.pekerjaan}</p>
                      {e.catatanGuru && <p className="text-xs text-amber-700 dark:text-amber-300">Catatan guru: {e.catatanGuru}</p>}
                      {e.fotoLinks.length > 0 && (
                        <p className="text-xs flex flex-wrap gap-x-3 gap-y-1">
                          {e.fotoLinks.map((l, i) => (
                            <a key={l} href={l} target="_blank" rel="noopener noreferrer" className="text-[#178C8C] underline">
                              Foto {i + 1}
                            </a>
                          ))}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => startEdit(e)} className="p-2 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg" title="Edit catatan">
                        <Edit3 size={16} />
                      </button>
                      <button type="button" onClick={() => onDelete(e.id)} className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg" title="Hapus catatan">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : (
        <div className="space-y-5">
          <div className={cardCls}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              {monthFilter}
              <button
                type="button"
                onClick={printRecap}
                disabled={periodEntries.length === 0}
                className="px-4 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-bold flex items-center gap-2 min-h-[42px] disabled:opacity-40"
              >
                <Printer size={15} /> Cetak Rekap Logbook A4
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className={`p-4 rounded-xl border ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
                <p className="text-[11px] font-bold text-slate-500 uppercase">Catatan</p>
                <p className="text-2xl font-extrabold">{periodEntries.length}</p>
              </div>
              <div className={`p-4 rounded-xl border ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
                <p className="text-[11px] font-bold text-slate-500 uppercase">Peserta didik tercatat</p>
                <p className="text-2xl font-extrabold">{logbookParticipants(periodEntries)}</p>
              </div>
              <div className={`p-4 rounded-xl border ${dark ? 'border-slate-700' : 'border-slate-200'}`}>
                <p className="text-[11px] font-bold text-slate-500 uppercase">Catatan belum selesai</p>
                <p className={`text-2xl font-extrabold ${unfinished ? 'text-rose-600' : ''}`}>{unfinished}</p>
              </div>
            </div>
          </div>

          {periodEntries.length === 0 ? (
            <div className={`${cardCls} text-sm text-slate-500`}>Belum ada catatan praktik pada periode dan kelas ini.</div>
          ) : (
            <div className={cardCls}>
              <h3 className="font-bold text-base">Rekap per Peserta Didik</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className={`text-xs uppercase ${dark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
                    <tr>
                      <th className="p-3">Nama</th>
                      <th className="p-3 text-center">Catatan</th>
                      <th className="p-3 text-center">Total waktu</th>
                      <th className="p-3 text-center">Sesuai standar</th>
                      <th className="p-3 text-center">Perlu perbaikan</th>
                      <th className="p-3 text-center">Belum selesai</th>
                      <th className="p-3 text-center">Terakhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {recap.map(({ st, sum }) => (
                      <tr key={st.id}>
                        <td className="p-3 font-semibold">{st.namaLengkap}</td>
                        <td className="p-3 text-center">{sum.entries}</td>
                        <td className="p-3 text-center">{formatDuration(sum.totalMinutes)}</td>
                        <td className="p-3 text-center text-emerald-600 font-bold">{sum.sesuai}</td>
                        <td className="p-3 text-center text-amber-600 font-bold">{sum.perbaikan}</td>
                        <td className="p-3 text-center text-rose-600 font-bold">{sum.belum}</td>
                        <td className="p-3 text-center text-xs">{sum.lastDate || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500">
                Catatan kelompok dihitung penuh untuk tiap anggota. Peserta didik yang belum punya catatan pada periode ini tampil dengan angka 0.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
