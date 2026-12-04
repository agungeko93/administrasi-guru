/** Layar Tujuan Pembelajaran (TP): turunkan hasil analisis menjadi rumusan TP. */
import React, { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Edit3, Info, Sparkles, Trash2 } from 'lucide-react';
import { richToPlain } from '../../RichTextEditor';
import type { AlurCounts } from '../../components/common/AlurStepper';
import { AlurStepper } from '../../components/common/AlurStepper';
import type { ATPItem, CPAnalysis, LearningObjective, PageId, Subject } from '../../types';
import { buildTpDraft, compareTp, nextKodeTp } from '../../utils/curriculum';
import { uid } from '../../utils/id';

export const TPView: React.FC<{
  tps: LearningObjective[];
  analyses: CPAnalysis[];
  subjects: Subject[];
  atps: ATPItem[];
  counts: AlurCounts;
  dark: boolean;
  onNavigate: (p: PageId) => void;
  onAdd: (tp: LearningObjective) => void;
  onUpdate: (tp: LearningObjective) => void;
  onDelete: (id: string) => void;
}> = ({ tps, analyses, subjects, atps, counts, dark, onNavigate, onAdd, onUpdate, onDelete }) => {
  const [subjectIdState, setSubjectIdState] = useState('');
  const subjectId = subjects.some((s) => s.id === subjectIdState) ? subjectIdState : subjects[0]?.id || '';
  const subject = subjects.find((s) => s.id === subjectId);

  const [tingkatState, setTingkatState] = useState<'X' | 'XI' | 'XII' | ''>('');
  const tingkat = (tingkatState || subject?.tingkat || 'X') as 'X' | 'XI' | 'XII';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [kode, setKode] = useState('');
  const [rumusan, setRumusan] = useState('');
  const [konteks, setKonteks] = useState('');
  const [formError, setFormError] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const subjectAnalyses = analyses.filter((a) => a.subjectId === subjectId);
  const subjectTps = tps.filter((x) => x.subjectId === subjectId).sort(compareTp);
  const coveredCount = subjectAnalyses.filter((a) => subjectTps.some((x) => x.analysisIds.includes(a.id))).length;
  const autoKode = nextKodeTp(tps, subjectId, tingkat);
  const selectedRows = subjectAnalyses.filter((a) => selectedIds.includes(a.id));

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm min-h-[44px] ${
    dark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;
  const cardCls = `rounded-2xl border ${dark ? 'bg-[#13203B] border-slate-800' : 'bg-white border-slate-200'}`;

  const resetForm = () => {
    setEditingId(null);
    setSelectedIds([]);
    setKode('');
    setRumusan('');
    setKonteks('');
    setFormError('');
  };

  const changeSubject = (id: string) => {
    setSubjectIdState(id);
    setTingkatState('');
    resetForm();
  };

  const scrollToForm = () => setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);

  const startFromAnalysis = (a: CPAnalysis) => {
    resetForm();
    setSelectedIds([a.id]);
    setRumusan(buildTpDraft([a]));
    scrollToForm();
  };

  const startEdit = (tp: LearningObjective) => {
    setSubjectIdState(tp.subjectId);
    setTingkatState(tp.tingkat);
    setEditingId(tp.id);
    setSelectedIds(tp.analysisIds);
    setKode(tp.kodeTp);
    setRumusan(tp.rumusan);
    setKonteks(tp.konteks || '');
    setFormError('');
    scrollToForm();
  };

  const toggleAnalysis = (id: string) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!subject) return;
    const text = rumusan.trim();
    if (text.length < 10) {
      setFormError('Rumusan TP terlalu singkat. Tuliskan kompetensi dan lingkup materi secara spesifik dan terukur.');
      return;
    }
    if (!editingId && selectedIds.length === 0) {
      setFormError('Pilih minimal satu baris Analisis CP sebagai dasar TP.');
      return;
    }
    const kodeFinal = kode.trim() || autoKode;
    if (tps.some((x) => x.id !== editingId && x.subjectId === subjectId && x.kodeTp === kodeFinal)) {
      setFormError(`Kode TP ${kodeFinal} sudah dipakai pada mata pelajaran ini.`);
      return;
    }
    const existing = tps.find((x) => x.id === editingId);
    const payload: LearningObjective = {
      id: editingId || uid('tp'),
      subjectId,
      fase: subject.fase,
      tingkat,
      elemen: selectedRows[0]?.elemen || existing?.elemen || subject.namaMapel,
      analysisIds: selectedIds,
      kodeTp: kodeFinal,
      rumusan: text,
      konteks: konteks.trim(),
      keterangan: existing?.keterangan || '',
    };
    if (editingId) onUpdate(payload);
    else onAdd(payload);
    resetForm();
  };

  if (subjects.length === 0) {
    return (
      <div className="space-y-6">
        <AlurStepper current="tp" counts={counts} dark={dark} onNavigate={onNavigate} />
        <div className={`${cardCls} p-6 text-sm`}>
          <p className="font-semibold">Belum ada mata pelajaran.</p>
          <button type="button" onClick={() => onNavigate('mapel')} className="mt-3 px-4 py-2.5 rounded-xl bg-[#173B70] text-white text-xs font-semibold min-h-[44px]">
            Buka Mata Pelajaran
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AlurStepper current="tp" counts={counts} dark={dark} onNavigate={onNavigate} />

      <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-xs flex items-start gap-3">
        <Info size={18} className="text-[#173B70] dark:text-blue-300 shrink-0 mt-0.5" />
        <p>
          Ubah hasil Analisis CP menjadi <strong>Tujuan Pembelajaran</strong> yang spesifik, operasional, dan terukur.
          Sesuaikan dengan karakteristik peserta didik dan sumber daya bengkel, dan pastikan seluruh kompetensi CP pada
          satu fase sudah tercakup.
        </p>
      </div>

      <div className={`${cardCls} p-5 space-y-3`}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-xs font-semibold mb-1">Mata Pelajaran</label>
            <select className={inputCls} value={subjectId} onChange={(e) => changeSubject(e.target.value)} disabled={!!editingId}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.namaMapel} (Fase {s.fase})</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold">Cakupan CP: {coveredCount} dari {subjectAnalyses.length} baris analisis sudah punya TP</span>
            <span className="text-slate-500">{subjectAnalyses.length ? Math.round((coveredCount / subjectAnalyses.length) * 100) : 0}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#178C8C] transition-all"
              style={{ width: `${subjectAnalyses.length ? (coveredCount / subjectAnalyses.length) * 100 : 0}%` }}
            />
          </div>
        </div>

        {subjectAnalyses.length === 0 ? (
          <div className="text-sm text-slate-500">
            Mata pelajaran ini belum punya hasil Analisis CP.{' '}
            <button type="button" onClick={() => onNavigate('analisis_cp')} className="text-[#178C8C] font-semibold underline">
              Buka Analisis CP
            </button>
          </div>
        ) : coveredCount < subjectAnalyses.length ? (
          <div className="space-y-2">
            <p className="text-xs font-bold text-amber-700 dark:text-amber-300">Belum dirumuskan menjadi TP:</p>
            {subjectAnalyses
              .filter((a) => !subjectTps.some((x) => x.analysisIds.includes(a.id)))
              .map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                  <div className="min-w-0 text-xs">
                    <p className="font-semibold">{richToPlain(a.kompetensi, { oneLine: true })}</p>
                    <p className="text-slate-500">{richToPlain(a.lingkupMateri, { oneLine: true })}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startFromAnalysis(a)}
                    className="px-3 py-2 rounded-lg bg-[#173B70] text-white text-xs font-semibold min-h-[36px] shrink-0"
                  >
                    Rumuskan TP
                  </button>
                </div>
              ))}
          </div>
        ) : (
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 size={15} /> Semua baris analisis sudah tercakup oleh minimal satu TP.
          </p>
        )}
      </div>

      {subjectAnalyses.length > 0 && (
        <form ref={formRef} onSubmit={handleSubmit} className={`${cardCls} p-5 space-y-4`}>
          <h3 className="font-bold text-base">{editingId ? 'Edit Tujuan Pembelajaran' : 'Rumuskan Tujuan Pembelajaran'}</h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Kelas / Tingkat</label>
              <select className={inputCls} value={tingkat} onChange={(e) => setTingkatState(e.target.value as 'X' | 'XI' | 'XII')}>
                <option value="X">Kelas X</option>
                <option value="XI">Kelas XI</option>
                <option value="XII">Kelas XII</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Kode TP</label>
              <input className={inputCls} value={kode} onChange={(e) => setKode(e.target.value)} placeholder={`Otomatis: ${autoKode}`} />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold mb-1.5">Dasar TP: pilih baris Analisis CP {editingId ? '' : '*'}</p>
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              {subjectAnalyses.map((a) => {
                const n = subjectTps.filter((x) => x.analysisIds.includes(a.id)).length;
                return (
                  <label
                    key={a.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer ${
                      selectedIds.includes(a.id)
                        ? 'border-[#178C8C] bg-[#178C8C]/10'
                        : dark
                        ? 'border-slate-700'
                        : 'border-slate-200'
                    }`}
                  >
                    <input type="checkbox" className="mt-0.5 w-4 h-4" checked={selectedIds.includes(a.id)} onChange={() => toggleAnalysis(a.id)} />
                    <span className="min-w-0">
                      <span className="block font-semibold">{richToPlain(a.kompetensi, { oneLine: true })}</span>
                      <span className="block text-slate-500">{richToPlain(a.lingkupMateri, { oneLine: true })}</span>
                      <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${n ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                        {n ? `${n} TP` : 'Belum ada TP'}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-semibold">Rumusan Tujuan Pembelajaran *</label>
              <button
                type="button"
                disabled={selectedRows.length === 0}
                onClick={() => setRumusan(buildTpDraft(selectedRows))}
                className="text-xs font-semibold text-[#178C8C] disabled:opacity-40 flex items-center gap-1 min-h-[32px]"
              >
                <Sparkles size={13} /> {rumusan.trim() ? 'Ganti dengan draf baru' : 'Buat draf dari analisis terpilih'}
              </button>
            </div>
            <textarea
              className={`${inputCls} min-h-[96px]`}
              value={rumusan}
              onChange={(e) => setRumusan(e.target.value)}
              placeholder="Peserta didik mampu ... (kompetensi) ... pada materi ... (lingkup materi), dengan ... (kondisi/standar)"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Draf hanya titik awal. Sunting agar spesifik, operasional, dan terukur (kata kerja + materi + kondisi/standar).
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Konteks Satuan Pendidikan (opsional)</label>
            <textarea
              className={`${inputCls} min-h-[64px]`}
              value={konteks}
              onChange={(e) => setKonteks(e.target.value)}
              placeholder="Karakteristik peserta didik, visi-misi sekolah, sumber daya bengkel/unit praktik yang tersedia"
            />
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2" role="alert">
              <AlertTriangle size={15} className="shrink-0" /> {formError}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#173B70] text-white font-semibold text-sm min-h-[44px]">
              {editingId ? 'Simpan Perubahan TP' : '+ Simpan Tujuan Pembelajaran'}
            </button>
            {(editingId || selectedIds.length > 0 || rumusan) && (
              <button type="button" onClick={resetForm} className="px-4 py-2.5 rounded-xl border text-sm font-semibold min-h-[44px]">
                {editingId ? 'Batal' : 'Kosongkan'}
              </button>
            )}
          </div>
        </form>
      )}

      <div className="space-y-2.5">
        {subjectTps.length === 0 ? (
          <div className={`${cardCls} p-6 text-sm text-slate-500`}>Belum ada Tujuan Pembelajaran untuk mata pelajaran ini.</div>
        ) : (
          subjectTps.map((tp) => {
            const inAtp = atps.some((a) => a.tpId === tp.id);
            const linked = analyses.filter((a) => tp.analysisIds.includes(a.id));
            return (
              <div key={tp.id} className={`${cardCls} p-4 flex items-start justify-between gap-4`}>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#178C8C]">{tp.kodeTp}</span>
                    <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-semibold">Kelas {tp.tingkat}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-md font-semibold ${inAtp ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {inAtp ? 'Sudah di ATP' : 'Belum di ATP'}
                    </span>
                  </div>
                  <p className="text-sm font-medium">{tp.rumusan}</p>
                  {linked.length > 0 && (
                    <p className="text-[11px] text-slate-500">
                      Dasar analisis: {linked.map((a) => richToPlain(a.kompetensi, { oneLine: true })).join(' • ')}
                    </p>
                  )}
                  {tp.konteks && <p className="text-[11px] text-slate-500">Konteks: {tp.konteks}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => startEdit(tp)} className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg" title="Edit TP">
                    <Edit3 size={16} />
                  </button>
                  <button type="button" onClick={() => onDelete(tp.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus TP">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {tps.length > 0 && (
        <div className="flex justify-end">
          <button type="button" onClick={() => onNavigate('atp')} className="px-5 py-2.5 rounded-xl bg-[#178C8C] text-white text-sm font-semibold min-h-[44px]">
            Lanjut: Susun Alur Tujuan Pembelajaran (ATP) →
          </button>
        </div>
      )}
    </div>
  );
};
