/** Layar Capaian Pembelajaran (CP). */
import React, { useState } from 'react';
import { Edit3, Info, Trash2 } from 'lucide-react';
import type { AlurCounts } from '../../components/common/AlurStepper';
import { AlurStepper } from '../../components/common/AlurStepper';
import type { LearningOutcome, PageId, Subject } from '../../types';
import { uid } from '../../utils/id';

export const CPView: React.FC<{
  cps: LearningOutcome[];
  subjects: Subject[];
  dark: boolean;
  onAdd: (cp: LearningOutcome) => void;
  onUpdate: (cp: LearningOutcome) => void;
  onDelete: (id: string) => void;
  counts: AlurCounts;
  onNavigate: (p: PageId) => void;
}> = ({ cps, subjects, dark, onAdd, onUpdate, onDelete, counts, onNavigate }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [elemen, setElemen] = useState('');
  const [deskripsiCp, setDeskripsiCp] = useState('');
  const [sumberDokumen, setSumberDokumen] = useState('Keputusan Kepala BSKAP Kemendikdasmen');
  const [tahunDokumen, setTahunDokumen] = useState('2025');

  const resetForm = () => {
    setEditingId(null);
    setElemen('');
    setDeskripsiCp('');
    setSumberDokumen('Keputusan Kepala BSKAP Kemendikdasmen');
    setTahunDokumen('2025');
  };

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;

  return (
    <div className="space-y-6">
      <AlurStepper current="cp" counts={counts} dark={dark} onNavigate={onNavigate} />
      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs flex items-start gap-3">
        <Info size={18} className="text-[#173B70] dark:text-blue-300 shrink-0 mt-0.5" />
        <p>
          Masukkan teks <strong>Capaian Pembelajaran (CP)</strong> resmi dari dokumen BSKAP Kemendikdasmen beserta nomor/tahun rujukan agar tetap akurat dan dapat diaudit.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const sub = subjects.find((s) => s.id === (subjectId || subjects[0]?.id));
          if (!sub || !elemen.trim() || !deskripsiCp.trim()) return;
          const payload: LearningOutcome = {
            id: editingId || uid('cp'),
            subjectId: sub.id,
            fase: sub.fase,
            elemen,
            deskripsiCp,
            tahunDokumen,
            sumberDokumen,
            statusAktif: true,
          };
          if (editingId) {
            onUpdate(payload);
          } else {
            onAdd(payload);
          }
          resetForm();
        }}
        className={`p-5 rounded-2xl border space-y-4 ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}
      >
        <h3 className="font-bold text-base">
          {editingId ? 'Edit Capaian Pembelajaran (CP)' : 'Input Capaian Pembelajaran (CP)'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Mata Pelajaran *</label>
            <select className={inputCls} value={subjectId || subjects[0]?.id || ''} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">-- Pilih Mata Pelajaran --</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.namaMapel} (Fase {s.fase})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Elemen CP *</label>
            <input required className={inputCls} placeholder="Contoh: Perawatan Engine Sepeda Motor" value={elemen} onChange={(e) => setElemen(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Sumber Dokumen Regulasi</label>
            <input className={inputCls} placeholder="Nomor SK BSKAP / Tahun" value={sumberDokumen} onChange={(e) => setSumberDokumen(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Deskripsi Lengkap Capaian Pembelajaran *</label>
          <textarea
            required
            rows={3}
            className={`w-full p-3.5 rounded-xl border text-sm ${dark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
            placeholder="Salin & tempel deskripsi lengkap Capaian Pembelajaran (CP)..."
            value={deskripsiCp}
            onChange={(e) => setDeskripsiCp(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">
            {editingId ? 'Simpan Perubahan CP' : '+ Simpan Capaian Pembelajaran'}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="px-4 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px]">
              Batal
            </button>
          )}
        </div>
      </form>

      <div className="space-y-3">
        {cps.map((cp) => {
          const sub = subjects.find((s) => s.id === cp.subjectId);
          return (
            <div key={cp.id} className={`p-5 rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-bold text-[#178C8C]">{sub?.namaMapel} • Fase {cp.fase}</span>
                  <h4 className="font-bold text-base mt-0.5">Elemen: {cp.elemen}</h4>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(cp.id);
                      setSubjectId(cp.subjectId);
                      setElemen(cp.elemen);
                      setDeskripsiCp(cp.deskripsiCp);
                      setSumberDokumen(cp.sumberDokumen);
                      setTahunDokumen(cp.tahunDokumen);
                    }}
                    className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg"
                    title="Edit CP"
                  >
                    <Edit3 size={16} />
                  </button>
                  <button type="button" onClick={() => onDelete(cp.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus CP">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <p className="text-sm mt-2 leading-relaxed">{cp.deskripsiCp}</p>
              <p className="text-xs text-slate-500 mt-3">Referensi: {cp.sumberDokumen} ({cp.tahunDokumen})</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
