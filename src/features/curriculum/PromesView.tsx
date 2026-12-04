/** Layar Program Semester (PROMES). */
import React, { useState } from 'react';
import { Edit3, Printer, Trash2 } from 'lucide-react';
import type { ATPItem, AppSettings, PromesItem, ProtaItem, Subject, TeacherProfile } from '../../types';
import { uid } from '../../utils/id';

export const PromesView: React.FC<{
  promes: PromesItem[];
  protas: ProtaItem[];
  atps: ATPItem[];
  subjects: Subject[];
  teacher: TeacherProfile;
  settings: AppSettings;
  dark: boolean;
  onAdd: (p: PromesItem) => void;
  onUpdate: (p: PromesItem) => void;
  onDelete: (id: string) => void;
  onOpenPrint: (title: string, content: React.ReactNode) => void;
}> = ({ promes, protas, atps, settings, dark, onAdd, onUpdate, onDelete, onOpenPrint }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [atpId, setAtpId] = useState(atps[0]?.id || '');
  const [bulan, setBulan] = useState('Juli');
  const [mingguKe, setMingguKe] = useState(1);
  const [jp, setJp] = useState(6);
  const [formError, setFormError] = useState('');
  const [jenisMinggu, setJenisMinggu] = useState<'Efektif' | 'Asesmen' | 'Tidak Efektif'>('Efektif');

  const resetForm = () => {
    setEditingId(null);
    setBulan('Juli');
    setMingguKe(1);
    setJp(6);
    setJenisMinggu('Efektif');
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-base">Program Semester ({settings.semester} — {settings.tahunAjaran})</h3>
        <button
          onClick={() =>
            onOpenPrint(
              `PROGRAM SEMESTER (PROMES) ${settings.semester.toUpperCase()} — T.A. ${settings.tahunAjaran}`,
              <table className="w-full border-collapse border border-slate-800 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-800 p-2">Bulan</th>
                    <th className="border border-slate-800 p-2">Minggu Ke</th>
                    <th className="border border-slate-800 p-2">Tujuan Pembelajaran</th>
                    <th className="border border-slate-800 p-2">Status Minggu</th>
                    <th className="border border-slate-800 p-2">JP</th>
                  </tr>
                </thead>
                <tbody>
                  {promes.map((item) => {
                    const tp = atps.find((a) => a.id === item.atpId);
                    return (
                      <tr key={item.id}>
                        <td className="border border-slate-800 p-2">{item.bulan}</td>
                        <td className="border border-slate-800 p-2 text-center">Minggu {item.mingguKe}</td>
                        <td className="border border-slate-800 p-2">{tp?.tujuanPembelajaran || '-'}</td>
                        <td className="border border-slate-800 p-2 text-center">{item.jenisMinggu}</td>
                        <td className="border border-slate-800 p-2 text-center font-bold">{item.jp} JP</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          }
          className="px-4 py-2.5 rounded-xl bg-[#178C8C] text-white text-xs font-semibold flex items-center gap-2 min-h-[44px]"
        >
          <Printer size={16} /> Cetak PROMES
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const tp = atps.find((a) => a.id === (atpId || atps[0]?.id));
          if (!tp) return;
          const minJp = jenisMinggu === 'Tidak Efektif' ? 0 : 1;
          if (!Number.isInteger(jp) || jp < minJp || jp > 60) {
            setFormError(`JP per minggu harus bilangan bulat antara ${minJp} dan 60.`);
            return;
          }
          setFormError('');
          const payload: PromesItem = {
            id: editingId || uid('prm'),
            protaId: protas[0]?.id || '',
            subjectId: tp.subjectId,
            atpId: tp.id,
            semester: settings.semester,
            bulan,
            mingguKe,
            jp,
            jenisMinggu,
            keterangan: '',
          };
          if (editingId) {
            onUpdate(payload);
          } else {
            onAdd(payload);
          }
          resetForm();
        }}
        className={`p-5 rounded-2xl border grid grid-cols-1 md:grid-cols-6 gap-3 ${
          dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <select className={`${inputCls} md:col-span-2`} value={atpId || atps[0]?.id || ''} onChange={(e) => setAtpId(e.target.value)}>
          {atps.map((a) => (
            <option key={a.id} value={a.id}>{a.kodeTp} - {a.lingkupMateri}</option>
          ))}
        </select>
        <select className={inputCls} value={bulan} onChange={(e) => setBulan(e.target.value)}>
          {['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni'].map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <select className={inputCls} value={mingguKe} onChange={(e) => setMingguKe(Number(e.target.value))}>
          {[1, 2, 3, 4, 5].map((w) => (
            <option key={w} value={w}>Minggu ke-{w}</option>
          ))}
        </select>
        <select className={inputCls} value={jenisMinggu} onChange={(e) => setJenisMinggu(e.target.value as any)}>
          <option value="Efektif">Minggu Efektif</option>
          <option value="Asesmen">Agenda Asesmen</option>
          <option value="Tidak Efektif">Tidak Efektif</option>
        </select>
        <div className="flex gap-2">
          <input type="number" min={0} max={60} className={inputCls} value={jp} onChange={(e) => setJp(Number(e.target.value))} />
          <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm shrink-0">
            {editingId ? 'Update' : '+'}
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
              <th className="p-3.5">Bulan & Minggu</th>
              <th className="p-3.5">Tujuan Pembelajaran</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">JP</th>
              <th className="p-3.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {promes.map((item) => {
              const tp = atps.find((a) => a.id === item.atpId);
              return (
                <tr key={item.id} className={dark ? 'bg-[#13203B]' : 'bg-white'}>
                  <td className="p-3.5 font-semibold">{item.bulan} • Minggu {item.mingguKe}</td>
                  <td className="p-3.5">{tp?.tujuanPembelajaran || '-'}</td>
                  <td className="p-3.5">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-100 text-teal-800">
                      {item.jenisMinggu}
                    </span>
                  </td>
                  <td className="p-3.5 font-bold">{item.jp} JP</td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setAtpId(item.atpId);
                          setBulan(item.bulan);
                          setMingguKe(item.mingguKe);
                          setJp(item.jp);
                          setJenisMinggu(item.jenisMinggu);
                        }}
                        className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg"
                        title="Edit PROMES"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button type="button" onClick={() => onDelete(item.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus">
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
