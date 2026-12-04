/** Layar Alur Tujuan Pembelajaran (ATP). */
import React, { useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Edit3, Printer, Trash2 } from 'lucide-react';
import { richToPlain } from '../../RichTextEditor';
import type { AlurCounts } from '../../components/common/AlurStepper';
import { AlurStepper } from '../../components/common/AlurStepper';
import type { ATPItem, AppSettings, CPAnalysis, LearningObjective, PageId, Subject } from '../../types';
import { compareTp } from '../../utils/curriculum';
import { uid } from '../../utils/id';

export const PRINSIP_OPTIONS = [
  'Konkret ke abstrak',
  'Mudah ke sulit',
  'Umum ke khusus',
  'Prosedural (tahapan keterampilan)',
  'Lainnya',
];

export const ATPView: React.FC<{
  atps: ATPItem[];
  tps: LearningObjective[];
  subjects: Subject[];
  analyses: CPAnalysis[];
  settings: AppSettings;
  dark: boolean;
  counts: AlurCounts;
  onNavigate: (p: PageId) => void;
  onAddMany: (items: ATPItem[]) => void;
  onUpdate: (item: ATPItem) => void;
  onReorder: (next: ATPItem[]) => void;
  onDelete: (id: string) => void;
  onOpenPrint: (title: string, content: React.ReactNode) => void;
}> = ({ atps, tps, subjects, analyses, settings, dark, counts, onNavigate, onAddMany, onUpdate, onReorder, onDelete, onOpenPrint }) => {
  const [subjectIdState, setSubjectIdState] = useState('');
  const subjectId = subjects.some((s) => s.id === subjectIdState) ? subjectIdState : subjects[0]?.id || '';
  const subject = subjects.find((s) => s.id === subjectId);

  const [tpIdState, setTpIdState] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [semester, setSemester] = useState<'Ganjil' | 'Genap'>(settings.semester);
  const [jp, setJp] = useState(12);
  const [prinsip, setPrinsip] = useState(PRINSIP_OPTIONS[0]);
  const [formError, setFormError] = useState('');

  const sortedAtps = [...atps].sort((a, b) => a.urutan - b.urutan);
  const visible = sortedAtps.filter((a) => a.subjectId === subjectId);
  const availableTps = tps
    .filter((x) => x.subjectId === subjectId && !atps.some((a) => a.tpId === x.id))
    .sort(compareTp);
  const tpId = availableTps.some((x) => x.id === tpIdState) ? tpIdState : availableTps[0]?.id || '';
  const editingItem = atps.find((a) => a.id === editingId);

  const totalJp = (sem?: 'Ganjil' | 'Genap') =>
    visible.filter((a) => !sem || a.semester === sem).reduce((s, a) => s + (Number(a.alokasiJp) || 0), 0);

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;
  const cardCls = `rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`;

  const resetForm = () => {
    setEditingId(null);
    setFormError('');
    setJp(12);
  };

  const buildAtp = (tp: LearningObjective): ATPItem => {
    const src = analyses.filter((a) => tp.analysisIds.includes(a.id));
    return {
      id: uid('atp'),
      subjectId: tp.subjectId,
      analysisId: src[0]?.id || '',
      tpId: tp.id,
      tingkat: tp.tingkat,
      prinsipUrutan: prinsip,
      fase: tp.fase,
      tahunAjaran: settings.tahunAjaran,
      semester,
      elemen: tp.elemen,
      kodeTp: tp.kodeTp,
      tujuanPembelajaran: tp.rumusan,
      kompetensi: src.map((a) => richToPlain(a.kompetensi, { oneLine: true })).join('; '),
      lingkupMateri: Array.from(new Set(src.map((a) => richToPlain(a.lingkupMateri, { oneLine: true })))).join('; '),
      urutan: 0, // diberi nomor urut final oleh penyimpan data
      alokasiJp: jp,
      keterangan: '',
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!(jp > 0)) {
      setFormError('Alokasi waktu harus lebih dari 0 JP.');
      return;
    }
    if (editingItem) {
      onUpdate({ ...editingItem, alokasiJp: jp, semester, prinsipUrutan: prinsip });
      resetForm();
      return;
    }
    const tp = availableTps.find((x) => x.id === tpId);
    if (!tp) {
      setFormError('Pilih TP yang akan dimasukkan ke ATP.');
      return;
    }
    onAddMany([buildAtp(tp)]);
    setTpIdState('');
  };

  const addAllRemaining = () => {
    if (!(jp > 0)) {
      setFormError('Alokasi waktu harus lebih dari 0 JP.');
      return;
    }
    setFormError('');
    onAddMany(availableTps.map(buildAtp));
    setTpIdState('');
  };

  const startEdit = (item: ATPItem) => {
    setEditingId(item.id);
    setJp(item.alokasiJp);
    setSemester(item.semester);
    setPrinsip(item.prinsipUrutan || PRINSIP_OPTIONS[0]);
    setFormError('');
  };

  // Menggeser urutan di antara TP pada mata pelajaran yang sama (urutan global tetap konsisten)
  const moveItem = (visibleIndex: number, dir: -1 | 1) => {
    const a = visible[visibleIndex];
    const b = visible[visibleIndex + dir];
    if (!a || !b) return;
    const copy = [...sortedAtps];
    const ia = copy.findIndex((x) => x.id === a.id);
    const ib = copy.findIndex((x) => x.id === b.id);
    [copy[ia], copy[ib]] = [copy[ib], copy[ia]];
    onReorder(copy.map((item, idx) => ({ ...item, urutan: idx + 1 })));
  };

  if (subjects.length === 0) {
    return (
      <div className="space-y-6">
        <AlurStepper current="atp" counts={counts} dark={dark} onNavigate={onNavigate} />
        <div className={`${cardCls} p-6 text-sm`}>Belum ada mata pelajaran.</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AlurStepper current="atp" counts={counts} dark={dark} onNavigate={onNavigate} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-base">Alur Tujuan Pembelajaran (ATP)</h3>
          <p className="text-xs text-slate-500">
            Urutkan TP secara logis dari awal hingga akhir fase, lalu tentukan alokasi waktu (JP) tiap TP.
          </p>
        </div>
        <button
          disabled={visible.length === 0}
          onClick={() =>
            onOpenPrint(
              `ALUR TUJUAN PEMBELAJARAN (ATP) — ${subject?.namaMapel || ''} — T.A. ${settings.tahunAjaran}`,
              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 p-2">No</th>
                    <th className="border border-slate-800 p-2">Kode TP</th>
                    <th className="border border-slate-800 p-2">Kelas</th>
                    <th className="border border-slate-800 p-2">Smt</th>
                    <th className="border border-slate-800 p-2">Elemen</th>
                    <th className="border border-slate-800 p-2">Tujuan Pembelajaran</th>
                    <th className="border border-slate-800 p-2">Lingkup Materi</th>
                    <th className="border border-slate-800 p-2">Alokasi</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((a, i) => (
                    <tr key={a.id}>
                      <td className="border border-slate-800 p-2 text-center">{i + 1}</td>
                      <td className="border border-slate-800 p-2 font-bold">{a.kodeTp}</td>
                      <td className="border border-slate-800 p-2 text-center">{a.tingkat || '-'}</td>
                      <td className="border border-slate-800 p-2 text-center">{a.semester}</td>
                      <td className="border border-slate-800 p-2">{a.elemen}</td>
                      <td className="border border-slate-800 p-2">{a.tujuanPembelajaran}</td>
                      <td className="border border-slate-800 p-2">{a.lingkupMateri}</td>
                      <td className="border border-slate-800 p-2 text-center">{a.alokasiJp} JP</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          }
          className="px-4 py-2.5 rounded-xl bg-[#178C8C] disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-2 min-h-[44px]"
        >
          <Printer size={16} /> Pratinjau Cetak ATP
        </button>
      </div>

      <div className={`${cardCls} p-5 space-y-4`}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-xs font-semibold mb-1">Mata Pelajaran</label>
            <select
              className={inputCls}
              value={subjectId}
              onChange={(e) => {
                setSubjectIdState(e.target.value);
                setTpIdState('');
                resetForm();
              }}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.namaMapel} (Fase {s.fase})</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="px-3 py-2 rounded-xl bg-[#173B70]/10 text-[#173B70] dark:bg-blue-900/40 dark:text-blue-200">Ganjil: {totalJp('Ganjil')} JP</span>
            <span className="px-3 py-2 rounded-xl bg-[#173B70]/10 text-[#173B70] dark:bg-blue-900/40 dark:text-blue-200">Genap: {totalJp('Genap')} JP</span>
            <span className="px-3 py-2 rounded-xl bg-[#178C8C]/15 text-[#178C8C]">Total: {totalJp()} JP</span>
          </div>
        </div>

        {availableTps.length === 0 && !editingItem ? (
          <div className="text-sm text-slate-500">
            {tps.some((x) => x.subjectId === subjectId)
              ? 'Semua TP pada mata pelajaran ini sudah masuk ATP.'
              : 'Belum ada Tujuan Pembelajaran untuk mata pelajaran ini.'}{' '}
            <button type="button" onClick={() => onNavigate('tp')} className="text-[#178C8C] font-semibold underline">
              Buka halaman TP
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <h4 className="font-bold text-sm">{editingItem ? `Atur ${editingItem.kodeTp}` : 'Tambahkan TP ke ATP'}</h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold mb-1">Tujuan Pembelajaran</label>
                {editingItem ? (
                  <div className={`${inputCls} flex items-center text-xs`}>
                    {editingItem.kodeTp} — {editingItem.tujuanPembelajaran.slice(0, 80)}
                    {editingItem.tujuanPembelajaran.length > 80 ? '…' : ''}
                  </div>
                ) : (
                  <select className={inputCls} value={tpId} onChange={(e) => setTpIdState(e.target.value)}>
                    {availableTps.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.kodeTp} — {x.rumusan.length > 70 ? `${x.rumusan.slice(0, 70)}…` : x.rumusan}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Semester</label>
                <select className={inputCls} value={semester} onChange={(e) => setSemester(e.target.value as 'Ganjil' | 'Genap')}>
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Alokasi (JP)</label>
                <input type="number" min={1} className={inputCls} value={jp} onChange={(e) => setJp(Number(e.target.value))} />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Prinsip pengurutan</label>
              <select className={inputCls} value={prinsip} onChange={(e) => setPrinsip(e.target.value)}>
                {PRINSIP_OPTIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2" role="alert">
                <AlertTriangle size={15} className="shrink-0" /> {formError}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">
                {editingItem ? 'Simpan Perubahan' : '+ Tambahkan ke ATP'}
              </button>
              {!editingItem && availableTps.length > 1 && (
                <button
                  type="button"
                  onClick={addAllRemaining}
                  className="px-4 py-2.5 rounded-xl border border-[#178C8C] text-[#178C8C] text-sm font-semibold min-h-[44px]"
                >
                  Tambahkan semua TP yang tersisa ({availableTps.length})
                </button>
              )}
              {editingItem && (
                <button type="button" onClick={resetForm} className="px-4 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px]">
                  Batal
                </button>
              )}
            </div>
          </form>
        )}
      </div>

      <div className="space-y-2.5">
        {visible.length === 0 ? (
          <div className={`${cardCls} p-6 text-sm text-slate-500`}>Belum ada TP dalam ATP untuk mata pelajaran ini.</div>
        ) : (
          visible.map((item, idx) => (
            <div key={item.id} className={`${cardCls} p-4 flex items-center justify-between gap-4`}>
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#173B70] text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#178C8C]">{item.kodeTp}</span>
                    {item.tingkat && (
                      <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-semibold">Kelas {item.tingkat}</span>
                    )}
                    <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-semibold">{item.semester}</span>
                    <span className="text-xs px-2 py-0.5 rounded-md bg-[#173B70]/10 text-[#173B70] dark:bg-blue-900/50 dark:text-blue-200 font-semibold">
                      {item.alokasiJp} JP
                    </span>
                    {item.prinsipUrutan && <span className="text-[11px] text-slate-500">{item.prinsipUrutan}</span>}
                  </div>
                  <p className="text-sm font-medium mt-1">{item.tujuanPembelajaran}</p>
                  {item.lingkupMateri && <p className="text-[11px] text-slate-500 mt-0.5">Materi: {item.lingkupMateri}</p>}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" onClick={() => moveItem(idx, -1)} disabled={idx === 0} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30" title="Geser Naik">
                  <ArrowUp size={16} />
                </button>
                <button type="button" onClick={() => moveItem(idx, 1)} disabled={idx === visible.length - 1} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30" title="Geser Turun">
                  <ArrowDown size={16} />
                </button>
                <button type="button" onClick={() => startEdit(item)} className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg" title="Atur JP, semester, prinsip">
                  <Edit3 size={16} />
                </button>
                <button type="button" onClick={() => onDelete(item.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus dari ATP">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {visible.length > 0 && (
        <p className="text-[11px] text-slate-400">
          Untuk mengubah rumusan TP, gunakan halaman{' '}
          <button type="button" onClick={() => onNavigate('tp')} className="underline text-[#178C8C] font-semibold">
            Tujuan Pembelajaran
          </button>
          ; perubahan otomatis ikut diselaraskan ke ATP.
        </p>
      )}
    </div>
  );
};
