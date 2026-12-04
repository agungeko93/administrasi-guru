/** Layar Program Tahunan (PROTA). */
import React, { useState } from 'react';
import { Edit3, Printer, Trash2 } from 'lucide-react';
import type { ATPItem, AppSettings, ProtaItem, Subject, TeacherProfile } from '../../types';
import { uid } from '../../utils/id';

export const ProtaView: React.FC<{
  protas: ProtaItem[];
  atps: ATPItem[];
  subjects: Subject[];
  teacher: TeacherProfile;
  settings: AppSettings;
  dark: boolean;
  onAdd: (p: ProtaItem) => void;
  onUpdate: (p: ProtaItem) => void;
  onDelete: (id: string) => void;
  onOpenPrint: (title: string, content: React.ReactNode) => void;
}> = ({ protas, atps, settings, dark, onAdd, onUpdate, onDelete, onOpenPrint }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [atpId, setAtpId] = useState(atps[0]?.id || '');
  const [semester, setSemester] = useState<'Ganjil' | 'Genap'>(settings.semester);
  const [bulan, setBulan] = useState('Juli');
  const [jp, setJp] = useState(12);
  const [formError, setFormError] = useState('');

  const totalGanjil = protas.filter((p) => p.semester === 'Ganjil').reduce((s, p) => s + Number(p.alokasiJp), 0);
  const totalGenap = protas.filter((p) => p.semester === 'Genap').reduce((s, p) => s + Number(p.alokasiJp), 0);

  const resetForm = () => {
    setEditingId(null);
    setSemester(settings.semester);
    setBulan('Juli');
    setJp(12);
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-3">
          <span className="px-3.5 py-2 rounded-xl bg-[#173B70]/10 text-[#173B70] dark:bg-blue-900/40 dark:text-blue-200 text-xs font-bold">
            Total Ganjil: {totalGanjil} JP
          </span>
          <span className="px-3.5 py-2 rounded-xl bg-[#178C8C]/10 text-[#178C8C] text-xs font-bold">
            Total Genap: {totalGenap} JP
          </span>
          <span className="px-3.5 py-2 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-xs font-bold">
            Total Tahunan: {totalGanjil + totalGenap} JP
          </span>
        </div>
        <button
          onClick={() =>
            onOpenPrint(
              `PROGRAM TAHUNAN (PROTA) — T.A. ${settings.tahunAjaran}`,
              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 p-2">Semester</th>
                    <th className="border border-slate-800 p-2">Tujuan Pembelajaran</th>
                    <th className="border border-slate-800 p-2">Bulan</th>
                    <th className="border border-slate-800 p-2">Alokasi JP</th>
                  </tr>
                </thead>
                <tbody>
                  {protas.map((p) => {
                    const tp = atps.find((a) => a.id === p.atpId);
                    return (
                      <tr key={p.id}>
                        <td className="border border-slate-800 p-2 text-center">{p.semester}</td>
                        <td className="border border-slate-800 p-2">{tp ? `${tp.kodeTp} - ${tp.tujuanPembelajaran}` : '-'}</td>
                        <td className="border border-slate-800 p-2 text-center">{p.bulan}</td>
                        <td className="border border-slate-800 p-2 text-center font-bold">{p.alokasiJp} JP</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          }
          className="px-4 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-semibold flex items-center gap-2 min-h-[44px]"
        >
          <Printer size={16} /> Cetak PROTA
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const tp = atps.find((a) => a.id === (atpId || atps[0]?.id));
          if (!tp) return;
          if (!Number.isInteger(jp) || jp < 1 || jp > 500) {
            setFormError('Alokasi JP harus bilangan bulat antara 1 dan 500.');
            return;
          }
          setFormError('');
          const payload: ProtaItem = {
            id: editingId || uid('prota'),
            subjectId: tp.subjectId,
            atpId: tp.id,
            fase: tp.fase,
            tingkat: tp.fase === 'E' ? 'X' : 'XI',
            tahunAjaran: settings.tahunAjaran,
            semester,
            bulan,
            alokasiJp: jp,
            keterangan: '',
          };
          if (editingId) {
            onUpdate(payload);
          } else {
            onAdd(payload);
          }
          resetForm();
        }}
        className={`p-5 rounded-2xl border grid grid-cols-1 md:grid-cols-5 gap-3 ${
          dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <select className={`${inputCls} md:col-span-2`} value={atpId || atps[0]?.id || ''} onChange={(e) => setAtpId(e.target.value)}>
          {atps.map((a) => (
            <option key={a.id} value={a.id}>{a.kodeTp}: {a.tujuanPembelajaran}</option>
          ))}
        </select>
        <select className={inputCls} value={semester} onChange={(e) => setSemester(e.target.value as any)}>
          <option value="Ganjil">Semester Ganjil</option>
          <option value="Genap">Semester Genap</option>
        </select>
        <select className={inputCls} value={bulan} onChange={(e) => setBulan(e.target.value)}>
          {['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni'].map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <input type="number" min={1} max={500} className={inputCls} value={jp} onChange={(e) => setJp(Number(e.target.value))} />
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm shrink-0">
            {editingId ? 'Update' : '+ PROTA'}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="px-3 py-2.5 rounded-xl border text-xs font-semibold shrink-0">
              Batal
            </button>
          )}
        </div>
      </form>
      {formError && (
        <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold" role="alert">
          {formError}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-sm text-left">
          <thead className={`text-xs uppercase ${dark ? 'bg-slate-900 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
            <tr>
              <th className="p-3.5">Semester</th>
              <th className="p-3.5">Tujuan Pembelajaran (ATP)</th>
              <th className="p-3.5">Bulan</th>
              <th className="p-3.5">Alokasi JP</th>
              <th className="p-3.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {protas.map((p) => {
              const tp = atps.find((a) => a.id === p.atpId);
              return (
                <tr key={p.id} className={dark ? 'bg-[#13203B]' : 'bg-white'}>
                  <td className="p-3.5 font-semibold">{p.semester}</td>
                  <td className="p-3.5">{tp ? `${tp.kodeTp} — ${tp.tujuanPembelajaran}` : '-'}</td>
                  <td className="p-3.5">{p.bulan}</td>
                  <td className="p-3.5 font-bold">{p.alokasiJp} JP</td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(p.id);
                          setAtpId(p.atpId);
                          setSemester(p.semester);
                          setBulan(p.bulan);
                          setJp(p.alokasiJp);
                        }}
                        className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg"
                        title="Edit PROTA"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button type="button" onClick={() => onDelete(p.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
